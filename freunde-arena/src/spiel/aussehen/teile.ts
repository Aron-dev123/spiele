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

/** Berechnet etwas nur beim ersten Mal. Formen werden so von allen gleichen Figuren geteilt. */
export function einmal<A, T>(f: (a: A) => T): (a: A) => T {
  let fertig: { wert: T } | null = null;
  return (a) => (fertig ??= { wert: f(a) }).wert;
}
