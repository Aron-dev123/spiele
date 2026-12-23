import { championNach } from '../daten/champions';
import { ALLE_TASTEN, type Ausloesetaste } from '../daten/faehigkeiten';
import { karteNach } from '../daten/karten';
import { GRUNDAUSSTATTUNG, ausloesen, eigenheit, werteBerechnen } from './ausruestung';
import { computerBefehle } from './computer';
import { type Punkt, abstand } from './geometrie';
import {
  AUSHOLANTEIL, BELEBUNG, GESPERRT, angriffAusfuehren, aufTaste, angriffsdauer, ausserGefecht, belebbar, bezahlbar, enttarnen, faehigkeit, faehigkeitAusfuehren, flaechenSchritt,
  geschosseSchritt, hat, kampfdaten, laufTempo, lebt, loslassen, machtPause, pauseBeenden, pulsGeben, pulsSchritt, pulsdaten, richtungNach, sichtbarFuer, spaeterSchritt,
  spurSchritt, tragenSchritt, verschiebungSchritt, wartezeit, werfen,
} from './kampf';
import { gastSchritt, pflanzenSchritt, ringSchritt } from './kartenereignisse';
import { type KartenDaten, inBusch } from './karte';
import { Navigation } from './navigation';
import {
  type Ablehnung, type Ausstattung, type Befehl, type Einheit, type Ereignis, type Platzbelegung, type Spielstand, type Steuerung, TAKT, inTakten,
} from './typen';
import { ganzeZahl, zufallAusStartwert } from './zufall';

export const FIGUREN_RADIUS = 0.55;
export const PLAETZE = 8;
/** So viele Sekunden vor Ablauf der Abklingzeit zählt ein Tastendruck schon. */
const VORMERKEN = 0.4;
/** Unter diesem Abstand schieben sich zwei Figuren sanft auseinander. */
const GEDRAENGE = 0.9;

/** Steht die Figur gerade still, um eine Fähigkeit auszulösen? */
const holtAus = (e: Einheit): boolean => e.handlung?.art === 'faehigkeit';

/** Die Karten ändern sich nie, deshalb reicht eine Wegfindung je Karte. */
const navigationen = new Map<string, Navigation>();
export function navigationFuer(karte: KartenDaten): Navigation {
  let n = navigationen.get(karte.id);
  if (!n) navigationen.set(karte.id, (n = new Navigation(karte, FIGUREN_RADIUS)));
  return n;
}

export interface SpielEinstellung {
  startwert: number;
  karte: string;
  belegung: Platzbelegung[];
  /** Sekunden bis zum Beginn des Kampfes. Ohne Angabe geht es sofort los. */
  vorlauf?: number;
  /** Nummeriert die Figuren nach ihrem Platz, damit sie in allen Kämpfen eines Matchs gleich heißen. */
  idNachPlatz?: boolean;
  /** Ring, Pflanzen und Gaststar. Ohne Angabe gibt es keine davon. */
  ereignisse?: Partial<Spielstand['ereignisse']>;
}

export class Simulation {
  readonly karte: KartenDaten;
  readonly navigation: Navigation;
  readonly stand: Spielstand;
  ereignisse: Ereignis[] = [];

  private constructor(stand: Spielstand) {
    this.stand = stand;
    this.karte = karteNach(stand.karte);
    this.navigation = navigationFuer(this.karte);
  }

  static neu(e: SpielEinstellung): Simulation {
    const karte = karteNach(e.karte);
    const zufall = zufallAusStartwert(e.startwert);
    const plaetze = new Set<number>();
    const champions = new Set<string>();
    const teams = [...new Set(e.belegung.map((b) => Math.floor(b.platz / 2)))];
    if (teams.length > karte.startfelder.length) throw new Error('Mehr Teams als Startseiten auf der Karte.');
    // Welche Seite ein Team bekommt, entscheidet der Zufall aus dem Startwert.
    const versatz = ganzeZahl(zufall, karte.startfelder.length);
    const beginn = e.vorlauf ? inTakten(e.vorlauf) : 0;
    const einheiten = e.belegung.map((b, i): Einheit => {
      if (!Number.isInteger(b.platz) || b.platz < 0 || b.platz >= PLAETZE) throw new Error(`Platz ${b.platz} gibt es nicht.`);
      if (plaetze.has(b.platz)) throw new Error(`Platz ${b.platz} ist doppelt vergeben.`);
      if (champions.has(b.champion)) throw new Error(`${b.champion} ist schon im Match.`);
      plaetze.add(b.platz);
      champions.add(b.champion);
      const team = Math.floor(b.platz / 2);
      const felder = karte.startfelder[(teams.indexOf(team) + versatz) % karte.startfelder.length];
      const start = felder[b.platz % 2];
      const l = Math.max(1e-6, abstand(start, { x: 0, z: 0 }));
      const a: Ausstattung = { ...GRUNDAUSSTATTUNG, ...b.ausstattung };
      const c = championNach(b.champion);
      const werte = werteBerechnen(c, a);
      return {
        id: e.idNachPlatz ? b.platz : i, platz: b.platz, team, champion: b.champion, steuerung: b.steuerung,
        x: start.x, z: start.z, blickX: -start.x / l, blickZ: -start.z / l,
        auftrag: 'nichts', weg: [], auftragsziel: null,
        stufe: a.stufe, items: [...a.items], augments: [...a.augments], zauber: { d: 'husch', f: eigenheit(a, 'ersetztF') ?? 'fersengeld' },
        groesse: eigenheit(a, 'groesse') ?? 1, ausloeser: {}, nachZauber: false, trotzVerbraucht: false, verfolger: null,
        werte, leben: werte.leben, mana: c.kampf.passive.art === 'puls' ? 0 : werte.mana,
        zustaende: [], handlung: null, verschiebung: null, angriffAb: 0, angriffsziel: null, ruheBis: 0,
        bereitAb: {
          q: 0, w: 0, e: 0, r: a.ultimateFrei ? beginn + a.ultimateRest : GESPERRT, d: a.huschBereit ? 0 : GESPERRT, f: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0,
        },
        vormerkung: null, passiv: { zaehler: 0, bis: 0 }, vorrat: 0, trumpf: 0, spur: null, traegt: null,
        busch: null, enttarntBis: 0, letzterSchaden: -1000, gefallen: null, belebung: 0, belebt: false,
        statistik: { schaden: 0, erlitten: 0, heilung: 0, kills: 0 },
        computer: { denktAb: 0, ziel: null, zuletztGesehen: null },
      };
    });
    return new Simulation({
      version: 6, takt: 0, karte: e.karte, zufall, naechsteId: 1,
      kampf: { phase: beginn ? 'vorbereitung' : 'laeuft', seit: 0, beginn, sieger: null },
      einheiten, geschosse: [], flaechen: [], spaeter: [],
      ring: null, ereignisse: { ring: false, pflanzen: false, gast: null, ...e.ereignisse }, pflanzen: [], beete: [], gastAb: 0,
    });
  }

  speichern(): string {
    return JSON.stringify(this.stand);
  }

  static laden(text: string): Simulation {
    const stand = JSON.parse(text) as Spielstand;
    if (stand.version !== 6) throw new Error('Dieser Spielstand stammt aus einer anderen Version.');
    return new Simulation(stand);
  }

  /** Setzt auf einem vorhandenen Spielstand auf, ohne ihn zu kopieren. */
  static ausStand(stand: Spielstand): Simulation {
    return new Simulation(stand);
  }

  einheit(id: number): Einheit | undefined {
    return this.stand.einheiten.find((e) => e.id === id);
  }

  /** Übergibt einen Platz an Mensch oder Computer, auch mitten im Match. */
  steuerungSetzen(platz: number, steuerung: Steuerung): void {
    const e = this.stand.einheiten.find((u) => u.platz === platz);
    if (!e) throw new Error(`Platz ${platz} ist nicht belegt.`);
    e.steuerung = steuerung;
  }

  /** Rechnet genau einen Takt weiter. */
  schritt(befehle: readonly Befehl[]): Ereignis[] {
    const { stand } = this;
    const { kampf } = stand;
    this.ereignisse = [];
    if (kampf.phase === 'vorbereitung' && stand.takt >= kampf.beginn) {
      Object.assign(kampf, { phase: 'laeuft', seit: stand.takt });
      this.ereignisse.push({ art: 'kampfBeginnt' });
    }
    if (kampf.phase === 'laeuft' && stand.takt === kampf.beginn) for (const e of stand.einheiten) ausloesen(this, e, 'kampfbeginn');
    if (kampf.phase !== 'vorbei') for (const b of [...befehle, ...computerBefehle(this)]) this.ausfuehren(b);
    if (kampf.phase === 'laeuft') {
      // Reihenfolge wechselt jeden Takt, damit kein Platz dauerhaft zuerst zuschlägt
      const reihe = stand.takt % 2 ? [...stand.einheiten].reverse() : stand.einheiten;
      for (const e of reihe) this.einheitSchritt(e);
      geschosseSchritt(this);
      flaechenSchritt(this);
      spaeterSchritt(this);
      ringSchritt(this);
      pflanzenSchritt(this);
      gastSchritt(this);
      this.auseinanderSchieben();
      for (const e of stand.einheiten) this.buschPruefen(e);
      this.endePruefen();
    }
    stand.takt++;
    return this.ereignisse;
  }

  /** Ungültige Befehle werden still verworfen: Später kommen sie aus dem Netz. */
  private ausfuehren(b: Befehl): void {
    const e = this.einheit(b.einheit);
    if (!e || !lebt(e)) return;
    const gueltig = (p: Punkt | undefined) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
    switch (b.art) {
      case 'stopp':
        this.angriffAbbrechen(e);
        Object.assign(e, { weg: [], auftrag: 'nichts', auftragsziel: null, angriffsziel: null, vormerkung: null });
        e.ruheBis = this.stand.takt + inTakten(1);
        return;
      case 'bewegen':
      case 'angriffsbewegung': {
        if (!gueltig(b.ziel)) return;
        const stand = e.weg.length === 0;
        if (b.art === 'bewegen') this.angriffAbbrechen(e);
        e.angriffsziel = null;
        e.weg = this.navigation.findeWeg(e, b.ziel);
        e.auftrag = e.weg.length ? b.art : 'nichts';
        e.auftragsziel = e.weg.length ? { x: b.ziel.x, z: b.ziel.z } : null;
        if (stand && e.weg.length) this.ereignisse.push({ art: 'losgelaufen', einheit: e.id });
        return;
      }
      case 'angreifen': {
        const ziel = this.einheit(b.ziel);
        if (!ziel || ziel.team === e.team || !lebt(ziel) || !sichtbarFuer(this.stand, e.team, ziel)) return;
        if (e.traegt) {
          // Mit einem Gegner auf dem Arm schlägt niemand zu, aber hinlaufen geht
          Object.assign(e, { auftrag: 'bewegen', angriffsziel: null, auftragsziel: null, weg: this.navigation.findeWeg(e, ziel) });
          return;
        }
        if (e.auftrag === 'angreifen' && e.angriffsziel === ziel.id) return;
        this.angriffAbbrechen(e);
        Object.assign(e, { auftrag: 'angreifen', angriffsziel: ziel.id, auftragsziel: null, weg: [] });
        return;
      }
      case 'faehigkeit':
        if (this.stand.kampf.phase !== 'laeuft' || !ALLE_TASTEN.includes(b.taste) || !gueltig(b.ziel) || !aufTaste(e, b.taste)) return;
        this.faehigkeitVersuchen(e, b.taste, { x: b.ziel.x, z: b.ziel.z }, true);
        return;
    }
  }

  /** Startet eine Fähigkeit, merkt sie kurz vor oder lehnt sie mit Grund ab. */
  private faehigkeitVersuchen(e: Einheit, taste: Ausloesetaste, ziel: Punkt, melden: boolean): boolean {
    const { takt } = this.stand;
    const verwandelt = hat(e, 'verwandelt');
    const f = faehigkeit(e, taste, verwandelt);
    const puls = !!pulsdaten(e);
    const warten = e.bereitAb[taste] - takt;
    // Wer jemanden trägt, kann ihn nur werfen
    if (e.traegt?.taste === taste && !ausserGefecht(e)) {
      werfen(this, e, ziel);
      return true;
    }
    const ablehnen = (grund: Ablehnung) => {
      if (melden) this.ereignisse.push({ art: 'abgelehnt', einheit: e.id, taste, grund });
      return false;
    };
    if (e.bereitAb[taste] >= GESPERRT) return ablehnen('gesperrt');
    if (warten > inTakten(VORMERKEN)) return ablehnen('abklingzeit');
    if (hat(e, 'ausgerastet')) return ablehnen('ausgerastet');
    if (hat(e, 'verwirrt')) return ablehnen('verwirrt');
    if (e.traegt) return ablehnen('haendeVoll');
    if (!bezahlbar(e, f)) return ablehnen('mana');
    const beschaeftigt = !!e.verschiebung || holtAus(e) || ausserGefecht(e);
    if (beschaeftigt || warten > 0) {
      if (melden) {
        const frei = Math.max(takt, e.handlung?.wirkt ?? 0, e.verschiebung?.ende ?? 0, e.bereitAb[taste]);
        e.vormerkung = { taste, ziel, bis: frei + inTakten(VORMERKEN) };
      }
      return false;
    }
    if (hat(e, 'verwurzelt') && f.bausteine.some((b) => b.art === 'sprung' || b.art === 'versetzen')) return ablehnen('verwurzelt');
    this.angriffAbbrechen(e);
    e.vormerkung = null;
    enttarnen(e);
    if (puls) pulsGeben(this, e, f.kosten);
    else e.mana -= f.kosten;
    // Der Sprung auf D geht nur einmal je Kampf, im Match fehlt er danach noch eine Runde
    e.bereitAb[taste] = taste === 'd' ? GESPERRT : takt + inTakten(wartezeit(e, taste, f));
    const r = richtungNach(e, ziel, { x: e.blickX, z: e.blickZ });
    e.blickX = r.x;
    e.blickZ = r.z;
    pauseBeenden(this.stand, e);
    this.ereignisse.push({ art: 'faehigkeitBeginnt', einheit: e.id, taste, verwandelt, dauer: f.ausholen });
    if (f.ausholen > 0) e.handlung = { art: 'faehigkeit', taste, verwandelt, ziel, beginn: takt, wirkt: takt + inTakten(f.ausholen) };
    else faehigkeitAusfuehren(this, e, taste, verwandelt, ziel);
    return true;
  }

  /** Wer beim Ausholen weiterläuft, darf danach sofort wieder angreifen. */
  private angriffAbbrechen(e: Einheit): void {
    if (e.handlung?.art !== 'angriff') return;
    e.handlung = null;
    e.angriffAb = this.stand.takt;
    this.ereignisse.push({ art: 'abgebrochen', einheit: e.id });
  }

  private einheitSchritt(e: Einheit): void {
    const { takt } = this.stand;
    if (!lebt(e)) {
      this.beleben(e);
      return;
    }
    e.zustaende = e.zustaende.filter((z) => z.bis > takt);
    const p = kampfdaten(e).passive;
    const pause = p.art === 'pause' && machtPause(this.stand, e);
    if (pause && takt === e.passiv.bis) this.ereignisse.push({ art: 'pauseBeginnt', einheit: e.id });
    if (p.art === 'puls') pulsSchritt(this, e);
    else e.mana = Math.min(e.werte.mana, e.mana + (e.werte.manaProSekunde + (pause ? p.manaProSekunde : 0)) * TAKT);
    spurSchritt(this, e);
    ausloesen(this, e, 'uhr');
    if (verschiebungSchritt(this, e)) return;
    tragenSchritt(this, e);
    if (ausserGefecht(e)) {
      if (e.handlung?.art === 'faehigkeit') {
        e.handlung = null;
        this.ereignisse.push({ art: 'abgebrochen', einheit: e.id });
      } else this.angriffAbbrechen(e);
      if (hat(e, 'verwirrt') && laufTempo(e) > 0) this.irren(e);
      return;
    }
    if (e.handlung?.art === 'faehigkeit') {
      if (takt < e.handlung.wirkt) return;
      const { taste, verwandelt, ziel } = e.handlung;
      e.handlung = null;
      faehigkeitAusfuehren(this, e, taste, verwandelt, ziel);
    }
    if (e.vormerkung) {
      if (takt > e.vormerkung.bis) e.vormerkung = null;
      else this.faehigkeitVersuchen(e, e.vormerkung.taste, e.vormerkung.ziel, false);
    }
    if (e.verschiebung || holtAus(e)) return;
    if (!e.traegt) this.angreifen(e);
    if (!e.handlung) this.bewegen(e);
  }

  private angreifen(e: Einheit): void {
    const { stand } = this;
    const { takt } = stand;
    const nach = (id: number | null) => (id === null ? undefined : this.einheit(id));
    const taugt = (u: Einheit | undefined) => !!u && lebt(u) && sichtbarFuer(stand, e.team, u);
    const hinsehen = (u: Einheit) => {
      const r = richtungNach(e, u, { x: e.blickX, z: e.blickZ });
      e.blickX = r.x;
      e.blickZ = r.z;
    };
    if (e.handlung?.art === 'angriff') {
      const ziel = nach(e.handlung.ziel);
      if (!ziel || !taugt(ziel) || abstand(e, ziel) > e.werte.reichweite + 1.2) {
        this.angriffAbbrechen(e);
        return;
      }
      hinsehen(ziel);
      if (takt < e.handlung.wirkt) return;
      e.handlung = null;
      angriffAusfuehren(this, e, ziel);
      return;
    }
    const sucht = e.auftrag === 'angriffsbewegung' || (e.auftrag === 'nichts' && takt >= e.ruheBis && !hat(e, 'getarnt'));
    const suchweite = e.auftrag === 'nichts' ? e.werte.reichweite : Math.max(5, e.werte.reichweite + 1.5);
    if (e.angriffsziel !== null) {
      const alt = nach(e.angriffsziel)!;
      if (!taugt(alt) || (sucht && abstand(e, alt) > suchweite + 1.5)) {
        e.angriffsziel = null;
        e.weg = [];
        if (e.auftrag === 'angreifen') e.auftrag = 'nichts';
      }
    }
    if (e.angriffsziel === null && sucht) {
      let bester = suchweite;
      for (const u of stand.einheiten) {
        const d = abstand(e, u);
        if (u.team !== e.team && d <= bester && taugt(u)) {
          bester = d;
          e.angriffsziel = u.id;
        }
      }
    }
    const ziel = nach(e.angriffsziel);
    if (!ziel) {
      if (e.auftrag === 'angriffsbewegung' && !e.weg.length && e.auftragsziel) e.weg = this.navigation.findeWeg(e, e.auftragsziel);
      if (e.auftrag === 'angriffsbewegung' && !e.weg.length) e.auftrag = 'nichts';
      return;
    }
    if (abstand(e, ziel) <= e.werte.reichweite) {
      e.weg = [];
      hinsehen(ziel);
      if (takt < e.angriffAb) return;
      const dauer = angriffsdauer(e);
      e.angriffAb = takt + inTakten(dauer);
      pauseBeenden(stand, e);
      enttarnen(e);
      e.handlung = { art: 'angriff', ziel: ziel.id, beginn: takt, wirkt: takt + inTakten(dauer * AUSHOLANTEIL) };
      this.ereignisse.push({ art: 'angriffBeginnt', einheit: e.id, ziel: ziel.id, dauer: dauer * AUSHOLANTEIL });
    } else if (e.auftrag === 'nichts') e.angriffsziel = null;
    else if (!e.weg.length || (takt + e.id) % 6 === 0) e.weg = this.navigation.findeWeg(e, ziel);
  }

  /** Ein gefallener Champion steht wieder auf, wenn der Partner lange genug bei ihm bleibt, auch unter Beschuss. */
  private beleben(e: Einheit): void {
    if (!belebbar(e)) return;
    const helfer = this.stand.einheiten.find((u) => u.team === e.team && u.id !== e.id && lebt(u) && abstand(u, e) <= BELEBUNG.radius);
    if (!helfer) {
      e.belebung = Math.max(0, e.belebung - 2);
      return;
    }
    if (++e.belebung < inTakten(BELEBUNG.dauer)) return;
    Object.assign(e, { gefallen: null, belebung: 0, belebt: true, leben: e.werte.leben * BELEBUNG.leben, angriffAb: this.stand.takt });
    this.ereignisse.push({ art: 'belebt', einheit: e.id, durch: helfer.id });
    ausloesen(this, e, 'belebt');
  }

  private auseinanderSchieben(): void {
    const da = this.stand.einheiten.filter((e) => lebt(e) && !e.verschiebung && !hat(e, 'getragen'));
    for (const e of da) {
      // Nach einem abgebrochenen Sprung kann eine Figur in einer Mauer hängen
      if (!this.navigation.istFrei(e)) Object.assign(e, this.navigation.naechsterFreierPunkt(e));
    }
    for (let i = 0; i < da.length; i++) {
      for (let k = i + 1; k < da.length; k++) {
        const [a, b] = [da[i], da[k]];
        const d = abstand(a, b);
        if (d >= GEDRAENGE) continue;
        const r = richtungNach(a, b, { x: 1, z: 0 });
        const s = (GEDRAENGE - d) * 0.12;
        for (const [e, v] of [[a, -s], [b, s]] as const) {
          const p = { x: e.x + r.x * v, z: e.z + r.z * v };
          if (!this.navigation.istFrei(p)) continue;
          e.x = p.x;
          e.z = p.z;
          if (e.weg.length && !this.navigation.freieSicht(e, e.weg[0])) e.weg = this.navigation.findeWeg(e, e.weg[e.weg.length - 1]);
        }
      }
    }
  }

  private endePruefen(): void {
    const { einheiten, kampf, takt } = this.stand;
    const teams = [...new Set(einheiten.map((e) => e.team))];
    if (teams.length < 2) return;
    const uebrig = teams.filter((t) => einheiten.some((e) => e.team === t && lebt(e)));
    if (uebrig.length > 1) return;
    const schaden = (t: number) => einheiten.reduce((s, e) => s + (e.team === t ? e.statistik.schaden : 0), 0);
    // Fallen beide Teams im selben Takt, gewinnt der größere Schaden
    kampf.sieger = uebrig[0] ?? teams.reduce((a, b) => (schaden(b) > schaden(a) ? b : a));
    Object.assign(kampf, { phase: 'vorbei', seit: takt });
    this.stand.geschosse = [];
    this.stand.flaechen = [];
    this.stand.spaeter = [];
    for (const e of einheiten) loslassen(this, e);
    for (const e of einheiten) {
      Object.assign(e, { weg: [], auftrag: 'nichts', angriffsziel: null, handlung: null, vormerkung: null, verschiebung: null, zustaende: [], spur: null });
    }
    this.ereignisse.push({ art: 'kampfVorbei', sieger: kampf.sieger });
  }

  /**
   * Verwirrt: Die Figur läuft genau von dem Punkt weg, zu dem sie eigentlich will. Wer flieht,
   * rennt also zurück, wer angreift, rennt davon. Vor Mauern weicht sie seitlich aus.
   */
  private irren(e: Einheit): void {
    const { stand } = this;
    const ziel = e.weg.length ? e.weg[e.weg.length - 1] : e.angriffsziel === null ? e.auftragsziel : this.einheit(e.angriffsziel)!;
    // Wer gar nichts vorhat, torkelt in irgendeine Richtung los
    const irgendwo = e.zustaende.find((z) => z.art === 'verwirrt')!.bis * 1.7 + e.id;
    const weg = richtungNach(ziel ?? e, e, { x: Math.cos(irgendwo), z: Math.sin(irgendwo) });
    const weit = laufTempo(e) * TAKT;
    // Zuerst zu der Seite, zu der sie ohnehin schon läuft, sonst zittert sie vor der Mauer
    const seite = weg.x * e.blickZ - weg.z * e.blickX < 0 ? -1 : 1;
    const torkeln = (Math.sin(stand.takt * 0.09 + e.id) * 22 * Math.PI) / 180;
    for (const grad of [0, 35, -35, 70, -70, 100, -100, 140, -140, 180]) {
      const w = torkeln + (grad * seite * Math.PI) / 180;
      const r = { x: weg.x * Math.cos(w) - weg.z * Math.sin(w), z: weg.x * Math.sin(w) + weg.z * Math.cos(w) };
      // Etwas vorausschauen, damit sie nicht an der Mauer klebt
      const [nah, fern] = [weit, 0.3].map((d) => ({ x: e.x + r.x * d, z: e.z + r.z * d }));
      if (!this.navigation.istFrei(nah) || !this.navigation.istFrei(fern)) continue;
      Object.assign(e, { x: nah.x, z: nah.z, blickX: r.x, blickZ: r.z });
      break;
    }
    // Der alte Weg stimmt nicht mehr, wenn sie wieder klar denken kann
    if (e.weg.length && (stand.takt + e.id) % 6 === 0) e.weg = this.navigation.findeWeg(e, e.weg[e.weg.length - 1]);
  }

  private bewegen(e: Einheit): void {
    const { ereignisse } = this;
    let rest = laufTempo(e) * TAKT;
    while (rest > 0 && e.weg.length) {
      const ziel: Punkt = e.weg[0];
      const dx = ziel.x - e.x;
      const dz = ziel.z - e.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 1e-9) {
        e.blickX = dx / d;
        e.blickZ = dz / d;
      }
      if (d <= rest) {
        e.x = ziel.x;
        e.z = ziel.z;
        rest -= d;
        e.weg.shift();
        if (!e.weg.length && e.angriffsziel === null) {
          e.auftrag = 'nichts';
          ereignisse.push({ art: 'angekommen', einheit: e.id });
        }
      } else {
        e.x += e.blickX * rest;
        e.z += e.blickZ * rest;
        rest = 0;
      }
    }
  }

  private buschPruefen(e: Einheit): void {
    const { ereignisse } = this;
    const jetzt = this.karte.buesche.find((b) => inBusch(b, e))?.id ?? null;
    if (jetzt === e.busch) return;
    if (e.busch) ereignisse.push({ art: 'buschVerlassen', einheit: e.id, busch: e.busch });
    if (jetzt) ereignisse.push({ art: 'buschBetreten', einheit: e.id, busch: jetzt });
    e.busch = jetzt;
  }
}
