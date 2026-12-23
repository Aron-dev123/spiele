import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import { KARTEN } from '../src/daten/karten';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand, austritt, eintritt, rechteck, vieleck } from '../src/regeln/geometrie';
import { assBereit, bezahlbar, erstattbar, flugbahn, hat, schadenZufuegen } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';
import { weiter } from './hilfen';

const daten = championNach('julian').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const ass = daten.passive as Extract<typeof daten.passive, { art: 'gezinkt' }>;
const ball = baustein('q', 'geschoss');
const karten = baustein('w', 'geschoss');
const erstattung = baustein('e', 'erstattung');
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Julian (0) steht an `ort`, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitJulian(gegner: [string, number, number][], ort: Punkt = { x: 0, z: 0 }, steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'julian', steuerung }] });
  Object.assign(s.einheit(0)!, { ...ort, ruheBis: 1e9 });
  gegner.forEach(([champion, x, z], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team: 1, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const summe = (m: Ereignis[], ziel: number) => art(m, 'schaden').filter((e) => e.ziel === ziel).reduce((x, e) => x + e.menge, 0);
const VORN = { x: 0, z: 5 };
/** Vor der langen Mauer im Herbsthof, deren Vorderseite bei z = 7,7 liegt. */
const VOR_DER_MAUER = { x: -3, z: 4 };
const MAUER = { x: -3, z: 9 };

describe('Abprallen', () => {
  const kasten = vieleck(rechteck(0, 0, 2, 2, 0));

  it('findet, wo eine Strecke von außen auf ein Vieleck trifft', () => {
    const e = eintritt(kasten, { x: -3, z: 0 }, { x: 3, z: 0 })!;
    expect(e.anteil).toBeCloseTo(2 / 6);
    expect(e.normale.x).toBeCloseTo(-1);
    expect(eintritt(kasten, { x: -3, z: 2 }, { x: 3, z: 2 })).toBeNull();
    expect(eintritt(kasten, { x: -3, z: 0 }, { x: -2, z: 0 })).toBeNull();
    // Wer schon anliegt und wegfliegt, prallt nicht noch einmal ab
    expect(eintritt(kasten, { x: -1, z: 0 }, { x: -3, z: 0 })).toBeNull();
  });

  it('findet, wo eine Strecke den Rand von innen erreicht', () => {
    const a = austritt(kasten, { x: 0, z: 0 }, { x: 0, z: 4 })!;
    expect(a.anteil).toBeCloseTo(0.25);
    expect(a.normale.z).toBeCloseTo(-1);
    expect(austritt(kasten, { x: 0, z: 0 }, { x: 0.5, z: 0.5 })).toBeNull();
  });

  it('hält den Ball auf jeder Karte im Spielfeld und außerhalb der Mauern', () => {
    const zufall = zufallAusStartwert(11);
    for (const karte of KARTEN) {
      const s = Simulation.neu({ startwert: 3, karte: karte.id, belegung: [{ platz: 0, champion: 'julian', steuerung: 'mensch' }] });
      let abpraller = 0;
      for (let i = 0; i < 150; i++) {
        const von = s.navigation.naechsterFreierPunkt({ x: (naechsteZahl(zufall) - 0.5) * 36, z: (naechsteZahl(zufall) - 0.5) * 30 });
        const w = naechsteZahl(zufall) * 2 * Math.PI;
        const bahn = flugbahn(s.navigation, von, { x: Math.cos(w), z: Math.sin(w) }, ball);
        abpraller += bahn.length - 2;
        for (let k = 1; k < bahn.length; k++) {
          // Auf halber Strecke zwischen zwei Abprallern darf nie eine Mauer liegen
          const mitte = { x: (bahn[k - 1].x + bahn[k].x) / 2, z: (bahn[k - 1].z + bahn[k].z) / 2 };
          if (abstand(bahn[k - 1], bahn[k]) > 0.01) expect(s.navigation.aufprall(bahn[k - 1], mitte, ball.radius * 0.98)).toBeNull();
        }
      }
      expect(abpraller, karte.id).toBeGreaterThan(80);
    }
  });
});

describe('Julian: Squashball (Q)', () => {
  it('trifft den ersten Gegner und ist dann weg', () => {
    const s = mitJulian([['test-tank', 0, 3], ['test-schuetze', 0, 5]]);
    const m = wirke(s, 'q', VORN, 1.2);
    expect(art(m, 'schaden').map((e) => e.ziel)).toEqual([1]);
    expect(s.stand.geschosse).toHaveLength(0);
  });

  it('springt von der Mauer ab und trifft von hinten, härter als ohne Abpraller', () => {
    const direkt = summe(wirke(mitJulian([['test-tank', 0, 3]]), 'q', VORN, 1.2), 1);
    const s = mitJulian([['test-tank', -3, 1]], VOR_DER_MAUER);
    const m = wirke(s, 'q', MAUER, 1.5);
    expect(art(m, 'abgesprungen').map((e) => e.mal)).toEqual([1]);
    expect(art(m, 'abgesprungen')[0].normaleZ).toBeCloseTo(-1);
    expect(summe(m, 1)).toBeCloseTo(direkt * (1 + ball.prallt!.mehr), 3);
  });

  it('springt höchstens dreimal ab', () => {
    // Hinter der langen Mauer, zwischen ihr und dem Kartenrand hin und her
    const s = mitJulian([], { x: -3, z: 11.5 });
    const m = wirke(s, 'q', { x: -3, z: 20 }, 5);
    expect(art(m, 'abgesprungen').map((x) => x.mal)).toEqual([1, 2, 3]);
    expect(s.stand.geschosse).toHaveLength(0);
  });

  it('fliegt genau so, wie die Zielanzeige es zeigt', () => {
    const s = mitJulian([], VOR_DER_MAUER);
    const r = { x: -Math.SQRT1_2, z: Math.SQRT1_2 };
    const bahn = flugbahn(s.navigation, VOR_DER_MAUER, r, ball);
    const orte = art(wirke(s, 'q', { x: VOR_DER_MAUER.x + r.x * 5, z: VOR_DER_MAUER.z + r.z * 5 }, 5), 'abgesprungen');
    expect(orte.length).toBeGreaterThan(0);
    orte.forEach((o, i) => expect(abstand(o, bahn[i + 1])).toBeLessThan(1e-6));
  });

  it('geht auch, wenn er direkt an der Mauer steht', () => {
    const s = mitJulian([['test-tank', -3, 3]], { x: -3, z: 7.2 });
    Object.assign(s.einheit(0)!, s.navigation.naechsterFreierPunkt(s.einheit(0)!));
    const m = wirke(s, 'q', MAUER, 1.5);
    expect(art(m, 'abgesprungen')).toHaveLength(1);
    expect(summe(m, 1)).toBeGreaterThan(0);
  });
});

describe('Julian: Falsch gegeben (W)', () => {
  it('betäubt, wer alle drei Karten abbekommt', () => {
    const s = mitJulian([['test-tank', 0, 2]]);
    const m = wirke(s, 'w', VORN, 0.6);
    expect(art(m, 'schaden')).toHaveLength(3);
    expect(art(m, 'alleErwischt')).toHaveLength(1);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(true);
  });

  it('bremst nur, wer weniger Karten abbekommt', () => {
    const s = mitJulian([['test-tank', 0, 5.6]]);
    const m = wirke(s, 'w', VORN, 0.9);
    expect(art(m, 'schaden')).toHaveLength(1);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(false);
  });

  it('verteilt die Karten auch auf mehrere Gegner', () => {
    const [w, d] = [(karten.faecher! / 2) * (Math.PI / 180), 5];
    const s = mitJulian([['test-tank', Math.sin(w) * d, Math.cos(w) * d], ['test-schuetze', 0, d], ['test-kaempfer', -Math.sin(w) * d, Math.cos(w) * d]]);
    const m = wirke(s, 'w', VORN, 0.9);
    expect(art(m, 'schaden').map((e) => e.ziel).sort()).toEqual([1, 2, 3]);
    expect(art(m, 'alleErwischt')).toHaveLength(0);
  });
});

describe('Julian: Steuererstattung (E)', () => {
  it('gibt einen Teil des zuletzt verlorenen Lebens zurück und setzt ihn ab', () => {
    const s = mitJulian([['test-tank', 0, 2]]);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    schadenZufuegen(s, er, ich, 600, 'koerper');
    const verloren = ich.werte.leben - ich.leben;
    expect(erstattbar(s.stand, ich)).toBeCloseTo(verloren * erstattung.anteil);
    const m = wirke(s, 'e', { x: 0, z: -5 }, 0.6);
    expect(art(m, 'erstattet')[0].menge).toBeCloseTo(verloren * erstattung.anteil, 3);
    expect(ich.leben).toBeCloseTo(ich.werte.leben - verloren * (1 - erstattung.anteil), 3);
    expect(ich.z).toBeLessThan(-3.5);
    expect(ich.belege).toHaveLength(0);
  });

  it('nimmt keine Belege an, die älter als vier Sekunden sind', () => {
    const s = mitJulian([['test-tank', 0, 2]]);
    const ich = s.einheit(0)!;
    schadenZufuegen(s, s.einheit(1)!, ich, 600, 'koerper');
    const leben = ich.leben;
    weiter(s, erstattung.dauer + 0.1);
    expect(erstattbar(s.stand, ich)).toBe(0);
    expect(art(wirke(s, 'e', { x: 0, z: -5 }, 0.6), 'erstattet')[0].menge).toBe(0);
    expect(ich.leben).toBe(leben);
  });

  it('zählt nur, was wirklich vom Leben abging, nicht den Schild', () => {
    const s = mitJulian([['test-tank', 0, 2]]);
    const ich = s.einheit(0)!;
    ich.zustaende.push({ art: 'schild', bis: 1e9, staerke: 5000, von: 0 });
    schadenZufuegen(s, s.einheit(1)!, ich, 600, 'koerper');
    expect(erstattbar(s.stand, ich)).toBe(0);
  });
});

describe('Julian: Pflichtworkshop (R)', () => {
  const beginn = (s: Simulation) => wirke(s, 'r', { x: 0, z: 4 }, 1.4);

  it('lässt niemanden im Stuhlkreis zaubern, Schläge und Husch gehen weiter', () => {
    const s = mitJulian([['test-magier', 0, 4], ['test-schuetze', 0, 9]]);
    beginn(s);
    const [drin, draussen] = [s.einheit(1)!, s.einheit(2)!];
    expect(hat(drin, 'stumm')).toBe(true);
    expect(hat(draussen, 'stumm')).toBe(false);
    const m = s.schritt([{ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 0 } }, { art: 'faehigkeit', einheit: 2, taste: 'q', ziel: { x: 0, z: 0 } }]);
    expect(art(m, 'abgelehnt')).toEqual([{ art: 'abgelehnt', einheit: 1, taste: 'q', grund: 'stumm' }]);
    expect(art(m, 'faehigkeitBeginnt').map((e) => e.einheit)).toEqual([2]);
    drin.bereitAb.d = 0;
    expect(art(s.schritt([{ art: 'faehigkeit', einheit: 1, taste: 'd', ziel: { x: 0, z: 9 } }]), 'versetzt')).toHaveLength(1);
  });

  it('unterbricht, wer gerade ausholt', () => {
    const s = mitJulian([['test-magier', 0, 4]]);
    wirke(s, 'r', { x: 0, z: 4 }, daten.faehigkeiten.r.ausholen + baustein('r', 'flaeche').verzoegerung - 0.1);
    s.einheit(1)!.bereitAb.r = 0;
    const m = weiter(s, 0.8, [{ art: 'faehigkeit', einheit: 1, taste: 'r', ziel: { x: 0, z: 0 } }]);
    expect(art(m, 'faehigkeitBeginnt').map((e) => e.einheit)).toEqual([1]);
    expect(art(m, 'abgebrochen').map((e) => e.einheit)).toEqual([1]);
    expect(art(m, 'faehigkeitWirkt')).toHaveLength(0);
  });

  it('gibt die Sprache zurück, sobald man draußen ist', () => {
    const s = mitJulian([['test-magier', 0, 4]]);
    beginn(s);
    Object.assign(s.einheit(1)!, { x: 0, z: 9 });
    weiter(s, 0.8);
    expect(hat(s.einheit(1)!, 'stumm')).toBe(false);
  });

  it('prallt an Unaufhaltsamen ab', () => {
    const s = mitJulian([['test-magier', 0, 4]]);
    s.einheit(1)!.zustaende.push({ art: 'unaufhaltsam', bis: 1e9, staerke: 1, von: 1 });
    beginn(s);
    expect(hat(s.einheit(1)!, 'stumm')).toBe(false);
  });
});

describe('Julian: Ass im Ärmel', () => {
  it('macht jede vierte Fähigkeit umsonst und stärker', () => {
    const s = mitJulian([['test-tank', 0, 3]]);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    er.werte.leben = er.leben = 90000;
    const [schaden, bereit]: [number[], boolean[]] = [[], []];
    for (let i = 0; i < 8; i++) {
      ich.bereitAb.q = 0;
      ich.mana = 300;
      ich.werte.manaProSekunde = 0;
      bereit.push(assBereit(ich));
      const m = wirke(s, 'q', VORN, 1);
      schaden.push(summe(m, 1));
      expect(ich.mana).toBe(bereit[i] ? 300 : 300 - daten.faehigkeiten.q.kosten);
      expect(art(m, 'gezinkt')).toHaveLength(bereit[i] ? 1 : 0);
      expect(art(m, 'assBereit')).toHaveLength(i % ass.n === ass.n - 2 ? 1 : 0);
    }
    expect(bereit).toEqual([false, false, false, true, false, false, false, true]);
    expect(schaden[3]).toBeCloseTo(schaden[0] * (1 + ass.mehr), 3);
    expect(schaden[4]).toBeCloseTo(schaden[0], 3);
  });

  it('geht auch ganz ohne Mana und bleibt beim Abbruch im Ärmel', () => {
    const s = mitJulian([['test-tank', 0, 3]]);
    const ich = s.einheit(0)!;
    Object.assign(ich, { mana: 0, passiv: { zaehler: ass.n - 1, bis: 0 } });
    ich.werte.manaProSekunde = 0;
    expect(bezahlbar(ich, daten.faehigkeiten.q)).toBe(true);
    s.schritt([{ art: 'faehigkeit', einheit: 0, taste: 'q', ziel: VORN }]);
    ich.zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 30, staerke: 1, von: 1 });
    expect(art(weiter(s, 0.6), 'faehigkeitWirkt')).toHaveLength(0);
    expect(assBereit(ich)).toBe(true);
  });

  it('macht auch Karten, Erstattung und Stuhlkreis stärker', () => {
    const mit = (vor: (s: Simulation) => void, taste: Taste, ziel: Punkt, sekunden: number, zaehler: number) => {
      const s = mitJulian([['test-tank', 0, 2]]);
      s.einheit(0)!.passiv.zaehler = zaehler;
      vor(s);
      return { s, m: wirke(s, taste, ziel, sekunden) };
    };
    const nichts = () => {};
    const verletzt = (s: Simulation) => schadenZufuegen(s, s.einheit(1)!, s.einheit(0)!, 500, 'koerper');
    for (const [taste, vor, wert] of [
      ['w', nichts, (m: Ereignis[]) => summe(m, 1)], ['e', verletzt, (m: Ereignis[]) => art(m, 'erstattet')[0].menge], ['r', nichts, (m: Ereignis[]) => art(m, 'schaden')[0].menge],
    ] as const) {
      const [normal, gezinkt] = [0, ass.n - 1].map((z) => wert(mit(vor, taste, { x: 0, z: 2 }, 1.6, z).m));
      expect(gezinkt, taste).toBeCloseTo(normal * (1 + ass.mehr), 3);
    }
  });
});

describe('Julian als Computerspieler', () => {
  it('benutzt alle Fähigkeiten', () => {
    const benutzt = new Set<string>();
    for (let startwert = 1; startwert <= 6; startwert++) {
      const s = Simulation.neu({
        startwert, karte: 'herbsthof',
        belegung: ['julian', 'test-tank', 'test-kaempfer', 'test-magier'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const, ausstattung: { ultimateFrei: true } })),
      });
      for (let i = 0; i < 60 * 45 && s.stand.kampf.phase === 'laeuft'; i++) for (const e of s.schritt([])) if (e.art === 'faehigkeitWirkt' && e.einheit === 0) benutzt.add(e.taste);
    }
    expect([...benutzt].filter((t) => 'qwer'.includes(t)).sort()).toEqual(['e', 'q', 'r', 'w']);
  });
});
