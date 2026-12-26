import * as THREE from 'three';
import type { KartenDaten } from '../regeln/karte';
import type { Grafikstufe } from './einstellungen';
import type { Modelle } from './modelle';
import { BODEN_BREITE, BODEN_TIEFE, bodenMalen } from './welt/boden';
import { Gebuesch } from './welt/gebuesch';
import { Nebel } from './welt/nebel';
import { kulisseBauen } from './welt/kulisse';
import { Beckenbild } from './welt/becken';
import { Fackelschein, Flug } from './welt/stimmung';
import { STILE } from './welt/stile';
import { Nachbild } from './nachbild';
import { bodenBeleben, bodenleben } from './welt/bodenleben';
import { randlicht } from './aussehen/stoffe';

export const STUFEN: Record<Grafikstufe, { pixel: number; schatten: number; boden: number; laub: number; nachbild: boolean }> = {
  niedrig: { pixel: 1, schatten: 0, boden: 1536, laub: 0, nachbild: false },
  mittel: { pixel: 1.5, schatten: 2048, boden: 3072, laub: 60, nachbild: true },
  hoch: { pixel: 2, schatten: 3072, boden: 4096, laub: 130, nachbild: true },
};

/** Was nur zu einer Karte gehört. Wird beim Wechsel abgeräumt und neu gebaut. */
interface Landschaft {
  karte: KartenDaten;
  kulisse: THREE.Group;
  gebuesch: Gebuesch;
  schein: Fackelschein;
  becken: Beckenbild;
}

/** Alles, was auf der Karte steht: Boden, Mauern, Wald, Licht. */
export class Welt {
  readonly szene = new THREE.Scene();
  private readonly sonne = new THREE.DirectionalLight();
  private readonly himmelslicht = new THREE.HemisphereLight();
  /** Dunst in der Ferne. Der Nebel über allem, was niemand sieht, ist `sichtnebel`. */
  private readonly nebel = new THREE.Fog(0);
  readonly sichtnebel = new Nebel();
  private readonly hintergrund = new THREE.Color();
  private readonly sonnenrichtung = new THREE.Vector3();
  private readonly bodenMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 });
  private bodenbild: THREE.WebGLRenderTarget | null = null;
  private land!: Landschaft;
  private flug: Flug | null = null;
  private stufe: Grafikstufe | null = null;
  private zeit = 0;
  private readonly nachbild: Nachbild;
  /** Auf langsamen Rechnern fällt der Glanz als Erstes weg, noch vor der Auflösung. */
  ohneGlanz = false;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly modelle: Modelle, karte: KartenDaten) {
    this.nachbild = new Nachbild(renderer);
    bodenBeleben(this.bodenMaterial);
    this.szene.background = this.hintergrund;
    this.szene.fog = this.nebel;
    this.szene.add(this.himmelslicht);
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

    // Fein unterteilt: Bei zwei riesigen Dreiecken wird die Tiefe in hoher Auflösung ungenau, und der Boden schiebt sich vor das Wasser
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(BODEN_BREITE, BODEN_TIEFE, 24, 24).rotateX(-Math.PI / 2), this.bodenMaterial);
    boden.receiveShadow = true;
    this.szene.add(boden);
    // Nach einem Ausfall der Grafikkarte (Rechner zugeklappt, Treiber neu gestartet) ist das gemalte Bild weg
    renderer.domElement.addEventListener('webglcontextrestored', () => this.stufe && this.bodenNeu());
    this.karteZeigen(karte);
  }

  get karte(): KartenDaten {
    return this.land.karte;
  }

  karteZeigen(karte: KartenDaten): void {
    const alt = this.land as Landschaft | undefined;
    this.sichtnebel.neu();
    if (alt?.karte === karte) return;
    const { himmel, nebel, sonne, licht, bodenglut, flamme, rand, tonung, leben } = STILE[karte.stil];
    randlicht.value.set(rand);
    this.nachbild.tonung = tonung;
    bodenleben.setzen(leben);
    this.hintergrund.set(himmel);
    this.nebel.color.set(nebel.farbe);
    Object.assign(this.nebel, { near: nebel.nah, far: nebel.fern });
    this.sonne.color.set(sonne.farbe);
    this.sonne.intensity = sonne.staerke;
    this.sonnenrichtung.set(...sonne.aus);
    this.himmelslicht.color.set(licht.himmel);
    this.himmelslicht.groundColor.set(licht.boden);
    this.himmelslicht.intensity = licht.staerke;
    this.bodenMaterial.emissive.setScalar(bodenglut);

    const kulisse = kulisseBauen(this.modelle.kulisse, karte);
    const gebuesch = new Gebuesch(karte);
    // Gebüsch erst nach den Figuren zeichnen, damit es deren Silhouette nicht auslöst
    gebuesch.netz.renderOrder = 3;
    this.land = { karte, kulisse: kulisse.gruppe, gebuesch, schein: new Fackelschein(kulisse.flammen, flamme), becken: new Beckenbild(karte) };
    this.szene.add(kulisse.gruppe, gebuesch.netz, this.land.schein.punkte, this.land.becken.gruppe);
    if (alt) {
      for (const o of [alt.kulisse, alt.gebuesch.netz, alt.schein.punkte, alt.becken.gruppe]) o.removeFromParent();
      // Formen und Stoffe der Kulisse werden wiederverwendet, nur die Lagen nicht
      for (const n of alt.kulisse.children) (n as THREE.InstancedMesh).dispose();
      alt.gebuesch.entsorgen();
      alt.schein.entsorgen();
      alt.becken.entsorgen();
    }
    if (!this.stufe) return;
    this.bodenNeu();
    this.flugNeu();
  }

  private bodenNeu(): void {
    this.bodenbild = bodenMalen(this.renderer, this.karte, STUFEN[this.stufe!].boden, this.bodenbild);
    if (this.bodenMaterial.map === this.bodenbild.texture) return;
    this.bodenMaterial.map = this.bodenMaterial.emissiveMap = this.bodenbild.texture;
    this.bodenMaterial.needsUpdate = true;
  }

  private flugNeu(): void {
    this.flug?.netz.removeFromParent();
    this.flug?.entsorgen();
    const { laub } = STUFEN[this.stufe!];
    this.flug = laub ? new Flug(STILE[this.karte.stil].flug, laub) : null;
    if (this.flug) this.szene.add(this.flug.netz);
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
    if (this.stufe === stufe) return;
    this.stufe = stufe;
    this.bodenNeu();
    this.flugNeu();
  }

  /** Legt sich nur Bilder mit mittlerer und hoher Grafik ein wenig zurecht: Glanz, Kontrast, Farbstimmung. */
  get mitNachbild(): boolean {
    return !!this.stufe && STUFEN[this.stufe].nachbild && !this.ohneGlanz;
  }

  zeichnen(kamera: THREE.Camera): void {
    this.renderer.info.reset();
    this.renderer.render(this.szene, kamera);
    if (this.mitNachbild) this.nachbild.anwenden();
  }

  /** `buesche`: Gebüsche, in denen das eigene Team steht. Sie werden durchsichtig. */
  aktualisieren(
    dt: number, kamera: THREE.PerspectiveCamera, mitte: THREE.Vector3, figuren: readonly THREE.Vector3[], buesche: ReadonlySet<string | null>,
  ): void {
    this.zeit += dt;
    bodenleben.zeit.value = this.zeit;
    this.land.gebuesch.aktualisieren(this.zeit, dt, figuren, buesche);
    this.land.schein.aktualisieren(this.zeit, this.renderer.domElement.height, kamera);
    this.land.becken.aktualisieren(this.zeit);
    this.flug?.aktualisieren(this.zeit, mitte);
    // Schattenkarte folgt der Kamera in ganzen Rasterschritten, sonst flimmern die Kanten
    const raster = 50 / Math.max(1, this.sonne.shadow.mapSize.x);
    const ziel = this.sonne.target.position.set(
      Math.round(mitte.x / raster / 8) * raster * 8, 0, Math.round(mitte.z / raster / 8) * raster * 8,
    );
    this.sonne.position.copy(ziel).addScaledVector(this.sonnenrichtung, 1.6);
  }
}
