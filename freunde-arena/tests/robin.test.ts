import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { gesellschaft, hat } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { inTakten } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('robin').kampf;
if (daten.passive.art !== 'gesellschaft') throw new Error('Robin braucht Gesellschaft.');
const { jePerson, radius } = daten.passive;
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

describe('Robin: In Gesellschaft', () => {
  it('zählt Freunde und Gegner in der Nähe, aber keine Gefallenen und niemanden, den sein Team nicht sieht', () => {
    const s = mitRobin([['test-tank', 0, 1.5], ['test-schuetze', 2, 0], ['test-tank-2', 0, radius + 1]], ['aron', -1.5, 0]);
    const robin = s.einheit(0)!;
    expect(gesellschaft(s.stand, robin)).toBe(3);
    s.einheit(3)!.zustaende.push({ art: 'getarnt', bis: 1e9, staerke: 1, von: 3 });
    expect(gesellschaft(s.stand, robin)).toBe(2);
    s.einheit(1)!.gefallen = 0;
    expect(gesellschaft(s.stand, robin)).toBe(1);
  });

  it('heilt bei jedem Treffer, im Gedränge mehr', () => {
    const heilung = (mehr: [string, number, number][]) => {
      const s = mitRobin([['test-tank', 0, 1.4], ...mehr]);
      s.einheit(0)!.leben = 500;
      const m = weiter(s, 0.6, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
      const treffer = m.find((e) => e.art === 'schaden')!;
      const heil = m.find((e) => e.art === 'heilung')!;
      return heil.art === 'heilung' && treffer.art === 'schaden' ? heil.menge / treffer.menge : 0;
    };
    expect(heilung([])).toBeCloseTo(jePerson, 5);
    expect(heilung([['test-schuetze', 2, 0], ['test-tank-2', -2, 0]])).toBeCloseTo(3 * jePerson, 5);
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
    expect(s.einheit(1)!.z).toBeGreaterThan(beginn + 1.5);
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
    expect(s.einheit(1)!.z).toBeLessThan(z - 1);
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

describe('Robin: Auf den Arm genommen (R)', () => {
  const { dauer, wurf } = baustein('r', 'packen');

  it('trägt den Gegner mit und wirft ihn auf Tastendruck in die anderen', () => {
    const s = mitRobin([['test-tank', 0, 1.8], ['test-schuetze', 5, 0.5]]);
    const [robin, tim, joel] = [0, 1, 2].map((i) => s.einheit(i)!);
    const m = wirke(s, 'r', VORN, 0.4);
    expect(m.some((e) => e.art === 'gepackt')).toBe(true);
    expect(robin.traegt?.ziel).toBe(1);
    // Er läuft mit ihm los, der andere kann nichts tun
    const kein = weiter(s, 0.5, [{ art: 'bewegen', einheit: 0, ziel: { x: 2, z: 0 } }, { art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }]);
    expect(kein.some((e) => e.art === 'faehigkeitWirkt' && e.einheit === 1)).toBe(false);
    expect(robin.x).toBeGreaterThan(1.2);
    expect(abstand(robin, tim)).toBeLessThan(0.1);
    const w = wirke(s, 'r', joel, 0.9);
    expect(w.some((e) => e.art === 'geworfen')).toBe(true);
    expect(w.some((e) => e.art === 'welle')).toBe(true);
    expect(robin.traegt).toBeNull();
    expect(abstand(tim, joel)).toBeLessThan(1.2);
    for (const e of [tim, joel]) expect(hat(e, 'betaeubt')).toBe(true);
    expect(tim.werte.leben - tim.leben).toBeGreaterThan(wurf.landung.treffer[0].art === 'schaden' ? wurf.landung.treffer[0].grund : 0);
    expect(joel.leben).toBeLessThan(joel.werte.leben);
  });

  it('wirft am Ende der Zeit von selbst und fliegt dabei über Mauern', () => {
    const s = mitRobin([['test-tank', 0, 1.8]]);
    wirke(s, 'r', VORN, 0.4);
    const m = weiter(s, dauer);
    expect(m.some((e) => e.art === 'geworfen')).toBe(true);
    expect(s.einheit(0)!.traegt).toBeNull();
    weiter(s, 1);
    expect(s.navigation.istFrei(s.einheit(1)!)).toBe(true);
    expect(s.einheit(1)!.z).toBeGreaterThan(3);
  });

  it('lässt los, wenn Robin betäubt wird oder umfällt', () => {
    for (const was of ['betaeubt', 'tot'] as const) {
      const s = mitRobin([['test-tank', 0, 1.8], ['test-schuetze', 6, 0]]);
      wirke(s, 'r', VORN, 0.4);
      if (was === 'betaeubt') s.einheit(0)!.zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 60, staerke: 1, von: 2 });
      else {
        s.einheit(0)!.leben = 1;
        s.stand.spaeter.push({ id: 99, von: 2, ziel: 0, zeichen: 'rechnung', beginn: 0, faellig: s.stand.takt, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 500 }], gewinn: null });
        // Ohne lebenden Partner wäre der Kampf hier vorbei
        s.stand.einheiten.push({ ...structuredClone(s.einheit(2)!), id: 3, platz: 1, team: 0, x: 15, z: 0 });
      }
      const m = weiter(s, 0.1);
      expect(m.some((e) => e.art === 'losgelassen')).toBe(true);
      expect(hat(s.einheit(1)!, 'getragen')).toBe(false);
      expect(abstand(s.einheit(0)!, s.einheit(1)!)).toBeGreaterThan(0.5);
    }
  });

  it('greift er ins Leere, ist die Fähigkeit schnell wieder da, und solange er trägt, geht sonst nichts', () => {
    const s = mitRobin([['test-tank', 0, 6]]);
    const m = wirke(s, 'r', VORN, 0.4);
    expect(m.some((e) => e.art === 'insLeere')).toBe(true);
    expect(s.einheit(0)!.bereitAb.r - s.stand.takt).toBeLessThan(inTakten(6));
    const t = mitRobin([['test-tank', 0, 1.8]]);
    wirke(t, 'r', VORN, 0.4);
    expect(wirke(t, 'q', VORN, 0.1).find((e) => e.art === 'abgelehnt')).toMatchObject({ grund: 'haendeVoll' });
    expect(weiter(t, 0.8, [{ art: 'angreifen', einheit: 0, ziel: 1 }]).some((e) => e.art === 'angriffBeginnt')).toBe(false);
  });
});

describe('Robin im ganzen Kampf', () => {
  it('nutzt als Computerspieler alle vier Fähigkeiten und wirft Gegner', () => {
    const benutzt = new Set<string>();
    let geworfen = 0;
    for (let i = 1; i <= 8; i++) {
      const s = Simulation.neu({
        startwert: i * 31, karte: 'herbsthof',
        belegung: ['robin', 'aron', 'adi-hue', 'test-schuetze'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' })),
      });
      while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < 60 * 120) {
        for (const e of s.schritt([])) {
          if (e.art === 'faehigkeitWirkt' && e.einheit === 0) benutzt.add(e.taste);
          if (e.art === 'geworfen') geworfen++;
        }
        const r = s.einheit(0)!;
        // Getragen wird nur, wen jemand trägt
        for (const e of s.stand.einheiten) if (hat(e, 'getragen') && s.stand.kampf.phase === 'laeuft') expect(r.traegt?.ziel).toBe(e.id);
      }
      expect(s.stand.kampf.phase).toBe('vorbei');
    }
    expect([...benutzt].sort()).toEqual(expect.arrayContaining(['e', 'q', 'r', 'w']));
    expect(geworfen).toBeGreaterThan(4);
  });

  it('läuft nach Speichern und Laden genauso weiter', () => {
    const s = mitRobin([['test-tank', 0, 1.8], ['test-schuetze', 5, 0]]);
    wirke(s, 'q', VORN, 0.5);
    wirke(s, 'r', VORN, 0.4);
    const t = Simulation.laden(s.speichern());
    wirke(s, 'r', { x: 5, z: 0 }, 2);
    wirke(t, 'r', { x: 5, z: 0 }, 2);
    expect(t.speichern()).toBe(s.speichern());
  });
});
