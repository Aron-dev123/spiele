import { CHAMPIONS, championNach } from '../../daten/champions';
import { KLASSEN, TASTEN } from '../../daten/faehigkeiten';
import { KARTEN } from '../../daten/karten';
import { KOENNEN, type Koennen, type Spielstand } from '../../regeln/typen';
import {
  AKTIONEN, AKTIONSREIHE, ANGRIFFAUSLOESEN, ANGRIFFSZIELE, type Angriffausloesen, type Angriffsziel, AUSLOESEN, type Aktion, type Ausloesen, type Einstellungen, GRAFIKSTUFEN, type Grafikstufe, STANDARD, STUFENTEXT, einstellungenSpeichern,
  tasteBelegen, tastenname, zauberTauschen, zauberreihe,
} from '../einstellungen';
import { el } from './dom';
import { wirkungszeile } from './wirkungszeile';
import { Kampfanzeige, beschreibung, ergebnis, symbolbild } from './kampfanzeige';
import { Bilanztafel } from './grundwerte';
import { type MatchZiele, Matchanzeige } from './matchanzeige';
import { type UebungsZiele, Uebungstafel, matcherklaerung } from './uebungstafel';
import { Wahlanzeige } from './wahlanzeige';
import { gemaelde } from '../portraets';

export interface OberflaechenZiele {
  championWaehlen(id: string): void;
  /** Ganzes Match mit vier Teams, bei der Mutprobe mit einem zufälligen Freund. */
  matchStarten(mutprobe?: boolean): void;
  /** Ein einzelner Kampf ohne Einkauf. */
  starten(): void;
  /** Übungsmodus mit Puppen. */
  ueben(): void;
  /** Die ersten Schritte für neue Spieler. */
  einfuehren(): void;
  /** Ein Match mit anderen Menschen. */
  mitFreunden(): void;
  weiterspielen(): void;
  zurAuswahl(): void;
  einstellungGeaendert(): void;
  vollbildWechseln(): void;
  /** Zeigt die große Figur im Menü in ihrer zweiten Gestalt. */
  verwandeln(an: boolean): void;
  /** Spielt einen Klang, damit man die Lautstärke hört. */
  tonProbe(): void;
  match: MatchZiele;
  uebung: UebungsZiele;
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
  readonly match: Matchanzeige;
  /** Die Gaststar-Wahl im Festzelt. */
  readonly wahl: Wahlanzeige;
  readonly uebung: Uebungstafel;
  /** Kills, Tode und Vorlagen oben rechts, auch während des Einkaufs. */
  readonly bilanz = new Bilanztafel();
  private readonly karte = el('select', { ariaLabel: 'Karte für den einzelnen Kampf' }, el('option', { value: '' }, 'Zufällig'), ...KARTEN.map((k) => el('option', { value: k.id }, k.name)));
  private readonly partner = el('select', { ariaLabel: 'Partner im Match' });
  private readonly stufe = el('select', { ariaLabel: 'Schwierigkeit' }, ...KOENNEN.map((k) => el('option', { value: k }, STUFENTEXT[k].name)));
  private readonly einstieg = el('button', { type: 'button', class: 'neben' }, 'Einführung');
  private readonly klasse = el('p', { class: 'marke' });
  private readonly titel = el('p', { class: 'titel' });
  private readonly reiter = el('div', { class: 'reiter', role: 'tablist' });
  private readonly faehigkeitenseite = el('div', { role: 'tabpanel' });
  private readonly personenseite = el('div', { class: 'person', role: 'tabpanel' });
  /** Sprechblase neben der Figur im Menü. */
  readonly menuespruch = el('q', { class: 'spruch', hidden: true });
  /** Gemaltes Bild neben der Figur, solange „Über …“ offen ist. */
  private readonly plakat = el('img', { class: 'plakat', hidden: true, draggable: false });
  private seite: 'faehigkeiten' | 'person' = 'faehigkeiten';
  private readonly faehigkeiten = el('div', { class: 'faehigkeiten' });
  private readonly erklaerung = el('div', { class: 'erklaerung' });
  private readonly hilfe = el('dl', { class: 'hilfe' });
  private belegt: { aktion: Aktion; knopf: HTMLButtonElement } | null = null;
  private pause = false;
  private onlineAls: 'host' | 'gast' | null = null;
  private hinweisUhr = 0;
  private vollbild = { moeglich: false, an: false };
  private readonly menueVollbild = this.vollbildknopf();

  constructor(
    wurzel: HTMLElement,
    private readonly einstellungen: Einstellungen,
    private readonly portraets: Map<string, string>,
    private readonly ziele: OberflaechenZiele,
    ueberkopf: HTMLElement,
    ich: number,
  ) {
    this.kampf = new Kampfanzeige(portraets);
    this.match = new Matchanzeige(portraets, ich, ziele.match);
    this.wahl = new Wahlanzeige(portraets, ich);
    this.uebung = new Uebungstafel(ziele.uebung);
    this.einstieg.onclick = () => ziele.einfuehren();
    const riege = el('nav', { class: 'riege', ariaLabel: 'Champion wählen' });
    for (const c of CHAMPIONS) {
      const k = el('button', { type: 'button', style: `--ton: ${FARBE(c.figur.farbton)}`, onclick: () => ziele.championWaehlen(c.id) },
        el('img', { src: portraets.get(c.id)!, alt: '', width: 240, height: 288, draggable: false }),
        el('span', {}, c.name));
      this.kacheln.set(c.id, k);
      riege.append(k);
    }
    this.faehigkeitenseite.append(this.faehigkeiten, this.erklaerung);
    this.menue = el('section', { class: 'menue' },
      el('header', {}, el('h1', {}, 'Arena 2.0 ', el('span', { class: 'beta' }, 'BETA')),
        el('nav', {}, this.menueVollbild, this.einstieg,
          el('button', { type: 'button', class: 'neben', onclick: () => ziele.mitFreunden() }, 'Mit Freunden spielen'),
          el('button', { type: 'button', class: 'neben', title: 'Fähigkeiten ausprobieren und Schaden messen', onclick: () => ziele.ueben() }, 'Üben'),
          el('button', { type: 'button', class: 'neben', onclick: () => this.einstellungenZeigen(false) }, 'Einstellungen'))),
      el('div', { class: 'vorstellung' },
        this.name, this.titel, this.klasse, this.reiter, this.faehigkeitenseite, this.personenseite,
        el('div', { class: 'knoepfe' },
          el('button', { type: 'button', class: 'haupt', onclick: () => ziele.matchStarten() }, 'Match starten'),
          el('button', { type: 'button', class: 'neben mutprobe', title: 'Du bekommst einen zufälligen Freund. Dafür gibt es vor der ersten Runde ein Wertepaket und zwei Extrawürfe.', onclick: () => ziele.matchStarten(true) }, 'Mutprobe'),
          el('label', { class: 'partnerwahl' }, 'Partner', this.partner),
          el('label', { class: 'partnerwahl' }, 'Stufe', this.stufe),
          el('button', { type: 'button', class: 'neben', title: 'Zwei gegen zwei, ohne Shop und Runden', onclick: () => ziele.starten() }, 'Nur ein Kampf'),
          el('label', { class: 'partnerwahl' }, 'Karte', this.karte))),
      riege, this.plakat, this.menuespruch);

    this.anzeige = el('section', { class: 'anzeige' },
      ueberkopf, this.kampf.wurzel, this.wahl.wurzel, this.uebung.wurzel, this.hilfe, this.bildrate, this.hinweis,
      el('button', { type: 'button', class: 'neben menueknopf', onclick: () => this.einstellungenZeigen(true) }, 'Menü ', el('kbd', {}, 'Esc')));
    this.fenster = el('div', { class: 'schleier' });
    wurzel.append(this.menue, this.anzeige, this.match.wurzel, this.bilanz.wurzel, this.fenster);
    this.karte.value = einstellungen.karte;
    this.karte.onchange = () => {
      einstellungen.karte = this.karte.value;
      einstellungenSpeichern(einstellungen);
    };
    this.partner.onchange = () => {
      einstellungen.partner = this.partner.value || null;
      einstellungenSpeichern(einstellungen);
    };

    this.stufe.value = einstellungen.koennen;
    this.stufe.onchange = () => {
      einstellungen.koennen = this.stufe.value as Koennen;
      einstellungenSpeichern(einstellungen);
      this.stufeErklaeren();
    };
    this.stufeErklaeren();

    window.addEventListener('keydown', (e) => this.tasteFuerBelegung(e), true);
    this.zeige('menue');
    this.championZeigen(einstellungen.champion);
    window.addEventListener('resize', () => this.einpassen());
    void document.fonts.ready.then(() => this.einpassen());
  }

  private stufeErklaeren(): void {
    this.stufe.parentElement!.title = `${STUFENTEXT[this.einstellungen.koennen].text} Dein Partner spielt auf derselben Stufe.`;
  }

  zeige(teil: 'menue' | 'vorbereitung' | 'wahl' | 'spiel' | 'uebung', zuschauen = false): void {
    this.anzeige.classList.toggle('zuschauend', zuschauen);
    this.hinweisVerbergen();
    this.menue.classList.toggle('offen', teil === 'menue');
    this.menue.inert = teil !== 'menue';
    this.anzeige.classList.toggle('offen', teil !== 'menue');
    this.anzeige.inert = teil === 'menue';
    this.anzeige.dataset.teil = teil;
    this.fensterSchliessen();
    this.auffrischen();
  }

  championZeigen(id: string, verwandelt = false): void {
    const c = championNach(id);
    this.ziele.verwandeln(verwandelt);
    this.name.textContent = c.name;
    this.name.classList.toggle('lang', c.name.length > 9);
    const wunsch = this.einstellungen.partner;
    this.partner.replaceChildren(el('option', { value: '' }, 'Zufällig'), ...CHAMPIONS.filter((x) => x.id !== id).map((x) => el('option', { value: x.id }, x.name)));
    this.partner.value = wunsch && wunsch !== id ? wunsch : '';
    for (const [k, b] of this.kacheln) b.setAttribute('aria-pressed', String(k === id));
    const { kampf } = c;
    const fertig = c.status !== 'testfigur';
    this.klasse.textContent = fertig ? KLASSEN[kampf.klasse] : `Testfigur mit geliehener Klasse: ${KLASSEN[kampf.klasse]}`;
    this.titel.hidden = this.reiter.hidden = !fertig;
    this.titel.textContent = c.titel ?? '';
    this.personenseite.replaceChildren(
      el('p', {}, c.geschichte ?? ''),
      el('dl', {}, el('dt', {}, 'Stärke'), el('dd', {}, c.staerke ?? ''), el('dt', {}, 'Schwäche'), el('dd', {}, c.schwaeche ?? '')));
    this.plakat.src = gemaelde(id) ?? '';
    this.plakat.alt = `${c.name} als Gemälde`;
    this.plakat.style.setProperty('--ton', FARBE(c.figur.farbton));
    const blaettern = (seite: 'faehigkeiten' | 'person') => {
      this.seite = seite;
      const person = fertig && seite === 'person';
      this.personenseite.hidden = !person;
      this.plakat.hidden = !person || !gemaelde(id);
      this.faehigkeitenseite.hidden = person;
      [...this.reiter.children].forEach((k, i) => k.setAttribute('aria-selected', String(person === (i === 1))));
      this.einpassen();
    };
    this.reiter.replaceChildren(
      el('button', { type: 'button', role: 'tab', onclick: () => blaettern('faehigkeiten') }, 'Fähigkeiten'),
      el('button', { type: 'button', role: 'tab', onclick: () => blaettern('person') }, `Über ${c.name}`));
    blaettern(this.seite);
    const eintraege = [
      { taste: 'Passiv', name: kampf.passive.name, zeile: 'Wirkt von selbst', zahlen: '', text: kampf.passive.text, symbol: kampf.passive.symbol },
      ...TASTEN.map((t) => {
        const f = (verwandelt && kampf.verwandelt?.[t]) || kampf.faehigkeiten[t];
        return { taste: this.einstellungen.tasten[t], name: f.name, zeile: beschreibung(f, kampf.passive.art === 'puls'), zahlen: wirkungszeile(f, { ...kampf.werte, stufe: 1 }), text: f.text, symbol: f.symbol };
      }),
    ];
    const zeigen = (i: number) => {
      const f = eintraege[i];
      this.erklaerung.replaceChildren(el('strong', {}, f.name), el('em', {}, f.zeile), el('i', {}, f.zahlen), el('span', {}, f.text));
      [...this.faehigkeiten.children].forEach((k, n) => k.classList.toggle('aktiv', n === i));
      this.einpassen();
    };
    this.faehigkeiten.replaceChildren(...eintraege.map((f, i) =>
      el('button', { type: 'button', ariaLabel: `${f.taste}: ${f.name}`, onmouseenter: () => zeigen(i), onfocus: () => zeigen(i), onclick: () => zeigen(i) },
        symbolbild(f.symbol, kampf.klasse), el('kbd', {}, f.taste))));
    if (kampf.verwandelt) {
      const knopf = el('button', { type: 'button', class: 'umziehen', ariaPressed: String(verwandelt), title: `Zeigt ${c.name} während der Ultimate` }, 'Umziehen');
      knopf.onclick = () => {
        this.championZeigen(id, !verwandelt);
        this.faehigkeiten.querySelector<HTMLButtonElement>('.umziehen')!.focus({ preventScroll: true });
      };
      this.faehigkeiten.append(knopf);
    }
    zeigen(verwandelt ? TASTEN.findIndex((t) => kampf.verwandelt![t]) + 1 : 1);
  }

  /** Verkleinert den Text im Menü so weit, dass die Championreihe auch in niedrigen Fenstern ganz zu sehen ist. */
  private einpassen(): void {
    for (let mass = 1; mass > 0.75; mass -= 0.04) {
      this.menue.style.setProperty('--mass', mass.toFixed(2));
      if (this.menue.scrollHeight <= this.menue.clientHeight) return;
    }
  }

  hinweisZeigen(text: string, sekunden: number): void {
    this.hinweis.textContent = text;
    this.hinweis.classList.add('offen');
    window.clearTimeout(this.hinweisUhr);
    this.hinweisUhr = window.setTimeout(() => this.hinweisVerbergen(), sekunden * 1000);
  }

  private vollbildknopf(): HTMLButtonElement {
    const k = el('button', { type: 'button', class: 'neben vollbildknopf', onclick: () => this.ziele.vollbildWechseln() });
    this.vollbildBeschriften(k);
    return k;
  }

  private vollbildBeschriften(k: HTMLButtonElement): void {
    k.hidden = !this.vollbild.moeglich;
    k.textContent = this.vollbild.an ? 'Vollbild beenden' : 'Vollbild';
    k.ariaPressed = String(this.vollbild.an);
  }

  /** Beschriftet alle Knöpfe neu, sobald das Vollbild an- oder ausgeht, egal wodurch. */
  vollbildZeigen(moeglich: boolean, an: boolean): void {
    this.vollbild = { moeglich, an };
    this.vollbildBeschriften(this.menueVollbild);
    for (const k of this.fenster.querySelectorAll<HTMLButtonElement>('.vollbildknopf')) this.vollbildBeschriften(k);
    this.einpassen();
  }

  hinweisVerbergen(): void {
    this.hinweis.classList.remove('offen');
  }

  bildrateZeigen(text: string): void {
    this.bildrate.textContent = text;
  }

  /** Spielt man gerade mit anderen, und wenn ja, als was? Dann lässt sich nichts anhalten. */
  set online(als: 'host' | 'gast' | null) {
    this.onlineAls = this.match.online = als;
  }

  /** Ein Fenster von außen, etwa zum Zusammenfinden mit anderen. */
  fensterZeigen(inhalt: HTMLElement | null): void {
    if (!inhalt) return this.fensterSchliessen();
    this.belegt = null;
    this.fenster.replaceChildren(inhalt);
    this.fenster.classList.add('offen');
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
    nochmal.focus({ preventScroll: true });
  }

  /** Zum Schluss der Einführung: was im ganzen Match dazukommt. */
  matchErklaeren(): void {
    const los = el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.matchStarten() }, 'Match starten');
    this.fenster.replaceChildren(matcherklaerung([
      los,
      el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.weiterspielen() }, 'Weiter üben'),
      el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.zurAuswahl() }, 'Zur Auswahl'),
    ]));
    this.fenster.classList.add('offen');
    los.focus({ preventScroll: true });
  }

  private auffrischen(): void {
    const t = this.einstellungen.tasten;
    this.kampf.tastenAuffrischen(this.einstellungen);
    this.bildrate.hidden = !this.einstellungen.bildrate;
    // Wer noch nie gespielt hat, soll die Einführung finden
    this.einstieg.textContent = this.einstellungen.eingefuehrt ? 'Einführung' : 'Neu hier? Einführung';
    this.einstieg.classList.toggle('neu', !this.einstellungen.eingefuehrt);
    this.hilfe.hidden = !this.einstellungen.tastenhilfe;
    const zeile = (taste: string, text: string) => el('div', {}, el('dt', {}, el('kbd', {}, taste)), el('dd', {}, text));
    this.hilfe.replaceChildren(
      zeile('Rechtsklick', 'Laufen, angreifen, ernten, Portal'),
      zeile(`${t.q} ${t.w} ${t.e} ${t.r}`, 'Fähigkeiten zum Mauszeiger'),
      zeile(zauberreihe(this.einstellungen).map((z) => t[z]).join(' '), zauberreihe(this.einstellungen).map((z) => AKTIONEN[z]).join(' und ')),
      zeile(`${t['1']} bis ${t['6']}`, 'Items benutzen'),
      zeile(t.stopp, 'Stehen bleiben'),
      zeile(this.einstellungen.angriffAusloesen === 'sofort' ? t.angriffsbewegung : `${t.angriffsbewegung} + Linksklick`, 'Angriffsklick'),
      zeile(t.zentrieren, 'Kamera auf Champion'),
      zeile(t.kameraWechsel, 'Kamera fest oder frei'),
      zeile(t.stumm, 'Ton an oder aus'),
      zeile(`${t.pingAngriff} ${t.pingRueckzug}`, 'Partner: angreifen, zurück'),
      zeile(t.uebersicht, 'Alle Teams zeigen'));
  }

  private geaendert(): void {
    einstellungenSpeichern(this.einstellungen);
    this.auffrischen();
    this.ziele.einstellungGeaendert();
  }

  einstellungenZeigen(pause: boolean): void {
    this.pause = pause;
    const e = this.einstellungen;
    const schalter = (text: string, feld: 'schadenszahlen' | 'wackeln' | 'randScrollen' | 'mausFesthalten' | 'bildrate' | 'tastenhilfe' | 'laufweg' | 'ton') =>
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
    const laut = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(e.lautstaerke), oninput: (x) => {
      e.lautstaerke = Number((x.target as HTMLInputElement).value);
      this.geaendert();
    }, onchange: () => this.ziele.tonProbe() });
    const musik = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(e.musik), oninput: (x) => {
      e.musik = Number((x.target as HTMLInputElement).value);
      this.geaendert();
    } });
    const tasten = new Map<Aktion, HTMLButtonElement>();
    const tausch = el('button', { type: 'button', class: 'neben klein zaubertausch', title: 'Tauscht Taste und Platz der beiden in der Leiste. Noch einmal drücken tauscht zurück.' });
    const tauschBeschriften = () => {
      const [links, rechts] = zauberreihe(e);
      tausch.replaceChildren(`${e.tasten[links]} und ${e.tasten[rechts]} tauschen`, el('small', {}, `Jetzt: ${e.tasten[links]} ${AKTIONEN[links]}, ${e.tasten[rechts]} ${AKTIONEN[rechts]}`));
    };
    tauschBeschriften();
    tausch.onclick = () => {
      // Wartet gerade eine Taste auf ihre neue Belegung, gilt das nicht mehr
      this.belegt = null;
      zauberTauschen(e);
      for (const [a, k] of tasten) k.textContent = e.tasten[a];
      tauschBeschriften();
      this.geaendert();
    };
    const schliessen = () => (pause ? this.ziele.weiterspielen() : this.fensterSchliessen());
    const titel = !pause ? 'Einstellungen' : this.onlineAls ? 'Menü' : 'Pause';
    const inhalt = el('div', { class: 'fenster', role: 'dialog', ariaLabel: titel },
      el('div', { class: 'kopfzeile' }, el('h2', {}, titel), this.vollbildknopf()),
      pause && !!this.onlineAls && el('p', {}, 'Das Match läuft weiter, solange dieses Fenster offen ist.'),
      el('div', { class: 'spalten' },
        el('div', {},
          el('h3', {}, 'Bild'),
          auswahl('Grafik', 'grafik', GRAFIKSTUFEN, e.grafik, (w: Grafikstufe) => (e.grafik = w)),
          schalter('Bildrate anzeigen', 'bildrate'),
          schalter('Tastenhilfe anzeigen', 'tastenhilfe'),
          schalter('Laufweg anzeigen', 'laufweg'),
          schalter('Schadenszahlen anzeigen', 'schadenszahlen'),
          el('h3', {}, 'Ton'),
          schalter('Ton an', 'ton'),
          el('label', { class: 'zeile' }, el('span', {}, 'Lautstärke'), laut),
          el('label', { class: 'zeile' }, el('span', {}, 'Musik'), musik),
          el('h3', {}, 'Kamera'),
          auswahl('Führung', 'kamera', { fest: 'Fest', frei: 'Frei' }, e.kameraFest ? 'fest' : 'frei', (w) => (e.kameraFest = w === 'fest')),
          schalter('Bild ruckt bei schweren Treffern', 'wackeln'),
          schalter('Freie Kamera am Bildrand bewegen', 'randScrollen'),
          this.vollbild.moeglich && schalter('Maus im Vollbild festhalten', 'mausFesthalten'),
          el('label', { class: 'zeile' }, el('span', {}, 'Tempo der freien Kamera'), tempo)),
        el('div', {},
          el('h3', {}, 'Fähigkeiten'),
          auswahl('Auslösen', 'ausloesen', AUSLOESEN, e.ausloesen, (w: Ausloesen) => (e.ausloesen = w)),
          el('h3', {}, 'Angriffsklick (Auto-Attack)'),
          el('p', { class: 'erklaert-klein' }, 'Deine Figur läuft zur Maus und greift unterwegs an. Die Taste dafür steht in der Liste darunter, Standard ist A.'),
          auswahl('Greift an', 'angriffsziel', ANGRIFFSZIELE, e.angriffsziel, (w: Angriffsziel) => (e.angriffsziel = w)),
          auswahl('Geht los', 'angriffAusloesen', ANGRIFFAUSLOESEN, e.angriffAusloesen, (w: Angriffausloesen) => (e.angriffAusloesen = w)),
          el('h3', {}, 'Tasten'), tausch,
          ...AKTIONSREIHE.map((a) => {
            const knopf = el('button', { type: 'button', class: 'taste', ariaLabel: `${AKTIONEN[a]}: Taste ändern` }, e.tasten[a]);
            tasten.set(a, knopf);
            knopf.onclick = () => {
              if (this.belegt) this.belegt.knopf.textContent = e.tasten[this.belegt.aktion];
              this.belegt = { aktion: a, knopf };
              knopf.textContent = 'Taste drücken …';
            };
            return el('div', { class: 'zeile' }, el('span', {}, AKTIONEN[a]), knopf);
          }),
          el('button', { type: 'button', class: 'neben klein', onclick: () => {
            const { champion, partner, karte, koennen, eingefuehrt } = e;
            Object.assign(e, structuredClone(STANDARD), { champion, partner, karte, koennen, eingefuehrt });
            this.geaendert();
            this.einstellungenZeigen(this.pause);
          } }, 'Alles auf Standard'))),
      el('div', { class: 'knoepfe' },
        el('button', { type: 'button', class: 'haupt', onclick: schliessen }, pause ? 'Weiterspielen' : 'Fertig'),
        pause && el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.zurAuswahl() }, this.onlineAls === 'host' ? 'Match für alle beenden' : this.onlineAls ? 'Match verlassen' : 'Zur Auswahl')));
    this.fenster.replaceChildren(inhalt);
    this.fenster.classList.add('offen');
    inhalt.querySelector<HTMLButtonElement>('.haupt')!.focus({ preventScroll: true });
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
