import * as THREE from 'three';

/** Was über den Boden zieht: Blätterschatten, Wolken, glimmende Lava oder Scheinwerfer. */
export interface Bodenleben {
  /** Größe der Flecken in Metern. */
  mass: number;
  /** Wie schnell sie wandern, in Metern je Sekunde. */
  tempo: number;
  /** Farbe und Stärke der dunklen und der hellen Stellen, 1 ändert nichts. */
  dunkel: readonly [number, number, number];
  hell: readonly [number, number, number];
  /** Wie stark ein selbst leuchtender Boden auf- und abglimmt, 0 bis 1. */
  glimmen: number;
}

const zeit = { value: 0 };
const uMass = { value: 1 };
const uTempo = { value: 1 };
const uDunkel = { value: new THREE.Vector3(1, 1, 1) };
const uHell = { value: new THREE.Vector3(1, 1, 1) };
const uGlimmen = { value: 0 };

/** Die Werte gelten für den Boden der gerade gezeigten Karte. */
export const bodenleben = {
  zeit,
  setzen(l: Bodenleben): void {
    uMass.value = 1 / l.mass;
    uTempo.value = l.tempo / l.mass;
    uDunkel.value.set(...l.dunkel);
    uHell.value.set(...l.hell);
    uGlimmen.value = l.glimmen;
  },
};

/** Lässt Licht und Schatten langsam über den gemalten Boden wandern. */
export function bodenBeleben(m: THREE.MeshLambertMaterial): void {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uZeit: zeit, uMass, uTempo, uDunkel, uHell, uGlimmen });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBoden;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBoden = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vBoden; uniform float uZeit, uMass, uTempo, uGlimmen; uniform vec3 uDunkel, uHell;
        float zufall(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float rauschen(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(zufall(i), zufall(i + vec2(1., 0.)), f.x), mix(zufall(i + vec2(0., 1.)), zufall(i + 1.), f.x), f.y);
        }`)
      .replace('#include <opaque_fragment>', `
        vec2 q = vBoden * uMass; float t = uZeit * uTempo;
        // Zwei Schichten in verschiedene Richtungen: So formen sich die Flecken um, statt nur zu wandern
        float n = rauschen(q + vec2(t, t * .35)) * .62 + rauschen(q * 2.1 - vec2(t * .7, t * .5) + 7.) * .38;
        outgoingLight *= mix(uDunkel, uHell, smoothstep(.3, .7, n));
        outgoingLight += totalEmissiveRadiance * uGlimmen * (sin(uZeit * 1.1 + n * 9.) * .5 - .1);
        #include <opaque_fragment>`);
  };
}
