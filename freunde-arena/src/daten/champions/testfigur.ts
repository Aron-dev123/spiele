import { TESTKLASSEN, type Testklasse } from '../testklassen';
import type { ChampionDaten } from './typen';

/**
 * Platzhalter, bis ein Freund ausgearbeitet und freigegeben ist. Aussehen und
 * Klasse sagen nichts über die Person aus: Sie dienen nur zum Ausprobieren.
 */
export function testfigur(id: string, name: string, klasse: Testklasse, figur: ChampionDaten['figur']): ChampionDaten {
  return {
    id, name, status: 'testfigur', titel: null, geschichte: null, sprueche: [],
    staerke: null, schwaeche: null, kampf: TESTKLASSEN[klasse], figur,
  };
}
