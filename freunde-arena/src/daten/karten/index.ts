import type { KartenDaten } from '../../regeln/karte';
import { festzelt } from './festzelt';
import { frostlichtung } from './frostlichtung';
import { glutkammer } from './glutkammer';
import { herbsthof } from './herbsthof';
import { palmenoase } from './palmenoase';
import { seerosenteich } from './seerosenteich';

/** Auf diesen Karten wird gekämpft. Im Match wechseln sie jede Runde. */
export const KARTEN: readonly KartenDaten[] = [herbsthof, frostlichtung, palmenoase, glutkammer, seerosenteich];

export function karteNach(id: string): KartenDaten {
  const k = [...KARTEN, festzelt].find((x) => x.id === id);
  if (!k) throw new Error(`Karte „${id}“ gibt es nicht.`);
  return k;
}
