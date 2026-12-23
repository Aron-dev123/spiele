import * as THREE from 'three';
import type { KartenDaten } from '../../regeln/karte';
import { naechsteZahl, zufallAusStartwert } from '../../regeln/zufall';
import { verlauf } from '../modelle';
import { STILE } from './stile';

/** So viele Figuren können gleichzeitig Blätter zur Seite drücken. */
const FIGUREN = 4;
/** Feste Obergrenze, damit alle Karten denselben Schattierer benutzen. */
const BUESCHE = 12;

/** Ein Büschel aus gebogenen Blättern mit Farbverlauf von dunkel (unten) nach hell. */
function bueschel(): THREE.BufferGeometry {
  const lage: number[] = [];
  const hoehe: number[] = [];
  const index: number[] = [];
  const blaetter = 7;
  for (let b = 0; b < blaetter; b++) {
    const w = (b / blaetter) * Math.PI * 2 + (b % 2) * 0.4;
    const neigung = 0.32 + (b % 3) * 0.16;
    const h = 1.35 - (b % 3) * 0.24;
    const breite = 0.15;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const anfang = lage.length / 3;
    const stufen = 4;
    for (let i = 0; i <= stufen; i++) {
      const t = i / stufen;
      const weg = neigung * t * t * 1.5 + 0.06;
      const y = h * t * (1 - 0.18 * t * t);
      const halb = breite * (i === stufen ? 0 : 0.55 + 0.9 * t - 1.05 * t * t);
      lage.push(c * weg - s * halb, y, s * weg + c * halb, c * weg + s * halb, y, s * weg - c * halb);
      hoehe.push(t, t);
      if (i) {
        const a = anfang + (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lage, 3));
  g.setAttribute('aHoehe', new THREE.Float32BufferAttribute(hoehe, 1));
  // Alle Normalen zeigen nach oben: Das Gebüsch bekommt dadurch weiches, ruhiges Licht.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(lage.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  return g;
}

/** Begehbare Gebüsche. Sie wiegen sich im Wind, weichen den Figuren aus und werden durchsichtig, wenn man darin steht. */
export class Gebuesch {
  readonly netz: THREE.InstancedMesh;
  private readonly sicht: Float32Array;
  private readonly werte = {
    uZeit: { value: 0 },
    uFiguren: { value: Array.from({ length: FIGUREN }, () => new THREE.Vector3(999, 0, 999)) },
    uSicht: { value: null as unknown as Float32Array },
    uUnten: { value: new THREE.Color() }, uObenA: { value: new THREE.Color() }, uObenB: { value: new THREE.Color() },
    uSpitze: { value: new THREE.Color() }, uSpitzenmenge: { value: 0 },
  };

  constructor(private readonly karte: KartenDaten) {
    const z = zufallAusStartwert(99);
    const r = (a: number, b: number) => a + naechsteZahl(z) * (b - a);
    const lagen: { m: THREE.Matrix4; busch: number; ton: number }[] = [];
    karte.buesche.forEach((b, nr) => {
      const w = (b.grad * Math.PI) / 180;
      const reihen = 0.42;
      for (let u = -b.radiusX; u <= b.radiusX; u += reihen) {
        for (let v = -b.radiusZ; v <= b.radiusZ; v += reihen) {
          const a = u + r(-0.14, 0.14);
          const c = v + r(-0.14, 0.14);
          const rand = (a / b.radiusX) ** 2 + (c / b.radiusZ) ** 2;
          if (rand > 0.92) continue;
          const g = r(0.85, 1.15) * (1.06 - rand * 0.3);
          lagen.push({
            busch: nr, ton: r(0, 1),
            m: new THREE.Matrix4().compose(
              new THREE.Vector3(b.x + a * Math.cos(w) + c * Math.sin(w), 0, b.z - a * Math.sin(w) + c * Math.cos(w)),
              new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r(0, 6.28)),
              new THREE.Vector3(g, g * r(0.9, 1.1), g),
            ),
          });
        }
      }
    });
    if (karte.buesche.length > BUESCHE) throw new Error(`„${karte.name}“ hat mehr als ${BUESCHE} Gebüsche.`);
    this.sicht = new Float32Array(BUESCHE).fill(1);
    const { busch } = STILE[karte.stil];
    this.werte.uUnten.value.set(busch.unten);
    this.werte.uObenA.value.set(busch.oben[0]);
    this.werte.uObenB.value.set(busch.oben[1]);
    this.werte.uSpitze.value.set(busch.spitze);
    this.werte.uSpitzenmenge.value = busch.spitzenmenge;
    this.werte.uSicht.value = this.sicht;

    const geometrie = bueschel();
    geometrie.setAttribute('aBusch', new THREE.InstancedBufferAttribute(new Float32Array(lagen.map((l) => l.busch)), 1));
    geometrie.setAttribute('aTon', new THREE.InstancedBufferAttribute(new Float32Array(lagen.map((l) => l.ton)), 1));
    const material = new THREE.MeshToonMaterial({ gradientMap: verlauf, side: THREE.DoubleSide });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.werte);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aHoehe; attribute float aBusch; attribute float aTon;
          uniform float uZeit; uniform vec3 uFiguren[${FIGUREN}]; uniform float uSicht[${BUESCHE}];
          varying float vHoehe; varying float vTon; varying float vSicht;`)
        .replace('#include <project_vertex>', `
          vHoehe = aHoehe; vTon = aTon; vSicht = uSicht[int(aBusch + .5)];
          vec4 ort = instanceMatrix * vec4(transformed, 1.0);
          vec2 fuss = instanceMatrix[3].xz;
          float biegen = aHoehe * aHoehe;
          ort.x += (sin(uZeit * 1.5 + fuss.x * .7 + fuss.y * .5) * .07 + sin(uZeit * 3.1 + aTon * 9.) * .025) * biegen;
          for (int i = 0; i < ${FIGUREN}; i++) {
            vec2 weg = fuss - uFiguren[i].xz; float nah = 1. - smoothstep(.2, 1.15, length(weg));
            ort.xz += normalize(weg + 1e-4) * nah * .55 * biegen; ort.y *= 1. - nah * .3;
          }
          vec4 mvPosition = modelViewMatrix * ort;
          gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * ort;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHoehe; varying float vTon; varying float vSicht; uniform vec3 uUnten, uObenA, uObenB, uSpitze; uniform float uSpitzenmenge;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <map_fragment>', `
          // Raster statt echter Transparenz: schnell und ohne Sortierfehler
          vec2 px = mod(gl_FragCoord.xy, 4.); float muster = mod(px.x * 2. + px.y * 5. + floor(px.x / 2.) * 3., 16.) / 16.;
          if (muster > vSicht) discard;
          diffuseColor.rgb = mix(uUnten, mix(uObenA, uObenB, vTon * vTon), smoothstep(0., .95, vHoehe));
          diffuseColor.rgb = mix(diffuseColor.rgb, uSpitze, smoothstep(.6, .95, vHoehe) * uSpitzenmenge * smoothstep(.1, .5, vTon));`);
    };
    this.netz = new THREE.InstancedMesh(geometrie, material, lagen.length);
    lagen.forEach((l, i) => this.netz.setMatrixAt(i, l.m));
    this.netz.receiveShadow = true;
    this.netz.frustumCulled = false;
  }

  entsorgen(): void {
    this.netz.geometry.dispose();
    (this.netz.material as THREE.Material).dispose();
    this.netz.dispose();
  }

  /** `figuren` nur mit sichtbaren Figuren füllen: Bewegte Blätter würden einen versteckten Gegner verraten. */
  aktualisieren(zeit: number, dt: number, figuren: readonly THREE.Vector3[], offen: ReadonlySet<string | null>): void {
    this.werte.uZeit.value = zeit;
    this.werte.uFiguren.value.forEach((v, i) => (figuren[i] ? v.copy(figuren[i]) : v.set(999, 0, 999)));
    this.karte.buesche.forEach((b, i) => {
      const ziel = offen.has(b.id) ? 0.45 : 1;
      this.sicht[i] += (ziel - this.sicht[i]) * (1 - Math.exp(-dt * 10));
    });
  }
}
