import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, laufTempo } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { type Befehl, type Ereignis, type Steuerung, inTakten } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('j').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const lauf = daten.passive as Extract<typeof daten.passive, { art: 'laufen' }>;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Janik steht in der Mitte. Alle tun nur, was der Test befiehlt. */
function mitJanik(gegner: [string, number, number][], partner?: [string, number, number], steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'j', steuerung }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  for (const [team, liste] of [[0, partner ? [partner] : []], [1, gegner]] as const) {
    liste.forEach(([champion, x, z], i) => s.stand.einheiten.push({
      ...figur(champion), id: s.stand.einheiten.length, platz: team ? 2 + i : 1, team, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
    }));
  }
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const geh = (x: number, z: number): Befehl => ({ art: 'bewegen', einheit: 0, ziel: { x, z } });
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const VORN = { x: 0, z: 5 };

describe('Janik: Warmgelaufen', () => {
  it('macht mit jedem Meter schneller, bis er warm ist', () => {
    const s = mitJanik([]);
    const kalt = laufTempo(s.einheit(0)!);
    const m = weiter(s, 1.2, [geh(0, 9)]);
    const halb = laufTempo(s.einheit(0)!);
    expect(halb).toBeGreaterThan(kalt * 1.03);
    expect(art(m, 'warmgelaufen')).toHaveLength(0);
    const rest = [...weiter(s, 1, []), ...weiter(s, 3, [geh(0, -6)])];
    expect(art(rest, 'warmgelaufen')).toHaveLength(1);
    expect(laufTempo(s.einheit(0)!)).toBeCloseTo(kalt * (1 + lauf.tempo), 5);
  });

  it('macht den nächsten Schlag stärker und fängt dann von vorn an', () => {
    const s = mitJanik([['test-tank', 0, 1.4]]);
    s.einheit(0)!.passiv.zaehler = lauf.meter;
    const m = weiter(s, 2.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(art(m, 'angriffTrifft').map((e) => e.verstaerkt).slice(0, 2)).toEqual([true, false]);
    expect(s.einheit(0)!.passiv.zaehler).toBe(0);
  });

  it('zählt nur eigene Schritte, kein Schieben und keinen Husch', () => {
    const s = mitJanik([]);
    s.einheit(0)!.verschiebung = {
      eigen: false, von: { x: 0, z: 0 }, nach: { x: 0, z: 4 }, beginn: 0, ende: 20, taste: null, nr: 0, verwandelt: false, getroffen: [], werfer: null, kraft: 1, hoch: 0, portal: false,
    };
    weiter(s, 1);
    expect(s.einheit(0)!.z).toBeCloseTo(4);
    expect(s.einheit(0)!.passiv.zaehler).toBe(0);
    weiter(s, 0.5, [{ art: 'faehigkeit', einheit: 0, taste: 'd', ziel: { x: 0, z: 0 } }]);
    expect(s.einheit(0)!.z).toBeLessThan(2);
    expect(s.einheit(0)!.passiv.zaehler).toBeLessThan(0.6);
  });
});

describe('Janik: Zwischensprint (Q)', () => {
  it('führt durch alle Gegner hindurch, trifft jeden einmal und zählt als gelaufen', () => {
    const s = mitJanik([['test-tank', 0, 1.8], ['test-schuetze', 0.3, 3.4], ['test-magier', 5, 0]]);
    const m = wirke(s, 'q', VORN, 0.6);
    expect(art(m, 'sprungTrifft').map((e) => e.ziel).sort()).toEqual([1, 2]);
    expect(s.einheit(0)!.z).toBeGreaterThan(4);
    expect(s.einheit(0)!.passiv.zaehler).toBeGreaterThan(4);
  });
});

describe('Janik: Spiegelglatze (W)', () => {
  it('blendet nur Gegner im Strahl, deren Schläge gehen daneben', () => {
    const s = mitJanik([['test-tank', 0, 1.5], ['test-kaempfer', 0, -1.5], ['test-magier', 0, 4.5]]);
    const m = wirke(s, 'w', VORN, 0.4);
    expect(art(m, 'zustand').filter((e) => e.zustand === 'geblendet').map((e) => e.ziel).sort()).toEqual([1, 3]);
    const schlag = weiter(s, 1, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(art(schlag, 'daneben')).not.toHaveLength(0);
    expect(art(schlag, 'angriffTrifft').filter((e) => e.einheit === 1)).toHaveLength(0);
  });
});

describe('Janik: Doppelt oder nichts (E)', () => {
  const wette = baustein('e', 'geschoss').treffer.find((w) => w.art === 'wette') as { dauer: number };

  it('macht Q und E sofort bereit, wenn der Gegner fällt, auch durch den Partner', () => {
    const s = mitJanik([['test-tank', 0, 3], ['test-tank-2', 6, 6]], ['test-schuetze', -3, 3]);
    wirke(s, 'q', { x: 5, z: 0 }, 0.5);
    Object.assign(s.einheit(0)!, { x: 0, z: 0 });
    wirke(s, 'w', { x: -5, z: 0 }, 0.4);
    const m = wirke(s, 'e', VORN, 0.6);
    expect(art(m, 'aufgetischt')).toMatchObject([{ einheit: 0, ziel: 2, zeichen: 'wette' }]);
    const { takt } = s.stand;
    for (const t of ['q', 'w', 'e'] as const) expect(s.einheit(0)!.bereitAb[t]).toBeGreaterThan(takt);
    s.einheit(2)!.leben = 1;
    const rest = weiter(s, 1.5, [{ art: 'angreifen', einheit: 1, ziel: 2 }]);
    expect(art(rest, 'wetteVorbei')).toMatchObject([{ einheit: 0, ziel: 2, gewonnen: true }]);
    expect(s.einheit(0)!.bereitAb.q).toBeLessThanOrEqual(s.stand.takt);
    expect(s.einheit(0)!.bereitAb.e).toBeLessThanOrEqual(s.stand.takt);
    // W gehört nicht zum Einsatz
    expect(s.einheit(0)!.bereitAb.w).toBeGreaterThan(s.stand.takt);
    expect(s.stand.spaeter).toEqual([]);
    expect(hat(s.einheit(0)!, 'verlangsamt')).toBe(false);
  });

  it('bremst ihn selbst, wenn der Gegner stehen bleibt', () => {
    const s = mitJanik([['test-tank', 0, 3]]);
    const m = [...wirke(s, 'e', VORN, 0.6), ...weiter(s, wette.dauer)];
    expect(art(m, 'wetteVorbei')).toMatchObject([{ gewonnen: false }]);
    expect(hat(s.einheit(0)!, 'verlangsamt')).toBe(true);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(false);
    expect(s.einheit(0)!.bereitAb.e).toBeGreaterThan(s.stand.takt);
  });

  it('verfällt, wenn er selbst vorher fällt', () => {
    const s = mitJanik([['test-tank', 0, 3]], ['test-tank-2', 5, 5]);
    wirke(s, 'e', VORN, 0.6);
    s.einheit(0)!.leben = 1;
    s.einheit(2)!.x = 0;
    const m = [...weiter(s, 2, [{ art: 'angreifen', einheit: 2, ziel: 0 }]), ...weiter(s, 4)];
    expect(art(m, 'gefallen').map((e) => e.einheit)).toEqual([0]);
    expect(art(m, 'wetteVorbei')).toHaveLength(0);
    expect(s.stand.spaeter).toEqual([]);
  });
});

describe('Janik: Schlussrunde (R)', () => {
  const r = baustein('r', 'runde');

  it('wird immer schneller und endet mit dem Zielband', () => {
    const s = mitJanik([['test-tank', 9, 9]]);
    wirke(s, 'r', VORN, 0.4);
    const anfang = laufTempo(s.einheit(0)!);
    expect(anfang).toBeGreaterThan(daten.werte.tempo * 1.25);
    weiter(s, r.dauer - 0.6);
    expect(laufTempo(s.einheit(0)!)).toBeGreaterThan(anfang * 1.3);
    Object.assign(s.einheit(1)!, { x: s.einheit(0)!.x, z: s.einheit(0)!.z + 2 });
    const m = weiter(s, 0.6);
    expect(art(m, 'zieleinlauf')).toHaveLength(1);
    expect(art(m, 'schaden').filter((e) => e.ziel === 1)).toHaveLength(1);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    expect(s.einheit(0)!.runde).toBeNull();
    expect(laufTempo(s.einheit(0)!)).toBeLessThan(daten.werte.tempo * (1 + lauf.tempo) + 1e-6);
  });

  it('trifft, wer überrundet wird, bei jeder neuen Runde wieder', () => {
    const s = mitJanik([['test-tank', 0, 3]]);
    const hin = [...wirke(s, 'r', VORN, 0.3), ...weiter(s, 1.3, [geh(1.2, 6)])];
    expect(art(hin, 'ueberrundet')).toHaveLength(1);
    const zurueck = weiter(s, 1.2, [geh(1.2, 0)]);
    expect(art(zurueck, 'ueberrundet')).toMatchObject([{ ziel: 1, mal: 2 }]);
  });

  it('trifft niemanden, solange er nur dasteht', () => {
    const s = mitJanik([['test-tank', 0, 1.2]]);
    const m = wirke(s, 'r', VORN, 2);
    expect(art(m, 'ueberrundet')).toHaveLength(0);
  });

  it('ist vorbei, wenn er fällt', () => {
    const s = mitJanik([['test-tank', 0, 1.4]]);
    wirke(s, 'r', VORN, 0.4);
    s.einheit(0)!.leben = 1;
    const m = weiter(s, 1.5, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(art(m, 'gefallen')).toHaveLength(1);
    expect(s.einheit(0)!.runde).toBeNull();
    expect(art(m, 'zieleinlauf')).toHaveLength(0);
  });
});

describe('Janik als Computerspieler', () => {
  it('benutzt alle vier Fähigkeiten, überrundet und gewinnt auch mal eine Wette', () => {
    const benutzt = new Set<string>();
    let [runden, warm, gewonnen] = [0, 0, 0];
    for (let startwert = 1; startwert <= 8; startwert++) {
      const s = Simulation.neu({
        startwert, karte: 'herbsthof',
        belegung: [['j', 0], ['test-tank', 1], ['test-magier', 2], ['test-kaempfer', 3]].map(([champion, platz]) => ({ champion: champion as string, platz: platz as number, steuerung: 'computer' as const })),
      });
      s.einheit(0)!.bereitAb.r = 0;
      for (let i = 0; i < inTakten(45) && s.stand.kampf.phase !== 'vorbei'; i++) {
        for (const e of s.schritt([])) {
          if ('einheit' in e && e.einheit !== 0) continue;
          if (e.art === 'faehigkeitWirkt') benutzt.add(e.taste);
          if (e.art === 'ueberrundet') runden++;
          if (e.art === 'warmgelaufen') warm++;
          if (e.art === 'wetteVorbei' && e.gewonnen) gewonnen++;
        }
      }
    }
    for (const t of ['q', 'w', 'e', 'r']) expect([...benutzt]).toContain(t);
    expect(runden).toBeGreaterThan(6);
    expect(warm).toBeGreaterThan(4);
    expect(gewonnen).toBeGreaterThan(0);
  });

  it('bleibt in jedem Takt speicherbar, auch mitten in Wette und Schlussrunde', () => {
    const s = mitJanik([['test-tank', 0, 3]]);
    wirke(s, 'e', VORN, 0.6);
    wirke(s, 'r', VORN, 0.5);
    const kopie = Simulation.laden(s.speichern());
    const schritt = [geh(1, 6)];
    expect(weiter(kopie, 5.5, schritt)).toEqual(weiter(s, 5.5, schritt));
    expect(kopie.speichern()).toBe(s.speichern());
    expect(abstand(s.einheit(0)!, { x: 1, z: 6 })).toBeLessThan(0.5);
  });
});
