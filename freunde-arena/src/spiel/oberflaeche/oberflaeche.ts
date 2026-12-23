import { CHAMPIONS, championNach } from '../../daten/champions';
import { KLASSEN, TASTEN } from '../../daten/faehigkeiten';
import type { Spielstand } from '../../regeln/typen';
import {
  AKTIONEN, AUSLOESEN, type Aktion, type Ausloesen, type Einstellungen, GRAFIKSTUFEN, type Grafikstufe, STANDARD, einstellungenSpeichern,
  tasteBelegen, tastenname,
} from '../einstellungen';
import { el } from './dom';
import { Kampfanzeige, beschreibung, ergebnis, symbolbild } from './kampfanzeige';

export interface OberflaechenZiele {
  championWaehlen(id: string): void;
  starten(): void;
  weiterspielen(): void;
  zurAuswahl(): void;
  einstellungGeaendert(): void;
}

const FARBE = (farbton: number) => `hsl(${farbton} 62% 58%)`;

/** Menü, Anzeige im Spiel, Pause und Einstellungen. Enthält keine Spielregeln. */
export class Oberflaeche {
  private readonly menue: HTMLElement;
  private readonly anzeige: HTMLElement;
  private readonly fenster: HTMLElement;
  private readonly name = el('h2');
  private readonly bildrate = el('output', { class: 'bildrate' });
  private readonly hinweis = el('p', { class: 'hinweis' });
  private readonly kacheln = new Map<string, HTMLButtonElement>();
  readonly kampf: Kampfanzeige;
  private readonly klasse = el('p', { class: 'marke' });
  private readonly faehigkeiten = el('div', { class: 'faehigkeiten' });
  private readonly erklaerung = el('div', { class: 'erklaerung' });
  private readonly hilfe = el('dl', { class: 'hilfe' });
  private belegt: { aktion: Aktion; knopf: HTMLButtonElement } | null = null;
  private pause = false;
  private hinweisUhr = 0;

  constructor(
    wurzel: HTMLElement,
    private readonly einstellungen: Einstellungen,
    private readonly portraets: Map<string, string>,
    private readonly ziele: OberflaechenZiele,
    ueberkopf: HTMLElement,
  ) {
    this.kampf = new Kampfanzeige(portraets);
    const riege = el('nav', { class: 'riege', ariaLabel: 'Champion wählen' });
    for (const c of CHAMPIONS) {
      const k = el('button', { type: 'button', style: `--ton: ${FARBE(c.figur.farbton)}`, onclick: () => ziele.championWaehlen(c.id) },
        el('img', { src: portraets.get(c.id)!, alt: '', width: 240, height: 288, draggable: false }),
        el('span', {}, c.name));
      this.kacheln.set(c.id, k);
      riege.append(k);
    }
    this.menue = el('section', { class: 'menue' },
      el('header', {}, el('h1', {}, 'Freunde-Arena')),
      el('div', { class: 'vorstellung' },
        this.name,
        this.klasse, this.faehigkeiten, this.erklaerung,
        el('div', { class: 'knoepfe' },
          el('button', { type: 'button', class: 'haupt', onclick: () => ziele.starten() }, 'Kampf starten'),
          el('button', { type: 'button', class: 'neben', onclick: () => this.einstellungenZeigen(false) }, 'Einstellungen'))),
      riege);

    this.anzeige = el('section', { class: 'anzeige' },
      ueberkopf, this.kampf.wurzel, this.hilfe, this.bildrate, this.hinweis,
      el('button', { type: 'button', class: 'neben menueknopf', onclick: () => this.einstellungenZeigen(true) }, 'Menü ', el('kbd', {}, 'Esc')));
    this.fenster = el('div', { class: 'schleier' });
    wurzel.append(this.menue, this.anzeige, this.fenster);

    window.addEventListener('keydown', (e) => this.tasteFuerBelegung(e), true);
    this.zeige('menue');
    this.championZeigen(einstellungen.champion);
  }

  zeige(teil: 'menue' | 'spiel'): void {
    this.menue.classList.toggle('offen', teil === 'menue');
    this.menue.inert = teil !== 'menue';
    this.anzeige.classList.toggle('offen', teil === 'spiel');
    this.anzeige.inert = teil !== 'spiel';
    this.fensterSchliessen();
    this.auffrischen();
  }

  championZeigen(id: string): void {
    const c = championNach(id);
    this.name.textContent = c.name;
    for (const [k, b] of this.kacheln) b.setAttribute('aria-pressed', String(k === id));
    const { kampf } = c;
    this.klasse.textContent = c.status === 'testfigur' ? `Testfigur mit geliehener Klasse: ${KLASSEN[kampf.klasse]}` : KLASSEN[kampf.klasse];
    const eintraege = [
      { taste: 'Passiv', name: kampf.passive.name, zeile: 'Wirkt von selbst', text: kampf.passive.text, symbol: kampf.passive.symbol },
      ...TASTEN.map((t) => {
        const f = kampf.faehigkeiten[t];
        return { taste: this.einstellungen.tasten[t], name: f.name, zeile: beschreibung(f), text: f.text, symbol: f.symbol };
      }),
    ];
    const zeigen = (i: number) => {
      const f = eintraege[i];
      this.erklaerung.replaceChildren(el('strong', {}, f.name), el('em', {}, f.zeile), el('span', {}, f.text));
      [...this.faehigkeiten.children].forEach((k, n) => k.classList.toggle('aktiv', n === i));
    };
    this.faehigkeiten.replaceChildren(...eintraege.map((f, i) =>
      el('button', { type: 'button', ariaLabel: `${f.taste}: ${f.name}`, onmouseenter: () => zeigen(i), onfocus: () => zeigen(i), onclick: () => zeigen(i) },
        symbolbild(f.symbol, kampf.klasse), el('kbd', {}, f.taste))));
    zeigen(1);
  }

  hinweisZeigen(text: string, sekunden: number): void {
    this.hinweis.textContent = text;
    this.hinweis.classList.add('offen');
    window.clearTimeout(this.hinweisUhr);
    this.hinweisUhr = window.setTimeout(() => this.hinweisVerbergen(), sekunden * 1000);
  }

  hinweisVerbergen(): void {
    this.hinweis.classList.remove('offen');
  }

  bildrateZeigen(text: string): void {
    this.bildrate.textContent = text;
  }

  get fensterOffen(): boolean {
    return this.fenster.classList.contains('offen');
  }

  fensterSchliessen(): void {
    this.belegt = null;
    this.fenster.classList.remove('offen');
    this.fenster.replaceChildren();
  }

  ergebnisZeigen(stand: Spielstand, ich: number): void {
    const nochmal = el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.starten() }, 'Noch ein Kampf');
    this.fenster.replaceChildren(ergebnis(stand, ich, this.portraets, [
      nochmal, el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.zurAuswahl() }, 'Zur Auswahl'),
    ]));
    this.fenster.classList.add('offen');
    nochmal.focus();
  }

  private auffrischen(): void {
    const t = this.einstellungen.tasten;
    this.kampf.tastenAuffrischen(this.einstellungen);
    this.bildrate.hidden = !this.einstellungen.bildrate;
    this.hilfe.hidden = !this.einstellungen.tastenhilfe;
    const zeile = (taste: string, text: string) => el('div', {}, el('dt', {}, el('kbd', {}, taste)), el('dd', {}, text));
    this.hilfe.replaceChildren(
      zeile('Rechtsklick', 'Laufen oder Gegner angreifen'),
      zeile(`${t.q} ${t.w} ${t.e} ${t.r}`, 'Fähigkeiten zum Mauszeiger'),
      zeile(t.stopp, 'Stehen bleiben'),
      zeile(`${t.angriffsbewegung} + Linksklick`, 'Angriffsbewegung'),
      zeile(t.zentrieren, 'Kamera auf Champion'),
      zeile(t.kameraWechsel, 'Kamera fest oder frei'));
  }

  private geaendert(): void {
    einstellungenSpeichern(this.einstellungen);
    this.auffrischen();
    this.ziele.einstellungGeaendert();
  }

  einstellungenZeigen(pause: boolean): void {
    this.pause = pause;
    const e = this.einstellungen;
    const schalter = (text: string, feld: 'schadenszahlen' | 'randScrollen' | 'bildrate' | 'tastenhilfe' | 'laufweg') =>
      el('label', { class: 'zeile' }, el('span', {}, text),
        el('input', { type: 'checkbox', checked: e[feld], onchange: (x) => {
          e[feld] = (x.target as HTMLInputElement).checked;
          this.geaendert();
        } }));
    const auswahl = <T extends string>(text: string, name: string, werte: Record<T, string>, jetzt: T, setzen: (w: T) => void) =>
      el('fieldset', { class: 'zeile' }, el('legend', {}, text),
        el('div', { class: 'wahl' }, ...(Object.entries(werte) as [T, string][]).map(([w, t]) =>
          el('label', {}, el('input', { type: 'radio', name, value: w, checked: w === jetzt, onchange: () => {
            setzen(w);
            this.geaendert();
          } }), el('span', {}, t)))));
    const tempo = el('input', { type: 'range', min: '0.5', max: '2', step: '0.1', value: String(e.kameraTempo), oninput: (x) => {
      e.kameraTempo = Number((x.target as HTMLInputElement).value);
      this.geaendert();
    } });
    const schliessen = () => (pause ? this.ziele.weiterspielen() : this.fensterSchliessen());
    const inhalt = el('div', { class: 'fenster', role: 'dialog', ariaLabel: pause ? 'Pause' : 'Einstellungen' },
      el('h2', {}, pause ? 'Pause' : 'Einstellungen'),
      el('div', { class: 'spalten' },
        el('div', {},
          el('h3', {}, 'Bild'),
          auswahl('Grafik', 'grafik', GRAFIKSTUFEN, e.grafik, (w: Grafikstufe) => (e.grafik = w)),
          schalter('Bildrate anzeigen', 'bildrate'),
          schalter('Tastenhilfe anzeigen', 'tastenhilfe'),
          schalter('Laufweg anzeigen', 'laufweg'),
          schalter('Schadenszahlen anzeigen', 'schadenszahlen'),
          el('h3', {}, 'Kamera'),
          auswahl('Führung', 'kamera', { fest: 'Fest', frei: 'Frei' }, e.kameraFest ? 'fest' : 'frei', (w) => (e.kameraFest = w === 'fest')),
          schalter('Freie Kamera am Bildrand bewegen', 'randScrollen'),
          el('label', { class: 'zeile' }, el('span', {}, 'Tempo der freien Kamera'), tempo)),
        el('div', {},
          el('h3', {}, 'Fähigkeiten'),
          auswahl('Auslösen', 'ausloesen', AUSLOESEN, e.ausloesen, (w: Ausloesen) => (e.ausloesen = w)),
          el('h3', {}, 'Tasten'),
          ...(Object.keys(AKTIONEN) as Aktion[]).map((a) => {
            const knopf = el('button', { type: 'button', class: 'taste', ariaLabel: `${AKTIONEN[a]}: Taste ändern` }, e.tasten[a]);
            knopf.onclick = () => {
              if (this.belegt) this.belegt.knopf.textContent = e.tasten[this.belegt.aktion];
              this.belegt = { aktion: a, knopf };
              knopf.textContent = 'Taste drücken …';
            };
            return el('div', { class: 'zeile' }, el('span', {}, AKTIONEN[a]), knopf);
          }),
          el('button', { type: 'button', class: 'neben klein', onclick: () => {
            const champion = e.champion;
            Object.assign(e, structuredClone(STANDARD), { champion });
            this.geaendert();
            this.einstellungenZeigen(this.pause);
          } }, 'Alles auf Standard'))),
      el('div', { class: 'knoepfe' },
        el('button', { type: 'button', class: 'haupt', onclick: schliessen }, pause ? 'Weiterspielen' : 'Fertig'),
        pause && el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.zurAuswahl() }, 'Zur Auswahl')));
    this.fenster.replaceChildren(inhalt);
    this.fenster.classList.add('offen');
    inhalt.querySelector<HTMLButtonElement>('.haupt')!.focus();
  }

  /** Fängt die nächste Taste ab, solange eine Belegung geändert wird. */
  private tasteFuerBelegung(e: KeyboardEvent): void {
    if (!this.belegt) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code !== 'Escape' && !e.code.startsWith('Arrow')) {
      tasteBelegen(this.einstellungen, this.belegt.aktion, tastenname(e));
      this.geaendert();
    }
    this.belegt = null;
    this.einstellungenZeigen(this.pause);
  }
}
