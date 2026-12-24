import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Taste } from '../src/daten/faehigkeiten';
import type { Punkt } from '../src/regeln/geometrie';
import { faehigkeit, hat, laufTempo, sichtbarFuer, staerke } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { inTakten } from '../src/regeln/typen';
import { weiter, zustandAus } from './hilfen';

const daten = championNach('adi-hue').kampf;
if (daten.passive.art !== 'puls') throw new Error('Adi braucht einen Puls.');
const { ausraster, ab } = daten.passive;

/** Adi steht in der Mitte. Alle tun nur, was der Test befiehlt. */
function mitAdi(gegner: [string, number, number][], startwert = 3): Simulation {
  const s = Simulation.neu({
    startwert, karte: 'herbsthof',
    belegung: [{ platz: 0, champion: 'adi-hue', steuerung: 'mensch' },
      ...gegner.map(([champion], i) => ({ platz: i + 2, champion, steuerung: 'mensch' as const }))],
  });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  gegner.forEach(([, x, z], i) => Object.assign(s.einheit(i + 1)!, { x, z, ruheBis: 1e9 }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) =>
  weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const VORN = { x: 0, z: 5 };

describe('Adi Hü: Puls', () => {
  it('beginnt bei null, steigt mit Fähigkeiten und Treffern und sinkt in Ruhe wieder', () => {
    const s = mitAdi([['test-schuetze', 0, 4]]);
    const e = s.einheit(0)!;
    expect(e.mana).toBe(0);
    wirke(s, 'q', VORN, 0.1);
    expect(e.mana).toBe(daten.faehigkeiten.q.kosten);
    const vorher = e.mana;
    weiter(s, 1.2, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(e.leben).toBeLessThan(e.werte.leben);
    expect(e.mana).toBeGreaterThan(vorher);
    weiter(s, 1, [{ art: 'stopp', einheit: 1 }]);
    s.einheit(1)!.ruheBis = 1e9;
    weiter(s, 12);
    expect(e.mana).toBe(0);
  });

  it('macht Angriffe ab der Hälfte stärker', () => {
    const schlag = (puls: number) => {
      const s = mitAdi([['test-tank', 0, 1.4]]);
      Object.assign(s.einheit(0)!, { mana: puls, passiv: { zaehler: 0, bis: 1e9 } });
      return weiter(s, 0.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]).find((x) => x.art === 'angriffTrifft');
    };
    expect(schlag(ab - 5)).toMatchObject({ verstaerkt: false });
    expect(schlag(ab + 5)).toMatchObject({ verstaerkt: true });
  });

  it('rastet bei vollem Puls aus: trifft alle ringsum, kann nichts zaubern und beruhigt sich danach', () => {
    const s = mitAdi([['test-tank', 0, 1.4], ['test-schuetze', 1.2, -1.2]]);
    const e = s.einheit(0)!;
    e.mana = e.werte.mana;
    const m = weiter(s, 1.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(m.filter((x) => x.art === 'rastetAus')).toHaveLength(1);
    expect(hat(e, 'ausgerastet')).toBe(true);
    const getroffen = new Set(m.flatMap((x) => (x.art === 'schaden' ? [x.ziel] : [])));
    expect(getroffen).toEqual(new Set([1, 2]));
    expect(laufTempo(e)).toBeGreaterThan(e.werte.tempo);
    expect(wirke(s, 'q', VORN, 0.2)).toContainEqual({ art: 'abgelehnt', einheit: 0, taste: 'q', grund: 'ausgerastet' });
    weiter(s, ausraster.dauer);
    expect(hat(e, 'ausgerastet')).toBe(false);
    expect(e.mana).toBeLessThan(5);
    expect(wirke(s, 'q', VORN, 0.4).some((x) => x.art === 'faehigkeitWirkt')).toBe(true);
  });

  it('lässt sich von Aron nicht anschnorren', () => {
    const s = mitAdi([['aron', 0, 3]]);
    Object.assign(s.einheit(0)!, { mana: 40, passiv: { zaehler: 0, bis: 1e9 } });
    const m = weiter(s, 0.8, [{ art: 'faehigkeit', einheit: 1, taste: 'w', ziel: { x: 0, z: 0 } }]);
    expect(m.find((x) => x.art === 'manaraub')).toMatchObject({ menge: 0 });
    expect(s.einheit(0)!.mana).toBeGreaterThanOrEqual(40);
  });
});

describe('Adi Hü: 20 ab', () => {
  it('jede dritte Karte ist der Herzbube und trifft viel härter', () => {
    const s = mitAdi([['test-tank', 0, 4]]);
    const e = s.einheit(0)!;
    const bilder: string[] = [];
    const schaden: number[] = [];
    for (let i = 0; i < 6; i++) {
      Object.assign(e, { mana: 0, bereitAb: { q: 0, w: 0, e: 0, r: 0 } });
      s.einheit(1)!.leben = 2000;
      for (const x of wirke(s, 'q', VORN, 0.8)) {
        if (x.art === 'geschossTrifft') bilder.push(x.bild);
        if (x.art === 'schaden') schaden.push(x.menge);
      }
    }
    expect(bilder).toEqual(['spielkarte', 'spielkarte', 'herzbube', 'spielkarte', 'spielkarte', 'herzbube']);
    expect(schaden[2]).toBeGreaterThan(schaden[0] * 1.7);
  });

  it('ein Herzbube, der danebengeht, treibt den Puls sofort nach oben', () => {
    const s = mitAdi([['test-tank', 9, 0]]);
    const e = s.einheit(0)!;
    e.trumpf = 1;
    expect(wirke(s, 'q', VORN, 0.8).some((x) => x.art === 'rastetAus' || x.art === 'trumpfDaneben')).toBe(false);
    e.bereitAb.q = 0;
    const m = wirke(s, 'q', VORN, 0.8);
    expect(m.some((x) => x.art === 'trumpfDaneben')).toBe(true);
    expect(m.some((x) => x.art === 'rastetAus')).toBe(true);
    expect(hat(e, 'ausgerastet')).toBe(true);
  });
});

describe('Adi Hü: Kostprobe und Raucherpause', () => {
  it('der Riegel hält den ersten Gegner fest', () => {
    const s = mitAdi([['test-tank', 0, 5], ['test-schuetze', 0, 6.5]]);
    wirke(s, 'w', VORN, 0.75);
    expect(hat(s.einheit(1)!, 'verwurzelt')).toBe(true);
    expect(hat(s.einheit(2)!, 'verwurzelt')).toBe(false);
    weiter(s, zustandAus(daten.faehigkeiten.w, 'verwurzelt').dauer);
    expect(hat(s.einheit(1)!, 'verwurzelt')).toBe(false);
  });

  it('im Rauch sieht ihn kein Gegner, der Puls sinkt, und ein Angriff verrät ihn', () => {
    const s = mitAdi([['test-tank', 0, 3]]);
    const [adi, tim] = [s.einheit(0)!, s.einheit(1)!];
    Object.assign(adi, { mana: 80, passiv: { zaehler: 0, bis: 1e9 } });
    weiter(s, 0.2, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(tim.angriffsziel).toBe(0);
    wirke(s, 'e', VORN, 0.2);
    expect(adi.mana).toBeCloseTo(35);
    expect(sichtbarFuer(s.stand, tim.team, adi)).toBe(false);
    expect(sichtbarFuer(s.stand, adi.team, adi)).toBe(true);
    expect(tim.angriffsziel).toBeNull();
    weiter(s, 0.9, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(hat(adi, 'getarnt')).toBe(false);
    expect(sichtbarFuer(s.stand, tim.team, adi)).toBe(true);
  });

  it('getarnt greift er nicht von selbst an', () => {
    const s = mitAdi([['test-tank', 0, 1.5]]);
    s.einheit(0)!.ruheBis = 0;
    const m = wirke(s, 'e', VORN, 1.8);
    expect(m.some((x) => x.art === 'angriffBeginnt')).toBe(false);
    expect(weiter(s, 0.6).some((x) => x.art === 'angriffBeginnt')).toBe(true);
  });
});

describe('Adi Hü: Freitagabend', () => {
  const tanzen = (gegner: [string, number, number][]) => {
    const s = mitAdi(gegner);
    s.einheit(0)!.bereitAb.w = 1e6;
    const m = wirke(s, 'r', VORN, 1.1);
    return { s, m, e: s.einheit(0)! };
  };

  it('springt ans Ziel, eröffnet die Tanzfläche und tauscht W und E aus', () => {
    const { s, e, m } = tanzen([['test-tank', 0, 7]]);
    expect(e.z).toBeCloseTo(5, 1);
    expect(hat(e, 'verwandelt')).toBe(true);
    expect(faehigkeit(e, 'w').name).toBe('Stroboskop');
    expect(faehigkeit(e, 'e').name).toBe('Tanzschritt');
    expect(faehigkeit(e, 'q').name).toBe('20 ab');
    // Beide sind sofort bereit, auch wenn die Kostprobe noch abklingt
    expect(e.bereitAb.w).toBeLessThanOrEqual(s.stand.takt);
    expect(m.some((x) => x.art === 'welle')).toBe(true);
    expect(s.einheit(1)!.leben).toBeLessThan(s.einheit(1)!.werte.leben);
    expect(staerke(s.einheit(1)!, 'verlangsamt')).toBeGreaterThan(0);
    weiter(s, 8);
    expect(hat(e, 'verwandelt')).toBe(false);
    expect(faehigkeit(e, 'w').name).toBe('Kostprobe');
    expect(s.stand.flaechen).toHaveLength(0);
  });

  it('auf der Tanzfläche rastet er nicht aus, danach schon', () => {
    const { s, e } = tanzen([['test-tank', 0, 14]]);
    Object.assign(e, { mana: 100, passiv: { zaehler: 0, bis: 1e9 } });
    weiter(s, 3);
    expect(hat(e, 'ausgerastet')).toBe(false);
    weiter(s, 5.5);
    expect(hat(e, 'verwandelt')).toBe(false);
    expect(hat(e, 'ausgerastet')).toBe(true);
  });

  it('geblendete Gegner schlagen daneben', () => {
    const { s, e } = tanzen([['test-tank', 0, 6.4]]);
    const m = wirke(s, 'w', { x: 0, z: 9 }, 1.6);
    expect(hat(s.einheit(1)!, 'geblendet')).toBe(true);
    expect(m.length).toBeGreaterThan(0);
    const leben = e.leben;
    const n = weiter(s, 0.35, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(n.filter((x) => x.art === 'schaden' && x.ziel === 0)).toHaveLength(0);
    expect(e.leben).toBe(leben);
    weiter(s, 0.5);
    expect(weiter(s, 2).some((x) => x.art === 'angriffTrifft' && x.einheit === 1)).toBe(true);
  });

  it('der Tanzschritt geht durch alle Gegner hindurch und trifft jeden einmal', () => {
    const { s, e } = tanzen([['test-tank', 12, 0], ['test-schuetze', 12, 2]]);
    Object.assign(e, { x: 0, z: 0 });
    Object.assign(s.einheit(1)!, { x: 1.6, z: 0 });
    Object.assign(s.einheit(2)!, { x: 2.8, z: 0.3 });
    const m = wirke(s, 'e', { x: 9, z: 0 }, 0.4);
    expect(e.x).toBeGreaterThan(3.6);
    expect(m.filter((x) => x.art === 'schaden' && x.typ === 'koerper').map((x) => (x.art === 'schaden' ? x.ziel : -1)).sort()).toEqual([1, 2]);
  });

  it('fällt er, geht das Licht aus', () => {
    const { s, e } = tanzen([['test-tank', 0, 5.8], ['test-schuetze', 14, 0]]);
    e.leben = 1;
    weiter(s, 1.5, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(e.gefallen).not.toBeNull();
    expect(e.mana).toBe(0);
    expect(s.stand.flaechen).toHaveLength(0);
  });

  it('Speichern und Laden mitten im Sprung ändert nichts', () => {
    const { s } = tanzen([['test-tank', 0, 7]]);
    wirke(s, 'e', VORN, 0.1);
    const t = Simulation.laden(s.speichern());
    weiter(s, 3);
    weiter(t, 3);
    expect(t.speichern()).toBe(s.speichern());
  });
});

describe('Adi Hü am Computer', () => {
  it('benutzt alle Fähigkeiten in beiden Formen und rastet ab und zu aus', () => {
    const benutzt = new Set<string>();
    let ausgerastet = 0;
    for (let i = 0; i < 10; i++) {
      const s = Simulation.neu({
        startwert: i, karte: 'herbsthof',
        belegung: ['adi-hue', 'aron', 'test-schuetze', 'test-tank'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const })),
      });
      while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < inTakten(240)) {
        for (const x of s.schritt([])) {
          if (x.art === 'faehigkeitWirkt' && x.einheit === 0) benutzt.add(`${x.taste}${x.verwandelt ? '-tanz' : ''}`);
          if (x.art === 'rastetAus') ausgerastet++;
        }
      }
      expect(s.stand.kampf.phase, `Startwert ${i}`).toBe('vorbei');
    }
    for (const t of ['q', 'w', 'e', 'r', 'w-tanz', 'e-tanz']) expect(benutzt, t).toContain(t);
    expect(ausgerastet).toBeGreaterThan(3);
  });
});
