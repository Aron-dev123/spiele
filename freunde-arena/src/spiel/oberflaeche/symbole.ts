import TAFELN from '../../bilder/tafeln.json';
import { WERTZEICHEN } from './wertzeichen';

/**
 * Gezeichnete Symbole, 48 × 48 Punkte: die kleinen Zeichen neben Zahlen und die Fähigkeiten der
 * vier Testklassen. `H` steht für die helle Zeichenfarbe, `A` für die Akzentfarbe der Klasse.
 */
const STERN = (x: number, y: number, r: number) =>
  `<path fill="H" d="M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z"/>`;

const ZEICHNUNGEN: Record<string, string> = {
  ...WERTZEICHEN,
  feuerball: '<path d="M8 40c4-11 9-16 15-19" stroke="A" stroke-width="5"/><path d="M16 42c2-7 6-11 11-14" stroke="H" stroke-width="3"/><circle cx="31" cy="18" r="10" fill="A"/><circle cx="32" cy="17" r="5.5" fill="H"/>',
  glutkreis: '<ellipse cx="24" cy="36" rx="18" ry="7" stroke="A" stroke-width="3"/><path fill="A" d="M24 6c7 8 10 13 10 19a10 10 0 0 1-20 0c0-4 2-7 4-9 1 3 2 4 4 5 0-6 0-10 2-15z"/><path fill="H" d="M24 21c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 3-5 5-9z"/>',
  frost: '<g stroke="H" stroke-width="3"><path d="M24 6v36M8.400 15l31.200 18M39.600 15 8.400 33"/><path d="m19 9 5 5 5-5M19 39l5-5 5 5M8 22l6-2-1-6M40 26l-6 2 1 6M40 22l-6-2 1-6M8 26l6 2-1 6" stroke="A" stroke-width="2.500"/></g>',
  sterne: `<path d="M8 8l9 12M24 5l5 14M4 24l7 9" stroke="A" stroke-width="3"/>${STERN(21, 25, 9)}${STERN(34, 26, 11)}${STERN(17, 39, 7)}`,
  glut: '<path d="M24 5v7M24 36v7M5 24h7M36 24h7M11 11l5 5M32 32l5 5M37 11l-5 5M16 32l-5 5" stroke="A" stroke-width="3"/><path fill="H" d="M24 14l10 10-10 10-10-10z"/>',
  hieb: '<path fill="A" d="M7 33C7 17 20 6 41 8 27 11 18 20 17 38z"/><path fill="H" d="M14 37C14 23 24 13 41 11 30 16 22 24 21 40z"/>',
  schaedel: '<path fill="H" d="M10 24C10 13 16 7 24 7s14 6 14 17l-4 6v7H14v-7z"/><path fill="F" d="M15 23h7v6h-5zM33 23h-7v6h5z"/><path d="M12 15h24" stroke="A" stroke-width="4"/>',
  ansturm: '<path d="M5 15h12M3 24h14M5 33h12" stroke="A" stroke-width="3.500"/><path fill="H" d="M22 8l19 16-19 16 5-16z"/>',
  wirbel: '<path d="M24 24c0-4 6-4 6 1 0 7-11 8-13 0C15 14 28 9 36 17c7 8 3 22-9 24" stroke="H" stroke-width="4"/><path d="M12 38C5 31 5 18 12 11" stroke="A" stroke-width="4"/>',
  fahrt: '<path d="M10 20l14-11 14 11" stroke="H" stroke-width="5"/><path d="M10 31l14-11 14 11" stroke="A" stroke-width="5"/><path d="M10 42l14-11 14 11" stroke="A" stroke-width="3" opacity=".6"/>',
  durchschlag: '<path d="M5 43 34 14" stroke="H" stroke-width="4"/><path fill="H" d="M43 5l-4 15-11-11z"/><ellipse cx="22" cy="26" rx="5" ry="12" transform="rotate(45 22 26)" stroke="A" stroke-width="3"/>',
  faecher: '<g stroke="A" stroke-width="3"><path d="M24 42V12M24 42 13 14M24 42 35 14M24 42 5 21M24 42 43 21"/></g><path fill="H" d="M24 4l4 9h-8zM11 6l6 8-8 2zM37 6l2 10-8-2zM2 15l9 5-6 5zM46 15l-3 10-6-5z"/>',
  absprung: '<path d="M7 36C11 16 27 12 36 25" stroke="H" stroke-width="5"/><path fill="H" d="M43 34 27 30l13-12z"/><path d="M6 42h13M25 42h8" stroke="A" stroke-width="3.500"/>',
  ramme: '<path fill="A" d="M44 24 25 7v34z"/><path fill="H" d="M38 24 27 14v20z"/><path d="M4 24h20M7 14h13M7 34h13" stroke="H" stroke-width="4"/>',
  drei: '<path d="M11 15v18M21 15v18" stroke="A" stroke-width="5"/><path fill="H" d="M35 4l8 13h-4v26h-8V17h-4z"/>',
  kette: '<g stroke-width="4.500"><rect x="4" y="25" width="18" height="11" rx="5.500" transform="rotate(-45 13 30.500)" stroke="H"/><rect x="15" y="18" width="18" height="11" rx="5.500" transform="rotate(-45 24 23.500)" stroke="A"/><rect x="26" y="9" width="18" height="11" rx="5.500" transform="rotate(-45 35 14.500)" stroke="H"/></g>',
  schildwall: '<path fill="A" d="M24 5l17 6c0 16-5 26-17 32C12 37 7 27 7 11z"/><path fill="H" d="M24 11l11 4c0 10-3 17-11 22z"/>',
  erdstoss: '<path d="M4 36c8-8 32-8 40 0M10 42c6-5 22-5 28 0" stroke="A" stroke-width="3.500"/><path fill="H" d="M19 4h10v14h7L24 31 12 18h7z"/>',
  felssturz: '<path d="M12 5l3 9M36 5l-3 9M24 3v8" stroke="A" stroke-width="3.500"/><path fill="H" d="M14 17l12-3 11 8-2 12-13 4-11-8z"/><path fill="F" opacity=".35" d="M26 14l11 8-2 12-9-8z"/><path d="M5 43h38" stroke="A" stroke-width="3.500"/>',
};

/** Farbton und Sättigung des Hintergrunds je Klasse, Itemgruppe und Seltenheit. */
const TOENE: Record<string, readonly [number, number]> = {
  magier: [22, 1], kaempfer: [4, 1], schuetze: [146, 1], tank: [42, 1], assassine: [285, 1], unterstuetzer: [200, 1],
  angriff: [8, 0.9], macht: [256, 0.85], schutz: [96, 0.7], support: [188, 0.9], schuhe: [214, 0.55], silber: [214, 0.4], gold: [38, 1.3], prismatisch: [290, 1], zauber: [224, 1.1], shop: [30, 0.6],
};

/**
 * Items, Augments, Zauber und die Fähigkeiten der Freunde haben fertige Bilder auf drei Tafeln.
 * `npm run bilder` berechnet sie aus kleinen 3D-Modellen und schreibt dazu, welches Bild an welcher Stelle liegt.
 */
const BILDER = new Map(Object.entries(TAFELN).flatMap(([tafel, namen]) => {
  const spalten = Math.ceil(Math.sqrt(namen.length));
  const zeilen = Math.ceil(namen.length / spalten);
  return namen.map((name, i): [string, { tafel: string; groesse: string; lage: string }] => [name, {
    tafel, groesse: `${spalten * 100}% ${zeilen * 100}%`, lage: `${((i % spalten) / (spalten - 1)) * 100}% ${(Math.floor(i / spalten) / (zeilen - 1)) * 100}%`,
  }]);
}));

/** Malt ein Symbol in das Element. `klasse`: Klasse, Itemgruppe oder Seltenheit, sie bestimmt die Farben. */
export function symbolMalen(e: HTMLElement, name: string, klasse: string): void {
  const [ton, satt] = TOENE[klasse] ?? [0, 1];
  e.className = 'symbol';
  e.dataset.art = klasse;
  e.style.setProperty('--ton', String(ton));
  e.style.setProperty('--satt', String(satt));
  const b = BILDER.get(name);
  if (b) {
    e.classList.add('bild', b.tafel);
    e.style.setProperty('--groesse', b.groesse);
    e.style.setProperty('--lage', b.lage);
    e.replaceChildren();
    return;
  }
  const z = ZEICHNUNGEN[name];
  if (!z) throw new Error(`Das Symbol „${name}“ fehlt.`);
  const hsl = (s: number, l: number) => `"hsl(${ton} ${Math.min(100, s * satt)}% ${l}%)"`;
  const innen = z.replace(/"H"/g, '"#fff4de"').replace(/"A"/g, hsl(85, 62)).replace(/"F"/g, hsl(45, 18))
    // Flächen und Linien schließen sich je Form aus: ohne Angabe nichts füllen
    .replace(/<(path|circle|ellipse|rect)(?![^>]*fill=)/g, '<$1 fill="none"');
  e.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${innen}</svg>`;
}

/** Nur die Zeichnung ohne Hintergrund, für kleine Zeichen neben Zahlen. */
export const zeichen = (name: string): string =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${ZEICHNUNGEN[name].replace(/"H"/g, '"#fff4de"').replace(/"F"/g, '"#3a3148"')}</svg>`;

/** Für den Test: Zu jedem Namen muss es eine Zeichnung oder ein Bild geben. */
export const SYMBOLNAMEN = [...Object.keys(ZEICHNUNGEN), ...BILDER.keys()];
