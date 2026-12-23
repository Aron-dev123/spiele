import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, falte, leinwand, linie, px, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Robin: weites weißes Shirt. Wo was liegt, steht in `zeichnen.ts`. */
const WEISS = '#eceae8';
const FALTE = ['rgba(84,92,132,.5)', 'rgba(255,255,255,.95)'] as const;

/** Runder Ausschnitt, vorn etwas tiefer. */
const ausschnitt = (a: number): number => 1.2 - 0.05 * Math.max(0, Math.cos((a * Math.PI) / 180)) ** 2;

const shirtBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, ausschnitt);
  g.clip();
  g.fillStyle = WEISS;
  g.fillRect(0, 0, B, H);
  // Lockerer Stoff wirft lange Falten: von den Achseln schräg nach unten und über dem Saum
  for (const s of [-1, 1]) {
    falte(g, [px(s * 62), 150], [px(s * 46), 230], [px(s * 14), 262], 8, FALTE);
    falte(g, [px(s * 74), 210], [px(s * 58), 300], [px(s * 26), 340], 8, FALTE);
    falte(g, [px(s * 70), 372], [px(s * 44), 402], [px(s * 8), 388], 9, FALTE);
    falte(g, [px(s * 112), 170], [px(s * 132), 262], [px(s * 164), 286], 8, FALTE);
    falte(g, [px(s * 106), 330], [px(s * 134), 384], [px(s * 172), 372], 9, FALTE);
  }
  // Doppelte Naht am Saum
  g.strokeStyle = 'rgba(120,126,156,.6)';
  g.lineWidth = 2.5;
  for (const y of [H - 22, H - 14]) g.strokeRect(-4, y, B + 8, 0.01);
  g.restore();
  // Bündchen am Hals
  linie(g, (a) => ausschnitt(a) - 0.012, 'rgba(120,126,156,.55)', 24);
  linie(g, (a) => ausschnitt(a) - 0.01, '#ffffff', 17);
  // Kühler Schatten nach unten und unter den Armen
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0.3, 'rgba(70,78,120,0)');
  v.addColorStop(1, 'rgba(70,78,120,.34)');
  g.fillStyle = v;
  g.fillRect(0, 0, B, H);
  schatten(g, 0.35);
}));

const aermelBild = einmal(() => leinwand(512, 256, (g) => {
  g.fillStyle = WEISS;
  g.fillRect(0, 0, 512, 256);
  // Zum Saum hin dunkler, damit sich der Ärmel vom Shirt abhebt
  const s = g.createLinearGradient(0, 0, 0, 256);
  s.addColorStop(0.3, 'rgba(70,78,120,0)');
  s.addColorStop(1, 'rgba(70,78,120,.26)');
  g.fillStyle = s;
  g.fillRect(0, 0, 512, 256);
  for (const [y, versatz] of [[92, 0], [136, 70], [176, -60]]) falte(g, [110 + versatz, y], [250 + versatz, y + 30], [400 + versatz, y - 4], 8, FALTE);
  g.fillStyle = 'rgba(120,126,156,.6)';
  for (const y of [232, 241]) g.fillRect(0, y, 512, 2.5);
  const v = g.createLinearGradient(0, 0, 512, 0);
  for (const [t, a] of [[0, 0.34], [0.3, 0], [0.7, 0], [1, 0.34]]) v.addColorStop(t, `rgba(70,74,110,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 256);
}));

export const shirt = (haut: string): THREE.CanvasTexture => textur(shirtBild(haut));
export const shirtaermel = (): THREE.CanvasTexture => textur(aermelBild(0));

const pokalBild = einmal(() => leinwand(768, 96, (g) => {
  g.fillStyle = '#2338b0';
  g.fillRect(0, 0, 768, 96);
  g.fillStyle = '#ffc83a';
  for (const y of [0, 88]) g.fillRect(0, y, 768, 8);
  g.font = `900 82px 'Alegreya Sans', 'Trebuchet MS', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.letterSpacing = '6px';
  g.fillStyle = '#fff0b0';
  g.fillText('OLYMPIADAY', 387, 52);
}));
/** Band um den Kelch des Pokals. Nur der Name, keine Ringe oder anderen Zeichen. */
export const pokalschrift = (): THREE.CanvasTexture => {
  const t = textur(pokalBild(0));
  t.flipY = true;
  return t;
};
