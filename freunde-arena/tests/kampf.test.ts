import { describe, expect, it } from 'vitest';
import { abstand } from '../src/regeln/geometrie';
import { BELEBUNG, belebbar, faehigkeit, hat, laufTempo, nachAbwehr, schild, sichtbarFuer } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis } from '../src/regeln/typen';
import { type K, kampf, weiter } from './hilfen';

const zauber = (einheit: number, taste: 'q' | 'w' | 'e' | 'r', x: number, z: number): Befehl => ({ art: 'faehigkeit', einheit, taste, ziel: { x, z } });
const von = <A extends Ereignis['art']>(liste: Ereignis[], art: A) => liste.filter((e): e is Extract<Ereignis, { art: A }> => e.art === art);
/** Zwei Gegner auf freier Fläche in der Mitte, dazu je ein Partner weit weg. */
const duell = (a: K, b: K, weite: number) => {
  const s = kampf([[0, a, -weite / 2, 0], [2, b, weite / 2, 0]]);
  return { s, a: s.einheit(0)!, b: s.einheit(1)! };
};

describe('Schaden', () => {
  it('sinkt durch Rüstung nach der Formel 100 / (100 + Rüstung)', () => {
    expect(nachAbwehr(100, 0)).toBe(100);
    expect(nachAbwehr(100, 100)).toBe(50);
    expect(nachAbwehr(90, 200)).toBeCloseTo(30);
  });

  it('eines Angriffs entspricht Angriffskraft nach Rüstung', () => {
    const { s, a, b } = duell('kaempfer', 'tank', 1.6);
    const e = weiter(s, 0.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    const erwartet = nachAbwehr(a.werte.angriff, b.werte.ruestung);
    expect(von(e, 'schaden').filter((x) => x.einheit === 0)).toHaveLength(1);
    expect(b.werte.leben - b.leben).toBeCloseTo(erwartet, 6);
    expect(a.statistik.schaden).toBeCloseTo(erwartet, 6);
  });

  it('trifft zuerst den Schild und danach das Leben', () => {
    const { s, a, b } = duell('kaempfer', 'kaempfer', 1.6);
    b.zustaende.push({ art: 'schild', bis: 9999, staerke: 30, von: 1 });
    weiter(s, 0.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(schild(b)).toBe(0);
    expect(b.werte.leben - b.leben).toBeCloseTo(nachAbwehr(a.werte.angriff, b.werte.ruestung) - 30, 6);
  });

  it('trifft keine Verbündeten', () => {
    const s = kampf([[0, 'magier', -3, 0], [1, 'tank', 0, 0], [2, 'tank', 3, 0]]);
    const e = weiter(s, 1.5, [zauber(0, 'q', 6, 0)]);
    expect(von(e, 'schaden').map((x) => x.ziel)).toEqual([2]);
  });
});

describe('Angriffe', () => {
  it('kommen im eingestellten Takt', () => {
    const { s, a } = duell('schuetze', 'tank', 5);
    const e = weiter(s, 10, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(von(e, 'angriffBeginnt').filter((x) => x.einheit === 0).length).toBe(Math.ceil(10 * a.werte.angriffeProSekunde));
  });

  it('laufen dem Ziel nach, bis es in Reichweite ist', () => {
    const { s, a, b } = duell('kaempfer', 'tank', 6);
    weiter(s, 2, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(abstand(a, b)).toBeLessThanOrEqual(a.werte.reichweite + 0.01);
    expect(b.leben).toBeLessThan(b.werte.leben);
  });

  it('brechen beim Weglaufen ab und sind danach sofort wieder bereit', () => {
    const { s, a, b } = duell('schuetze', 'tank', 5);
    s.schritt([{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(a.handlung?.art).toBe('angriff');
    s.schritt([{ art: 'bewegen', einheit: 0, ziel: { x: -6, z: 0 } }]);
    expect(a.handlung).toBeNull();
    weiter(s, 0.3);
    expect(b.leben).toBe(b.werte.leben);
    expect(a.angriffAb).toBeLessThanOrEqual(s.stand.takt);
  });

  it('erlauben Weiterlaufen gleich nach dem Schuss', () => {
    const { s, a, b } = duell('schuetze', 'tank', 5);
    weiter(s, 0.4, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    weiter(s, 0.5, [{ art: 'bewegen', einheit: 0, ziel: { x: -8, z: 0 } }]);
    expect(b.leben).toBeLessThan(b.werte.leben);
    expect(a.x).toBeLessThan(-4);
  });

  it('starten bei Angriffsbewegung von selbst und laufen nach dem Sieg weiter', () => {
    const { s, a, b } = duell('kaempfer', 'magier', 7);
    b.leben = 10;
    const dritter = kampf([[0, 'kaempfer', -3.5, 0], [2, 'magier', 0, 0], [3, 'tank', 14, 4]]);
    dritter.einheit(1)!.leben = 10;
    const e = weiter(dritter, 6, [{ art: 'angriffsbewegung', einheit: 0, ziel: { x: 6, z: 0 } }]);
    expect(von(e, 'gefallen')).toHaveLength(1);
    expect(dritter.einheit(0)!.x).toBeCloseTo(6, 1);
    // Reines Laufen greift dagegen nicht an
    weiter(s, 1.2, [{ art: 'bewegen', einheit: 0, ziel: { x: 6, z: 3 } }]);
    expect(b.leben).toBe(10);
    expect(a.handlung).toBeNull();
  });
});

describe('Fähigkeiten', () => {
  it('haben Abklingzeit und kosten Mana', () => {
    const { s, a } = duell('magier', 'tank', 6);
    const f = faehigkeit(a, 'q');
    weiter(s, 1, [zauber(0, 'q', 5, 0)]);
    expect(a.mana).toBeLessThan(a.werte.mana);
    const zuFrueh = weiter(s, 1, [zauber(0, 'q', 5, 0)]);
    expect(von(zuFrueh, 'abgelehnt')).toEqual([{ art: 'abgelehnt', einheit: 0, taste: 'q', grund: 'abklingzeit' }]);
    weiter(s, f.abklingzeit - 2);
    expect(von(weiter(s, 0.1, [zauber(0, 'q', 5, 0)]), 'faehigkeitBeginnt')).toHaveLength(1);
  });

  it('werden kurz vor Ablauf vorgemerkt', () => {
    const { s, a } = duell('magier', 'tank', 6);
    const f = faehigkeit(a, 'q');
    weiter(s, f.abklingzeit - 0.2, [zauber(0, 'q', 5, 0)]);
    const e = weiter(s, 0.5, [zauber(0, 'q', 5, 0)]);
    expect(von(e, 'faehigkeitBeginnt')).toHaveLength(1);
    expect(von(e, 'abgelehnt')).toHaveLength(0);
  });

  it('gehen ohne Mana nicht', () => {
    const { s, a } = duell('magier', 'tank', 6);
    a.mana = 5;
    expect(von(s.schritt([zauber(0, 'q', 5, 0)]), 'abgelehnt')[0].grund).toBe('mana');
  });

  it('Geschosse treffen nur den ersten Gegner, außer sie schlagen durch', () => {
    const treffer = (klasse: K) => {
      const s = kampf([[0, klasse, -4, 0], [2, 'tank', -1, 0], [3, 'kaempfer', 2, 0]]);
      return von(weiter(s, 1.5, [zauber(0, 'q', 6, 0)]), 'geschossTrifft').filter((x) => x.bild !== 'funke' && x.bild !== 'bolzen').map((x) => x.ziel);
    };
    expect(treffer('magier')).toEqual([1]);
    expect(treffer('schuetze')).toEqual([1, 2]);
  });

  it('ein Fächer trifft jeden Gegner nur einmal', () => {
    const { s } = duell('schuetze', 'tank', 1.2);
    s.einheit(0)!.ruheBis = 9999;
    expect(von(weiter(s, 1, [zauber(0, 'w', 5, 0)]), 'geschossTrifft')).toHaveLength(1);
  });

  it('Frostfessel hält fest, Sprünge gehen dann nicht', () => {
    const { s, b } = duell('magier', 'kaempfer', 5);
    weiter(s, 0.9, [zauber(0, 'e', 5, 0)]);
    expect(hat(b, 'verwurzelt')).toBe(true);
    expect(laufTempo(b)).toBe(0);
    expect(von(s.schritt([zauber(1, 'e', -5, 0)]), 'abgelehnt')[0].grund).toBe('verwurzelt');
  });

  it('Kettenwurf zieht heran und gibt dem Tank einen Schild', () => {
    const { s, a, b } = duell('tank', 'schuetze', 6);
    weiter(s, 1.1, [zauber(0, 'q', 5, 0)]);
    expect(abstand(a, b)).toBeLessThan(2);
    expect(schild(a)).toBeGreaterThan(0);
  });

  it('Betäubung stoppt Laufen, Angriffe und Fähigkeiten', () => {
    const { s, a, b } = duell('kaempfer', 'tank', 1.6);
    a.zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 60, staerke: 1, von: 1 });
    const e = weiter(s, 0.9, [{ art: 'angreifen', einheit: 0, ziel: 1 }, zauber(0, 'q', 5, 0)]);
    expect(von(e, 'angriffBeginnt').filter((x) => x.einheit === 0)).toHaveLength(0);
    expect(b.leben).toBe(b.werte.leben);
    // Danach geht es ohne neuen Befehl weiter
    weiter(s, 1);
    expect(b.leben).toBeLessThan(b.werte.leben);
  });

  it('der Drehwurm macht immun gegen Betäubung', () => {
    const { s, a } = duell('kaempfer', 'tank', 5);
    s.schritt([zauber(0, 'r', 1, 0)]);
    const x = a.x;
    weiter(s, 1.2, [zauber(1, 'q', -5, 0)]);
    expect(a.leben).toBeLessThan(a.werte.leben);
    expect(hat(a, 'betaeubt')).toBe(false);
    expect(a.x).toBeCloseTo(x, 1);
  });

  it('Felssturz springt über eine Mauer, Ansturm bleibt davor stehen', () => {
    const lauf = (klasse: K, taste: 'e' | 'r') => {
      const s = kampf([[0, klasse, -4, 10], [2, 'magier', 14, -4]]);
      weiter(s, 2, [zauber(0, taste, -4, 5)]);
      expect(s.navigation.istFrei(s.einheit(0)!)).toBe(true);
      return s.einheit(0)!.z;
    };
    expect(lauf('tank', 'r')).toBeLessThan(7);
    expect(lauf('kaempfer', 'e')).toBeGreaterThan(9);
  });

  it('Flächen kündigen sich an und treffen erst danach', () => {
    const { s, b } = duell('magier', 'tank', 6);
    weiter(s, 0.6, [zauber(0, 'w', 3, 0)]);
    expect(s.stand.flaechen).toHaveLength(1);
    expect(b.leben).toBe(b.werte.leben);
    weiter(s, 0.6);
    expect(b.leben).toBeLessThan(b.werte.leben);
    expect(s.stand.flaechen).toHaveLength(0);
  });

  it('jede Fähigkeit jeder Testklasse läuft in alle Richtungen ohne Fehler', () => {
    for (const klasse of ['magier', 'kaempfer', 'schuetze', 'tank'] as const) {
      for (const taste of ['q', 'w', 'e', 'r'] as const) {
        for (let w = 0; w < 8; w++) {
          const s = kampf([[0, klasse, -5, 6], [1, 'tank', -5, 9.8], [2, 'magier', -2, 5], [3, 'kaempfer', -6, 3]]);
          const e = weiter(s, 4, [zauber(0, taste, -5 + Math.cos(w) * 5, 6 + Math.sin(w) * 5)]);
          expect(von(e, 'faehigkeitWirkt')).toHaveLength(1);
          for (const u of s.stand.einheiten) expect(s.navigation.istFrei(u), `${klasse} ${taste}`).toBe(true);
        }
      }
    }
  });
});

describe('Passive Fähigkeiten', () => {
  it('Magier: Fähigkeit markiert, der nächste Angriff ist stärker', () => {
    const { s } = duell('magier', 'tank', 4);
    const e = weiter(s, 4, [zauber(0, 'q', 5, 0), { art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(von(e, 'angriffTrifft').filter((x) => x.einheit === 0).slice(0, 2).map((x) => x.verstaerkt)).toEqual([true, false]);
  });

  it('Kämpfer: Treffer beschleunigen die Angriffe bis zur Grenze', () => {
    const { s, a } = duell('kaempfer', 'tank', 1.6);
    weiter(s, 12, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(a.passiv.zaehler).toBe(5);
    weiter(s, 5, [{ art: 'bewegen', einheit: 0, ziel: { x: -14, z: 0 } }]);
    expect(hat(a, 'angriffstempo')).toBe(false);
  });

  it('Schütze: jeder dritte Angriff ist stärker', () => {
    const { s } = duell('schuetze', 'tank', 5);
    const e = weiter(s, 7, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(von(e, 'angriffTrifft').filter((x) => x.einheit === 0).slice(0, 6).map((x) => x.verstaerkt)).toEqual([false, false, true, false, false, true]);
  });
});

describe('Gebüsch', () => {
  it('verbirgt vor Gegnern, bis die Figur angreift oder jemand hineingeht', () => {
    const s = kampf([[0, 'schuetze', -4.6, 6.3], [2, 'tank', 0.5, 4.5]]);
    s.schritt([]);
    const [a, b] = s.stand.einheiten;
    expect(a.busch).toBe('winkel-a');
    a.ruheBis = 9999;
    expect(sichtbarFuer(s.stand, b.team, a)).toBe(false);
    s.schritt([{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(b.auftrag).toBe('nichts');
    weiter(s, 0.5, [{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(sichtbarFuer(s.stand, b.team, a)).toBe(true);
    weiter(s, 1.5, [{ art: 'stopp', einheit: 0 }]);
    Object.assign(b, { x: -3.6, z: 6.3 });
    s.schritt([]);
    expect(sichtbarFuer(s.stand, b.team, a)).toBe(true);
  });
});

describe('Stürzen, Beleben und Ende', () => {
  const aufbau = () => {
    const s = kampf([[0, 'tank', -6, 0], [1, 'magier', -12, 0], [2, 'schuetze', 0, 0], [3, 'kaempfer', 14, 2]]);
    s.einheit(0)!.leben = 1;
    weiter(s, 1.5, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    weiter(s, 1.5, [{ art: 'bewegen', einheit: 2, ziel: { x: 14, z: -4 } }]);
    return s;
  };

  it('Partner belebt wieder, wenn er im Kreis stehen bleibt', () => {
    const s = aufbau();
    const a = s.einheit(0)!;
    expect(a.gefallen).not.toBeNull();
    Object.assign(s.einheit(1)!, { x: a.x + 1, z: a.z });
    weiter(s, BELEBUNG.dauer - 0.2);
    expect(a.gefallen).not.toBeNull();
    const e = weiter(s, 0.5);
    expect(von(e, 'belebt')).toEqual([{ art: 'belebt', einheit: 0, durch: 1 }]);
    expect(a.leben).toBeCloseTo(a.werte.leben * BELEBUNG.leben);
  });

  it('Treffer unterbrechen die Wiederbelebung nicht, der Helfer kann dabei aber fallen', () => {
    const s = aufbau();
    const a = s.einheit(0)!;
    const p = s.einheit(1)!;
    Object.assign(p, { x: a.x + 1, z: a.z });
    Object.assign(s.einheit(3)!, { x: a.x + 2.2, z: a.z });
    const e = weiter(s, BELEBUNG.dauer + 0.1, [{ art: 'angreifen', einheit: 3, ziel: 1 }]);
    expect(von(e, 'schaden').filter((x) => x.ziel === 1).length).toBeGreaterThan(1);
    expect(von(e, 'belebt')).toHaveLength(1);

    const t = aufbau();
    Object.assign(t.einheit(1)!, { x: a.x + 1, z: a.z, leben: 1 });
    Object.assign(t.einheit(3)!, { x: a.x + 2.2, z: a.z });
    const f = weiter(t, BELEBUNG.dauer + 0.1, [{ art: 'angreifen', einheit: 3, ziel: 1 }]);
    expect(von(f, 'belebt')).toHaveLength(0);
    expect(von(f, 'kampfVorbei')).toEqual([{ art: 'kampfVorbei', sieger: 1 }]);
  });

  it('jeder Champion steht je Runde nur einmal wieder auf', () => {
    const s = aufbau();
    const a = s.einheit(0)!;
    Object.assign(s.einheit(1)!, { x: a.x + 1, z: a.z });
    expect(von(weiter(s, BELEBUNG.dauer + 0.1), 'belebt')).toHaveLength(1);
    Object.assign(a, { leben: 0, gefallen: s.stand.takt });
    expect(belebbar(a)).toBe(false);
    expect(von(weiter(s, BELEBUNG.dauer * 2), 'belebt')).toHaveLength(0);
    // Sein Partner hat seine Wiederbelebung noch
    expect(s.einheit(1)!.belebt).toBe(false);
  });

  it('wer den Kreis verlässt, verliert den Fortschritt nach und nach', () => {
    const s = aufbau();
    const a = s.einheit(0)!;
    const p = s.einheit(1)!;
    Object.assign(p, { x: a.x + 1, z: a.z });
    weiter(s, 2);
    Object.assign(p, { x: a.x - 5, z: a.z });
    weiter(s, 0.5);
    expect(a.belebung).toBeGreaterThan(40);
    weiter(s, 1);
    expect(a.belebung).toBe(0);
  });

  it('der Kampf endet, wenn beide eines Teams liegen', () => {
    const s = aufbau();
    expect(s.stand.kampf.phase).toBe('laeuft');
    const p = s.einheit(1)!;
    p.leben = 1;
    Object.assign(s.einheit(3)!, { x: p.x + 1.5, z: p.z });
    const e = weiter(s, 2, [{ art: 'angreifen', einheit: 3, ziel: 1 }]);
    expect(von(e, 'kampfVorbei')).toEqual([{ art: 'kampfVorbei', sieger: 1 }]);
    expect(s.einheit(3)!.statistik.kills).toBe(1);
  });

  it('vor dem Startsignal bewegt sich niemand', () => {
    const s = Simulation.neu({
      startwert: 1, karte: 'herbsthof', vorlauf: 3,
      belegung: [0, 1, 2, 3].map((platz) => ({ platz, champion: ['aron', 'robin', 'test-schuetze', 'test-tank'][platz], steuerung: 'computer' })),
    });
    const vorher = s.stand.einheiten.map((e) => e.x);
    weiter(s, 2.9, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    expect(s.stand.einheiten.map((e) => e.x)).toEqual(vorher);
    expect(von(weiter(s, 1), 'kampfBeginnt')).toHaveLength(1);
    expect(s.stand.einheiten.map((e) => e.x)).not.toEqual(vorher);
  });
});

describe('Kampfende', () => {
  it('lässt niemanden in einer Mauer stehen, der gerade darüber fliegt', () => {
    const s = kampf([[0, 'tank', -3.6, 6.6], [2, 'magier', 8, -8]]);
    s.einheit(0)!.verschiebung = {
      eigen: false, von: { x: -3.6, z: 6.6 }, nach: { x: -3.6, z: 9.8 }, beginn: 0, ende: 40, taste: null, nr: 0, verwandelt: false, getroffen: [], werfer: null, kraft: 1, hoch: 2.4, portal: false,
    };
    while (s.navigation.istFrei(s.einheit(0)!)) s.schritt([]);
    expect(s.einheit(0)!.verschiebung).not.toBeNull();
    s.einheit(1)!.leben = 0;
    s.einheit(1)!.gefallen = s.stand.takt;
    s.schritt([]);
    expect(s.stand.kampf.phase).toBe('vorbei');
    expect(s.navigation.istFrei(s.einheit(0)!)).toBe(true);
    expect(abstand(s.einheit(0)!, { x: -3.6, z: 8.2 })).toBeLessThan(1.5);
  });
});

describe('Computerspieler', () => {
  const start: [number, K, number, number][] = [[0, 'magier', -16, -1.3], [1, 'tank', -16, 1.3], [2, 'schuetze', 16, 1.3], [3, 'kaempfer', 16, -1.3]];

  it('bringen jeden Kampf zu Ende, benutzen alle Fähigkeiten und bleiben auf der Karte', () => {
    const benutzt = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const s = kampf(start, 'computer', i);
      let sek = 0;
      while (s.stand.kampf.phase !== 'vorbei' && sek < 240) {
        for (const e of weiter(s, 1)) if (e.art === 'faehigkeitWirkt') benutzt.add(`${s.einheit(e.einheit)!.champion}-${e.taste}`);
        for (const u of s.stand.einheiten) if (!u.verschiebung) expect(s.navigation.istFrei(u)).toBe(true);
        sek++;
      }
      expect(s.stand.kampf.phase, `Startwert ${i}`).toBe('vorbei');
    }
    // Je vier Fähigkeiten und zwei Zauber
    expect(benutzt.size).toBe(24);
  });

  it('spielen mit gleichem Startwert immer denselben Kampf, auch nach Speichern und Laden', () => {
    const a = kampf(start, 'computer', 5);
    const b = kampf(start, 'computer', 5);
    weiter(a, 12);
    weiter(b, 12);
    expect(a.speichern()).toBe(b.speichern());
    const c = Simulation.laden(a.speichern());
    weiter(a, 12);
    weiter(c, 12);
    expect(c.speichern()).toBe(a.speichern());
  });

  it('greifen keine Gegner an, die sie nicht sehen', () => {
    const s = kampf([[0, 'magier', -4.6, 6.3], [2, 'schuetze', -0.5, 4]], 'mensch');
    s.einheit(0)!.ruheBis = 1e9;
    s.schritt([]);
    s.steuerungSetzen(2, 'computer');
    const e = weiter(s, 1.2);
    expect(von(e, 'angriffBeginnt')).toHaveLength(0);
    expect(von(e, 'faehigkeitBeginnt')).toHaveLength(0);
  });

  it('beleben ihren Partner', () => {
    let belebt = 0;
    for (let i = 0; i < 10; i++) {
      const s = kampf([[0, 'tank', -8, 0], [1, 'magier', -10, 1], [2, 'tank', 15, 0]], 'mensch', i);
      s.einheit(0)!.leben = 0.001;
      s.steuerungSetzen(1, 'computer');
      Object.assign(s.einheit(0)!, { gefallen: 0, leben: 0 });
      belebt += von(weiter(s, 7), 'belebt').length;
    }
    expect(belebt).toBe(10);
  });

  it('beleben auch unter Beschuss, wenn das eigene Leben reicht', () => {
    let belebt = 0;
    for (let i = 0; i < 10; i++) {
      const s = kampf([[0, 'magier', -8, 0], [1, 'tank', -10, 1], [2, 'schuetze', -4, 0]], 'mensch', i);
      Object.assign(s.einheit(0)!, { gefallen: 0, leben: 0 });
      s.steuerungSetzen(1, 'computer');
      belebt += von(weiter(s, 6, [{ art: 'angreifen', einheit: 2, ziel: 1 }]), 'belebt').length;
    }
    expect(belebt).toBeGreaterThanOrEqual(8);
  });
});
