import * as THREE from 'three';
import { einmal } from './teile';

/**
 * Gezeichnete Stoffe für Adi Hü. Rumpf: links und rechts am Bildrand ist der
 * Rücken, in der Mitte die Brust, oben der Hals. Arm: oben die Schulter, unten
 * die Hand, in der Mitte die Außenseite.
 */
type Stift = CanvasRenderingContext2D;
const [B, H] = [1024, 512];
const OBEN = 1.27;
const UNTEN = 0.48;
const px = (winkel: number): number => (0.5 + winkel / 360) * B;
const py = (hoehe: number): number => ((OBEN - hoehe) / (OBEN - UNTEN)) * H;

function leinwand(breit: number, hoch: number, malen: (g: Stift) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = breit;
  c.height = hoch;
  malen(c.getContext('2d')!);
  return c;
}
function textur(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Fläche unterhalb einer Kante, die je Winkel verschieden hoch liegt. */
function unterhalb(g: Stift, kante: (winkel: number) => number, bis = UNTEN): void {
  g.beginPath();
  g.moveTo(0, py(bis));
  for (let a = -180; a <= 180; a += 1.5) g.lineTo(px(a), py(kante(a)));
  g.lineTo(B, py(bis));
  g.closePath();
}
function linie(g: Stift, kante: (winkel: number) => number, farbe: string, dick: number): void {
  g.beginPath();
  for (let a = -180; a <= 180; a += 1.5) g[a === -180 ? 'moveTo' : 'lineTo'](px(a), py(kante(a)));
  g.strokeStyle = farbe;
  g.lineWidth = dick;
  g.stroke();
}
/** Weiche Schatten: unten dunkler, unter der Brust und an den Seiten eine Mulde. */
function schatten(g: Stift, staerke: number): void {
  const v = g.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0.35, 'rgba(60,30,40,0)');
  v.addColorStop(1, `rgba(60,30,40,${0.42 * staerke})`);
  g.fillStyle = v;
  g.fillRect(0, 0, B, H);
  for (const a of [-90, 90]) {
    const w = g.createLinearGradient(px(a - 40), 0, px(a + 40), 0);
    w.addColorStop(0, 'rgba(60,30,40,0)');
    w.addColorStop(0.5, `rgba(60,30,40,${0.24 * staerke})`);
    w.addColorStop(1, 'rgba(60,30,40,0)');
    g.fillStyle = w;
    g.fillRect(px(a - 40), 0, px(80) - px(0), H);
  }
}

/** Ausschnitt eines Tanktops: vorn tief, schmale Träger, weite Armlöcher. */
function traeger(a: number): number {
  const s = Math.abs(a);
  if (s < 34) return 1.045 + 0.13 * (s / 34) ** 2.4;
  if (s < 47) return OBEN;
  if (s < 133) return 0.93 + 0.24 * (Math.abs(s - 90) / 43) ** 2.6;
  if (s < 146) return OBEN;
  return 1.11 + 0.07 * ((180 - s) / 34) ** 2;
}

export const tanktopBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  // Schlüsselbeine
  g.strokeStyle = 'rgba(150,80,60,.35)';
  g.lineWidth = 5;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(px(s * 6), py(1.15));
    g.quadraticCurveTo(px(s * 22), py(1.145), px(s * 48), py(1.185));
    g.stroke();
  }
  g.save();
  unterhalb(g, traeger);
  g.clip();
  g.fillStyle = '#fdfdfb';
  g.fillRect(0, 0, B, H);
  // Feinripp
  for (let x = 0; x < B; x += 8) {
    g.fillStyle = 'rgba(150,160,185,.42)';
    g.fillRect(x, 0, 2.5, H);
  }
  // Falten unter der Brust und am Bauch
  g.strokeStyle = 'rgba(120,130,160,.4)';
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(px(s * 6), py(0.93));
    g.quadraticCurveTo(px(s * 30), py(0.875), px(s * 56), py(0.95));
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(px(s * 70), py(0.62));
    g.quadraticCurveTo(px(s * 50), py(0.58), px(s * 34), py(0.6));
    g.stroke();
  }
  g.restore();
  // Eingefasster Rand, die Träger selbst bleiben frei
  linie(g, traeger, '#aeb7ca', 9);
  linie(g, (a) => traeger(a) - 0.012, '#ffffff', 7);
  schatten(g, 0.7);
}));

/** V-Ausschnitt der Weste. */
const ausschnitt = (a: number): number => {
  const s = Math.abs(a);
  if (s < 34) return 0.84 + 0.38 * (s / 34);
  if (s < 52) return OBEN;
  if (s < 128) return 0.91 + 0.26 * (Math.abs(s - 90) / 38) ** 2.4;
  return OBEN;
};
export const westeBild = einmal((haut: string) => leinwand(B, H, (g) => {
  g.fillStyle = haut;
  g.fillRect(0, 0, B, H);
  // Weißes Hemd bis zum Kragen
  g.fillStyle = '#fffaf2';
  g.fillRect(0, py(1.235), B, H);
  g.save();
  unterhalb(g, ausschnitt);
  g.clip();
  g.fillStyle = '#f07a1c';
  g.fillRect(0, 0, B, H);
  // Feine Streifen im Stoff
  g.fillStyle = 'rgba(255,190,110,.34)';
  for (let x = 0; x < B; x += 26) g.fillRect(x, 0, 9, H);
  // Unten läuft die Weste in einer weißen Welle mit rotem Rand aus, wie auf einem Schokoladenpapier
  const welle = (a: number) => 0.655 + 0.028 * Math.sin((a / 180) * Math.PI * 5 + 1.2);
  unterhalb(g, welle);
  g.fillStyle = '#fffaf2';
  g.fill();
  linie(g, welle, '#d22a2a', 14);
  g.restore();
  linie(g, ausschnitt, '#d22a2a', 11);
  // Knopfleiste
  g.strokeStyle = 'rgba(150,60,10,.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(px(0), py(0.85));
  g.lineTo(px(0), H);
  g.stroke();
  for (const h of [0.79, 0.71, 0.6]) {
    g.beginPath();
    g.arc(px(4), py(h), 10, 0, Math.PI * 2);
    g.fillStyle = '#5a3322';
    g.fill();
    g.beginPath();
    g.arc(px(4) - 3, py(h) - 3, 3, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.7)';
    g.fill();
  }
  // Einstecktasche mit einem Riegel
  g.fillStyle = '#d22a2a';
  g.fillRect(px(34), py(0.985), 26, 24);
  g.fillStyle = '#fffaf2';
  g.fillRect(px(34) + 3, py(1.0), 20, 13);
  g.fillStyle = '#c95f10';
  g.fillRect(px(30), py(0.965), 52, 9);
  // Tragegurte der Kiste
  for (const s of [-1, 1]) {
    g.fillStyle = '#5a3322';
    g.fillRect(px(s * 60) - 15, 0, 30, py(0.9));
    g.beginPath();
    g.moveTo(px(s * 60) - 15, py(0.9));
    g.lineTo(px(s * 60) + 15, py(0.9));
    g.lineTo(px(s * 100) + 13, py(0.74));
    g.lineTo(px(s * 100) - 13, py(0.74));
    g.fill();
  }
  schatten(g, 0.85);
}));

/** Unterlage des Arms: Haut mit etwas Schatten an der Innenseite und in der Ellbeuge. */
const [AB, AH] = [1024, 1024];
function armhaut(g: Stift, haut: string): void {
  g.fillStyle = haut;
  g.fillRect(0, 0, AB, AH);
  const v = g.createLinearGradient(0, 0, AB, 0);
  v.addColorStop(0, 'rgba(120,55,40,.34)');
  v.addColorStop(0.3, 'rgba(120,55,40,0)');
  v.addColorStop(0.7, 'rgba(120,55,40,0)');
  v.addColorStop(1, 'rgba(120,55,40,.34)');
  g.fillStyle = v;
  g.fillRect(0, 0, AB, AH);
}

/** Punkt und Richtung auf dem geschwungenen Körper des Drachen, t von 0 (Kopf) bis 1 (Schwanzspitze). */
const WIRBEL = new THREE.CatmullRomCurve3(([
  [150, 128], [196, 72], [284, 52], [372, 84], [398, 158], [334, 214], [234, 222], [138, 252], [104, 326], [168, 382], [274, 372], [366, 386], [394, 446], [322, 480], [236, 462],
] as const).map(([x, y]) => new THREE.Vector3(x, y, 0)));

/** Drache in schwarzen Linien, gezeichnet auf einem Quadrat von 480 Einheiten Seitenlänge. */
function drache(g: Stift, haut: string): void {
  const n = 150;
  const dicke = (t: number) => 34 * Math.min(1, 0.6 + t * 2.4) * (1 - t ** 2.2) + 2;
  const wirbel = [...Array(n + 1).keys()].map((i) => {
    const t = i / n;
    const p = WIRBEL.getPoint(t);
    const r = WIRBEL.getTangent(t);
    return { t, x: p.x, y: p.y, nx: -r.y, ny: r.x, rx: r.x, ry: r.y, d: dicke(t) };
  });
  g.lineJoin = g.lineCap = 'round';
  const tinte = '#17131a';
  // Zacken auf dem Rücken
  g.fillStyle = tinte;
  for (let i = 5; i < n - 6; i += 5) {
    const [a, b] = [wirbel[i], wirbel[i + 5]];
    const h = 10 + a.d * 0.55;
    g.beginPath();
    g.moveTo(a.x + a.nx * a.d, a.y + a.ny * a.d);
    g.lineTo(b.x + b.nx * (b.d + h) + b.rx * 7, b.y + b.ny * (b.d + h) + b.ry * 7);
    g.lineTo(b.x + b.nx * b.d, b.y + b.ny * b.d);
    g.fill();
  }
  // Beine mit Krallen
  for (const [t, s, lang] of [[0.2, 1, 1], [0.3, -1, 0.9], [0.6, 1, 0.95], [0.7, -1, 0.85]] as const) {
    const w = wirbel[Math.round(t * n)];
    const [x, y] = [w.x + w.nx * w.d * s * 0.7, w.y + w.ny * w.d * s * 0.7];
    const [kx, ky] = [x + (w.nx * s * 34 + w.rx * 20) * lang, y + (w.ny * s * 34 + w.ry * 20) * lang];
    const [fx, fy] = [kx + (w.nx * s * 12 - w.rx * 32) * lang, ky + (w.ny * s * 12 - w.ry * 32) * lang];
    for (const [farbe, breit] of [[tinte, 19], [haut, 9]] as const) {
      g.strokeStyle = farbe;
      g.lineWidth = breit;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(kx, ky);
      g.lineTo(fx, fy);
      g.stroke();
    }
    g.strokeStyle = tinte;
    g.lineWidth = 5;
    const richtung = Math.atan2(fy - ky, fx - kx);
    for (const k of [-0.7, 0, 0.7]) {
      g.beginPath();
      g.moveTo(fx, fy);
      g.quadraticCurveTo(fx + Math.cos(richtung + k) * 15, fy + Math.sin(richtung + k) * 15, fx + Math.cos(richtung + k + 0.5) * 24, fy + Math.sin(richtung + k + 0.5) * 24);
      g.stroke();
    }
  }
  // Leib: außen Tinte, innen Haut, darin Bauchschienen und Schuppen
  const umriss = (weniger: number) => {
    g.beginPath();
    wirbel.forEach((w, i) => g[i ? 'lineTo' : 'moveTo'](w.x + w.nx * Math.max(0, w.d - weniger), w.y + w.ny * Math.max(0, w.d - weniger)));
    [...wirbel].reverse().forEach((w) => g.lineTo(w.x - w.nx * Math.max(0, w.d - weniger), w.y - w.ny * Math.max(0, w.d - weniger)));
    g.closePath();
  };
  umriss(0);
  g.fillStyle = tinte;
  g.fill();
  umriss(5.5);
  g.fillStyle = haut;
  g.fill();
  // Fast ganz schwarz: Dünne Linien allein verschwimmen aus der Spielkamera zu Braun
  g.fillStyle = 'rgba(23,19,26,.88)';
  g.fill();
  g.save();
  umriss(5.5);
  g.clip();
  // Schuppen und Bauchschienen bleiben als helle Haut stehen
  g.strokeStyle = haut;
  g.lineWidth = 4;
  g.beginPath();
  wirbel.forEach((w, i) => g[i ? 'lineTo' : 'moveTo'](w.x - w.nx * w.d * 0.3, w.y - w.ny * w.d * 0.3));
  g.stroke();
  g.lineWidth = 3;
  for (let i = 3; i < n; i += 3) {
    const w = wirbel[i];
    g.beginPath();
    g.moveTo(w.x - w.nx * w.d * 0.3, w.y - w.ny * w.d * 0.3);
    g.lineTo(w.x - w.nx * w.d - w.rx * 4, w.y - w.ny * w.d - w.ry * 4);
    g.stroke();
    g.beginPath();
    g.arc(w.x + w.nx * w.d * (i % 2 ? 0.2 : 0.62), w.y + w.ny * w.d * (i % 2 ? 0.2 : 0.62), 7, Math.atan2(w.ry, w.rx) - 1.5, Math.atan2(w.ry, w.rx) + 1.5);
    g.stroke();
  }
  g.restore();
  // Schwanzquaste
  const ende = wirbel[n];
  g.fillStyle = tinte;
  for (const k of [-0.75, 0, 0.75]) {
    const a = Math.atan2(ende.ry, ende.rx) + k;
    g.beginPath();
    g.moveTo(ende.x, ende.y);
    g.quadraticCurveTo(ende.x + Math.cos(a - 0.5) * 22, ende.y + Math.sin(a - 0.5) * 22, ende.x + Math.cos(a) * 42, ende.y + Math.sin(a) * 42);
    g.quadraticCurveTo(ende.x + Math.cos(a + 0.4) * 18, ende.y + Math.sin(a + 0.4) * 18, ende.x, ende.y);
    g.fill();
  }
  // Kopf im Profil: offenes Maul, Hörner, Barthaare
  g.save();
  g.translate(136, 146);
  g.rotate(2.2);
  g.scale(1.3, -1.3);
  g.beginPath();
  for (const [x, y] of [[-30, -20], [-6, -32], [14, -24], [34, -26], [58, -14], [56, -4], [36, -4], [22, 2], [40, 8], [50, 18], [30, 22], [8, 20], [-14, 26], [-32, 18]]) g.lineTo(x, y);
  g.closePath();
  g.fillStyle = haut;
  g.fill();
  g.strokeStyle = tinte;
  g.lineWidth = 6;
  g.stroke();
  g.fillStyle = tinte;
  for (const [x, y] of [[50, -4], [38, -3]]) {
    g.beginPath();
    g.moveTo(x - 4, y);
    g.lineTo(x + 4, y);
    g.lineTo(x, y + 10);
    g.fill();
  }
  g.beginPath();
  g.ellipse(12, -13, 7, 4.5, 0.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(50, -13, 2.6, 0, Math.PI * 2);
  g.fill();
  for (const [x, y, dx, dy] of [[-8, -30, -46, -26], [-20, -24, -52, -4], [-26, 20, -34, 26]]) {
    g.beginPath();
    g.moveTo(x - 6, y + 4);
    g.quadraticCurveTo(x + dx * 0.5, y + dy * 0.9, x + dx, y + dy);
    g.quadraticCurveTo(x + dx * 0.35, y + dy * 0.3, x + 8, y);
    g.fill();
  }
  g.lineWidth = 3.5;
  for (const [y, h] of [[-16, -46], [8, 44]]) {
    g.beginPath();
    g.moveTo(54, y);
    g.bezierCurveTo(78, y + h * 0.2, 60, y + h * 0.8, 88, y + h);
    g.stroke();
  }
  g.restore();
}

/** Weißer Hemdärmel mit Umschlag. */
const aermelBild = einmal(() => leinwand(256, 256, (g) => {
  g.fillStyle = '#fffaf2';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#f07a1c';
  g.fillRect(0, 176, 256, 80);
  g.fillStyle = '#d22a2a';
  g.fillRect(0, 170, 256, 16);
  const v = g.createLinearGradient(0, 0, 256, 0);
  for (const [t, a] of [[0, 0.3], [0.3, 0], [0.7, 0], [1, 0.3]]) v.addColorStop(t, `rgba(90,40,40,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 256);
}));

const armBlankBild = einmal((haut: string) => leinwand(AB, AH, (g) => armhaut(g, haut)));
const armDracheBild = einmal((haut: string) => leinwand(AB, AH, (g) => {
  armhaut(g, haut);
  // Von der Schulter bis kurz vor den Ellbogen. Die Texturbreite ist der Armumfang, deshalb die ungleichen Maßstäbe
  // Die Mitte liegt etwas hinter der Schulterlinie. In Kampf- und Tanzhaltung zeigt genau diese Stelle nach außen
  g.translate(AB * 0.6 - 240 * 0.86, 52);
  g.scale(0.86, 0.9);
  drache(g, haut);
}));

export const aermel = (): THREE.CanvasTexture => textur(aermelBild(0));
export const tanktop = (haut: string): THREE.CanvasTexture => textur(tanktopBild(haut));
export const weste = (haut: string): THREE.CanvasTexture => textur(westeBild(haut));
export const drachen = (haut: string, taetowiert: boolean): THREE.CanvasTexture => textur((taetowiert ? armDracheBild : armBlankBild)(haut));
