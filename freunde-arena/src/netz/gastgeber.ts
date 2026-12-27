import { CHAMPIONS } from '../daten/champions';
import { Match, type Matchbefehl, TEAMS, raumBelegung } from '../regeln/match';
import { type Koennen, TAKT } from '../regeln/typen';
import type { Leitung } from './leitung';
import { type Absage, type Mitspieler, PROTOKOLL, type Quittung, type VomGast, type VomHost, kennung } from './protokoll';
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
/** Hört der Host so viele Sekunden nichts von jemandem, gilt er als weg. */
export const STILLE = 6;

interface Teilnehmer extends Mitspieler {
  /** Nur er und der Host kennen ihn. Damit kommt er nach einem Abbruch auf seinen Platz zurück. */
  schluessel: string;
  /** Null, solange er weg ist. */
  leitung: Leitung | null;
  /** Im selben Fenster wie der Host. */
  nah: boolean;
  /** Fertig geschriebene Takte, die noch auf den Versand warten. */
  paket: string[];
  quittungen: Quittung[];
  /** Nummer der letzten Befehle, die noch keine Quittung haben. */
  offeneNr: number | null;
  /** So viele Sekunden kam nichts mehr von ihm. */
  still: number;
  zumEndstand: boolean;
}

/**
 * Rechnet das Match und verteilt es an alle. Er weiß nichts von Bild, Ton und Browser und kennt die
 * anderen nur über ihre Leitung. Später kann er deshalb unverändert auf einem Server laufen.
 */
export class Gastgeber {
  readonly raum = kennung();
  match: Match | null = null;
  private readonly leute: Teilnehmer[] = [];
  private befehle: Matchbefehl[] = [];
  /** So kennen die Gäste den Stand gerade. */
  private bekannt: Record<string, unknown> = {};
  private rest = 0;
  private zuletzt: number | null = null;
  private zu = false;
  /** Im Raum hat sich etwas geändert, oder ein Match hat begonnen oder ist vorbei. */
  beiWechsel: () => void = () => {};

  constructor(private koennen: Koennen) {}

  /** So gut spielen die Computer im nächsten Match. */
  stufeSetzen(koennen: Koennen): void {
    this.koennen = koennen;
    this.raumZeigen();
  }

  /** Läuft gerade ein Match? Beim Endstand ist der Raum schon wieder offen. */
  get laeuft(): boolean {
    return !!this.match && this.match.stand.phase !== 'ende';
  }

  get mitspieler(): readonly Mitspieler[] {
    return this.leute;
  }

  /** Nimmt eine neue Verbindung an. `nah`: Sie führt nur ins selbe Fenster, zum Host selbst. */
  verbinden(leitung: Leitung, nah = false): void {
    let wer: Teilnehmer | null = null;
    leitung.beiNachricht = (text) => {
      const n = lesen(text);
      if (!n || this.zu) return;
      if (wer) {
        if (wer.leitung === leitung) this.annehmen(wer, n);
      } else if (n.art === 'hallo') wer = this.aufnehmen(leitung, n, nah);
      else if (n.art === 'zurueck') wer = this.zurueckholen(leitung, n);
    };
    leitung.beiEnde = () => {
      if (wer?.leitung === leitung) this.verabschieden(wer);
    };
  }

  private aufnehmen(leitung: Leitung, n: Extract<VomGast, { art: 'hallo' }>, nah: boolean): Teilnehmer | null {
    if (n.protokoll !== PROTOKOLL) return absagen(leitung, 'fassung');
    if (this.laeuft) return absagen(leitung, 'laeuft');
    const platz = Array.from({ length: TEAMS * 2 }, (_, i) => i).find((p) => !this.leute.some((t) => t.platz === p));
    if (platz === undefined) return absagen(leitung, 'voll');
    const frei = CHAMPIONS.map((c) => c.id).filter((id) => !this.leute.some((t) => t.champion === id));
    const champion = frei.includes(n.champion) ? n.champion : frei[Math.floor(Math.random() * frei.length)];
    const wer: Teilnehmer = { platz, name: this.eigenerName(n.name), champion, host: nah, da: true, schluessel: kennung(), leitung, nah, paket: [], quittungen: [], offeneNr: null, still: 0, zumEndstand: false };
    this.leute.push(wer);
    this.raumZeigen();
    return wer;
  }

  /** Jemand war kurz weg und will auf seinen Platz zurück. */
  private zurueckholen(leitung: Leitung, n: Extract<VomGast, { art: 'zurueck' }>): Teilnehmer | null {
    if (n.protokoll !== PROTOKOLL) return absagen(leitung, 'fassung');
    const wer = this.leute.find((t) => t.schluessel === n.schluessel);
    if (!wer || wer.nah) return absagen(leitung, 'vorbei');
    // Der Host hat den Abbruch vielleicht noch gar nicht bemerkt
    const alt = wer.leitung;
    Object.assign(wer, { leitung, da: true, still: 0, paket: [], quittungen: [], offeneNr: null });
    if (alt) {
      // Sitzt dort noch jemand, soll sein Fenster nicht gleich wieder um den Platz streiten
      absagen(alt, 'ersetzt');
      alt.schliessen();
    }
    this.raumZeigen();
    if (this.match) {
      this.match.steuerungSetzen(wer.platz, 'mensch');
      senden(leitung, { art: 'start', ich: wer.platz, stand: this.bekannt as never });
      for (const t of this.leute) if (t !== wer) senden(t.leitung, { art: 'wiederDa', name: wer.name });
    }
    return wer;
  }

  /** Gibt es den Namen schon, bekommt der Zweite eine Zahl dazu. */
  private eigenerName(wunsch: unknown): string {
    const name = nameSaeubern(wunsch) || 'Gast';
    const vergeben = (x: string) => this.leute.some((t) => t.name.toLowerCase() === x.toLowerCase());
    if (!vergeben(name)) return name;
    for (let i = 2; ; i++) if (!vergeben(`${name.slice(0, 17)} ${i}`)) return `${name.slice(0, 17)} ${i}`;
  }

  /** Anderes Team, anderer Champion. Wer zuerst fragt, bekommt ihn. */
  private umsetzen(wer: Teilnehmer, n: Extract<VomGast, { art: 'wunsch' }>): void {
    if (this.laeuft) return;
    const { platz, champion } = n;
    if (Number.isInteger(platz) && platz! >= 0 && platz! < TEAMS * 2 && !this.leute.some((t) => t.platz === platz)) wer.platz = platz!;
    if (CHAMPIONS.some((c) => c.id === champion) && !this.leute.some((t) => t.champion === champion)) wer.champion = champion!;
    this.raumZeigen();
  }

  private annehmen(wer: Teilnehmer, n: VomGast): void {
    wer.still = 0;
    if (n.art === 'puls') senden(wer.leitung, { art: 'puls', zeit: n.zeit });
    if (n.art === 'zumEndstand') wer.zumEndstand = true;
    if (n.art === 'wunsch') this.umsetzen(wer, n);
    if (n.art !== 'befehle' || !this.match || !Array.isArray(n.befehle)) return;
    // Jeder steuert nur sich selbst. Was sonst nicht geht, verwerfen die Regeln
    for (const b of n.befehle.slice(0, HOECHSTENS_BEFEHLE)) if (b && typeof b === 'object' && ('einheit' in b ? b.einheit : b.platz) === wer.platz) this.befehle.push(b);
    if (Number.isFinite(n.nr)) wer.offeneNr = n.nr;
  }

  /** Mitten im Match bleibt der Platz reserviert, bis dahin spielt der Computer. */
  private verabschieden(wer: Teilnehmer): void {
    if (this.zu) return;
    const { leitung } = wer;
    Object.assign(wer, { leitung: null, da: false, paket: [] });
    leitung?.schliessen();
    if (this.laeuft) this.match!.steuerungSetzen(wer.platz, 'computer');
    else this.leute.splice(this.leute.indexOf(wer), 1);
    for (const t of this.leute) senden(t.leitung, { art: 'weg', name: wer.name });
    this.raumZeigen();
  }

  private raumZeigen(): void {
    const leute = this.leute.map(({ platz, name, champion, host, da }) => ({ platz, name, champion, host, da })).sort((a, b) => a.platz - b.platz);
    for (const t of this.leute) senden(t.leitung, { art: 'raum', raum: this.raum, schluessel: t.schluessel, ich: t.platz, leute, koennen: this.koennen });
    this.beiWechsel();
  }

  /** Alle, die da sind, fangen zusammen an, freie Plätze übernimmt der Computer. Geht auch noch einmal nach dem Endstand. */
  starten(startwert: number): void {
    this.leute.splice(0, this.leute.length, ...this.leute.filter((t) => t.leitung));
    this.match = Match.neu({ startwert, belegung: raumBelegung(startwert, this.leute, this.koennen) });
    this.befehle = [];
    this.rest = 0;
    this.bekannt = abschrift(this.match.stand) as unknown as Record<string, unknown>;
    for (const t of this.leute) {
      Object.assign(t, { paket: [], quittungen: [], offeneNr: null, zumEndstand: false });
      senden(t.leitung, { art: 'start', ich: t.platz, stand: this.bekannt as never });
    }
    this.beiWechsel();
  }

  /** Rechnet so viele Takte, wie seit dem letzten Aufruf vergangen sind. `jetzt` in Millisekunden. */
  weiter(jetzt: number): void {
    if (this.zu) return;
    const vergangen = Math.max(0, (jetzt - (this.zuletzt ?? jetzt)) / 1000);
    this.zuletzt = jetzt;
    // War der Host selbst abwesend, konnte er niemanden hören. Das zählt nicht als Stille
    for (const t of [...this.leute]) if (t.leitung && !t.nah && (t.still += Math.min(0.5, vergangen)) > STILLE) this.verabschieden(t);
    if (!this.match) return;
    this.rest += Math.min(HOECHSTENS_NACHHOLEN, vergangen);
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
      if (!t.leitung) continue;
      t.paket.push(text);
      if (t.offeneNr !== null) t.quittungen.push([t.offeneNr, match.stand.takt]);
      t.offeneNr = null;
      if (t.paket.length < (t.nah ? 1 : BUENDEL) && !vorbei()) continue;
      const quittungen = t.quittungen.length ? `,"quittungen":${JSON.stringify(t.quittungen.splice(0))}` : '';
      t.leitung.senden(`{"art":"takte","takte":[${t.paket.splice(0).join()}]${quittungen}}`);
    }
    if (!vorbei()) return;
    // Der Raum ist wieder offen. Wer nicht mehr zurückgekommen ist, macht seinen Platz frei
    this.leute.splice(0, this.leute.length, ...this.leute.filter((t) => t.leitung));
    this.raumZeigen();
  }

  /** Sind alle Menschen ausgeschieden und wollen den Rest nicht mehr sehen? Wer weg ist, wird nicht gefragt. */
  private alleFertig(m: Match): boolean {
    const da = this.leute.filter((t) => t.leitung);
    return m.stand.phase !== 'ende' && da.length > 0 && da.every((t) => t.zumEndstand && m.stand.teams[Math.floor(t.platz / 2)].platzierung !== null)
      && this.leute.every((t) => t.leitung || m.stand.teams[Math.floor(t.platz / 2)].platzierung !== null);
  }

  schliessen(): void {
    if (this.zu) return;
    this.zu = true;
    for (const t of this.leute) {
      senden(t.leitung, { art: 'schluss' });
      t.leitung?.schliessen();
    }
  }
}

/** Namen kommen von anderen und stehen bei allen im Bild. */
export const nameSaeubern = (x: unknown): string => String(x ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 20);

const senden = (l: Leitung | null, n: VomHost): void => l?.senden(JSON.stringify(n));

const absagen = (l: Leitung, grund: Absage): null => {
  senden(l, { art: 'absage', grund });
  return null;
};

/** Was aus dem Netz kommt, kann alles sein. */
function lesen(text: string): VomGast | null {
  try {
    const n: unknown = JSON.parse(text);
    return n && typeof n === 'object' && 'art' in n ? (n as VomGast) : null;
  } catch {
    return null;
  }
}
