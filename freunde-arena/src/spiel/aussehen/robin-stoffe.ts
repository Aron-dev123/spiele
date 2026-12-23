import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Robin: der Rennanzug mit Zielflaggenstreifen. Wo was liegt, steht in `zeichnen.ts`. */
export const ANZUG = { gruen: '#13895a', dunkel: '#0b5a3c', gelb: '#ffcf33', weiss: '#fbf7ec', schwarz: '#22252b' };
const FALTE = ['rgba(6,40,28,.42)', 'rgba(170,240,205,.3)'] as const;

/** Schachbrett wie auf der Zielflagge. */
function flagge(g: Stift, x: number, y: number, breit: number, hoch: number, spalten: number): void {
  const k = breit / spalten;
  g.fillStyle = ANZUG.weiss;
  g.fillRect(x, y, breit, hoch);
  g.fillStyle = ANZUG.schwarz;
  for (let r = 0; r * k < hoch; r++) {
    for (let s = r % 2; s < spalten; s += 2) g.fillRect(x + s * k, y + r * k, k, Math.min(k, hoch - r * k));
  }
}
/** Gezeichnete Eins, damit keine Schriftart geladen sein muss. */
function eins(g: Stift, x: number, y: number, hoch: number, farbe: string, rand: string): void {
  g.save();
  g.translate(x, y);
  // Auf dem Rumpf laufen die Bilder andersherum, deshalb gespiegelt gezeichnet
  g.scale(-hoch / 100, hoch / 100);
  g.beginPath();
  for (const [a, b] of [[-26, -22], [2, -50], [20, -50], [20, 32], [36, 32], [36, 50], [-22, 50], [-22, 32], [-4, 32], [-4, -20], [-26, -4]]) g.lineTo(a, b);
  g.closePath();
  g.lineJoin = 'round';
  g.strokeStyle = rand;
  g.lineWidth = 16;
  g.stroke();
  g.fillStyle = farbe;
  g.fill();
  g.restore();
}

/** Weiße Schulterpartie: vorn spitz nach unten, hinten gerade. */
const passe = (a: number): number => {
  const s = Math.abs(a);
  return s < 90 ? 0.945 + 0.135 * (s / 90) ** 1.1 : 1.08 - 0.02 * ((s - 90) / 90);
};

const rumpfBild = einmal(() => leinwand(B, H, (g) => {
  g.fillStyle = ANZUG.weiss;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, passe);
  g.clip();
  g.fillStyle = ANZUG.gruen;
  g.fillRect(0, 0, B, H);
  // Zielflagge an den Seiten
  for (const a of [-90, 90]) {
    flagge(g, px(a) - 36, py(0.95), 72, H - py(0.95), 4);
    g.fillStyle = ANZUG.gelb;
    for (const x of [-46, 36]) g.fillRect(px(a) + x, 0, 10, H);
  }
  g.restore();
  linie(g, passe, ANZUG.schwarz, 22);
  linie(g, passe, ANZUG.gelb, 13);
  // Reißverschluss mit Lasche
  g.fillStyle = ANZUG.dunkel;
  g.fillRect(px(0) - 9, 0, 18, H);
  g.fillStyle = '#d9dde6';
  for (let y = 4; y < H; y += 9) g.fillRect(px(0) - 3.5, y, 7, 5);
  g.fillStyle = ANZUG.gelb;
  g.fillRect(px(0) - 8, py(1.0), 16, 34);
  // Startnummer: klein auf der Brust, groß auf dem Rücken
  g.fillStyle = ANZUG.gelb;
  g.beginPath();
  g.ellipse(px(42), py(0.905), 37, 42, 0, 0, Math.PI * 2);
  g.fill();
  eins(g, px(42) - 2, py(0.905), 56, ANZUG.weiss, ANZUG.schwarz);
  for (const x of [0, B]) eins(g, x - 6, py(0.84), 150, ANZUG.gelb, ANZUG.schwarz);
  // Falten
  for (const s of [-1, 1]) {
    falte(g, [px(s * 12), 250], [px(s * 34), 286], [px(s * 60), 240], 7, FALTE);
    falte(g, [px(s * 66), 402], [px(s * 44), 424], [px(s * 18), 410], 7, FALTE);
    falte(g, [px(s * 118), 340], [px(s * 140), 366], [px(s * 160), 352], 7, FALTE);
  }
  schatten(g, 0.55);
}));

const aermelBild = einmal(() => leinwand(512, 512, (g) => {
  g.fillStyle = ANZUG.gruen;
  g.fillRect(0, 0, 512, 512);
  // Weiße Schulter mit gelber Kante
  g.fillStyle = ANZUG.weiss;
  g.fillRect(0, 0, 512, 132);
  g.fillStyle = ANZUG.schwarz;
  g.fillRect(0, 126, 512, 26);
  g.fillStyle = ANZUG.gelb;
  g.fillRect(0, 131, 512, 15);
  // Zielflagge außen am Arm entlang
  flagge(g, 216, 152, 80, 300, 4);
  g.fillStyle = ANZUG.gelb;
  for (const x of [206, 296]) g.fillRect(x, 152, 10, 300);
  // Bündchen
  g.fillStyle = ANZUG.schwarz;
  g.fillRect(0, 452, 512, 60);
  g.fillStyle = ANZUG.gelb;
  g.fillRect(0, 462, 512, 14);
  for (const [y, versatz] of [[252, 0], [286, 60], [330, -50]]) falte(g, [90 + versatz, y], [250 + versatz, y + 26], [410 + versatz, y - 6], 7, FALTE);
  const v = g.createLinearGradient(0, 0, 512, 0);
  for (const [t, a] of [[0, 0.4], [0.3, 0], [0.7, 0], [1, 0.4]]) v.addColorStop(t, `rgba(6,30,24,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 512);
}));

/** Hosenbein: oben die Hüfte, unten der Knöchel, die Außenseite in der Mitte. */
const beinBild = einmal(() => leinwand(512, 512, (g) => {
  g.fillStyle = ANZUG.gruen;
  g.fillRect(0, 0, 512, 512);
  flagge(g, 208, 0, 96, 430, 4);
  g.fillStyle = ANZUG.gelb;
  for (const x of [197, 304]) g.fillRect(x, 0, 11, 430);
  // Knieschoner
  g.fillStyle = ANZUG.dunkel;
  for (const x of [0, 340]) g.fillRect(x, 212, 172, 74);
  g.fillStyle = ANZUG.schwarz;
  g.fillRect(0, 420, 512, 92);
  g.fillStyle = ANZUG.gelb;
  g.fillRect(0, 432, 512, 16);
  for (const y of [120, 330, 372]) falte(g, [30, y], [110, y + 24], [180, y - 4], 7, FALTE);
  const v = g.createLinearGradient(0, 0, 0, 512);
  v.addColorStop(0, 'rgba(6,30,24,.45)');
  v.addColorStop(0.3, 'rgba(6,30,24,0)');
  v.addColorStop(1, 'rgba(6,30,24,.25)');
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 512);
}));

export const anzugrumpf = (): THREE.CanvasTexture => textur(rumpfBild(0));
export const anzugaermel = (): THREE.CanvasTexture => textur(aermelBild(0));
export const anzugbein = (): THREE.CanvasTexture => textur(beinBild(0));

/** Die Tabelle, mit der er alle verwirrt: bunt eingefärbte Zellen, Pfeile und ein Fehlerwert. */
const tabellenBild = einmal(() => leinwand(512, 384, (g) => {
  const [x0, y0, zb, zh] = [38, 34, 79, 50];
  g.fillStyle = '#fffdf6';
  g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#dfe3ea';
  g.fillRect(0, 0, 512, y0);
  g.fillRect(0, 0, x0, 384);
  const bunt = ['#ff8f7d', '#ffd766', '#8fdc93', '#9cc8ff'];
  const wuerfel = (n: number) => ((n * 7919 + 13) % 97) / 97;
  for (let r = 0; r < 7; r++) {
    for (let s = 0; s < 6; s++) {
      const w = wuerfel(r * 6 + s + 3);
      if (r === 0) g.fillStyle = '#3d5fc4';
      else if (w < 0.62) g.fillStyle = bunt[Math.floor(w * 6.4) % 4];
      else continue;
      g.fillRect(x0 + s * zb, y0 + r * zh, zb, zh);
    }
  }
  g.strokeStyle = 'rgba(40,46,70,.55)';
  g.lineWidth = 3;
  for (let s = 0; s <= 6; s++) g.strokeRect(x0 + s * zb, 0, 0.01, 384);
  for (let r = 0; r <= 7; r++) g.strokeRect(0, y0 + r * zh, 512, 0.01);
  // Zahlen und Text als Striche, von Weitem liest das ohnehin niemand
  g.fillStyle = '#2b3045';
  for (let r = 1; r < 7; r++) for (let s = 0; s < 6; s++) g.fillRect(x0 + s * zb + 14, y0 + r * zh + 20, 22 + wuerfel(r * 11 + s) * 34, 9);
  g.fillStyle = '#ffffff';
  for (let s = 0; s < 6; s++) g.fillRect(x0 + s * zb + 14, y0 + 20, 48, 10);
  // Der Fehler, der alles aufhält
  g.fillStyle = '#ffffff';
  g.fillRect(x0 + 2 * zb, y0 + 3 * zh, zb * 2, zh);
  g.strokeStyle = '#e02a2a';
  g.lineWidth = 9;
  g.strokeRect(x0 + 2 * zb, y0 + 3 * zh, zb * 2, zh);
  g.fillStyle = '#e02a2a';
  g.font = '900 40px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('#WERT!', x0 + 3 * zb, y0 + 3.55 * zh);
  // Spur zum Vorgänger, wie sie sich quer durch die Tabelle zieht
  g.strokeStyle = '#2b57e0';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(x0 + 0.5 * zb, y0 + 6.5 * zh);
  g.lineTo(x0 + 5.4 * zb, y0 + 1.5 * zh);
  g.stroke();
}));
export const tabelle = (): THREE.CanvasTexture => {
  const t = textur(tabellenBild(0));
  t.flipY = true;
  return t;
};
