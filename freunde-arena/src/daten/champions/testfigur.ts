import { KLASSEN } from '../faehigkeiten';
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

const FIGUREN: Record<Testklasse, ChampionDaten['figur']> = {
  magier: { grundfigur: 'magier', zubehoer: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'], farbton: 101 },
  kaempfer: { grundfigur: 'barbar', zubehoer: ['2H_Axe', 'Barbarian_Hat', 'Barbarian_Cape'], farbton: 239 },
  schuetze: { grundfigur: 'kapuze', zubehoer: ['2H_Crossbow', 'Rogue_Cape'], farbton: 18 },
  tank: { grundfigur: 'ritter', zubehoer: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'], farbton: 212 },
};

/**
 * Je Klasse zwei Figuren nur für Tests und Messungen, etwa „test-tank“ und „test-tank-2“. Sie stehen nicht
 * zur Auswahl und kommen in keinem Match vor. So bleiben die Tests gültig, wenn Freunde eigene Fähigkeiten bekommen.
 */
export const TESTCHAMPIONS: readonly ChampionDaten[] = (Object.keys(TESTKLASSEN) as Testklasse[]).flatMap((k) => [
  testfigur(`test-${k}`, `Test ${KLASSEN[k]}`, k, FIGUREN[k]), testfigur(`test-${k}-2`, `Test ${KLASSEN[k]} 2`, k, FIGUREN[k]),
]);
