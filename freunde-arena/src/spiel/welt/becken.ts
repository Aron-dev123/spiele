import * as THREE from 'three';
import { NEBEL_GLSL, nebelWert } from './nebel';
import type { Hindernis, KartenDaten, Kartenstil } from '../../regeln/karte';

type Becken = Extract<Hindernis, { art: 'becken' }>;

const VERTEX = `varying vec2 vP; varying vec2 vW; uniform vec2 uR;
  void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position * vec3(uR.x, 1., uR.y), 1.); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Oberfläche mit Tiefe: Zur hinteren Kante hin liegt der Schatten des Ufers auf dem Wasser. */
const FRAGMENT = `${NEBEL_GLSL}
  varying vec2 vP; varying vec2 vW; uniform float uZeit; uniform vec2 uR; uniform vec3 uTief; uniform vec3 uFlach; uniform vec3 uGlanz; uniform float uLava;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float netz(vec2 p) {
    float m = 1.; vec2 n = floor(p), f = fract(p);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(i, j); float h = hash(n + g), k = hash(n + g + 31.);
      m = min(m, length(g + .5 + .38 * vec2(sin(uZeit * .6 + h * 6.28), cos(uZeit * .5 + k * 6.28)) - f));
    }
    return m;
  }
  void main() {
    float r = length(vP) + (rausch(vW * 1.4) - .5) * .06; if (r > 1.) discard;
    float rand = (1. - r) * min(uR.x, uR.y);
    vec3 c;
    if (uLava > .5) {
      // Dunkle Krusten treiben auf der Glut
      float z = netz(vW * .85 + vec2(uZeit * .06, 0.)), k = smoothstep(.34, .62, z + (rausch(vW * 2.4) - .5) * .2);
      c = mix(uTief, mix(uFlach, uGlanz, smoothstep(.6, .95, z)), k);
      c = mix(c, uGlanz, (1. - smoothstep(0., .3, rand)) * .8);
      c *= .92 + .08 * sin(uZeit * 1.3 + vW.x);
    } else {
      vec2 v = vW + vec2(sin(uZeit * .5 + vW.y), cos(uZeit * .4 + vW.x)) * .12;
      float licht = smoothstep(.55, .86, netz(v * .9)) * .55 + smoothstep(.6, .9, netz(v * 1.7 + 7.)) * .3;
      c = mix(uFlach, uTief, smoothstep(.05, 1.2, rand));
      c = mix(c, uGlanz, licht * .4);
      c = mix(c, uGlanz, (1. - smoothstep(.03, .12, abs(rand - .16 - .06 * sin(uZeit * 1.2 + vP.x * 9.)))) * .55);
    }
    c *= mix(.5, 1., smoothstep(-.96, -.62, vP.y + (1. - sqrt(max(0., 1. - vP.x * vP.x)))* 1.));
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = imNebel(gl_FragColor.rgb, vW);
  }`;

const FARBEN: Partial<Record<Kartenstil, [number, number, number]>> = {
  frost: [0x0f3a5c, 0x3f8ab4, 0xe8f8ff], oase: [0x127a86, 0x5cc8b4, 0xf2fff4], glut: [0x32100c, 0xf0480e, 0xffd468], teich: [0x155a6c, 0x4aa69a, 0xe4fff2],
};
let scheibe: THREE.BufferGeometry | null = null;

/** Wasser, Eisloch oder Lava. Alle Becken einer Karte laufen mit derselben Uhr. */
export class Beckenbild {
  readonly gruppe = new THREE.Group();
  private readonly uZeit = { value: 0 };

  constructor(karte: KartenDaten) {
    const farben = FARBEN[karte.stil];
    if (!farben) return;
    const [uTief, uFlach, uGlanz] = farben.map((f) => ({ value: new THREE.Color(f) }));
    scheibe ??= new THREE.CircleGeometry(1.02, 64).rotateX(-Math.PI / 2);
    for (const b of karte.hindernisse.filter((h): h is Becken => h.art === 'becken')) {
      const netz = new THREE.Mesh(scheibe, new THREE.ShaderMaterial({
        uniforms: { tNebel: nebelWert, uZeit: this.uZeit, uR: { value: new THREE.Vector2(b.radiusX, b.radiusZ) }, uTief, uFlach, uGlanz, uLava: { value: karte.stil === 'glut' ? 1 : 0 } },
        vertexShader: VERTEX, fragmentShader: FRAGMENT,
      }));
      netz.position.set(b.x, 0.03, b.z);
      netz.rotation.y = (b.grad * Math.PI) / 180;
      this.gruppe.add(netz);
    }
  }

  aktualisieren(zeit: number): void {
    this.uZeit.value = zeit;
  }

  entsorgen(): void {
    for (const n of this.gruppe.children) ((n as THREE.Mesh).material as THREE.Material).dispose();
  }
}
