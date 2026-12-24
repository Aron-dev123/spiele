import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, ladungsdaten, schadenZufuegen, wechselt, zustandGeben } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('heiko').kampf;
const extreme = daten.passive as Extract<typeof daten.passive, { art: 'extreme' }>;
const flickflack = daten.faehigkeiten.q.bausteine[0] as Extract<Baustein, { art: 'sprung' }>;
const schlag = daten.faehigkeiten.w.bausteine[1] as Extract<Baustein, { art: 'schlag' }>;
const ringe = daten.faehigkeiten.e.bausteine[1] as Extract<Baustein, { art: 'sprung' }>;
const reck = daten.faehigkeiten.r;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Heiko (0) steht an `ort`, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitHeiko(gegner: [string, number, number][], ort: Punkt = { x: 0, z: 0 }, steuerung: Steuerung = 'mensch', startwert = 3): Simulation {
  const s = Simulation.neu({ startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'heiko', steuerung }] });
  Object.assign(s.einheit(0)!, { ...ort, ruheBis: 1e9 });
  gegner.forEach(([champion, x, z], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team: 1, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const schlage = (s: Simulation, sekunden = 0.6) => weiter(s, sekunden, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const summe = (m: Ereignis[], ziel: number) => art(m, 'schaden').filter((e) => e.ziel === ziel).reduce((x, e) => x + e.menge, 0);
const GEGNER = 'test-schuetze';

describe('Zwei Extreme', () => {
  it('verstärkt die Fähigkeit nach einem Wechsel zwischen Sport und Bier, die erste und zweimal Sport nicht', () => {
    const schaden = (vorher: Taste | null) => {
      const s = mitHeiko([[GEGNER, 0, 2.5]]);
      if (vorher) {
        s.einheit(1)!.z = 14;
        wirke(s, vorher, { x: 0, z: 1 }, 1.4);
        Object.assign(s.einheit(0)!, { x: 0, z: 0, zustaende: [], verschiebung: null });
        s.einheit(1)!.z = 2.5;
      }
      const m = wirke(s, 'q', { x: 0, z: 5 }, 0.8);
      return [summe(m, 1), art(m, 'gewechselt').length];
    };
    const [einfach, keiner] = schaden(null);
    expect(einfach).toBeGreaterThan(50);
    expect(keiner).toBe(0);
    expect(schaden('e')).toEqual([einfach, 0]);
    const [mehr, einer] = schaden('w');
    expect(einer).toBe(1);
    expect(mehr / einfach).toBeCloseTo(1 + extreme.mehr, 1);
  });

  it('gilt in beide Richtungen, auch für die Ultimate, und nur acht Sekunden lang', () => {
    const s = mitHeiko([]);
    const e = s.einheit(0)!;
    for (const t of ['q', 'w', 'e', 'r'] as const) expect(wechselt(s.stand, e, t)).toBe(false);
    wirke(s, 'q', { x: 4, z: 0 }, 1);
    expect([wechselt(s.stand, e, 'w'), wechselt(s.stand, e, 'e'), wechselt(s.stand, e, 'r')]).toEqual([true, false, false]);
    expect(wechselt(s.stand, e, 'd')).toBe(false);
    const [m] = art(wirke(s, 'w', { x: 0, z: 0 }, 1), 'gewechselt');
    expect(m).toEqual({ art: 'gewechselt', einheit: 0, taste: 'w', seite: 2 });
    expect([wechselt(s.stand, e, 'w'), wechselt(s.stand, e, 'e'), wechselt(s.stand, e, 'r')]).toEqual([false, true, true]);
    weiter(s, extreme.dauer);
    expect(wechselt(s.stand, e, 'e')).toBe(false);
  });

  it('ist nach einem Sturz vergessen', () => {
    const s = mitHeiko([[GEGNER, 0, 9]]);
    wirke(s, 'w', { x: 0, z: 0 }, 0.6);
    const e = s.einheit(0)!;
    expect(e.ladung).not.toBeNull();
    schadenZufuegen(s, s.einheit(1)!, e, 1e6, 'koerper');
    expect(e.passiv.zaehler).toBe(0);
    expect(e.ladung).toBeNull();
  });
});

describe('Flickflack', () => {
  it('geht durch mehrere Gegner hindurch und trifft jeden einmal', () => {
    const s = mitHeiko([[GEGNER, 0, 1.6], ['test-magier', 0.3, 3.2], ['test-tank', 4, 2]]);
    const m = wirke(s, 'q', { x: 0, z: 9 }, 1);
    expect(art(m, 'sprungTrifft').map((x) => x.ziel)).toEqual([1, 2]);
    expect(s.einheit(0)!.z).toBeCloseTo(flickflack.weite, 0);
    expect(summe(m, 3)).toBe(0);
  });

  it('geht nicht, solange er festgehalten wird', () => {
    const s = mitHeiko([[GEGNER, 0, 3]]);
    zustandGeben(s, s.einheit(1)!, s.einheit(0)!, 'verwurzelt', 1);
    expect(art(wirke(s, 'q', { x: 0, z: 5 }, 0.5), 'abgelehnt')).toHaveLength(1);
    expect(s.einheit(0)!.z).toBe(0);
  });
});

describe('Auf ex', () => {
  it('lässt ihn drei Sekunden lang weniger einstecken', () => {
    const s = mitHeiko([[GEGNER, 0, 9]]);
    const treffer = () => {
      const vorher = s.einheit(0)!.leben;
      schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 200, 'koerper');
      return vorher - s.einheit(0)!.leben;
    };
    const voll = treffer();
    wirke(s, 'w', { x: 0, z: 0 }, 1);
    expect(treffer() / voll).toBeCloseTo(1 - 0.28, 2);
    weiter(s, 2.6);
    expect(treffer()).toBeCloseTo(voll, 5);
  });

  it('macht den nächsten Schlag sofort bereit und genau einen stärker', () => {
    const s = mitHeiko([['test-tank', 0, 1.5]]);
    const normal = summe(schlage(s), 1);
    expect(normal).toBeGreaterThan(20);
    // Direkt nach einem Schlag müsste er sonst eine ganze Sekunde warten
    const m = [...wirke(s, 'w', { x: 0, z: 1 }, 0.35), ...schlage(s, 0.5)];
    expect(art(m, 'ladungTrifft')).toEqual([{ art: 'ladungTrifft', einheit: 0, ziel: 1, taste: 'w', verstaerkt: false }]);
    expect(summe(m, 1)).toBeGreaterThan(normal * 1.8);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    const danach = weiter(s, 1.3);
    expect(art(danach, 'ladungTrifft')).toHaveLength(0);
    expect(summe(danach, 1) / art(danach, 'angriffTrifft').length).toBeCloseTo(normal, 5);
  });

  it('trifft nach Sport auch mit dem Schlag härter', () => {
    const wert = (vorher: boolean) => {
      const s = mitHeiko([['test-tank', 0, 1.5]]);
      if (vorher) s.einheit(0)!.passiv = { zaehler: 1, bis: 1e6 };
      const m = [...wirke(s, 'w', { x: 0, z: 1 }, 0.35), ...schlage(s, 0.5)];
      expect(art(m, 'ladungTrifft')[0].verstaerkt).toBe(vorher);
      return art(m, 'schaden').filter((e) => e.ziel === 1)[1].menge;
    };
    expect(wert(true) / wert(false)).toBeCloseTo(1 + extreme.mehr, 5);
  });

  it('verfällt nach fünf Sekunden und bleibt erhalten, solange er geblendet daneben haut', () => {
    const s = mitHeiko([['test-tank', 0, 1.5]]);
    wirke(s, 'w', { x: 0, z: 1 }, 0.4);
    zustandGeben(s, s.einheit(1)!, s.einheit(0)!, 'geblendet', 0.8);
    expect(art(schlage(s, 0.6), 'daneben')).toHaveLength(1);
    expect(ladungsdaten(s.stand, s.einheit(0)!)).toBe(schlag);
    const t = mitHeiko([['test-tank', 0, 1.5]]);
    wirke(t, 'w', { x: 0, z: 1 }, schlag.dauer + 0.5);
    expect(ladungsdaten(t.stand, t.einheit(0)!)).toBeNull();
    expect(art(schlage(t), 'ladungTrifft')).toHaveLength(0);
  });
});

describe('Kreuzhang', () => {
  it('hält ihn eine Sekunde an seinem Platz, unaufhaltsam, und stößt dann alle ringsum weg', () => {
    const s = mitHeiko([[GEGNER, 0, 1.5], ['test-magier', 0, 6]]);
    const m = wirke(s, 'e', { x: 5, z: 0 }, 0.6);
    const e = s.einheit(0)!;
    expect(e.verschiebung).not.toBeNull();
    zustandGeben(s, s.einheit(1)!, e, 'betaeubt', 2);
    expect(hat(e, 'betaeubt')).toBe(false);
    // Laufbefehle ändern nichts, er hängt ja
    m.push(...weiter(s, 0.2, [{ art: 'bewegen', einheit: 0, ziel: { x: 6, z: 0 } }]));
    expect(abstand(e, { x: 0, z: 0 })).toBeLessThan(0.01);
    expect(summe(m, 1)).toBe(0);
    const n = weiter(s, 0.8);
    expect(summe(n, 1)).toBeGreaterThan(60);
    expect(summe(n, 2)).toBe(0);
    expect(s.einheit(1)!.z).toBeGreaterThan(3.6);
  });

  it('befreit ihn auch, wenn er gerade festgehalten wird', () => {
    const s = mitHeiko([[GEGNER, 0, 6]]);
    const e = s.einheit(0)!;
    zustandGeben(s, s.einheit(1)!, e, 'verwurzelt', 3);
    zustandGeben(s, s.einheit(1)!, e, 'verlangsamt', 3, 0.4);
    expect(art(wirke(s, 'e', { x: 0, z: 1 }, 0.3), 'abgelehnt')).toHaveLength(0);
    expect([hat(e, 'verwurzelt'), hat(e, 'verlangsamt'), hat(e, 'unaufhaltsam')]).toEqual([false, false, true]);
  });

  it('dauert mit Zuschlag genauso lange', () => {
    const s = mitHeiko([]);
    s.einheit(0)!.passiv = { zaehler: 2, bis: 1e6 };
    wirke(s, 'e', { x: 0, z: 1 }, ringe.dauer! + 0.15);
    expect(s.einheit(0)!.verschiebung).toBeNull();
  });
});

describe('Riesenfelge', () => {
  it('fliegt nach dem Schwung bis zum Ziel und betäubt alle am Landeplatz', () => {
    const s = mitHeiko([[GEGNER, 0, 7], ['test-magier', 1.2, 7.4], ['test-tank', -6, 7]]);
    const vorher = wirke(s, 'r', { x: 0, z: 7 }, reck.ausholen - 0.1);
    expect(s.einheit(0)!.z).toBe(0);
    expect(summe(vorher, 1)).toBe(0);
    const m = weiter(s, 1.1);
    expect(s.einheit(0)!.z).toBeCloseTo(7, 0);
    expect(summe(m, 1)).toBeGreaterThan(120);
    expect(summe(m, 2)).toBeGreaterThan(120);
    expect(summe(m, 3)).toBe(0);
    expect(hat(s.einheit(1)!, 'betaeubt') && hat(s.einheit(2)!, 'betaeubt')).toBe(true);
  });

  it('lässt sich beim Schwungholen durch eine Betäubung abbrechen', () => {
    const s = mitHeiko([[GEGNER, 0, 7]]);
    wirke(s, 'r', { x: 0, z: 7 }, 0.3);
    zustandGeben(s, s.einheit(1)!, s.einheit(0)!, 'betaeubt', 0.5);
    weiter(s, 1.5);
    expect(s.einheit(0)!.z).toBe(0);
  });
});

describe('Der Computer als Heiko', () => {
  it('benutzt alle vier Fähigkeiten, wechselt zwischen Sport und Bier und schlägt nach dem Bier zu', () => {
    const benutzt = new Set<string>();
    let gewechselt = 0;
    let geschlagen = 0;
    for (const startwert of [3, 8, 21, 34, 55]) {
      const s = mitHeiko([['test-kaempfer', 0, 7], [GEGNER, 2, 9]], { x: 0, z: 0 }, 'computer', startwert);
      for (const e of s.stand.einheiten) Object.assign(e, { steuerung: 'computer', ruheBis: 0 });
      const m = weiter(s, 25);
      for (const x of art(m, 'faehigkeitWirkt')) if (x.einheit === 0) benutzt.add(x.taste);
      gewechselt += art(m, 'gewechselt').length;
      geschlagen += art(m, 'ladungTrifft').length;
    }
    for (const t of ['q', 'w', 'e', 'r']) expect(benutzt).toContain(t);
    expect(gewechselt).toBeGreaterThan(5);
    expect(geschlagen).toBeGreaterThan(3);
  });
});
