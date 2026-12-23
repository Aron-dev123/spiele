import { describe, expect, it } from 'vitest';
import { RATE } from '../src/spiel/ton/bausteine';
import { type Klangname, REZEPTE, fassungen, istSchleife, klangRechnen } from '../src/spiel/ton/klaenge';

describe('Klänge', () => {
  const alle = (Object.keys(REZEPTE) as Klangname[]).flatMap((n) => Array.from({ length: fassungen(n) }, (_, i) => [n, i] as const));

  it.each(alle)('%s, Fassung %i ist hörbar, übersteuert nicht und endet ohne Knacken', (name, fassung) => {
    const d = klangRechnen(name, fassung);
    const { dauer, spitze } = REZEPTE[name];
    expect(d.length).toBe(Math.ceil(dauer * RATE));
    let [max, summe] = [0, 0];
    for (const x of d) {
      max = Math.max(max, Math.abs(x));
      summe += x * x;
    }
    // NaN fällt hier ebenfalls auf
    expect(max).toBeGreaterThan(spitze * 0.7);
    expect(max).toBeLessThanOrEqual(spitze + 1e-6);
    expect(Math.sqrt(summe / d.length)).toBeGreaterThan(spitze * 0.015);
    expect(Math.abs(d[0])).toBeLessThan(0.1);
    if (istSchleife(name)) expect(Math.abs(d[d.length - 1] - d[0])).toBeLessThan(0.08);
    else expect(Math.abs(d[d.length - 1])).toBeLessThan(0.002);
  });

  it('klingt bei jedem Start gleich, Fassungen unterscheiden sich', () => {
    expect(klangRechnen('muenzen', 1)).toEqual(klangRechnen('muenzen', 1));
    expect(klangRechnen('muenzen', 1)).not.toEqual(klangRechnen('muenzen', 2));
  });
});
