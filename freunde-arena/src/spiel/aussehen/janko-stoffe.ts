import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Janko: grober Strick in Blau und Weiß, darunter ein rot-weiß kariertes Shirt. */
export const ROT = '#d8323a';

/** Kleine feste Zufallsfolge, damit der Strick bei jedem Start gleich aussieht. */
const wuerfel = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

const MASCHE = 16;
const strickBild = einmal(() => leinwand(256, 256, (g) => {
  g.fillStyle = '#33456f';
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  const n = 256 / MASCHE;
  for (let r = 0; r < n * 1.5; r++) {
    for (let c = 0; c < n; c++) {
      const w = wuerfel(r * 31 + c);
      // Mehrere gleiche Maschen nebeneinander geben die hellen Flecken
      const fleck = wuerfel(Math.floor(r / 2) * 17 + Math.floor((c + (r % 3)) / 2) * 7 + 3);
      g.strokeStyle = fleck > 0.66 ? (w > 0.35 ? '#e9edf6' : '#b9c5e0') : fleck > 0.44 ? '#7d92c4' : w > 0.5 ? '#4b629d' : '#3e5289';
      g.lineWidth = 5.4;
      const [x, y] = [c * MASCHE + MASCHE / 2, r * (MASCHE / 1.5) + 2];
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + s * 5.6, y);
        g.lineTo(x + s * 1.6, y + 9);
        g.stroke();
      }
    }
  }
}));
export const strick = (): THREE.CanvasTexture => {
  const t = textur(strickBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** Runder Ausschnitt. */
const ausschnitt = (a: number): number => 1.205 - 0.045 * Math.max(0, Math.cos((a * Math.PI) / 180)) ** 2;
const SPALTEN = 26;
const karoBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, ausschnitt);
  g.clip();
  g.fillStyle = '#fbf7f2';
  g.fillRect(0, 0, B, H);
  const breit = B / SPALTEN;
  const hoch = breit * 1.3;
  g.fillStyle = ROT;
  // Die Mitte der Brust liegt mitten in einem Feld
  for (let r = 0; r < H / hoch + 1; r++) for (let c = 0; c <= SPALTEN; c++) if ((r + c) % 2) g.fillRect((c - 0.5) * breit, r * hoch, breit, hoch);
  g.restore();
  linie(g, (a) => ausschnitt(a) - 0.012, '#8e1c26', 22);
  linie(g, (a) => ausschnitt(a) - 0.01, '#e2434a', 15);
  // Unter der Jacke liegt das Shirt im Schatten
  for (const s of [-1, 1]) {
    const w = g.createLinearGradient(px(s * 12), 0, px(s * 34), 0);
    w.addColorStop(0, 'rgba(50,20,40,0)');
    w.addColorStop(1, 'rgba(50,20,40,.42)');
    g.fillStyle = w;
    g.fillRect(Math.min(px(s * 12), px(s * 60)), py(1.2), px(48) - px(0), H);
  }
  schatten(g, 0.5);
}));
export const karoshirt = (haut: string): THREE.CanvasTexture => textur(karoBild(haut));
