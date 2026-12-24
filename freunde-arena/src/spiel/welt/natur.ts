import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buendeln, gefaerbt } from '../aussehen/form';

type G = THREE.BufferGeometry;
const kasten = (b: number, h: number, t: number, x: number, y: number, z: number, farbe: number, rund = 0.04): G =>
  gefaerbt(new RoundedBoxGeometry(b, h, t, 2, Math.min(rund, b / 2.1, h / 2.1, t / 2.1)).translate(x, y, z), farbe, 0.82);
/** Sechseckige Säule mit harten Kanten. */
const prisma = (r: number, h: number, x: number, z: number, farbe: number, ecken = 6, spitz = 1, unten = 0.6): G => {
  const g = new THREE.CylinderGeometry(r * spitz, r, h, ecken).toNonIndexed();
  g.computeVertexNormals();
  return gefaerbt(g.translate(x, h / 2, z), farbe, unten);
};
const brocken = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, dreh: number, farbe: number, unten = 0.7): G => {
  const g = new THREE.DodecahedronGeometry(r);
  g.scale(sx, sy, sz).rotateY(dreh).computeVertexNormals();
  return gefaerbt(g.translate(x, y, z), farbe, unten);
};
const kugel = (r: number, x: number, y: number, z: number, farbe: number, unten = 0.75, sy = 1): G =>
  gefaerbt(new THREE.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x, y, z), farbe, unten);
const rohr = (r: number, r2: number, h: number, x: number, y: number, z: number, farbe: number, ecken = 10): G =>
  gefaerbt(new THREE.CylinderGeometry(r, r2, h, ecken).translate(x, y + h / 2, z), farbe, 0.75);
/** Kristall oder Eiszapfen, der schräg aus dem Boden wächst. */
const zacke = (r: number, h: number, kipp: number, nach: number, weit: number, farbe: number, ecken = 5): G => {
  const g = new THREE.ConeGeometry(r, h, ecken).toNonIndexed();
  g.translate(0, h / 2 - 0.05, 0).rotateZ(-kipp).rotateY(nach).translate(Math.cos(nach) * weit, 0, -Math.sin(nach) * weit).computeVertexNormals();
  return gefaerbt(g, farbe, 0.62);
};

/** Gebogener Palmwedel, zeigt entlang +x. */
function wedel(lang: number, breit: number, hebt: number, farbe: number): G {
  const n = 9;
  const orte: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lang * t * (1 - 0.18 * t);
    const y = hebt * Math.sin(t * 2.2) - lang * 0.62 * t * t * t;
    // Gezackter Rand wie einzelne Blattfinger
    const b = breit * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * (i % 2 ? 1 : 0.62) + 0.015;
    orte.push(x, y - b * 0.42, -b, x, y, 0, x, y - b * 0.42, b);
    if (i) for (const s of [0, 1]) ix.push(i * 3 - 3 + s, i * 3 - 2 + s, i * 3 + s, i * 3 - 2 + s, i * 3 + 1 + s, i * 3 + s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return gefaerbt(g, farbe, 0.6);
}
/** Auch für die Palme, auf die Joel geht. */
export function palme(hoch: number, krone: number, wedelzahl: number): G {
  const teile: G[] = [];
  const stufen = Math.round(hoch / 0.3);
  const neigung = (t: number) => 0.32 * hoch * 0.3 * t * t;
  for (let i = 0; i < stufen; i++) {
    const t = i / stufen;
    const r = 0.2 - 0.07 * t;
    teile.push(gefaerbt(new THREE.CylinderGeometry(r * 1.16, r * 0.9, hoch / stufen + 0.03, 8).translate(neigung(t), (t + 0.5 / stufen) * hoch, 0), i % 2 ? 0xa8804e : 0x94703f, 0.8));
  }
  for (let i = 0; i < wedelzahl; i++) {
    const w = (i / wedelzahl) * Math.PI * 2;
    teile.push(wedel(krone * (0.9 + (i % 3) * 0.1), krone * 0.24, krone * (0.24 + (i % 2) * 0.16), [0x5aa03c, 0x74b848, 0x4c9040][i % 3]).rotateY(w).translate(neigung(1), hoch, 0));
  }
  for (const w of [0.4, 2.4, 4.5]) teile.push(kugel(0.12, neigung(1) + Math.cos(w) * 0.17, hoch - 0.12, Math.sin(w) * 0.17, 0x7a4a26));
  return buendeln(teile);
}
const busch = (r: number, x: number, y: number, z: number, farbe: number): G => {
  const g = new THREE.IcosahedronGeometry(r, 1);
  return gefaerbt(g.rotateY(x * 3).translate(x, y, z), farbe, 0.62);
};
const reihe = <T>(n: number, was: (i: number, t: number) => T): T[] => Array.from({ length: n }, (_, i) => was(i, i / n));
/** Feste, aber unregelmäßig wirkende Zahl von 0 bis 1. */
const streu = (i: number): number => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };

/**
 * Selbst gebaute Landschaft. Mauerstücke sind 4 m lang und liegen entlang x, runde Teile
 * haben Radius 1 oder das angegebene Maß, damit sie genau auf die Sperrflächen passen.
 */
export const NATUR = {
  // Frostlichtung
  /** Mauer aus Eisblöcken mit Schneehaube. */
  eiswand: () => buendeln([
    ...reihe(3, (i) => kasten(1.28, 0.8, 0.94, (i - 1) * 1.33, 0.4, 0, [0x6cb4e0, 0x8accec, 0x5ca4d6][i], 0.09)),
    ...reihe(4, (i) => kasten(i === 0 || i === 3 ? 0.66 : 1.28, 0.72, 0.86, [-1.66, -0.68, 0.68, 1.66][i], 1.15, 0, [0x8accec, 0x74bae4, 0x9cd8f4, 0x68b0de][i], 0.09)),
    kasten(1.7, 0.16, 0.74, -1.08, 1.56, 0, 0xf2f8ff, 0.08), kasten(1.3, 0.14, 0.7, 1.06, 1.54, 0.02, 0xf2f8ff, 0.07), kugel(0.36, -1.1, 1.6, 0.05, 0xffffff, 0.85, 0.4),
    ...[-1.6, -0.5, 0.35, 1.3].map((x, i) => gefaerbt(new THREE.ConeGeometry(0.07, 0.3 + (i % 2) * 0.16, 6).rotateX(Math.PI).translate(x, 1.36, 0.5), 0xe4f6ff, 0.8)),
  ]),
  eiszapfen: () => buendeln([
    zacke(0.46, 2.6, 0.04, 0, 0, 0xaadcf6), ...reihe(6, (i, t) => zacke(0.34, 1.2 + (i % 3) * 0.36, 0.3 + (i % 2) * 0.14, t * 6.28, 0.36, [0x8cc8ec, 0xc4eafb, 0xa4d8f4][i % 3])),
    ...reihe(7, (_, t) => kugel(0.3, Math.cos(t * 6.28) * 0.68, 0.04, Math.sin(t * 6.28) * 0.68, 0xf4faff, 0.9, 0.6)),
  ]),
  /** 1 × 1 × 1, wird auf die Maße des Felsens gestreckt. */
  eisblock: () => buendeln([
    brocken(0.36, 1.05, 1.5, 1, -0.12, 0.3, 0.04, 0.4, 0x9cd0ee), brocken(0.26, 1.1, 1.3, 1.1, 0.24, 0.24, -0.08, 1.7, 0xb8e4f8), brocken(0.2, 1.2, 0.9, 1.2, 0.14, 0.12, 0.26, 2.6, 0x88c0e4),
    kugel(0.24, -0.12, 0.76, 0.02, 0xffffff, 0.88, 0.35), kugel(0.17, 0.25, 0.53, -0.08, 0xffffff, 0.88, 0.35), kugel(0.17, -0.36, 0.05, 0.24, 0xf6fbff, 0.9, 0.5),
  ]),
  schneemann: () => buendeln([
    kugel(0.62, 0, 0.5, 0, 0xf6faff, 0.82), kugel(0.44, 0, 1.24, 0, 0xffffff, 0.84), kugel(0.32, 0, 1.82, 0, 0xffffff, 0.86),
    gefaerbt(new THREE.ConeGeometry(0.06, 0.34, 8).rotateX(Math.PI / 2).translate(0, 1.82, 0.44), 0xff8a2a, 1), kugel(0.045, -0.11, 1.92, 0.28, 0x2a2630), kugel(0.045, 0.11, 1.92, 0.28, 0x2a2630),
    ...[1.42, 1.24, 1.06].map((y) => kugel(0.05, 0, y, 0.43, 0x2a2630)), rohr(0.24, 0.24, 0.34, 0, 2.08, 0, 0x34304a), rohr(0.4, 0.4, 0.05, 0, 2.05, 0, 0x34304a),
    ...[-1, 1].map((s) => gefaerbt(new THREE.CylinderGeometry(0.03, 0.04, 0.8, 6).rotateZ(s * -1).translate(s * 0.72, 1.46, 0), 0x6a4a30, 1)),
    gefaerbt(new THREE.TorusGeometry(0.32, 0.085, 8, 20).rotateX(Math.PI / 2).translate(0, 1.58, 0), 0xd8383a, 0.85),
  ]),
  scholle: () => { const g = new THREE.CylinderGeometry(1, 1.08, 0.12, 7).toNonIndexed(); g.computeVertexNormals(); return buendeln([gefaerbt(g, 0xe8f6ff, 0.7)]); },
  schneehaufen: () => buendeln([kugel(1, 0, 0, 0, 0xf4faff, 0.86, 0.42), kugel(0.6, 0.8, 0, 0.2, 0xffffff, 0.88, 0.4), kugel(0.5, -0.8, 0, 0.1, 0xeef6ff, 0.88, 0.36)]),
  // Palmenoase
  /** Auf dem Kampfplatz niedriger, damit die Krone niemanden verdeckt. Fuß mit Radius 1. */
  palmenfuss: () => buendeln([
    palme(2.7, 1.55, 8), ...reihe(9, (i, t) => brocken(0.3, 1, 0.75, 1, Math.cos(t * 6.28) * 0.74, 0.12, Math.sin(t * 6.28) * 0.74, i, [0xd8ae72, 0xc89a5e, 0xe4be84][i % 3])),
    ...reihe(5, (_, t) => wedel(0.5, 0.09, 0.3, 0x7cae46).rotateY(t * 6.28 + 0.5)),
  ]),
  palme: () => palme(5, 2.6, 9),
  kaktus: () => {
    const arm = (s: number, y: number, h: number) => [
      gefaerbt(new THREE.CapsuleGeometry(0.17, 0.4, 4, 10).rotateZ(Math.PI / 2).translate(s * 0.44, y, 0), 0x58984a, 0.8), gefaerbt(new THREE.CapsuleGeometry(0.17, h, 4, 10).translate(s * 0.72, y + h / 2, 0), 0x64a652, 0.75)];
    return buendeln([gefaerbt(new THREE.CapsuleGeometry(0.3, 1.9, 5, 12).translate(0, 1.1, 0), 0x5c9e4c, 0.68), ...arm(1, 1.1, 0.7), ...arm(-1, 0.8, 0.9), kugel(0.12, 0, 2.4, 0, 0xff6a9a), kugel(0.1, 0.72, 1.96, 0, 0xff6a9a)]);
  },
  /** 1 × 1 × 1, geschichteter Sandstein. */
  sandstein: () => buendeln([
    ...reihe(5, (i) => { const r = 0.5 - i * 0.05; const g = new THREE.CylinderGeometry(r * 0.94, r, 0.17, 9).toNonIndexed(); g.rotateY(i * 0.8).computeVertexNormals(); return gefaerbt(g.translate((streu(i) - 0.5) * 0.09, 0.085 + i * 0.165, (streu(i + 9) - 0.5) * 0.09), [0xd29a58, 0xe8bc7c, 0xc4844a, 0xecc890, 0xd8a464][i], 0.86); }),
    brocken(0.14, 1.2, 0.8, 1, 0.4, 0.07, 0.28, 1, 0xe0b070), brocken(0.11, 1, 0.8, 1, -0.42, 0.06, 0.24, 2, 0xcc9252),
  ]),
  krug: () => buendeln([gefaerbt(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.42, 0.34], [0.4, 0.62], [0.2, 0.86], [0.18, 1], [0.28, 1.08]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xc8683a, 0.7), gefaerbt(new THREE.TorusGeometry(0.42, 0.03, 6, 20).rotateX(Math.PI / 2).translate(0, 0.46, 0), 0x3aa8a0, 1)]),
  duene: () => buendeln([kugel(1, 0, 0, 0, 0xeccb8c, 0.9, 0.3), kugel(0.7, 0.9, 0, 0.3, 0xe6c282, 0.9, 0.28)]),
  // Glutkammer
  /** Der dunkle Kern schließt die Spalten zwischen den Säulen. */
  basaltwand: () => buendeln([kasten(4.04, 1.05, 0.76, 0, 0.52, 0, 0x3a323e, 0.01), ...reihe(16, (i) => {
    const [s, r] = [i % 8, Math.floor(i / 8)];
    return prisma(0.275, 1.15 + streu(i) * 0.75 + (r ? 0.12 : 0), -1.75 + s * 0.5, (r ? -0.24 : 0.24) + (s % 2) * 0.03, [0x564c5a, 0x4a424e, 0x625766][i % 3], 6, 0.97, 0.45);
  })]),
  basaltsaeule: () => buendeln([prisma(0.46, 2.5, 0, 0, 0x5c5260, 6, 0.96, 0.4), ...reihe(6, (i, t) => prisma(0.42, 1 + streu(i + 3) * 1.1, Math.cos(t * 6.28) * 0.58, Math.sin(t * 6.28) * 0.58, [0x4a424e, 0x564c5a, 0x665a6a][i % 3], 6, 0.96, 0.4))]),
  glutkristall: () => buendeln(reihe(6, (i, t) => zacke(0.2 + streu(i) * 0.14, 0.8 + streu(i + 5) * 1.2, i ? 0.34 : 0, t * 6.28, i ? 0.24 : 0, [0xff7a2a, 0xffb040, 0xf0501c][i % 3]))),
  felsnadel: () => buendeln([zacke(0.9, 4.6, 0.05, 0, 0, 0x4a3e48, 6), zacke(0.7, 2.8, 0.16, 1.2, 0.7, 0x3e343e, 5), zacke(0.6, 2, 0.2, 3.6, 0.8, 0x564a54, 5), zacke(0.4, 1.1, 0.3, 5.2, 0.9, 0x463a44, 5)]),
  schlacke: () => buendeln([brocken(0.5, 1.2, 0.7, 1, 0, 0.18, 0, 0.3, 0x3e343c, 0.5), brocken(0.3, 1, 0.8, 1, 0.55, 0.1, 0.2, 1, 0x4c4048, 0.5)]),
  // Seerosenteich
  /** Steinerne Laterne mit Radius 1 am Fuß. */
  steinlaterne: () => buendeln([
    prisma(1, 0.2, 0, 0, 0x9aa49a, 8, 0.94, 0.8), prisma(0.72, 0.2, 0, 0, 0xaab4a8, 8, 0.9, 0.8).translate(0, 0.18, 0), rohr(0.26, 0.34, 0.9, 0, 0.36, 0, 0x9aa49a), prisma(0.66, 0.16, 0, 0, 0xaab4a8, 6, 1.1, 0.8).translate(0, 1.24, 0),
    kasten(0.62, 0.56, 0.62, 0, 1.66, 0, 0xffe49a, 0.06), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => kasten(0.13, 0.6, 0.13, x * 0.32, 1.67, z * 0.32, 0x8a948a, 0.02)),
    prisma(0.98, 0.46, 0, 0, 0x7f8c84, 6, 0.28, 0.75).translate(0, 1.94, 0), kugel(0.14, 0, 2.46, 0, 0x9aa49a), kugel(0.3, 0.4, 2.02, 0.3, 0x6aa04c, 0.8, 0.4),
  ]),
  /** Holzzaun, 4 m lang. */
  zaun: () => buendeln([
    ...[-1.9, -0.63, 0.63, 1.9].map((x, i) => kasten(0.17, 1.02 + (i % 2) * 0.08, 0.17, x, 0.5, 0, 0xa87a4a, 0.04)), ...[0.42, 0.8].map((y, i) => kasten(4.02, 0.12, 0.09, 0, y, 0.07, i ? 0xc0905a : 0xb08250, 0.03)),
    kugel(0.24, -1.2, 0.08, 0.2, 0x58a048, 0.7, 0.9), kugel(0.2, 1.3, 0.06, 0.24, 0x68b450, 0.7, 0.9), kugel(0.06, -1.1, 0.32, 0.36, 0xffffff), kugel(0.06, 1.25, 0.26, 0.4, 0xffa0c8), kugel(0.06, -1.34, 0.24, 0.4, 0xffd84a),
  ]),
  schilf: () => buendeln(reihe(9, (i, t) => {
    const [x, z, h] = [Math.cos(t * 6.28 * 2.1) * 0.3 * streu(i + 2), Math.sin(t * 6.28 * 2.1) * 0.3 * streu(i + 4), 0.8 + streu(i) * 0.7];
    const halm = gefaerbt(new THREE.CylinderGeometry(0.018, 0.03, h, 5).translate(0, h / 2, 0), 0x6aa844, 0.6);
    const kopf = gefaerbt(new THREE.CapsuleGeometry(0.055, 0.2, 3, 7).translate(0, h, 0), 0x7a4a26, 0.85);
    return buendeln(i % 3 === 2 ? [halm] : [halm, kopf]).rotateZ((streu(i + 7) - 0.5) * 0.4).translate(x, 0, z);
  })),
  seerosenblatt: () => buendeln([gefaerbt(new THREE.CylinderGeometry(1, 0.94, 0.05, 22, 1, false, 0.35, Math.PI * 2 - 0.5), 0x5cb050, 0.7)]),
  seerose: () => buendeln([
    gefaerbt(new THREE.CylinderGeometry(1, 0.94, 0.05, 22, 1, false, 2, Math.PI * 2 - 0.5), 0x4ea04a, 0.7),
    ...[0, 1].flatMap((lage) => reihe(8 - lage * 2, (_, t) => gefaerbt(new THREE.SphereGeometry(0.2, 8, 6).scale(1.5, 0.35, 0.72).translate(0.26, 0, 0).rotateZ(0.35 + lage * 0.5).rotateY(t * 6.28 + lage * 0.4).translate(0, 0.08 + lage * 0.06, 0), lage ? 0xffd0e4 : 0xff9ac4, 0.75))),
    kugel(0.12, 0, 0.24, 0, 0xffd84a),
  ]),
  blumen: () => buendeln(reihe(7, (i, t) => {
    const [x, z, h] = [Math.cos(t * 13) * 0.42 * (0.3 + streu(i)), Math.sin(t * 13) * 0.42 * (0.3 + streu(i + 3)), 0.2 + streu(i + 6) * 0.2];
    return buendeln([gefaerbt(new THREE.CylinderGeometry(0.016, 0.02, h, 5).translate(0, h / 2, 0), 0x4c9040, 0.7), kugel(0.1, 0, h, 0, [0xffffff, 0xff8ab8, 0xffd84a, 0xa890ff][i % 4], 0.8, 0.6), kugel(0.045, 0, h + 0.05, 0, 0xffc83a)]).translate(x, 0, z);
  })),
  /** Laubbaum, blüht rosa oder grün. */
  laubbaum: () => buendeln([rohr(0.2, 0.34, 1.7, 0, 0, 0, 0x7a5638), busch(1.15, 0, 2.7, 0, 0x5aa84c), busch(0.85, 0.85, 2.3, 0.3, 0x6cb854), busch(0.8, -0.8, 2.35, -0.1, 0x4c9a46), busch(0.7, 0.1, 2.2, 0.8, 0x78c45c), busch(0.75, 0.05, 3.4, -0.1, 0x74c058)]),
  bluetenbaum: () => buendeln([rohr(0.16, 0.3, 1.6, 0, 0, 0, 0x6a4a3a), busch(1, 0, 2.5, 0, 0xf6a4c8), busch(0.78, 0.8, 2.15, 0.3, 0xffbcd8), busch(0.72, -0.75, 2.2, -0.1, 0xee90b8), busch(0.62, 0.1, 2.05, 0.75, 0xffd0e4), busch(0.66, 0, 3.15, -0.1, 0xffc4dc)]),
  // Festzelt
  zeltwand: () => buendeln([...reihe(8, (i) => gefaerbt(new THREE.CylinderGeometry(0.29, 0.29, 6, 8, 1, false, 0, Math.PI).rotateY(-Math.PI / 2).scale(1, 1, 0.42).translate(-1.75 + i * 0.5, 3, 0), i % 2 ? 0xf6f0e4 : 0x3a78c4, 0.62)), kasten(4, 0.3, 0.3, 0, 5.9, 0.02, 0xc89a5a)]),
  biertisch: () => buendeln([
    kasten(3, 0.09, 0.8, 0, 0.82, 0, 0xd8a45c, 0.03), ...[-1.1, 1.1].map((x) => kasten(0.1, 0.8, 0.6, x, 0.4, 0, 0x5a7a4c, 0.03)),
    ...[-0.75, 0.75].flatMap((z) => [kasten(3, 0.07, 0.3, 0, 0.48, z, 0xcc9850, 0.03), kasten(0.08, 0.46, 0.22, -1.1, 0.23, z, 0x5a7a4c, 0.02), kasten(0.08, 0.46, 0.22, 1.1, 0.23, z, 0x5a7a4c, 0.02)]),
    ...[[-1, 0.12], [-0.3, -0.16], [0.35, 0.14], [1.05, -0.1]].flatMap(([x, z]) => [rohr(0.11, 0.11, 0.26, x, 0.86, z, 0xffb838), kugel(0.12, x, 1.13, z, 0xfffaf0, 0.95, 0.5)]),
  ]),
  /** Lichterkette, 4 m weit durchhängend. */
  lichterkette: () => buendeln([
    ...reihe(9, (i) => { const t = i / 8; const y = -0.55 * (1 - (2 * t - 1) ** 2); return kugel(0.09, -2 + t * 4, y - 0.1, 0, [0xffe08a, 0xff9a6a, 0x9ad8ff, 0xffe08a][i % 4], 0.95); }),
    ...reihe(8, (i) => { const y = (t: number) => -0.55 * (1 - (2 * t - 1) ** 2); const [a, b] = [i / 8, (i + 1) / 8]; return gefaerbt(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 4).rotateZ(Math.PI / 2 + Math.atan2(y(b) - y(a), 0.5)).translate(-2 + (a + b) * 2, (y(a) + y(b)) / 2, 0), 0x3a2c28, 1); }),
  ]),
  /** Rundes Podest mit gestreifter Verkleidung, darauf steht ein Gast. */
  podest: () => buendeln([
    ...reihe(20, (i, t) => gefaerbt(new THREE.CylinderGeometry(1.25, 1.35, 0.8, 4, 1, true, t * 6.2832, 6.2832 / 20).translate(0, 0.4, 0), i % 2 ? 0xf6f0e4 : 0x3a78c4, 0.8)),
    rohr(1.36, 1.36, 0.12, 0, 0.78, 0, 0xd8a45c, 28),
  ]),
  /** Geschmückte Bande am Rand des Tanzbodens, 4 m lang. */
  bande: () => buendeln([kasten(4, 0.6, 0.14, 0, 0.3, 0, 0xb07a44, 0.03), kasten(4.04, 0.1, 0.24, 0, 0.64, 0, 0xd8a45c, 0.03), ...reihe(8, (i) => gefaerbt(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(-1.75 + i * 0.5, 0.56, 0.1), i % 2 ? 0xf6f0e4 : 0x3a78c4, 0.8))]),
  mast: () => buendeln([rohr(0.14, 0.17, 5.4, 0, 0, 0, 0xc89a5a), kugel(0.22, 0, 5.5, 0, 0xffd84a), ...reihe(5, (i) => gefaerbt(new THREE.TorusGeometry(0.17, 0.05, 6, 14).rotateX(Math.PI / 2 + 0.3).translate(0, 0.7 + i * 0.95, 0), i % 2 ? 0xf6f0e4 : 0x3a78c4, 0.9))]),
} as const;
export type Naturteil = keyof typeof NATUR;

const fertig = new Map<Naturteil, G>();
export function naturteil(name: Naturteil): G {
  let g = fertig.get(name);
  if (!g) fertig.set(name, (g = NATUR[name]()));
  return g;
}
