import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { championNach } from '../../daten/champions';
import type { Punkt } from '../../regeln/geometrie';
import { faehigkeit, hat, laufTempo, lebt, machtPause, schild } from '../../regeln/kampf';
import type { Einheit, Spielstand } from '../../regeln/typen';
import { Standring, fussfleck } from '../effekte';
import { FigurAnsicht } from '../figur';
import type { Modelle } from '../modelle';
import { type Seite, TEAMFARBEN } from './farben';

const stern = new THREE.OctahedronGeometry(0.13);
/** Fragezeichen für alle, die gerade kein Wort verstehen. */
const fragezeichen = (() => {
  const bogen = new THREE.CatmullRomCurve3([[-0.13, 0.13], [-0.09, 0.24], [0.03, 0.28], [0.13, 0.2], [0.1, 0.08], [0.01, 0], [0, -0.09]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return mergeGeometries([new THREE.TubeGeometry(bogen, 18, 0.042, 7), new THREE.SphereGeometry(0.055, 8, 7).translate(0, -0.21, 0)]).scale(1.25, 1.25, 1.25);
})();
const blase = new THREE.SphereGeometry(1, 24, 16);
/** Kranz aus Eiszacken um die Füße, solange eine Figur festgehalten wird. */
const eiskranz = mergeGeometries(Array.from({ length: 9 }, (_, i) => {
  const w = (i / 9) * Math.PI * 2;
  const h = 0.55 + (i % 3) * 0.22;
  return new THREE.ConeGeometry(0.15, h, 5).translate(0, h / 2, 0).rotateZ(-0.35).rotateY(-w).translate(Math.cos(w) * 0.62, 0, Math.sin(w) * 0.62);
}));
const eisstoff = new THREE.MeshLambertMaterial({ color: 0xa8e6ff, emissive: 0x2a7aa8, flatShading: true });

/** Eine Figur im Kampf mit allem, was an ihr hängt: Ring, Schatten, Schildblase, Sterne. */
export class Darsteller {
  readonly ansicht: FigurAnsicht;
  /** Gezeichneter Ort zwischen zwei Takten. */
  readonly ort = new THREE.Vector3();
  readonly fleck = fussfleck();
  sichtbar = true;
  laeuft = false;
  vorher: Punkt = { x: 0, z: 0 };
  schrittUhr = 0;
  private angriffe = 0;
  private hoehe = 0;
  private zeit = 0;
  private schildMenge = 0;
  private readonly ring: Standring;
  private readonly sterne = new THREE.Group();
  private readonly gelb = new THREE.MeshBasicMaterial({ color: 0xffe25a });
  private readonly blasenstoff = new THREE.ShaderMaterial({
    uniforms: { uFarbe: { value: new THREE.Color() }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec3 vN, vB; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vB = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vB; uniform vec3 uFarbe; uniform float uAlpha;
      void main() { float f = pow(1. - abs(dot(normalize(vN), normalize(vB))), 1.9); gl_FragColor = vec4(uFarbe, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= (f * .8 + .07) * uAlpha;
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  private readonly eis = new THREE.Mesh(eiskranz, eisstoff);
  private readonly huelle = new THREE.Mesh(blase, this.blasenstoff);

  constructor(modelle: Modelle, readonly id: number, champion: string, readonly seite: Seite) {
    this.ansicht = new FigurAnsicht(modelle, championNach(champion));
    this.ring = new Standring(new THREE.Color(TEAMFARBEN[seite]));
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(stern, this.gelb);
      s.position.set(Math.cos((i * Math.PI) / 2) * 0.55, 0, Math.sin((i * Math.PI) / 2) * 0.55);
      this.sterne.add(s);
    }
    this.sterne.position.y = 2.65;
    this.sterne.visible = false;
    this.huelle.scale.set(1.05, 1.35, 1.05);
    this.huelle.position.y = 1.15;
    this.huelle.renderOrder = 5;
    this.huelle.visible = false;
    this.ansicht.wurzel.add(this.ring.netz, this.fleck, this.sterne, this.huelle, this.eis);
    this.eis.scale.setScalar(0.01);
  }

  merken(e: Einheit): void {
    this.vorher = { x: e.x, z: e.z };
  }

  /** Nächste Angriffsbewegung im Wechsel. */
  angreifen(e: Einheit, dauer: number): void {
    const b = championNach(e.champion).kampf.angriffsbewegungen;
    this.ansicht.ausholen(b[this.angriffe++ % b.length], dauer);
  }

  aktualisieren(dt: number, e: Einheit, anteil: number, stand: Spielstand): void {
    const { takt } = stand;
    // Vor und nach dem Kampf stehen alle still
    const kaempft = stand.kampf.phase === 'laeuft';
    this.zeit += dt;
    this.ort.set(this.vorher.x + (e.x - this.vorher.x) * anteil, 0, this.vorher.z + (e.z - this.vorher.z) * anteil);
    const v = e.verschiebung;
    let ziel = 0;
    if (v) {
      const t = THREE.MathUtils.clamp((takt - v.beginn + anteil) / Math.max(1, v.ende - v.beginn), 0, 1);
      const b = v.eigen ? faehigkeit(e, v.taste!).bausteine[v.nr] : null;
      ziel = 4 * t * (1 - t) * (b?.art === 'sprung' && b.landung ? 2.9 : 0.35);
    }
    this.hoehe = v ? ziel : Math.max(0, this.hoehe - dt * 12);
    this.ansicht.wurzel.position.set(this.ort.x, this.hoehe, this.ort.z);
    this.ansicht.wurzel.visible = this.sichtbar;
    for (const m of [this.ring.netz, this.fleck]) m.position.y = 0.033 - this.hoehe;
    this.ring.netz.visible = lebt(e);
    const betaeubt = hat(e, 'betaeubt');
    this.laeuft = kaempft && lebt(e) && e.weg.length > 0 && !e.handlung && !v && laufTempo(e) > 0;
    this.ansicht.aktualisieren(dt, e.blickX, e.blickZ, {
      laeuft: this.laeuft, tempo: laufTempo(e), imBusch: !!e.busch, gefallen: !lebt(e), betaeubt,
      wirbelt: hat(e, 'unaufhaltsam') && !v, verlangsamt: hat(e, 'verlangsamt'),
      pause: kaempft && machtPause(stand, e), faehrt: e.spur !== null, siegt: stand.kampf.phase === 'vorbei' && stand.kampf.sieger === e.team,
    });
    this.sterne.visible = betaeubt && lebt(e);
    if (betaeubt) {
      const von = stand.einheiten.find((u) => u.id === e.zustaende.find((z) => z.art === 'betaeubt')!.von)!;
      const form = championNach(von.champion).betaeubungszeichen === 'fragezeichen' ? fragezeichen : stern;
      this.gelb.color.set(form === stern ? 0xffe25a : 0xffffff);
      for (const s of this.sterne.children as THREE.Mesh[]) {
        s.geometry = form;
        // Fragezeichen drehen sich mit, damit sie immer lesbar nach vorn zeigen
        s.rotation.y = form === stern ? 0 : -this.sterne.rotation.y - this.ansicht.wurzel.rotation.y;
      }
    }
    this.sterne.rotation.y = this.zeit * (betaeubt ? 4 : 5);
    // Die Zacken schießen schnell aus dem Boden und schrumpfen langsam weg
    const fest = hat(e, 'verwurzelt');
    const gross = this.eis.scale.y + ((fest ? 1 : 0) - this.eis.scale.y) * (1 - Math.exp(-dt * (fest ? 22 : 7)));
    this.eis.scale.setScalar(Math.max(0.01, gross));
    this.eis.visible = gross > 0.03;
    const abwehr = hat(e, 'abwehr');
    const soll = schild(e) > 0 ? 1 : abwehr ? 0.8 : 0;
    this.schildMenge += (soll - this.schildMenge) * (1 - Math.exp(-dt * 12));
    this.huelle.visible = this.schildMenge > 0.02;
    this.blasenstoff.uniforms.uAlpha.value = this.schildMenge * (0.85 + Math.sin(this.zeit * 6) * 0.12);
    this.blasenstoff.uniforms.uFarbe.value.set(schild(e) > 0 ? 0xbfe4ff : 0xffc860);
  }

  entsorgen(): void {
    this.blasenstoff.dispose();
    this.gelb.dispose();
    this.ansicht.entsorgen();
  }
}
