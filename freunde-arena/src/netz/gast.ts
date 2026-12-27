import { type Matchbefehl, type Matchereignis, Match } from '../regeln/match';
import { Simulation } from '../regeln/simulation';
import { type Ereignis, TAKTE_PRO_SEKUNDE } from '../regeln/typen';
import type { Leitung } from './leitung';
import { type Absage, type Mitspieler, PROTOKOLL, type Seitenwunsch, type Taktbericht, type VomGast, type VomHost } from './protokoll';
import { eintragen } from './unterschied';

/** Kommen so viele Takte zusammen, war das Fenster im Hintergrund oder die Leitung weg. Dann wird gesprungen statt vorgespult. */
const SPRUNG = TAKTE_PRO_SEKUNDE * 1.5;
/** So viele Takte Vorrat gleichen aus, dass Pakete unregelmäßig ankommen. Reißt er ab, wächst er. */
const VORRAT = { nah: { anfangs: 1, hoechstens: 2 }, fern: { anfangs: 2, hoechstens: 15 } };
/** Nach so vielen Takten ohne Lücke darf der Vorrat wieder etwas kleiner werden. */
const RUHIG = TAKTE_PRO_SEKUNDE * 8;

export type Gastende = Absage | 'schluss' | 'verbindung';

/**
 * Ein Mitspieler: schickt Befehle und zeigt, was der Host gerechnet hat. Sein `match` ist eine Kopie
 * zum Anschauen, gerechnet wird hier nichts. Auch der Host selbst spielt über einen Gast mit.
 */
export class Gast {
  match: Match | null = null;
  ich = 0;
  leute: Mitspieler[] = [];
  /** Hat sich so viel auf einmal geändert, dass die Ansicht neu aufgebaut werden muss? */
  gesprungen = false;
  private readonly schlange: Taktbericht[] = [];
  private readonly grenzen: { anfangs: number; hoechstens: number };
  private vorrat: number;
  private ruhig = 0;
  private wartet = true;
  private vorbei = false;

  beiRaum: () => void = () => {};
  beiStart: () => void = () => {};
  beiAbschied: (name: string) => void = () => {};
  /** Hier geht es nicht weiter. Kommt höchstens einmal, nicht nach eigenem `verlassen`. */
  beiEnde: (grund: Gastende) => void = () => {};

  /** `nah`: Der Host sitzt im selben Fenster, da kommt nichts unregelmäßig an. */
  constructor(private readonly leitung: Leitung, nah = false) {
    this.grenzen = nah ? VORRAT.nah : VORRAT.fern;
    this.vorrat = this.grenzen.anfangs;
    leitung.beiNachricht = (text) => this.empfangen(JSON.parse(text) as VomHost);
    leitung.beiEnde = () => this.beenden('verbindung');
  }

  vorstellen(name: string, champion: string, wunsch: Seitenwunsch): void {
    this.senden({ art: 'hallo', protokoll: PROTOKOLL, name, champion, wunsch });
  }

  befehlen(befehle: Matchbefehl[]): void {
    if (befehle.length) this.senden({ art: 'befehle', befehle });
  }

  zumEndstand(): void {
    this.senden({ art: 'zumEndstand' });
  }

  verlassen(): void {
    this.vorbei = true;
    this.leitung.schliessen();
  }

  private senden(n: VomGast): void {
    if (!this.vorbei) this.leitung.senden(JSON.stringify(n));
  }

  private beenden(grund: Gastende): void {
    if (this.vorbei) return;
    this.vorbei = true;
    this.leitung.schliessen();
    this.beiEnde(grund);
  }

  private empfangen(n: VomHost): void {
    if (this.vorbei) return;
    switch (n.art) {
      case 'raum':
        this.ich = n.ich;
        this.leute = n.leute;
        this.beiRaum();
        break;
      case 'start':
        this.ich = n.ich;
        this.match = Match.laden(JSON.stringify(n.stand));
        this.schlange.length = 0;
        this.gesprungen = false;
        this.wartet = true;
        this.vorrat = this.grenzen.anfangs;
        this.beiStart();
        break;
      case 'takte':
        this.schlange.push(...n.takte);
        // Im Hintergrund zeichnet der Browser nicht. Damit sich nichts staut, zählt dann nur noch der Stand
        if (this.schlange.length > SPRUNG) {
          for (const t of this.schlange.splice(0, this.schlange.length - this.vorrat)) this.anwenden(t);
          this.gesprungen = true;
        }
        break;
      case 'weg':
        this.beiAbschied(n.name);
        break;
      case 'absage':
        this.beenden(n.grund);
        break;
      case 'schluss':
        this.beenden('schluss');
    }
  }

  /** Liegt ein Takt bereit? Nach einer Lücke erst wieder, wenn genug Vorrat da ist. */
  get bereit(): boolean {
    // Nach dem letzten Takt kommt nichts mehr, auf Vorrat zu warten wäre zwecklos
    const letzter = this.schlange.at(-1)?.[1].some((x) => x.art === 'phase' && x.phase === 'ende');
    if (this.wartet && this.schlange.length < this.vorrat && !letzter) return false;
    this.wartet = false;
    if (this.schlange.length) return true;
    this.wartet = true;
    this.ruhig = 0;
    this.vorrat = Math.min(this.grenzen.hoechstens, this.vorrat + 1);
    return false;
  }

  /** So schnell soll abgespielt werden: etwas flotter, wenn sich etwas angesammelt hat. */
  get tempo(): number {
    const zuViel = this.schlange.length - this.vorrat - 2;
    return zuViel <= 0 ? 1 : Math.min(3, 1 + zuViel * 0.06);
  }

  /** Trägt den nächsten Takt ein. Vorher `bereit` fragen. */
  naechster(): { match: Matchereignis[]; kampf: Ereignis[][] } {
    const t = this.schlange.shift()!;
    this.anwenden(t);
    if (++this.ruhig > RUHIG) {
      this.ruhig = 0;
      this.vorrat = Math.max(1, this.vorrat - 1);
    }
    return { match: t[1], kampf: t[2] };
  }

  private anwenden([aenderung]: Taktbericht): void {
    const m = this.match;
    if (!m || !aenderung) return;
    eintragen(m.stand, aenderung);
    // Neue Kämpfe und das Festzelt kommen als ganze Stände an und brauchen wieder ihre Karte dazu
    const { kaempfe, saal } = m.stand;
    if (m.kaempfe.length !== kaempfe.length || m.kaempfe.some((k, i) => k.stand !== kaempfe[i])) m.kaempfe = kaempfe.map((k) => Simulation.ausStand(k));
    if ((m.saal?.stand ?? null) !== saal) m.saal = saal && Simulation.ausStand(saal);
  }
}
