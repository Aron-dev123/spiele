import type * as THREE from 'three';
import { RAD } from './form';
import { einmal } from './teile';
import { B, H, type Stift, falte, leinwand, px, py, schatten, textur } from './zeichnen';

/** Gezeichnete Stoffe für Aron: heller Karate-Anzug mit gekreuztem Kragen. Wo was liegt, steht in `zeichnen.ts`. */
const LEINEN = '#f3ead6';
const NAHT = 'rgba(150,120,84,.7)';
const FALTE = ['rgba(146,112,78,.42)', 'rgba(255,255,250,.95)'] as const;

/** Grobes Gewebe, damit der Anzug nicht nach Plastik aussieht. */
function gewebe(g: Stift, breit: number, hoch: number): void {
  g.fillStyle = LEINEN;
  g.fillRect(0, 0, breit, hoch);
  g.fillStyle = 'rgba(160,130,92,.13)';
  for (let y = 0; y < hoch; y += 7) for (let x = (y / 7) % 2 ? 5 : 0; x < breit; x += 10) g.fillRect(x, y, 5, 3);
}
/** Kragenband entlang mehrerer Punkte: Schatten, Stoff, zwei Nähte. */
function band(g: Stift, punkte: [number, number][], breit: number): void {
  const zug = (dick: number, farbe: string) => {
    g.strokeStyle = farbe;
    g.lineWidth = dick;
    g.beginPath();
    g.moveTo(px(punkte[0][0]), py(punkte[0][1]));
    for (const [a, h] of punkte.slice(1)) g.lineTo(px(a), py(h));
    g.stroke();
  };
  zug(breit + 13, 'rgba(110,80,56,.5)');
  zug(breit, '#fdf7e8');
  zug(breit * 0.56, NAHT);
  zug(breit * 0.56 - 5, '#fdf7e8');
}

const jackeBild = einmal((haut: string) => leinwand(B, H, (g) => {
  gewebe(g, B, H);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    falte(g, [px(s * 66), 170], [px(s * 58), 238], [px(s * 40), 300], 8, FALTE);
    falte(g, [px(s * 78), 250], [px(s * 74), 318], [px(s * 58), 350], 8, FALTE);
    falte(g, [px(s * 118), 180], [px(s * 134), 262], [px(s * 160), 300], 8, FALTE);
    falte(g, [px(s * 112), 420], [px(s * 118), 462], [px(s * 110), 500], 9, FALTE);
    falte(g, [px(s * 40), 416], [px(s * 34), 460], [px(s * 42), 500], 9, FALTE);
  }
  // Haut im Ausschnitt, darüber erst der untere, dann der obere Kragen
  g.fillStyle = haut;
  g.beginPath();
  for (const [a, h] of [[-42, 1.28], [-33, 1.2], [5, 0.95], [33, 1.2], [42, 1.28]]) g.lineTo(px(a), py(h));
  g.fill();
  g.strokeStyle = 'rgba(150,80,60,.4)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(px(0), py(1.14));
  g.lineTo(px(1), py(1.02));
  g.stroke();
  band(g, [[43, 1.3], [32, 1.2], [6, 1.0]], 40);
  band(g, [[-43, 1.3], [-32, 1.2], [44, 0.68], [54, 0.46]], 42);
  // Im Nacken läuft der Kragen durch
  band(g, [[-180, 1.21], [-120, 1.215], [-43, 1.26]], 34);
  band(g, [[43, 1.26], [120, 1.215], [180, 1.21]], 34);
  g.fillStyle = NAHT;
  for (const y of [H - 26, H - 15]) g.fillRect(0, y, B, 3);
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0.35, 'rgba(140,100,66,0)');
  v.addColorStop(1, 'rgba(140,100,66,.3)');
  g.fillStyle = v;
  g.fillRect(0, 0, B, H);
  schatten(g, 0.3);
  // Stern im Kreis auf dem Rücken, die Bildkante läuft mitten hindurch
  for (const x of [0, B]) {
    const y = py(0.93);
    g.strokeStyle = g.fillStyle = '#33539c';
    g.lineWidth = 9;
    g.beginPath();
    g.ellipse(x, y, 96, 96 * ((H / 0.79) / (B / (2 * Math.PI * 0.33))), 0, 0, 7);
    g.stroke();
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const [r, w] = [i % 2 ? 28 : 68, i * 36 * RAD];
      g.lineTo(x + Math.sin(w) * r, y - Math.cos(w) * r * 1.3);
    }
    g.fill();
  }
}));

const aermelBild = einmal(() => leinwand(512, 256, (g) => {
  gewebe(g, 512, 256);
  for (const [y, versatz] of [[70, 0], [122, 70], [172, -60]]) falte(g, [110 + versatz, y], [250 + versatz, y + 30], [400 + versatz, y - 4], 8, FALTE);
  g.fillStyle = NAHT;
  for (const y of [216, 230, 244]) g.fillRect(0, y, 512, 3);
  const v = g.createLinearGradient(0, 0, 512, 0);
  for (const [t, a] of [[0, 0.32], [0.3, 0], [0.7, 0], [1, 0.32]]) v.addColorStop(t, `rgba(120,84,56,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 256);
}));

export const karatejacke = (haut: string): THREE.CanvasTexture => textur(jackeBild(haut));
export const karateaermel = (): THREE.CanvasTexture => textur(aermelBild(0));
