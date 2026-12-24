import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Chiggi: der Blaumann mit Taschen und Rückendruck und das Tuch seiner Einsatzfahne. */
export const BLAU = '#3a6cb8';
const FALTE = ['rgba(18,34,78,.4)', 'rgba(150,190,240,.42)'] as const;
const GOLD = '#f2c23a';

/** Rundhals des weißen Shirts, das unter dem Blaumann hervorschaut. */
const hals = (a: number): number => 1.214 - 0.034 * Math.max(0, Math.cos((a * Math.PI) / 180)) ** 2;
/** Der Blaumann ist oben zwei Knöpfe weit offen. */
const kragenlinie = (a: number): number => (Math.abs(a) < 34 ? 1.03 + 0.24 * (Math.abs(a) / 34) ** 0.8 : OBEN);

/** Kleine Krone, Mitte unten im Ursprung. */
function krone(g: Stift, breit: number, hoch: number): void {
  g.beginPath();
  g.moveTo(-breit / 2, 0);
  for (const [x, y] of [[-0.56, -1], [-0.25, -0.5], [0, -1.18], [0.25, -0.5], [0.56, -1], [0.5, 0]]) g.lineTo(x * breit, y * hoch);
  g.closePath();
  g.fill();
}

const anzugBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, hals);
  g.clip();
  g.fillStyle = '#fbf8f0';
  g.fillRect(0, 0, B, H);
  g.restore();
  linie(g, (a) => hals(a) - 0.012, 'rgba(150,140,140,.55)', 3);

  g.save();
  unterhalb(g, kragenlinie);
  g.clip();
  g.fillStyle = BLAU;
  g.fillRect(0, 0, B, H);
  for (const s of [-1, 1]) {
    falte(g, [px(s * 60), 178], [px(s * 48), 226], [px(s * 26), 236], 7, FALTE);
    falte(g, [px(s * 68), 392], [px(s * 44), 420], [px(s * 16), 410], 7, FALTE);
    falte(g, [px(s * 118), 236], [px(s * 140), 280], [px(s * 160), 274], 7, FALTE);
    falte(g, [px(s * 116), 380], [px(s * 144), 410], [px(s * 168), 398], 7, FALTE);
  }
  // Knopfleiste mit goldenen Knöpfen
  g.fillStyle = 'rgba(20,38,86,.3)';
  g.fillRect(px(-6.5), 0, px(6.5) - px(-6.5), H);
  g.strokeStyle = 'rgba(214,230,255,.6)';
  g.lineWidth = 2;
  g.setLineDash([7, 5]);
  for (const a of [-6.5, 6.5]) {
    g.beginPath();
    g.moveTo(px(a), 0);
    g.lineTo(px(a), H);
    g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = GOLD;
  for (const y of [0.985, 0.8, 0.7]) {
    g.beginPath();
    g.arc(px(0), py(y), 8.5, 0, 7);
    g.fill();
  }
  // Brusttaschen mit Klappe
  for (const s of [-1, 1]) {
    const [x, breit] = [px(s * 31) - 40, 80];
    g.fillStyle = 'rgba(20,38,86,.26)';
    g.fillRect(x, py(1.045), breit, py(0.905) - py(1.045));
    g.strokeStyle = 'rgba(214,230,255,.7)';
    g.lineWidth = 2.5;
    g.setLineDash([7, 5]);
    g.strokeRect(x + 3, py(1.045) + 3, breit - 6, py(0.905) - py(1.045) - 6);
    g.setLineDash([]);
    g.fillStyle = '#2c559a';
    g.beginPath();
    g.moveTo(x - 3, py(1.052));
    g.lineTo(x + breit + 3, py(1.052));
    g.lineTo(x + breit + 3, py(1.02));
    g.lineTo(x + breit / 2, py(0.995));
    g.lineTo(x - 3, py(1.02));
    g.closePath();
    g.fill();
  }
  // Reflexstreifen rundum
  g.fillStyle = '#f0d23c';
  g.fillRect(0, py(0.878), B, py(0.818) - py(0.878));
  g.fillStyle = '#e9edf2';
  g.fillRect(0, py(0.862), B, py(0.834) - py(0.862));
  // Namensschild auf der Tasche, spiegelverkehrt wegen der Rumpfhaut
  g.save();
  g.translate(px(-31), py(0.952));
  g.scale(-1, 1);
  g.fillStyle = '#fffdf4';
  g.fillRect(-33, -13, 66, 26);
  g.fillStyle = '#1c2c58';
  g.font = `800 23px 'Alegreya Sans', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('CHEF', 0, 1);
  g.restore();
  // Rückendruck. Die Naht läuft mitten hindurch, also zweimal malen
  for (const x of [0, B]) {
    g.save();
    g.translate(x, 0);
    g.scale(-1, 1);
    g.fillStyle = GOLD;
    g.translate(0, py(1.045));
    krone(g, 92, 38);
    g.fillStyle = '#ffffff';
    g.font = `800 66px 'Alegreya Sans', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('CHEF', 0, 41);
    g.restore();
  }
  g.restore();
  linie(g, (a) => kragenlinie(a) - 0.004, 'rgba(18,34,78,.7)', 9);
  schatten(g, 0.5);
}));

/** Kräftiges Blau, in der Mitte der rote Punkt, rundum ein schmaler goldener Saum. */
const tuchBild = einmal(() => leinwand(384, 256, (g) => {
  g.fillStyle = GOLD;
  g.fillRect(0, 0, 384, 256);
  g.fillStyle = '#2f68f0';
  g.fillRect(9, 9, 366, 238);
  g.fillStyle = '#ff3428';
  g.beginPath();
  g.arc(192, 128, 70, 0, 7);
  g.fill();
}));

export const blaumann = (haut: string): THREE.CanvasTexture => textur(anzugBild(haut));
export const fahnentuch = (): THREE.CanvasTexture => textur(tuchBild(0));
