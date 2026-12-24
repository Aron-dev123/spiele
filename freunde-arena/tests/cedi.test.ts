import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import type { Punkt } from '../src/regeln/geometrie';
import { hat, punktestand } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter, wirkungAus, zustandAus } from './hilfen';

const daten = championNach('cedi').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const spiel = daten.passive as Extract<typeof daten.passive, { art: 'ballwechsel' }>;
const ball = baustein('r', 'huepfer');
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Cedi (0) steht in der Mitte, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitCedi(gegner: [string, number, number][], steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'cedi', steuerung }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  gegner.forEach(([champion, x, z], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team: 1, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const schlage = (ziel: number): Befehl => ({ art: 'angreifen', einheit: 0, ziel });
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const VORN = { x: 0, z: 5 };

describe('Cedi: 15, 30, 40, Spiel!', () => {
  it('zählt je Gegner mit, und der vierte Ball ist ein Ass', () => {
    const s = mitCedi([['test-tank', 0, 4]]);
    s.einheit(1)!.werte.leben = s.einheit(1)!.leben = 9000;
    const [baelle, m]: [Map<number, string>, Ereignis[]] = [new Map(), []];
    for (let i = 0; i < 60 * 7; i++) {
      m.push(...s.schritt(i ? [] : [schlage(1)]));
      for (const g of s.stand.geschosse) baelle.set(g.id, g.bild);
    }
    const punkte = art(m, 'punkt').map((e) => e.stand);
    expect(punkte.slice(0, 6)).toEqual([1, 2, 3, 4, 1, 2]);
    const treffer = art(m, 'angriffTrifft');
    expect(treffer.map((e) => e.verstaerkt).slice(0, 5)).toEqual([false, false, false, true, false]);
    expect([...baelle.values()].slice(0, 5)).toEqual(['tennisball', 'tennisball', 'tennisball', 'ass', 'tennisball']);
  });

  it('macht mit dem Ass deutlich mehr Schaden', () => {
    const s = mitCedi([['test-tank', 0, 4]]);
    const er = s.einheit(1)!;
    er.werte.leben = er.leben = 9000;
    const verlust: number[] = [];
    const takte = Array.from({ length: 60 * 5 }, (_, i) => i);
    let vorher = er.leben;
    for (const i of takte) {
      const m = s.schritt(i ? [] : [schlage(1)]);
      if (m.some((e) => e.art === 'angriffTrifft')) verlust.push(vorher - er.leben);
      vorher = er.leben;
    }
    expect(verlust[1]).toBeCloseTo(verlust[0], 3);
    expect(verlust[3]).toBeGreaterThan(verlust[0] * 1.8);
  });

  it('führt für jeden Gegner einen eigenen Stand, und der verfällt nach einer Pause', () => {
    const s = mitCedi([['test-tank', 0, 4], ['test-tank-2', 4, 0]]);
    weiter(s, 2.2, [schlage(1)]);
    const [ich, a, b] = [0, 1, 2].map((id) => s.einheit(id)!);
    const stand = punktestand(s.stand, ich, a);
    expect(stand).toBeGreaterThan(0);
    expect(punktestand(s.stand, ich, b)).toBe(0);
    weiter(s, 1.2, [{ art: 'stopp', einheit: 0 }, schlage(2)]);
    expect(punktestand(s.stand, ich, b)).toBe(1);
    expect(punktestand(s.stand, ich, a)).toBe(stand);
    weiter(s, spiel.dauer + 0.2, [{ art: 'stopp', einheit: 0 }]);
    expect(punktestand(s.stand, ich, a)).toBe(0);
    expect(hat(a, 'angezaehlt')).toBe(false);
  });

  it('zählt Fähigkeiten nicht mit', () => {
    const s = mitCedi([['test-tank', 0, 4]]);
    expect(art(wirke(s, 'q', VORN, 1.2), 'punkt')).toHaveLength(0);
  });
});

describe('Cedi: Aufschlag (Q)', () => {
  it('fliegt weit und durch alle hindurch', () => {
    const s = mitCedi([['test-tank', 0, 3], ['test-schuetze', 0.2, 6]]);
    const m = wirke(s, 'q', VORN, 1.4);
    expect(art(m, 'schaden').map((e) => e.ziel)).toEqual([1, 2]);
  });
});

describe('Cedi: Flachwitz (W)', () => {
  it('hält fest, wer ihn hören muss, danach geht es nur langsam weiter', () => {
    const s = mitCedi([['test-tank', 0.5, 4], ['test-schuetze', 0, -3]]);
    wirke(s, 'w', VORN, 0.6);
    const [vorn, hinten] = [s.einheit(1)!, s.einheit(2)!];
    expect(hat(vorn, 'verwurzelt')).toBe(true);
    expect(hat(hinten, 'verwurzelt')).toBe(false);
    const ort = { x: vorn.x, z: vorn.z };
    weiter(s, 0.5, [{ art: 'bewegen', einheit: 1, ziel: { x: 6, z: 4 } }]);
    expect(Math.hypot(vorn.x - ort.x, vorn.z - ort.z)).toBeLessThan(0.05);
    weiter(s, zustandAus(daten.faehigkeiten.w, 'verwurzelt').dauer - 0.6);
    expect(hat(vorn, 'verwurzelt')).toBe(false);
    expect(hat(vorn, 'verlangsamt')).toBe(true);
    expect(vorn.x).toBeGreaterThan(ort.x);
  });
});

describe('Cedi: Pasta-Pause (E)', () => {
  it('heilt und lässt ihn schneller schlagen', () => {
    const mitPasta = mitCedi([['test-tank', 0, 4]]);
    const ohne = mitCedi([['test-tank', 0, 4]]);
    for (const s of [mitPasta, ohne]) s.einheit(1)!.werte.leben = s.einheit(1)!.leben = 9000;
    const heilung = wirkungAus<{ menge: number; anteil: number }>(daten.faehigkeiten.e, (w) => w.art === 'heilung');
    const ich = mitPasta.einheit(0)!;
    ich.leben = 500;
    wirke(mitPasta, 'e', VORN, 0.7);
    expect(ich.leben).toBeCloseTo(500 + heilung.menge + heilung.anteil * ich.werte.leben, 0);
    const schlaege = (s: Simulation) => art(weiter(s, 3, [schlage(1)]), 'angriffTrifft').length;
    expect(schlaege(mitPasta)).toBeGreaterThan(schlaege(ohne));
  });

  it('nutzt der Computer erst, wenn Leben fehlt', () => {
    const probe = (anteil: number) => {
      const s = mitCedi([['test-tank', 0, 5]], 'computer');
      s.einheit(0)!.ruheBis = 0;
      s.einheit(0)!.leben = s.einheit(0)!.werte.leben * anteil;
      s.einheit(1)!.werte.leben = s.einheit(1)!.leben = 9000;
      return art(weiter(s, 3), 'faehigkeitWirkt').some((e) => e.einheit === 0 && e.taste === 'e');
    };
    expect(probe(1)).toBe(false);
    expect(probe(0.5)).toBe(true);
  });
});

describe('Cedi: Matchball (R)', () => {
  const reihe = [0, 1, 2].map((i): [string, number, number] => [['test-tank', 'test-tank-2', 'test-schuetze'][i], 0, 5 + ball.weite * i]);

  it('zeigt sofort drei Stellen, schlägt nacheinander ein und trifft jeden dort einmal', () => {
    const s = mitCedi(reihe);
    const m: Ereignis[] = [];
    const wann = new Map<number, number>();
    for (let i = 0; i < 60 * 4; i++) {
      const neu = s.schritt(i ? [] : [{ art: 'faehigkeit', einheit: 0, taste: 'r', ziel: VORN }]);
      for (const e of art(neu, 'schaden')) wann.set(e.ziel, i);
      m.push(...neu);
    }
    const [flug] = art(m, 'huepfer');
    expect(flug.orte).toHaveLength(ball.spruenge + 1);
    expect(flug.orte.map((o) => o.z)).toEqual([5, 5 + ball.weite, 5 + 2 * ball.weite].map((z) => expect.closeTo(z, 3)));
    expect(art(m, 'schaden').map((e) => e.ziel)).toEqual([1, 2, 3]);
    expect(wann.get(2)! - wann.get(1)!).toBeCloseTo(ball.pause * 60, -0.5);
    expect(wann.get(3)! - wann.get(2)!).toBeCloseTo(ball.pause * 60, -0.5);
  });

  it('lässt sich in Ruhe verlassen', () => {
    const s = mitCedi([['test-tank', 0, 5]]);
    const m = weiter(s, 3, [{ art: 'faehigkeit', einheit: 0, taste: 'r', ziel: VORN }, { art: 'bewegen', einheit: 1, ziel: { x: 5, z: 5 } }]);
    expect(art(m, 'schaden')).toHaveLength(0);
  });
});

it('Cedi kämpft als Computer mit allem, was er hat', () => {
  const benutzt = new Set<string>();
  const vier = () => ['q', 'w', 'e', 'r'].filter((taste) => benutzt.has(taste));
  for (let i = 0; i < 12 && vier().length < 4; i++) {
    const s = Simulation.neu({
      startwert: 50 + i, karte: 'herbsthof',
      belegung: ['cedi', 'test-magier', 'test-tank', 'test-kaempfer'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const })),
    });
    for (const e of art(weiter(s, 45), 'faehigkeitWirkt')) if (e.einheit === 0) benutzt.add(e.taste);
  }
  expect(vier()).toEqual(['q', 'w', 'e', 'r']);
});
