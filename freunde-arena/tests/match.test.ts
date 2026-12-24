import { describe, expect, it } from 'vitest';
import { AUGMENTS, augmentNach } from '../src/daten/augments';
import type { Seltenheit } from '../src/daten/ausruestung';
import { championNach } from '../src/daten/champions';
import { PAKETPREIS, TUETENPREIS, UEBERRASCHUNGSPREIS, istSchuh, itemNach, passt } from '../src/daten/items';
import { GESPERRT } from '../src/regeln/kampf';
import { GAESTE, gastNach } from '../src/daten/gaeste';
import { KARTEN } from '../src/daten/karten';
import { WAHLFELDER } from '../src/daten/karten/festzelt';
import { AUGMENTRUNDEN, Match, type Matchereignis, type Spieler, TEAMLEBEN, WAHLRUNDEN, ZEITEN, gastIn, goldIn, karteIn, matchBelegung, preisFuer, verkaufswert, verlustIn } from '../src/regeln/match';

/** Alle acht Plätze am Computer, auf Wunsch einige beim Menschen. */
function neu(startwert = 1, menschen: number[] = []): Match {
  const belegung = matchBelegung(startwert, 'aron', 'robin').map((b) => ({ ...b, steuerung: menschen.includes(b.platz) ? 'mensch' as const : 'computer' as const }));
  return Match.neu({ startwert, belegung });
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
      const b = matchBelegung(i, 'adi-hue', i % 2 ? 'kev' : null);
      expect(new Set(b.map((x) => x.champion)).size).toBe(8);
      expect(b.map((x) => x.platz)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(b[0].champion).toBe('adi-hue');
      if (i % 2) expect(b[1].champion).toBe('kev');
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

  it('wechseln jede Runde die Karte, bis alle dran waren', () => {
    const m = neu(7);
    expect([...m.stand.karten].sort()).toEqual(KARTEN.map((k) => k.id).sort());
    for (let r = 1; r <= 6; r++) {
      for (const t of m.stand.teams) t.leben = 100;
      bis(m, () => m.stand.phase === 'kampf');
      expect(m.kaempfe.map((k) => k.karte.id)).toEqual(m.kaempfe.map(() => m.stand.karten[(r - 1) % 5]));
      expect(karteIn(m.stand, r)).toBe(m.kaempfe[0].karte.id);
      entscheiden(m, kleiner);
    }
  });

  it('zählen Kills, Tode und Vorlagen', () => {
    const m = neu(8);
    bis(m, () => m.stand.phase === 'ergebnis', 60 * 400);
    const summe = (w: 'kills' | 'tode' | 'vorlagen') => m.stand.spieler.reduce((n, s) => n + s.statistik[w], 0);
    expect(summe('tode')).toBeGreaterThanOrEqual(4);
    expect(summe('kills')).toBeLessThanOrEqual(summe('tode'));
    expect(summe('vorlagen')).toBeLessThanOrEqual(summe('kills'));
    expect(summe('vorlagen')).toBeGreaterThan(0);
  });
});

describe('Wahl im Festzelt', () => {
  const zurWahl = (startwert = 40, menschen: number[] = []) => {
    const m = neu(startwert, menschen);
    entscheiden(m, kleiner);
    bis(m, () => m.stand.phase === 'wahl');
    return m;
  };
  const sammeln = (m: Match, fertig: () => boolean) => {
    const alle: Matchereignis[] = [];
    while (!fertig()) alle.push(...m.schritt([]).match);
    return alle;
  };
  /** Lässt genau diesen Gast einziehen. */
  const mitGast = (id: string, startwert = 40, menschen: number[] = []) => {
    const m = zurWahl(startwert, menschen);
    m.stand.wahl!.kandidaten = [id, id, id];
    const meldungen = sammeln(m, () => m.stand.phase === 'vorbereitung');
    return { m, meldungen };
  };

  it('findet vor Runde 2 und 8 statt, mit drei verschiedenen Gästen', () => {
    const m = neu(41);
    const runden: number[] = [];
    for (let r = 1; r <= 9; r++) {
      for (const t of m.stand.teams) t.leben = 100;
      if (m.stand.phase === 'ergebnis') bis(m, () => m.stand.phase !== 'ergebnis');
      if (m.stand.phase === 'wahl') {
        runden.push(m.stand.runde);
        expect(new Set(m.stand.wahl!.kandidaten).size).toBe(3);
        for (const g of m.stand.gaeste) expect(m.stand.wahl!.kandidaten).not.toContain(g);
      }
      entscheiden(m, kleiner);
    }
    expect(runden).toEqual([...WAHLRUNDEN]);
    expect(new Set(m.stand.gaeste).size).toBe(2);
  });

  it('zieht einen Spieler und nimmt den Gast von dessen Feld', () => {
    for (let i = 40; i < 46; i++) {
      const m = zurWahl(i);
      bis(m, () => !!m.stand.wahl!.gezogen);
      const { gezogen, kandidaten } = m.stand.wahl!;
      expect(m.stimme(gezogen!.platz!)).toBe(gezogen!.feld);
      bis(m, () => m.stand.phase === 'vorbereitung');
      expect(m.stand.gaeste).toEqual([kandidaten[gezogen!.feld]]);
      expect(m.saal).toBeNull();
    }
  });

  it('entscheidet auch ohne Stimmen und lässt im Zelt nur laufen', () => {
    const m = zurWahl(47, [0, 1, 2, 3, 4, 5, 6, 7]);
    const e = m.saal!.einheit(0)!;
    m.schritt([{ art: 'faehigkeit', einheit: 0, taste: 'q', ziel: { x: 0, z: 0 } }, { art: 'angreifen', einheit: 0, ziel: 1 }]);
    expect(e).toMatchObject({ handlung: null, auftrag: 'nichts' });
    const meldungen = sammeln(m, () => m.stand.phase === 'vorbereitung');
    expect(meldungen.find((x) => x.art === 'gezogen')).toMatchObject({ platz: null });
    expect(m.stand.gaeste).toHaveLength(1);
  });

  it('kürzt ab, sobald alle auf einem Feld stehen, und zählt das Feld, auf dem man steht', () => {
    const m = zurWahl(48, [0]);
    m.schritt([{ art: 'bewegen', einheit: 0, ziel: { ...WAHLFELDER[2] } }]);
    const start = m.stand.takt;
    bis(m, () => !!m.stand.wahl!.gezogen);
    expect(m.stand.takt - start).toBeLessThan(60 * (ZEITEN.wahl - 5));
    expect(m.stimme(0)).toBe(2);
  });

  it('gibt jedem Spieler auf einem Feld dieselbe Chance', () => {
    const wieOft = new Map<number, number>();
    for (let i = 0; i < 160; i++) {
      const m = Match.neu({ startwert: i, belegung: matchBelegung(3, 'aron', 'robin').map((b) => ({ ...b, steuerung: 'mensch' })) });
      m.stand.runde = 1;
      m.stand.phase = 'ergebnis';
      m.stand.bis = m.stand.takt + 1;
      m.schritt([]);
      m.schritt([]);
      // Drei Stimmen für das linke Feld, eine für das rechte
      for (const [p, f] of [[0, 0], [1, 0], [2, 0], [3, 2]]) Object.assign(m.saal!.einheit(p)!, { x: WAHLFELDER[f].x + p * 0.4, z: WAHLFELDER[f].z });
      m.stand.bis = m.stand.takt + 1;
      m.schritt([]);
      m.schritt([]);
      const { feld } = m.stand.wahl!.gezogen!;
      wieOft.set(feld, (wieOft.get(feld) ?? 0) + 1);
    }
    expect(wieOft.get(1)).toBeUndefined();
    expect(wieOft.get(0)! / 160).toBeGreaterThan(0.6);
    expect(wieOft.get(2)! / 160).toBeGreaterThan(0.12);
  });

  it('Tante Trude, Würfel-Willi und Standl-Susi wirken im Shop', () => {
    const trude = mitGast('tante-trude', 40, [0]).m;
    expect(trude.stand.runde).toBe(2);
    // Erst das Augment, danach das prismatische Item, das alle vor Runde 2 bekommen
    expect(trude.spieler(0).angebot).toMatchObject({ art: 'augment' });
    trude.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    expect(trude.spieler(0).angebot).toMatchObject({ art: 'item', seltenheit: 'prismatisch' });
    trude.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    expect(trude.spieler(0)).toMatchObject({ angebot: null, items: [expect.any(String)] });
    const willi = mitGast('wuerfel-willi', 40, [0]).m;
    const s = willi.spieler(0);
    expect(s.wuerfe).toBe(5);
    // Vor Runde 2 gibt es immer ein prismatisches Item geschenkt, da lässt sich weiter würfeln als sonst
    expect(s.angebot).toMatchObject({ art: 'item', seltenheit: 'prismatisch' });
    const gesehen = new Set(s.angebot!.ids);
    for (const uebrig of [5, 4, 3]) {
      willi.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 1 }]);
      expect(s.wuerfe).toBe(uebrig);
      expect(gesehen).not.toContain(s.angebot!.ids[1]);
      gesehen.add(s.angebot!.ids[1]);
    }
    const susi = mitGast('standl-susi', 40, [0]).m;
    expect(preisFuer(susi.spieler(0), 1000)).toBe(800);
  });

  it('Onkel Baldrian rettet jedes Team genau einmal', () => {
    const { m } = mitGast('onkel-baldrian');
    m.stand.teams[3].leben = 5;
    entscheiden(m, (a, b) => (a === 3 ? b : a));
    expect(m.stand.teams[3]).toMatchObject({ leben: 1, platzierung: null, rettung: false });
    entscheiden(m, (a, b) => (a === 3 ? b : a));
    expect(m.stand.teams[3]).toMatchObject({ leben: 0, platzierung: 4 });
  });

  it('Trainer Torsten, Opa Alfons und Turnlehrerin Tina wirken im Kampf', () => {
    const torsten = mitGast('trainer-torsten');
    expect(torsten.meldungen.filter((x) => x.art === 'geschenkt')).toHaveLength(8);
    expect(torsten.m.stand.spieler.every((s) => s.pakete.length >= 1)).toBe(true);
    const [normal, riese] = ['wuerfel-willi', 'opa-alfons'].map((id) => {
      const { m } = mitGast(id, 40, [0]);
      Object.assign(m.spieler(0), { items: [], augments: [] });
      bis(m, () => m.stand.phase === 'kampf');
      return m.kaempfe[m.kampfVon(0)!].einheit(0)!;
    });
    expect(riese.werte.leben).toBeCloseTo(normal.werte.leben * 1.2, -1);
    expect(riese.groesse).toBeGreaterThan(normal.groesse);
    const { m } = mitGast('turnlehrerin-tina', 40, [0]);
    bis(m, () => m.stand.phase === 'kampf');
    const k = m.kaempfe[m.kampfVon(0)!];
    bis(m, () => k.stand.kampf.phase === 'laeuft');
    m.schritt([{ art: 'faehigkeit', einheit: 0, taste: 'd', ziel: { x: 0, z: 0 } }]);
    expect(k.einheit(0)!.bereitAb.d - k.stand.takt).toBeLessThanOrEqual(15 * 60);
  });

  it('lässt nach der Wahl den Gast am Rand stehen, der im Kampf etwas tut', () => {
    expect(gastIn({ gaeste: [] }, 1)).toBeNull();
    expect(gastIn({ gaeste: ['standl-susi'] }, 4)).toBe('standl-susi');
    expect([9, 10, 11].map((r) => gastIn({ gaeste: ['standl-susi', 'oma-hilde'] }, r))).toEqual(['oma-hilde', 'oma-hilde', 'oma-hilde']);
    expect(new Set([9, 10].map((r) => gastIn({ gaeste: ['dj-bassbert', 'oma-hilde'] }, r))).size).toBe(2);
    expect(GAESTE.filter((g) => gastNach(g.id).auftritt).length).toBeGreaterThanOrEqual(5);
  });
});

describe('Einkaufen', () => {
  const s0 = (m: Match) => m.spieler(0);
  /** Augment gewählt, Shop offen. */
  const imShop = (startwert = 1) => {
    const m = neu(startwert, [0]);
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    Object.assign(s0(m), { gold: 5000, items: [], augments: [], kaeufe: [] });
    return m;
  };

  it('beginnt für alle mit gleich viel Gold, gleicher Seltenheit und drei Angeboten', () => {
    const m = neu(2, [0, 1, 2, 3, 4, 5, 6, 7]);
    expect(new Set(m.stand.spieler.map((s) => s.gold))).toEqual(new Set([goldIn(1)]));
    expect(new Set(m.stand.spieler.map((s) => s.angebot!.seltenheit)).size).toBe(1);
    for (const s of m.stand.spieler) expect(new Set(s.angebot!.ids).size).toBe(3);
  });

  it('zieht Silber, Gold und Prismatisch gleich oft, in jeder Augmentrunde', () => {
    const zahl: Record<string, number> = {};
    for (let i = 0; i < 900; i++) {
      const m = neu(i);
      const name = m.stand.spieler[0].angebot!.seltenheit;
      zahl[name] = (zahl[name] ?? 0) + 1;
    }
    for (const n of ['silber', 'gold', 'prismatisch']) expect(zahl[n] / 900, n).toBeCloseTo(1 / 3, 1);
  });

  it('verteilt Gold nur in den Geldrunden und wechselt sie mit den Augments ab', () => {
    expect(Array.from({ length: 13 }, (_, i) => goldIn(i + 1))).toEqual([500, 0, 0, 2500, 0, 2500, 0, 0, 2500, 0, 2500, 0, 2500]);
    // Vom Ende des Plans an kommt jede zweite Runde Gold, sonst ginge langen Matches das Geld aus
    expect([14, 15, 16, 17, 18, 19].map(goldIn)).toEqual([0, 2500, 0, 2500, 0, 2500]);
    for (let r = 2; r <= 13; r++) expect([goldIn(r) > 0, AUGMENTRUNDEN.includes(r), WAHLRUNDEN.includes(r)].filter(Boolean), `Runde ${r}`).toHaveLength(1);
  });

  it('zahlt beiden Partnern 250 Gold für den ersten besiegten Gegner einer Runde, mehr nicht', () => {
    const m = neu(6, [0, 1, 2, 3, 4, 5, 6, 7]);
    const gold = (team: number) => m.stand.spieler.filter((s) => s.team === team).map((s) => s.gold);
    const einheiten = (team: number) => m.kaempfe[m.kampfVon(team)!].stand.einheiten.filter((e) => m.spieler(e.platz).team === team);
    const kampfAbwarten = () => bis(m, () => m.stand.phase === 'kampf' && m.kaempfe.every((k) => k.stand.kampf.phase === 'laeuft'));
    /** Jemand aus Team `von` besiegt Nummer `nr` aus Team `an` mit einem Angriff. */
    const besiegen = (von: number, an: number, nr: number) => {
      const [taeter] = einheiten(von).filter((e) => e.leben > 0);
      const opfer = einheiten(an)[nr];
      Object.assign(opfer, { x: 0, z: 0.5, leben: 1, belebt: true, zustaende: [] });
      Object.assign(taeter, { x: 1, z: 0.5, ruheBis: 1e9 });
      const meldungen: Matchereignis[] = [];
      for (let n = 0; n < 240 && opfer.leben > 0; n++) meldungen.push(...m.schritt(n ? [] : [{ art: 'angreifen', einheit: taeter.id, ziel: opfer.id }]).match);
      expect(opfer.leben).toBe(0);
      return meldungen.filter((x) => x.art === 'kopfgeld');
    };
    kampfAbwarten();
    // Erst jetzt auf null, denn der Sparfuchs bringt am Ende der Vorbereitung noch 300 Gold
    for (const s of m.stand.spieler) s.gold = 0;
    const [a, b] = m.stand.paarungen[0];
    expect(besiegen(a, b, 0)).toEqual([{ art: 'kopfgeld', team: a, menge: 250, gefallen: einheiten(b)[0].platz }]);
    expect([gold(a), gold(b)]).toEqual([[250, 250], [0, 0]]);
    // Wer verliert, bekommt es genauso, und der zweite Sieg derselben Runde bringt nichts mehr
    expect(besiegen(b, a, 0)).toHaveLength(1);
    expect(besiegen(a, b, 1)).toEqual([]);
    expect([gold(a), gold(b)]).toEqual([[250, 250], [250, 250]]);
    expect(Match.laden(m.speichern()).stand.kopfgeld).toEqual([a, b]);
    // Im anderen Kampf zählt jedes Team für sich, und in der nächsten Runde geht es von vorn los
    expect(gold(m.stand.paarungen[1][0])).toEqual([0, 0]);
    entscheiden(m, kleiner);
    bis(m, () => m.stand.runde === 2 && m.stand.phase === 'kampf');
    expect(m.stand.kopfgeld).toEqual([]);
  });

  it('füllt Auswahl und Würfe auf, wenn von einer Seltenheit kaum noch Augments übrig sind', () => {
    for (const seltenheit of ['silber', 'gold', 'prismatisch'] as const) {
      const m = neu(9, [0]);
      const c = championNach(s0(m).champion);
      // Bis auf zwei sind alle dieser Seltenheit schon vergeben
      const vergeben = AUGMENTS.filter((x) => x.seltenheit === seltenheit && passt(x, c)).map((x) => x.id).slice(2);
      s0(m).augments = [...vergeben];
      const ids = (m as unknown as { augments(s: Spieler, x: Seltenheit, n: number): string[] }).augments(s0(m), seltenheit, 3);
      expect(new Set(ids).size, seltenheit).toBe(3);
      expect(ids.filter((id) => augmentNach(id).seltenheit === seltenheit)).toHaveLength(2);
      s0(m).angebot = { art: 'augment', seltenheit, ids: [...ids], gewuerfelt: [false, false, false], gesehen: [...ids] };
      m.schritt([0, 1, 2].map((karte) => ({ art: 'neuWuerfeln' as const, platz: 0, karte })));
      const { gesehen, gewuerfelt } = s0(m).angebot!;
      expect(gewuerfelt).toEqual([true, true, true]);
      expect(new Set(gesehen).size).toBe(6);
      for (const id of gesehen) expect(vergeben).not.toContain(id);
    }
  });

  it('nimmt Gold, gibt beim Verkaufen die Hälfte zurück und nimmt Käufe zurück', () => {
    const m = imShop();
    m.schritt([{ art: 'kaufen', platz: 0, item: 'mikrofon' }]);
    expect(s0(m)).toMatchObject({ gold: 2500, items: ['mikrofon'] });
    m.schritt([{ art: 'verkaufen', platz: 0, fach: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 2500 + 1250, items: [] });
    expect([verkaufswert('mikrofon'), verkaufswert('flaschenoeffner'), verkaufswert('nike')]).toEqual([1250, 250, 350]);
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 2500, items: ['mikrofon'] });
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }, { art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 5000, items: [], kaeufe: [] });
  });

  it('lehnt zu teure, doppelte und siebte Items ab', () => {
    const m = imShop();
    const grund = (item: string) => m.schritt([{ art: 'kaufen', platz: 0, item }]).match.find((e) => e.art === 'kaufAbgelehnt');
    s0(m).gold = 100;
    expect(grund('mikrofon')).toMatchObject({ grund: 'gold' });
    s0(m).gold = 50000;
    for (const i of ['mikrofon', 'lavalampe', 'isomatte', 'crocs', 'stoppuhr']) expect(grund(i)).toBeUndefined();
    expect(grund('mikrofon')).toMatchObject({ grund: 'doppelt' });
    expect(grund('verstaerker')).toBeUndefined();
    expect(grund('laserpointer')).toMatchObject({ grund: 'voll' });
    // Prismatische Items gibt es nicht einzeln, und Unfug wird verworfen
    s0(m).items = [];
    m.schritt([{ art: 'kaufen', platz: 0, item: 'discokugel' }, { art: 'kaufen', platz: 0, item: 'quatsch' }, { art: 'verkaufen', platz: 0, fach: 9 }]);
    expect(s0(m).items).toEqual([]);
  });

  it('verkauft jedem nur ein Paar Schuhe', () => {
    const m = imShop();
    const grund = (item: string) => m.schritt([{ art: 'kaufen', platz: 0, item }]).match.find((e) => e.art === 'kaufAbgelehnt');
    expect(grund('nike')).toBeUndefined();
    expect(grund('puma')).toMatchObject({ grund: 'schuhe' });
    expect(s0(m)).toMatchObject({ gold: 4500, items: ['nike'] });
    m.schritt([{ art: 'verkaufen', platz: 0, fach: 0 }]);
    expect(grund('puma')).toBeUndefined();
    expect(s0(m).items).toEqual(['puma']);
  });

  it('Computer tragen oft Schuhe, aber nie zwei Paar', () => {
    let mit = 0;
    for (let i = 0; i < 12; i++) {
      const m = neu(i);
      while (m.stand.runde < 3) m.schritt([]);
      while (m.stand.phase === 'vorbereitung' && !m.stand.spieler.every((s) => s.bereit)) m.schritt([]);
      const paare = m.stand.spieler.map((s) => s.items.filter(istSchuh).length);
      expect(Math.max(...paare)).toBeLessThanOrEqual(1);
      mit += paare.filter(Boolean).length;
    }
    expect(mit / (12 * 8)).toBeGreaterThan(0.3);
  });

  it('Zurücknehmen erlaubt kein neues Würfeln bei Zufallskäufen', () => {
    const m = imShop();
    s0(m).gold = 20000;
    const ziehen = () => {
      m.schritt([{ art: 'ueberraschung', platz: 0 }]);
      expect(s0(m).angebot).toMatchObject({ art: 'item' });
      expect(new Set(s0(m).angebot!.ids).size).toBe(3);
      m.schritt([{ art: 'nehmen', platz: 0, wahl: 1 }, { art: 'paket', platz: 0 }]);
      m.schritt([{ art: 'nehmen', platz: 0, wahl: 2 }]);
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

  it('lässt einen offenen Zufallskauf zurücknehmen und wählt sonst am Ende selbst', () => {
    const m = imShop();
    m.schritt([{ art: 'paket', platz: 0 }]);
    expect(s0(m).gold).toBe(5000 - PAKETPREIS);
    m.schritt([{ art: 'kaufen', platz: 0, item: 'mikrofon' }]);
    expect(s0(m).items).toEqual([]);
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 5000, angebot: null, pakete: [] });
    m.schritt([{ art: 'paket', platz: 0 }]);
    const [erstes] = s0(m).angebot!.ids;
    bis(m, () => m.stand.phase === 'kampf');
    expect(s0(m).pakete).toEqual([erstes]);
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

  it('gibt den Shop erst nach der Wahl frei, jede Karte lässt sich einmal neu würfeln', () => {
    const m = neu(9, [0]);
    const vorher = [...s0(m).angebot!.ids];
    // Vor der Wahl bleibt der Shop zu, und fertig ist man auch nicht
    m.schritt([{ art: 'kaufen', platz: 0, item: 'isomatte' }, { art: 'bereit', platz: 0 }]);
    expect(s0(m)).toMatchObject({ items: [], bereit: false });
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 1 }]);
    const einmal = [...s0(m).angebot!.ids];
    expect([einmal[0], einmal[2]]).toEqual([vorher[0], vorher[2]]);
    expect(vorher).not.toContain(einmal[1]);
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 1 }]);
    expect(s0(m).angebot!.ids).toEqual(einmal);
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 0 }, { art: 'neuWuerfeln', platz: 0, karte: 2 }, { art: 'neuWuerfeln', platz: 0, karte: 7 }]);
    const { ids, gesehen } = s0(m).angebot!;
    expect(new Set([...vorher, ...ids]).size).toBe(6);
    expect(gesehen).toHaveLength(6);
    const erstes = ids[0];
    bis(m, () => m.stand.phase === 'kampf');
    expect(s0(m).augments).toEqual([erstes]);
  });

  it('schenkt jedem vor Runde 2 ein prismatisches Item und vor Runde 8 ein großes Wertepaket', () => {
    const m = neu(12, [0]);
    for (let r = 1; r <= 8; r++) {
      for (const t of m.stand.teams) t.leben = 100;
      m.stand.wahl && (m.stand.wahl.kandidaten = ['oma-hilde', 'oma-hilde', 'oma-hilde']);
      bis(m, () => m.stand.phase === 'vorbereitung');
      if (r === 2 || r === 8) {
        const { angebot, gold } = s0(m);
        expect(angebot).toMatchObject({ art: r === 2 ? 'item' : 'paket', seltenheit: 'prismatisch' });
        expect(new Set(angebot!.ids).size).toBe(3);
        const [nr] = angebot!.ids;
        m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
        expect(r === 2 ? s0(m).items : s0(m).pakete).toContain(nr);
        expect(s0(m).gold).toBe(gold);
      } else if (!AUGMENTRUNDEN.includes(r)) expect(s0(m).angebot).toBeNull();
      entscheiden(m, kleiner);
      bis(m, () => m.stand.phase !== 'ergebnis');
    }
    // Die anderen haben genauso etwas bekommen
    for (const s of m.stand.spieler) expect(s.pakete.some((p) => p.endsWith('-gross'))).toBe(true);
  });

  it('die Wundertüte ist billiger und bringt eines von drei großen Items', () => {
    const m = imShop();
    m.schritt([{ art: 'tuete', platz: 0 }]);
    const { angebot, gold } = s0(m);
    expect(gold).toBe(5000 - TUETENPREIS);
    for (const id of angebot!.ids) expect(itemNach(id).preis).toBeGreaterThanOrEqual(TUETENPREIS);
    m.schritt([{ art: 'neuWuerfeln', platz: 0, karte: 0 }, { art: 'nehmen', platz: 0, wahl: 0 }]);
    expect(s0(m).items).toEqual([angebot!.ids[0]]);
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m)).toMatchObject({ gold: 5000, items: [] });
  });

  it('Stapel bleiben über die Runden, gehen beim Verkaufen aber verloren', () => {
    const m = neu(13, [0]);
    Object.assign(s0(m), { angebot: null, items: ['faschingskrone', 'mastgans'], stapel: { mastgans: 3 } });
    bis(m, () => m.stand.phase === 'kampf');
    const e = m.kaempfe[m.kampfVon(0)!].einheit(0)!;
    expect(e.stapel).toMatchObject({ mastgans: { n: 3 } });
    entscheiden(m, (a, b) => (a === 0 || b === 0 ? 0 : a));
    expect(s0(m).stapel).toMatchObject({ faschingskrone: 1 });
    expect(s0(m).stapel.mastgans).toBeGreaterThanOrEqual(3);
    bis(m, () => m.stand.phase === 'vorbereitung');
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
    m.schritt([{ art: 'verkaufen', platz: 0, fach: 1 }]);
    expect(s0(m).stapel.mastgans).toBeUndefined();
    m.schritt([{ art: 'zuruecknehmen', platz: 0 }]);
    expect(s0(m).stapel.mastgans).toBeGreaterThanOrEqual(3);
  });

  it('endet früher, wenn alle bereit sind', () => {
    const m = neu(10, [0]);
    m.schritt([{ art: 'nehmen', platz: 0, wahl: 1 }, { art: 'bereit', platz: 0 }]);
    bis(m, () => m.stand.phase === 'kampf');
    expect(m.stand.takt).toBeLessThan(60 * ZEITEN.erste * 0.6);
  });

  it('Schatzkiste, Goldesel und Sparfuchs halten, was sie versprechen', () => {
    const waehlen = (id: string) => {
      const m = neu(11, [0]);
      s0(m).angebot = { art: 'augment', seltenheit: 'prismatisch', ids: [id], gewuerfelt: [false], gesehen: [id] };
      m.schritt([{ art: 'nehmen', platz: 0, wahl: 0 }]);
      return m;
    };
    expect(itemNach(s0(waehlen('schatzkiste')).items[0]).gruppe).toBe('prismatisch');
    const esel = waehlen('goldesel');
    expect(s0(esel).gold).toBe(goldIn(1) + 600);
    entscheiden(esel, kleiner);
    bis(esel, () => esel.stand.phase === 'vorbereitung');
    expect(s0(esel).gold).toBe(goldIn(1) + 600 + goldIn(2) + 350);
    const fuchs = waehlen('sparfuchs');
    s0(fuchs).gold = 2250;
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
      expect(s.augments).toHaveLength(AUGMENTRUNDEN.filter((r) => r <= m.stand.runde).length + (m.stand.gaeste.includes('tante-trude') ? 1 : 0));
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
