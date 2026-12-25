import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import type { Punkt } from '../src/regeln/geometrie';
import { hat, laufTempo, sichtbarFuer, staerke } from '../src/regeln/kampf';
import { KARTEN } from '../src/daten/karten';
import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter, zustandAus } from './hilfen';

const daten = championNach('janko').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const story = daten.passive as Extract<typeof daten.passive, { art: 'mitfilmen' }>;
const riecher = baustein('e', 'wittern');
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Janko (0) steht in der Mitte, daneben sein Partner (1), dann die Gegner. Alle tun nur, was der Test befiehlt. */
function mitJanko(partner: [string, number, number] | null, gegner: [string, number, number][], steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'janko', steuerung }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  for (const [team, liste] of [[0, partner ? [partner] : []], [1, gegner]] as const) {
    liste.forEach(([champion, x, z], i) => s.stand.einheiten.push({
      ...figur(champion), id: s.stand.einheiten.length, platz: team ? 2 + i : 1, team, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
    }));
  }
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const schlage = (wer: number, ziel: number): Befehl => ({ art: 'angreifen', einheit: wer, ziel });
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const VORN = { x: 0, z: 5 };
const BUSCH = KARTEN.find((k) => k.id === 'herbsthof')!.buesche[0];

describe('Janko: Story läuft', () => {
  it('sammelt für jeden Treffer des Partners ein Herz, nicht für eigene', () => {
    const s = mitJanko(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6]]);
    const eigene = weiter(s, 2.5, [schlage(0, 2)]);
    expect(art(eigene, 'angriffTrifft').length).toBeGreaterThan(0);
    expect(art(eigene, 'herz')).toHaveLength(0);
    const m = weiter(s, 3, [{ art: 'stopp', einheit: 0 }, schlage(1, 2)]);
    const treffer = art(m, 'angriffTrifft').filter((e) => e.einheit === 1).length;
    expect(treffer).toBeGreaterThan(1);
    expect(art(m, 'herz')).toHaveLength(treffer);
    expect(art(m, 'herz').at(-1)).toMatchObject({ einheit: 0, von: 1, ziel: 2, herzen: treffer });
  });

  it('heilt beim zehnten Herz beide und fängt von vorn an', () => {
    const s = mitJanko(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6]]);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    ich.leben = er.leben = 600;
    ich.passiv.zaehler = story.n - 1;
    const m = weiter(s, 1.6, [schlage(1, 2)]);
    expect(art(m, 'storyVoll')).toEqual([{ art: 'storyVoll', einheit: 0, partner: 1 }]);
    expect(ich.leben).toBeGreaterThan(600 + 70);
    expect(er.leben).toBeGreaterThan(600 + 70);
    expect(ich.passiv.zaehler).toBeLessThan(3);
  });

  it('zählt auch Fähigkeiten, aber einen Schlag in die Menge nur einmal', () => {
    const s = mitJanko(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6], ['test-schuetze', 4.4, 0.4], ['test-magier', 1.6, 0.6]]);
    const m = weiter(s, 0.6, [{ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 3, z: 1.6 } }]);
    expect(new Set(art(m, 'schaden').map((e) => e.ziel)).size).toBeGreaterThan(1);
    expect(art(m, 'herz')).toHaveLength(1);
  });
});

describe('Janko: Selfie mit Blitz (Q)', () => {
  it('blendet vor ihm, und Geblendete schlagen daneben', () => {
    const s = mitJanko(null, [['test-tank', 0.4, 1.7], ['test-schuetze', 0, -3]]);
    wirke(s, 'q', VORN, 0.4);
    expect(hat(s.einheit(1)!, 'geblendet')).toBe(true);
    expect(hat(s.einheit(2)!, 'geblendet')).toBe(false);
    const vorher = s.einheit(0)!.leben;
    weiter(s, 1, [schlage(1, 0)]);
    expect(s.einheit(0)!.leben).toBe(vorher);
  });
});

describe('Janko: Filter drauf (W)', () => {
  it('gibt dem Partner Schild und Tempo', () => {
    const s = mitJanko(['test-kaempfer', 4, 0], []);
    const vorher = laufTempo(s.einheit(1)!);
    const da = zustandAus(daten.faehigkeiten.w, 'schild');
    wirke(s, 'w', VORN, 0.1);
    expect(staerke(s.einheit(1)!, 'schild')).toBeCloseTo(da.staerke + da.macht! * s.einheit(0)!.werte.macht, 3);
    expect(laufTempo(s.einheit(1)!)).toBeGreaterThan(vorher * 1.2);
    expect(hat(s.einheit(0)!, 'schild')).toBe(false);
  });

  it('nimmt ihn selbst, wenn der Partner weit weg ist', () => {
    const s = mitJanko(['test-kaempfer', 14, 0], []);
    wirke(s, 'w', VORN, 0.1);
    expect(hat(s.einheit(1)!, 'schild')).toBe(false);
    expect(hat(s.einheit(0)!, 'schild')).toBe(true);
  });
});

describe('Janko: Guter Riecher (E)', () => {
  it('zeigt Gegner im Gebüsch und Getarnte, aber nur seinem Team und nur eine Weile', () => {
    const s = mitJanko(null, [['test-tank', BUSCH.x, BUSCH.z], ['test-schuetze', 0, 4]]);
    Object.assign(s.einheit(0)!, { x: BUSCH.x + (BUSCH.x > 0 ? -5 : 5), z: BUSCH.z });
    s.einheit(2)!.zustaende.push({ art: 'getarnt', bis: 1e9, staerke: 0, von: 2 });
    weiter(s, 0.1);
    expect(s.einheit(1)!.busch).not.toBeNull();
    for (const id of [1, 2]) expect(sichtbarFuer(s.stand, 0, s.einheit(id)!)).toBe(false);
    const m = wirke(s, 'e', VORN, 0.1);
    expect(art(m, 'witterung')[0]).toMatchObject({ einheit: 0, ziele: [1, 2], versteckt: [1, 2] });
    for (const id of [1, 2]) expect(sichtbarFuer(s.stand, 0, s.einheit(id)!)).toBe(true);
    expect(hat(s.einheit(2)!, 'getarnt')).toBe(true);
    weiter(s, riecher.dauer);
    for (const id of [1, 2]) expect(sichtbarFuer(s.stand, 0, s.einheit(id)!)).toBe(false);
  });

  it('macht beide schneller, solange es auf den Gegner zugeht', () => {
    const s = mitJanko(['test-kaempfer', 2, 0], [['test-tank', 0, 9]]);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    const [meins, seins] = [laufTempo(ich), laufTempo(er)];
    wirke(s, 'e', VORN, 0.1);
    weiter(s, 0.3, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 6 } }, { art: 'bewegen', einheit: 1, ziel: { x: 2, z: 6 } }]);
    expect(laufTempo(ich)).toBeCloseTo(meins * (1 + riecher.tempo), 4);
    expect(laufTempo(er)).toBeCloseTo(seins * (1 + riecher.tempo), 4);
    weiter(s, 0.3, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: -6 } }]);
    expect(laufTempo(ich)).toBeCloseTo(meins, 4);
    weiter(s, riecher.dauer);
    expect(ich.faehrte).toBeNull();
  });

  it('bringt nichts, wenn niemand in der Nähe ist', () => {
    const s = mitJanko(null, [['test-tank', 0, 17]]);
    const m = wirke(s, 'e', VORN, 0.1);
    expect(art(m, 'witterung')[0]).toMatchObject({ ziele: [], versteckt: [] });
    expect(s.einheit(0)!.faehrte).toBeNull();
  });
});

describe('Janko: Gleich wieder weg (R)', () => {
  it('heilt beide und macht sie drei Sekunden unsichtbar', () => {
    const s = mitJanko(['test-kaempfer', 3, 0], [['test-tank', 0, 4]]);
    const beide = [s.einheit(0)!, s.einheit(1)!];
    for (const e of beide) e.leben = 500;
    wirke(s, 'r', VORN, 0.5);
    for (const e of beide) {
      expect(e.leben).toBeGreaterThan(500 + 170);
      expect(sichtbarFuer(s.stand, 1, e)).toBe(false);
    }
    weiter(s, 3);
    for (const e of beide) expect(sichtbarFuer(s.stand, 1, e)).toBe(true);
  });

  it('endet für den, der angreift, der andere bleibt unsichtbar', () => {
    const s = mitJanko(['test-kaempfer', 3, 0], [['test-tank', 3, 1.7]]);
    wirke(s, 'r', VORN, 0.4);
    weiter(s, 0.7, [schlage(1, 2)]);
    expect(sichtbarFuer(s.stand, 1, s.einheit(1)!)).toBe(true);
    expect(sichtbarFuer(s.stand, 1, s.einheit(0)!)).toBe(false);
  });
});

describe('Janko als Computerspieler', () => {
  it('schnuppert, wenn er niemanden sieht, und findet den Versteckten', () => {
    const s = mitJanko(null, [['test-tank', BUSCH.x, BUSCH.z]], 'computer');
    Object.assign(s.einheit(0)!, { x: BUSCH.x + (BUSCH.x > 0 ? -7 : 7), z: BUSCH.z });
    const m = weiter(s, 9);
    expect(art(m, 'witterung').some((e) => e.versteckt.includes(1))).toBe(true);
  });

  it('rettet einen angeschlagenen Partner mit dem Gruppenbild', () => {
    const s = mitJanko(['test-magier', 2.5, 0], [['test-kaempfer', 3.5, 1.4]], 'computer');
    // Auf Mittel überlegt er inzwischen länger, darum prüft das der sicherste Computerspieler
    s.einheit(0)!.koennen = 'schwer';
    s.einheit(1)!.leben = s.einheit(1)!.werte.leben * 0.4;
    const m = weiter(s, 2.5, [schlage(2, 1)]);
    expect(art(m, 'faehigkeitBeginnt').some((e) => e.einheit === 0 && e.taste === 'r')).toBe(true);
  });
});
