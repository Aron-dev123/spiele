import * as THREE from 'three';
import type { Feld } from './stoffe';

const FELDER_X = 8;
const FELDER_Y = 4;

/** Kopie eines Netzes, in der nur die gewünschten Dreiecke übrig sind. Die Ecken behalten ihre Nummern. */
export function dreieckeBehalten(g: THREE.BufferGeometry, behalten: (feld: Feld, mitte: THREE.Vector3) => boolean): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const ix = g.index!;
  const neu: number[] = [];
  const mitte = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < ix.count; i += 3) {
    const ecken = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    mitte.set(0, 0, 0);
    let [s, t] = [0, 0];
    for (const e of ecken) {
      mitte.add(v.fromBufferAttribute(p, e));
      s += uv.getX(e) / 3;
      t += uv.getY(e) / 3;
    }
    if (behalten(`${Math.floor(s * FELDER_X)},${Math.floor(t * FELDER_Y)}`, mitte.divideScalar(3))) neu.push(...ecken);
  }
  const k = g.clone();
  k.setIndex(neu);
  return k;
}

/**
 * Merkt für jede Ecke, ob sie zu einem gemusterten Stoff gehört (siehe `toonStoff`).
 * Teile aus anderen Farbfeldern rücken dafür auf das Feld `hell`.
 */
export function stoffMarkieren(g: THREE.BufferGeometry, hell: Feld, art: (feld: Feld, mitte: THREE.Vector3) => number): THREE.BufferGeometry {
  const uv = g.getAttribute('uv');
  const p = g.getAttribute('position');
  const ix = g.index!;
  const [hx, hy] = hell.split(',').map(Number);
  const werte = new Float32Array(uv.count);
  const umziehen = new Set<number>();
  for (let i = 0; i < ix.count; i += 3) {
    const ecken = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const mitte = (f: (e: number) => number) => ecken.reduce((s, e) => s + f(e), 0) / 3;
    const feld: Feld = `${Math.floor(mitte((e) => uv.getX(e)) * FELDER_X)},${Math.floor(mitte((e) => uv.getY(e)) * FELDER_Y)}`;
    const wert = art(feld, new THREE.Vector3(mitte((e) => p.getX(e)), mitte((e) => p.getY(e)), mitte((e) => p.getZ(e))));
    for (const e of ecken) {
      werte[e] = Math.max(werte[e], wert);
      if (wert && feld !== hell && feld !== `${hx + 1},${hy}`) umziehen.add(e);
    }
  }
  for (const e of umziehen) uv.setXY(e, (hx + 0.4) / FELDER_X, (hy + 0.4) / FELDER_Y);
  g.setAttribute('aStoff', new THREE.BufferAttribute(werte, 1));
  return g;
}

export const netzMitNamen = (wurzel: THREE.Object3D, name: string): THREE.Mesh => {
  const n = wurzel.getObjectByName(name);
  if (!(n instanceof THREE.Mesh)) throw new Error(`Das Teil „${name}“ fehlt im Modell.`);
  return n;
};

/** Hängt ein Körperteil einer anderen Grundfigur an das Skelett dieser Figur. */
export function koerperteilUebernehmen(vorbild: THREE.Mesh, teil: THREE.Mesh, g: THREE.BufferGeometry, stoff: THREE.Material): THREE.SkinnedMesh {
  if (!(vorbild instanceof THREE.SkinnedMesh) || !(teil instanceof THREE.SkinnedMesh)) throw new Error('Körperteile brauchen ein Skelett.');
  const [a, b] = [vorbild, teil].map((n) => n.skeleton.bones.map((k) => k.name).join());
  if (a !== b) throw new Error('Die beiden Skelette passen nicht zusammen.');
  const neu = new THREE.SkinnedMesh(g, stoff);
  neu.bind(vorbild.skeleton, vorbild.bindMatrix);
  vorbild.parent!.add(neu);
  return neu;
}

/** Anteile der Knochen an einem Punkt in der Grundhaltung. Zusammen müssen sie nicht 1 ergeben. */
export type Gewichte = (p: THREE.Vector3) => readonly (readonly [knochen: string, anteil: number])[];

/** Verbindet eine eigene Form mit dem Skelett, damit sie sich mit den Animationen verbiegt. */
export function haeuten(skelett: THREE.Skeleton, g: THREE.BufferGeometry, gewichte: Gewichte): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const nummern = new Uint16Array(p.count * 4);
  const anteile = new Float32Array(p.count * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const w = gewichte(v.fromBufferAttribute(p, i)).filter(([, a]) => a > 1e-4);
    const summe = w.reduce((s, [, a]) => s + a, 0);
    w.forEach(([name, a], k) => {
      nummern[i * 4 + k] = skelett.bones.findIndex((b) => b.name === name);
      anteile[i * 4 + k] = a / summe;
    });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(nummern, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(anteile, 4));
  return g;
}

/** Hängt eine Form, die in der Grundhaltung gebaut ist, starr an einen Knochen. */
export function ansetzen(skelett: THREE.Skeleton, knochen: string, ...teile: THREE.Object3D[]): void {
  const i = skelett.bones.findIndex((b) => b.name === knochen);
  const huelle = new THREE.Group();
  skelett.boneInverses[i].decompose(huelle.position, huelle.quaternion, huelle.scale);
  huelle.add(...teile);
  skelett.bones[i].add(huelle);
}

/** Berechnet etwas nur beim ersten Mal. Formen werden so von allen gleichen Figuren geteilt. */
export function einmal<A, T>(f: (a: A) => T): (a: A) => T {
  let fertig: { wert: T } | null = null;
  return (a) => (fertig ??= { wert: f(a) }).wert;
}
