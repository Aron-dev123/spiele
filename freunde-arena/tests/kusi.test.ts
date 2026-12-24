import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { karteNach } from '../src/daten/karten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, sichtbarFuer } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { ATTRAPPE, type Ereignis, type Steuerung, inTakten } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('meggl').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Kusi steht in der Mitte. Alle tun nur, was der Test befiehlt. */
function mitKusi(gegner: [string, number, number][], partner?: [string, number, number], steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'meggl', steuerung: 'mensch' }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  for (const [team, liste] of [[0, partner ? [partner] : []], [1, gegner]] as const) {
    liste.forEach(([champion, x, z], i) => s.stand.einheiten.push({
      ...figur(champion), id: s.stand.einheiten.length, platz: team ? 2 + i : 1, team, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: team ? steuerung : 'mensch',
    }));
  }
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const VORN = { x: 0, z: 5 };

describe('Kusi: eigener Sturz', () => {
  it('fällt er beim Treffer durch zurückgeworfenen Schaden um, bleibt kein Angriff übrig', () => {
    const s = mitKusi([['test-tank', 0, 3]]);
    s.einheit(1)!.augments = ['stachelschwein'];
    s.einheit(0)!.leben = 1;
    const m: Ereignis[] = [];
    // Alle Tasten nacheinander, bis ihn die Stacheln erwischen
    for (const taste of ['q', 'w', 'e', 'r'] as const) if (s.einheit(0)!.leben > 0) m.push(...wirke(s, taste, { x: 0, z: 3 }, 1.5));
    const sturz = m.findIndex((e) => e.art === 'gefallen');
    expect(sturz).toBeGreaterThan(-1);
    expect(m.slice(sturz).filter((e) => ['angriffBeginnt', 'faehigkeitBeginnt', 'angriffTrifft'].includes(e.art))).toEqual([]);
    expect(s.einheit(0)!.handlung).toBeNull();
  });
});

describe('Kusi: Dickschädel', () => {
  it('betäubt mit jedem vierten Schlag und trifft dabei härter', () => {
    const s = mitKusi([['test-tank', 0, 1.4]]);
    const m = weiter(s, 4.8, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    const schlaege = art(m, 'angriffTrifft').map((e) => e.verstaerkt);
    expect(schlaege.slice(0, 4)).toEqual([false, false, false, true]);
    expect(art(m, 'zustand').filter((e) => e.zustand === 'betaeubt')).toHaveLength(1);
  });

  it('schaut aus dem Gebüsch heraus, unsichtbar ist er dort trotzdem', () => {
    const s = mitKusi([['test-tank', 0, 0]]);
    const busch = karteNach('herbsthof').buesche[0];
    Object.assign(s.einheit(0)!, { x: busch.x, z: busch.z });
    Object.assign(s.einheit(1)!, { x: busch.x + 4, z: busch.z - 1 });
    weiter(s, 0.1);
    expect(s.einheit(0)!.busch).toBe(busch.id);
    expect(sichtbarFuer(s.stand, 1, s.einheit(0)!)).toBe(true);
    // Alle anderen sind dort versteckt
    const vergleich = { ...s.einheit(0)!, champion: 'test-tank' };
    expect(sichtbarFuer(s.stand, 1, vergleich)).toBe(false);
    s.einheit(0)!.zustaende.push({ art: 'getarnt', bis: 1e9, staerke: 1, von: 0 });
    expect(sichtbarFuer(s.stand, 1, s.einheit(0)!)).toBe(false);
  });
});

describe('Kusi: Muscle-up (Q)', () => {
  it('bringt ihn zum ersten Gegner im Weg, bremst ihn und kämpft gleich weiter', () => {
    const s = mitKusi([['test-tank', 0, 4], ['test-schuetze', 0, 5.6]]);
    const m = wirke(s, 'q', VORN, 0.7);
    expect(art(m, 'sprungTrifft').map((e) => e.ziel)).toEqual([1]);
    expect(abstand(s.einheit(0)!, s.einheit(1)!)).toBeLessThan(1.6);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    expect(s.einheit(0)!.angriffsziel).toBe(1);
  });

  it('endet an Mauern und nach der vollen Weite', () => {
    const s = mitKusi([]);
    wirke(s, 'q', { x: 5, z: 0 }, 1);
    expect(s.navigation.istFrei(s.einheit(0)!)).toBe(true);
    expect(abstand(s.einheit(0)!, { x: 0, z: 0 })).toBeLessThanOrEqual(baustein('q', 'sprung').weite + 1e-6);
  });
});

describe('Kusi: Großputz (W)', () => {
  it('trifft ringsum und wischt Bremsen und Feuer von ihm und dem Partner', () => {
    const s = mitKusi([['test-tank', 0, 2], ['test-schuetze', 0, -2], ['test-tank-2', 6, 0]], ['test-magier', -2, 0]);
    for (const id of [0, 1]) {
      for (const [z, staerke] of [['verlangsamt', 0.4], ['verwurzelt', 1], ['brennt', 10], ['wund', 0.4]] as const) s.einheit(id)!.zustaende.push({ art: z, bis: 1e9, staerke, von: 2 });
    }
    const m = wirke(s, 'w', VORN, 0.4);
    for (const id of [0, 1]) {
      for (const z of ['verlangsamt', 'verwurzelt', 'brennt'] as const) expect(hat(s.einheit(id)!, z), `${id} ${z}`).toBe(false);
      expect(hat(s.einheit(id)!, 'schneller')).toBe(true);
      // Nur Bremsen und Feuer, alles andere bleibt
      expect(hat(s.einheit(id)!, 'wund')).toBe(true);
    }
    expect(art(m, 'gereinigt').map((e) => e.ziel).sort()).toEqual([0, 1]);
    expect(new Set(art(m, 'schaden').filter((e) => e.einheit === 0).map((e) => e.ziel))).toEqual(new Set([2, 3]));
  });
});

describe('Kusi: Homeoffice (E)', () => {
  const a = baustein('e', 'attrappe');

  it('lässt einen Doppelgänger stehen, der echte ist unsichtbar', () => {
    const s = mitKusi([['test-tank', 0, 4]]);
    const m = wirke(s, 'e', VORN, 0.3);
    expect(art(m, 'attrappeSteht')).toHaveLength(1);
    expect(s.stand.attrappen).toMatchObject([{ id: ATTRAPPE, von: 0, x: 0, z: 0 }]);
    expect(sichtbarFuer(s.stand, 1, s.einheit(0)!)).toBe(false);
    weiter(s, 1, [{ art: 'bewegen', einheit: 0, ziel: { x: 6, z: 0 } }]);
    expect(s.einheit(0)!.x).toBeGreaterThan(3);
    expect(s.stand.attrappen[0]).toMatchObject({ x: 0, z: 0 });
    // Nach einer Weile ist das Meeting vorbei
    weiter(s, a.dauer);
    expect(s.stand.attrappen).toEqual([]);
    expect(hat(s.einheit(0)!, 'getarnt')).toBe(false);
  });

  it('hält ein paar Schläge aus und fängt Geschosse ab', () => {
    const s = mitKusi([['test-tank', 0, 1.6], ['test-schuetze', 0, -5]]);
    wirke(s, 'e', VORN, 0.2);
    Object.assign(s.einheit(0)!, { x: 0, z: 4 });
    // Nahkampf und Pfeil treffen beide den Doppelgänger, Kusi verliert nichts
    const m = weiter(s, 1.1, [{ art: 'angreifen', einheit: 1, ziel: ATTRAPPE }, { art: 'angreifen', einheit: 2, ziel: ATTRAPPE }]);
    expect(art(m, 'attrappeTrifft').length).toBeGreaterThanOrEqual(2);
    expect(s.einheit(0)!.leben).toBe(s.einheit(0)!.werte.leben);
    const rest = weiter(s, 1.6);
    expect(art([...m, ...rest], 'attrappeWeg')).toHaveLength(1);
    expect(s.stand.attrappen).toEqual([]);
    expect(s.einheit(1)!.angriffsziel).toBeNull();
  });

  it('täuscht Computergegner, bis sie den echten sehen', () => {
    const s = mitKusi([['test-tank', 0, 5]], undefined, 'computer');
    s.einheit(1)!.ruheBis = 0;
    wirke(s, 'e', VORN, 0.2);
    Object.assign(s.einheit(0)!, { x: 7, z: -5 });
    const m = weiter(s, 1.8);
    expect(art(m, 'attrappeTrifft').length).toBeGreaterThan(0);
    // Sobald die Tarnung weg ist, gilt der echte
    s.einheit(0)!.zustaende = [];
    weiter(s, 0.6);
    expect(s.einheit(1)!.computer.ziel).toBe(0);
  });

  it('verschwindet mit Kusi und lässt sich speichern', () => {
    const s = mitKusi([['test-tank', 0, 4]]);
    wirke(s, 'e', VORN, 0.3);
    const kopie = Simulation.laden(s.speichern());
    weiter(s, 1);
    weiter(kopie, 1);
    expect(kopie.speichern()).toBe(s.speichern());
    s.einheit(0)!.leben = 1;
    s.einheit(0)!.zustaende = [{ art: 'brennt', bis: 1e9, staerke: 500, von: 1 }];
    weiter(s, 0.7);
    expect(s.einheit(0)!.gefallen).not.toBeNull();
    expect(s.stand.attrappen).toEqual([]);
  });
});

describe('Kusi: Leonie ruft an (R)', () => {
  const { dauer } = baustein('r', 'flaeche').treffer.find((w) => w.art === 'zustand')!;

  it('schickt alle vor ihm nach Hause, hinter ihm bleibt alles beim Alten', () => {
    const s = mitKusi([['test-tank', 0, 3], ['test-schuetze', 1, 4], ['test-tank-2', 0, -3]]);
    const vorher = [1, 2].map((id) => abstand(s.einheit(id)!, s.einheit(id)!.heimat));
    const m = wirke(s, 'r', VORN, 0.6);
    expect(art(m, 'zustand').filter((e) => e.zustand === 'heimwaerts').map((e) => e.ziel).sort()).toEqual([1, 2]);
    weiter(s, dauer - 0.3);
    [1, 2].forEach((id, i) => expect(abstand(s.einheit(id)!, s.einheit(id)!.heimat)).toBeLessThan(vorher[i] - 4));
    expect(s.einheit(3)!).toMatchObject({ x: 0, z: -3 });
    weiter(s, 0.5);
    expect(hat(s.einheit(1)!, 'heimwaerts')).toBe(false);
  });

  it('sperrt Angriffe und Fähigkeiten, danach geht der alte Auftrag weiter', () => {
    const s = mitKusi([['test-schuetze', 0, 2.5]]);
    wirke(s, 'r', VORN, 0.6);
    const m = weiter(s, 0.5, [{ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }, { art: 'bewegen', einheit: 1, ziel: { x: 0, z: -4 } }]);
    expect(art(m, 'abgelehnt')).toMatchObject([{ grund: 'heimwaerts' }]);
    const z = s.einheit(1)!.z;
    expect(z).toBeGreaterThan(3);
    weiter(s, dauer);
    expect(s.einheit(1)!.z).toBeLessThan(z + 4);
    weiter(s, 1.5);
    expect(s.einheit(1)!.z).toBeLessThan(z);
  });

  it('endet, sobald jemand daheim ist, und führt nie durch Mauern', () => {
    const s = mitKusi([['test-tank', 0, 3]]);
    s.einheit(1)!.heimat = { x: 0, z: 5 };
    const m = [...wirke(s, 'r', VORN, 0.6), ...weiter(s, 0.9)];
    expect(art(m, 'daheim')).toHaveLength(1);
    expect(hat(s.einheit(1)!, 'heimwaerts')).toBe(false);
    for (let i = 0; i < 16; i++) {
      const t = mitKusi([['test-tank', 0, 3]]);
      const start = t.navigation.naechsterFreierPunkt({ x: Math.cos(i) * (4 + (i % 4) * 3), z: Math.sin(i) * (4 + (i % 4) * 3) });
      Object.assign(t.einheit(1)!, start);
      t.einheit(1)!.heimat = karteNach('herbsthof').startfelder[i % 2][0];
      t.einheit(1)!.zustaende.push({ art: 'heimwaerts', bis: t.stand.takt + inTakten(2), staerke: 1, von: 0 });
      const vorher = t.navigation.findeWeg(t.einheit(1)!, t.einheit(1)!.heimat);
      for (let k = 0; k < 110; k++) {
        t.schritt([]);
        expect(t.navigation.istFrei(t.einheit(1)!)).toBe(true);
      }
      if (vorher.length) expect(abstand(t.einheit(1)!, start) > 1 || abstand(t.einheit(1)!, t.einheit(1)!.heimat) < 0.5).toBe(true);
    }
  });

  it('prallt an Unaufhaltsamen ab', () => {
    const s = mitKusi([['test-tank', 0, 3]]);
    s.einheit(1)!.zustaende.push({ art: 'unaufhaltsam', bis: 1e9, staerke: 1, von: 1 });
    wirke(s, 'r', VORN, 0.7);
    expect(hat(s.einheit(1)!, 'heimwaerts')).toBe(false);
  });
});

describe('Kusi als Computerspieler', () => {
  it('setzt in ganzen Kämpfen alle vier Fähigkeiten ein', () => {
    const benutzt: Record<string, number> = {};
    for (let i = 0; i < 6; i++) {
      const s = Simulation.neu({
        startwert: 50 + i, karte: 'herbsthof',
        belegung: ['meggl', 'test-magier', 'test-tank', 'test-schuetze'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const })),
      });
      for (let t = 0; t < 60 * 60 && s.stand.kampf.phase !== 'vorbei'; t++) {
        for (const e of s.schritt([])) if (e.art === 'faehigkeitWirkt' && e.einheit === 0) benutzt[e.taste] = (benutzt[e.taste] ?? 0) + 1;
      }
    }
    for (const t of ['q', 'w', 'e', 'r']) expect(benutzt[t] ?? 0, t).toBeGreaterThan(1);
  });
});
