import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from '../src/daten/champions';
import { ALLE_TASTEN } from '../src/daten/faehigkeiten';
import { empfehlungen, itemNach } from '../src/daten/items';
import { STUFEN } from '../src/regeln/computer';
import { computerEinkauf } from '../src/regeln/einkauf';
import { Match, type Spieler, matchBelegung } from '../src/regeln/match';
import { PING, Simulation } from '../src/regeln/simulation';
import { type Ereignis, KOENNEN, type Koennen, type Platzbelegung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const art = <A extends Ereignis['art']>(e: Ereignis[], a: A) => e.filter((x): x is Extract<Ereignis, { art: A }> => x.art === a);
const abstand = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Platz 0 ist ein Mensch, alle anderen spielt der Computer auf der angegebenen Stufe. */
function aufstellen(plaetze: [platz: number, champion: string, x: number, z: number][], koennen: Koennen, startwert = 1): Simulation {
  return Simulation.neu({
    startwert, karte: 'herbsthof', idNachPlatz: true,
    belegung: plaetze.map(([platz, champion, x, z]): Platzbelegung => ({ platz, champion, steuerung: platz === 0 ? 'mensch' : 'computer', koennen, ort: { x, z } })),
  });
}

describe('Stufen', () => {
  it('unterscheiden sich in Reaktion und Zielen, aber nicht in den Werten', () => {
    const werte = KOENNEN.map((k) => aufstellen([[0, 'aron', -5, 0], [2, 'robin', 5, 0]], k).einheit(2)!.werte);
    expect(werte[1]).toEqual(werte[0]);
    expect(werte[2]).toEqual(werte[0]);
    const [l, m, s] = KOENNEN.map((k) => STUFEN[k]);
    expect(l.reaktion).toBeGreaterThan(m.reaktion);
    expect(m.reaktion).toBeGreaterThan(s.reaktion);
    // Auch Schwer reagiert nicht schneller als ein geübter Mensch: 12 Takte sind 0,2 Sekunden
    expect(s.reaktion).toBeGreaterThanOrEqual(12);
    expect(l.zielfehler).toBeGreaterThan(m.zielfehler);
    expect(m.zielfehler).toBeGreaterThan(s.zielfehler);
  });

  it('weichen Geschossen desto öfter aus, je höher die Stufe ist', () => {
    const treffer = KOENNEN.map((koennen) => {
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const s = aufstellen([[0, 'aron', -4, 0], [2, 'test-tank', 4, 0]], koennen, i + 1);
        const e = s.einheit(2)!;
        expect(s.navigation.freieSicht(s.einheit(0)!, e)).toBe(true);
        e.computer.denktAb = 0;
        e.ruheBis = 1e9;
        const m = weiter(s, 1.2, [{ art: 'faehigkeit', einheit: 0, taste: 'q', ziel: { x: e.x, z: e.z } }]);
        n += art(m, 'schaden').filter((x) => x.ziel === 2).length;
      }
      return n;
    });
    expect(treffer[0]).toBeGreaterThan(treffer[2] + 8);
    expect(treffer[1]).toBeGreaterThan(treffer[2]);
    // Unmöglich zu treffen ist aber niemand
    expect(treffer[2]).toBeGreaterThan(5);
  });

  it('Schwer schlägt Leicht deutlich, bei gleichen Champions und getauschten Seiten', () => {
    let siege = 0;
    for (let i = 0; i < 24; i++) {
      const gut = i % 2;
      const s = Simulation.neu({
        startwert: i + 1, karte: 'herbsthof', idNachPlatz: true,
        belegung: ['test-kaempfer', 'test-schuetze', 'test-kaempfer-2', 'test-schuetze-2'].map((champion, platz) => ({ platz, champion, steuerung: 'computer' as const, koennen: Math.floor(platz / 2) === gut ? 'schwer' as const : 'leicht' as const })),
      });
      for (let t = 0; t < 60 * 150 && s.stand.kampf.phase !== 'vorbei'; t++) s.schritt([]);
      if (s.stand.kampf.sieger === gut) siege++;
    }
    expect(siege).toBeGreaterThanOrEqual(17);
  });

  it('Leicht und Mittel zögern zwischen den Schlägen, Schwer und der Partner eines Menschen nicht', () => {
    // Zwei stehen sich Schlag auf Schlag gegenüber, der Gegner hält still und stirbt nicht
    const schlaege = (koennen: Koennen, mitMensch = false) => {
      const s = aufstellen([[0, 'test-kaempfer', 0, 0], [1, 'test-schuetze', -9, 0], [2, 'test-tank', 1.4, 0]], koennen, 5);
      s.steuerungSetzen(0, 'computer');
      s.steuerungSetzen(2, 'mensch');
      if (mitMensch) s.steuerungSetzen(1, 'mensch');
      for (const id of [1, 2]) s.einheit(id)!.ruheBis = 1e9;
      for (const t of ALLE_TASTEN) s.einheit(0)!.bereitAb[t] = 1e9;
      let n = 0;
      for (let t = 0; t < 60 * 12; t++) {
        s.einheit(2)!.leben = s.einheit(2)!.werte.leben;
        n += s.schritt([]).filter((e) => e.art === 'angriffBeginnt' && e.einheit === 0).length;
      }
      return n;
    };
    const [leicht, mittel, schwer] = [schlaege('leicht'), schlaege('mittel'), schlaege('schwer')];
    expect(leicht).toBeLessThan(mittel);
    expect(mittel).toBeLessThan(schwer);
    expect(leicht).toBeGreaterThan(schwer * 0.3);
    expect(schlaege('mittel', true)).toBeGreaterThanOrEqual(schwer - 1);
  });

  it('wissen nichts von einem Gegner im Gebüsch, auch nicht auf Schwer', () => {
    // Zwei Kämpfe, die sich nur darin unterscheiden, wo der Unsichtbare im Gebüsch steht
    const spielen = (dx: number) => {
      const s = aufstellen([[0, 'aron', -4.6 + dx, 6.3], [2, 'test-schuetze', 9, -2]], 'schwer', 7);
      // Wer im Gebüsch steht, steht erst nach dem ersten Takt fest
      s.einheit(2)!.computer.denktAb = 2;
      const weg: number[] = [];
      for (let t = 0; t < 90; t++) {
        s.schritt([]);
        expect(s.einheit(0)!.busch).toBeTruthy();
        weg.push(s.einheit(2)!.x, s.einheit(2)!.z);
      }
      return weg;
    };
    expect(spielen(0.5)).toEqual(spielen(0));
  });
});

describe('Zeichen an den Partner', () => {
  const platz = (koennen: Koennen = 'mittel') => aufstellen([[0, 'test-tank', -4, 2], [1, 'test-schuetze', -5, 4], [2, 'test-kaempfer', 2, 2], [3, 'test-magier', 2, 6]], koennen, 3);
  const still = (s: Simulation) => {
    for (const id of [2, 3]) s.steuerungSetzen(id, 'mensch');
    for (const id of [0, 2, 3]) s.einheit(id)!.ruheBis = 1e9;
    return s;
  };

  it('„Angriff“ auf einen Gegner: Der Partner greift genau den an', () => {
    for (const wen of [2, 3]) {
      const s = still(platz());
      const g = s.einheit(wen)!;
      const m = weiter(s, 4, [{ art: 'ping', einheit: 0, was: 'angriff', ziel: { x: g.x + 0.4, z: g.z } }]);
      expect(art(m, 'ping')).toEqual([expect.objectContaining({ einheit: 0, was: 'angriff', gegner: wen })]);
      const schlaege = art(m, 'angriffBeginnt').filter((x) => x.einheit === 1);
      expect(schlaege.length).toBeGreaterThan(1);
      expect(schlaege.slice(1).every((x) => x.ziel === wen)).toBe(true);
    }
  });

  it('„Rückzug“: Der Partner kommt zurück', () => {
    const mit = still(platz());
    const ohne = still(platz());
    for (const s of [mit, ohne]) {
      Object.assign(s.einheit(0)!, { x: -14, z: 0 });
      Object.assign(s.einheit(1)!, { x: -3, z: 2 });
    }
    weiter(ohne, 2.5);
    weiter(mit, 2.5, [{ art: 'ping', einheit: 0, was: 'rueckzug', ziel: { x: -14, z: 0 } }]);
    const weit = (s: Simulation) => abstand(s.einheit(0)!, s.einheit(1)!);
    expect(weit(mit)).toBeLessThan(weit(ohne) - 2);
  });

  it('„Rückzug“ klappt mit jedem Freund, auch mitten im Kampf. Eine laufende Ultimate bringt er zu Ende', () => {
    let gekommen = 0;
    const orte = [[-1, 2], [3, 1], [0, -2], [2, 3]] as const;
    for (const c of CHAMPIONS) for (const [x, z] of orte) {
      const s = still(aufstellen([[0, 'test-tank', -9, 0], [1, c.id, x, z], [2, 'test-kaempfer', 1, 0], [3, 'test-magier', 13, -9]], 'mittel', 3));
      weiter(s, 3);
      s.schritt([{ art: 'ping', einheit: 0, was: 'rueckzug', ziel: { x: -9, z: 0 } }]);
      let da = false;
      while (!da && s.stand.takt < s.einheit(0)!.ping!.bis) {
        s.schritt([]);
        da = abstand(s.einheit(0)!, s.einheit(1)!) < 4.5;
      }
      gekommen += Number(da);
    }
    expect(gekommen / (CHAMPIONS.length * orte.length)).toBeGreaterThan(0.85);
  });

  it('gelten nur kurz, nicht für Gegner und nicht im Sekundentakt', () => {
    const s = still(platz());
    const m = weiter(s, 1, [{ art: 'ping', einheit: 0, was: 'angriff', ziel: { x: 0, z: 0 } }]);
    expect(art(m, 'ping')[0].gegner).toBeLessThan(0);
    const { bis, seit } = s.einheit(0)!.ping!;
    expect((bis - seit) / 60).toBeCloseTo(PING.angriff, 1);
    // Zwei Zeichen im selben Augenblick: nur eins zählt
    const viele = s.schritt([1, 2, 3].map(() => ({ art: 'ping' as const, einheit: 0, was: 'rueckzug' as const, ziel: { x: 1, z: 1 } })));
    expect(art(viele, 'ping')).toHaveLength(1);
    // Unsinn wird überhört
    expect(art(s.schritt([{ art: 'ping', einheit: 0, was: 'tanzen' as never, ziel: { x: 1, z: 1 } }, { art: 'ping', einheit: 0, was: 'angriff', ziel: { x: NaN, z: 1 } }]), 'ping')).toHaveLength(0);
  });
});

describe('Einkauf nach Stufe', () => {
  const spieler = (koennen: Koennen, champion = 'cedi', gold = 3000, startwert = 1): Spieler => {
    const m = Match.neu({ startwert, belegung: matchBelegung(startwert, champion, null, koennen).map((b) => ({ ...b, steuerung: 'computer' as const })) });
    const s = m.stand.spieler.find((x) => x.champion === champion)!;
    return Object.assign(s, { gold, items: [], angebot: null });
  };
  const erstes = (koennen: Koennen, gegner: { champion: string; items: string[] }[] = [], champion = 'cedi') => {
    const zahl: Record<string, number> = {};
    for (let i = 1; i <= 60; i++) {
      const b = computerEinkauf(spieler(koennen, champion, 3000, i), 5, gegner);
      if (b.art === 'kaufen') zahl[b.item] = (zahl[b.item] ?? 0) + 1;
    }
    return zahl;
  };

  it('Mittel hält sich an den Einkaufszettel, Leicht greift irgendwo ins Regal', async () => {
    const { championNach } = await import('../src/daten/champions');
    const zettel = empfehlungen(championNach('cedi'));
    const anteil = (z: Record<string, number>) => Object.entries(z).reduce((s, [id, n]) => s + (zettel.includes(id) ? n : 0), 0) / Object.values(z).reduce((a, b) => a + b, 0);
    expect(anteil(erstes('mittel'))).toBeGreaterThan(0.7);
    expect(anteil(erstes('leicht'))).toBeLessThan(anteil(erstes('mittel')) - 0.15);
  });

  it('Schwer kauft gegen Zauberer mehr Magieresistenz als gegen Schläger', () => {
    const schutz = (gegner: string[], wert: 'ruestung' | 'widerstand') =>
      Object.entries(erstes('schwer', gegner.map((champion) => ({ champion, items: [] })), 'kev')).reduce((s, [id, n]) => s + n * (itemNach(id).werte?.[wert] ?? 0), 0);
    expect(schutz(['aron', 'julian'], 'widerstand')).toBeGreaterThan(schutz(['robin', 'cedi'], 'widerstand'));
    expect(schutz(['robin', 'cedi'], 'ruestung')).toBeGreaterThan(schutz(['aron', 'julian'], 'ruestung'));
  });

  it('merkt sich die Stufe für Gegner und Partner und übersteht das Speichern', () => {
    const m = Match.neu({ startwert: 4, belegung: matchBelegung(4, 'aron', 'robin', 'schwer') });
    expect(m.stand.spieler.every((s) => s.koennen === 'schwer')).toBe(true);
    expect(Match.laden(m.speichern()).stand.spieler.every((s) => s.koennen === 'schwer')).toBe(true);
    expect(matchBelegung(4, 'aron', 'robin').every((b) => b.koennen === 'mittel')).toBe(true);
  });
});
