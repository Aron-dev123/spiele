import { type AugmentDaten, SELTENHEITEN, type Seltenheit } from '../daten/ausruestung';
import { AUGMENTS, augmentNach } from '../daten/augments';
import { CHAMPIONS, championNach } from '../daten/champions';
import { GAESTE } from '../daten/gaeste';
import { PAKETE, PAKETPREIS, PRISMATISCH, SHOP, UEBERRASCHUNGSPREIS, istItem, itemNach, passt } from '../daten/items';
import { teile } from './ausruestung';
import { computerEinkauf } from './einkauf';
import { GESPERRT } from './kampf';
import { Simulation } from './simulation';
import { type Ausstattung, type Befehl, type Ereignis, type Platzbelegung, type Spielstand, type Statistik, type Steuerung, inTakten } from './typen';
import { type ZufallsZustand, ganzeZahl, naechsteZahl, zufallAusStartwert } from './zufall';

export const TEAMS = 4;
export const TEAMLEBEN = 100;
export const RUCKSACK = 6;
export const ULTIMATE_AB = 3;
export const AUGMENTRUNDEN: readonly number[] = [1, 4, 7, 10];
/** Sekunden je Phase. */
export const ZEITEN = { erste: 50, mitAugment: 40, vorbereitung: 30, vorlauf: 3, ergebnis: 8, bereit: 1 };
export const GOLD = { start: 1250, runde: 850, mehr: 50, verkauf: 0.7 };

/** So viel Teamleben kostet eine Niederlage in dieser Runde. */
export const verlustIn = (runde: number): number => (runde <= 4 ? 15 : runde <= 7 ? 20 : runde <= 10 ? 30 : 35);
/** Gold, das jeder zu Beginn der Runde bekommt, egal ob er gewonnen, verloren oder ausgesetzt hat. */
export const goldIn = (runde: number): number => (runde === 1 ? GOLD.start : GOLD.runde + GOLD.mehr * (runde - 1));
/** Wie wahrscheinlich Silber, Gold und Prismatisch sind. Später wird es wertvoller. */
const SELTENHEITSCHANCEN: Record<number, [number, number, number]> = { 1: [0.5, 0.38, 0.12], 4: [0.3, 0.45, 0.25], 7: [0.15, 0.5, 0.35], 10: [0, 0.45, 0.55] };

export interface Angebot {
  seltenheit: Seltenheit;
  ids: string[];
  /** Schon einmal neu gewürfelt? */
  gewuerfelt: boolean;
}

/** Merkt sich, wie es vor einem Kauf war, damit er sich zurücknehmen lässt. */
interface Kauf {
  gold: number;
  items: string[];
  pakete: string[];
  zufall: ZufallsZustand;
}

export interface Spieler {
  platz: number;
  team: number;
  champion: string;
  steuerung: Steuerung;
  gold: number;
  items: string[];
  augments: string[];
  pakete: string[];
  angebot: Angebot | null;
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
}

export interface Rundenergebnis {
  runde: number;
  kaempfe: { teams: [number, number]; sieger: number; verlust: number; dauer: number }[];
  freilos: number | null;
}

export type Phase = 'vorbereitung' | 'kampf' | 'ergebnis' | 'ende';

/** Vollständiger Stand eines Matchs, wieder reines JSON. */
export interface Matchstand {
  version: 1;
  takt: number;
  karte: string;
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
  /** Zwei gezogene Gaststars, sie wechseln sich ab. */
  gaeste: [string, string];
  kaempfe: Spielstand[];
}

export type Matchbefehl =
  | Befehl
  | { art: 'kaufen'; platz: number; item: string }
  | { art: 'verkaufen'; platz: number; fach: number }
  | { art: 'paket'; platz: number }
  | { art: 'ueberraschung'; platz: number }
  | { art: 'zuruecknehmen'; platz: number }
  | { art: 'augmentWaehlen'; platz: number; wahl: number }
  | { art: 'neuWuerfeln'; platz: number }
  | { art: 'bereit'; platz: number };

export type Matchereignis =
  | { art: 'phase'; phase: Phase }
  | { art: 'gekauft'; platz: number; was: string; zufaellig: boolean }
  | { art: 'verkauft'; platz: number; was: string }
  | { art: 'zurueckgenommen'; platz: number }
  | { art: 'augment'; platz: number; was: string }
  | { art: 'gewuerfelt'; platz: number }
  | { art: 'kaufAbgelehnt'; platz: number; grund: 'gold' | 'voll' | 'doppelt' }
  | { art: 'ausgeschieden'; team: number; platzierung: number }
  | { art: 'gewonnen'; team: number };

export interface Matcheinstellung {
  startwert: number;
  karte: string;
  belegung: Platzbelegung[];
}

const istKampfbefehl = (b: Matchbefehl): b is Befehl => 'einheit' in b;

/** Welcher Gaststar tritt in dieser Runde auf? Der erste in Runde 3, 7 und 11, der zweite in Runde 5, 9 und 13. */
export const gastIn = (m: Pick<Matchstand, 'gaeste'>, runde: number): string | null =>
  (runde >= 3 && runde % 2 === 1 ? m.gaeste[((runde - 3) / 2) % 2] : null);

/** Preis für einen Spieler, Rabatte schon abgezogen. */
export const preisFuer = (s: Pick<Spieler, 'items' | 'augments'>, preis: number): number =>
  Math.round((preis * (1 - teile(s).reduce((r, t) => r + (t.eigen?.rabatt ?? 0), 0))) / 10) * 10;
export const verkaufswert = (id: string): number => Math.round((itemNach(id).preis * GOLD.verkauf) / 10) * 10;

/** Alle Augments einer Seltenheit, die ein Spieler noch gebrauchen kann. */
export function moeglicheAugments(s: Pick<Spieler, 'champion' | 'augments'>, seltenheit: Seltenheit, runde: number): AugmentDaten[] {
  const c = championNach(s.champion);
  const eigene = s.augments.map(augmentNach);
  return AUGMENTS.filter((a) => a.seltenheit === seltenheit && passt(a, c) && !s.augments.includes(a.id)
    // Zwei Zauber passen nicht auf eine Taste, zwei Größen nicht in eine Figur, und Gold auf Raten lohnt sich spät nicht mehr
    && !(a.eigen?.ersetztF && eigene.some((e) => e.eigen?.ersetztF)) && !(a.eigen?.groesse && eigene.some((e) => e.eigen?.groesse))
    && !(a.eigen?.goldJeRunde && runde > 5));
}

function ziehen<T>(zufall: ZufallsZustand, liste: readonly T[], anzahl: number): T[] {
  const rest = [...liste];
  const gezogen: T[] = [];
  while (gezogen.length < anzahl && rest.length) gezogen.push(...rest.splice(ganzeZahl(zufall, rest.length), 1));
  return gezogen;
}

/** Acht Plätze: du, auf Wunsch ein bestimmter Partner, der Rest zufällig und je Team möglichst zwei verschiedene Klassen. */
export function matchBelegung(startwert: number, ich: string, partner: string | null): Platzbelegung[] {
  const zufall = zufallAusStartwert(startwert);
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
  return plaetze.map((champion, platz) => ({ platz, champion, steuerung: platz === 0 ? 'mensch' : 'computer' }));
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
  private ereignisse: Matchereignis[] = [];

  private constructor(stand: Matchstand) {
    this.stand = stand;
    this.kaempfe = stand.kaempfe.map((k) => Simulation.ausStand(k));
  }

  static neu(e: Matcheinstellung): Match {
    if (e.belegung.length !== TEAMS * 2) throw new Error('Ein Match braucht acht Plätze.');
    const zufall = zufallAusStartwert(e.startwert);
    const m = new Match({
      version: 1, takt: 0, karte: e.karte, zufall, runde: 0, phase: 'vorbereitung', seit: 0, bis: null,
      teams: Array.from({ length: TEAMS }, (_, nr) => ({ nr, leben: TEAMLEBEN, platzierung: null, ausIn: null })),
      spieler: [...e.belegung].sort((a, b) => a.platz - b.platz).map((b): Spieler => ({
        platz: b.platz, team: Math.floor(b.platz / 2), champion: b.champion, steuerung: b.steuerung, gold: 0, items: [], augments: [], pakete: [],
        angebot: null, kaeufe: [], bereit: false, ultimateAb: 0, huschAb: 1, zufall: zufallAusStartwert(e.startwert ^ (0x51f15e + b.platz * 7919)),
        statistik: { schaden: 0, erlitten: 0, heilung: 0, kills: 0 },
      })),
      paarungen: [], freilos: null, verlauf: [], gaeste: ziehen(zufall, GAESTE.map((g) => g.id), 2) as [string, string], kaempfe: [],
    });
    m.rundeBeginnen();
    return m;
  }

  speichern(): string {
    return JSON.stringify(this.stand);
  }

  static laden(text: string): Match {
    const stand = JSON.parse(text) as Matchstand;
    if (stand.version !== 1) throw new Error('Dieses Match stammt aus einer anderen Version.');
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
    for (const k of this.kaempfe) if (k.stand.einheiten.some((e) => e.platz === platz)) k.steuerungSetzen(platz, steuerung);
  }

  /** Rechnet einen Takt weiter. `kampf` enthält die Meldungen je Kampf in der Reihenfolge der Paarungen. */
  schritt(befehle: readonly Matchbefehl[]): { match: Matchereignis[]; kampf: Ereignis[][] } {
    const { stand } = this;
    this.ereignisse = [];
    let kampf: Ereignis[][] = [];
    for (const b of befehle) if (!istKampfbefehl(b)) this.ausfuehren(b);
    if (stand.phase === 'vorbereitung') {
      this.computerEinkaufen();
      const lebende = stand.spieler.filter((s) => stand.teams[s.team].platzierung === null);
      if (lebende.every((s) => s.bereit)) stand.bis = Math.min(stand.bis!, stand.takt + inTakten(ZEITEN.bereit));
      if (stand.takt >= stand.bis!) this.kampfBeginnen();
    } else if (stand.phase === 'kampf') {
      const kampfbefehle = befehle.filter(istKampfbefehl);
      kampf = this.kaempfe.map((k) => {
        const vorbei = k.stand.kampf.phase === 'vorbei';
        const meldungen = k.schritt(kampfbefehle.filter((b) => k.einheit(b.einheit)));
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
    this.paaren();
    const mitAugment = AUGMENTRUNDEN.includes(stand.runde);
    const seltenheit = mitAugment ? this.seltenheitZiehen() : null;
    for (const s of stand.spieler) {
      if (stand.teams[s.team].platzierung !== null) continue;
      s.gold += goldIn(stand.runde) + teile(s).reduce((g, t) => g + (t.eigen?.goldJeRunde ?? 0), 0);
      s.bereit = false;
      s.kaeufe = [];
      s.angebot = seltenheit && { seltenheit, ids: ziehen(s.zufall, moeglicheAugments(s, seltenheit, stand.runde), 3).map((a) => a.id), gewuerfelt: false };
    }
    this.phaseSetzen('vorbereitung', stand.runde === 1 ? ZEITEN.erste : mitAugment ? ZEITEN.mitAugment : ZEITEN.vorbereitung);
  }

  private seltenheitZiehen(): Seltenheit {
    const chancen = SELTENHEITSCHANCEN[this.stand.runde];
    const namen = Object.keys(SELTENHEITEN) as Seltenheit[];
    let z = naechsteZahl(this.stand.zufall);
    return namen.find((_, i) => (z -= chancen[i]) < 0) ?? 'prismatisch';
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
    for (const s of stand.spieler) if (s.angebot) this.ausfuehren({ art: 'augmentWaehlen', platz: s.platz, wahl: 0 });
    this.kaempfe = stand.paarungen.map((teams) => Simulation.neu({
      startwert: ganzeZahl(stand.zufall, 2 ** 31), karte: stand.karte, vorlauf: ZEITEN.vorlauf, idNachPlatz: true,
      ereignisse: { ring: true, pflanzen: true, gast: gastIn(stand, stand.runde) },
      belegung: stand.spieler.filter((s) => teams.includes(s.team)).map((s) => ({ platz: s.platz, champion: s.champion, steuerung: s.steuerung, ausstattung: this.ausstattung(s) })),
    }));
    stand.kaempfe = this.kaempfe.map((k) => k.stand);
    this.phaseSetzen('kampf', null);
  }

  /** Womit ein Spieler in den Kampf dieser Runde geht. */
  ausstattung(s: Spieler): Ausstattung {
    const { runde, takt } = this.stand;
    return {
      stufe: runde, items: s.items, augments: s.augments, pakete: s.pakete, ultimateFrei: runde >= ULTIMATE_AB, huschBereit: runde >= s.huschAb,
      ultimateRest: Math.max(0, s.ultimateAb - takt - inTakten(ZEITEN.vorlauf)),
    };
  }

  private kampfAuswerten(k: Simulation): void {
    for (const e of k.stand.einheiten) {
      const s = this.spieler(e.platz);
      for (const w of ['schaden', 'erlitten', 'heilung', 'kills'] as const) s.statistik[w] += e.statistik[w];
      s.ultimateAb = e.bereitAb.r >= GESPERRT ? 0 : this.stand.takt + Math.max(0, e.bereitAb.r - k.stand.takt);
      if (e.bereitAb.d >= GESPERRT && this.stand.runde >= s.huschAb) s.huschAb = this.stand.runde + 2;
    }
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
      this.ausfuehren(computerEinkauf(s, stand.runde));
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
    if (b.art === 'augmentWaehlen' || b.art === 'neuWuerfeln') {
      if (!s.angebot) return;
      if (b.art === 'neuWuerfeln') {
        if (s.angebot.gewuerfelt) return;
        const neue = moeglicheAugments(s, s.angebot.seltenheit, stand.runde).filter((a) => !s.angebot!.ids.includes(a.id));
        s.angebot = { ...s.angebot, ids: ziehen(s.zufall, neue, 3).map((a) => a.id), gewuerfelt: true };
        this.ereignisse.push({ art: 'gewuerfelt', platz: s.platz });
        return;
      }
      const id = s.angebot.ids[b.wahl];
      if (!id) return;
      s.augments.push(id);
      s.angebot = null;
      const { eigen } = augmentNach(id);
      s.gold += eigen?.goldSofort ?? 0;
      this.ereignisse.push({ art: 'augment', platz: s.platz, was: id });
      if (eigen?.prismatischesItem) this.prismatischGeben(s);
      return;
    }
    // Erst das Augment, dann der Einkauf: Es kann ja Gold bringen oder ein Item
    if (s.angebot || s.bereit) return;
    const ablehnen = (grund: 'gold' | 'voll' | 'doppelt') => this.ereignisse.push({ art: 'kaufAbgelehnt', platz: s.platz, grund });
    const merken = () => s.kaeufe.push({ gold: s.gold, items: [...s.items], pakete: [...s.pakete], zufall: [...s.zufall] });
    switch (b.art) {
      case 'kaufen': {
        const item = istItem(b.item) ? SHOP.find((i) => i.id === b.item) : undefined;
        if (!item) return;
        const preis = preisFuer(s, item.preis);
        if (s.items.includes(item.id)) return void ablehnen('doppelt');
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
        s.gold += verkaufswert(id);
        this.ereignisse.push({ art: 'verkauft', platz: s.platz, was: id });
        return;
      }
      case 'paket': {
        const preis = preisFuer(s, PAKETPREIS);
        if (s.gold < preis) return void ablehnen('gold');
        merken();
        s.gold -= preis;
        const [p] = ziehen(s.zufall, PAKETE.filter((x) => passt(x, championNach(s.champion))), 1);
        s.pakete.push(p.id);
        this.ereignisse.push({ art: 'gekauft', platz: s.platz, was: p.id, zufaellig: true });
        return;
      }
      case 'ueberraschung': {
        const preis = preisFuer(s, UEBERRASCHUNGSPREIS);
        if (s.items.length >= RUCKSACK) return void ablehnen('voll');
        if (s.gold < preis) return void ablehnen('gold');
        merken();
        if (this.prismatischGeben(s)) s.gold -= preis;
        else s.kaeufe.pop();
        return;
      }
      case 'zuruecknehmen': {
        const k = s.kaeufe.pop();
        if (!k) return;
        Object.assign(s, k);
        this.ereignisse.push({ art: 'zurueckgenommen', platz: s.platz });
      }
    }
  }

  /** Legt ein zufälliges prismatisches Item in den Rucksack. Ist er voll, gibt es den Gegenwert in Gold. */
  private prismatischGeben(s: Spieler): boolean {
    const [i] = ziehen(s.zufall, PRISMATISCH.filter((x) => passt(x, championNach(s.champion)) && !s.items.includes(x.id)), 1);
    if (!i || s.items.length >= RUCKSACK) {
      if (i) s.gold += verkaufswert(i.id);
      return false;
    }
    s.items.push(i.id);
    this.ereignisse.push({ art: 'gekauft', platz: s.platz, was: i.id, zufaellig: true });
    return true;
  }
}
