import { describe, expect, it } from 'vitest';
import { zielAnDerMaus } from '../src/spiel/angriffsklick';
import { kampf } from './hilfen';

/** Ein Schütze bei 0/0, zwei Gegner: einer dicht an ihm, einer dichter an der Maus. */
const aufstellen = (nah: [number, number], fern: [number, number]) => {
  const s = kampf([[0, 'schuetze', 0, 0], [1, 'tank', -1, 0], [2, 'kaempfer', ...nah], [3, 'magier', ...fern]]);
  return { ich: s.stand.einheiten[0], alle: s.stand.einheiten };
};

describe('Angriffsklick', () => {
  it('nimmt den Gegner, der der Maus am nächsten ist, nicht den nächsten an der Figur', () => {
    const { ich, alle } = aufstellen([2, 0], [5, 0]);
    expect(zielAnDerMaus(ich, { x: 6, z: 0 }, alle)).toBe(3);
    expect(zielAnDerMaus(ich, { x: 1, z: 1 }, alle)).toBe(2);
  });

  it('greift auch an, wenn man weit neben alle klickt, solange jemand in Reichweite steht', () => {
    const { ich, alle } = aufstellen([4, 0], [-5, 0]);
    expect(zielAnDerMaus(ich, { x: 0, z: 9 }, alle)).toBe(2);
  });

  it('wer zu weit weg ist, zählt nur, wenn der Klick dicht bei ihm liegt', () => {
    const { ich, alle } = aufstellen([12, 0], [0, 12]);
    expect(zielAnDerMaus(ich, { x: 10, z: 0 }, alle)).toBe(2);
    expect(zielAnDerMaus(ich, { x: 6, z: 0 }, alle)).toBeNull();
  });

  it('nie der Partner und niemand, der gerade nicht zu treffen ist', () => {
    const { ich, alle } = aufstellen([2, 0], [5, 0]);
    alle[2].zustaende.push({ art: 'entrueckt', bis: 1e9, staerke: 1, von: 2 });
    expect(zielAnDerMaus(ich, { x: -1, z: 0 }, alle)).toBe(3);
    expect(zielAnDerMaus(ich, { x: -1, z: 0 }, alle.slice(0, 2))).toBeNull();
  });
});
