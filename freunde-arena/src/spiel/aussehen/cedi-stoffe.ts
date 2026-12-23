import type * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichneter Stoff für Cedi: weißes Trikot mit einem Winkel in Schwarz, Rot und Gold. Ohne Wappen, Schrift und Streifen. */
const FALTE = ['rgba(120,128,150,.42)', 'rgba(255,255,255,.85)'] as const;
const [SCHWARZ, ROT, GOLD] = ['#1d1b22', '#c8202c', '#f4ae1c'];

/** Spitzer Ausschnitt, im Nacken rund. */
const ausschnitt = (a: number): number => {
  const s = Math.abs(a);
  return s < 44 ? 1.105 + 0.0034 * s : s < 140 ? OBEN : 1.205 + 0.03 * ((180 - s) / 40) ** 2;
};
/** Der Winkel läuft von der Brustmitte zu den Schultern hinauf. */
const winkel = (tief: number) => (a: number): number => 1.03 - tief + 0.0034 * Math.min(84, Math.abs(a));

const trikotBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.strokeStyle = 'rgba(150,80,60,.35)';
  g.lineWidth = 5;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(px(s * 7), py(1.175));
    g.quadraticCurveTo(px(s * 20), py(1.17), px(s * 36), py(1.2));
    g.stroke();
  }
  g.save();
  unterhalb(g, ausschnitt);
  g.clip();
  g.fillStyle = '#fbfbf8';
  g.fillRect(0, 0, B, H);
  // Feines Lochmuster wie bei Sportstoff
  g.fillStyle = 'rgba(150,160,185,.2)';
  for (let y = 150; y < H; y += 12) for (let x = (y / 12) % 2 ? 0 : 6; x < B; x += 12) g.fillRect(x, y, 3, 3);
  g.save();
  g.beginPath();
  g.rect(px(-88), 0, px(88) - px(-88), H);
  g.clip();
  [SCHWARZ, ROT, GOLD].forEach((farbe, i) => {
    unterhalb(g, winkel(i * 0.068), 0.4);
    g.fillStyle = farbe;
    g.fill();
  });
  unterhalb(g, winkel(3 * 0.068), 0.4);
  g.fillStyle = '#fbfbf8';
  g.fill();
  g.restore();
  for (const s of [-1, 1]) {
    falte(g, [px(s * 64), 300], [px(s * 46), 352], [px(s * 20), 368], 6, FALTE);
    falte(g, [px(s * 60), 424], [px(s * 36), 452], [px(s * 10), 440], 6, FALTE);
    falte(g, [px(s * 124), 300], [px(s * 146), 356], [px(s * 170), 342], 6, FALTE);
  }
  g.fillStyle = 'rgba(110,116,140,.5)';
  for (const y of [H - 22, H - 13]) g.fillRect(0, y, B, 2.5);
  g.restore();
  linie(g, (a) => ausschnitt(a), ROT, 26);
  linie(g, (a) => ausschnitt(a) - 0.002, SCHWARZ, 19);
  schatten(g, 0.34);
}));
export const trikot = (haut: string): THREE.CanvasTexture => textur(trikotBild(haut));
