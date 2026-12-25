import { type AugmentDaten, SELTENHEITEN, teilPruefen } from '../ausruestung';
import { GOLD } from './gold';
import { PRISMA } from './prismatisch';
import { SILBER } from './silber';

export const AUGMENTS: readonly AugmentDaten[] = [...SILBER, ...GOLD, ...PRISMA];
export const HOECHSTSTUFE = 3;

/**
 * Augments stehen im Spielstand als Text: `dickkopf` ist Stufe 1, `dickkopf+2` und `dickkopf+3` sind die Aufwertungen.
 * Jede Stufe ist ein fertiges Augment mit derselben Id. So müssen Kampfregeln und Anzeige nichts von Stufen wissen.
 */
export const mitStufe = (id: string, stufe: number): string => (stufe > 1 ? `${id}+${stufe}` : id);

type Gestuft = AugmentDaten & { stufe: number };
const nachId = new Map(AUGMENTS.flatMap((a): [string, Gestuft][] => [[a.id, { ...a, stufe: 1 }], ...a.stufen.map((x, i): [string, Gestuft] => [mitStufe(a.id, i + 2), { ...a, ...x, stufe: i + 2 }])]));
export function augmentNach(id: string): Gestuft {
  const a = nachId.get(id);
  if (!a) throw new Error(`Das Augment „${id}“ gibt es nicht.`);
  return a;
}

/** Offene Aufgaben lassen sich nicht aufwerten, erfüllte auch nicht. */
export const aufwertbar = (id: string): boolean => {
  const { aufgabe, stufe, stufen } = augmentNach(id);
  return !aufgabe && stufe <= stufen.length;
};
/** Dasselbe Augment so viele Stufen höher, höchstens bis zur letzten. */
export function aufgewertet(id: string, stufen = 1): string {
  const a = augmentNach(id);
  return mitStufe(a.id, Math.min(a.stufen.length + 1, a.stufe + stufen));
}

export function alleAugmentsPruefen(): string[] {
  const fehler = [...AUGMENTS, ...[...nachId.values()].filter((a) => a.stufe > 1)].flatMap(teilPruefen);
  if (nachId.size !== AUGMENTS.reduce((n, a) => n + 1 + a.stufen.length, 0)) fehler.push('Zwei Augments haben dieselbe Id.');
  for (const a of AUGMENTS) {
    if (!(a.seltenheit in SELTENHEITEN)) fehler.push(`${a.id}: Die Seltenheit ${a.seltenheit} gibt es nicht.`);
    if (a.stufen.length !== (a.aufgabe ? 1 : HOECHSTSTUFE - 1)) fehler.push(`${a.id}: Es braucht genau zwei Aufwertungen, bei einer Aufgabe eine Belohnung.`);
    if (a.aufgabe && !(a.aufgabe.ziel >= 2 && a.aufgabe.auftrag)) fehler.push(`${a.id}: Die Aufgabe ist falsch beschrieben.`);
  }
  return fehler;
}
