import * as THREE from 'three';
import type { Punkt } from '../regeln/geometrie';
import { lichtfleck } from './welt/stimmung';
import { blickfeld } from './kampf/blickfeld';

// Einmal für alle: Figuren kommen und gehen in jeder Runde, eigene Formen blieben auf der Grafikkarte liegen
const bodenebene = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const fleckebene = new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2);

/** Rückmeldung auf einen Klick: vier Pfeile laufen zusammen, bei Angriffsbewegung ein Kreuz. */
export class Klickmarken {
  readonly gruppe = new THREE.Group();
  private readonly marken: { netz: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; alter: number }[] = [];
  private naechste = 0;

  constructor() {
    for (let i = 0; i < 5; i++) {
      const netz = new THREE.Mesh(bodenebene, new THREE.ShaderMaterial({
        uniforms: { uT: { value: 1 }, uAngriff: { value: 0 } },
        vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vP; uniform float uT; uniform float uAngriff;
          float band(float d, float b) { return 1. - smoothstep(b * .55, b, abs(d)); }
          void main() {
            float zu = 1. - pow(1. - uT, 3.), aus = 1. - smoothstep(.55, 1., uT);
            float r = length(vP), a;
            vec2 q = abs(vP.x) > abs(vP.y) ? vec2(abs(vP.x), vP.y) : vec2(abs(vP.y), vP.x);
            if (uAngriff > .5) {
              float ring = band(r - mix(.85, .5, zu), .07);
              float kreuz = band(q.y, .05) * step(mix(.62, .22, zu), q.x) * step(q.x, mix(.98, .72, zu));
              a = max(ring, kreuz);
            } else {
              float spitze = mix(.62, .16, zu);
              float pfeil = band(q.x - spitze - abs(q.y) * .95 - .06, .085) * step(abs(q.y), .24);
              a = max(pfeil, band(r - mix(.2, .95, zu), .035) * (1. - zu) * .8);
              a = max(a, (1. - smoothstep(.02, .09, r)));
            }
            vec3 c = mix(vec3(.62, 1., .78), vec3(1., .42, .3), uAngriff);
            gl_FragColor = vec4(c, a * aus);
          }`,
        transparent: true, depthWrite: false,
      }));
      netz.visible = false;
      netz.renderOrder = 3;
      this.marken.push({ netz, alter: 1 });
      this.gruppe.add(netz);
    }
  }

  zeigen(p: Punkt, angriff: boolean): void {
    const m = this.marken[this.naechste++ % this.marken.length];
    m.alter = 0;
    m.netz.position.set(p.x, 0.05, p.z);
    m.netz.scale.setScalar(angriff ? 1.7 : 1.5);
    m.netz.material.uniforms.uAngriff.value = angriff ? 1 : 0;
    m.netz.visible = true;
  }

  aktualisieren(dt: number): void {
    for (const m of this.marken) {
      if (!m.netz.visible) continue;
      m.alter += dt / 0.5;
      m.netz.material.uniforms.uT.value = Math.min(1, m.alter);
      if (m.alter >= 1) m.netz.visible = false;
    }
  }
}

/** Deckkraft der Flecken: Neben echten Schatten reicht ein Hauch, damit die Figur auf dem Boden steht. */
export const FLECK = { ohneSchatten: 0.9, mitSchatten: 0.6 };

/** Weicher dunkler Fleck unter einer Figur. */
export function fussfleck(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(
    fleckebene,
    new THREE.MeshBasicMaterial({ map: lichtfleck(), color: 0x000000, transparent: true, opacity: FLECK.ohneSchatten, depthWrite: false }),
  );
  m.position.y = 0.03;
  return m;
}

/** Ring unter einer Figur. Die Farbe zeigt, zu wem sie gehört. */
export class Standring {
  readonly netz: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(farbe: THREE.Color) {
    this.netz = new THREE.Mesh(bodenebene, new THREE.ShaderMaterial({
      uniforms: { uFarbe: { value: farbe } },
      vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uFarbe;
        void main() {
          float r = length(vP), ring = 1. - smoothstep(.04, .075, abs(r - .86));
          float fuellung = smoothstep(.2, .86, r) * step(r, .86) * .22;
          // Kleine Spitze zeigt die Blickrichtung
          float spitze = step(abs(vP.x), (1. - (-vP.y)) * 1.1) * step(.88, -vP.y) * step(-vP.y, 1.);
          float a = max(max(ring * .9, fuellung), spitze);
          gl_FragColor = vec4(mix(uFarbe, vec3(1.), .06), a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }));
    this.netz.scale.setScalar(1.75);
    this.netz.position.y = 0.035;
    this.netz.renderOrder = 2;
  }
}

/** Vier Klammern um den Gegner, den du gerade angreifst. */
export class Zielklammern {
  readonly netz = new THREE.Mesh(bodenebene, new THREE.ShaderMaterial({
    uniforms: { uZeit: { value: 0 }, uAuf: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uZeit, uAuf;
      void main() {
        float w = atan(vP.y, vP.x) + uZeit * .9, r = length(vP), stelle = mix(1.05, .84, uAuf);
        float bogen = smoothstep(.3, .42, abs(sin(w * 2.)));
        float a = (1. - smoothstep(.028, .05, abs(r - stelle * .95))) * bogen;
        float innen = (1. - smoothstep(.02, .035, abs(r - stelle * .95 + .09))) * smoothstep(.93, .97, abs(sin(w * 2.)));
        gl_FragColor = vec4(1., .5, .34, max(a, innen) * uAuf * .95);
      }`,
    transparent: true, depthWrite: false,
  }));
  private wer: number | null = null;

  constructor() {
    this.netz.scale.setScalar(2.5);
    this.netz.renderOrder = 2;
    this.netz.visible = false;
  }

  /** `ziel` ist null, solange du niemanden angreifst. */
  aktualisieren(dt: number, ziel: { id: number; ort: Punkt; groesse: number } | null): void {
    const u = this.netz.material.uniforms;
    u.uZeit.value += dt;
    if (ziel && ziel.id !== this.wer) u.uAuf.value = 0;
    this.wer = ziel?.id ?? null;
    u.uAuf.value += ((ziel ? 1 : 0) - u.uAuf.value) * (1 - Math.exp(-dt * 16));
    this.netz.visible = u.uAuf.value > 0.03;
    if (!ziel) return;
    this.netz.position.set(ziel.ort.x, 0.04, ziel.ort.z);
    this.netz.scale.setScalar(2.5 * ziel.groesse);
  }
}

/** Kleine Staubwolken beim Loslaufen, bei Kehrtwenden und unter den Füßen. */
export class Staub {
  readonly netz: THREE.InstancedMesh;
  private readonly wolken = Array.from({ length: 36 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, alter: 1, dauer: 1, mass: 1 }));
  private readonly alpha = new THREE.InstancedBufferAttribute(new Float32Array(36), 1);
  private naechste = 0;
  private readonly m = new THREE.Matrix4();

  constructor() {
    const g = new THREE.PlaneGeometry(1, 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAlpha', this.alpha);
    this.netz = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uBild: { value: lichtfleck() } },
      vertexShader: `attribute float aAlpha; varying float vA; varying vec2 vUv;
        void main() { vA = aAlpha; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D uBild; varying float vA; varying vec2 vUv;
        void main() { gl_FragColor = vec4(.78, .72, .58, smoothstep(.05, .6, texture2D(uBild, vUv).a) * vA); }`,
      transparent: true, depthWrite: false,
    }), 36);
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 4;
  }

  /** `richtung` ist die Laufrichtung: Der Staub fliegt nach hinten. */
  aufwirbeln(p: Punkt, richtung: Punkt, anzahl: number, kraft: number): void {
    if (!blickfeld.ort(p.x, p.z)) return;
    for (let i = 0; i < anzahl; i++) {
      const w = this.wolken[this.naechste++ % this.wolken.length];
      const streu = () => (Math.random() - 0.5) * 1.4 * kraft;
      Object.assign(w, {
        x: p.x - richtung.x * 0.3 + streu() * 0.25, y: 0.1, z: p.z - richtung.z * 0.3 + streu() * 0.25,
        vx: -richtung.x * 1.3 * kraft + streu(), vz: -richtung.z * 1.3 * kraft + streu(),
        alter: 0, dauer: 0.4 + Math.random() * 0.25, mass: 0.32 + Math.random() * 0.3 * kraft,
      });
    }
  }

  aktualisieren(dt: number, kamera: THREE.Camera): void {
    this.wolken.forEach((w, i) => {
      w.alter = Math.min(1, w.alter + dt / w.dauer);
      const bremse = Math.exp(-dt * 5);
      w.vx *= bremse;
      w.vz *= bremse;
      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.y += dt * 0.5;
      const s = w.alter >= 1 ? 0 : w.mass * (0.6 + w.alter);
      this.m.makeRotationFromQuaternion(kamera.quaternion).scale(new THREE.Vector3(s, s, s)).setPosition(w.x, w.y, w.z);
      this.netz.setMatrixAt(i, this.m);
      this.alpha.setX(i, (1 - w.alter) * 0.5);
    });
    this.netz.instanceMatrix.needsUpdate = true;
    this.alpha.needsUpdate = true;
  }
}

/** Zeigt den geplanten Weg als Linie (Einstellung „Laufweg anzeigen“). */
export class Weglinie {
  readonly linie = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3)),
    new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.8, depthTest: false }),
  );

  constructor() {
    this.linie.frustumCulled = false;
    this.linie.renderOrder = 5;
  }

  zeichnen(von: THREE.Vector3, weg: readonly Punkt[]): void {
    const a = this.linie.geometry.getAttribute('position') as THREE.BufferAttribute;
    const n = Math.min(63, weg.length);
    a.setXYZ(0, von.x, 0.08, von.z);
    for (let i = 0; i < n; i++) a.setXYZ(i + 1, weg[i].x, 0.08, weg[i].z);
    a.needsUpdate = true;
    this.linie.geometry.setDrawRange(0, n ? n + 1 : 0);
  }
}
