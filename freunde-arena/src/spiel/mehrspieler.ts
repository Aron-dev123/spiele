import { raumAnrufen, raumOeffnen } from '../netz/direkt';
import { firebasetreffpunkt } from '../netz/firebase';
import { Gast, type Gastende } from '../netz/gast';
import { Gastgeber, nameSaeubern } from '../netz/gastgeber';
import { type Leitung, kurzerWeg, langsam } from '../netz/leitung';
import { PROTOKOLL } from '../netz/protokoll';
import { type Raumeintrag, type Stoerung, type Treffpunkt, fenstertreffpunkt } from '../netz/treffpunkt';
import { hintergrunduhr } from '../netz/uhr';
import type { Koennen } from '../regeln/typen';
import { Raumanzeige } from './oberflaeche/raumanzeige';

export interface MehrspielerZiele {
  wahl(): { champion: string; koennen: Koennen };
  /** Ein gemeinsames Match beginnt oder geht nach einem Abbruch weiter, auch das nächste nach dem Endstand. */
  beginnt(gast: Gast): void;
  /** Das Match ist aus dem Bild, das Menü kommt wieder. */
  endet(): void;
  hinweis(text: string): void;
}

/** `netz`: Der Host ist da, aber zwischen den beiden Netzen geht nichts direkt durch. */
type Ende = Gastende | 'netz';
const ENDE: Record<Ende, [titel: string, text: string]> = {
  schluss: ['Der Raum ist zu', 'Der Host hat den Raum geschlossen. Ohne ihn geht es nicht weiter.'],
  verbindung: ['Keine Verbindung', 'Der Host ist nicht zu erreichen. Vielleicht hat er das Spiel gerade geschlossen.'],
  netz: ['Keine direkte Verbindung', 'Eure beiden Netze lassen keine direkte Verbindung zu. Das kommt bei Handy-Hotspots, Firmen und Wohnheimen vor. Versucht es mit einem anderen Netz, oder lasst jemand anderen den Raum aufmachen.'],
  fassung: ['Das passt nicht zusammen', 'Ihr habt verschiedene Fassungen des Spiels. Ladet beide die Seite neu.'],
  voll: ['Kein Platz mehr', 'In diesem Raum sind schon alle acht Plätze belegt.'],
  laeuft: ['Das Match läuft schon', 'Warte, bis es vorbei ist, oder mach selbst einen Raum auf.'],
  vorbei: ['Das Match gibt es nicht mehr', 'Es ist inzwischen vorbei, oder der Host hat ein neues begonnen.'],
  ersetzt: ['Hier geht es nicht weiter', 'Du spielst dieses Match jetzt in einem anderen Fenster.'],
};

/** So lange wird auf den Host gewartet, in Sekunden: nach einem Abbruch geduldiger als aus dem Menü. */
const SUCHE = { abgerissen: 60, menue: 15 };

/** Womit man in ein Match zurückfindet, auch nachdem das Fenster zu war. */
interface Rueckweg { raum: string; schluessel: string; zeit: number }
const SPEICHER = { rueckweg: 'freunde-arena-rueckweg', name: 'freunde-arena-name' };
/** Ein Match dauert nie so lange, danach lohnt die Suche nicht mehr. */
const VERFALL = 2 * 60 * 60 * 1000;

function merken(ort: string, wert: string | null): void {
  try {
    if (wert === null) localStorage.removeItem(ort);
    else localStorage.setItem(ort, wert);
  } catch {
    // Ohne Speicher gilt es nur, solange das Fenster offen bleibt
  }
}
function gemerkt(ort: string): string | null {
  try {
    return localStorage.getItem(ort);
  } catch {
    return null;
  }
}
const rueckwegMerken = (r: Rueckweg | null): void => merken(SPEICHER.rueckweg, r && JSON.stringify(r));
function rueckwegLesen(): Rueckweg | null {
  try {
    const r = JSON.parse(gemerkt(SPEICHER.rueckweg) ?? 'null') as Rueckweg | null;
    return r && typeof r.raum === 'string' && typeof r.schluessel === 'string' && Date.now() - r.zeit < VERFALL ? r : null;
  } catch {
    return null;
  }
}

/** Führt Menschen zu einem Match zusammen: öffnet oder sucht einen Raum und hält die Verbindungen. */
export class Mehrspieler {
  private gastgeber: Gastgeber | null = null;
  private gast: Gast | null = null;
  /** Macht rückgängig, was gerade offen ist: Raum, Liste, Anruf und Uhren. */
  private readonly aufraeumer: (() => void)[] = [];
  private readonly anzeige: Raumanzeige;
  private fensterOffen = false;
  /** Zeigt das Spiel gerade ein gemeinsames Match, auch ein stehen gebliebenes? */
  private imMatch = false;
  private name = nameSaeubern(gemerkt(SPEICHER.name));
  private stoerung: Stoerung | null = null;
  /** Der eigene Platz in diesem Match. Im Speicher des Browsers könnte der eines anderen Fensters stehen. */
  private rueckweg: Rueckweg | null = null;
  /** `?leitung=150` in der Adresse macht die Verbindung künstlich langsam, zum Ausprobieren. */
  private readonly bremse: number;
  private readonly treffpunkt: Treffpunkt;

  constructor(portraets: Map<string, string>, private readonly zeigen: (fenster: HTMLElement | null) => void, private readonly ziele: MehrspielerZiele) {
    const adresse = new URLSearchParams(location.search);
    this.bremse = Number(adresse.get('leitung')) || 0;
    // `?raeume=fenster` findet nur Fenster im selben Browser und braucht kein Internet
    this.treffpunkt = adresse.get('raeume') === 'fenster' ? fenstertreffpunkt() : firebasetreffpunkt;
    this.anzeige = new Raumanzeige(portraets, (f) => {
      this.fensterOffen = !!f;
      this.zeigen(f);
    }, {
      nameGeaendert: (name) => {
        this.name = nameSaeubern(name);
        merken(SPEICHER.name, this.name);
      },
      erstellen: () => this.erstellen(),
      beitreten: (raum) => this.beitreten(raum),
      zurueck: () => {
        const r = rueckwegLesen();
        if (r) this.zurueckkehren(r, false);
      },
      wuenschen: (w) => this.gast?.wuenschen(w),
      stufe: (k) => this.gastgeber?.stufeSetzen(k),
      starten: () => this.gastgeber?.starten(Math.floor(Math.random() * 2 ** 31)),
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

  /** Name eingeben und offene Räume ansehen. */
  oeffnen(): void {
    this.trennen();
    this.anzeige.eingang(this.name);
    this.aufraeumer.push(this.treffpunkt.beobachten((raeume) => this.anzeige.raeumeZeigen(raeume, rueckwegLesen()?.raum ?? null), (s) => this.anzeige.stoerungZeigen(s)));
  }

  private erstellen(): void {
    this.trennen();
    this.stoerung = null;
    const { champion, koennen } = this.ziele.wahl();
    const host = (this.gastgeber = new Gastgeber(koennen));
    const eintrag = (): Raumeintrag => ({ id: host.raum, name: host.mitspieler.find((m) => m.host)?.name ?? this.name, plaetze: Math.max(1, host.mitspieler.length), laeuft: host.laeuft, fassung: PROTOKOLL });
    const [dort, hier] = kurzerWeg();
    host.verbinden(dort, true);
    this.anfangen(hier, (g) => g.vorstellen(this.name, champion), true);

    let zuletzt = JSON.stringify(eintrag());
    const liste = this.treffpunkt.anmelden(eintrag(), (s) => {
      if (s === this.stoerung || this.gastgeber !== host) return;
      this.stoerung = s;
      this.raumZeigen();
    });
    host.beiWechsel = () => {
      const neu = JSON.stringify(eintrag());
      if (neu !== zuletzt) liste.aendern(eintrag());
      zuletzt = neu;
    };
    this.aufraeumer.push(() => liste.abmelden(), raumOeffnen(this.treffpunkt.vermittlung(host.raum), this.treffpunkt.helfer, (l) => host.verbinden(l)), hintergrunduhr(() => host.weiter(performance.now())));
  }

  private beitreten(raum: string): void {
    this.trennen();
    this.anzeige.anrufen();
    const { champion } = this.ziele.wahl();
    this.anrufen(raum, SUCHE.menue, false, (g) => g.vorstellen(this.name, champion));
  }

  private zurueckkehren(r: Rueckweg, abgerissen: boolean): void {
    this.trennen();
    this.rueckweg = r;
    this.anzeige.rueckkehr(abgerissen);
    this.anrufen(r.raum, SUCHE[abgerissen ? 'abgerissen' : 'menue'], abgerissen, (g) => g.zurueckkehren(r.schluessel));
  }

  /** `hartnaeckig`: Klappt die direkte Verbindung nicht, noch einmal versuchen, bis die Zeit um ist. */
  private anrufen(raum: string, sekunden: number, hartnaeckig: boolean, vorstellen: (g: Gast) => void): void {
    let abbrechen = () => {};
    const aufgeben = setTimeout(() => this.scheitern('verbindung'), sekunden * 1000);
    const versuchen = () => {
      abbrechen = raumAnrufen(this.treffpunkt.vermittlung(), raum, this.treffpunkt.helfer, (l) => {
        clearTimeout(aufgeben);
        this.anfangen(l, vorstellen);
      }, () => {
        if (hartnaeckig) versuchen();
        else this.scheitern('netz');
      }, () => {
        // Der Host hat geantwortet. Ab jetzt gilt die Frist für den Aufbau
        if (!hartnaeckig) clearTimeout(aufgeben);
      });
    };
    versuchen();
    this.aufraeumer.push(() => clearTimeout(aufgeben), () => abbrechen());
  }

  private anfangen(roh: Leitung, vorstellen: (g: Gast) => void, nah = false): void {
    const gast = (this.gast = new Gast(this.bremse && !nah ? langsam(roh, this.bremse) : roh, nah));
    gast.beiRaum = () => this.raumZeigen();
    gast.beiStart = () => {
      const { raum, schluessel } = gast;
      if (!nah && schluessel) rueckwegMerken((this.rueckweg = { raum, schluessel, zeit: Date.now() }));
      this.fensterOffen = false;
      this.imMatch = true;
      this.ziele.beginnt(gast);
    };
    gast.beiAbschied = (name) => {
      if (this.imMatch) this.ziele.hinweis(gast.match?.stand.phase === 'ende' ? `${name} ist gegangen.` : `${name} ist weg. Solange spielt der Computer weiter.`);
    };
    gast.beiRueckkehr = (name) => this.ziele.hinweis(`${name} ist wieder da.`);
    gast.beiEnde = (grund) => {
      if (this.imMatch && gast.match?.stand.phase === 'ende') {
        // Den Endstand soll man in Ruhe ansehen können
        this.trennen();
        rueckwegMerken(null);
        this.ziele.hinweis('Der Host ist gegangen, der Raum ist zu.');
      } else if (grund === 'verbindung' && this.imMatch && this.rueckweg) this.zurueckkehren(this.rueckweg, true);
      else this.scheitern(grund);
    };
    if (!nah) {
      const uhr = setInterval(() => gast.lauschen(performance.now()), 1000);
      this.aufraeumer.push(() => clearInterval(uhr));
    }
    vorstellen(gast);
  }

  private raumZeigen(): void {
    const { gast } = this;
    // Während des Matchs steht der Raum nicht im Bild
    if (gast && !this.imMatch && gast.leute.length) this.anzeige.raum({ leute: gast.leute, ich: gast.ich, host: this.istHost, koennen: gast.koennen, stoerung: this.stoerung });
  }

  /** Vom Endstand zurück zu Team- und Championwahl. Ist der Raum inzwischen zu, geht es ins Menü. */
  zumRaum(): void {
    this.imMatch = false;
    this.ziele.endet();
    if (this.gast) this.raumZeigen();
    else this.anzeige.meldung(...ENDE.schluss);
  }

  /** Hier geht es nicht weiter: zurück ins Menü, mit einer Erklärung. */
  private scheitern(grund: Ende): void {
    if (grund === 'schluss' || grund === 'vorbei') rueckwegMerken(null);
    this.verlassen();
    this.anzeige.meldung(...ENDE[grund]);
  }

  /** Das Spiel hat das Match selbst schon verlassen. */
  abmelden(): void {
    if (this.gast?.match?.stand.phase === 'ende' && !this.istHost) rueckwegMerken(null);
    this.imMatch = false;
    this.trennen();
    this.anzeige.schliessen();
  }

  /** Weg von hier. War ein Match im Bild, geht es ins Menü zurück. */
  verlassen(): void {
    const spielte = this.imMatch;
    this.abmelden();
    if (spielte) this.ziele.endet();
  }

  /** Esc schließt jedes dieser Fenster, nur den eigenen Raum nicht: Den würde man sonst aus Versehen für alle schließen. */
  escape(): void {
    if (!this.anzeige.imRaum) this.verlassen();
  }

  private trennen(): void {
    const { gast, gastgeber } = this;
    this.gast = this.gastgeber = null;
    gast?.verlassen();
    gastgeber?.schliessen();
    for (const f of this.aufraeumer.splice(0)) f();
  }
}
