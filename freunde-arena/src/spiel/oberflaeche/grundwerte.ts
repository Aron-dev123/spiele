import type { Kampfwerte } from '../../daten/faehigkeiten';
import { angriffsdauer, laufTempo, staerke } from '../../regeln/kampf';
import type { Einheit } from '../../regeln/typen';
import { el } from './dom';
import { zeichen } from './symbole';

const komma = (n: number, stellen: number) => n.toFixed(stellen).replace('.', ',');
const ganz = (n: number) => String(Math.round(n));
const prozent = (n: number) => `${Math.round(n * 100)} %`;

interface Feld {
  bild: string;
  name: string;
  erklaerung: string;
  wert(w: Kampfwerte): number;
  /** Derselbe Wert mit allem, was im Kampf gerade wirkt. */
  jetzt?(e: Einheit): number;
  text(n: number): string;
}

const FELDER: readonly Feld[] = [
  { bild: 'wert-leben', name: 'Leben', erklaerung: 'So viel hältst du aus.', wert: (w) => w.leben, text: ganz },
  { bild: 'wert-angriff', name: 'Angriffsschaden', erklaerung: 'Schaden deiner normalen Angriffe.', wert: (w) => w.angriff, text: ganz },
  { bild: 'wert-macht', name: 'Fähigkeitsstärke', erklaerung: 'Macht viele Fähigkeiten stärker.', wert: (w) => w.macht, text: ganz },
  { bild: 'wert-angriffstempo', name: 'Angriffstempo', erklaerung: 'Angriffe in der Sekunde.', wert: (w) => w.angriffeProSekunde, jetzt: (e) => 1 / angriffsdauer(e), text: (n) => komma(n, 2) },
  { bild: 'wert-ruestung', name: 'Rüstung', erklaerung: 'Schützt gegen Angriffe. 100 halbiert den Schaden.', wert: (w) => w.ruestung, jetzt: (e) => e.werte.ruestung * (1 - staerke(e, 'zerlegt')), text: ganz },
  { bild: 'wert-widerstand', name: 'Magieresistenz', erklaerung: 'Schützt gegen Fähigkeiten und magischen Schaden. 100 halbiert den Schaden.', wert: (w) => w.widerstand, jetzt: (e) => e.werte.widerstand * (1 - staerke(e, 'zerlegt')), text: ganz },
  { bild: 'wert-eile', name: 'Fähigkeitstempo', erklaerung: 'Fähigkeiten sind schneller wieder bereit. 100 halbiert die Abklingzeit.', wert: (w) => w.eile * 100, text: ganz },
  { bild: 'wert-krit', name: 'Chance auf kritische Treffer', erklaerung: 'So oft trifft ein Angriff besonders hart. Ab 100 % jeder.', wert: (w) => w.krit, text: prozent },
  { bild: 'wert-durchschlag', name: 'Rüstungs- und Magiedurchdringung', erklaerung: 'So viel von Rüstung und Magieresistenz der Gegner zählt nicht.', wert: (w) => w.durchschlag, text: prozent },
  { bild: 'wert-lebensraub', name: 'Lebensraub', erklaerung: 'So viel vom Schaden kommt als Leben zurück.', wert: (w) => Math.max(w.lebensraub, w.sog), text: prozent },
  { bild: 'wert-zaehigkeit', name: 'Zähigkeit', erklaerung: 'Festhalten und Betäuben dauert um so viel kürzer.', wert: (w) => w.zaehigkeit, text: prozent },
  { bild: 'wert-tempo', name: 'Lauftempo', erklaerung: 'Meter in der Sekunde.', wert: (w) => w.tempo, jetzt: laufTempo, text: (n) => komma(n, 1) },
];

/** Die zwölf Grundwerte als kleine Tafel mit Zeichen und Zahl. Steht im Kampf neben der Leiste und im Shop unter der Figur. */
export class Grundwerte {
  readonly wurzel = el('dl', { class: 'grundwerte', ariaLabel: 'Deine Werte' });
  private readonly zahlen: HTMLElement[] = [];
  private readonly texte: string[] = [];

  constructor() {
    this.wurzel.append(...FELDER.map((f) => {
      const zahl = el('dd');
      const bild = el('dt', { ariaLabel: f.name });
      bild.innerHTML = zeichen(f.bild);
      this.zahlen.push(zahl);
      return el('div', { title: `${f.name}: ${f.erklaerung}` }, bild, zahl);
    }));
  }

  /** Mit `e` stehen auch Zustände darin: grün, was gerade erhöht ist, rot, was gerade fehlt. */
  zeigen(w: Kampfwerte, e?: Einheit): void {
    FELDER.forEach((f, i) => {
      const fest = f.wert(w);
      const n = (e && f.jetzt?.(e)) ?? fest;
      const text = f.text(n);
      const lage = n > fest * 1.005 ? 'hoch' : n < fest * 0.995 ? 'tief' : '';
      if (this.texte[i] === text + lage) return;
      this.texte[i] = text + lage;
      this.zahlen[i].textContent = text;
      this.zahlen[i].className = lage;
    });
  }
}

export interface Bilanz { kills: number; tode: number; vorlagen: number }

/** Kills, Tode und Vorlagen oben rechts. */
export class Bilanztafel {
  readonly wurzel = el('div', { class: 'bilanz' });
  private readonly zahlen = [el('b'), el('b'), el('b')];
  private readonly namen = [el('span'), el('span'), el('span')];
  private letzte = '';
  private kills = 0;

  constructor() {
    this.zahlen.forEach((z, i) => this.wurzel.append(el('div', {}, z, this.namen[i])));
  }

  zeigen(b: Bilanz | null): void {
    this.wurzel.hidden = !b;
    const jetzt = b ? [b.kills, b.tode, b.vorlagen].join() : '';
    if (!b || jetzt === this.letzte) return;
    this.letzte = jetzt;
    [b.kills, b.tode, b.vorlagen].forEach((n, i) => (this.zahlen[i].textContent = String(n)));
    [b.kills === 1 ? 'Kill' : 'Kills', b.tode === 1 ? 'Tod' : 'Tode', b.vorlagen === 1 ? 'Vorlage' : 'Vorlagen'].forEach((t, i) => (this.namen[i].textContent = t));
    if (b.kills > this.kills) this.zahlen[0].animate([{ scale: 2.2, color: '#ffd36a' }, { scale: 1 }], { duration: 500, easing: 'cubic-bezier(.2,.9,.3,1)' });
    this.kills = b.kills;
  }
}
