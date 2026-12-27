import { describe, expect, it } from 'vitest';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { Gast, type Gastende } from '../src/netz/gast';
import { Gastgeber } from '../src/netz/gastgeber';
import { type Leitung, kurzerWeg } from '../src/netz/leitung';
import { PROTOKOLL } from '../src/netz/protokoll';
import { abschrift, eintragen, vergleichen } from '../src/netz/unterschied';
import { type Matchbefehl, raumBelegung } from '../src/regeln/match';

const TAKT_MS = 1000 / 60;

/** Host und zwei Mitspieler, verbunden ohne Netz. */
function raum(wunsch: 'mit' | 'gegen' = 'gegen') {
  const host = new Gastgeber('mittel');
  const gast = (name: string, champion: string, w: 'mit' | 'gegen', nah = false) => {
    const [a, b] = kurzerWeg();
    host.verbinden(a, nah);
    const g = new Gast(b, nah);
    const enden: Gastende[] = [];
    g.beiEnde = (grund) => enden.push(grund);
    g.vorstellen(name, champion, w);
    return Object.assign(g, { enden, draht: b as Leitung });
  };
  const ich = gast('Host', 'aron', 'mit', true);
  const freund = gast('Freund', 'robin', wunsch);
  let zeit = 0;
  /** Lässt Zeit vergehen. Die Gäste spielen dabei alles ab, was ankommt. */
  const vergehen = (sekunden: number, abspielen = true) => {
    for (let i = 0; i < Math.round(sekunden * 60); i++) {
      host.weiter((zeit += TAKT_MS));
      if (abspielen) for (const g of [ich, freund]) while (g.bereit) g.naechster();
    }
  };
  host.weiter(0);
  return { host, ich, freund, gast, vergehen };
}
/** Spielt auch ab, was sonst als Vorrat liegen bliebe. */
const leeren = (g: Gast) => {
  const { schlange } = g as unknown as { schlange: unknown[] };
  while (schlange.length) g.naechster();
};
const bisPhase = (r: ReturnType<typeof raum>, phase: string, hoechstens = 120) => {
  for (let i = 0; i < hoechstens * 4 && r.host.match!.stand.phase !== phase; i++) r.vergehen(0.25);
  expect(r.host.match!.stand.phase).toBe(phase);
};

describe('Unterschiede zwischen zwei Ständen', () => {
  it('bringt jeden Stand auf den neuen, auch bei gelöschten Feldern und Listen', () => {
    const a = { x: 1, weg: [{ x: 1 }, { x: 2 }], z: { a: 1, b: null as unknown }, fort: 5, liste: [1, 2, 3] };
    const b = { x: 1.23456, weg: [{ x: 1 }, { x: 3 }], z: { a: null, b: { c: [] } }, liste: [1], neu: false };
    const alt = abschrift(a);
    const kopie = abschrift(a);
    const u = vergleichen(alt, b)!;
    eintragen(kopie, JSON.parse(JSON.stringify(u)));
    expect(kopie).toEqual({ ...b, x: 1.235 });
    expect(alt).toEqual(kopie);
    expect(vergleichen(alt, b)).toBeNull();
  });

  it('behält Objekte, die es weiter gibt, und verrät weder Zufall noch Pläne', () => {
    const stand = { e: { x: 1 } };
    const { e } = stand;
    eintragen(stand, vergleichen(abschrift(stand), { e: { x: 2 }, zufall: [1], computer: {} })!);
    expect(stand).toEqual({ e: { x: 2 } });
    expect(stand.e).toBe(e);
  });

  it('lässt sich nicht dazu bringen, alle Objekte zu verändern', () => {
    eintragen({}, JSON.parse('{"__proto__":{"boese":[1]}}'));
    expect(({} as { boese?: number }).boese).toBeUndefined();
  });
});

describe('Plätze im Raum', () => {
  it('Menschen bekommen, was sie gewählt haben, der Rest wird ohne Doppelte aufgefüllt', () => {
    for (let i = 0; i < 40; i++) {
      const b = raumBelegung(i, [{ platz: 0, champion: 'aron' }, { platz: 3, champion: 'kev' }], 'schwer');
      expect(b.map((p) => p.platz)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(new Set(b.map((p) => p.champion)).size).toBe(8);
      expect([b[0], b[3]].map((p) => [p.champion, p.steuerung])).toEqual([['aron', 'mensch'], ['kev', 'mensch']]);
      expect(b.filter((p) => p.steuerung === 'computer')).toHaveLength(6);
      for (const t of [0, 2, 4, 6]) expect(championNach(b[t].champion).kampf.klasse).not.toBe(championNach(b[t + 1].champion).kampf.klasse);
    }
  });

  it('mit dem Host landet man in seinem Team, gegen ihn in einem anderen', () => {
    expect(raum('mit').freund.ich).toBe(1);
    expect(raum('gegen').freund.ich).toBe(2);
  });

  it('sagt mit Grund ab: Champion vergeben, andere Fassung, voll, Match läuft', () => {
    const r = raum();
    expect(r.gast('Dritter', 'robin', 'mit').enden).toEqual(['vergeben']);
    expect(r.gast('Dritter', 'gibtsnicht', 'mit').enden).toEqual(['fassung']);
    const [a, b] = kurzerWeg();
    r.host.verbinden(a);
    const antworten: string[] = [];
    b.beiNachricht = (t) => antworten.push(t);
    b.senden(JSON.stringify({ art: 'hallo', protokoll: PROTOKOLL + 1, name: 'Alt', champion: 'kev', wunsch: 'mit' }));
    expect(antworten).toEqual(['{"art":"absage","grund":"fassung"}']);
    const frei = CHAMPIONS.map((c) => c.id).filter((id) => id !== 'aron' && id !== 'robin');
    for (const id of frei.slice(0, 6)) expect(r.gast(id, id, 'gegen').enden).toEqual([]);
    expect(r.host.mitspieler).toHaveLength(8);
    expect(r.gast('Neunter', frei[7], 'gegen').enden).toEqual(['voll']);
    r.host.starten(1);
    expect(r.gast('Zu spät', frei[8], 'gegen').enden).toEqual(['laeuft']);
  });
});

describe('Gemeinsames Match', () => {
  it('alle sehen denselben Stand wie der Host, über mehrere Runden', () => {
    const r = raum();
    r.host.starten(7);
    const { match } = r.host;
    let kaempfe = 0;
    let verglichen = 0;
    for (let i = 0; i < 1200 && match!.stand.runde < 4; i++) {
      r.vergehen(0.25);
      // Menschen melden sich sofort bereit, sonst dauert es ewig
      for (const g of [r.ich, r.freund]) g.befehlen([{ art: 'nehmen', platz: g.ich, wahl: 0 }, { art: 'bereit', platz: g.ich }]);
      if (match!.stand.phase === 'kampf') kaempfe++;
      for (const g of [r.ich, r.freund]) {
        leeren(g);
        const { takt } = g.match!.stand;
        expect(match!.stand.takt - takt).toBeLessThanOrEqual(1);
        if (takt === match!.stand.takt && ++verglichen) expect(g.match!.stand).toEqual(abschrift(match!.stand));
        expect(g.match!.kaempfe.map((k) => k.stand)).toEqual(g.match!.stand.kaempfe);
      }
    }
    expect(match!.stand.runde).toBe(4);
    expect(kaempfe).toBeGreaterThan(20);
    expect(verglichen).toBeGreaterThan(100);
  });

  it('jeder steuert nur sich selbst, Unsinn aus dem Netz schadet nicht', () => {
    const r = raum();
    r.host.starten(7);
    r.vergehen(0.2);
    const gold = () => r.host.match!.stand.spieler.map((s) => s.items.length);
    r.freund.befehlen([{ art: 'nehmen', platz: 2, wahl: 0 }, { art: 'nehmen', platz: 0, wahl: 0 }]);
    r.vergehen(0.1);
    expect(r.host.match!.spieler(2).angebot).toBeNull();
    expect(r.host.match!.spieler(0).angebot).not.toBeNull();
    const vorher = gold();
    for (const text of ['', '{', 'null', '7', '{"art":"befehle"}', '{"art":"befehle","befehle":[null,3,{}, {"art":"kaufen","platz":2,"item":"__proto__"},{"art":"verkaufen","platz":2,"fach":"x"}]}', '{"art":"unbekannt"}']) r.freund.draht.senden(text);
    r.vergehen(0.1);
    expect(gold()).toEqual(vorher);
    bisPhase(r, 'kampf');
    r.vergehen(4);
    const [a, b] = [0, 2].map((id) => r.host.match!.kaempfe.map((k) => k.einheit(id)).find(Boolean)!);
    const laufen: Matchbefehl[] = [0, 2].map((einheit) => ({ art: 'bewegen', einheit, ziel: { x: 0, z: 0 } }));
    Object.assign(a, { weg: [], auftrag: 'nichts' });
    r.freund.befehlen(laufen);
    r.vergehen(0.05);
    expect(a.auftrag).not.toBe('bewegen');
    expect(b.auftrag).toBe('bewegen');
  });

  it('wer im Hintergrund war, springt auf den neuesten Stand', () => {
    const r = raum();
    r.host.starten(7);
    r.vergehen(1);
    expect(r.freund.gesprungen).toBe(false);
    r.vergehen(100, false);
    expect(r.freund.gesprungen).toBe(true);
    expect(r.host.match!.stand.takt - r.freund.match!.stand.takt).toBeLessThan(120);
    r.vergehen(1 / 60, false);
    if ((r.host.match!.stand.takt - 0) % 2) r.vergehen(1 / 60, false);
    leeren(r.freund);
    expect(r.freund.match!.stand).toEqual(abschrift(r.host.match!.stand));
  });

  it('kommt der Host selten dran, läuft das Match trotzdem gleich schnell. Nach dem Ruhezustand springt es nicht weit', () => {
    const r = raum();
    r.host.starten(7);
    for (let s = 0; s <= 10; s++) r.host.weiter(1000 + s * 1500);
    expect(Math.abs(r.host.match!.stand.takt - 900)).toBeLessThanOrEqual(1);
    r.host.weiter(16_000 + 3_600_000);
    expect(r.host.match!.stand.takt).toBeLessThanOrEqual(1201);
  });

  it('geht jemand, spielt der Computer für ihn weiter. Macht der Host zu, erfahren es alle', () => {
    const r = raum();
    r.host.starten(7);
    r.vergehen(1);
    const weg: string[] = [];
    r.ich.beiAbschied = (name) => weg.push(name);
    r.freund.verlassen();
    expect(weg).toEqual(['Freund']);
    expect(r.host.match!.spieler(2).steuerung).toBe('computer');
    r.vergehen(60);
    r.host.schliessen();
    expect(r.ich.enden).toEqual(['schluss']);
    expect(r.freund.enden).toEqual([]);
  });

  it('zum Endstand geht es erst, wenn alle Menschen ausgeschieden sind und es wollen', () => {
    const r = raum('mit');
    r.host.starten(7);
    r.vergehen(0.5);
    for (const g of [r.ich, r.freund]) g.zumEndstand();
    r.vergehen(0.5);
    expect(r.host.match!.stand.phase).not.toBe('ende');
    Object.assign(r.host.match!.stand.teams[0], { leben: 0, platzierung: 4, ausIn: 1 });
    r.vergehen(0.1);
    expect(r.host.match!.stand.phase).toBe('ende');
    expect(r.freund.match!.stand).toEqual(abschrift(r.host.match!.stand));
  });

  it('braucht wenig Leitung', () => {
    const r = raum();
    r.host.starten(3);
    let bytes = 0;
    const alt = r.freund.draht.beiNachricht;
    r.freund.draht.beiNachricht = (t) => { bytes += t.length; alt(t); };
    bisPhase(r, 'kampf');
    bytes = 0;
    r.vergehen(20);
    expect(bytes / 20 / 1024).toBeLessThan(40);
  });
});
