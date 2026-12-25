import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Punkt } from '../src/regeln/geometrie';
import { hat, laufTempo, machtPause, schild, staerke } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import { weiter, wirkungAus, zustandAus } from './hilfen';

const daten = championNach('aron').kampf;

/** Aron steht in der Mitte, die Gegner tun nur, was der Test befiehlt. */
function mitAron(gegner: [string, number, number][]): Simulation {
  const s = Simulation.neu({
    startwert: 3, karte: 'herbsthof',
    belegung: [{ platz: 0, champion: 'aron', steuerung: 'mensch' },
      ...gegner.map(([champion], i) => ({ platz: i + 2, champion, steuerung: 'mensch' as const }))],
  });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  gegner.forEach(([, x, z], i) => Object.assign(s.einheit(i + 1)!, { x, z, ruheBis: 1e9 }));
  return s;
}
const wirke = (s: Simulation, taste: 'q' | 'w' | 'e' | 'r', ziel: Punkt, sekunden: number) =>
  weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);

describe('Aron: Erst mal Pause', () => {
  it('füllt Mana nach zwei Sekunden Ruhe schneller auf und endet mit der nächsten Tat', () => {
    const s = mitAron([['test-tank', 12, 0]]);
    const e = s.einheit(0)!;
    wirke(s, 'q', { x: 0, z: 5 }, 0.5);
    expect(machtPause(s.stand, e)).toBe(false);
    e.mana = 100;
    weiter(s, 1);
    expect(e.mana).toBeCloseTo(100 + daten.werte.manaProSekunde, 0);
    const meldungen = weiter(s, 1);
    expect(meldungen.filter((m) => m.art === 'pauseBeginnt')).toHaveLength(1);
    expect(machtPause(s.stand, e)).toBe(true);
    const vorher = e.mana;
    weiter(s, 1);
    expect(e.mana - vorher).toBeCloseTo(12 + 45, 0);
    // Laufen stört die Pause nicht, eine Fähigkeit schon
    weiter(s, daten.faehigkeiten.q.abklingzeit - 3, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 3 } }]);
    expect(machtPause(s.stand, e)).toBe(true);
    wirke(s, 'q', { x: 0, z: 9 }, 0.1);
    expect(machtPause(s.stand, e)).toBe(false);
  });

  it('gibt in der Pause Leben zurück, vorher und nach der nächsten Tat nicht', () => {
    const s = mitAron([['test-tank', 12, 0]]);
    const e = s.einheit(0)!;
    if (daten.passive.art !== 'pause') throw new Error('Aron macht keine Pause mehr');
    wirke(s, 'q', { x: 0, z: 5 }, 0.5);
    e.leben = 500;
    // Die Wartezeit läuft ab dem Wurf, ein Stück davon ist schon um
    weiter(s, daten.passive.nach - 0.6);
    expect(e.leben).toBe(500);
    weiter(s, 3);
    const zurueck = (e.leben - 500) / e.werte.leben / daten.passive.leben;
    expect(zurueck).toBeGreaterThan(2);
    expect(zurueck).toBeLessThan(3.1);
    s.einheit(0)!.bereitAb.q = 0;
    wirke(s, 'q', { x: 0, z: 9 }, 0.1);
    const danach = e.leben;
    weiter(s, 1);
    expect(e.leben).toBe(danach);
  });
});

describe('Aron: Vokabelkarte und ¡Solo español!', () => {
  it('lernt je Treffer ein Wort, höchstens fünf, daneben zählt nicht', () => {
    const s = mitAron([['test-tank', 4, 0]]);
    const e = s.einheit(0)!;
    s.einheit(1)!.leben = s.einheit(1)!.werte.leben = 1e5;
    wirke(s, 'q', { x: -5, z: 0 }, 1);
    expect(e.vorrat).toBe(0);
    for (let i = 1; i <= 7; i++) {
      Object.assign(e, { mana: 400, bereitAb: { q: 0, w: 0, e: 0, r: 0 } });
      const m = wirke(s, 'q', { x: 4, z: 0 }, 1).filter((x) => x.art === 'gesammelt');
      expect(m).toEqual([{ art: 'gesammelt', einheit: 0, ziel: 1, vorrat: Math.min(5, i) }]);
      expect(e.vorrat).toBe(Math.min(5, i));
    }
  });

  it('bremst erst und betäubt am Ende, mit gelernten Wörtern länger', () => {
    const betaeubung = (woerter: number) => {
      const s = mitAron([['test-tank', 4, 0], ['test-kaempfer', 0, 9]]);
      s.einheit(0)!.vorrat = woerter;
      wirke(s, 'r', { x: 4, z: 0 }, 1.5);
      expect(s.einheit(0)!.vorrat).toBe(0);
      expect(staerke(s.einheit(1)!, 'verlangsamt')).toBe(0.5);
      expect(hat(s.einheit(1)!, 'betaeubt')).toBe(false);
      // Neue Wörter nach dem Auslösen zählen erst für die nächste Ultimate
      s.einheit(0)!.vorrat = 1;
      let takte = 0;
      for (let i = 0; i < 300; i++) {
        s.schritt([]);
        if (hat(s.einheit(1)!, 'betaeubt')) takte++;
      }
      expect(s.einheit(0)!.vorrat).toBe(1);
      expect(s.einheit(2)!.leben).toBe(s.einheit(2)!.werte.leben);
      return takte / 60;
    };
    const { dauer, jeVorrat } = zustandAus(daten.faehigkeiten.r, 'betaeubt');
    expect(betaeubung(0)).toBeCloseTo(dauer, 1);
    expect(betaeubung(5)).toBeCloseTo(dauer + 5 * jeVorrat!, 1);
  });
});

describe('Aron: Schnorren', () => {
  it('klaut Mana und Tempo und gibt einen Schild', () => {
    const s = mitAron([['test-tank', 3, 0]]);
    const [aron, tim] = [s.einheit(0)!, s.einheit(1)!];
    const raub = wirkungAus<{ menge: number }>(daten.faehigkeiten.w, (w) => w.art === 'manaraub').menge;
    aron.mana = 100;
    tim.mana = 200;
    const m = wirke(s, 'w', { x: 3, z: 0 }, 0.6);
    expect(m).toContainEqual({ art: 'manaraub', einheit: 0, ziel: 1, menge: raub });
    expect(tim.mana).toBeLessThan(200 - raub + 8);
    expect(aron.mana).toBeGreaterThan(100 - daten.faehigkeiten.w.kosten + raub);
    expect(schild(aron)).toBe(zustandAus(daten.faehigkeiten.w, 'schild').staerke);
    expect(laufTempo(aron)).toBeGreaterThan(aron.werte.tempo);
    expect(laufTempo(tim)).toBeLessThan(tim.werte.tempo);
  });

  it('funktioniert auch bei leeren Taschen und verfehlt ohne Wirkung', () => {
    const s = mitAron([['test-kaempfer', 3, 0]]);
    const m = wirke(s, 'w', { x: 3, z: 0 }, 0.6);
    expect(m).toContainEqual({ art: 'manaraub', einheit: 0, ziel: 1, menge: 0 });
    expect(schild(s.einheit(0)!)).toBe(zustandAus(daten.faehigkeiten.w, 'schild').staerke);
    const daneben = mitAron([['test-kaempfer', 3, 0]]);
    wirke(daneben, 'w', { x: -3, z: 0 }, 0.6);
    expect(schild(daneben.einheit(0)!)).toBe(0);
  });
});

describe('Aron: Rote Laterne', () => {
  it('bremst Verfolger, aber niemanden vor dem Kart, und macht nicht schneller', () => {
    const s = mitAron([['test-kaempfer', -1.5, 0], ['test-tank', 9, 3]]);
    const [aron, heiko, tim] = [s.einheit(0)!, s.einheit(1)!, s.einheit(2)!];
    s.schritt([{ art: 'faehigkeit', einheit: 0, taste: 'e', ziel: { x: 5, z: 0 } }, { art: 'bewegen', einheit: 0, ziel: { x: 8, z: 0 } }]);
    expect(aron.spur).not.toBeNull();
    expect(laufTempo(aron)).toBe(aron.werte.tempo);
    let gebremst = 0;
    for (let i = 0; i < 90; i++) {
      s.schritt([{ art: 'bewegen', einheit: 1, ziel: { x: aron.x, z: aron.z } }]);
      if (hat(heiko, 'verlangsamt')) gebremst++;
      expect(hat(tim, 'verlangsamt')).toBe(false);
    }
    expect(gebremst).toBeGreaterThan(50);
    expect(s.stand.flaechen.length).toBeGreaterThan(2);
    // Der Spielstand bleibt auch mitten in der Fahrt speicherbar
    const kopie = Simulation.laden(s.speichern());
    for (let i = 0; i < 200; i++) expect(kopie.schritt([])).toEqual(s.schritt([]));
    expect(aron.spur).toBeNull();
    expect(s.stand.flaechen).toHaveLength(0);
  });

  it('endet, wenn Aron stürzt', () => {
    const s = mitAron([['test-kaempfer', 1.5, 0], ['test-tank', 9, 9]]);
    wirke(s, 'e', { x: 5, z: 0 }, 0.2);
    Object.assign(s.einheit(0)!, { leben: 1 });
    weiter(s, 2, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(s.einheit(0)!.gefallen).not.toBeNull();
    expect(s.einheit(0)!.spur).toBeNull();
  });
});

describe('Aron als Computerspieler', () => {
  it('benutzt alle vier Fähigkeiten und läuft im Kart davon', () => {
    const benutzt = { q: 0, w: 0, e: 0, r: 0 };
    let ende = 0;
    for (let startwert = 1; startwert <= 25; startwert++) {
      const s = Simulation.neu({
        startwert, karte: 'herbsthof',
        belegung: ['aron', 'test-tank', 'robin', 'test-schuetze'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' })),
      });
      while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < 60 * 120) {
        for (const m of s.schritt([])) if (m.art === 'faehigkeitWirkt' && m.einheit === 0 && m.taste in benutzt) benutzt[m.taste as keyof typeof benutzt]++;
      }
      if (s.stand.kampf.phase === 'vorbei') ende++;
    }
    expect(ende).toBe(25);
    for (const [taste, n] of Object.entries(benutzt)) expect(n, taste).toBeGreaterThan(8);
  });
});
