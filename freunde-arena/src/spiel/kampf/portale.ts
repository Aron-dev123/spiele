import * as THREE from 'three';
import { PORTAL } from '../../daten/pflanzen';
import type { Punkt } from '../../regeln/geometrie';
import { VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';

/** Türkis kommt sonst weder bei Teams noch beim Ring vor. */
export const PORTALFARBE = 0x3cf0d8;
const scheibe = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const saeule = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0);
const VERTEX = 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/** Zwei Strudel am Boden. Der eigene Zustand bestimmt, wie hell sie leuchten: Nach einem Flug füllen sie sich erst wieder. */
export class Portalbilder {
  readonly gruppe = new THREE.Group();
  private readonly u = { uZeit: { value: 0 }, uBereit: { value: 1 }, uFarbe: { value: new THREE.Color(PORTALFARBE) } };
  private readonly strudel = new THREE.ShaderMaterial({
    uniforms: { ...this.u, uHell: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: `varying vec2 vP; uniform float uZeit, uBereit, uHell; uniform vec3 uFarbe;
      void main() {
        float r = length(vP), w = atan(vP.x, -vP.y);
        if (r > 1.) discard;
        float arm = .5 + .5 * sin(w * 4. + log(r + .06) * 7. + uZeit * mix(.5, 2.6, step(1., uBereit)));
        float fein = .5 + .5 * sin(w * 9. + log(r + .06) * 12. + uZeit * 3.4);
        // Solange die Pause läuft, füllt sich der Kreis wie eine Uhr
        float voll = step(1., uBereit) + (1. - step(1., uBereit)) * mix(.16, .5, step((w + 3.14159) / 6.28318, uBereit));
        vec3 c = mix(vec3(.01, .07, .1), uFarbe * .75, smoothstep(.35, 1., arm) * voll);
        c = mix(c, vec3(.9, 1., .98), smoothstep(.75, 1., arm * .7 + fein * .35) * voll * .85);
        c += uFarbe * (1. - smoothstep(0., .3, r)) * voll * .9 + uFarbe * smoothstep(.86, .97, r) * voll * .8 + uHell * .3;
        gl_FragColor = vec4(c, smoothstep(1., .96, r));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  private readonly licht = new THREE.ShaderMaterial({
    uniforms: this.u,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uZeit, uBereit; uniform vec3 uFarbe;
      void main() {
        float h = 1. - vUv.y, zug = .6 + .4 * sin(vUv.x * 44. + uZeit * 1.6) * sin(vUv.y * 5. - uZeit * 3.);
        gl_FragColor = vec4(uFarbe, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= h * h * zug * .42 * step(1., uBereit);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  private orte: readonly Punkt[] = [];

  aufbauen(orte: readonly Punkt[]): void {
    this.leeren();
    this.orte = orte;
    for (const p of orte) {
      const rand = new THREE.Mesh(requisit('portalrand'), requisitenstoff);
      rand.castShadow = rand.receiveShadow = true;
      rand.renderOrder = VOR_FIGUREN;
      const boden = new THREE.Mesh(scheibe, this.strudel);
      boden.scale.set(PORTAL.radius * 2, 1, PORTAL.radius * 2);
      boden.position.y = 0.05;
      boden.renderOrder = 1.5;
      const schein = new THREE.Mesh(saeule, this.licht);
      schein.scale.set(PORTAL.radius * 0.93, 1.9, PORTAL.radius * 0.93);
      schein.position.y = 0.06;
      schein.renderOrder = 5;
      const g = new THREE.Group();
      g.add(rand, boden, schein);
      g.position.set(p.x, 0, p.z);
      this.gruppe.add(g);
    }
  }

  leeren(): void {
    this.gruppe.clear();
    this.orte = [];
  }

  /** Nummer des Portals unter diesem Bodenpunkt, sonst null. */
  bei(p: Punkt): number | null {
    const i = this.orte.findIndex((o) => Math.hypot(o.x - p.x, o.z - p.z) <= PORTAL.radius + 0.35);
    return i < 0 ? null : i;
  }

  /** `bereit`: 1, wenn die eigene Figur hindurch darf, sonst der Anteil der Pause, der schon um ist. */
  aktualisieren(zeit: number, bereit: number, unterMaus: boolean): void {
    this.u.uZeit.value = zeit;
    this.u.uBereit.value = bereit;
    this.strudel.uniforms.uHell.value = unterMaus ? 1 : 0;
  }
}
