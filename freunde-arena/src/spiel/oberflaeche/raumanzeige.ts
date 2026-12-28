import { CHAMPIONS, championNach } from '../../daten/champions';
import { KLASSEN } from '../../daten/faehigkeiten';
import { type Mitspieler, PROTOKOLL } from '../../netz/protokoll';
import type { Raumeintrag, Stoerung } from '../../netz/treffpunkt';
import { KOENNEN, type Koennen } from '../../regeln/typen';
import { STUFENTEXT } from '../einstellungen';
import { el } from './dom';

export interface RaumZiele {
  nameGeaendert(name: string): void;
  erstellen(): void;
  beitreten(raum: string): void;
  /** Zurück in ein laufendes Match, aus dem man herausgefallen ist. */
  zurueck(): void;
  wuenschen(wunsch: { platz?: number; champion?: string }): void;
  stufe(koennen: Koennen): void;
  starten(): void;
  verlassen(): void;
}

/** Was ein Raum gerade zeigt. */
export interface Raumstand {
  leute: readonly Mitspieler[];
  ich: number;
  host: boolean;
  koennen: Koennen;
  /** Steht der Raum in der Liste? Sonst der Grund, nur für den Host. */
  stoerung: Stoerung | null;
}

const STOERUNG: Record<Stoerung, string> = {
  gesperrt: 'Die Datenbank lässt Arena 2.0 noch nicht hinein. Dafür fehlt die Freigabe in den Regeln.',
  offline: 'Keine Verbindung zur Raumliste. Prüf dein Internet, ich versuche es weiter.',
};

/** Die Fenster im Menü, in denen man sich mit anderen zu einem Match zusammenfindet. */
export class Raumanzeige {
  private readonly name = el('input', { type: 'text', maxLength: 20, autocomplete: 'off', placeholder: 'So sehen dich die anderen', id: 'spielername' });
  private readonly liste = el('div', { class: 'raeume' });
  private readonly hinweis = el('p', { role: 'status' });
  /** Was über der Raumliste steht, wenn nicht gerade der Name fehlt. */
  private listentext = '';
  private raumfenster: HTMLElement | null = null;

  /** Zeigt ein Fenster über dem Menü oder schließt es mit null. */
  constructor(private readonly portraets: Map<string, string>, private readonly zeigen: (fenster: HTMLElement | null) => void, private readonly ziele: RaumZiele) {
    this.name.oninput = () => {
      if (this.name.classList.contains('fehlt')) this.hinweis.textContent = this.listentext;
      this.name.classList.remove('fehlt');
      ziele.nameGeaendert(this.name.value);
    };
  }

  /** Steht gerade der eigene Raum im Bild? Den verlässt man nicht aus Versehen. */
  get imRaum(): boolean {
    return !!this.raumfenster?.isConnected;
  }

  private fenster(titel: string, inhalt: (Node | string)[], ...knoepfe: HTMLElement[]): HTMLElement {
    const f = el('div', { class: 'fenster raum', role: 'dialog', ariaLabel: titel }, el('h2', {}, titel), ...inhalt, el('div', { class: 'knoepfe' }, ...knoepfe));
    this.raumfenster = null;
    this.zeigen(f);
    (f.querySelector<HTMLButtonElement>('.haupt:not(:disabled)') ?? f.querySelector('button'))?.focus({ preventScroll: true });
    return f;
  }

  private knopf(text: string, klasse: string, beiKlick: () => void, aus = false): HTMLButtonElement {
    return el('button', { type: 'button', class: klasse, onclick: beiKlick, disabled: aus }, text);
  }

  private bild(champion: string): HTMLElement {
    return el('img', { src: this.portraets.get(champion)!, alt: '', draggable: false });
  }

  schliessen(): void {
    this.raumfenster = null;
    this.zeigen(null);
  }

  /** Name und offene Räume. */
  eingang(name: string): void {
    this.name.value = name;
    this.liste.replaceChildren();
    this.name.classList.remove('fehlt');
    this.hinweis.textContent = this.listentext = 'Suche offene Räume …';
    this.fenster('Mit Freunden spielen', [
      el('label', { class: 'spielername', htmlFor: 'spielername' }, 'Dein Name', this.name),
      el('h3', {}, 'Offene Räume'), this.hinweis, this.liste,
    ],
    this.knopf('Raum erstellen', 'haupt', () => this.mitName(() => this.ziele.erstellen())),
    this.knopf('Zurück', 'neben', () => this.ziele.verlassen()));
    if (!name) this.name.focus({ preventScroll: true });
  }

  /** Ohne Namen weiß niemand, wer da kommt. */
  private mitName(weiter: () => void): void {
    if (this.name.value.trim()) return weiter();
    this.name.classList.add('fehlt');
    this.name.focus();
    this.hinweis.textContent = 'Gib zuerst deinen Namen ein.';
  }

  /** `meiner`: In diesem Raum läuft ein Match, in dem noch ein Platz auf mich wartet. */
  raeumeZeigen(raeume: readonly Raumeintrag[], meiner: string | null): void {
    this.listentext = raeume.length ? '' : 'Gerade ist kein Raum offen. Mach einen auf, dann sehen ihn die anderen hier.';
    // Fehlt noch der Name, bleibt die Bitte darum stehen, auch wenn gerade eine neue Liste eintrifft
    if (!this.name.classList.contains('fehlt')) this.hinweis.textContent = this.listentext;
    const sortiert = [...raeume].sort((a, b) => Number(a.laeuft) - Number(b.laeuft) || a.name.localeCompare(b.name));
    this.liste.replaceChildren(...sortiert.map((r) => {
      const zurueck = r.laeuft && r.id === meiner;
      const andere = r.fassung !== PROTOKOLL;
      const voll = r.plaetze >= 8;
      return el('div', { class: r.laeuft ? 'laeuft' : '' },
        el('strong', {}, `Raum von ${r.name}`), el('small', {}, `${r.plaetze} von 8 Plätzen belegt, ${r.laeuft ? 'Match läuft schon' : 'wartet'}`),
        zurueck ? this.knopf('Zurück ins Match', 'haupt', () => this.ziele.zurueck())
          : this.knopf(andere ? 'Andere Fassung' : r.laeuft ? 'Läuft' : voll ? 'Voll' : 'Beitreten', 'neben', () => this.mitName(() => this.ziele.beitreten(r.id)), andere || r.laeuft || voll));
    }));
  }

  stoerungZeigen(s: Stoerung): void {
    this.liste.replaceChildren();
    this.hinweis.textContent = STOERUNG[s];
  }

  anrufen(): void {
    this.fenster('Einen Moment', [el('p', { role: 'status' }, 'Ich verbinde dich mit dem Host.')], this.knopf('Abbrechen', 'neben', () => this.ziele.verlassen()));
  }

  /** `abgerissen`: Die Verbindung ist mitten im Match weg, sonst kommt man aus dem Menü zurück. */
  rueckkehr(abgerissen: boolean): void {
    this.fenster(abgerissen ? 'Verbindung verloren' : 'Zurück ins Match', [el('p', { role: 'status' }, `${abgerissen ? 'Ich versuche, dich wieder zu verbinden. ' : 'Ich verbinde dich mit deinem Match. '}Solange spielt der Computer für dich weiter.`)],
      this.knopf(abgerissen ? 'Aufgeben und zum Menü' : 'Abbrechen', 'neben', () => this.ziele.verlassen()));
  }

  /** Wer da ist, dazu Team und Champion zum Aussuchen. Ändert sich etwas, wird nur der Inhalt getauscht. */
  raum(r: Raumstand): void {
    const wirt = r.leute.find((l) => l.host)?.name ?? '';
    const ich = r.leute.find((l) => l.platz === r.ich);
    const titel = r.host ? 'Dein Raum' : `Raum von ${wirt}`;
    const teams = [0, 1, 2, 3].map((t) => el('fieldset', { class: Math.floor(r.ich / 2) === t ? 'mein' : '' }, el('legend', {}, `Team ${t + 1}`), ...[t * 2, t * 2 + 1].map((platz) => {
      const l = r.leute.find((x) => x.platz === platz);
      if (l) return el('div', { class: `sitz${platz === r.ich ? ' ich' : ''}` }, this.bild(l.champion), el('strong', {}, l.name), el('small', {}, `${championNach(l.champion).name}${l.host ? ', Host' : ''}`));
      const k = this.knopf('Hierher setzen', 'sitz frei', () => this.ziele.wuenschen({ platz }));
      k.append(el('small', {}, 'sonst spielt hier der Computer'));
      k.dataset.k = `platz${platz}`;
      return k;
    })));
    const auswahl = CHAMPIONS.map((c) => {
      const wer = r.leute.find((l) => l.champion === c.id);
      const meiner = wer?.platz === r.ich;
      const k = el('button', {
        type: 'button', ariaPressed: String(meiner), disabled: !!wer && !meiner, title: wer && !meiner ? `${c.name} spielt schon ${wer.name}` : `${c.name}, ${KLASSEN[c.kampf.klasse]}`,
        onclick: () => this.ziele.wuenschen({ champion: c.id }),
      }, this.bild(c.id), el('span', {}, c.name));
      k.dataset.k = c.id;
      return k;
    });
    const stufe = r.host ? el('select', { ariaLabel: 'Stufe der Computer' }, ...KOENNEN.map((k) => el('option', { value: k, selected: k === r.koennen }, STUFENTEXT[k].name))) : null;
    if (stufe) {
      stufe.dataset.k = 'stufe';
      stufe.onchange = () => this.ziele.stufe(stufe.value as Koennen);
    }
    const allein = r.leute.length < 2;
    const start = this.knopf('Match starten', 'haupt', () => this.ziele.starten(), allein);
    const weg = this.knopf(r.host ? 'Raum schließen' : 'Raum verlassen', 'neben', () => this.ziele.verlassen());
    start.dataset.k = 'start';
    weg.dataset.k = 'weg';
    const inhalt = [
      el('h2', {}, titel),
      el('p', { role: 'status' }, r.stoerung ? `Die anderen sehen deinen Raum gerade nicht. ${STOERUNG[r.stoerung]}` : !r.host ? `${wirt} startet das Match. Such dir solange Team und Champion aus.`
        : allein ? 'Dein Raum steht jetzt bei den anderen in der Liste. Warte, bis jemand dazukommt.' : 'Alle da? Dann starte das Match.'),
      el('div', { class: 'raumteams' }, ...teams),
      el('h3', {}, `Dein Champion: ${ich ? championNach(ich.champion).name : ''}`), el('div', { class: 'figurenwahl' }, ...auswahl),
      el('div', { class: 'knoepfe' }, ...(r.host ? [start] : []), weg,
        r.host ? el('label', { class: 'partnerwahl' }, 'Computer', stufe) : el('span', { class: 'computerstufe' }, `Computer spielen auf ${STUFENTEXT[r.koennen].name}`)),
    ];
    if (this.raumfenster?.isConnected) {
      const vorher = (document.activeElement as HTMLElement | null)?.dataset.k;
      this.raumfenster.replaceChildren(...inhalt);
      if (vorher) this.raumfenster.querySelector<HTMLElement>(`[data-k="${vorher}"]`)?.focus({ preventScroll: true });
      return;
    }
    const f = el('div', { class: 'fenster raum breit', role: 'dialog', ariaLabel: titel }, ...inhalt);
    this.zeigen(f);
    this.raumfenster = f;
    (allein || !r.host ? weg : start).focus({ preventScroll: true });
  }

  meldung(titel: string, text: string): void {
    this.fenster(titel, [el('p', { role: 'alert' }, text)], this.knopf('Verstanden', 'haupt', () => this.ziele.verlassen()));
  }
}
