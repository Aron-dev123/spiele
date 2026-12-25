import { championNach } from '../daten/champions';
import { ALLE_TASTEN, type Ausloesetaste } from '../daten/faehigkeiten';
import { karteNach } from '../daten/karten';
import { PORTAL } from '../daten/pflanzen';
import { GRUNDAUSSTATTUNG, RIESE, ausloesen, eigenheit, stapelSchritt, werteBerechnen } from './ausruestung';
import { computerBefehle } from './computer';
import { type Punkt, abstand } from './geometrie';
import {
  AUSHOLANTEIL, BELEBUNG, BETOERT, GESPERRT, angriffAusfuehren, attrappenSchritt, aufTaste, angriffsdauer, ausserGefecht, belebbar, bezahlbar, brandSchritt, enttarnen, faehigkeit, faehigkeitAusfuehren, abschlussSchritt, fleissSchritt, heilen, faehrtenSchritt, flaechenSchritt,
  geschosseSchritt, hat, kampfdaten, laufSchritt, laufTempo, lebt, loslassen, machtPause, ortSichtbar, pauseBeenden, portalBetreten, pulsGeben, pulsSchritt, pulsdaten, richtungNach, sichtbarFuer, spaeterSchritt,
  spurSchritt, tragenSchritt, verschiebungSchritt, wartezeit, werfen, kostenJetzt, verstummt, gehilfenSchritt, zaeuneSchritt, rauchMelden, setztAb, stuerzen,
} from './kampf';
import { gastSchritt, pflanzenSchritt, portaleZiehen, ringSchritt } from './kartenereignisse';
import { type KartenDaten, inBusch } from './karte';
import { Navigation } from './navigation';
import {
  ATTRAPPE, type Ablehnung, type Attrappe, type Ausstattung, type Befehl, type Einheit, type Ereignis, NIEMAND, type Pingart, type Platzbelegung, type Spielstand, type Steuerung, type Uebungsschalter, TAKT, inTakten,
} from './typen';
import { ganzeZahl, zufallAusStartwert } from './zufall';

export const FIGUREN_RADIUS = 0.55;
export const PLAETZE = 8;
/** So viele Sekunden vor Ablauf der Abklingzeit zählt ein Tastendruck schon. */
const VORMERKEN = 0.4;
/** Zeichen an den Partner: So viele Sekunden gelten sie, `umkreis` ist der Abstand, in dem ein Gegner gemeint ist. */
export const PING = { angriff: 6, rueckzug: 4, pause: 0.5, umkreis: 2.5 };
/** Unter diesem Abstand schieben sich zwei Figuren sanft auseinander. */
const GEDRAENGE = 0.9;
/** Übungsmodus: So viele Sekunden bleibt jemand liegen (der Partner länger, damit man ihn wiederbeleben kann), danach erholen sich Puppen nach `ruhe` Sekunden ohne Treffer. */
const UEBUNG = { liegt: 3, partnerLiegt: 15, ruhe: 2.5 };
/** So oft kommt in einer Pause etwas Leben zurück. */
const PAUSENTAKT = inTakten(0.5);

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
  /** Nur herumlaufen, kein Kampf. So geht es im Festzelt zu. */
  frei?: boolean;
  /** Übungsmodus: Der Kampf endet nie, alle stehen wieder auf. */
  uebung?: boolean;
  /** Ring, Pflanzen, Portale und Gaststar. Ohne Angabe gibt es nichts davon. */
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
      const start = b.ort ? navigationFuer(karte).naechsterFreierPunkt(b.ort) : felder[b.platz % 2];
      const l = Math.max(1e-6, abstand(start, { x: 0, z: 0 }));
      const a: Ausstattung = { ...GRUNDAUSSTATTUNG, ...b.ausstattung };
      const c = championNach(b.champion);
      const werte = werteBerechnen(c, a);
      return {
        id: e.idNachPlatz ? b.platz : i, platz: b.platz, team, champion: b.champion, steuerung: b.steuerung, koennen: b.koennen ?? 'mittel',
        x: start.x, z: start.z, blickX: -start.x / l, blickZ: -start.z / l,
        auftrag: 'nichts', auftragsnummer: 0, portalAb: 0, weg: [], heimat: { x: start.x, z: start.z }, heimweg: [], auftragsziel: null,
        stufe: a.stufe, items: [...a.items], augments: [...a.augments], zauber: { d: 'husch', f: eigenheit(a, 'ersetztF') ?? 'fersengeld' },
        groesse: (eigenheit(a, 'groesse') ?? 1) * (a.riese ? RIESE.groesse : 1), ausloeser: {}, nachZauber: false, trotzVerbraucht: false, verfolger: null, beteiligt: {}, huschPause: a.huschPause,
        pakete: [...a.pakete], riese: a.riese, zweiteHilfe: a.zweiteHilfe, stapel: Object.fromEntries(Object.entries(a.stapel).map(([id, n]) => [id, { n, ab: 0, bis: 0 }])),
        werte, leben: werte.leben, mana: c.kampf.passive.art === 'puls' ? 0 : werte.mana,
        zustaende: [], handlung: null, verschiebung: null, angriffAb: 0, angriffsziel: null, ruheBis: 0,
        bereitAb: {
          q: 0, w: 0, e: 0, r: a.ultimateFrei ? beginn + a.ultimateRest : GESPERRT, d: a.huschBereit ? 0 : GESPERRT, f: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0,
        },
        vormerkung: null, passiv: { zaehler: 0, bis: 0 }, kombo: null, vorrat: 0, trumpf: 0, spur: null, runde: null, faehrte: null, abschluss: null, ladung: null, stempel: [], belege: [], traegt: null,
        busch: null, enttarntBis: 0, verratenBis: 0, letzterSchaden: -1000, gefallen: null, belebung: 0, belebt: false,
        statistik: { schaden: 0, erlitten: 0, heilung: 0, kills: 0, tode: 0, vorlagen: 0 },
        ping: null, computer: { denktAb: 0, ziel: null, zuletztGesehen: null, gewarnt: [] },
      };
    });
    const ereignisse = { ring: false, pflanzen: false, portale: false, gast: null, ...e.ereignisse };
    return new Simulation({
      version: 19, takt: 0, karte: e.karte, zufall, naechsteId: 1,
      kampf: { phase: e.frei ? 'frei' : beginn ? 'vorbereitung' : 'laeuft', seit: 0, beginn, sieger: null },
      einheiten, geschosse: [], flaechen: [], spaeter: [],
      ring: null, ereignisse, pflanzen: [], attrappen: [], zaeune: [], beete: { brezelstrauch: [], knallerbsen: [] }, portale: ereignisse.portale ? portaleZiehen(karte, zufall) : [], gastAb: 0, uebung: e.uebung ? { ohneWarten: false, wehren: false } : null,
    });
  }

  speichern(): string {
    return JSON.stringify(this.stand);
  }

  static laden(text: string): Simulation {
    const stand = JSON.parse(text) as Spielstand;
    if (stand.version !== 19) throw new Error('Dieser Spielstand stammt aus einer anderen Version.');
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
    if (kampf.phase === 'frei') {
      for (const b of befehle) if (b.art === 'bewegen' || b.art === 'angriffsbewegung' || b.art === 'stopp') this.ausfuehren(b.art === 'angriffsbewegung' ? { ...b, art: 'bewegen' } : b);
      for (const e of stand.einheiten) this.bewegen(e);
      this.auseinanderSchieben();
      stand.takt++;
      return this.ereignisse;
    }
    if (kampf.phase !== 'vorbei') for (const b of [...befehle, ...computerBefehle(this)]) this.ausfuehren(b);
    if (kampf.phase === 'laeuft') {
      const vorZaun = new Map(stand.zaeune.length ? stand.einheiten.filter((e) => !e.verschiebung).map((e) => [e.id, { x: e.x, z: e.z }]) : []);
      // Reihenfolge wechselt jeden Takt, damit kein Platz dauerhaft zuerst zuschlägt
      const reihe = stand.takt % 2 ? [...stand.einheiten].reverse() : stand.einheiten;
      for (const e of reihe) {
        const vorher = { x: e.x, z: e.z };
        const selbst = !ausserGefecht(e) && (!e.verschiebung || (e.verschiebung.eigen && !e.verschiebung.portal));
        this.einheitSchritt(e);
        laufSchritt(this, e, vorher, selbst);
      }
      geschosseSchritt(this);
      flaechenSchritt(this);
      attrappenSchritt(this);
      spaeterSchritt(this);
      ringSchritt(this);
      pflanzenSchritt(this);
      gastSchritt(this);
      this.auseinanderSchieben();
      zaeuneSchritt(this, vorZaun);
      for (const e of stand.einheiten) this.buschPruefen(e);
      if (stand.uebung) this.uebungSchritt(stand.uebung);
      else this.endePruefen();
    }
    stand.takt++;
    return this.ereignisse;
  }

  /** Ungültige Befehle werden still verworfen: Später kommen sie aus dem Netz. */
  private ausfuehren(b: Befehl): void {
    const e = this.einheit(b.einheit);
    const gueltig = (p: Punkt | undefined) => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);
    if (e && b.art === 'ping') {
      if (gueltig(b.ziel) && (b.was === 'angriff' || b.was === 'rueckzug')) this.pingen(e, b.was, b.ziel);
      return;
    }
    if (e && b.art === 'ueben') {
      if (this.stand.uebung) this.ueben(e, this.stand.uebung, b.was, b.an);
      return;
    }
    if (!e || !lebt(e)) return;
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
        const ziel = this.angreifbar(b.ziel);
        if (!ziel || ziel.team === e.team || !this.taugt(e, ziel)) return;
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
      case 'pfluecken':
        if (this.stand.kampf.phase !== 'laeuft' || e.traegt || !this.stand.pflanzen.some((p) => p.id === b.pflanze)) return;
        if (e.auftrag === 'pfluecken' && e.auftragsnummer === b.pflanze) return;
        this.angriffAbbrechen(e);
        Object.assign(e, { auftrag: 'pfluecken', auftragsnummer: b.pflanze, angriffsziel: null, auftragsziel: null, weg: [] });
        return;
      case 'portal':
        if (this.stand.kampf.phase !== 'laeuft' || !this.stand.portale[b.portal]) return;
        if (e.auftrag === 'portal' && e.auftragsnummer === b.portal) return;
        this.angriffAbbrechen(e);
        Object.assign(e, { auftrag: 'portal', auftragsnummer: b.portal, angriffsziel: null, auftragsziel: null, weg: this.navigation.findeWeg(e, this.stand.portale[b.portal]) });
        return;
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
    if (e.traegt?.taste === taste && !ausserGefecht(e) && !setztAb(e)) {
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
    if (hat(e, 'heimwaerts')) return ablehnen('heimwaerts');
    if (hat(e, 'betoert')) return ablehnen('betoert');
    if (verstummt(e, taste)) return ablehnen('stumm');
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
    if (hat(e, 'verwurzelt') && f.bausteine.some((b) => (b.art === 'sprung' && b.weite > 0) || b.art === 'versetzen')) return ablehnen('verwurzelt');
    this.angriffAbbrechen(e);
    e.vormerkung = null;
    enttarnen(e);
    if (puls) pulsGeben(this, e, f.kosten);
    else e.mana -= kostenJetzt(e, f);
    // Der Sprung auf D geht nur einmal je Kampf, im Match fehlt er danach noch eine Runde
    e.bereitAb[taste] = taste === 'd' ? (e.huschPause ? takt + inTakten(e.huschPause) : GESPERRT) : takt + inTakten(wartezeit(e, taste, f));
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
    if (pause && takt === e.passiv.bis) {
      this.ereignisse.push({ art: 'pauseBeginnt', einheit: e.id });
      if (p.geraucht) rauchMelden(this, e);
    }
    // In halben Sekunden, damit nicht in jedem Takt eine Zahl aufsteigt
    if (pause && takt > e.passiv.bis && (takt - e.passiv.bis) % PAUSENTAKT === 0) heilen(this, e, e, e.werte.leben * p.leben * PAUSENTAKT * TAKT);
    if (p.art === 'puls') pulsSchritt(this, e);
    else e.mana = Math.min(e.werte.mana, e.mana + (e.werte.manaProSekunde + (pause ? p.manaProSekunde : 0)) * TAKT);
    spurSchritt(this, e);
    stapelSchritt(e, takt);
    faehrtenSchritt(this, e);
    fleissSchritt(this, e);
    abschlussSchritt(this, e);
    brandSchritt(this, e);
    if (!lebt(e)) return;
    ausloesen(this, e, 'uhr');
    if (verschiebungSchritt(this, e)) return;
    tragenSchritt(this, e);
    gehilfenSchritt(this, e);
    // Zurückgeworfener Schaden kann auch den umwerfen, der gerade zuschlägt
    if (!lebt(e)) return;
    if (ausserGefecht(e)) {
      if (e.handlung?.art === 'faehigkeit') {
        e.handlung = null;
        this.ereignisse.push({ art: 'abgebrochen', einheit: e.id });
      } else this.angriffAbbrechen(e);
      if (hat(e, 'heimwaerts')) this.heimlaufen(e);
      else if (hat(e, 'betoert')) this.hinterherlaufen(e);
      else if (hat(e, 'verwirrt') && laufTempo(e) > 0) this.irren(e);
      return;
    }
    if (e.handlung?.art === 'faehigkeit' && verstummt(e, e.handlung.taste)) {
      e.handlung = null;
      this.ereignisse.push({ art: 'abgebrochen', einheit: e.id });
    }
    if (e.handlung?.art === 'faehigkeit') {
      if (takt < e.handlung.wirkt) return;
      const { taste, verwandelt, ziel } = e.handlung;
      e.handlung = null;
      faehigkeitAusfuehren(this, e, taste, verwandelt, ziel);
      if (!lebt(e)) return;
    }
    if (e.vormerkung) {
      if (takt > e.vormerkung.bis) e.vormerkung = null;
      else this.faehigkeitVersuchen(e, e.vormerkung.taste, e.vormerkung.ziel, false);
    }
    if (!lebt(e) || e.verschiebung || holtAus(e)) return;
    if (e.auftrag === 'portal') this.portalSuchen(e);
    else if (e.auftrag === 'pfluecken' || (e.handlung?.art === 'angriff' && e.handlung.pflanze !== null)) this.pfluecken(e);
    else if (!e.traegt) this.angreifen(e);
    if (!lebt(e) || e.verschiebung) return;
    if (!e.handlung) this.bewegen(e);
  }

  private hinsehen(e: Einheit, p: Punkt): void {
    const r = richtungNach(e, p, { x: e.blickX, z: e.blickZ });
    e.blickX = r.x;
    e.blickZ = r.z;
  }

  /** Zum Portal laufen und hindurch, sobald es diese Figur wieder durchlässt. */
  private portalSuchen(e: Einheit): void {
    const { takt, portale } = this.stand;
    const p = portale[e.auftragsnummer];
    if (abstand(e, p) > PORTAL.radius) {
      if (!e.weg.length) e.weg = this.navigation.findeWeg(e, p);
      return;
    }
    e.weg = [];
    if (e.traegt || hat(e, 'verwurzelt')) return;
    if (takt >= e.portalAb) {
      enttarnen(e);
      pauseBeenden(this.stand, e);
      portalBetreten(this, e, e.auftragsnummer);
      return;
    }
    e.auftrag = 'nichts';
    this.ereignisse.push({ art: 'portalWartet', einheit: e.id, rest: (e.portalAb - takt) / 60 });
  }

  /** Auf eine Pflanze einschlagen, mit demselben Ausholen wie bei einem Gegner. */
  private pfluecken(e: Einheit): void {
    const { stand } = this;
    const { takt } = stand;
    const { handlung } = e;
    const nr = handlung?.art === 'angriff' ? handlung.pflanze : e.auftragsnummer;
    const p = stand.pflanzen.find((x) => x.id === nr);
    if (!p) {
      this.angriffAbbrechen(e);
      if (e.auftrag === 'pfluecken') Object.assign(e, { auftrag: 'nichts', weg: [] });
      return;
    }
    if (handlung?.art === 'angriff') {
      this.hinsehen(e, p);
      if (takt < handlung.wirkt) return;
      e.handlung = null;
      angriffAusfuehren(this, e, p);
      return;
    }
    if (abstand(e, p) > e.werte.reichweite) {
      if (!e.weg.length || (takt + e.id) % 12 === 0) e.weg = this.navigation.findeWeg(e, p);
      return;
    }
    e.weg = [];
    this.hinsehen(e, p);
    if (takt < e.angriffAb) return;
    this.ausholen(e, NIEMAND, p.id);
  }

  private ausholen(e: Einheit, ziel: number, pflanze: number | null): void {
    const { takt } = this.stand;
    const dauer = angriffsdauer(e);
    e.angriffAb = takt + inTakten(dauer);
    pauseBeenden(this.stand, e);
    enttarnen(e);
    e.handlung = { art: 'angriff', ziel, pflanze, beginn: takt, wirkt: takt + inTakten(dauer * AUSHOLANTEIL) };
    this.ereignisse.push({ art: 'angriffBeginnt', einheit: e.id, ziel, dauer: dauer * AUSHOLANTEIL });
  }

  /** Merkt sich das Zeichen. Zeigt es auf einen sichtbaren Gegner, gilt es ihm, auch wenn er weiterläuft. */
  private pingen(e: Einheit, was: Pingart, ziel: Punkt): void {
    const { stand } = this;
    if (e.ping && stand.takt - e.ping.seit < inTakten(PING.pause)) return;
    let gegner: Einheit | null = null;
    for (const u of was === 'angriff' ? stand.einheiten : []) {
      if (u.team === e.team || !lebt(u) || !sichtbarFuer(stand, e.team, u) || abstand(u, ziel) > PING.umkreis) continue;
      if (!gegner || abstand(u, ziel) < abstand(gegner, ziel)) gegner = u;
    }
    e.ping = { was, x: ziel.x, z: ziel.z, gegner: gegner?.id ?? null, seit: stand.takt, bis: stand.takt + inTakten(PING[was]) };
    this.ereignisse.push({ art: 'ping', einheit: e.id, was, x: ziel.x, z: ziel.z, gegner: gegner?.id ?? NIEMAND });
  }

  private angreifbar(id: number): Einheit | Attrappe | undefined {
    return id >= ATTRAPPE ? this.stand.attrappen.find((a) => a.id === id) : this.einheit(id);
  }

  /** Lässt sich das gerade angreifen? Doppelgänger stehen offen da, solange es sie gibt. */
  private taugt(e: Einheit, u: Einheit | Attrappe | undefined): u is Einheit | Attrappe {
    return !!u && ('steuerung' in u ? lebt(u) && !hat(u, 'entrueckt') && sichtbarFuer(this.stand, e.team, u) : ortSichtbar(this.stand, e.team, u));
  }

  private angreifen(e: Einheit): void {
    if (e.steuerung === 'puppe') return;
    const { stand } = this;
    const { takt } = stand;
    const nach = (id: number | null) => (id === null ? undefined : this.angreifbar(id));
    const taugt = (u: Einheit | Attrappe | undefined) => this.taugt(e, u);
    if (e.handlung?.art === 'angriff') {
      const ziel = nach(e.handlung.ziel);
      if (!ziel || !taugt(ziel) || abstand(e, ziel) > e.werte.reichweite + 1.2) {
        this.angriffAbbrechen(e);
        return;
      }
      this.hinsehen(e, ziel);
      if (takt < e.handlung.wirkt) return;
      e.handlung = null;
      angriffAusfuehren(this, e, ziel);
      return;
    }
    const sucht = e.auftrag === 'angriffsbewegung' || (e.auftrag === 'nichts' && takt >= e.ruheBis && !hat(e, 'getarnt'));
    const suchweite = e.auftrag === 'nichts' ? e.werte.reichweite : Math.max(5, e.werte.reichweite + 1.5);
    if (e.angriffsziel !== null) {
      const alt = nach(e.angriffsziel);
      if (!alt || !taugt(alt) || (sucht && abstand(e, alt) > suchweite + 1.5)) {
        e.angriffsziel = null;
        // Im Nebel oder Gebüsch verschwunden: dorthin gehen, wo der Gegner zuletzt zu sehen war
        const verloren = alt && 'steuerung' in alt && lebt(alt) && !sichtbarFuer(stand, e.team, alt);
        if (e.auftrag === 'angreifen' && verloren && e.weg.length) Object.assign(e, { auftrag: 'angriffsbewegung', auftragsziel: e.weg.at(-1)! });
        else {
          e.weg = [];
          if (e.auftrag === 'angreifen') e.auftrag = 'nichts';
        }
      }
    }
    if (e.angriffsziel === null && sucht) {
      let bester = suchweite;
      for (const u of [...stand.einheiten, ...stand.attrappen]) {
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
      this.hinsehen(e, ziel);
      if (takt < e.angriffAb) return;
      this.ausholen(e, ziel.id, null);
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
    // Mit dem passenden Gaststar geht es noch ein zweites Mal
    Object.assign(e, { gefallen: null, belebung: 0, belebt: !e.zweiteHilfe, zweiteHilfe: false, leben: e.werte.leben * BELEBUNG.leben, angriffAb: this.stand.takt });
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

  /** Schalter im Übungsmodus. Wer sich wehrt, wird wie sonst vom Computer gespielt. */
  private ueben(e: Einheit, uebung: Record<Uebungsschalter, boolean>, was: Uebungsschalter | 'partnerUmwerfen', an: boolean): void {
    if (was === 'partnerUmwerfen') {
      const partner = this.stand.einheiten.find((u) => u.team === e.team && u.id !== e.id && lebt(u));
      if (partner) stuerzen(this, partner, null);
      return;
    }
    if (was !== 'ohneWarten' && was !== 'wehren') return;
    uebung[was] = !!an;
    if (was !== 'wehren') return;
    for (const u of this.stand.einheiten) {
      if (u.steuerung === 'mensch') continue;
      u.steuerung = an ? 'computer' : 'puppe';
      if (!an) Object.assign(u, { weg: [], auftrag: 'nichts', angriffsziel: null, auftragsziel: null });
    }
  }

  private uebungSchritt(uebung: Record<Uebungsschalter, boolean>): void {
    const { takt, einheiten } = this.stand;
    for (const e of einheiten) {
      if (e.gefallen !== null) {
        const partner = einheiten.some((u) => u.team === e.team && u.id !== e.id && u.steuerung === 'mensch' && lebt(u));
        if (takt - e.gefallen < inTakten(partner && belebbar(e) ? UEBUNG.partnerLiegt : UEBUNG.liegt)) continue;
        Object.assign(e, { ...e.heimat, gefallen: null, belebung: 0, belebt: false, leben: e.werte.leben, angriffAb: takt, trotzVerbraucht: false });
        this.ereignisse.push({ art: 'zurueck', einheit: e.id });
        continue;
      }
      // Wer schon einmal wiederbelebt wurde, darf es beim Üben gleich noch einmal
      e.belebt = false;
      if (e.steuerung === 'puppe' && takt - e.letzterSchaden > inTakten(UEBUNG.ruhe)) {
        e.leben = Math.min(e.werte.leben, e.leben + e.werte.leben * TAKT);
        if (!e.weg.length && !e.verschiebung && abstand(e, e.heimat) > 1) this.ausfuehren({ art: 'bewegen', einheit: e.id, ziel: e.heimat });
      }
      if (!uebung.ohneWarten || e.steuerung !== 'mensch') continue;
      for (const t of ALLE_TASTEN) if (e.bereitAb[t] > takt) e.bereitAb[t] = takt;
      if (!pulsdaten(e)) e.mana = e.werte.mana;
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
    this.stand.attrappen = [];
    this.stand.zaeune = [];
    for (const e of einheiten) loslassen(this, e);
    for (const e of einheiten) {
      // Wer gerade fliegt, bliebe sonst bis zum Rundenende in der Mauer stehen, über die er wollte
      if (e.verschiebung) Object.assign(e, this.navigation.naechsterFreierPunkt(e));
      Object.assign(e, { weg: [], auftrag: 'nichts', angriffsziel: null, handlung: null, vormerkung: null, verschiebung: null, zustaende: [], spur: null, runde: null, faehrte: null });
    }
    this.ereignisse.push({ art: 'kampfVorbei', sieger: kampf.sieger });
  }

  /**
   * Verwirrt: Die Figur läuft genau von dem Punkt weg, zu dem sie eigentlich will. Wer flieht,
   * rennt also zurück, wer angreift, rennt davon. Vor Mauern weicht sie seitlich aus.
   */
  private irren(e: Einheit): void {
    const { stand } = this;
    const ziel = e.weg.length ? e.weg[e.weg.length - 1] : (e.angriffsziel === null ? null : this.angreifbar(e.angriffsziel)) ?? e.auftragsziel;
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

  /** Auf dem Weg nach Hause: Die Figur läuft zu ihrem Startplatz. Dort ist sie wieder frei. */
  private heimlaufen(e: Einheit): void {
    if (abstand(e, e.heimat) < 0.4) {
      e.zustaende = e.zustaende.filter((z) => z.art !== 'heimwaerts');
      this.ereignisse.push({ art: 'daheim', einheit: e.id });
      return;
    }
    this.zwangslauf(e, e.heimat, laufTempo(e) * TAKT);
  }

  /** Betört: Die Figur läuft dem hinterher, der ihr den Kopf verdreht hat, und bleibt dicht vor ihm stehen. */
  private hinterherlaufen(e: Einheit): void {
    const wem = this.einheit(e.zustaende.filter((z) => z.art === 'betoert').at(-1)!.von);
    if (!wem || !lebt(wem) || hat(wem, 'entrueckt')) {
      e.zustaende = e.zustaende.filter((z) => z.art !== 'betoert');
      return;
    }
    if (laufTempo(e) > 0) this.hinsehen(e, wem);
    this.zwangslauf(e, wem, Math.min(laufTempo(e) * TAKT, Math.max(0, abstand(e, wem) - BETOERT.nah)));
  }

  /** Setzt eine Figur ohne eigenen Willen `rest` Meter auf dem Weg zu einem Ort weiter. */
  private zwangslauf(e: Einheit, ort: Punkt, rest: number): void {
    if (!e.heimweg.length || (this.stand.takt + e.id) % 20 === 0) e.heimweg = this.navigation.findeWeg(e, ort);
    while (rest > 0 && e.heimweg.length) {
      const ecke = e.heimweg[0];
      const d = abstand(e, ecke);
      this.hinsehen(e, ecke);
      const weit = Math.min(d, rest);
      Object.assign(e, d <= rest ? { x: ecke.x, z: ecke.z } : { x: e.x + e.blickX * weit, z: e.z + e.blickZ * weit });
      rest -= weit;
      if (d <= weit) e.heimweg.shift();
    }
    // Der alte Weg stimmt danach nicht mehr
    if (e.weg.length && (this.stand.takt + e.id) % 6 === 0) e.weg = this.navigation.findeWeg(e, e.weg[e.weg.length - 1]);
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
        if (!e.weg.length && e.angriffsziel === null && e.auftrag !== 'pfluecken' && e.auftrag !== 'portal') {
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
