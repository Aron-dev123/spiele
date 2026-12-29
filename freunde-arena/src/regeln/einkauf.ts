import type { ItemDaten } from '../daten/ausruestung';
import { HOECHSTSTUFE, aufgewertet, aufwertbar, augmentNach } from '../daten/augments';
import { type ChampionDaten, championNach } from '../daten/champions';
import type { Wirkung } from '../daten/faehigkeiten';
import { GROSSES_ITEM, PAKETPREIS, SHOP, TUETENPREIS, UEBERRASCHUNGSPREIS, empfehlungen, istSchuh, itemNach, paketNach, passt, schuhtipp } from '../daten/items';
import type { Matchbefehl, Spieler } from './match';
import { type Angebot, RUCKSACK, preisFuer, verkaufswert } from './match';
import { ganzeZahl, naechsteZahl } from './zufall';

type Gegner = Pick<Spieler, 'champion' | 'items'>;

/**
 * Nächste Entscheidung eines Computerspielers in der Vorbereitung. Alle haben dasselbe Gold. Auf Leicht greift er
 * ins Regal seiner Klasse, wie es kommt, auf Mittel kauft er nach dem Einkaufszettel seines Champions. Auf Schwer
 * schaut er sich dazu an, wer ihm in dieser Runde gegenübersteht.
 */
export function computerEinkauf(s: Spieler, runde: number, gegner: readonly Gegner[] = []): Exclude<Matchbefehl, { einheit: number }> {
  const { platz } = s;
  const c = championNach(s.champion);
  const planlos = s.koennen === 'leicht';
  const zufall = () => naechsteZahl(s.zufall);
  const gegen = s.koennen === 'schwer' ? gegenmittel(gegner) : () => 0;
  if (s.angebot) {
    const wert = s.angebot.ids.map((id) => (planlos ? 0 : kartenwert(s, s.angebot!, id, gegen)) + zufall());
    return { art: 'nehmen', platz, wahl: wert.indexOf(Math.max(...wert)) };
  }
  const bezahlbar = (preis: number, dazu = 0) => preisFuer(s, preis) <= s.gold + dazu;
  const regal = SHOP.filter((i) => i.preis >= GROSSES_ITEM && passt(i, c) && !s.items.includes(i.id));
  const zettel = empfehlungen(c).filter((id) => !s.items.includes(id));
  // Der Zettel gibt die Reihenfolge vor. Hilft etwas anderes gegen diese Gegner viel besser, geht das vor
  const wunsch = s.koennen === 'schwer'
    ? regal.map((i) => ({ id: i.id, wert: gegen(i) + (zettel.includes(i.id) ? 1.4 - zettel.indexOf(i.id) * 0.12 : 0) })).filter((x) => x.wert > 0.6).sort((a, b) => b.wert - a.wert).map((x) => x.id)
    : zettel;
  const kleinstes = s.items.map((id, fach) => ({ fach, id, preis: itemNach(id).preis })).sort((a, b) => a.preis - b.preis)[0];
  if (s.items.length < RUCKSACK) {
    // Wer genug Kopfgeld gesammelt hat, gönnt sich manchmal etwas Prismatisches
    if (bezahlbar(UEBERRASCHUNGSPREIS) && zufall() < 0.4) return { art: 'ueberraschung', platz };
    const andere = regal.filter((i) => bezahlbar(i.preis));
    if (andere.length && zufall() < (planlos ? 0.9 : 0.2)) return { art: 'kaufen', platz, item: andere[ganzeZahl(s.zufall, andere.length)].id };
    if (bezahlbar(TUETENPREIS) && zufall() < 0.25) return { art: 'tuete', platz };
    const naechstes = wunsch.find((id) => bezahlbar(itemNach(id).preis)) ?? (wunsch.length ? undefined : andere[0]?.id);
    if (naechstes) return { art: 'kaufen', platz, item: naechstes };
    // Vor den großen Geldrunden reicht es nur für Schuhe und Startitems
    const kleine = SHOP.filter((i) => i.preis < GROSSES_ITEM && !istSchuh(i.id) && passt(i, c) && !s.items.includes(i.id) && bezahlbar(i.preis));
    const schuhe = schuhtipp(c);
    if (runde <= 5 && s.items.length < 4) {
      if (!s.items.some(istSchuh) && bezahlbar(itemNach(schuhe).preis) && zufall() < (planlos ? 0.3 : 0.7)) return { art: 'kaufen', platz, item: schuhe };
      if (kleine.length) return { art: 'kaufen', platz, item: kleine[ganzeZahl(s.zufall, kleine.length)].id };
    }
    if (bezahlbar(PAKETPREIS) && zufall() < 0.5) return { art: 'paket', platz };
    return { art: 'bereit', platz };
  }
  const ziel = wunsch.map(itemNach).sort((a, b) => a.preis - b.preis)[0];
  if (kleinstes.preis < GROSSES_ITEM && ziel && bezahlbar(ziel.preis, verkaufswert(kleinstes.id))) return { art: 'verkaufen', platz, fach: kleinstes.fach };
  if (kleinstes.preis < UEBERRASCHUNGSPREIS && bezahlbar(UEBERRASCHUNGSPREIS, verkaufswert(kleinstes.id))) return { art: 'verkaufen', platz, fach: kleinstes.fach };
  if (bezahlbar(PAKETPREIS) && zufall() < 0.7) return { art: 'paket', platz };
  return { art: 'bereit', platz };
}

/**
 * Was sich mit dem Gold von jetzt lohnt, immer genau drei Waren: Items, `tuete`, `ueberraschung` oder `paket`. Erst kommt, was
 * das Gold hergibt, das Beste zuerst. Reicht es nicht für drei, folgen die Ziele, auf die sich das Sparen lohnt.
 */
export function budgettipps(s: Pick<Spieler, 'champion' | 'gold' | 'items' | 'augments' | 'rabatt'>): string[] {
  const c = championNach(s.champion);
  const preise: Record<string, number> = { tuete: TUETENPREIS, ueberraschung: UEBERRASCHUNGSPREIS, paket: PAKETPREIS };
  const reicht = (id: string) => preisFuer(s, preise[id] ?? itemNach(id).preis) <= s.gold;
  const neu = (id: string) => !s.items.includes(id);
  const zettel = empfehlungen(c);
  // Kleine Items sind umso besser, je öfter ihre Werte auch auf dem Einkaufszettel stehen
  const dabei = zettel.flatMap((id) => Object.keys(itemNach(id).werte ?? {}));
  const nutzen = (i: ItemDaten) => Object.keys(i.werte ?? {}).reduce((n, k, _, alle) => n + dabei.filter((x) => x === k).length / alle.length, 0);
  const kleine = SHOP.filter((i) => i.preis < GROSSES_ITEM && !istSchuh(i.id) && passt(i, c) && neu(i.id)).sort((a, b) => nutzen(b) - nutzen(a)).map((i) => i.id);
  const grosse = zettel.filter(neu);
  const schuhe = s.items.some(istSchuh) ? [] : [schuhtipp(c)];
  const weitere = schuhe.length ? SHOP.filter((i) => istSchuh(i.id) && i.id !== schuhe[0] && passt(i, c)).map((i) => i.id) : [];
  const jetzt = s.items.length >= RUCKSACK ? ['paket', ...grosse]
    : reicht(grosse[0] ?? 'ueberraschung') ? [...grosse.slice(0, 2), ...schuhe, 'ueberraschung', ...grosse.slice(2), 'paket']
    : [...schuhe, 'tuete', ...kleine, 'paket', ...weitere];
  return [...new Set([...jetzt.filter(reicht), ...schuhe, ...grosse, 'ueberraschung', 'tuete', 'paket'])].slice(0, 3);
}

/** Wie viel ein Augment wert ist, grob nach Seltenheit und Stufe. Eine angefangene Aufgabe zählt erst wenig. */
export function augmentwert(id: string): number {
  const { seltenheit, stufe, aufgabe } = augmentNach(id);
  return augmentwertVon(seltenheit) * (aufgabe ? [0.9, 2][stufe - 1] : [1, 1.6, 2.2][stufe - 1]);
}

/** Wie gern der Computer eine Karte hätte. Am liebsten etwas, das für seine Klasse gemacht ist, den Rest macht der Zufall. */
function kartenwert(s: Spieler, a: Angebot, id: string, gegen: (i: ItemDaten) => number): number {
  const c = championNach(s.champion);
  switch (a.art) {
    case 'item':
      return (itemNach(id).klassen ? 0.6 : 0) + (empfehlungen(c).includes(id) ? 0.5 : 0) + gegen(itemNach(id)) * 0.6;
    case 'paket':
      return paketNach(id).klassen ? 0.6 : 0;
    case 'augment':
    case 'aufwerten': {
      const neu = augmentNach(id);
      const alt = s.augments.find((x) => augmentNach(x).id === neu.id);
      return augmentwert(id) - (alt ? augmentwert(alt) : 0) + (neu.klassen && !alt ? 0.4 : 0);
    }
    case 'abgeben':
      return -3 * augmentwert(id);
    case 'werkstatt':
      return id === 'umbau' ? umbauwert(s) : augmentwertVon(a.seltenheit) + 0.2;
    case 'geschenk':
      return { geldsack: 0.8, paketpost: 1.1, itempost: s.items.length < RUCKSACK ? 1.3 : 0.6, feinschliff: s.augments.some(aufwertbar) ? 1 : 0.6, teamherz: 0.7, krimskrams: 0.8 }[id] ?? 0;
  }
}
const augmentwertVon = (seltenheit: Angebot['seltenheit']): number => ({ silber: 0.6, gold: 1, prismatisch: 1.5 })[seltenheit];

/** Was ein Umbau im besten Fall bringt: das schwächste Augment weg, ein anderes ganz nach oben. */
function umbauwert(s: Spieler): number {
  const paare = s.augments.flatMap((weg) => s.augments.filter((x) => x !== weg && aufwertbar(x)).map((x) => augmentwert(aufgewertet(x, HOECHSTSTUFE)) - augmentwert(x) - augmentwert(weg)));
  return Math.max(0, ...paare);
}

const magisch = (c: ChampionDaten): boolean => c.kampf.werte.macht > c.kampf.werte.angriff;
const machtWund = (i: ItemDaten): boolean => (i.ausloeser ?? []).some((a) => [...(a.aufZiel ?? []), ...(a.umMich?.wirkungen ?? [])].some((w: Wirkung) => w.art === 'zustand' && w.zustand === 'wund'));

/** Wie gut hilft ein Item gegen genau diese Gegner? Rüstung gegen Schläge, Magieresistenz gegen Zauber, Durchdringung gegen Panzer, Wunden gegen Heiler. */
function gegenmittel(gegner: readonly Gegner[]): (i: ItemDaten) => number {
  if (!gegner.length) return () => 0;
  const arten = gegner.map((g) => championNach(g.champion));
  const zauber = arten.filter(magisch).length / arten.length;
  const panzer = arten.filter((c) => c.kampf.klasse === 'tank').length + gegner.reduce((s, g) => s + g.items.filter((id) => (itemNach(id).werte?.ruestung ?? 0) + (itemNach(id).werte?.widerstand ?? 0) >= 50).length, 0) * 0.3;
  const heiler = arten.filter((c) => c.kampf.klasse === 'unterstuetzer').length + gegner.reduce((s, g) => s + g.items.filter((id) => (itemNach(id).werte?.lebensraub ?? 0) + (itemNach(id).werte?.sog ?? 0) + (itemNach(id).werte?.heilplus ?? 0) > 0.1).length, 0) * 0.3;
  return (i) => {
    const w = i.werte ?? {};
    return ((w.ruestung ?? 0) / 60) * (0.5 - zauber) * 1.6 + ((w.widerstand ?? 0) / 60) * (zauber - 0.5) * 1.6 + (w.durchschlag ? Math.min(1, panzer) * 0.5 : 0) + (machtWund(i) ? Math.min(1, heiler) * 0.4 : 0);
  };
}
