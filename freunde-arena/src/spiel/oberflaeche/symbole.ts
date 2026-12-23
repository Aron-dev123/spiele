import { AUSRUESTUNG } from './symbole-ausruestung';
import { NEUE_ITEMS, WERTZEICHEN } from './symbole-neu';

/**
 * Selbst gezeichnete Symbole für Fähigkeiten, 48 × 48 Punkte. `H` steht für die
 * helle Zeichenfarbe, `A` für die Akzentfarbe der Klasse.
 */
const STERN = (x: number, y: number, r: number) =>
  `<path fill="H" d="M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z"/>`;

const ZEICHNUNGEN: Record<string, string> = {
  ...AUSRUESTUNG,
  ...NEUE_ITEMS,
  ...WERTZEICHEN,
  dickschaedel: '<path fill="H" d="M8 22C8 10 15 4 24 4s16 6 16 18c0 7-3 12-7 15l-2 5H17l-2-5C11 34 8 29 8 22z"/><path fill="A" d="M7 19C7 9 14 2 24 2s17 7 17 17c-5-6-11-8-17-8S12 13 7 19z"/><path d="M13 21l8 3M35 21l-8 3" stroke="F" stroke-width="3"/><circle cx="18" cy="27" r="2.200" fill="F"/><circle cx="30" cy="27" r="2.200" fill="F"/><path fill="A" d="M16 34c3-4 13-4 16 0-5 1-11 1-16 0z"/><path d="M3 34l5-2M4 42l5-4M45 34l-5-2M44 42l-5-4" stroke="A" stroke-width="3"/>',
  muscleup: '<path d="M3 9h42" stroke="A" stroke-width="5"/><path d="M7 9v34M41 9v34" stroke="A" stroke-width="3" opacity=".6"/><circle cx="22" cy="19" r="6" fill="H"/><path d="M14 10v10l6 8M31 10v9l-7 9" stroke="H" stroke-width="4"/><path d="M22 26v7l11 1 8 6M22 33l10 5 6 6" stroke="H" stroke-width="5"/>',
  grossputz: '<path d="M40 4 22 27" stroke="H" stroke-width="4"/><path fill="A" d="M14 22l14 10-3 5-14-10z"/><path fill="H" d="M10 27l14 10-3 7-4-2-2 3-4-3-3 2-3-4-3-1z"/><circle cx="36" cy="33" r="5" stroke="A" stroke-width="2.500"/><circle cx="43" cy="24" r="3" stroke="A" stroke-width="2.500"/><circle cx="33" cy="43" r="2.500" fill="A"/>',
  homeoffice: '<path fill="A" d="M9 12h30v22H9z"/><path fill="F" d="M12 15h24v16H12z"/><circle cx="24" cy="21" r="4" fill="H"/><path fill="H" d="M16 31c0-5 4-6 8-6s8 1 8 6z"/><path fill="H" d="M4 36h40l-3 6H7z"/><path d="M15 10c3-7 15-7 18 0" stroke="H" stroke-width="2.500" stroke-dasharray="3 4"/>',
  anruf: '<rect x="15" y="4" width="18" height="38" rx="4" fill="H"/><path fill="F" d="M18 9h12v25H18z"/><path fill="A" d="M24 27c-5-4-6-6-6-9 0-4 5-4 6-1 1-3 6-3 6 1 0 3-1 5-6 9z"/><circle cx="24" cy="38" r="1.800" fill="F"/><path d="M10 15c-3 5-3 11 0 16M4 11c-5 8-5 17 0 25M38 15c3 5 3 11 0 16M44 11c5 8 5 17 0 25" stroke="A" stroke-width="3"/>',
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
  pause: '<path d="M10 27C11 12 17 8 24 8s13 4 14 19" stroke="A" stroke-width="2.500" stroke-dasharray="4 4"/><g transform="translate(24 11) rotate(20)"><circle r="7" fill="H"/><path fill="A" d="M0 -7A7 7 0 0 1 0 7A10.5 10.5 0 0 0 0 -7zM0 -7A7 7 0 0 0 -7 0A11.9 11.9 0 0 1 0 -7z"/></g><g transform="translate(10 33) rotate(-30)"><circle r="7" fill="H"/><path fill="A" d="M0 -7A7 7 0 0 1 0 7A10.5 10.5 0 0 0 0 -7zM0 -7A7 7 0 0 0 -7 0A11.9 11.9 0 0 1 0 -7z"/></g><g transform="translate(38 33) rotate(70)"><circle r="7" fill="H"/><path fill="A" d="M0 -7A7 7 0 0 1 0 7A10.5 10.5 0 0 0 0 -7zM0 -7A7 7 0 0 0 -7 0A11.9 11.9 0 0 1 0 -7z"/></g><path d="M4 43h12M32 43h12" stroke="H" stroke-width="3"/>',
  karteikarte: '<rect x="7" y="17" width="31" height="22" rx="2.500" transform="rotate(-12 22 28)" fill="A"/><rect x="9" y="12" width="31" height="22" rx="2.500" transform="rotate(8 24 23)" fill="H"/><path d="M14.500 16.500l22 3" stroke="A" stroke-width="3"/><path d="M14 22.500l21 3M13 28l12 1.700" stroke="F" stroke-width="2.200" opacity=".7"/>',
  muenzen: '<path fill="H" d="M4 36V24l9-7c3-2 6-1 8 1l9 1c4 0 4 5 0 5h-7l14-1c5 0 5 6 0 7l-14 6c-3 1-6 1-9 0z"/><circle cx="33" cy="11" r="6.500" fill="A"/><circle cx="19" cy="8" r="4.500" fill="A"/><circle cx="43" cy="19" r="3.500" fill="A"/><path d="M33 8v6" stroke="F" stroke-width="2.500"/>',
  kart: '<path fill="H" d="M5 30h9l3-8h9l4 7 13 2v5H5z"/><circle cx="13" cy="37" r="6" fill="A"/><circle cx="36" cy="37" r="6" fill="A"/><circle cx="13" cy="37" r="2" fill="F"/><circle cx="36" cy="37" r="2" fill="F"/><path d="M8 29V7h9" stroke="H" stroke-width="2.500"/><path fill="A" d="M14 8h7l1.500 9h-10z"/>',
  spanisch: '<path fill="H" d="M9 6h30a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H24L13 43V33H9a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5z"/><path d="M17 18v9M31 12v9" stroke="F" stroke-width="4.500"/><circle cx="17" cy="12.500" r="2.500" fill="A"/><circle cx="31" cy="26.500" r="2.500" fill="A"/>',
  puls: '<path fill="#ff5a56" d="M24 42C12 33 5 26 5 17 5 7 18 4 24 14 30 4 43 7 43 17c0 9-7 16-19 25z"/><path d="M4 24h11l4-9 6 18 5-13 3 4h11" stroke="H" stroke-width="3.500"/>',
  herzbube: '<rect x="6" y="11" width="24" height="33" rx="3" transform="rotate(-14 18 27)" fill="A"/><rect x="14" y="5" width="26" height="37" rx="3" transform="rotate(8 27 23)" fill="H"/><path fill="#e0303a" d="M24.500 35c-6-6-9-9-8-14 1-5 8-5 9 0 2-4 9-3 9 2 0 5-4 8-10 12z"/><path fill="#e8a020" d="M20.500 15.500l-.5-6 3.500 3 3.500-4.500 2.500 5 4-2-1.500 6z"/>',
  riegel: '<g transform="rotate(-40 24 24)"><path fill="#6b3a1e" d="M31 15h13v18H31z"/><path fill="H" d="M41 18h3v12h-3z"/><path fill="#f08a2c" d="M7 14h26l-2 3 2 3-2 4 2 4-2 3 2 3H7z"/><path fill="H" d="M13 14h9v20h-9z"/><path d="M24 14v20" stroke="#d22a2a" stroke-width="2.500"/><path fill="#f08a2c" d="M8 16 1 13l2 5-2 6 2 6-2 5 7-3z"/></g>',
  raucherpause: '<path fill="H" d="M5 33h25v7H5z"/><path fill="#e09a50" d="M5 33h8v7H5z"/><path fill="#ff6a28" d="M30 33h4v7h-4z"/><path d="M38 33c5-3-2-7 3-12s-1-7 1-13" stroke="A" stroke-width="3.500"/><path fill="A" opacity=".85" d="M9 26c-5-1-5-8 0-9 0-6 8-8 11-3 5-2 9 2 8 6 4 1 3 7-1 7H11z"/>',
  tanzflaeche: '<path fill="A" d="M4 42l7-11h9l-3 11z"/><path fill="H" d="M17 42l3-11h8l3 11z"/><path fill="#2ad4ff" d="M31 42l-3-11h9l7 11z"/><path d="M24 2v5" stroke="H" stroke-width="2.500"/><circle cx="24" cy="17" r="10.500" fill="H"/><path d="M14 14h20M14 20.500h20M24 7v21M19 8c-3 6-3 12 0 18M29 8c3 6 3 12 0 18" stroke="A" stroke-width="1.800"/><path d="M7 8l3 3M41 8l-3 3M5 19h3M43 19h-3" stroke="H" stroke-width="2.500"/>',
  stroboskop: '<path fill="H" opacity=".9" d="M17 17 44 5v38L17 31z"/><path fill="A" opacity=".55" d="M17 21 44 17v14L17 27z"/><rect x="4" y="13" width="14" height="22" rx="3" fill="A"/><path d="M8 18h6M8 24h6M8 30h6" stroke="F" stroke-width="2.500"/>',
  tanzschritt: '<circle cx="28" cy="8.500" r="5" fill="H"/><path d="M28 15l-3 13M27 17l10-2 4-9M27 18l-9 3-5-7M25 28l8 6-2 10M25 28l-7 6-8 1" stroke="H" stroke-width="4.500"/><path d="M4 21h6M3 28h8M18 43h8" stroke="A" stroke-width="3.500"/>',
  gesellschaft: '<circle cx="11" cy="17" r="5.500" fill="A"/><path fill="A" d="M2 38c0-9 3-14 9-14s9 5 9 14z"/><circle cx="37" cy="17" r="5.500" fill="A"/><path fill="A" d="M28 38c0-9 3-14 9-14s9 5 9 14z"/><circle cx="24" cy="15" r="7" fill="H"/><path fill="H" stroke="F" stroke-width="2" d="M12 43c0-13 4-19 12-19s12 6 12 19z"/>',
  shots: '<path fill="H" d="M4 12h18l-4 27H8z"/><path fill="A" d="M6 21h14l-2.500 15h-9z"/><path fill="H" d="M27 12h18l-4 27H31z"/><path fill="A" d="M29 21h14l-2.500 15h-9z"/><path d="M19 7l-2-4M24 6V2M29 7l2-4" stroke="A" stroke-width="3"/>',
  tabelle: '<rect x="4" y="8" width="40" height="32" rx="2.500" fill="H"/><path fill="#4a6ad8" d="M4 10.500A2.500 2.500 0 0 1 6.500 8h35a2.500 2.500 0 0 1 2.500 2.500V16H4z"/><path fill="#7fd48a" d="M4 16h13v8H4zM31 32h13v8H31z"/><path fill="#ffd05a" d="M31 16h13v8H31zM4 32h13v8H4z"/><path fill="#e0303a" d="M16 23h16v10H16z"/><path d="M17 16v24M31 16v24M4 24h40M4 32h40" stroke="F" stroke-width="1.800"/><path d="M24 25v3.500M24 31v.2" stroke="H" stroke-width="2.600"/>',
  vollgas: '<path d="M3 15h9M2 23h7M3 31h9" stroke="A" stroke-width="3.500"/><path d="M15 6v38" stroke="H" stroke-width="3.500"/><path fill="H" d="M17 7c8-4 14 4 27 0v24c-13 4-19-4-27 0z"/><path fill="F" d="M17 7c2.300-1.100 4.500-1.300 6.800-1v8.100c-2.300-.3-4.500-.1-6.800 1zM30.600 8c2.300.7 4.500 1.200 6.700 1.100v8c-2.200.1-4.400-.4-6.700-1.100zM23.800 14.100c2.300.3 4.500 1.100 6.800 1.900v8c-2.300-.8-4.500-1.600-6.800-1.900zM37.300 17.100c2.200 0 4.400-.4 6.700-1.200v8c-2.300.8-4.500 1.200-6.700 1.200zM17 23.100c2.300-1.100 4.500-1.300 6.800-1v8c-2.300-.3-4.500-.1-6.800.9zM30.600 24c2.300.7 4.500 1.200 6.700 1.100v7.200c-2.200.1-4.400-.4-6.700-1.100z"/>',
  aufdenarm: '<circle cx="24" cy="22" r="5" fill="H"/><path d="M24 28v8M24 36l-6 8M24 36l6 8M13 15l3 11 8 4 8-4 3-11" stroke="H" stroke-width="4.500"/><circle cx="6.500" cy="9" r="4.500" fill="A"/><path d="M13 11h16M29 11l8-5 6 2M29 11l9 2 5-3M17 10l-2-6" stroke="A" stroke-width="4.500"/>',
  warmgelaufen: '<path fill="#ff7a2a" d="M8 30c-5-6-2-12 2-16 0 4 2 5 4 6 0-6 3-11 9-14-1 5 2 8 6 12z"/><path fill="#ffd05a" d="M12 29c-2-4 0-7 3-9 0 3 2 4 3 5 1-4 3-6 5-7 0 4 2 7 4 10z"/><path fill="H" d="M4 29c4 2 8 1 11-3l5 1c2 5 7 8 14 9 6 1 10 2 10 6H4z"/><path fill="A" d="M4 39h40v4.500H4z"/><path d="M19 31l4-3M23.500 34l4-3" stroke="F" stroke-width="2.400"/>',
  zwischensprint: '<circle cx="31" cy="8.500" r="5" fill="H"/><path d="M28 15l-6 12M27 16l9 6 6-2M26 17l-9 0-4 7M22 27l9 5-2 11M22 27l-4 9-10 2" stroke="H" stroke-width="4.800"/><path d="M2 12h10M1 20h7M2 29h8" stroke="A" stroke-width="3.200"/>',
  spiegelglatze: '<path fill="A" opacity=".55" d="M22 13 47 1v29L26 22z"/><path fill="H" opacity=".85" d="M23 14 47 8v13L26 19z"/><path fill="#f3c0a0" d="M4 45c-1-7 1-11 2-15C4 17 11 9 20 10c8 1 12 7 12 14 0 5-3 8-4 12-1 5-2 6-7 6l-2 3z"/><path fill="#ffffff" d="M20 13c4 0 7 2 8 5-2 2-6 1-9-1-2-2-1-4 1-4z"/><path d="M21 28l5-1" stroke="F" stroke-width="3"/><path fill="#4c3022" d="M12 34c4 2 9 1 16-1l-1 5c-1 4-3 5-6 4-4-1-8-3-9-8z"/>',
  wette: '<rect x="5" y="9" width="24" height="34" rx="3" transform="rotate(-10 17 26)" fill="A"/><rect x="13" y="5" width="26" height="37" rx="3" transform="rotate(7 26 23)" fill="H"/><path d="M19 17l7 8M26.500 16.500l-8 8" stroke="#d8262e" stroke-width="3.600"/><path d="M30 17.500c1-4 7-3 6.500 1-.4 3-5 5-7.500 9l7 1" stroke="#d8262e" stroke-width="3.600"/><circle cx="37" cy="38" r="8" fill="#f2b632"/><circle cx="37" cy="38" r="4.500" fill="none" stroke="F" stroke-width="2" stroke-dasharray="3 2.200"/>',
  schlussrunde: '<ellipse cx="24" cy="31" rx="20" ry="12" stroke="A" stroke-width="7"/><ellipse cx="24" cy="31" rx="20" ry="12" stroke="H" stroke-width="1.600" stroke-dasharray="4 4"/><path d="M14 4v28" stroke="H" stroke-width="3.500"/><path fill="H" d="M15 4h24v15H15z"/><path fill="F" d="M15 4h6v5h-6zM27 4h6v5h-6zM21 9h6v5h-6zM33 9h6v5h-6zM15 14h6v5h-6zM27 14h6v5h-6z"/>',
  fels: '<path fill="H" d="M4 40 19 11l9 14 5-7 11 22z"/><path fill="A" d="M19 11l9 14-7 15H4z" opacity=".75"/>',
};

/** Farbton und Sättigung des Hintergrunds je Klasse, Itemgruppe und Seltenheit. */
const TOENE: Record<string, readonly [number, number]> = {
  magier: [22, 1], kaempfer: [4, 1], schuetze: [146, 1], tank: [42, 1], assassine: [285, 1], unterstuetzer: [200, 1],
  angriff: [12, 1], macht: [262, 1], schutz: [88, 0.9], support: [186, 1], schuhe: [24, 0.75], silber: [214, 0.4], gold: [43, 1.35], prismatisch: [312, 1.25], zauber: [224, 1.1], shop: [30, 0.7],
};

/** `klasse`: Klasse, Itemgruppe oder Seltenheit, sie bestimmt die Farben. */
export function symbol(name: string, klasse: string): string {
  const z = ZEICHNUNGEN[name];
  if (!z) throw new Error(`Das Symbol „${name}“ fehlt.`);
  const [ton, satt] = TOENE[klasse] ?? [0, 1];
  const hsl = (s: number, l: number) => `"hsl(${ton} ${Math.min(100, s * satt)}% ${l}%)"`;
  const innen = z.replace(/"H"/g, '"#fff4de"').replace(/"A"/g, hsl(85, 62)).replace(/"F"/g, hsl(45, 18))
    // Flächen und Linien schließen sich je Form aus: ohne Angabe nichts füllen
    .replace(/<(path|circle|ellipse|rect)(?![^>]*fill=)/g, '<$1 fill="none"');
  return `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><rect width="48" height="48" fill=${hsl(38, 20)}/><circle cx="24" cy="24" r="21" fill=${hsl(42, 27)}/>${innen}</svg>`;
}

/** Nur die Zeichnung ohne Hintergrund, für kleine Zeichen neben Zahlen. */
export const zeichen = (name: string): string =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${ZEICHNUNGEN[name].replace(/"H"/g, '"#fff4de"').replace(/"F"/g, '"#3a3148"')}</svg>`;

/** Für den Test: Zu jedem Namen muss es eine Zeichnung geben. */
export const SYMBOLNAMEN = Object.keys(ZEICHNUNGEN);
