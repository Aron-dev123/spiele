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

/** Tauscht links und rechts. Das geht, weil das Skelett der Figuren genau symmetrisch gebaut ist. */
function gespiegelt(clip: THREE.AnimationClip, name: string): THREE.AnimationClip {
  const andereSeite = (n: string) => n.replace(/^(.*?)([lr])(\.\w+)$/, (ganz, vorn: string, s: string, rest: string) =>
    /(handslot|hand|wrist|arm|toes|foot|leg|kneeIK|heelIK|toe|roll|elbowIK|handIK)$/.test(vorn) ? vorn + (s === 'l' ? 'r' : 'l') + rest : ganz);
  return new THREE.AnimationClip(name, clip.duration, clip.tracks.map((t) => {
    const k = t.clone();
    k.name = andereSeite(t.name);
    k.values = t.values.slice();
    for (let i = 0; i < k.values.length; i += t.getValueSize()) {
      if (t instanceof THREE.QuaternionKeyframeTrack) {
        k.values[i + 1] *= -1;
        k.values[i + 2] *= -1;
      } else if (t.name.endsWith('.position')) k.values[i] *= -1;
    }
    return k;
  }));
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
  const clips = new Map(animationen.animations.map((a) => [a.name, a]));
  clips.set('Punch_A_gespiegelt', gespiegelt(clips.get('Unarmed_Melee_Attack_Punch_A')!, 'Punch_A_gespiegelt'));
  return {
    figuren: { ritter, barbar, magier, schurke, kapuze },
    animationen: clips,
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
