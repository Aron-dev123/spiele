import { championNach } from '../../daten/champions';
import { type Faehigkeit, KLASSEN, TASTEN, type Taste } from '../../daten/faehigkeiten';
import { belebbar, bezahlbar, faehigkeit, gesellschaft, hat, lebt, machtPause, pulsdaten, schild } from '../../regeln/kampf';
import type { Ablehnung, Einheit, Spielstand } from '../../regeln/typen';
import type { Einstellungen } from '../einstellungen';
import { pulsfarbe } from '../kampf/ueberkopf';
import { el } from './dom';
import { symbol } from './symbole';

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
  const s = el('span', { class: 'symbol' });
  s.innerHTML = symbol(name, klasse);
  return s;
}

const GRUND: Record<Ablehnung, string> = {
  abklingzeit: 'Noch nicht bereit', mana: 'Zu wenig Mana', verwurzelt: 'Du wirst festgehalten', ausgerastet: 'Du bist auf hundertachtzig',
  verwirrt: 'Du blickst gerade nicht durch', haendeVoll: 'Du hast die Hände voll', gesperrt: 'In dieser Runde nicht mehr',
};

interface Knopf { f: Faehigkeit | null; wurzel: HTMLElement; bild: HTMLElement; tipp: HTMLElement; zeit: HTMLElement; schleier: HTMLElement; taste: HTMLElement; vorrat: HTMLElement; war: boolean }

/** Leiste unten mit Leben, Mana und Fähigkeiten, dazu die Teams oben und die große Meldung in der Mitte. */
export class Kampfanzeige {
  readonly wurzel = el('div', { class: 'kampfanzeige' });
  private readonly leiste = el('div', { class: 'leiste' });
  private readonly teams = el('div', { class: 'teams' });
  private readonly ansage = el('p', { class: 'ansage' });
  private readonly meldung = el('p', { class: 'meldung', role: 'status' });
  private readonly knoepfe = new Map<Taste, Knopf>();
  private readonly karten = new Map<number, { wurzel: HTMLElement; leben: HTMLElement }>();
  private readonly leben = el('i');
  private readonly schildbalken = el('i', { class: 'schild' });
  private readonly mana = el('i');
  private readonly lebenszahl = el('span');
  private readonly manazahl = el('span');
  /** Heller Schleier, solange du geblendet bist. */
  private readonly blendung = el('div', { class: 'blendung' });
  private readonly uhr = el('time');
  private readonly passivzahl = el('b');
  private readonly passivfeld = el('div', { class: 'faehigkeit passiv', tabIndex: 0 });
  /** Wird gerufen, wenn der Countdown springt oder eine Fähigkeit wieder bereit ist. */
  beiKlang: (was: 'zaehlen' | 'bereit') => void = () => {};
  private meldungUhr = 0;
  private ansageText = '';

  constructor(private readonly portraets: Map<string, string>) {
    this.wurzel.append(this.blendung, this.teams, this.ansage, this.meldung, this.leiste);
  }

  aufbauen(stand: Spielstand, ich: number, einstellungen: Einstellungen): void {
    const e = stand.einheiten[ich];
    const c = championNach(e.champion);
    const { kampf } = c;
    const puls = pulsdaten(e);
    this.knoepfe.clear();
    this.passivfeld.replaceChildren(symbolbild(kampf.passive.symbol, kampf.klasse), this.passivzahl,
      el('div', { class: 'tipp' }, el('strong', {}, kampf.passive.name), el('em', {}, 'Wirkt von selbst'), el('span', {}, kampf.passive.text)));
    const reihe = TASTEN.map((t) => {
      const k: Knopf = {
        f: null, bild: el('span', { class: 'symbol' }), tipp: el('div', { class: 'tipp' }),
        wurzel: el('div', { class: `faehigkeit${t === 'r' ? ' ultimate' : ''}`, tabIndex: 0 }), zeit: el('b'), schleier: el('u'), taste: el('kbd', {}, einstellungen.tasten[t]), vorrat: el('small', { hidden: true }), war: true,
      };
      k.wurzel.append(k.bild, k.schleier, k.zeit, k.vorrat, k.taste, k.tipp);
      this.knoepfe.set(t, k);
      return k.wurzel;
    });
    this.leiste.replaceChildren(
      el('div', { class: 'ich' }, el('img', { src: this.portraets.get(c.id)!, alt: '', draggable: false }), el('strong', {}, c.name)),
      el('div', { class: 'mitte' },
        el('div', { class: 'reihe' }, this.passivfeld, ...reihe),
        el('div', { class: 'balken-gross leben' }, this.leben, this.schildbalken, this.lebenszahl),
        ...(e.werte.mana ? [el('div', { class: `balken-gross mana${puls ? ' puls' : ''}` }, this.mana,
          puls && el('s', { style: `left: ${(puls.ab / e.werte.mana) * 100}%` }), this.manazahl)] : [])));
    this.mana.style.background = '';

    this.karten.clear();
    const karte = (u: Einheit) => {
      const leben = el('i');
      const w = el('div', { class: `karte ${u.id === ich ? 'ich' : u.team === e.team ? 'partner' : 'feind'}` },
        el('img', { src: this.portraets.get(u.champion)!, alt: championNach(u.champion).name, draggable: false }), el('div', {}, leben));
      this.karten.set(u.id, { wurzel: w, leben });
      return w;
    };
    this.teams.replaceChildren(
      el('div', {}, ...stand.einheiten.filter((u) => u.team === e.team).map(karte)), this.uhr,
      el('div', {}, ...stand.einheiten.filter((u) => u.team !== e.team).map(karte)));
    this.meldung.classList.remove('offen');
  }

  tastenAuffrischen(einstellungen: Einstellungen): void {
    for (const [t, k] of this.knoepfe) k.taste.textContent = einstellungen.tasten[t];
  }

  abgelehnt(taste: Taste, grund: Ablehnung): void {
    const k = this.knoepfe.get(taste);
    k?.wurzel.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 });
    this.meldung.textContent = GRUND[grund];
    this.meldung.classList.add('offen');
    window.clearTimeout(this.meldungUhr);
    this.meldungUhr = window.setTimeout(() => this.meldung.classList.remove('offen'), 900);
  }

  private ansagen(text: string, art = ''): void {
    if (text === this.ansageText) return;
    this.ansageText = text;
    if (/^\d+$/.test(text)) this.beiKlang('zaehlen');
    this.ansage.textContent = text;
    this.ansage.className = `ansage ${art}`;
    if (text) this.ansage.animate([{ scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }

  aktualisieren(stand: Spielstand, ich: number, zielt: Taste | null): void {
    const e = stand.einheiten[ich];
    const { kampf, takt } = stand;
    const voll = Math.max(e.werte.leben, e.leben + schild(e));
    this.leben.style.transform = `scaleX(${e.leben / voll})`;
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
    this.blendung.style.opacity = blind ? String(Math.min(1, (blind.bis - takt) / 60)) : '0';
    const { kampf: daten } = championNach(e.champion);
    const p = daten.passive;
    const wartet = p.art === 'beiKontrolle' ? Math.max(0, e.passiv.bis - takt) / 60 : 0;
    this.passivzahl.textContent = wartet ? String(Math.ceil(wartet))
      : p.art === 'gesellschaft' ? String(gesellschaft(stand, e) || '')
      : p.art === 'jederNte' || (p.art === 'stapeln' && takt < e.passiv.bis) ? String(e.passiv.zaehler || '') : '';
    this.passivfeld.classList.toggle('aktiv', (machtPause(stand, e) || gesellschaft(stand, e) >= 3) && kampf.phase === 'laeuft');
    for (const [t, k] of this.knoepfe) {
      const f = faehigkeit(e, t);
      if (f !== k.f) {
        // Verwandlung: anderes Symbol, anderer Text
        if (k.f) k.wurzel.animate([{ rotate: 'y 90deg', filter: 'brightness(2.4)' }, { rotate: 'y 0deg', filter: 'none' }], { duration: 260, easing: 'ease-out' });
        k.f = f;
        k.bild.innerHTML = symbol(f.symbol, daten.klasse);
        k.tipp.replaceChildren(el('strong', {}, f.name), el('em', {}, beschreibung(f, !!puls)), el('span', {}, f.text));
      }
      // Solange du jemanden trägst, läuft hier die Zeit bis zum Wurf
      const wurf = e.traegt?.taste === t ? (e.traegt.bis - takt) / 60 : 0;
      const rest = wurf || Math.max(0, (e.bereitAb[t] - takt) / 60);
      const bereit = rest === 0;
      k.wurzel.classList.toggle('wurf', wurf > 0);
      if (wurf > 0 !== (k.vorrat.className === 'werfen')) {
        k.vorrat.className = wurf > 0 ? 'werfen' : '';
        k.vorrat.textContent = wurf > 0 ? 'Werfen' : '';
        k.vorrat.hidden = !(wurf > 0);
      }
      k.zeit.textContent = bereit ? '' : rest < 1 ? zahl(Math.ceil(rest * 10) / 10) : String(Math.ceil(rest));
      k.schleier.style.setProperty('--rest', wurf ? '0deg' : `${(rest / f.abklingzeit) * 360}deg`);
      k.wurzel.classList.toggle('wartet', !bereit && !wurf);
      k.wurzel.classList.toggle('mana-fehlt', bereit && !bezahlbar(e, f));
      // Diese Fähigkeit bringt den Puls auf hundertachtzig
      k.wurzel.classList.toggle('heiss', !!puls && bereit && !wild && !hat(e, 'verwandelt') && f.kosten > 0 && e.mana + f.kosten >= e.werte.mana);
      k.wurzel.classList.toggle('gesperrt', !lebt(e) || wild || hat(e, 'betaeubt') || hat(e, 'verwirrt') || hat(e, 'getragen') || (!!e.traegt && !wurf));
      k.wurzel.classList.toggle('zielt', zielt === t);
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
    for (const u of stand.einheiten) {
      const k = this.karten.get(u.id)!;
      k.leben.style.transform = `scaleX(${u.leben / u.werte.leben})`;
      k.wurzel.classList.toggle('liegt', !lebt(u));
    }
    const sek = Math.max(0, Math.floor((takt - kampf.beginn) / 60));
    this.uhr.textContent = kampf.phase === 'vorbereitung' ? '0:00' : `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;

    const partner = stand.einheiten.find((u) => u.team === e.team && u.id !== ich);
    if (kampf.phase === 'vorbereitung') this.ansagen(String(Math.ceil((kampf.beginn - takt) / 60)), 'zahl');
    else if (kampf.phase === 'vorbei') this.ansagen(kampf.sieger === e.team ? 'Sieg' : 'Niederlage', kampf.sieger === e.team ? 'sieg' : 'niederlage');
    else if (takt - kampf.beginn < 50) this.ansagen('Kampf!', 'zahl');
    else if (!lebt(e)) {
      this.ansagen(belebbar(e) ? 'Du liegst am Boden. Dein Partner kann dich einmal wiederbeleben.' : 'Du bist für diese Runde ausgeschieden.', 'klein');
    } else if (partner && !lebt(partner)) {
      this.ansagen(belebbar(partner)
        ? 'Dein Partner liegt am Boden. Bleib drei Sekunden in seinem Kreis, um ihn wiederzubeleben.'
        : 'Dein Partner ist für diese Runde ausgeschieden.', 'klein');
    }
    else this.ansagen('');
  }
}

/** Ergebnis nach dem Kampf. */
export function ergebnis(stand: Spielstand, ich: number, portraets: Map<string, string>, knoepfe: HTMLElement[]): HTMLElement {
  const e = stand.einheiten[ich];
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
