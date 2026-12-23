import * as THREE from 'three';
import { einmal } from './teile';
import { type Stift, leinwand, textur } from './zeichnen';

/** Gezeichnete Stoffe für Kusi: tätowierte Beine und das gemusterte Halstuch. */
const TINTE = '#2a2530';

/** Weicher Strich durch mehrere Punkte. */
function bogen(g: Stift, punkte: [number, number][], dick: number, farbe = TINTE): void {
  g.strokeStyle = farbe;
  g.lineWidth = dick;
  g.beginPath();
  g.moveTo(...punkte[0]);
  for (let i = 1; i < punkte.length - 1; i++) {
    const [a, b] = [punkte[i], punkte[i + 1]];
    g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  g.lineTo(...punkte[punkte.length - 1]);
  g.stroke();
}
const flaeche = (g: Stift, punkte: [number, number][], farbe: string): void => {
  g.fillStyle = farbe;
  g.beginPath();
  punkte.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fill();
};

/** Nachtfalter mit ausgebreiteten Flügeln, etwa 200 Einheiten breit. */
function falter(g: Stift, haut: string): void {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    flaeche(g, [[6, -20], [40, -52], [104, -58], [92, -22], [66, -2], [78, 30], [52, 62], [34, 48], [8, 20]], TINTE);
    // Helle Felder lassen die Zeichnung stehen
    flaeche(g, [[20, -20], [46, -42], [86, -46], [78, -24], [52, -8], [22, -4]], haut);
    flaeche(g, [[18, 8], [52, 6], [62, 28], [48, 48], [34, 36]], haut);
    for (const [x, y, r] of [[60, -28, 11], [46, 26, 9]]) {
      g.fillStyle = TINTE;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.fillStyle = haut;
      g.beginPath();
      g.arc(x, y, r * 0.42, 0, 7);
      g.fill();
    }
    bogen(g, [[4, -30], [14, -58], [30, -72]], 6);
    g.restore();
  }
  g.fillStyle = TINTE;
  g.beginPath();
  g.ellipse(0, 8, 11, 42, 0, 0, 7);
  g.fill();
}

/** Tierschädel von vorn mit langen Zähnen. */
function schaedel(g: Stift, haut: string): void {
  flaeche(g, [[-58, -46], [-26, -64], [26, -64], [58, -46], [62, -8], [40, 14], [30, 62], [0, 74], [-30, 62], [-40, 14], [-62, -8]], TINTE);
  flaeche(g, [[-46, -40], [-22, -52], [22, -52], [46, -40], [50, -10], [30, 10], [20, 52], [0, 60], [-20, 52], [-30, 10], [-50, -10]], haut);
  for (const s of [-1, 1]) {
    flaeche(g, [[s * 10, -14], [s * 40, -28], [s * 40, -4], [s * 20, 4]], TINTE);
    flaeche(g, [[s * 4, 20], [s * 14, 26], [s * 6, 36]], TINTE);
    // Reißzähne
    flaeche(g, [[s * 8, 56], [s * 24, 48], [s * 18, 92]], TINTE);
    bogen(g, [[s * 48, -46], [s * 78, -66], [s * 74, -92]], 11);
  }
  for (const y of [-40, -32]) bogen(g, [[-16, y], [0, y + 5], [16, y]], 4);
}

const [BB, BH] = [768, 384];
/** Bein von oben (unter den Shorts) bis zur Socke. Die Bildmitte ist vorn, gezeichnet wird in Metern mal 1000. */
const beinBild = (mit: (g: Stift, haut: string) => void) => einmal((haut: string) => leinwand(BB, BH, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, BB, BH);
  const v = g.createLinearGradient(0, 0, BB, 0);
  for (const [t, a] of [[0, 0.32], [0.28, 0], [0.72, 0], [1, 0.32]]) v.addColorStop(t, `rgba(120,55,40,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, BB, BH);
  g.lineJoin = g.lineCap = 'round';
  g.translate(BB / 2, BH * 0.43);
  g.scale(1.16, 1.02);
  mit(g, haut);
}));
const beine = { l: beinBild(falter), r: beinBild(schaedel) };
export const bein = (s: 'l' | 'r', haut: string): THREE.CanvasTexture => textur(beine[s](haut));

/** Braun und orange mit hellen Tropfen, erinnert an ein altes Seidentuch. */
const tuchBild = einmal(() => leinwand(768, 192, (g) => {
  g.fillStyle = '#6b4a34';
  g.fillRect(0, 0, 768, 192);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const [x, y] = [(i * 0.6180339 % 1) * 768, 24 + ((i * 7) % 5) * 36];
    for (const dx of [-768, 0, 768]) {
      g.save();
      g.translate(x + dx, y);
      g.rotate(i * 2.4);
      const [weit, innen] = i % 3 ? ['#e6d9bc', '#c8752e'] : ['#d8883a', '#f0e6cc'];
      for (const [k, farbe] of [[1, weit], [0.68, innen], [0.3, '#5a3b28']] as const) {
        g.fillStyle = farbe;
        g.beginPath();
        g.moveTo(0, -30 * k);
        g.bezierCurveTo(26 * k, -14 * k, 22 * k, 22 * k, 0, 22 * k);
        g.bezierCurveTo(-24 * k, 22 * k, -22 * k, -6 * k, 0, -30 * k);
        g.fill();
      }
      g.restore();
    }
  }
  g.fillStyle = '#4a3222';
  g.fillRect(0, 0, 768, 7);
  g.fillRect(0, 185, 768, 7);
}));
export const tuch = (): THREE.CanvasTexture => {
  const t = textur(tuchBild(0));
  t.wrapS = THREE.RepeatWrapping;
  return t;
};
