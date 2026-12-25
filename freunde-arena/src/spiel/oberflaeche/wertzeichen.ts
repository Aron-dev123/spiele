// Alle Zeichen sind selbst gezeichnet, 48 × 48 Punkte. Zu `H`, `A` und `F` siehe symbole.ts
const L = (d: string, f = 'H', w = 3) => `<path d="${d}" stroke="${f}" stroke-width="${w}"/>`;
const P = (d: string, f = 'A') => `<path fill="${f}" d="${d}"/>`;
const O = (x: number, y: number, r: number, f = 'H') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const R = (x: number, y: number, b: number, h: number, f = 'A', r = 2) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" rx="${r}" fill="${f}"/>`;
const STERN = (x: number, y: number, r: number, f = '#ffe27a') =>
  P(`M${x} ${y - r}l${r * 0.28} ${r * 0.72} ${r * 0.72} ${r * 0.28}-${r * 0.72} ${r * 0.28}-${r * 0.28} ${r * 0.72}-${r * 0.28}-${r * 0.72}-${r * 0.72}-${r * 0.28} ${r * 0.72}-${r * 0.28}z`, f);

/** Kleine Zeichen für die Werte, in der Werteleiste und auf den Wertepaketen. */
export const WERTZEICHEN: Record<string, string> = {
  'wert-leben': P('M24 42C6 29 3 20 6 13c4-8 14-7 18 1 4-8 14-9 18-1 3 7 0 16-18 29z', '#5ad86a') + L('M12 16c1-3 3-4 6-4', '#d8ffd8', 3),
  'wert-angriff': P('M42 4 41 14 20 34l-6-6L34 7z', 'H') + L('M10 25l13 13M16 33 7 42', '#ff9a4a', 5),
  'wert-macht': P('M24 3l5 13 14 1-11 9 4 14-12-8-12 8 4-14L5 17l14-1z', '#b68cff') + O(24, 22, 5, 'H'),
  'wert-ruestung': P('M24 3l18 6c0 17-5 28-18 36C11 37 6 26 6 9z', '#ffc85a') + P('M24 9l12 4c0 12-4 20-12 26z', '#c98a1a'),
  'wert-widerstand': P('M24 3l18 6c0 17-5 28-18 36C11 37 6 26 6 9z', '#6ab8ff') + STERN(24, 22, 11, '#ffffff'),
  'wert-tempo': P('M8 13c5 3 10 1 12-6l9-2c3 12 8 15 15 17 4 1 4 8 2 10H8z', '#ffe27a') + R(7, 33, 39, 6, 'H', 3) + L('M1 18h5M1 25h5', 'H', 3),
  'wert-angriffstempo': P('M42 4 41 14 24 30l-6-6L34 7z', 'H') + L('M15 21l12 12M20 28 12 36', '#ffd04a', 5) + L('M3 12h10M2 20h7M3 28h6', '#ffd04a', 3),
  'wert-eile': O(24, 25, 18, '#7ae0c8') + O(24, 25, 13, 'F') + L('M24 25V15M24 25l7 4', 'H', 3.500) + L('M20 3h8', 'H', 4),
  'wert-krit': STERN(24, 24, 22, '#ff6a4a') + STERN(24, 24, 12, '#ffe27a'),
  'wert-durchschlag': P('M24 5l14 5c0 14-4 22-14 29C14 32 10 24 10 10z', '#8a8f9a') + L('M3 45 34 14', '#ff9a4a', 5) + P('M42 5l-3 13-10-10z', '#ff9a4a'),
  'wert-lebensraub': P('M24 3c9 12 15 19 15 27a15 15 0 0 1-30 0c0-8 6-15 15-27z', '#e0383a') + L('M24 23v14M17 30h14', 'H', 4.500),
  'wert-zaehigkeit': P('M10 24V12c0-5 6-5 6 0V8c0-5 7-5 7 0V7c0-5 7-5 7 0v3c0-5 7-5 7 0v18c0 10-5 16-14 16S10 38 10 24z', '#ffb880') + L('M16 12v8M23 9v11M30 10v10', 'F', 2),
  'wert-heilung': R(6, 6, 36, 36, 'H', 8) + P('M20 13h8v7h7v8h-7v7h-8v-7h-7v-8h7z', '#5ad86a'),
};
