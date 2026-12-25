import { describe, expect, it } from 'vitest';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { PAKETPREIS, TUETENPREIS, UEBERRASCHUNGSPREIS, empfehlungen, istSchuh, itemNach, passt, schuhtipp } from '../src/daten/items';
import { budgettipps } from '../src/regeln/einkauf';

const freunde = CHAMPIONS.filter((c) => c.status === 'freigegeben').map((c) => c.id);
const spieler = (champion: string, gold: number, items: string[] = [], rabatt = 0) => ({ champion, gold, items, augments: [], rabatt });
const preis = (id: string) => ({ paket: PAKETPREIS, tuete: TUETENPREIS, ueberraschung: UEBERRASCHUNGSPREIS })[id] ?? itemNach(id).preis;

describe('Vorschläge zum aktuellen Gold', () => {
  it('sind bei jedem Freund und jedem Kontostand drei verschiedene, nichts davon hat er schon', () => {
    for (const c of freunde) for (const gold of [0, 250, 500, 750, 1000, 2250, 2500, 3000, 4000, 7500]) {
      const zettel = empfehlungen(championNach(c));
      for (const items of [[], [schuhtipp(championNach(c))], [schuhtipp(championNach(c)), ...zettel.slice(0, 2)], [schuhtipp(championNach(c)), ...zettel.slice(0, 5)]]) {
        const tipps = budgettipps(spieler(c, gold, items));
        expect(new Set(tipps).size, `${c} ${gold} ${items}: ${tipps}`).toBe(3);
        expect(tipps.some((id) => items.includes(id))).toBe(false);
        // Bezahlbares steht vor dem, worauf man erst noch spart
        const geht = tipps.map((id) => preis(id) <= gold);
        expect([...geht].sort((a, b) => Number(b) - Number(a))).toEqual(geht);
      }
    }
  });
  it('in Runde 1 zuerst die passenden Schuhe, und alle drei sind bezahlbar', () => {
    for (const c of freunde) {
      const tipps = budgettipps(spieler(c, 500));
      expect(tipps[0]).toBe(schuhtipp(championNach(c)));
      expect(tipps.every((id) => preis(id) <= 500), `${c}: ${tipps}`).toBe(true);
      expect(tipps.every((id) => passt(itemNach(id), championNach(c)))).toBe(true);
    }
  });
  it('mit 2500 Gold große Items vom Einkaufszettel und die Schuhe, solange sie fehlen', () => {
    const zettel = empfehlungen(championNach('robin'));
    expect(budgettipps(spieler('robin', 2500))).toEqual([zettel[0], zettel[1], schuhtipp(championNach('robin'))]);
    expect(budgettipps(spieler('robin', 2500, ['nike', zettel[0]]))).toEqual(zettel.slice(1, 4));
  });
  it('schlägt ohne Gold vor, worauf sich das Sparen lohnt, und nie ein zweites Paar Schuhe', () => {
    expect(budgettipps(spieler('cedi', 0, ['nike']))).toEqual(empfehlungen(championNach('cedi')).slice(0, 3));
    for (const c of freunde) expect(budgettipps(spieler(c, 500, ['nike'])).some(istSchuh)).toBe(false);
  });
  it('bei vollem Rucksack steht das Wertepaket vorn', () => {
    expect(budgettipps(spieler('kev', 2500, ['puma', ...empfehlungen(championNach('kev')).slice(0, 5)]))[0]).toBe('paket');
  });
  it('rechnet Rabatte mit ein', () => {
    expect(budgettipps(spieler('cedi', 2250, ['nike'], 0.1))[0]).toBe(empfehlungen(championNach('cedi'))[0]);
  });
});
