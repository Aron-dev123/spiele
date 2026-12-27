import type { Matchbefehl, Matchereignis, Matchstand } from '../regeln/match';
import type { Ereignis } from '../regeln/typen';
import type { Unterschied } from './unterschied';

/** Zählt hoch, sobald sich an den Nachrichten etwas ändert. Verschiedene Fassungen spielen nicht zusammen. */
export const PROTOKOLL = 1;

/** Mit wem jemand spielen möchte: im Team des Hosts oder dagegen. */
export type Seitenwunsch = 'mit' | 'gegen';

export interface Mitspieler {
  platz: number;
  name: string;
  champion: string;
}

/** Ein gerechneter Takt: was sich am Match geändert hat und welche Meldungen es dazu gab. */
export type Taktbericht = [aenderung: { [feld: string]: Unterschied } | null, match: Matchereignis[], kampf: Ereignis[][]];

export type Absage = 'fassung' | 'voll' | 'vergeben' | 'laeuft';

export type VomGast =
  | { art: 'hallo'; protokoll: number; name: string; champion: string; wunsch: Seitenwunsch }
  | { art: 'befehle'; befehle: Matchbefehl[] }
  /** Schon ausgeschieden und keine Lust mehr zuzuschauen. */
  | { art: 'zumEndstand' };

export type VomHost =
  | { art: 'absage'; grund: Absage }
  /** Wer im Raum ist. Kommt bei jeder Änderung. */
  | { art: 'raum'; ich: number; leute: Mitspieler[] }
  /** Ein Match beginnt, `stand` ist vollständig. */
  | { art: 'start'; ich: number; stand: Matchstand }
  | { art: 'takte'; takte: Taktbericht[] }
  /** Jemand ist gegangen, für ihn spielt jetzt der Computer. */
  | { art: 'weg'; name: string }
  /** Der Host macht zu. */
  | { art: 'schluss' };
