import { championNach } from '../daten/champions';
import { karteNach } from '../daten/karten';
import { type Punkt, abstand } from './geometrie';
import { type KartenDaten, inBusch } from './karte';
import { Navigation } from './navigation';
import {
  type Befehl, type Einheit, type Ereignis, type Platzbelegung, type Spielstand, type Steuerung, TAKT,
} from './typen';
import { ganzeZahl, zufallAusStartwert } from './zufall';

export const FIGUREN_RADIUS = 0.55;
export const PLAETZE = 8;

/** Die Karten ändern sich nie, deshalb reicht eine Wegfindung je Karte. */
const navigationen = new Map<string, Navigation>();
export function navigationFuer(karte: KartenDaten): Navigation {
  let n = navigationen.get(karte.id);
  if (!n) navigationen.set(karte.id, (n = new Navigation(karte, FIGUREN_RADIUS)));
  return n;
}

export interface SpielEinstellung {
  startwert: number;
  karte: string;
  belegung: Platzbelegung[];
}

export class Simulation {
  readonly karte: KartenDaten;
  readonly navigation: Navigation;
  readonly stand: Spielstand;

  private constructor(stand: Spielstand) {
    this.stand = stand;
    this.karte = karteNach(stand.karte);
    this.navigation = navigationFuer(this.karte);
  }

  static neu(e: SpielEinstellung): Simulation {
    const karte = karteNach(e.karte);
    const zufall = zufallAusStartwert(e.startwert);
    const plaetze = new Set<number>();
    const champions = new Set<string>();
    const teams = [...new Set(e.belegung.map((b) => Math.floor(b.platz / 2)))];
    if (teams.length > karte.startfelder.length) throw new Error('Mehr Teams als Startseiten auf der Karte.');
    // Welche Seite ein Team bekommt, entscheidet der Zufall aus dem Startwert.
    const versatz = ganzeZahl(zufall, karte.startfelder.length);
    const einheiten = e.belegung.map((b, id): Einheit => {
      if (!Number.isInteger(b.platz) || b.platz < 0 || b.platz >= PLAETZE) throw new Error(`Platz ${b.platz} gibt es nicht.`);
      if (plaetze.has(b.platz)) throw new Error(`Platz ${b.platz} ist doppelt vergeben.`);
      if (champions.has(b.champion)) throw new Error(`${b.champion} ist schon im Match.`);
      plaetze.add(b.platz);
      champions.add(b.champion);
      const team = Math.floor(b.platz / 2);
      const felder = karte.startfelder[(teams.indexOf(team) + versatz) % karte.startfelder.length];
      const start = felder[b.platz % 2];
      const l = Math.max(1e-6, abstand(start, { x: 0, z: 0 }));
      return {
        id, platz: b.platz, team, champion: b.champion, steuerung: b.steuerung,
        x: start.x, z: start.z, blickX: -start.x / l, blickZ: -start.z / l,
        auftrag: 'nichts', weg: [], tempo: championNach(b.champion).werte.tempo, busch: null,
      };
    });
    return new Simulation({ version: 1, takt: 0, karte: e.karte, zufall, einheiten });
  }

  speichern(): string {
    return JSON.stringify(this.stand);
  }

  static laden(text: string): Simulation {
    const stand = JSON.parse(text) as Spielstand;
    if (stand.version !== 1) throw new Error('Dieser Spielstand stammt aus einer anderen Version.');
    return new Simulation(stand);
  }

  einheit(id: number): Einheit | undefined {
    return this.stand.einheiten.find((e) => e.id === id);
  }

  /** Übergibt einen Platz an Mensch oder Computer, auch mitten im Match. */
  steuerungSetzen(platz: number, steuerung: Steuerung): void {
    const e = this.stand.einheiten.find((u) => u.platz === platz);
    if (!e) throw new Error(`Platz ${platz} ist nicht belegt.`);
    e.steuerung = steuerung;
  }

  /** Rechnet genau einen Takt weiter. */
  schritt(befehle: readonly Befehl[]): Ereignis[] {
    const ereignisse: Ereignis[] = [];
    for (const b of befehle) this.ausfuehren(b, ereignisse);
    for (const e of this.stand.einheiten) {
      this.bewegen(e, ereignisse);
      this.buschPruefen(e, ereignisse);
    }
    this.stand.takt++;
    return ereignisse;
  }

  /** Ungültige Befehle werden still verworfen: Später kommen sie aus dem Netz. */
  private ausfuehren(b: Befehl, ereignisse: Ereignis[]): void {
    const e = this.einheit(b.einheit);
    if (!e) return;
    switch (b.art) {
      case 'stopp':
        e.weg = [];
        e.auftrag = 'nichts';
        return;
      case 'bewegen':
      case 'angriffsbewegung': {
        if (!b.ziel || !Number.isFinite(b.ziel.x) || !Number.isFinite(b.ziel.z)) return;
        const stand = e.weg.length === 0;
        e.weg = this.navigation.findeWeg(e, b.ziel);
        e.auftrag = e.weg.length ? b.art : 'nichts';
        if (stand && e.weg.length) ereignisse.push({ art: 'losgelaufen', einheit: e.id });
        return;
      }
    }
  }

  private bewegen(e: Einheit, ereignisse: Ereignis[]): void {
    let rest = e.tempo * TAKT;
    while (rest > 0 && e.weg.length) {
      const ziel: Punkt = e.weg[0];
      const dx = ziel.x - e.x;
      const dz = ziel.z - e.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 1e-9) {
        e.blickX = dx / d;
        e.blickZ = dz / d;
      }
      if (d <= rest) {
        e.x = ziel.x;
        e.z = ziel.z;
        rest -= d;
        e.weg.shift();
        if (!e.weg.length) {
          e.auftrag = 'nichts';
          ereignisse.push({ art: 'angekommen', einheit: e.id });
        }
      } else {
        e.x += e.blickX * rest;
        e.z += e.blickZ * rest;
        rest = 0;
      }
    }
  }

  private buschPruefen(e: Einheit, ereignisse: Ereignis[]): void {
    const jetzt = this.karte.buesche.find((b) => inBusch(b, e))?.id ?? null;
    if (jetzt === e.busch) return;
    if (e.busch) ereignisse.push({ art: 'buschVerlassen', einheit: e.id, busch: e.busch });
    if (jetzt) ereignisse.push({ art: 'buschBetreten', einheit: e.id, busch: jetzt });
    e.busch = jetzt;
  }
}
