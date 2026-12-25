import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BALLFARBEN, feuerwerksrakete, jonglierball, leiterspitze, paeckchen, tennisball } from '../aussehen/bauteile';
import { buendeln, gefaerbt } from '../aussehen/form';
import { blickfeld } from './blickfeld';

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
export const herzform = (g: number): THREE.Shape => {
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
const oval = (b: number, h: number): THREE.Shape => new THREE.Shape().absellipse(0, 0, b, h, 0, Math.PI * 2, false, 0);
/** Runde Stange zwischen zwei Punkten. */
const stange = (von: THREE.Vector3, nach: THREE.Vector3, dick: number, farbe: number): THREE.BufferGeometry => {
  const weg = nach.clone().sub(von);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), weg.clone().normalize());
  return gefaerbt(new THREE.CylinderGeometry(dick, dick, weg.length(), 8).applyQuaternion(q).translate((von.x + nach.x) / 2, (von.y + nach.y) / 2, (von.z + nach.z) / 2), farbe, 0.85);
};
const spielkarte = (rand: number): THREE.BufferGeometry[] => [kasten(0.62, 0.03, 0.88, 0, 0, 0, rand, 0.012), kasten(0.54, 0.035, 0.8, 0, 0.003, 0, 0xfffaf0, 0.01)];

/** Tropfen mit Spitze oben. */
export const tropfenform = (): THREE.BufferGeometry[] => [
  new THREE.SphereGeometry(0.12, 14, 10), new THREE.ConeGeometry(0.103, 0.22, 14, 1, true).translate(0, 0.165, 0), new THREE.SphereGeometry(0.03, 8, 6).translate(-0.045, 0.03, 0.095),
];

/** So weit lehnt sich das Flipchart zurück, damit man den Bogen von oben lesen kann. Im Bogenmaß. */
export const FLIPCHARTNEIGUNG = 0.62;

/** So hoch hängt die Stange von Heikos Reck. */
export const RECKSTANGE = 2.9;
const RINGGESTELL = 4.5;
/** Hier greifen Heikos Hände im Kreuzhang in die Ringe. */
const RINGE = { weit: 1.02, hoch: 2.62, vorn: 0.06 };

/** So hoch über dem Fuß greift die Hand an den Pokal. */
export const POKALGRIFF = 0.24;

/** Kleine Gegenstände, die als Geschoss fliegen oder am Boden stehen. Vorn ist +z. */
export const REQUISITEN = {
  /** Arons Krankenschein, liegend. Nur Kästchen und ein roter Stempel, kein Logo und kein Name. */
  gelbschein: () => buendeln([
    kasten(0.66, 0.035, 0.88, 0, 0, 0, 0xffd21f, 0.012),
    // Kopfzeile, Felder zum Ausfüllen und ein Kreuz im Kästchen
    kasten(0.54, 0.02, 0.075, 0, 0.018, -0.34, 0x6a4a08, 0.004),
    ...[-0.2, -0.09, 0.02].map((z, i) => kasten(i === 1 ? 0.36 : 0.54, 0.02, 0.05, i === 1 ? -0.09 : 0, 0.018, z, 0xfff6c4, 0.004)),
    kasten(0.12, 0.02, 0.12, -0.2, 0.018, 0.17, 0xfff6c4, 0.004), ...[-1, 1].map((s) => kasten(0.15, 0.03, 0.03, 0, 0, 0, 0x2a3a8a, 0.004).rotateY((s * Math.PI) / 4).translate(-0.2, 0.022, 0.17)),
    ...[0.31, 0.37].map((z, i) => kasten(i ? 0.18 : 0.26, 0.02, 0.022, i ? -0.18 : -0.14, 0.018, z, 0x8a6a14, 0.004)),
    // Der Stempel macht ihn gültig
    gefaerbt(new THREE.TorusGeometry(0.135, 0.024, 6, 22).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0.15, 0.022, 0.24), 0xd8262e, 1), kasten(0.22, 0.03, 0.05, 0, 0, 0, 0xd8262e, 0.004).rotateY(0.35).translate(0.15, 0.024, 0.24),
  ]),
  /** Greifende Hand im karierten Ärmel. */
  hand: () => buendeln([
    gefaerbt(new THREE.SphereGeometry(0.25, 14, 10).scale(1, 0.62, 1.05), 0xf6c09a, 0.88),
    ...[-0.17, -0.06, 0.06, 0.17].flatMap((x, i) => finger(x, 0.17, [0.17, 0.22, 0.21, 0.15][i], 0.062, x * 0.9)),
    ...finger(-0.2, -0.02, 0.17, 0.07, -0.95),
    gefaerbt(new THREE.CylinderGeometry(0.2, 0.23, 0.2, 14).rotateX(Math.PI / 2).translate(0, 0, -0.27), 0xe8d6b2, 0.85),
  ]),
  /** Arons Jonglierbälle. */
  ballRot: () => jonglierball(BALLFARBEN[0], 0.17),
  ballGelb: () => jonglierball(BALLFARBEN[1], 0.17),
  ballBlau: () => jonglierball(BALLFARBEN[2], 0.17),
  /** Cedis Bälle, als Matchball stark vergrößert. */
  tennisball: () => tennisball(0),
  /** Julians Ball: fast schwarz mit zwei gelben Punkten. */
  squashball: () => buendeln([
    gefaerbt(new THREE.SphereGeometry(0.15, 20, 14), 0x27304a, 0.8),
    ...[[0.5, 0.9, 0.3], [-0.45, 0.9, 0.35], [0.4, -0.9, -0.3], [-0.5, -0.85, -0.3], [0.1, 0.1, 1], [-0.1, 0.1, -1]].map(([x, y, z]) => {
      const n = new THREE.Vector3(x, y, z).normalize();
      return gefaerbt(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1, 0.4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(n.x * 0.14, n.y * 0.14, n.z * 0.14), 0xffe02a, 1);
    }),
  ]),
  /** Drei Karten aus Julians Blatt: Laub, Eichel und Schelle. */
  laubkarte: () => buendeln([
    ...spielkarte(0x2f7a3a), aufdruck(herzform(0.42), 0, -0.04, 0x3a9444, true), kasten(0.045, 0.03, 0.2, 0, 0.022, 0.23, 0x2a6a30, 0.004),
    aufdruck(herzform(0.11), -0.19, -0.3, 0x3a9444, true), aufdruck(herzform(0.11), 0.19, 0.3, 0x3a9444),
  ]),
  eichelkarte: () => buendeln([
    ...spielkarte(0x8a5a26), aufdruck(oval(0.13, 0.19), 0, 0.09, 0xc88a3a), aufdruck(oval(0.17, 0.1), 0, -0.1, 0x5a7a2c), kasten(0.045, 0.03, 0.12, 0, 0.022, -0.22, 0x5a7a2c, 0.004),
    aufdruck(oval(0.045, 0.06), -0.19, -0.3, 0xc88a3a), aufdruck(oval(0.045, 0.06), 0.19, 0.3, 0xc88a3a),
  ]),
  schellenkarte: () => buendeln([
    ...spielkarte(0xc83a24), aufdruck(oval(0.19, 0.19), 0, 0, 0xf2b01e), kasten(0.38, 0.03, 0.04, 0, 0.03, -0.02, 0xc83a24, 0.004), kasten(0.04, 0.03, 0.15, 0, 0.03, 0.1, 0x6a2a10, 0.004),
    aufdruck(oval(0.05, 0.05), -0.19, -0.3, 0xf2b01e), aufdruck(oval(0.05, 0.05), 0.19, 0.3, 0xf2b01e),
  ]),
  /** Das Ass, das Julian aus dem Ärmel zieht. Steht aufrecht, damit man das A lesen kann. */
  asskarte: () => {
    const strich = (b: number, h: number, x: number, y: number, dreh: number) => kasten(b, h, 0.03, 0, 0, 0, 0xc8281e, 0.004).rotateZ(dreh).translate(x, y, 0.024);
    return buendeln([
      kasten(0.6, 0.84, 0.034, 0, 0, 0, 0xf2b632, 0.014), kasten(0.5, 0.74, 0.04, 0, 0, 0.003, 0xfffaf0, 0.01),
      strich(0.075, 0.48, -0.085, 0, -0.34), strich(0.075, 0.48, 0.085, 0, 0.34), strich(0.2, 0.065, 0, -0.07, 0),
    ]);
  },
  /** Stapelstuhl aus dem Seminarraum. Die Sitzfläche zeigt nach +z. */
  stuhl: () => buendeln([
    kasten(0.56, 0.07, 0.52, 0, 0.5, 0.02, 0xe0702c, 0.03), kasten(0.54, 0.36, 0.06, 0, 0.88, -0.25, 0xe0702c, 0.03),
    ...[-0.24, 0.24].flatMap((x) => [kasten(0.05, 1.04, 0.05, x, 0.52, -0.26, 0x9aa2b4), kasten(0.05, 0.48, 0.05, x, 0.24, 0.24, 0x9aa2b4), kasten(0.04, 0.04, 0.5, x, 0.44, -0.01, 0x7a8296)]),
  ]),
  /** Gestell des Flipcharts, der Bogen mit der Schrift kommt in `workshop.ts` davor. */
  flipchart: () => buendeln([
    kasten(1.36, 1.7, 0.06, 0, 0, 0, 0xc4cad6, 0.02).rotateX(-FLIPCHARTNEIGUNG).translate(0, 1.5, 0), kasten(1.42, 0.12, 0.14, 0, 0.82, 0.01, 0x4a5468, 0.02).rotateX(-FLIPCHARTNEIGUNG).translate(0, 1.5, 0),
    kasten(1.36, 0.05, 0.18, 0, -0.84, 0.08, 0x4a5468, 0.01).rotateX(-FLIPCHARTNEIGUNG).translate(0, 1.5, 0),
    ...[[-0.6, 0.5], [0.6, 0.5], [0, -0.75]].map(([x, z]) => stange(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.6, 1.9, -0.28), 0.04, 0x6a7488)),
    ...[0xc8281e, 0x1f5fae, 0x1f8a4c].map((f, i) => gefaerbt(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8).rotateZ(Math.PI / 2).translate(-0.28 + i * 0.26, -0.79, 0.1).rotateX(-FLIPCHARTNEIGUNG).translate(0, 1.5, 0), f, 1)),
  ]),
  /** Trockenes Gestrüpp, das durchs Bild rollt, wenn niemand lacht. */
  strohballen: () => buendeln([
    gefaerbt(new THREE.IcosahedronGeometry(0.2, 1), 0x6e4e2a, 0.8),
    ...Array.from({ length: 13 }, (_, i) => {
      const r = 0.25 + (i % 4) * 0.022;
      const ring = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => {
        const w = (k / 9) * Math.PI * 2;
        const weit = r * (1 + 0.16 * Math.sin(k * 2.3 + i * 1.7));
        return new THREE.Vector3(Math.cos(w) * weit, Math.sin(w) * weit, 0.05 * Math.sin(k * 1.9 + i));
      }), true);
      return gefaerbt(new THREE.TubeGeometry(ring, 22, 0.013, 4, true).rotateX(i * 1.13).rotateY(i * 2.4), [0xb98a4a, 0x94692f, 0xd3a865][i % 3], 0.85);
    }),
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
  /** Janiks Wettkarte: goldener Rand, darauf „×2“. */
  wettkarte: () => {
    const strich = (b: number, t: number, x: number, z: number, dreh = 0) => kasten(b, 0.03, t, 0, 0.024, 0, 0xd8262e, 0.004).rotateY(dreh).translate(x, 0, z);
    return buendeln([
      kasten(0.68, 0.034, 0.94, 0, 0, 0, 0xf2b632, 0.014), kasten(0.57, 0.04, 0.83, 0, 0.003, 0, 0xfffaf0, 0.01),
      strich(0.24, 0.06, -0.14, 0.02, Math.PI / 4), strich(0.24, 0.06, -0.14, 0.02, -Math.PI / 4),
      strich(0.2, 0.06, 0.13, -0.19), strich(0.06, 0.17, 0.2, -0.1), strich(0.2, 0.06, 0.13, 0.01), strich(0.06, 0.17, 0.06, 0.1), strich(0.2, 0.06, 0.13, 0.2),
      aufdruck(new THREE.Shape([[0, 0.075], [0.055, 0], [0, -0.075], [-0.055, 0]].map(([x, y]) => new THREE.Vector2(x, y))), -0.2, -0.32, 0xd8262e),
      aufdruck(new THREE.Shape([[0, 0.075], [0.055, 0], [0, -0.075], [-0.055, 0]].map(([x, y]) => new THREE.Vector2(x, y))), 0.2, 0.32, 0xd8262e),
    ]);
  },
  /** Zielbogen mit Karomuster und Schriftzug. Das Banner ist nach hinten geneigt, damit man es von oben lesen kann. Vorn ist +z. */
  zielbogen: () => {
    const banner: THREE.BufferGeometry[] = [kasten(3.3, 0.82, 0.12, 0, 3.15, 0, 0x17b3a4, 0.03)];
    for (let i = 0; i < 16; i++) for (const r of [0, 1]) for (const y of [3.42, 2.78]) banner.push(kasten(0.2, 0.1, 0.14, -1.5 + i * 0.2, y + r * 0.1, 0, (i + r) % 2 ? 0x20222c : 0xffffff, 0.004));
    // Buchstaben aus Balken: Mitte, Breite, Höhe, Drehung
    const balken: [number, number, number, number, number][] = [
      [-0.72, 3.25, 0.3, 0.07, 0], [-0.72, 3.03, 0.3, 0.07, 0], [-0.72, 3.14, 0.32, 0.07, 0.62], [-0.32, 3.14, 0.08, 0.29, 0], [-0.02, 3.14, 0.08, 0.29, 0],
      [0.09, 3.25, 0.24, 0.07, 0], [0.07, 3.14, 0.2, 0.06, 0], [0.09, 3.03, 0.24, 0.07, 0], [0.42, 3.14, 0.08, 0.29, 0], [0.52, 3.03, 0.26, 0.07, 0],
    ];
    const schrift = balken.map(([x, y, b, h, w]) => kasten(b, h, 0.03, 0, 0, 0, 0xfffdf2, 0.006).rotateZ(w).translate(x + 0.08, y, 0.075));
    return buendeln([
      ...[...banner, ...schrift].map((g) => g.translate(0, -3.15, 0).rotateX(-0.6).translate(0, 3.15, 0)),
      ...[-1, 1].flatMap((s) => [
        gefaerbt(new THREE.CylinderGeometry(0.13, 0.17, 3.5, 12).translate(s * 1.68, 1.75, 0), 0xd8f23a, 0.72), kasten(0.6, 0.14, 0.6, s * 1.68, 0.07, 0, 0x20304a, 0.04),
        gefaerbt(new THREE.SphereGeometry(0.2, 14, 10).translate(s * 1.68, 3.62, 0), 0xffffff, 0.85),
      ]),
    ]);
  },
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
  /** Robins Pokal, randvoll. Der Ursprung liegt am Stiel, dort greift die Hand zu. Den Schriftzug bringt nur seine Figur mit. */
  pokal: () => {
    const kelch: [number, number][] = [
      [0.115, 0.13], [0.1, 0.15], [0.05, 0.17], [0.036, 0.2], [0.036, 0.22], [0.066, 0.245], [0.036, 0.27], [0.04, 0.29], [0.1, 0.325], [0.16, 0.39], [0.19, 0.47], [0.202, 0.56], [0.224, 0.6], [0.216, 0.614], [0.19, 0.6], [0.18, 0.54],
    ];
    const henkel = (s: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
      [[0.2, 0.55], [0.29, 0.585], [0.345, 0.52], [0.32, 0.43], [0.235, 0.37], [0.13, 0.36]].map(([x, y]) => new THREE.Vector3(x * s, y, 0))), 18, 0.023, 7);
    return buendeln([
      gefaerbt(new THREE.CylinderGeometry(0.15, 0.165, 0.09, 20).translate(0, 0.045, 0), 0x3a2620, 0.8), gefaerbt(new THREE.CylinderGeometry(0.13, 0.14, 0.05, 20).translate(0, 0.113, 0), 0x54382c, 0.85),
      kasten(0.15, 0.055, 0.02, 0, 0.047, 0.158, 0xffd860, 0.006),
      gefaerbt(new THREE.LatheGeometry(kelch.map(([r, y]) => new THREE.Vector2(r, y)), 24), 0xffc42e, 0.78),
      ...[1, -1].map((s) => gefaerbt(henkel(s), 0xe8a01e, 0.85)),
      gefaerbt(new THREE.CylinderGeometry(0.2055, 0.1965, 0.105, 24, 1, true).translate(0, 0.505, 0), 0x2338b0, 0.9),
      // Schaumkrone
      gefaerbt(new THREE.CylinderGeometry(0.184, 0.18, 0.03, 20).translate(0, 0.585, 0), 0xfff6dc, 1),
      ...[0, 1, 2, 3, 4, 5].map((i) => gefaerbt(new THREE.SphereGeometry(i ? 0.066 : 0.08, 9, 7).scale(1, 0.6, 1).translate(i ? Math.cos(i * 1.257) * 0.1 : 0, 0.605, i ? Math.sin(i * 1.257) * 0.1 : 0), 0xfffaf0, 1)),
    ]).translate(0, -POKALGRIFF, 0);
  },
  /** Bastüs Büromaterial: Kuli, Büroklammer und Radierer. Die Spitze zeigt nach vorn. */
  kuli: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.052, 0.052, 0.5, 12).rotateX(Math.PI / 2), 0x2456c8, 0.8), gefaerbt(new THREE.CylinderGeometry(0.012, 0.052, 0.13, 12).rotateX(Math.PI / 2).translate(0, 0, 0.31), 0xd4d9e2, 0.8),
    gefaerbt(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10).rotateX(Math.PI / 2).translate(0, 0, -0.29), 0xd4d9e2, 0.8), kasten(0.03, 0.03, 0.27, 0, 0.066, -0.12, 0xe9edf4, 0.008),
  ]),
  bueroklammer: () => {
    const punkte = [[-0.09, 0.2], [-0.09, -0.16], [0, -0.25], [0.09, -0.16], [0.09, 0.2], [0.03, 0.28], [-0.03, 0.22], [-0.03, -0.08], [0.02, -0.14], [0.045, -0.08], [0.045, 0.14]];
    const draht = new THREE.CatmullRomCurve3(punkte.map(([x, z]) => new THREE.Vector3(x * 1.35, 0, z * 1.15)), false, 'catmullrom', 0.3);
    return buendeln([gefaerbt(new THREE.TubeGeometry(draht, 60, 0.026, 7), 0xe04848, 0.85)]);
  },
  radierer: () => buendeln([
    kasten(0.22, 0.13, 0.2, 0, 0, 0.12, 0xff9fb0, 0.04), kasten(0.22, 0.13, 0.2, 0, 0, -0.12, 0x5a86d8, 0.04), kasten(0.236, 0.146, 0.12, 0, 0, 0, 0xfaf6ea, 0.03),
  ]),
  /** Einzelner Beleg, zeigt nach vorn. Fliegt zwischen Bastü und seinem Partner hin und her. */
  beleg: () => buendeln([
    kasten(0.34, 0.46, 0.02, 0, 0, 0, 0xfffdf4, 0.006), kasten(0.24, 0.05, 0.02, 0, 0.15, 0.008, 0x3a3440, 0.004),
    ...[0.06, -0.01, -0.08].flatMap((y) => [kasten(0.14, 0.026, 0.02, -0.05, y, 0.008, 0x8a8492, 0.004), kasten(0.06, 0.026, 0.02, 0.09, y, 0.008, 0x8a8492, 0.004)]),
    kasten(0.24, 0.05, 0.02, 0, -0.165, 0.008, 0xe02a2a, 0.006),
  ]),
  schweisstropfen: () => buendeln(tropfenform().map((g, i) => gefaerbt(g, i === 2 ? 0xffffff : 0x8fdcff, 1))),
  /** Wanduhr mit zwölf Strichen, hängt über allen, die gerade Überstunden machen. Die Zeiger sind eigene Teile. */
  uhr: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.36, 0.36, 0.09, 28).rotateX(Math.PI / 2), 0xc23a34, 0.8), gefaerbt(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 28).rotateX(Math.PI / 2).translate(0, 0, 0.004), 0xfffdf4, 1),
    ...Array.from({ length: 12 }, (_, i) => kasten(i % 3 ? 0.022 : 0.04, i % 3 ? 0.045 : 0.07, 0.02, 0, 0.245, 0.055, 0x2a2430, 0.004).rotateZ((i * Math.PI) / 6)),
    ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-s * 0.62).translate(s * 0.25, 0.32, 0), 0xe8b440, 0.8)),
  ]),
  minutenzeiger: () => buendeln([kasten(0.036, 0.24, 0.02, 0, 0.1, 0, 0x2a2430, 0.006), gefaerbt(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 12).rotateX(Math.PI / 2), 0xc23a34, 0.9)]),
  stundenzeiger: () => buendeln([kasten(0.05, 0.16, 0.02, 0, 0.065, 0, 0x2a2430, 0.006)]),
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
  /** Mannshohes Hütchen von der Kartbahn. Darunter passt eine ganze Figur. */
  verkehrshut: () => {
    const r = (y: number) => 0.74 - y * 0.2;
    const ring = (von: number, bis: number, farbe: number, hell = 0.95, ab = 0) => gefaerbt(new THREE.CylinderGeometry(r(bis) + ab, r(von) + ab, bis - von, 28, 1, true).translate(0, (von + bis) / 2, 0), farbe, hell);
    return buendeln([
      kasten(1.62, 0.1, 1.62, 0, 0.05, 0, 0x2b2830, 0.045), kasten(1.5, 0.05, 1.5, 0, 0.115, 0, 0xd8501c, 0.02),
      ring(0.1, 0.72, 0xff6420), ring(0.72, 1.3, 0xfff6e8, 1, 0.012), ring(1.3, 1.86, 0xff6420), ring(1.86, 2.36, 0xfff6e8, 1, 0.012), ring(2.36, 3, 0xff6420),
      gefaerbt(new THREE.TorusGeometry(r(3) - 0.012, 0.035, 8, 24).rotateX(Math.PI / 2).translate(0, 3, 0), 0xff7a34, 1),
      gefaerbt(new THREE.CircleGeometry(r(3) - 0.02, 20).rotateX(-Math.PI / 2).translate(0, 2.98, 0), 0x4a1c10, 1),
    ]);
  },
  /** Rolle Klebeband, das Ende steht ab. */
  kleberolle: () => buendeln([
    gefaerbt(new THREE.TorusGeometry(0.2, 0.085, 10, 22).scale(1, 1, 1.5), 0xc6ccd8, 0.75), gefaerbt(new THREE.CylinderGeometry(0.135, 0.135, 0.24, 18, 1, true).rotateX(Math.PI / 2), 0x8a5a34, 1),
    kasten(0.2, 0.02, 0.22, 0.2, 0.25, 0, 0xdfe4ee, 0.006).rotateZ(0.2),
  ]),
  /** Haken am Ende des Abschleppseils. */
  haken: () => buendeln([
    gefaerbt(new THREE.TorusGeometry(0.17, 0.05, 8, 18, Math.PI * 1.45).rotateZ(-0.6).rotateY(Math.PI / 2).translate(0, 0, 0.16), 0xb8bcc8, 0.75), gefaerbt(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10).rotateX(Math.PI / 2).translate(0, 0, -0.1), 0xff7a28, 0.9),
  ]),
  /** Klohäuschen mit Herz in der Tür, groß genug für eine Figur. Vorn ist +z. */
  klohaeuschen: () => buendeln([
    kasten(1.72, 0.14, 1.72, 0, 0.07, 0, 0x4a3426, 0.03), kasten(1.5, 2.5, 1.5, 0, 1.35, 0, 0xa8743e, 0.04),
    ...[-0.5, -0.17, 0.17, 0.5].flatMap((x) => [kasten(0.03, 2.4, 0.04, x, 1.35, 0.745, 0x7a5028, 0.006), kasten(0.03, 2.4, 0.04, x, 1.35, -0.745, 0x7a5028, 0.006), kasten(0.04, 2.4, 0.03, 0.745, 1.35, x, 0x7a5028, 0.006), kasten(0.04, 2.4, 0.03, -0.745, 1.35, x, 0x7a5028, 0.006)]),
    kasten(0.98, 2.05, 0.06, 0, 1.2, 0.76, 0xc08a4c, 0.03),
    gefaerbt(new THREE.ExtrudeGeometry(herzform(0.42), { depth: 0.03, bevelEnabled: false, curveSegments: 6 }).translate(0, 1.72, 0.785), 0x2a1a14, 1), kasten(0.08, 0.2, 0.08, 0.36, 1.15, 0.81, 0xd8b050, 0.02),
    kasten(1.95, 0.13, 1.15, 0, 2.86, 0.46, 0x7a3a2a, 0.03), kasten(1.95, 0.13, 1.15, 0, 2.86, -0.46, 0x7a3a2a, 0.03), kasten(1.95, 0.16, 0.3, 0, 2.95, 0, 0x8f4632, 0.04),
  ]),
  /** Parkkralle, hält nach einem Strafzettel fest. */
  parkkralle: () => buendeln([
    gefaerbt(new THREE.TorusGeometry(0.62, 0.11, 10, 28).rotateX(Math.PI / 2).translate(0, 0.14, 0), 0xf6c21c, 0.75), kasten(0.4, 0.36, 0.34, 0, 0.22, 0.66, 0xf6c21c, 0.06), kasten(0.18, 0.16, 0.06, 0, 0.22, 0.84, 0x2c2a34, 0.03),
    ...[-1, 1].map((s) => kasten(0.16, 0.5, 0.2, s * 0.62, 0.28, 0, 0xe02a2a, 0.05)),
  ]),
  /** Streifen Klebeband kreuz und quer über den Füßen. */
  klebestreifen: () => buendeln([0, 1.05, 2.1].flatMap((w, i) => [
    gefaerbt(new THREE.CylinderGeometry(0.44, 0.6, 0.15, 20, 1, true).translate(0, 0.16 + i * 0.13, 0).rotateY(w).rotateZ((i - 1) * 0.16), [0xc6ccd8, 0xdfe4ee, 0xaeb6c6][i], 0.8),
    kasten(1.7, 0.03, 0.2, 0, 0.03 + i * 0.012, 0, [0xc6ccd8, 0xdfe4ee, 0xaeb6c6][i], 0.01).rotateY(w),
  ])),
  knoedel: () => {
    const g = new THREE.SphereGeometry(0.62, 26, 18);
    const p = g.getAttribute('position');
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const beule = 1 + 0.035 * Math.sin(v.x * 11) * Math.sin(v.y * 9 + 1) * Math.sin(v.z * 10);
      p.setXYZ(i, v.x * beule, v.y * beule, v.z * beule);
    }
    g.computeVertexNormals();
    const gruen = Array.from({ length: 16 }, (_, i) => {
      const [a, b] = [i * 2.4, Math.acos(1 - (2 * (i + 0.5)) / 16)];
      return kasten(0.09, 0.03, 0.07, 0, 0.63, 0, 0x6a9a3a, 0.008).rotateX(b).rotateY(a);
    });
    return buendeln([gefaerbt(g, 0xf2dfae, 0.78), ...gruen]);
  },
  /** Paket am Fallschirm, Boden des Pakets bei null. */
  postpaket: () => buendeln([
    ...paeckchen(1.05, 0.8, 0.9).map((g) => g.translate(0, 0.4, 0)),
    ...Array.from({ length: 8 }, (_, i) => gefaerbt(new THREE.SphereGeometry(1.15, 5, 7, (i * Math.PI) / 4, Math.PI / 4, 0, Math.PI * 0.42).scale(1, 0.8, 1).translate(0, 1.55, 0), i % 2 ? 0xfdfaf2 : 0x3a8ae8, 0.9)),
    ...Array.from({ length: 8 }, (_, i) => stange(new THREE.Vector3(Math.cos((i * Math.PI) / 4) * 0.3, 0.8, Math.sin((i * Math.PI) / 4) * 0.3), new THREE.Vector3(Math.cos((i * Math.PI) / 4) * 1.1, 1.8, Math.sin((i * Math.PI) / 4) * 1.1), 0.014, 0xf4e6c8)),
  ]),
  /** Dasselbe Paket nach der Landung, ohne Schirm. */
  paketallein: () => buendeln(paeckchen(1.05, 0.8, 0.9).map((g) => g.translate(0, 0.4, 0))),
  /** Feuerwerksrakete im Sturzflug, Spitze nach unten. */
  feuerwerksrakete: () => buendeln(feuerwerksrakete(1.7).map((g) => g.rotateX(Math.PI).translate(0, 1.7, 0))),
  /** Kleines Karussell mit gestreiftem Dach und vier Gondeln. */
  karussell: () => {
    const dach = Array.from({ length: 12 }, (_, i) => gefaerbt(new THREE.ConeGeometry(1.5, 0.75, 2, 1, true, (i * Math.PI) / 6, Math.PI / 6).translate(0, 2.35, 0), i % 2 ? 0xfdfaf2 : 0xd8322e, 0.95));
    const rand = Array.from({ length: 12 }, (_, i) => gefaerbt(new THREE.SphereGeometry(0.19, 10, 8).scale(1, 0.8, 0.6).rotateY((i * Math.PI) / 6 + Math.PI / 12 + Math.PI / 2).translate(Math.cos((i * Math.PI) / 6 + Math.PI / 12) * 1.42, 1.95, Math.sin((i * Math.PI) / 6 + Math.PI / 12) * 1.42), i % 2 ? 0xf6c93a : 0x3a8ae8, 0.9));
    return buendeln([
      gefaerbt(new THREE.CylinderGeometry(1.45, 1.55, 0.18, 32).translate(0, 0.09, 0), 0x3a4a9a, 0.9), gefaerbt(new THREE.TorusGeometry(1.5, 0.06, 6, 40).rotateX(Math.PI / 2).translate(0, 0.17, 0), 0xf6c93a, 1),
      gefaerbt(new THREE.CylinderGeometry(0.3, 0.36, 1.9, 18).translate(0, 1.05, 0), 0xf6c93a, 0.8), ...[0.5, 1.0, 1.5].map((y) => gefaerbt(new THREE.TorusGeometry(0.34, 0.05, 6, 20).rotateX(Math.PI / 2).translate(0, y, 0), 0xd8322e, 1)),
      ...dach, ...rand, gefaerbt(new THREE.SphereGeometry(0.15, 14, 10).translate(0, 2.8, 0), 0xffe08a, 1),
      ...[0, 1, 2, 3].flatMap((i) => {
        const [x, z] = [Math.cos((i * Math.PI) / 2) * 1.02, Math.sin((i * Math.PI) / 2) * 1.02];
        return [stange(new THREE.Vector3(x, 0.2, z), new THREE.Vector3(x, 1.95, z), 0.035, 0xffe08a), gefaerbt(new THREE.SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6).translate(x, 0.75, z), [0xf05a9a, 0x3ac0a0, 0xf08a2a, 0x7a5ae0][i], 0.85), gefaerbt(new THREE.TorusGeometry(0.315, 0.045, 6, 20).rotateX(Math.PI / 2).translate(x, 0.85, z), 0xfdfaf2, 1)];
      }),
    ]);
  },
  /** Halteverbotsschild auf einem Pfosten. */
  halteverbot: () => {
    const rund = (r: number, z: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(r, r, 0.04, 26).rotateX(Math.PI / 2).translate(0, 1.75, z), farbe, 1);
    return buendeln([
      gefaerbt(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 10).translate(0, 0.9, 0), 0xb0b4c0, 0.8), gefaerbt(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 14).translate(0, 0.06, 0), 0x3a3844, 0.8),
      rund(0.5, 0.03, 0xf4f4f4), rund(0.47, 0.045, 0xd8262c), rund(0.36, 0.06, 0x2a56b8), ...[1, -1].map((s) => gefaerbt(new THREE.BoxGeometry(0.72, 0.1, 0.03).rotateZ((s * Math.PI) / 4).translate(0, 1.75, 0.075), 0xd8262c, 1)),
    ]);
  },
  /** Lautsprecherturm des DJs. */
  lautsprecher: () => buendeln([0, 1].flatMap((i) => {
    const y = 0.42 + i * 0.84;
    const teller = (r: number, h: number, z: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(r, r, 0.05, 22).rotateX(Math.PI / 2).translate(0, y + h, z), farbe, 1);
    return [kasten(0.86, 0.82, 0.64, 0, y, 0, 0x2a2438, 0.05), teller(0.3, -0.08, 0.31, [0xff4ac8, 0x20e0d0][i]), teller(0.25, -0.08, 0.325, 0x15121c), teller(0.1, -0.08, 0.34, 0x8a7aa8), teller(0.1, 0.28, 0.31, [0x20e0d0, 0xff4ac8][i])];
  })),
  bierkiste: () => buendeln([
    kasten(1.7, 0.95, 1.2, 0, 0.47, 0, 0xc8501e, 0.05), kasten(1.76, 0.12, 1.26, 0, 0.9, 0, 0xe06a2a, 0.04), kasten(0.62, 0.16, 0.05, 0, 0.6, 0.6, 0x4a2010, 0.03),
    ...[-0.5, 0.5].map((x) => kasten(0.5, 0.3, 0.04, x, 0.28, 0.6, 0xe88a4a, 0.03)),
  ]),
  /** Runde Erde mit Steinen. Hier wachsen die Pflanzen. */
  beet: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.72, 0.82, 0.07, 24).translate(0, 0.03, 0), 0x5a4030, 0.9),
    ...Array.from({ length: 11 }, (_, i) => {
      const w = (i / 11) * Math.PI * 2;
      return gefaerbt(new THREE.DodecahedronGeometry(0.15 + (i % 3) * 0.03).scale(1.2, 0.7, 0.9).rotateY(i).translate(Math.cos(w) * 0.85, 0.06, Math.sin(w) * 0.85), [0x9a948e, 0x86807c, 0xaaa39a][i % 3], 0.75);
    }),
  ]),
  /** Busch, an dem die Brezeln hängen, siehe `BREZELN`. */
  brezelstrauch: () => buendeln([[0, 0.6, 0, 0.6], [0.5, 0.36, 0.2, 0.46], [-0.5, 0.38, 0.14, 0.47], [0.04, 0.34, 0.54, 0.44], [0, 0.42, -0.46, 0.46]].map(([x, y, z, r], i) =>
    gefaerbt(new THREE.IcosahedronGeometry(r, 1).rotateY(i).translate(x, y, z), [0x5fae4a, 0x4f9a42, 0x6cbc54][i % 3], 0.6))),
  brezel: () => {
    const bogen = new THREE.CatmullRomCurve3([[-0.03, -0.2], [0.13, 0.02], [0.27, 0.16], [0.17, 0.27], [0, 0.12], [-0.17, 0.27], [-0.27, 0.16], [-0.13, 0.02], [0.03, -0.2]].map(([x, y], i) => new THREE.Vector3(x, y, i === 1 ? 0.03 : i === 7 ? -0.03 : 0)));
    const unten = new THREE.CatmullRomCurve3([[0.27, 0.16], [0.3, -0.04], [0.16, -0.2], [0, -0.23], [-0.16, -0.2], [-0.3, -0.04], [-0.27, 0.16]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    return buendeln([gefaerbt(new THREE.TubeGeometry(bogen, 30, 0.05, 7), 0xd8883a, 0.85), gefaerbt(new THREE.TubeGeometry(unten, 26, 0.075, 7), 0xc8742c, 0.9),
      ...[-0.14, 0, 0.14].map((x) => kasten(0.03, 0.03, 0.03, x, -0.2 + Math.abs(x) * 0.2, 0.06, 0xffffff, 0.004))]);
  },
  /** Dorniger Busch mit prallen Knallkugeln, jede mit einer kleinen Lunte. */
  knallerbsen: () => buendeln([
    ...[[0, 0.42, 0, 0.5], [0.42, 0.26, 0.12, 0.36], [-0.4, 0.28, 0.16, 0.37], [0.02, 0.26, -0.38, 0.36]].map(([x, y, z, r], i) => gefaerbt(new THREE.IcosahedronGeometry(r, 1).rotateY(i).translate(x, y, z), [0x7a4a5a, 0x68404e, 0x8a5662][i % 3], 0.6)),
    ...[[0.04, 0.96, 0.14, 0.23], [0.5, 0.6, 0.3, 0.19], [-0.46, 0.64, 0.32, 0.2], [0.06, 0.52, 0.58, 0.21], [0.42, 0.56, -0.3, 0.17], [-0.4, 0.6, -0.26, 0.17]].flatMap(([x, y, z, r], i) => [
      gefaerbt(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), [0xff7a3a, 0xffa23a, 0xff5a3a][i % 3], 0.8),
      gefaerbt(new THREE.CylinderGeometry(0.02, 0.02, r, 5).rotateZ(0.4).translate(x - r * 0.18, y + r * 1.15, z), 0xf4ead0, 1), gefaerbt(new THREE.SphereGeometry(0.045, 6, 5).translate(x - r * 0.38, y + r * 1.62, z), 0xffe86a, 1),
    ]),
  ]),
  /** Wischmopp, der Stiel zeigt nach oben und der Ursprung ist der Griff. */
  mopp: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8).translate(0, -0.3, 0), 0xe0a85a, 0.8), gefaerbt(new THREE.CylinderGeometry(0.034, 0.034, 0.2, 8).translate(0, 0.38, 0), 0x2fa6c8, 0.85),
    kasten(0.34, 0.09, 0.13, 0, -1.06, 0, 0x2fa6c8, 0.03),
    ...Array.from({ length: 18 }, (_, i) => {
      const [x, z] = [((i % 6) - 2.5) * 0.062, (Math.floor(i / 6) - 1) * 0.055];
      return gefaerbt(new THREE.CapsuleGeometry(0.034, 0.2, 3, 7).rotateZ(x * 2.2).rotateX(-z * 6).translate(x * 1.5, -1.2 - (i % 2) * 0.03, z * 1.6), [0xffffff, 0xe6f2f6, 0xd4e6ee][i % 3], 0.75);
    }),
  ]),
  /** Aufgeklappter Laptop. Der Bildschirm zeigt nach hinten, der Deckel mit einem Smiley nach vorn (+z). */
  laptop: () => buendeln([
    kasten(0.66, 0.035, 0.44, 0, 0, 0, 0xaab0be, 0.014), kasten(0.56, 0.01, 0.22, 0, 0.02, 0.05, 0x3a3e4a, 0.004), kasten(0.18, 0.008, 0.1, 0, 0.02, -0.14, 0x8f95a4, 0.003),
    ...[
      kasten(0.66, 0.46, 0.03, 0, 0.23, 0, 0xc2c7d4, 0.014), kasten(0.58, 0.38, 0.006, 0, 0.235, -0.017, 0x9ad4ff, 0.002),
      ...[0, 1, 2].map((i) => kasten(0.3 - i * 0.06, 0.03, 0.006, -0.08 - i * 0.03, 0.33 - i * 0.08, -0.021, 0xffffff, 0.002)),
      gefaerbt(new THREE.TorusGeometry(0.062, 0.012, 6, 18, Math.PI).rotateZ(Math.PI).translate(0, 0.225, 0.017), 0xffffff, 1), ...[-0.04, 0.04].map((x) => gefaerbt(new THREE.SphereGeometry(0.016, 8, 6).translate(x, 0.27, 0.016), 0xffffff, 1)),
    ].map((g) => g.rotateX(0.3).translate(0, 0.012, 0.21)),
  ]),
  /** Klingelndes Handy: rotes Herz auf dem Bildschirm, darunter Annehmen und Ablehnen. */
  handy: () => {
    const seite = (z: number, s: number) => [
      kasten(0.27, 0.5, 0.012, 0, 0, z, 0xffe3ec, 0.004), gefaerbt(new THREE.ExtrudeGeometry(herzform(0.2), { depth: 0.01, bevelEnabled: false, curveSegments: 6 }).rotateY(s < 0 ? Math.PI : 0).translate(0, 0.09, z + s * 0.006), 0xff3f6e, 1),
      ...[[-0.065, 0xe8383c], [0.065, 0x35b858]].map(([x, f]) => gefaerbt(new THREE.CylinderGeometry(0.042, 0.042, 0.016, 14).rotateX(Math.PI / 2).translate(x, -0.15, z + s * 0.004), f, 1)),
    ];
    return buendeln([kasten(0.32, 0.58, 0.05, 0, 0, 0, 0x26242e, 0.022), ...seite(0.024, 1), ...seite(-0.024, -1)]);
  },
  /** Reckstange aus dem Park. Vorn ist +z, dorthin schwingt er sich. */
  klimmzugstange: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 10).rotateZ(Math.PI / 2).translate(0, 3, 0), 0xe4e8f0, 0.8),
    ...[-1, 1].flatMap((s) => [
      gefaerbt(new THREE.CylinderGeometry(0.075, 0.085, 3.08, 10).translate(s * 1.12, 1.54, 0), 0xf2a020, 0.72), kasten(0.32, 0.06, 0.32, s * 1.12, 0.03, 0, 0x55525e, 0.015),
      gefaerbt(new THREE.SphereGeometry(0.1, 12, 9).translate(s * 1.12, 3.08, 0), 0x2f2c38, 0.9), ...[-0.32, 0.32].map((x) => gefaerbt(new THREE.CylinderGeometry(0.058, 0.058, 0.26, 10).rotateZ(Math.PI / 2).translate(x * s, 3, 0), 0x2f2c38, 1)),
    ]),
  ]),
  /** Heikos Reck: hoch, mit dünner Stahlstange, abgespannt nach vorn und hinten. */
  reck: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.038, 0.038, 2.5, 10).rotateZ(Math.PI / 2).translate(0, RECKSTANGE, 0), 0xf2f5fa, 0.86),
    ...[-1, 1].flatMap((s) => [
      gefaerbt(new THREE.CylinderGeometry(0.07, 0.085, RECKSTANGE + 0.08, 10).translate(s * 1.25, RECKSTANGE / 2 + 0.04, 0), 0x2f6fd6, 0.72),
      gefaerbt(new THREE.CylinderGeometry(0.078, 0.078, 0.34, 10).translate(s * 1.25, RECKSTANGE - 0.42, 0), 0xfdfaf2, 0.9),
      gefaerbt(new THREE.SphereGeometry(0.1, 12, 9).translate(s * 1.25, RECKSTANGE + 0.06, 0), 0xe0382e, 0.9), kasten(0.34, 0.06, 0.34, s * 1.25, 0.03, 0, 0x55525e, 0.015),
      ...[-1, 1].map((v) => stange(new THREE.Vector3(s * 1.25, RECKSTANGE - 0.05, 0), new THREE.Vector3(s * 1.72, 0.04, v * 1.05), 0.016, 0xc8ced8)),
    ]),
  ]),
  /** Zwei Holzringe an Gurten, dazu das Gestell. Vorn ist +z, dort hängt er. */
  ringe: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.07, 0.07, 3.5, 10).rotateZ(Math.PI / 2).translate(0, RINGGESTELL, -0.16), 0x2f6fd6, 0.8),
    ...[-1, 1].flatMap((s) => [
      gefaerbt(new THREE.CylinderGeometry(0.07, 0.09, RINGGESTELL, 10).translate(s * 1.72, RINGGESTELL / 2, -0.16), 0x2f6fd6, 0.72),
      gefaerbt(new THREE.CylinderGeometry(0.079, 0.079, 0.36, 10).translate(s * 1.72, RINGGESTELL - 0.6, -0.16), 0xfdfaf2, 0.9),
      gefaerbt(new THREE.SphereGeometry(0.11, 12, 9).translate(s * 1.72, RINGGESTELL, -0.16), 0xe0382e, 0.9), kasten(0.36, 0.06, 0.5, s * 1.72, 0.03, -0.16, 0x55525e, 0.015),
      stange(new THREE.Vector3(s * RINGE.weit, RINGE.hoch + 0.18, RINGE.vorn), new THREE.Vector3(s * RINGE.weit * 0.72, RINGGESTELL, -0.16), 0.026, 0xf4ead2),
      gefaerbt(new THREE.TorusGeometry(0.17, 0.034, 8, 22).translate(s * RINGE.weit, RINGE.hoch, RINGE.vorn), 0xd99a4e, 0.8),
    ]),
  ]),
  /** Blaue Turnmatte mit hellem Rand und Griffen. */
  matte: () => buendeln([
    kasten(2.5, 0.07, 1.7, 0, 0.035, 0, 0x2f6fd6, 0.03), kasten(2.3, 0.075, 1.5, 0, 0.04, 0, 0x4a8cf0, 0.03),
    ...[-1, 1].flatMap((s) => [kasten(0.07, 0.08, 1.7, s * 0.42, 0.04, 0, 0x2f6fd6, 0.02), kasten(0.1, 0.05, 0.4, s * 1.29, 0.05, 0, 0xf4ead2, 0.02)]),
  ]),
  /** Zwölf Steine im Kreis mit vier Pfosten: der Rand eines Portals. */
  portalrand: () => buendeln([
    ...Array.from({ length: 16 }, (_, i) => {
      const w = (i / 16) * Math.PI * 2;
      return kasten(0.52, 0.2 + (i % 2) * 0.05, 0.34, 0, 0.1, 0, [0xb0a8c4, 0x9a92b0, 0xc2bad4][i % 3], 0.05).rotateY(-w + Math.PI / 2).translate(Math.cos(w) * 1.52, 0, Math.sin(w) * 1.52);
    }),
    ...[45, 135, 225, 315].flatMap((g) => {
      const w = (g * Math.PI) / 180;
      const [x, z] = [Math.cos(w) * 1.6, Math.sin(w) * 1.6];
      return [gefaerbt(new THREE.CylinderGeometry(0.13, 0.2, 0.8, 6).translate(x, 0.4, z), 0x8a82a4, 0.7), gefaerbt(new THREE.OctahedronGeometry(0.2).scale(0.8, 1.3, 0.8).translate(x, 1.02, z), 0x5cf2dc, 1)];
    }),
  ]),
  /** Jankos Reaktionen: Herz, Daumen und Lachgesicht. Vorn ist +z. */
  herzchen: () => buendeln([
    gefaerbt(new THREE.ExtrudeGeometry(herzform(0.56), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -0.035), 0xff3f62, 0.8),
    gefaerbt(new THREE.SphereGeometry(0.05, 10, 8).scale(1.3, 0.8, 0.4).rotateZ(0.7).translate(-0.17, 0.17, 0.085), 0xffffff, 1),
  ]),
  daumen: () => {
    const haut = 0xffc93c;
    return buendeln([
      gefaerbt(new RoundedBoxGeometry(0.36, 0.34, 0.24, 3, 0.09).translate(0.04, -0.08, 0), haut, 0.8),
      ...[0, 1, 2, 3].map((i) => gefaerbt(new THREE.CapsuleGeometry(0.05, 0.13, 4, 8).rotateZ(Math.PI / 2).translate(0.13, 0.055 - i * 0.09, 0.09), i % 2 ? 0xffd255 : haut, 0.82)),
      gefaerbt(new THREE.CapsuleGeometry(0.072, 0.24, 4, 10).rotateZ(0.12).translate(-0.05, 0.2, 0.02), 0xffd255, 0.85),
      kasten(0.13, 0.36, 0.28, -0.22, -0.09, 0, 0xffffff, 0.04),
    ]);
  },
  lachgesicht: () => buendeln([
    gefaerbt(new THREE.SphereGeometry(0.31, 22, 16).scale(1, 1, 0.5), 0xffd23c, 0.78),
    ...[-1, 1].map((s) => gefaerbt(new THREE.TorusGeometry(0.06, 0.02, 6, 12, Math.PI).translate(s * 0.115, 0.06, 0.14), 0x4a2c14, 1)),
    gefaerbt(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20, 1, false, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, -1, 1).rotateX(0.18).translate(0, -0.035, 0.142), 0x6a2418, 1),
    ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.045, 10, 8).scale(0.8, 1.35, 0.5).rotateZ(s * 0.5).translate(s * 0.225, 0.0, 0.125), 0x62c4ff, 1)),
  ]),
  /** Sein Filter: ein Blumenkranz, der über dem Kopf des Partners schwebt. */
  blumenkranz: () => {
    const farben = [0xff7ab0, 0xffffff, 0xffd34d, 0xb98cff, 0xff9a62];
    return buendeln([
      gefaerbt(new THREE.TorusGeometry(0.44, 0.035, 6, 30).rotateX(Math.PI / 2), 0x5aa848, 0.8),
      ...Array.from({ length: 10 }, (_, i) => {
        const w = (i / 10) * Math.PI * 2;
        const gross = i % 2 ? 0.8 : 1.05;
        const stellen = (g: THREE.BufferGeometry) => g.scale(gross, gross, gross).rotateY(w).translate(Math.sin(w) * 0.46, (i % 2) * 0.03, Math.cos(w) * 0.46);
        return [
          ...Array.from({ length: 5 }, (_b, b) => {
            const a = (b / 5) * Math.PI * 2;
            return gefaerbt(stellen(new THREE.SphereGeometry(0.062, 8, 6).scale(1, 1, 0.45).translate(Math.sin(a) * 0.075, Math.cos(a) * 0.075, 0.02)), farben[i % 5], 0.85);
          }),
          gefaerbt(stellen(new THREE.SphereGeometry(0.045, 8, 6).translate(0, 0, 0.04)), i % 5 === 2 ? 0xe0782a : 0xffc93c, 0.9),
          gefaerbt(stellen(new THREE.SphereGeometry(0.06, 7, 5).scale(0.5, 1.2, 0.3).rotateZ(1.2).translate(0.13, -0.05, -0.01)), 0x6dbb55, 0.8),
        ];
      }).flat(),
    ]);
  },
  /** Joels klare Ansage: eine Sprechblase, vorn ist +z. Den Text malt `geschosse.ts` darauf. */
  sprechblase: () => {
    const form = (rand: number) => {
      const [b, h, r] = [0.78 + rand, 0.36 + rand, 0.24 + rand];
      const s = new THREE.Shape();
      s.moveTo(-b + r, -h);
      // Der Zipfel zeigt nach unten zum Sprecher
      s.lineTo(-0.36 - rand, -h);
      s.lineTo(-0.52 - rand * 0.6, -h - 0.27 - rand * 0.6);
      s.lineTo(-0.08 + rand * 1.4, -h);
      s.lineTo(b - r, -h);
      s.quadraticCurveTo(b, -h, b, -h + r);
      s.lineTo(b, h - r);
      s.quadraticCurveTo(b, h, b - r, h);
      s.lineTo(-b + r, h);
      s.quadraticCurveTo(-b, h, -b, h - r);
      s.lineTo(-b, -h + r);
      s.quadraticCurveTo(-b, -h, -b + r, -h);
      return s;
    };
    return buendeln([
      gefaerbt(new THREE.ExtrudeGeometry(form(0.055), { depth: 0.06, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.04), 0x2a1c30, 1),
      gefaerbt(new THREE.ExtrudeGeometry(form(0), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, 0.01), 0xfffaf0, 1),
    ]);
  },
  /** Hantelscheiben links und rechts von dem, den Joel gerade hochreißt. Die Stange liegt entlang x. */
  hantel: () => buendeln([
    stange(new THREE.Vector3(-1.5, 0, 0), new THREE.Vector3(1.5, 0, 0), 0.035, 0xc8ccd8),
    ...[-1, 1].flatMap((s) => [[1.12, 0.44, 0x2c2b38], [1.24, 0.37, 0xd8322e], [1.34, 0.28, 0xf2b52a]].map(([x, r, farbe]) =>
      gefaerbt(new THREE.CylinderGeometry(r, r, 0.095, 24).rotateZ(Math.PI / 2).translate(s * x, 0, 0), farbe, 0.8))),
  ]),
  /** Tims Kusshand: ein Kussmund. Vorn ist +z. */
  kussmund: () => {
    const lippen = new THREE.Shape();
    lippen.moveTo(-0.34, 0);
    lippen.bezierCurveTo(-0.24, 0.1, -0.16, 0.22, -0.08, 0.2);
    lippen.bezierCurveTo(-0.04, 0.19, -0.02, 0.15, 0, 0.14);
    lippen.bezierCurveTo(0.02, 0.15, 0.04, 0.19, 0.08, 0.2);
    lippen.bezierCurveTo(0.16, 0.22, 0.24, 0.1, 0.34, 0);
    lippen.bezierCurveTo(0.24, -0.16, 0.12, -0.23, 0, -0.23);
    lippen.bezierCurveTo(-0.12, -0.23, -0.24, -0.16, -0.34, 0);
    const spalt = new THREE.CatmullRomCurve3([[-0.31, 0], [-0.15, 0.035], [0, 0], [0.15, 0.035], [0.31, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0.095)));
    return buendeln([
      gefaerbt(new THREE.ExtrudeGeometry(lippen, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.05, bevelSegments: 3, curveSegments: 7 }).translate(0, 0, -0.025), 0xf0304e, 0.8),
      gefaerbt(new THREE.TubeGeometry(spalt, 20, 0.024, 5), 0x8a1230, 1),
      gefaerbt(new THREE.SphereGeometry(0.045, 10, 8).scale(1.9, 0.7, 0.4).translate(-0.11, -0.12, 0.08), 0xffc0cc, 1),
    ]);
  },
  /** Sein W: ein Herz mit Schnauzer, das ein Auge zukneift. */
  zwinkerherz: () => {
    const dunkel = 0x3a1a2a;
    const schnauzer = new THREE.CatmullRomCurve3([[-0.23, 0.05], [-0.18, -0.04], [-0.09, -0.06], [0, 0], [0.09, -0.06], [0.18, -0.04], [0.23, 0.05]].map(([x, y]) => new THREE.Vector3(x, y, 0.12)));
    return buendeln([
      gefaerbt(new THREE.ExtrudeGeometry(herzform(0.86), { depth: 0.09, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 9 }).translate(0, 0, -0.045), 0xff4f8a, 0.8),
      gefaerbt(new THREE.SphereGeometry(0.06, 12, 9).scale(0.85, 1.25, 0.4).translate(-0.16, 0.17, 0.11), dunkel, 1), gefaerbt(new THREE.SphereGeometry(0.02, 8, 6).translate(-0.145, 0.2, 0.135), 0xffffff, 1),
      gefaerbt(new THREE.TorusGeometry(0.075, 0.02, 6, 12, Math.PI).rotateZ(Math.PI).translate(0.17, 0.2, 0.115), dunkel, 1),
      gefaerbt(new THREE.TubeGeometry(schnauzer, 20, 0.036, 6), 0x5a3218, 1),
      gefaerbt(new THREE.TorusGeometry(0.075, 0.02, 6, 12, Math.PI).rotateZ(Math.PI).translate(0, -0.11, 0.12), dunkel, 1),
      gefaerbt(new THREE.SphereGeometry(0.05, 10, 8).scale(1.3, 0.8, 0.4).rotateZ(0.7).translate(-0.31, 0.27, 0.1), 0xffd0e0, 1),
    ]);
  },
  /** Alter Lederkoffer mit Aufklebern. Der Griff liegt oben, vorn ist +z. */
  koffer: () => {
    const [leder, dunkel, messing] = [0xc4783a, 0x6a3a1e, 0xf0c050];
    const kleber = [[-0.2, 0.08, 0.17, 0.12, 0x2f86d0, 0.2], [0.17, 0.1, 0.15, 0.15, 0xf2cf3a, -0.24], [0.15, -0.13, 0.2, 0.1, 0xe0483a, 0.12], [-0.17, -0.12, 0.14, 0.13, 0x46a86a, -0.16]];
    return buendeln([
      kasten(0.78, 0.54, 0.26, 0, 0, 0, leder, 0.05), kasten(0.8, 0.56, 0.03, 0, 0, 0, dunkel, 0.012),
      ...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [kasten(0.13, 0.13, 0.28, x * 0.335, y * 0.215, 0, dunkel, 0.03)])),
      gefaerbt(new THREE.TorusGeometry(0.1, 0.026, 7, 14, Math.PI).translate(0, 0.27, 0), dunkel, 0.9), ...[-0.2, 0.2].map((x) => kasten(0.07, 0.08, 0.05, x, 0.24, 0.125, messing, 0.012)),
      ...[1, -1].flatMap((s) => kleber.map(([x, y, b, h, f, w]) => gefaerbt(new THREE.BoxGeometry(b, h, 0.012), f, 1).rotateZ(w).translate(s * x, y, s * 0.134))),
      ...[1, -1].map((s) => gefaerbt(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 14).rotateX(Math.PI / 2).translate(s * 0.17, 0.1, s * 0.14), 0xffffff, 1)),
      // Ein Hemdzipfel und eine Socke gucken heraus, er geht einfach nicht zu
      kasten(0.17, 0.12, 0.022, 0.24, -0.31, 0.01, 0xffffff, 0.008), kasten(0.022, 0.15, 0.1, -0.42, 0.02, 0, 0xe0483a, 0.008),
    ]);
  },
  /** Derselbe Koffer, aufgesprungen auf dem Boden. Der Deckel steht hinten hoch. */
  kofferoffen: () => {
    const [leder, dunkel, futter] = [0xc4783a, 0x6a3a1e, 0xf4dfb8];
    const schale = (): THREE.BufferGeometry[] => [
      kasten(0.94, 0.16, 0.64, 0, 0.09, 0, leder, 0.04), kasten(0.82, 0.03, 0.52, 0, 0.17, 0, futter, 0.01),
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => kasten(0.15, 0.18, 0.15, x * 0.41, 0.09, z * 0.26, dunkel, 0.03))),
    ];
    return buendeln([
      ...schale(), ...schale().map((g) => g.rotateX(Math.PI).translate(0, 0.17, 0.32).rotateX(-1.15).translate(0, 0.16, -0.32)),
      kasten(0.34, 0.09, 0.3, -0.2, 0.22, 0.04, 0xffffff, 0.03), kasten(0.3, 0.1, 0.26, 0.18, 0.22, -0.04, 0x3f86e0, 0.03), kasten(0.22, 0.08, 0.16, 0.12, 0.27, 0.13, 0xe8503a, 0.03),
    ]);
  },
  /** Kleidung aus dem Koffer, liegt flach. Die Farbe kommt je Stück dazu, deshalb ist sie hier hell. */
  hemd: () => buendeln([
    kasten(0.4, 0.05, 0.48, 0, 0, 0.02, 0xffffff, 0.02), ...[-1, 1].map((s) => kasten(0.26, 0.048, 0.19, 0, 0, 0, 0xf0f0f0, 0.02).rotateY(s * -0.5).translate(s * 0.27, 0, -0.1)),
    ...[-1, 1].map((s) => kasten(0.14, 0.03, 0.05, 0, 0, 0, 0xc4c0c8, 0.01).rotateY(s * 0.6).translate(s * 0.055, 0.028, -0.19)), ...[0, 1, 2].map((i) => kasten(0.028, 0.02, 0.028, 0, 0.028, -0.06 + i * 0.12, 0x8a8694, 0.006)),
  ]),
  socke: () => buendeln([
    kasten(0.15, 0.06, 0.3, 0, 0, -0.06, 0xffffff, 0.025), kasten(0.29, 0.06, 0.15, 0.07, 0, 0.12, 0xf4f4f4, 0.03), ...[-0.17, -0.1].map((z) => kasten(0.156, 0.064, 0.03, 0, 0, z, 0x8a8694, 0.006)),
  ]),
  badehose: () => buendeln([
    kasten(0.46, 0.055, 0.2, 0, 0, -0.1, 0xffffff, 0.02), ...[-1, 1].map((s) => kasten(0.23, 0.052, 0.27, 0, 0, 0, 0xf2f2f2, 0.02).rotateY(s * 0.12).translate(s * 0.125, 0, 0.09)),
    kasten(0.47, 0.06, 0.05, 0, 0, -0.185, 0xa8a4b0, 0.01), ...[[-0.13, -0.06], [0.12, -0.03], [-0.1, 0.12], [0.15, 0.13]].map(([x, z]) => gefaerbt(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 8).translate(x, 0.028, z), 0xa8a4b0, 1)),
  ]),
  /** Ein Stempel für Tims Reisepass: runder Abdruck mit Flugzeug. Vorn ist +z. */
  stempelmarke: () => {
    const flieger = new THREE.Shape([[0, 0.17], [0.03, 0.08], [0.17, -0.02], [0.17, -0.06], [0.03, -0.02], [0.022, -0.11], [0.07, -0.15], [0.07, -0.18], [0, -0.155], [-0.07, -0.18], [-0.07, -0.15], [-0.022, -0.11], [-0.03, -0.02], [-0.17, -0.06], [-0.17, -0.02], [-0.03, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
    return buendeln([
      gefaerbt(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 26).rotateX(Math.PI / 2), 0xfff6e2, 1),
      ...[0.28, 0.215].map((r, i) => gefaerbt(new THREE.TorusGeometry(r, i ? 0.009 : 0.022, 6, 28).translate(0, 0, 0.022), 0x2a5ac8, 1)),
      gefaerbt(new THREE.ExtrudeGeometry(flieger, { depth: 0.02, bevelEnabled: false }).rotateZ(-0.7).translate(0, 0, 0.018), 0xd8323a, 1),
    ]);
  },
  /** Rahmen des Gruppenbilds. Er steht einen Augenblick vor den beiden, dann sind sie weg. */
  bilderrahmen: () => buendeln([
    kasten(2.6, 0.24, 0.08, 0, 2.95, 0, 0xffffff, 0.03), kasten(2.6, 0.6, 0.08, 0, 0.3, 0, 0xffffff, 0.03), ...[-1.18, 1.18].map((x) => kasten(0.24, 2.8, 0.08, x, 1.6, 0, 0xffffff, 0.03)),
    gefaerbt(new THREE.ExtrudeGeometry(herzform(0.27), { depth: 0.03, bevelEnabled: false, curveSegments: 6 }).scale(1.35, 1.35, 1).translate(-0.9, 0.3, 0.04), 0xff3f62, 1),
    ...[[0.8, 0.36], [0.5, 0.2]].map(([breit, y]) => kasten(breit, 0.07, 0.03, -0.55 + breit / 2, y + 0.02, 0.045, 0xa7a0b4, 0.01)),
    // Lehnt sich nach hinten, damit man ihn von schräg oben als Bild erkennt
  ].map((g) => g.rotateX(-0.42))),
  leiterspitze: () => leiterspitze(),
} as const;
export type Requisit = keyof typeof REQUISITEN;
/** Wo die drei Brezeln am Strauch hängen: Ort, Kippung nach hinten, Drehung zur Seite. */
export const BREZELN = [[0.04, 1.14, 0.1, -1.05, 0], [0.74, 0.62, 0.42, -0.9, 0.35], [-0.7, 0.66, 0.36, -0.9, -0.35]] as const;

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

/** Kleinteile, die im Bogen zu einer Figur springen: etwa Münzen zum Dieb. */
export class Muenzregen {
  readonly netz: THREE.InstancedMesh;
  private readonly teile: { x: number; z: number; seite: number; nach: number | { x: number; z: number }; alter: number; verzug: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();

  /** `aufrecht`: Zeigt immer nach vorn, statt sich zu überschlagen. `flugzeit` in Sekunden. */
  constructor(art: Requisit = 'muenze', private readonly aufrecht = false, private readonly flugzeit = 0.55) {
    this.netz = new THREE.InstancedMesh(requisit(art), requisitenstoff, 48);
    this.netz.count = 0;
    this.netz.frustumCulled = false;
    this.netz.renderOrder = VOR_FIGUREN;
  }

  /** `nach`: eine Figur oder ein Ort, dort verteilt sich alles im Umkreis `streuung`. */
  werfen(von: { x: number; z: number }, nach: number | { x: number; z: number }, anzahl: number, streuung = 0): void {
    if (!blickfeld.ort(von.x, von.z)) return;
    for (let i = 0; i < anzahl && this.teile.length < 48; i++) {
      const [w, r] = [Math.random() * 6.28, Math.sqrt(Math.random()) * streuung];
      const ort = typeof nach === 'number' ? nach : { x: nach.x + Math.cos(w) * r, z: nach.z + Math.sin(w) * r };
      this.teile.push({ x: von.x, z: von.z, nach: ort, seite: (Math.random() - 0.5) * 1.8, alter: 0, verzug: streuung ? Math.random() * 0.05 : i * 0.035 });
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
      t.alter += dt / this.flugzeit;
      if (t.alter >= 1) {
        this.teile.splice(i, 1);
        continue;
      }
      const z = typeof t.nach === 'number' ? ortVon(t.nach) : t.nach;
      const a = t.alter;
      const quer = Math.sin(a * Math.PI) * t.seite;
      const l = Math.hypot(z.x - t.x, z.z - t.z) || 1;
      this.q.setFromEuler(new THREE.Euler(a * 14 + t.seite * 5, t.seite * 3, a * 9));
      if (this.aufrecht) this.q.setFromEuler(new THREE.Euler(-0.6, 0, Math.sin(a * 9 + t.seite * 4) * 0.35));
      this.m.makeRotationFromQuaternion(this.q);
      // Springt klein heraus und verschwindet klein beim Ziel
      if (this.aufrecht) this.m.scale(this.s.setScalar(0.95 * Math.min(1, a * 6, (1 - a) * 5)));
      this.m.setPosition(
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
