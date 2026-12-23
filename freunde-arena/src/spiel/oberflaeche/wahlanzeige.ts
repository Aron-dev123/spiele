import * as THREE from 'three';
import { championNach } from '../../daten/champions';
import { gastNach } from '../../daten/gaeste';
import { WAHLFELDER } from '../../daten/karten/festzelt';
import type { Match } from '../../regeln/match';
import { FELDFARBEN } from '../kampf/saal';
import { el } from './dom';

interface Karte { wurzel: HTMLElement; stimmen: HTMLElement; marke: HTMLElement }

/** Die drei Karten zu den Gästen im Festzelt, die Uhr und am Ende das Ergebnis. */
export class Wahlanzeige {
  readonly wurzel = el('section', { class: 'gastwahl' });
  private readonly titel = el('h2', {}, 'Wer soll mit in die Arena?');
  private readonly aufgabe = el('p');
  private readonly uhr = el('time');
  private readonly kartenreihe = el('div', { class: 'gastkarten' });
  private readonly ergebnis = el('div', { class: 'gastergebnis', role: 'status' });
  private karten: Karte[] = [];
  private stand = '';
  private letzteZahl = 0;
  private readonly v = new THREE.Vector3();
  /** Läuft der Countdown in die letzten Sekunden? */
  beiKlang: (was: 'zaehlen') => void = () => {};

  constructor(private readonly portraets: Map<string, string>, private readonly ich: number) {
    this.wurzel.append(el('header', {}, el('div', {}, this.titel, this.aufgabe), this.uhr), this.kartenreihe, this.ergebnis);
  }

  aufbauen(m: Match): void {
    this.stand = '';
    this.ergebnis.classList.remove('offen');
    this.karten = m.stand.wahl!.kandidaten.map((id, i) => {
      const g = gastNach(id);
      const k = { stimmen: el('div', { class: 'stimmen' }), marke: el('em'), wurzel: el('article', { style: `--ton: #${FELDFARBEN[i].toString(16).padStart(6, '0')}` }) };
      k.wurzel.append(el('h3', {}, g.name), el('strong', {}, g.kurz), el('p', {}, g.regel), k.stimmen, k.marke);
      return k;
    });
    this.kartenreihe.replaceChildren(...this.karten.map((k) => k.wurzel));
  }

  /** `entschieden`: Der Scheinwerfer steht, jetzt darf jeder wissen, wer es wird. */
  aktualisieren(m: Match, kamera: THREE.Camera, entschieden: boolean): void {
    const { stand } = m;
    const { wahl } = stand;
    if (!wahl || !m.saal) return;
    const rest = Math.max(0, Math.ceil((stand.bis! - stand.takt) / 60));
    this.uhr.textContent = wahl.gezogen ? '' : String(rest);
    this.uhr.classList.toggle('knapp', rest <= 5);
    if (!wahl.gezogen && rest !== this.letzteZahl && rest <= 5 && rest > 0) this.beiKlang('zaehlen');
    this.letzteZahl = rest;
    // Jede Karte steht unter ihrem Feld. In kleinen Fenstern rücken sie auseinander, damit sie sich nicht verdecken
    const breit = Math.min(340, window.innerWidth * 0.3);
    const orte = WAHLFELDER.map((f) => ((this.v.set(f.x, 0, f.z).project(kamera).x + 1) / 2) * window.innerWidth);
    const abstand = Math.max((orte[2] - orte[0]) / 2, breit + 14);
    this.karten.forEach((k, i) => (k.wurzel.style.translate = `calc(${(orte[1] + (i - 1) * abstand).toFixed(1)}px - 50%) 0`));
    const plaetze = m.saal.stand.einheiten.map((e) => ({ e, feld: m.stimme(e.platz) }));
    const mein = plaetze.find((p) => p.e.platz === this.ich);
    const jetzt = [plaetze.map((p) => p.feld), !!wahl.gezogen, entschieden].join('|');
    if (jetzt === this.stand) return;
    this.stand = jetzt;
    this.karten.forEach((k, i) => {
      const hier = plaetze.filter((p) => p.feld === i);
      k.stimmen.replaceChildren(...hier.map(({ e }) => el('img', { src: this.portraets.get(e.champion)!, alt: championNach(e.champion).name, class: e.platz === this.ich ? 'ich' : '', draggable: false })));
      k.wurzel.classList.toggle('gewaehlt', mein?.feld === i);
      k.marke.textContent = mein?.feld === i ? 'Deine Wahl' : '';
    });
    this.aufgabe.textContent = wahl.gezogen ? (entschieden ? 'Der Gast bleibt bis zum Ende des Matchs, seine Regel gilt für alle.' : 'Der Scheinwerfer sucht jemanden aus. Dessen Gast kommt mit.')
      : !mein ? 'Die anderen wählen einen Gast.'
      : mein.feld === null ? 'Lauf mit Rechtsklick auf eines der drei Felder. Danach wird ausgelost, wessen Wahl gilt.' : 'Du kannst noch umziehen, bis die Zeit um ist.';
    this.kartenreihe.classList.toggle('vorbei', entschieden);
    if (!entschieden) return;
    const { platz, feld } = wahl.gezogen!;
    const g = gastNach(wahl.kandidaten[feld]);
    const name = platz === null ? null : platz === this.ich ? 'Du wurdest gezogen' : `${championNach(m.spieler(platz).champion).name} wurde gezogen`;
    this.ergebnis.replaceChildren(el('img', { src: this.portraets.get(g.id)!, alt: '', draggable: false }),
      el('div', {}, el('small', {}, name ?? 'Niemand stand auf einem Feld, das Los hat entschieden'), el('strong', {}, `${g.name} kommt mit`), el('p', {}, g.regel)));
    this.ergebnis.classList.add('offen');
  }
}
