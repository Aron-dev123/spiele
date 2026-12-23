import { CHAMPIONS } from '../daten/champions';
import { ALLE_TASTEN } from '../daten/faehigkeiten';
import { KARTEN } from '../daten/karten';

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
  angriffsbewegung: 'Angriffsbewegung',
  stopp: 'Stehen bleiben',
  zentrieren: 'Kamera auf Champion',
  kameraWechsel: 'Kamera fest oder frei',
  stumm: 'Ton an oder aus',
  uebersicht: 'Alle Teams zeigen (halten)',
} as const;
export type Aktion = keyof typeof AKTIONEN;
/** Reihenfolge in den Einstellungen. Ohne sie stünden die Zahlen vorn. */
export const AKTIONSREIHE: readonly Aktion[] = [
  ...ALLE_TASTEN, 'angriffsbewegung', 'stopp', 'zentrieren', 'kameraWechsel', 'stumm', 'uebersicht',
];
export const GRAFIKSTUFEN = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' } as const;
export type Grafikstufe = keyof typeof GRAFIKSTUFEN;

/** Wann eine Fähigkeit losgeht, die ein Ziel braucht. */
export const AUSLOESEN = { loslassen: 'Beim Loslassen', schnell: 'Sofort', klick: 'Mit Linksklick' } as const;
export type Ausloesen = keyof typeof AUSLOESEN;

export interface Einstellungen {
  ausloesen: Ausloesen;
  schadenszahlen: boolean;
  grafik: Grafikstufe;
  kameraFest: boolean;
  randScrollen: boolean;
  /** Faktor von 0.5 bis 2. */
  kameraTempo: number;
  bildrate: boolean;
  tastenhilfe: boolean;
  laufweg: boolean;
  ton: boolean;
  /** 0 bis 1. */
  lautstaerke: number;
  tasten: Record<Aktion, string>;
  champion: string;
  /** Wunschpartner im Match, null für einen zufälligen. */
  partner: string | null;
  /** Karte für einzelne Kämpfe, leer für eine zufällige. */
  karte: string;
}

export const STANDARD: Einstellungen = {
  ausloesen: 'loslassen',
  schadenszahlen: true,
  grafik: 'mittel',
  kameraFest: true,
  randScrollen: true,
  kameraTempo: 1,
  bildrate: true,
  tastenhilfe: true,
  laufweg: false,
  ton: true,
  lautstaerke: 0.7,
  tasten: {
    q: 'Q', w: 'W', e: 'E', r: 'R', d: 'D', f: 'F', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', uebersicht: 'Tab', angriffsbewegung: 'A', stopp: 'S', zentrieren: 'Leertaste', kameraWechsel: 'Y', stumm: 'M',
  },
  champion: CHAMPIONS[0].id,
  partner: null,
  karte: '',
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
  for (const k of ['schadenszahlen', 'kameraFest', 'randScrollen', 'bildrate', 'tastenhilfe', 'laufweg', 'ton'] as const) {
    if (typeof roh[k] === 'boolean') e[k] = roh[k];
  }
  if (typeof roh.kameraTempo === 'number') e.kameraTempo = Math.min(2, Math.max(0.5, roh.kameraTempo));
  if (typeof roh.lautstaerke === 'number') e.lautstaerke = Math.min(1, Math.max(0, roh.lautstaerke));
  if (CHAMPIONS.some((c) => c.id === roh.champion)) e.champion = roh.champion!;
  if (CHAMPIONS.some((c) => c.id === roh.partner)) e.partner = roh.partner!;
  if (KARTEN.some((k) => k.id === roh.karte)) e.karte = roh.karte!;
  for (const a of AKTIONSREIHE) {
    const t = roh.tasten?.[a];
    // Über tasteBelegen, damit alte Einstellungen nicht mit neuen Tasten zusammenstoßen
    if (typeof t === 'string' && t) tasteBelegen(e, a, t);
  }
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
}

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
