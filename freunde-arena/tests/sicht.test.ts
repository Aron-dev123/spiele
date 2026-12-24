import { describe, expect, it } from 'vitest';
import { karteNach, KARTEN } from '../src/daten/karten';
import { abstand } from '../src/regeln/geometrie';
import { flaecheSichtbar, ortSichtbar, sichtbarFuer } from '../src/regeln/kampf';
import { SICHTWEITE, VERRATEN, blickweiten, freierBlick, siehtHin } from '../src/regeln/sicht';
import { Simulation } from '../src/regeln/simulation';
import { ganzeZahl, naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';
import { kampf, weiter } from './hilfen';

const herbsthof = karteNach('herbsthof');
/** Freie Bahn quer über den Herbsthof, südlich an den Säulen vorbei. */
const BAHN = 0;

describe('Nebel: Blick', () => {
  it('reicht bis zur Sichtweite und nicht weiter', () => {
    expect(siehtHin(herbsthof, { x: -5, z: BAHN }, { x: -5 + SICHTWEITE - 0.01, z: BAHN })).toBe(true);
    expect(siehtHin(herbsthof, { x: -5, z: BAHN }, { x: -5 + SICHTWEITE + 0.01, z: BAHN })).toBe(false);
  });

  it('geht nicht durch Mauern, Säulen und Felsen', () => {
    // Die lange Mauer im Winkel verläuft bei z = 8,2 von x = -7,6 bis 0,4
    expect(freierBlick(herbsthof, { x: -4, z: 5 }, { x: -4, z: 11 })).toBe(false);
    expect(freierBlick(herbsthof, { x: 3, z: 5 }, { x: 3, z: 11 })).toBe(true);
    expect(freierBlick(herbsthof, { x: -6, z: -3.2 }, { x: -1, z: -3.2 })).toBe(false);
  });

  it('geht über Wasser und Lava hinweg', () => {
    let becken = 0;
    for (const k of KARTEN) {
      for (const h of k.hindernisse) {
        if (h.art !== 'becken') continue;
        becken++;
        expect(freierBlick(k, { x: h.x - 0.4, z: h.z }, { x: h.x + 0.4, z: h.z }), `${k.id} ${h.id}`).toBe(true);
      }
    }
    expect(becken).toBeGreaterThan(4);
  });

  it('gilt immer in beide Richtungen', () => {
    const z = zufallAusStartwert(7);
    for (let i = 0; i < 4000; i++) {
      const k = KARTEN[ganzeZahl(z, KARTEN.length)];
      const p = () => ({ x: (naechsteZahl(z) - 0.5) * 34, z: (naechsteZahl(z) - 0.5) * 26 });
      const [a, b] = [p(), p()];
      expect(freierBlick(k, a, b)).toBe(freierBlick(k, b, a));
    }
  });

  it('das gemalte Bild passt zur Regel: Vor dem Ende des Strahls ist frei, dahinter nicht', () => {
    const z = zufallAusStartwert(3);
    const strahlen = 480;
    const weiten = new Float32Array(strahlen);
    let falsch = 0;
    let gesamt = 0;
    for (let i = 0; i < 120; i++) {
      const s = Simulation.neu({ startwert: i, karte: KARTEN[i % KARTEN.length].id, belegung: [{ platz: 0, champion: 'test-tank', steuerung: 'mensch' }] });
      const von = s.navigation.naechsterFreierPunkt({ x: (naechsteZahl(z) - 0.5) * 32, z: (naechsteZahl(z) - 0.5) * 24 });
      blickweiten(s.karte, von, strahlen, weiten);
      for (let n = 0; n < strahlen; n += 5) {
        const w = (n / strahlen) * 2 * Math.PI;
        const d = 0.5 + naechsteZahl(z) * (SICHTWEITE + 2);
        const p = { x: von.x + Math.cos(w) * d, z: von.z + Math.sin(w) * d };
        // In einer Mauer steht niemand, dort darf das Bild heller sein als die Regel
        if (!s.navigation.istFrei(p)) continue;
        gesamt++;
        if (siehtHin(s.karte, von, p) !== d <= weiten[n]) falsch++;
      }
    }
    expect(gesamt).toBeGreaterThan(6000);
    expect(falsch).toBe(0);
  });
});

describe('Nebel: Wer ist zu sehen?', () => {
  it('Gegner nur in Sichtweite, das eigene Team immer', () => {
    const s = kampf([[0, 'tank', -6, BAHN], [1, 'magier', -16, BAHN], [2, 'schuetze', 9, BAHN]]);
    const [ich, partner, gegner] = s.stand.einheiten;
    expect(sichtbarFuer(s.stand, 0, gegner)).toBe(false);
    expect(sichtbarFuer(s.stand, 0, partner)).toBe(true);
    gegner.x = 4;
    expect(sichtbarFuer(s.stand, 0, gegner)).toBe(true);
    expect(sichtbarFuer(s.stand, 1, ich)).toBe(true);
    expect(sichtbarFuer(s.stand, 1, partner)).toBe(false);
  });

  it('was einer sieht, sieht auch der Partner', () => {
    const s = kampf([[0, 'tank', -16, BAHN], [1, 'magier', 0, BAHN], [2, 'schuetze', 9, BAHN]]);
    expect(abstand(s.einheit(0)!, s.einheit(2)!)).toBeGreaterThan(SICHTWEITE);
    expect(sichtbarFuer(s.stand, 0, s.einheit(2)!)).toBe(true);
    s.einheit(1)!.gefallen = 0;
    expect(sichtbarFuer(s.stand, 0, s.einheit(2)!)).toBe(false);
  });

  it('wer aus dem Nebel trifft, ist kurz zu sehen, wer nur zaubert, nicht', () => {
    const s = kampf([[0, 'tank', -6, BAHN], [2, 'schuetze', 8, BAHN]]);
    const [ich, gegner] = s.stand.einheiten;
    gegner.werte.reichweite = 6;
    gegner.enttarntBis = 1e9;
    expect(sichtbarFuer(s.stand, 0, gegner)).toBe(false);
    gegner.enttarntBis = 0;
    // Ein weiter Pfeil auf gut Glück
    ich.ruheBis = 1e9;
    s.stand.geschosse.push({ ...JSON.parse(JSON.stringify(pfeil(s, gegner))), x: ich.x + 1, z: ich.z, richtungX: -1, richtungZ: 0 });
    weiter(s, 0.3);
    expect(ich.leben).toBeLessThan(ich.werte.leben);
    expect(sichtbarFuer(s.stand, 0, gegner)).toBe(true);
    expect(ortSichtbar(s.stand, 0, { x: gegner.x + 1, z: gegner.z })).toBe(true);
    weiter(s, VERRATEN.dauer + 0.1);
    expect(sichtbarFuer(s.stand, 0, gegner)).toBe(false);
  });

  it('niemand greift an, was er nicht sieht, und sucht dort weiter, wo er den Gegner zuletzt gesehen hat', () => {
    const s = kampf([[0, 'tank', -6, BAHN], [2, 'schuetze', 9, BAHN]]);
    const [ich, gegner] = s.stand.einheiten;
    s.schritt([{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(ich.angriffsziel).toBeNull();
    gegner.x = 3;
    weiter(s, 0.3, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(ich.auftrag).toBe('angreifen');
    Object.assign(gegner, { x: 15, z: -8 });
    s.schritt([]);
    expect(ich.angriffsziel).toBeNull();
    expect(ich.auftrag).toBe('angriffsbewegung');
    weiter(s, 4);
    expect(abstand(ich, { x: 3, z: BAHN })).toBeLessThan(1);
  });

  it('im Festzelt, nach dem Kampf und ohne lebende Figur liegt nichts im Nebel', () => {
    const s = kampf([[0, 'tank', -12, BAHN], [2, 'schuetze', 12, BAHN]]);
    expect(ortSichtbar(s.stand, 0, { x: 12, z: 0 })).toBe(false);
    s.stand.kampf.phase = 'vorbei';
    expect(ortSichtbar(s.stand, 0, { x: 12, z: 0 })).toBe(true);
    s.stand.kampf.phase = 'laeuft';
    s.einheit(0)!.gefallen = 0;
    expect(ortSichtbar(s.stand, 0, { x: 12, z: 0 })).toBe(true);
  });

  it('auf jeder Karte beginnt der Kampf, ohne dass sich die Teams sehen', () => {
    for (const k of KARTEN) {
      const s = Simulation.neu({ startwert: 1, karte: k.id, belegung: [0, 1, 2, 3].map((platz) => ({ platz, champion: ['aron', 'robin', 'cedi', 'kev'][platz], steuerung: 'mensch' as const })) });
      for (const e of s.stand.einheiten) expect(sichtbarFuer(s.stand, e.team ? 0 : 1, e), `${k.id} Platz ${e.platz}`).toBe(false);
    }
  });
});

describe('Nebel: Flächen und Computer', () => {
  it('eine fremde Fläche ist zu sehen, sobald man in ihr steht oder ein Stück davon sieht', () => {
    const s = kampf([[0, 'tank', -6, BAHN], [2, 'magier', 12, BAHN]]);
    const [, gegner] = s.stand.einheiten;
    weiter(s, 0.1);
    s.stand.einheiten[1].x = 0;
    let gesehen = false;
    for (const taste of ['q', 'w', 'e', 'r'] as const) {
      s.einheit(1)!.bereitAb.r = 0;
      s.schritt([{ art: 'faehigkeit', einheit: 1, taste, ziel: { x: -4, z: BAHN } }]);
      for (let i = 0; i < 90; i++) {
        s.schritt([]);
        for (const f of s.stand.flaechen) {
          gesehen = true;
          expect(flaecheSichtbar(s.stand, 0, f)).toBe(true);
          expect(flaecheSichtbar(s.stand, 0, f, { x: 14, z: BAHN })).toBe(false);
          expect(flaecheSichtbar(s.stand, 1, f, { x: 14, z: BAHN })).toBe(true);
        }
      }
    }
    expect(gesehen).toBe(true);
    expect(gegner.team).toBe(1);
  });

  it('Computer handeln gleich, egal wo der Gegner im Nebel steht', () => {
    const lauf = (z: number) => {
      const s = kampf([[0, 'tank', -14, BAHN], [2, 'schuetze', 15, z]]);
      Object.assign(s.einheit(0)!, { steuerung: 'computer', koennen: 'schwer' });
      const wege: string[] = [];
      for (let i = 0; i < 60; i++) {
        s.schritt([]);
        wege.push(`${s.einheit(0)!.x.toFixed(4)},${s.einheit(0)!.z.toFixed(4)}`);
      }
      return wege.join(' ');
    };
    expect(lauf(-4)).toBe(lauf(5));
  });
});

/** Ein Pfeil, wie ihn die Fähigkeit Q dieser Figur losschickt. */
function pfeil(s: Simulation, e: Simulation['stand']['einheiten'][number]): Simulation['stand']['geschosse'][number] {
  const kopie = Simulation.laden(s.speichern());
  for (let i = 0; i < 60; i++) {
    kopie.schritt(i ? [] : [{ art: 'faehigkeit', einheit: e.id, taste: 'q', ziel: { x: e.x + 5, z: e.z } }]);
    if (kopie.stand.geschosse.length) return kopie.stand.geschosse[0];
  }
  throw new Error('Kein Geschoss.');
}
