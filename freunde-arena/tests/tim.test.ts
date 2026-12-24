import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import { KARTEN, karteNach } from '../src/daten/karten';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { angriffsdauer, hat, laufTempo, schadenZufuegen, zustandGeben } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('tim').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const pass = daten.passive as Extract<typeof daten.passive, { art: 'stempel' }>;
const koffer = baustein('q', 'geschoss');
const baum = baustein('r', 'flaeche');
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Tim (0) steht an `ort`, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitTim(gegner: [string, number, number][], ort: Punkt = { x: 0, z: 0 }, steuerung: Steuerung = 'mensch', startwert = 3): Simulation {
  const s = Simulation.neu({ startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'tim', steuerung }] });
  Object.assign(s.einheit(0)!, { ...ort, ruheBis: 1e9 });
  gegner.forEach(([champion, x, z], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team: 1, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const summe = (m: Ereignis[], ziel: number) => art(m, 'schaden').filter((e) => e.ziel === ziel).reduce((x, e) => x + e.menge, 0);
const GEGNER = 'test-schuetze';

describe('Reisepass', () => {
  it('gibt je Gegner einen Stempel für den ersten Treffer und einen fürs Besiegen', () => {
    const s = mitTim([[GEGNER, 0, 4], ['test-magier', 3, 3]]);
    const ich = s.einheit(0)!;
    const vorher = { tempo: laufTempo(ich), dauer: angriffsdauer(ich) };
    const m = weiter(s, 4, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(art(m, 'angriffTrifft').length).toBeGreaterThan(2);
    expect(ich.stempel).toEqual([1]);
    expect(laufTempo(ich) / vorher.tempo).toBeCloseTo(1 + pass.tempo);
    expect(vorher.dauer / angriffsdauer(ich)).toBeCloseTo(1 + pass.angriffstempo);
    schadenZufuegen(s, ich, s.einheit(1)!, 1e5, 'koerper', 'faehigkeit');
    expect(ich.stempel).toEqual([1, 1]);
    weiter(s, 2, [{ art: 'angreifen', einheit: 0, ziel: 2 }]);
    schadenZufuegen(s, ich, s.einheit(2)!, 1e5, 'koerper', 'faehigkeit');
    expect(ich.stempel).toEqual([1, 1, 2, 2]);
    expect(ich.stempel.length).toBe(pass.hoechstens);
    expect(laufTempo(ich) / vorher.tempo).toBeCloseTo(1 + 4 * pass.tempo);
  });

  it('zählt auch Treffer mit Fähigkeiten und behält die Stempel nach einem Sturz', () => {
    const s = mitTim([[GEGNER, 0, 4]]);
    const m = wirke(s, 'q', { x: 0, z: 4 }, 1.2);
    expect(art(m, 'gestempelt')).toEqual([{ art: 'gestempelt', einheit: 0, ziel: 1, stand: 1, sieg: false }]);
    schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 1e5, 'koerper', 'faehigkeit');
    expect(s.einheit(0)!.stempel).toHaveLength(1);
  });
});

describe('Übergepäck', () => {
  it('platzt am ersten Gegner und trifft alle ringsum genau einmal', () => {
    const s = mitTim([[GEGNER, 0, 4], ['test-magier', 1.6, 4.4], ['test-kaempfer', 0, 7.6]]);
    const m = wirke(s, 'q', { x: 0, z: 5 }, 1.5);
    expect(art(m, 'geplatzt')).toHaveLength(1);
    expect(art(m, 'schaden').map((e) => e.ziel).sort()).toEqual([1, 2]);
    expect(art(m, 'zustand').filter((e) => e.zustand === 'verlangsamt').map((e) => e.ziel).sort()).toEqual([1, 2]);
    expect(s.stand.geschosse).toHaveLength(0);
  });

  it('platzt ohne Gegner am Ende des Flugs und erwischt dort, wer daneben steht', () => {
    const s = mitTim([[GEGNER, 1.8, koffer.reichweite]]);
    const m = wirke(s, 'q', { x: 0, z: 5 }, 1.5);
    const [knall] = art(m, 'geplatzt');
    expect(knall.z).toBeCloseTo(koffer.reichweite + 0.4, 1);
    expect(summe(m, 1)).toBeGreaterThan(50);
  });

  it('platzt auch an einem Doppelgänger', () => {
    const s = mitTim([['meggl', 0, 6]]);
    s.schritt([{ art: 'faehigkeit', einheit: 1, taste: 'e', ziel: { x: 6, z: 6 } }]);
    weiter(s, 1);
    if (!s.stand.attrappen.length) s.stand.attrappen.push({ id: 101, von: 1, team: 1, x: 0, z: 4, blickX: 0, blickZ: -1, treffer: 2, leben: 500, beginn: 0, bis: 1e9 });
    Object.assign(s.stand.attrappen[0], { x: 0, z: 4, treffer: 2 });
    const m = wirke(s, 'q', { x: 0, z: 5 }, 1.2);
    expect(art(m, 'geplatzt')).toHaveLength(1);
    expect(art(m, 'attrappeTrifft')).toHaveLength(1);
  });
});

describe('Augenzwinkern', () => {
  it('lässt den ersten Gegner auf Tim zulaufen, ohne dass er etwas tun kann', () => {
    const s = mitTim([[GEGNER, 0, 6]]);
    const m = wirke(s, 'w', { x: 0, z: 6 }, 0.9);
    const e = s.einheit(1)!;
    expect(hat(e, 'betoert')).toBe(true);
    expect(e.z).toBeLessThan(5.2);
    expect(e.blickZ).toBeCloseTo(-1);
    expect(summe(m, 1)).toBeGreaterThan(30);
    const n = s.schritt([{ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }]);
    expect(art(n, 'abgelehnt')[0]?.grund).toBe('betoert');
    weiter(s, 1.5);
    expect(hat(e, 'betoert')).toBe(false);
  });

  it('hält vor Tim an und läuft um Mauern herum', () => {
    const s = mitTim([[GEGNER, 0, 3]]);
    zustandGeben(s, s.einheit(0)!, s.einheit(1)!, 'betoert', 4);
    weiter(s, 2);
    expect(abstand(s.einheit(0)!, s.einheit(1)!)).toBeGreaterThan(1.05);
    expect(abstand(s.einheit(0)!, s.einheit(1)!)).toBeLessThan(1.35);
    // Quer durch eine Mauer geht es nicht, der Weg führt außen herum
    const t = mitTim([[GEGNER, -3, 10]], { x: -3, z: 5.5 });
    zustandGeben(t, t.einheit(0)!, t.einheit(1)!, 'betoert', 9);
    for (let i = 0; i < 60 * 6; i++) {
      t.schritt([]);
      expect(t.navigation.istFrei(t.einheit(1)!)).toBe(true);
    }
    expect(abstand(t.einheit(0)!, t.einheit(1)!)).toBeLessThan(1.35);
  });

  it('endet, wenn Tim fällt, und prallt an Unaufhaltsamen ab', () => {
    const s = mitTim([[GEGNER, 0, 5]]);
    zustandGeben(s, s.einheit(0)!, s.einheit(1)!, 'betoert', 5);
    schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 1e5, 'koerper', 'faehigkeit');
    weiter(s, 0.1);
    expect(hat(s.einheit(1)!, 'betoert')).toBe(false);
    const t = mitTim([[GEGNER, 0, 5]]);
    zustandGeben(t, t.einheit(1)!, t.einheit(1)!, 'unaufhaltsam', 5);
    zustandGeben(t, t.einheit(0)!, t.einheit(1)!, 'betoert', 5);
    expect(hat(t.einheit(1)!, 'betoert')).toBe(false);
  });
});

describe('Last Minute', () => {
  it('fliegt über eine Mauer und macht danach schneller', () => {
    const s = mitTim([], { x: -3, z: 6.6 });
    const ich = s.einheit(0)!;
    expect(s.navigation.istFrei({ x: -3, z: 8.2 })).toBe(false);
    const vorher = angriffsdauer(ich);
    wirke(s, 'e', { x: -3, z: 11 }, 0.7);
    expect(ich.z).toBeGreaterThan(9);
    expect(angriffsdauer(ich)).toBeLessThan(vorher * 0.85);
  });
});

describe('Bei drei auf dem Baum!', () => {
  it('zählt dreimal, trifft bei drei schwer und lässt alle hinterherlaufen', () => {
    const s = mitTim([[GEGNER, 0, 6], ['test-magier', 2, 6]]);
    const m = wirke(s, 'r', { x: 0, z: 6 }, 2.2);
    expect(art(m, 'welle').map((e) => e.uebrig)).toEqual([2, 1, 0]);
    const treffer = art(m, 'schaden').filter((e) => e.ziel === 1).map((e) => e.menge);
    expect(treffer).toHaveLength(4);
    expect(treffer[3]).toBeGreaterThan(treffer[0] * 3);
    expect(hat(s.einheit(1)!, 'betoert')).toBe(true);
    expect(hat(s.einheit(2)!, 'betoert')).toBe(true);
  });

  it('lässt in Ruhe, wer im Gebüsch steht', () => {
    const b = karteNach('herbsthof').buesche[0];
    const s = mitTim([[GEGNER, b.x, b.z]], { x: b.x * 0.6, z: b.z * 0.6 });
    weiter(s, 0.1);
    expect(s.einheit(1)!.busch).toBe(b.id);
    const m = wirke(s, 'r', b, 2.3);
    expect(summe(m, 1)).toBe(0);
    expect(hat(s.einheit(1)!, 'betoert')).toBe(false);
    expect(art(m, 'imGebuesch')).toEqual([{ art: 'imGebuesch', einheit: 0, ziel: 1 }]);
  });

  it('hat auf jeder Kampfkarte ein Gebüsch, in das man sich retten kann', () => {
    for (const k of KARTEN) expect(k.buesche.length, k.name).toBeGreaterThan(1);
  });

  it('hört auf zu zählen, wenn Tim fällt', () => {
    const s = mitTim([[GEGNER, 0, 6]]);
    wirke(s, 'r', { x: 0, z: 6 }, 1.1);
    schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 1e5, 'koerper', 'faehigkeit');
    const m = weiter(s, 1.5);
    expect(art(m, 'welle')).toHaveLength(0);
  });

  it('schickt Computer aus dem Kreis oder ins Gebüsch', () => {
    const b = karteNach('herbsthof').buesche[0];
    let sicher = 0;
    let versteckt = 0;
    for (let i = 0; i < 24; i++) {
      const l = Math.hypot(b.x, b.z);
      const ort = { x: b.x - (b.x / l) * 3.2, z: b.z - (b.z / l) * 3.2 };
      const s = mitTim([[GEGNER, ort.x, ort.z]], { x: b.x * 0.3, z: b.z * 0.3 }, 'mensch', 10 + i);
      Object.assign(s.einheit(1)!, { steuerung: 'computer' });
      const m = wirke(s, 'r', ort, 2.4);
      if (!art(m, 'zustand').some((e) => e.zustand === 'betoert')) sicher++;
      if (art(m, 'imGebuesch').length) versteckt++;
    }
    expect(sicher).toBeGreaterThan(5);
    expect(versteckt).toBeGreaterThan(0);
  });
});

describe('Computer spielt Tim', () => {
  it('benutzt alle Fähigkeiten', () => {
    const benutzt = new Set<string>();
    for (let i = 1; i <= 6; i++) {
      const s = Simulation.neu({
        startwert: i, karte: 'herbsthof', belegung: [
          { platz: 0, champion: 'tim', steuerung: 'computer' }, { platz: 1, champion: 'test-tank', steuerung: 'computer' },
          { platz: 2, champion: 'test-kaempfer', steuerung: 'computer' }, { platz: 3, champion: 'test-magier', steuerung: 'computer' },
        ],
      });
      for (const e of art(weiter(s, 45), 'faehigkeitWirkt')) if (e.einheit === 0) benutzt.add(e.taste);
    }
    for (const t of ['q', 'w', 'e', 'r']) expect(benutzt.has(t), t).toBe(true);
  });
});

it('Die Zahlen passen zusammen: Aus der Kreismitte kommt man bis drei gerade noch hinaus', () => {
  const zeit = baum.verzoegerung + 2 * baum.abstand!;
  expect(baum.form.radius).toBeLessThan(4.2 * zeit);
  expect(baum.form.radius).toBeGreaterThan(4.2 * (zeit - 0.9));
});
