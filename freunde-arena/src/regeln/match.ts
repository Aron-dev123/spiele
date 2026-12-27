import { type AugmentDaten, SELTENHEITEN, type Seltenheit } from '../daten/ausruestung';
import { AUGMENTS, HOECHSTSTUFE, aufgewertet, aufwertbar, augmentNach } from '../daten/augments';
import { CHAMPIONS, championNach } from '../daten/champions';
import { GAESTE, type Matchregel, gastNach } from '../daten/gaeste';
import { ERSATZGOLD, GESCHENKE, TEAMHERZ } from '../daten/geschenke';
import { KARTEN } from '../daten/karten';
import { WAHLFELDER, WAHLRADIUS } from '../daten/karten/festzelt';
import { GROSSES_ITEM, PAKETE, PAKETPREIS, PRISMATISCH, SHOP, TUETENPREIS, UEBERRASCHUNGSPREIS, istItem, istSchuh, itemNach, passt } from '../daten/items';
import { teile } from './ausruestung';
import { augmentwert, computerEinkauf } from './einkauf';
import { abstand } from './geometrie';
import { GESPERRT } from './kampf';
import { Simulation } from './simulation';
import { type Ausstattung, type Befehl, type Ereignis, type Koennen, type Platzbelegung, type Spielstand, type Statistik, type Steuerung, inTakten } from './typen';
import { type ZufallsZustand, ganzeZahl, naechsteZahl, zufallAusStartwert } from './zufall';

export const TEAMS = 4;
export const TEAMLEBEN = 100;
export const RUCKSACK = 6;
export const ULTIMATE_AB = 3;
/** Runden mit Augment, dazwischen liegen die Geldrunden. So wechseln sich beide ab. */
export const AUGMENTRUNDEN: readonly number[] = [1, 3, 5, 7, 10, 12, 14];
/** In diesen Runden bekommt jeder viel Gold auf einmal, ab der letzten jede zweite Runde. */
export const GELDRUNDEN: readonly number[] = [4, 6, 9, 11, 13, 15];
/** Vor diesen Runden stimmen alle im Festzelt über einen Gaststar ab. */
export const WAHLRUNDEN: readonly number[] = [2, 8];
/** Danach bekommt jeder etwas geschenkt: erst ein prismatisches Item, beim zweiten Gaststar eines von drei Geschenken. */
export const GESCHENKRUNDEN = { item: 2, wahl: 8 };
/** In diesen Runden gibt es zum Augment ein großes Wertepaket. */
export const PAKETRUNDEN: readonly number[] = [7, 10];
/** Vor dieser Runde ist die Werkstatt offen: noch ein Augment oder eines gegen eine Aufwertung tauschen. */
export const WERKSTATTRUNDE = 8;
/** Ab hier wertet eine der drei Karten ein Augment auf, das man schon hat. In prismatischen Runden gleich um zwei Stufen. */
export const AUFWERTEN_AB = 5;
/** Danach lohnt es sich nicht mehr, eine Aufgabe anzufangen. */
export const AUFGABEN_BIS = 5;
/** Wer sich in der Championauswahl einen zufälligen Freund geben lässt, bekommt ein Wertepaket und so viele Extrawürfe. */
export const MUTPROBE = { wuerfe: 2 };
/** Unter so viel Teamleben gibt es mit Trostpreis-Trixi jeweils ein großes Wertepaket. */
export const TROST: readonly number[] = [60, 30];
/** Sekunden je Phase. `gewaehlt`: So lange bleibt noch, wenn alle auf einem Feld stehen. */
export const ZEITEN = { erste: 50, mitAugment: 35, geldrunde: 40, vorbereitung: 30, vorlauf: 3, zweiKarten: 45, werkstatt: 60, ergebnis: 8, bereit: 1, wahl: 25, gewaehlt: 4, ziehung: 8 };
/** `kopfgeld` gibt es für beide Partner, wenn ihr Team in einer Runde das erste Mal jemanden besiegt. */
export const GOLD = { start: 500, geldrunde: 2500, kopfgeld: 250, verkauf: 0.5, schuhverkauf: 0.7 };

/** So viel Teamleben kostet eine Niederlage in dieser Runde. */
export const verlustIn = (runde: number): number => (runde <= 4 ? 15 : runde <= 7 ? 20 : runde <= 10 ? 30 : 35);
/** Gold, das jeder zu Beginn der Runde bekommt, egal ob er gewonnen, verloren oder ausgesetzt hat. */
export const goldIn = (runde: number): number => (runde === 1 ? GOLD.start : GELDRUNDEN.includes(runde) || (runde > GELDRUNDEN.at(-1)! && runde % 2) ? GOLD.geldrunde : 0);

/**
 * Karten, von denen man eine nimmt. Bei `augment` steht eine Id mit Stufe (`dickkopf+2`) für die Aufwertung eines eigenen.
 * `geschenk` und `werkstatt` stehen in `daten/geschenke.ts`. Wer in der Werkstatt umbaut, wählt erst mit `abgeben`, was
 * wegkommt, und dann mit `aufwerten`, was dafür steigt. `aufwerten` gibt es auch einzeln, etwa als Geschenk.
 */
export interface Angebot {
  art: 'augment' | 'paket' | 'item' | 'geschenk' | 'werkstatt' | 'abgeben' | 'aufwerten';
  /** Bei kleinen Paketen Silber, bei großen Prismatisch. Bei Items sagt sie, aus welchem Topf sie kommen. */
  seltenheit: Seltenheit;
  ids: string[];
  /** Nur bei `aufwerten` in der Werkstatt: das Augment, das dafür wegkommt. */
  weg?: string;
  /** Welche Karten schon einmal neu gewürfelt sind. Jede darf das einmal, danach kosten Würfe welche vom Gaststar. */
  gewuerfelt: boolean[];
  /** Alles, was hier schon zu sehen war. Das kommt beim Würfeln nicht noch einmal. */
  gesehen: string[];
}

/** Merkt sich, wie es vor einem Kauf war, damit er sich zurücknehmen lässt. */
interface Kauf {
  gold: number;
  items: string[];
  pakete: string[];
  nachschub: string[];
  wuerfe: number;
  stapel: Record<string, number>;
  /** Liegen die Karten dieses Kaufs noch auf dem Tisch? */
  offen: boolean;
  zufall: ZufallsZustand;
}

export interface Spieler {
  platz: number;
  team: number;
  champion: string;
  steuerung: Steuerung;
  /** Gilt, solange der Computer diesen Platz steuert. */
  koennen: Koennen;
  gold: number;
  items: string[];
  augments: string[];
  pakete: string[];
  angebot: Angebot | null;
  /** Angebote, die danach noch kommen. */
  wartend: Angebot[];
  /** Gesammelte Stapel je Item und Augment, siehe `Stapel`. */
  stapel: Record<string, number>;
  /** Zusätzliche Würfe, von einem Gaststar, aus einem Geschenk oder für die Mutprobe. */
  wuerfe: number;
  /** Hat sich einen zufälligen Freund geben lassen. */
  mutprobe: boolean;
  /** Belohnungen, die in den Rucksack kommen, sobald dort Platz ist. */
  nachschub: string[];
  /** Anteil, um den im Shop alles billiger ist. */
  rabatt: number;
  kaeufe: Kauf[];
  bereit: boolean;
  /** Takt des Matchs, ab dem die Ultimate wieder bereit ist. Sie läuft über alle Phasen weiter. */
  ultimateAb: number;
  /** Runde, ab der der Sprung auf D wieder geht. */
  huschAb: number;
  /** Eigener Zufall, damit Zurücknehmen und noch einmal Kaufen dasselbe Ergebnis bringt. */
  zufall: ZufallsZustand;
  statistik: Statistik;
}

export interface Team {
  nr: number;
  leben: number;
  /** Endplatzierung, solange das Team dabei ist null. */
  platzierung: number | null;
  /** Runde, in der es ausgeschieden ist. */
  ausIn: number | null;
  /** Bleibt beim ersten Ausscheiden mit einem Leben dabei? */
  rettung: boolean;
  /** Wie viele Trostpreise es schon bekommen hat. */
  trost: number;
}

/** Was im Festzelt gerade passiert. */
export interface Wahl {
  /** Drei Gäste, von links nach rechts. */
  kandidaten: string[];
  /** Welches Feld ein Computerspieler ansteuert und ab welchem Takt, je Platz. */
  plan: Record<string, { feld: number; ab: number }>;
  /** Wer gezogen wurde und auf welchem Feld er stand. `platz` ist null, wenn niemand gewählt hat. */
  gezogen: { platz: number | null; feld: number } | null;
}

export interface Rundenergebnis {
  runde: number;
  kaempfe: { teams: [number, number]; sieger: number; verlust: number; dauer: number }[];
  freilos: number | null;
}

export type Phase = 'wahl' | 'vorbereitung' | 'kampf' | 'ergebnis' | 'ende';

/** Vollständiger Stand eines Matchs, wieder reines JSON. */
export interface Matchstand {
  version: 5;
  takt: number;
  /** Reihenfolge der Karten. Jede Runde kommt die nächste dran, danach geht es von vorn los. */
  karten: string[];
  zufall: ZufallsZustand;
  runde: number;
  phase: Phase;
  seit: number;
  /** Takt, in dem die Phase von selbst endet. Null im Kampf und am Ende. */
  bis: number | null;
  teams: Team[];
  spieler: Spieler[];
  paarungen: [number, number][];
  freilos: number | null;
  verlauf: Rundenergebnis[];
  /** Teams, die in dieser Runde schon Kopfgeld bekommen haben. */
  kopfgeld: number[];
  /** Gewählte Gaststars, sie bleiben bis zum Ende. */
  gaeste: string[];
  wahl: Wahl | null;
  /** Das Festzelt, solange gewählt wird. */
  saal: Spielstand | null;
  kaempfe: Spielstand[];
}

export type Matchbefehl =
  | Befehl
  | { art: 'kaufen'; platz: number; item: string }
  | { art: 'verkaufen'; platz: number; fach: number }
  | { art: 'paket'; platz: number }
  | { art: 'ueberraschung'; platz: number }
  | { art: 'zuruecknehmen'; platz: number }
  /** Eine der drei Karten nehmen. */
  | { art: 'nehmen'; platz: number; wahl: number }
  /** Eine der drei Karten austauschen. */
  | { art: 'neuWuerfeln'; platz: number; karte: number }
  /** Drei zufällige große Items aus dem Shop, eines davon nimmt man. */
  | { art: 'tuete'; platz: number }
  | { art: 'bereit'; platz: number };

export type Matchereignis =
  | { art: 'phase'; phase: Phase }
  | { art: 'gekauft'; platz: number; was: string; zufaellig: boolean }
  | { art: 'verkauft'; platz: number; was: string }
  | { art: 'zurueckgenommen'; platz: number }
  /** Neues Augment oder eine Aufwertung, dann steht die Stufe mit in der Id. */
  | { art: 'augment'; platz: number; was: string }
  | { art: 'abgegeben'; platz: number; was: string }
  /** Die Aufgabe eines Augments ist geschafft. `was` ist die Id des Augments, `item` kommt dafür in den Rucksack. */
  | { art: 'aufgabeErfuellt'; platz: number; was: string; item: string | null }
  /** Ein Geschenk, das sofort wirkt: Gold, Teamleben oder Krimskrams. */
  | { art: 'geschenkGenommen'; platz: number; was: string; gold: number }
  /** Trostpreis für ein Team mit wenig Teamleben. */
  | { art: 'trost'; team: number }
  | { art: 'gewuerfelt'; platz: number }
  /** Aus dem Festzelt: Das Los ist gefallen. Danach zieht der Gaststar ein. */
  | { art: 'gezogen'; platz: number | null; feld: number }
  | { art: 'gastZiehtEin'; gast: string }
  /** Ein Wertepaket vom Gaststar. */
  | { art: 'geschenkt'; platz: number; was: string }
  | { art: 'gerettet'; team: number }
  /** Der erste Sieg über einen Gegner in dieser Runde bringt beiden Partnern Gold. `gefallen` ist der Platz des Besiegten. */
  | { art: 'kopfgeld'; team: number; menge: number; gefallen: number }
  | { art: 'kaufAbgelehnt'; platz: number; grund: 'gold' | 'voll' | 'doppelt' | 'schuhe' }
  | { art: 'ausgeschieden'; team: number; platzierung: number }
  | { art: 'gewonnen'; team: number };

export interface Matcheinstellung {
  startwert: number;
  /** Ohne Angabe kommen alle Karten in zufälliger Reihenfolge. */
  karten?: string[];
  belegung: Platzbelegung[];
}

/** Nur Augments und Items lassen sich neu würfeln. */
export const wuerfelbar = (a: Pick<Angebot, 'art'>): boolean => a.art === 'augment' || a.art === 'item';

const istKampfbefehl = (b: Matchbefehl): b is Befehl => 'einheit' in b;

/** Welcher Gaststar steht in dieser Runde am Rand? Wer im Kampf eingreift, geht vor. Zwei davon wechseln sich ab. */
export function gastIn(m: Pick<Matchstand, 'gaeste'>, runde: number): string | null {
  const aktive = m.gaeste.filter((g) => gastNach(g).auftritt);
  return aktive[runde % aktive.length] ?? m.gaeste.at(-1) ?? null;
}
export const karteIn = (m: Pick<Matchstand, 'karten'>, runde: number): string => m.karten[(runde - 1) % m.karten.length];

/** Preis für einen Spieler, Rabatte schon abgezogen. */
export const preisFuer = (s: Pick<Spieler, 'items' | 'augments' | 'rabatt'>, preis: number): number =>
  Math.round((preis * (1 - teile(s).reduce((r, t) => r + (t.eigen?.rabatt ?? 0), s.rabatt))) / 10) * 10;
export const verkaufswert = (id: string): number => Math.round((itemNach(id).preis * (istSchuh(id) ? GOLD.schuhverkauf : GOLD.verkauf)) / 10) * 10;

/** Alle Augments einer Seltenheit, die ein Spieler noch gebrauchen kann. */
export function moeglicheAugments(s: Pick<Spieler, 'champion' | 'augments'>, seltenheit: Seltenheit, runde: number): AugmentDaten[] {
  const c = championNach(s.champion);
  const eigene = s.augments.map(augmentNach);
  return AUGMENTS.filter((a) => a.seltenheit === seltenheit && passt(a, c) && !eigene.some((e) => e.id === a.id)
    // Zwei Zauber passen nicht auf eine Taste, zwei Größen nicht in eine Figur, und Gold auf Raten lohnt sich spät nicht mehr
    && !(a.eigen?.ersetztF && eigene.some((e) => e.eigen?.ersetztF)) && !(a.eigen?.groesse && eigene.some((e) => e.eigen?.groesse))
    && !(a.eigen?.goldJeRunde && runde > 5) && !(a.aufgabe && runde > AUFGABEN_BIS));
}

/** Wie weit die Aufgabe eines Augments ist, samt dem laufenden Kampf. */
export function aufgabenstand(a: AugmentDaten, bisher: number, statistik?: Statistik): number {
  const q = statistik;
  const dazu = !q || !a.aufgabe || a.aufgabe.zaehlt === 'siege' ? 0 : a.aufgabe.zaehlt === 'beteiligt' ? q.kills + q.vorlagen : q[a.aufgabe.zaehlt];
  return Math.min(a.aufgabe?.ziel ?? 0, Math.floor(bisher + dazu));
}

function ziehen<T>(zufall: ZufallsZustand, liste: readonly T[], anzahl: number): T[] {
  const rest = [...liste];
  const gezogen: T[] = [];
  while (gezogen.length < anzahl && rest.length) gezogen.push(...rest.splice(ganzeZahl(zufall, rest.length), 1));
  return gezogen;
}

/** Acht Plätze: du, auf Wunsch ein bestimmter Partner, der Rest zufällig und je Team möglichst zwei verschiedene Klassen. Ohne `wer` ist es eine Mutprobe, und der Zufall sucht dir einen Freund aus. */
export function matchBelegung(startwert: number, wer: string | null, partner: string | null, koennen: Koennen = 'mittel'): Platzbelegung[] {
  const zufall = zufallAusStartwert(startwert);
  const ich = wer ?? ziehen(zufall, CHAMPIONS.map((c) => c.id).filter((id) => id !== partner), 1)[0];
  const uebrig = ziehen(zufall, CHAMPIONS.map((c) => c.id).filter((id) => id !== ich && id !== partner), CHAMPIONS.length);
  const klasse = (id: string) => championNach(id).kampf.klasse;
  const dazu = (erster: string) => {
    const i = Math.max(0, uebrig.findIndex((id) => klasse(id) !== klasse(erster)));
    return uebrig.splice(i, 1)[0];
  };
  const plaetze = [ich, partner && partner !== ich ? partner : dazu(ich)];
  while (plaetze.length < TEAMS * 2) {
    const erster = uebrig.shift()!;
    plaetze.push(erster, dazu(erster));
  }
  return plaetze.map((champion, platz) => ({ platz, champion, steuerung: platz === 0 ? 'mensch' : 'computer', koennen, ...(platz === 0 && wer === null && { mutprobe: true }) }));
}

/** Acht Plätze für mehrere Menschen: Ihre Plätze und Champions stehen fest, den Rest spielt der Computer, je Team möglichst mit zwei verschiedenen Klassen. */
export function raumBelegung(startwert: number, menschen: readonly { platz: number; champion: string }[], koennen: Koennen = 'mittel'): Platzbelegung[] {
  const zufall = zufallAusStartwert(startwert);
  const plaetze: (string | undefined)[] = Array.from({ length: TEAMS * 2 }, (_, platz) => menschen.find((m) => m.platz === platz)?.champion);
  const uebrig = ziehen(zufall, CHAMPIONS.map((c) => c.id).filter((id) => !plaetze.includes(id)), CHAMPIONS.length);
  const klasse = (id: string) => championNach(id).kampf.klasse;
  return plaetze.map((mensch, platz) => {
    const partner = plaetze[platz ^ 1];
    const i = Math.max(0, uebrig.findIndex((id) => !partner || klasse(id) !== klasse(partner)));
    const champion = (plaetze[platz] = mensch ?? uebrig.splice(i, 1)[0]);
    return { platz, champion, steuerung: mensch ? 'mensch' : 'computer', koennen };
  });
}

/** Alle Möglichkeiten, die verbliebenen Teams gegeneinander antreten zu lassen. */
function moeglichePaarungen(teams: number[]): { paare: [number, number][]; freilos: number | null }[] {
  if (teams.length === 2) return [{ paare: [[teams[0], teams[1]]], freilos: null }];
  if (teams.length === 3) return teams.map((f) => ({ paare: [teams.filter((t) => t !== f) as [number, number]], freilos: f }));
  const [a, b, c, d] = teams;
  return [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]].map((p) => ({ paare: p as [number, number][], freilos: null }));
}

export class Match {
  readonly stand: Matchstand;
  kaempfe: Simulation[];
  /** Das Festzelt während der Wahl, sonst null. */
  saal: Simulation | null;
  private ereignisse: Matchereignis[] = [];

  private constructor(stand: Matchstand) {
    this.stand = stand;
    this.kaempfe = stand.kaempfe.map((k) => Simulation.ausStand(k));
    this.saal = stand.saal && Simulation.ausStand(stand.saal);
  }

  static neu(e: Matcheinstellung): Match {
    if (e.belegung.length !== TEAMS * 2) throw new Error('Ein Match braucht acht Plätze.');
    const zufall = zufallAusStartwert(e.startwert);
    const m = new Match({
      version: 5, takt: 0, karten: e.karten ?? ziehen(zufall, KARTEN.map((k) => k.id), KARTEN.length), zufall, runde: 0, phase: 'vorbereitung', seit: 0, bis: null,
      teams: Array.from({ length: TEAMS }, (_, nr) => ({ nr, leben: TEAMLEBEN, platzierung: null, ausIn: null, rettung: false, trost: 0 })),
      spieler: [...e.belegung].sort((a, b) => a.platz - b.platz).map((b): Spieler => ({
        platz: b.platz, team: Math.floor(b.platz / 2), champion: b.champion, steuerung: b.steuerung, koennen: b.koennen ?? 'mittel', gold: 0, items: [], augments: [], pakete: [],
        angebot: null, wartend: [], stapel: {}, wuerfe: b.mutprobe ? MUTPROBE.wuerfe : 0, mutprobe: !!b.mutprobe, nachschub: [], rabatt: 0, kaeufe: [], bereit: false, ultimateAb: 0, huschAb: 1, zufall: zufallAusStartwert(e.startwert ^ (0x51f15e + b.platz * 7919)),
        statistik: { schaden: 0, erlitten: 0, heilung: 0, kills: 0, tode: 0, vorlagen: 0 },
      })),
      paarungen: [], freilos: null, verlauf: [], kopfgeld: [], gaeste: [], wahl: null, saal: null, kaempfe: [],
    });
    m.rundeBeginnen();
    return m;
  }

  speichern(): string {
    return JSON.stringify(this.stand);
  }

  static laden(text: string): Match {
    const stand = JSON.parse(text) as Matchstand;
    if (stand.version !== 5) throw new Error('Dieses Match stammt aus einer anderen Version.');
    return new Match(stand);
  }

  spieler(platz: number): Spieler {
    const s = this.stand.spieler.find((x) => x.platz === platz);
    if (!s) throw new Error(`Platz ${platz} gibt es nicht.`);
    return s;
  }

  /** Nummer des Kampfes, in dem dieses Team gerade steckt, oder null. */
  kampfVon(team: number): number | null {
    const i = this.stand.paarungen.findIndex((p) => p.includes(team));
    return i < 0 ? null : i;
  }

  /** Übergibt einen Platz an Mensch oder Computer, in jeder Phase. */
  steuerungSetzen(platz: number, steuerung: Steuerung): void {
    this.spieler(platz).steuerung = steuerung;
    for (const k of [...this.kaempfe, ...(this.saal ? [this.saal] : [])]) if (k.stand.einheiten.some((e) => e.platz === platz)) k.steuerungSetzen(platz, steuerung);
  }

  /** Rechnet einen Takt weiter. `kampf` enthält die Meldungen je Kampf in der Reihenfolge der Paarungen, bei der Wahl die aus dem Festzelt. */
  schritt(befehle: readonly Matchbefehl[]): { match: Matchereignis[]; kampf: Ereignis[][] } {
    const { stand } = this;
    this.ereignisse = [];
    let kampf: Ereignis[][] = [];
    for (const b of befehle) if (!istKampfbefehl(b)) this.ausfuehren(b);
    if (stand.phase === 'wahl') kampf = [this.wahlSchritt(befehle.filter(istKampfbefehl))];
    else if (stand.phase === 'vorbereitung') {
      this.computerEinkaufen();
      const lebende = stand.spieler.filter((s) => stand.teams[s.team].platzierung === null);
      if (lebende.every((s) => s.bereit)) stand.bis = Math.min(stand.bis!, stand.takt + inTakten(ZEITEN.bereit));
      if (stand.takt >= stand.bis!) this.kampfBeginnen();
    } else if (stand.phase === 'kampf') {
      const kampfbefehle = befehle.filter(istKampfbefehl);
      kampf = this.kaempfe.map((k) => {
        const vorbei = k.stand.kampf.phase === 'vorbei';
        const meldungen = k.schritt(kampfbefehle.filter((b) => k.einheit(b.einheit)));
        for (const x of meldungen) if (x.art === 'gefallen') this.kopfgeldZahlen(k, x.einheit);
        if (!vorbei && k.stand.kampf.phase === 'vorbei') this.kampfAuswerten(k);
        return meldungen;
      });
      // Nach dem letzten Kampf bleibt kurz Zeit zum Jubeln
      if (this.kaempfe.every((k) => k.stand.kampf.phase === 'vorbei' && k.stand.takt - k.stand.kampf.seit > inTakten(2.4))) this.rundeAuswerten();
    } else if (stand.phase === 'ergebnis') {
      const menschen = stand.spieler.filter((s) => s.steuerung === 'mensch' && stand.teams[s.team].platzierung === null);
      if (stand.takt >= stand.bis! || (menschen.length && menschen.every((s) => s.bereit))) this.rundeBeginnen();
    }
    stand.takt++;
    return { match: this.ereignisse, kampf };
  }

  /** Rechnet ohne Zuschauer bis zum Ende weiter. */
  zuEnde(hoechstens = inTakten(60 * 60)): void {
    for (let i = 0; i < hoechstens && this.stand.phase !== 'ende'; i++) this.schritt([]);
  }

  private phaseSetzen(phase: Phase, dauer: number | null): void {
    Object.assign(this.stand, { phase, seit: this.stand.takt, bis: dauer === null ? null : this.stand.takt + inTakten(dauer) });
    this.ereignisse.push({ art: 'phase', phase });
  }

  private rundeBeginnen(): void {
    const { stand } = this;
    stand.runde++;
    stand.kaempfe = [];
    this.kaempfe = [];
    if (WAHLRUNDEN.includes(stand.runde)) this.wahlBeginnen();
    else this.einkaufBeginnen();
  }

  /** Alle, die noch dabei sind, treffen sich im Festzelt. */
  private wahlBeginnen(): void {
    const { stand } = this;
    const dabei = stand.spieler.filter((s) => stand.teams[s.team].platzierung === null);
    const kandidaten = ziehen(stand.zufall, GAESTE.map((g) => g.id).filter((g) => !stand.gaeste.includes(g)), WAHLFELDER.length);
    stand.wahl = {
      kandidaten, gezogen: null,
      plan: Object.fromEntries(dabei.map((s) => [s.platz, { feld: ganzeZahl(stand.zufall, WAHLFELDER.length), ab: stand.takt + inTakten(1 + naechsteZahl(stand.zufall) * 6) }])),
    };
    this.saal = Simulation.neu({
      startwert: ganzeZahl(stand.zufall, 2 ** 31), karte: 'festzelt', frei: true, idNachPlatz: true,
      belegung: dabei.map((s) => ({ platz: s.platz, champion: s.champion, steuerung: s.steuerung })),
    });
    stand.saal = this.saal.stand;
    this.phaseSetzen('wahl', ZEITEN.wahl);
  }

  /** Auf welchem Feld steht dieser Platz? Null, solange er auf keinem steht. */
  stimme(platz: number): number | null {
    const e = this.saal?.einheit(platz);
    const i = e ? WAHLFELDER.findIndex((f) => abstand(f, e) <= WAHLRADIUS) : -1;
    return i < 0 ? null : i;
  }

  /** Alle laufen auf ein Feld. Danach wird ein Spieler gezogen, und der Gast auf seinem Feld zieht ein. */
  private wahlSchritt(befehle: readonly Befehl[]): Ereignis[] {
    const { stand } = this;
    const saal = this.saal!;
    const wahl = stand.wahl!;
    if (wahl.gezogen) {
      if (stand.takt >= stand.bis!) this.gastZiehtEin(wahl.kandidaten[wahl.gezogen.feld]);
      return stand.phase === 'wahl' ? saal.schritt([]) : [];
    }
    const laufen: Befehl[] = [];
    for (const e of saal.stand.einheiten) {
      const p = wahl.plan[e.platz];
      if (e.steuerung !== 'computer' || stand.takt !== p.ab) continue;
      // Der Partner eines Menschen geht mit, wenn der schon auf einem Feld steht
      const partner = saal.stand.einheiten.find((u) => u.team === e.team && u.steuerung === 'mensch');
      p.feld = (partner && this.stimme(partner.platz)) ?? p.feld;
      const w = naechsteZahl(stand.zufall) * 2 * Math.PI;
      const weit = Math.sqrt(naechsteZahl(stand.zufall)) * WAHLRADIUS * 0.7;
      const f = WAHLFELDER[p.feld];
      laufen.push({ art: 'bewegen', einheit: e.id, ziel: { x: f.x + Math.cos(w) * weit, z: f.z + Math.sin(w) * weit } });
    }
    const meldungen = saal.schritt([...befehle, ...laufen]);
    const { einheiten } = saal.stand;
    if (einheiten.every((e) => !e.weg.length && this.stimme(e.platz) !== null)) stand.bis = Math.min(stand.bis!, stand.takt + inTakten(ZEITEN.gewaehlt));
    if (stand.takt < stand.bis!) return meldungen;
    // Jeder auf einem Feld ist ein Los. Mehr Stimmen heißt mehr Chancen, entschieden ist damit nichts
    const lose = einheiten.filter((e) => this.stimme(e.platz) !== null);
    const platz = lose.length ? lose[ganzeZahl(stand.zufall, lose.length)].platz : null;
    wahl.gezogen = { platz, feld: platz === null ? ganzeZahl(stand.zufall, WAHLFELDER.length) : this.stimme(platz)! };
    stand.bis = stand.takt + inTakten(ZEITEN.ziehung);
    for (const e of einheiten) Object.assign(e, { weg: [], auftrag: 'nichts' });
    this.ereignisse.push({ art: 'gezogen', ...wahl.gezogen });
    return meldungen;
  }

  private gastZiehtEin(id: string): void {
    const { stand } = this;
    const regel: Matchregel = gastNach(id).matchregel ?? {};
    stand.gaeste.push(id);
    stand.wahl = stand.saal = this.saal = null;
    for (const s of stand.spieler) {
      s.wuerfe += regel.wuerfe ?? 0;
      s.rabatt = Math.max(s.rabatt, regel.rabatt ?? 0);
    }
    if (regel.rettung) for (const t of stand.teams) t.rettung = t.platzierung === null;
    this.ereignisse.push({ art: 'gastZiehtEin', gast: id });
    this.einkaufBeginnen(regel);
  }

  private hatRegel(k: keyof Matchregel): Matchregel | undefined {
    return this.stand.gaeste.map((g) => gastNach(g).matchregel).find((m) => m?.[k] !== undefined);
  }

  /** `neu` ist die Regel des Gaststars, der gerade eingezogen ist. */
  private einkaufBeginnen(neu: Matchregel = {}): void {
    const { stand } = this;
    const { runde } = stand;
    this.paaren();
    const mitAugment = AUGMENTRUNDEN.includes(runde) || !!neu.augmentDazu;
    const seltenheit = mitAugment ? this.seltenheitZiehen() : null;
    const geschenke = runde === GESCHENKRUNDEN.wahl ? ziehen(stand.zufall, GESCHENKE, 3).map((g) => g.id) : [];
    const werkstatt = runde === WERKSTATTRUNDE ? this.seltenheitZiehen() : null;
    const trostpreise = this.trostpreise();
    for (const s of stand.spieler) {
      if (stand.teams[s.team].platzierung !== null) continue;
      s.gold += goldIn(runde) + (this.hatRegel('goldJeRunde')?.goldJeRunde ?? 0) + teile(s).reduce((g, t) => g + (t.eigen?.goldJeRunde ?? 0), 0);
      s.bereit = false;
      s.kaeufe = [];
      this.nachschubGeben(s);
      if (this.hatRegel('paketGeschenkt')) this.paketSchenken(s);
      s.angebot = null;
      const grosses = () => this.angebot('paket', 'prismatisch', this.pakete(s, 3, [], true));
      s.wartend = [
        ...(seltenheit ? [this.augmentAngebot(s, seltenheit)] : []),
        ...(runde === 1 && s.mutprobe ? [this.angebot('paket', 'silber', this.pakete(s, 3))] : []),
        ...(neu.aufwerten ? this.feinschliff(s) : []),
        ...(runde === GESCHENKRUNDEN.item && s.items.length < RUCKSACK ? [this.angebot('item', 'prismatisch', this.prismatische(s, 3))] : []),
        ...(PAKETRUNDEN.includes(runde) ? [grosses()] : []),
        ...Array.from({ length: trostpreise[s.team] ?? 0 }, grosses),
        ...(geschenke.length ? [this.angebot('geschenk', 'gold', [...geschenke])] : []),
        ...(werkstatt ? [this.werkstatt(s, werkstatt)] : []),
      ].filter((a) => a.ids.length);
      this.naechsteKarten(s);
    }
    const karten = Math.max(...stand.spieler.map((s) => (s.angebot ? 1 : 0) + s.wartend.length));
    this.phaseSetzen('vorbereitung', runde === 1 ? ZEITEN.erste : werkstatt ? ZEITEN.werkstatt : karten > 1 ? ZEITEN.zweiKarten : karten ? ZEITEN.mitAugment : goldIn(runde) ? ZEITEN.geldrunde : ZEITEN.vorbereitung);
  }

  /** Wie viele Trostpreise jedes Team in dieser Runde bekommt. */
  private trostpreise(): Record<number, number> {
    if (!this.hatRegel('trost')) return {};
    return Object.fromEntries(this.stand.teams.filter((t) => t.platzierung === null).map((t) => {
      const faellig = TROST.filter((x) => t.leben < x).length;
      const neu = Math.max(0, faellig - t.trost);
      t.trost = Math.max(t.trost, faellig);
      if (neu) this.ereignisse.push({ art: 'trost', team: t.nr });
      return [t.nr, neu];
    }));
  }

  private paketSchenken(s: Spieler): void {
    const [p] = this.pakete(s, 1);
    s.pakete.push(p);
    this.ereignisse.push({ art: 'geschenkt', platz: s.platz, was: p });
  }

  /** Legt verdiente Belohnungen in den Rucksack, solange Platz ist. */
  private nachschubGeben(s: Spieler): void {
    while (s.nachschub.length && s.items.length < RUCKSACK) s.items.push(s.nachschub.shift()!);
  }

  private readonly angebot = (art: Angebot['art'], seltenheit: Seltenheit, ids: string[]): Angebot => ({ art, seltenheit, ids, gewuerfelt: ids.map(() => false), gesehen: [...ids] });
  /** Augments einer Seltenheit. Reichen die nicht mehr, füllen welche aus den anderen auf. */
  private readonly augments = (s: Spieler, seltenheit: Seltenheit, anzahl: number, ausser: readonly string[] = []): string[] => {
    const uebrig = (x: Seltenheit) => moeglicheAugments(s, x, this.stand.runde).filter((a) => !ausser.includes(a.id));
    const ids = ziehen(s.zufall, uebrig(seltenheit), anzahl).map((a) => a.id);
    const andere = ids.length < anzahl ? (Object.keys(SELTENHEITEN) as Seltenheit[]).filter((x) => x !== seltenheit).flatMap(uebrig) : [];
    return [...ids, ...ziehen(s.zufall, andere, anzahl - ids.length).map((a) => a.id)];
  };
  /** Drei Augments. Ab Runde 5 ist die dritte Karte eine Aufwertung, wenn es etwas aufzuwerten gibt. */
  private readonly augmentAngebot = (s: Spieler, seltenheit: Seltenheit): Angebot => {
    const [stufe] = this.stand.runde >= AUFWERTEN_AB ? this.aufwertungen(s, seltenheit, 1) : [];
    return this.angebot('augment', seltenheit, stufe ? [...this.augments(s, seltenheit, 2), stufe] : this.augments(s, seltenheit, 3));
  };
  /** Eigene Augments eine Stufe höher, in prismatischen Runden gleich zwei. */
  private readonly aufwertungen = (s: Spieler, seltenheit: Seltenheit, anzahl: number, ausser: readonly string[] = []): string[] =>
    ziehen(s.zufall, this.aufwertbare(s).map((id) => aufgewertet(id, seltenheit === 'prismatisch' ? 2 : 1)).filter((id) => !ausser.includes(id)), anzahl);
  /** Gold auf Raten lohnt sich spät nicht mehr. */
  private readonly aufwertbare = (s: Spieler): string[] => s.augments.filter((id) => aufwertbar(id) && !(augmentNach(id).eigen?.goldJeRunde && this.stand.runde > 9));
  /** Alle eigenen Augments zur Wahl, das beste zuerst. `weg` kommt dafür weg. */
  private readonly aufwertangebot = (s: Spieler, stufen: number, weg?: string): Angebot => {
    const ids = this.aufwertbare(s).filter((id) => id !== weg).sort((a, b) => augmentwert(b) - augmentwert(a)).map((id) => aufgewertet(id, stufen));
    return { ...this.angebot('aufwerten', 'gold', ids), ...(weg && { weg }) };
  };
  /** Was sich hergeben lässt, ohne dass danach nichts mehr zum Aufwerten da ist, das schwächste zuerst. */
  private readonly abzugeben = (s: Spieler): string[] => {
    const stufen = this.aufwertbare(s);
    return s.augments.filter((id) => stufen.some((x) => x !== id)).sort((a, b) => augmentwert(a) - augmentwert(b));
  };
  private readonly werkstatt = (s: Spieler, seltenheit: Seltenheit): Angebot => this.angebot('werkstatt', seltenheit, this.abzugeben(s).length ? ['platz', 'umbau'] : ['platz']);
  private readonly pakete = (s: Spieler, anzahl: number, ausser: readonly string[] = [], gross = false): string[] =>
    ziehen(s.zufall, PAKETE.filter((x) => !!x.gross === gross && passt(x, championNach(s.champion)) && !ausser.includes(x.id)), anzahl).map((p) => p.id);
  private readonly shopware = (s: Spieler, anzahl: number, ausser: readonly string[] = []): string[] =>
    ziehen(s.zufall, SHOP.filter((x) => x.preis >= GROSSES_ITEM && passt(x, championNach(s.champion)) && !s.items.includes(x.id) && !ausser.includes(x.id)), anzahl).map((i) => i.id);
  private readonly prismatische = (s: Spieler, anzahl: number, ausser: readonly string[] = []): string[] =>
    ziehen(s.zufall, PRISMATISCH.filter((x) => passt(x, championNach(s.champion)) && !s.items.includes(x.id) && !ausser.includes(x.id)), anzahl).map((i) => i.id);

  /** Silber, Gold und Prismatisch sind in jeder Augmentrunde gleich wahrscheinlich. */
  private seltenheitZiehen(): Seltenheit {
    const namen = Object.keys(SELTENHEITEN) as Seltenheit[];
    return namen[ganzeZahl(this.stand.zufall, namen.length)];
  }

  /**
   * Wer am seltensten gegeneinander gespielt hat, ist dran. So spielt jeder gegen jeden, bevor sich
   * etwas wiederholt. Bei drei Teams setzt reihum eines aus.
   */
  private paaren(): void {
    const { stand } = this;
    const teams = stand.teams.filter((t) => t.platzierung === null).map((t) => t.nr);
    // Zählt nur ab der Runde, in der diese Teams unter sich sind, frühere Begegnungen entscheiden bei Gleichstand
    const seit = Math.max(0, ...stand.teams.map((t) => t.ausIn ?? 0));
    const gleich = (p: readonly number[], q: readonly number[]) => p[0] === q[0] && p[1] === q[1];
    const spiele = (p: [number, number], ab: number) => stand.verlauf.filter((v) => v.runde > ab && v.kaempfe.some((k) => gleich(k.teams, p))).length;
    const frei = (t: number) => stand.verlauf.filter((v) => v.freilos === t).length;
    const wahl = moeglichePaarungen(teams)
      .map((m) => ({
        ...m, wert: m.paare.reduce((s, p) => s + spiele(p, seit) * 1000 + spiele(p, 0), 0) + (m.freilos === null ? 0 : frei(m.freilos) * 100000) + naechsteZahl(stand.zufall) * 0.5,
      }))
      .sort((a, b) => a.wert - b.wert)[0];
    stand.paarungen = wahl.paare;
    stand.freilos = wahl.freilos;
  }

  private kampfBeginnen(): void {
    const { stand } = this;
    // Wer nicht gewählt hat, bekommt das erste Angebot
    for (const s of stand.spieler) while (s.angebot) this.nehmen(s, 0);
    this.kaempfe = stand.paarungen.map((teams) => Simulation.neu({
      startwert: ganzeZahl(stand.zufall, 2 ** 31), karte: karteIn(stand, stand.runde), vorlauf: ZEITEN.vorlauf, idNachPlatz: true,
      ereignisse: { ring: true, pflanzen: true, portale: true, gast: gastIn(stand, stand.runde) },
      belegung: stand.spieler.filter((s) => teams.includes(s.team)).map((s) => ({ platz: s.platz, champion: s.champion, steuerung: s.steuerung, koennen: s.koennen, ausstattung: this.ausstattung(s) })),
    }));
    stand.kaempfe = this.kaempfe.map((k) => k.stand);
    stand.kopfgeld = [];
    this.phaseSetzen('kampf', null);
  }

  /** Fällt ein Gegner, gibt es für das andere Team Gold, einmal je Runde und egal, wie der Kampf ausgeht. */
  private kopfgeldZahlen(k: Simulation, gefallen: number): void {
    const { stand } = this;
    const opfer = this.spieler(k.einheit(gefallen)!.platz);
    const team = stand.paarungen.find((p) => p.includes(opfer.team))?.find((n) => n !== opfer.team);
    if (team === undefined || stand.kopfgeld.includes(team)) return;
    stand.kopfgeld.push(team);
    for (const s of stand.spieler) if (s.team === team) s.gold += GOLD.kopfgeld;
    this.ereignisse.push({ art: 'kopfgeld', team, menge: GOLD.kopfgeld, gefallen: opfer.platz });
  }

  /** Womit ein Spieler in den Kampf dieser Runde geht. */
  ausstattung(s: Spieler): Ausstattung {
    const { runde, takt } = this.stand;
    return {
      stufe: runde, items: s.items, augments: s.augments, pakete: s.pakete, stapel: s.stapel, ultimateFrei: runde >= ULTIMATE_AB, huschBereit: runde >= s.huschAb || !!this.hatRegel('huschPause'),
      ultimateRest: Math.max(0, s.ultimateAb - takt - inTakten(ZEITEN.vorlauf)),
      huschPause: this.hatRegel('huschPause')?.huschPause ?? null, riese: !!this.hatRegel('riesen'), zweiteHilfe: !!this.hatRegel('zweiteHilfe'),
    };
  }

  private kampfAuswerten(k: Simulation): void {
    for (const e of k.stand.einheiten) {
      const s = this.spieler(e.platz);
      for (const w of ['schaden', 'erlitten', 'heilung', 'kills', 'tode', 'vorlagen'] as const) s.statistik[w] += e.statistik[w];
      for (const t of teile(s)) {
        if (!t.stapel?.bleibt) continue;
        const gewonnen = t.stapel.wann === 'sieg' && k.stand.kampf.sieger === e.team ? 1 : 0;
        s.stapel[t.id] = Math.min(t.stapel.hoechstens, (e.stapel[t.id]?.n ?? 0) + gewonnen);
      }
      this.aufgabenZaehlen(s, e.statistik, k.stand.kampf.sieger === e.team);
      s.ultimateAb = e.bereitAb.r >= GESPERRT ? 0 : this.stand.takt + Math.max(0, e.bereitAb.r - k.stand.takt);
      if (e.bereitAb.d >= GESPERRT && this.stand.runde >= s.huschAb) s.huschAb = this.stand.runde + 2;
    }
  }

  /** Eine geschaffte Aufgabe hebt ihr Augment auf Stufe 2, das ist die Belohnung. */
  private aufgabenZaehlen(s: Spieler, statistik: Statistik, gewonnen: boolean): void {
    s.augments.forEach((id, i) => {
      const a = augmentNach(id);
      if (!a.aufgabe || a.stufe > 1) return;
      const n = aufgabenstand(a, (s.stapel[a.id] ?? 0) + (a.aufgabe.zaehlt === 'siege' && gewonnen ? 1 : 0), statistik);
      s.stapel[a.id] = n;
      if (n < a.aufgabe.ziel) return;
      delete s.stapel[a.id];
      s.augments[i] = aufgewertet(id);
      if (a.aufgabe.item) s.nachschub.push(a.aufgabe.item);
      this.ereignisse.push({ art: 'aufgabeErfuellt', platz: s.platz, was: s.augments[i], item: a.aufgabe.item ?? null });
    });
  }

  private rundeAuswerten(): void {
    const { stand } = this;
    const verlust = verlustIn(stand.runde);
    const verlierer: { team: Team; schaden: number }[] = [];
    const kaempfe = this.kaempfe.map((k, i) => {
      const teams = stand.paarungen[i];
      const sieger = k.stand.kampf.sieger!;
      const team = stand.teams[teams.find((t) => t !== sieger)!];
      team.leben -= verlust;
      if (team.leben <= 0 && team.rettung) {
        Object.assign(team, { leben: 1, rettung: false });
        this.ereignisse.push({ art: 'gerettet', team: team.nr });
      }
      verlierer.push({ team, schaden: k.stand.einheiten.reduce((s, e) => s + (e.team === team.nr ? e.statistik.schaden : 0), 0) });
      return { teams, sieger, verlust, dauer: (k.stand.kampf.seit - k.stand.kampf.beginn) / 60 };
    });
    stand.verlauf.push({ runde: stand.runde, kaempfe, freilos: stand.freilos });
    // Scheiden zwei Teams zugleich aus, liegt das mit mehr übrigem Leben vorn, danach zählt der Schaden
    const raus = verlierer.filter((v) => v.team.leben <= 0).sort((a, b) => b.team.leben - a.team.leben || b.schaden - a.schaden);
    const dabei = stand.teams.filter((t) => t.platzierung === null).length - raus.length;
    raus.forEach(({ team }, i) => {
      Object.assign(team, { leben: 0, platzierung: dabei + 1 + i, ausIn: stand.runde });
      this.ereignisse.push({ art: 'ausgeschieden', team: team.nr, platzierung: team.platzierung! });
    });
    for (const s of stand.spieler) s.bereit = false;
    if (dabei > 1) {
      this.phaseSetzen('ergebnis', ZEITEN.ergebnis);
      return;
    }
    const sieger = stand.teams.find((t) => t.platzierung === null)!;
    sieger.platzierung = 1;
    this.ereignisse.push({ art: 'gewonnen', team: sieger.nr });
    this.phaseSetzen('ende', null);
  }

  private computerEinkaufen(): void {
    const { stand } = this;
    for (const s of stand.spieler) {
      // Einer nach dem anderen, etwa zwei Entscheidungen in der Sekunde
      if (s.steuerung !== 'computer' || s.bereit || stand.teams[s.team].platzierung !== null || (stand.takt - stand.seit + s.platz * 4) % 32 !== 31) continue;
      const gegenueber = stand.paarungen.find((p) => p.includes(s.team))?.find((n) => n !== s.team);
      this.ausfuehren(computerEinkauf(s, stand.runde, stand.spieler.filter((x) => x.team === gegenueber)));
    }
  }

  /** Einkaufen, Augments und Bereitmeldung. Was nicht geht, wird verworfen. */
  private ausfuehren(b: Exclude<Matchbefehl, Befehl>): void {
    const { stand } = this;
    const s = stand.spieler.find((x) => x.platz === b.platz);
    if (!s || stand.teams[s.team].platzierung !== null) return;
    if (b.art === 'bereit') {
      if (stand.phase === 'ergebnis' || (stand.phase === 'vorbereitung' && !s.angebot)) s.bereit = true;
      return;
    }
    if (stand.phase !== 'vorbereitung') return;
    if (b.art === 'neuWuerfeln') this.neuWuerfeln(s, b.karte);
    if (b.art === 'nehmen') this.nehmen(s, b.wahl);
    // Mitten im Umbau geht es zurück an die Werkbank, bis dahin ist noch nichts passiert
    if (b.art === 'zuruecknehmen' && s.angebot && (s.angebot.art === 'abgeben' || s.angebot.weg)) {
      s.angebot = this.werkstatt(s, s.angebot.seltenheit);
      this.ereignisse.push({ art: 'zurueckgenommen', platz: s.platz });
      return;
    }
    // Einen angefangenen Zufallskauf darf man noch zurücknehmen, sonst geht erst wieder etwas, wenn die Karte gewählt ist
    if (s.bereit || (s.angebot && !(b.art === 'zuruecknehmen' && s.kaeufe.at(-1)?.offen))) return;
    const ablehnen = (grund: 'gold' | 'voll' | 'doppelt' | 'schuhe') => this.ereignisse.push({ art: 'kaufAbgelehnt', platz: s.platz, grund });
    const merken = (offen = false) => s.kaeufe.push({ offen, gold: s.gold, items: [...s.items], pakete: [...s.pakete], nachschub: [...s.nachschub], wuerfe: s.wuerfe, stapel: { ...s.stapel }, zufall: [...s.zufall] });
    switch (b.art) {
      case 'kaufen': {
        const item = istItem(b.item) ? SHOP.find((i) => i.id === b.item) : undefined;
        if (!item) return;
        const preis = preisFuer(s, item.preis);
        if (s.items.includes(item.id)) return void ablehnen('doppelt');
        // Zwei Füße, ein Paar
        if (istSchuh(item.id) && s.items.some(istSchuh)) return void ablehnen('schuhe');
        if (s.items.length >= RUCKSACK) return void ablehnen('voll');
        if (s.gold < preis) return void ablehnen('gold');
        merken();
        s.gold -= preis;
        s.items.push(item.id);
        this.ereignisse.push({ art: 'gekauft', platz: s.platz, was: item.id, zufaellig: false });
        return;
      }
      case 'verkaufen': {
        const id = s.items[b.fach];
        if (!id) return;
        merken();
        s.items.splice(b.fach, 1);
        delete s.stapel[id];
        s.gold += verkaufswert(id);
        this.nachschubGeben(s);
        this.ereignisse.push({ art: 'verkauft', platz: s.platz, was: id });
        return;
      }
      case 'paket': {
        const preis = preisFuer(s, PAKETPREIS);
        if (s.gold < preis) return void ablehnen('gold');
        merken(true);
        s.gold -= preis;
        s.angebot = this.angebot('paket', 'silber', this.pakete(s, 3));
        return;
      }
      case 'tuete':
      case 'ueberraschung': {
        const preis = preisFuer(s, b.art === 'tuete' ? TUETENPREIS : UEBERRASCHUNGSPREIS);
        if (s.items.length >= RUCKSACK) return void ablehnen('voll');
        if (s.gold < preis) return void ablehnen('gold');
        merken(true);
        const ids = b.art === 'tuete' ? this.shopware(s, 3) : this.prismatische(s, 3);
        if (!ids.length) return void s.kaeufe.pop();
        s.gold -= preis;
        s.angebot = this.angebot('item', b.art === 'tuete' ? 'gold' : 'prismatisch', ids);
        return;
      }
      case 'zuruecknehmen': {
        const k = s.kaeufe.pop();
        if (!k) return;
        const { offen: _, ...vorher } = k;
        Object.assign(s, vorher, { angebot: null });
        this.ereignisse.push({ art: 'zurueckgenommen', platz: s.platz });
      }
    }
  }

  /** Tauscht eine Karte gegen eine, die noch nicht zu sehen war. Das geht nur bei Augments und Items. */
  private neuWuerfeln(s: Spieler, karte: number): void {
    const a = s.angebot;
    if (!a || !wuerfelbar(a) || a.ids[karte] === undefined || (a.gewuerfelt[karte] && !s.wuerfe)) return;
    const augment = () => {
      const [stufe] = augmentNach(a.ids[karte]).stufe > 1 ? this.aufwertungen(s, a.seltenheit, 1, a.gesehen) : [];
      return stufe ? [stufe] : this.augments(s, a.seltenheit, 1, a.gesehen);
    };
    const [neu] = a.art === 'augment' ? augment() : a.seltenheit === 'gold' ? this.shopware(s, 1, a.gesehen) : this.prismatische(s, 1, a.gesehen);
    if (!neu) return;
    if (a.gewuerfelt[karte]) s.wuerfe--;
    a.gewuerfelt[karte] = true;
    a.ids[karte] = neu;
    a.gesehen.push(neu);
    this.ereignisse.push({ art: 'gewuerfelt', platz: s.platz });
  }

  private nehmen(s: Spieler, wahl: number): void {
    const { angebot } = s;
    const id = angebot?.ids[wahl];
    if (!angebot || !id) return;
    const kauf = s.kaeufe.at(-1);
    if (kauf) kauf.offen = false;
    /** Diese Karten kommen als Nächstes, vor allem, was sonst noch wartet. */
    const danach: Angebot[] = [];
    switch (angebot.art) {
      case 'paket':
      case 'item':
        (angebot.art === 'paket' ? s.pakete : s.items).push(id);
        this.ereignisse.push({ art: 'gekauft', platz: s.platz, was: id, zufaellig: true });
        break;
      case 'augment':
        this.augmentGeben(s, id);
        break;
      case 'geschenk':
        danach.push(...this.geschenkGeben(s, id));
        break;
      case 'werkstatt':
        danach.push(id === 'umbau' ? this.angebot('abgeben', angebot.seltenheit, this.abzugeben(s)) : this.angebot('augment', angebot.seltenheit, this.augments(s, angebot.seltenheit, 3)));
        break;
      case 'abgeben':
        danach.push({ ...this.aufwertangebot(s, HOECHSTSTUFE, id), seltenheit: angebot.seltenheit });
        break;
      case 'aufwerten':
        if (angebot.weg) {
          s.augments = s.augments.filter((x) => x !== angebot.weg);
          delete s.stapel[augmentNach(angebot.weg).id];
          this.ereignisse.push({ art: 'abgegeben', platz: s.platz, was: angebot.weg });
        }
        this.augmentGeben(s, id);
    }
    s.wartend.unshift(...danach.filter((a) => a.ids.length));
    this.naechsteKarten(s);
  }

  private naechsteKarten(s: Spieler): void {
    const a = s.wartend.shift() ?? null;
    // Was sich umbauen lässt, kann sich seit Rundenbeginn geändert haben
    s.angebot = a?.art === 'werkstatt' ? this.werkstatt(s, a.seltenheit) : a;
  }

  /** Ein neues Augment oder dasselbe auf einer höheren Stufe. Was sofort wirkt, wirkt für jede Stufe, die dazukommt. */
  private augmentGeben(s: Spieler, id: string): void {
    const neu = augmentNach(id);
    const platz = s.augments.findIndex((x) => augmentNach(x).id === neu.id);
    const vorher = platz < 0 ? 0 : augmentNach(s.augments[platz]).stufe;
    if (platz < 0) s.augments.push(id);
    else s.augments[platz] = id;
    this.ereignisse.push({ art: 'augment', platz: s.platz, was: id });
    for (let stufe = vorher + 1; stufe <= neu.stufe; stufe++) {
      const { eigen } = augmentNach(aufgewertet(neu.id, stufe - 1));
      s.gold += eigen?.goldSofort ?? 0;
      if (eigen?.prismatischesItem) this.prismatischGeben(s);
    }
  }

  /** Löst ein Geschenk ein. Zurück kommen die Karten, aus denen man dafür noch wählt. */
  private geschenkGeben(s: Spieler, id: string): Angebot[] {
    if (id === 'paketpost') return [this.angebot('paket', 'prismatisch', this.pakete(s, 3, [], true))];
    if (id === 'itempost' && s.items.length < RUCKSACK) return [this.angebot('item', 'gold', this.shopware(s, 3))];
    if (id === 'feinschliff') return this.feinschliff(s);
    let gold = 0;
    if (id === 'teamherz') this.stand.teams[s.team].leben += TEAMHERZ;
    else if (id === 'krimskrams') {
      s.pakete.push(...this.pakete(s, 2));
      s.wuerfe += 3;
    } else gold = ERSATZGOLD;
    s.gold += gold;
    this.ereignisse.push({ art: 'geschenkGenommen', platz: s.platz, was: id, gold });
    return [];
  }

  /** Ein eigenes Augment steigt eine Stufe. Wer keines hat, bei dem das geht, bekommt Gold. */
  private feinschliff(s: Spieler): Angebot[] {
    const angebot = this.aufwertangebot(s, 1);
    if (angebot.ids.length) return [angebot];
    s.gold += ERSATZGOLD;
    this.ereignisse.push({ art: 'geschenkGenommen', platz: s.platz, was: 'feinschliff', gold: ERSATZGOLD });
    return [];
  }

  /** Legt ein zufälliges prismatisches Item in den Rucksack. Ist er voll, gibt es den Gegenwert in Gold. */
  private prismatischGeben(s: Spieler): void {
    const [i] = this.prismatische(s, 1);
    if (!i || s.items.length >= RUCKSACK) {
      if (i) s.gold += verkaufswert(i);
      return;
    }
    s.items.push(i);
    this.ereignisse.push({ art: 'gekauft', platz: s.platz, was: i, zufaellig: true });
  }
}
