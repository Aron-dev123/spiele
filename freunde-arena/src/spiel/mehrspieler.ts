import { CHAMPIONS } from '../daten/champions';
import { raumOeffnen, raumSuchen } from '../netz/direkt';
import { Gast, type Gastende } from '../netz/gast';
import { Gastgeber } from '../netz/gastgeber';
import { type Leitung, kurzerWeg, langsam } from '../netz/leitung';
import type { Seitenwunsch } from '../netz/protokoll';
import { hintergrunduhr } from '../netz/uhr';
import { fenstervermittlung } from '../netz/vermittlung';
import type { Koennen } from '../regeln/typen';
import { STUFENTEXT } from './einstellungen';
import { Raumanzeige } from './oberflaeche/raumanzeige';

export interface MehrspielerZiele {
  wahl(): { champion: string; koennen: Koennen };
  /** Ein gemeinsames Match beginnt oder geht nach einem Abbruch weiter, auch das nächste nach dem Endstand. */
  beginnt(gast: Gast): void;
  /** Das laufende Match ist für dieses Fenster vorbei: zurück ins Menü. */
  endet(): void;
  hinweis(text: string): void;
}

const ENDE: Record<Gastende, [titel: string, text: string]> = {
  schluss: ['Das Match ist zu Ende', 'Der Host hat das Match geschlossen. Ohne ihn geht es nicht weiter.'],
  verbindung: ['Keine Verbindung', 'Der Host ist nicht mehr zu erreichen. Vielleicht wurde sein Fenster geschlossen.'],
  fassung: ['Das passt nicht zusammen', 'Ihr habt verschiedene Fassungen des Spiels offen. Ladet beide Fenster neu.'],
  voll: ['Kein Platz mehr', 'In diesem Match sind schon alle acht Plätze belegt.'],
  vergeben: ['Champion schon vergeben', 'Im anderen Fenster spielt schon jemand diesen Champion. Such dir im Menü einen anderen aus und versuch es noch einmal.'],
  laeuft: ['Das Match läuft schon', 'Warte, bis es vorbei ist, oder macht ein neues auf.'],
  vorbei: ['Das Match gibt es nicht mehr', 'Es ist inzwischen vorbei, oder der Host hat ein neues begonnen.'],
  ersetzt: ['Hier geht es nicht weiter', 'Du spielst dieses Match jetzt in einem anderen Fenster.'],
};

/** So lange wird nach dem Match gesucht, in Sekunden: nach einem Abbruch geduldiger als aus dem Menü. */
const SUCHE = { abgerissen: 60, menue: 10 };

/** Womit man in ein Match zurückfindet, auch nachdem das Fenster zu war. */
interface Rueckweg { raum: string; schluessel: string; champion: string; zeit: number }
const SPEICHERORT = 'freunde-arena-rueckweg';
/** Ein Match dauert nie so lange, danach lohnt die Suche nicht mehr. */
const VERFALL = 2 * 60 * 60 * 1000;

function rueckwegMerken(r: Rueckweg | null): void {
  try {
    if (r) localStorage.setItem(SPEICHERORT, JSON.stringify(r));
    else localStorage.removeItem(SPEICHERORT);
  } catch {
    // Ohne Speicher findet man nur zurück, solange das Fenster offen bleibt
  }
}
function rueckwegLesen(): Rueckweg | null {
  try {
    const r = JSON.parse(localStorage.getItem(SPEICHERORT) ?? 'null') as Rueckweg | null;
    return r && typeof r.raum === 'string' && typeof r.schluessel === 'string' && Date.now() - r.zeit < VERFALL && CHAMPIONS.some((c) => c.id === r.champion) ? r : null;
  } catch {
    return null;
  }
}

/** Führt Menschen zu einem Match zusammen: öffnet oder sucht einen Raum und hält die Verbindungen. */
export class Mehrspieler {
  private gastgeber: Gastgeber | null = null;
  private gast: Gast | null = null;
  /** Macht rückgängig, was gerade offen ist: Raum, Suche und Uhren. */
  private readonly aufraeumer: (() => void)[] = [];
  private readonly anzeige: Raumanzeige;
  private fensterOffen = false;
  /** Zeigt das Spiel gerade ein gemeinsames Match, auch ein stehen gebliebenes? */
  private imMatch = false;
  /** Der eigene Platz in diesem Match. Im Speicher des Browsers könnte der eines anderen Fensters stehen. */
  private rueckweg: Rueckweg | null = null;
  /** `?leitung=150` in der Adresse macht die Verbindung künstlich langsam, zum Ausprobieren. */
  private readonly bremse = Number(new URLSearchParams(location.search).get('leitung')) || 0;

  constructor(portraets: Map<string, string>, private readonly zeigen: (fenster: HTMLElement | null) => void, private readonly ziele: MehrspielerZiele) {
    this.anzeige = new Raumanzeige(portraets, (f) => {
      this.fensterOffen = !!f;
      this.zeigen(f);
    }, {
      aufmachen: () => this.aufmachen(),
      mitspielen: (wunsch) => this.mitspielen(wunsch),
      zurueck: () => {
        const r = rueckwegLesen();
        if (r) this.zurueckkehren(r, false);
      },
      starten: () => this.starten(),
      verlassen: () => this.verlassen(),
    });
    // Wer das Fenster schließt, soll die anderen nicht rätseln lassen
    window.addEventListener('pagehide', () => this.trennen());
  }

  /** Ist gerade eines der Fenster zum Zusammenfinden zu sehen? */
  get offen(): boolean {
    return this.fensterOffen;
  }

  get istHost(): boolean {
    return !!this.gastgeber;
  }

  oeffnen(): void {
    const { champion, koennen } = this.ziele.wahl();
    this.anzeige.auswahl(champion, STUFENTEXT[koennen].name, rueckwegLesen()?.champion ?? null);
  }

  private aufmachen(): void {
    this.trennen();
    const { champion, koennen } = this.ziele.wahl();
    const host = (this.gastgeber = new Gastgeber(koennen));
    const [dort, hier] = kurzerWeg();
    host.verbinden(dort, true);
    this.beitreten(hier, (g) => g.vorstellen('', champion, 'mit'), true);
    this.aufraeumer.push(raumOeffnen(fenstervermittlung(), host.raum, (l) => host.verbinden(l)), hintergrunduhr(() => host.weiter(performance.now())));
  }

  private mitspielen(wunsch: Seitenwunsch): void {
    this.trennen();
    const { champion } = this.ziele.wahl();
    this.anzeige.suche();
    this.aufraeumer.push(raumSuchen(fenstervermittlung(), null, (l) => this.beitreten(l, (g) => g.vorstellen('', champion, wunsch))));
  }

  private zurueckkehren(r: Rueckweg, abgerissen: boolean): void {
    this.trennen();
    this.rueckweg = r;
    this.anzeige.rueckkehr(abgerissen);
    const aufgeben = setTimeout(() => this.scheitern('verbindung'), SUCHE[abgerissen ? 'abgerissen' : 'menue'] * 1000);
    this.aufraeumer.push(() => clearTimeout(aufgeben), raumSuchen(fenstervermittlung(), r.raum, (l) => {
      clearTimeout(aufgeben);
      this.beitreten(l, (g) => g.zurueckkehren(r.schluessel));
    }));
  }

  private beitreten(roh: Leitung, vorstellen: (g: Gast) => void, nah = false): void {
    const gast = (this.gast = new Gast(this.bremse && !nah ? langsam(roh, this.bremse) : roh, nah));
    gast.beiRaum = () => {
      // Während des Matchs steht der Raum nicht im Bild
      if (!gast.match && !this.imMatch) this.anzeige.raum(gast.leute, gast.ich, this.istHost);
    };
    gast.beiStart = () => {
      const { raum, schluessel } = gast;
      const { champion } = gast.match!.spieler(gast.ich);
      if (!nah && schluessel) rueckwegMerken((this.rueckweg = { raum, schluessel, champion, zeit: Date.now() }));
      this.fensterOffen = false;
      this.imMatch = true;
      this.ziele.beginnt(gast);
    };
    gast.beiAbschied = (name) => {
      if (gast.match) this.ziele.hinweis(gast.match.stand.phase === 'ende' ? `${name} ist gegangen.` : `${name} ist weg. Solange spielt der Computer weiter.`);
    };
    gast.beiRueckkehr = (name) => this.ziele.hinweis(`${name} ist wieder da.`);
    gast.beiEnde = (grund) => {
      if (gast.match?.stand.phase === 'ende') {
        // Den Endstand soll man in Ruhe ansehen können
        this.trennen();
        rueckwegMerken(null);
        this.ziele.hinweis('Der Host ist gegangen. Ein neues Match gibt es hier nicht mehr.');
      } else if (grund === 'verbindung' && gast.match && this.rueckweg) this.zurueckkehren(this.rueckweg, true);
      else this.scheitern(grund);
    };
    if (!nah) {
      const uhr = setInterval(() => gast.lauschen(performance.now()), 1000);
      this.aufraeumer.push(() => clearInterval(uhr));
    }
    vorstellen(gast);
  }

  /** Hier geht es nicht weiter: zurück ins Menü, mit einer Erklärung. */
  private scheitern(grund: Gastende): void {
    if (grund === 'schluss' || grund === 'vorbei') rueckwegMerken(null);
    this.verlassen();
    this.anzeige.meldung(...ENDE[grund]);
  }

  /** Startet das Match für alle im Raum. Nach dem Endstand geht es so in die nächste Runde. */
  starten(): void {
    this.gastgeber?.starten(Math.floor(Math.random() * 2 ** 31));
  }

  /** Das Spiel hat das Match selbst schon verlassen. */
  abmelden(): void {
    if (this.gast?.match?.stand.phase === 'ende' && !this.istHost) rueckwegMerken(null);
    this.imMatch = false;
    this.trennen();
    this.anzeige.schliessen();
  }

  /** Weg von hier, auch mit Esc. War ein Match im Bild, geht es ins Menü zurück. */
  verlassen(): void {
    const spielte = this.imMatch;
    this.abmelden();
    if (spielte) this.ziele.endet();
  }

  private trennen(): void {
    const { gast, gastgeber } = this;
    this.gast = this.gastgeber = null;
    gast?.verlassen();
    gastgeber?.schliessen();
    for (const f of this.aufraeumer.splice(0)) f();
  }
}
