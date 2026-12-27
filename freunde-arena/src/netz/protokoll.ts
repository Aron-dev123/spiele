import type { Matchbefehl, Matchereignis, Matchstand } from '../regeln/match';
import type { Ereignis, Koennen } from '../regeln/typen';
import type { Unterschied } from './unterschied';

/** Zählt hoch, sobald sich an den Nachrichten etwas ändert. Verschiedene Fassungen spielen nicht zusammen. */
export const PROTOKOLL = 3;

export interface Mitspieler {
  platz: number;
  name: string;
  champion: string;
  host: boolean;
  /** Falsch, solange die Verbindung weg ist und der Computer für ihn spielt. */
  da: boolean;
}

/** Ein gerechneter Takt: was sich am Match geändert hat und welche Meldungen es dazu gab. */
export type Taktbericht = [aenderung: { [feld: string]: Unterschied } | null, match: Matchereignis[], kampf: Ereignis[][]];
/** Bis zu dieser Nummer sind die Befehle eines Gasts ausgeführt, und zwar seit diesem Takt. */
export type Quittung = [nr: number, takt: number];

export type Absage = 'fassung' | 'voll' | 'laeuft' | 'vorbei' | 'ersetzt';

export type VomGast =
  | { art: 'hallo'; protokoll: number; name: string; champion: string }
  /** Anderer Platz oder anderer Champion, solange kein Match läuft. Ist er schon vergeben, bleibt alles, wie es war. */
  | { art: 'wunsch'; platz?: number; champion?: string }
  /** Wieder da nach einem Abbruch. Der Schlüssel sagt, welcher Platz es war. */
  | { art: 'zurueck'; protokoll: number; schluessel: string }
  | { art: 'befehle'; nr: number; befehle: Matchbefehl[] }
  /** Schon ausgeschieden und keine Lust mehr zuzuschauen. */
  | { art: 'zumEndstand' }
  /** Lebenszeichen. Der Host schickt es zurück, daraus ergibt sich die Laufzeit. */
  | { art: 'puls'; zeit: number };

export type VomHost =
  | { art: 'absage'; grund: Absage }
  /** Wer im Raum ist. Kommt bei jeder Änderung. `raum` und `schluessel` braucht, wer nach einem Abbruch zurückwill. */
  | { art: 'raum'; raum: string; schluessel: string; ich: number; leute: Mitspieler[]; koennen: Koennen }
  /** Ein Match beginnt, oder man kommt in ein laufendes zurück. `stand` ist vollständig. */
  | { art: 'start'; ich: number; stand: Matchstand }
  | { art: 'takte'; takte: Taktbericht[]; quittungen?: Quittung[] }
  /** Jemand ist gegangen, für ihn spielt jetzt der Computer. */
  | { art: 'weg'; name: string }
  | { art: 'wiederDa'; name: string }
  | { art: 'puls'; zeit: number }
  /** Der Host macht zu. */
  | { art: 'schluss' };

/** Zufällige Kennung für Räume, Fenster und Schlüssel. */
export const kennung = (): string => [...crypto.getRandomValues(new Uint32Array(4))].map((x) => x.toString(36)).join('');
