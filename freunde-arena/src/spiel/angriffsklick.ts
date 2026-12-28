import { hat } from '../regeln/kampf';
import { type Punkt, abstand } from '../regeln/geometrie';
import type { Attrappe, Einheit } from '../regeln/typen';

/** So weit neben einem Gegner darf man klicken, wenn er für die Figur noch außer Reichweite ist, in Metern. */
const NEBEN = 3;

/**
 * Angriffsklick auf den Boden: Welcher Gegner ist gemeint? Der nächste an der Maus, nicht der nächste
 * an der Figur. In Frage kommt, wer ohnehin angegriffen würde oder wer dicht am Klick steht. `sichtbar`
 * enthält nur Gegner, die man gerade sieht.
 */
export function zielAnDerMaus(ich: Einheit, maus: Punkt, sichtbar: readonly (Einheit | Attrappe)[]): number | null {
  // So weit sucht die Figur auch von selbst, siehe `angreifen` in simulation.ts
  const suchweite = Math.max(5, ich.werte.reichweite + 1.5);
  let bester = Infinity;
  let wer: number | null = null;
  for (const g of sichtbar) {
    if (g.team === ich.team || ('zustaende' in g && hat(g, 'entrueckt'))) continue;
    const d = abstand(g, maus);
    if (d >= bester || (d > NEBEN && abstand(g, ich) > suchweite)) continue;
    bester = d;
    wer = g.id;
  }
  return wer;
}
