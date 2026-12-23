import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buendeln, gefaerbt } from '../aussehen/form';

const kasten = (b: number, h: number, t: number, x: number, y: number, z: number, farbe: number, rund = 0.01): THREE.BufferGeometry =>
  gefaerbt(new RoundedBoxGeometry(b, h, t, 2, rund).translate(x, y, z), farbe, 0.85);

/** Finger: gebogene Kapsel aus zwei Gliedern, zeigt nach vorn (+z) und greift nach unten. */
function finger(x: number, z: number, lang: number, dick: number, quer = 0): THREE.BufferGeometry[] {
  const haut = 0xf6c09a;
  const eins = new THREE.CapsuleGeometry(dick, lang, 4, 8).rotateX(Math.PI / 2 - 0.15).translate(0, 0.03, lang / 2);
  const zwei = new THREE.CapsuleGeometry(dick * 0.92, lang * 0.7, 4, 8).rotateX(Math.PI / 2 + 0.95).translate(0, -lang * 0.28, lang * 1.18);
  return [eins, zwei].map((g) => gefaerbt(g.rotateY(quer).translate(x, 0, z), haut, 0.88));
}

/** Herz, Spitze unten. Umgedreht mit Stiel wird daraus ein Pik. */
const herzform = (g: number): THREE.Shape => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5 * g);
  s.bezierCurveTo(-0.12 * g, -0.28 * g, -0.52 * g, -0.06 * g, -0.52 * g, 0.2 * g);
  s.bezierCurveTo(-0.52 * g, 0.52 * g, -0.1 * g, 0.54 * g, 0, 0.26 * g);
  s.bezierCurveTo(0.1 * g, 0.54 * g, 0.52 * g, 0.52 * g, 0.52 * g, 0.2 * g);
  s.bezierCurveTo(0.52 * g, -0.06 * g, 0.12 * g, -0.28 * g, 0, -0.5 * g);
  return s;
};
/** Flach auf der Karte liegende Figur, oben im Bild ist vorn. */
const aufdruck = (s: THREE.Shape, x: number, z: number, farbe: number, umgedreht = false): THREE.BufferGeometry =>
  gefaerbt(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false, curveSegments: 5 }).rotateZ(umgedreht ? Math.PI : 0).rotateX(-Math.PI / 2).translate(x, 0.012, z), farbe, 1);
const spielkarte = (rand: number): THREE.BufferGeometry[] => [kasten(0.62, 0.03, 0.88, 0, 0, 0, rand, 0.012), kasten(0.54, 0.035, 0.8, 0, 0.003, 0, 0xfffaf0, 0.01)];

/** Kleine Gegenstände, die als Geschoss fliegen oder am Boden stehen. Vorn ist +z. */
export const REQUISITEN = {
  /** Liegende Karteikarte mit Kopfzeile und Schreiblinien. */
  karte: () => buendeln([
    kasten(0.86, 0.035, 0.6, 0, 0, 0, 0xfff9ea, 0.012),
    kasten(0.76, 0.02, 0.05, 0, 0.018, -0.19, 0xd23c34, 0.004),
    ...[-0.05, 0.07, 0.19].map((z, i) => kasten(i === 2 ? 0.44 : 0.72, 0.02, 0.028, i === 2 ? -0.14 : 0, 0.018, z, 0x5a6aa8, 0.004)),
  ]),
  /** Greifende Hand im karierten Ärmel. */
  hand: () => buendeln([
    gefaerbt(new THREE.SphereGeometry(0.25, 14, 10).scale(1, 0.62, 1.05), 0xf6c09a, 0.88),
    ...[-0.17, -0.06, 0.06, 0.17].flatMap((x, i) => finger(x, 0.17, [0.17, 0.22, 0.21, 0.15][i], 0.062, x * 0.9)),
    ...finger(-0.2, -0.02, 0.17, 0.07, -0.95),
    gefaerbt(new THREE.CylinderGeometry(0.2, 0.23, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0, -0.27), 0xe8d6b2, 0.85),
  ]),
  /** Weggeschnippte Kippe. */
  kippe: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 8).rotateX(Math.PI / 2).translate(0, 0, -0.05), 0xfaf2e0, 0.9),
    gefaerbt(new THREE.CylinderGeometry(0.057, 0.057, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0, -0.2), 0xd89a50, 0.9),
    gefaerbt(new THREE.SphereGeometry(0.075, 8, 6).translate(0, 0, 0.1), 0xff7a28, 1),
  ]),
  /** Pik-Karte aus Adis Blatt. */
  spielkarte: () => buendeln([
    ...spielkarte(0xe8e0d0), aufdruck(herzform(0.36), 0, -0.03, 0x241c2c, true), kasten(0.05, 0.03, 0.14, 0, 0.022, 0.15, 0x241c2c, 0.004), kasten(0.18, 0.03, 0.03, 0, 0.022, 0.22, 0x241c2c, 0.004),
    aufdruck(herzform(0.1), -0.19, -0.3, 0x241c2c, true), aufdruck(herzform(0.1), 0.19, 0.3, 0x241c2c),
  ]),
  /** Der Herzbube: großes Herz mit Krone. */
  herzbube: () => buendeln([
    ...spielkarte(0xd22a2a), aufdruck(herzform(0.46), 0, 0.08, 0xe0282e),
    aufdruck(new THREE.Shape([[-0.17, 0], [0.17, 0], [0.2, 0.2], [0.09, 0.1], [0, 0.23], [-0.09, 0.1], [-0.2, 0.2]].map(([x, y]) => new THREE.Vector2(x, y))), 0, -0.13, 0xf6b93a),
    aufdruck(herzform(0.1), -0.19, -0.3, 0xe0282e), aufdruck(herzform(0.1), 0.19, 0.3, 0xe0282e, true),
  ]),
  /** Schokoriegel im Papier, an einem Ende aufgerissen. */
  riegel: () => buendeln([
    kasten(0.26, 0.15, 0.62, 0, 0, -0.04, 0xf07a1c, 0.05), kasten(0.268, 0.158, 0.2, 0, 0, -0.06, 0xfdf6ea, 0.05), kasten(0.274, 0.164, 0.045, 0, 0, 0.05, 0xd22a2a, 0.02),
    kasten(0.24, 0.03, 0.1, 0, 0, -0.4, 0xf07a1c, 0.008), ...[-0.08, 0, 0.08].map((x) => kasten(0.03, 0.034, 0.1, x, 0, -0.42, 0xfdf6ea, 0.004)),
    kasten(0.2, 0.11, 0.2, 0, 0, 0.34, 0x5a3018, 0.03), kasten(0.13, 0.115, 0.03, 0, 0, 0.43, 0xfff2dc, 0.01),
  ]),
  /** Tabelle mit bunten Zellen und einem Fehler mittendrin. Steht aufrecht und ist beidseitig bedruckt. */
  tabelle: () => {
    const flach = (b: number, h: number, x: number, y: number, z: number, farbe: number) => gefaerbt(new THREE.BoxGeometry(b, h, 0.02).translate(x, y, z), farbe, 1);
    const bunt = [0xff8f7d, 0xffd766, 0x8fdc93, 0x9cc8ff, 0xffffff, 0xffffff];
    const zellen: THREE.BufferGeometry[] = [];
    for (let r = 0; r < 5; r++) {
      for (let s = 0; s < 5; s++) {
        const [x, y] = [(s - 2) * 0.196, 0.27 - r * 0.142];
        const fehler = r === 2 && s === 2;
        zellen.push(flach(0.18, 0.126, x, y, 0.02, r === 0 ? 0x3d5fc4 : fehler ? 0xe02a2a : bunt[(r * 7 + s * 5 + r * s) % 6]));
        if (!fehler) zellen.push(flach(0.1, 0.026, x - 0.01, y, 0.032, r === 0 ? 0xffffff : 0x2b3045));
      }
    }
    zellen.push(flach(0.03, 0.07, 0, 0.005, 0.034, 0xffffff), flach(0.03, 0.022, 0, -0.055, 0.034, 0xffffff));
    return buendeln([kasten(1.06, 0.78, 0.03, 0, 0, 0, 0xd8dde8, 0.012), ...zellen, ...zellen.map((z) => z.clone().rotateY(Math.PI))]);
  },
  /** Kassenbon, hängt vom Ursprung nach unten. */
  rechnung: () => buendeln([
    kasten(0.5, 0.94, 0.02, 0, -0.47, 0, 0xfffdf4, 0.006),
    ...[-0.2, -0.1, 0, 0.1, 0.2].map((x) => gefaerbt(new THREE.CylinderGeometry(0.0, 0.05, 0.06, 4, 1).rotateZ(Math.PI).scale(1, 1, 0.2).translate(x, -0.97, 0), 0xfffdf4, 1)),
    kasten(0.3, 0.06, 0.02, 0, -0.1, 0.008, 0x3a3440, 0.004),
    ...[0, 1, 2, 3].flatMap((i) => [kasten(0.24, 0.032, 0.02, -0.09, -0.24 - i * 0.1, 0.008, 0x8a8492, 0.004), kasten(0.08, 0.032, 0.02, 0.17, -0.24 - i * 0.1, 0.008, 0x8a8492, 0.004)]),
    kasten(0.42, 0.014, 0.02, 0, -0.63, 0.008, 0x3a3440, 0.004), kasten(0.38, 0.13, 0.02, 0, -0.77, 0.008, 0xe02a2a, 0.01),
  ]),
  /** Volles Schnapsglas. */
  schnaps: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.13, 0.095, 0.3, 12), 0xe6f4fb, 0.85),
    gefaerbt(new THREE.CylinderGeometry(0.133, 0.112, 0.17, 12).translate(0, 0.02, 0), 0xffa51e, 0.9),
    gefaerbt(new THREE.CylinderGeometry(0.112, 0.112, 0.02, 12).translate(0, 0.146, 0), 0xffc04a, 1),
  ]).scale(1.5, 1.5, 1.5),
  muenze: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.15, 0.15, 0.045, 16), 0xf6b93a, 0.8),
    gefaerbt(new THREE.CylinderGeometry(0.105, 0.105, 0.055, 16), 0xffd973, 0.9),
  ]),
  /** Leitkegel für den Stau. */
  leitkegel: () => buendeln([
    kasten(0.44, 0.06, 0.44, 0, 0.03, 0, 0xc84a20, 0.02),
    gefaerbt(new THREE.CylinderGeometry(0.13, 0.17, 0.18, 14).translate(0, 0.15, 0), 0xff6a24, 0.9),
    gefaerbt(new THREE.CylinderGeometry(0.095, 0.13, 0.14, 14).translate(0, 0.31, 0), 0xfff4e4, 0.95),
    gefaerbt(new THREE.CylinderGeometry(0.035, 0.095, 0.24, 14).translate(0, 0.5, 0), 0xff6a24, 0.95),
  ]),
} as const;
export type Requisit = keyof typeof REQUISITEN;

const fertig = new Map<Requisit, THREE.BufferGeometry>();
export function requisit(art: Requisit): THREE.BufferGeometry {
  let g = fertig.get(art);
  if (!g) fertig.set(art, (g = REQUISITEN[art]()));
  return g;
}
/**
 * Zeichenreihenfolge für alles Feste, das vor einer Figur auftauchen kann. Käme es
 * vor der Silhouette (1) dran, hielte sie es für eine Mauer und malte ihr Raster darüber.
 */
export const VOR_FIGUREN = 2;
export const requisitenstoff = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2420 });

const FLUGZEIT = 0.55;

/** Kleinteile, die im Bogen zu einer Figur springen: Münzen zum Dieb, Schnapsgläser zum Gast. */
export class Muenzregen {
  readonly netz: THREE.InstancedMesh;
  private readonly teile: { x: number; z: number; seite: number; nach: number; alter: number; verzug: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();

  constructor(art: Requisit = 'muenze') {
    this.netz = new THREE.InstancedMesh(requisit(art), requisitenstoff, 48);
    this.netz.count = 0;
    this.netz.frustumCulled = false;
    this.netz.renderOrder = VOR_FIGUREN;
  }

  werfen(von: { x: number; z: number }, nach: number, anzahl: number): void {
    for (let i = 0; i < anzahl && this.teile.length < 48; i++) {
      this.teile.push({ x: von.x, z: von.z, nach, seite: (Math.random() - 0.5) * 1.8, alter: 0, verzug: i * 0.035 });
    }
  }

  leeren(): void {
    this.teile.length = this.netz.count = 0;
  }

  aktualisieren(dt: number, ortVon: (id: number) => { x: number; z: number }): void {
    let n = 0;
    for (let i = this.teile.length - 1; i >= 0; i--) {
      const t = this.teile[i];
      if ((t.verzug -= dt) > 0) continue;
      t.alter += dt / FLUGZEIT;
      if (t.alter >= 1) {
        this.teile.splice(i, 1);
        continue;
      }
      const z = ortVon(t.nach);
      const a = t.alter;
      const quer = Math.sin(a * Math.PI) * t.seite;
      const l = Math.hypot(z.x - t.x, z.z - t.z) || 1;
      this.q.setFromEuler(new THREE.Euler(a * 14 + t.seite * 5, t.seite * 3, a * 9));
      this.m.makeRotationFromQuaternion(this.q).setPosition(
        t.x + (z.x - t.x) * a - ((z.z - t.z) / l) * quer, 1.1 + Math.sin(a * Math.PI) * 1.5, t.z + (z.z - t.z) * a + ((z.x - t.x) / l) * quer);
      this.netz.setMatrixAt(n++, this.m);
    }
    this.netz.count = n;
    this.netz.instanceMatrix.needsUpdate = true;
  }
}

/** Leitkegel im Stau: wachsen kurz hoch und verschwinden wieder. */
export class Leitkegel {
  readonly netz = new THREE.InstancedMesh(requisit('leitkegel'), requisitenstoff, 64);
  private readonly m = new THREE.Matrix4();
  private anzahl = 0;

  constructor() {
    this.netz.count = 0;
    this.netz.frustumCulled = false;
    this.netz.renderOrder = VOR_FIGUREN;
    this.netz.castShadow = true;
  }

  beginnen(): void {
    this.anzahl = 0;
  }

  /** `rest` und `alter` in Sekunden. */
  stellen(x: number, z: number, drehung: number, alter: number, rest: number): void {
    if (this.anzahl >= 64) return;
    const t = Math.min(1, alter / 0.22);
    const auf = t >= 1 ? 1 : 1 - (1 - t) ** 3 * Math.cos(t * 7);
    const g = Math.max(0.01, 1.35 * auf * Math.min(1, rest / 0.25));
    this.netz.setMatrixAt(this.anzahl++, this.m.makeRotationY(drehung).scale(new THREE.Vector3(g, g, g)).setPosition(x, 0.02, z));
  }

  beenden(): void {
    this.netz.count = this.anzahl;
    this.netz.instanceMatrix.needsUpdate = true;
  }
}

/** Runder Schriftzug am Boden, der sich langsam dreht. */
export class Schriftkreis {
  readonly gruppe = new THREE.Group();
  private readonly texturen = new Map<string, THREE.CanvasTexture>();
  private readonly netze = new Map<number, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  private readonly gesehen = new Set<number>();

  private textur(text: string): THREE.CanvasTexture {
    let t = this.texturen.get(text);
    if (t) return t;
    const n = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    g.translate(n / 2, n / 2);
    g.font = `700 118px 'Grenze Gotisch Variable', serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const farben = ['#ffffff', '#ff5a4c', '#8fb4ff'];
    const runde = [text, text, text].map((x) => `${x}  ★  `);
    const breite = runde.reduce((s, x) => s + g.measureText(x).width, 0);
    let w = 0;
    runde.forEach((x, i) => {
      for (const zeichen of x) {
        const b = (g.measureText(zeichen).width / breite) * Math.PI * 2;
        g.save();
        g.rotate(w + b / 2);
        g.fillStyle = farben[i % 3];
        g.strokeStyle = 'rgb(28 20 34 / .85)';
        g.lineWidth = 14;
        g.lineJoin = 'round';
        g.strokeText(zeichen, 0, -n * 0.405);
        g.fillText(zeichen, 0, -n * 0.405);
        g.restore();
        w += b;
      }
    });
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.texturen.set(text, t);
    return t;
  }

  beginnen(): void {
    this.gesehen.clear();
  }

  zeigen(id: number, text: string, x: number, z: number, radius: number, alpha: number, drehung: number): void {
    let n = this.netze.get(id);
    if (!n) {
      n = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.textur(text), transparent: true, depthWrite: false }));
      n.renderOrder = 2;
      this.netze.set(id, n);
      this.gruppe.add(n);
    }
    this.gesehen.add(id);
    n.position.set(x, 0.07, z);
    n.scale.setScalar(radius);
    n.rotation.y = drehung;
    n.material.opacity = alpha;
  }

  beenden(): void {
    for (const [id, n] of this.netze) {
      if (this.gesehen.has(id)) continue;
      n.removeFromParent();
      n.geometry.dispose();
      n.material.dispose();
      this.netze.delete(id);
    }
  }
}
