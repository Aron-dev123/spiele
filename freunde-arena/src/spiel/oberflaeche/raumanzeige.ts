import { championNach } from '../../daten/champions';
import type { Mitspieler, Seitenwunsch } from '../../netz/protokoll';
import { el } from './dom';

export interface RaumZiele {
  aufmachen(): void;
  mitspielen(wunsch: Seitenwunsch): void;
  zurueck(): void;
  starten(): void;
  verlassen(): void;
}

/** Die Fenster im Menü, in denen man sich mit anderen zu einem Match zusammenfindet. */
export class Raumanzeige {
  /** Zeigt ein Fenster über dem Menü oder schließt es mit null. */
  constructor(private readonly portraets: Map<string, string>, private readonly zeigen: (fenster: HTMLElement | null) => void, private readonly ziele: RaumZiele) {}

  private fenster(titel: string, inhalt: (Node | string)[], ...knoepfe: HTMLElement[]): void {
    const f = el('div', { class: 'fenster raum', role: 'dialog', ariaLabel: titel }, el('h2', {}, titel), ...inhalt, el('div', { class: 'knoepfe' }, ...knoepfe));
    this.zeigen(f);
    (f.querySelector<HTMLButtonElement>('.haupt:not(:disabled)') ?? f.querySelector('button'))?.focus({ preventScroll: true });
  }

  private knopf(text: string, klasse: 'haupt' | 'neben', beiKlick: () => void, aus = false): HTMLButtonElement {
    return el('button', { type: 'button', class: klasse, onclick: beiKlick, disabled: aus }, text);
  }

  private bild(champion: string): HTMLElement {
    return el('img', { src: this.portraets.get(champion)!, alt: '', draggable: false });
  }

  schliessen(): void {
    this.zeigen(null);
  }

  /** `rueckweg`: Name des Champions in einem Match, aus dem man herausgefallen ist. */
  auswahl(champion: string, stufe: string, rueckweg: string | null): void {
    const { name } = championNach(champion);
    this.fenster('Mit Freunden spielen', [
      el('p', {}, 'Erster Test auf einem PC: Öffne das Spiel in zwei Fenstern. In einem machst du ein Match auf, im anderen spielst du mit.'),
      el('div', { class: 'leute' }, el('div', {}, this.bild(champion), el('strong', {}, name), el('small', {}, `Dein Champion in diesem Fenster. Computer spielen auf ${stufe}, wenn du das Match aufmachst.`))),
    ],
    ...(rueckweg ? [this.knopf(`Zurück ins Match mit ${championNach(rueckweg).name}`, 'haupt', () => this.ziele.zurueck())] : []),
    this.knopf('Match aufmachen', rueckweg ? 'neben' : 'haupt', () => this.ziele.aufmachen()),
    this.knopf('Mitspielen im selben Team', 'neben', () => this.ziele.mitspielen('mit')),
    this.knopf('Mitspielen als Gegner', 'neben', () => this.ziele.mitspielen('gegen')),
    this.knopf('Zurück', 'neben', () => this.ziele.verlassen()));
  }

  suche(): void {
    this.fenster('Suche ein offenes Match', [el('p', { role: 'status' }, 'Mach im anderen Fenster ein Match auf, falls du das noch nicht getan hast. Du kommst dann von selbst dazu.')],
      this.knopf('Abbrechen', 'neben', () => this.ziele.verlassen()));
  }

  /** `abgerissen`: Die Verbindung ist mitten im Match weg, sonst kommt man aus dem Menü zurück. */
  rueckkehr(abgerissen: boolean): void {
    this.fenster(abgerissen ? 'Verbindung verloren' : 'Zurück ins Match', [el('p', { role: 'status' }, `${abgerissen ? 'Ich versuche, dich wieder zu verbinden. ' : 'Ich suche dein Match. '}Solange spielt der Computer für dich weiter.`)],
      this.knopf(abgerissen ? 'Aufgeben und zum Menü' : 'Abbrechen', 'neben', () => this.ziele.verlassen()));
  }

  raum(leute: readonly Mitspieler[], ich: number, host: boolean): void {
    const allein = leute.length < 2;
    const meinTeam = Math.floor(ich / 2);
    this.fenster(host ? 'Dein Match' : 'Du bist dabei', [
      el('div', { class: 'leute' }, ...leute.map((l) => el('div', {}, this.bild(l.champion), el('strong', {}, l.name),
        el('small', {}, [l.platz === ich && 'Das bist du', l.platz === 0 && 'Host', l.platz !== ich && (Math.floor(l.platz / 2) === meinTeam ? 'In deinem Team' : 'Gegner')].filter(Boolean).join(', '))))),
      el('p', { role: 'status' }, !host ? 'Der Host startet das Match.' : allein ? 'Warte auf das andere Fenster. Dort auf „Mit Freunden spielen“ und dann auf „Mitspielen“ klicken.' : 'Alle da? Freie Plätze übernimmt der Computer.'),
    ],
    ...(host ? [this.knopf('Match starten', 'haupt', () => this.ziele.starten(), allein)] : []),
    this.knopf(host ? 'Wieder schließen' : 'Verlassen', 'neben', () => this.ziele.verlassen()));
  }

  meldung(titel: string, text: string): void {
    this.fenster(titel, [el('p', { role: 'alert' }, text)], this.knopf('Zurück zum Menü', 'haupt', () => this.ziele.verlassen()));
  }
}
