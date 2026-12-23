import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ChampionDaten } from '../daten/champions';
import { type Modelle, verlauf } from './modelle';

/** Bei diesem Tempo rutschen die Füße in der Laufanimation nicht (nachgemessen). */
const LAUFTEMPO_ANIMATION = 4.5;
const UMRISSFARBE = new THREE.Color(0x1d1424);

/**
 * Färbt die Kleidung um: Alle kräftigen Farben außer Haut, Haaren und Leder
 * bekommen den Farbton des Champions. Bei Rittern wird auch das graue Metall
 * leicht getönt. Das Ergebnis ist eine eigene Textur.
 */
function textureUmfaerben(original: THREE.Texture, farbton: number, metallToenen: boolean): THREE.CanvasTexture {
  const n = 512;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(original.image as CanvasImageSource, 0, 0, n, n);
  const bild = g.getImageData(0, 0, n, n);
  const d = bild.data;
  const h6 = farbton / 60;
  const ton = new THREE.Color().setHSL(farbton / 360, 0.75, 0.6, THREE.SRGBColorSpace).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const hellstes = Math.max(ton.r, ton.g, ton.b);
  const metall = [ton.r, ton.g, ton.b].map((k) => 0.55 + (0.45 * k) / hellstes);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const gr = d[i + 1];
    const b = d[i + 2];
    const max = Math.max(r, gr, b);
    const min = Math.min(r, gr, b);
    const spanne = max - min;
    if (max === 0) continue;
    if (spanne / max < 0.16) {
      if (metallToenen) for (let k = 0; k < 3; k++) d[i + k] *= metall[k];
      continue;
    }
    let h = max === r ? ((gr - b) / spanne + 6) % 6 : max === gr ? (b - r) / spanne + 2 : (r - gr) / spanne + 4;
    h *= 60;
    if (h >= 8 && h <= 48) continue;
    // Neue Farbe mit gleicher Helligkeit, etwas kräftiger als im Original
    const s = Math.min(max, spanne * 1.25);
    const x = s * (1 - Math.abs((h6 % 2) - 1));
    const [r2, g2, b2] = [[s, x, 0], [x, s, 0], [0, s, x], [0, x, s], [x, 0, s], [s, 0, x]][Math.floor(h6) % 6];
    d[i] = max - s + r2;
    d[i + 1] = max - s + g2;
    d[i + 2] = max - s + b2;
  }
  g.putImageData(bild, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Gemittelte Normalen je Ort, damit der Umriss an harten Kanten nicht aufreißt. */
function glatteNormalen(g: THREE.BufferGeometry): void {
  if (g.getAttribute('aGlatt')) return;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const summen = new Map<string, THREE.Vector3>();
  const schluessel = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const k = schluessel(i);
    const s = summen.get(k) ?? new THREE.Vector3();
    summen.set(k, s.add(v.fromBufferAttribute(n, i)));
  }
  const werte = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) v.copy(summen.get(schluessel(i))!).normalize().toArray(werte, i * 3);
  g.setAttribute('aGlatt', new THREE.BufferAttribute(werte, 3));
}

/** Legt dasselbe Netz mit anderem Material darüber, samt Skelett. */
function doppel(netz: THREE.Mesh, material: THREE.Material): THREE.Mesh {
  let kopie: THREE.Mesh;
  if (netz instanceof THREE.SkinnedMesh) {
    kopie = new THREE.SkinnedMesh(netz.geometry, material);
    (kopie as THREE.SkinnedMesh).bind(netz.skeleton, netz.bindMatrix);
    kopie.position.copy(netz.position);
    kopie.quaternion.copy(netz.quaternion);
    kopie.scale.copy(netz.scale);
    netz.parent!.add(kopie);
  } else {
    kopie = new THREE.Mesh(netz.geometry, material);
    netz.add(kopie);
  }
  kopie.frustumCulled = false;
  return kopie;
}

export class FigurAnsicht {
  /** Position und Blickrichtung. */
  readonly wurzel = new THREE.Group();
  readonly farbe: THREE.Color;
  private readonly koerper = new THREE.Group();
  private readonly mischer: THREE.AnimationMixer;
  private readonly aktionen = new Map<string, THREE.AnimationAction>();
  private aktiv: THREE.AnimationAction | null = null;
  private readonly material: THREE.MeshToonMaterial;
  private readonly umrissMaterial: THREE.MeshBasicMaterial;
  private readonly silhouette: THREE.MeshBasicMaterial;
  private readonly textur: THREE.Texture;
  private readonly umrissDicke = { value: 0.03 };
  private winkel = 0;
  private neigung = 0;
  private schatten = 1;

  constructor(modelle: Modelle, champion: ChampionDaten) {
    this.farbe = new THREE.Color().setHSL(champion.figur.farbton / 360, 0.72, 0.58);
    const modell = SkeletonUtils.clone(modelle.figuren[champion.figur.grundfigur].scene);
    const netze: THREE.Mesh[] = [];
    modell.traverse((o) => {
      if (o instanceof THREE.Mesh) netze.push(o);
    });
    const original = (netze[0].material as THREE.MeshStandardMaterial).map!;
    this.textur = textureUmfaerben(original, champion.figur.farbton, champion.figur.grundfigur === 'ritter');
    this.material = new THREE.MeshToonMaterial({ map: this.textur, gradientMap: verlauf });
    // Heller Rand gegen den Boden, damit die Figur auch im Schatten lesbar bleibt
    this.material.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        float rand = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        outgoingLight += rand * vec3(.34, .3, .26) * (.35 + .65 * saturate(normal.y));
        #include <opaque_fragment>`);
    };
    this.umrissMaterial = new THREE.MeshBasicMaterial({ color: UMRISSFARBE, side: THREE.BackSide });
    this.umrissMaterial.onBeforeCompile = (s) => {
      s.uniforms.uDicke = this.umrissDicke;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aGlatt; uniform float uDicke;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + aGlatt * uDicke;');
    };

    // Von Mauern verdeckte Teile erscheinen als gerasterte Fläche in der Championfarbe. Reihenfolge:
    // erst die Welt (0), dann die Silhouette (1), dann die Figur (2). So verdeckt sie sich nie selbst.
    this.silhouette = new THREE.MeshBasicMaterial({ color: this.farbe, depthFunc: THREE.GreaterDepth, depthWrite: false });
    this.silhouette.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        'if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard;\n#include <opaque_fragment>');
    };

    for (const netz of netze) {
      const istKoerper = netz instanceof THREE.SkinnedMesh;
      netz.visible = istKoerper || champion.figur.zubehoer.includes(netz.name);
      if (!netz.visible) continue;
      netz.material = this.material;
      netz.castShadow = netz.receiveShadow = true;
      netz.frustumCulled = false;
      netz.renderOrder = 2;
      glatteNormalen(netz.geometry);
      doppel(netz, this.umrissMaterial).renderOrder = 2;
      doppel(netz, this.silhouette).renderOrder = 1;
    }
    this.koerper.add(modell);
    this.wurzel.add(this.koerper);
    this.mischer = new THREE.AnimationMixer(modell);
    for (const [name, clip] of modelle.animationen) this.aktionen.set(name, this.mischer.clipAction(clip));
    this.mischer.addEventListener('finished', () => this.spielen('Idle', 0.25));
    this.spielen('Idle', 0);
  }

  spielen(name: string, blende: number, einmal = false): void {
    const a = this.aktionen.get(name);
    if (!a) throw new Error(`Animation „${name}“ ist nicht geladen.`);
    if (a === this.aktiv && !einmal) return;
    const alt = this.aktiv;
    a.reset().setLoop(einmal ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = einmal;
    a.setEffectiveWeight(1).play();
    if (alt && alt !== a) alt.crossFadeTo(a, blende, false);
    this.aktiv = a;
  }

  /** Umrissdicke in Metern; wird an die Entfernung der Kamera angepasst. */
  set umriss(dicke: number) {
    this.umrissDicke.value = dicke;
  }

  /** Dreht sofort, ohne weichen Übergang. */
  blickSetzen(x: number, z: number): void {
    this.winkel = Math.atan2(x, z);
    this.wurzel.rotation.y = this.winkel;
  }

  bewegungZeigen(laeuft: boolean, tempo: number): void {
    if (laeuft) {
      this.spielen('Running_A', 0.12);
      this.aktiv!.timeScale = tempo / LAUFTEMPO_ANIMATION;
    } else if (this.aktiv === this.aktionen.get('Running_A')) {
      this.spielen('Idle', 0.16);
    }
  }

  aktualisieren(dt: number, blickX: number, blickZ: number, laeuft: boolean, imBusch: boolean): void {
    let d = Math.atan2(blickX, blickZ) - this.winkel;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    const drehung = d * (1 - Math.exp(-dt * 18));
    this.winkel += drehung;
    this.wurzel.rotation.y = this.winkel;
    // In Kurven leicht hineinlehnen
    const ziel = laeuft && dt > 0 ? THREE.MathUtils.clamp((-drehung / dt) * 0.03, -0.22, 0.22) : 0;
    this.neigung += (ziel - this.neigung) * (1 - Math.exp(-dt * 12));
    this.koerper.rotation.z = this.neigung;
    this.schatten += ((imBusch ? 0.72 : 1) - this.schatten) * (1 - Math.exp(-dt * 10));
    this.material.color.setScalar(this.schatten);
    this.mischer.update(dt);
  }

  entsorgen(): void {
    this.mischer.stopAllAction();
    this.wurzel.removeFromParent();
    this.textur.dispose();
    this.material.dispose();
    this.silhouette.dispose();
    this.umrissMaterial.dispose();
  }
}
