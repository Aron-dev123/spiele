/** Keyboard Lock gibt es nur in Chrome und Edge, deshalb fehlt es in den Typen. */
interface Tastensperre {
  lock?(tasten: string[]): Promise<void>;
  unlock?(): void;
}
const tastensperre = (): Tastensperre => (navigator as Navigator & { keyboard?: Tastensperre }).keyboard ?? {};

/** Wann unser eigener Knopf das Vollbild zuletzt beendet hat. `mausfang.ts` unterscheidet damit Knopf und Esc. */
export const vollbildlage = { selbstBeendet: -Infinity };

/** Vollbild ohne Rahmen. Kann der Browser es nicht, ist `moeglich` falsch und es passiert nichts. */
export class Vollbild {
  readonly moeglich = !!document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function';
  /** Das Vollbild ging an oder aus, egal ob durch den Knopf oder den Browser. */
  beiWechsel: (an: boolean) => void = () => {};
  private laeuft = false;

  constructor() {
    document.addEventListener('fullscreenchange', () => {
      if (this.an) {
        vollbildlage.selbstBeendet = -Infinity;
        this.escHalten();
      } else tastensperre().unlock?.();
      this.beiWechsel(this.an);
    });
  }

  get an(): boolean {
    return !!document.fullscreenElement;
  }

  /** Nur aus einem Klick oder Tastendruck heraus aufrufen, sonst lehnt der Browser ab. Wirft nie. */
  async umschalten(): Promise<void> {
    if (!this.moeglich || this.laeuft) return;
    this.laeuft = true;
    try {
      if (this.an) {
        vollbildlage.selbstBeendet = performance.now();
        await document.exitFullscreen();
      } else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // Der Browser will gerade nicht, dann bleibt alles, wie es ist
    }
    this.laeuft = false;
  }

  /** Esc kommt dann im Spiel an. Wer das Vollbild so verlassen will, hält Esc gedrückt. */
  private escHalten(): void {
    try {
      tastensperre().lock?.(['Escape'])?.catch(() => {});
    } catch {
      // Ohne Tastensperre beendet Esc eben das Vollbild
    }
  }
}
