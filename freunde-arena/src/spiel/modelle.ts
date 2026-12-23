import * as THREE from 'three';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import animationenUrl from '../modelle/animationen.glb?url';
import barbarUrl from '../modelle/figur-barbar.glb?url';
import kapuzeUrl from '../modelle/figur-kapuze.glb?url';
import magierUrl from '../modelle/figur-magier.glb?url';
import ritterUrl from '../modelle/figur-ritter.glb?url';
import schurkeUrl from '../modelle/figur-schurke.glb?url';
import kulisseUrl from '../modelle/kulisse.glb?url';
import type { Grundfigur } from '../daten/champions';

export interface Modelle {
  figuren: Record<Grundfigur, GLTF>;
  animationen: Map<string, THREE.AnimationClip>;
  kulisse: THREE.Object3D;
}

export async function modelleLaden(fortschritt: (anteil: number) => void): Promise<Modelle> {
  const lader = new GLTFLoader();
  let fertig = 0;
  const laden = async (url: string) => {
    const g = await lader.loadAsync(url);
    fortschritt(++fertig / 7);
    return g;
  };
  const [ritter, barbar, magier, schurke, kapuze, animationen, kulisse] = await Promise.all(
    [ritterUrl, barbarUrl, magierUrl, schurkeUrl, kapuzeUrl, animationenUrl, kulisseUrl].map(laden),
  );
  return {
    figuren: { ritter, barbar, magier, schurke, kapuze },
    animationen: new Map(animationen.animations.map((a) => [a.name, a])),
    kulisse: kulisse.scene,
  };
}

/** Helligkeitsverlauf mit weichen Stufen: gibt den gemalten Eindruck. */
export const verlauf = (() => {
  const n = 128;
  const d = new Uint8Array(n * 4);
  const stufe = (x: number, a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const v = 0.1 + 0.42 * stufe(x, 0.44, 0.58) + 0.48 * stufe(x, 0.66, 0.9);
    d.set([v * 255, v * 255, v * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, 1);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
