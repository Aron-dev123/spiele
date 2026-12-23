import { augmentNach } from '../../daten/augments';
import { type AugmentDaten, ITEMGRUPPEN, type ItemDaten, type Itemgruppe, SELTENHEITEN, wertzeilen } from '../../daten/ausruestung';
import { championNach } from '../../daten/champions';
import { KLASSEN } from '../../daten/faehigkeiten';
import { gastNach } from '../../daten/gaeste';
import { PAKETE, PAKETPREIS, SHOP, UEBERRASCHUNGSPREIS, empfehlungen, itemNach, paketNach, passt } from '../../daten/items';
import { ZAUBER } from '../../daten/zauber';
import { werteBerechnen } from '../../regeln/ausruestung';
import { type Match, type Matchbefehl, RUCKSACK, type Rundenergebnis, type Spieler, TEAMLEBEN, type Team, gastIn, preisFuer, verkaufswert } from '../../regeln/match';
import { el } from './dom';
import { symbolbild, zahl } from './kampfanzeige';

export interface MatchZiele {
  befehl(b: Matchbefehl): void;
  neuesMatch(): void;
  hauptmenue(): void;
  /** Rechnet den Rest des Matchs ohne Zuschauen aus. */
  zumEndstand(): void;
}

/** Was sich im Shop kaufen lässt: ein Item oder einer der beiden Zufallskäufe. */
type Ware = { id: string; name: string; symbol: string; art: string; preis: number; daten: ItemDaten | null; text: string };
const ZUFALLSKAEUFE: Ware[] = [
  { id: 'paket', name: 'Wertepaket', symbol: 'paket', art: 'shop', preis: PAKETPREIS, daten: null, text: 'Ein kleines, zufälliges Plus auf einen deiner Werte. Es braucht keinen Platz im Rucksack und bleibt bis zum Ende des Matchs.' },
  { id: 'ueberraschung', name: 'Überraschung', symbol: 'ueberraschung', art: 'prismatisch', preis: UEBERRASCHUNGSPREIS, daten: null, text: 'Ein zufälliges prismatisches Item, das zu deinem Champion passt. Diese Items gibt es nur hier und durch Augments.' },
];
const WAREN: Ware[] = [...SHOP.map((i): Ware => ({ id: i.id, name: i.name, symbol: i.symbol, art: i.gruppe, preis: i.preis, daten: i, text: i.text })), ...ZUFALLSKAEUFE];

const namen = (m: Match, team: number): string => m.stand.spieler.filter((s) => s.team === team).map((s) => championNach(s.champion).name).join(' und ');

/** Beschreibung eines Items oder Augments mit allen Zeilen. */
function beschreibungVon(t: ItemDaten | AugmentDaten): HTMLElement[] {
  const zeilen: HTMLElement[] = [];
  if (t.werte) zeilen.push(el('ul', { class: 'werte' }, ...wertzeilen(t.werte).map((z) => el('li', {}, z))));
  if (t.text) zeilen.push(el('p', {}, t.text));
  if ('aktiv' in t && t.aktiv) zeilen.push(el('p', { class: 'leise' }, `Abklingzeit ${zahl(t.aktiv.abklingzeit)} Sekunden, Taste je nach Platz im Rucksack.`));
  if (t.eigen?.ersetztF) zeilen.push(el('p', { class: 'leise' }, `Abklingzeit ${ZAUBER[t.eigen.ersetztF].abklingzeit} Sekunden.`));
  return zeilen;
}
const kurztext = (t: ItemDaten | AugmentDaten): string => [t.name, ...wertzeilen(t.werte ?? {}), t.text].filter(Boolean).join('\n');

/** Alles, was zu einem ganzen Match gehört: Teamleben, Shop, Augmentwahl, Rundenergebnis und Endstand. */
export class Matchanzeige {
  /** Liegt über dem Spiel und ist im Kampf bis auf die Teamtafel leer. */
  readonly wurzel = el('section', { class: 'match' });
  private readonly tafel = el('div', { class: 'tafel', ariaLabel: 'Teamleben' });
  private readonly zeilen: { wurzel: HTMLElement; leben: HTMLElement; balken: HTMLElement; marke: HTMLElement }[] = [];
  private readonly vorbereitung = el('div', { class: 'vorbereitung' });
  private readonly runde = el('h2');
  private readonly uhr = el('time');
  private readonly aufgabe = el('p');
  private readonly gold = el('output', { class: 'gold' });
  private readonly shop = el('div', { class: 'shop' });
  private readonly wahl = el('div', { class: 'augmentwahl' });
  private readonly erklaerung = el('div', { class: 'ware' });
  private readonly gegner = el('div', { class: 'paarung' });
  private readonly gast = el('div', { class: 'gast' });
  private readonly rucksack = el('div', { class: 'rucksack' });
  private readonly augments = el('div', { class: 'augmentreihe' });
  private readonly eigeneWerte = el('dl', { class: 'eigenwerte' });
  private readonly bereit = el('button', { type: 'button', class: 'haupt' }, 'Bereit');
  private readonly zurueck = el('button', { type: 'button', class: 'neben' }, 'Zurücknehmen');
  private readonly kacheln = new Map<string, { wurzel: HTMLButtonElement; preis: HTMLElement; ware: Ware }>();
  private readonly schicht = el('div', { class: 'schleier' });
  private readonly blatt = el('div', { class: 'schleier uebersicht' });
  private readonly zuschauer = el('p', { class: 'zuschauer' });
  private stand = '';
  private angebot = '';
  private letzteZahl = 0;
  private gezeigt: Ware | null = null;
  /** Läuft der Countdown in die letzten Sekunden? */
  beiKlang: (was: 'zaehlen') => void = () => {};

  /** Freie Stelle neben dem Shop. Hier zeigt die Kamera in der Vorbereitung die eigene Figur. */
  readonly buehne = el('div', { class: 'buehne' });

  constructor(private readonly portraets: Map<string, string>, private readonly ich: number, private readonly ziele: MatchZiele) {
    this.bereit.onclick = () => ziele.befehl({ art: 'bereit', platz: ich });
    this.zurueck.onclick = () => ziele.befehl({ art: 'zuruecknehmen', platz: ich });
    const alle = el('button', { type: 'button', class: 'neben', onclick: () => this.blaettern(true) }, 'Alle Teams');
    this.vorbereitung.append(
      el('header', {}, el('div', {}, this.runde, this.aufgabe), this.uhr),
      el('div', { class: 'links' }, this.shop, this.wahl),
      el('aside', {}, el('div', { class: 'oben' }, this.gegner, this.gast), this.buehne,
        el('div', { class: 'unten' }, this.gold, this.eigeneWerte, this.augments, this.rucksack, el('div', { class: 'knoepfe' }, alle, this.zurueck, this.bereit))));
    this.wurzel.append(this.vorbereitung, this.tafel, this.zuschauer, this.schicht, this.blatt);
    this.blatt.onclick = () => this.blaettern(false);
  }

  private bild(champion: string, klasse = ''): HTMLElement {
    const c = championNach(champion);
    return el('img', { src: this.portraets.get(champion)!, alt: c.name, title: c.name, class: klasse, draggable: false });
  }

  aufbauen(m: Match): void {
    const mein = m.spieler(this.ich).team;
    this.zeilen.length = 0;
    this.stand = this.angebot = '';
    this.gezeigt = null;
    // Das eigene Team steht immer oben
    const teams = [...m.stand.teams].sort((a, b) => Number(b.nr === mein) - Number(a.nr === mein) || a.nr - b.nr);
    this.tafel.replaceChildren(...teams.map((t) => {
      const z = { leben: el('b'), balken: el('i'), marke: el('em'), wurzel: el('div', { class: `mannschaft${t.nr === mein ? ' mein' : ''}`, title: namen(m, t.nr) }) };
      z.wurzel.append(...m.stand.spieler.filter((s) => s.team === t.nr).map((s) => this.bild(s.champion)), el('div', {}, z.leben, z.marke, el('u', {}, z.balken)));
      this.zeilen[t.nr] = z;
      return z.wurzel;
    }));
    this.shopBauen(m);
    this.schliessen();
    this.blaettern(false);
  }

  private shopBauen(m: Match): void {
    const s = m.spieler(this.ich);
    const c = championNach(s.champion);
    const tipp = empfehlungen(c);
    this.kacheln.clear();
    const kachel = (w: Ware) => {
      const preis = el('small', {}, String(w.preis));
      const gut = !w.daten || passt(w.daten, c);
      const k = el('button', { type: 'button', class: `kachel${gut ? '' : ' unpassend'}`, ariaLabel: `${w.name}, ${w.preis} Gold` },
        symbolbild(w.symbol, w.art), el('span', {}, w.name), preis, tipp.includes(w.id) && el('em', { title: 'Passt besonders gut zu dir' }, '★'));
      k.onmouseenter = k.onfocus = () => this.zeigen(w, m);
      k.onclick = () => {
        this.zeigen(w, m);
        this.ziele.befehl(w.id === 'paket' || w.id === 'ueberraschung' ? { art: w.id, platz: this.ich } : { art: 'kaufen', platz: this.ich, item: w.id });
      };
      this.kacheln.set(w.id, { wurzel: k, preis, ware: w });
      return k;
    };
    const gruppe = (titel: string, waren: Ware[]) => el('section', {}, el('h3', {}, titel), el('div', {}, ...waren.map(kachel)));
    const gruppen = (Object.keys(ITEMGRUPPEN) as Itemgruppe[]).filter((g) => g !== 'prismatisch');
    const regale = gruppen.map((g) => gruppe(ITEMGRUPPEN[g], WAREN.filter((w) => w.art === g && w.daten)));
    // Die Zufallskäufe füllen rechts unten die letzte Reihe auf
    regale[regale.length - 1].append(el('section', { class: 'zufall' }, el('h3', {}, 'Zufall'), el('div', {}, ...ZUFALLSKAEUFE.map(kachel))));
    this.shop.replaceChildren(
      el('div', { class: 'regale' }, ...regale),
      this.erklaerung);
    this.zeigen(WAREN.find((w) => w.id === tipp[0])!, m);
  }

  /** Erklärt eine Ware unter dem Regal. */
  private zeigen(w: Ware, m: Match): void {
    this.gezeigt = w;
    const s = m.spieler(this.ich);
    const c = championNach(s.champion);
    const preis = preisFuer(s, w.preis);
    const hinweis = w.daten && s.items.includes(w.id) ? 'Hast du schon.'
      : s.items.length >= RUCKSACK && w.id !== 'paket' ? 'Dein Rucksack ist voll. Ein Klick auf ein Item darin verkauft es.'
      : s.gold < preis ? `Dir fehlen ${preis - s.gold} Gold.`
      : w.daten && !passt(w.daten, c) ? `Bringt ${KLASSEN[c.kampf.klasse]} wenig.` : 'Klicken zum Kaufen.';
    this.erklaerung.replaceChildren(symbolbild(w.symbol, w.art), el('div', {},
      el('strong', {}, w.name, el('i', {}, `${preis} Gold`)), ...(w.daten ? beschreibungVon(w.daten) : [el('p', {}, w.text)]), el('p', { class: 'leise' }, hinweis)));
  }

  /** Erklärt ein Item im Rucksack. */
  private itemZeigen(id: string): void {
    const i = itemNach(id);
    this.gezeigt = null;
    this.erklaerung.replaceChildren(symbolbild(i.symbol, i.gruppe), el('div', {},
      el('strong', {}, i.name, el('i', {}, 'In deinem Rucksack')), ...beschreibungVon(i), el('p', { class: 'leise' }, `Klicken verkauft es für ${verkaufswert(id)} Gold.`)));
  }

  private kaputt(m: Match): string {
    const s = m.spieler(this.ich);
    return [m.stand.phase, m.stand.runde, s.gold, s.items, s.pakete, s.augments, s.bereit, s.kaeufe.length, s.angebot?.ids].join('|');
  }

  /** Je Bild aufrufen. `kampfNr`: der gezeigte Kampf, `zuschauen`: nicht der eigene. */
  aktualisieren(m: Match, kampfNr: number | null, zuschauen: boolean): void {
    const { stand } = m;
    const s = m.spieler(this.ich);
    const raus = stand.teams[s.team].platzierung !== null;
    const phase = stand.phase;
    this.wurzel.dataset.phase = phase;
    this.vorbereitung.classList.toggle('offen', phase === 'vorbereitung');
    const sek = stand.bis === null ? 0 : Math.max(0, Math.ceil((stand.bis - stand.takt) / 60));
    this.uhr.textContent = String(sek);
    this.uhr.classList.toggle('knapp', sek <= 5);
    if (phase === 'vorbereitung' && sek !== this.letzteZahl && sek <= 5 && sek > 0 && !raus) this.beiKlang('zaehlen');
    this.letzteZahl = sek;
    this.zuschauer.hidden = phase !== 'kampf' || !zuschauen;
    if (!this.zuschauer.hidden && kampfNr !== null) {
      const [a, b] = stand.paarungen[kampfNr];
      this.zuschauer.textContent = `Du schaust zu: ${namen(m, a)} gegen ${namen(m, b)}`;
    }
    const jetzt = this.kaputt(m);
    if (jetzt === this.stand) return;
    this.stand = jetzt;
    this.tafelAuffrischen(m);
    if (phase === 'vorbereitung') this.vorbereitungAuffrischen(m, s, raus);
  }

  private tafelAuffrischen(m: Match): void {
    const { stand } = m;
    const mein = m.spieler(this.ich).team;
    const meins = stand.paarungen.find((p) => p.includes(mein));
    for (const t of stand.teams) {
      const z = this.zeilen[t.nr];
      const raus = t.platzierung !== null && t.leben <= 0;
      z.leben.textContent = raus ? `Platz ${t.platzierung}` : String(t.leben);
      z.balken.style.transform = `scaleX(${t.leben / TEAMLEBEN})`;
      z.wurzel.classList.toggle('raus', raus);
      const gegen = t.nr !== mein && !!meins?.includes(t.nr) && (stand.phase === 'vorbereitung' || stand.phase === 'kampf');
      z.wurzel.classList.toggle('dran', gegen);
      z.marke.textContent = raus ? '' : t.nr === mein ? 'Ihr' : gegen ? 'Gegner' : stand.freilos === t.nr ? 'Pause' : '';
    }
  }

  private vorbereitungAuffrischen(m: Match, s: Spieler, raus: boolean): void {
    const { stand } = m;
    const c = championNach(s.champion);
    this.vorbereitung.classList.toggle('zuschauend', raus);
    this.runde.textContent = `Runde ${stand.runde}`;
    this.aufgabe.textContent = raus ? 'Die anderen kaufen ein, gleich geht es weiter.' : s.angebot ? 'Such dir ein Augment aus.' : s.bereit ? 'Gleich geht es los.' : 'Kauf ein, solange die Zeit läuft.';
    this.gegnerZeigen(m, s.team);
    this.gastZeigen(m);
    const kennung = s.angebot ? `${stand.runde}-${s.angebot.ids}` : '';
    this.shop.hidden = !!s.angebot || raus;
    this.wahl.hidden = !s.angebot && !raus;
    if (raus) {
      this.wahl.className = 'augmentwahl aus';
      this.wahl.replaceChildren(el('h2', {}, `Platz ${stand.teams[s.team].platzierung}`), el('p', {}, 'Für euch ist das Match vorbei. Du kannst weiter zuschauen oder gleich zum Endstand springen.'), this.ausKnoepfe());
      this.angebot = '';
    } else if (kennung && kennung !== this.angebot) this.angebotZeigen(s);
    this.angebot = kennung;
    if (raus) return;

    this.gold.replaceChildren(el('b', {}, String(s.gold)), ' Gold');
    for (const { wurzel, preis, ware } of this.kacheln.values()) {
      const kostet = preisFuer(s, ware.preis);
      preis.textContent = String(kostet);
      const da = s.items.includes(ware.id);
      wurzel.classList.toggle('gekauft', da);
      wurzel.classList.toggle('zu-teuer', !da && s.gold < kostet);
      wurzel.disabled = s.bereit;
    }
    if (this.gezeigt) this.zeigen(this.gezeigt, m);
    const faecher = Array.from({ length: RUCKSACK }, (_, i) => {
      const id = s.items[i];
      if (!id) return el('span', { class: 'leer' }, el('small', {}, String(i + 1)));
      const d = itemNach(id);
      const k = el('button', { type: 'button', ariaLabel: `${d.name} verkaufen`, disabled: s.bereit }, symbolbild(d.symbol, d.gruppe), el('small', {}, String(i + 1)));
      k.onmouseenter = k.onfocus = () => this.itemZeigen(id);
      k.onclick = () => this.ziele.befehl({ art: 'verkaufen', platz: this.ich, fach: i });
      return k;
    });
    this.rucksack.replaceChildren(...faecher);
    this.augments.replaceChildren(...s.augments.map((id) => {
      const a = augmentNach(id);
      return el('span', { title: kurztext(a), class: a.seltenheit }, symbolbild(a.symbol, a.seltenheit));
    }), ...PAKETE.flatMap((p) => {
      const n = s.pakete.filter((x) => x === p.id).length;
      return n ? [el('span', { class: 'paketzahl', title: wertzeilen(paketNach(p.id).werte).join('\n') }, `${n}× ${p.name}`)] : [];
    }));
    const w = werteBerechnen(c, m.ausstattung(s));
    const felder: [string, string][] = [
      ['Stufe', String(stand.runde)], ['Leben', String(w.leben)], [w.macht ? 'Zaubermacht' : 'Angriff', String(Math.round(w.macht || w.angriff))],
      ['Rüstung', String(Math.round(w.ruestung))], ['Magieschutz', String(Math.round(w.widerstand))], ['Lauftempo', zahl(w.tempo)],
    ];
    this.eigeneWerte.replaceChildren(...felder.flatMap(([k, v]) => [el('div', {}, el('dt', {}, k), el('dd', {}, v))]));
    this.zurueck.disabled = !s.kaeufe.length || s.bereit;
    this.bereit.disabled = !!s.angebot || s.bereit;
    this.bereit.textContent = s.bereit ? 'Du bist bereit' : 'Bereit';
  }

  private ausKnoepfe(): HTMLElement {
    return el('div', { class: 'knoepfe' }, el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.zumEndstand() }, 'Zum Endstand'),
      el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.hauptmenue() }, 'Zum Hauptmenü'));
  }

  private gegnerZeigen(m: Match, mein: number): void {
    const { stand } = m;
    const paar = stand.paarungen.find((p) => p.includes(mein));
    if (!paar) {
      const text = stand.teams[mein].platzierung === null ? 'Ihr setzt diese Runde aus und verliert dabei nichts.' : `${stand.paarungen.map((p) => p.map((t) => namen(m, t)).join(' gegen ')).join('. ')}.`;
      this.gegner.replaceChildren(el('p', {}, text));
      return;
    }
    const gegen = paar.find((t) => t !== mein)!;
    this.gegner.replaceChildren(el('h3', {}, 'Ihr spielt gegen'), ...stand.spieler.filter((s) => s.team === gegen).map((s) => {
      const c = championNach(s.champion);
      return el('div', {}, this.bild(s.champion), el('strong', {}, c.name, el('small', {}, KLASSEN[c.kampf.klasse])), this.kleineItems(s));
    }));
  }

  private kleineItems(s: Spieler): HTMLElement {
    return el('span', { class: 'kleinkram' }, ...s.items.map((id) => {
      const d = itemNach(id);
      const e = symbolbild(d.symbol, d.gruppe);
      e.title = kurztext(d);
      return e;
    }));
  }

  private gastZeigen(m: Match): void {
    const { stand } = m;
    const heute = gastIn(stand, stand.runde);
    let naechste = stand.runde;
    while (!gastIn(stand, naechste)) naechste++;
    const g = gastNach(gastIn(stand, naechste)!);
    this.gast.classList.toggle('heute', !!heute);
    this.gast.replaceChildren(el('img', { src: this.portraets.get(g.id)!, alt: '', draggable: false }),
      el('div', {}, el('h3', {}, heute ? 'Heute zu Gast' : `Zu Gast in Runde ${naechste}`), el('strong', {}, g.name), el('p', {}, g.regel)));
  }

  private angebotZeigen(s: Spieler): void {
    const { seltenheit, ids, gewuerfelt } = s.angebot!;
    const karten = ids.map((id, i) => {
      const a = augmentNach(id);
      return el('button', { type: 'button', class: `augmentkarte ${seltenheit}`, onclick: () => this.ziele.befehl({ art: 'augmentWaehlen', platz: this.ich, wahl: i }) },
        symbolbild(a.symbol, seltenheit), el('strong', {}, a.name), el('span', {}, a.text), ...(a.werte ? [el('ul', { class: 'werte' }, ...wertzeilen(a.werte).map((z) => el('li', {}, z)))] : []));
    });
    this.wahl.className = 'augmentwahl';
    this.wahl.replaceChildren(
      el('div', { class: `titelzeile ${seltenheit}` }, el('h3', {}, SELTENHEITEN[seltenheit]), el('p', {}, 'Alle bekommen diesmal Augments dieser Seltenheit. Was du nimmst, bleibt bis zum Ende des Matchs.')),
      el('div', { class: 'karten' }, ...karten),
      el('button', { type: 'button', class: 'neben', disabled: gewuerfelt, onclick: () => this.ziele.befehl({ art: 'neuWuerfeln', platz: this.ich }) }, gewuerfelt ? 'Schon neu gewürfelt' : 'Einmal neu würfeln'));
  }

  schliessen(): void {
    this.schicht.classList.remove('offen');
    this.schicht.replaceChildren();
  }

  get ergebnisOffen(): boolean {
    return this.schicht.classList.contains('offen');
  }

  /** Ergebnis der Runde mit dem Teamleben vorher und nachher. */
  rundenergebnis(m: Match): void {
    const { stand } = m;
    const v = stand.verlauf.at(-1) as Rundenergebnis;
    const mein = stand.teams[m.spieler(this.ich).team];
    const mein2 = v.kaempfe.find((k) => k.teams.includes(mein.nr));
    const raus = mein.platzierung !== null;
    const geradeRaus = mein.ausIn === v.runde;
    const titel = geradeRaus ? `Ausgeschieden, Platz ${mein.platzierung}` : !mein2 ? `Runde ${v.runde} ist vorbei` : mein2.sieger === mein.nr ? 'Runde gewonnen' : 'Runde verloren';
    const verlust = (t: Team) => v.kaempfe.find((k) => k.teams.includes(t.nr) && k.sieger !== t.nr)?.verlust ?? 0;
    const zeilen = [...stand.teams].filter((t) => t.platzierung === null || t.ausIn === v.runde).sort((a, b) => b.leben - a.leben || (a.platzierung ?? 0) - (b.platzierung ?? 0)).map((t) => {
      const balken = el('i', { style: `transform: scaleX(${t.leben / TEAMLEBEN})` });
      const weg = verlust(t);
      balken.animate([{ transform: `scaleX(${Math.min(TEAMLEBEN, t.leben + weg) / TEAMLEBEN})` }, { transform: `scaleX(${t.leben / TEAMLEBEN})` }], { duration: 900, delay: 350, fill: 'backwards', easing: 'cubic-bezier(.3,0,.2,1)' });
      return el('div', { class: `teamzeile${t.nr === mein.nr ? ' mein' : ''}${t.platzierung !== null ? ' raus' : ''}` },
        ...stand.spieler.filter((s) => s.team === t.nr).map((s) => this.bild(s.champion)), el('strong', {}, namen(m, t.nr), el('small', {}, v.freilos === t.nr ? 'Hat ausgesetzt' : weg ? 'Verloren' : 'Gewonnen')),
        el('u', {}, balken), el('em', {}, weg ? `−${weg}` : ''), el('b', {}, t.platzierung !== null ? `Platz ${t.platzierung}` : String(t.leben)));
    });
    const weiter = el('button', { type: 'button', class: raus ? 'neben' : 'haupt', onclick: () => {
      this.ziele.befehl({ art: 'bereit', platz: this.ich });
      if (raus) this.schliessen();
    } }, raus ? 'Weiter zuschauen' : 'Weiter');
    this.schicht.replaceChildren(el('div', { class: 'fenster rundenergebnis', role: 'dialog', ariaLabel: 'Rundenergebnis' },
      el('h2', { class: mein2?.sieger === mein.nr ? 'sieg' : 'niederlage' }, titel), el('div', {}, ...zeilen),
      el('div', { class: 'knoepfe' }, raus && el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.zumEndstand() }, 'Zum Endstand'), weiter)));
    this.schicht.classList.add('offen');
    this.schicht.querySelector<HTMLButtonElement>('.haupt')!.focus({ preventScroll: true });
  }

  /** Alle acht Spieler, nach Platzierung oder Teamleben sortiert. */
  private tabelle(m: Match): HTMLElement {
    const { stand } = m;
    const mein = m.spieler(this.ich).team;
    const hoechster = Math.max(1, ...stand.spieler.map((s) => s.statistik.schaden));
    const teams = [...stand.teams].sort((a, b) => (a.platzierung ?? 0) - (b.platzierung ?? 0) || b.leben - a.leben);
    return el('table', { class: 'endtabelle' },
      el('thead', {}, el('tr', {}, ...['Platz', '', 'Items', 'Augments', 'Schaden', 'Erlitten', 'Geheilt', 'Kills'].map((t) => el('th', { scope: 'col' }, t)))),
      ...teams.map((t) => el('tbody', { class: `${t.nr === mein ? 'mein' : ''}${t.platzierung !== null && t.platzierung > 1 ? ' raus' : ''}` },
        ...stand.spieler.filter((s) => s.team === t.nr).map((s, i) => {
          const c = championNach(s.champion);
          const q = s.statistik;
          return el('tr', { class: s.platz === this.ich ? 'ich' : '' },
            i === 0 && el('td', { class: 'platz', rowSpan: 2 }, t.platzierung !== null ? `${t.platzierung}.` : String(t.leben), t.platzierung === null && el('small', {}, 'Leben')),
            el('th', { scope: 'row' }, this.bild(s.champion), el('span', {}, c.name, el('small', {}, KLASSEN[c.kampf.klasse]))),
            el('td', {}, this.kleineItems(s)),
            el('td', {}, el('span', { class: 'kleinkram' }, ...s.augments.map((id) => {
              const a = augmentNach(id);
              const e = symbolbild(a.symbol, a.seltenheit);
              e.title = kurztext(a);
              return e;
            }))),
            el('td', {}, el('span', { class: 'anteil', style: `--a: ${(q.schaden / hoechster) * 100}%` }, String(Math.round(q.schaden)))),
            el('td', {}, String(Math.round(q.erlitten))), el('td', {}, String(Math.round(q.heilung))), el('td', {}, String(q.kills)));
        }))));
  }

  /** Übersicht über alle Teams, im Kampf solange Tab gedrückt ist. */
  blaettern(an: boolean, m?: Match): void {
    this.blatt.classList.toggle('offen', an);
    if (!an) return void this.blatt.replaceChildren();
    const match = m ?? this.uebersichtVon();
    if (match) this.blatt.replaceChildren(el('div', { class: 'fenster endstand', role: 'dialog', ariaLabel: 'Alle Teams' }, el('h2', {}, `Runde ${match.stand.runde}`), this.tabelle(match)));
  }
  /** Liefert das laufende Match für den Knopf „Alle Teams“. */
  uebersichtVon: () => Match | null = () => null;

  get uebersichtOffen(): boolean {
    return this.blatt.classList.contains('offen');
  }

  endstand(m: Match): void {
    const platz = m.stand.teams[m.spieler(this.ich).team].platzierung!;
    this.schicht.replaceChildren(el('div', { class: 'fenster endstand', role: 'dialog', ariaLabel: 'Endstand' },
      el('h2', { class: platz === 1 ? 'sieg' : 'niederlage' }, platz === 1 ? 'Ihr habt gewonnen' : `Platz ${platz}`),
      el('p', {}, `${m.stand.runde} Runden, ${Math.round(m.stand.takt / 3600)} Minuten`), this.tabelle(m),
      el('div', { class: 'knoepfe' }, el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.neuesMatch() }, 'Neues Match'),
        el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.hauptmenue() }, 'Zum Hauptmenü'))));
    this.schicht.classList.add('offen');
    this.schicht.querySelector<HTMLButtonElement>('.haupt')!.focus({ preventScroll: true });
  }
}
