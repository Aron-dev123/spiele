import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { FLIPCHARTNEIGUNG, VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';

const STUEHLE = 11;
/** Hinten bleibt eine Lücke für das Flipchart. */
const LUECKE = 0.42;
const HOECHSTENS = STUEHLE * 4;
/** Farben der Klebezettel, die beim Moderieren herumfliegen. */
export const ZETTEL = [0xffe14a, 0xff8ac0, 0x7ae0e8, 0xa8ec6a];

/** Papierbogen des Flipcharts. Alle Workshops teilen sich ihn. */
let bogen: THREE.MeshLambertMaterial | null = null;
function flipchartbogen(): THREE.MeshLambertMaterial {
  if (bogen) return bogen;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffdf6';
  g.fillRect(0, 0, 512, 640);
  g.fillStyle = '#d8dce6';
  for (let y = 40; y < 640; y += 40) for (let x = 32; x < 512; x += 40) g.fillRect(x, y, 3, 3);
  g.textAlign = 'center';
  g.fillStyle = '#c8281e';
  g.font = `800 96px 'Alegreya Sans', sans-serif`;
  g.fillText('Workshop', 256, 112, 470);
  g.fillRect(40, 134, 432, 9);
  g.textAlign = 'left';
  g.font = `800 56px 'Alegreya Sans', sans-serif`;
  ['Vorstellung', 'Erwartungen', 'Pause', 'Noch mal alles'].forEach((text, i) => {
    const y = 226 + i * 88;
    g.fillStyle = ['#1f5fae', '#1f8a4c', '#e08a12', '#6a3a9c'][i];
    g.beginPath();
    g.arc(58, y - 18, 13, 0, 7);
    g.fill();
    g.fillStyle = '#26222e';
    g.fillText(text, 92, y, 390);
  });
  // Bei „Pause“ hat jemand durchgestrichen
  g.strokeStyle = '#c8281e';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(84, 392);
  g.lineTo(262, 376);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  bogen = new THREE.MeshLambertMaterial({ map: t, emissive: 0x3a3834 });
  return bogen;
}

const flaeche = new THREE.PlaneGeometry(1.24, 1.55);
const teppich = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

interface Tafel { wurzel: THREE.Group; teppich: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

/** Julians Pflichtworkshop: Stühle fallen reihum in den Kreis, hinten steht das Flipchart. */
export class Stuhlkreis {
  readonly gruppe = new THREE.Group();
  private readonly stuehle = new THREE.InstancedMesh(requisit('stuhl'), requisitenstoff, HOECHSTENS);
  private readonly tafeln = new Map<number, Tafel>();
  private readonly gesehen = new Set<number>();
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();
  private anzahl = 0;

  constructor() {
    this.stuehle.count = 0;
    this.stuehle.frustumCulled = false;
    this.stuehle.castShadow = true;
    this.stuehle.renderOrder = VOR_FIGUREN;
    this.gruppe.add(this.stuehle);
  }

  private aufstellen(): Tafel {
    const wurzel = new THREE.Group();
    const gestell = new THREE.Mesh(requisit('flipchart'), requisitenstoff);
    const papier = new THREE.Mesh(flaeche, flipchartbogen());
    papier.position.set(0, 1.5 + Math.sin(FLIPCHARTNEIGUNG) * 0.04, Math.cos(FLIPCHARTNEIGUNG) * 0.04);
    papier.rotation.x = -FLIPCHARTNEIGUNG;
    for (const n of [gestell, papier]) {
      n.renderOrder = VOR_FIGUREN;
      n.castShadow = true;
      wurzel.add(n);
    }
    const boden = new THREE.Mesh(teppich, new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 } },
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uAlpha;
        void main() {
          float r = length(vP), w = atan(vP.y, vP.x);
          float fransen = step(.94, r) * step(.5, fract(w * 24.));
          if (r > 1. || (r > .94 && fransen < .5)) discard;
          float faden = .94 + .06 * sin(vP.x * 210.) * sin(vP.y * 210.);
          vec3 f = mix(vec3(.42, .4, .44), vec3(.86, .82, .7), step(.94, r));
          f = mix(f, vec3(.9, .76, .42), step(.8, r) * step(r, .84) + step(.3, r) * step(r, .33));
          f = mix(f, vec3(.33, .31, .36), step(r, .3));
          gl_FragColor = vec4(f * faden, 1.);
          #include <colorspace_fragment>
          gl_FragColor.a = uAlpha * .82;
        }`,
    }));
    boden.renderOrder = 1;
    this.gruppe.add(wurzel, boden);
    return { wurzel, teppich: boden };
  }

  beginnen(): void {
    this.gesehen.clear();
    this.anzahl = 0;
  }

  /** `alter` und `rest` in Sekunden. */
  zeigen(id: number, ort: Punkt, radius: number, alter: number, rest: number): void {
    let t = this.tafeln.get(id);
    if (!t) this.tafeln.set(id, (t = this.aufstellen()));
    this.gesehen.add(id);
    const weg = Math.min(1, Math.max(0, rest + 0.2) / 0.25);
    t.teppich.position.set(ort.x, 0.034, ort.z);
    t.teppich.scale.setScalar(radius * 0.72 * (1 - (1 - Math.min(1, alter / 0.3)) ** 3));
    t.teppich.material.uniforms.uAlpha.value = weg;
    const auf = Math.min(1, alter / 0.3);
    t.wurzel.position.set(ort.x, 0.02, ort.z - radius * 0.86);
    t.wurzel.scale.setScalar(Math.max(0.01, 1.14 * weg * (1 - (1 - auf) ** 3 * Math.cos(auf * 7))));
    for (let i = 0; i < STUEHLE && this.anzahl < HOECHSTENS; i++) {
      // Reihum im Uhrzeigersinn, vorn ist +z
      const w = Math.PI + LUECKE + (i / (STUEHLE - 1)) * (Math.PI * 2 - LUECKE * 2);
      const seit = alter - 0.05 - i * 0.032;
      if (seit <= 0) continue;
      const fall = Math.min(1, seit / 0.2);
      const hoch = seit < 0.2 ? (1 - fall * fall) * 2.4 : Math.max(0, Math.sin(Math.min(1, (seit - 0.2) / 0.14) * Math.PI)) * 0.16;
      const g = Math.max(0.01, 1.12 * weg * Math.min(1, seit / 0.08));
      this.m.makeRotationY(w + Math.PI + Math.sin(i * 5.3 + id) * 0.16).scale(this.s.setScalar(g))
        .setPosition(ort.x + Math.sin(w) * radius * 0.86, 0.02 + hoch, ort.z + Math.cos(w) * radius * 0.86);
      this.stuehle.setMatrixAt(this.anzahl++, this.m);
    }
  }

  beenden(): void {
    this.stuehle.count = this.anzahl;
    this.stuehle.instanceMatrix.needsUpdate = true;
    for (const [id, t] of this.tafeln) {
      if (this.gesehen.has(id)) continue;
      t.wurzel.removeFromParent();
      t.teppich.removeFromParent();
      t.teppich.material.dispose();
      this.tafeln.delete(id);
    }
  }
}
