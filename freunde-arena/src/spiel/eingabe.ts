import { ALLE_TASTEN, type Ausloesetaste } from '../daten/faehigkeiten';
import type { Pingart } from '../regeln/typen';
import { AKTIONSREIHE, type Einstellungen, tastenname } from './einstellungen';
import { Mausfang, istSpielflaeche } from './mausfang';

export interface EingabeZiele {
  /** Rechtsklick auf Boden oder Gegner; `gehalten` bei gedrückter Taste nach dem ersten Klick. */
  bewegen(gehalten: boolean): void;
  angriffsbewegung(): void;
  /** Fähigkeit, Zauber oder Item in Richtung Mauszeiger auslösen. */
  faehigkeit(taste: Ausloesetaste): void;
  /** Liegt auf der Taste etwas zum Auslösen? Leere Itemplätze tun nichts. */
  belegt(taste: Ausloesetaste): boolean;
  /** Braucht die Fähigkeit eine Zielanzeige? */
  brauchtZiel(taste: Ausloesetaste): boolean;
  /** Übersicht über alle Teams, solange die Taste gehalten wird. */
  uebersicht(an: boolean): void;
  stopp(): void;
  /** Zeichen an den Partner, am Mauszeiger. */
  ping(was: Pingart): void;
  kameraWechsel(): void;
  stumm(): void;
  zoomen(schritte: number): void;
  ziehen(dx: number, dy: number): void;
  menue(): void;
  /** Der Browser hat die festgehaltene Maus von sich aus freigegeben, meist wegen Esc. */
  mausVerloren(): void;
}

/** Übersetzt Maus und Tastatur in Spielaktionen. Ändert den Spielstand nie selbst. */
export class Eingabe {
  /** Mausposition von -1 bis 1, y nach oben. */
  readonly maus = { x: 0, y: 0 };
  /** Mausposition in Bildpunkten, null außerhalb des Fensters. */
  zeiger: { x: number; y: number } | null = null;
  zentrieren = false;
  aktiv = false;
  /** Fähigkeit, deren Zielanzeige gerade zu sehen ist. */
  zielt: Ausloesetaste | null = null;
  /** A ist gedrückt, der nächste Linksklick wird eine Angriffsbewegung. */
  angriffBereit = false;
  private rechtsSeit = -1;
  private zieht = false;
  private readonly pfeile = new Set<string>();
  private readonly fang: Mausfang;

  constructor(
    private readonly flaeche: HTMLElement,
    private readonly einstellungen: Einstellungen,
    private readonly ziele: EingabeZiele,
  ) {
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    this.fang = new Mausfang(flaeche, {
      bewegt: (x, y, dx, dy) => {
        if (this.zieht && (dx || dy)) ziele.ziehen(dx, dy);
        this.zeigerSetzen(x, y);
      },
      frei: (ort) => {
        if (ort) this.zeigerSetzen(ort.x, ort.y);
        else this.zeiger = null;
      },
      verloren: () => {
        this.loslassen();
        ziele.mausVerloren();
      },
    });
    window.addEventListener('pointermove', (e) => {
      // Kam das Loslassen nie an, etwa nach einem Fensterwechsel, verrät es die nächste Bewegung
      if (e.isTrusted) {
        if (!(e.buttons & 2)) this.rechtsSeit = -1;
        if (!(e.buttons & 4)) this.zieht = false;
      }
      if (this.fang.bewegung(e)) return;
      if (this.zieht && this.zeiger) ziele.ziehen(e.clientX - this.zeiger.x, e.clientY - this.zeiger.y);
      this.zeigerSetzen(e.clientX, e.clientY);
    });
    document.documentElement.addEventListener('pointerleave', () => {
      if (!this.gefangen) this.zeiger = null;
    });
    window.addEventListener('pointerdown', (e) => {
      if (this.gefangen) {
        if (this.fang.trifftSpielflaeche()) this.druecken(e);
        return;
      }
      this.fang.merken(e);
      if (!istSpielflaeche(e.target as Element, flaeche)) return;
      this.druecken(e);
      this.fang.eingabe(true);
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) this.rechtsSeit = -1;
      if (e.button === 1) this.zieht = false;
    });
    window.addEventListener('wheel', (e) => {
      if (e.target !== flaeche && !this.gefangen) return;
      e.preventDefault();
      if (this.gefangen && this.fang.rollen(e)) return;
      if (this.aktiv) ziele.zoomen(Math.sign(e.deltaY) * Math.min(2, Math.max(0.35, Math.abs(e.deltaY) / 100)));
    }, { passive: false });
    window.addEventListener('keydown', (e) => this.taste(e, true));
    window.addEventListener('keyup', (e) => this.taste(e, false));
    window.addEventListener('blur', () => this.loslassen());
  }

  /** Hält der Browser die Maus gerade fest? */
  get gefangen(): boolean {
    return this.fang.gefangen;
  }

  /** Jedes Bild aufrufen: Soll die Maus auf der Spielfläche bleiben? */
  festhalten(an: boolean): void {
    this.fang.festhalten(an);
  }

  loslassen(): void {
    this.rechtsSeit = -1;
    this.zieht = false;
    this.zentrieren = false;
    this.pfeile.clear();
    this.zielt = null;
    this.angriffVormerken(false);
    this.ziele.uebersicht(false);
  }

  private zeigerSetzen(x: number, y: number): void {
    this.zeiger = { x, y };
    this.maus.x = (x / window.innerWidth) * 2 - 1;
    this.maus.y = 1 - (y / window.innerHeight) * 2;
  }

  private angriffVormerken(an: boolean): void {
    this.angriffBereit = an;
    this.flaeche.classList.toggle('zielt', an);
  }

  /** Über einem Gegner wird der Zeiger zum Schwert. */
  gegnerUnterMaus(an: boolean): void {
    this.flaeche.classList.toggle('gegner', an);
  }

  private druecken(e: PointerEvent): void {
    if (!this.aktiv) return;
    // Bei gefangener Maus steht in clientX nur, wo sie gefangen wurde
    if (!this.gefangen) this.zeigerSetzen(e.clientX, e.clientY);
    if (e.button === 2) {
      this.angriffVormerken(false);
      this.zielt = null;
      this.rechtsSeit = performance.now();
      this.ziele.bewegen(false);
    } else if (e.button === 0 && this.zielt) {
      this.ausloesen();
    } else if (e.button === 0 && this.angriffBereit) {
      this.angriffVormerken(false);
      this.ziele.angriffsbewegung();
    } else if (e.button === 1) {
      e.preventDefault();
      this.zieht = true;
    }
  }

  private ausloesen(): void {
    if (this.zielt) this.ziele.faehigkeit(this.zielt);
    this.zielt = null;
  }

  private taste(e: KeyboardEvent, unten: boolean): void {
    if (!unten) {
      if (this.aktiv && this.zielt && this.einstellungen.ausloesen === 'loslassen' && tastenname(e) === this.einstellungen.tasten[this.zielt]) this.ausloesen();
      this.pfeile.delete(e.code);
      if (tastenname(e) === this.einstellungen.tasten.zentrieren) this.zentrieren = false;
      if (tastenname(e) === this.einstellungen.tasten.uebersicht) this.ziele.uebersicht(false);
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      if (this.fang.escErledigt()) return;
      if (this.angriffBereit) this.angriffVormerken(false);
      else if (this.zielt) this.zielt = null;
      else this.ziele.menue();
      return;
    }
    if (!this.aktiv || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow')) {
      this.pfeile.add(e.code);
      e.preventDefault();
    }
    const name = tastenname(e);
    const aktion = AKTIONSREIHE.find((a) => this.einstellungen.tasten[a] === name);
    if (!aktion) return;
    e.preventDefault();
    if (e.repeat) return;
    const faehigkeit = ALLE_TASTEN.find((t) => t === aktion);
    if (faehigkeit) {
      if (!this.ziele.belegt(faehigkeit)) return;
      this.angriffVormerken(false);
      if (this.einstellungen.ausloesen === 'schnell' || !this.ziele.brauchtZiel(faehigkeit)) {
        this.zielt = null;
        this.ziele.faehigkeit(faehigkeit);
      } else this.zielt = faehigkeit;
      return;
    }
    if (aktion === 'angriffsbewegung') {
      this.zielt = null;
      if (this.einstellungen.angriffAusloesen === 'sofort') this.ziele.angriffsbewegung();
      else this.angriffVormerken(true);
    } else if (aktion === 'stopp') {
      this.rechtsSeit = -1;
      this.ziele.stopp();
    } else if (aktion === 'zentrieren') this.zentrieren = true;
    else if (aktion === 'stumm') this.ziele.stumm();
    else if (aktion === 'uebersicht') this.ziele.uebersicht(true);
    else if (aktion === 'pingAngriff') this.ziele.ping('angriff');
    else if (aktion === 'pingRueckzug') this.ziele.ping('rueckzug');
    else this.ziele.kameraWechsel();
  }

  /** Je Bild aufrufen: Bei gehaltener rechter Maustaste folgt die Figur dem Zeiger. */
  aktualisieren(jetzt: number): void {
    if (this.aktiv && this.rechtsSeit >= 0 && jetzt - this.rechtsSeit > 130) {
      this.rechtsSeit = jetzt - 60;
      this.ziele.bewegen(true);
    }
  }

  /** Richtung der freien Kamera durch Bildrand und Pfeiltasten, je Achse -1, 0 oder 1. */
  kameraRichtung(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    const rand = 14;
    if (this.einstellungen.randScrollen && this.zeiger && !this.zieht) {
      if (this.zeiger.x < rand) x--;
      if (this.zeiger.x > window.innerWidth - rand) x++;
      if (this.zeiger.y < rand) z--;
      if (this.zeiger.y > window.innerHeight - rand) z++;
    }
    if (this.pfeile.has('ArrowLeft')) x--;
    if (this.pfeile.has('ArrowRight')) x++;
    if (this.pfeile.has('ArrowUp')) z--;
    if (this.pfeile.has('ArrowDown')) z++;
    return { x: Math.sign(x), z: Math.sign(z) };
  }
}
