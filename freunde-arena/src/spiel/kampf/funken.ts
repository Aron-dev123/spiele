import * as THREE from 'three';
import { lichtfleck } from '../welt/stimmung';
import { blickfeld } from './blickfeld';

const ANZAHL = 520;

export interface Funkenart {
  farbe: number;
  /** 1 leuchtet, 0 deckt wie Staub oder Stein. */
  leuchten?: number;
  tempo?: number;
  /** Zusätzliches Tempo nach oben. */
  hoch?: number;
  schwere?: number;
  groesse?: number;
  dauer?: number;
  /** Zufälliger Abstand vom Ursprung. */
  streuung?: number;
  /** Zusätzliches Tempo in eine Richtung. */
  wind?: { x: number; z: number };
  /** Ein Strich zieht sich in Flugrichtung in die Länge, ein Stern blitzt an Ort und Stelle auf. Sonst sind es weiche Punkte. */
  form?: 'strich' | 'stern';
}

/** Alle Funken, Flammen und Staubkörner in einem einzigen Zeichenaufruf. */
export class Funken {
  readonly netz: THREE.Mesh;
  private readonly teile = Array.from({ length: ANZAHL }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, schwere: 0, groesse: 0, alter: 1, dauer: 1, leuchten: 1, form: 0, drehung: 0, farbe: new THREE.Color(),
  }));
  private readonly ort = new THREE.InstancedBufferAttribute(new Float32Array(ANZAHL * 4), 4);
  private readonly farbe = new THREE.InstancedBufferAttribute(new Float32Array(ANZAHL * 4), 4);
  private readonly sicht = new THREE.InstancedBufferAttribute(new Float32Array(ANZAHL), 1);
  /** Flugrichtung und Form: 0 Punkt, über 0 Strich, unter 0 Stern. Beim Stern steht vorn der Drehwinkel. */
  private readonly zug = new THREE.InstancedBufferAttribute(new Float32Array(ANZAHL * 4), 4);
  private naechstes = 0;

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    const ebene = new THREE.PlaneGeometry(1, 1);
    g.index = ebene.index;
    g.setAttribute('position', ebene.getAttribute('position'));
    g.setAttribute('uv', ebene.getAttribute('uv'));
    g.setAttribute('aOrt', this.ort.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aFarbe', this.farbe.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSicht', this.sicht.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aZug', this.zug.setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = ANZAHL;
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uBild: { value: lichtfleck() } },
      vertexShader: `attribute vec4 aOrt; attribute vec4 aFarbe; attribute float aSicht; attribute vec4 aZug; varying float vSicht, vStern; varying vec4 vFarbe; varying vec2 vUv;
        void main() {
          vFarbe = aFarbe; vUv = uv; vSicht = aSicht; vStern = step(aZug.w, -.5);
          // Etwas zur Kamera rücken, sonst schneidet der Boden die untere Hälfte ab
          vec4 m = viewMatrix * vec4(aOrt.xyz, 1.); vec2 p = position.xy;
          if (aZug.w > .5) {
            vec2 v = (mat3(viewMatrix) * aZug.xyz).xy; float l = length(v); v = l > .001 ? v / l : vec2(1., 0.);
            p = v * p.x * (1. + l * .5) + vec2(-v.y, v.x) * p.y * .42;
          } else if (aZug.w < -.5) p = mat2(cos(aZug.x), sin(aZug.x), -sin(aZug.x), cos(aZug.x)) * p;
          m.xy += p * aOrt.w; m.z += aOrt.w * .6;
          gl_Position = projectionMatrix * m;
        }`,
      // Vormultipliziert: aFarbe.a = 0 addiert nur Licht, 1 deckt den Hintergrund ab.
      // Erst Farbraum umrechnen, dann abblenden, sonst bekommen die Ränder helle Höfe.
      fragmentShader: `uniform sampler2D uBild; varying vec4 vFarbe; varying float vSicht, vStern; varying vec2 vUv;
        void main() {
          float a = smoothstep(.02, .75, texture2D(uBild, vUv).a);
          vec3 farbe = vFarbe.rgb;
          if (vStern > .5) {
            // Vier lange und vier kurze Zacken, in der Mitte weiß
            vec2 p = abs(vUv * 2. - 1.); vec2 q = abs(vec2(p.x + p.y, p.x - p.y)) * .85; float r = length(p);
            float zacken = max(.018 / (p.x * p.y + .012) * (1. - smoothstep(.1, 1., r)), .007 / (q.x * q.y + .012) * (1. - smoothstep(.1, .6, r)));
            a = min(1., zacken * .7 + (1. - smoothstep(0., .34, r)));
            farbe = mix(farbe, vec3(1.), (1. - smoothstep(.05, .32, r)) * .85);
          }
          a *= vSicht;
          gl_FragColor = vec4(farbe, 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, vFarbe.a * a);
        }`,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 6;
  }

  streuen(x: number, y: number, z: number, anzahl: number, art: Funkenart): void {
    if (!blickfeld.ort(x, z)) return;
    const { tempo = 3, hoch = 0, streuung = 0, groesse = 0.35, dauer = 0.5 } = art;
    const form = art.form === 'strich' ? 1 : art.form === 'stern' ? -1 : 0;
    for (let i = 0; i < anzahl; i++) {
      const t = this.teile[this.naechstes++ % ANZAHL];
      const w = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * streuung;
      const v = tempo * (0.35 + Math.random() * 0.65);
      const steigung = Math.random() * 1.1;
      Object.assign(t, {
        x: x + Math.cos(w) * r, y, z: z + Math.sin(w) * r,
        vx: Math.cos(w) * Math.cos(steigung) * v, vy: Math.sin(steigung) * v * 0.8 + hoch * (0.5 + Math.random() * 0.5),
        vz: Math.sin(w) * Math.cos(steigung) * v, schwere: art.schwere ?? 5, leuchten: art.leuchten ?? 1,
        groesse: groesse * (0.6 + Math.random() * 0.7), alter: 0, dauer: dauer * (0.7 + Math.random() * 0.6), form, drehung: Math.random() * 1.6,
      });
      if (art.wind) {
        t.vx += art.wind.x;
        t.vz += art.wind.z;
      }
      t.farbe.set(art.farbe);
    }
  }

  leeren(): void {
    for (const t of this.teile) t.alter = 1;
  }

  aktualisieren(dt: number): void {
    this.teile.forEach((t, i) => {
      if (t.alter >= 1) {
        this.ort.setW(i, 0);
        return;
      }
      t.alter = Math.min(1, t.alter + dt / t.dauer);
      t.vy -= t.schwere * dt;
      const bremse = Math.exp(-dt * 2.2);
      t.vx *= bremse;
      t.vz *= bremse;
      t.x += t.vx * dt;
      t.y = Math.max(0.04, t.y + t.vy * dt);
      t.z += t.vz * dt;
      const a = 1 - t.alter * t.alter;
      // Der Stern springt auf und fällt in sich zusammen
      const mass = t.form < 0 ? Math.min(1, 0.45 + t.alter * 4) * (1 - t.alter * 0.55) : 0.55 + 0.45 * a;
      this.ort.setXYZW(i, t.x, t.y, t.z, t.alter >= 1 ? 0 : t.groesse * mass);
      if (t.form < 0) this.zug.setXYZW(i, t.drehung + t.alter * 0.5, 0, 0, -1);
      else this.zug.setXYZW(i, t.vx, t.vy, t.vz, t.form);
      this.farbe.setXYZW(i, t.farbe.r, t.farbe.g, t.farbe.b, 1 - t.leuchten);
      this.sicht.setX(i, a);
    });
    this.ort.needsUpdate = this.farbe.needsUpdate = this.sicht.needsUpdate = this.zug.needsUpdate = true;
  }
}
