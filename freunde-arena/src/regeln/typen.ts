import type { Taste, Werte, Wirkung, Zustandsart } from '../daten/faehigkeiten';
import type { Punkt } from './geometrie';
import type { ZufallsZustand } from './zufall';

/** Feste Zeitschritte: 60 Rechenschritte („Takte“) pro Sekunde. */
export const TAKTE_PRO_SEKUNDE = 60;
export const TAKT = 1 / TAKTE_PRO_SEKUNDE;
export const inTakten = (sekunden: number): number => Math.max(1, Math.round(sekunden * TAKTE_PRO_SEKUNDE));

/**
 * Der einzige Weg, das Spiel zu beeinflussen. Mensch, Computer und später
 * Mitspieler im Netz schicken dieselben Befehle.
 */
export type Befehl =
  | { art: 'bewegen'; einheit: number; ziel: Punkt }
  | { art: 'angreifen'; einheit: number; ziel: number }
  | { art: 'angriffsbewegung'; einheit: number; ziel: Punkt }
  | { art: 'faehigkeit'; einheit: number; taste: Taste; ziel: Punkt }
  | { art: 'stopp'; einheit: number };

export type Steuerung = 'mensch' | 'computer';

export interface Zustand {
  art: Zustandsart;
  /** Takt, ab dem der Zustand endet. */
  bis: number;
  staerke: number;
  /** Wer ihn ausgelöst hat. */
  von: number;
}

/** Welcher Baustein welcher Fähigkeit etwas ausgelöst hat. `verwandelt` merkt sich die Form, in der das war. */
export interface Herkunft {
  taste: Taste;
  nr: number;
  verwandelt: boolean;
}

/** Sprung aus eigener Kraft oder Stoß durch einen Gegner. */
export interface Verschiebung {
  eigen: boolean;
  von: Punkt;
  nach: Punkt;
  beginn: number;
  ende: number;
  /** Woher Treffer und Landung stammen, nur bei eigenen Sprüngen. */
  taste: Taste | null;
  nr: number;
  verwandelt: boolean;
  /** Wer auf dem Weg schon getroffen wurde. */
  getroffen: number[];
  /** Wurde die Figur geworfen? Dann steht hier, von wem, und `taste` und `nr` sagen, was bei der Landung passiert. */
  werfer: number | null;
  /** Scheitelhöhe des Flugs in Metern, nur fürs Bild. */
  hoch: number;
}

/** Etwas, das erst später wirkt, zum Beispiel eine Rechnung. */
export interface Nachwirkung {
  id: number;
  von: number;
  ziel: number;
  zeichen: string;
  beginn: number;
  /** Takt, in dem es wirkt. */
  faellig: number;
  wirkungen: Wirkung[];
}

/** Was die Figur gerade tut und wann es wirkt. */
export type Handlung =
  | { art: 'angriff'; ziel: number; beginn: number; wirkt: number }
  | { art: 'faehigkeit'; taste: Taste; verwandelt: boolean; ziel: Punkt; beginn: number; wirkt: number };

export interface Statistik {
  schaden: number;
  erlitten: number;
  heilung: number;
  kills: number;
}

export interface Einheit {
  id: number;
  /** Platz 0 bis 7 im Match. */
  platz: number;
  team: number;
  champion: string;
  steuerung: Steuerung;
  x: number;
  z: number;
  /** Blickrichtung als Vektor der Länge 1. */
  blickX: number;
  blickZ: number;
  auftrag: 'nichts' | 'bewegen' | 'angriffsbewegung' | 'angreifen';
  weg: Punkt[];
  /** Ziel der Angriffsbewegung, damit es nach einem Kampf unterwegs weitergeht. */
  auftragsziel: Punkt | null;
  werte: Werte;
  leben: number;
  /** Mana oder Puls, je nach Champion. */
  mana: number;
  zustaende: Zustand[];
  handlung: Handlung | null;
  verschiebung: Verschiebung | null;
  /** Takt, ab dem der nächste Angriff möglich ist. */
  angriffAb: number;
  angriffsziel: number | null;
  /** Nach „Stopp“ greift die Figur kurz nicht von selbst an. */
  ruheBis: number;
  /** Takt, ab dem jede Fähigkeit wieder bereit ist. */
  bereitAb: Record<Taste, number>;
  /** Kurz vor Ablauf gedrückte Fähigkeit: Sie startet, sobald es geht. */
  vormerkung: { taste: Taste; ziel: Punkt; bis: number } | null;
  /** Zähler der passiven Fähigkeit und Takt, bis zu dem er gilt. */
  passiv: { zaehler: number; bis: number };
  /** Gesammelte Stücke, die eine Fähigkeit später verbraucht. */
  vorrat: number;
  /** Zählt Geschosse, von denen jedes n-te ein Trumpf ist. */
  trumpf: number;
  /** Laufende Spur: Woher sie stammt, wann sie endet und wo die letzte Fläche liegt. */
  spur: (Herkunft & { bis: number; letzte: Punkt }) | null;
  /** Wen die Figur gerade auf dem Arm hat und bis wann höchstens. */
  traegt: (Herkunft & { ziel: number; bis: number }) | null;
  /** Id des Gebüschs, in dem die Figur steht. */
  busch: string | null;
  /** Nach einem Angriff aus dem Gebüsch kurz für alle sichtbar. */
  enttarntBis: number;
  letzterSchaden: number;
  /** Takt des Sturzes, null solange die Figur steht. */
  gefallen: number | null;
  /** Fortschritt der Wiederbelebung in Takten. */
  belebung: number;
  /** In dieser Runde schon wiederbelebt? Das geht nur einmal. */
  belebt: boolean;
  statistik: Statistik;
  /** Gedächtnis des Computerspielers. */
  computer: { denktAb: number; ziel: number | null; zuletztGesehen: Punkt | null };
}

/** Ein fliegendes Geschoss. Angriffe verfolgen ihr Ziel, Fähigkeiten fliegen geradeaus. */
export interface Geschoss {
  id: number;
  von: number;
  team: number;
  bild: string;
  x: number;
  z: number;
  richtungX: number;
  richtungZ: number;
  tempo: number;
  radius: number;
  /** Restliche Flugstrecke in Metern. */
  rest: number;
  /** Ziel eines Angriffs, null bei Fähigkeiten. */
  verfolgt: number | null;
  taste: Taste | null;
  nr: number;
  verwandelt: boolean;
  trumpf: boolean;
  /** Geschosse eines Fächers gehören zusammen und treffen jeden Gegner nur einmal. */
  gruppe: number;
  getroffen: number[];
}

/** Eine wirkende oder angekündigte Fläche am Boden. */
export interface Flaeche extends Herkunft {
  id: number;
  von: number;
  team: number;
  x: number;
  z: number;
  richtungX: number;
  richtungZ: number;
  beginn: number;
  naechsteWelle: number;
  wellen: number;
  /** Vorrat, den die Fähigkeit beim Auslösen verbraucht hat. */
  vorrat: number;
}

export interface Kampf {
  phase: 'vorbereitung' | 'laeuft' | 'vorbei';
  /** Takt, in dem die Phase begonnen hat. */
  seit: number;
  /** Takt, in dem der Kampf beginnt. */
  beginn: number;
  sieger: number | null;
}

/** Vollständiger Spielstand: nur einfache Daten, lässt sich als JSON speichern und übertragen. */
export interface Spielstand {
  version: 5;
  takt: number;
  karte: string;
  zufall: ZufallsZustand;
  naechsteId: number;
  kampf: Kampf;
  einheiten: Einheit[];
  geschosse: Geschoss[];
  flaechen: Flaeche[];
  spaeter: Nachwirkung[];
}

export type Ablehnung = 'abklingzeit' | 'mana' | 'verwurzelt' | 'ausgerastet' | 'verwirrt' | 'haendeVoll';

/** Meldungen eines Takts an Grafik und Ton. */
export type Ereignis =
  | { art: 'losgelaufen'; einheit: number }
  | { art: 'angekommen'; einheit: number }
  | { art: 'buschBetreten'; einheit: number; busch: string }
  | { art: 'buschVerlassen'; einheit: number; busch: string }
  | { art: 'kampfBeginnt' }
  | { art: 'kampfVorbei'; sieger: number }
  /** `dauer` in Sekunden bis zum Treffer. */
  | { art: 'angriffBeginnt'; einheit: number; ziel: number; dauer: number }
  | { art: 'angriffTrifft'; einheit: number; ziel: number; verstaerkt: boolean }
  /** Der Angreifer ist geblendet und trifft nicht. */
  | { art: 'daneben'; einheit: number; ziel: number }
  | { art: 'faehigkeitBeginnt'; einheit: number; taste: Taste; verwandelt: boolean; dauer: number }
  | { art: 'faehigkeitWirkt'; einheit: number; taste: Taste; verwandelt: boolean; ziel: Punkt }
  | { art: 'abgebrochen'; einheit: number }
  | { art: 'abgelehnt'; einheit: number; taste: Taste; grund: Ablehnung }
  | ({ art: 'welle'; einheit: number; x: number; z: number; richtungX: number; richtungZ: number; uebrig: number } & Herkunft)
  | { art: 'geschossTrifft'; einheit: number; ziel: number; bild: string; x: number; z: number }
  /** Ein Trumpf ist ausgeflogen, ohne jemanden zu treffen. */
  | { art: 'trumpfDaneben'; einheit: number; x: number; z: number }
  | { art: 'schaden'; einheit: number; ziel: number; menge: number; typ: 'koerper' | 'magie'; geblockt: number }
  | { art: 'heilung'; ziel: number; menge: number }
  | { art: 'manaraub'; einheit: number; ziel: number; menge: number }
  | { art: 'gesammelt'; einheit: number; ziel: number; vorrat: number }
  | { art: 'pauseBeginnt'; einheit: number }
  | { art: 'rastetAus'; einheit: number }
  | { art: 'zustand'; ziel: number; zustand: Zustandsart }
  /** Ein Gegner wurde auf dem Weg eines Sprungs oder einer Fahrt erwischt. */
  | { art: 'sprungTrifft'; einheit: number; ziel: number; taste: Taste; verwandelt: boolean; x: number; z: number }
  /** Etwas wirkt erst in `dauer` Sekunden. */
  | { art: 'aufgetischt'; einheit: number; ziel: number; zeichen: string; dauer: number }
  | { art: 'faellig'; einheit: number; ziel: number; zeichen: string }
  | { art: 'gepackt'; einheit: number; ziel: number }
  | { art: 'insLeere'; einheit: number }
  | { art: 'geworfen'; einheit: number; ziel: number; x: number; z: number }
  | { art: 'losgelassen'; einheit: number; ziel: number }
  | { art: 'gefallen'; einheit: number; durch: number }
  | { art: 'belebt'; einheit: number; durch: number };

export interface Platzbelegung {
  platz: number;
  champion: string;
  steuerung: Steuerung;
}
