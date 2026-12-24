import { describe, expect, it } from 'vitest';
import { notenLesen, STUECKE } from '../src/spiel/ton/musik';

describe('Musik', () => {
  it('liest Noten, Pausen und geschwungene Schläge', () => {
    const { noten, lang } = notenLesen('A4/1 -/1 | C5/L D5/K');
    expect(noten.map((n) => n.ton)).toEqual([57, 60, 62]);
    expect(noten.map((n) => n.ab)).toEqual([0, 2, 2 + 2 / 3]);
    expect(lang).toBeCloseTo(3);
    expect(() => notenLesen('H4/1')).toThrow();
    expect(() => notenLesen('A4/x')).toThrow();
  });

  for (const [name, s] of Object.entries(STUECKE)) {
    it(`${name}: jede Stimme passt genau in den Durchgang, keine Note ragt über das Ende`, () => {
      expect(s.schlaege % 4).toBe(0);
      expect(s.stimmen.some((x) => x.ab === 0)).toBe(true);
      for (const x of s.stimmen) {
        expect(x.noten.length).toBeGreaterThan(0);
        const ende = Math.max(...x.noten.map((n) => n.ab + n.lang));
        expect(ende, x.instrument).toBeLessThanOrEqual(s.schlaege + 0.001);
        // Im letzten Takt muss noch etwas klingen, sonst fehlt der Melodie ein Takt
        expect(ende, x.instrument).toBeGreaterThan(s.schlaege - 4);
        expect(x.noten.every((n) => n.lang > 0 && n.ab >= 0 && n.ton >= 20 && n.ton <= 100), x.instrument).toBe(true);
      }
    });

    it(`${name}: die Melodie reibt sich auf den schweren Schlägen nicht mit der Begleitung`, () => {
      const melodie = s.stimmen.filter((x) => ['floete', 'blech', 'glocke'].includes(x.instrument)).flatMap((x) => x.noten);
      const begleitung = s.stimmen.filter((x) => ['teppich', 'akkord'].includes(x.instrument)).flatMap((x) => x.noten);
      const schief = melodie.filter((n) => n.ab % 4 === 0 && n.lang >= 1 && begleitung.some((b) => b.ab <= n.ab && b.ab + b.lang > n.ab && (n.ton - b.ton + 120) % 12 === 1));
      expect(schief.map((n) => n.ab)).toEqual([]);
    });
  }
});
