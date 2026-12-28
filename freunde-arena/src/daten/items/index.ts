import { type ItemDaten, type Wertbonus, teilPruefen } from '../ausruestung';
import type { ChampionDaten } from '../champions/typen';
import { FERNKAMPF_AB, type Faehigkeit, type Klasse } from '../faehigkeiten';
import { ANGRIFF } from './angriff';
import { MACHT } from './macht';
import { BELOHNUNGEN, PRISMATISCH } from './prismatisch';
import { SCHUHE } from './schuhe';
import { SCHUTZ } from './schutz';
import { SUPPORT } from './support';

/** Alles, was der Shop einzeln verkauft. */
export const SHOP: readonly ItemDaten[] = [...ANGRIFF, ...MACHT, ...SCHUTZ, ...SUPPORT, ...SCHUHE];
export const ITEMS: readonly ItemDaten[] = [...SHOP, ...PRISMATISCH, ...BELOHNUNGEN];
export { BELOHNUNGEN, PRISMATISCH, SCHUHE };

const nachId = new Map(ITEMS.map((i) => [i.id, i]));
export function itemNach(id: string): ItemDaten {
  const i = nachId.get(id);
  if (!i) throw new Error(`Das Item „${id}“ gibt es nicht.`);
  return i;
}
export const istSchuh = (id: string): boolean => nachId.get(id)?.gruppe === 'schuhe';
export const istItem = (id: unknown): id is string => typeof id === 'string' && nachId.has(id);

/** Was die Taste eines Items auslöst. Immer dasselbe Objekt, damit die Anzeige Wechsel erkennt. */
const aktive = new Map(ITEMS.flatMap((i): [string, Faehigkeit][] => (i.aktiv ? [[i.id, { ...i.aktiv, name: i.name, symbol: i.symbol, kosten: 0 }]] : [])));
export const itemFaehigkeit = (id: string | undefined): Faehigkeit | null => (id && aktive.get(id)) || null;

/**
 * Zuschläge ohne Platz im Rucksack. Es stehen immer drei zufällige zur Wahl, die Klasse des
 * Champions sortiert nur Unsinn aus. Große Pakete gibt es nur geschenkt, vor Runde 8.
 */
export const PAKETPREIS = 750;
export const UEBERRASCHUNGSPREIS = 4000;
/** Alle großen Items kosten gleich viel, Startitems und Schuhe ebenso. */
export const GROSSES_ITEM = 2500;
export const KLEINES_ITEM = 500;
/** Wundertüte: drei große Items zur Wahl, dafür billiger als aus dem Regal. Kleine Items stecken nie darin. */
export const TUETENPREIS = 2250;
export interface PaketDaten {
  id: string;
  symbol: string;
  name: string;
  werte: Wertbonus;
  klassen?: Klasse[];
  gross?: boolean;
}
const KLEINE: readonly PaketDaten[] = [
  { id: 'schnaeppchen', symbol: 'wert-leben', name: 'Leben', werte: { leben: 280 } },
  { id: 'angriff', symbol: 'wert-angriff', name: 'Angriffsschaden', werte: { angriff: 14 }, klassen: ['kaempfer', 'schuetze', 'assassine'] },
  { id: 'macht', symbol: 'wert-macht', name: 'Fähigkeitsstärke', werte: { macht: 24 }, klassen: ['magier', 'unterstuetzer'] },
  { id: 'hektik', symbol: 'wert-angriffstempo', name: 'Angriffstempo', werte: { angriffstempo: 0.18 }, klassen: ['schuetze', 'kaempfer', 'assassine'] },
  { id: 'dickefell', symbol: 'wert-ruestung', name: 'Rüstung und Magieresistenz', werte: { ruestung: 14, widerstand: 14 } },
  { id: 'eile', symbol: 'wert-eile', name: 'Fähigkeitstempo', werte: { eile: 0.14 } },
  { id: 'beine', symbol: 'wert-tempo', name: 'Lauftempo', werte: { tempo: 0.06, leben: 110 } },
  { id: 'glueck', symbol: 'wert-krit', name: 'Kritische Treffer', werte: { krit: 0.14 }, klassen: ['schuetze', 'assassine'] },
  { id: 'spitze', symbol: 'wert-durchschlag', name: 'Durchdringung', werte: { durchschlag: 0.11 }, klassen: ['schuetze', 'assassine', 'magier', 'kaempfer'] },
  { id: 'durst', symbol: 'wert-lebensraub', name: 'Lebensraub', werte: { lebensraub: 0.08, sog: 0.06 }, klassen: ['schuetze', 'assassine', 'kaempfer', 'magier'] },
  { id: 'sturkopf', symbol: 'wert-zaehigkeit', name: 'Zähigkeit', werte: { zaehigkeit: 0.12, leben: 140 }, klassen: ['tank', 'kaempfer'] },
  { id: 'pflege', symbol: 'wert-heilung', name: 'Heilung', werte: { heilplus: 0.12, leben: 125 }, klassen: ['tank', 'unterstuetzer', 'kaempfer'] },
];
const GROSS = 2.75;
export const PAKETE: readonly PaketDaten[] = [
  ...KLEINE,
  ...KLEINE.map((p): PaketDaten => ({
    ...p, id: `${p.id}-gross`, gross: true,
    werte: Object.fromEntries(Object.entries(p.werte).map(([k, v]) => [k, Math.round(v * GROSS * (v < 1 ? 100 : 1)) / (v < 1 ? 100 : 1)])),
  })),
];
export const paketNach = (id: string): PaketDaten => PAKETE.find((p) => p.id === id)!;

/** Passt ein Item, Augment oder Paket zu diesem Champion? */
export function passt(t: { klassen?: Klasse[]; nurFern?: boolean; nurNah?: boolean; nurMana?: boolean }, c: ChampionDaten): boolean {
  const { klasse, werte, passive } = c.kampf;
  const fern = werte.reichweite >= FERNKAMPF_AB;
  if ((t.nurFern && !fern) || (t.nurNah && fern)) return false;
  if (t.nurMana && (!werte.mana || passive.art === 'puls')) return false;
  return !t.klassen || t.klassen.includes(klasse);
}

/** Einkaufszettel je Klasse, in dieser Reihenfolge. Gilt für neue Champions, bis ihr eigener gemessen ist. */
const ZETTEL: Record<Klasse, string[]> = {
  magier: ['mikrofon', 'lavalampe', 'klohaeuschen', 'taschenrechner', 'wunderkerze', 'laserpointer'],
  kaempfer: ['bierbankbein', 'warnweste', 'motorsense', 'schubkarre', 'kaktus', 'vorschlaghammer'],
  schuetze: ['akkuschrauber', 'grillzange', 'vorschlaghammer', 'doenermesser', 'brecheisen', 'nagelpistole'],
  tank: ['warnweste', 'gusspfanne', 'schubkarre', 'kaktus', 'campingstuhl', 'verbandskasten'],
  assassine: ['motorsense', 'brecheisen', 'bierbankbein', 'akkuschrauber', 'schienbeinschoner', 'grillzange'],
  unterstuetzer: ['mikrofon', 'verbandskasten', 'regenschirm', 'walkie-talkie', 'freundschaftsband', 'picknickdecke'],
};
/** Gemessen in 60.000 Kämpfen mit zufälligen Items: Das hier hilft jedem Freund am meisten. Cedi, Tim und Janik sind mit den Krit-Items vom 28.12.2026 neu gemessen. */
const EIGENE_ZETTEL: Record<string, string[]> = {
  aron: ['mikrofon', 'wunderkerze', 'lavalampe', 'taschenrechner', 'walkie-talkie', 'klohaeuschen'],
  'adi-hue': ['akkuschrauber', 'motorsense', 'schienbeinschoner', 'bierbankbein', 'blitzableiter', 'brecheisen'],
  robin: ['motorsense', 'brecheisen', 'bierbankbein', 'akkuschrauber', 'schienbeinschoner', 'grillzange'],
  meggl: ['presslufthammer', 'warnweste', 'kaktus', 'motorsense', 'schubkarre', 'rostiger-nagel'],
  heiko: ['vorschlaghammer', 'schubkarre', 'motorsense', 'fleischklopfer', 'warnweste', 'kaesereibe'],
  j: ['brecheisen', 'bierbankbein', 'schienbeinschoner', 'blitzableiter', 'schluesselbund', 'dosenoeffner'],
  joel: ['motorsense', 'akkuschrauber', 'bierbankbein', 'kaesereibe', 'grillzange', 'brecheisen'],
  janko: ['walkie-talkie', 'verbandskasten', 'regenschirm', 'mikrofon', 'bratwurst', 'freundschaftsband'],
  bastue: ['verbandskasten', 'mikrofon', 'regenschirm', 'freundschaftsband', 'picknickdecke', 'walkie-talkie'],
  cedi: ['vorschlaghammer', 'akkuschrauber', 'rettungsring', 'grillzange', 'dosenoeffner', 'doenermesser'],
  tim: ['springseil', 'akkuschrauber', 'vorschlaghammer', 'kreissaege', 'brecheisen', 'grillzange'],
  julian: ['mikrofon', 'klohaeuschen', 'walkie-talkie', 'taschenrechner', 'wunderkerze', 'lavalampe'],
  chiggi: ['warnweste', 'kaktus', 'schubkarre', 'verbandskasten', 'gusspfanne', 'regenschirm'],
  kev: ['gusspfanne', 'warnweste', 'schubkarre', 'campingstuhl', 'stinkesocken', 'kaktus'],
};
export const empfehlungen = (c: ChampionDaten): string[] => EIGENE_ZETTEL[c.id] ?? ZETTEL[c.kampf.klasse];

/** Welche Schuhe am besten passen. Sie stehen nicht auf dem Einkaufszettel, sondern mit Stern im Schuhregal. */
const SCHUHTIPPS: Record<Klasse, string> = {
  magier: 'autry', kaempfer: 'timberland', schuetze: 'nike', tank: 'new-balance', assassine: 'nike', unterstuetzer: 'birkenstock',
};
const EIGENE_SCHUHTIPPS: Record<string, string> = { aron: 'adidas', bastue: 'adidas', meggl: 'nike', joel: 'timberland', kev: 'puma', chiggi: 'crocs' };
export const schuhtipp = (c: ChampionDaten): string => EIGENE_SCHUHTIPPS[c.id] ?? SCHUHTIPPS[c.kampf.klasse];

export function alleItemsPruefen(): string[] {
  const fehler = ITEMS.flatMap(teilPruefen);
  if (nachId.size !== ITEMS.length) fehler.push('Zwei Items haben dieselbe Id.');
  for (const [wer, zettel] of [...Object.entries(ZETTEL), ...Object.entries(EIGENE_ZETTEL)]) {
    for (const id of zettel) if (!SHOP.some((i) => i.id === id)) fehler.push(`${wer}: Das empfohlene Item „${id}“ gibt es im Shop nicht.`);
    if (zettel.some(istSchuh)) fehler.push(`${wer}: Schuhe gehören nicht auf den Einkaufszettel, dafür gibt es den Schuhtipp.`);
    if (new Set(zettel).size !== 6) fehler.push(`${wer}: Eine Empfehlung braucht sechs verschiedene Items.`);
  }
  for (const [wer, id] of [...Object.entries(SCHUHTIPPS), ...Object.entries(EIGENE_SCHUHTIPPS)]) if (!istSchuh(id)) fehler.push(`${wer}: Die Schuhe „${id}“ gibt es nicht.`);
  for (const i of SCHUHE) if (!i.werte?.tempo) fehler.push(`${i.id}: Schuhe brauchen Lauftempo.`);
  for (const i of SHOP) if (!i.klassen && i.gruppe !== 'schuhe') fehler.push(`${i.id}: Ohne Klassen steht das Item in jedem Regal.`);
  return fehler;
}
