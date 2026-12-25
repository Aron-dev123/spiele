import { CHAMPIONS, championNach } from '../../daten/champions';
import type { Spielstand, Uebungsschalter } from '../../regeln/typen';
import { type Einfuehrung, UEBUNGSRUNDEN, type Uebungswahl } from '../uebung';
import { el } from './dom';
import { zahl } from './kampfanzeige';

export interface UebungsZiele {
  /** Gegner, Partner, Runde oder Items geändert: neu aufstellen. */
  aufstellen(wahl: Uebungswahl): void;
  schalter(was: Uebungsschalter, an: boolean): void;
  partnerUmwerfen(): void;
  /** Einführung: diesen Schritt auslassen. */
  ueberspringen(): void;
  zurAuswahl(): void;
}

/** So lange ohne Treffer, dann beginnt die Schadensmessung von vorn. */
const MESSPAUSE = 4;

/** Tafel links im Übungsmodus: Gegner, Partner, Stärke, Schalter und der gemessene Schaden. Während der Einführung steht oben der nächste Schritt. */
export class Uebungstafel {
  readonly wurzel = el('div', { class: 'uebung' });
  private readonly tafel = el('div', { class: 'uebungstafel' });
  private readonly lehrer = el('div', { class: 'lehrer', role: 'status' });
  private readonly schaden = el('output', { class: 'messung' });
  private wahl: Uebungswahl | null = null;
  private lehrstand = '';
  private readonly messung = { ab: 0, bis: 0, summe: 0, vorher: 0 };

  constructor(private readonly ziele: UebungsZiele) {
    this.wurzel.append(this.tafel, this.lehrer);
  }

  /** Schalter bleiben beim neuen Aufstellen, wie sie sind. */
  aufbauen(ich: string, wahl: Uebungswahl, an: Record<Uebungsschalter, boolean>): void {
    this.wahl = wahl;
    Object.assign(this.messung, { ab: 0, bis: 0, summe: 0, vorher: 0 });
    this.schaden.textContent = 'Triff eine Puppe, dann steht hier dein Schaden.';
    const besetzt = [ich, wahl.partner, ...wahl.gegner];
    const neu = (teil: Partial<Uebungswahl>) => this.ziele.aufstellen({ ...this.wahl!, ...teil });
    // Nach der Auswahl den Fokus abgeben, sonst blättern Q, W und E im Auswahlfeld
    const feld = (text: string, jetzt: string, moeglich: [string, string][], setzen: (w: string) => void) => {
      const s = el('select', { ariaLabel: text }, ...moeglich.map(([w, t]) => el('option', { value: w }, t)));
      s.value = jetzt;
      s.onchange = () => {
        s.blur();
        setzen(s.value);
      };
      return el('label', {}, el('span', {}, text), s);
    };
    const freie = (jetzt: string): [string, string][] => CHAMPIONS.filter((c) => c.id === jetzt || !besetzt.includes(c.id)).map((c) => [c.id, c.name]);
    const schalter = (text: string, an: boolean, setzen: (an: boolean) => void) => {
      const k = el('input', { type: 'checkbox', checked: an });
      k.onchange = () => {
        k.blur();
        setzen(k.checked);
      };
      return el('label', {}, el('span', {}, text), k);
    };
    const knopf = (text: string, tun: () => void, aus = false) => {
      const k = el('button', { type: 'button', class: 'neben', disabled: aus }, text);
      k.onclick = () => {
        k.blur();
        tun();
      };
      return k;
    };
    this.tafel.replaceChildren(
      el('h3', {}, `${championNach(ich).name} übt`),
      feld('Gegner', wahl.gegner[0], freie(wahl.gegner[0]), (w) => neu({ gegner: [w, wahl.gegner[1]] })),
      feld('Gegner', wahl.gegner[1], freie(wahl.gegner[1]), (w) => neu({ gegner: [wahl.gegner[0], w] })),
      feld('Partner', wahl.partner, [['', 'Keiner'], ...freie(wahl.partner)], (w) => neu({ partner: w })),
      feld('Stärke wie in', String(wahl.runde), UEBUNGSRUNDEN.map((r) => [String(r), `Runde ${r}`]), (w) => neu({ runde: Number(w) })),
      schalter('Mit empfohlenen Items', wahl.items, (items) => neu({ items })),
      schalter('Ohne Abklingzeiten', an.ohneWarten, (x) => this.ziele.schalter('ohneWarten', x)),
      schalter('Gegner wehren sich', an.wehren, (x) => this.ziele.schalter('wehren', x)),
      this.schaden,
      el('div', { class: 'reihe' }, knopf('Neu aufstellen', () => neu({})), knopf('Partner umwerfen', () => this.ziele.partnerUmwerfen(), !wahl.partner)));
  }

  /** Schaden seit dem ersten Treffer, und wie viel das je Sekunde ist. */
  messen(stand: Spielstand, ich: number): void {
    const summe = stand.einheiten.find((e) => e.id === ich)!.statistik.schaden;
    const m = this.messung;
    if (summe === m.vorher) return;
    if (!m.ab || stand.takt - m.bis > MESSPAUSE * 60) Object.assign(m, { ab: stand.takt, summe: 0 });
    m.summe += summe - m.vorher;
    m.vorher = summe;
    m.bis = stand.takt;
    const sekunden = Math.max(1, (m.bis - m.ab) / 60);
    this.schaden.replaceChildren(el('b', {}, String(Math.round(m.summe))), ` Schaden in ${zahl(sekunden)} s, je Sekunde `, el('b', {}, String(Math.round(m.summe / sekunden))));
  }

  /** Zeigt den laufenden Schritt der Einführung, ohne Einführung nichts. */
  lehren(e: Einfuehrung | null): void {
    const jetzt = e ? [e.nr, e.erledigt, e.schritt.text, e.schritt.aufgaben].join() : '';
    if (jetzt === this.lehrstand) return;
    this.lehrstand = jetzt;
    this.wurzel.classList.toggle('einfuehrung', !!e);
    if (!e) {
      this.lehrer.replaceChildren();
      return;
    }
    const { titel, text, aufgaben } = e.schritt;
    const weiter = el('button', { type: 'button', class: 'neben' }, 'Überspringen');
    weiter.onclick = () => {
      weiter.blur();
      this.ziele.ueberspringen();
    };
    this.lehrer.replaceChildren(
      el('header', {}, el('h3', {}, titel), el('span', {}, `${e.nr + 1} von ${e.anzahl}`)),
      el('p', {}, text),
      el('ul', {}, ...aufgaben.map((a, i) => el('li', { class: e.erledigt[i] ? 'erledigt' : '' }, a))),
      weiter);
  }
}

/** Letzte Seite der Einführung: was man über ein ganzes Match wissen muss. */
export function matcherklaerung(knoepfe: HTMLElement[]): HTMLElement {
  const punkt = (titel: string, text: string) => el('div', {}, el('dt', {}, titel), el('dd', {}, text));
  return el('div', { class: 'fenster erklaert', role: 'dialog', ariaLabel: 'So läuft ein Match' },
    el('h2', {}, 'So läuft ein Match'),
    el('dl', {},
      punkt('Vier Teams', 'Je zwei Champions spielen zusammen. In jeder Runde treffen zwei Teams aufeinander. Wer verliert, büßt Teamleben ein, in späteren Runden immer mehr. Das letzte Team mit Teamleben gewinnt.'),
      punkt('Einkaufen', 'Vor jedem Kampf gibt es Zeit für Items. Gold bekommst du in bestimmten Runden und für den ersten Kill deines Teams. In einigen Runden wählst du dazu ein Augment, das ist eine Verstärkung für den Rest des Matchs. Ab Runde 5 lassen sich Augments auch verbessern.'),
      punkt('Der Ring', 'Nach einer Weile wird es eng. Wer außerhalb des Rings steht, verliert Leben.'),
      punkt('Pflanzen und Portale', 'Schlag dreimal auf einen Brezelstrauch, das heilt und verkürzt Abklingzeiten. Knallerbsen schleudern alle weg, die danebenstehen. Durch ein Portal kommst du auf die andere Seite der Karte.'),
      punkt('Nebel und Gebüsch', 'Du siehst nur, was du oder dein Partner gerade sehen könnt. Mauern und Felsen verdecken die Sicht, der Rest der Karte liegt im Dunkeln. Wer im Gebüsch steht, ist von draußen nicht zu sehen.')),
    el('div', { class: 'knoepfe' }, ...knoepfe));
}
