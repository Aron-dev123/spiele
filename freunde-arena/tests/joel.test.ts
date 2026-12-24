import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { hat, kombostand, schadenZufuegen, setztAb } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('joel').kampf;
const kombo = daten.passive as Extract<typeof daten.passive, { art: 'kombo' }>;
const gruppe = daten.faehigkeiten.w.bausteine[0] as Extract<Baustein, { art: 'gruppe' }>;
const griff = daten.faehigkeiten.e.bausteine[0] as Extract<Baustein, { art: 'packen' }>;
const palme = daten.faehigkeiten.r.bausteine[1] as Extract<Baustein, { art: 'sprung' }>;
const melder = daten.faehigkeiten.r.rauchmelder!;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Joel (0) steht in der Mitte, dazu weitere Figuren mit Team. Alle tun nur, was der Test befiehlt. */
function mitJoel(andere: [champion: string, x: number, z: number, team?: number][], steuerung: Steuerung = 'mensch', startwert = 3): Simulation {
  const s = Simulation.neu({ startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'joel', steuerung }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  andere.forEach(([champion, x, z, team = 1], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const summe = (m: Ereignis[], ziel: number) => art(m, 'schaden').filter((e) => e.ziel === ziel).reduce((x, e) => x + e.menge, 0);
const GEGNER = 'test-tank';

describe('Kombo', () => {
  it('zählt Treffer mit verschiedenen Mitteln, dasselbe zweimal hintereinander nicht', () => {
    const s = mitJoel([[GEGNER, 0, 1.6]]);
    const e = s.einheit(0)!;
    const m = [...wirke(s, 'q', { x: 0, z: 4 }, 0.5)];
    expect(kombostand(s.stand, e)).toBe(1);
    e.bereitAb.q = 0;
    m.push(...wirke(s, 'q', { x: 0, z: 4 }, 0.5));
    expect(kombostand(s.stand, e)).toBe(1);
    m.push(...weiter(s, 0.6, [{ art: 'angreifen', einheit: 0, ziel: 1 }]));
    expect(kombostand(s.stand, e)).toBe(2);
    m.push(...weiter(s, 1.2, [{ art: 'stopp', einheit: 0 }, { art: 'faehigkeit', einheit: 0, taste: 'e', ziel: { x: 0, z: 4 } }]));
    e.ruheBis = 1e9;
    expect(art(m, 'kombo').map((x) => x.stand)).toEqual([1, 2, 3]);
  });

  it('macht jeden Treffer ab dem zweiten stärker und hört nach drei Sekunden auf', () => {
    const s = mitJoel([[GEGNER, 0, 1.6]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    const schlag = () => {
      const vorher = g.leben;
      schadenZufuegen(s, e, g, 100, 'koerper', 'faehigkeit');
      return vorher - g.leben;
    };
    const normal = schlag();
    Object.assign(e.passiv, { zaehler: 1, bis: s.stand.takt + 60 });
    expect(schlag()).toBeCloseTo(normal);
    e.passiv.zaehler = kombo.hoechstens;
    expect(schlag()).toBeCloseTo(normal * (1 + kombo.mehr * (kombo.hoechstens - 1)));
    wirke(s, 'q', { x: 0, z: 4 }, 0.5);
    expect(kombostand(s.stand, e)).toBe(kombo.hoechstens);
    weiter(s, kombo.dauer);
    expect(kombostand(s.stand, e)).toBe(0);
    expect(schlag()).toBeCloseTo(normal);
  });

  it('hat sonst niemand', () => {
    const s = mitJoel([[GEGNER, 0, 1.6]]);
    const g = s.einheit(1)!;
    const m = weiter(s, 2, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(art(m, 'schaden').some((x) => x.ziel === 0)).toBe(true);
    expect([art(m, 'kombo').length, kombostand(s.stand, g)]).toEqual([0, 0]);
  });
});

describe('Klare Ansage', () => {
  it('fliegt durch alle hindurch, die in einer Linie stehen', () => {
    const s = mitJoel([[GEGNER, 0, 2.5], [GEGNER, 0, 4.5], [GEGNER, 0, 6.5], [GEGNER, 2.5, 4]]);
    const m = wirke(s, 'q', { x: 0, z: 7 }, 1.2);
    expect([1, 2, 3].every((id) => summe(m, id) > 0)).toBe(true);
    expect(summe(m, 4)).toBe(0);
    // Drei Treffer mit derselben Ansage sind für die Kombo einer
    expect(kombostand(s.stand, s.einheit(0)!)).toBe(1);
  });
});

describe('Jugendgruppe', () => {
  it('rennt zum Gegner am Mauszeiger, bremst ihn, und Joel springt hinterher', () => {
    const s = mitJoel([[GEGNER, 0, 6], [GEGNER, 5, 0]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    const m = wirke(s, 'w', { x: 0.5, z: 7 }, 0.3);
    expect(art(m, 'gruppeLos')).toMatchObject([{ einheit: 0, ziel: 1, bleiben: gruppe.dauer }]);
    // Die Jugendlichen sind noch unterwegs, Joel wartet auf sie
    expect([hat(g, 'verlangsamt'), e.z]).toEqual([false, 0]);
    m.push(...weiter(s, 0.9));
    expect(hat(g, 'verlangsamt')).toBe(true);
    expect(abstand(e, g)).toBeLessThan(daten.werte.reichweite);
    expect(summe(m, 1)).toBeGreaterThan(0);
    expect(summe(m, 2)).toBe(0);
  });

  it('springt auch über andere hinweg und über Mauern', () => {
    const s = mitJoel([[GEGNER, 0, 7], [GEGNER, 0, 3]]);
    const m = wirke(s, 'w', { x: 0, z: 8 }, 1.6);
    expect(abstand(s.einheit(0)!, s.einheit(1)!)).toBeLessThan(daten.werte.reichweite);
    expect(summe(m, 2)).toBe(0);
  });

  it('dauert kaum Wartezeit, wenn niemand in der Nähe ist', () => {
    const s = mitJoel([[GEGNER, 0, 12]]);
    const m = wirke(s, 'w', { x: 0, z: 8 }, 0.4);
    expect([art(m, 'insLeere').length, art(m, 'gruppeLos').length]).toEqual([1, 0]);
    expect((s.einheit(0)!.bereitAb.w - s.stand.takt) / 60).toBeLessThanOrEqual(gruppe.daneben);
  });

  it('bremst auch, wenn Joel selbst gerade nicht springen kann', () => {
    const s = mitJoel([[GEGNER, 0, 6]]);
    const e = s.einheit(0)!;
    wirke(s, 'w', { x: 0, z: 6 }, 0.3);
    e.zustaende.push({ art: 'verwurzelt', bis: s.stand.takt + 120, staerke: 1, von: 1 });
    weiter(s, 0.9);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    expect(abstand(e, { x: 0, z: 0 })).toBeLessThan(0.1);
  });

  it('verschwindet mit Joel', () => {
    const s = mitJoel([[GEGNER, 0, 6]]);
    wirke(s, 'w', { x: 0, z: 6 }, 0.25);
    schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 1e6, 'koerper', 'faehigkeit');
    weiter(s, 1);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(false);
  });
});

describe('Umsetzen', () => {
  it('hebt den Gegner vor ihm hoch und setzt ihn hinter ihm betäubt ab', () => {
    const s = mitJoel([[GEGNER, 0, 1.5]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    const m = wirke(s, 'e', { x: 0, z: 3 }, 0.4);
    expect([hat(g, 'getragen'), setztAb(e)]).toEqual([true, true]);
    // Noch einmal drücken wirft ihn nicht vorzeitig
    m.push(...wirke(s, 'e', { x: 0, z: 3 }, 0.05));
    expect(hat(g, 'getragen')).toBe(true);
    m.push(...weiter(s, 0.8));
    expect(g.z).toBeCloseTo(-griff.wurf.weite, 0);
    expect(e.blickZ).toBeGreaterThan(0.9);
    expect(hat(g, 'betaeubt')).toBe(true);
    expect(summe(m, 1)).toBeGreaterThan(0);
  });

  it('greift ins Leere, wenn niemand vor ihm steht', () => {
    const s = mitJoel([[GEGNER, 0, -1.5]]);
    const m = wirke(s, 'e', { x: 0, z: 3 }, 0.4);
    expect(art(m, 'insLeere')).toHaveLength(1);
    expect((s.einheit(0)!.bereitAb.e - s.stand.takt) / 60).toBeLessThanOrEqual(griff.daneben);
  });
});

describe('Wer raucht hier in der Küche?!', () => {
  it('bremst alle im Qualm, solange er in der Luft hängt', () => {
    const s = mitJoel([[GEGNER, 2, 2], [GEGNER, 7, 0]]);
    const m = wirke(s, 'r', { x: 0, z: -4 }, 1);
    expect([hat(s.einheit(1)!, 'verlangsamt'), hat(s.einheit(2)!, 'verlangsamt')]).toEqual([true, false]);
    expect(art(m, 'schaden').filter((x) => x.ziel === 1).length).toBeGreaterThan(1);
  });

  it('ist auf der Palme nicht zu treffen und springt dann zum Mauszeiger', () => {
    const s = mitJoel([[GEGNER, 0, 4]]);
    const [e, g] = [s.einheit(0)!, s.einheit(1)!];
    const m = wirke(s, 'r', { x: 0, z: 4 }, 0.8);
    expect(hat(e, 'entrueckt')).toBe(true);
    expect(abstand(e, { x: 0, z: 0 })).toBeLessThan(0.01);
    schadenZufuegen(s, g, e, 500, 'koerper', 'faehigkeit');
    expect(e.leben).toBe(e.werte.leben);
    m.push(...weiter(s, 1.2));
    expect(abstand(e, g)).toBeLessThan(1.2);
    expect(hat(e, 'entrueckt')).toBe(false);
    expect(e.verschiebung).toBeNull();
    expect([hat(e, 'stark'), hat(e, 'angriffstempo')]).toEqual([true, true]);
    weiter(s, 7);
    expect([hat(e, 'stark'), hat(e, 'angriffstempo')]).toEqual([false, false]);
  });

  it('sitzt mindestens so lange oben, wie es in den Daten steht', () => {
    const s = mitJoel([[GEGNER, 0, 9]]);
    const e = s.einheit(0)!;
    wirke(s, 'r', { x: 4, z: 0 }, 0.3);
    let oben = 0;
    while (e.x < 0.01 && oben < 300) {
      weiter(s, 1 / 60);
      oben++;
    }
    expect(oben / 60).toBeGreaterThan(palme.oben! - 0.1);
    expect(oben / 60).toBeLessThan(palme.oben! + 0.1);
  });

  it('ist früher wieder bereit, wenn Adi sich in der Nähe eine ansteckt', () => {
    const lauf = (x: number, team: number) => {
      const s = mitJoel([['adi-hue', x, 0, team], [GEGNER, 0, 12]]);
      const e = s.einheit(0)!;
      e.bereitAb.r = s.stand.takt + 60 * 40;
      const m = weiter(s, 0.2, [{ art: 'faehigkeit', einheit: 1, taste: 'e', ziel: { x: 0, z: 0 } }]);
      return { rest: (e.bereitAb.r - s.stand.takt) / 60, roch: art(m, 'rauchGerochen').length };
    };
    expect(lauf(5, 1).roch).toBe(1);
    expect(lauf(5, 1).rest).toBeCloseTo(40 * (1 - melder.anteil), 0);
    expect(lauf(5, 0).roch).toBe(1);
    expect(lauf(melder.radius + 1, 1)).toEqual({ rest: expect.closeTo(39.8, 1), roch: 0 });
  });

  it('riecht auch Arons Pause, aber nicht, wenn die Ultimate ohnehin bereit ist', () => {
    const s = mitJoel([['aron', 5, 0, 1]]);
    const e = s.einheit(0)!;
    e.bereitAb.r = s.stand.takt + 60 * 40;
    expect(art(weiter(s, 4), 'rauchGerochen')).toEqual([{ art: 'rauchGerochen', einheit: 0, von: 1 }]);
    const bereit = mitJoel([['aron', 5, 0, 1]]);
    expect(art(weiter(bereit, 4), 'rauchGerochen')).toHaveLength(0);
  });
});

describe('Joel als Computer', () => {
  it('benutzt alle Fähigkeiten, und derselbe Startwert ergibt denselben Kampf', () => {
    const lauf = (startwert: number) => {
      const s = Simulation.neu({
        startwert, karte: 'herbsthof', belegung: ['joel', 'test-schuetze', 'test-tank', 'test-magier'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const })),
      });
      const tasten = new Set<string>();
      let hoch = 0;
      for (let i = 0; i < 60 * 90 && s.stand.kampf.phase !== 'vorbei'; i++) {
        for (const x of s.schritt([])) {
          if (x.art === 'faehigkeitWirkt' && x.einheit === 0) tasten.add(x.taste);
          if (x.art === 'kombo') hoch = Math.max(hoch, x.stand);
        }
      }
      return { tasten, hoch, text: s.speichern() };
    };
    const laeufe = [1, 2, 3, 4].map(lauf);
    const alle = new Set(laeufe.flatMap((x) => [...x.tasten]));
    expect(['q', 'w', 'e', 'r'].filter((t) => !alle.has(t))).toEqual([]);
    expect(Math.max(...laeufe.map((x) => x.hoch))).toBeGreaterThanOrEqual(3);
    expect(lauf(2).text).toBe(laeufe[1].text);
  });

  it('übersteht Speichern und Laden mitten im Sprung von der Palme', () => {
    const s = mitJoel([[GEGNER, 0, 4]]);
    wirke(s, 'r', { x: 0, z: 4 }, 0.7);
    const t = Simulation.laden(s.speichern());
    weiter(s, 2);
    weiter(t, 2);
    expect(t.speichern()).toBe(s.speichern());
  });
});
