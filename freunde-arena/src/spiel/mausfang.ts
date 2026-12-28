import { vollbildlage } from './vollbild';

// Erst die reine Rechnung, ohne Browser. Darunter die Klasse, die damit die Maus festhält

export const begrenzen = (x: number, y: number, breite: number, hoehe: number): { x: number; y: number } =>
  ({ x: Math.max(0, Math.min(breite - 1, x)), y: Math.max(0, Math.min(hoehe - 1, y)) });

/** Chrome lehnt nach Esc gut eine Sekunde lang jedes neue Festhalten ab. */
export const SPERRFRIST = 1300;
/** So lange warten wir auf eine Antwort des Browsers, dann gilt die Bitte als verloren. */
const ANTWORTFRIST = 5000;

/** Entscheidet, wann der Browser um die Maus gebeten wird. Ohne neue Eingabe höchstens dreimal. */
export class Fangplan {
  private soll = false;
  private bittetSeit = -1;
  private ab = 0;
  private fehler = 0;
  private liste = false;

  get gewollt(): boolean {
    return this.soll;
  }

  wollen(an: boolean, t: number): void {
    if (an === this.soll) return;
    this.soll = an;
    this.liste = false;
    this.nochmal(t);
  }

  /** Die Versuche beginnen von vorn, etwa wenn das Fenster wieder vorn ist. */
  nochmal(t: number): void {
    this.fehler = 0;
    this.ab = t;
  }

  /** Jedes Bild gefragt: Ist ein Versuch ohne neue Eingabe fällig? */
  faellig(t: number): boolean {
    return this.moeglich(t) && this.fehler < 3 && t >= this.ab;
  }

  /** Klick oder Taste. Nach einer Auswahlliste zählt erst der Klick auf die Spielfläche. */
  eingabe(t: number, spielklick: boolean): boolean {
    if (spielklick) this.liste = false;
    if (!this.moeglich(t)) return false;
    this.fehler = 0;
    return true;
  }

  bitten(t: number): void {
    this.bittetSeit = t;
  }

  gelungen(): void {
    this.bittetSeit = -1;
    this.fehler = 0;
  }

  /** Browser melden eine Ablehnung oft doppelt, als Ereignis und als Promise. */
  gescheitert(t: number): void {
    if (this.bittetSeit < 0) return;
    this.bittetSeit = -1;
    this.ab = t + SPERRFRIST * 2 ** this.fehler;
    this.fehler++;
  }

  /** Der Browser hat die Maus von sich aus freigegeben. */
  verloren(t: number): void {
    this.bittetSeit = -1;
    this.fehler = 0;
    this.ab = t + SPERRFRIST;
  }

  listeOeffnen(): void {
    this.liste = true;
  }

  private moeglich(t: number): boolean {
    return this.soll && !this.liste && (this.bittetSeit < 0 || t - this.bittetSeit > ANTWORTFRIST);
  }
}

/** Je nach Browser zählt movementX in echten Bildpunkten oder in denen der Seite. Bei freier Maus lässt sich das messen. */
export class Faktormesser {
  private mc = 0;
  private mm = 0;
  private weg = 0;
  private dpr = 0;

  /** Eine normale Bewegung: `m` laut movementX/Y, `c` laut clientX/Y. */
  messen(mx: number, my: number, cx: number, cy: number, dpr: number): void {
    if (dpr !== this.dpr) Object.assign(this, { mc: 0, mm: 0, weg: 0, dpr });
    for (const [m, c] of [[mx, cx], [my, cy]]) {
      // Kleine Schritte sind zu grob gerundet, sehr große sind Sprünge
      if (Math.abs(m) < 4 || Math.abs(m) > 600 || c / m < 0.2 || c / m > 5) continue;
      this.mc += m * c;
      this.mm += m * m;
      this.weg += Math.abs(m);
    }
    if (this.weg > 4000) for (const k of ['mc', 'mm', 'weg'] as const) this[k] /= 2;
  }

  faktor(dpr: number): number {
    if (dpr !== this.dpr || this.weg < 100) return 1;
    const f = this.mc / this.mm;
    // Dicht an einem der beiden üblichen Werte ist es genau dieser
    const nah = [1, 1 / dpr].sort((a, b) => Math.abs(a - f) - Math.abs(b - f))[0];
    return Math.abs(nah - f) < nah * 0.04 ? nah : f;
  }
}

interface Schritt {
  x: number;
  y: number;
}
const NICHTS: Schritt = { x: 0, y: 0 };
/** So lange wartet ein verdächtiger Sprung auf den nächsten Schritt. */
const WARTEZEIT = 50;

/**
 * Windows meldet beim Festhalten ab und zu einen einzelnen Riesensprung. Verdächtig ist nur, was plötzlich in eine andere Richtung
 * geht, und auch das wartet erst auf den nächsten Schritt: Geht es dorthin weiter, war es echt, sonst ein Fehler. Kommt keiner,
 * zählt es. Ein verschluckter echter Wischer wäre schlimmer als ein seltener Sprung.
 */
export class Sprungfilter {
  private offen: Schritt | null = null;
  private vorher: Schritt = NICHTS;
  private zuletzt = -Infinity;

  schritt(x: number, y: number, t: number): Schritt {
    const dt = t - this.zuletzt;
    this.zuletzt = t;
    const weite = Math.hypot(x, y);
    const gleich = (a: Schritt) => a.x * x + a.y * y > 0;
    // Nach einer Pause gibt es keine Sprünge, wohl aber Nachgeholtes
    const riesig = dt <= 40 && weite > Math.max(200, 15 * dt);
    const verdaechtig = riesig && !gleich(this.vorher);
    const alt = this.offen;
    this.offen = null;
    if (alt) {
      // Zwei Riesen nacheinander sind echt, oder sie heben sich auf
      const echt = riesig || gleich(alt);
      this.vorher = { x, y };
      return echt ? { x: alt.x + x, y: alt.y + y } : { x, y };
    }
    if (verdaechtig) {
      this.offen = { x, y };
      return NICHTS;
    }
    this.vorher = { x, y };
    return { x, y };
  }

  /** Gibt einen wartenden Schritt frei, wenn lange genug nichts kam. Vor einem Klick mit `Infinity` aufrufen. */
  abwarten(t: number): Schritt {
    if (!this.offen || t - this.zuletzt < WARTEZEIT) return NICHTS;
    const s = this.offen;
    this.offen = null;
    return s;
  }

  leeren(): void {
    this.offen = null;
    this.vorher = NICHTS;
    this.zuletzt = -Infinity;
  }
}

/**
 * Dieselbe Bewegung kommt in Chrome zweimal: sofort als pointerrawupdate und gesammelt als pointermove, bei viel Last auch in anderer
 * Reihenfolge. Gezählt werden deshalb nur die schnellen, sobald es sie gibt. Firefox füllt sie nicht, dann zählt pointermove.
 */
export class Doppelzaehler {
  private schnell = false;
  /** Der erste pointermove danach kann noch ältere Schritte enthalten, die es nur dort gibt. */
  private uebergang: Schritt | null = null;

  roh(x: number, y: number): Schritt {
    if (!x && !y) return NICHTS;
    if (!this.schnell) {
      this.schnell = true;
      this.uebergang = { x: 0, y: 0 };
    }
    if (this.uebergang) this.uebergang = { x: this.uebergang.x + x, y: this.uebergang.y + y };
    return { x, y };
  }

  gesammelt(x: number, y: number): Schritt {
    if (!this.schnell) return { x, y };
    const u = this.uebergang;
    this.uebergang = null;
    if (!u) return NICHTS;
    // Nie zurück, und bis zu zwei Bildpunkte sind nur gerundet
    const rest = (alle: number, schon: number) => ((alle - schon) * Math.sign(alle) > 2 && alle * schon >= 0 ? alle - schon : 0);
    return { x: rest(x, u.x), y: rest(y, u.y) };
  }

  leeren(): void {
    this.schnell = false;
    this.uebergang = null;
  }
}

/** Bild und Spitze aus einer cursor-Angabe wie `url("data:…") 3 2, default`. */
export function zeigerform(cursor: string): { bild: string; x: number; y: number } | null {
  const m = /url\((?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)]*))\)\s*(?:([\d.]+)\s+([\d.]+))?/.exec(cursor);
  if (!m) return null;
  return { bild: (m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1'), x: Number(m[4] ?? 0), y: Number(m[5] ?? 0) };
}

/** Esc und das Freigeben der Maus gehören zusammen, wenn höchstens so viel dazwischen liegt. */
const ZUSAMMEN = 400;
/** So lange warten, ob zum Verlust noch ein Fensterwechsel oder ein Esc gehört. */
const BEDENKZEIT = 80;
const HINWEIS_NACH = 500;

const BEDIENBAR = 'button, input, select, label, a[href]';

/** Auch auf den Fähigkeitssymbolen klickt man auf den Boden dahinter. */
export const istSpielflaeche = (e: Element | null, flaeche: HTMLElement): boolean => !e || e === flaeche || !!e.closest?.('.faehigkeit, .grundwerte');

/** Auswahlliste, Regler oder Textfeld: Die gehen nur mit der normalen Maus. */
function listenfeld(e: Element | null): HTMLElement | null {
  const feld = e instanceof HTMLLabelElement ? e.control : e;
  if (feld instanceof HTMLSelectElement) return feld;
  return feld instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit'].includes(feld.type) ? feld : null;
}

export interface Fangziele {
  /** Neuer Ort des gezeichneten Zeigers. `dx` und `dy` zählen auch am Rand weiter. */
  bewegt(x: number, y: number, dx: number, dy: number): void;
  /** Die Maus ist wieder normal, zuletzt war sie hier. */
  frei(ort: { x: number; y: number } | null): void;
  /** Der Browser hat die Maus freigegeben, ohne dass wir es wollten. */
  verloren(): void;
}

/** Hält die Maus auf der Spielfläche fest und zeichnet dafür den Zeiger selbst. Hinweise und Knöpfe bedient sie von Hand, denn der Browser schickt alles an die Spielfläche. */
export class Mausfang {
  gefangen = false;
  private readonly plan = new Fangplan();
  private readonly messer = new Faktormesser();
  private readonly filter = new Sprungfilter();
  private x = 0;
  private y = 0;
  private faktor = 1;
  /** Letzter Ort der normalen Maus. */
  private echt: { x: number; y: number } | null = null;
  /** Vorige Bewegung der normalen Maus, zum Messen. */
  private gemessen: { x: number; y: number } | null = null;
  private readonly zaehler = new Doppelzaehler();
  private freigabeSeit = -1;
  private escUm = -Infinity;
  private blurUm = -Infinity;
  private gemeldetUm = -Infinity;
  private bedenken: ReturnType<typeof setTimeout> | null = null;
  /** Mit normaler Maus wird gerade ein Knopf gedrückt. Dann nicht dazwischenfangen. */
  private knopfUnten = false;
  private gedrueckt: Element | null = null;
  private liste: HTMLElement | null = null;

  private readonly bild = document.createElement('img');
  private readonly tipp = document.createElement('div');
  private readonly formen = new Map<string, { bild: string; x: number; y: number }>();
  private form = { bild: '', x: 0, y: 0 };
  private ueber: Element | null = null;
  private hinweis: { ziel: Element; seit: number } | null = null;
  private bewegtSeit = true;
  private geprueftUm = 0;

  constructor(private readonly flaeche: HTMLElement, private readonly ziele: Fangziele) {
    this.bild.className = 'zeigerbild';
    this.bild.alt = '';
    this.bild.draggable = false;
    this.tipp.className = 'zeigertipp';
    this.bild.hidden = this.tipp.hidden = true;
    document.body.append(this.tipp, this.bild);
    if (typeof flaeche.requestPointerLock !== 'function') return;

    document.addEventListener('pointerlockchange', () => this.abgleichen());
    document.addEventListener('pointerlockerror', () => this.plan.gescheitert(performance.now()));
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement || !this.gefangen) return;
      this.verlustMelden();
      this.freigeben();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.escUm = performance.now();
      else if (!e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) this.eingabe(false);
    }, { capture: true });
    window.addEventListener('pointerdown', (e) => {
      const ziel = e.target as Element;
      this.knopfUnten = !this.gefangen && !istSpielflaeche(ziel, flaeche);
      // Auch eine mit normaler Maus geöffnete Liste darf das Festhalten nicht zuklappen
      if (this.knopfUnten && listenfeld(ziel.closest?.(BEDIENBAR) ?? null)) this.plan.listeOeffnen();
    }, { capture: true });
    window.addEventListener('pointerup', () => (this.knopfUnten = false), { capture: true });
    // mousedown statt pointerdown: Das kommt auch, während die rechte Taste gehalten wird
    window.addEventListener('mousedown', (e) => {
      if (!this.gefangen || e.button !== 0) return;
      this.hinweisWeg();
      this.gedrueckt = this.bedienbar();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      const ziel = this.gedrueckt;
      this.gedrueckt = null;
      if (this.gefangen && ziel && ziel === this.bedienbar()) this.bedienen(ziel);
    });
    window.addEventListener('blur', () => {
      this.blurUm = performance.now();
      this.knopfUnten = false;
      this.gedrueckt = null;
      if (this.gefangen) this.freigeben();
    });
    window.addEventListener('focus', () => {
      // Wieder vorn: Ein Verlust ab jetzt hat mit dem Fensterwechsel nichts mehr zu tun
      this.blurUm = -Infinity;
      this.plan.nochmal(performance.now());
    });
    window.addEventListener('resize', () => {
      if (this.gefangen) this.verschieben(0, 0);
    });
  }

  /** Jedes Bild aufrufen. Fragt den Browser nur, wenn wirklich etwas zu tun ist. */
  festhalten(an: boolean): void {
    const t = performance.now();
    this.plan.wollen(an, t);
    if (this.gefangen) {
      if (!an) this.freigeben();
      else this.auffrischen(t);
    } else if (this.plan.faellig(t) && !this.knopfUnten) this.bitten(t);
  }

  /** Klick auf die Spielfläche oder Taste: Damit erlaubt der Browser das Festhalten auch nach Esc oder Fensterwechsel. */
  eingabe(spielklick: boolean): void {
    const t = performance.now();
    if (!this.gefangen && !this.knopfUnten && this.plan.eingabe(t, spielklick)) this.bitten(t);
  }

  /** Jede Mausbewegung. Liefert, ob die Maus gefangen und die Bewegung damit erledigt ist. */
  bewegung(e: PointerEvent): boolean {
    this.abgleichen();
    if (!this.gefangen) {
      if (e.pointerType === 'mouse' && e.isTrusted) {
        if (this.gemessen) this.messer.messen(e.movementX, e.movementY, e.clientX - this.gemessen.x, e.clientY - this.gemessen.y, window.devicePixelRatio);
        this.gemessen = { x: e.clientX, y: e.clientY };
        if (e.buttons === 0) this.knopfUnten = false;
      }
      this.merken(e);
      return false;
    }
    const s = this.zaehler.gesammelt(e.movementX, e.movementY);
    this.schieben(s.x, s.y, e.timeStamp);
    return true;
  }

  /** Ort der normalen Maus, dort beginnt der gezeichnete Zeiger. */
  merken(e: PointerEvent): void {
    this.echt = { x: e.clientX, y: e.clientY };
  }

  /** Vor einem Klick bei gefangener Maus: Trifft er die Spielfläche und keinen Knopf? */
  trifftSpielflaeche(): boolean {
    this.sprungNachholen(Infinity);
    return istSpielflaeche(this.getroffen(), this.flaeche);
  }

  /** Bei gefangener Maus: Rollt unter dem Zeiger eine Liste, dann bekommt sie das Mausrad. */
  rollen(e: WheelEvent): boolean {
    for (let k = this.getroffen(); k && k !== this.flaeche; k = k.parentElement) {
      if (k.scrollHeight <= k.clientHeight || !/auto|scroll/.test(getComputedStyle(k).overflowY)) continue;
      k.scrollTop += e.deltaY * [1, 24, k.clientHeight][e.deltaMode];
      return true;
    }
    return false;
  }

  /** Dieses Esc hat der Browser schon selbst verarbeitet, und wir haben den Verlust der Maus gemeldet. */
  escErledigt(): boolean {
    return performance.now() - this.gemeldetUm < ZUSAMMEN;
  }

  private bitten(t: number): void {
    if (typeof this.flaeche.requestPointerLock !== 'function' || !document.hasFocus() || document.pointerLockElement) return;
    this.plan.bitten(t);
    try {
      // Bewusst ohne unadjustedMovement, damit sich der Zeiger so schnell anfühlt wie sonst. Ältere Browser liefern kein Promise
      (this.flaeche.requestPointerLock() as Promise<void> | undefined)?.catch(() => this.plan.gescheitert(performance.now()));
    } catch {
      this.plan.gescheitert(t);
    }
  }

  private freigeben(): void {
    const t = performance.now();
    if (this.freigabeSeit >= 0 && t - this.freigabeSeit < 1000) return;
    this.freigabeSeit = t;
    document.exitPointerLock();
  }

  /** Gleicht unseren Zustand mit dem des Browsers ab. Darf beliebig oft kommen. */
  private abgleichen(): void {
    const an = document.pointerLockElement === this.flaeche;
    if (an === this.gefangen) return;
    this.gefangen = an;
    if (an) this.beginnen();
    else this.beenden();
  }

  private beginnen(): void {
    this.plan.gelungen();
    this.freigabeSeit = -1;
    this.knopfUnten = false;
    this.filter.leeren();
    this.zaehler.leeren();
    this.faktor = this.messer.faktor(window.devicePixelRatio);
    // Ein Auswahlfeld mit Fokus würde sonst bei Q, W und E blättern
    if (document.activeElement !== document.body) (document.activeElement as HTMLElement | null)?.blur?.();
    const start = this.echt ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.x = start.x;
    this.y = start.y;
    this.bild.hidden = false;
    window.addEventListener('pointerrawupdate', this.rohbewegung);
    this.verschieben(0, 0);
    this.auffrischen(performance.now());
    if (!this.plan.gewollt) this.freigeben();
  }

  private beenden(): void {
    const eigen = this.freigabeSeit >= 0;
    this.freigabeSeit = -1;
    this.gedrueckt = null;
    this.gemessen = null;
    window.removeEventListener('pointerrawupdate', this.rohbewegung);
    this.bild.hidden = true;
    this.ueberfahren(null);
    this.ziele.frei(this.echt);
    const liste = this.liste;
    this.liste = null;
    if (liste) {
      liste.focus({ preventScroll: true });
      try {
        if (liste instanceof HTMLSelectElement) liste.showPicker();
      } catch {
        // Dann öffnet der nächste Klick die Liste
      }
    }
    if (!eigen) this.verlustMelden();
  }

  private verlustMelden(): void {
    const t = performance.now();
    this.plan.verloren(t);
    if (this.bedenken !== null || t - vollbildlage.selbstBeendet < 1000 || t - this.blurUm < ZUSAMMEN) return;
    this.bedenken = setTimeout(() => {
      this.bedenken = null;
      const jetzt = performance.now();
      // Esc kam auch als Taste an und hat schon gewirkt, oder das Fenster ist gar nicht mehr vorn
      if (jetzt - this.escUm < ZUSAMMEN || jetzt - this.blurUm < ZUSAMMEN || document.hidden || !document.hasFocus()) return;
      this.gemeldetUm = jetzt;
      this.ziele.verloren();
    }, BEDENKZEIT);
  }

  /** Kommt früher als pointermove, das der Browser bis zum nächsten Bild sammelt. */
  private readonly rohbewegung = (ereignis: Event): void => {
    const e = ereignis as PointerEvent;
    if (!this.gefangen) return;
    const s = this.zaehler.roh(e.movementX, e.movementY);
    this.schieben(s.x, s.y, e.timeStamp);
  };

  private schieben(mx: number, my: number, t: number): void {
    if (!mx && !my) return;
    const s = this.filter.schritt(mx * this.faktor, my * this.faktor, t);
    if (s.x || s.y) this.verschieben(s.x, s.y);
  }

  private sprungNachholen(t: number): void {
    const s = this.filter.abwarten(t);
    if (s.x || s.y) this.verschieben(s.x, s.y);
  }

  private verschieben(dx: number, dy: number): void {
    const p = begrenzen(this.x + dx, this.y + dy, window.innerWidth, window.innerHeight);
    this.x = p.x;
    this.y = p.y;
    this.bewegtSeit = true;
    this.zeichnen();
    this.ziele.bewegt(p.x, p.y, dx, dy);
  }

  private zeichnen(): void {
    this.bild.style.transform = `translate3d(${this.x - this.form.x}px, ${this.y - this.form.y}px, 0)`;
  }

  private getroffen(): Element | null {
    return document.elementFromPoint(this.x, this.y);
  }

  private bedienbar(): Element | null {
    const e = this.getroffen();
    return istSpielflaeche(e, this.flaeche) ? null : e!.closest(BEDIENBAR);
  }

  private bedienen(ziel: Element): void {
    this.liste = listenfeld(ziel);
    if (!this.liste) return (ziel as HTMLElement).click();
    this.plan.listeOeffnen();
    this.freigeben();
  }

  private auffrischen(t: number): void {
    this.sprungNachholen(t);
    // Auch bei ruhender Maus: Leiste und Tafeln werden oft neu gebaut
    if (this.bewegtSeit || t - this.geprueftUm > 150) {
      this.bewegtSeit = false;
      this.geprueftUm = t;
      this.ueberfahren(this.getroffen());
    }
    this.formWaehlen();
    if (this.hinweis && this.tipp.hidden && t - this.hinweis.seit > HINWEIS_NACH) this.hinweisZeigen(this.hinweis.ziel);
  }

  private ueberfahren(e: Element | null): void {
    const neu = e && e !== this.flaeche ? e.closest('.faehigkeit, button, select, label') ?? e.closest('[title]') : null;
    if (neu !== this.ueber) {
      this.ueber?.classList.remove('zeigt');
      neu?.classList.add('zeigt');
      this.ueber = neu;
    }
    const mitText = e?.closest('[title]:not([title=""])') ?? null;
    if (mitText === (this.hinweis?.ziel ?? null)) return;
    this.tipp.hidden = true;
    this.hinweis = mitText && { ziel: mitText, seit: performance.now() };
  }

  /** Nach einem Klick bleibt der Hinweis weg, bis die Maus woanders war. */
  private hinweisWeg(): void {
    this.tipp.hidden = true;
    if (this.hinweis) this.hinweis.seit = Infinity;
  }

  private hinweisZeigen(ziel: Element): void {
    this.tipp.textContent = ziel.getAttribute('title');
    this.tipp.hidden = false;
    const { offsetWidth: b, offsetHeight: h } = this.tipp;
    const x = Math.max(4, Math.min(this.x + 12, window.innerWidth - b - 4));
    const y = this.y + 24 + h < window.innerHeight - 4 ? this.y + 24 : Math.max(4, this.y - h - 8);
    this.tipp.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /** Die drei Formen stehen nur in stil.css. Gelesen wird jede einmal. */
  private formWaehlen(): void {
    const k = this.flaeche.classList;
    const ueberKnopf = !!this.ueber?.matches('button, select, label');
    const name = ueberKnopf ? '' : k.contains('zielt') ? 'zielt' : k.contains('gegner') ? 'gegner' : '';
    if (!this.formen.has(name)) {
      // Über einem Knopf kann die Spielfläche noch eine andere Form haben, dann später lesen
      if (!name && (k.contains('zielt') || k.contains('gegner'))) return;
      const gelesen = zeigerform(getComputedStyle(this.flaeche).cursor);
      if (!gelesen) return;
      this.formen.set(name, gelesen);
    }
    const form = this.formen.get(name)!;
    if (form === this.form) return;
    this.form = form;
    this.bild.src = form.bild;
    this.zeichnen();
  }
}
