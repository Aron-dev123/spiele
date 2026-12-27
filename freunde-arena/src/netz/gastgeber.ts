import { CHAMPIONS, championNach } from '../daten/champions';
import { Match, type Matchbefehl, TEAMS, raumBelegung } from '../regeln/match';
import { type Koennen, TAKT } from '../regeln/typen';
import type { Leitung } from './leitung';
import { type Absage, type Mitspieler, PROTOKOLL, type Seitenwunsch, type VomGast, type VomHost } from './protokoll';
import { abschrift, vergleichen } from './unterschied';

/** So viele Takte reisen zusammen. Weniger heißt mehr Pakete, mehr heißt mehr Verzögerung. */
const BUENDEL = 2;
/**
 * So viele Sekunden holt der Host auf einmal nach. Ist der Rechner ausgelastet, kommt ein verdecktes
 * Fenster manchmal eine Weile nicht dran, das Match soll dadurch nicht langsamer laufen. Nach dem
 * Ruhezustand soll es aber auch nicht minutenlang vorspringen.
 */
const HOECHSTENS_NACHHOLEN = 5;
/** Mehr Befehle je Nachricht schickt kein Mensch. */
const HOECHSTENS_BEFEHLE = 40;

interface Teilnehmer extends Mitspieler {
  leitung: Leitung;
  /** Fertig geschriebene Takte, die noch auf den Versand warten. */
  paket: string[];
  buendel: number;
  zumEndstand: boolean;
}

/**
 * Rechnet das Match und verteilt es an alle. Er weiß nichts von Bild, Ton und Browser und kennt die
 * anderen nur über ihre Leitung. Später kann er deshalb unverändert auf einem Server laufen.
 */
export class Gastgeber {
  match: Match | null = null;
  private readonly leute: Teilnehmer[] = [];
  private befehle: Matchbefehl[] = [];
  /** So kennen die Gäste den Stand gerade. */
  private bekannt: Record<string, unknown> = {};
  private rest = 0;
  private zuletzt: number | null = null;
  private zu = false;
  /** Jemand ist dazugekommen oder gegangen. */
  beiWechsel: () => void = () => {};

  constructor(private readonly koennen: Koennen) {}

  get mitspieler(): readonly Mitspieler[] {
    return this.leute;
  }

  /** Nimmt eine neue Verbindung an. `sofort` schickt jeden Takt einzeln, das lohnt sich nur im selben Fenster. */
  verbinden(leitung: Leitung, sofort = false): void {
    let wer: Teilnehmer | null = null;
    leitung.beiNachricht = (text) => {
      const n = lesen(text);
      if (!n || this.zu) return;
      if (n.art === 'hallo') {
        if (!wer) wer = this.aufnehmen(leitung, n, sofort);
      } else if (wer) this.annehmen(wer, n);
    };
    leitung.beiEnde = () => {
      if (wer) this.verabschieden(wer);
    };
  }

  private aufnehmen(leitung: Leitung, n: Extract<VomGast, { art: 'hallo' }>, sofort: boolean): Teilnehmer | null {
    const absagen = (grund: Absage) => {
      senden(leitung, { art: 'absage', grund });
      return null;
    };
    if (n.protokoll !== PROTOKOLL || !CHAMPIONS.some((c) => c.id === n.champion)) return absagen('fassung');
    if (this.match) return absagen('laeuft');
    if (this.leute.some((t) => t.champion === n.champion)) return absagen('vergeben');
    const platz = this.freierPlatz(n.wunsch);
    if (platz === null) return absagen('voll');
    const name = String(n.name ?? '').trim().slice(0, 20) || championNach(n.champion).name;
    const wer: Teilnehmer = { platz, name, champion: n.champion, leitung, paket: [], buendel: sofort ? 1 : BUENDEL, zumEndstand: false };
    this.leute.push(wer);
    this.raumZeigen();
    return wer;
  }

  /** Der Erste ist der Host und sitzt auf Platz 0. Wer gegen ihn spielen will, füllt die anderen Teams auf. */
  private freierPlatz(wunsch: Seitenwunsch): number | null {
    const frei = Array.from({ length: TEAMS * 2 }, (_, i) => i).filter((p) => !this.leute.some((t) => t.platz === p));
    const gegenueber = wunsch === 'gegen' && this.leute.length ? frei.find((p) => p > 1) : undefined;
    return gegenueber ?? frei[0] ?? null;
  }

  private annehmen(wer: Teilnehmer, n: VomGast): void {
    if (n.art === 'zumEndstand') wer.zumEndstand = true;
    if (n.art !== 'befehle' || !this.match || !Array.isArray(n.befehle)) return;
    // Jeder steuert nur sich selbst. Was sonst nicht geht, verwerfen die Regeln
    for (const b of n.befehle.slice(0, HOECHSTENS_BEFEHLE)) if (b && typeof b === 'object' && ('einheit' in b ? b.einheit : b.platz) === wer.platz) this.befehle.push(b);
  }

  private verabschieden(wer: Teilnehmer): void {
    if (this.zu || !this.leute.includes(wer)) return;
    this.leute.splice(this.leute.indexOf(wer), 1);
    this.match?.steuerungSetzen(wer.platz, 'computer');
    for (const t of this.leute) senden(t.leitung, { art: 'weg', name: wer.name });
    this.raumZeigen();
  }

  private raumZeigen(): void {
    const leute = this.leute.map(({ platz, name, champion }) => ({ platz, name, champion })).sort((a, b) => a.platz - b.platz);
    for (const t of this.leute) senden(t.leitung, { art: 'raum', ich: t.platz, leute });
    this.beiWechsel();
  }

  /** Alle im Raum fangen zusammen an, freie Plätze übernimmt der Computer. Geht auch noch einmal nach dem Endstand. */
  starten(startwert: number): void {
    this.match = Match.neu({ startwert, belegung: raumBelegung(startwert, this.leute, this.koennen) });
    this.befehle = [];
    this.rest = 0;
    this.zuletzt = null;
    this.bekannt = abschrift(this.match.stand) as unknown as Record<string, unknown>;
    for (const t of this.leute) {
      Object.assign(t, { paket: [], zumEndstand: false });
      senden(t.leitung, { art: 'start', ich: t.platz, stand: this.bekannt as never });
    }
  }

  /** Rechnet so viele Takte, wie seit dem letzten Aufruf vergangen sind. `jetzt` in Millisekunden. */
  weiter(jetzt: number): void {
    if (!this.match || this.zu) return;
    this.rest += Math.min(HOECHSTENS_NACHHOLEN, Math.max(0, (jetzt - (this.zuletzt ?? jetzt)) / 1000));
    this.zuletzt = jetzt;
    while (this.rest >= TAKT) {
      this.rest -= TAKT;
      this.takt();
    }
  }

  private takt(): void {
    const { match } = this;
    const vorbei = () => match?.stand.phase === 'ende';
    if (!match || vorbei()) return;
    const m = match.schritt(this.befehle.splice(0));
    if (this.alleFertig(match)) {
      match.zuEnde();
      m.match = [{ art: 'phase', phase: 'ende' }];
      m.kampf = [];
    }
    const text = JSON.stringify([vergleichen(this.bekannt, match.stand), m.match, m.kampf]);
    for (const t of this.leute) {
      t.paket.push(text);
      if (t.paket.length >= t.buendel || vorbei()) t.leitung.senden(`{"art":"takte","takte":[${t.paket.splice(0).join()}]}`);
    }
  }

  /** Sind alle Menschen ausgeschieden und wollen den Rest nicht mehr sehen? */
  private alleFertig(m: Match): boolean {
    return m.stand.phase !== 'ende' && this.leute.length > 0 && this.leute.every((t) => t.zumEndstand && m.stand.teams[Math.floor(t.platz / 2)].platzierung !== null);
  }

  schliessen(): void {
    if (this.zu) return;
    this.zu = true;
    for (const t of this.leute) {
      senden(t.leitung, { art: 'schluss' });
      t.leitung.schliessen();
    }
  }
}

const senden = (l: Leitung, n: VomHost): void => l.senden(JSON.stringify(n));

/** Was aus dem Netz kommt, kann alles sein. */
function lesen(text: string): VomGast | null {
  try {
    const n: unknown = JSON.parse(text);
    return n && typeof n === 'object' && 'art' in n ? (n as VomGast) : null;
  } catch {
    return null;
  }
}

