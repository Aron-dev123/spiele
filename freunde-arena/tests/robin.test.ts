import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, staerke, unantastbar, zurBrust } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { inTakten } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('robin').kampf;
if (daten.passive.art !== 'zurBrust') throw new Error('Robin nimmt sich jemanden zur Brust.');
const { heilung, allein, mehr, radius } = daten.passive;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;

/** Einzelne Figur, auch als dritter Gegner, für den es auf der Karte keinen Startplatz gibt. */
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Robin steht in der Mitte. Alle tun nur, was der Test befiehlt. */
function mitRobin(gegner: [string, number, number][], partner?: [string, number, number]): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'robin', steuerung: 'mensch' }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  for (const [team, liste] of [[0, partner ? [partner] : []], [1, gegner]] as const) {
    liste.forEach(([champion, x, z], i) => s.stand.einheiten.push({ ...figur(champion), id: s.stand.einheiten.length, platz: team ? 2 + i : 1, team, x, z, ruheBis: 1e9 }));
  }
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) =>
  weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const VORN = { x: 0, z: 5 };

describe('Robin: Zur Brust genommen', () => {
  it('meint den einzigen Gegner in der Nähe, bei zweien niemanden', () => {
    const s = mitRobin([['test-tank', 0, 1.5], ['test-schuetze', 2, 0], ['test-tank-2', 0, radius + 1]], ['aron', -1.5, 0]);
    const robin = s.einheit(0)!;
    expect(zurBrust(s.stand, robin)).toBeNull();
    // Wen sein Team nicht sieht oder wer schon liegt, der zählt nicht mit
    s.einheit(3)!.zustaende.push({ art: 'getarnt', bis: 1e9, staerke: 1, von: 3 });
    expect(zurBrust(s.stand, robin)?.id).toBe(2);
    s.einheit(3)!.zustaende = [];
    s.einheit(2)!.gefallen = 0;
    expect(zurBrust(s.stand, robin)?.id).toBe(3);
    s.einheit(3)!.gefallen = 0;
    expect(zurBrust(s.stand, robin)).toBeNull();
  });

  it('heilt bei jedem Treffer, unter vier Augen viel mehr, und schlägt dort härter zu', () => {
    const messen = (dazu: [string, number, number][]) => {
      const s = mitRobin([['test-tank', 0, 1.4], ...dazu]);
      s.einheit(0)!.leben = 500;
      const m = weiter(s, 0.6, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
      const treffer = m.find((e) => e.art === 'schaden')!;
      const heil = m.find((e) => e.art === 'heilung')!;
      if (heil.art !== 'heilung' || treffer.art !== 'schaden') throw new Error('Kein Treffer.');
      return { schaden: treffer.menge, teil: heil.menge / treffer.menge };
    };
    const [duell, gedraenge] = [messen([]), messen([['test-schuetze', 2, 0]])];
    expect(duell.teil).toBeCloseTo(allein, 5);
    expect(gedraenge.teil).toBeCloseTo(heilung, 5);
    expect(duell.schaden / gedraenge.schaden).toBeCloseTo(1 + mehr, 5);
    expect(allein).toBeGreaterThan(heilung * 2);
  });
});

describe('Robin: Olympiaday-Pokal (Q)', () => {
  const pokal = baustein('q', 'geschoss');
  const { nach } = pokal.treffer.find((w) => w.art === 'spaeter')!;

  it('trifft den Ersten in der Richtung und bremst ihn, die Rechnung kommt später und ist teurer', () => {
    const s = mitRobin([['test-tank', 0, 3], ['test-schuetze', 0, 5], ['test-tank-2', 0, -2]]);
    const m = wirke(s, 'q', VORN, 0.6);
    expect(m.filter((e) => e.art === 'aufgetischt').map((e) => e.art === 'aufgetischt' && e.ziel)).toEqual([1]);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    const sofort = s.einheit(1)!.werte.leben - s.einheit(1)!.leben;
    expect(sofort).toBeGreaterThan(0);
    const spaeter = weiter(s, nach);
    expect(spaeter.filter((e) => e.art === 'faellig')).toHaveLength(1);
    expect(s.einheit(1)!.werte.leben - s.einheit(1)!.leben).toBeGreaterThan(sofort * 2.5);
    expect(s.stand.spaeter).toEqual([]);
    for (const id of [2, 3]) expect(s.einheit(id)!.leben).toBe(s.einheit(id)!.werte.leben);
  });

  it('fliegt nur so weit wie angezeigt', () => {
    const s = mitRobin([['test-tank', 0, pokal.reichweite + 2.5]]);
    const m = wirke(s, 'q', VORN, 1.2);
    expect(m.some((e) => e.art === 'abgefeuert')).toBe(true);
    expect(s.stand.geschosse).toEqual([]);
    expect(s.einheit(1)!.leben).toBe(s.einheit(1)!.werte.leben);
  });

  it('erlässt die Rechnung, wenn der Gast vorher umfällt, aber nicht, wenn Robin umfällt', () => {
    const s = mitRobin([['test-tank', 0, 2], ['test-schuetze', 3, 0]]);
    wirke(s, 'q', VORN, 0.4);
    s.einheit(0)!.bereitAb.q = 0;
    wirke(s, 'q', { x: 5, z: 0 }, 0.5);
    expect(s.stand.spaeter).toHaveLength(2);
    s.einheit(0)!.gefallen = s.stand.takt;
    s.einheit(1)!.gefallen = s.stand.takt;
    s.einheit(0)!.belebt = s.einheit(1)!.belebt = true;
    s.stand.einheiten.push({ ...structuredClone(s.einheit(2)!), id: 3, platz: 1, team: 0, x: 15, z: 0 });
    const m = weiter(s, nach);
    expect(m.filter((e) => e.art === 'faellig').map((e) => e.art === 'faellig' && e.ziel)).toEqual([2]);
  });
});

describe('Robin: Pivot-Tabelle (W)', () => {
  it('schickt den Gegner in die falsche Richtung', () => {
    // Er will auf Robin zu und läuft weg
    const s = mitRobin([['test-tank', 0, 3]]);
    weiter(s, 0.1, [{ art: 'bewegen', einheit: 1, ziel: { x: 0, z: -4 } }]);
    const vorher = s.einheit(1)!.z;
    const m = wirke(s, 'w', VORN, 0.4);
    expect(m.some((e) => e.art === 'zustand' && e.zustand === 'verwirrt')).toBe(true);
    const beginn = s.einheit(1)!.z;
    weiter(s, 0.8);
    expect(s.einheit(1)!.z).toBeGreaterThan(beginn + 0.7);
    // Dabei schleicht er nur, und Robin ist schneller als er
    expect(staerke(s.einheit(1)!, 'verlangsamt')).toBeGreaterThan(0.3);
    expect(hat(s.einheit(0)!, 'schneller')).toBe(true);
    expect(beginn).toBeLessThan(vorher);
    // Danach findet er seinen Weg wieder
    weiter(s, 1.2);
    expect(hat(s.einheit(1)!, 'verwirrt')).toBe(false);
    const danach = s.einheit(1)!.z;
    weiter(s, 0.5);
    expect(s.einheit(1)!.z).toBeLessThan(danach);
  });

  it('holt Flüchtende zurück und sperrt Angriffe und Fähigkeiten', () => {
    const s = mitRobin([['test-schuetze', 0, 2.2]]);
    weiter(s, 0.1, [{ art: 'bewegen', einheit: 1, ziel: { x: 0, z: 9 } }]);
    wirke(s, 'w', VORN, 0.6);
    expect(hat(s.einheit(1)!, 'verwirrt')).toBe(true);
    const z = s.einheit(1)!.z;
    const m = weiter(s, 0.6, [{ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }]);
    expect(m.find((e) => e.art === 'abgelehnt')).toMatchObject({ grund: 'verwirrt' });
    expect(s.einheit(1)!.z).toBeLessThan(z - 0.4);
    const angriff = weiter(s, 0.3, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(angriff.some((e) => e.art === 'angriffBeginnt')).toBe(false);
  });

  it('lässt niemanden durch Mauern oder vom Feld laufen', () => {
    for (let i = 0; i < 24; i++) {
      const s = mitRobin([['test-tank', 0, 3]]);
      const start = s.navigation.naechsterFreierPunkt({ x: Math.cos(i) * (3 + (i % 5) * 3), z: Math.sin(i) * (3 + (i % 5) * 3) });
      const e = Object.assign(s.einheit(1)!, start);
      e.zustaende.push({ art: 'verwirrt', bis: s.stand.takt + 180, staerke: 1, von: 0 });
      s.schritt([{ art: 'bewegen', einheit: 1, ziel: { x: 0, z: 0 } }]);
      for (let t = 0; t < 170; t++) {
        const vorher = { x: e.x, z: e.z };
        s.schritt([]);
        expect(s.navigation.istFrei(e)).toBe(true);
        expect(abstand(vorher, e)).toBeLessThan(0.12);
      }
    }
  });
});

describe('Robin: Vollgas (E)', () => {
  it('fährt alle auf dem Weg um, stößt sie zur Seite und hält am Ziel', () => {
    const s = mitRobin([['test-tank', 0.4, 3], ['test-schuetze', -0.4, 5], ['test-tank-2', 4, 4]]);
    const m = wirke(s, 'e', { x: 0, z: 7 }, 1.4);
    expect(m.filter((e) => e.art === 'sprungTrifft').map((e) => e.art === 'sprungTrifft' && e.ziel)).toEqual([1, 2]);
    expect(s.einheit(0)!.z).toBeCloseTo(7, 0);
    expect(s.einheit(1)!.x).toBeGreaterThan(1.1);
    expect(s.einheit(2)!.x).toBeLessThan(-1.1);
    expect(s.einheit(3)!.leben).toBe(s.einheit(3)!.werte.leben);
  });

  it('ist viel schneller als Aron zu Fuß oder im Kart', () => {
    expect(baustein('e', 'sprung').tempo).toBeGreaterThan(championNach('aron').kampf.werte.tempo * 3);
  });
});

describe('Robin: Hütchenspiel (R)', () => {
  const spiel = baustein('r', 'huetchen');
  const DAUER = spiel.dauer;

  it('verschwindet mit dem Gegner, taucht hinter ihm auf und betäubt ihn', () => {
    const s = mitRobin([['test-tank', 0, 4], ['test-schuetze', 4, 2]]);
    const [robin, tank, schuetze] = [0, 1, 2].map((i) => s.einheit(i)!);
    // Der Tank schaut zu Robin, hinter ihm ist also weiter weg
    Object.assign(tank, { blickX: 0, blickZ: -1 });
    robin.leben = 900;
    const m = wirke(s, 'r', tank, 0.5);
    expect(m.find((e) => e.art === 'huetchenDrauf')).toMatchObject({ einheit: 0, ziel: 1 });
    for (const e of [robin, tank]) expect(unantastbar(e) && hat(e, 'huetchen')).toBe(true);
    expect(hat(schuetze, 'huetchen')).toBe(false);
    expect(tank.leben).toBe(tank.werte.leben);
    const danach = weiter(s, DAUER);
    expect(danach.filter((e) => e.art === 'huetchenWeg')).toHaveLength(1);
    for (const e of [robin, tank]) expect(unantastbar(e) || hat(e, 'huetchen')).toBe(false);
    expect(robin.z).toBeGreaterThan(tank.z + 0.8);
    expect(hat(tank, 'betaeubt')).toBe(true);
    expect(tank.werte.leben - tank.leben).toBeGreaterThan(150);
    expect(danach.some((e) => e.art === 'heilung' && e.ziel === 0 && e.menge >= robin.werte.leben * 0.09)).toBe(true);
    // Er bleibt dran, ohne dass man noch einmal klicken muss
    expect([...danach, ...weiter(s, 0.8)].some((e) => e.art === 'angriffBeginnt' && e.einheit === 0 && e.ziel === 1)).toBe(true);
  });

  it('nimmt den, der dem Mauszeiger am nächsten ist, und niemanden außer Reichweite', () => {
    const s = mitRobin([['test-tank', 0, 3], ['test-schuetze', 3, 0], ['test-tank-2', 0, -spiel.weite - 1]]);
    expect(wirke(s, 'r', { x: 4, z: 1 }, 0.4).find((e) => e.art === 'huetchenDrauf')).toMatchObject({ ziel: 2 });
    const t = mitRobin([['test-tank', 0, spiel.weite + 1]]);
    const m = wirke(t, 'r', VORN, 0.4);
    expect(m.some((e) => e.art === 'insLeere')).toBe(true);
    expect(hat(t.einheit(0)!, 'huetchen')).toBe(false);
    expect(t.einheit(0)!.bereitAb.r - t.stand.takt).toBeLessThan(inTakten(6));
  });

  it('schützt beide, solange die Hütchen stehen, und lässt beide nichts tun', () => {
    const s = mitRobin([['test-tank', 0, 3], ['test-schuetze', 3, 3]]);
    wirke(s, 'r', VORN, 0.4);
    const [robin, tank] = [s.einheit(0)!, s.einheit(1)!];
    const [a, b] = [robin.leben, tank.leben];
    s.stand.spaeter.push({ id: 99, von: 2, ziel: 0, zeichen: 'rechnung', beginn: 0, faellig: s.stand.takt, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 500 }], gewinn: null });
    const m = weiter(s, 0.6, [
      { art: 'bewegen', einheit: 1, ziel: { x: 0, z: 9 } }, { art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }, { art: 'faehigkeit', einheit: 0, taste: 'q', ziel: VORN }, { art: 'angreifen', einheit: 2, ziel: 0 },
    ]);
    expect(m.some((e) => (e.art === 'faehigkeitWirkt' || e.art === 'angriffBeginnt') && e.einheit < 2)).toBe(false);
    expect([robin.leben, tank.leben]).toEqual([a, b]);
    expect(tank.z).toBeCloseTo(3, 1);
  });

  it('landet nie in einer Mauer und bleibt nirgends hängen', () => {
    let gespielt = 0;
    for (let i = 0; i < 24; i++) {
      const s = mitRobin([['test-tank', 0, 3]]);
      const [robin, tank] = [s.einheit(0)!, s.einheit(1)!];
      const wo = s.navigation.naechsterFreierPunkt({ x: Math.cos(i) * (3 + (i % 5) * 3), z: Math.sin(i) * (3 + (i % 5) * 3) });
      Object.assign(tank, wo, { blickX: Math.sin(i * 2), blickZ: Math.cos(i * 2) });
      Object.assign(robin, s.navigation.naechsterFreierPunkt({ x: wo.x + 2, z: wo.z + 1 }));
      // Steht der Tank im Gebüsch oder hinter einem Felsen, sieht Robin ihn nicht
      if (!wirke(s, 'r', tank, 0.4).some((e) => e.art === 'huetchenDrauf')) continue;
      gespielt++;
      weiter(s, DAUER);
      expect(s.navigation.istFrei(robin)).toBe(true);
      expect(abstand(robin, tank)).toBeLessThan(1.8);
      expect(hat(robin, 'huetchen') || hat(tank, 'huetchen')).toBe(false);
    }
    expect(gespielt).toBeGreaterThan(18);
  });

  it('lässt sich mit einem unaufhaltsamen Gegner nicht spielen', () => {
    const s = mitRobin([['test-tank', 0, 3]]);
    s.einheit(1)!.zustaende.push({ art: 'unaufhaltsam', bis: 1e9, staerke: 1, von: 1 });
    expect(wirke(s, 'r', VORN, 0.4).some((e) => e.art === 'insLeere')).toBe(true);
  });
});

describe('Robin im ganzen Kampf', () => {
  it('nutzt als Computerspieler alle vier Fähigkeiten und lüftet jedes Hütchen wieder', () => {
    const benutzt = new Set<string>();
    let [drauf, weg] = [0, 0];
    for (let i = 1; i <= 8; i++) {
      const s = Simulation.neu({
        startwert: i * 31, karte: 'herbsthof',
        belegung: ['robin', 'aron', 'adi-hue', 'test-schuetze'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' })),
      });
      while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < 60 * 120) {
        for (const e of s.schritt([])) {
          if (e.art === 'faehigkeitWirkt' && e.einheit === 0) benutzt.add(e.taste);
          if (e.art === 'huetchenDrauf') drauf++;
          if (e.art === 'huetchenWeg') weg++;
        }
        // Unter Hütchen stecken immer genau zwei: Robin und einer von drüben
        const unter = s.stand.einheiten.filter((e) => hat(e, 'huetchen'));
        if (s.stand.kampf.phase === 'laeuft' && unter.length) expect(unter.map((e) => e.team)).toEqual([0, 1]);
      }
      expect(s.stand.kampf.phase).toBe('vorbei');
    }
    expect([...benutzt].sort()).toEqual(expect.arrayContaining(['e', 'q', 'r', 'w']));
    expect(drauf).toBeGreaterThan(4);
    expect(weg).toBe(drauf);
  });

  it('läuft nach Speichern und Laden genauso weiter', () => {
    const s = mitRobin([['test-tank', 0, 1.8], ['test-schuetze', 5, 0]]);
    wirke(s, 'q', VORN, 0.5);
    wirke(s, 'r', VORN, 0.4);
    expect(hat(s.einheit(1)!, 'huetchen')).toBe(true);
    const t = Simulation.laden(s.speichern());
    wirke(s, 'q', { x: 5, z: 0 }, 2);
    wirke(t, 'q', { x: 5, z: 0 }, 2);
    expect(t.speichern()).toBe(s.speichern());
  });
});
