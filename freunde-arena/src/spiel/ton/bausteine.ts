/** Abtastwerte pro Sekunde. */
export const RATE = 44100;
const TAU = Math.PI * 2;

/** Eigener Zufall, damit jeder Klang bei jedem Start gleich klingt. */
export function wuerfel(start: number): () => number {
  let s = (start * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Zeitverlauf aus Stützpunkten [Sekunde, Wert], dazwischen geradlinig. */
export type Verlauf = readonly (readonly [number, number])[];
export function wert(v: Verlauf | number, t: number): number {
  if (typeof v === 'number') return v;
  if (t <= v[0][0]) return v[0][1];
  for (let i = 1; i < v.length; i++) {
    if (t < v[i][0]) {
      const [a, b] = [v[i - 1], v[i]];
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
    }
  }
  return v[v.length - 1][1];
}

/** Schneller Anstieg, danach Abklingen mit `halb` Sekunden Halbwertszeit. */
export const huelle = (t: number, an: number, halb: number): number => (t < 0 ? 0 : t < an ? t / an : 2 ** (-(t - an) / halb));

/** Filter zweiter Ordnung, dessen Frequenz sich während des Klangs ändern darf. */
export class Filter {
  private tief = 0;
  private band = 0;

  /** `guete`: 0,7 ist weich, 10 klingt fast wie ein Ton. */
  schritt(x: number, frequenz: number, guete: number): { tief: number; band: number; hoch: number } {
    const g = Math.tan(Math.PI * Math.min(0.45, frequenz / RATE));
    const k = 1 / guete;
    const hoch = (x - (k + g) * this.band - this.tief) / (1 + g * (g + k));
    const band = this.band + g * hoch;
    const tief = this.tief + g * band;
    this.band = band + g * hoch;
    this.tief = tief + g * band;
    return { tief, band: band * k, hoch };
  }
}

/** Sammelt Klangschichten und mischt sie zu einem fertigen Klang. */
export class Klang {
  readonly daten: Float32Array<ArrayBuffer>;

  constructor(readonly dauer: number, private readonly zufall: () => number) {
    this.daten = new Float32Array(Math.ceil(dauer * RATE));
  }

  private schreiben(ab: number, lang: number, f: (t: number) => number): this {
    const von = Math.max(0, Math.round(ab * RATE));
    const bis = Math.min(this.daten.length, Math.round((ab + lang) * RATE));
    for (let i = von; i < bis; i++) this.daten[i] += f((i - von) / RATE);
    return this;
  }

  /** Ton mit Obertönen. `teile`: Stärke des 1., 2., 3. Teiltons. */
  ton(o: { ab?: number; lang: number; f: Verlauf | number; laut: number; an?: number; halb?: number; teile?: readonly number[]; zittern?: number }): this {
    let phase = 0;
    const teile = o.teile ?? [1];
    return this.schreiben(o.ab ?? 0, o.lang, (t) => {
      phase += (wert(o.f, t) * (1 + (o.zittern ?? 0) * Math.sin(TAU * 5.5 * t))) / RATE;
      let s = 0;
      for (let i = 0; i < teile.length; i++) s += teile[i] * Math.sin(TAU * phase * (i + 1));
      return s * o.laut * huelle(t, o.an ?? 0.003, o.halb ?? 0.08) * Math.min(1, (o.lang - t) / 0.012);
    });
  }

  /** Metallischer Klang: Teiltöne, die nicht zueinander passen, wie bei Münzen und Glocken. */
  metall(o: { ab?: number; lang: number; f: number; laut: number; halb: number; verhaeltnis?: readonly number[] }): this {
    const v = o.verhaeltnis ?? [1, 1.51, 2.32, 3.19, 4.61];
    const p = v.map(() => this.zufall() * TAU);
    return this.schreiben(o.ab ?? 0, o.lang, (t) => {
      let s = 0;
      for (let i = 0; i < v.length; i++) s += Math.sin(TAU * o.f * v[i] * t + p[i]) * huelle(t, 0.001, o.halb / (1 + i * 0.55)) / (1 + i * 0.7);
      return s * o.laut * 0.6 * Math.min(1, (o.lang - t) / 0.012);
    });
  }

  /** Gefiltertes Rauschen: Wind, Papier, Feuer, Aufprall. */
  rauschen(o: { ab?: number; lang: number; f: Verlauf | number; laut: number; an?: number; halb?: number; guete?: number; art?: 'tief' | 'band' | 'hoch'; form?: (t: number) => number }): this {
    const filter = new Filter();
    const art = o.art ?? 'band';
    return this.schreiben(o.ab ?? 0, o.lang, (t) => {
      const x = this.zufall() * 2 - 1;
      const s = filter.schritt(x, wert(o.f, t), o.guete ?? 1.2)[art];
      return s * o.laut * (o.form ? o.form(t) : huelle(t, o.an ?? 0.002, o.halb ?? 0.06)) * Math.min(1, (o.lang - t) / 0.012);
    });
  }

  /** Gezupfte Saite nach Karplus und Strong. */
  saite(o: { ab?: number; lang: number; f: number; laut: number; dumpf?: number }): this {
    const n = Math.max(2, Math.round(RATE / o.f));
    const ring = Array.from({ length: n }, () => this.zufall() * 2 - 1);
    let i = 0;
    const d = o.dumpf ?? 0.5;
    return this.schreiben(o.ab ?? 0, o.lang, (t) => {
      const naechste = (i + 1) % n;
      const s = ring[i];
      ring[i] = (ring[i] * (1 - d) + ring[naechste] * d) * 0.996;
      i = naechste;
      return s * o.laut * Math.min(1, t / 0.0015, (o.lang - t) / 0.03);
    });
  }

  /**
   * Stimme: ein Brummton wie an den Stimmbändern, dazu Rauschen für Zischlaute,
   * durch drei wandernde Resonanzen geformt. Reicht für Laute und Silben.
   */
  stimme(o: { ab?: number; laute: readonly Laut[]; hoehe: Verlauf | number; laut: number; tempo?: number }): this {
    const tempo = o.tempo ?? 1;
    const grenzen: number[] = [];
    let summe = 0;
    for (const l of o.laute) {
      grenzen.push(summe);
      summe += l.lang / tempo;
    }
    const resonanzen = [new Filter(), new Filter(), new Filter()];
    const zisch = new Filter();
    let phase = 0;
    let [stimmhaft, zischt] = [0, 0];
    const f = [500, 1500, 2500];
    let nr = 0;
    let vorher = 0;
    return this.schreiben(o.ab ?? 0, summe, (t) => {
      while (nr < o.laute.length - 1 && t >= grenzen[nr + 1]) nr++;
      const l = o.laute[nr];
      // Weiche Übergänge machen aus einzelnen Lauten Silben
      for (let i = 0; i < 3; i++) f[i] += (l.f[i] - f[i]) * 0.0011;
      stimmhaft += (l.stimme - stimmhaft) * 0.0025;
      zischt += (l.zischen - zischt) * 0.004;
      phase = (phase + (wert(o.hoehe, t) * (1 + 0.012 * Math.sin(TAU * 5.8 * t))) / RATE) % 1;
      // Die Stimmbänder öffnen sich langsam und schließen schnell. Erst das Schließen gibt Obertöne
      const puls = phase < 0.45 ? (1 - Math.cos((Math.PI * phase) / 0.45)) / 2 : phase < 0.58 ? Math.cos((Math.PI * (phase - 0.45)) / 0.26) : 0;
      const quelle = ((puls - vorher) * 14 + (this.zufall() - 0.5) * 0.06) * stimmhaft;
      vorher = puls;
      const s = resonanzen[0].schritt(quelle, f[0], 6).band * 1.2 - resonanzen[1].schritt(quelle, f[1], 9).band * 1.5
        + resonanzen[2].schritt(quelle, f[2], 11).band * 1.3
        + zisch.schritt(this.zufall() * 2 - 1, l.f[2] * 1.9, 1.6).band * zischt * 0.09;
      return s * o.laut * Math.min(1, t / 0.01, (summe - t) / 0.03);
    });
  }

  /** Weiche Übersteuerung macht Aufschläge dichter. */
  saettigen(kraft: number): this {
    for (let i = 0; i < this.daten.length; i++) this.daten[i] = Math.tanh(this.daten[i] * kraft) / Math.tanh(kraft);
    return this;
  }

  /** Kurzer Nachhall aus vier Echos, damit Klänge nicht trocken im Raum stehen. */
  hall(anteil: number): this {
    const quelle = this.daten.slice();
    for (const [sek, stark] of [[0.031, 0.5], [0.047, 0.4], [0.071, 0.3], [0.109, 0.2]] as const) {
      const v = Math.round(sek * RATE);
      for (let i = v; i < this.daten.length; i++) this.daten[i] += (quelle[i - v] * 0.7 + this.daten[i - v] * 0.3) * stark * anteil;
    }
    return this;
  }

  /** Bringt den Klang auf die gewünschte Spitze und blendet das Ende aus. */
  fertig(spitze: number, schleife = false): Float32Array<ArrayBuffer> {
    let max = 1e-9;
    for (const x of this.daten) max = Math.max(max, Math.abs(x));
    const n = this.daten.length;
    const aus = schleife ? 1 : Math.min(n, 0.02 * RATE);
    for (let i = 0; i < n; i++) this.daten[i] *= (spitze / max) * (schleife ? 1 : Math.min(1, (n - 1 - i) / aus));
    return this.daten;
  }
}

/** Ein Laut: drei Resonanzen in Hertz, Dauer in Sekunden, Anteil Stimme und Zischen. */
export interface Laut {
  f: readonly [number, number, number];
  lang: number;
  stimme: number;
  zischen: number;
}
const laut = (f: readonly [number, number, number], lang: number, stimme: number, zischen = 0): Laut => ({ f, lang, stimme, zischen });
/** Die Laute, aus denen das Gebrabbel besteht. */
export const LAUTE = {
  a: laut([760, 1280, 2550], 0.1, 1), e: laut([470, 1900, 2550], 0.09, 1), i: laut([300, 2250, 2950], 0.08, 0.9),
  o: laut([460, 850, 2500], 0.1, 1), u: laut([330, 760, 2350], 0.08, 0.95),
  l: laut([350, 1250, 2650], 0.05, 0.6), n: laut([270, 1500, 2500], 0.05, 0.5), ñ: laut([270, 2150, 2850], 0.07, 0.55),
  r: laut([400, 1350, 1750], 0.03, 0.35), s: laut([300, 1700, 2900], 0.085, 0, 1), t: laut([300, 1700, 2700], 0.035, 0, 0.12),
  p: laut([300, 800, 2300], 0.045, 0, 0.05), k: laut([300, 1600, 2300], 0.045, 0, 0.18), m: laut([260, 1050, 2300], 0.055, 0.5),
  d: laut([300, 1650, 2650], 0.03, 0.3), b: laut([280, 850, 2300], 0.03, 0.3), ' ': laut([400, 1400, 2500], 0.05, 0),
} as const;
export const lautfolge = (text: string): Laut[] => [...text].map((z) => {
  const l = LAUTE[z as keyof typeof LAUTE];
  if (!l) throw new Error(`Für „${z}“ gibt es keinen Laut.`);
  return l;
});
