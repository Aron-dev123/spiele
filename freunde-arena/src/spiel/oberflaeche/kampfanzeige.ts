import type { GastDaten } from '../../daten/gaeste';
import { HOECHSTSTUFE, augmentNach } from '../../daten/augments';
import { championNach } from '../../daten/champions';
import { type Ausloesetaste, type Faehigkeit, ITEMTASTEN, KLASSEN, TASTEN } from '../../daten/faehigkeiten';
import { itemNach } from '../../daten/items';
import { kombostand, GESPERRT, assBereit, aufTaste, belebbar, bezahlbar, hat, lebt, machtPause, pulsdaten, punktestand, schild, sichtbarFuer, ueberredet, verstummt, wartezeit, wechselt, zurBrust } from '../../regeln/kampf';
import { RUCKSACK, aufgabenstand } from '../../regeln/match';
import type { Ablehnung, Einheit, Spielstand } from '../../regeln/typen';
import { type Einstellungen, zauberreihe } from '../einstellungen';
import { Kontrolluhr } from '../kampf/kontrolle';
import { pulsfarbe } from '../kampf/ueberkopf';
import { el } from './dom';
import { type AugmentDaten, type ItemDaten, wertzeilen } from '../../daten/ausruestung';
import { Grundwerte } from './grundwerte';
import { symbolMalen } from './symbole';
import { wirkungszeile } from './wirkungszeile';

export const zahl = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Ein Puls geht in den Regeln von 0 bis 100, angezeigt werden Schläge in der Minute. */
const RUHEPULS = 60;
const JE_PUNKT = 1.2;

/** Kurzbeschreibung für Tooltip und Auswahl. */
export function beschreibung(f: Faehigkeit, puls: boolean): string {
  const kosten = !f.kosten ? '' : puls ? `, Puls ${f.kosten > 0 ? '+' : '−'}${Math.round(Math.abs(f.kosten) * JE_PUNKT)}` : `, ${f.kosten} Mana`;
  return `${zahl(f.abklingzeit)} s Abklingzeit${kosten}`;
}

export function symbolbild(name: string, klasse: string): HTMLElement {
  const s = el('span', {});
  symbolMalen(s, name, klasse);
  return s;
}

/** Die Aufgabe eines Augments ist noch nicht geschafft. */
export const aufgabeOffen = (a: AugmentDaten & { stufe: number }): boolean => !!a.aufgabe && a.stufe === 1;
/** Kurzer Zählerstand einer Aufgabe: kleine Ziele als „3/5“, große in Prozent. */
const zaehlerstand = (n: number, ziel: number) => (ziel <= 20 ? `${n}/${ziel}` : `${Math.floor((n / ziel) * 100)} %`);
/** Was unten am Bild eines Augments steht: seine Stufe als Sterne, bei Aufgaben der Zählerstand. */
function stufenmarke(a: AugmentDaten & { stufe: number }, bisher: number): HTMLElement | false {
  if (aufgabeOffen(a)) return el('small', { class: 'marke zaehlt' }, zaehlerstand(bisher, a.aufgabe!.ziel));
  return a.stufe > 1 && el('small', { class: 'marke' }, a.aufgabe ? '✓' : '★'.repeat(a.stufe));
}
export const sterne = (stufe: number): HTMLElement =>
  el('span', { class: 'sterne', ariaLabel: `Stufe ${stufe} von ${HOECHSTSTUFE}`, title: `Stufe ${stufe} von ${HOECHSTSTUFE}` }, '★'.repeat(stufe), el('i', {}, '★'.repeat(HOECHSTSTUFE - stufe)));
/** Bild eines Augments mit seiner Stufe und der ganzen Erklärung beim Darüberfahren. `bisher` ist der Stand der Aufgabe. */
export function augmentbild(id: string, bisher = 0): HTMLElement {
  const a = augmentNach(id);
  const zeilen = [
    a.stufe > 1 && !a.aufgabe ? `${a.name}, Stufe ${a.stufe}` : a.name, ...wertzeilen(a.werte ?? {}), a.text,
    aufgabeOffen(a) ? `Aufgabe: ${a.aufgabe!.auftrag} Bisher ${bisher.toLocaleString('de-DE')} von ${a.aufgabe!.ziel.toLocaleString('de-DE')}.` : a.neu,
  ];
  return el('span', { class: `augmentbild ${a.seltenheit}`, title: zeilen.filter(Boolean).join('\n') }, symbolbild(a.symbol, a.seltenheit), stufenmarke(a, bisher));
}

const GRUND: Record<Ablehnung, string> = {
  abklingzeit: 'Noch nicht bereit', mana: 'Zu wenig Mana', verwurzelt: 'Du wirst festgehalten', ausgerastet: 'Du bist auf hundertachtzig',
  verwirrt: 'Du blickst gerade nicht durch', haendeVoll: 'Du hast die Hände voll', heimwaerts: 'Du musst nach Hause', betoert: 'Du läufst gerade jemandem hinterher', gesperrt: 'In dieser Runde nicht mehr', stumm: 'Im Stuhlkreis redet nur Julian',
};
/** Ultimate und Husch sind manchmal eine ganze Runde lang gesperrt. */
const GESPERRTTEXT: Partial<Record<Ausloesetaste, string>> = { r: 'Die Ultimate gibt es ab Runde 3', d: 'Husch ist erst in einer späteren Runde wieder da' };

/** Wie der Kampf gezeigt wird. */
export interface Ansicht {
  /** Nur zuschauen: keine eigene Leiste, keine Ansagen an dich. */
  zuschauen?: boolean;
  /** Im Match gibt es einen Rucksack und einen Endstand über mehrere Runden. */
  match?: boolean;
}

interface Knopf { art: string; f: Faehigkeit | null; wurzel: HTMLElement; bild: HTMLElement; tipp: HTMLElement; zahlen: HTMLElement; zeit: HTMLElement; schleier: HTMLElement; taste: HTMLElement; vorrat: HTMLElement; war: boolean }

/** Leiste unten mit Leben, Mana und Fähigkeiten, dazu die Teams oben und die große Meldung in der Mitte. */
export class Kampfanzeige {
  readonly wurzel = el('div', { class: 'kampfanzeige' });
  private readonly leiste = el('div', { class: 'leiste' });
  private readonly teams = el('div', { class: 'teams' });
  private readonly ansage = el('p', { class: 'ansage' });
  private readonly meldung = el('p', { class: 'meldung', role: 'status' });
  private readonly knoepfe = new Map<Ausloesetaste, Knopf>();
  private zuschauen = false;
  private readonly grundwerte = new Grundwerte();
  /** Wie viele Stapel ein Item oder Augment gerade hat. */
  private readonly stapel = new Map<string, HTMLElement>();
  /** Zähler der offenen Aufgaben in der Augmentzeile. */
  private readonly aufgaben = new Map<string, HTMLElement>();
  private readonly karten = new Map<number, { wurzel: HTMLElement; leben: HTMLElement }>();
  private readonly leben = el('i');
  private readonly schildbalken = el('i', { class: 'schild' });
  private readonly mana = el('i');
  private readonly lebenszahl = el('span');
  private readonly manazahl = el('span');
  /** Heller Schleier, solange du geblendet bist. */
  private readonly blendung = el('div', { class: 'blendung' });
  private readonly blitzlicht = el('div', { class: 'blitzlicht' });
  /** Roter Bildrand: kurz bei jedem spürbaren Treffer, dauerhaft bei wenig Leben. */
  private readonly schmerz = el('div', { class: 'schmerz' });
  private readonly knapp = el('div', { class: 'schmerz knapp' });
  /** Wer wen ausgeschaltet hat. */
  private readonly abschuss = el('div', { class: 'abschuss' });
  private abschussUhr = 0;
  private schmerzUhr = 0;
  private seiten = new Map<number, { champion: string; seite: string }>();
  /** Große Ansage mit ablaufendem Balken, wenn du selbst betäubt bist oder festgehalten wirst. */
  private readonly starre = el('div', { class: 'starre', hidden: true });
  private readonly starretext = el('b');
  private readonly starrezeit = el('time');
  private readonly starrerest = el('i');
  private readonly starreuhr = new Kontrolluhr();
  private readonly uhr = el('time');
  private readonly passivzahl = el('b');
  private readonly passivfeld = el('div', { class: 'faehigkeit passiv', tabIndex: 0 });
  /** Wird gerufen, wenn der Countdown springt oder eine Fähigkeit wieder bereit ist. */
  beiKlang: (was: 'zaehlen' | 'bereit') => void = () => {};
  /** Wer heute zu Gast ist, seine Regel und was er gerade ruft. */
  private readonly gast = el('div', { class: 'gastmeldung' });
  private gastUhr = 0;
  private meldungUhr = 0;
  private ansageText = '';

  constructor(private readonly portraets: Map<string, string>) {
    this.starre.append(this.starretext, this.starrezeit, el('span', {}, this.starrerest));
    this.wurzel.append(this.blitzlicht, this.blendung, this.knapp, this.schmerz, this.abschuss, this.starre, this.teams, this.ansage, this.meldung, this.gast, this.leiste);
  }

  /** `ich`: Id der eigenen Figur, beim Zuschauen die Figur, der die Kamera folgt. */
  aufbauen(stand: Spielstand, ich: number, einstellungen: Einstellungen, ansicht: Ansicht = {}): void {
    const e = stand.einheiten.find((u) => u.id === ich)!;
    this.zuschauen = !!ansicht.zuschauen;
    this.ansageText = '';
    this.ansage.textContent = '';
    this.leiste.hidden = this.blendung.hidden = this.zuschauen;
    const c = championNach(e.champion);
    const { kampf } = c;
    const puls = pulsdaten(e);
    this.knoepfe.clear();
    this.stapel.clear();
    this.aufgaben.clear();
    const stapelzahl = (t: ItemDaten | AugmentDaten) => {
      if (!t.stapel) return false;
      const s = el('small', { class: 'stapel', hidden: true });
      this.stapel.set(t.id, s);
      return s;
    };
    this.passivfeld.replaceChildren(symbolbild(kampf.passive.symbol, kampf.klasse), this.passivzahl,
      el('div', { class: 'tipp' }, el('strong', {}, kampf.passive.name), el('em', {}, 'Wirkt von selbst'), el('span', {}, kampf.passive.text)));
    const knopf = (t: Ausloesetaste, art: string, klasse: string) => {
      const k: Knopf = {
        art, f: null, bild: el('span', { class: 'symbol' }), tipp: el('div', { class: 'tipp' }), zahlen: el('i', {}),
        wurzel: el('div', { class: `faehigkeit ${klasse}`, tabIndex: 0 }), zeit: el('b'), schleier: el('u'), taste: el('kbd', {}, einstellungen.tasten[t]), vorrat: el('small', { hidden: true }), war: true,
      };
      k.wurzel.append(k.bild, k.schleier, k.zeit, k.vorrat, k.taste, k.tipp);
      this.knoepfe.set(t, k);
      return k.wurzel;
    };
    const reihe = TASTEN.map((t) => knopf(t, kampf.klasse, t === 'r' ? 'ultimate' : ''));
    const zauber = zauberreihe(einstellungen).map((t) => knopf(t, 'zauber', 'zauber'));
    // Items ohne Taste wirken von selbst und erklären sich nur
    const faecher = ITEMTASTEN.map((t, i) => {
      if (!e.items[i]) return el('div', { class: 'faehigkeit fach leer' });
      const d = itemNach(e.items[i]);
      if (aufTaste(e, t)) return knopf(t, d.gruppe, 'fach');
      return el('div', { class: 'faehigkeit fach', tabIndex: 0 }, symbolbild(d.symbol, d.gruppe), stapelzahl(d),
        el('div', { class: 'tipp' }, el('strong', {}, d.name), el('em', {}, wertzeilen(d.werte ?? {}).join(', ')), el('span', {}, d.text)));
    });
    const augments = e.augments.map((id) => {
      const a = augmentNach(id);
      const marke = stufenmarke(a, 0);
      if (marke && aufgabeOffen(a)) this.aufgaben.set(id, marke);
      return el('div', { class: 'faehigkeit augment', tabIndex: 0 }, symbolbild(a.symbol, a.seltenheit), stapelzahl(a), marke,
        el('div', { class: 'tipp' }, el('strong', {}, a.stufe > 1 && !a.aufgabe ? `${a.name}, Stufe ${a.stufe}` : a.name), el('em', {}, wertzeilen(a.werte ?? {}).join(', ')), el('span', {}, a.text),
          aufgabeOffen(a) ? el('span', { class: 'neu' }, `Aufgabe: ${a.aufgabe!.auftrag}`) : a.neu && el('span', { class: 'neu' }, a.neu)));
    });
    this.leiste.replaceChildren(...[
      this.grundwerte.wurzel,
      el('div', { class: 'ich' }, el('img', { src: this.portraets.get(c.id)!, alt: '', draggable: false }), el('strong', {}, c.name)),
      el('div', { class: 'mitte' },
        el('div', { class: 'reihe' }, this.passivfeld, ...reihe, el('div', { class: 'zauberpaar' }, ...zauber)),
        el('div', { class: 'balken-gross leben' }, this.leben, this.schildbalken, this.lebenszahl),
        ...(e.werte.mana ? [el('div', { class: `balken-gross mana${puls ? ' puls' : ''}` }, this.mana,
          puls && el('s', { style: `left: ${(puls.ab / e.werte.mana) * 100}%` }), this.manazahl)] : [])),
      ansicht.match && el('div', { class: 'gepaeck' }, el('div', { class: 'faecher' }, ...faecher.slice(0, RUCKSACK)), augments.length > 0 && el('div', { class: 'augmentzeile' }, ...augments)),
    ].filter((x) => !!x));
    this.mana.style.background = '';

    this.karten.clear();
    const seite = (u: Einheit) => (u.id === ich ? 'ich' : u.team === e.team ? 'partner' : 'feind');
    this.seiten = new Map(stand.einheiten.map((u) => [u.id, { champion: u.champion, seite: seite(u) }]));
    this.abschuss.classList.remove('offen');
    this.knapp.classList.remove('offen');
    const karte = (u: Einheit) => {
      const leben = el('i');
      const w = el('div', { class: `karte ${seite(u)}` },
        el('img', { src: this.portraets.get(u.champion)!, alt: championNach(u.champion).name, draggable: false }), el('div', {}, leben));
      this.karten.set(u.id, { wurzel: w, leben });
      return w;
    };
    this.teams.replaceChildren(
      el('div', {}, ...stand.einheiten.filter((u) => u.team === e.team).map(karte)), this.uhr,
      el('div', {}, ...stand.einheiten.filter((u) => u.team !== e.team).map(karte)));
    this.meldung.classList.remove('offen');
    this.gast.classList.remove('offen');
  }

  /** Ohne `spruch` steht die Regel da, sonst das, was der Gaststar gerade ruft. */
  gastZeigen(g: GastDaten, spruch: string | null, sekunden: number): void {
    this.gast.replaceChildren(el('img', { src: this.portraets.get(g.id)!, alt: '', draggable: false }),
      el('div', {}, el('strong', {}, g.name), spruch ? el('q', {}, spruch) : el('span', {}, g.regel)));
    this.gast.classList.toggle('gut', !g.auftritt || g.auftritt.ort === 'alle' || g.auftritt.gut);
    this.gast.classList.add('offen');
    window.clearTimeout(this.gastUhr);
    this.gastUhr = window.setTimeout(() => this.gast.classList.remove('offen'), sekunden * 1000);
  }

  /** Du wurdest getroffen: Der Bildrand wird kurz rot, je nach Wucht von 0 bis 1. */
  getroffen(kraft: number): void {
    // Höchstens dreimal in der Sekunde, sonst flackert der Rand bei schnellen Gegnern
    const jetzt = performance.now();
    if (jetzt - this.schmerzUhr < 340) return;
    this.schmerzUhr = jetzt;
    this.schmerz.animate([{ opacity: 0.2 + 0.5 * kraft }, { opacity: 0 }], { duration: 320 + 200 * kraft, easing: 'ease-out' });
  }

  /** Der Knopf wird kurz eingedrückt und leuchtet auf, sobald die Fähigkeit wirklich losgeht. */
  ausgeloest(taste: Ausloesetaste): void {
    this.knoepfe.get(taste)?.wurzel.animate([
      { scale: 0.84, filter: 'brightness(2)' }, { scale: 1.09, filter: 'brightness(1.35)', offset: 0.45 }, { scale: 1, filter: 'none' },
    ], { duration: 250, easing: 'ease-out' });
  }

  /** Zeile oben in der Mitte: Wer hat wen ausgeschaltet? */
  erledigt(taeter: number, opfer: number, doppelt: boolean): void {
    const [t, o] = [this.seiten.get(taeter), this.seiten.get(opfer)];
    if (!t || !o) return;
    const bild = (s: { champion: string; seite: string }) => el('img', { class: s.seite, src: this.portraets.get(s.champion)!, alt: championNach(s.champion).name, draggable: false });
    const text = doppelt ? 'Doppelkill!' : t.seite === 'ich' ? 'Erledigt!' : o.seite === 'ich' ? 'Erwischt!' : `${championNach(o.champion).name} liegt`;
    this.abschuss.replaceChildren(bild(t), el('b', {}, text), bild(o));
    this.abschuss.className = `abschuss offen ${t.seite}`;
    this.abschuss.animate([{ scale: 1.5, opacity: 0 }, { scale: 0.96, opacity: 1, offset: 0.6 }, { scale: 1, opacity: 1 }], { duration: 260, easing: 'ease-out' });
    window.clearTimeout(this.abschussUhr);
    this.abschussUhr = window.setTimeout(() => this.abschuss.classList.remove('offen'), 2300);
  }

  /** Ein einzelnes Blitzlicht über dem ganzen Bild. */
  blitzen(): void {
    this.blitzlicht.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
  }

  /** Färbt den Bildrand, solange die eigene Figur im Ring steht. */
  draussen(an: boolean): void {
    this.wurzel.classList.toggle('draussen', an);
  }

  tastenAuffrischen(einstellungen: Einstellungen): void {
    for (const [t, k] of this.knoepfe) k.taste.textContent = einstellungen.tasten[t];
    // Getauschte Zauber wechseln als ganzer Knopf den Platz, samt Abklingzeit und Erklärung
    const [links, rechts] = zauberreihe(einstellungen).map((t) => this.knoepfe.get(t)?.wurzel);
    if (links && rechts && links.nextSibling !== rechts) rechts.before(links);
  }

  abgelehnt(taste: Ausloesetaste, grund: Ablehnung): void {
    const k = this.knoepfe.get(taste);
    k?.wurzel.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 });
    const zu = grund === 'gesperrt' ? GESPERRTTEXT[taste] : undefined;
    this.melden(zu ?? GRUND[grund], zu ? 2 : 0.9);
  }

  /** Kurzer Text über der Leiste. */
  melden(text: string, sekunden: number): void {
    this.meldung.textContent = text;
    this.meldung.classList.add('offen');
    window.clearTimeout(this.meldungUhr);
    this.meldungUhr = window.setTimeout(() => this.meldung.classList.remove('offen'), sekunden * 1000);
  }

  private ansagen(text: string, art = ''): void {
    if (text === this.ansageText) return;
    this.ansageText = text;
    if (/^\d+$/.test(text)) this.beiKlang('zaehlen');
    this.ansage.textContent = text;
    this.ansage.className = `ansage ${art}`;
    if (text) this.ansage.animate([{ scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }

  aktualisieren(stand: Spielstand, ich: number, zielt: Ausloesetaste | null): void {
    const e = stand.einheiten.find((u) => u.id === ich)!;
    const { kampf, takt } = stand;
    if (!this.zuschauen) this.leisteAuffrischen(stand, e, zielt);
    for (const u of stand.einheiten) {
      const k = this.karten.get(u.id)!;
      // Im Nebel bleibt der Balken eines Gegners beim zuletzt gesehenen Stand. Fallen und Aufstehen erfährt man immer
      if (this.zuschauen || !lebt(u) || k.wurzel.classList.contains('liegt') || sichtbarFuer(stand, e.team, u)) {
        k.leben.style.transform = `scaleX(${u.leben / u.werte.leben})`;
      }
      k.wurzel.classList.toggle('liegt', !lebt(u));
    }
    const sek = Math.max(0, Math.floor((takt - kampf.beginn) / 60));
    this.uhr.textContent = kampf.phase === 'vorbereitung' ? '0:00' : `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;

    const partner = stand.einheiten.find((u) => u.team === e.team && u.id !== ich);
    if (kampf.phase === 'vorbereitung') this.ansagen(String(Math.ceil((kampf.beginn - takt) / 60)), 'zahl');
    else if (kampf.phase === 'vorbei') {
      if (this.zuschauen) this.ansagen('');
      else this.ansagen(kampf.sieger === e.team ? 'Sieg' : 'Niederlage', kampf.sieger === e.team ? 'sieg' : 'niederlage');
    } else if (takt - kampf.beginn < 50) this.ansagen('Kampf!', 'zahl');
    else if (this.zuschauen) this.ansagen('');
    else if (!lebt(e)) {
      this.ansagen(belebbar(e) ? 'Du liegst am Boden. Dein Partner kann dich einmal wiederbeleben.' : 'Du bist für diese Runde ausgeschieden.', 'klein');
    } else if (partner && !lebt(partner)) {
      this.ansagen(belebbar(partner)
        ? 'Dein Partner liegt am Boden. Bleib drei Sekunden in seinem Kreis, um ihn wiederzubeleben.'
        : 'Dein Partner ist für diese Runde ausgeschieden.', 'klein');
    } else this.ansagen('');
  }

  private leisteAuffrischen(stand: Spielstand, e: Einheit, zielt: Ausloesetaste | null): void {
    const { kampf, takt } = stand;
    this.grundwerte.zeigen(e.werte, e);
    for (const [id, s] of this.stapel) {
      const n = e.stapel[id]?.n ?? 0;
      if (s.textContent === String(n)) continue;
      s.textContent = String(n);
      s.hidden = !n;
    }
    for (const [id, s] of this.aufgaben) {
      const a = augmentNach(id);
      const text = zaehlerstand(aufgabenstand(a, e.stapel[id]?.n ?? 0, e.statistik), a.aufgabe!.ziel);
      if (s.textContent !== text) s.textContent = text;
    }
    const voll = Math.max(e.werte.leben, e.leben + schild(e));
    this.leben.style.transform = `scaleX(${e.leben / voll})`;
    this.knapp.classList.toggle('offen', lebt(e) && kampf.phase === 'laeuft' && e.leben / e.werte.leben < 0.28);
    this.schildbalken.style.transform = `translateX(${(e.leben / voll) * 100}%) scaleX(${schild(e) / voll})`;
    this.lebenszahl.textContent = `${Math.ceil(e.leben)} / ${e.werte.leben}`;
    if (e.werte.mana) {
      this.mana.style.transform = `scaleX(${e.mana / e.werte.mana})`;
      this.manazahl.textContent = `${Math.floor(e.mana)} / ${e.werte.mana}`;
    }
    const puls = pulsdaten(e);
    const wild = hat(e, 'ausgerastet');
    if (puls) {
      this.mana.style.background = pulsfarbe(e);
      this.manazahl.textContent = wild ? 'Auf hundertachtzig!' : `Puls ${Math.floor(RUHEPULS + e.mana * JE_PUNKT)}`;
      this.passivfeld.classList.toggle('heiss', wild || e.mana >= puls.ab);
    }
    const blind = e.zustaende.find((z) => z.art === 'geblendet');
    const neu = this.starreuhr.ablesen(e, takt);
    const starr = !this.zuschauen && lebt(e) && !!this.starreuhr.art;
    this.starre.hidden = !starr;
    if (starr) {
      this.starrezeit.textContent = zahl(Math.max(0.1, this.starreuhr.sekunden));
      this.starrerest.style.transform = `scaleX(${this.starreuhr.anteil.toFixed(3)})`;
      if (neu) {
        this.starretext.textContent = this.starreuhr.text;
        this.starre.classList.toggle('ganz', this.starreuhr.ganz);
        this.starre.animate([{ scale: 1.5, opacity: 0.2 }, { scale: 1, opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1)' });
      }
    }
    this.blendung.style.opacity = blind ? String(Math.min(1, (blind.bis - takt) / 60)) : '0';
    const { kampf: daten } = championNach(e.champion);
    const p = daten.passive;
    const dabei = ueberredet(stand, e);
    const ass = assBereit(e);
    const wartet = p.art === 'beiKontrolle' || p.art === 'ruhe' || dabei ? Math.max(0, e.passiv.bis - takt) / 60 : 0;
    // Der höchste Stand gegen einen der Gegner. Bei „40“ ist der nächste Ball das Ass
    const punkte = p.art === 'ballwechsel' ? Math.max(0, ...stand.einheiten.map((g) => punktestand(stand, e, g))) : 0;
    const kombo = p.art === 'kombo' ? kombostand(stand, e) : 0;
    const seite = p.art === 'extreme' && takt < e.passiv.bis ? e.passiv.zaehler : 0;
    this.passivzahl.textContent = wartet ? String(Math.ceil(wartet))
      : p.art === 'zurBrust' ? (zurBrust(stand, e) ? '1:1' : '')
      : p.art === 'ballwechsel' ? (punkte ? p.punkte[punkte - 1] : '')
      : p.art === 'laufen' ? (e.passiv.zaehler >= p.meter ? '' : `${Math.floor(e.passiv.zaehler)} m`)
      : p.art === 'kombo' ? (kombo ? `${kombo}×` : '')
      : p.art === 'extreme' ? (seite ? p.seiten[seite - 1] : '')
      : p.art === 'stempel' ? String(e.stempel.length || '')
      : p.art === 'gezinkt' ? (assBereit(e) ? 'Ass' : String(e.passiv.zaehler || ''))
      : p.art === 'jederNte' || p.art === 'mitfilmen' || p.art === 'gehilfe' || (p.art === 'stapeln' && takt < e.passiv.bis) ? String(e.passiv.zaehler || '') : '';
    this.passivfeld.classList.toggle('wort', p.art === 'extreme');
    this.passivfeld.classList.toggle('aktiv', (dabei || kombo > 1 || seite > 0 || ass || machtPause(stand, e) || !!zurBrust(stand, e) || (p.art === 'laufen' && e.passiv.zaehler >= p.meter) || (p.art === 'gehilfe' && e.passiv.zaehler > 0) || (p.art === 'ballwechsel' && punkte === p.punkte.length - 1) || (p.art === 'stempel' && e.stempel.length >= p.hoechstens)) && kampf.phase === 'laeuft');
    for (const [t, k] of this.knoepfe) {
      const f = aufTaste(e, t)!;
      if (f !== k.f) {
        // Verwandlung: anderes Symbol, anderer Text
        if (k.f) k.wurzel.animate([{ rotate: 'y 90deg', filter: 'brightness(2.4)' }, { rotate: 'y 0deg', filter: 'none' }], { duration: 260, easing: 'ease-out' });
        k.f = f;
        symbolMalen(k.bild, f.symbol, k.art);
        const item = (ITEMTASTEN as readonly string[]).includes(t) ? itemNach(e.items[Number(t) - 1]) : null;
        const werte = item ? wertzeilen(item.werte ?? {}).join(', ') : '';
        k.tipp.replaceChildren(el('strong', {}, f.name), el('em', {}, werte && `${werte}. `, beschreibung(f, !!puls)), k.zahlen, el('span', {}, item ? item.text : f.text));
      }
      if ((TASTEN as readonly string[]).includes(t)) {
        // Rechnet mit den Werten von jetzt, also mit Items, Augments und Stufe
        const zeile = wirkungszeile(f, { ...e.werte, stufe: e.stufe });
        if (k.zahlen.textContent !== zeile) k.zahlen.textContent = zeile;
      }
      const zu = e.bereitAb[t] >= GESPERRT;
      const rest = zu ? 1e6 : Math.max(0, (e.bereitAb[t] - takt) / 60);
      const bereit = rest === 0;
      k.wurzel.classList.toggle('zu', zu);
      k.zeit.textContent = bereit || zu ? '' : rest < 1 ? zahl(Math.ceil(rest * 10) / 10) : String(Math.ceil(rest));
      k.schleier.style.setProperty('--rest', `${Math.min(1, rest / wartezeit(e, t, f)) * 360}deg`);
      k.wurzel.classList.toggle('wartet', !bereit);
      k.wurzel.classList.toggle('mana-fehlt', bereit && !bezahlbar(e, f));
      // Diese Fähigkeit bringt den Puls auf hundertachtzig
      k.wurzel.classList.toggle('heiss', !!puls && bereit && !wild && !hat(e, 'verwandelt') && f.kosten > 0 && e.mana + f.kosten >= e.werte.mana);
      k.wurzel.classList.toggle('gesperrt', !lebt(e) || wild || hat(e, 'betaeubt') || hat(e, 'verwirrt') || hat(e, 'heimwaerts') || hat(e, 'betoert') || hat(e, 'getragen') || !!e.traegt || hat(e, 'huetchen') || verstummt(e, t));
      k.wurzel.classList.toggle('zielt', zielt === t);
      // Überredet oder gezinkt: Welche Fähigkeit er jetzt auch nimmt, sie wirkt stärker. Bei Heiko nur die von der anderen Seite
      k.wurzel.classList.toggle('bereit', (dabei || ass || wechselt(stand, e, t)) && bereit && (TASTEN as readonly string[]).includes(t));
      if (f.bausteine.some((b) => b.art === 'abschluss')) {
        k.vorrat.className = 'kasse';
        k.vorrat.hidden = !e.abschluss;
        if (e.abschluss) k.vorrat.textContent = Math.round(e.abschluss.summe).toLocaleString('de-DE');
      }
      if (bereit && !k.war) {
        k.wurzel.animate([{ filter: 'brightness(2.4)' }, { filter: 'none' }], { duration: 420 });
        if (lebt(e) && kampf.phase === 'laeuft') this.beiKlang('bereit');
      }
      k.war = bereit;
      const trumpf = f.bausteine.find((b) => b.art === 'geschoss' && b.trumpf);
      if (trumpf?.art === 'geschoss') {
        const dran = (e.trumpf + 1) % trumpf.trumpf!.n === 0;
        if (dran && k.vorrat.hidden) k.vorrat.animate([{ scale: 2 }, { scale: 1 }], { duration: 260 });
        k.vorrat.hidden = !dran;
        k.vorrat.className = 'herz';
        k.vorrat.textContent = '♥';
      }
      if (f.verbrauchtVorrat && k.vorrat.textContent !== String(e.vorrat)) {
        k.vorrat.hidden = !e.vorrat;
        k.vorrat.textContent = String(e.vorrat);
        if (e.vorrat) k.vorrat.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 200 });
      }
    }
  }
}

/** Ergebnis nach dem Kampf. */
export function ergebnis(stand: Spielstand, ich: number, portraets: Map<string, string>, knoepfe: HTMLElement[]): HTMLElement {
  const e = stand.einheiten.find((u) => u.id === ich)!;
  const sieg = stand.kampf.sieger === e.team;
  const reihen = [...stand.einheiten].sort((a, b) => Number(b.team === e.team) - Number(a.team === e.team) || a.id - b.id);
  const hoechster = Math.max(1, ...stand.einheiten.map((u) => u.statistik.schaden));
  return el('div', { class: 'fenster ergebnis', role: 'dialog', ariaLabel: 'Ergebnis' },
    el('h2', { class: sieg ? 'sieg' : 'niederlage' }, sieg ? 'Sieg' : 'Niederlage'),
    el('table', {},
      el('thead', {}, el('tr', {}, ...['', 'Schaden', 'Erlitten', 'Geheilt', 'Kills'].map((t) => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, ...reihen.map((u) => {
        const c = championNach(u.champion);
        return el('tr', { class: u.id === ich ? 'ich' : u.team === e.team ? 'partner' : 'feind' },
          el('th', { scope: 'row' }, el('img', { src: portraets.get(c.id)!, alt: '' }), el('span', {}, c.name, el('small', {}, KLASSEN[c.kampf.klasse]))),
          el('td', {}, el('span', { class: 'anteil', style: `--a: ${(u.statistik.schaden / hoechster) * 100}%` }, String(Math.round(u.statistik.schaden)))),
          el('td', {}, String(Math.round(u.statistik.erlitten))),
          el('td', {}, String(Math.round(u.statistik.heilung))),
          el('td', {}, String(u.statistik.kills)));
      }))),
    el('div', { class: 'knoepfe' }, ...knoepfe));
}
