import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Punkt } from '../../regeln/geometrie';
import { VOR_FIGUREN } from './requisiten';
import { blickfeld } from './blickfeld';

/** Schläge je Sekunde. Zwei Schläge dauern so lange wie der Abstand zweier Wellen der Tanzfläche. */
const TAKT = 2 / 0.96;
const STRAHLEN = 4;
export const NEON = [0xff3ca8, 0x2ad4ff, 0xffa030, 0x9a5bff];
const PALETTE = `vec3 neon(float n) { n = mod(n, 4.); return n < 1. ? vec3(1., .045, .39) : n < 2. ? vec3(.023, .66, 1.) : n < 3. ? vec3(1., .35, .03) : vec3(.32, .105, 1.); }`;

const boden = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** Kegel aus Licht. `aNr` sagt dem Schattierer, welcher es ist, so reicht ein Zeichenaufruf für alle. */
const strahlen = mergeGeometries(Array.from({ length: STRAHLEN }, (_, nr) => {
  const g = new THREE.CylinderGeometry(0, 1, 1, 18, 1, true).translate(0, 0.5, 0);
  g.setAttribute('aNr', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(nr), 1));
  return g;
}));

type Netz = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

/**
 * Leuchtende Kacheln mit wandernden Lichtkegeln. Die Farben gehen weich
 * ineinander über, zwei Mal in der Sekunde. Hartes Flackern gibt es nicht.
 */
export class Tanzboden {
  readonly gruppe = new THREE.Group();
  private readonly netze = new Map<number, [Netz, Netz]>();
  private readonly gesehen = new Set<number>();

  private neu(): [Netz, Netz] {
    const uniforms = { uZeit: { value: 0 }, uAlpha: { value: 0 }, uRadius: { value: 1 } };
    const kacheln = new THREE.Mesh(boden, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uZeit, uAlpha, uRadius; ${PALETTE}
        float zufall(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main() {
          float r = length(vP);
          if (r > 1.) discard;
          vec2 p = vP * uRadius / .78 + .5, id = floor(p), q = abs(fract(p) - .5);
          float schlag = uZeit * ${TAKT.toFixed(5)}, n = floor(schlag), t = smoothstep(0., .45, fract(schlag));
          vec3 a = neon(floor(zufall(id + n) * 4.)), b = neon(floor(zufall(id + n + 1.) * 4.));
          float hell = mix(zufall(id * 1.7 + n), zufall(id * 1.7 + n + 1.), t);
          vec3 farbe = mix(a, b, t) * (.3 + hell * .75);
          float kachel = 1. - smoothstep(.42, .47, max(q.x, q.y));
          farbe *= .75 + .4 * (1. - smoothstep(0., .5, length(q)));
          farbe = mix(vec3(.02, .012, .035), farbe, kachel);
          // Lichtpunkte einer Spiegelkugel wandern über den Boden
          float w = atan(vP.y, vP.x) + uZeit * .35;
          vec2 s = vec2(w * 2.5465, r * 4.5 - .3);
          float reihe = floor(s.y);
          float punkt = 1. - smoothstep(.10, .2, length((fract(vec2(s.x * max(1., reihe) * .5 + reihe * .37, s.y)) - .5) * vec2(1.3 / max(.6, reihe * .4), 1.)));
          farbe += vec3(1., .95, .85) * punkt * .5 * step(.5, reihe);
          float rand = smoothstep(.955, .97, r);
          gl_FragColor = vec4(mix(farbe, vec3(1.), rand * .8), 1.);
          #include <colorspace_fragment>
          gl_FragColor.a = uAlpha * .9;
        }`,
    }));
    kacheln.renderOrder = 1;
    const licht = new THREE.Mesh(strahlen, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aNr; varying float vH, vNr; uniform float uZeit;
        void main() {
          vH = position.y; vNr = aNr;
          float w = aNr * 1.5708 + uZeit * (mod(aNr, 2.) < .5 ? .9 : -.7);
          vec2 fuss = vec2(cos(w), sin(w * 1.3)) * .62;
          vec3 p = vec3(fuss.x * (1. - vH) + position.x * .2, vH * 1.9 + .02, fuss.y * (1. - vH) + position.z * .2);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `varying float vH, vNr; uniform float uAlpha; ${PALETTE}
        void main() { gl_FragColor = vec4(mix(neon(vNr), vec3(1.), .25), 1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb *= pow(1. - vH, 1.6) * .26 * uAlpha; }`,
    }));
    licht.renderOrder = 5;
    licht.frustumCulled = kacheln.frustumCulled = false;
    this.gruppe.add(kacheln, licht);
    return [kacheln, licht];
  }

  beginnen(): void {
    this.gesehen.clear();
  }

  /** `alter` und `rest` in Sekunden. */
  zeigen(id: number, ort: Punkt, radius: number, alter: number, rest: number): void {
    let n = this.netze.get(id);
    if (!n) this.netze.set(id, (n = this.neu()));
    this.gesehen.add(id);
    const auf = 1 - (1 - Math.min(1, alter / 0.3)) ** 3;
    for (const m of n) {
      m.position.set(ort.x, 0.03, ort.z);
      m.scale.setScalar(radius * Math.max(0.05, auf));
    }
    const u = n[0].material.uniforms;
    u.uZeit.value = alter;
    u.uRadius.value = radius;
    u.uAlpha.value = Math.min(1, Math.max(0, rest + 0.35) / 0.35);
  }

  beenden(): void {
    for (const [id, n] of this.netze) {
      if (this.gesehen.has(id)) continue;
      for (const m of n) {
        m.removeFromParent();
        m.material.dispose();
      }
      this.netze.delete(id);
    }
  }
}

const HOECHSTENS = 90;

/** Bunte Papierfetzen, die auseinanderfliegen und zu Boden trudeln. */
export class Papierfetzen {
  readonly netz = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.28), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x332a22 }), HOECHSTENS);
  private readonly teile: { ort: THREE.Vector3; tempo: THREE.Vector3; dreh: THREE.Euler; wirbel: number; alter: number; dauer: number; farbe: THREE.Color }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  constructor() {
    this.netz.count = 0;
    this.netz.frustumCulled = false;
    this.netz.castShadow = true;
    this.netz.renderOrder = VOR_FIGUREN;
    this.netz.setColorAt(0, new THREE.Color());
  }

  platzen(ort: Punkt, hoehe: number, farben: readonly number[], anzahl: number, wucht = 1): void {
    if (!blickfeld.ort(ort.x, ort.z)) return;
    for (let i = 0; i < anzahl; i++) {
      if (this.teile.length >= HOECHSTENS) this.teile.shift();
      const w = Math.random() * Math.PI * 2;
      const v = (1.5 + Math.random() * 4.5) * wucht;
      this.teile.push({
        ort: new THREE.Vector3(ort.x + Math.cos(w) * 0.3, hoehe + (Math.random() - 0.4) * 1.1, ort.z + Math.sin(w) * 0.3),
        tempo: new THREE.Vector3(Math.cos(w) * v, (1.5 + Math.random() * 4) * wucht, Math.sin(w) * v),
        dreh: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), wirbel: 4 + Math.random() * 9,
        alter: 0, dauer: 1.3 + Math.random() * 1.1, farbe: new THREE.Color(farben[i % farben.length]),
      });
    }
  }

  leeren(): void {
    this.teile.length = this.netz.count = 0;
  }

  aktualisieren(dt: number): void {
    for (let i = this.teile.length - 1; i >= 0; i--) {
      const t = this.teile[i];
      t.alter += dt;
      if (t.alter >= t.dauer) this.teile.splice(i, 1);
      const liegt = t.ort.y <= 0.06;
      // Papier bremst in der Luft stark ab und schaukelt dann nach unten
      t.tempo.multiplyScalar(Math.exp(-dt * 2.6));
      t.tempo.y -= dt * 6;
      if (liegt) continue;
      t.ort.addScaledVector(t.tempo, dt);
      t.ort.x += Math.sin(t.alter * t.wirbel) * dt * 0.7;
      t.ort.y = Math.max(0.06, t.ort.y);
      t.dreh.x += dt * t.wirbel;
      t.dreh.z += dt * t.wirbel * 0.6;
      if (t.ort.y <= 0.06) t.dreh.set(-Math.PI / 2, 0, t.dreh.z);
    }
    this.teile.forEach((t, i) => {
      this.s.setScalar(Math.min(1, (t.dauer - t.alter) / 0.3));
      this.netz.setMatrixAt(i, this.m.compose(t.ort, this.q.setFromEuler(t.dreh), this.s));
      this.netz.setColorAt(i, t.farbe);
    });
    this.netz.count = this.teile.length;
    this.netz.instanceMatrix.needsUpdate = true;
    this.netz.instanceColor!.needsUpdate = true;
  }
}
