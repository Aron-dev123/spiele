import { gastNach } from '../daten/gaeste';
import { PFLANZEN, PFLANZENZEIT, type PflanzenId } from '../daten/pflanzen';
import { type Punkt, abstand } from './geometrie';
import { type Lauf, lebt, schadenZufuegen, wirken } from './kampf';
import type { KartenDaten } from './karte';
import { type Flaeche, NIEMAND, inTakten } from './typen';
import { ganzeZahl, naechsteZahl } from './zufall';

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

export function pflanzenSchritt(l: Kartenlauf): void {
  const { stand } = l;
  if (!stand.ereignisse.pflanzen) return;
  const { beete } = l.karte;
  if (!stand.beete.length) stand.beete = beete.map(() => stand.kampf.beginn + inTakten(PFLANZENZEIT.erst));
  const arten = Object.keys(PFLANZEN) as PflanzenId[];
  // Gegenüberliegende Beete stehen nebeneinander in der Liste und tragen beim ersten Mal dasselbe, damit keine Seite Glück hat
  let paar = arten[0];
  beete.forEach((b, i) => {
    if (stand.takt !== stand.beete[i]) return;
    if (i % 2 === 0 || stand.takt !== stand.beete[i - 1]) paar = arten[ganzeZahl(stand.zufall, arten.length)];
    const id = stand.naechsteId++;
    stand.pflanzen.push({ id, beet: i, art: paar, x: b.x, z: b.z });
    l.ereignisse.push({ art: 'gewachsen', pflanze: id });
  });
  stand.pflanzen = stand.pflanzen.filter((p) => {
    const e = stand.einheiten.filter((u) => lebt(u) && abstand(u, p) <= PFLANZENZEIT.radius).sort((a, b) => abstand(a, p) - abstand(b, p))[0];
    if (!e) return true;
    l.ereignisse.push({ art: 'geerntet', einheit: e.id, pflanze: p.art, x: p.x, z: p.z });
    wirken(l, e, e, PFLANZEN[p.art].wirkungen, p, 0, 'effekt');
    stand.beete[p.beet] = stand.takt + inTakten(PFLANZENZEIT.nach);
    return false;
  });
}

/** Lässt den Gaststar der Runde eingreifen. Seine Flächen gelten für beide Teams gleich. */
export function gastSchritt(l: Kartenlauf): void {
  const { stand } = l;
  if (!stand.ereignisse.gast) return;
  const g = gastNach(stand.ereignisse.gast);
  if (!stand.gastAb) stand.gastAb = stand.kampf.beginn + inTakten(g.erst);
  if (stand.takt < stand.gastAb) return;
  stand.gastAb = stand.takt + inTakten(g.alle);
  l.ereignisse.push({ art: 'gastTritt', gast: g.id });
  const legen = (ort: Punkt, richtung: Punkt = { x: 0, z: 1 }) => {
    const f: Flaeche = {
      id: stand.naechsteId++, von: NIEMAND, gast: g.id, team: NIEMAND, taste: 'q', nr: 0, verwandelt: false, x: ort.x, z: ort.z,
      richtungX: richtung.x, richtungZ: richtung.z, beginn: stand.takt, naechsteWelle: stand.takt + inTakten(g.flaeche.verzoegerung), wellen: 1, vorrat: 0,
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
