import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { type Requisit, VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';
import { blickfeld } from './blickfeld';

/** Was in Tims Koffer steckt. */
const SORTEN: readonly Requisit[] = ['hemd', 'socke', 'badehose'];
const FARBEN = [0xffffff, 0xe8503a, 0x3f86e0, 0xf6c83a, 0x4ab070, 0xf490b4].map((f) => new THREE.Color(f));
const JE_SORTE = 36;
const FALL = 15;

interface Stueck {
  ort: THREE.Vector3;
  tempo: THREE.Vector3;
  dreh: THREE.Euler;
  wirbel: number;
  alter: number;
  dauer: number;
  farbe: THREE.Color;
}

/** Hemden, Socken und Badehosen, die aus dem geplatzten Koffer fliegen und kurz liegen bleiben. */
export class Kleiderregen {
  readonly gruppe = new THREE.Group();
  private readonly sorten = SORTEN.map((art) => {
    const netz = new THREE.InstancedMesh(requisit(art), requisitenstoff, JE_SORTE);
    netz.count = 0;
    netz.frustumCulled = false;
    netz.castShadow = true;
    netz.renderOrder = VOR_FIGUREN;
    netz.setColorAt(0, FARBEN[0]);
    this.gruppe.add(netz);
    return { netz, teile: [] as Stueck[] };
  });
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private nr = 0;

  /** Verteilt den Inhalt so, dass alles innerhalb von `radius` landet. */
  platzen(ort: Punkt, radius: number, anzahl: number): void {
    if (!blickfeld.ort(ort.x, ort.z)) return;
    for (let i = 0; i < anzahl; i++) {
      const { teile } = this.sorten[i % SORTEN.length];
      if (teile.length >= JE_SORTE) teile.shift();
      // Goldener Winkel, damit sich nichts stapelt
      const w = this.nr++ * 2.4 + Math.random() * 0.5;
      const weit = radius * Math.sqrt((i + 0.6) / anzahl) * 0.95;
      const zeit = 0.45 + Math.random() * 0.35;
      teile.push({
        ort: new THREE.Vector3(ort.x, 0.9, ort.z),
        tempo: new THREE.Vector3((Math.cos(w) * weit) / zeit, (FALL * zeit) / 2 - 0.85 / zeit, (Math.sin(w) * weit) / zeit),
        dreh: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), wirbel: 5 + Math.random() * 7,
        alter: 0, dauer: zeit + 0.9 + Math.random() * 0.5, farbe: FARBEN[this.nr % FARBEN.length],
      });
    }
  }

  leeren(): void {
    for (const s of this.sorten) s.teile.length = s.netz.count = 0;
  }

  aktualisieren(dt: number): void {
    for (const { netz, teile } of this.sorten) {
      if (!teile.length && !netz.count) continue;
      for (let i = teile.length - 1; i >= 0; i--) {
        const t = teile[i];
        if ((t.alter += dt) >= t.dauer) {
          teile.splice(i, 1);
          continue;
        }
        if (t.ort.y <= 0.05 && t.tempo.y < 0) continue;
        t.tempo.y -= FALL * dt;
        t.ort.addScaledVector(t.tempo, dt);
        t.dreh.x += dt * t.wirbel;
        t.dreh.z += dt * t.wirbel * 0.7;
        if (t.ort.y <= 0.05) {
          // Klatscht flach auf den Boden
          t.ort.y = 0.05;
          t.dreh.set(0, t.dreh.y, 0);
        }
      }
      teile.forEach((t, i) => {
        this.s.setScalar(Math.min(1, t.alter / 0.08, (t.dauer - t.alter) / 0.2));
        netz.setMatrixAt(i, this.m.compose(t.ort, this.q.setFromEuler(t.dreh), this.s));
        netz.setColorAt(i, t.farbe);
      });
      netz.count = teile.length;
      netz.instanceMatrix.needsUpdate = true;
      netz.instanceColor!.needsUpdate = true;
    }
  }
}

/** Gelb, Orange, Rot: Mit jeder Zahl wird es ernster. */
export const ZAEHLFARBEN = [0xffd24a, 0xff8a2e, 0xff3a6e] as const;
const ziffern = new Map<number, THREE.CanvasTexture>();
function ziffer(zahl: number): THREE.CanvasTexture {
  const da = ziffern.get(zahl);
  if (da) return da;
  const n = 512;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.font = `800 430px 'Alegreya Sans', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 58;
  g.strokeStyle = 'rgb(38 18 34 / .9)';
  g.strokeText(String(zahl), n / 2, n * 0.54);
  g.lineWidth = 24;
  g.strokeStyle = '#fffaf0';
  g.strokeText(String(zahl), n / 2, n * 0.54);
  g.fillStyle = `#${ZAEHLFARBEN[zahl - 1].toString(16)}`;
  g.fillText(String(zahl), n / 2, n * 0.54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  ziffern.set(zahl, t);
  return t;
}

const ebene = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Die Zahlen, die Tim ruft, liegen groß auf dem Boden, bis die nächste kommt. */
export class Zaehlwerk {
  readonly gruppe = new THREE.Group();
  private readonly teile: { netz: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; alter: number; dauer: number; gross: number }[] = [];

  rufen(ort: Punkt, radius: number, zahl: number, dauer: number): void {
    let t = this.teile.find((x) => !x.netz.visible);
    if (!t) {
      const netz = new THREE.Mesh(ebene, new THREE.MeshBasicMaterial({ map: ziffer(zahl), transparent: true, depthWrite: false }));
      netz.renderOrder = 2;
      this.teile.push((t = { netz, alter: 0, dauer, gross: 1 }));
      this.gruppe.add(netz);
    }
    t.netz.material.map = ziffer(zahl);
    t.netz.position.set(ort.x, 0.075, ort.z);
    t.netz.visible = true;
    Object.assign(t, { alter: 0, dauer, gross: radius * (0.9 + zahl * 0.12) });
  }

  leeren(): void {
    for (const t of this.teile) t.netz.visible = false;
  }

  aktualisieren(dt: number): void {
    for (const t of this.teile) {
      if (!t.netz.visible) continue;
      t.alter += dt;
      t.netz.visible = t.alter < t.dauer;
      const auf = Math.min(1, t.alter / 0.16);
      // Springt über seine Größe hinaus und federt zurück
      t.netz.scale.setScalar(Math.max(0.01, t.gross * (1 - (1 - auf) ** 3) * (1 + 0.22 * Math.sin(auf * Math.PI))));
      t.netz.material.opacity = Math.min(1, Math.max(0, t.dauer - t.alter) / 0.18);
    }
  }
}
