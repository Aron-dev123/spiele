import type { ChampionDaten } from './typen';

/**
 * Platzhalter, solange die Angaben zu einem Freund fehlen. Das Aussehen sagt
 * nichts über die Person aus: Es dient nur dazu, die Figuren zu unterscheiden.
 */
export function testfigur(id: string, name: string, figur: ChampionDaten['figur']): ChampionDaten {
  return {
    id, name, status: 'testfigur', titel: null, klasse: null, geschichte: null, sprueche: [],
    staerke: null, schwaeche: null, werte: { tempo: 4.2 }, figur,
  };
}
