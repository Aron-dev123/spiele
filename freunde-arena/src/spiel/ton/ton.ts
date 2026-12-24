import type { Punkt } from '../../regeln/geometrie';
import type { Einstellungen } from '../einstellungen';
import { RATE } from './bausteine';
import { type Klangname, REZEPTE, fassungen, istSchleife, klangRechnen } from './klaenge';
import { Musik } from './musik';
import { blickfeld } from '../kampf/blickfeld';

/** Ab dieser Entfernung in Metern ist nichts mehr zu hören. */
const HOERWEITE = 26;
/** Derselbe Klang startet höchstens so oft, sonst wird es bei Flächentreffern zu laut. */
const MINDESTABSTAND = 0.045;

export interface Abspielen {
  /** Ort in der Welt. Ohne Ort klingt es in der Mitte und in voller Lautstärke. */
  ort?: Punkt;
  laut?: number;
  /** Sekunden bis zum Start. */
  verzug?: number;
  /** Tonhöhe, 1 ist normal. Ohne Angabe leicht zufällig. */
  hoehe?: number;
}

/**
 * Spielt die ausgerechneten Klänge ab. Browser erlauben Ton erst nach einem
 * Klick oder Tastendruck, bis dahin passiert hier nichts.
 */
export class Ton {
  /** Wie oft welcher Klang gestartet ist, für Browsertests. */
  readonly gespielt: Partial<Record<Klangname, number>> = {};
  private kontext: AudioContext | null = null;
  private ausgang: GainNode | null = null;
  private readonly puffer = new Map<string, AudioBuffer>();
  private readonly zuletzt = new Map<Klangname, number>();
  private readonly dauertoene = new Map<string, { quelle: AudioBufferSourceNode; laut: GainNode; seite: StereoPannerNode; gebraucht: boolean }>();
  private readonly hoerer: Punkt = { x: 0, z: 0 };
  readonly musik: Musik;

  constructor(private readonly einstellungen: Einstellungen) {
    this.musik = new Musik(einstellungen);
    const wecken = () => this.wecken();
    for (const art of ['pointerdown', 'keydown'] as const) window.addEventListener(art, wecken, { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.kontext) return;
      if (document.hidden) void this.kontext.suspend();
      else void this.kontext.resume();
    });
    window.addEventListener('click', (e) => {
      if ((e.target as Element).closest?.('button')) this.spielen('knopf', { hoehe: 1 });
    }, { capture: true });
  }

  get bereit(): boolean {
    return this.kontext?.state === 'running';
  }

  private wecken(): void {
    if (this.kontext) {
      if (this.kontext.state === 'suspended' && !document.hidden) void this.kontext.resume();
      return;
    }
    try {
      this.kontext = new AudioContext();
    } catch {
      return; // Kein Tongerät: Das Spiel läuft ohne Ton weiter
    }
    void this.kontext.resume();
    // Begrenzer am Ausgang, damit viele Klänge zusammen nicht kratzen
    const begrenzer = new DynamicsCompressorNode(this.kontext, { threshold: -14, knee: 10, ratio: 8, attack: 0.003, release: 0.16 });
    this.ausgang = new GainNode(this.kontext, { gain: 0 });
    this.ausgang.connect(begrenzer).connect(this.kontext.destination);
    this.musik.anschliessen(this.kontext, begrenzer);
    this.lautstaerkeSetzen();
    this.vorrechnen(Object.keys(REZEPTE) as Klangname[]);
  }

  /** Rechnet die Klänge nach und nach aus, damit das Bild nicht stockt. */
  private vorrechnen(namen: Klangname[]): void {
    const offen = namen.flatMap((n) => Array.from({ length: fassungen(n) }, (_, i) => [n, i] as const));
    const weiter = () => {
      const ab = performance.now();
      while (offen.length && performance.now() - ab < 5) this.klang(...offen.shift()!);
      if (offen.length) window.setTimeout(weiter, 12);
    };
    weiter();
  }

  private klang(name: Klangname, fassung: number): AudioBuffer {
    const k = `${name}-${fassung}`;
    let p = this.puffer.get(k);
    if (!p) {
      const daten = klangRechnen(name, fassung);
      p = this.kontext!.createBuffer(1, daten.length, RATE);
      p.copyToChannel(daten, 0);
      this.puffer.set(k, p);
    }
    return p;
  }

  lautstaerkeSetzen(): void {
    this.musik.lautstaerkeSetzen();
    if (!this.ausgang || !this.kontext) return;
    const { ton, lautstaerke } = this.einstellungen;
    // Quadratisch, weil das Ohr Lautstärke nicht gleichmäßig wahrnimmt
    this.ausgang.gain.setTargetAtTime(ton ? lautstaerke ** 2 * 1.5 : 0, this.kontext.currentTime, 0.03);
  }

  hoererSetzen(p: Punkt): void {
    this.hoerer.x = p.x;
    this.hoerer.z = p.z;
  }

  /** Lautstärke und Seite für einen Ort in der Welt. */
  private lage(ort?: Punkt): { laut: number; seite: number } {
    if (!ort) return { laut: 1, seite: 0 };
    const x = ort.x - this.hoerer.x;
    const weit = Math.hypot(x, ort.z - this.hoerer.z);
    return { laut: weit > HOERWEITE ? 0 : (1 / (1 + (weit / 10) ** 2)) * Math.min(1, (HOERWEITE - weit) / 5), seite: Math.max(-0.75, Math.min(0.75, x / 13)) };
  }

  spielen(name: Klangname, o: Abspielen = {}): void {
    const k = this.kontext;
    if (!k || !this.ausgang || document.hidden || (o.ort && !blickfeld.ort(o.ort.x, o.ort.z))) return;
    const { laut, seite } = this.lage(o.ort);
    const ab = k.currentTime + (o.verzug ?? 0);
    if (laut * (o.laut ?? 1) < 0.015 || Math.abs(ab - (this.zuletzt.get(name) ?? -9)) < MINDESTABSTAND) return;
    this.zuletzt.set(name, ab);
    this.gespielt[name] = (this.gespielt[name] ?? 0) + 1;
    const quelle = new AudioBufferSourceNode(k, {
      buffer: this.klang(name, Math.floor(Math.random() * fassungen(name))), playbackRate: o.hoehe ?? 0.96 + Math.random() * 0.08,
    });
    quelle.connect(new GainNode(k, { gain: laut * (o.laut ?? 1) })).connect(new StereoPannerNode(k, { pan: seite })).connect(this.ausgang);
    quelle.start(ab);
  }

  /** Dauerton, der so lange läuft, wie er in jedem Bild neu verlangt wird. */
  halten(kennung: string, name: Klangname, ort: Punkt, laut = 1, hoehe = 1): void {
    const k = this.kontext;
    if (!k || !this.ausgang || !istSchleife(name)) return;
    const l = this.lage(ort);
    let d = this.dauertoene.get(kennung);
    if (!d) {
      const quelle = new AudioBufferSourceNode(k, { buffer: this.klang(name, 0), loop: true });
      d = { quelle, laut: new GainNode(k, { gain: 0 }), seite: new StereoPannerNode(k), gebraucht: true };
      quelle.connect(d.laut).connect(d.seite).connect(this.ausgang);
      quelle.start();
      this.dauertoene.set(kennung, d);
      this.gespielt[name] = (this.gespielt[name] ?? 0) + 1;
    }
    d.gebraucht = true;
    d.laut.gain.setTargetAtTime(l.laut * laut, k.currentTime, 0.05);
    d.seite.pan.setTargetAtTime(l.seite, k.currentTime, 0.05);
    d.quelle.playbackRate.setTargetAtTime(hoehe, k.currentTime, 0.08);
  }

  /** Am Ende jedes Bildes: Nicht mehr verlangte Dauertöne klingen aus. */
  aufraeumen(): void {
    for (const [kennung, d] of this.dauertoene) {
      if (d.gebraucht) {
        d.gebraucht = false;
        continue;
      }
      const jetzt = this.kontext!.currentTime;
      d.laut.gain.setTargetAtTime(0, jetzt, 0.05);
      d.quelle.stop(jetzt + 0.35);
      this.dauertoene.delete(kennung);
    }
  }
}
