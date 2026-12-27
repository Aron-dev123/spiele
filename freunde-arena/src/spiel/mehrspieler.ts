import { raumOeffnen, raumSuchen } from '../netz/direkt';
import { Gast, type Gastende } from '../netz/gast';
import { Gastgeber } from '../netz/gastgeber';
import { type Leitung, kurzerWeg } from '../netz/leitung';
import type { Seitenwunsch } from '../netz/protokoll';
import { hintergrunduhr } from '../netz/uhr';
import { fenstervermittlung } from '../netz/vermittlung';
import type { Koennen } from '../regeln/typen';
import { STUFENTEXT } from './einstellungen';
import { Raumanzeige } from './oberflaeche/raumanzeige';

export interface MehrspielerZiele {
  wahl(): { champion: string; koennen: Koennen };
  /** Ein gemeinsames Match beginnt, auch das nächste nach dem Endstand. */
  beginnt(gast: Gast): void;
  /** Das laufende Match ist für dieses Fenster vorbei: zurück ins Menü. */
  endet(): void;
  hinweis(text: string): void;
}

const ENDE: Record<Gastende, [titel: string, text: string]> = {
  schluss: ['Das Match ist zu Ende', 'Der Host hat das Match geschlossen. Ohne ihn geht es nicht weiter.'],
  verbindung: ['Verbindung verloren', 'Das Fenster des Hosts ist nicht mehr zu erreichen. Vielleicht wurde es geschlossen.'],
  fassung: ['Das passt nicht zusammen', 'Ihr habt verschiedene Fassungen des Spiels offen. Ladet beide Fenster neu.'],
  voll: ['Kein Platz mehr', 'In diesem Match sind schon alle acht Plätze belegt.'],
  vergeben: ['Champion schon vergeben', 'Im anderen Fenster spielt schon jemand diesen Champion. Such dir im Menü einen anderen aus und versuch es noch einmal.'],
  laeuft: ['Das Match läuft schon', 'Warte, bis es vorbei ist, oder macht ein neues auf.'],
};

/** Führt Menschen zu einem Match zusammen: öffnet oder sucht einen Raum und hält die Verbindungen. */
export class Mehrspieler {
  private gastgeber: Gastgeber | null = null;
  private gast: Gast | null = null;
  /** Macht rückgängig, was gerade offen ist: Raum, Suche und Uhr. */
  private readonly aufraeumer: (() => void)[] = [];
  private readonly anzeige: Raumanzeige;
  private fensterOffen = false;

  constructor(portraets: Map<string, string>, private readonly zeigen: (fenster: HTMLElement | null) => void, private readonly ziele: MehrspielerZiele) {
    this.anzeige = new Raumanzeige(portraets, (f) => {
      this.fensterOffen = !!f;
      this.zeigen(f);
    }, {
      aufmachen: () => this.aufmachen(),
      mitspielen: (wunsch) => this.mitspielen(wunsch),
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
    this.anzeige.auswahl(champion, STUFENTEXT[koennen].name);
  }

  private aufmachen(): void {
    this.trennen();
    const { champion, koennen } = this.ziele.wahl();
    const host = (this.gastgeber = new Gastgeber(koennen));
    const [dort, hier] = kurzerWeg();
    host.verbinden(dort, true);
    this.beitreten(hier, champion, 'mit', true);
    this.aufraeumer.push(raumOeffnen(fenstervermittlung(), (l) => host.verbinden(l)), hintergrunduhr(() => host.weiter(performance.now())));
  }

  private mitspielen(wunsch: Seitenwunsch): void {
    this.trennen();
    const { champion } = this.ziele.wahl();
    this.anzeige.suche();
    this.aufraeumer.push(raumSuchen(fenstervermittlung(), (l) => this.beitreten(l, champion, wunsch)));
  }

  private beitreten(leitung: Leitung, champion: string, wunsch: Seitenwunsch, nah = false): void {
    const gast = (this.gast = new Gast(leitung, nah));
    gast.beiRaum = () => {
      // Während des Matchs steht der Raum nicht im Bild
      if (!gast.match) this.anzeige.raum(gast.leute, gast.ich, this.istHost);
    };
    gast.beiStart = () => {
      this.fensterOffen = false;
      this.ziele.beginnt(gast);
    };
    gast.beiAbschied = (name) => {
      if (gast.match) this.ziele.hinweis(`${name} ist gegangen. Den Platz übernimmt der Computer.`);
    };
    gast.beiEnde = (grund) => {
      const spielte = !!gast.match;
      this.trennen();
      if (spielte) this.ziele.endet();
      this.anzeige.meldung(...ENDE[grund]);
    };
    gast.vorstellen('', champion, wunsch);
  }

  /** Startet das Match für alle im Raum. Nach dem Endstand geht es so in die nächste Runde. */
  starten(): void {
    this.gastgeber?.starten(Math.floor(Math.random() * 2 ** 31));
  }

  verlassen(): void {
    this.trennen();
    this.anzeige.schliessen();
  }

  private trennen(): void {
    const { gast, gastgeber } = this;
    this.gast = this.gastgeber = null;
    gast?.verlassen();
    gastgeber?.schliessen();
    for (const f of this.aufraeumer.splice(0)) f();
  }
}
