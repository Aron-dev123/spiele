import { describe, expect, it } from 'vitest';
import { KARTEN } from '../src/daten/karten';
import { type Punkt, abstand, naechsterPunktAufStrecke, tiefeAussen, vieleck } from '../src/regeln/geometrie';
import { type KartenDaten, TEIL_LAENGE, umriss } from '../src/regeln/karte';
import { karteNach } from '../src/daten/karten';
import { Navigation } from '../src/regeln/navigation';
import { FIGUREN_RADIUS, navigationFuer } from '../src/regeln/simulation';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';

const leer = (h: KartenDaten['hindernisse']): KartenDaten => ({
  id: 'test', stil: 'herbst', name: 'Test', beschreibung: '', hindernisse: h, buesche: [], beete: [], knallerbsen: [], portale: [], startfelder: [],
  grenze: [{ x: -10, z: -10 }, { x: 10, z: -10 }, { x: 10, z: 10 }, { x: -10, z: 10 }],
});
const laenge = (von: Punkt, weg: Punkt[]) => weg.reduce((s, p, i) => s + abstand(i ? weg[i - 1] : von, p), 0);

/** Wahrer Abstand eines Punkts zu einem Vieleck (0 im Inneren). */
function echterAbstand(v: ReturnType<typeof vieleck>, p: Punkt): number {
  if (tiefeAussen(v, p) <= 0) return 0;
  return Math.min(...v.punkte.map((a, i) => abstand(p, naechsterPunktAufStrecke(a, v.punkte[(i + 1) % v.punkte.length], p))));
}

describe('Wegfindung', () => {
  it('läuft ohne Hindernis geradeaus', () => {
    const n = new Navigation(leer([]), 0.5);
    expect(n.findeWeg({ x: -5, z: 0 }, { x: 5, z: 0 })).toEqual([{ x: 5, z: 0 }]);
  });

  it('umgeht eine Mauer auf dem kürzesten Weg', () => {
    const n = new Navigation(leer([{ art: 'mauer', id: 'm', x: 0, z: 1, laenge: 6, grad: 90, teile: [] }]), 0.5);
    const von = { x: -5, z: 0 };
    const weg = n.findeWeg(von, { x: 5, z: 0 });
    expect(weg.length).toBeGreaterThan(1);
    // Mauer reicht von z = -2 bis 4, der kürzere Weg führt also oben herum
    expect(Math.min(...weg.map((p) => p.z))).toBeLessThan(-2.4);
    expect(Math.max(...weg.map((p) => p.z))).toBeLessThanOrEqual(0);
    // Geometrisch kürzester Weg: zwei Geraden und zwei Achtelbögen mit Radius 0,5 um die Mauerecken
    const kante = Math.hypot(4.5, 2);
    const gerade = Math.sqrt(kante * kante - 0.25);
    const bogen = 0.5 * (Math.asin(0.5 / kante) + Math.atan2(2, 4.5));
    expect(laenge(von, weg)).toBeGreaterThan(2 * gerade + 2 * bogen + 1);
    expect(laenge(von, weg)).toBeLessThan(2 * gerade + 2 * bogen + 1 + 0.1);
  });

  it('legt ein Ziel in der Mauer oder außerhalb auf den nächsten freien Punkt', () => {
    const n = new Navigation(leer([{ art: 'mauer', id: 'm', x: 0, z: 0, laenge: 6, grad: 0, teile: [] }]), 0.5);
    const p = n.naechsterFreierPunkt({ x: 1, z: 0.2 });
    expect(p.x).toBeCloseTo(1, 3);
    expect(p.z).toBeCloseTo(1.01, 3);
    expect(n.naechsterFreierPunkt({ x: 50, z: 3 })).toEqual({ x: 9.5, z: 3 });
  });

  it('bleibt stehen, wenn das Ziel schon erreicht ist', () => {
    const n = new Navigation(leer([]), 0.5);
    expect(n.findeWeg({ x: 1, z: 1 }, { x: 1, z: 1 })).toEqual([]);
  });

  it('führt aus einer Mauer heraus, wenn die Figur hineingestoßen wurde', () => {
    const n = new Navigation(leer([{ art: 'mauer', id: 'm', x: 0, z: 0, laenge: 6, grad: 0, teile: [] }]), 0.5);
    const weg = n.findeWeg({ x: 0, z: 0.3 }, { x: 0, z: 5 });
    expect(weg[0].z).toBeCloseTo(1.01, 3);
    expect(weg.at(-1)).toEqual({ x: 0, z: 5 });
  });
});

describe.each(KARTEN.map((k) => [k.name, k] as const))('Karte %s', (_, karte) => {
  const n = navigationFuer(karte);
  const formen = karte.hindernisse.map(umriss);

  it('hat freie Startfelder', () => {
    for (const seite of karte.startfelder) for (const p of seite) expect(n.istFrei(p)).toBe(true);
  });

  it('hat Mauern, deren Aussehen zur Sperrfläche passt', () => {
    for (const h of karte.hindernisse) {
      if (h.art === 'mauer') expect(h.teile.reduce((s, t) => s + TEIL_LAENGE[t], 0), h.id).toBe(h.laenge);
    }
  });

  it('ist für beide Seiten gleich (180° gedreht)', () => {
    const z = zufallAusStartwert(7);
    for (let i = 0; i < 2000; i++) {
      const p = { x: naechsteZahl(z) * 40 - 20, z: naechsteZahl(z) * 32 - 16 };
      expect(n.istFrei(p)).toBe(n.istFrei({ x: -p.x, z: -p.z }));
    }
  });

  it('hält auf 1500 zufälligen Wegen überall Abstand zu Mauern', () => {
    const z = zufallAusStartwert(42);
    for (let i = 0; i < 1500; i++) {
      const roh = () => ({ x: naechsteZahl(z) * 44 - 22, z: naechsteZahl(z) * 36 - 18 });
      const von = n.naechsterFreierPunkt(roh());
      const ziel = roh();
      const weg = n.findeWeg(von, ziel);
      const ende = weg.at(-1) ?? von;
      expect(abstand(ende, n.naechsterFreierPunkt(ziel))).toBeLessThan(1e-3);
      let a = von;
      for (const b of weg) {
        const teile = Math.max(1, Math.ceil(abstand(a, b) / 0.2));
        for (let k = 0; k <= teile; k++) {
          const p = { x: a.x + ((b.x - a.x) * k) / teile, z: a.z + ((b.z - a.z) * k) / teile };
          for (const f of formen) {
            if (tiefeAussen(f, p) < 1) expect(echterAbstand(f, p)).toBeGreaterThan(FIGUREN_RADIUS - 1e-4);
          }
        }
        a = b;
      }
    }
  });

  it('ist nie länger als ein unabhängig gerechneter Rasterweg', () => {
    // Dijkstra auf einem Raster von 25 cm als Gegenprobe
    const s = 0.25;
    const bx = 160;
    const bz = 130;
    const ort = (i: number) => ({ x: (i % bx) * s - 20, z: Math.floor(i / bx) * s - 16.25 });
    const frei = Array.from({ length: bx * bz }, (_, i) => n.istFrei(ort(i)));
    const z = zufallAusStartwert(5);
    for (let lauf = 0; lauf < 6; lauf++) {
      let start = 0;
      do start = Math.floor(naechsteZahl(z) * bx * bz); while (!frei[start]);
      const weite = new Float64Array(bx * bz).fill(Infinity);
      weite[start] = 0;
      const eimer: number[][] = [[start]];
      for (let e = 0; e < eimer.length; e++) {
        for (const i of eimer[e] ?? []) {
          if (Math.floor(weite[i] / s) < e) continue;
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const x = (i % bx) + dx;
            const y = Math.floor(i / bx) + dz;
            const k = y * bx + x;
            if (x < 0 || x >= bx || y < 0 || y >= bz || !frei[k] || !n.freieSicht(ort(i), ort(k))) continue;
            const w = weite[i] + s * Math.sqrt(dx * dx + dz * dz);
            if (w < weite[k] - 1e-9) {
              weite[k] = w;
              (eimer[Math.floor(w / s)] ??= []).push(k);
            }
          }
        }
      }
      for (let i = 0; i < bx * bz; i += 7) {
        if (!frei[i] || i === start) continue;
        const l = laenge(ort(start), n.findeWeg(ort(start), ort(i)));
        expect(weite[i]).toBeLessThan(Infinity); // keine abgeschnittenen Ecken auf der Karte
        expect(l).toBeLessThanOrEqual(weite[i] + 1e-6);
        expect(l).toBeGreaterThan(weite[i] / 1.0824 - 0.6); // Rasterwege sind höchstens 8,2 % länger
      }
    }
  });

  it('rechnet einen Weg in weniger als einer Millisekunde', () => {
    const z = zufallAusStartwert(3);
    const t = performance.now();
    for (let i = 0; i < 2000; i++) {
      n.findeWeg(
        { x: naechsteZahl(z) * 30 - 15, z: naechsteZahl(z) * 24 - 12 },
        { x: naechsteZahl(z) * 30 - 15, z: naechsteZahl(z) * 24 - 12 },
      );
    }
    expect((performance.now() - t) / 2000).toBeLessThan(1);
  });

  it('findet auch dann einen Weg, wenn die Figur haarfein in einer Mauerkante steht', () => {
    const n = navigationFuer(karteNach('herbsthof'));
    const ziele = [{ x: -16, z: 2 }, { x: 16, z: -2 }, { x: 0, z: 0 }];
    let geprueft = 0;
    for (const v of n.gesperrt) {
      v.punkte.forEach((a, i) => {
        const b = v.punkte[(i + 1) % v.punkte.length];
        for (const tiefe of [-5e-7, 0, 5e-7]) {
          const p = {
            x: (a.x + b.x) / 2 + v.normalen[i].x * tiefe,
            z: (a.z + b.z) / 2 + v.normalen[i].z * tiefe,
          };
          if (!n.istFrei(p)) continue;
          for (const z of ziele) {
            geprueft++;
            expect(n.findeWeg(p, z).length, `von ${p.x}, ${p.z}`).toBeGreaterThan(0);
            expect(n.findeWeg(z, p).length, `nach ${p.x}, ${p.z}`).toBeGreaterThan(0);
          }
        }
      });
    }
    expect(geprueft).toBeGreaterThan(200);
  });
});
