import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ChampionDaten } from '../daten/champions';
import type { Bewegung } from '../daten/faehigkeiten';
import { type Modelle, verlauf } from './modelle';

/** Bei diesem Tempo rutschen die Füße in der Laufanimation nicht (nachgemessen). */
const LAUFTEMPO_ANIMATION = 4.5;
const UMRISSFARBE = new THREE.Color(0x1d1424);
const UMRISS_ZIEL = new THREE.Color(0xff5a3c);

/**
 * Animation je Bewegung. `kontakt` ist der gemessene Moment, in dem Waffe oder
 * Hand vorn ankommt. Bis dahin läuft die Animation so schnell, dass er genau
 * mit dem Treffer zusammenfällt. `ab` überspringt langes Ausholen.
 */
const BEWEGUNGEN: Record<Bewegung, { clip: string; ab: number; kontakt: number }> = {
  schlag: { clip: '1H_Melee_Attack_Slice_Diagonal', ab: 0, kontakt: 0.42 },
  hieb: { clip: '2H_Melee_Attack_Slice', ab: 0, kontakt: 0.4 },
  wuchthieb: { clip: '2H_Melee_Attack_Chop', ab: 0.3, kontakt: 0.83 },
  armbrust: { clip: '2H_Ranged_Shoot', ab: 0, kontakt: 0.25 },
  zauber: { clip: 'Spellcast_Shoot', ab: 0, kontakt: 0.3 },
  heben: { clip: 'Spellcast_Raise', ab: 0, kontakt: 0.3 },
  ritual: { clip: 'Spellcast_Long', ab: 0.85, kontakt: 1.5 },
  wurf: { clip: 'Throw', ab: 0.3, kontakt: 0.74 },
  stampfen: { clip: '1H_Melee_Attack_Chop', ab: 0.1, kontakt: 0.62 },
  block: { clip: 'Block', ab: 0, kontakt: 0.2 },
  rolle: { clip: 'Dodge_Forward', ab: 0, kontakt: 0.05 },
  sprung: { clip: 'Jump_Full_Short', ab: 0.1, kontakt: 0.4 },
  wirbel: { clip: '2H_Melee_Attack_Spinning', ab: 0, kontakt: 0.05 },
};

/** Was die Figur gerade macht. Daraus ergibt sich die passende Animation. */
export interface Lage {
  laeuft: boolean;
  tempo: number;
  imBusch: boolean;
  gefallen: boolean;
  wirbelt: boolean;
  betaeubt: boolean;
  verlangsamt: boolean;
}
export const RUHE: Lage = { laeuft: false, tempo: 0, imBusch: false, gefallen: false, wirbelt: false, betaeubt: false, verlangsamt: false };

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
  private readonly stand: string;
  /** Laufende einmalige Bewegung: bis `kontakt` läuft sie im Takt des Ausholens, danach normal aus. */
  private bewegung: { aktion: THREE.AnimationAction; kontakt: number } | null = null;
  private blitz = 0;
  private lagGerade = false;

  constructor(modelle: Modelle, champion: ChampionDaten) {
    this.stand = champion.kampf.angriffsbewegungen.includes('hieb') ? '2H_Melee_Idle' : 'Idle';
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
    this.mischer.addEventListener('finished', (e) => {
      if (e.action === this.bewegung?.aktion) this.bewegung = null;
      if (!this.lagGerade) this.spielen(this.stand, 0.22);
    });
    this.spielen(this.stand, 0);
  }

  spielen(name: string, blende: number, einmal = false): void {
    const a = this.aktionen.get(name);
    if (!a) throw new Error(`Animation „${name}“ ist nicht geladen.`);
    if (a === this.aktiv && !einmal) return;
    const alt = this.aktiv;
    a.reset().setLoop(einmal ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = einmal;
    a.timeScale = 1;
    a.setEffectiveWeight(1).play();
    if (alt && alt !== a) alt.crossFadeTo(a, blende, false);
    this.aktiv = a;
  }

  /** Spielt eine Bewegung so ab, dass sie nach `dauer` Sekunden genau trifft. */
  ausholen(art: Bewegung, dauer: number): void {
    const b = BEWEGUNGEN[art];
    this.spielen(b.clip, Math.min(0.08, dauer * 0.4), true);
    this.aktiv!.time = b.ab;
    this.aktiv!.timeScale = dauer > 0 ? (b.kontakt - b.ab) / dauer : 1;
    this.bewegung = { aktion: this.aktiv!, kontakt: b.kontakt };
  }

  /** Bricht eine Bewegung ab, bevor sie trifft. */
  abbrechen(): void {
    if (!this.bewegung || this.bewegung.aktion.time >= this.bewegung.kontakt) return;
    this.bewegung = null;
    this.spielen(this.stand, 0.12);
  }

  /** Kurzes Aufleuchten bei einem Treffer. */
  aufblitzen(staerke = 1): void {
    this.blitz = Math.max(this.blitz, staerke);
  }

  /** Hebt die Figur als Angriffsziel unter dem Mauszeiger hervor. */
  hervorheben(an: boolean): void {
    this.umrissMaterial.color.copy(an ? UMRISS_ZIEL : UMRISSFARBE);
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

  private animationWaehlen(l: Lage): void {
    if (l.gefallen) {
      if (!this.lagGerade) this.spielen('Death_A', 0.1, true);
      this.lagGerade = true;
      this.bewegung = null;
      return;
    }
    if (this.lagGerade) {
      this.lagGerade = false;
      this.spielen('Lie_StandUp', 0.1, true);
      this.aktiv!.time = 1;
      this.aktiv!.timeScale = 1.7;
      this.bewegung = { aktion: this.aktiv!, kontakt: 0 };
    }
    if (l.wirbelt) {
      this.bewegung = null;
      this.spielen('2H_Melee_Attack_Spinning', 0.08);
      this.aktiv!.timeScale = 1.5;
      return;
    }
    const b = this.bewegung;
    if (b) {
      if (b.aktion.time < b.kontakt) return;
      if (b.aktion.timeScale !== 1.15) b.aktion.timeScale = 1.15;
      // Nach dem Treffer darf Laufen den Rest der Bewegung sofort ablösen
      if (!l.laeuft) return;
      this.bewegung = null;
    }
    if (l.laeuft) {
      this.spielen('Running_A', 0.12);
      this.aktiv!.timeScale = l.tempo / LAUFTEMPO_ANIMATION;
    } else if (this.aktiv === this.aktionen.get('Running_A') || this.aktiv === this.aktionen.get('2H_Melee_Attack_Spinning')) {
      this.spielen(this.stand, 0.16);
    }
  }

  aktualisieren(dt: number, blickX: number, blickZ: number, l: Lage): void {
    this.animationWaehlen(l);
    let d = Math.atan2(blickX, blickZ) - this.winkel;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    const drehung = d * (1 - Math.exp(-dt * 18));
    this.winkel += drehung;
    this.wurzel.rotation.y = this.winkel;
    // In Kurven leicht hineinlehnen, betäubt schwanken
    const ziel = l.laeuft && dt > 0 ? THREE.MathUtils.clamp((-drehung / dt) * 0.03, -0.22, 0.22) : 0;
    this.neigung += (ziel - this.neigung) * (1 - Math.exp(-dt * 12));
    this.koerper.rotation.z = this.neigung + (l.betaeubt ? Math.sin(performance.now() * 0.009) * 0.1 : 0);
    this.schatten += ((l.gefallen ? 0.55 : l.imBusch ? 0.72 : 1) - this.schatten) * (1 - Math.exp(-dt * 10));
    this.material.color.setScalar(this.schatten);
    this.blitz = Math.max(0, this.blitz - dt * 7);
    const kalt = l.verlangsamt ? 0.16 : 0;
    this.material.emissive.setRGB(this.blitz * 0.75, this.blitz * 0.6 + kalt * 0.6, this.blitz * 0.5 + kalt);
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
