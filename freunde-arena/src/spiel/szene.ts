import * as THREE from 'three';
import type { KartenDaten } from '../regeln/karte';
import type { Grafikstufe } from './einstellungen';
import type { Modelle } from './modelle';
import { BODEN_BREITE, BODEN_TIEFE, bodenMalen } from './welt/boden';
import { Gebuesch } from './welt/gebuesch';
import { kulisseBauen } from './welt/kulisse';
import { Fackelschein, Laub } from './welt/stimmung';

export const STUFEN: Record<Grafikstufe, { pixel: number; schatten: number; boden: number; laub: number }> = {
  niedrig: { pixel: 1, schatten: 0, boden: 1536, laub: 0 },
  mittel: { pixel: 1.5, schatten: 2048, boden: 3072, laub: 60 },
  hoch: { pixel: 2, schatten: 3072, boden: 4096, laub: 130 },
};

const SONNE = new THREE.Vector3(-11, 17, 5);

/** Alles, was auf der Karte steht: Boden, Mauern, Wald, Licht. */
export class Welt {
  readonly szene = new THREE.Scene();
  private readonly sonne = new THREE.DirectionalLight(0xffe2b8, 3.1);
  private readonly bodenMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
  private bodenbild: THREE.WebGLRenderTarget | null = null;
  private readonly gebuesch: Gebuesch;
  private readonly schein: Fackelschein;
  private laub: Laub | null = null;
  private zeit = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, modelle: Modelle, private readonly karte: KartenDaten) {
    this.szene.background = new THREE.Color(0x2b2a33);
    this.szene.fog = new THREE.Fog(0x3a3540, 34, 74);
    this.szene.add(new THREE.HemisphereLight(0xc9d4ee, 0x6a5a48, 1.75));
    this.sonne.castShadow = true;
    const k = this.sonne.shadow.camera;
    k.left = k.bottom = -25;
    k.right = k.top = 25;
    k.near = 1;
    k.far = 70;
    this.sonne.shadow.bias = -0.0006;
    this.sonne.shadow.normalBias = 0.035;
    this.sonne.shadow.radius = 2;
    this.szene.add(this.sonne, this.sonne.target);

    const boden = new THREE.Mesh(new THREE.PlaneGeometry(BODEN_BREITE, BODEN_TIEFE).rotateX(-Math.PI / 2), this.bodenMaterial);
    boden.receiveShadow = true;
    this.szene.add(boden);
    const kulisse = kulisseBauen(modelle.kulisse, karte);
    this.gebuesch = new Gebuesch(karte);
    this.schein = new Fackelschein(kulisse.flammen);
    // Gebüsch erst nach den Figuren zeichnen, damit es deren Silhouette nicht auslöst
    this.gebuesch.netz.renderOrder = 3;
    this.szene.add(kulisse.gruppe, this.gebuesch.netz, this.schein.punkte);
  }

  /** `aufloesung` von 0 bis 1 verkleinert das berechnete Bild auf langsamen Rechnern. */
  aufloesungSetzen(stufe: Grafikstufe, aufloesung: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, STUFEN[stufe].pixel) * aufloesung);
  }

  grafikSetzen(stufe: Grafikstufe): void {
    const s = STUFEN[stufe];
    const schatten = s.schatten > 0;
    if (this.renderer.shadowMap.enabled !== schatten) {
      this.renderer.shadowMap.enabled = schatten;
      this.szene.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) (m as THREE.Material).needsUpdate = true;
      });
    }
    if (schatten && this.sonne.shadow.mapSize.x !== s.schatten) {
      this.sonne.shadow.mapSize.set(s.schatten, s.schatten);
      this.sonne.shadow.map?.dispose();
      this.sonne.shadow.map = null;
    }
    if (this.bodenbild?.width !== s.boden) {
      this.bodenbild?.dispose();
      this.bodenbild = bodenMalen(this.renderer, this.karte, s.boden);
      this.bodenMaterial.map = this.bodenbild.texture;
      this.bodenMaterial.needsUpdate = true;
    }
    if (this.laub) {
      this.laub.netz.removeFromParent();
      this.laub.netz.geometry.dispose();
      this.laub = null;
    }
    if (s.laub) this.szene.add((this.laub = new Laub(s.laub)).netz);
  }

  /** `buesche`: Gebüsche, in denen das eigene Team steht. Sie werden durchsichtig. */
  aktualisieren(
    dt: number, kamera: THREE.PerspectiveCamera, mitte: THREE.Vector3, figuren: readonly THREE.Vector3[], buesche: ReadonlySet<string | null>,
  ): void {
    this.zeit += dt;
    this.gebuesch.aktualisieren(this.zeit, dt, figuren, buesche);
    this.schein.aktualisieren(this.zeit, this.renderer.domElement.height, kamera);
    this.laub?.aktualisieren(this.zeit, mitte);
    // Schattenkarte folgt der Kamera in ganzen Rasterschritten, sonst flimmern die Kanten
    const raster = 50 / Math.max(1, this.sonne.shadow.mapSize.x);
    const ziel = this.sonne.target.position.set(
      Math.round(mitte.x / raster / 8) * raster * 8, 0, Math.round(mitte.z / raster / 8) * raster * 8,
    );
    this.sonne.position.copy(ziel).addScaledVector(SONNE, 1.6);
  }
}
