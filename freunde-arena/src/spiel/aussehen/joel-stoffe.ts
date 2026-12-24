import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Joel: das schwarze Schnürhemd und die Beine mit ihren feinen Linientattoos. */

/** Schmaler Schlitz vorn, sonst reicht das Hemd bis an den Hals. */
export const SCHLITZ = { unten: 0.965, grad: 12 };
const kante = (a: number): number => (Math.abs(a) < SCHLITZ.grad ? SCHLITZ.unten + (OBEN - SCHLITZ.unten) * (Math.abs(a) / SCHLITZ.grad) ** 1.25 : OBEN);

const hemdBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  // Schlüsselbeine im Schlitz
  g.fillStyle = 'rgba(176,96,72,.35)';
  g.fillRect(px(-0.8), py(1.16), px(0.8) - px(-0.8), py(0.97) - py(1.16));
  g.save();
  unterhalb(g, kante);
  g.clip();
  g.fillStyle = '#2a2a33';
  g.fillRect(0, 0, B, H);
  // Leinen: feine Fäden in beide Richtungen
  for (let i = 0; i < 900; i++) {
    const [x, y] = [(i * 137.5) % B, (i * 71.3) % H];
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.16)';
    if (i % 3) g.fillRect(x, y, 2, 26);
    else g.fillRect(x, y, 30, 2);
  }
  // Unter der Passe ist der Stoff gerafft, zum Gürtel hin laufen die Falten wieder zusammen
  for (let i = 0; i < 40; i++) {
    const a = -176 + i * 9;
    if (Math.abs(a) < SCHLITZ.grad + 3) continue;
    const lang = 0.2 + 0.14 * Math.abs(Math.sin(i * 2.4));
    falte(g, [px(a), py(1.115)], [px(a + 2 * Math.sin(i)), py(1.115 - lang / 2)], [px(a + 3 * Math.sin(i * 1.7)), py(1.115 - lang)], 5);
    falte(g, [px(a + 4), py(0.71)], [px(a + 4 + 2 * Math.sin(i * 1.3)), py(0.77)], [px(a + 4 + 3 * Math.sin(i * 0.9)), py(0.74 + lang * 0.55)], 5);
  }
  g.restore();
  linie(g, (a) => (Math.abs(a) < SCHLITZ.grad + 2 ? kante(a) - 0.002 : 1.4), '#4a4a58', 8);
  // Naht der Passe
  linie(g, (a) => (Math.abs(a) < SCHLITZ.grad + 1 ? 1.4 : 1.125), 'rgba(10,8,14,.7)', 6);
  linie(g, (a) => (Math.abs(a) < SCHLITZ.grad + 1 ? 1.4 : 1.133), 'rgba(150,148,176,.45)', 3);
  schatten(g, 0.55);
}));

const [BB, BH] = [1024, 512];
/** Mitte vorn ist 0 Grad, positive Winkel zeigen zu seiner Linken. `v` läuft vom Oberschenkel (0) bis zum Knöchel (1). */
const bx = (grad: number): number => (0.5 - grad / 360) * BB;
const by = (v: number): number => v * BH;
const TINTE = '#2c2c38';

type Motiv = (g: Stift) => void;
const strich = (g: Stift, ...punkte: [number, number][]) => {
  g.beginPath();
  punkte.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  g.stroke();
};
/** Nachtfalter, durch den ein Schwert geht. */
const falter: Motiv = (g) => {
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 5, -14);
    g.bezierCurveTo(s * 26, -52, s * 66, -50, s * 58, -18);
    g.bezierCurveTo(s * 54, 0, s * 26, 2, s * 6, 0);
    g.bezierCurveTo(s * 40, 6, s * 48, 30, s * 28, 38);
    g.bezierCurveTo(s * 14, 42, s * 7, 22, s * 5, 10);
    g.stroke();
    strich(g, [s * 8, -8], [s * 44, -34]);
    strich(g, [s * 8, -4], [s * 48, -20]);
    strich(g, [s * 8, 6], [s * 30, 26]);
    g.beginPath();
    g.arc(s * 38, -24, 6, 0, Math.PI * 2);
    g.stroke();
  }
  strich(g, [0, -66], [0, 74]);
  strich(g, [-5, -44], [-4, 60], [0, 78], [4, 60], [5, -44]);
  strich(g, [-15, -46], [15, -46]);
};
/** Auge im Strahlenkranz. */
const auge: Motiv = (g) => {
  g.beginPath();
  g.moveTo(-42, 0);
  g.quadraticCurveTo(0, -36, 42, 0);
  g.quadraticCurveTo(0, 32, -42, 0);
  g.stroke();
  g.beginPath();
  g.arc(0, -2, 13, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(0, -2, 6, 0, Math.PI * 2);
  g.fill();
  for (let i = -5; i <= 5; i++) {
    const w = Math.PI / 2 + i * 0.27;
    const [a, b] = [30, i % 2 ? 48 : 64];
    strich(g, [Math.cos(w) * a * 1.25, Math.sin(w) * a], [Math.cos(w) * b * 1.1, Math.sin(w) * b]);
  }
};
const sonne: Motiv = (g) => {
  g.beginPath();
  g.arc(0, 0, 17, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const w = (i / 12) * Math.PI * 2;
    strich(g, [Math.cos(w - 0.12) * 21, Math.sin(w - 0.12) * 21], [Math.cos(w) * (i % 2 ? 34 : 46), Math.sin(w) * (i % 2 ? 34 : 46)], [Math.cos(w + 0.12) * 21, Math.sin(w + 0.12) * 21]);
  }
};
const kompass: Motiv = (g) => {
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    g.beginPath();
    g.moveTo(0, -46);
    g.lineTo(9, -9);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    strich(g, [0, -46], [-9, -9], [0, 0]);
    strich(g, [12, -12], [21, -21]);
    g.restore();
  }
};
const zweig: Motiv = (g) => {
  g.beginPath();
  g.moveTo(-4, 62);
  g.quadraticCurveTo(12, 0, -2, -58);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      g.save();
      g.translate(3 - Math.abs(i - 2.5) * 1.5, 44 - i * 18);
      g.rotate(s * 0.95);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(8, -14, 0, -26);
      g.quadraticCurveTo(-8, -14, 0, 0);
      if ((i + (s > 0 ? 1 : 0)) % 2) g.fill();
      else g.stroke();
      g.restore();
    }
  }
};
/** Mondsichel mit schlafendem Gesicht und drei Sternen. */
const mond: Motiv = (g) => {
  g.beginPath();
  g.arc(0, 0, 40, 0.75, Math.PI * 2 - 0.75);
  g.quadraticCurveTo(10, -14, 14, -4);
  g.lineTo(24, 4);
  g.lineTo(13, 8);
  g.quadraticCurveTo(12, 18, 29, 27);
  g.stroke();
  g.beginPath();
  g.arc(-6, -8, 8, 0.2, Math.PI - 0.2);
  g.stroke();
  for (const [x, y] of [[42, -22], [50, 6], [38, 36]]) {
    strich(g, [x - 6, y], [x + 6, y]);
    strich(g, [x, y - 6], [x, y + 6]);
  }
};
const welle: Motiv = (g) => {
  for (const y of [-12, 0, 12]) {
    g.beginPath();
    g.moveTo(-48, y);
    for (let x = -48; x < 48; x += 24) g.quadraticCurveTo(x + 6, y - 14, x + 14, y - 2), g.quadraticCurveTo(x + 18, y + 4, x + 24, y);
    g.stroke();
  }
};

/** Motiv, Winkel ums Bein, Höhe, Größe, Drehung. Beide Beine sind verschieden, rundum ist etwas zu sehen. */
const MOTIVE: Record<'l' | 'r', [Motiv, number, number, number, number][]> = {
  l: [[falter, 8, 0.45, 0.98, 0.05], [auge, 6, 0.78, 0.92, 0], [sonne, -62, 0.58, 0.85, 0], [zweig, 84, 0.6, 0.98, 0.2], [kompass, 158, 0.46, 0.9, 0.1], [welle, 168, 0.8, 0.8, -0.1]],
  r: [[kompass, -4, 0.42, 0.95, 0.12], [mond, -10, 0.74, 1, 0.1], [zweig, 58, 0.56, 1, -0.25], [sonne, -78, 0.48, 0.85, 0], [falter, -152, 0.6, 0.95, 0], [welle, -70, 0.82, 0.75, 0.1]],
};
const beinBild = (seite: 'l' | 'r') => einmal((haut: string) => leinwand(BB, BH, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, BB, BH);
  // Knie, Schienbein und die Kante der Wade
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(190,104,80,.4)';
  g.lineWidth = 6;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(bx(s * 24), by(0.27));
    g.quadraticCurveTo(bx(s * 34), by(0.34), bx(s * 16), by(0.4));
    g.moveTo(bx(180 - s * 26), by(0.46));
    g.quadraticCurveTo(bx(180 - s * 34), by(0.62), bx(180 - s * 8), by(0.72));
    g.stroke();
  }
  g.strokeStyle = TINTE;
  g.fillStyle = TINTE;
  for (const [malen, grad, v, gross, dreh] of MOTIVE[seite]) {
    // Ein Motiv am Rand des Bilds läuft auf der anderen Seite weiter
    for (const um of [-BB, 0, BB]) {
      g.save();
      g.translate(bx(grad) + um, by(v));
      g.rotate(dreh);
      g.scale(gross * 1.24, gross * 1.24);
      g.lineWidth = 4.8 / gross;
      malen(g);
      g.restore();
    }
  }
}));
const BEINE = { l: beinBild('l'), r: beinBild('r') };

export const schnuerhemd = (haut: string): THREE.CanvasTexture => textur(hemdBild(haut));
export const beintattoos = (haut: string, seite: 'l' | 'r'): THREE.CanvasTexture => textur(BEINE[seite](haut));
