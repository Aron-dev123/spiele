import { describe, expect, it } from 'vitest';
import { AUGMENTS, alleAugmentsPruefen } from '../src/daten/augments';
import { SELTENHEITEN, teilPruefen, wertzeilen } from '../src/daten/ausruestung';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { FERNKAMPF_AB, KLASSEN, type Klasse } from '../src/daten/faehigkeiten';
import { GROSSES_ITEM, ITEMS, KLEINES_ITEM, PAKETE, PRISMATISCH, SCHUHE, SHOP, alleItemsPruefen, empfehlungen, istSchuh, itemNach, paketNach, passt, schuhtipp } from '../src/daten/items';
import { GRUNDAUSSTATTUNG, werteBerechnen } from '../src/regeln/ausruestung';
import { hat, heilen, schadenZufuegen, schild, staerke, wartezeit } from '../src/regeln/kampf';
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
const werte = (item: string) => itemNach(item).werte!;
const druecke = (s: Simulation, taste: 'q' | 'w' | 'e' | 'r' | 'd' | 'f' | '1' | '2', x: number, z: number, sekunden = 0.1) =>
  weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel: { x, z } }]);
const haue = (s: Simulation, sekunden: number) => weiter(s, sekunden, [{ art: 'angreifen', einheit: 0, ziel: 2 }]);

describe('Datendateien', () => {
  it('sind fehlerfrei', () => {
    expect(alleItemsPruefen()).toEqual([]);
    expect(alleAugmentsPruefen()).toEqual([]);
  });

  it('enthalten viele Items, die meisten mit eigener Wirkung, und 36 Augments, von jeder Seltenheit zwölf, zwei davon mit Aufgabe', () => {
    expect(SHOP.length).toBeGreaterThanOrEqual(80);
    // Jedes Regal im Shop ist gut gefüllt, auch das für Support
    for (const k of Object.keys(KLASSEN) as Klasse[]) expect(SHOP.filter((i) => !istSchuh(i.id) && i.klassen!.includes(k)).length, k).toBeGreaterThanOrEqual(16);
    expect(SCHUHE).toHaveLength(8);
    expect(PRISMATISCH.length).toBeGreaterThanOrEqual(24);
    // Wie im Vorbild: große Items kosten alle gleich viel, Startitems und Schuhe auch
    for (const i of SHOP) expect(i.preis, i.name).toBe(istSchuh(i.id) || !i.text && Object.keys(i.werte!).length < 4 && i.preis < GROSSES_ITEM ? KLEINES_ITEM : GROSSES_ITEM);
    expect(new Set(PRISMATISCH.map((i) => i.preis)).size).toBe(1);
    const gross = SHOP.filter((i) => i.preis === GROSSES_ITEM);
    expect(gross.filter((i) => i.text).length / gross.length).toBeGreaterThan(0.8);
    expect(new Set(ITEMS.map((i) => i.name)).size).toBe(ITEMS.length);
    expect(new Set(ITEMS.map((i) => i.text).filter(Boolean)).size).toBe(ITEMS.filter((i) => i.text).length);
    // Die Anzeige erkennt an der Id, ob es ein Item oder ein Wertepaket ist
    expect(PAKETE.filter((p) => ITEMS.some((i) => i.id === p.id))).toEqual([]);
    expect(AUGMENTS.length).toBe(36);
    for (const s of Object.keys(SELTENHEITEN)) {
      expect(AUGMENTS.filter((a) => a.seltenheit === s)).toHaveLength(12);
      expect(AUGMENTS.filter((a) => a.seltenheit === s && a.aufgabe)).toHaveLength(2);
    }
  });

  it('bieten Schützen, Assassinen und Kämpfern genug Items mit kritischen Treffern', () => {
    const krit = SHOP.filter((i) => i.werte?.krit);
    const fuer = (k: Klasse) => krit.filter((i) => i.preis === GROSSES_ITEM && i.klassen!.includes(k)).length;
    expect(fuer('schuetze')).toBeGreaterThanOrEqual(10);
    expect(fuer('assassine')).toBeGreaterThanOrEqual(9);
    expect(fuer('kaempfer')).toBeGreaterThanOrEqual(5);
    // Mit vier großen Krit-Items sitzt jeder Angriff
    const neue = ['dosenoeffner', 'salzstreuer', 'rettungsring', 'fliegenklatsche', 'wuerfelbecher', 'nudelholz', 'springseil'];
    for (const id of neue) expect(werte(id).krit, id).toBe(0.25);
    expect(werteBerechnen(championNach('test-schuetze'), { ...GRUNDAUSSTATTUNG, items: neue.slice(0, 4) }).krit).toBe(1);
    // Für Magier gibt es sie nur dort, wo auch Fähigkeiten kritisch treffen
    for (const i of ITEMS) if (i.werte?.krit && i.klassen?.includes('magier')) expect(i.eigen?.kritischeFaehigkeiten, i.name).toBe(true);
  });

  it('bieten jedem Champion genug Auswahl', () => {
    for (const c of CHAMPIONS) {
      for (const s of Object.keys(SELTENHEITEN)) expect(AUGMENTS.filter((a) => a.seltenheit === s && passt(a, c)).length, `${c.name} ${s}`).toBeGreaterThanOrEqual(6);
      expect(SHOP.filter((i) => i.preis === GROSSES_ITEM && passt(i, c)).length, c.name).toBeGreaterThanOrEqual(16);
      // Drei Karten, jede einmal gewürfelt: Dafür braucht es mindestens sechs verschiedene
      expect(PRISMATISCH.filter((i) => passt(i, c)).length, c.name).toBeGreaterThanOrEqual(9);
      for (const gross of [false, true]) expect(PAKETE.filter((p) => !!p.gross === gross && passt(p, c)).length, c.name).toBeGreaterThanOrEqual(5);
      for (const id of [...empfehlungen(c), schuhtipp(c)]) expect(passt(itemNach(id), c), `${c.name}: ${id}`).toBe(true);
    }
  });

  it('melden Fehler verständlich', () => {
    const kaputt = { ...structuredClone(itemNach('isomatte')), id: 'Iso Matte', preis: 5, werte: { krit: 3 } };
    const text = teilPruefen(kaputt).join('\n');
    expect(text).toContain('Kleinbuchstaben');
    expect(text).toContain('Preis');
    expect(text).toContain('zu hoch');
    expect(wertzeilen({ angriff: 14, krit: 0.12, tempo: -0.05, eile: 0.35 })).toEqual(['+14 Angriffsschaden', '+12 % Chance auf kritische Treffer', '−5 % Lauftempo', '+35 Fähigkeitstempo']);
  });

  it('jeder Auslöser und jedes aktive Item läuft im Kampf ohne Fehler', () => {
    for (const c of ['aron', 'robin', 'test-schuetze', 'adi-hue', 'test-tank']) {
      const daten = championNach(c);
      const items = ITEMS.filter((i) => passt(i, daten)).map((i) => i.id);
      const augments = AUGMENTS.filter((a) => passt(a, daten)).map((a) => a.id);
      for (let i = 0; i * 6 < Math.max(items.length, augments.length); i++) {
        const s = Simulation.neu({
          startwert: i + 3, karte: 'herbsthof', idNachPlatz: true, ereignisse: { ring: true, pflanzen: true },
          belegung: [c, 'test-kaempfer', 'test-magier', 'test-tank-2'].map((champion, platz) => ({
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
    const c = championNach('test-kaempfer');
    const g = c.kampf.werte;
    const nackt = werteBerechnen(c, GRUNDAUSSTATTUNG);
    expect(nackt).toMatchObject({ ...g, eile: 0, krit: 0 });
    const voll = werteBerechnen(c, { ...GRUNDAUSSTATTUNG, items: ['doenermesser'], pakete: ['angriff', 'angriff'], augments: ['xxl'] });
    expect(voll.angriff).toBe(g.angriff + werte('doenermesser').angriff! + 2 * paketNach('angriff').werte.angriff!);
    expect(voll.lebensraub).toBeCloseTo(werte('doenermesser').lebensraub!);
    expect(voll.leben).toBe(Math.round(g.leben * 1.22));
    expect(voll.reichweite).toBeCloseTo(g.reichweite + 0.5);
    const hoch = werteBerechnen(c, { ...GRUNDAUSSTATTUNG, stufe: 6 });
    expect(hoch.leben).toBeGreaterThan(g.leben * 1.2);
    expect(hoch.angriff).toBeGreaterThan(g.angriff);
  });

  it('Nahkämpfer bleiben auch mit den längsten Armen Nahkämpfer', () => {
    for (const c of CHAMPIONS.filter((x) => x.kampf.werte.reichweite < FERNKAMPF_AB)) {
      const lang = werteBerechnen(c, { ...GRUNDAUSSTATTUNG, augments: ['xxl+3'] }).reichweite;
      expect(lang, c.id).toBeGreaterThan(c.kampf.werte.reichweite + 0.7);
      expect(lang, c.id).toBeLessThan(FERNKAMPF_AB);
    }
  });

  it('Mana-Boni bekommt nur, wer Mana hat', () => {
    const mit = (id: string) => werteBerechnen(championNach(id), { ...GRUNDAUSSTATTUNG, items: ['thermoskanne'] }).mana - championNach(id).kampf.werte.mana;
    expect([mit('aron'), mit('adi-hue'), mit('robin')]).toEqual([120, 0, 0]);
  });

  it('Fähigkeitstempo verkürzt Abklingzeiten, bei der Ultimate zählt beides', () => {
    const e = ich(buehne('test-schuetze', { items: ['stoppuhr'] }, []));
    expect(wartezeit(e, 'q')).toBeCloseTo(championNach('test-schuetze').kampf.faehigkeiten.q.abklingzeit / (1 + werte('stoppuhr').eile!));
    expect(wartezeit(e, 'r')).toBeCloseTo(championNach('test-schuetze').kampf.faehigkeiten.r.abklingzeit / (1 + werte('stoppuhr').eile! + werte('stoppuhr').ultimateEile!));
    expect(wartezeit(e, 'f')).toBe(40);
  });
});

describe('Items', () => {
  it('Lebensraub heilt um einen Teil des Schadens', () => {
    const s = buehne('test-kaempfer', { items: ['doenermesser'] }, [['test-tank', 1.5, 0]]);
    ich(s).leben = 500;
    haue(s, 0.5);
    const { schaden } = ich(s).statistik;
    expect(schaden).toBeGreaterThan(20);
    expect(ich(s).leben).toBeCloseTo(500 + schaden * werte('doenermesser').lebensraub!, 3);
  });

  it('kritische Treffer machen 60 Prozent mehr Schaden und kommen so oft wie versprochen', () => {
    const s = buehne('test-schuetze', { items: ['kronkorken', 'dartpfeile'], pakete: [] }, [['test-tank', 4, 0]]);
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e6;
    ich(s).werte.krit = 0.4;
    const treffer = haue(s, 200).filter((e) => e.art === 'angriffTrifft' && !e.verstaerkt);
    const kritisch = treffer.filter((e) => e.art === 'angriffTrifft' && e.kritisch).length;
    expect(kritisch / treffer.length).toBeGreaterThan(0.3);
    expect(kritisch / treffer.length).toBeLessThan(0.5);
  });

  it('Durchdringung lässt einen Teil der Rüstung weg', () => {
    const schaden = (items: string[]) => {
      const s = buehne('test-kaempfer', { items }, [['test-tank', 1.5, 0]]);
      ich(s).werte.angriff = 100;
      haue(s, 0.5);
      return ich(s).statistik.schaden;
    };
    const r = championNach('test-tank').kampf.werte.ruestung;
    expect(schaden([])).toBeCloseTo((100 * 100) / (100 + r), 3);
    expect(schaden(['brecheisen'])).toBeCloseTo((100 * 100) / (100 + r * (1 - werte('brecheisen').durchschlag!)), 3);
  });

  it('Grillzange trifft beim vierten Angriff auch Nachbarn', () => {
    const s = buehne('test-kaempfer', { items: ['grillzange'] }, [['test-tank', 1.5, 0], ['test-tank-2', 2.5, 1]]);
    haue(s, 3.3);
    expect(s.einheit(3)!.leben).toBe(s.einheit(3)!.werte.leben);
    haue(s, 1.6);
    expect(s.einheit(3)!.leben).toBeLessThan(s.einheit(3)!.werte.leben);
  });

  it('Klohäuschen macht unverwundbar, aber handlungsunfähig', () => {
    const s = buehne('aron', { items: ['klohaeuschen'] }, [['test-kaempfer', 1.5, 0]]);
    druecke(s, '1', 0, 0);
    ich(s).passiv.bis = 1e9; // Sonst heilt er sich in seiner Pause
    expect(hat(ich(s), 'unverwundbar') && hat(ich(s), 'betaeubt')).toBe(true);
    weiter(s, 1.7, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(ich(s).leben).toBe(ich(s).werte.leben);
    weiter(s, 1.5);
    expect(ich(s).leben).toBeLessThan(ich(s).werte.leben);
    // Und gleich noch einmal geht nicht
    expect(druecke(s, '1', 0, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'abklingzeit')).toBe(true);
  });

  it('Abschleppseil zieht den Gegner heran, leere Plätze tun nichts', () => {
    const s = buehne('test-tank', { items: ['isomatte', 'abschleppseil'] }, [['test-schuetze', 6, 0]]);
    expect(druecke(s, '1', 6, 0).some((e) => e.art === 'faehigkeitWirkt')).toBe(false);
    druecke(s, '2', 6, 0, 1.2);
    expect(s.einheit(2)!.x).toBeLessThan(2.5);
  });

  it('Verbandskasten heilt auch den Partner', () => {
    const s = buehne('test-tank', { items: ['verbandskasten'] }, [], ['test-schuetze', 3, 0]);
    for (const e of s.stand.einheiten) e.leben = 300;
    druecke(s, '1', 0, 0);
    for (const e of s.stand.einheiten) expect(e.leben).toBeCloseTo(300 + 90 + e.werte.leben * 0.08, 1);
  });

  it('Würfelbecher, Nudelholz und Springseil wirken nur bei kritischen Treffern', () => {
    const nach = (item: string, krit: number) => {
      const s = buehne('test-kaempfer', { items: [item] }, [['test-tank', 1.5, 0]]);
      Object.assign(ich(s).werte, { krit, lebensraub: 0 });
      ich(s).leben = 300;
      ich(s).bereitAb.q = s.stand.takt + 6000;
      const treffer = haue(s, 0.6).filter((e) => e.art === 'angriffTrifft').length;
      expect(treffer).toBe(1);
      return { rest: ich(s).bereitAb.q - s.stand.takt, leben: ich(s).leben, schneller: hat(ich(s), 'schneller') };
    };
    expect(nach('wuerfelbecher', 1).rest / nach('wuerfelbecher', 0).rest).toBeCloseTo(0.9, 2);
    expect(nach('nudelholz', 0).leben).toBe(300);
    expect(nach('nudelholz', 1).leben).toBeGreaterThan(300);
    expect([nach('springseil', 0).schneller, nach('springseil', 1).schneller]).toEqual([false, true]);
  });

  it('Kleeblatt erhöht mit jedem Angriff die Chance auf kritische Treffer und verliert sie wieder', () => {
    const s = buehne('test-schuetze', { items: ['kleeblatt'] }, [['test-tank', 4, 0]]);
    const krit = itemNach('kleeblatt').werte!.krit!;
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e6;
    expect(ich(s).werte.krit).toBeCloseTo(krit);
    haue(s, 12);
    expect(ich(s).werte.krit).toBeCloseTo(krit + 5 * 0.04);
    // Betäubt, damit er nicht von selbst weiterschlägt
    ich(s).zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 60 * 60, staerke: 0, von: 2 });
    weiter(s, 5);
    expect(ich(s).werte.krit).toBeCloseTo(krit);
  });

  it('mit Klaffenden Wunden heilt alles 40 Prozent weniger', () => {
    const s = buehne('test-schuetze', { items: ['salzstreuer'] }, [['test-tank', 4, 0]]);
    haue(s, 0.8);
    const g = s.einheit(2)!;
    expect(hat(g, 'wund')).toBe(true);
    g.leben = 500;
    heilen(s, null, g, 100);
    expect(g.leben).toBeCloseTo(560);
  });

  it('Glückskeks lässt auch Fähigkeiten kritisch treffen', () => {
    const kritisch = (items: string[]) => {
      const s = buehne('test-magier', { items }, [['test-tank', 4, 0]]);
      ich(s).werte.krit = 1;
      schadenZufuegen(s, ich(s), s.einheit(2)!, 100, 'magie');
      return s.ereignisse.some((e) => e.art === 'schaden' && e.kritisch);
    };
    expect([kritisch([]), kritisch(['glueckskeks'])]).toEqual([false, true]);
  });

  it('Rettungsring gibt den Schild nur einmal je Kampf', () => {
    const s = buehne('test-schuetze', { items: ['rettungsring'] }, [['test-kaempfer', 1.5, 0]]);
    ich(s).leben = ich(s).werte.leben * 0.36;
    weiter(s, 1.5, [{ art: 'angreifen', einheit: 2, ziel: 0 }]);
    expect(schild(ich(s))).toBeGreaterThan(50);
    weiter(s, 6);
    expect(ich(s).ausloeser['rettungsring-0'].n).toBe(1);
  });

  it('Bollerwagen gibt den Schild nur einmal je Kampf', () => {
    const s = buehne('test-tank', { items: ['bollerwagen'] }, [['test-kaempfer', 1.5, 0]]);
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
    const s = buehne('aron', { augments: ['unkaputtbar'] }, [['test-kaempfer', 1.5, 0]]);
    ich(s).passiv.bis = 1e9; // Sonst heilt er sich in seiner Pause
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
      const s = buehne('test-schuetze', { augments }, [['test-tank', 4, 0]]);
      haue(s, 0.8);
      return [ich(s).statistik.schaden, ich(s).werte.leben];
    };
    const [ohne, mit] = [schaden([]), schaden(['glaskanone'])];
    expect(mit[0] / ohne[0]).toBeCloseTo(1.4, 3);
    expect(mit[1] / ohne[1]).toBeCloseTo(0.8, 2);
  });

  it('Blutsbrüder heilt den Partner mit, aber nur in der Nähe', () => {
    for (const [weite, hilft] of [[3, true], [12, false]] as const) {
      const s = buehne('test-kaempfer', { augments: ['blutsbrueder'] }, [['test-tank', 1.5, 0]], ['test-schuetze', -weite, 0]);
      for (const e of s.stand.einheiten) if (e.team === 0) e.leben = 400;
      haue(s, 0.6);
      expect(s.einheit(1)!.leben > 400).toBe(hilft);
    }
  });

  it('Kurze Zündschnur und Vorglühen verstärken, Zechpreller macht schnell', () => {
    const s = buehne('test-magier', { augments: ['vorgluehen', 'zechpreller'] }, [['test-tank', 5, 0]]);
    weiter(s, 0.1);
    expect(staerke(ich(s), 'stark')).toBeCloseTo(0.12);
    druecke(s, 'q', 5, 0, 0.6);
    expect(staerke(ich(s), 'schneller')).toBeCloseTo(0.35);
  });

  it('Riesen sind leichter zu treffen als Zwerge', () => {
    const trifft = (augments: string[]) => {
      const s = buehne('test-kaempfer', { augments }, [['test-schuetze', 5, 0]]);
      // Der Bolzen fliegt knapp an der Figur vorbei
      weiter(s, 1, [{ art: 'faehigkeit', einheit: 2, taste: 'q', ziel: { x: -5, z: 1.86 } }]);
      return ich(s).leben < ich(s).werte.leben;
    };
    expect([trifft(['xxl']), trifft([]), trifft(['xxs'])]).toEqual([true, false, false]);
  });

  it('ersetzen den Zauber auf F', () => {
    expect(ich(buehne('aron', {}, [])).zauber).toEqual({ d: 'husch', f: 'fersengeld' });
    const s = buehne('aron', { augments: ['tuersteher'] }, [['test-kaempfer', 2, 0]]);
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
    const s = buehne('test-schuetze', { ultimateFrei: false }, [['test-tank', 5, 0]]);
    expect(druecke(s, 'r', 5, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'gesperrt')).toBe(true);
    const t = buehne('test-schuetze', { ultimateRest: 120 }, [['test-tank', 5, 0]]);
    expect(druecke(t, 'r', 5, 0).some((e) => e.art === 'abgelehnt' && e.grund === 'abklingzeit')).toBe(true);
    weiter(t, 2);
    expect(druecke(t, 'r', 5, 0).some((e) => e.art === 'faehigkeitBeginnt')).toBe(true);
  });
});

describe('Passive Wirkungen', () => {
  const heil = (s: Simulation, id: number) => weiter(s, 0.05).filter((x) => x.art === 'heilung' && x.ziel === id);

  it('Stapel wachsen mit Treffern und fallen nach einer Pause wieder ab', () => {
    const s = buehne('test-magier', { items: ['nagelpistole'] }, [['test-tank', 3, 0]]);
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e5;
    const vorher = ich(s).werte.angriffeProSekunde;
    haue(s, 7);
    expect(ich(s).stapel.nagelpistole.n).toBe(6);
    expect(ich(s).werte.angriffeProSekunde).toBeGreaterThan(vorher * 1.2);
    weiter(s, 4.5, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: -6 } }]);
    expect(ich(s).stapel.nagelpistole.n).toBe(0);
    expect(ich(s).werte.angriffeProSekunde).toBeCloseTo(vorher);
  });

  it('die Mastgans macht alle acht Sekunden dicker, das Leben kommt sofort dazu', () => {
    const s = buehne('test-kaempfer', { items: ['mastgans'], stapel: { mastgans: 2 } }, [['test-tank', 1.5, 0]]);
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e5;
    const { leben } = ich(s).werte;
    expect(leben).toBe(werteBerechnen(championNach('test-kaempfer'), { ...GRUNDAUSSTATTUNG, items: ['mastgans'] }).leben + 28);
    haue(s, 10);
    expect(ich(s).stapel.mastgans.n).toBe(4);
    expect(ich(s).werte.leben).toBe(leben + 28);
    expect(ich(s).leben).toBe(ich(s).werte.leben);
  });

  it('Wunden schwächen jede Heilung, die Wärmflasche stärkt sie', () => {
    const menge = (items: string[], wund: boolean) => {
      const s = buehne('test-kaempfer', { items }, [['test-tank', 9, 0]]);
      const e = ich(s);
      if (wund) e.zustaende.push({ art: 'wund', bis: 1e6, staerke: 0.4, von: 2 });
      e.leben = 100;
      heilen(s, null, e, 100);
      return e.leben - 100;
    };
    expect(menge([], false)).toBeCloseTo(100);
    expect(menge([], true)).toBeCloseTo(60);
    expect(menge(['waermflasche'], false)).toBeCloseTo(125);
    const s = buehne('test-kaempfer', { items: ['rostiger-nagel'] }, [['test-tank', 1.5, 0]]);
    haue(s, 1);
    expect(staerke(s.einheit(2)!, 'wund')).toBe(0.4);
  });

  it('wer brennt, verliert weiter Leben, und der Schaden zählt für den, der gezündelt hat', () => {
    const s = buehne('test-schuetze', { items: ['wunderkerze'] }, [['test-kaempfer', 4, 0]]);
    const g = s.einheit(2)!;
    druecke(s, 'q', 4, 0, 1);
    expect(hat(g, 'brennt')).toBe(true);
    const [leben, schaden] = [g.leben, ich(s).statistik.schaden];
    weiter(s, 1.5);
    expect(g.leben).toBeLessThan(leben - 10);
    expect(ich(s).statistik.schaden).toBeGreaterThan(schaden);
    weiter(s, 3);
    expect(hat(g, 'brennt')).toBe(false);
  });

  it('der Fleischklopfer zerlegt die Abwehr bis zu einem Viertel, davon hat jeder etwas', () => {
    const s = buehne('test-magier', { items: ['fleischklopfer'] }, [['test-tank', 3, 0]], ['test-schuetze', 0, 3]);
    const g = s.einheit(2)!;
    g.werte.leben = g.leben = 1e5;
    const treffer = () => { const vor = g.leben; schadenZufuegen(s, s.einheit(1)!, g, 1000, 'koerper'); return vor - g.leben; };
    const vorher = treffer();
    haue(s, 9);
    expect(staerke(g, 'zerlegt')).toBeCloseTo(0.25);
    expect(treffer()).toBeGreaterThan(vorher * 1.03);
  });

  it('der Blitzableiter lässt genau eine gegnerische Fähigkeit abprallen', () => {
    const s = buehne('test-kaempfer', { items: ['blitzableiter'] }, [['test-schuetze', 4, 0]]);
    weiter(s, 0.1);
    expect(hat(ich(s), 'abgeschirmt')).toBe(true);
    const zaubern = () => weiter(s, 1.2, [{ art: 'faehigkeit', einheit: 2, taste: 'q', ziel: { x: 0, z: 0 } }]);
    expect(zaubern().some((x) => x.art === 'abgeprallt')).toBe(true);
    expect(ich(s).leben).toBe(ich(s).werte.leben);
    s.einheit(2)!.bereitAb.q = 0;
    zaubern();
    expect(ich(s).leben).toBeLessThan(ich(s).werte.leben);
  });

  it('der Staubsauger macht aus zu viel Heilung einen Schild, aber nicht mehr als erlaubt', () => {
    const s = buehne('test-magier', { items: ['staubsauger'] }, [['test-tank', 3, 0]]);
    s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 1e5;
    haue(s, 3);
    expect(schild(ich(s))).toBeGreaterThan(0);
    heilen(s, null, ich(s), 5000);
    expect(schild(ich(s))).toBeCloseTo(ich(s).werte.leben * 0.15);
    expect(heil(s, 0)).toEqual([]);
  });

  it('mehr Schaden gibt es gegen dicke, gebremste oder fast volle Gegner und mit Tempo', () => {
    const macht = (items: string[], vorher: (s: Simulation) => void = () => {}) => {
      const s = buehne('test-kaempfer', { items }, [['test-tank', 1.5, 0]]);
      const g = s.einheit(2)!;
      vorher(s);
      Object.assign(ich(s).werte, { durchschlag: 0 });
      const vor = g.leben;
      schadenZufuegen(s, ich(s), g, 100, 'koerper');
      return vor - g.leben;
    };
    const dick = (s: Simulation) => { s.einheit(2)!.werte.leben = s.einheit(2)!.leben = 3500; };
    const lahm = (s: Simulation) => { s.einheit(2)!.zustaende.push({ art: 'verlangsamt', bis: 1e6, staerke: 0.2, von: 0 }); };
    const normal = macht([]);
    expect(macht(['vorschlaghammer'], dick) / normal).toBeCloseTo(1.18, 2);
    expect(macht(['bolzenschneider']) / normal).toBeCloseTo(1.16, 2);
    expect(macht(['mausefalle']) / normal).toBeCloseTo(1, 5);
    expect(macht(['mausefalle'], lahm) / normal).toBeCloseTo(1.2, 2);
    expect(macht(['rollschuhe']) / normal).toBeCloseTo(1.14, 2);
  });

  it('kritische Treffer, Riesenlupe, Schubkarre und Bibliotheksausweis rechnen richtig', () => {
    const w = (c: string, items: string[]) => werteBerechnen(championNach(c), { ...GRUNDAUSSTATTUNG, items });
    expect(w('test-schuetze', ['lupe']).macht).toBeCloseTo((championNach('test-schuetze').kampf.werte.macht + werte('lupe').macht!) * 1.2);
    const s = w('test-kaempfer', ['schubkarre']);
    expect(s.angriff).toBeCloseTo(championNach('test-kaempfer').kampf.werte.angriff + s.leben * 0.012);
    const b = w('test-schuetze', ['bibliotheksausweis']);
    expect(b.macht).toBeCloseTo(championNach('test-schuetze').kampf.werte.macht + werte('bibliotheksausweis').macht! + b.mana * 0.05);
    expect(w('test-magier', ['kreissaege']).kritSchaden).toBeCloseTo(werte('kreissaege').kritSchaden!);
  });

  it('Heilkraft macht Heilung und Schilde für den Partner größer, die eigenen nicht', () => {
    const heilung = (items: string[], ziel: number) => {
      const s = buehne('test-magier', { items }, [['test-tank', 5, 0]], ['test-schuetze', 0, 2]);
      const p = s.einheit(ziel)!;
      p.leben = 100;
      heilen(s, ich(s), p, 100);
      return p.leben - 100;
    };
    expect(heilung([], 1)).toBeCloseTo(100);
    expect(heilung(['birkenstock'], 1)).toBeCloseTo(120);
    expect(heilung(['birkenstock'], 0)).toBeCloseTo(100);
    const partnerschild = (items: string[]) => {
      const s = buehne('test-magier', { items }, [['test-tank', 5, 0]], ['test-schuetze', 0, 2]);
      druecke(s, '1', 0, 0, 0.5);
      return schild(s.einheit(1)!);
    };
    expect(partnerschild(['regenschirm', 'birkenstock']) / partnerschild(['regenschirm'])).toBeCloseTo(1.2);
  });

  it('neue Items für den Partner wirken: Walkie-Talkie, Picknickdecke, Freundschaftsband, Kofferradio, Taktiktafel', () => {
    const zuZweit = (item: string) => buehne('test-magier', { items: [item] }, [['test-tank', 5, 0]], ['test-schuetze', 0, 2]);
    let s = zuZweit('walkie-talkie');
    druecke(s, 'q', 5, 0, 0.6);
    expect(schild(s.einheit(1)!)).toBeGreaterThan(60);
    s = zuZweit('picknickdecke');
    for (const i of [0, 1]) s.einheit(i)!.leben = 500;
    weiter(s, 5);
    const [a, b] = [ich(s).leben, s.einheit(1)!.leben];
    expect(a).toBeGreaterThan(500);
    expect(b).toBeGreaterThan(a);
    // Ein echter Kampfbeginn: Der Partner steht beim Start in der Nähe
    const start = Simulation.neu({ startwert: 5, karte: 'herbsthof', belegung: [
      { platz: 0, champion: 'test-magier', steuerung: 'mensch', ausstattung: { items: ['freundschaftsband'] } },
      { platz: 1, champion: 'test-schuetze', steuerung: 'mensch' }, { platz: 2, champion: 'test-tank', steuerung: 'mensch' }, { platz: 3, champion: 'test-tank-2', steuerung: 'mensch' },
    ] });
    while (start.stand.kampf.phase !== 'laeuft') start.schritt([]);
    weiter(start, 0.5);
    expect(schild(start.einheit(1)!)).toBeGreaterThan(schild(start.einheit(0)!));
    expect(schild(start.einheit(0)!)).toBeGreaterThan(0);
    s = zuZweit('kofferradio');
    weiter(s, 1.5);
    expect(hat(s.einheit(1)!, 'angriffstempo') && !hat(ich(s), 'angriffstempo')).toBe(true);
    s = zuZweit('taktiktafel');
    for (let i = 0; i < 3; i++) { ich(s).bereitAb.q = 0; ich(s).mana = 999; druecke(s, 'q', 5, 0, 1.2); }
    expect(staerke(s.einheit(2)!, 'zerlegt')).toBeGreaterThan(0.07);
    expect(staerke(s.einheit(2)!, 'zerlegt')).toBeLessThanOrEqual(0.25);
  });

  it('das Tandem fährt nur zu zweit, die Fernbedienung verkürzt den Zauber auf F', () => {
    const s = buehne('test-kaempfer', { items: ['tandem', 'fernbedienung'] }, [['test-tank', 15, 0]], ['test-schuetze', 3, 0]);
    weiter(s, 0.5);
    expect(hat(ich(s), 'stark') && hat(s.einheit(1)!, 'stark')).toBe(true);
    s.einheit(1)!.x = -14;
    weiter(s, 3);
    expect(hat(ich(s), 'stark') || hat(s.einheit(1)!, 'stark')).toBe(false);
    expect(wartezeit(ich(s), 'f')).toBeCloseTo(40 / 1.6);
  });
});
