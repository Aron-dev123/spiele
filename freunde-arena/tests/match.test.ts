import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import { PAKETPREIS, UEBERRASCHUNGSPREIS, itemNach } from '../src/daten/items';
import { GESPERRT } from '../src/regeln/kampf';
import { AUGMENTRUNDEN, Match, TEAMLEBEN, ZEITEN, gastIn, goldIn, matchBelegung, verkaufswert, verlustIn } from '../src/regeln/match';

/** Alle acht Plätze am Computer, auf Wunsch einige beim Menschen. */
function neu(startwert = 1, menschen: number[] = []): Match {
  const belegung = matchBelegung(startwert, 'aron', 'robin').map((b) => ({ ...b, steuerung: menschen.includes(b.platz) ? 'mensch' as const : 'computer' as const }));
  return Match.neu({ startwert, karte: 'herbsthof', belegung });
}
const bis = (m: Match, fertig: () => boolean, hoechstens = 60 * 300) => {
  for (let i = 0; i < hoechstens && !fertig(); i++) m.schritt([]);
  expect(fertig()).toBe(true);
};
/** Beendet die laufenden Kämpfe sofort. Es gewinnt jeweils das genannte Team. */
const entscheiden = (m: Match, gewinnt: (a: number, b: number) => number) => {
  bis(m, () => m.stand.phase === 'kampf');
  bis(m, () => m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
  m.kaempfe.forEach((k, i) => {
    const [a, b] = m.stand.paarungen[i];
    const sieger = gewinnt(a, b);
    for (const e of k.stand.einheiten) if (e.team !== sieger) Object.assign(e, { gefallen: k.stand.takt, belebt: true, leben: 0 });
  });
  bis(m, () => m.stand.phase !== 'kampf');
};
const kleiner = (a: number, b: number) => Math.min(a, b);

describe('Belegung', () => {
  it('hat acht verschiedene Champions, den gewünschten Partner und in jedem Team zwei Klassen', () => {
    for (let i = 0; i < 200; i++) {
      const b = matchBelegung(i, 'adi-hue', i % 2 ? 'joel' : null);
      expect(new Set(b.map((x) => x.champion)).size).toBe(8);
      expect(b.map((x) => x.platz)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(b[0].champion).toBe('adi-hue');
      if (i % 2) expect(b[1].champion).toBe('joel');
      for (let t = 0; t < 4; t++) {
        const [x, y] = [b[t * 2], b[t * 2 + 1]].map((p) => championNach(p.champion).kampf.klasse);
        expect(x, `Startwert ${i}, Team ${t}`).not.toBe(y);
      }
    }
  });
});

describe('Runden', () => {
  it('kosten Teamleben wie abgemacht', () => {
    expect([1, 4, 5, 7, 8, 10, 11, 15].map(verlustIn)).toEqual([15, 15, 20, 20, 30, 30, 35, 35]);
    const m = neu();
    expect(m.stand.teams.map((t) => t.leben)).toEqual([100, 100, 100, 100]);
    entscheiden(m, kleiner);
    const { paarungen, teams } = m.stand;
    for (const [a, b] of paarungen) {
      expect(teams[Math.min(a, b)].leben).toBe(TEAMLEBEN);
      expect(teams[Math.max(a, b)].leben).toBe(85);
    }
  });

  it('lassen mit vier Teams jeden gegen jeden spielen, bevor sich etwas wiederholt', () => {
    for (let startwert = 1; startwert < 8; startwert++) {
      const m = neu(startwert);
      const gesehen: string[] = [];
      for (let r = 0; r < 6; r++) {
        // Abwechselnd gewinnen lassen, damit niemand ausscheidet
        entscheiden(m, (a, b) => ((a + b + r) % 2 ? a : b));
        for (const t of m.stand.teams) t.leben = 100;
        gesehen.push(...m.stand.paarungen.map((p) => p.join('-')));
      }
      expect(new Set(gesehen.slice(0, 6)).size).toBe(6);
      expect(new Set(gesehen.slice(6)).size).toBe(6);
    }
  });

  it('geben bei drei Teams reihum ein Freilos ohne Verlust und mit demselben Gold', () => {
    const m = neu(3);
    entscheiden(m, kleiner);
    m.stand.teams[2].leben = 5;
    // Team 2 verliert so lange, bis es draußen ist
    while (m.stand.teams[2].platzierung === null) {
      for (const t of [0, 1, 3]) m.stand.teams[t].leben = 100;
      entscheiden(m, (a, b) => (a === 2 ? b : a));
    }
    expect(m.stand.teams[2].platzierung).toBe(4);
    const frei: number[] = [];
    const paare: string[] = [];
    for (let i = 0; i < 6; i++) {
      bis(m, () => m.stand.phase === 'vorbereitung');
      expect(m.stand.paarungen).toHaveLength(1);
      frei.push(m.stand.freilos!);
      paare.push(m.stand.paarungen[0].join('-'));
      for (const t of [0, 1, 3]) m.stand.teams[t].leben = 100;
      entscheiden(m, kleiner);
      expect(m.stand.teams[frei[i]].leben).toBe(100);
    }
    expect(new Set(frei.slice(0, 3)).size).toBe(3);
    expect(new Set(frei.slice(3)).size).toBe(3);
    expect(new Set(paare.slice(0, 3)).size).toBe(3);
  });

  it('sortieren zwei gleichzeitig ausgeschiedene Teams nach übrigem Leben', () => {
    const m = neu(4);
    bis(m, () => m.stand.phase === 'kampf');
    const verlierer = m.stand.paarungen.map(([a, b]) => Math.max(a, b));
    m.stand.teams[verlierer[0]].leben = 3;
    m.stand.teams[verlierer[1]].leben = 10;
    entscheiden(m, kleiner);
    expect(m.stand.teams[verlierer[0]]).toMatchObject({ platzierung: 4, leben: 0, ausIn: 1 });
    expect(m.stand.teams[verlierer[1]]).toMatchObject({ platzierung: 3, leben: 0 });
    entscheiden(m, kleiner);
    expect(m.stand.phase).toBe('ergebnis');
    m.stand.teams.forEach((t) => (t.leben = t.leben && 5));
    entscheiden(m, kleiner);
    expect(m.stand.phase).toBe('ende');
    expect(m.stand.teams.map((t) => t.platzierung).sort()).toEqual([1, 2, 3, 4]);
  });

  it('laden Leben und Fähigkeiten neu, die Ultimate läuft aber weiter', () => {
    const m = neu(5, [0]);
    for (let r = 1; r <= 2; r++) {
      bis(m, () => m.stand.phase === 'kampf');
      expect(m.kaempfe[m.kampfVon(0)!].einheit(0)!.bereitAb.r).toBe(GESPERRT);
      entscheiden(m, kleiner);
    }
    bis(m, () => m.stand.phase === 'kampf');
    const e = () => m.kaempfe[m.kampfVon(0)!].einheit(0)!;
    expect(m.stand.runde).toBe(3);
    expect(e().bereitAb.r).toBeLessThan(GESPERRT);
    e().bereitAb.r = 60 * 100;
    e().bereitAb.q = 60 * 100;
    e().leben = 50;
    const ab = m.stand.takt + 60 * 100;
    entscheiden(m, kleiner);
    bis(m, () => m.stand.phase === 'kampf');
    expect(e().leben).toBe(e().werte.leben);
    expect(e().bereitAb.q).toBe(0);
    expect(Math.abs(m.stand.takt + e().bereitAb.r - ab)).toBeLessThan(5);
    expect(e().stufe).toBe(4);
  });

  it('Husch fehlt nach dem Benutzen eine volle Runde', () => {
    const m = neu(6, [0]);
    const e = () => m.kaempfe[m.kampfVon(0)!].einheit(0)!;
    const bereit: boolean[] = [];
    for (let r = 1; r <= 4; r++) {
      for (const t of m.stand.teams) t.leben = 100;
      bis(m, () => m.stand.phase === 'kampf');
      bis(m, () => m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
      bereit.push(e().bereitAb.d < GESPERRT);
      if (r === 1) m.schritt([{ art: 'faehigkeit', einheit: 0, taste: 'd', ziel: { x: 0, z: 0 } }]);
      entscheiden(m, kleiner);
    }
    expect(bereit).toEqual([true, false, true, true]);
  });

  it('kündigen die beiden Gaststars im Wechsel an', () => {
    const m = neu(7);
    expect(new Set(m.stand.gaeste).size).toBe(2);
    const [a, b] = m.stand.gaeste;
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 11].map((r) => gastIn(m.stand, r))).toEqual([null, null, a, null, b, null, a, null, b, a]);
  });
});

describe('Einkaufen', () => {
  const s0 = (m: Match) => m.spieler(0);
  /** Augment gewählt, Shop offen. */
  const imShop = (startwert = 1) => {
    const m = neu(startwert, [0]);
    m.schritt([{ art: 'augmentWaehlen', platz: 0, wahl: 0 }]);
    Object.assign(s0(m), { gold: 5000, items: [], augments: [], kaeufe: [] });
    return m;
  };

  it('beginnt für alle mit gleich viel Gold, gleicher Seltenheit und drei Angeboten', () => {
    const m = neu(2, [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(m.stand.spieler.map((s) => s.gold))).toEqual(new Set([goldIn(1)]));
    expect(new Set(m.stand.spieler.map((s) => s.angebot!.seltenheit)).size).toBe(1);
    for (const s of m.stand.spieler) expect(new Set(s.angebot!.ids).size).toBe(3);
  });

  it('nimmt Gold, gibt beim Verkaufen 70 Prozent zurück und nimmt Käufe zurück', () => {
    const m = imShop();
    m.schritt([{ art: 'kaufen', platz: 0, item: 'mikrofon' }]);
    expect(s0(m)).toMatchObject({ gold: 3750, items: ['mikrofon'] });
    m.schritt([{ art: 'verkaufen', platz: 0, fach: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 3750 + 880, items: [] });
    expect(verkaufswert('mikrofon')).toBe(880);
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 3750, items: ['mikrofon'] });
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }, { art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 5000, items: [], kaeufe: [] });
  });

  it('lehnt zu teure, doppelte und siebte Items ab', () => {
    const m = imShop();
    const grund = (item: string) => m.schritt([{ art: 'kaufen', platz: 0, item }]).match.find((e) => e.art === 'kaufAbgelehnt');
    s0(m).gold = 100;
    expect(grund('mikrofon')).toMatchObject({ grund: 'gold' });
    s0(m).gold = 50000;
    for (const i of ['mikrofon', 'lavalampe', 'isomatte', 'turnschuhe', 'stoppuhr']) expect(grund(i)).toBeUndefined();
    expect(grund('mikrofon')).toMatchObject({ grund: 'doppelt' });
    expect(grund('verstaerker')).toBeUndefined();
    expect(grund('laserpointer')).toMatchObject({ grund: 'voll' });
    // Prismatische Items gibt es nicht einzeln, und Unfug wird verworfen
    s0(m).items = [];
    m.schritt([{ art: 'kaufen', platz: 0, item: 'discokugel' }, { art: 'kaufen', platz: 0, item: 'quatsch' }, { art: 'verkaufen', platz: 0, fach: 9 }]);
    expect(s0(m).items).toEqual([]);
  });

  it('Zurücknehmen erlaubt kein neues Würfeln bei Zufallskäufen', () => {
    const m = imShop();
    s0(m).gold = 20000;
    const ziehen = () => {
      m.schritt([{ art: 'ueberraschung', platz: 0 }, { art: 'paket', platz: 0 }]);
      return [...s0(m).items, ...s0(m).pakete];
    };
    const erstes = ziehen();
    expect(itemNach(erstes[0]).gruppe).toBe('prismatisch');
    expect(s0(m).gold).toBe(20000 - UEBERRASCHUNGSPREIS - PAKETPREIS);
    for (let i = 0; i < 5; i++) {
      m.schritt([{ art: 'zuruecknehmen', platz: 0 }, { art: 'zuruecknehmen', platz: 0 }]);
      expect(s0(m).items).toEqual([]);
      expect(ziehen()).toEqual(erstes);
    }
  });

  it('ist im Kampf geschlossen, Käufe lassen sich danach nicht mehr zurücknehmen', () => {
    const m = imShop();
    m.schritt([{ art: 'kaufen', platz: 0, item: 'mikrofon' }]);
    bis(m, () => m.stand.phase === 'kampf');
    m.schritt([{ art: 'kaufen', platz: 0, item: 'lavalampe' }, { art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m).items).toEqual(['mikrofon']);
    expect(m.kaempfe[m.kampfVon(0)!].einheit(0)!.items).toEqual(['mikrofon']);
    entscheiden(m, kleiner);
    bis(m, () => m.stand.phase === 'vorbereitung');
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m).items).toEqual(['mikrofon']);
  });

  it('gibt Augments erst frei, einmal neu gewürfelt, und wählt sonst selbst', () => {
    const m = neu(9, [0]);
    const vorher = s0(m).angebot!.ids;
    // Vor der Wahl bleibt der Shop zu, und fertig ist man auch nicht
    m.schritt([{ art: 'kaufen', platz: 0, item: 'isomatte' }, { art: 'bereit', platz: 0 }]);
    expect(s0(m)).toMatchObject({ items: [], bereit: false });
    m.schritt([{ art: 'neuWuerfeln', platz: 0 }]);
    const nachher = s0(m).angebot!.ids;
    expect(nachher.some((id) => vorher.includes(id))).toBe(false);
    m.schritt([{ art: 'neuWuerfeln', platz: 0 }]);
    expect(s0(m).angebot!.ids).toEqual(nachher);
    bis(m, () => m.stand.phase === 'kampf');
    expect(s0(m).augments).toEqual([nachher[0]]);
  });

  it('endet früher, wenn alle bereit sind', () => {
    const m = neu(10, [0]);
    m.schritt([{ art: 'augmentWaehlen', platz: 0, wahl: 1 }, { art: 'bereit', platz: 0 }]);
    bis(m, () => m.stand.phase === 'kampf');
    expect(m.stand.takt).toBeLessThan(60 * ZEITEN.erste * 0.6);
  });

  it('Schatzkiste, Goldesel und Sparfuchs halten, was sie versprechen', () => {
    const waehlen = (id: string) => {
      const m = neu(11, [0]);
      s0(m).angebot = { seltenheit: 'prismatisch', ids: [id], gewuerfelt: false };
      m.schritt([{ art: 'augmentWaehlen', platz: 0, wahl: 0 }]);
      return m;
    };
    expect(itemNach(s0(waehlen('schatzkiste')).items[0]).gruppe).toBe('prismatisch');
    const esel = waehlen('goldesel');
    expect(s0(esel).gold).toBe(goldIn(1) + 600);
    entscheiden(esel, kleiner);
    bis(esel, () => esel.stand.phase === 'vorbereitung');
    expect(s0(esel).gold).toBe(goldIn(1) + 600 + goldIn(2) + 350);
    const fuchs = waehlen('sparfuchs');
    s0(fuchs).gold = 1130;
    fuchs.schritt([{ art: 'kaufen', platz: 0, item: 'mikrofon' }]);
    expect(s0(fuchs)).toMatchObject({ gold: 0, items: ['mikrofon'] });
  });
});

describe('Ganzes Match', () => {
  // Jedes Match als eigener Test: vier am Stück dauern auf einem beschäftigten Rechner zu lange
  it.each([20, 21, 22, 23])('läuft mit Computern bis zu einem Sieger und bleibt dabei in den Regeln (Startwert %i)', (startwert) => {
    const m = neu(startwert);
    while (m.stand.phase !== 'ende' && m.stand.takt < 60 * 3600) {
      m.schritt([]);
      if (m.stand.takt % 97) continue;
      for (const s of m.stand.spieler) {
        expect(s.gold).toBeGreaterThanOrEqual(0);
        expect(s.items.length).toBeLessThanOrEqual(6);
        expect(new Set(s.items).size).toBe(s.items.length);
      }
    }
    expect(m.stand.teams.map((t) => t.platzierung).sort()).toEqual([1, 2, 3, 4]);
    expect(m.stand.runde).toBeGreaterThanOrEqual(8);
    expect(m.stand.runde).toBeLessThanOrEqual(16);
    const sieger = m.stand.teams.find((t) => t.platzierung === 1)!;
    for (const s of m.stand.spieler.filter((x) => x.team === sieger.nr)) {
      expect(s.augments).toHaveLength(AUGMENTRUNDEN.filter((r) => r <= m.stand.runde).length);
      expect(s.items.length).toBeGreaterThanOrEqual(5);
      expect(s.statistik.schaden).toBeGreaterThan(1000);
    }
  });

  it('ist wiederholbar und läuft nach dem Speichern genauso weiter, in jeder Phase', () => {
    const m = neu(30);
    const n = neu(30);
    for (let i = 0; i < 9000; i++) m.schritt([]);
    let kopie = n;
    for (let i = 0; i < 9000; i++) {
      if (i % 1300 === 0) kopie = Match.laden(kopie.speichern());
      kopie.schritt([]);
    }
    expect(kopie.speichern()).toBe(m.speichern());
  });

  it('erlaubt den Wechsel zwischen Mensch und Computer in jeder Phase', () => {
    const m = neu(31, [0]);
    m.steuerungSetzen(0, 'computer');
    bis(m, () => m.stand.phase === 'kampf');
    expect(m.spieler(0).items.length).toBeGreaterThan(0);
    bis(m, () => m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
    m.steuerungSetzen(0, 'mensch');
    const e = m.kaempfe[m.kampfVon(0)!].einheit(0)!;
    m.schritt([{ art: 'stopp', einheit: 0 }]);
    const ort = [e.x, e.z];
    for (let i = 0; i < 40; i++) m.schritt([]);
    expect([e.x, e.z]).toEqual(ort);
    m.steuerungSetzen(0, 'computer');
    for (let i = 0; i < 40; i++) m.schritt([]);
    expect([e.x, e.z]).not.toEqual(ort);
  });
});
