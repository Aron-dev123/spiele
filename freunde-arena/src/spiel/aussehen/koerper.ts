import * as THREE from 'three';
import { V } from './bauteile';
import { RAD, gitter, rundum } from './form';
import type { Gewichte } from './teile';

/** Körperformen und Gelenke, die sich alle eigenen Figuren teilen. Gebaut in der Grundhaltung mit ausgestreckten Armen. */

/** Umfang des Rumpfs: Höhe, halbe Breite, halbe Tiefe. */
export type Profil = readonly (readonly [hoehe: number, breit: number, tief: number])[];
/** Breite Brust, schmalere Hüfte. */
const SPORTLICH: Profil = [
  [1.27, 0.1, 0.1], [1.215, 0.17, 0.15], [1.16, 0.27, 0.2], [1.09, 0.345, 0.25], [0.99, 0.375, 0.285], [0.88, 0.365, 0.285], [0.75, 0.34, 0.27], [0.6, 0.335, 0.265], [0.48, 0.345, 0.275],
];
const WEISS = new THREE.Color(1, 1, 1);

/** Halbe Breite und halbe Tiefe in einer Höhe. */
export const umfangVon = (profil = SPORTLICH) => (y: number): [number, number] => {
  let i = 1;
  while (i < profil.length - 1 && y < profil[i][0]) i++;
  const [a, b] = [profil[i - 1], profil[i]];
  const t = THREE.MathUtils.clamp((a[0] - y) / (a[0] - b[0]), 0, 1);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};

/** Rumpf mit Naht im Rücken. `weit` lässt Stoff abstehen, unten mehr als oben. */
export const rumpfForm = (profil = SPORTLICH) => {
  const umfang = umfangVon(profil);
  const [oben, unten] = [profil[0][0], profil[profil.length - 1][0]];
  return (weit: number, saum: number, bis = unten): THREE.BufferGeometry => rundum(40, 20, (u, v) => {
    const y = oben + (bis - oben) * v;
    const w = (0.5 - u) * Math.PI * 2;
    const [b, t] = umfang(y);
    const brust = Math.exp(-(((y - 1.0) / 0.1) ** 2)) * Math.max(0, Math.cos(w)) ** 2 * (0.028 - 0.024 * Math.exp(-((w / 0.16) ** 2)));
    const ab = weit * THREE.MathUtils.smoothstep(v, 0, 0.3) + saum * THREE.MathUtils.smoothstep(v, 0.6, 1);
    return { ort: V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab + brust)), farbe: WEISS };
  });
};
export const rumpfgewicht: Gewichte = ({ y }) => {
  const brust = THREE.MathUtils.smoothstep(y, 0.72, 0.98);
  const huefte = 1 - THREE.MathUtils.smoothstep(y, 0.46, 0.68);
  return [['chest', brust], ['hips', huefte * (1 - brust)], ['spine', (1 - huefte) * (1 - brust)]];
};

/**
 * Umgeschlagener Hemdkragen: im Nacken schmal, vorn zwei breite Aufschläge mit Spitze. `offen` sagt, wo das
 * Hemd vorn aufhört, in Grad neben der Mitte. `ab` ist der Abstand vom Körper, damit der Aufschlag auf dem Stoff liegt.
 */
export function umlegekragen(s: number, umfang: (y: number) => [number, number], offen: (y: number) => number, ab: number): { flach: THREE.BufferGeometry; kante: THREE.BufferGeometry } {
  const punkt = (a: number, quer: number): THREE.Vector3 => {
    const vorn = THREE.MathUtils.smoothstep(a, 0.3, 0.44);
    // Im Nacken: ein Band um den Hals, das nach außen fällt
    const w = (180 - 136 * Math.min(1, a / 0.44)) * RAD;
    const hals = V(s * Math.sin(w) * (0.235 + quer * 0.095), 1.262 - quer * 0.055 - 0.02 * Math.min(1, a / 0.44), Math.cos(w) * (0.195 + quer * 0.085));
    // Vorn liegt der Aufschlag flach auf der Brust
    const k = Math.max(0, (a - 0.36) / 0.64);
    const y = 1.235 - 0.42 * k;
    const spitze = 0.36 * Math.min(1, k * 5) * (k < 0.52 ? 0.8 + k * 0.75 : Math.max(0, 1.19 - (k - 0.52) * 2.5));
    const v = offen(y) * RAD - 0.02 + quer * spitze;
    const yq = y + quer * (0.05 - 0.05 * k);
    const [b, t] = umfang(yq);
    const weit = ab + 0.016 * Math.sin(quer * Math.PI);
    return hals.lerp(V(s * Math.sin(v) * (b + weit), yq, Math.cos(v) * (t + weit)), vorn);
  };
  return {
    flach: gitter(40, 5, (u, v) => ({ ort: punkt(u, v), farbe: WEISS })),
    // Dunkle Kante, damit sich der Aufschlag vom Hemd abhebt
    kante: gitter(40, 1, (u, v) => ({ ort: punkt(u, 1 + v * 0.035).add(V(0, -v * 0.004, -v * 0.012)), farbe: new THREE.Color(0.42, 0.4, 0.4) })),
  };
}

/** Umfang des Arms: Abstand von der Körpermitte, Halbmesser. */
const ARM: [number, number][] = [[0.13, 0.06], [0.17, 0.115], [0.23, 0.142], [0.3, 0.132], [0.36, 0.134], [0.43, 0.108], [0.5, 0.106], [0.56, 0.116], [0.66, 0.098], [0.74, 0.082], [0.82, 0.08]];
export const armdicke = (x: number): number => {
  let i = 1;
  while (i < ARM.length - 1 && x > ARM[i][0]) i++;
  const [a, b] = [ARM[i - 1], ARM[i]];
  const t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  return a[1] + (b[1] - a[1]) * THREE.MathUtils.smoothstep(t, 0, 1);
};
export const armgewicht = (s: 'l' | 'r'): Gewichte => ({ x }) => {
  const [ellbogen, gelenk] = [THREE.MathUtils.smoothstep(Math.abs(x), 0.38, 0.52), THREE.MathUtils.smoothstep(Math.abs(x), 0.68, 0.76)];
  return [[`upperarm${s}`, 1 - ellbogen], [`lowerarm${s}`, ellbogen * (1 - gelenk)], [`wrist${s}`, gelenk]];
};
/** Arm, waagerecht zur Seite. Die Außenseite liegt oben und damit in der Bildmitte. */
export const arm = (s: 1 | -1, von: number, bis: number, weit = 0): THREE.BufferGeometry => rundum(20, 22, (u, v) => {
  const x = von + (bis - von) * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = armdicke(x) + weit * THREE.MathUtils.smoothstep(v, 0.1, 1);
  // Der Bizeps sitzt in der Grundhaltung vorn
  const bizeps = Math.exp(-(((x - 0.34) / 0.07) ** 2)) * Math.max(0, Math.sin(w * s)) * 0.02;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * (r + bizeps)), farbe: WEISS };
});

export const beingewicht = (s: 'l' | 'r'): Gewichte => ({ y }) => {
  const oben = THREE.MathUtils.smoothstep(y, 0.24, 0.36);
  return [[`upperleg${s}`, oben], [`lowerleg${s}`, 1 - oben]];
};

const HILF = new THREE.Quaternion();
const WINKEL = new THREE.Euler();

/** Setzt auf die laufende Animation etwas obendrauf, ohne dass es sich von Bild zu Bild aufschaukelt. */
export class Zusatz {
  private readonly grund = new THREE.Quaternion();
  private readonly zuletzt = new THREE.Quaternion(0, 0, 0, 0);

  constructor(private readonly knochen: THREE.Object3D, private readonly ruhe: THREE.Quaternion, private readonly eltern: THREE.Quaternion) {}

  /** Haltung der reinen Animation. Steht sie still, schreibt der Mischer den Knochen nicht neu. */
  private lesen(): THREE.Quaternion {
    const q = this.knochen.quaternion;
    if (!q.equals(this.zuletzt)) this.grund.copy(q);
    return q.copy(this.grund);
  }

  /** Blendet zu einer festen Haltung über. `d` ist die Drehung gegenüber der Grundhaltung mit ausgestreckten Armen. */
  stellen(d: THREE.Quaternion, anteil: number): void {
    this.lesen().slerp(HILF.copy(this.eltern).invert().multiply(d).multiply(this.ruhe), anteil);
    this.zuletzt.copy(this.knochen.quaternion);
  }

  /** Dreht zusätzlich um die Achsen des Körpers. */
  drehen(x: number, y: number, z: number): void {
    this.lesen().multiply(HILF.setFromEuler(WINKEL.set(x, y, z)));
    this.zuletzt.copy(this.knochen.quaternion);
  }
}

/** Liefert zu einem Knochennamen den passenden `Zusatz`. */
export function zusatzFuer(modell: THREE.Object3D, skelett: THREE.Skeleton): (name: string) => Zusatz {
  const welt = (name: string) => {
    const q = new THREE.Quaternion();
    new THREE.Matrix4().copy(skelett.boneInverses[skelett.bones.findIndex((b) => b.name === name)]).invert().decompose(V(0, 0, 0), q, V(0, 0, 0));
    return q;
  };
  return (name) => {
    const k = modell.getObjectByName(name)!;
    return new Zusatz(k, welt(name), welt(k.parent!.name));
  };
}
