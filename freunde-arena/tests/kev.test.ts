import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, inRuhe, schadenZufuegen, wirken, zustandGeben } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('kev').kampf;
const ruhe = daten.passive as Extract<typeof daten.passive, { art: 'ruhe' }>;
const schnarchen = daten.faehigkeiten.w.bausteine[0] as Extract<Baustein, { art: 'flaeche' }>;
const schlaf = daten.faehigkeiten.r.bausteine[1] as Extract<Baustein, { art: 'sprung' }>;
const sog = daten.faehigkeiten.r.bausteine[2] as Extract<Baustein, { art: 'flaeche' }>;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Kev (0) steht an `ort`, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitKev(gegner: [string, number, number][], ort: Punkt = { x: 0, z: 0 }, steuerung: Steuerung = 'mensch', startwert = 3): Simulation {
  const s = Simulation.neu({ startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'kev', steuerung }] });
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

describe('Die Ruhe selbst', () => {
  it('lässt die erste Betäubung abprallen, die zweite nicht, und kommt nach einer Weile wieder', () => {
    const s = mitKev([[GEGNER, 0, 9]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    expect(inRuhe(s.stand, e)).toBe(true);
    zustandGeben(s, g, e, 'betaeubt', 1);
    expect(hat(e, 'betaeubt')).toBe(false);
    expect(inRuhe(s.stand, e)).toBe(false);
    expect(art(s.ereignisse, 'bleibtRuhig')).toEqual([{ art: 'bleibtRuhig', einheit: 0, von: 1 }]);
    weiter(s, 1);
    zustandGeben(s, g, e, 'betaeubt', 1);
    expect(hat(e, 'betaeubt')).toBe(true);
    weiter(s, ruhe.abklingzeit);
    expect(inRuhe(s.stand, e)).toBe(true);
    zustandGeben(s, g, e, 'verlangsamt', 1, 0.3);
    expect(hat(e, 'verlangsamt')).toBe(false);
  });

  it('hält alles ab, was derselbe Treffer mitbringt, aber nicht den Schaden', () => {
    const s = mitKev([[GEGNER, 0, 9]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    wirken(s, g, e, [
      { art: 'schaden', typ: 'koerper', grund: 100 },
      { art: 'zustand', zustand: 'betaeubt', dauer: 1 },
      { art: 'zustand', zustand: 'verlangsamt', dauer: 2, staerke: 0.4 },
    ], g);
    expect([hat(e, 'betaeubt'), hat(e, 'verlangsamt')]).toEqual([false, false]);
    expect(art(s.ereignisse, 'bleibtRuhig')).toHaveLength(1);
    expect(e.leben).toBeLessThan(e.werte.leben);
  });

  it('verbraucht sich nicht an dem, was ihn ohnehin nicht erreicht, und nicht an anderen Zuständen', () => {
    const s = mitKev([[GEGNER, 0, 9]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    zustandGeben(s, g, e, 'wund', 2, 0.4);
    expect(hat(e, 'wund')).toBe(true);
    zustandGeben(s, e, e, 'unaufhaltsam', 1);
    zustandGeben(s, g, e, 'betaeubt', 1);
    expect(inRuhe(s.stand, e)).toBe(true);
  });

  it('gehört nur Kev', () => {
    const s = mitKev([[GEGNER, 0, 9]]);
    expect(inRuhe(s.stand, s.einheit(1)!)).toBe(false);
    zustandGeben(s, s.einheit(0)!, s.einheit(1)!, 'betaeubt', 1);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(true);
  });
});

describe('Bauchlandung', () => {
  it('landet am Ziel, trifft und bremst alle dort', () => {
    const s = mitKev([[GEGNER, 0, 4], ['test-magier', 1, 4.4], ['test-tank', 5, 0]]);
    const m = wirke(s, 'q', { x: 0, z: 4 }, 1);
    expect(s.einheit(0)!.z).toBeCloseTo(4, 0);
    expect(summe(m, 1)).toBeGreaterThan(80);
    expect(summe(m, 2)).toBeGreaterThan(80);
    expect(summe(m, 3)).toBe(0);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
  });

  it('trifft härter, je mehr Leben er hat', () => {
    const schaden = (leben: number) => {
      const s = mitKev([[GEGNER, 0, 3]]);
      const e = s.einheit(0)!;
      e.werte = { ...e.werte, leben };
      return summe(wirke(s, 'q', { x: 0, z: 3 }, 1), 1);
    };
    expect(schaden(3640)).toBeGreaterThan(schaden(1820) * 1.2);
  });
});

describe('Schnarchen', () => {
  it('trifft vor ihm dreimal, schiebt aber nur einmal weg', () => {
    const s = mitKev([[GEGNER, 0, 2], ['test-magier', 0, -2]]);
    const m = wirke(s, 'w', { x: 0, z: 3 }, 1.6);
    expect(art(m, 'schaden').filter((x) => x.ziel === 1)).toHaveLength(schnarchen.wellen!);
    expect(summe(m, 2)).toBe(0);
    const { z } = s.einheit(1)!;
    expect(z).toBeGreaterThan(3.9);
    expect(z).toBeLessThan(4.6);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
  });
});

describe('Fünf Minuten noch', () => {
  it('lässt zweieinhalb Sekunden lang weniger als die Hälfte durch, auch im Laufen', () => {
    const s = mitKev([[GEGNER, 0, 9]]);
    const e = s.einheit(0)!;
    const treffer = () => {
      const vorher = e.leben;
      schadenZufuegen(s, s.einheit(1)!, e, 200, 'koerper');
      return vorher - e.leben;
    };
    const voll = treffer();
    weiter(s, 0.1, [{ art: 'bewegen', einheit: 0, ziel: { x: 6, z: 0 } }]);
    const x = e.x;
    wirke(s, 'e', { x: 0, z: 0 }, 0.6);
    expect(e.x).toBeGreaterThan(x + 1);
    expect(treffer() / voll).toBeLessThan(0.5);
    weiter(s, 2.2);
    expect(treffer()).toBeCloseTo(voll, 5);
  });
});

describe('Tiefschlaf', () => {
  it('heilt ihn in Schüben, auch wenn niemand in der Nähe ist', () => {
    const s = mitKev([]);
    const e = s.einheit(0)!;
    e.leben = 600;
    const m = wirke(s, 'r', { x: 0, z: 1 }, 3.5);
    expect(art(m, 'heilung')).toHaveLength(sog.wellen!);
    expect(e.leben).toBeGreaterThan(600 + 3 * 0.045 * e.werte.leben);
  });

  it('zieht Gegner heran, betäubt sie beim Aufwachen und lässt ihn so lange schlafen', () => {
    const s = mitKev([[GEGNER, 0, 4.2], ['test-magier', 0, 9]]);
    const e = s.einheit(0)!;
    const m = wirke(s, 'r', { x: 0, z: 1 }, 1);
    expect(abstand(e, s.einheit(1)!)).toBeLessThan(3);
    // Er schläft: Laufen geht nicht, und wecken lässt er sich auch nicht
    zustandGeben(s, s.einheit(1)!, e, 'betaeubt', 1);
    m.push(...weiter(s, 1.8, [{ art: 'bewegen', einheit: 0, ziel: { x: 6, z: 0 } }]));
    expect(abstand(e, { x: 0, z: 0 })).toBeLessThan(0.01);
    expect(inRuhe(s.stand, e)).toBe(true);
    expect(summe(m, 1)).toBe(0);
    const n = weiter(s, 0.6);
    expect(summe(n, 1)).toBeGreaterThan(150);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(true);
    expect(summe(n, 2)).toBe(0);
  });

  it('lässt sich zu Fuß verlassen', () => {
    const s = mitKev([[GEGNER, 0, 2.5]]);
    wirke(s, 'r', { x: 0, z: 1 }, 0.2);
    const m = weiter(s, schlaf.dauer! + 0.5, [{ art: 'bewegen', einheit: 1, ziel: { x: 0, z: 12 } }]);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(false);
    expect(summe(m, 1)).toBe(0);
  });

  it('endet, wenn er im Schlaf besiegt wird', () => {
    const s = mitKev([[GEGNER, 0, 2]]);
    wirke(s, 'r', { x: 0, z: 1 }, 1);
    schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 1e6, 'koerper');
    const m = weiter(s, 3);
    expect(summe(m, 1)).toBe(0);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(false);
  });
});

describe('Der Computer als Kev', () => {
  it('benutzt alle vier Fähigkeiten und bleibt ruhig', () => {
    const benutzt = new Set<string>();
    let ruhig = 0;
    for (const startwert of [3, 8, 21, 34, 55]) {
      const s = mitKev([['test-kaempfer', 0, 7], ['test-tank', 2, 9]], { x: 0, z: 0 }, 'computer', startwert);
      for (const e of s.stand.einheiten) Object.assign(e, { steuerung: 'computer', ruheBis: 0 });
      const m = weiter(s, 25);
      for (const x of art(m, 'faehigkeitWirkt')) if (x.einheit === 0) benutzt.add(x.taste);
      ruhig += art(m, 'bleibtRuhig').length;
    }
    for (const t of ['q', 'w', 'e', 'r']) expect(benutzt).toContain(t);
    expect(ruhig).toBeGreaterThan(3);
  });

  it('zieht die Decke nicht über den Kopf, wenn nur der Partner getroffen wird', () => {
    const s = mitKev([[GEGNER, 0, 3]], { x: 0, z: 0 }, 'computer');
    s.einheit(0)!.ruheBis = 0;
    s.stand.einheiten.push({ ...figur(GEGNER), id: 5, platz: 1, team: 0, x: 1, z: 0, ruheBis: 1e9, steuerung: 'mensch' });
    let decke = 0;
    for (let i = 0; i < 40; i++) {
      Object.assign(s.einheit(5)!, { leben: 300, letzterSchaden: s.stand.takt });
      s.einheit(0)!.leben = s.einheit(0)!.werte.leben;
      s.einheit(1)!.leben = s.einheit(1)!.werte.leben;
      decke += art(weiter(s, 0.2), 'faehigkeitWirkt').filter((x) => x.einheit === 0 && x.taste === 'e').length;
    }
    expect(decke).toBe(0);
  });
});
