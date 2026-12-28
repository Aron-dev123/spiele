import { CHAMPIONS } from '../daten/champions';
import { ALLE_TASTEN } from '../daten/faehigkeiten';
import { KARTEN } from '../daten/karten';
import { KOENNEN, type Koennen } from '../regeln/typen';

export const AKTIONEN = {
  q: 'Fähigkeit 1',
  w: 'Fähigkeit 2',
  e: 'Fähigkeit 3',
  r: 'Ultimate',
  d: 'Husch',
  f: 'Fersengeld',
  '1': 'Item 1',
  '2': 'Item 2',
  '3': 'Item 3',
  '4': 'Item 4',
  '5': 'Item 5',
  '6': 'Item 6',
  angriffsbewegung: 'Angriffsklick',
  stopp: 'Stehen bleiben',
  zentrieren: 'Kamera auf Champion',
  kameraWechsel: 'Kamera fest oder frei',
  stumm: 'Ton an oder aus',
  uebersicht: 'Alle Teams zeigen (halten)',
  pingAngriff: 'Partner: hier angreifen',
  pingRueckzug: 'Partner: zurück',
} as const;
export type Aktion = keyof typeof AKTIONEN;
/** Reihenfolge in den Einstellungen. Ohne sie stünden die Zahlen vorn. */
export const AKTIONSREIHE: readonly Aktion[] = [
  ...ALLE_TASTEN, 'angriffsbewegung', 'stopp', 'zentrieren', 'kameraWechsel', 'stumm', 'uebersicht', 'pingAngriff', 'pingRueckzug',
];
export const GRAFIKSTUFEN = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' } as const;
export type Grafikstufe = keyof typeof GRAFIKSTUFEN;

/** Name und Erklärung der Schwierigkeitsstufen. */
export const STUFENTEXT: Record<Koennen, { name: string; text: string }> = {
  leicht: { name: 'Leicht', text: 'Reagiert langsam, zielt ungenau und weicht selten aus. Gegner zögern oft.' },
  mittel: { name: 'Mittel', text: 'Kennt einfache Kombinationen, kauft sinnvoll ein und zieht sich zurück, wenn es eng wird. Gegner zögern zwischendurch.' },
  schwer: { name: 'Schwer', text: 'Zielt voraus, weicht aus, stimmt sich mit dem Partner ab und kauft passend zu dir ein.' },
};

/** Wann eine Fähigkeit losgeht, die ein Ziel braucht. */
export const AUSLOESEN = { loslassen: 'Beim Loslassen', schnell: 'Sofort', klick: 'Mit Linksklick' } as const;
export type Ausloesen = keyof typeof AUSLOESEN;

/** Wen der Angriffsklick auf den Boden trifft. */
export const ANGRIFFSZIELE = { maus: 'Nächster an der Maus', figur: 'Nächster an dir' } as const;
export type Angriffsziel = keyof typeof ANGRIFFSZIELE;
/** Wann der Angriffsklick losgeht, nachdem seine Taste gedrückt ist. */
export const ANGRIFFAUSLOESEN = { klick: 'Mit Linksklick', sofort: 'Sofort' } as const;
export type Angriffausloesen = keyof typeof ANGRIFFAUSLOESEN;

/** Zählt hoch, wenn ein neuer Standard auch für alle gelten soll, die schon Einstellungen gespeichert haben. */
const FASSUNG = 2;

export interface Einstellungen {
  fassung: number;
  ausloesen: Ausloesen;
  angriffsziel: Angriffsziel;
  angriffAusloesen: Angriffausloesen;
  schadenszahlen: boolean;
  /** Ruckt und wackelt das Bild bei schweren Treffern? */
  wackeln: boolean;
  grafik: Grafikstufe;
  kameraFest: boolean;
  randScrollen: boolean;
  /** Bleibt die Maus im Vollbild während des Kampfs auf dem Spielbildschirm? */
  mausFesthalten: boolean;
  /** Faktor von 0.5 bis 2. */
  kameraTempo: number;
  bildrate: boolean;
  tastenhilfe: boolean;
  laufweg: boolean;
  ton: boolean;
  /** 0 bis 1. */
  lautstaerke: number;
  /** Lautstärke der Musik, 0 bis 1. */
  musik: number;
  tasten: Record<Aktion, string>;
  /** Haben Husch und Fersengeld die Plätze getauscht? Dann steht Fersengeld in der Leiste links. */
  zauberGetauscht: boolean;
  champion: string;
  /** Wunschpartner im Match, null für einen zufälligen. */
  partner: string | null;
  /** Karte für einzelne Kämpfe, leer für eine zufällige. */
  karte: string;
  /** So gut spielen Gegner und Partner vom Computer. */
  koennen: Koennen;
  /** Hat der Spieler die Einführung schon gesehen oder ein Match gespielt? */
  eingefuehrt: boolean;
}

export const STANDARD: Einstellungen = {
  fassung: FASSUNG,
  ausloesen: 'loslassen',
  angriffsziel: 'maus',
  angriffAusloesen: 'klick',
  schadenszahlen: true,
  wackeln: true,
  grafik: 'mittel',
  kameraFest: false,
  randScrollen: true,
  mausFesthalten: true,
  kameraTempo: 1,
  bildrate: true,
  tastenhilfe: true,
  laufweg: false,
  ton: true,
  lautstaerke: 0.7,
  musik: 0.4,
  tasten: {
    q: 'Q', w: 'W', e: 'E', r: 'R', d: 'D', f: 'F', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', uebersicht: 'Tab', angriffsbewegung: 'A', stopp: 'S', zentrieren: 'Leertaste', kameraWechsel: 'Y', stumm: 'M', pingAngriff: 'G', pingRueckzug: 'V',
  },
  zauberGetauscht: false,
  champion: CHAMPIONS[0].id,
  partner: null,
  karte: '',
  koennen: 'mittel',
  eingefuehrt: false,
};

const SPEICHERORT = 'freunde-arena-einstellungen';

/** Liest gespeicherte Einstellungen. Unbekannte oder kaputte Werte fallen auf den Standard zurück. */
export function einstellungenLaden(): Einstellungen {
  const e = structuredClone(STANDARD);
  let roh: Partial<Einstellungen> = {};
  try {
    roh = JSON.parse(localStorage.getItem(SPEICHERORT) ?? '{}') ?? {};
  } catch {
    // Speicher gesperrt oder beschädigt: Standardwerte benutzen
  }
  if (roh.grafik && roh.grafik in GRAFIKSTUFEN) e.grafik = roh.grafik;
  if (roh.ausloesen && roh.ausloesen in AUSLOESEN) e.ausloesen = roh.ausloesen;
  if (roh.angriffsziel && roh.angriffsziel in ANGRIFFSZIELE) e.angriffsziel = roh.angriffsziel;
  if (roh.angriffAusloesen && roh.angriffAusloesen in ANGRIFFAUSLOESEN) e.angriffAusloesen = roh.angriffAusloesen;
  for (const k of ['schadenszahlen', 'wackeln', 'kameraFest', 'randScrollen', 'mausFesthalten', 'bildrate', 'tastenhilfe', 'laufweg', 'ton', 'eingefuehrt'] as const) {
    if (typeof roh[k] === 'boolean') e[k] = roh[k];
  }
  // Bis Fassung 1 war die feste Kamera Standard und stand deshalb bei jedem, ob gewollt oder nicht
  if ((roh.fassung ?? 1) < 2) e.kameraFest = STANDARD.kameraFest;
  if (typeof roh.kameraTempo === 'number') e.kameraTempo = Math.min(2, Math.max(0.5, roh.kameraTempo));
  if (typeof roh.lautstaerke === 'number') e.lautstaerke = Math.min(1, Math.max(0, roh.lautstaerke));
  if (typeof roh.musik === 'number') e.musik = Math.min(1, Math.max(0, roh.musik));
  if (roh.koennen && KOENNEN.includes(roh.koennen)) e.koennen = roh.koennen;
  if (CHAMPIONS.some((c) => c.id === roh.champion)) e.champion = roh.champion!;
  if (CHAMPIONS.some((c) => c.id === roh.partner)) e.partner = roh.partner!;
  if (KARTEN.some((k) => k.id === roh.karte)) e.karte = roh.karte!;
  for (const a of AKTIONSREIHE) {
    const t = roh.tasten?.[a];
    // Über tasteBelegen, damit alte Einstellungen nicht mit neuen Tasten zusammenstoßen
    if (typeof t === 'string' && t) tasteBelegen(e, a, t);
  }
  // Erst jetzt: Unterwegs lagen die Tasten kurz anders
  e.zauberGetauscht = roh.zauberGetauscht === true;
  zauberAngleichen(e);
  return e;
}

export function einstellungenSpeichern(e: Einstellungen): void {
  try {
    localStorage.setItem(SPEICHERORT, JSON.stringify(e));
  } catch {
    // Ohne Speicher gelten die Einstellungen nur bis zum Schließen
  }
}

/** Legt eine Taste fest. War sie schon vergeben, tauschen die beiden Aktionen. */
export function tasteBelegen(e: Einstellungen, aktion: Aktion, taste: string): void {
  const andere = AKTIONSREIHE.find((a) => a !== aktion && e.tasten[a] === taste);
  if (andere) e.tasten[andere] = e.tasten[aktion];
  e.tasten[aktion] = taste;
  zauberAngleichen(e);
}

/** Wer D und F von Hand in der Tastenliste tauscht, bekommt dieselbe Leiste wie mit dem Knopf. Bei eigenen Tasten entscheidet allein der Knopf. */
function zauberAngleichen(e: Einstellungen): void {
  const { d, f } = e.tasten;
  if (d === 'D' && f === 'F') e.zauberGetauscht = false;
  if (d === 'F' && f === 'D') e.zauberGetauscht = true;
}

/** Husch und Fersengeld tauschen Taste und Platz in der Leiste. Noch einmal tauscht zurück. */
export function zauberTauschen(e: Einstellungen): void {
  const { d, f } = e.tasten;
  Object.assign(e.tasten, { d: f, f: d });
  e.zauberGetauscht = !e.zauberGetauscht;
  zauberAngleichen(e);
}

/** Die beiden Zauber so, wie sie in der Leiste stehen, von links nach rechts. `d` ist immer Husch, `f` immer der andere, egal auf welcher Taste. */
export const zauberreihe = (e: Pick<Einstellungen, 'zauberGetauscht'>): readonly ['d', 'f'] | readonly ['f', 'd'] => (e.zauberGetauscht ? ['f', 'd'] : ['d', 'f']);

const NAMEN: Record<string, string> = {
  Space: 'Leertaste', Escape: 'Esc', Tab: 'Tab', Enter: 'Eingabe', Backspace: 'Rücktaste',
  ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt', ControlLeft: 'Strg', ControlRight: 'Strg', AltLeft: 'Alt',
  ArrowUp: 'Pfeil hoch', ArrowDown: 'Pfeil runter', ArrowLeft: 'Pfeil links', ArrowRight: 'Pfeil rechts',
};

/**
 * Name der gedrückten Taste. Bei Buchstaben zählt der Aufdruck, damit Y und Z
 * auf deutschen Tastaturen stimmen, bei allen anderen die Lage der Taste.
 */
export function tastenname(e: Pick<KeyboardEvent, 'key' | 'code'>): string {
  if (/^[a-zäöüß]$/i.test(e.key)) return e.key.toUpperCase();
  return NAMEN[e.code] ?? e.code.replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}
