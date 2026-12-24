import { augmentNach } from '../daten/augments';
import { championNach } from '../daten/champions';
import { GROSSES_ITEM, PAKETPREIS, SHOP, TUETENPREIS, UEBERRASCHUNGSPREIS, empfehlungen, istSchuh, itemNach, paketNach, passt, schuhtipp } from '../daten/items';
import type { Matchbefehl, Spieler } from './match';
import { RUCKSACK, preisFuer, verkaufswert } from './match';
import { ganzeZahl, naechsteZahl } from './zufall';

/**
 * Nächste Entscheidung eines Computerspielers in der Vorbereitung. Er kauft meistens nach dem
 * Einkaufszettel seines Champions und hat dasselbe Gold wie alle anderen.
 */
export function computerEinkauf(s: Spieler, runde: number): Exclude<Matchbefehl, { einheit: number }> {
  const { platz } = s;
  const c = championNach(s.champion);
  if (s.angebot) {
    // Am liebsten etwas, das für seine Klasse gemacht ist, sonst nach Gefühl
    const passend = { augment: augmentNach, paket: paketNach, item: itemNach }[s.angebot.art];
    const wert = s.angebot.ids.map((id) => (passend(id).klassen ? 0.6 : 0) + (empfehlungen(c).includes(id) ? 0.5 : 0) + naechsteZahl(s.zufall));
    return { art: 'nehmen', platz, wahl: wert.indexOf(Math.max(...wert)) };
  }
  const bezahlbar = (preis: number, dazu = 0) => preisFuer(s, preis) <= s.gold + dazu;
  const wunsch = empfehlungen(c).filter((id) => !s.items.includes(id));
  const kleinstes = s.items.map((id, fach) => ({ fach, id, preis: itemNach(id).preis })).sort((a, b) => a.preis - b.preis)[0];
  if (s.items.length < RUCKSACK) {
    // Wer genug Kopfgeld gesammelt hat, gönnt sich manchmal etwas Prismatisches
    if (bezahlbar(UEBERRASCHUNGSPREIS) && naechsteZahl(s.zufall) < 0.4) return { art: 'ueberraschung', platz };
    const andere = SHOP.filter((i) => i.preis >= GROSSES_ITEM && passt(i, c) && !s.items.includes(i.id) && bezahlbar(i.preis));
    if (andere.length && naechsteZahl(s.zufall) < 0.2) return { art: 'kaufen', platz, item: andere[ganzeZahl(s.zufall, andere.length)].id };
    if (bezahlbar(TUETENPREIS) && naechsteZahl(s.zufall) < 0.25) return { art: 'tuete', platz };
    const naechstes = wunsch.find((id) => bezahlbar(itemNach(id).preis)) ?? (wunsch.length ? undefined : andere[0]?.id);
    if (naechstes) return { art: 'kaufen', platz, item: naechstes };
    // Vor den großen Geldrunden reicht es nur für Schuhe und Startitems
    const kleine = SHOP.filter((i) => i.preis < GROSSES_ITEM && !istSchuh(i.id) && passt(i, c) && !s.items.includes(i.id) && bezahlbar(i.preis));
    const schuhe = schuhtipp(c);
    if (runde <= 5 && s.items.length < 4) {
      if (!s.items.some(istSchuh) && bezahlbar(itemNach(schuhe).preis) && naechsteZahl(s.zufall) < 0.7) return { art: 'kaufen', platz, item: schuhe };
      if (kleine.length) return { art: 'kaufen', platz, item: kleine[ganzeZahl(s.zufall, kleine.length)].id };
    }
    if (bezahlbar(PAKETPREIS) && naechsteZahl(s.zufall) < 0.5) return { art: 'paket', platz };
    return { art: 'bereit', platz };
  }
  const ziel = wunsch.map(itemNach).sort((a, b) => a.preis - b.preis)[0];
  if (kleinstes.preis < GROSSES_ITEM && ziel && bezahlbar(ziel.preis, verkaufswert(kleinstes.id))) return { art: 'verkaufen', platz, fach: kleinstes.fach };
  if (kleinstes.preis < UEBERRASCHUNGSPREIS && bezahlbar(UEBERRASCHUNGSPREIS, verkaufswert(kleinstes.id))) return { art: 'verkaufen', platz, fach: kleinstes.fach };
  if (bezahlbar(PAKETPREIS) && naechsteZahl(s.zufall) < 0.7) return { art: 'paket', platz };
  return { art: 'bereit', platz };
}
