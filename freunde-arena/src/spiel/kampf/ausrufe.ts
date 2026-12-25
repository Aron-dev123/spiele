import { championNach } from '../../daten/champions';
import type { Anlass } from '../../daten/champions/typen';
import type { Darsteller } from './darsteller';
import type { Ueberkopf } from './ueberkopf';

/** Diese Anlässe unterbrechen einen laufenden Spruch. */
const WICHTIG: ReadonlySet<Anlass> = new Set(['r', 'kill', 'gefallen', 'belebt', 'sieg', 'rastet', 'daneben', 'gelueftet', 'gewonnen', 'ziel', 'gefunden', 'abschluss', 'witz', 'aufwachen']);
/** Bei häufigen Anlässen sagt die Figur nur manchmal etwas. */
const HAEUFIGKEIT: Partial<Record<Anlass, number>> = { kombo: 0.6, rauch: 0.9, ruhig: 0.7, w: 0.6, e: 0.7, q: 0.3, pause: 0.6, trumpf: 0.8, strobo: 0.6, tanz: 0.35, rechnung: 0.3, verloren: 0.8, story: 0.6, ueberredet: 0.4, ass: 0.6, gezinkt: 0.7, stempel: 0.6, fussvolk: 0.35, extrem: 0.35, prosit: 0.6 };
const RUHE_SEKUNDEN = 4;

/** Sucht passende Sprüche aus und sorgt dafür, dass niemand ununterbrochen redet. */
export class Ausrufe {
  private readonly zuletzt = new Map<number, number>();
  private readonly benutzt = new Map<string, number>();
  private zeit = 0;

  constructor(private readonly ueberkopf: Ueberkopf) {}

  leeren(): void {
    this.zuletzt.clear();
    this.benutzt.clear();
  }

  aktualisieren(dt: number): void {
    this.zeit += dt;
  }

  /** Liefert den Spruch, falls einer fällt. */
  sagen(d: Darsteller, champion: string, anlass: Anlass): string | null {
    const liste = championNach(champion).ausrufe?.[anlass];
    if (!liste || !d.sichtbar) return null;
    const wichtig = WICHTIG.has(anlass);
    if (!wichtig && this.zeit - (this.zuletzt.get(d.id) ?? -99) < RUHE_SEKUNDEN) return null;
    if (Math.random() > (HAEUFIGKEIT[anlass] ?? 1)) return null;
    // Der Reihe nach, aber mit zufälligem Anfang. So kommt keiner zweimal hintereinander
    const k = `${d.id}-${anlass}`;
    const nr = (this.benutzt.get(k) ?? Math.floor(Math.random() * liste.length)) + 1;
    this.benutzt.set(k, nr);
    this.zuletzt.set(d.id, this.zeit);
    const text = liste[nr % liste.length];
    this.ueberkopf.spruch(d, text, anlass === 'r' || anlass === 'rastet');
    return text;
  }
}
