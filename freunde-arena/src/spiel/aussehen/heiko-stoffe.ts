import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, OBEN, type Stift, falte, leinwand, linie, px, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Heiko: geripptes schwarzes Tanktop, das gestreifte Hemd und das Tattoo auf dem linken Unterarm. */

/** Tiefer runder Ausschnitt, Träger, weite Armlöcher. */
function kante(a: number): number {
  const s = Math.abs(a);
  if (s > 46 && s < 66) return OBEN;
  if (s <= 46) return 1.105 + 0.165 * (s / 46) ** 2.6;
  if (s < 118) return 0.95 + 0.32 * (Math.abs(s - 92) / 26) ** 2.4;
  return s < 136 ? OBEN : 1.2;
}

const tanktopBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  // Brustbein und Schlüsselbeine
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(176,96,72,.5)';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(px(0), 60);
  g.lineTo(px(0), 150);
  for (const s of [-1, 1]) {
    g.moveTo(px(s * 7), 44);
    g.quadraticCurveTo(px(s * 24), 52, px(s * 42), 34);
  }
  g.stroke();
  g.save();
  unterhalb(g, kante);
  g.clip();
  g.fillStyle = '#23222c';
  g.fillRect(0, 0, B, H);
  // Feine Rippen
  for (let a = -180; a < 180; a += 3.6) {
    g.fillStyle = 'rgba(120,118,146,.34)';
    g.fillRect(px(a), 0, 3.4, H);
  }
  // Was darunter liegt: Brust, Rippenbogen und Bauchmuskeln zeichnen sich ab
  for (const s of [-1, 1]) {
    falte(g, [px(s * 5), 208], [px(s * 30), 236], [px(s * 58), 190], 9);
    for (const y of [272, 318, 364]) falte(g, [px(s * 4), y], [px(s * 13), y + 8], [px(s * 21), y - 6], 7);
  }
  falte(g, [px(-0.6), 214], [px(0), 300], [px(0.6), 392], 5);
  g.restore();
  linie(g, (a) => kante(a) - 0.004, 'rgba(120,60,50,.6)', 9);
  linie(g, (a) => kante(a) - 0.016, '#3a3846', 9);
  schatten(g, 0.5);
}));

/** Kachel mit unregelmäßigen Längsstreifen: rosé, creme, taupe und feine rotbraune Fäden. */
const hemdBild = einmal(() => leinwand(256, 256, (g) => {
  g.fillStyle = '#efcfc4';
  g.fillRect(0, 0, 256, 256);
  const streifen = (x: number, breit: number, farbe: string) => {
    g.fillStyle = farbe;
    g.fillRect(x, 0, breit, 256);
  };
  for (const [x, b] of [[0, 20], [58, 10], [104, 26], [172, 12], [214, 18]]) streifen(x, b, '#fdf0e8');
  for (const [x, b] of [[30, 13], [82, 8], [142, 15], [194, 9], [240, 8]]) streifen(x, b, '#b89a96');
  for (const x of [24, 74, 98, 134, 164, 208, 236]) streifen(x, 3, '#a3625a');
}));

const [AB, AH] = [256, 512];
/** Stelle auf dem Arm: 0 ist die Schulter, 1 das Handgelenk. Der Unterarm beginnt bei etwa 0.48. */
const ay = (v: number) => v * AH;

function armhaut(g: Stift, haut: string): void {
  g.fillStyle = haut;
  g.fillRect(0, 0, AB, AH);
  // Trennlinien zwischen Schulter, Bizeps und Trizeps
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(176,92,66,.42)';
  g.lineWidth = 6;
  for (const [x1, y1, x2, y2, x3, y3] of [[70, 96, 128, 158, 190, 92], [66, 176, 84, 226, 74, 262], [186, 178, 176, 224, 188, 262]]) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo(x2, y2, x3, y3);
    g.stroke();
  }
}

const armGlattBild = einmal((haut: string) => leinwand(AB, AH, (g) => armhaut(g, haut)));

/** Der ganze Unterarm ist voll: Bänder, eine große Rosette mit Zifferblatt, Blätter und Zacken. */
const armTattooBild = einmal((haut: string) => leinwand(AB, AH, (g) => {
  armhaut(g, haut);
  const tinte = '#2b2a35';
  const grau = 'rgba(43,42,53,.42)';
  g.save();
  g.beginPath();
  g.rect(0, ay(0.44), AB, ay(0.9) - ay(0.44));
  g.clip();
  g.fillStyle = 'rgba(43,42,53,.2)';
  g.fillRect(0, ay(0.46), AB, ay(0.5));
  // Zackenkranz oben am Ellbogen und unten am Handgelenk
  g.fillStyle = tinte;
  for (let i = 0; i < 16; i++) {
    const x = i * 16;
    g.beginPath();
    g.moveTo(x, ay(0.475));
    g.lineTo(x + 8, ay(0.445));
    g.lineTo(x + 16, ay(0.475));
    g.moveTo(x, ay(0.858));
    g.lineTo(x + 8, ay(0.89));
    g.lineTo(x + 16, ay(0.858));
    g.fill();
  }
  for (const [y, h] of [[0.477, 5], [0.494, 3], [0.835, 3], [0.846, 6]]) g.fillRect(0, ay(y), AB, h);
  // Drei Rosetten rundherum, damit von jeder Seite eine zu sehen ist
  for (const [mx, my, r] of [[128, 0.665, 58], [22, 0.6, 38], [234, 0.7, 40], [278, 0.6, 38], [-22, 0.7, 40]]) {
    const y = ay(my);
    for (let i = 0; i < 12; i++) {
      const w = (i / 12) * Math.PI * 2;
      const spitz = (weit: number, quer: number, farbe: string) => {
        g.beginPath();
        g.moveTo(mx + Math.cos(w) * r * 0.42, y + Math.sin(w) * r * 0.42);
        g.quadraticCurveTo(mx + Math.cos(w + quer) * r * weit * 0.8, y + Math.sin(w + quer) * r * weit * 0.8, mx + Math.cos(w) * r * weit, y + Math.sin(w) * r * weit);
        g.quadraticCurveTo(mx + Math.cos(w - quer) * r * weit * 0.8, y + Math.sin(w - quer) * r * weit * 0.8, mx + Math.cos(w) * r * 0.42, y + Math.sin(w) * r * 0.42);
        g.fillStyle = farbe;
        g.fill();
      };
      spitz(1.18, 0.24, i % 2 ? grau : tinte);
    }
    g.fillStyle = haut;
    g.beginPath();
    g.arc(mx, y, r * 0.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = tinte;
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.arc(mx, y, r * 0.5, 0, Math.PI * 2);
    g.stroke();
    // Zifferblatt
    for (let i = 0; i < 12; i++) {
      const w = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(mx + Math.cos(w) * r * 0.42, y + Math.sin(w) * r * 0.42);
      g.lineTo(mx + Math.cos(w) * r * (i % 3 ? 0.36 : 0.28), y + Math.sin(w) * r * (i % 3 ? 0.36 : 0.28));
      g.lineWidth = r * 0.055;
      g.stroke();
    }
    for (const [w, lang] of [[-1.1, 0.3], [0.5, 0.22]]) {
      g.beginPath();
      g.moveTo(mx, y);
      g.lineTo(mx + Math.cos(w) * r * lang, y + Math.sin(w) * r * lang);
      g.lineWidth = r * 0.08;
      g.stroke();
    }
  }
  // Blätter in den Lücken
  for (const [x, y, w] of [[70, 0.53, 0.5], [186, 0.53, -0.5], [76, 0.8, 2.4], [180, 0.805, -2.4], [48, 0.73, 1.6], [206, 0.56, -1.3]]) {
    g.save();
    g.translate(x, ay(y));
    g.rotate(w);
    g.fillStyle = tinte;
    g.beginPath();
    g.moveTo(0, -20);
    g.quadraticCurveTo(15, 0, 0, 20);
    g.quadraticCurveTo(-15, 0, 0, -20);
    g.fill();
    g.strokeStyle = haut;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -14);
    g.lineTo(0, 16);
    g.stroke();
    g.restore();
  }
  g.restore();
}));

export const geripptesTop = (haut: string): THREE.CanvasTexture => textur(tanktopBild(haut));
export const armbild = (haut: string, taetowiert: boolean): THREE.CanvasTexture => textur((taetowiert ? armTattooBild : armGlattBild)(haut));
export const hemdstoff = (): THREE.CanvasTexture => {
  const t = textur(hemdBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
