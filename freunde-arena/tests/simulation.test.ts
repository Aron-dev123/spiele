import { describe, expect, it } from 'vitest';
import { karteNach } from '../src/daten/karten';
import { abstand } from '../src/regeln/geometrie';
import { inBusch } from '../src/regeln/karte';
import { Simulation } from '../src/regeln/simulation';
import { type Befehl, TAKTE_PRO_SEKUNDE } from '../src/regeln/typen';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';
import { einzelspiel } from './hilfen';

const laufen = (s: Simulation, takte: number, erste: Befehl[] = []) => {
  const alle = s.schritt(erste);
  for (let i = 1; i < takte; i++) alle.push(...s.schritt([]));
  return alle;
};

describe('Bewegung', () => {
  it('läuft mit dem Tempo des Champions', () => {
    const s = einzelspiel();
    const e = s.einheit(0)!;
    const start = { x: e.x, z: e.z };
    laufen(s, TAKTE_PRO_SEKUNDE / 2, [{ art: 'bewegen', einheit: 0, ziel: { x: e.x, z: 5 } }]);
    expect(abstand(start, e)).toBeCloseTo(e.werte.tempo / 2, 6);
  });

  it('kommt genau am Ziel an und meldet das einmal', () => {
    const s = einzelspiel();
    const e = s.einheit(0)!;
    const ereignisse = laufen(s, 60 * 20, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    expect(e.x).toBeCloseTo(0, 9);
    expect(e.z).toBeCloseTo(0, 9);
    expect(e.auftrag).toBe('nichts');
    expect(ereignisse.filter((x) => x.art === 'angekommen')).toHaveLength(1);
  });

  it('reagiert schon im selben Takt', () => {
    const s = einzelspiel();
    const vorher = { ...s.einheit(0)! };
    s.schritt([{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    expect(abstand(vorher, s.einheit(0)!)).toBeGreaterThan(0.05);
  });

  it('hält auf Stopp sofort an', () => {
    const s = einzelspiel();
    laufen(s, 30, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    const { x, z } = s.einheit(0)!;
    laufen(s, 30, [{ art: 'stopp', einheit: 0 }]);
    expect(s.einheit(0)).toMatchObject({ x, z, weg: [], auftrag: 'nichts' });
  });

  it('verwirft unsinnige Befehle', () => {
    const s = einzelspiel();
    const vorher = s.speichern();
    s.schritt([
      { art: 'bewegen', einheit: 0, ziel: { x: NaN, z: 0 } },
      { art: 'bewegen', einheit: 99, ziel: { x: 0, z: 0 } },
      { art: 'quatsch', einheit: 0 } as unknown as Befehl,
      { art: 'bewegen', einheit: 0 } as unknown as Befehl,
    ]);
    expect(s.speichern()).toBe(vorher.replace('"takt":0', '"takt":1'));
  });

  it('merkt, wenn die Figur ein Gebüsch betritt und verlässt', () => {
    const s = einzelspiel();
    const busch = s.karte.buesche[0];
    const rein = laufen(s, 60 * 15, [{ art: 'bewegen', einheit: 0, ziel: busch }]);
    expect(s.einheit(0)!.busch).toBe(busch.id);
    expect(rein.at(-1)?.art).toBeDefined();
    const raus = laufen(s, 60 * 15, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    expect(s.einheit(0)!.busch).toBeNull();
    expect(raus).toContainEqual({ art: 'buschVerlassen', einheit: 0, busch: busch.id });
  });

  it('erreicht jedes Gebüsch zu Fuß', () => {
    for (const b of karteNach('herbsthof').buesche) {
      const s = einzelspiel();
      laufen(s, 60 * 20, [{ art: 'bewegen', einheit: 0, ziel: b }]);
      expect(inBusch(b, s.einheit(0)!)).toBe(true);
    }
  });
});

describe('Wiederholbarkeit und Spielstand', () => {
  const befehle = (startwert: number) => {
    const z = zufallAusStartwert(startwert);
    return (takt: number): Befehl[] =>
      takt % 20 === 0
        ? [{ art: 'bewegen', einheit: 0, ziel: { x: naechsteZahl(z) * 40 - 20, z: naechsteZahl(z) * 32 - 16 } }]
        : [];
  };

  it('liefert mit gleichem Startwert und gleichen Befehlen dasselbe Spiel', () => {
    const a = einzelspiel(11);
    const b = einzelspiel(11);
    const ba = befehle(4);
    const bb = befehle(4);
    for (let t = 0; t < 3000; t++) {
      a.schritt(ba(t));
      b.schritt(bb(t));
    }
    expect(a.speichern()).toBe(b.speichern());
  });

  it('läuft nach Speichern und Laden identisch weiter', () => {
    const a = einzelspiel(11);
    const f = befehle(9);
    const liste = Array.from({ length: 2000 }, (_, t) => f(t));
    for (let t = 0; t < 1000; t++) a.schritt(liste[t]);
    const b = Simulation.laden(a.speichern());
    for (let t = 1000; t < 2000; t++) {
      a.schritt(liste[t]);
      b.schritt(liste[t]);
    }
    expect(b.speichern()).toBe(a.speichern());
  });

  it('verteilt die Startseiten je nach Startwert', () => {
    const seiten = new Set(Array.from({ length: 20 }, (_, i) => Math.sign(einzelspiel(i).einheit(0)!.x)));
    expect(seiten.size).toBe(2);
  });
});

describe('Plätze', () => {
  it('nimmt keinen Platz und keinen Champion doppelt', () => {
    const neu = (a: [number, string], b: [number, string]) => () =>
      Simulation.neu({
        startwert: 1, karte: 'herbsthof',
        belegung: [a, b].map(([platz, champion]) => ({ platz, champion, steuerung: 'computer' as const })),
      });
    expect(neu([0, 'aron'], [0, 'kev'])).toThrow();
    expect(neu([0, 'aron'], [1, 'aron'])).toThrow();
    expect(neu([0, 'aron'], [8, 'kev'])).toThrow();
    expect(neu([0, 'aron'], [5, 'kev'])).not.toThrow();
  });

  it('übergibt einen Platz mitten im Spiel an den Computer', () => {
    const s = einzelspiel();
    s.steuerungSetzen(0, 'computer');
    expect(s.einheit(0)!.steuerung).toBe('computer');
  });
});
