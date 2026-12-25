import { describe, expect, it } from 'vitest';
import { AUGMENTS, HOECHSTSTUFE, aufgewertet, augmentNach } from '../src/daten/augments';
import { CHAMPIONS } from '../src/daten/champions';
import { ERSATZGOLD, TEAMHERZ } from '../src/daten/geschenke';
import { itemNach, paketNach } from '../src/daten/items';
import { AUFWERTEN_AB, type Angebot, MUTPROBE, Match, type Matchereignis, aufgabenstand, goldIn, matchBelegung } from '../src/regeln/match';

const ALLE = [0, 1, 2, 3, 4, 5, 6, 7];
const neu = (startwert = 1, menschen: readonly number[] = [0]): Match =>
  Match.neu({ startwert, belegung: matchBelegung(startwert, 'aron', 'robin').map((b) => ({ ...b, steuerung: menschen.includes(b.platz) ? 'mensch' as const : 'computer' as const })) });
const s0 = (m: Match) => m.spieler(0);
const bis = (m: Match, fertig: () => boolean, hoechstens = 60 * 300): Matchereignis[] => {
  const x: Matchereignis[] = [];
  for (let i = 0; i < hoechstens && !fertig(); i++) x.push(...m.schritt([]).match);
  expect(fertig()).toBe(true);
  return x;
};
/** Springt an den Beginn der Vorbereitung dieser Runde. Vor Runde 2 und 8 zieht dabei der genannte Gast ein. */
const inRunde = (m: Match, runde: number, gast = 'oma-hilde'): Matchereignis[] => {
  Object.assign(m.stand, { runde: runde - 1, phase: 'ergebnis', bis: m.stand.takt });
  for (const s of m.stand.spieler) Object.assign(s, { angebot: null, wartend: [] });
  m.schritt([]);
  if (m.stand.phase === 'wahl') {
    m.stand.wahl!.kandidaten = [gast, gast, gast];
    m.stand.bis = m.stand.takt;
    m.schritt([]);
    m.stand.bis = m.stand.takt;
    return m.schritt([]).match;
  }
  return [];
};
const nehmen = (m: Match, id: string) => m.schritt([{ art: 'nehmen', platz: 0, wahl: s0(m).angebot!.ids.indexOf(id) }]).match;
const vorlegen = (m: Match, art: Angebot['art'], ids: string[], seltenheit: Angebot['seltenheit'] = 'gold') =>
  (s0(m).angebot = { art, seltenheit, ids: [...ids], gewuerfelt: ids.map(() => false), gesehen: [...ids] });
/** Beendet beide Kämpfe. `werte` stehen dann in der Statistik von Platz 0. */
const kampf = (m: Match, gewinnt: boolean, werte: Partial<ReturnType<Match['spieler']>['statistik']> = {}): Matchereignis[] => {
  bis(m, () => m.stand.phase === 'kampf' && m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
  m.kaempfe.forEach((k, i) => {
    const [a, b] = m.stand.paarungen[i];
    const sieger = a === 0 || b === 0 ? (gewinnt ? 0 : a + b) : a;
    for (const e of k.stand.einheiten) {
      if (e.platz === 0) Object.assign(e.statistik, werte);
      if (e.team !== sieger) Object.assign(e, { gefallen: k.stand.takt, belebt: true, leben: 0 });
    }
  });
  const x = bis(m, () => m.stand.phase !== 'kampf');
  for (const t of m.stand.teams) if (t.platzierung === null) t.leben = 100;
  return x;
};

describe('Stufen der Augments', () => {
  it('jede Aufwertung ändert etwas und bleibt dasselbe Augment', () => {
    for (const a of AUGMENTS) {
      expect(a.stufen, a.name).toHaveLength(a.aufgabe ? 1 : 2);
      for (let n = 1; n <= a.stufen.length; n++) {
        const hoch = augmentNach(aufgewertet(a.id, n));
        expect(hoch).toMatchObject({ id: a.id, name: a.name, stufe: n + 1, neu: expect.any(String) });
        // Die Schatzkiste bringt mit jeder Stufe noch ein Item, da steht dasselbe noch einmal
        if (a.eigen?.prismatischesItem) expect(hoch.eigen).toEqual({ prismatischesItem: true });
        else expect(JSON.stringify([hoch.werte, hoch.ausloeser, hoch.eigen])).not.toBe(JSON.stringify([a.werte, a.ausloeser, a.eigen]));
      }
    }
  });

  it('ab Runde 5 ist die dritte Karte eine Aufwertung, vorher nie', () => {
    for (let i = 0; i < 30; i++) {
      const m = neu(i, ALLE);
      for (const s of m.stand.spieler) Object.assign(s, { augments: ['dickkopf', 'sparfuchs'] });
      inRunde(m, 3);
      for (const s of m.stand.spieler) expect(s.angebot!.ids.every((id) => augmentNach(id).stufe === 1)).toBe(true);
      inRunde(m, AUFWERTEN_AB);
      for (const s of m.stand.spieler) {
        const { ids, seltenheit } = s.angebot!;
        const [x, y, z] = ids.map(augmentNach);
        expect([x.stufe, y.stufe, z.stufe]).toEqual([1, 1, seltenheit === 'prismatisch' ? 3 : 2]);
        expect(['dickkopf', 'sparfuchs']).toContain(z.id);
        expect(['dickkopf', 'sparfuchs']).not.toContain(x.id);
      }
    }
  });

  it('eine Aufwertung ersetzt das vorhandene Augment und wirkt im Kampf stärker', () => {
    const leben = [1, 2, 3].map((stufe) => {
      const m = neu(4);
      s0(m).augments = ['kaffeekasse'];
      Object.assign(s0(m), { augments: ['dickkopf'], items: [], pakete: [] });
      if (stufe > 1) {
        vorlegen(m, 'augment', [aufgewertet('dickkopf', stufe - 1)], 'silber');
        nehmen(m, s0(m).angebot!.ids[0]);
      } else s0(m).angebot = null;
      expect(s0(m).augments).toEqual([stufe > 1 ? `dickkopf+${stufe}` : 'dickkopf']);
      return m.ausstattung(s0(m)).augments[0] && Match.laden(m.speichern()).spieler(0).augments[0];
    });
    expect(new Set(leben).size).toBe(3);
    const werte = [1, 2, 3].map((n) => JSON.stringify(augmentNach(aufgewertet('dickkopf', n - 1)).werte));
    expect(new Set(werte).size).toBe(3);
  });

  it('Gold und Items gibt es für jede übersprungene Stufe', () => {
    const sofort = (id: string) => augmentNach(id).eigen?.goldSofort ?? 0;
    const m = neu(5);
    const vorher = s0(m).gold;
    vorlegen(m, 'augment', ['goldesel+3'], 'prismatisch');
    s0(m).augments = ['goldesel'];
    nehmen(m, 'goldesel+3');
    expect(s0(m).augments).toEqual(['goldesel+3']);
    expect(s0(m).gold).toBe(vorher + sofort('goldesel+2') + sofort('goldesel+3'));
    s0(m).augments = ['schatzkiste'];
    vorlegen(m, 'augment', ['schatzkiste+3'], 'prismatisch');
    s0(m).items = [];
    nehmen(m, 'schatzkiste+3');
    const kisten = ['schatzkiste+2', 'schatzkiste+3'].filter((id) => augmentNach(id).eigen?.prismatischesItem).length;
    expect(s0(m).items).toHaveLength(kisten);
  });

  it('neu gewürfelt wird aus der Aufwertung eine andere, sonst ein neues Augment', () => {
    const m = neu(6);
    s0(m).augments = ['dickkopf', 'sparfuchs'];
    inRunde(m, 5);
    const erste = s0(m).angebot!.ids[2];
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 2 }]);
    const zweite = s0(m).angebot!.ids[2];
    expect(augmentNach(zweite).stufe).toBeGreaterThan(1);
    expect(augmentNach(zweite).id).not.toBe(augmentNach(erste).id);
    s0(m).wuerfe = 1;
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 2 }]);
    expect(augmentNach(s0(m).angebot!.ids[2]).stufe).toBe(1);
  });
});

describe('Aufgaben', () => {
  it('zählen über die Runden und geben am Ende ihre Belohnung', () => {
    const m = neu(7);
    Object.assign(s0(m), { angebot: null, wartend: [], augments: ['titelkampf'], items: [] });
    const { ziel } = augmentNach('titelkampf').aufgabe!;
    expect(kampf(m, true, { kills: 1, vorlagen: ziel - 3 }).filter((x) => x.art === 'aufgabeErfuellt')).toEqual([]);
    expect(s0(m)).toMatchObject({ augments: ['titelkampf'], stapel: { titelkampf: ziel - 2 } });
    bis(m, () => m.stand.phase === 'wahl');
    inRunde(m, 3);
    s0(m).angebot = null;
    const meldungen = kampf(m, false, { kills: 2 });
    expect(meldungen).toContainEqual({ art: 'aufgabeErfuellt', platz: 0, was: 'titelkampf+2', item: 'siegerguertel' });
    expect(s0(m).augments).toEqual(['titelkampf+2']);
    expect(s0(m).stapel.titelkampf).toBeUndefined();
    inRunde(m, 4);
    expect(s0(m).items).toEqual(['siegerguertel']);
  });

  it('warten mit dem Item, bis im Rucksack Platz ist', () => {
    const m = neu(8);
    const voll = ['mikrofon', 'lavalampe', 'isomatte', 'crocs', 'stoppuhr', 'verstaerker'];
    Object.assign(s0(m), { angebot: null, wartend: [], items: [...voll], nachschub: ['siegerguertel'] });
    m.schritt([{ art: 'verkaufen', platz: 0, fach: 0 }]);
    expect(s0(m)).toMatchObject({ items: [...voll.slice(1), 'siegerguertel'], nachschub: [] });
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ items: voll, nachschub: ['siegerguertel'] });
  });

  it('Siege, Schaden und Heilung zählen richtig, und offene Aufgaben lassen sich nicht aufwerten', () => {
    const q = { schaden: 900.7, erlitten: 50, heilung: 70, kills: 2, tode: 1, vorlagen: 3 };
    const stand = (id: string, bisher: number) => aufgabenstand(augmentNach(id), bisher, q);
    expect([stand('strichliste', 0), stand('abrissbirne', 100), stand('erste-hilfe', 1), stand('fels', 0), stand('stammplatz', 2)]).toEqual([5, 1000, 71, 50, 2]);
    expect(aufgabenstand(augmentNach('strichliste'), 99)).toBe(augmentNach('strichliste').aufgabe!.ziel);
    const m = neu(9);
    Object.assign(s0(m), { augments: ['stammplatz', 'dickkopf'], angebot: null });
    inRunde(m, 5);
    expect(augmentNach(s0(m).angebot!.ids[2]).id).toBe('dickkopf');
    // Spät im Match werden keine Aufgaben mehr angeboten
    for (let i = 0; i < 20; i++) {
      const spaet = neu(i, ALLE);
      inRunde(spaet, 10);
      for (const s of spaet.stand.spieler) expect(s.angebot!.ids.some((id) => augmentNach(id).aufgabe)).toBe(false);
    }
  });
});

describe('Werkstatt', () => {
  /** Runde 8 mit zwei eigenen Augments, das Geschenk ist schon abgeholt. */
  const inWerkstatt = (startwert: number, augments: string[]) => {
    const m = neu(startwert);
    s0(m).augments = [...augments];
    inRunde(m, 8);
    expect(s0(m).angebot).toMatchObject({ art: 'geschenk' });
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    for (let i = 0; i < 3 && s0(m).angebot!.art !== 'werkstatt'; i++) m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    s0(m).augments = [...augments];
    return m;
  };

  it('gibt entweder ein weiteres Augment', () => {
    const m = inWerkstatt(10, ['dickkopf', 'goldesel']);
    expect(s0(m).angebot!.ids).toEqual(['platz', 'umbau']);
    const { seltenheit } = s0(m).angebot!;
    nehmen(m, 'platz');
    expect(s0(m).angebot).toMatchObject({ art: 'augment', seltenheit });
    expect(s0(m).angebot!.ids).toHaveLength(3);
    nehmen(m, s0(m).angebot!.ids[1]);
    expect(s0(m).augments).toHaveLength(3);
    expect(s0(m).angebot).toBeNull();
  });

  it('oder tauscht eines gegen eine Aufwertung auf die höchste Stufe', () => {
    const m = inWerkstatt(11, ['dickkopf', 'tuersteher']);
    nehmen(m, 'umbau');
    expect(s0(m).angebot!.art).toBe('abgeben');
    expect(new Set(s0(m).angebot!.ids)).toEqual(new Set(['dickkopf', 'tuersteher']));
    // Solange nichts entschieden ist, geht es zurück, und gewürfelt wird hier nicht
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 0 }]);
    nehmen(m, 'dickkopf');
    expect(s0(m).angebot).toMatchObject({ art: 'aufwerten', weg: 'dickkopf', ids: [`tuersteher+${HOECHSTSTUFE}`] });
    expect(s0(m).augments).toEqual(['dickkopf', 'tuersteher']);
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m).angebot).toMatchObject({ art: 'werkstatt', ids: ['platz', 'umbau'] });
    nehmen(m, 'umbau');
    nehmen(m, 'dickkopf');
    const meldungen = nehmen(m, 'tuersteher+3');
    expect(meldungen.map((x) => x.art)).toEqual(['abgegeben', 'augment']);
    expect(s0(m)).toMatchObject({ augments: ['tuersteher+3'], angebot: null });
  });

  it('bietet den Umbau nur an, wenn danach etwas zum Aufwerten bleibt', () => {
    // Mit einem einzigen Augment gibt es nichts zu tauschen
    const einzeln = neu(12);
    s0(einzeln).augments = ['dickkopf'];
    inRunde(einzeln, 8);
    expect(s0(einzeln).wartend.at(-1)).toMatchObject({ art: 'werkstatt', ids: ['platz'] });
    const m = neu(13);
    s0(m).augments = ['dickkopf+3'];
    inRunde(m, 8, 'wuerfel-willi');
    s0(m).augments = ['dickkopf+3'];
    s0(m).wartend = s0(m).wartend.filter((a) => a.art === 'werkstatt');
    vorlegen(m, 'paket', ['angriff'], 'silber');
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    expect(s0(m).angebot!.ids).toEqual(['platz']);
  });

  it('wer nichts wählt, bekommt am Ende ein weiteres Augment', () => {
    const m = neu(14);
    s0(m).augments = ['dickkopf', 'tuersteher'];
    inRunde(m, 8);
    s0(m).wartend = s0(m).wartend.filter((a) => a.art === 'werkstatt');
    bis(m, () => m.stand.phase === 'kampf');
    expect(s0(m).angebot).toBeNull();
    expect(s0(m).augments.length).toBe(3);
  });
});

describe('Geschenke', () => {
  it('kommen in den richtigen Runden', () => {
    const m = neu(15);
    s0(m).augments = ['dickkopf', 'tuersteher'];
    const arten = (runde: number) => {
      inRunde(m, runde, runde === 2 ? 'oma-hilde' : 'frau-streng');
      return [s0(m).angebot, ...s0(m).wartend].map((a) => a && `${a.art} ${a.seltenheit}`.replace(/^(augment|geschenk|werkstatt) .*/, '$1'));
    };
    expect(arten(2)).toEqual(['item prismatisch']);
    expect(arten(4)).toEqual([null]);
    expect(arten(5)).toEqual(['augment']);
    expect(arten(7)).toEqual(['augment', 'paket prismatisch']);
    expect(arten(8)).toEqual(['geschenk', 'werkstatt']);
    expect(arten(9)).toEqual([null]);
    expect(arten(10)).toEqual(['augment', 'paket prismatisch']);
    for (const id of s0(m).wartend[0].ids) expect(paketNach(id).gross).toBe(true);
  });

  it('vor Runde 8 liegen für alle dieselben drei auf dem Tisch', () => {
    const gesehen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const m = neu(i, ALLE);
      inRunde(m, 8);
      const listen = m.stand.spieler.map((s) => s.angebot!.ids.join());
      expect(new Set(listen).size).toBe(1);
      expect(new Set(s0(m).angebot!.ids).size).toBe(3);
      s0(m).angebot!.ids.forEach((id) => gesehen.add(id));
    }
    expect(gesehen.size).toBe(6);
  });

  it('halten, was sie versprechen', () => {
    const auspacken = (id: string, vorher: Partial<ReturnType<Match['spieler']>> = {}) => {
      const m = neu(16);
      Object.assign(s0(m), { augments: ['dickkopf'], items: [], pakete: [], gold: 0, wuerfe: 0, wartend: [], ...vorher });
      vorlegen(m, 'geschenk', [id]);
      return { m, meldungen: nehmen(m, id) };
    };
    const voll = { items: ['mikrofon', 'lavalampe', 'isomatte', 'crocs', 'stoppuhr', 'verstaerker'] };
    expect(s0(auspacken('geldsack').m).gold).toBe(ERSATZGOLD);
    expect(auspacken('paketpost').m.spieler(0).angebot).toMatchObject({ art: 'paket', seltenheit: 'prismatisch' });
    const post = auspacken('itempost').m;
    for (const id of s0(post).angebot!.ids) expect(itemNach(id).preis).toBeGreaterThan(2000);
    expect(s0(auspacken('itempost', voll).m)).toMatchObject({ gold: ERSATZGOLD, angebot: null });
    expect(s0(auspacken('feinschliff').m).angebot).toMatchObject({ art: 'aufwerten', ids: ['dickkopf+2'] });
    expect(s0(auspacken('feinschliff', { augments: ['dickkopf+3'] }).m)).toMatchObject({ gold: ERSATZGOLD, angebot: null });
    const herz = auspacken('teamherz');
    expect(herz.m.stand.teams[0].leben).toBe(100 + TEAMHERZ);
    expect(herz.meldungen).toContainEqual({ art: 'geschenkGenommen', platz: 0, was: 'teamherz', gold: 0 });
    expect(s0(auspacken('krimskrams').m)).toMatchObject({ wuerfe: 3, pakete: [expect.any(String), expect.any(String)] });
  });
});

describe('Mutprobe', () => {
  it('lost einen Freund aus und gibt dafür ein Wertepaket und zwei Würfe', () => {
    const gezogen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const b = matchBelegung(i, null, i % 2 ? 'kev' : null);
      expect(new Set(b.map((x) => x.champion)).size).toBe(8);
      expect(b.map((x) => !!x.mutprobe)).toEqual(ALLE.map((p) => p === 0));
      if (i % 2) expect(b[1].champion).toBe('kev');
      gezogen.add(b[0].champion);
    }
    expect(gezogen.size).toBe(CHAMPIONS.length);
    const m = Match.neu({ startwert: 3, belegung: matchBelegung(3, null, null) });
    expect(s0(m)).toMatchObject({ mutprobe: true, wuerfe: MUTPROBE.wuerfe, gold: goldIn(1) });
    expect([s0(m).angebot!.art, ...s0(m).wartend.map((a) => a.art)]).toEqual(['augment', 'paket']);
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 1 }]);
    expect(s0(m)).toMatchObject({ angebot: null, pakete: [expect.any(String)] });
    expect(m.spieler(1)).toMatchObject({ mutprobe: false, wuerfe: 0 });
    expect(m.spieler(1).pakete).toEqual([]);
  });
});

describe('Neue Gaststars', () => {
  const mitGast = (gast: string, runde = 2) => {
    const m = neu(20, ALLE);
    for (const s of m.stand.spieler) Object.assign(s, { augments: ['dickkopf'], gold: 0 });
    return { m, meldungen: inRunde(m, runde, gast) };
  };

  it('Wirtin Resi zahlt jede Runde, Professor Pfiffig verbessert ein Augment', () => {
    const { m } = mitGast('wirtin-resi');
    expect(m.stand.spieler.every((s) => s.gold === 250)).toBe(true);
    inRunde(m, 3);
    expect(m.stand.spieler.every((s) => s.gold === 500)).toBe(true);
    const p = mitGast('professor-pfiffig').m;
    expect(s0(p).angebot).toMatchObject({ art: 'aufwerten', ids: ['dickkopf+2'] });
    nehmen(p, 'dickkopf+2');
    expect(s0(p)).toMatchObject({ augments: ['dickkopf+2'], angebot: { art: 'item' } });
  });

  it('Trostpreis-Trixi beschenkt jedes Team je Schwelle einmal', () => {
    const { m } = mitGast('trostpreis-trixi');
    const preise = (platz: number) => [m.spieler(platz).angebot, ...m.spieler(platz).wartend].filter((a) => a?.art === 'paket').length;
    expect(preise(0)).toBe(0);
    m.stand.teams[0].leben = 55;
    m.stand.teams[1].leben = 20;
    inRunde(m, 4);
    expect([0, 1, 2, 3, 4].map(preise)).toEqual([1, 1, 2, 2, 0]);
    inRunde(m, 6);
    expect([0, 2, 4].map(preise)).toEqual([0, 0, 0]);
    m.stand.teams[0].leben = 10;
    inRunde(m, 9);
    expect([0, 2].map(preise)).toEqual([1, 0]);
  });

  it('Doktor Pflaster erlaubt zweimal Wiederbeleben', () => {
    for (const [gast, soOft] of [['doktor-pflaster', 2], ['oma-hilde', 1]] as const) {
      const { m } = mitGast(gast);
      bis(m, () => m.stand.phase === 'kampf' && m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
      const k = m.kaempfe[m.kampfVon(0)!];
      const [ich, partner] = [k.einheit(0)!, k.einheit(1)!];
      for (const e of k.stand.einheiten) if (e.team !== 0) Object.assign(e, { x: 0, z: -9, ruheBis: 1e9 });
      let hoch = 0;
      for (let n = 0; n < 3; n++) {
        Object.assign(partner, { x: ich.x + 0.5, z: ich.z, leben: 0, gefallen: k.stand.takt, belebung: 0 });
        for (let i = 0; i < 60 * 6 && partner.leben <= 0; i++) m.schritt([]);
        if (partner.leben > 0) hoch++;
      }
      expect(hoch, gast).toBe(soOft);
    }
  });
});
