import { championNach } from '../daten/champions';
import type { Baustein, Faehigkeit, FlaechenDaten, Taste, Wirkung, Zustandsart } from '../daten/faehigkeiten';
import { FERNKAMPF_AB, TASTEN } from '../daten/faehigkeiten';
import { type Punkt, abstand, naechsterPunktAufStrecke } from './geometrie';
import type { Navigation } from './navigation';
import { type Einheit, type Ereignis, type Flaeche, type Herkunft, type Spielstand, TAKT, inTakten } from './typen';

/** Was die Kampfregeln brauchen: den Spielstand, die Karte und einen Ort für Meldungen. */
export interface Lauf {
  readonly stand: Spielstand;
  readonly navigation: Navigation;
  ereignisse: Ereignis[];
}

/** Trefferfläche einer Figur gegen Geschosse und Flächen. */
export const TREFFER_RADIUS = 0.5;
/** Der Partner steht `dauer` Sekunden im Kreis. Treffer unterbrechen das nicht, dafür geht es nur einmal je Champion und Runde. */
export const BELEBUNG = { radius: 1.7, dauer: 3, leben: 0.45 };
const ANGRIFFSGESCHOSS_TEMPO = 17;
/** Anteil der Zeit zwischen zwei Angriffen, der aufs Ausholen entfällt. */
export const AUSHOLANTEIL = 0.27;

export const lebt = (e: Einheit): boolean => e.gefallen === null;
export const kampfdaten = (e: Einheit) => championNach(e.champion).kampf;
export const hat = (e: Einheit, art: Zustandsart): boolean => e.zustaende.some((z) => z.art === art);
/** Fähigkeit auf einer Taste. Verwandelte Figuren haben auf manchen Tasten eine andere. */
export const faehigkeit = (e: Einheit, t: Taste, verwandelt = hat(e, 'verwandelt')): Faehigkeit => {
  const k = kampfdaten(e);
  return (verwandelt && k.verwandelt?.[t]) || k.faehigkeiten[t];
};
const bausteinVon = <A extends Baustein['art']>(e: Einheit, h: { taste: Taste | null; nr: number; verwandelt: boolean }) =>
  faehigkeit(e, h.taste!, h.verwandelt).bausteine[h.nr] as Extract<Baustein, { art: A }>;

/** Statt Mana ein Puls? Dann kosten Fähigkeiten nichts, sie regen auf. */
export const pulsdaten = (e: Einheit) => {
  const p = kampfdaten(e).passive;
  return p.art === 'puls' ? p : null;
};

/** Reicht das Mana? Ein Puls reicht immer. */
export const bezahlbar = (e: Einheit, f: Faehigkeit): boolean => !!pulsdaten(e) || e.mana >= f.kosten;

export function pulsGeben(l: Lauf, e: Einheit, menge: number): void {
  const p = pulsdaten(e);
  if (!p || !menge || !lebt(e) || hat(e, 'ausgerastet')) return;
  e.mana = Math.min(e.werte.mana, Math.max(0, e.mana + menge));
  if (menge > 0) e.passiv.bis = l.stand.takt + inTakten(p.ruheNach);
}

/** Lässt den Puls sinken oder die Figur ausrasten. Verwandelt rastet niemand aus, das kommt erst danach. */
export function pulsSchritt(l: Lauf, e: Einheit): void {
  const p = pulsdaten(e)!;
  const z = e.zustaende.find((x) => x.art === 'ausgerastet');
  if (z) e.mana = (e.werte.mana * (z.bis - l.stand.takt)) / inTakten(p.ausraster.dauer);
  else if (e.mana >= e.werte.mana - 1e-6) {
    if (hat(e, 'verwandelt')) return;
    enttarnen(e);
    zustandGeben(l, e, e, 'ausgerastet', p.ausraster.dauer);
    wirken(l, e, e, p.ausraster.wirkungen, e);
    e.vormerkung = null;
    l.ereignisse.push({ art: 'rastetAus', einheit: e.id });
  } else if (l.stand.takt >= e.passiv.bis) e.mana = Math.max(0, e.mana - p.abProSekunde * TAKT);
}

/** Angriffe und Fähigkeiten verraten eine getarnte Figur. */
export function enttarnen(e: Einheit): void {
  if (hat(e, 'getarnt')) e.zustaende = e.zustaende.filter((z) => z.art !== 'getarnt');
}

/** Liegt die Figur am Boden und darf in dieser Runde noch einmal aufstehen? */
export const belebbar = (e: Einheit): boolean => !lebt(e) && !e.belebt;

/** Stärkster Zustand einer Art. Gleiche Zustände addieren sich nicht. */
export function staerke(e: Einheit, art: Zustandsart): number {
  let s = 0;
  for (const z of e.zustaende) if (z.art === art) s = Math.max(s, z.staerke);
  return s;
}

/** Gönnt sich die Figur gerade ihre passive Pause? */
export const machtPause = (stand: Spielstand, e: Einheit): boolean =>
  kampfdaten(e).passive.art === 'pause' && lebt(e) && !e.handlung && stand.takt >= e.passiv.bis && !hat(e, 'betaeubt');

/** Angriffe und Fähigkeiten beenden die Pause. */
export function pauseBeenden(stand: Spielstand, e: Einheit): void {
  const p = kampfdaten(e).passive;
  if (p.art === 'pause') e.passiv.bis = stand.takt + inTakten(p.nach);
}

export const schild = (e: Einheit): number => e.zustaende.reduce((s, z) => s + (z.art === 'schild' ? z.staerke : 0), 0);
export const laufTempo = (e: Einheit): number =>
  hat(e, 'verwurzelt') || hat(e, 'betaeubt') ? 0 : e.werte.tempo * (1 + staerke(e, 'schneller')) * (1 - staerke(e, 'verlangsamt'));
export const angriffsdauer = (e: Einheit): number => 1 / (e.werte.angriffeProSekunde * (1 + staerke(e, 'angriffstempo')));

/** Sehen die Figuren eines Teams diese Figur? Gebüsch verbirgt, außer man steht mit darin oder direkt daneben. */
export function sichtbarFuer(stand: Spielstand, team: number, ziel: Einheit): boolean {
  if (ziel.team === team || !lebt(ziel)) return true;
  if (hat(ziel, 'getarnt')) return false;
  if (!ziel.busch || stand.takt < ziel.enttarntBis) return true;
  return stand.einheiten.some((e) => e.team === team && lebt(e) && (e.busch === ziel.busch || abstand(e, ziel) < 1.6));
}

/** Rüstung 0 lässt alles durch, 100 die Hälfte, 200 ein Drittel. */
export const nachAbwehr = (menge: number, abwehr: number): number => (menge * 100) / (100 + Math.max(0, abwehr));

export function schadenZufuegen(l: Lauf, von: Einheit, ziel: Einheit, roh: number, typ: 'koerper' | 'magie'): void {
  if (!lebt(ziel) || l.stand.kampf.phase === 'vorbei') return;
  const menge = nachAbwehr(roh, typ === 'koerper' ? ziel.werte.ruestung : ziel.werte.widerstand) * (1 - staerke(ziel, 'abwehr'));
  let rest = menge;
  for (const z of ziel.zustaende) {
    if (z.art !== 'schild') continue;
    const block = Math.min(z.staerke, rest);
    z.staerke -= block;
    rest -= block;
  }
  ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'schild' || z.staerke > 1e-6);
  const verloren = Math.min(rest, ziel.leben);
  ziel.leben -= verloren;
  ziel.letzterSchaden = l.stand.takt;
  von.statistik.schaden += menge;
  ziel.statistik.erlitten += verloren;
  pulsGeben(l, ziel, ((pulsdaten(ziel)?.jeLebensprozent ?? 0) * verloren * 100) / ziel.werte.leben);
  l.ereignisse.push({ art: 'schaden', einheit: von.id, ziel: ziel.id, menge, typ, geblockt: menge - rest });
  if (ziel.leben <= 1e-6) stuerzen(l, ziel, von);
}

function stuerzen(l: Lauf, e: Einheit, durch: Einheit): void {
  Object.assign(e, {
    leben: 0, gefallen: l.stand.takt, belebung: 0, weg: [], auftrag: 'nichts', auftragsziel: null, angriffsziel: null,
    handlung: null, vormerkung: null, verschiebung: null, zustaende: [], spur: null,
  });
  if (pulsdaten(e)) e.mana = 0;
  durch.statistik.kills++;
  l.ereignisse.push({ art: 'gefallen', einheit: e.id, durch: durch.id });
}

export function heilen(l: Lauf, von: Einheit, ziel: Einheit, menge: number): void {
  if (!lebt(ziel)) return;
  const wirklich = Math.min(menge, ziel.werte.leben - ziel.leben);
  if (wirklich <= 0) return;
  ziel.leben += wirklich;
  von.statistik.heilung += wirklich;
  l.ereignisse.push({ art: 'heilung', ziel: ziel.id, menge: wirklich });
}

const KONTROLLE: readonly Zustandsart[] = ['betaeubt', 'verwurzelt', 'verlangsamt'];

export function zustandGeben(l: Lauf, von: Einheit, ziel: Einheit, art: Zustandsart, dauer: number, wert = 1): void {
  if (!lebt(ziel)) return;
  if (KONTROLLE.includes(art) && hat(ziel, 'unaufhaltsam')) return;
  const bis = l.stand.takt + inTakten(dauer);
  const gleich = ziel.zustaende.find((z) => z.art === art && z.von === von.id && art !== 'schild' && z.staerke === wert);
  if (gleich) gleich.bis = Math.max(gleich.bis, bis);
  else ziel.zustaende.push({ art, bis, staerke: wert, von: von.id });
  if (art === 'unaufhaltsam') ziel.zustaende = ziel.zustaende.filter((z) => !KONTROLLE.includes(z.art));
  // In der neuen Form sind die getauschten Fähigkeiten sofort bereit
  if (art === 'verwandelt') for (const t of TASTEN) if (kampfdaten(ziel).verwandelt?.[t]) ziel.bereitAb[t] = l.stand.takt;
  l.ereignisse.push({ art: 'zustand', ziel: ziel.id, zustand: art });
}

/** Weitester freier Punkt in einer Richtung, ohne durch eine Mauer zu gehen. */
export function gleitenBis(nav: Navigation, von: Punkt, richtung: Punkt, weite: number): Punkt {
  const schritt = 0.1;
  let p = { x: von.x, z: von.z };
  for (let d = schritt; d < weite + schritt; d += schritt) {
    const s = Math.min(d, weite);
    const q = { x: von.x + richtung.x * s, z: von.z + richtung.z * s };
    if (!nav.istFrei(q)) break;
    p = q;
  }
  return p;
}

export function richtungNach(a: Punkt, b: Punkt, ersatz: Punkt): Punkt {
  const d = abstand(a, b);
  return d < 1e-6 ? { x: ersatz.x, z: ersatz.z } : { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
}

function stossen(l: Lauf, von: Einheit, ziel: Einheit, w: Extract<Wirkung, { art: 'stoss' }>, ursprung: Punkt): void {
  if (!lebt(ziel) || hat(ziel, 'unaufhaltsam')) return;
  const weg = richtungNach(ursprung, ziel, { x: von.blickX, z: von.blickZ });
  const r = w.richtung === 'weg' ? weg : richtungNach(ziel, von, weg);
  // Beim Heranziehen bleibt eine Armlänge Abstand
  const weite = w.richtung === 'weg' ? w.weite : Math.min(w.weite, abstand(von, ziel) - 1.3);
  if (weite <= 0) return;
  const nach = w.richtung === 'weg'
    ? gleitenBis(l.navigation, ziel, r, weite)
    : l.navigation.naechsterFreierPunkt({ x: ziel.x + r.x * weite, z: ziel.z + r.z * weite });
  ziel.handlung = null;
  ziel.verschiebung = {
    eigen: false, von: { x: ziel.x, z: ziel.z }, nach, beginn: l.stand.takt, ende: l.stand.takt + inTakten(w.dauer), taste: null, nr: 0,
    verwandelt: false, getroffen: [],
  };
}

/**
 * Wendet eine Liste von Wirkungen an. `ursprung` bestimmt, von wo ein Stoß kommt,
 * `vorrat` ist der von der Fähigkeit verbrauchte Vorrat.
 */
export function wirken(l: Lauf, von: Einheit, ziel: Einheit, liste: readonly Wirkung[], ursprung: Punkt, vorrat = 0): void {
  for (const w of liste) {
    if (!lebt(ziel)) return;
    switch (w.art) {
      case 'schaden':
        schadenZufuegen(l, von, ziel, w.grund + (w.angriff ?? 0) * von.werte.angriff + (w.macht ?? 0) * von.werte.macht, w.typ);
        break;
      case 'heilung':
        heilen(l, von, ziel, w.menge);
        break;
      case 'zustand':
        zustandGeben(l, von, ziel, w.zustand, w.dauer + (w.jeVorrat ?? 0) * vorrat, w.staerke);
        break;
      case 'sammeln':
        von.vorrat = Math.min(w.hoechstens, von.vorrat + 1);
        l.ereignisse.push({ art: 'gesammelt', einheit: von.id, ziel: ziel.id, vorrat: von.vorrat });
        break;
      case 'manaraub': {
        // Ein Puls lässt sich nicht klauen
        const menge = pulsdaten(ziel) ? 0 : Math.min(w.menge, ziel.mana);
        ziel.mana -= menge;
        von.mana = Math.min(von.werte.mana, von.mana + menge);
        l.ereignisse.push({ art: 'manaraub', einheit: von.id, ziel: ziel.id, menge });
        break;
      }
      case 'puls':
        pulsGeben(l, von, w.menge);
        break;
      case 'stoss':
        stossen(l, von, ziel, w, ursprung);
        break;
    }
  }
}

/** Treffer einer Fähigkeit bei einem Gegner, samt passiver Fähigkeit des Angreifers. */
export function faehigkeitTrifft(l: Lauf, von: Einheit, ziel: Einheit, liste: readonly Wirkung[], ursprung: Punkt, vorrat = 0): void {
  if (!lebt(ziel)) return;
  const immun = hat(ziel, 'unaufhaltsam');
  wirken(l, von, ziel, liste, ursprung, vorrat);
  const p = kampfdaten(von).passive;
  if (p.art === 'markieren') zustandGeben(l, von, ziel, 'markiert', p.dauer);
  const kontrolle = liste.some((w) => w.art === 'stoss' || (w.art === 'zustand' && (w.zustand === 'betaeubt' || w.zustand === 'verwurzelt')));
  if (p.art === 'beiKontrolle' && kontrolle && !immun && lebt(von) && l.stand.takt >= von.passiv.bis) {
    von.passiv.bis = l.stand.takt + inTakten(p.abklingzeit);
    wirken(l, von, von, p.wirkungen, von);
  }
}

export function angriffTrifft(l: Lauf, von: Einheit, ziel: Einheit): void {
  if (!lebt(ziel)) return;
  if (hat(von, 'geblendet')) {
    l.ereignisse.push({ art: 'daneben', einheit: von.id, ziel: ziel.id });
    return;
  }
  const p = kampfdaten(von).passive;
  const wirkungen: Wirkung[] = [{ art: 'schaden', typ: 'koerper', grund: 0, angriff: 1 }];
  let verstaerkt = false;
  if (p.art === 'markieren') {
    const i = ziel.zustaende.findIndex((z) => z.art === 'markiert' && z.von === von.id);
    if (i >= 0) {
      ziel.zustaende.splice(i, 1);
      verstaerkt = true;
    }
  } else if (p.art === 'jederNte') {
    von.passiv.zaehler = (von.passiv.zaehler + 1) % p.n;
    verstaerkt = von.passiv.zaehler === 0;
  } else if (p.art === 'puls') {
    verstaerkt = von.mana >= p.ab || hat(von, 'ausgerastet');
  } else if (p.art === 'stapeln') {
    if (l.stand.takt >= von.passiv.bis) von.passiv.zaehler = 0;
    von.passiv.zaehler = Math.min(p.hoechstens, von.passiv.zaehler + 1);
    von.passiv.bis = l.stand.takt + inTakten(p.dauer);
    von.zustaende = von.zustaende.filter((z) => z.art !== p.zustand);
    von.zustaende.push({ art: p.zustand, bis: von.passiv.bis, staerke: p.jeStapel * von.passiv.zaehler, von: von.id });
  }
  if (verstaerkt && 'bonus' in p) wirkungen.push(...p.bonus);
  l.ereignisse.push({ art: 'angriffTrifft', einheit: von.id, ziel: ziel.id, verstaerkt });
  wirken(l, von, ziel, wirkungen, von);
  if (p.art !== 'puls' || !hat(von, 'ausgerastet')) return;
  // Wer ausrastet, trifft alle, die in der Nähe stehen
  for (const e of l.stand.einheiten) {
    if (e.team !== von.team && e.id !== ziel.id && lebt(e) && abstand(e, von) <= p.ausraster.radius) wirken(l, von, e, wirkungen, von);
  }
}

/** Angriff nach dem Ausholen: Nahkämpfer treffen sofort, Fernkämpfer schicken ein Geschoss los. */
export function angriffAusfuehren(l: Lauf, von: Einheit, ziel: Einheit): void {
  von.enttarntBis = l.stand.takt + inTakten(1);
  if (von.werte.reichweite < FERNKAMPF_AB) {
    angriffTrifft(l, von, ziel);
    return;
  }
  const r = richtungNach(von, ziel, { x: von.blickX, z: von.blickZ });
  const id = l.stand.naechsteId++;
  l.stand.geschosse.push({
    id, von: von.id, team: von.team, bild: kampfdaten(von).angriffsbild!, x: von.x + r.x * 0.6, z: von.z + r.z * 0.6,
    richtungX: r.x, richtungZ: r.z, tempo: ANGRIFFSGESCHOSS_TEMPO, radius: 0.2, rest: 60, verfolgt: ziel.id, taste: null, nr: 0,
    verwandelt: false, trumpf: false, gruppe: id, getroffen: [],
  });
}

export function begrenzt(von: Punkt, ziel: Punkt, weite: number, blick: Punkt): Punkt {
  const d = abstand(von, ziel);
  if (d <= weite) return { x: ziel.x, z: ziel.z };
  const r = richtungNach(von, ziel, blick);
  return { x: von.x + r.x * weite, z: von.z + r.z * weite };
}

/** Löst alle Bausteine einer Fähigkeit aus. */
export function faehigkeitAusfuehren(l: Lauf, e: Einheit, taste: Taste, verwandelt: boolean, zielRoh: Punkt): void {
  const f = faehigkeit(e, taste, verwandelt);
  const blick = { x: e.blickX, z: e.blickZ };
  const ziel = f.reichweite > 0 ? begrenzt(e, zielRoh, f.reichweite, blick) : { x: zielRoh.x, z: zielRoh.z };
  const r = richtungNach(e, zielRoh, blick);
  e.enttarntBis = l.stand.takt + inTakten(1);
  l.ereignisse.push({ art: 'faehigkeitWirkt', einheit: e.id, taste, verwandelt, ziel });
  const vorrat = f.verbrauchtVorrat ? e.vorrat : 0;
  if (f.verbrauchtVorrat) e.vorrat = 0;
  f.bausteine.forEach((b, nr) => bausteinAusfuehren(l, e, { taste, nr, verwandelt }, b, ziel, r, vorrat));
}

function bausteinAusfuehren(l: Lauf, e: Einheit, her: Herkunft, b: Baustein, ziel: Punkt, r: Punkt, vorrat: number): void {
  const { stand, navigation } = l;
  switch (b.art) {
    case 'geschoss': {
      const anzahl = b.anzahl ?? 1;
      const gruppe = stand.naechsteId;
      const trumpf = !!b.trumpf && ++e.trumpf % b.trumpf.n === 0;
      for (let i = 0; i < anzahl; i++) {
        const w = anzahl > 1 ? ((i / (anzahl - 1) - 0.5) * (b.faecher ?? 0) * Math.PI) / 180 : 0;
        const x = r.x * Math.cos(w) - r.z * Math.sin(w);
        const z = r.x * Math.sin(w) + r.z * Math.cos(w);
        stand.geschosse.push({
          id: stand.naechsteId++, von: e.id, team: e.team, bild: trumpf ? b.trumpf!.bild : b.bild, x: e.x + x * 0.4, z: e.z + z * 0.4, richtungX: x, richtungZ: z,
          tempo: b.tempo, radius: b.radius, rest: b.reichweite, verfolgt: null, ...her, trumpf, gruppe, getroffen: [],
        });
      }
      return;
    }
    case 'flaeche':
      flaecheLegen(l, e, her, b, b.ort === 'ziel' ? ziel : e, r, vorrat);
      return;
    case 'spur':
      e.spur = { ...her, bis: stand.takt + inTakten(b.dauer), letzte: { x: e.x, z: e.z } };
      return;
    case 'sprung': {
      const weite = b.ueberMauern ? Math.min(b.weite, abstand(e, ziel)) : b.weite;
      const nach = b.ueberMauern
        ? navigation.naechsterFreierPunkt({ x: e.x + r.x * weite, z: e.z + r.z * weite })
        : gleitenBis(navigation, e, r, weite);
      e.blickX = r.x;
      e.blickZ = r.z;
      e.verschiebung = {
        eigen: true, von: { x: e.x, z: e.z }, nach, beginn: stand.takt,
        // Kurze Sprünge brauchen trotzdem etwas Zeit, sonst wirkt die Landung wie ein Fehler
        ende: stand.takt + inTakten(Math.max(0.12, (b.ueberMauern ? 0.25 : 0) + abstand(e, nach) / b.tempo)), ...her, getroffen: [],
      };
      return;
    }
    case 'selbst':
      wirken(l, e, e, b.wirkungen, e);
      return;
    case 'partner':
      for (const p of stand.einheiten) {
        if (p.team === e.team && p.id !== e.id && abstand(p, e) <= b.radius) wirken(l, e, p, b.wirkungen, e);
      }
      return;
  }
}

function flaecheLegen(l: Lauf, e: Einheit, { taste, nr, verwandelt }: Herkunft, d: FlaechenDaten, ort: Punkt, r: Punkt, vorrat = 0): void {
  const { stand } = l;
  stand.flaechen.push({
    id: stand.naechsteId++, von: e.id, team: e.team, taste, nr, verwandelt, x: ort.x, z: ort.z, richtungX: r.x, richtungZ: r.z,
    beginn: stand.takt, naechsteWelle: d.verzoegerung > 0 ? stand.takt + inTakten(d.verzoegerung) : stand.takt, wellen: d.wellen ?? 1, vorrat,
  });
}

/** Legt hinter einer Figur mit laufender Spur die nächste Fläche, sobald sie weit genug gekommen ist. */
export function spurSchritt(l: Lauf, e: Einheit): void {
  const s = e.spur;
  if (!s) return;
  if (l.stand.takt >= s.bis) {
    e.spur = null;
    return;
  }
  const b = bausteinVon<'spur'>(e, s);
  if (abstand(e, s.letzte) < b.alleMeter) return;
  const r = richtungNach(s.letzte, e, { x: e.blickX, z: e.blickZ });
  flaecheLegen(l, e, s, b.flaeche, s.letzte, r);
  s.letzte = { x: e.x, z: e.z };
}

/** Daten zu einer Fläche im Spielstand. Flächen aus Sprüngen stehen unter `landung`. */
export function flaechenDaten(stand: Spielstand, f: Herkunft & { von: number }): FlaechenDaten & { mitgehend: boolean } {
  const e = stand.einheiten.find((u) => u.id === f.von)!;
  const b = faehigkeit(e, f.taste, f.verwandelt).bausteine[f.nr];
  if (b.art === 'flaeche') return { ...b, mitgehend: b.ort === 'mitgehend' };
  if (b.art === 'spur') return { ...b.flaeche, mitgehend: false };
  if (b.art === 'sprung' && b.landung) return { ...b.landung, mitgehend: false };
  throw new Error('Zu dieser Fläche fehlen die Daten.');
}

export function inForm(d: FlaechenDaten, f: Pick<Flaeche, 'x' | 'z' | 'richtungX' | 'richtungZ'>, p: Punkt, rand = TREFFER_RADIUS * 0.6): boolean {
  const weite = abstand(f, p);
  if (weite > d.form.radius + rand) return false;
  if (d.form.art === 'kreis' || weite < 0.6) return true;
  const cos = ((p.x - f.x) * f.richtungX + (p.z - f.z) * f.richtungZ) / weite;
  return Math.acos(Math.min(1, Math.max(-1, cos))) <= ((d.form.grad / 2) * Math.PI) / 180 + Math.atan2(rand, weite);
}

export function flaechenSchritt(l: Lauf): void {
  const { stand } = l;
  stand.flaechen = stand.flaechen.filter((f) => {
    const von = stand.einheiten.find((e) => e.id === f.von)!;
    const d = flaechenDaten(stand, f);
    if ((d.mitgehend || d.nurLebend) && !lebt(von)) return false;
    if (d.mitgehend) {
      f.x = von.x;
      f.z = von.z;
    }
    if (stand.takt < f.naechsteWelle) return true;
    f.wellen--;
    f.naechsteWelle += inTakten(d.abstand ?? 1);
    l.ereignisse.push({
      art: 'welle', einheit: f.von, taste: f.taste, nr: f.nr, verwandelt: f.verwandelt, x: f.x, z: f.z, richtungX: f.richtungX, richtungZ: f.richtungZ, uebrig: f.wellen,
    });
    for (const e of stand.einheiten) {
      if (e.team === f.team || !lebt(e) || !inForm(d, f, e)) continue;
      faehigkeitTrifft(l, von, e, f.wellen === 0 && d.zuletzt ? [...d.treffer, ...d.zuletzt] : d.treffer, f, f.vorrat);
      if (d.jeTreffer) wirken(l, von, von, d.jeTreffer, von);
    }
    return f.wellen > 0;
  });
}

export function geschosseSchritt(l: Lauf): void {
  const { stand } = l;
  const nach = (id: number) => stand.einheiten.find((e) => e.id === id)!;
  stand.geschosse = stand.geschosse.filter((g) => {
    const von = nach(g.von);
    const weite = Math.min(g.tempo * TAKT, g.rest);
    const start = { x: g.x, z: g.z };
    if (g.verfolgt !== null) {
      const ziel = nach(g.verfolgt);
      if (!lebt(ziel)) return false;
      const d = abstand(g, ziel);
      if (d <= weite + TREFFER_RADIUS * 0.6) {
        l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: ziel.id, bild: g.bild, x: ziel.x, z: ziel.z });
        angriffTrifft(l, von, ziel);
        return false;
      }
      g.richtungX = (ziel.x - g.x) / d;
      g.richtungZ = (ziel.z - g.z) / d;
    }
    g.x += g.richtungX * weite;
    g.z += g.richtungZ * weite;
    g.rest -= weite;
    if (g.verfolgt !== null) return g.rest > 0;

    const b = bausteinVon<'geschoss'>(von, g);
    const treffer = stand.einheiten
      .filter((e) => e.team !== g.team && lebt(e) && !g.getroffen.includes(e.id)
        && abstand(naechsterPunktAufStrecke(start, g, e), e) <= g.radius + TREFFER_RADIUS)
      .sort((a, c) => abstand(start, a) - abstand(start, c));
    for (const e of treffer) {
      for (const h of stand.geschosse) if (h.gruppe === g.gruppe) h.getroffen.push(e.id);
      l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: e.id, bild: g.bild, x: e.x, z: e.z });
      faehigkeitTrifft(l, von, e, g.trumpf ? b.trumpf!.treffer : b.treffer, start);
      if (b.jeTreffer && lebt(von)) wirken(l, von, von, b.jeTreffer, von);
      if (!b.durchschlag) return false;
    }
    if (g.rest > 1e-6) return true;
    if (g.trumpf && !g.getroffen.length) {
      l.ereignisse.push({ art: 'trumpfDaneben', einheit: von.id, x: g.x, z: g.z });
      wirken(l, von, von, b.trumpf!.daneben, von);
    }
    return false;
  });
}

/** Rückt Sprünge und Stöße weiter. Liefert true, solange die Figur unterwegs ist. */
export function verschiebungSchritt(l: Lauf, e: Einheit): boolean {
  const v = e.verschiebung;
  if (!v) return false;
  const { stand } = l;
  const t = Math.min(1, (stand.takt - v.beginn + 1) / Math.max(1, v.ende - v.beginn));
  // Stöße bremsen ab, eigene Sprünge laufen gleichmäßig
  const s = v.eigen ? t : 1 - (1 - t) * (1 - t);
  e.x = v.von.x + (v.nach.x - v.von.x) * s;
  e.z = v.von.z + (v.nach.z - v.von.z) * s;
  const b = v.eigen ? bausteinVon<'sprung'>(e, v) : null;
  if (b?.treffer && b.durch) {
    for (const g of stand.einheiten) {
      if (g.team === e.team || !lebt(g) || v.getroffen.includes(g.id) || abstand(g, e) >= 1.35) continue;
      v.getroffen.push(g.id);
      faehigkeitTrifft(l, e, g, b.treffer, e);
    }
  } else if (b?.treffer) {
    const gegner = stand.einheiten
      .filter((g) => g.team !== e.team && lebt(g) && abstand(g, e) < 1.35)
      .sort((a, c) => abstand(e, a) - abstand(e, c))[0];
    if (gegner) {
      e.verschiebung = null;
      faehigkeitTrifft(l, e, gegner, b.treffer, e);
      // Nach dem Aufprall gleich weiterkämpfen
      if (e.auftrag !== 'angreifen' && lebt(gegner)) Object.assign(e, { auftrag: 'angreifen', angriffsziel: gegner.id, weg: [] });
      return false;
    }
  }
  if (t < 1) return true;
  e.verschiebung = null;
  if (b?.landung) flaecheLegen(l, e, { ...v, taste: v.taste! }, b.landung, e, { x: e.blickX, z: e.blickZ });
  return false;
}
