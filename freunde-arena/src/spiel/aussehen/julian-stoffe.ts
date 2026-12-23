import * as THREE from 'three';
import { einmal } from './teile';
import { B, H, type Stift, falte, leinwand, linie, px, py, schatten, textur, unterhalb } from './zeichnen';

/** Gezeichnete Stoffe für Julian: schwarze Hemdjacke aus schräg geripptem Stoff, darunter ein weißes Shirt. */
const [GRUND, RIPPE, NAHT, KNOPF] = ['#2c2c36', 'rgba(104,104,130,.24)', 'rgba(6,5,10,.8)', '#8d8f9c'];

/** Schräge Rippen. `breit` muss ein Vielfaches des Abstands sein, sonst passt der Rand beim Wiederholen nicht. */
function rippen(g: Stift, breit: number, hoch: number, abstand: number): void {
  g.fillStyle = GRUND;
  g.fillRect(0, 0, breit, hoch);
  g.strokeStyle = RIPPE;
  g.lineWidth = abstand * 0.36;
  g.beginPath();
  for (let x = -hoch; x < breit + hoch; x += abstand) {
    g.moveTo(x, hoch + 4);
    g.lineTo(x + hoch + 8, -4);
  }
  g.stroke();
}

/** Kachel für Ärmel und Kragen. */
const koeperBild = einmal(() => leinwand(128, 128, (g) => rippen(g, 128, 128, 12.8)));
export const koeper = (): THREE.CanvasTexture => {
  const t = textur(koeperBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const knopf = (g: Stift, x: number, y: number, r: number): void => {
  g.fillStyle = 'rgba(0,0,0,.6)';
  g.beginPath();
  g.arc(x + 1.5, y + 2.5, r + 1.5, 0, 7);
  g.fill();
  g.fillStyle = KNOPF;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.fillStyle = '#34343f';
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(x + a * r * 0.3 - 1.2, y + b * r * 0.3 - 1.2, 2.4, 2.4);
};
/** Kante mit Schatten darunter und einem Steppfaden daneben. */
const naht = (g: Stift, punkte: [number, number][]): void => {
  for (const [farbe, dick, ab] of [[NAHT, 6, 2], ['rgba(140,140,168,.55)', 2.4, -1]] as const) {
    g.strokeStyle = farbe;
    g.lineWidth = dick;
    g.lineJoin = 'round';
    g.beginPath();
    punkte.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y + ab));
    g.stroke();
  }
};

/** Jacke rundum aufgeklappt: links und rechts die Knopfleisten, in der Mitte der Rücken. */
const jackeBild = einmal(() => leinwand(B, H, (g) => {
  rippen(g, B, H, 12.8);
  // Passe über den Schultern, Naht in der Rückenmitte
  naht(g, [[190, 96], [360, 112], [B / 2, 118], [B - 360, 112], [B - 190, 96]]);
  naht(g, [[B / 2, 118], [B / 2, H - 30]]);
  for (const s of [0, 1]) {
    const x = (n: number) => (s ? B - n : n);
    // Knopfleiste
    naht(g, [[x(27), 0], [x(27), H]]);
    // Brusttasche mit Klappe
    naht(g, [[x(44), 150], [x(44), 262], [x(58), 276], [x(136), 276], [x(150), 262], [x(150), 150]]);
    g.fillStyle = 'rgba(70,70,90,.5)';
    g.beginPath();
    g.moveTo(x(40), 132);
    g.lineTo(x(154), 132);
    g.lineTo(x(154), 162);
    g.lineTo(x(97), 184);
    g.lineTo(x(40), 162);
    g.fill();
    naht(g, [[x(40), 132], [x(40), 162], [x(97), 184], [x(154), 162], [x(154), 132], [x(40), 132]]);
    knopf(g, x(97), 167, 7.5);
    for (let i = 0; i < 5; i++) {
      const y = 78 + i * 92;
      if (s) knopf(g, x(13), y, 8);
      else {
        g.fillStyle = 'rgba(150,150,176,.7)';
        g.fillRect(9, y - 2, 11, 4);
      }
    }
    falte(g, [x(190), 330], [x(240), 392], [x(320), 388], 8);
    falte(g, [x(176), 236], [x(214), 286], [x(280), 300], 7);
    falte(g, [x(340), 210], [x(400), 250], [x(480), 236], 7);
    falte(g, [x(66), 372], [x(110), 408], [x(168), 398], 7);
  }
  naht(g, [[0, H - 34], [B, H - 34]]);
}));
export const hemdjacke = (): THREE.CanvasTexture => textur(jackeBild(0));

/** Runder Ausschnitt. */
const ausschnitt = (a: number): number => 1.212 - 0.05 * Math.max(0, Math.cos((a * Math.PI) / 180)) ** 2;
const HELLE_FALTE = ['rgba(120,128,150,.4)', 'rgba(255,255,255,.85)'] as const;
const shirtBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  g.save();
  unterhalb(g, ausschnitt);
  g.clip();
  g.fillStyle = '#fdfdfa';
  g.fillRect(0, 0, B, H);
  for (const s of [-1, 1]) {
    falte(g, [px(s * 3), 262], [px(s * 13), 300], [px(s * 26), 268], 6, HELLE_FALTE);
    falte(g, [px(s * 24), 402], [px(s * 12), 424], [px(s * 2), 414], 6, HELLE_FALTE);
  }
  falte(g, [px(-14), 346], [px(0), 366], [px(17), 338], 5, HELLE_FALTE);
  g.restore();
  linie(g, (a) => ausschnitt(a) - 0.012, '#a9b1c4', 24);
  linie(g, (a) => ausschnitt(a) - 0.011, '#ffffff', 18);
  // Unter der Jacke liegt das Shirt im Schatten
  for (const s of [-1, 1]) {
    const w = g.createLinearGradient(px(s * 12), 0, px(s * 32), 0);
    w.addColorStop(0, 'rgba(40,34,60,0)');
    w.addColorStop(1, 'rgba(40,34,60,.5)');
    g.fillStyle = w;
    g.fillRect(Math.min(px(s * 12), px(s * 60)), py(1.2), px(48) - px(0), H);
  }
  schatten(g, 0.3);
}));
export const shirt = (haut: string): THREE.CanvasTexture => textur(shirtBild(haut));
