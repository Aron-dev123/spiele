import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { faehigkeit, flaechenDaten, kampfdaten } from '../../regeln/kampf';
import type { Einheit, Spielstand } from '../../regeln/typen';
import { palme } from '../welt/natur';
import type { Funken } from './funken';
import { VOR_FIGUREN, requisitenstoff } from './requisiten';

/** Joels Ultimate: Küchenboden mit Qualm und die Palme, auf die er geht. */

/** Wie hoch und wie weit jemand gerade ist, der erst oben sitzt und dann springt. Sonst `null`. */
export function aufDerPalme(e: Einheit, takt: number): { sitzt: boolean; hoch: number; wuchs: number } | null {
  const v = e.verschiebung;
  if (!v?.eigen || !v.taste) return null;
  const b = faehigkeit(e, v.taste, v.verwandelt).bausteine.find((x) => x.art === 'sprung');
  if (b?.art !== 'sprung' || !b.oben) return null;
  const oben = b.oben * 60;
  const alter = takt - v.beginn;
  // Sie schießt hoch, federt nach und wiegt sich
  const wuchs = THREE.MathUtils.smoothstep(alter, 0, 13) * (1 + 0.09 * Math.sin(alter * 0.33) * Math.exp(-alter * 0.045));
  if (alter < oben) return { sitzt: true, hoch: v.hoch * wuchs, wuchs };
  // Von oben gibt es keinen Bogen mehr, nur noch einen Satz nach unten
  const t = Math.min(1, (alter - oben) / Math.max(1, v.ende - v.beginn - oben));
  return { sitzt: false, hoch: v.hoch * (1 - t * t) + Math.sin(t * Math.PI) * 0.7, wuchs: 1 };
}

const STAMM = 3.14;
/** Gleiche Bauweise wie in der Palmenoase. Der Stamm neigt sich, die Krone steht genau über dem Fuß des Sitzenden. */
let palmenform: THREE.BufferGeometry | null = null;
const form = () => (palmenform ??= palme(STAMM, 1.75, 10).translate(-0.096 * STAMM, 0, 0));

const boden = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
type Netz = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Baum { netz: THREE.Mesh; weg: number }

export class Kueche {
  readonly gruppe = new THREE.Group();
  private readonly boeden = new Map<number, Netz>();
  private readonly baeume = new Map<number, Baum>();
  private zeit = 0;

  leeren(): void {
    for (const id of [...this.boeden.keys()]) this.bodenWeg(id);
    for (const b of this.baeume.values()) b.netz.removeFromParent();
    this.baeume.clear();
  }

  private bodenWeg(id: number): void {
    const n = this.boeden.get(id)!;
    n.removeFromParent();
    n.material.dispose();
    this.boeden.delete(id);
  }

  /** Fliesen im Schachbrettmuster, am Rand ausgefranst. */
  private neuerBoden(): Netz {
    const n = new THREE.Mesh(boden, new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 }, uRadius: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uAlpha, uRadius;
        float zufall(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main() {
          // Jede Fliese gehört ganz dazu oder gar nicht, so entsteht die gezackte Kante
          vec2 p = vP * uRadius / .7, id = floor(p), q = abs(fract(p) - .5);
          if (length((id + .5) * .7) > uRadius - .3) discard;
          float hell = mod(id.x + id.y, 2.);
          vec3 farbe = mix(vec3(.06, .2, .2), vec3(.4, .35, .27), hell) * (.86 + .2 * zufall(id));
          // Ruß und Fettspritzer
          farbe *= 1. - .4 * smoothstep(.72, .95, zufall(floor(p * 5.)) * (1.1 - .35 * length(vP)));
          farbe += .1 * (1. - smoothstep(0., .22, length(fract(p) - vec2(.3, .3))));
          farbe = mix(vec3(.16, .13, .12), farbe, 1. - smoothstep(.44, .475, max(q.x, q.y)));
          gl_FragColor = vec4(farbe, 1.);
          #include <colorspace_fragment>
          gl_FragColor.a = uAlpha * .88;
        }`,
    }));
    n.name = 'Küchenboden';
    n.renderOrder = 1;
    n.frustumCulled = false;
    this.gruppe.add(n);
    return n;
  }

  aktualisieren(stand: Spielstand, anteil: number, dt: number, funken: Funken, sichtbar: (e: Einheit) => boolean, ortVon: (id: number) => Punkt): void {
    this.zeit += dt;
    const jetzt = stand.takt + anteil;
    const da = new Set<number>();
    for (const f of stand.flaechen) {
      const d = flaechenDaten(stand, f);
      if (d.bild !== 'kuechenqualm') continue;
      da.add(f.id);
      let n = this.boeden.get(f.id);
      if (!n) this.boeden.set(f.id, (n = this.neuerBoden()));
      const [alter, rest] = [(jetzt - f.beginn) / 60, (f.naechsteWelle - jetzt) / 60 + (f.wellen - 1) * (d.abstand ?? 1)];
      const r = d.form.radius;
      n.position.set(f.x, 0.032, f.z);
      n.scale.setScalar(r * (0.25 + 0.75 * (1 - (1 - Math.min(1, alter / 0.35)) ** 3)));
      n.material.uniforms.uRadius.value = r;
      n.material.uniforms.uAlpha.value = Math.min(1, alter / 0.12, Math.max(0, rest) / 0.35);
      if (rest < 0.25) continue;
      // Der Qualm steigt überall auf und zieht nach außen
      for (let i = dt * 58 + Math.random(); i >= 1; i--) {
        const [a, w] = [Math.random() * 6.283, Math.sqrt(Math.random()) * r * Math.min(1, 0.3 + alter * 2)];
        const [sx, sz] = [Math.cos(a), Math.sin(a)];
        funken.streuen(f.x + sx * w, 0.25, f.z + sz * w, 1, { farbe: [0xb4aeb6, 0x9a949e, 0xc8c2ca][Math.floor(Math.random() * 3)], leuchten: 0, tempo: 0.3, hoch: 1.1, schwere: -0.4, groesse: 1.7, dauer: 1.3, streuung: 0.2, wind: { x: sx * 0.8, z: sz * 0.8 } });
      }
    }
    for (const id of [...this.boeden.keys()]) if (!da.has(id)) this.bodenWeg(id);

    for (const e of stand.einheiten) {
      const oben = aufDerPalme(e, jetzt);
      let b = this.baeume.get(e.id);
      if (oben && sichtbar(e)) {
        if (!b) {
          b = { netz: new THREE.Mesh(form(), requisitenstoff), weg: 0 };
          b.netz.renderOrder = VOR_FIGUREN;
          b.netz.castShadow = true;
          b.netz.name = 'Joels Palme';
          this.gruppe.add(b.netz);
          this.baeume.set(e.id, b);
        }
        const { von } = e.verschiebung!;
        b.netz.position.set(von.x, 0, von.z);
        b.weg = 0;
        // Beim Absprung schnellt die Krone zurück
        const wiegt = oben.sitzt ? Math.sin(this.zeit * 5.2) * 0.035 : Math.sin(this.zeit * 22) * 0.07;
        b.netz.rotation.set(wiegt * 0.6, von.x + von.z, wiegt);
        b.netz.scale.set(1, Math.max(0.02, oben.wuchs), 1);
      } else if (b) {
        // Danach steht sie noch kurz da und verschwindet, wie sie gekommen ist
        b.weg += dt;
        const s = 1 - THREE.MathUtils.smoothstep(b.weg, 0.28, 0.55);
        b.netz.rotation.z = Math.sin(b.weg * 24) * 0.09 * Math.exp(-b.weg * 6);
        b.netz.scale.set(0.35 + 0.65 * s, Math.max(0.02, s), 0.35 + 0.65 * s);
        if (s <= 0) {
          b.netz.removeFromParent();
          this.baeume.delete(e.id);
        }
      }
      // Solange er auf der Palme ist, kocht er: Dampf aus beiden Ohren
      if (e.zustaende.some((z) => z.art === 'stark' && z.von === e.id) && kampfdaten(e).passive.art === 'kombo' && Math.random() < dt * 15 && sichtbar(e)) {
        const o = ortVon(e.id);
        const s = Math.random() < 0.5 ? -1 : 1;
        funken.streuen(o.x + e.blickZ * s * 0.6, 1.72 + (oben?.hoch ?? 0), o.z - e.blickX * s * 0.6, 1, { farbe: 0xf4eeea, leuchten: 0, tempo: 0.25, hoch: 0.7, schwere: -0.5, groesse: 0.36, dauer: 0.5, streuung: 0.03, wind: { x: e.blickZ * s * 1.9, z: -e.blickX * s * 1.9 } });
      }
    }
  }
}
