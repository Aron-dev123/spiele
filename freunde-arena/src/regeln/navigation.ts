import {
  type Punkt, type Vieleck, abstand, aufblasen, austritt, eintritt, naechsterPunktAufStrecke, schrumpfen, streckeTrifft,
  streckenSchnitt, tiefeAussen, vieleck,
} from './geometrie';
import { type KartenDaten, umriss } from './karte';

/**
 * Wegfindung über Eckpunkte („Sichtbarkeitsgraph“): Der kürzeste Weg um Mauern
 * läuft immer von Ecke zu Ecke. Die Ecken und ihre freien Verbindungen werden
 * einmal beim Laden der Karte berechnet, danach ist jede Suche sehr schnell und
 * liefert den wirklich kürzesten Weg ohne Zickzack.
 */
const LUFT = 0.01;
/**
 * Wer weniger als diesen Abstand zur Mauer hat, wird für die Wegsuche auf den
 * Rand gerückt. Sonst kann ein winziger Rechenfehler dafür sorgen, dass jede
 * Verbindung von hier aus als versperrt gilt und die Figur festhängt.
 */
const SICHERHEIT = 1e-5;

export class Navigation {
  readonly radius: number;
  /** Hier darf der Mittelpunkt einer Figur nicht hinein. */
  readonly gesperrt: Vieleck[];
  readonly grenze: Vieleck;
  readonly knoten: Punkt[] = [];
  private readonly rand: Vieleck[];
  private readonly nachbarn: { ziel: number; laenge: number }[][] = [];
  private readonly schnittpunkte: Punkt[] = [];
  /** Mauern und Kartenrand für Geschosse, die abprallen, je Geschossradius einmal ausgerechnet. */
  private readonly banden = new Map<number, { mauern: Vieleck[]; grenze: Vieleck }>();

  constructor(private readonly karte: KartenDaten, radius: number) {
    this.radius = radius;
    const formen = karte.hindernisse.map(umriss);
    this.gesperrt = formen.map((f) => aufblasen(f, radius));
    this.rand = formen.map((f) => aufblasen(f, radius + LUFT));
    this.grenze = schrumpfen(vieleck(karte.grenze), radius);

    for (const v of this.rand) for (const p of v.punkte) if (this.istFrei(p)) this.knoten.push(p);
    this.nachbarn = this.knoten.map(() => []);
    for (let i = 0; i < this.knoten.length; i++) {
      for (let j = i + 1; j < this.knoten.length; j++) {
        if (!this.freieSicht(this.knoten[i], this.knoten[j])) continue;
        const laenge = abstand(this.knoten[i], this.knoten[j]);
        this.nachbarn[i].push({ ziel: j, laenge });
        this.nachbarn[j].push({ ziel: i, laenge });
      }
    }

    const alle = [...this.rand, this.grenze];
    for (let i = 0; i < alle.length; i++) {
      for (let j = i + 1; j < alle.length; j++) {
        this.kanten(alle[i], (a, b) =>
          this.kanten(alle[j], (c, d) => {
            const s = streckenSchnitt(a, b, c, d);
            if (s && this.istFrei(s)) this.schnittpunkte.push(s);
          }),
        );
      }
    }
  }

  private kanten(v: Vieleck, f: (a: Punkt, b: Punkt) => void): void {
    for (let i = 0; i < v.punkte.length; i++) f(v.punkte[i], v.punkte[(i + 1) % v.punkte.length]);
  }

  /** Wo prallt eine Kugel auf dem Weg von a nach b zuerst ab? Über Wasser und Lava fliegt sie hinweg. */
  aufprall(a: Punkt, b: Punkt, radius: number): (Punkt & { normale: Punkt }) | null {
    let bande = this.banden.get(radius);
    if (!bande) {
      const mauern = this.karte.hindernisse.filter((h) => h.art !== 'becken').map((h) => aufblasen(umriss(h), radius));
      bande = { mauern, grenze: schrumpfen(vieleck(this.karte.grenze), radius) };
      this.banden.set(radius, bande);
    }
    let bester = austritt(bande.grenze, a, b);
    for (const v of bande.mauern) {
      if (Math.max(a.x, b.x) < v.minX || Math.min(a.x, b.x) > v.maxX || Math.max(a.z, b.z) < v.minZ || Math.min(a.z, b.z) > v.maxZ) continue;
      const e = eintritt(v, a, b);
      if (e && (!bester || e.anteil < bester.anteil)) bester = e;
    }
    return bester && { x: a.x + (b.x - a.x) * bester.anteil, z: a.z + (b.z - a.z) * bester.anteil, normale: bester.normale };
  }

  /** Kann hier eine Figur stehen? `luft` ist der verlangte Abstand zur Mauer. */
  istFrei(p: Punkt, luft = -1e-6): boolean {
    if (tiefeAussen(this.grenze, p) > 1e-6) return false;
    for (const v of this.gesperrt) {
      if (p.x <= v.minX || p.x >= v.maxX || p.z <= v.minZ || p.z >= v.maxZ) continue;
      if (tiefeAussen(v, p) < luft) return false;
    }
    return true;
  }

  freieSicht(a: Punkt, b: Punkt): boolean {
    for (const v of this.gesperrt) if (streckeTrifft(v, a, b)) return false;
    return true;
  }

  /** Nächstgelegener Punkt, an dem eine Figur stehen kann. */
  naechsterFreierPunkt(p: Punkt, luft?: number): Punkt {
    if (this.istFrei(p, luft)) return { x: p.x, z: p.z };
    let bester: Punkt | null = null;
    let weite = Infinity;
    const pruefen = (q: Punkt) => {
      const d = abstand(p, q);
      if (d < weite && this.istFrei(q, luft)) {
        weite = d;
        bester = q;
      }
    };
    for (const v of [...this.rand, this.grenze]) {
      this.kanten(v, (a, b) => pruefen(naechsterPunktAufStrecke(a, b, p)));
    }
    for (const s of this.schnittpunkte) pruefen(s);
    if (!bester) throw new Error('Die Karte hat keinen freien Punkt.');
    return { x: (bester as Punkt).x, z: (bester as Punkt).z };
  }

  /**
   * Kürzester Weg als Liste von Wegpunkten ohne den Startpunkt. Ein Ziel in
   * einer Mauer wird auf den nächsten freien Punkt gelegt.
   */
  findeWeg(vonRoh: Punkt, nachRoh: Punkt): Punkt[] {
    const von = this.naechsterFreierPunkt(vonRoh, SICHERHEIT);
    const nach = this.naechsterFreierPunkt(nachRoh, SICHERHEIT);
    // Steht die Figur nach einem Stoß in einer Mauer, geht es zuerst hinaus.
    const hinaus = abstand(vonRoh, von) > 1e-4 ? [von] : [];
    if (abstand(von, nach) < 1e-4) return hinaus;
    if (this.freieSicht(von, nach)) return [...hinaus, nach];

    // A*-Suche. Index n ist der Start, n + 1 das Ziel.
    const n = this.knoten.length;
    const kosten = new Float64Array(n + 2).fill(Infinity);
    const schaetzung = new Float64Array(n + 2).fill(Infinity);
    const vorher = new Int32Array(n + 2).fill(-1);
    const fertig = new Uint8Array(n + 2);
    const zumZiel = new Float64Array(n).fill(Infinity);
    for (let i = 0; i < n; i++) {
      if (this.freieSicht(this.knoten[i], nach)) zumZiel[i] = abstand(this.knoten[i], nach);
    }
    const melden = (i: number, k: number, ueber: number, rest: number) => {
      if (k >= kosten[i] - 1e-12) return;
      kosten[i] = k;
      schaetzung[i] = k + rest;
      vorher[i] = ueber;
    };
    kosten[n] = 0;
    fertig[n] = 1;
    for (let i = 0; i < n; i++) {
      if (this.freieSicht(von, this.knoten[i])) {
        melden(i, abstand(von, this.knoten[i]), n, abstand(this.knoten[i], nach));
      }
    }
    for (;;) {
      let i = -1;
      for (let k = 0; k < n + 2; k++) {
        if (!fertig[k] && schaetzung[k] < Infinity && (i < 0 || schaetzung[k] < schaetzung[i])) i = k;
      }
      if (i < 0) return []; // Ziel nicht erreichbar
      if (i === n + 1) break;
      fertig[i] = 1;
      if (zumZiel[i] < Infinity) melden(n + 1, kosten[i] + zumZiel[i], i, 0);
      for (const k of this.nachbarn[i]) {
        if (!fertig[k.ziel]) melden(k.ziel, kosten[i] + k.laenge, i, abstand(this.knoten[k.ziel], nach));
      }
    }
    const weg: Punkt[] = [nach];
    for (let i = vorher[n + 1]; i !== n; i = vorher[i]) {
      weg.push({ x: this.knoten[i].x, z: this.knoten[i].z });
    }
    return [...hinaus, ...weg.reverse()];
  }
}
