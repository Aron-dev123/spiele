import type { ItemDaten } from '../daten/ausruestung';
import { augmentNach } from '../daten/augments';
import { type ChampionDaten, championNach } from '../daten/champions';
import type { Wirkung } from '../daten/faehigkeiten';
import { GROSSES_ITEM, PAKETPREIS, SHOP, TUETENPREIS, UEBERRASCHUNGSPREIS, empfehlungen, istSchuh, itemNach, paketNach, passt, schuhtipp } from '../daten/items';
import type { Matchbefehl, Spieler } from './match';
import { RUCKSACK, preisFuer, verkaufswert } from './match';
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
    // Am liebsten etwas, das für seine Klasse gemacht ist, sonst nach Gefühl
    const { art } = s.angebot;
    const passend = { augment: augmentNach, paket: paketNach, item: itemNach }[art];
    const wert = s.angebot.ids.map((id) => (planlos ? 0 : (passend(id).klassen ? 0.6 : 0) + (empfehlungen(c).includes(id) ? 0.5 : 0) + (art === 'item' ? gegen(itemNach(id)) * 0.6 : 0)) + zufall());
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

const magisch = (c: ChampionDaten): boolean => c.kampf.werte.macht > c.kampf.werte.angriff;
const machtWund = (i: ItemDaten): boolean => (i.ausloeser ?? []).some((a) => [...(a.aufZiel ?? []), ...(a.umMich?.wirkungen ?? [])].some((w: Wirkung) => w.art === 'zustand' && w.zustand === 'wund'));

/** Wie gut hilft ein Item gegen genau diese Gegner? Rüstung gegen Schläge, Magieschutz gegen Zauber, Durchschlag gegen Panzer, Wunden gegen Heiler. */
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
