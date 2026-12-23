import { gastNach } from '../daten/gaeste';
import { PFLANZEN, PFLANZENZEIT, type PflanzenId } from '../daten/pflanzen';
import { type Punkt, abstand } from './geometrie';
import { type Lauf, lebt, schadenZufuegen, zustandGeben } from './kampf';
import type { KartenDaten } from './karte';
import { type Flaeche, NIEMAND, inTakten } from './typen';
import { type ZufallsZustand, ganzeZahl, naechsteZahl } from './zufall';

type Kartenlauf = Lauf & { karte: KartenDaten };

/**
 * Der Ring zieht sich ab `beginn` Sekunden zusammen und lässt ab `ende` nur noch die Mitte frei.
 * Zwischen `zu` und `ganzZu` verschwindet auch die, damit kein Kampf ewig dauert.
 * Der Schaden je Sekunde ist ein Anteil des vollen Lebens und wächst mit der Zeit.
 */
export const RING = { warnung: 5, beginn: 35, ende: 78, zu: 95, ganzZu: 110, start: 20, rest: 3.4, schaden: 0.035, mehr: 0.0012, alle: 0.5 };

/** Radius des Rings nach so vielen Sekunden Kampf. */
export function ringRadius(sekunden: number): number {
  const anteil = (von: number, bis: number) => Math.min(1, Math.max(0, (sekunden - von) / (bis - von)));
  return RING.start + (RING.rest - RING.start) * anteil(RING.beginn, RING.ende) - RING.rest * anteil(RING.zu, RING.ganzZu);
}

export function ringSchritt(l: Lauf): void {
  const { stand } = l;
  if (!stand.ereignisse.ring) return;
  const seit = stand.takt - stand.kampf.beginn;
  if (seit === inTakten(RING.beginn - RING.warnung)) l.ereignisse.push({ art: 'ringNaht' });
  if (seit < inTakten(RING.beginn)) return;
  if (!stand.ring) {
    stand.ring = { x: 0, z: 0, radius: RING.start };
    l.ereignisse.push({ art: 'ringBeginnt' });
  }
  const { ring } = stand;
  ring.radius = ringRadius(seit / 60);
  if (seit % inTakten(RING.alle) !== 0) return;
  const anteil = (RING.schaden + RING.mehr * (seit / 60 - RING.beginn)) * RING.alle;
  // Reihenfolge nach Leben, damit bei zwei Stürzen im selben Takt nicht die Platznummer entscheidet
  for (const e of [...stand.einheiten].sort((a, b) => a.leben - b.leben)) {
    if (lebt(e) && abstand(e, ring) > ring.radius) schadenZufuegen(l, null, e, e.werte.leben * anteil, 'magie', 'umwelt');
  }
}

/** Zieht das Portalpaar für einen Kampf. */
export const portaleZiehen = (karte: KartenDaten, zufall: ZufallsZustand): Punkt[] =>
  (karte.portale.length ? karte.portale[ganzeZahl(zufall, karte.portale.length)].map((p) => ({ x: p.x, z: p.z })) : []);

/** Lässt Pflanzen wachsen. Brezelsträucher stehen immer einmal auf jeder Seite, Knallerbsen an festen Orten. */
export function pflanzenSchritt(l: Kartenlauf): void {
  const { stand, karte } = l;
  if (!stand.ereignisse.pflanzen || !karte.beete.length) return;
  const { beete, takt } = stand;
  if (!beete.brezelstrauch.length) {
    beete.brezelstrauch = [0, 1].map(() => stand.kampf.beginn + inTakten(PFLANZENZEIT.brezelstrauch.erst));
    beete.knallerbsen = karte.knallerbsen.map(() => stand.kampf.beginn + inTakten(PFLANZENZEIT.knallerbsen.erst));
  }
  const wachsen = (art: PflanzenId, beet: number, ort: Punkt) => {
    const id = stand.naechsteId++;
    stand.pflanzen.push({ id, beet, art, leben: PFLANZEN[art].leben, x: ort.x, z: ort.z });
    l.ereignisse.push({ art: 'gewachsen', pflanze: id });
  };
  // Beide Seiten bekommen beim ersten Mal denselben Platz, danach wechselt er
  let paar = -1;
  for (const seite of [0, 1]) {
    if (takt !== beete.brezelstrauch[seite]) continue;
    if (paar < 0) paar = ganzeZahl(stand.zufall, karte.beete.length / 2);
    wachsen('brezelstrauch', seite, karte.beete[paar * 2 + seite]);
  }
  beete.knallerbsen.forEach((t, i) => {
    if (takt === t) wachsen('knallerbsen', i, karte.knallerbsen[i]);
  });
}

/** Lässt den Gaststar der Runde eingreifen. Seine Flächen gelten für beide Teams gleich. */
export function gastSchritt(l: Kartenlauf): void {
  const { stand } = l;
  if (!stand.ereignisse.gast) return;
  const { id: wer, auftritt: g } = gastNach(stand.ereignisse.gast);
  if (!g) return;
  if (!stand.gastAb) stand.gastAb = stand.kampf.beginn + inTakten(g.erst);
  if (stand.takt < stand.gastAb) return;
  stand.gastAb = stand.takt + inTakten(g.alle);
  l.ereignisse.push({ art: 'gastTritt', gast: wer });
  if (g.ort === 'alle') {
    for (const e of stand.einheiten) for (const z of g.zustaende) zustandGeben(l, null, e, z.zustand, z.dauer, z.staerke);
    return;
  }
  const { flaeche } = g;
  const legen = (ort: Punkt, richtung: Punkt = { x: 0, z: 1 }) => {
    const f: Flaeche = {
      id: stand.naechsteId++, von: NIEMAND, gast: wer, team: NIEMAND, taste: 'q', nr: 0, verwandelt: false, x: ort.x, z: ort.z,
      richtungX: richtung.x, richtungZ: richtung.z, beginn: stand.takt, naechsteWelle: stand.takt + inTakten(flaeche.verzoegerung), wellen: 1, vorrat: 0, kraft: 1, einmal: [],
    };
    stand.flaechen.push(f);
  };
  const zufall = () => naechsteZahl(stand.zufall);
  // Mit dem Ring rücken auch die Auftritte zur Mitte
  const weite = Math.min(9.5, Math.max(1.5, (stand.ring?.radius ?? 99) - 1.5));
  const irgendwo = (am: number): Punkt => {
    const w = zufall() * 2 * Math.PI;
    const r = am * weite;
    return l.navigation.naechsterFreierPunkt({ x: Math.cos(w) * r, z: Math.sin(w) * r });
  };
  switch (g.ort) {
    case 'figuren':
      for (const e of stand.einheiten) if (lebt(e)) legen(e);
      return;
    case 'verstreut':
      // Jeder Ort kommt doppelt vor, einmal auf jeder Seite
      for (let i = 0; i < (g.anzahl ?? 1); i++) {
        const p = irgendwo(0.3 + zufall() * 0.7);
        legen(p);
        legen(l.navigation.naechsterFreierPunkt({ x: -p.x, z: -p.z }));
      }
      return;
    case 'treffpunkt':
      legen(irgendwo(Math.sqrt(zufall()) * 0.6));
      return;
    case 'wind': {
      const w = zufall() * 2 * Math.PI;
      const [x, z] = [Math.cos(w), Math.sin(w)];
      const quer = (zufall() - 0.5) * 5;
      legen({ x: -x * 19 - z * quer, z: -z * 19 + x * quer }, { x, z });
      return;
    }
  }
}
