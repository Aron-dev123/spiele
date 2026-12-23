import type { Punkt } from './geometrie';
import type { ZufallsZustand } from './zufall';

/** Feste Zeitschritte: 60 Rechenschritte („Takte“) pro Sekunde. */
export const TAKTE_PRO_SEKUNDE = 60;
export const TAKT = 1 / TAKTE_PRO_SEKUNDE;

/**
 * Der einzige Weg, das Spiel zu beeinflussen. Mensch, Computer und später
 * Mitspieler im Netz schicken dieselben Befehle.
 */
export type Befehl =
  | { art: 'bewegen'; einheit: number; ziel: Punkt }
  | { art: 'angriffsbewegung'; einheit: number; ziel: Punkt }
  | { art: 'stopp'; einheit: number };

export type Steuerung = 'mensch' | 'computer';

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
  auftrag: 'nichts' | 'bewegen' | 'angriffsbewegung';
  weg: Punkt[];
  /** Meter pro Sekunde. */
  tempo: number;
  /** Id des Gebüschs, in dem die Figur steht. */
  busch: string | null;
}

/** Vollständiger Spielstand: nur einfache Daten, lässt sich als JSON speichern und übertragen. */
export interface Spielstand {
  version: 1;
  takt: number;
  karte: string;
  zufall: ZufallsZustand;
  einheiten: Einheit[];
}

/** Meldungen eines Takts an Grafik und Ton. */
export type Ereignis =
  | { art: 'losgelaufen'; einheit: number }
  | { art: 'angekommen'; einheit: number }
  | { art: 'buschBetreten'; einheit: number; busch: string }
  | { art: 'buschVerlassen'; einheit: number; busch: string };

export interface Platzbelegung {
  platz: number;
  champion: string;
  steuerung: Steuerung;
}
