import { type AugmentDaten, SELTENHEITEN, teilPruefen } from '../ausruestung';
import { GOLD } from './gold';
import { PRISMA } from './prismatisch';
import { SILBER } from './silber';

export const AUGMENTS: readonly AugmentDaten[] = [...SILBER, ...GOLD, ...PRISMA];

const nachId = new Map(AUGMENTS.map((a) => [a.id, a]));
export function augmentNach(id: string): AugmentDaten {
  const a = nachId.get(id);
  if (!a) throw new Error(`Das Augment „${id}“ gibt es nicht.`);
  return a;
}

export function alleAugmentsPruefen(): string[] {
  const fehler = AUGMENTS.flatMap(teilPruefen);
  if (nachId.size !== AUGMENTS.length) fehler.push('Zwei Augments haben dieselbe Id.');
  for (const a of AUGMENTS) if (!(a.seltenheit in SELTENHEITEN)) fehler.push(`${a.id}: Die Seltenheit ${a.seltenheit} gibt es nicht.`);
  return fehler;
}
