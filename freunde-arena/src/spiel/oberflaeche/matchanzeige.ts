import { HOECHSTSTUFE, augmentNach } from '../../daten/augments';
import { type ItemDaten, SELTENHEITEN, wertzeilen } from '../../daten/ausruestung';
import { championNach } from '../../daten/champions';
import type { ChampionDaten } from '../../daten/champions/typen';
import { KLASSEN, type Klasse } from '../../daten/faehigkeiten';
import { gastNach } from '../../daten/gaeste';
import { karteFuer } from '../../daten/geschenke';
import { karteNach } from '../../daten/karten';
import { PAKETE, PAKETPREIS, SHOP, TUETENPREIS, UEBERRASCHUNGSPREIS, empfehlungen, istSchuh, itemNach, paketNach, passt, schuhtipp } from '../../daten/items';
import { ZAUBER } from '../../daten/zauber';
import { werteBerechnen } from '../../regeln/ausruestung';
import { budgettipps } from '../../regeln/einkauf';
import { AUGMENTRUNDEN, type Angebot, GESCHENKRUNDEN, GOLD, PAKETRUNDEN, type Match, type Matchbefehl, RUCKSACK, type Rundenergebnis, type Spieler, TEAMLEBEN, type Team, WAHLRUNDEN, goldIn, karteIn, preisFuer, verkaufswert, wuerfelbar } from '../../regeln/match';
import { el } from './dom';
import { Grundwerte } from './grundwerte';
import { aufgabeOffen, augmentbild, sterne, symbolbild, zahl } from './kampfanzeige';

export interface MatchZiele {
  befehl(b: Matchbefehl): void;
  neuesMatch(): void;
  /** Mit anderen Menschen: zurück zur Team- und Championwahl. */
  zumRaum(): void;
  hauptmenue(): void;
  /** Rechnet den Rest des Matchs ohne Zuschauen aus. */
  zumEndstand(): void;
}

/** Was sich im Shop kaufen lässt: ein Item oder einer der drei Zufallskäufe. */
type Ware = { id: string; name: string; symbol: string; art: string; preis: number; daten: ItemDaten | null; text: string; kurz?: string };
const ZUFALLSKAEUFE = [
  { id: 'paket', name: 'Wertepaket', symbol: 'paket', art: 'shop', preis: PAKETPREIS, daten: null, kurz: 'Ein Plus auf deine Werte', text: 'Drei zufällige Zuschläge auf deine Werte, einen davon nimmst du. Er braucht keinen Platz im Rucksack und bleibt bis zum Ende des Matchs.' },
  { id: 'tuete', name: 'Wundertüte', symbol: 'tuete', art: 'gold', preis: TUETENPREIS, daten: null, kurz: 'Drei große Items zur Wahl', text: 'Drei zufällige große Items aus dem Shop, die zu dir passen, und billiger als aus dem Regal. Eines nimmst du, jede Karte darfst du einmal neu würfeln.' },
  { id: 'ueberraschung', name: 'Überraschung', symbol: 'ueberraschung', art: 'prismatisch', preis: UEBERRASCHUNGSPREIS, daten: null, kurz: 'Drei prismatische Items zur Wahl', text: 'Drei zufällige prismatische Items, die zu dir passen. Eines nimmst du, jede Karte darfst du einmal neu würfeln. Im Regal stehen diese Items nicht.' },
] as const satisfies readonly Ware[];
const WAREN: readonly Ware[] = [...SHOP.map((i): Ware => ({
  id: i.id, name: i.name, symbol: i.symbol, art: i.gruppe, preis: i.preis, daten: i, text: i.text,
  // Schuhe unterscheiden sich nur in den Werten, also stehen die gleich dabei
  kurz: istSchuh(i.id) ? wertzeilen(i.werte!).join('\n') : undefined,
})), ...ZUFALLSKAEUFE];

interface Kachel { wurzel: HTMLButtonElement; preis: HTMLElement; ware: Ware }
type Regal = 'tipp' | Klasse | 'schuhe' | 'alle';
const REGALE: Record<Regal, string> = {
  tipp: 'Empfohlen', kaempfer: KLASSEN.kaempfer, schuetze: KLASSEN.schuetze, assassine: KLASSEN.assassine, magier: KLASSEN.magier,
  tank: KLASSEN.tank, unterstuetzer: KLASSEN.unterstuetzer, schuhe: 'Schuhe', alle: 'Alle',
};
/** Schuhe stehen nur in ihrem eigenen Regal, auch nicht unter „Alle“. */
function imRegal(r: Regal, i: ItemDaten, c: ChampionDaten): boolean {
  if (r === 'schuhe' || istSchuh(i.id)) return r === 'schuhe' && istSchuh(i.id);
  return r === 'alle' || (r === 'tipp' ? passt(i, c) : !i.klassen || i.klassen.includes(r));
}

const namen = (m: Match, team: number): string => m.stand.spieler.filter((s) => s.team === team).map((s) => championNach(s.champion).name).join(' und ');

/** Was es in dieser Runde für alle gibt, für den Rundenplan am linken Rand. */
function rundeBringt(runde: number): { art: 'gold' | 'augment' | 'gast'; text: string } {
  const gold = goldIn(runde);
  if (WAHLRUNDEN.includes(runde)) return { art: 'gast', text: runde === GESCHENKRUNDEN.item ? 'Gaststar und Item' : 'Gaststar, Geschenk und Werkstatt' };
  if (PAKETRUNDEN.includes(runde)) return { art: 'augment', text: 'Augment und Paket' };
  if (AUGMENTRUNDEN.includes(runde)) return { art: 'augment', text: gold ? `Augment, ${gold} Gold` : 'Augment' };
  return { art: 'gold', text: gold ? `${gold} Gold` : 'Nur einkaufen' };
}

/** Beschreibung eines Items oder Augments mit allen Zeilen. */
function beschreibungVon(t: ItemDaten | ReturnType<typeof augmentNach>): HTMLElement[] {
  const zeilen: HTMLElement[] = [];
  if (t.werte) zeilen.push(el('ul', { class: 'werte' }, ...wertzeilen(t.werte).map((z) => el('li', {}, z))));
  if (t.text) zeilen.push(el('p', {}, t.text));
  if ('aktiv' in t && t.aktiv) zeilen.push(el('p', { class: 'leise' }, `Abklingzeit ${zahl(t.aktiv.abklingzeit)} Sekunden, Taste je nach Platz im Rucksack.`));
  if ('stufen' in t) {
    const lohn = t.aufgabe?.item;
    if (aufgabeOffen(t)) zeilen.push(el('p', { class: 'auftrag' }, el('b', {}, 'Aufgabe'), t.aufgabe!.auftrag), el('p', { class: 'neu' }, el('b', {}, 'Dafür'), lohn ? `${wertzeilen(itemNach(lohn).werte!).join(', ')}` : t.stufen[0].neu));
    else if (t.neu) zeilen.push(el('p', { class: 'neu' }, el('b', {}, t.aufgabe ? 'Geschafft' : `Stufe ${t.stufe}`), t.neu));
  }
  if (t.eigen?.ersetztF) zeilen.push(el('p', { class: 'leise' }, `Abklingzeit ${ZAUBER[t.eigen.ersetztF].abklingzeit} Sekunden.`));
  return zeilen;
}
const kurztext = (t: ItemDaten): string => [t.name, ...wertzeilen(t.werte ?? {}), t.text].filter(Boolean).join('\n');

/** Was auf einer Karte steht, egal ob Augment, Item, Wertepaket oder Geschenk. */
function karteninhalt(a: Angebot, id: string): { klasse: string; symbol: string; ton: string; name: string; marke?: HTMLElement | false; zeilen: HTMLElement[] } {
  if (a.art === 'paket') {
    const p = paketNach(id);
    return { klasse: `${a.seltenheit} paket`, symbol: p.symbol, ton: a.seltenheit, name: p.name, zeilen: [el('ul', { class: 'werte' }, ...wertzeilen(p.werte).map((z) => el('li', {}, z)))] };
  }
  if (a.art === 'item') {
    const t = itemNach(id);
    return { klasse: a.seltenheit, symbol: t.symbol, ton: t.gruppe, name: t.name, zeilen: beschreibungVon(t) };
  }
  if (a.art === 'geschenk' || a.art === 'werkstatt') {
    const k = karteFuer(id);
    return { klasse: `${a.seltenheit} geschenk`, symbol: k.symbol, ton: a.seltenheit, name: k.name, zeilen: [el('p', {}, k.text), ...(id === 'platz' ? [el('p', { class: 'neu' }, el('b', {}, 'Diesmal'), SELTENHEITEN[a.seltenheit])] : [])] };
  }
  const t = augmentNach(id);
  const steigt = t.stufe > 1 && a.art !== 'abgeben';
  return { klasse: `${t.seltenheit}${steigt ? ' steigt' : ''}`, symbol: t.symbol, ton: t.seltenheit, name: t.name, marke: !t.aufgabe && sterne(t.stufe), zeilen: beschreibungVon(t) };
}

/** Überschrift und Erklärung über den Karten. */
function kartentitel(s: Spieler, a: Angebot): [string, string] {
  const steigt = a.art === 'augment' && a.ids.some((id) => augmentNach(id).stufe > 1);
  switch (a.art) {
    case 'augment':
      if (s.mutprobe && !s.augments.length) return [`Mutprobe: Du spielst ${championNach(s.champion).name}`, 'Dafür hast du zwei Extrawürfe, und nach dem ersten Augment bekommst du ein Wertepaket.'];
      return [SELTENHEITEN[a.seltenheit], steigt
        ? `Nimm ein neues Augment oder verbessere eines, das du schon hast${a.seltenheit === 'prismatisch' ? ', diesmal um zwei Stufen' : ''}. Jede Karte lässt sich einmal neu würfeln.`
        : 'Alle bekommen diesmal Augments dieser Seltenheit. Was du nimmst, bleibt bis zum Ende des Matchs. Jede Karte lässt sich einmal neu würfeln.'];
    case 'paket':
      return [a.seltenheit === 'silber' ? 'Wertepaket' : 'Großes Wertepaket', 'Der Zuschlag bleibt bis zum Ende des Matchs und braucht keinen Platz im Rucksack.'];
    case 'item':
      return [a.seltenheit === 'gold' ? 'Großes Item' : 'Prismatisches Item', `${s.kaeufe.at(-1)?.offen ? '' : 'Das gibt es geschenkt. '}Such dir eines aus. Jede Karte lässt sich einmal neu würfeln.`];
    case 'geschenk':
      return ['Geschenke', 'Zum zweiten Gaststar bekommt jeder ein Geschenk. Such dir eines aus.'];
    case 'werkstatt':
      return ['Werkstatt', a.ids.length > 1 ? 'Einmal im Match darfst du an deinen Augments schrauben: eines dazu oder eines ganz nach oben.' : 'Einmal im Match bekommst du hier ein Augment zusätzlich.'];
    case 'abgeben':
      return ['Umbau: Welches gibst du her?', `Dafür steigt gleich ein anderes auf Stufe ${HOECHSTSTUFE}. Mit „Zurücknehmen“ geht es zurück an die Werkbank.`];
    case 'aufwerten':
      return a.weg ? [`Umbau: Welches steigt auf Stufe ${HOECHSTSTUFE}?`, `Dafür gibst du „${augmentNach(a.weg).name}“ her. Mit „Zurücknehmen“ geht es zurück an die Werkbank.`]
        : ['Aufwertung', 'Eines deiner Augments steigt eine Stufe. Welches?'];
  }
}

/** Sagt neben der Uhr, wie viele Kartenrunden noch kommen. */
function kartenhinweis(s: Spieler): string {
  const danach = s.wartend.length;
  const zahlwort = ['', 'eine Auswahl', 'zwei', 'drei', 'vier'][danach] ?? String(danach);
  return `${s.angebot!.ids.length > 1 ? 'Such dir eine Karte aus' : 'Nimm die Karte'}${danach ? `, danach ${danach > 1 ? 'kommen' : 'kommt'} noch ${zahlwort}` : ''}.`;
}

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
  private readonly gaeste = el('div', { class: 'gaeste' });
  private readonly rucksack = el('div', { class: 'rucksack' });
  private readonly augments = el('div', { class: 'augmentreihe' });
  private readonly eigeneWerte = new Grundwerte();
  private readonly bereit = el('button', { type: 'button', class: 'haupt' }, 'Bereit');
  private readonly zurueck = el('button', { type: 'button', class: 'neben' }, 'Zurücknehmen');
  private readonly kacheln = new Map<string, Kachel>();
  /** Drei Vorschläge zum Gold von jetzt, oben unter „Empfohlen“. */
  private readonly budget = el('div', { class: 'budget' });
  private budgetkacheln: Kachel[] = [];
  private budgetstand = '';
  private budgetkachel: (id: string) => Kachel = () => { throw new Error('Der Shop ist noch nicht aufgebaut.'); };
  private readonly regal = el('div', { class: 'regal' });
  private readonly regalreiter = el('div', { class: 'warenreiter', role: 'tablist' });
  private readonly schicht = el('div', { class: 'schleier' });
  private readonly blatt = el('div', { class: 'schleier uebersicht' });
  private readonly zuschauer = el('p', { class: 'zuschauer' });
  private readonly plan = el('ol', { class: 'rundenplan', ariaLabel: 'Was die nächsten Runden bringen' });
  private stand = '';
  private angebot = '';
  /** Karten, die zuletzt auf dem Tisch lagen. Neue drehen sich herein. */
  private karten: string[] = [];
  /** Geschaffte Aufgaben, die noch ins Rundenergebnis sollen. */
  private readonly geschaffte: { id: string; item: string | null }[] = [];
  private letzteZahl = 0;
  private gezeigt: Ware | null = null;
  /** Läuft der Countdown in die letzten Sekunden? */
  beiKlang: (was: 'zaehlen') => void = () => {};

  /** Spielt man gerade mit anderen Menschen? */
  online: 'host' | 'gast' | null = null;
  /** Namen der Menschen im Match, je Platz. */
  menschen = new Map<number, string>();
  private readonly wer = (s: Spieler): string => [this.menschen.get(s.platz), KLASSEN[championNach(s.champion).kampf.klasse]].filter(Boolean).join(', ');

  /** Freie Stelle neben dem Shop. Hier zeigt die Kamera in der Vorbereitung die eigene Figur. */
  readonly buehne = el('div', { class: 'buehne' });

  constructor(private readonly portraets: Map<string, string>, public ich: number, private readonly ziele: MatchZiele) {
    this.bereit.onclick = () => ziele.befehl({ art: 'bereit', platz: this.ich });
    this.zurueck.onclick = () => ziele.befehl({ art: 'zuruecknehmen', platz: this.ich });
    const alle = el('button', { type: 'button', class: 'neben', onclick: () => this.blaettern(true) }, 'Alle Teams');
    this.vorbereitung.append(
      el('header', {}, el('div', {}, this.runde, this.aufgabe), this.uhr),
      el('div', { class: 'links' }, this.shop, this.wahl),
      el('aside', {}, el('div', { class: 'oben' }, this.gegner, this.gaeste), this.buehne,
        el('div', { class: 'unten' }, this.gold, this.eigeneWerte.wurzel, this.augments, this.rucksack, el('div', { class: 'knoepfe' }, alle, this.zurueck, this.bereit))));
    this.wurzel.append(this.vorbereitung, this.tafel, this.plan, this.zuschauer, this.schicht, this.blatt);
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
    this.geschaffte.length = 0;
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
    const tipp = [...empfehlungen(c), schuhtipp(c)];
    this.kacheln.clear();
    const kachel = (w: Ware, kurz = w.kurz) => {
      const preis = el('small', {}, String(w.preis));
      // Blass ist nur, was bei diesem Champion gar nichts bringt, etwa Mana ohne Mana. Fremde Klassen dürfen zugreifen
      const gut = !w.daten || passt({ ...w.daten, klassen: undefined }, c);
      const k = el('button', { type: 'button', class: `kachel${gut ? '' : ' unpassend'}`, ariaLabel: `${w.name}, ${w.preis} Gold` },
        symbolbild(w.symbol, w.art), el('span', {}, w.name, kurz && el('i', {}, kurz)), preis, tipp.includes(w.id) && el('em', { title: 'Passt besonders gut zu dir' }, '★'));
      k.dataset.ware = w.id;
      k.onmouseenter = k.onfocus = () => this.zeigen(w, m);
      k.onclick = () => {
        this.zeigen(w, m);
        this.ziele.befehl(w.id === 'paket' || w.id === 'ueberraschung' || w.id === 'tuete' ? { art: w.id, platz: this.ich } : { art: 'kaufen', platz: this.ich, item: w.id });
      };
      return { wurzel: k, preis, ware: w };
    };
    const feste = (w: Ware) => {
      const k = kachel(w);
      this.kacheln.set(w.id, k);
      return k.wurzel;
    };
    const zufall = ZUFALLSKAEUFE.map(feste);
    // Die drei Vorschläge wechseln mit dem Gold. Ein Doppelklick soll nicht gleich den nächsten mitkaufen
    this.budgetkachel = (id) => {
      const w = WAREN.find((x) => x.id === id)!;
      const k = kachel(w, w.kurz && !w.daten ? w.kurz : wertzeilen(w.daten?.werte ?? {}).slice(0, 2).join('\n'));
      const [kaufen, seit] = [k.wurzel.onclick!, performance.now()];
      k.wurzel.onclick = (e) => performance.now() - seit > 350 && kaufen.call(k.wurzel, e);
      delete k.wurzel.dataset.ware;
      k.wurzel.dataset.tipp = id;
      return k;
    };
    this.budgetstand = '';
    // Erst die Tipps in ihrer Reihenfolge, danach von billig nach teuer
    const rang = (w: Ware) => (tipp.includes(w.id) ? tipp.indexOf(w.id) - 100 : 0);
    const items = WAREN.filter((w) => w.daten).sort((a, b) => rang(a) - rang(b) || a.preis - b.preis).map((ware) => ({ ware, k: feste(ware) }));
    const oeffnen = (r: Regal) => {
      [...this.regalreiter.children].forEach((k, i) => k.setAttribute('aria-selected', String(Object.keys(REGALE)[i] === r)));
      const drin = items.filter(({ ware: w }) => imRegal(r, w.daten!, c));
      this.regal.replaceChildren(...(r === 'tipp' ? [this.budget, el('h4', {}, `Passt zu ${c.name}`)] : []), ...drin.map((i) => i.k));
      this.regal.dataset.regal = r;
      this.regal.scrollTop = 0;
      const erste = r === 'tipp' ? budgettipps(s)[0] : drin[0]?.ware.id;
      if (erste) this.zeigen(WAREN.find((w) => w.id === erste)!, m);
    };
    this.regalreiter.replaceChildren(...(Object.keys(REGALE) as Regal[]).map((r) => el('button', { type: 'button', role: 'tab', onclick: () => oeffnen(r) }, REGALE[r])));
    oeffnen('tipp');
    this.shop.replaceChildren(el('div', { class: 'zufall' }, ...zufall), this.regalreiter, this.regal, this.erklaerung);
  }

  /** Erklärt eine Ware unter dem Regal. */
  private zeigen(w: Ware, m: Match): void {
    this.gezeigt = w;
    const s = m.spieler(this.ich);
    const c = championNach(s.champion);
    const preis = preisFuer(s, w.preis);
    const hinweis = w.daten && s.items.includes(w.id) ? 'Hast du schon.'
      : istSchuh(w.id) && s.items.some(istSchuh) ? 'Ein Paar reicht. Verkauf zuerst deine Schuhe im Rucksack, dann passt dieses Paar.'
      : s.items.length >= RUCKSACK && w.id !== 'paket' ? 'Dein Rucksack ist voll. Ein Klick auf ein Item darin verkauft es.'
      : s.gold < preis ? `Dir fehlen ${preis - s.gold} Gold.`
      : w.daten && !passt(w.daten, c) ? `Für ${KLASSEN[c.kampf.klasse]} eher nicht gedacht.` : istSchuh(w.id) ? 'Klicken zum Kaufen. Jeder trägt nur ein Paar.' : 'Klicken zum Kaufen.';
    this.erklaerung.replaceChildren(symbolbild(w.symbol, w.art), el('div', {},
      el('strong', {}, w.name, el('i', { class: 'preis' }, `${preis} Gold`)), ...(w.daten ? beschreibungVon(w.daten) : [el('p', {}, w.text)]), el('p', { class: 'leise' }, hinweis)));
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
    return [m.stand.phase, m.stand.runde, s.gold, s.items, s.pakete, s.augments, s.bereit, s.kaeufe.length, s.angebot?.art, s.angebot?.ids, s.angebot?.gewuerfelt, s.wuerfe, s.wartend.length, s.nachschub, m.stand.teams.map((t) => t.leben)].join('|');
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
      // Ein Geschenk kann das Team über das volle Leben bringen
      z.balken.style.transform = `scaleX(${Math.min(1, t.leben / TEAMLEBEN)})`;
      z.wurzel.classList.toggle('raus', raus);
      const gegen = t.nr !== mein && !!meins?.includes(t.nr) && (stand.phase === 'vorbereitung' || stand.phase === 'kampf');
      z.wurzel.classList.toggle('dran', gegen);
      z.marke.textContent = raus ? '' : t.nr === mein ? 'Ihr' : gegen ? 'Gegner' : stand.freilos === t.nr ? 'Pause' : '';
    }
  }

  private geldhinweis(runde: number): string {
    if (runde === 1) return `${goldIn(1)} Gold reichen für Schuhe oder etwas Kleines.`;
    if (goldIn(runde)) return `${goldIn(runde)} Gold für jeden. Kauf ein!`;
    let naechste = runde + 1;
    while (!goldIn(naechste)) naechste++;
    return `Das nächste Gold gibt es in Runde ${naechste}.`;
  }

  private vorbereitungAuffrischen(m: Match, s: Spieler, raus: boolean): void {
    const { stand } = m;
    const c = championNach(s.champion);
    this.vorbereitung.classList.toggle('zuschauend', raus);
    this.runde.replaceChildren(`Runde ${stand.runde}`, el('small', {}, karteNach(karteIn(stand, stand.runde)).name));
    this.aufgabe.textContent = raus ? 'Die anderen kaufen ein, gleich geht es weiter.' : s.angebot ? kartenhinweis(s) : s.bereit ? 'Gleich geht es los.'
      : s.nachschub.length ? `${itemNach(s.nachschub[0]).name} wartet: Verkauf ein Item, dann kommt er in den Rucksack.` : this.geldhinweis(stand.runde);
    this.plan.replaceChildren(...Array.from({ length: 6 }, (_, i) => {
      const { art, text } = rundeBringt(stand.runde + i);
      return el('li', { class: `${art}${i ? '' : ' jetzt'}` }, el('b', {}, String(stand.runde + i)), text);
    }));
    this.gegnerZeigen(m, s.team);
    this.gaesteZeigen(m);
    const kennung = s.angebot ? [stand.runde, s.angebot.art, s.angebot.ids, s.angebot.weg, s.angebot.gewuerfelt, s.wuerfe].join('|') : '';
    this.shop.hidden = !!s.angebot || raus;
    this.wahl.hidden = !s.angebot && !raus;
    if (raus) {
      this.wahl.className = 'augmentwahl aus';
      this.wahl.replaceChildren(el('h2', {}, `Platz ${stand.teams[s.team].platzierung}`), el('p', {}, 'Für euch ist das Match vorbei. Du kannst weiter zuschauen oder gleich zum Endstand springen.'), this.ausKnoepfe());
      this.angebot = '';
    } else if (!kennung) this.karten = [];
    else if (kennung !== this.angebot) this.angebotZeigen(s, s.angebot!);
    this.angebot = kennung;
    if (raus) return;

    this.gold.replaceChildren(el('b', {}, String(s.gold)), ' Gold');
    const tipps = budgettipps(s);
    const budgetstand = [s.gold, tipps].join('|');
    if (budgetstand !== this.budgetstand) {
      this.budgetstand = budgetstand;
      this.budgetkacheln = tipps.map((id) => this.budgetkachel(id));
      const reicht = this.budgetkacheln.some((k) => preisFuer(s, k.ware.preis) <= s.gold);
      this.budget.replaceChildren(el('h4', {}, reicht ? `Für deine ${s.gold} Gold` : 'Darauf lohnt es sich zu sparen'), ...this.budgetkacheln.map((k) => k.wurzel));
    }
    for (const { wurzel, preis, ware } of [...this.kacheln.values(), ...this.budgetkacheln]) {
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
      const k = el('button', { type: 'button', ariaLabel: `${d.name} verkaufen`, disabled: s.bereit }, symbolbild(d.symbol, d.gruppe), el('small', {}, String(i + 1)), d.stapel && !!s.stapel[id] && el('b', { class: 'stapel', title: 'Gesammelte Stapel' }, String(s.stapel[id])));
      k.onmouseenter = k.onfocus = () => this.itemZeigen(id);
      k.onclick = () => this.ziele.befehl({ art: 'verkaufen', platz: this.ich, fach: i });
      return k;
    });
    this.rucksack.replaceChildren(...faecher);
    this.augments.replaceChildren(...s.augments.map((id) => augmentbild(id, s.stapel[id])), ...PAKETE.flatMap((p) => {
      const n = s.pakete.filter((x) => x === p.id).length;
      if (!n) return [];
      const b = symbolbild(p.symbol, p.gross ? 'prismatisch' : 'shop');
      return [el('span', { class: 'paketzahl', title: [`${p.name}${p.gross ? ', groß' : ''}`, ...wertzeilen(paketNach(p.id).werte)].join('\n') }, b, n > 1 && `${n}×`)];
    }));
    this.eigeneWerte.zeigen(werteBerechnen(c, m.ausstattung(s)));
    // Mitten im Umbau geht es zurück an die Werkbank
    this.zurueck.disabled = !(s.angebot?.art === 'abgeben' || s.angebot?.weg) && (!s.kaeufe.length || s.bereit || (!!s.angebot && !s.kaeufe.at(-1)!.offen));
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
      return el('div', {}, this.bild(s.champion), el('strong', {}, c.name, el('small', {}, this.wer(s))), this.kleineItems(s));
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

  /** Alle Gaststars, die eingezogen sind, oder wann der erste kommt. */
  private gaesteZeigen(m: Match): void {
    const { stand } = m;
    const naechste = WAHLRUNDEN.find((r) => r > stand.runde);
    this.gaeste.replaceChildren(...stand.gaeste.map((id) => {
      const g = gastNach(id);
      return el('div', { class: 'gast heute' }, el('img', { src: this.portraets.get(id)!, alt: '', draggable: false }), el('div', {}, el('strong', {}, g.name), el('p', {}, g.regel)));
    }), ...(naechste ? [el('p', { class: 'leise' }, `Vor Runde ${naechste} wählt ihr im Festzelt einen ${stand.gaeste.length ? 'zweiten ' : ''}Gaststar.`)] : []));
  }

  private angebotZeigen(s: Spieler, a: Angebot): void {
    const neu = a.ids.map((id) => !this.karten.includes(id));
    this.karten = [...a.ids];
    const karten = a.ids.map((id, i) => {
      const { klasse, symbol, ton, name, marke, zeilen } = karteninhalt(a, id);
      // Bei vielen Karten steht auf jeder nur das Nötigste
      const ganz = a.ids.length > 3 ? augmentbild(id, s.stapel[id]).title : '';
      const karte = el('button', { type: 'button', class: `augmentkarte ${klasse}`, title: ganz, onclick: () => this.ziele.befehl({ art: 'nehmen', platz: this.ich, wahl: i }) },
        symbolbild(symbol, ton), el('strong', {}, name), marke, ...zeilen);
      if (neu[i]) karte.animate([{ rotate: 'y 80deg', opacity: 0 }, { rotate: 'y 0deg', opacity: 1 }], { duration: 320, delay: this.angebot ? 0 : i * 90, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' });
      if (!wuerfelbar(a)) return el('div', {}, karte);
      const extra = a.gewuerfelt[i] && s.wuerfe > 0;
      return el('div', {}, karte, el('button', { type: 'button', class: 'neben wuerfel', disabled: a.gewuerfelt[i] && !extra, onclick: () => this.ziele.befehl({ art: 'neuWuerfeln', platz: this.ich, karte: i }) },
        extra ? `Extrawurf (noch ${s.wuerfe})` : a.gewuerfelt[i] ? 'Schon gewürfelt' : 'Neu würfeln'));
    });
    const [titel, text] = kartentitel(s, a);
    this.wahl.className = 'augmentwahl';
    this.wahl.dataset.art = a.art;
    this.wahl.replaceChildren(el('div', { class: `titelzeile ${a.seltenheit}` }, el('h3', {}, titel), el('p', {}, text)), el('div', { class: `karten${karten.length > 3 ? ' viele' : ''}` }, ...karten));
  }

  /** Geschaffte Aufgaben gehören ins Rundenergebnis. Die Meldung kommt schon, wenn der Kampf endet. */
  geschafft(id: string, item: string | null): void {
    this.geschaffte.push({ id, item });
    this.geschaffteZeigen();
  }

  private geschaffteZeigen(): void {
    const titel = this.schicht.querySelector('.rundenergebnis h2');
    if (!titel) return;
    for (const { id, item } of this.geschaffte.splice(0).reverse()) {
      const a = augmentNach(id);
      titel.after(el('div', { class: 'geschafft' }, augmentbild(id), el('p', {}, el('strong', {}, `Aufgabe geschafft: ${a.name}`), a.neu!), item && symbolbild(itemNach(item).symbol, itemNach(item).gruppe)));
    }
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
      const balken = el('i', { style: `transform: scaleX(${Math.min(1, t.leben / TEAMLEBEN)})` });
      const weg = verlust(t);
      balken.animate([{ transform: `scaleX(${Math.min(TEAMLEBEN, t.leben + weg) / TEAMLEBEN})` }, { transform: `scaleX(${Math.min(1, t.leben / TEAMLEBEN)})` }], { duration: 900, delay: 350, fill: 'backwards', easing: 'cubic-bezier(.3,0,.2,1)' });
      return el('div', { class: `teamzeile${t.nr === mein.nr ? ' mein' : ''}${t.platzierung !== null ? ' raus' : ''}` },
        ...stand.spieler.filter((s) => s.team === t.nr).map((s) => this.bild(s.champion)), el('strong', {}, namen(m, t.nr), el('small', {}, v.freilos === t.nr ? 'Hat ausgesetzt' : `${weg ? 'Verloren' : 'Gewonnen'}${stand.kopfgeld.includes(t.nr) ? `, ${GOLD.kopfgeld} Gold Kopfgeld` : ''}`)),
        el('u', {}, balken), el('em', {}, weg ? `−${weg}` : ''), el('b', {}, t.platzierung !== null ? `Platz ${t.platzierung}` : String(t.leben)));
    });
    const weiter = el('button', { type: 'button', class: raus ? 'neben' : 'haupt', onclick: () => {
      this.ziele.befehl({ art: 'bereit', platz: this.ich });
      if (raus) this.schliessen();
    } }, raus ? 'Weiter zuschauen' : 'Weiter');
    this.schicht.replaceChildren(el('div', { class: 'fenster rundenergebnis', role: 'dialog', ariaLabel: 'Rundenergebnis' },
      el('h2', { class: mein2?.sieger === mein.nr ? 'sieg' : 'niederlage' }, titel), el('div', {}, ...zeilen),
      el('div', { class: 'knoepfe' }, raus && el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.zumEndstand() }, 'Zum Endstand'), weiter)));
    this.geschaffteZeigen();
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
      el('thead', {}, el('tr', {}, ...['Platz', '', 'Items', 'Augments', 'Schaden', 'Erlitten', 'Geheilt', 'Kills / Tode / Vorlagen'].map((t) => el('th', { scope: 'col' }, t)))),
      ...teams.map((t) => el('tbody', { class: `${t.nr === mein ? 'mein' : ''}${t.platzierung !== null && t.platzierung > 1 ? ' raus' : ''}` },
        ...stand.spieler.filter((s) => s.team === t.nr).map((s, i) => {
          const c = championNach(s.champion);
          const q = s.statistik;
          return el('tr', { class: s.platz === this.ich ? 'ich' : '' },
            i === 0 && el('td', { class: 'platz', rowSpan: 2 }, t.platzierung !== null ? `${t.platzierung}.` : String(t.leben), t.platzierung === null && el('small', {}, 'Leben')),
            el('th', { scope: 'row' }, this.bild(s.champion), el('span', {}, c.name, el('small', {}, this.wer(s)))),
            el('td', {}, this.kleineItems(s)),
            el('td', {}, el('span', { class: 'kleinkram' }, ...s.augments.map((id) => augmentbild(id, s.stapel[id])))),
            el('td', {}, el('span', { class: 'anteil', style: `--a: ${(q.schaden / hoechster) * 100}%` }, String(Math.round(q.schaden)))),
            el('td', {}, String(Math.round(q.erlitten))), el('td', {}, String(Math.round(q.heilung))), el('td', {}, `${q.kills} / ${q.tode} / ${q.vorlagen}`));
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
      el('div', { class: 'knoepfe' }, this.online ? el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.zumRaum() }, 'Zurück in den Raum')
        : el('button', { type: 'button', class: 'haupt', onclick: () => this.ziele.neuesMatch() }, 'Neues Match'),
        el('button', { type: 'button', class: 'neben', onclick: () => this.ziele.hauptmenue() }, this.online === 'host' ? 'Raum schließen' : this.online ? 'Raum verlassen' : 'Zum Hauptmenü'))));
    this.schicht.classList.add('offen');
    this.schicht.querySelector<HTMLButtonElement>('.haupt')!.focus({ preventScroll: true });
  }
}
