import { describe, expect, it } from 'vitest';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { Gast, type Gastende } from '../src/netz/gast';
import { Gastgeber, STILLE } from '../src/netz/gastgeber';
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
    g.vorstellen(name, champion);
    if (w === 'gegen' && host.mitspieler.length === 2) g.wuenschen({ platz: 2 });
    return Object.assign(g, { enden, draht: b as Leitung });
  };
  const ich = gast('Host', 'aron', 'mit', true);
  const freund = gast('Freund', 'robin', wunsch);
  let zeit = 0;
  /** Lässt Zeit vergehen. Die Gäste spielen dabei alles ab, was ankommt. */
  const vergehen = (sekunden: number, abspielen = true) => {
    for (let i = 0; i < Math.round(sekunden * 60); i++) {
      host.weiter((zeit += TAKT_MS));
      if (i % 60 === 0) for (const g of [ich, freund]) g.lauschen(zeit);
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

  it('jeder sucht sich Team und Champion aus, Vergebenes bekommt er nicht', () => {
    const { host, ich, freund } = raum('mit');
    const lage = () => freund.leute.map((l) => [l.platz, l.name, l.champion, l.host]);
    expect(lage()).toEqual([[0, 'Host', 'aron', true], [1, 'Freund', 'robin', false]]);
    freund.wuenschen({ platz: 5 });
    freund.wuenschen({ champion: 'kev' });
    expect(lage()).toEqual([[0, 'Host', 'aron', true], [5, 'Freund', 'kev', false]]);
    for (const w of [{ platz: 0 }, { platz: 8 }, { platz: -1 }, { platz: 1.5 }, { champion: 'aron' }, { champion: 'test-tank' }]) freund.wuenschen(w);
    expect(lage()).toEqual([[0, 'Host', 'aron', true], [5, 'Freund', 'kev', false]]);
    ich.wuenschen({ platz: 7, champion: 'joel' });
    expect([ich.ich, freund.ich]).toEqual([7, 5]);
    host.starten(3);
    freund.wuenschen({ platz: 2, champion: 'robin' });
    expect(host.mitspieler.map((m) => m.platz)).toEqual([7, 5]);
    expect([5, 7].map((p) => [freund.match!.spieler(p).champion, freund.match!.spieler(p).steuerung])).toEqual([['kev', 'mensch'], ['joel', 'mensch']]);
  });

  it('ist der Champion schon weg, gibt es einen anderen, gleiche Namen bekommen eine Zahl', () => {
    const r = raum();
    const g = r.gast('  Freund\n', 'robin', 'mit');
    const ohne = r.gast('', 'robin', 'mit');
    expect(r.host.mitspieler.map((m) => m.name)).toEqual(['Host', 'Freund', 'Freund 2', 'Gast']);
    expect(new Set(r.host.mitspieler.map((m) => m.champion)).size).toBe(4);
    expect([g, ohne].flatMap((x) => x.enden)).toEqual([]);
  });

  it('nur der Host stellt die Stufe der Computer ein, alle sehen sie', () => {
    const r = raum();
    r.host.stufeSetzen('schwer');
    expect(r.freund.koennen).toBe('schwer');
    r.host.starten(1);
    expect(r.host.match!.spieler(4).koennen).toBe('schwer');
  });

  it('nach dem Endstand ist der Raum wieder offen, und wer weg ist, macht Platz', () => {
    const r = raum();
    r.host.starten(7);
    expect(r.host.laeuft).toBe(true);
    r.freund.verlassen();
    expect(r.host.mitspieler).toHaveLength(2);
    for (const t of [0, 1]) Object.assign(r.host.match!.stand.teams[t], { leben: 0, platzierung: 4 - t, ausIn: 1 });
    r.ich.zumEndstand();
    r.vergehen(0.1);
    expect(r.host.match!.stand.phase).toBe('ende');
    expect(r.host.laeuft).toBe(false);
    expect(r.host.mitspieler).toHaveLength(1);
    const neu = r.gast('Neuer', 'kev', 'mit');
    expect(neu.enden).toEqual([]);
    r.host.starten(8);
    expect(neu.match!.spieler(neu.ich).champion).toBe('kev');
  });

  it('sagt mit Grund ab: andere Fassung, voll, Match läuft', () => {
    const r = raum();
    const [a, b] = kurzerWeg();
    r.host.verbinden(a);
    const antworten: string[] = [];
    b.beiNachricht = (t) => antworten.push(t);
    b.senden(JSON.stringify({ art: 'hallo', protokoll: PROTOKOLL + 1, name: 'Alt', champion: 'kev' }));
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
    expect(Math.abs(r.host.match!.stand.takt - 960)).toBeLessThanOrEqual(1);
    r.host.weiter(16_000 + 3_600_000);
    expect(r.host.match!.stand.takt).toBeLessThanOrEqual(1261);
    expect(r.host.mitspieler.every((m) => m.da)).toBe(true);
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

/** Wie ein Raum mit echter Leitung: Jede Nachricht braucht `verzug` Millisekunden, mal etwas mehr, mal weniger. */
function fern(verzug: number, startwert = 7, champion = 'robin') {
  const host = new Gastgeber('mittel');
  let zeit = 0;
  const post: { wann: number; zu: () => void }[] = [];
  let saat = startwert;
  const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  let tot = false;
  const verbinden = () => {
    const [a, b] = kurzerWeg();
    const [a2, b2] = kurzerWeg();
    const letzte = [0, 0];
    const tragen = (von: Leitung, nach: Leitung, i: number) => {
      von.beiNachricht = (t) => {
        letzte[i] = Math.max(letzte[i], zeit + verzug * (0.9 + zufall() * 0.3));
        post.push({ wann: letzte[i], zu: () => { if (!tot) nach.senden(t); } });
      };
      von.beiEnde = () => post.push({ wann: zeit + verzug, zu: () => nach.schliessen() });
    };
    tragen(b, a2, 0);
    tragen(a2, b, 1);
    host.verbinden(a);
    const g = new Gast(b2);
    g.uhr = () => zeit;
    return g;
  };
  const [x, y] = kurzerWeg();
  host.verbinden(x, true);
  const ich = new Gast(y, true);
  ich.vorstellen('Host', 'aron');
  const r = {
    host, ich, gast: verbinden(), enden: [] as Gastende[], verbinden,
    /** Ab jetzt geht nichts mehr durch, ohne dass es jemand gesagt bekommt. */
    kappen: () => (tot = true),
    heilen: () => (tot = false),
    get zeit() { return zeit; },
    vergehen(sekunden: number, jeTakt: () => void = () => {}) {
      for (let i = 0; i < Math.round(sekunden * 60); i++) {
        zeit += TAKT_MS;
        for (const p of post.filter((q) => q.wann <= zeit)) p.zu();
        post.splice(0, post.length, ...post.filter((q) => q.wann > zeit));
        host.weiter(zeit);
        for (const g of [ich, r.gast]) {
          if (i % 60 === 0) g.lauschen(zeit);
          if (g.match && g.bereit) g.naechster();
        }
        jeTakt();
      }
    },
  };
  r.gast.vorstellen('Freund', champion);
  r.gast.wuenschen({ platz: 2 });
  r.vergehen(1);
  host.starten(startwert);
  r.vergehen(1);
  return r;
}
/** Bringt alle in den Kampf und stellt die anderen drei still in die Ecke. */
function freiesFeld(r: ReturnType<typeof fern>) {
  for (let i = 0; i < 400 && r.host.match!.stand.phase !== 'kampf'; i++) {
    for (const g of [r.ich, r.gast]) g.befehlen([{ art: 'nehmen', platz: g.ich, wahl: 0 }, { art: 'bereit', platz: g.ich }]);
    r.vergehen(0.25);
  }
  const k = r.host.match!.kaempfe.find((x) => x.einheit(2))!;
  k.stand.ereignisse.ring = false;
  for (const e of k.stand.einheiten) if (e.id !== 2) Object.assign(e, k.navigation.naechsterFreierPunkt({ x: 14, z: -10 + e.id }), { steuerung: 'puppe', weg: [] });
  Object.assign(k.einheit(2)!, k.navigation.naechsterFreierPunkt({ x: 0, z: 0 }), { weg: [], auftrag: 'nichts', leben: 1e6, werte: { ...k.einheit(2)!.werte, leben: 1e6 } });
  r.vergehen(4);
  return { echt: k.einheit(2)!, bild: () => r.gast.match!.kaempfe.find((x) => x.einheit(2))!.einheit(2)!, k };
}

describe('Eigene Figur bei langsamer Leitung', () => {
  for (const verzug of [20, 75, 150]) {
    it(`läuft bei ${verzug * 2} ms Laufzeit sofort los, ohne Sprünge, und kommt dort an, wo der Host sie sieht`, () => {
      const r = fern(verzug);
      const { bild, echt } = freiesFeld(r);
      const schritt = echt.werte.tempo / 60;
      let vorher = { x: bild().x, z: bild().z };
      let groesster = 0;
      const messen = () => {
        const b = bild();
        groesster = Math.max(groesster, Math.hypot(b.x - vorher.x, b.z - vorher.z));
        vorher = { x: b.x, z: b.z };
      };
      const gehen = (x: number, z: number) => r.gast.befehlen([{ art: 'bewegen', einheit: 2, ziel: { x, z } }]);
      gehen(3, 1);
      r.vergehen(2, messen);
      groesster = 0;
      const verzoegert: number[] = [];
      for (const [x, z] of [[-3, 2], [2, -3], [-2, -2], [4, 0], [-4, 1]]) {
        const da = { x: bild().x, z: bild().z };
        let takte = 0;
        gehen(x, z);
        while (Math.hypot(bild().x - da.x, bild().z - da.z) < 0.01 && takte < 60) {
          takte++;
          r.vergehen(1 / 60, messen);
        }
        verzoegert.push(takte);
        r.vergehen(1.8, messen);
      }
      // Beim ersten Mal ist die Laufzeit nur geschätzt, danach gemessen. Eine Lücke in der Leitung darf es kurz aufhalten
      expect(verzoegert.filter((t) => t <= 3).length, verzoegert.join()).toBeGreaterThanOrEqual(4);
      expect(groesster).toBeLessThan(schritt * 3.5);
      r.vergehen(1.5);
      expect(Math.hypot(bild().x - echt.x, bild().z - echt.z)).toBeLessThan(0.02);
    });
  }

  it('sagt voraus, wo sie beim Host stehen wird, auch mit vielen Richtungswechseln', () => {
    const r = fern(60);
    const { bild, echt } = freiesFeld(r);
    const spur = new Map<number, { x: number; z: number }>();
    const gesagt: { dann: number; x: number; z: number }[] = [];
    let n = 0;
    r.vergehen(14, () => {
      const t = r.host.match!.stand.takt;
      spur.set(t, { x: echt.x, z: echt.z });
      if (++n % 25 === 0) r.gast.befehlen([{ art: 'bewegen', einheit: 2, ziel: { x: Math.sin(n) * 5, z: Math.cos(n * 1.7) * 4 } }]);
      const { voraus } = r.gast as unknown as { voraus: number };
      if (n > 120) gesagt.push({ dann: r.gast.match!.stand.takt + voraus, x: bild().x, z: bild().z });
    });
    const fehler = gesagt.filter((g) => spur.has(g.dann)).map((g) => Math.hypot(g.x - spur.get(g.dann)!.x, g.z - spur.get(g.dann)!.z)).sort((a, b) => a - b);
    expect(fehler.length).toBeGreaterThan(200);
    expect(fehler[Math.floor(fehler.length * 0.9)]).toBeLessThan(0.25);
  });

  it('eine Betäubung gilt: Die Figur geht zurück zu dem Ort, den der Host kennt', () => {
    const r = fern(75);
    const { bild, echt, k } = freiesFeld(r);
    r.gast.befehlen([{ art: 'bewegen', einheit: 2, ziel: { x: 6, z: 0 } }]);
    r.vergehen(0.6);
    echt.zustaende.push({ art: 'betaeubt', bis: k.stand.takt + 90, staerke: 1, von: 0 });
    r.vergehen(1);
    expect(Math.hypot(bild().x - echt.x, bild().z - echt.z)).toBeLessThan(0.02);
  });

  it('der Stand bleibt trotz Vorschau der des Hosts', () => {
    const r = fern(75);
    freiesFeld(r);
    for (let i = 0; i < 20; i++) {
      r.gast.befehlen([{ art: 'bewegen', einheit: 2, ziel: { x: i % 2 ? 5 : -5, z: 0 } }]);
      r.vergehen(0.3);
    }
    r.gast.befehlen([{ art: 'stopp', einheit: 2 }]);
    r.vergehen(2);
    const { x, z, weg, blickX } = r.host.match!.kaempfe.find((q) => q.einheit(2))!.einheit(2)!;
    expect(abschrift({ x, z, weg, blickX })).toEqual((({ x: a, z: b, weg: c, blickX: d }) => ({ x: a, z: b, weg: c, blickX: d }))(r.gast.match!.kaempfe.find((q) => q.einheit(2))!.einheit(2)!));
  });
});

describe('Abbruch und Wiedereinstieg', () => {
  it('reißt die Leitung, merken es beide, und mit dem Schlüssel geht es auf demselben Platz weiter', () => {
    const r = fern(40);
    const alt = r.gast;
    const enden: Gastende[] = [];
    alt.beiEnde = (g) => enden.push(g);
    const gemeldet: string[] = [];
    r.ich.beiAbschied = (n) => gemeldet.push(`weg ${n}`);
    r.ich.beiRueckkehr = (n) => gemeldet.push(`da ${n}`);
    r.kappen();
    r.vergehen(STILLE + 3);
    expect(enden).toEqual(['verbindung']);
    expect(gemeldet).toEqual(['weg Freund']);
    expect(r.host.match!.spieler(2).steuerung).toBe('computer');
    expect(r.ich.leute.map((l) => l.da)).toEqual([true, false]);
    r.heilen();
    r.gast = r.verbinden();
    r.gast.zurueckkehren(alt.schluessel);
    r.vergehen(1);
    expect(gemeldet).toEqual(['weg Freund', 'da Freund']);
    expect([r.gast.ich, r.host.match!.spieler(2).steuerung]).toEqual([2, 'mensch']);
    expect(r.host.match!.stand.takt - r.gast.match!.stand.takt).toBeLessThan(20);
    r.gast.befehlen([{ art: 'nehmen', platz: 2, wahl: 0 }]);
    r.vergehen(0.5);
    expect(r.host.match!.spieler(2).augments.length).toBeGreaterThan(0);
  });

  it('ist die alte Verbindung noch offen, weicht sie der neuen, ohne um den Platz zu streiten', () => {
    const r = fern(20);
    const enden: Gastende[] = [];
    const alt = r.gast;
    alt.beiEnde = (g) => enden.push(g);
    r.gast = r.verbinden();
    r.gast.zurueckkehren(alt.schluessel);
    r.vergehen(1);
    expect(enden).toEqual(['ersetzt']);
    expect(r.host.match!.spieler(2).steuerung).toBe('mensch');
    expect(r.host.mitspieler).toHaveLength(2);
  });

  it('ein falscher Schlüssel öffnet nichts, und den Platz des Hosts bekommt niemand', () => {
    const r = raum();
    r.host.starten(7);
    for (const s of ['quatsch', '', r.ich.schluessel]) {
      const [a, b] = kurzerWeg();
      r.host.verbinden(a);
      const g = new Gast(b);
      const enden: Gastende[] = [];
      g.beiEnde = (x) => enden.push(x);
      g.zurueckkehren(s);
      expect(enden).toEqual(['vorbei']);
    }
  });

  it('beim nächsten Match ist nur dabei, wer noch da ist', () => {
    const r = raum();
    r.host.starten(7);
    r.vergehen(0.5);
    const { schluessel } = r.freund;
    r.freund.verlassen();
    expect(r.host.mitspieler).toHaveLength(2);
    r.host.starten(8);
    expect(r.host.mitspieler).toHaveLength(1);
    const [a, b] = kurzerWeg();
    r.host.verbinden(a);
    const g = new Gast(b);
    const enden: Gastende[] = [];
    g.beiEnde = (x) => enden.push(x);
    g.zurueckkehren(schluessel);
    expect(enden).toEqual(['vorbei']);
  });
});
