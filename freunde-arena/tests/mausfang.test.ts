import { describe, expect, it } from 'vitest';
import { Doppelzaehler, Faktormesser, Fangplan, SPERRFRIST, Sprungfilter, begrenzen, zeigerform } from '../src/spiel/mausfang';

describe('Zeiger im Bild halten', () => {
  it('bleibt an allen Rändern und Ecken im Bild', () => {
    expect(begrenzen(-50, 300, 1000, 600)).toEqual({ x: 0, y: 300 });
    expect(begrenzen(5000, 300, 1000, 600)).toEqual({ x: 999, y: 300 });
    expect(begrenzen(500, -1, 1000, 600)).toEqual({ x: 500, y: 0 });
    expect(begrenzen(5000, 5000, 1000, 600)).toEqual({ x: 999, y: 599 });
    expect(begrenzen(12.5, 7.25, 1000, 600)).toEqual({ x: 12.5, y: 7.25 });
  });
});

describe('Faktor zwischen movementX und Seite', () => {
  /** Fährt hin und her. `einheit` ist, wie viel movementX je Bildpunkt der Seite meldet. */
  const fahren = (einheit: number, dpr: number, schritte = 60) => {
    const m = new Faktormesser();
    let [geraet, seite] = [0, 0];
    for (let i = 0; i < schritte; i++) {
      const neu = geraet + (i % 20 < 10 ? 1 : -1) * (7 + (i % 5) * 6);
      const c = neu / einheit;
      m.messen(Math.trunc(neu) - Math.trunc(geraet), 0, c - seite, 0, dpr);
      [geraet, seite] = [neu, c];
    }
    return m;
  };
  it('erkennt echte Bildpunkte und Bildpunkte der Seite', () => {
    for (const dpr of [1.25, 1.5, 2]) {
      expect(fahren(dpr, dpr).faktor(dpr)).toBe(1 / dpr);
      expect(fahren(1, dpr).faktor(dpr)).toBe(1);
    }
    expect(fahren(1, 1).faktor(1)).toBe(1);
  });
  it('nimmt bei Skalierung und Seitenzoom zusammen den gemessenen Wert', () => {
    expect(fahren(1.1, 1.375).faktor(1.375)).toBeCloseTo(1 / 1.1, 2);
  });
  it('rät nicht, solange zu wenig gemessen ist oder sich die Skalierung geändert hat', () => {
    expect(new Faktormesser().faktor(1.5)).toBe(1);
    expect(fahren(1.5, 1.5, 3).faktor(1.5)).toBe(1);
    expect(fahren(1.5, 1.5).faktor(1.25)).toBe(1);
  });
  it('lässt sich von Ausreißern und Nullen nicht stören', () => {
    const m = fahren(1.5, 1.5);
    m.messen(900, 0, -3, 0, 1.5);
    m.messen(0, 0, 40, 40, 1.5);
    m.messen(300, 0, -10, 0, 1.5);
    expect(m.faktor(1.5)).toBe(1 / 1.5);
  });
});

describe('Sprungfilter', () => {
  /** Summe aller durchgelassenen Schritte. */
  const summe = (schritte: [number, number, number][], ende = Infinity) => {
    const f = new Sprungfilter();
    const s = { x: 0, y: 0 };
    for (const [x, y, t] of schritte) {
      const p = f.schritt(x, y, t);
      s.x += p.x;
      s.y += p.y;
    }
    const rest = f.abwarten(ende);
    return { x: s.x + rest.x, y: s.y + rest.y };
  };
  it('lässt normale und sehr schnelle echte Bewegungen ganz durch', () => {
    expect(summe([[5, 1, 0], [9, 2, 8], [14, 0, 16]])).toEqual({ x: 28, y: 3 });
    expect(summe([[20, 0, 0], [350, 0, 16], [600, 0, 32], [580, 0, 48], [120, 0, 64]])).toEqual({ x: 1670, y: 0 });
    expect(summe([[-8, 0, 0], [900, 0, 8], [700, 0, 16], [150, 0, 24]])).toEqual({ x: 1742, y: 0 });
  });
  it('wirft einen einzelnen Riesensprung zwischen kleinen Schritten weg', () => {
    expect(summe([[10, 0, 0], [12, 0, 8], [-960, 0, 16], [11, 0, 24], [10, 0, 32]])).toEqual({ x: 43, y: 0 });
    expect(summe([[3, 0, 0], [-960, 0, 8], [4, 1, 16]])).toEqual({ x: 7, y: 1 });
  });
  it('verschluckt keinen echten Wischer, auch wenn das Bild dabei gestockt hat', () => {
    // Ein Ruckler fasst den ganzen Wischer in einen Schritt, danach steht die Maus fast
    expect(summe([[5, 0, 0], [420, 0, 20], [6, 0, 28]])).toEqual({ x: 431, y: 0 });
    expect(summe([[-5, 0, 0], [420, 0, 20], [6, 0, 28]])).toEqual({ x: 421, y: 0 });
  });
  it('hin und gleich wieder zurück gleicht sich aus', () => {
    expect(summe([[4, 0, 0], [-960, 0, 8], [960, 0, 16], [4, 0, 24]])).toEqual({ x: 8, y: 0 });
  });
  it('nach einer Pause zählt ein großer Schritt sofort', () => {
    const f = new Sprungfilter();
    f.schritt(5, 0, 0);
    expect(f.schritt(-800, 0, 300)).toEqual({ x: -800, y: 0 });
  });
  it('kommt nichts mehr nach, zählt der wartende Schritt, aber nur einmal', () => {
    const f = new Sprungfilter();
    f.schritt(5, 0, 0);
    expect(f.schritt(-800, 0, 8)).toEqual({ x: 0, y: 0 });
    expect(f.abwarten(20)).toEqual({ x: 0, y: 0 });
    expect(f.abwarten(70)).toEqual({ x: -800, y: 0 });
    expect(f.abwarten(90)).toEqual({ x: 0, y: 0 });
  });
});

describe('Wann um die Maus gebeten wird', () => {
  const bereit = () => {
    const p = new Fangplan();
    p.wollen(true, 1000);
    return p;
  };
  /** Fragt wie das Spiel in jedem Bild und zählt die Bitten, die der Browser alle ablehnt. */
  const bitten = (p: Fangplan, von: number, bis: number) => {
    const wann: number[] = [];
    for (let t = von; t < bis; t += 16) {
      p.wollen(true, t);
      if (!p.faellig(t)) continue;
      wann.push(t);
      p.bitten(t);
      p.gescheitert(t + 1);
      p.gescheitert(t + 1);
    }
    return wann;
  };
  it('fragt erst, wenn die Maus gewollt ist, und nicht doppelt', () => {
    const p = new Fangplan();
    expect(p.faellig(1000)).toBe(false);
    expect(p.eingabe(1000, true)).toBe(false);
    p.wollen(true, 1000);
    expect(p.faellig(1000)).toBe(true);
    p.bitten(1000);
    expect(p.faellig(1016)).toBe(false);
    expect(p.eingabe(1016, true)).toBe(false);
  });
  it('lehnt der Browser ab, bleibt es bei drei Versuchen mit Abstand, dann hilft der nächste Klick', () => {
    const p = bereit();
    const wann = bitten(p, 1000, 60000);
    expect(wann).toHaveLength(3);
    expect(wann[1] - wann[0]).toBeGreaterThanOrEqual(SPERRFRIST);
    expect(wann[2] - wann[1]).toBeGreaterThan(wann[1] - wann[0]);
    expect(p.eingabe(60000, false)).toBe(true);
    p.bitten(60000);
    p.gescheitert(60001);
    expect(p.faellig(60100)).toBe(false);
    expect(p.faellig(60001 + SPERRFRIST)).toBe(true);
  });
  it('wartet nach Esc die Sperrfrist ab, nach eigenem Freigeben nicht', () => {
    const p = bereit();
    p.bitten(1000);
    p.gelungen();
    p.verloren(5000);
    expect(p.faellig(5100)).toBe(false);
    expect(p.faellig(5000 + SPERRFRIST)).toBe(true);
    p.wollen(false, 7000);
    expect(p.faellig(7000)).toBe(false);
    p.wollen(true, 7100);
    expect(p.faellig(7100)).toBe(true);
  });
  it('hängt nicht, wenn der Browser nie antwortet', () => {
    const p = bereit();
    p.bitten(1000);
    expect(p.faellig(5000)).toBe(false);
    expect(p.faellig(6100)).toBe(true);
  });
  it('eine offene Auswahlliste stört erst der Klick auf die Spielfläche', () => {
    const p = bereit();
    p.listeOeffnen();
    expect(p.faellig(2000)).toBe(false);
    expect(p.eingabe(2000, false)).toBe(false);
    expect(p.eingabe(2100, true)).toBe(true);
  });
});

describe('Zeigerform aus dem Stil', () => {
  it('liest Bild und Spitze, auch mit maskierten Zeichen', () => {
    expect(zeigerform(`url("data:image/svg+xml,%3Csvg d='M3 2'/%3E") 16 14, crosshair`)).toEqual({ bild: "data:image/svg+xml,%3Csvg d='M3 2'/%3E", x: 16, y: 14 });
    expect(zeigerform('url("a\\"b.svg") 3 2, default')).toEqual({ bild: 'a"b.svg', x: 3, y: 2 });
    expect(zeigerform('url(bild.png), auto')).toEqual({ bild: 'bild.png', x: 0, y: 0 });
    expect(zeigerform('pointer')).toBeNull();
  });
});

describe('Doppelt gemeldete Bewegungen', () => {
  /** r = sofort gemeldet, m = gesammelt. Liefert, wo der Zeiger am Ende steht. */
  const laufen = (folge: ['r' | 'm', number][], start: number, breite = 1000) => {
    const z = new Doppelzaehler();
    let x = start;
    for (const [art, dx] of folge) x = begrenzen(x + (art === 'r' ? z.roh(dx, 0) : z.gesammelt(dx, 0)).x, 0, breite, 600).x;
    return x;
  };

  it('kommt die gesammelte Bewegung zu früh, bleibt der Zeiger am Rand und springt nicht', () => {
    expect(laufen([['r', 30], ['m', 60], ['r', 30], ['r', 30], ['m', 30]], 960)).toBe(999);
    expect(laufen([['r', 30], ['m', 30], ['r', 30], ['m', 60], ['r', 30], ['m', 30]], 100)).toBe(190);
  });

  it('ohne schnelle Meldungen zählt die gesammelte, wie in Firefox', () => {
    expect(laufen([['r', 0], ['m', 30], ['r', 0], ['m', -10]], 100)).toBe(120);
  });

  it('beim ersten Mal geht nichts verloren, und nie geht es rückwärts', () => {
    expect(laufen([['m', 20], ['r', 30], ['m', 50]], 100)).toBe(170);
    expect(laufen([['r', 30], ['m', 29]], 100)).toBe(130);
    expect(laufen([['r', 30], ['m', -20]], 100)).toBe(130);
  });
});
