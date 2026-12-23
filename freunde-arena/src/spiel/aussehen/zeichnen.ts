import * as THREE from 'three';

/**
 * Hilfen für gezeichnete Stoffe. Rumpf: links und rechts am Bildrand ist der
 * Rücken, in der Mitte die Brust, oben der Hals. Arm: oben die Schulter, unten
 * die Hand, in der Mitte die Außenseite.
 */
export type Stift = CanvasRenderingContext2D;
export const [B, H] = [1024, 512];
export const OBEN = 1.27;
export const UNTEN = 0.48;
export const px = (winkel: number): number => (0.5 + winkel / 360) * B;
export const py = (hoehe: number): number => ((OBEN - hoehe) / (OBEN - UNTEN)) * H;

export function leinwand(breit: number, hoch: number, malen: (g: Stift) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = breit;
  c.height = hoch;
  malen(c.getContext('2d')!);
  return c;
}
export function textur(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Fläche unterhalb einer Kante, die je Winkel verschieden hoch liegt. */
export function unterhalb(g: Stift, kante: (winkel: number) => number, bis = UNTEN): void {
  g.beginPath();
  g.moveTo(0, py(bis));
  for (let a = -180; a <= 180; a += 1.5) g.lineTo(px(a), py(kante(a)));
  g.lineTo(B, py(bis));
  g.closePath();
}
export function linie(g: Stift, kante: (winkel: number) => number, farbe: string, dick: number): void {
  g.beginPath();
  for (let a = -180; a <= 180; a += 1.5) g[a === -180 ? 'moveTo' : 'lineTo'](px(a), py(kante(a)));
  g.strokeStyle = farbe;
  g.lineWidth = dick;
  g.stroke();
}
/** Weiche Schatten: unten dunkler, unter der Brust und an den Seiten eine Mulde. */
export function schatten(g: Stift, staerke: number): void {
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

/** Schatten und Licht einer Falte auf schwarzem Stoff. */
const FALTE_DUNKEL = ['rgba(8,6,12,.55)', 'rgba(150,148,176,.42)'] as const;
/** Falte: heller Grat mit Schatten darunter. */
export function falte(g: Stift, von: [number, number], ueber: [number, number], nach: [number, number], dick: number, farben: readonly [string, string] = FALTE_DUNKEL): void {
  g.lineCap = 'round';
  for (const [farbe, tiefer] of [[farben[0], dick * 0.8], [farben[1], 0]] as const) {
    g.strokeStyle = farbe;
    g.lineWidth = dick;
    g.beginPath();
    g.moveTo(von[0], von[1] + tiefer);
    g.quadraticCurveTo(ueber[0], ueber[1] + tiefer, nach[0], nach[1] + tiefer);
    g.stroke();
  }
}
