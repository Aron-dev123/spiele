import * as THREE from 'three';
import { V } from './bauteile';
import { buendeln, gitter, rundum } from './form';
import type { Gewichte } from './teile';

/** Nackte Beine und Turnschuhe für Figuren in kurzen Hosen, gebaut in der Grundhaltung. */

/** Kräftige Läuferwade. */
const BEIN: [number, number][] = [[0.5, 0.14], [0.42, 0.138], [0.35, 0.128], [0.3, 0.133], [0.25, 0.136], [0.2, 0.12], [0.15, 0.102], [0.1, 0.094]];
export const bein = (s: 1 | -1, haut: THREE.ColorRepresentation) => rundum(24, 24, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.5 - 0.4 * v;
  let i = 1;
  while (i < BEIN.length - 1 && y < BEIN[i][0]) i++;
  const [a, b] = [BEIN[i - 1], BEIN[i]];
  const t = THREE.MathUtils.smoothstep((a[0] - y) / (a[0] - b[0]), 0, 1);
  const r = a[1] + (b[1] - a[1]) * t;
  const wade = Math.exp(-(((y - 0.26) / 0.06) ** 2)) * Math.max(0, -Math.cos(w)) * 0.022;
  const knie = Math.exp(-(((y - 0.365) / 0.03) ** 2)) * Math.max(0, Math.cos(w)) ** 3 * 0.012;
  return { ort: V(s * 0.18 + Math.sin(w) * r, y, Math.cos(w) * (r + wade + knie) + 0.006), farbe: new THREE.Color(haut).multiplyScalar(1 - 0.1 * Math.max(0, -s * Math.sin(w))) };
});

export interface Schuhfarben {
  sohle: number;
  /** Streifen rund um die Sohle und die Ferse. */
  streifen: number;
  oben: number;
  dunkel: number;
  schnur: number;
}
/** Laufschuh: dicke Sohle, vorn hochgebogen, Ferse und Zunge abgesetzt, Schnürung. */
export const schuh = (s: 1 | -1, f: Schuhfarben): THREE.BufferGeometry => {
  const [hinten, vorn] = [-0.145, 0.3];
  const breite = (t: number) => (0.084 + 0.034 * Math.exp(-(((t - 0.68) / 0.24) ** 2))) * Math.min(1, Math.sqrt(t * 9), Math.sqrt((1 - t) * 5));
  const spitze = (t: number) => 0.045 * THREE.MathUtils.smoothstep(t, 0.72, 1) + 0.012 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.12));
  const mitte = (t: number) => s * (0.172 + 0.012 * Math.sin(t * Math.PI));
  const [unten, streifen, stoff, dunkel, faden] = [f.sohle, f.streifen, f.oben, f.dunkel, f.schnur].map((c) => new THREE.Color(c));
  const sohle = rundum(28, 20, (u, v) => {
    const w = u * Math.PI * 2;
    const b = breite(v) + 0.014;
    const [x, y] = [Math.sin(w), Math.cos(w)];
    const eckig = 1 / Math.max(Math.abs(x) ** 0.6, Math.abs(y) ** 0.6, 0.72);
    return { ort: V(mitte(v) + x * b * Math.min(1.05, eckig * 0.9), 0.036 + spitze(v) + y * 0.034, hinten + (vorn - hinten) * v), farbe: y < -0.55 ? dunkel : Math.abs(y) < 0.2 ? streifen : unten };
  });
  const oben = gitter(22, 24, (u, v) => {
    const w = (u - 0.5) * Math.PI;
    const hoehe = 0.068 + 0.09 * (1 - THREE.MathUtils.smoothstep(v, 0.4, 0.82)) + 0.012 * (1 - THREE.MathUtils.smoothstep(v, 0, 0.12));
    const b = breite(v);
    const zunge = v > 0.36 && v < 0.7 && Math.abs(w) < 0.42;
    const schnur = zunge && Math.sin(v * 120) > 0;
    const seite = Math.abs(w) > 0.85 && Math.abs(v - 0.5 - (Math.PI / 2 - Math.abs(w)) * 0.32) < 0.06;
    return {
      ort: V(mitte(v) + Math.sin(w) * b, 0.055 + spitze(v) + Math.max(0, Math.cos(w)) ** 0.75 * hoehe + (schnur ? 0.006 : 0), hinten + 0.006 + (vorn - hinten - 0.014) * v),
      farbe: schnur ? faden : zunge ? dunkel : v < 0.13 ? streifen : seite ? dunkel : stoff,
    };
  });
  return buendeln([sohle, oben]);
};
export const fussgewicht = (s: 'l' | 'r'): Gewichte => ({ z }) => {
  const zehen = THREE.MathUtils.smoothstep(z, 0.08, 0.17);
  return [[`foot${s}`, 1 - zehen], [`toes${s}`, zehen]];
};
