import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';

const GOLD = new THREE.Color(0xffa812);
const DAUER = 0.55;
const ebene = new THREE.PlaneGeometry(1, 1);
const boden = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** Heller Kern, goldener Rand. Deckt zum großen Teil, sonst würde aus dem Gold auf Eis oder Sand ein blasses Weiß. */
const stoff = (form: string) => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uFarbe: { value: GOLD }, uSaat: { value: 0 }, uLang: { value: 1 } },
  vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vP; uniform float uT, uSaat, uLang; uniform vec3 uFarbe;
    float zufall(float n) { return fract(sin(n * 91.7 + uSaat * 17.3) * 43758.5); }
    /** Gezackte Linie aus kurzen geraden Stücken. */
    float zacke(float y, float n) { float i = floor(y * n), f = fract(y * n); return mix(zufall(i), zufall(i + 1.), f) - .5; }
    void main() {
      float aus = 1. - smoothstep(.25, 1., uT), a = 0., kern = 0.;
      ${form}
      a = clamp(a, 0., 1.);
      gl_FragColor = vec4(mix(uFarbe, vec3(1., .86, .4), clamp(kern, 0., 1.)), 1.);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * .88);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
const BLITZ = `
      float h = (vP.y + 1.) * .5, x = vP.x - zacke(h, 7.) * .75 * smoothstep(0., .12, h) * smoothstep(1., .8, h);
      float ast = vP.x - (h - .45) * 1.5 - zacke(h, 11.) * .5;
      kern = 1. - smoothstep(.03, .1, abs(x));
      a = (1. - smoothstep(.12, .19, abs(x)) + (1. - smoothstep(0., .6, abs(x))) * .4) * smoothstep(1., .75, h);
      a += (1. - smoothstep(.05, .13, abs(ast))) * step(.45, h) * smoothstep(.85, .5, h) * .7;
      a *= aus;`;
const STERN = `
      float r = length(vP), w = atan(vP.y, vP.x), rad = 1. - pow(1. - uT, 3.);
      float strahl = pow(abs(cos(w * 4. + uSaat)), 14.) * (1. - smoothstep(.1, .35 + rad * .6, r));
      float ring = 1. - smoothstep(0., .1, abs(r - rad * .88));
      kern = strahl * .8 + (1. - smoothstep(0., .25, r)) * (1. - uT);
      a = (strahl * 1.1 + ring + (1. - smoothstep(0., .8, r)) * .5 * (1. - uT)) * aus * step(r, 1.);`;
/** Spur von Ort zu Ort: gezackt wie der Blitz, zieht sich vom Start zum Ziel hin zusammen. */
const SPUR = `
      float l = (vP.y + 1.) * .5, y = vP.x - zacke(l, max(2., uLang * 1.6)) * 1.1 * smoothstep(0., .1, l) * smoothstep(1., .9, l);
      float da = smoothstep(uT * 1.5 - .5, uT * 1.5, l);
      kern = 1. - smoothstep(.03, .12, abs(y));
      a = (1. - smoothstep(.14, .24, abs(y)) + (1. - smoothstep(0., .8, abs(y))) * .4) * da * aus;`;

interface Auftritt { gruppe: THREE.Group; blitz: THREE.Mesh; stern: THREE.Mesh; stoffe: THREE.ShaderMaterial[]; alter: number }

/** Goldener Blitz für den Sprung auf D: einer am Start, einer am Ziel, dazwischen eine gezackte Spur. */
export class Huschlicht {
  readonly gruppe = new THREE.Group();
  private readonly auftritte: Auftritt[] = [];
  private readonly spuren: { netz: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; alter: number }[] = [];
  private naechster = 0;
  private naechsteSpur = 0;

  constructor() {
    for (let i = 0; i < 6; i++) {
      const [s1, s2] = [stoff(BLITZ), stoff(STERN)];
      const blitz = new THREE.Mesh(ebene, s1);
      blitz.scale.set(1.5, 4.6, 1);
      blitz.position.set(0, 2.05, -1.15);
      // Leicht zur Kamera gekippt, sonst sieht man ihn von oben nur als Strich
      blitz.rotation.x = -0.55;
      const stern = new THREE.Mesh(boden, s2);
      stern.position.y = 0.09;
      stern.scale.set(3.6, 1, 3.6);
      for (const m of [blitz, stern]) m.renderOrder = 5;
      const gruppe = new THREE.Group();
      gruppe.add(blitz, stern);
      gruppe.visible = false;
      this.gruppe.add(gruppe);
      this.auftritte.push({ gruppe, blitz, stern, stoffe: [s1, s2], alter: 1 });
    }
    for (let i = 0; i < 3; i++) {
      const netz = new THREE.Mesh(boden, stoff(SPUR));
      netz.renderOrder = 5;
      netz.visible = false;
      this.gruppe.add(netz);
      this.spuren.push({ netz, alter: 1 });
    }
  }

  einschlagen(ort: Punkt): void {
    const a = this.auftritte[this.naechster++ % this.auftritte.length];
    a.alter = 0;
    a.gruppe.position.set(ort.x, 0, ort.z);
    a.gruppe.visible = true;
    for (const s of a.stoffe) s.uniforms.uSaat.value = Math.random() * 6;
  }

  verbinden(von: Punkt, nach: Punkt): void {
    const lang = Math.hypot(nach.x - von.x, nach.z - von.z);
    if (lang < 0.5) return;
    const s = this.spuren[this.naechsteSpur++ % this.spuren.length];
    s.alter = 0;
    // In der Ebene zeigt die Textur nach -z, das Ziel liegt also bei -z
    s.netz.position.set((von.x + nach.x) / 2, 0.9, (von.z + nach.z) / 2);
    s.netz.rotation.y = Math.atan2(von.x - nach.x, von.z - nach.z);
    s.netz.scale.set(1.3, 1, lang);
    Object.assign(s.netz.material.uniforms.uSaat, { value: Math.random() * 6 });
    s.netz.material.uniforms.uLang.value = lang;
    s.netz.visible = true;
  }

  leeren(): void {
    for (const a of this.auftritte) a.gruppe.visible = false;
    for (const s of this.spuren) s.netz.visible = false;
  }

  aktualisieren(dt: number): void {
    for (const a of this.auftritte) {
      if (!a.gruppe.visible) continue;
      a.alter += dt / DAUER;
      for (const s of a.stoffe) s.uniforms.uT.value = Math.min(1, a.alter);
      if (a.alter >= 1) a.gruppe.visible = false;
    }
    for (const s of this.spuren) {
      if (!s.netz.visible) continue;
      s.alter += dt / 0.4;
      s.netz.material.uniforms.uT.value = Math.min(1, s.alter);
      if (s.alter >= 1) s.netz.visible = false;
    }
  }
}
