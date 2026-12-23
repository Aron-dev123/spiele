import type * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Janik: Laufhemd ohne Ärmel und die Startnummer. Wo was liegt, steht in `zeichnen.ts`. */
export const TUERKIS = '#17b3a4';
const FALTE = ['rgba(6,70,78,.5)', 'rgba(150,246,232,.55)'] as const;

/** Runder Ausschnitt, breite Träger, tiefe Armlöcher. */
function kante(a: number): number {
  const s = Math.abs(a);
  if (s < 30) return 1.12 + 0.085 * (s / 30) ** 2.4;
  if (s < 52) return OBEN;
  if (s < 128) return 0.95 + 0.24 * (Math.abs(s - 90) / 38) ** 2.4;
  if (s < 150) return OBEN;
  return 1.17 + 0.04 * ((180 - s) / 30) ** 2;
}

const hemdBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.strokeStyle = 'rgba(150,80,60,.35)';
  g.lineWidth = 5;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(px(s * 7), py(1.165));
    g.quadraticCurveTo(px(s * 24), py(1.16), px(s * 46), py(1.195));
    g.stroke();
  }
  g.save();
  unterhalb(g, kante);
  g.clip();
  g.fillStyle = TUERKIS;
  g.fillRect(0, 0, B, H);
  // Dunkle Seitenteile aus Netzstoff, damit es luftig bleibt
  for (const s of [-1, 1]) {
    g.fillStyle = '#143b52';
    g.beginPath();
    for (const [a, h] of [[66, 1.2], [70, 0.9], [84, 0.72], [80, 0.47], [116, 0.47], [104, 0.72], [112, 0.9], [116, 1.2]]) g.lineTo(px(s * a), py(h));
    g.fill();
    g.fillStyle = 'rgba(120,190,205,.3)';
    for (let y = 140; y < H; y += 11) for (let i = 0; i < 12; i++) g.fillRect(px(s * 91) - 60 + i * 11 + ((y / 11) % 2) * 5, y, 3.5, 3.5);
  }
  // Schräger heller Streifen über der Brust
  g.fillStyle = '#f7fbf4';
  g.beginPath();
  for (const [a, h] of [[-52, 1.27], [-30, 1.27], [68, 0.88], [70, 0.76]]) g.lineTo(px(a), py(h));
  g.fill();
  for (const s of [-1, 1]) {
    falte(g, [px(s * 60), 190], [px(s * 48), 250], [px(s * 22), 276], 7, FALTE);
    falte(g, [px(s * 62), 392], [px(s * 40), 424], [px(s * 12), 414], 7, FALTE);
    falte(g, [px(s * 126), 330], [px(s * 146), 372], [px(s * 170), 360], 7, FALTE);
  }
  g.fillStyle = 'rgba(6,60,70,.55)';
  for (const y of [H - 24, H - 14]) g.fillRect(0, y, B, 2.5);
  g.restore();
  linie(g, (a) => kante(a), '#0d3a4c', 15);
  linie(g, (a) => kante(a) - 0.008, '#d8f23a', 7);
  schatten(g, 0.5);
}));

/** Startnummer: gelochte Ecken, oben der Name, große Zahl. Seitenverkehrt, wie alles auf dem Rumpf. */
const [NB, NH] = [512, 384];
const nummerBild = einmal(() => leinwand(NB, NH, (g: Stift) => {
  g.translate(NB, 0);
  g.scale(-1, 1);
  g.fillStyle = '#fffdf4';
  g.fillRect(0, 0, NB, NH);
  g.fillStyle = '#e8503a';
  g.fillRect(0, 0, NB, 78);
  g.fillRect(0, NH - 26, NB, 26);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = '800 58px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('JANIK', NB / 2, 43);
  g.fillStyle = '#1c2230';
  g.font = '900 250px "Trebuchet MS", Verdana, sans-serif';
  g.fillText('42', NB / 2, 228);
  g.fillStyle = '#8a8f9c';
  for (const x of [24, NB - 24]) for (const y of [100, NH - 46]) {
    g.beginPath();
    g.arc(x, y, 9, 0, 7);
    g.fill();
  }
}));

export const laufhemd = (haut: string): THREE.CanvasTexture => textur(hemdBild(haut));
export const startnummer = (): THREE.CanvasTexture => textur(nummerBild(0));
