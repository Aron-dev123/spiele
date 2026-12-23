import type { KartenDaten } from '../../regeln/karte';
import { herbsthof } from './herbsthof';

export const KARTEN: readonly KartenDaten[] = [herbsthof];

export function karteNach(id: string): KartenDaten {
  const k = KARTEN.find((x) => x.id === id);
  if (!k) throw new Error(`Karte „${id}“ gibt es nicht.`);
  return k;
}
