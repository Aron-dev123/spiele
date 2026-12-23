import { adiHue } from './adi-hue';
import { aron } from './aron';
import { bastue } from './bastue';
import { cedi } from './cedi';
import { chiggi } from './chiggi';
import { heiko } from './heiko';
import { j } from './j';
import { janko } from './janko';
import { joel } from './joel';
import { julian } from './julian';
import { kev } from './kev';
import { meggl } from './meggl';
import { robin } from './robin';
import { TESTCHAMPIONS } from './testfigur';
import { tim } from './tim';
import { type ChampionDaten, championPruefen } from './typen';

export type { ChampionDaten, Grundfigur } from './typen';

/** Alle Champions in der Reihenfolge der Auswahl. */
export const CHAMPIONS: readonly ChampionDaten[] = [
  aron, robin, meggl, adiHue, bastue, cedi, julian, heiko, joel, kev, chiggi, j, tim, janko,
];

const nachId = new Map([...CHAMPIONS, ...TESTCHAMPIONS].map((c) => [c.id, c]));

export function championNach(id: string): ChampionDaten {
  const c = nachId.get(id);
  if (!c) throw new Error(`Champion „${id}“ gibt es nicht.`);
  return c;
}

export function alleChampionsPruefen(): string[] {
  const fehler = [...CHAMPIONS, ...TESTCHAMPIONS].flatMap(championPruefen);
  if (nachId.size !== CHAMPIONS.length + TESTCHAMPIONS.length) fehler.push('Zwei Champions haben dieselbe Id.');
  if (new Set(CHAMPIONS.map((c) => c.name)).size !== CHAMPIONS.length) fehler.push('Zwei Champions haben denselben Namen.');
  return fehler;
}
