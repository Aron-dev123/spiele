import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Tim: helles Shirt mit abgeschnittenen Ärmeln und das Karohemd um die Hüfte. */
const FALTE = ['rgba(132,112,104,.38)', 'rgba(255,255,255,.9)'] as const;

/** Enger runder Ausschnitt, breite Schultern, weite Armlöcher. */
function kante(a: number): number {
  const s = Math.abs(a);
  const hals = 1.216 - 0.036 * Math.max(0, Math.cos((a * Math.PI) / 180)) ** 2;
  if (s < 62 || s > 118) return s > 40 && s < 140 ? OBEN : hals;
  return 1.0 + 0.26 * (Math.abs(s - 90) / 28) ** 2.6;
}

const shirtBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, kante);
  g.clip();
  g.fillStyle = '#f8f3e8';
  g.fillRect(0, 0, B, H);
  // Brusttasche auf seiner linken Seite, von vorn gesehen rechts
  g.strokeStyle = 'rgba(150,132,120,.6)';
  g.lineWidth = 3;
  g.strokeRect(px(20), py(1.06), px(46) - px(20), py(0.93) - py(1.06));
  g.fillStyle = 'rgba(150,132,120,.22)';
  g.fillRect(px(20), py(1.06), px(46) - px(20), 9);
  for (const s of [-1, 1]) {
    falte(g, [px(s * 58), 176], [px(s * 44), 232], [px(s * 20), 246], 7, FALTE);
    falte(g, [px(s * 66), 330], [px(s * 42), 366], [px(s * 14), 352], 7, FALTE);
    falte(g, [px(s * 34), 410], [px(s * 20), 436], [px(s * 4), 428], 6, FALTE);
    falte(g, [px(s * 122), 240], [px(s * 142), 290], [px(s * 168), 282], 7, FALTE);
    falte(g, [px(s * 118), 362], [px(s * 146), 396], [px(s * 172), 384], 7, FALTE);
  }
  g.restore();
  linie(g, (a) => kante(a) - 0.002, 'rgba(150,120,104,.75)', 12);
  linie(g, (a) => kante(a) - 0.014, '#fffcf4', 14);
  linie(g, (a) => kante(a) - 0.034, 'rgba(160,140,126,.55)', 2.5);
  schatten(g, 0.42);
}));

/** Rotes Holzfällerkaro mit dunklen Balken und einem hellen Faden, als Kachel. */
const karoBild = einmal(() => leinwand(128, 128, (g: Stift) => {
  g.fillStyle = '#c8362c';
  g.fillRect(0, 0, 128, 128);
  for (const quer of [false, true]) {
    const balken = (ab: number, dick: number, farbe: string) => {
      g.fillStyle = farbe;
      if (quer) g.fillRect(0, ab, 128, dick);
      else g.fillRect(ab, 0, dick, 128);
    };
    balken(0, 52, 'rgba(26,20,44,.5)');
    balken(22, 7, 'rgba(255,220,150,.65)');
    balken(86, 6, 'rgba(26,20,44,.55)');
  }
}));

export const reiseshirt = (haut: string): THREE.CanvasTexture => textur(shirtBild(haut));
export const karo = (): THREE.CanvasTexture => {
  const t = textur(karoBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
