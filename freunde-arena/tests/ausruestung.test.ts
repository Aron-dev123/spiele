import { describe, expect, it } from 'vitest';
import { AUGMENTS, alleAugmentsPruefen } from '../src/daten/augments';
import { SELTENHEITEN, teilPruefen, wertzeilen } from '../src/daten/ausruestung';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { ITEMS, PAKETE, PRISMATISCH, SHOP, alleItemsPruefen, empfehlungen, itemNach, passt } from '../src/daten/items';
import { GRUNDAUSSTATTUNG, werteBerechnen } from '../src/regeln/ausruestung';
import { hat, schild, staerke, wartezeit } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ausstattung, Einheit } from '../src/regeln/typen';
import { weiter } from './hilfen';

/** Ich (mit Ausstattung) bei 0/0, dazu Gegner und auf Wunsch ein Partner. Alle warten auf Befehle. */
function buehne(champion: string, a: Partial<Ausstattung>, gegner: [string, number, number][], partner?: [string, number, number]): Simulation {
  const s = Simulation.neu({
    startwert: 5, karte: 'herbsthof', idNachPlatz: true,
    belegung: [
      { platz: 0, champion, steuerung: 'mensch', ausstattung: a },
      ...(partner ? [{ platz: 1, champion: partner[0], steuerung: 'mensch' as const }] : []),
      ...gegner.map(([c], i) => ({ platz: i + 2, champion: c, steuerung: 'mensch' as const })),
    ],
  });
  const orte = [[0, 0], ...(partner ? [[partner[1], partner[2]]] : []), ...gegner.map(([, x, z]) => [x, z])];
  s.stand.einheiten.forEach((e, i) => Object.assign(e, { x: orte[i][0], z: orte[i][1], ruheBis: 1e9 }));
  return s;
}
const ich = (s: Simulation): Einheit => s.einheit(0)!;
const druecke = (s: Simulation, taste: 'q' | 'w' | 'e' | 'r' | 'd' | 'f' | '1' | '2', x: number, z: number, sekunden = 0.1) =>
  weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel: { x, z } }]);
const haue = (s: Simulation, sekunden: number) => weiter(s, sekunden, [{ art: 'angreifen', einheit: 0, ziel: 2 }]);

describe('Datendateien', () => {
  it('sind fehlerfrei', () => {
    expect(alleItemsPruefen()).toEqual([]);
    expect(alleAugmentsPruefen()).toEqual([]);
  });

  it('enthalten rund 30 Items und 30 Augments, von jeder Seltenheit zehn', () => {
    expect(SHOP.length).toBeGreaterThanOrEqual(28);
    expect(PRISMATISCH.length).toBeGreaterThanOrEqual(6);
    expect(AUGMENTS.length).toBe(30);
    for (const s of Object.keys(SELTENHEITEN)) expect(AUGMENTS.filter((a) => a.seltenheit === s)).toHaveLength(10);
  });

  it('bieten jedem Champion genug Auswahl', () => {
    for (const c of CHAMPIONS) {
      for (const s of Object.keys(SELTENHEITEN)) expect(AUGMENTS.filter((a) => a.seltenheit === s && passt(a, c)).length, `${c.name} ${s}`).toBeGreaterThanOrEqual(6);
      expect(SHOP.filter((i) => passt(i, c)).length, c.name).toBeGreaterThanOrEqual(9);
      expect(PRISMATISCH.filter((i) => passt(i, c)).length, c.name).toBeGreaterThanOrEqual(3);
      expect(PAKETE.filter((p) => passt(p, c)).length, c.name).toBeGreaterThanOrEqual(3);
      for (const id of empfehlungen(c)) expect(passt(itemNach(id), c), `${c.name}: ${id}`).toBe(true);
    }
  });

  it('melden Fehler verständlich', () => {
    const kaputt = { ...structuredClone(itemNach('isomatte')), id: 'Iso Matte', preis: 5, werte: { krit: 3 } };
    const text = teilPruefen(kaputt).join('\n');
    expect(text).toContain('Kleinbuchstaben');
    expect(text).toContain('Preis');
    expect(text).toContain('zu hoch');
    expect(wertzeilen({ angriff: 14, krit: 0.12, tempo: -0.05 })).toEqual(['+14 Angriff', '+12 % Chance auf kritische Treffer', '−5 % Lauftempo']);
  });

  it('jeder Auslöser und jedes aktive Item läuft im Kampf ohne Fehler', () => {
    for (const c of ['aron', 'robin', 'joel', 'adi-hue', 'tim']) {
      const daten = championNach(c);
      const items = ITEMS.filter((i) => passt(i, daten)).map((i) => i.id);
      const augments = AUGMENTS.filter((a) => passt(a, daten)).map((a) => a.id);
      for (let i = 0; i * 6 < Math.max(items.length, augments.length); i++) {
        const s = Simulation.neu({
          startwert: i + 3, karte: 'herbsthof', idNachPlatz: true, ereignisse: { ring: true, pflanzen: true },
          belegung: [c, 'heiko', 'julian', 'kev'].map((champion, platz) => ({
            platz, champion, steuerung: 'computer' as const,
            ausstattung: platz ? {} : { items: items.slice(i * 6, i * 6 + 6), augments: augments.slice(i * 6, i * 6 + 6), stufe: 5 },
          })),
        });
        while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < 60 * 130) s.schritt([]);
        expect(s.stand.kampf.phase, `${c} ${i}`).toBe('vorbei');
        for (const e of s.stand.einheiten) for (const w of [e.x, e.z, e.leben, e.mana, ...Object.values(e.werte)]) expect(Number.isFinite(w)).toBe(true);
      }
    }
  });
});

describe('Werte', () => {
  it('wachsen mit Stufe, Items, Augments und Paketen', () => {
    const c = championNach('heiko');
    const g = c.kampf.werte;
    const nackt = werteBerechnen(c, GRUNDAUSSTATTUNG);
    expect(nackt).toMatchObject({ ...g, eile: 0, krit: 0 });
    const voll = werteBerechnen(c, { ...GRUNDAUSSTATTUNG, items: ['doenermesser'], pakete: ['angriff', 'angriff'], augments: ['xxl'] });
    expect(voll.angriff).toBe(g.angriff + 26 + 18);
    expect(voll.lebensraub).toBeCloseTo(0.12);
    expect(voll.leben).toBe(Math.round(g.leben * 1.22));
    expect(voll.reichweite).toBeCloseTo(g.reichweite + 0.5);
    const hoch = werteBerechnen(c, { ...GRUNDAUSSTATTUNG, stufe: 6 });
    expect(hoch.leben).toBeGreaterThan(g.leben * 1.2);
    expect(hoch.angriff).toBeGreaterThan(g.angriff);
  });

  it('Mana-Boni bekommt nur, wer Mana hat', () => {
    const mit = (id: string) => werteBerechnen(championNach(id), { ...GRUNDAUSSTATTUNG, items: ['thermoskanne'] }).mana - championNach(id).kampf.werte.mana;
    expect([mit('aron'), mit('adi-hue'), mit('robin')]).toEqual([120, 0, 0]);
  });

  it('Eile verkürzt Wartezeiten, bei der Ultimate zählt beides', () => {
    const e = ich(buehne('joel', { items: ['stoppuhr'] }, []));
    expect(wartezeit(e, 'q')).toBeCloseTo(championNach('joel').kampf.faehigkeiten.q.abklingzeit / 1.22);
    expect(wartezeit(e, 'r')).toBeCloseTo(championNach('joel').kampf.faehigkeiten.r.abklingzeit / 1.42);
    expect(wartezeit(e, 'f')).toBe(40);
  });
});

describe('Items', () => {
  it('Lebensraub heilt um einen Teil des Schadens', () => {
    const s = buehne('heiko', { items: ['doenermesser'] }, [['tim', 1.5, 0]]);
    ich(s).leben = 500;
    haue(s, 0.5);
    const { schaden } = ich(s).statistik;
    expect(schaden).toBeGreaterThan(20);
    expect(ich(s).leben).toBeCloseTo(500 + schaden * 0.12, 3);
  });

  it('kritische Treffer machen 60 Prozent mehr Schaden und kommen so oft wie versprochen', () => {
    const s = buehne('joel', { items: ['kronkorken', 'dartpfeile'], pakete: [] }, [['tim', 4, 0]]);
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e6;
    ich(s).werte.krit = 0.4;
    const treffer = haue(s, 200).filter((e) => e.art === 'angriffTrifft' && !e.verstaerkt);
    const kritisch = treffer.filter((e) => e.art === 'angriffTrifft' && e.kritisch).length;
    expect(kritisch / treffer.length).toBeGreaterThan(0.3);
    expect(kritisch / treffer.length).toBeLessThan(0.5);
  });

  it('Durchschlag lässt einen Teil der Rüstung weg', () => {
    const schaden = (items: string[]) => {
      const s = buehne('heiko', { items }, [['tim', 1.5, 0]]);
      ich(s).werte.angriff = 100;
      haue(s, 0.5);
      return ich(s).statistik.schaden;
    };
    const r = championNach('tim').kampf.werte.ruestung;
    expect(schaden([])).toBeCloseTo((100 * 100) / (100 + r), 3);
    expect(schaden(['brecheisen'])).toBeCloseTo((100 * 100) / (100 + r * 0.72), 3);
  });

  it('Grillzange trifft beim vierten Angriff auch Nachbarn', () => {
    const s = buehne('heiko', { items: ['grillzange'] }, [['tim', 1.5, 0], ['kev', 2.5, 1]]);
    haue(s, 3.3);
    expect(s.einheit(3)!.leben).toBe(s.einheit(3)!.werte.leben);
    haue(s, 1.6);
    expect(s.einheit(3)!.leben).toBeLessThan(s.einheit(3)!.werte.leben);
  });

  it('Klohäuschen macht unverwundbar, aber handlungsunfähig', () => {
    const s = buehne('aron', { items: ['klohaeuschen'] }, [['heiko', 1.5, 0]]);
    druecke(s, '1', 0, 0);
    expect(hat(ich(s), 'unverwundbar') && hat(ich(s), 'betaeubt')).toBe(true);
    weiter(s, 1.7, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(ich(s).leben).toBe(ich(s).werte.leben);
    weiter(s, 1.5);
    expect(ich(s).leben).toBeLessThan(ich(s).werte.leben);
    // Und gleich noch einmal geht nicht
    expect(druecke(s, '1', 0, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'abklingzeit')).toBe(true);
  });

  it('Abschleppseil zieht den Gegner heran, leere Plätze tun nichts', () => {
    const s = buehne('tim', { items: ['isomatte', 'abschleppseil'] }, [['joel', 6, 0]]);
    expect(druecke(s, '1', 6, 0).some((e) => e.art === 'faehigkeitWirkt')).toBe(false);
    druecke(s, '2', 6, 0, 1.2);
    expect(s.einheit(2)!.x).toBeLessThan(2.5);
  });

  it('Verbandskasten heilt auch den Partner', () => {
    const s = buehne('tim', { items: ['verbandskasten'] }, [], ['joel', 3, 0]);
    for (const e of s.stand.einheiten) e.leben = 300;
    druecke(s, '1', 0, 0);
    for (const e of s.stand.einheiten) expect(e.leben).toBeCloseTo(300 + 90 + e.werte.leben * 0.08, 1);
  });

  it('Bollerwagen gibt den Schild nur einmal je Kampf', () => {
    const s = buehne('tim', { items: ['bollerwagen'] }, [['heiko', 1.5, 0]]);
    ich(s).leben = ich(s).werte.leben * 0.35;
    weiter(s, 1.5, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(ich(s).ausloeser['bollerwagen-0'].n).toBe(1);
    expect(schild(ich(s))).toBeGreaterThan(50);
    weiter(s, 8);
    expect(ich(s).ausloeser['bollerwagen-0'].n).toBe(1);
  });
});

describe('Augments', () => {
  it('Unkaputtbar verhindert den ersten Sturz, den zweiten nicht', () => {
    const s = buehne('aron', { augments: ['unkaputtbar'] }, [['heiko', 1.5, 0]]);
    ich(s).leben = 5;
    const m = weiter(s, 1.2, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(m.some((e) => e.art === 'trotzt')).toBe(true);
    expect(ich(s).gefallen).toBeNull();
    expect(ich(s).leben).toBeCloseTo(ich(s).werte.leben * 0.34, 0);
    weiter(s, 2);
    ich(s).leben = 5;
    weiter(s, 3, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(ich(s).gefallen).not.toBeNull();
  });

  it('Glaskanone macht 40 Prozent mehr Schaden und kostet Leben', () => {
    const schaden = (augments: string[]) => {
      const s = buehne('joel', { augments }, [['tim', 4, 0]]);
      haue(s, 0.8);
      return [ich(s).statistik.schaden, ich(s).werte.leben];
    };
    const [ohne, mit] = [schaden([]), schaden(['glaskanone'])];
    expect(mit[0] / ohne[0]).toBeCloseTo(1.4, 3);
    expect(mit[1] / ohne[1]).toBeCloseTo(0.8, 2);
  });

  it('Blutsbrüder heilt den Partner mit, aber nur in der Nähe', () => {
    for (const [weite, hilft] of [[3, true], [12, false]] as const) {
      const s = buehne('heiko', { augments: ['blutsbrueder'] }, [['tim', 1.5, 0]], ['joel', -weite, 0]);
      for (const e of s.stand.einheiten) if (e.team === 0) e.leben = 400;
      haue(s, 0.6);
      expect(s.einheit(1)!.leben > 400).toBe(hilft);
    }
  });

  it('Kurze Zündschnur und Vorglühen verstärken, Zechpreller macht schnell', () => {
    const s = buehne('julian', { augments: ['vorgluehen', 'zechpreller'] }, [['tim', 5, 0]]);
    weiter(s, 0.1);
    expect(staerke(ich(s), 'stark')).toBeCloseTo(0.12);
    druecke(s, 'q', 5, 0, 0.6);
    expect(staerke(ich(s), 'schneller')).toBeCloseTo(0.35);
  });

  it('Riesen sind leichter zu treffen als Zwerge', () => {
    const trifft = (augments: string[]) => {
      const s = buehne('heiko', { augments }, [['joel', 5, 0]]);
      // Der Bolzen fliegt knapp an der Figur vorbei
      weiter(s, 1, [{ art: 'faehigkeit', einheit: 2, taste: 'q', ziel: { x: -5, z: 1.86 } }]);
      return ich(s).leben < ich(s).werte.leben;
    };
    expect([trifft(['xxl']), trifft([]), trifft(['xxs'])]).toEqual([true, false, false]);
  });

  it('ersetzen den Zauber auf F', () => {
    expect(ich(buehne('aron', {}, [])).zauber).toEqual({ d: 'husch', f: 'fersengeld' });
    const s = buehne('aron', { augments: ['tuersteher'] }, [['heiko', 2, 0]]);
    expect(ich(s).zauber.f).toBe('tuersteher');
    druecke(s, 'f', 0, 0, 1);
    expect(s.einheit(2)!.x).toBeGreaterThan(5);
  });
});

describe('Zauber', () => {
  it('Husch springt auch über Mauern, aber nur einmal je Kampf', () => {
    // Zwischen den beiden Punkten steht die lange Mauer des Winkels
    const s = buehne('aron', {}, []);
    Object.assign(ich(s), { x: -3, z: 7 });
    const m = druecke(s, 'd', -3, 10);
    expect(m.some((e) => e.art === 'versetzt')).toBe(true);
    expect(ich(s).z).toBeGreaterThan(9);
    expect(druecke(s, 'd', 0, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'gesperrt')).toBe(true);
  });

  it('Husch reicht höchstens viereinhalb Meter und geht nicht, wenn man festgehalten wird', () => {
    const s = buehne('aron', {}, []);
    ich(s).zustaende.push({ art: 'verwurzelt', bis: 60, staerke: 1, von: 2 });
    expect(druecke(s, 'd', 10, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'verwurzelt')).toBe(true);
    weiter(s, 1.2);
    druecke(s, 'd', 10, 0);
    expect(ich(s).x).toBeCloseTo(4.5, 1);
  });

  it('Fersengeld macht vier Sekunden schnell', () => {
    const s = buehne('aron', {}, []);
    druecke(s, 'f', 0, 0);
    expect(staerke(ich(s), 'schneller')).toBeCloseTo(0.4);
    weiter(s, 4);
    expect(staerke(ich(s), 'schneller')).toBe(0);
  });

  it('Die Ultimate lässt sich sperren', () => {
    const s = buehne('joel', { ultimateFrei: false }, [['tim', 5, 0]]);
    expect(druecke(s, 'r', 5, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'gesperrt')).toBe(true);
    const t = buehne('joel', { ultimateRest: 120 }, [['tim', 5, 0]]);
    expect(druecke(t, 'r', 5, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'abklingzeit')).toBe(true);
    weiter(t, 2);
    expect(druecke(t, 'r', 5, 0).some((e) => e.art === 'faehigkeitBeginnt')).toBe(true);
  });
});
