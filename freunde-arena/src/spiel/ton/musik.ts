import type { Einstellungen } from '../einstellungen';

export type Stueckname = 'menue' | 'laden' | 'kampf' | 'festzelt';
type Instrument = 'floete' | 'zupf' | 'glocke' | 'blech' | 'bass' | 'tuba' | 'teppich' | 'akkord' | 'trommel' | 'klatsch' | 'becken';

/** Eine Note: Beginn und Länge in Schlägen, Tonhöhe als Halbton über C0. */
export interface Note { ab: number; lang: number; ton: number }
export interface Stimme {
  instrument: Instrument;
  laut: number;
  noten: Note[];
  /** Setzt erst ein, wenn es spannend wird: 0 immer, 1 im laufenden Kampf, 2 im Ring. */
  ab: number;
  /** Spielt nur bei jedem zweiten Durchgang, damit die Melodie nicht nervt. */
  jedesZweiteMal?: boolean;
}
export interface Stueck {
  /** Schläge in der Minute. */
  tempo: number;
  /** Länge eines Durchgangs in Schlägen. */
  schlaege: number;
  laut: number;
  stimmen: Stimme[];
}

const STAMMTOENE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hoehe = (name: string): number => {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Diese Note gibt es nicht: ${name}`);
  return STAMMTOENE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + Number(m[3]) * 12;
};

/** Liest „E5/1.5 -/1“: Name, dann Länge in Schlägen. Ein Strich ist eine Pause, L und K sind die lange und die kurze Hälfte eines geschwungenen Schlags. */
export function notenLesen(text: string): { noten: Note[]; lang: number } {
  const noten: Note[] = [];
  let ab = 0;
  for (const wort of text.split(/\s+/).filter((w) => w && w !== '|')) {
    const [name, laenge] = wort.split('/');
    const lang = laenge === 'L' ? 2 / 3 : laenge === 'K' ? 1 / 3 : Number(laenge);
    if (!(lang > 0)) throw new Error(`Diese Länge gibt es nicht: ${wort}`);
    if (name !== '-') noten.push({ ab, lang, ton: hoehe(name) });
    ab += lang;
  }
  return { noten, lang: ab };
}

/** Akkorde als Halbtöne über dem Grundton. */
const ARTEN: Record<string, readonly number[]> = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10] };
interface Akkord { grund: number; toene: readonly number[] }
/** Ein Akkord je Takt zu vier Schlägen: „Dm C Bb F“. */
const akkorde = (text: string): Akkord[] => text.split(/\s+/).map((w) => {
  const m = /^([A-G][#b]?)(m|7)?$/.exec(w)!;
  return { grund: hoehe(`${m[1]}0`), toene: ARTEN[m[2] ?? ''] };
});

/** Wiederholt ein Muster in jedem Takt. `f` rechnet aus dem Akkord die Tonhöhe. */
const begleitung = (folge: Akkord[], muster: readonly (readonly [ab: number, lang: number, stufe: number])[], f: (a: Akkord, stufe: number) => number): Note[] =>
  folge.flatMap((a, takt) => muster.map(([ab, lang, stufe]) => ({ ab: takt * 4 + ab, lang, ton: f(a, stufe) })));
/** Ton des Akkords, ab einer Lage nach oben. Stufe 3 ist wieder der Grundton, eine Oktave höher. */
const ausAkkord = (lage: number) => (a: Akkord, stufe: number): number => a.grund + lage * 12 + a.toene[stufe % 3] + Math.floor(stufe / 3) * 12;
/** Ganzer Akkord auf einmal. */
const klang = (folge: Akkord[], zeiten: readonly (readonly [number, number])[], lage: number): Note[] =>
  zeiten.flatMap(([ab, lang]) => [0, 1, 2].flatMap((s) => begleitung(folge, [[ab, lang, s]], ausAkkord(lage))));
const schlagwerk = (takte: number, zeiten: readonly number[]): Note[] => Array.from({ length: takte }, (_, t) => zeiten.map((ab) => ({ ab: t * 4 + ab, lang: 0.25, ton: 36 }))).flat();

function menue(): Stueck {
  const folge = akkorde('Dm C Bb F Dm C Gm A Bb C F Dm Gm A Dm Dm');
  const melodie = notenLesen(`A4/1.5 D5/.5 F5/1 E5/1 | E5/1.5 D5/.5 C5/2 | D5/1.5 C5/.5 Bb4/1 D5/1 | C5/3 A4/1 |
    D5/1.5 E5/.5 F5/1 A5/1 | G5/1.5 F5/.5 E5/1 C5/1 | D5/1 G5/1 F5/.5 E5/.5 D5/1 | E5/3 -/1 |
    F5/1.5 G5/.5 A5/1 F5/1 | G5/1.5 F5/.5 E5/2 | A5/1 G5/1 F5/1 C5/1 | D5/2 A4/1 D5/1 |
    Bb4/1 D5/1 G5/1.5 F5/.5 | E5/1 C#5/1 A4/2 | D5/1 F5/1 E5/1 C#5/1 | D5/4`);
  return {
    tempo: 84, schlaege: folge.length * 4, laut: 1, stimmen: [
      { instrument: 'floete', laut: 0.5, noten: melodie.noten, ab: 0, jedesZweiteMal: true },
      { instrument: 'zupf', laut: 0.42, noten: begleitung(folge, [0, 2, 1, 2, 3, 2, 1, 2].map((s, i) => [i / 2, 0.5, s] as const), ausAkkord(3)), ab: 0 },
      { instrument: 'teppich', laut: 0.16, noten: klang(folge, [[0, 4]], 3), ab: 0 },
      { instrument: 'bass', laut: 0.5, noten: begleitung(folge, [[0, 2, 0], [2, 1.5, 2], [3.5, 0.5, 0]], ausAkkord(2)), ab: 0 },
    ],
  };
}

function laden(): Stueck {
  const folge = akkorde('F Dm Gm C7 F D7 Gm C7');
  const melodie = notenLesen(`A4/L C5/K D5/L C5/K A4/1 -/1 | F4/L A4/K D5/1 C5/L A4/K -/1 | Bb4/L D5/K F5/L D5/K Bb4/1 -/1 | G4/L Bb4/K E5/1 D5/L C5/K -/1 |
    F5/1 D5/L C5/K A4/1 C5/1 | F#4/L A4/K C5/1 D5/1 -/1 | G5/L F5/K D5/L Bb4/K G4/1 Bb4/1 | C5/L D5/K E5/L G5/K F5/1 -/1`);
  const halb = 2 / 3;
  return {
    tempo: 104, schlaege: folge.length * 4, laut: 0.85, stimmen: [
      { instrument: 'glocke', laut: 0.42, noten: melodie.noten, ab: 0, jedesZweiteMal: true },
      { instrument: 'bass', laut: 0.55, noten: begleitung(folge, [[0, 0.9, 0], [1, 0.9, 1], [2, 0.9, 2], [3, 0.9, 1]], ausAkkord(2)), ab: 0 },
      { instrument: 'akkord', laut: 0.16, noten: klang(folge, [[1 + halb, 0.3], [3 + halb, 0.3]], 4), ab: 0 },
      { instrument: 'becken', laut: 0.16, noten: schlagwerk(8, [1, 1 + halb, 2, 3, 3 + halb]), ab: 0 },
    ],
  };
}

function kampf(): Stueck {
  const folge = akkorde('Em Em C D Em Em C B Am Em C D Am C B B');
  const melodie = notenLesen(`E5/1.5 B4/.5 E5/1 G5/1 | F#5/1.5 E5/.5 D5/1 B4/1 | C5/1 E5/1 G5/1.5 F#5/.5 | F#5/1 D5/1 A4/2 |
    E5/1.5 B4/.5 E5/1 G5/1 | A5/1.5 G5/.5 F#5/1 E5/1 | G5/1 E5/1 C5/1 E5/1 | D#5/1 F#5/1 B4/2 |
    A4/1 C5/1 E5/1 A5/1 | G5/1.5 F#5/.5 E5/2 | E5/1 G5/1 C6/1 G5/1 | A5/1 F#5/1 D5/2 |
    A5/1 E5/1 C5/1 A4/1 | G5/1 E5/1 C5/1 G4/1 | B4/1 D#5/1 F#5/1 A5/1 | B5/2 -/2`);
  return {
    tempo: 138, schlaege: folge.length * 4, laut: 0.8, stimmen: [
      { instrument: 'bass', laut: 0.5, noten: begleitung(folge, [0, 0, 3, 0, 0, 3, 0, 2].map((s, i) => [i / 2, 0.4, s] as const), ausAkkord(2)), ab: 0 },
      { instrument: 'trommel', laut: 0.7, noten: schlagwerk(16, [0, 1.5, 2]), ab: 0 },
      { instrument: 'klatsch', laut: 0.34, noten: schlagwerk(16, [1, 3]), ab: 1 },
      { instrument: 'becken', laut: 0.13, noten: schlagwerk(16, [0.5, 1.5, 2.5, 3.5]), ab: 1 },
      { instrument: 'blech', laut: 0.24, noten: melodie.noten, ab: 1, jedesZweiteMal: true },
      { instrument: 'akkord', laut: 0.13, noten: klang(folge, [[0, 0.4], [1.5, 0.3], [3, 0.4]], 4), ab: 1 },
      { instrument: 'becken', laut: 0.1, noten: schlagwerk(16, [0, 0.25, 0.75, 1, 1.25, 1.75, 2, 2.25, 2.75, 3, 3.25, 3.75]), ab: 2 },
      { instrument: 'zupf', laut: 0.3, noten: begleitung(folge, [0, 1, 2, 3, 2, 1, 0, 2].map((s, i) => [i / 2, 0.4, s] as const), ausAkkord(4)), ab: 2 },
    ],
  };
}

function festzelt(): Stueck {
  const folge = akkorde('C C G7 G7 F C G7 C');
  const melodie = notenLesen(`E5/.5 G5/.5 G5/.5 E5/.5 C5/1 E5/1 | G5/.5 E5/.5 G5/.5 C6/.5 G5/2 | F5/.5 D5/.5 D5/.5 F5/.5 B4/1 D5/1 | F5/.5 G5/.5 A5/.5 B5/.5 G5/2 |
    A5/.5 C6/.5 A5/.5 F5/.5 A5/1 C6/1 | G5/.5 E5/.5 G5/.5 C6/.5 G5/1 E5/1 | D5/.5 F5/.5 B4/.5 D5/.5 G4/1 B4/1 | C5/1 G4/1 C5/2`);
  return {
    tempo: 122, schlaege: folge.length * 4, laut: 0.85, stimmen: [
      { instrument: 'blech', laut: 0.24, noten: melodie.noten, ab: 0 },
      { instrument: 'tuba', laut: 0.6, noten: begleitung(folge, [[0, 0.6, 0], [2, 0.6, 2]], ausAkkord(2)), ab: 0 },
      { instrument: 'akkord', laut: 0.18, noten: klang(folge, [[1, 0.35], [3, 0.35]], 4), ab: 0 },
      { instrument: 'trommel', laut: 0.5, noten: schlagwerk(8, [0, 2]), ab: 0 },
      { instrument: 'klatsch', laut: 0.2, noten: schlagwerk(8, [1, 3]), ab: 0 },
    ],
  };
}

/** Vier kurze Stücke, für dieses Spiel geschrieben. */
export const STUECKE: Record<Stueckname, Stueck> = { menue: menue(), laden: laden(), kampf: kampf(), festzelt: festzelt() };

const frequenz = (ton: number): number => 440 * 2 ** ((ton - 57) / 12);
/** So viele Sekunden im Voraus werden Noten bestellt. Kürzer als eine Bildpause darf es nicht sein. */
const VORLAUF = 0.7;
const UEBERBLENDEN = 1.2;

/** Schlägt einzelne Töne an. Arbeitet mit jedem Kontext, auch mit einem, der nur rechnet. */
export class Kapelle {
  private readonly rauschen: AudioBuffer;
  private readonly wellen: Partial<Record<Instrument, PeriodicWave>>;

  constructor(private readonly k: BaseAudioContext) {
    this.rauschen = k.createBuffer(1, k.sampleRate, k.sampleRate);
    const d = this.rauschen.getChannelData(0);
    let s = 22222;
    for (let i = 0; i < d.length; i++) d[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const welle = (...teile: number[]) => k.createPeriodicWave(new Float32Array(teile.length + 1), new Float32Array([0, ...teile]));
    this.wellen = {
      floete: welle(1, 0.28, 0.1, 0.03), zupf: welle(1, 0.55, 0.32, 0.2, 0.1, 0.06), glocke: welle(1, 0, 0.06, 0.22, 0, 0, 0.05), blech: welle(1, 0.85, 0.75, 0.5, 0.36, 0.22, 0.13, 0.08),
      bass: welle(1, 0.6, 0.35, 0.2, 0.1), tuba: welle(1, 0.7, 0.3, 0.12), teppich: welle(1, 0.5, 0.33, 0.25, 0.2, 0.16), akkord: welle(1, 0.4, 0.5, 0.2, 0.2, 0.1),
    };
  }

  /** `ab` und `lang` in Sekunden. */
  anschlagen(art: Instrument, ton: number, ab: number, lang: number, laut: number, ziel: AudioNode): void {
    if (art === 'trommel' || art === 'klatsch' || art === 'becken') {
      this.schlagen(art, ab, laut, ziel);
      return;
    }
    const { k } = this;
    // Gezupftes klingt von selbst aus, Geblasenes hält den Ton
    const gezupft = art === 'zupf' || art === 'glocke' || art === 'bass' || art === 'akkord';
    const an = art === 'teppich' ? 0.35 : art === 'floete' ? 0.05 : art === 'blech' || art === 'tuba' ? 0.025 : 0.004;
    const ende = ab + (gezupft ? Math.max(lang, art === 'glocke' ? 0.9 : 0.3) : lang + 0.08);
    const g = k.createGain();
    g.gain.setValueAtTime(0, ab);
    g.gain.linearRampToValueAtTime(laut, ab + an);
    if (gezupft) g.gain.exponentialRampToValueAtTime(laut * 0.02, ende);
    else {
      g.gain.setValueAtTime(laut * 0.85, Math.max(ab + an, ab + lang - 0.04));
      g.gain.linearRampToValueAtTime(0, ende);
    }
    const filter = k.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = { teppich: 750, bass: 900, tuba: 700, blech: 2600, akkord: 2200 }[art as string] ?? 5000;
    filter.connect(g).connect(ziel);
    for (const verstimmt of art === 'teppich' ? [-7, 7] : [0]) {
      const o = k.createOscillator();
      o.setPeriodicWave(this.wellen[art]!);
      o.frequency.value = frequenz(ton);
      o.detune.value = verstimmt;
      if (art === 'floete' && lang > 0.6) {
        // Lange Flötentöne zittern leicht
        const zittern = k.createOscillator();
        zittern.frequency.value = 5;
        const tiefe = k.createGain();
        tiefe.gain.setValueAtTime(0, ab);
        tiefe.gain.linearRampToValueAtTime(9, ab + 0.5);
        zittern.connect(tiefe).connect(o.detune);
        zittern.start(ab);
        zittern.stop(ende);
      }
      o.connect(filter);
      o.start(ab);
      o.stop(ende + 0.02);
    }
  }

  private schlagen(art: 'trommel' | 'klatsch' | 'becken', ab: number, laut: number, ziel: AudioNode): void {
    const { k } = this;
    const g = k.createGain();
    g.connect(ziel);
    const dauer = art === 'trommel' ? 0.24 : art === 'klatsch' ? 0.16 : 0.06;
    g.gain.setValueAtTime(laut, ab);
    g.gain.exponentialRampToValueAtTime(laut * 0.01, ab + dauer);
    if (art === 'trommel') {
      const o = k.createOscillator();
      o.frequency.setValueAtTime(125, ab);
      o.frequency.exponentialRampToValueAtTime(48, ab + 0.12);
      o.connect(g);
      o.start(ab);
      o.stop(ab + dauer);
      return;
    }
    const q = k.createBufferSource();
    q.buffer = this.rauschen;
    const f = k.createBiquadFilter();
    f.type = art === 'klatsch' ? 'bandpass' : 'highpass';
    f.frequency.value = art === 'klatsch' ? 1700 : 7000;
    q.connect(f).connect(g);
    q.start(ab, (ab * 7.3) % 0.7, dauer);
  }
}

/** Spielt zu jedem Abschnitt des Spiels das passende Stück in der Schleife und blendet dazwischen über. */
export class Musik {
  /** Was gerade läuft, auch für Browsertests. */
  jetzt: Stueckname | null = null;
  /** Wie viele Noten schon gespielt wurden, für Browsertests. */
  gespielt = 0;
  private kapelle: Kapelle | null = null;
  private regler: GainNode | null = null;
  private bus: GainNode | null = null;
  /** Zeitpunkt des ersten Schlags, und bis zu welchem Schlag schon bestellt ist. */
  private beginn = 0;
  private bestellt = 0;

  constructor(private readonly einstellungen: Einstellungen) {}

  anschliessen(k: AudioContext, ziel: AudioNode): void {
    this.kapelle = new Kapelle(k);
    this.regler = new GainNode(k, { gain: 0 });
    this.regler.connect(ziel);
    this.lautstaerkeSetzen();
  }

  lautstaerkeSetzen(): void {
    if (!this.regler) return;
    const { ton, musik } = this.einstellungen;
    this.regler.gain.setTargetAtTime(ton ? musik ** 2 * 1.1 : 0, this.regler.context.currentTime, 0.05);
  }

  /** In jedem Bild aufrufen. `spannung` von 0 bis 2 schaltet weitere Instrumente dazu. */
  spielen(name: Stueckname, spannung = 0): void {
    const { kapelle, regler } = this;
    if (!kapelle || !regler || regler.context.state !== 'running') return;
    const jetzt = regler.context.currentTime;
    if (name !== this.jetzt) this.wechseln(name, jetzt);
    if (!this.einstellungen.ton || !this.einstellungen.musik) {
      // Stumm: nichts bestellen, aber im Takt bleiben
      this.bestellt = Math.max(this.bestellt, ((jetzt - this.beginn) * STUECKE[name].tempo) / 60);
      return;
    }
    const s = STUECKE[name];
    const schlag = 60 / s.tempo;
    const bis = (jetzt + VORLAUF - this.beginn) / schlag;
    // Nach einer langen Bildpause nicht alles Verpasste auf einmal nachholen
    const von = Math.max(this.bestellt, (jetzt - this.beginn) / schlag);
    if (bis <= von) return;
    for (let runde = Math.floor(von / s.schlaege); runde * s.schlaege < bis; runde++) {
      for (const stimme of s.stimmen) {
        if (stimme.ab > spannung || (stimme.jedesZweiteMal && runde % 2)) continue;
        for (const n of stimme.noten) {
          const ab = runde * s.schlaege + n.ab;
          if (ab < von || ab >= bis) continue;
          kapelle.anschlagen(stimme.instrument, n.ton, this.beginn + ab * schlag, n.lang * schlag, stimme.laut * s.laut, this.bus!);
          this.gespielt++;
        }
      }
    }
    this.bestellt = bis;
  }

  private wechseln(name: Stueckname, jetzt: number): void {
    const alt = this.bus;
    if (alt) {
      alt.gain.setTargetAtTime(0, jetzt, UEBERBLENDEN / 4);
      window.setTimeout(() => alt.disconnect(), (UEBERBLENDEN + VORLAUF) * 1000 + 500);
    }
    this.bus = new GainNode(this.regler!.context, { gain: 1 });
    this.bus.connect(this.regler!);
    this.jetzt = name;
    this.beginn = jetzt + (alt ? UEBERBLENDEN * 0.4 : 0.1);
    this.bestellt = 0;
  }
}
