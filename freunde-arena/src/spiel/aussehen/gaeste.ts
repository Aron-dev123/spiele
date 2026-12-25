import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Grundfigur } from '../../daten/champions';
import type { Modelle } from '../modelle';
import { V, feuerwerksrakete, paeckchen, quader, rohr, stern } from './bauteile';
import { RAD, aufKopf, buendeln, gefaerbt, gitter } from './form';
import type { Aussehen } from './index';
import { cap, kopfformen } from './kopf';
import { type Feld, farbfelder, toonStoff } from './stoffe';
import { ansetzen, dreieckeBehalten, einmal } from './teile';

/** Aussehen der Gaststars: umgefärbte Grundfiguren mit eigenen Kleinteilen. Alles ist in der Grundhaltung gebaut. */
interface Bauplan {
  grund: Grundfigur;
  farben: Partial<Record<Feld, string>>;
  /** Diese Farbfelder am Rumpf fallen weg, etwa das Buch am Gürtel. */
  ohne?: readonly Feld[];
  /** Knochen und was daran hängt, in Koordinaten der Grundhaltung. */
  teile: (modelle: Modelle) => Partial<Record<'head' | 'chest' | 'spine', THREE.BufferGeometry[]>>;
  /** Gegenstände in den Händen, vom Griff aus gebaut. */
  rechts?: () => THREE.BufferGeometry[];
  links?: () => THREE.BufferGeometry[];
  steht?: string;
}

const scheibe = (r: number, dick: number, x: number, y: number, z: number, farbe: number, r2 = r) => gefaerbt(new THREE.CylinderGeometry(r2, r, dick, 28).translate(x, y, z), farbe, 0.85);
const kugel = (r: number, x: number, y: number, z: number, farbe: number, stauch = 1) => gefaerbt(new THREE.SphereGeometry(r, 18, 12).scale(1, stauch, 1).translate(x, y, z), farbe, 0.8);
/** Brillenglas als Ring vor dem Auge. */
const ring = (r: number, dick: number, x: number, y: number, z: number, farbe: number) => gefaerbt(new THREE.TorusGeometry(r, dick, 6, 20).translate(x, y, z), farbe, 1);

/** Gewölbtes Stück Stoff vor dem Bauch. */
const schuerze = (farbe: number, saum = 0xe06a86) => {
  const [stoff, rand] = [new THREE.Color(farbe), new THREE.Color(saum)];
  return gitter(24, 12, (u, v) => {
    const a = (u - 0.5) * (1.5 + v * 0.7);
    const y = 0.98 - v * 0.62;
    const r = 0.4 + v * 0.17;
    return { ort: V(Math.sin(a) * r * 1.06, y, Math.cos(a) * r * 0.94 + 0.02), farbe: v > 0.9 || u < 0.05 || u > 0.95 ? rand : stoff };
  });
};

/** Würfel mit Augen auf allen sechs Seiten. */
function wuerfelform(g: number): THREE.BufferGeometry[] {
  const h = g / 2;
  const w = g * 0.27;
  const auge = (x: number, y: number) => gefaerbt(new THREE.CylinderGeometry(g * 0.09, g * 0.09, 0.012, 12).rotateX(Math.PI / 2).translate(x, y, h), 0x241c2c, 1);
  const bilder = [[[0, 0]], [[-w, w], [w, -w]], [[-w, w], [0, 0], [w, -w]], [[-w, w], [w, w], [-w, -w], [w, -w]], [[-w, w], [w, w], [0, 0], [-w, -w], [w, -w]], [[-w, w], [w, w], [-w, 0], [w, 0], [-w, -w], [w, -w]]];
  const drehen: ((b: THREE.BufferGeometry) => THREE.BufferGeometry)[] = [
    (b) => b, (b) => b.rotateY(Math.PI / 2), (b) => b.rotateX(-Math.PI / 2), (b) => b.rotateX(Math.PI / 2), (b) => b.rotateY(-Math.PI / 2), (b) => b.rotateY(Math.PI),
  ];
  return [quader(g, g, g, 0, 0, 0, 0xfdfaf2, 0.05), ...bilder.flatMap((punkte, i) => punkte.map(([x, y]) => drehen[i](auge(x, y))))];
}
const hantel = (halb: number, farbe: number): THREE.BufferGeometry[] => [rohr(0.035, V(0, 0, -halb), V(0, 0, halb), 0xc8ccd8), ...[-1, 1].flatMap((s) => [0, 1].map((i) =>
  gefaerbt(new THREE.CylinderGeometry(0.17 - i * 0.04, 0.17 - i * 0.04, 0.08, 18).rotateX(Math.PI / 2).translate(0, 0, s * (halb + i * 0.08)), i ? 0xd8322e : farbe, 0.85)))];

/** Gelber Bauhelm mit Rippe und kurzem Schirm. */
const bauhelm = (modelle: Modelle, farbe = 0xf8c81e): THREE.BufferGeometry[] => {
  const { teile } = cap(kopfformen(modelle).schaedel, (seite) => 27 + 5 * Math.cos(seite * RAD), farbe, 2.32, 0.2);
  return [...teile, gefaerbt(new THREE.TorusGeometry(0.5, 0.06, 6, 24, Math.PI * 0.62).rotateZ(Math.PI * 0.19).rotateY(Math.PI / 2).scale(1, 0.98, 1.08).translate(0, 1.83, 0), 0xffdc5a, 0.9)];
};
/** Leuchtstreifen quer über der Brust. */
const reflektoren = () => [1.12, 0.94].map((y) => gefaerbt(new THREE.TorusGeometry(0.37, 0.022, 6, 28).scale(1.06, 0.94, 1.6).rotateX(Math.PI / 2).translate(0, y, 0.02), 0xf4f6d8, 1));

/** Kapuze im Nacken mit zwei Bändeln vorn. */
const kapuze = (farbe: number): THREE.BufferGeometry[] => [
  gefaerbt(new THREE.TorusGeometry(0.3, 0.1, 10, 26).scale(1.1, 1, 1).rotateX(Math.PI / 2 + 0.22).translate(0, 1.2, -0.05), farbe, 0.8), kugel(0.2, 0, 1.14, -0.32, farbe, 0.8),
  ...[-1, 1].map((s) => rohr(0.016, V(s * 0.1, 1.14, 0.33), V(s * 0.12, 0.92, 0.4), 0xfdfaf2)),
];
/** Cap, auf Wunsch verkehrt herum. */
const kappe = (modelle: Modelle, farbe: number, verkehrt: boolean): THREE.BufferGeometry[] =>
  cap(kopfformen(modelle).schaedel, (seite) => 27 + 5 * Math.cos(seite * RAD) * (verkehrt ? -1 : 1), farbe, 2.27, 0.26).teile.map((g) => (verkehrt ? g.rotateY(Math.PI) : g));
const kopfhoerer = (modelle: Modelle, farbe: number, polster: number): THREE.BufferGeometry[] => {
  const { schaedel } = kopfformen(modelle);
  const buegel = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => aufKopf(schaedel, i < 6 ? 90 : -90, i < 6 ? -4 + i * 15.6 : 90 - (i - 6) * 15.6, 0.09)));
  return [gefaerbt(new THREE.TubeGeometry(buegel, 32, 0.045, 7), farbe, 0.9), ...[90, -90].flatMap((s) => {
    const o = aufKopf(schaedel, s, -6, 0.05);
    return [gefaerbt(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 20).rotateZ(Math.PI / 2).translate(o.x, o.y, o.z), polster, 0.85), gefaerbt(new THREE.CylinderGeometry(0.13, 0.13, 0.17, 20).rotateZ(Math.PI / 2).translate(o.x + Math.sign(o.x) * 0.02, o.y, o.z), farbe, 0.9)];
  })];
};
/** Strickmütze mit Umschlag. */
const muetze = (modelle: Modelle, farbe: number): THREE.BufferGeometry[] => {
  const { schaedel } = kopfformen(modelle);
  const strick = (unten: number, oben: number, dicke: number, hell: number) => gitter(60, 8, (u, v) => {
    const hoch = unten + (oben - unten) * v;
    return { ort: aufKopf(schaedel, u * 360, hoch, dicke + 0.012 * Math.abs(Math.sin(u * Math.PI * 30)) * Math.cos(hoch * RAD)), farbe: new THREE.Color(farbe).multiplyScalar(hell * (0.92 + 0.12 * Math.abs(Math.sin(u * Math.PI * 30)))) };
  });
  return [strick(22, 90, 0.05, 1), strick(20, 34, 0.085, 0.84)];
};
/** Handy mit leuchtendem Bildschirm. */
const mobil = (farbe: number): THREE.BufferGeometry[] => [quader(0.2, 0.36, 0.035, 0, 0.12, 0.03, 0x24222e, 0.015), gefaerbt(new THREE.BoxGeometry(0.165, 0.3, 0.01).translate(0, 0.12, 0.05), farbe, 1), gefaerbt(new THREE.BoxGeometry(0.165, 0.3, 0.01).translate(0, 0.12, 0.01), farbe, 1)];

/** Holzpferd vom Karussell an seiner gedrehten Stange. */
function karussellpferd(): THREE.BufferGeometry[] {
  const [holz, maehne] = [0xfdfaf2, 0xf05a9a];
  return [
    rohr(0.032, V(0, -0.35, 0), V(0, 0.98, 0), 0xf6c93a), kugel(0.055, 0, 1.0, 0, 0xffe08a),
    gefaerbt(new THREE.SphereGeometry(0.19, 18, 12).scale(0.72, 0.8, 1.5).translate(0, 0.45, 0), holz, 0.85), gefaerbt(new THREE.CylinderGeometry(0.075, 0.12, 0.34, 14).rotateX(0.6).translate(0, 0.66, 0.29), holz, 0.9),
    gefaerbt(new THREE.SphereGeometry(0.1, 14, 10).scale(0.8, 0.85, 1.6).rotateX(0.45).translate(0, 0.8, 0.45), holz, 0.9), ...[-1, 1].map((s) => gefaerbt(new THREE.ConeGeometry(0.035, 0.1, 8).translate(s * 0.045, 0.92, 0.36), holz, 0.9)), ...[-1, 1].map((s) => kugel(0.02, s * 0.07, 0.83, 0.47, 0x2a2630)),
    ...[0, 1, 2, 3].map((i) => kugel(0.075, 0, 0.88 - i * 0.09, 0.3 - i * 0.055, maehne)), ...[0, 1, 2].map((i) => kugel(0.075 - i * 0.012, 0, 0.5 - i * 0.1, -0.31 - i * 0.045, maehne)),
    quader(0.3, 0.07, 0.24, 0, 0.6, 0, 0x3a8ae8, 0.03), quader(0.31, 0.2, 0.05, 0, 0.5, 0, 0xf6c93a, 0.015),
    ...[[-1, 1, 0.55], [1, 1, 0.15], [-1, -1, -0.15], [1, -1, -0.55]].map(([x, z, w]) => gefaerbt(new THREE.CylinderGeometry(0.045, 0.035, 0.34, 10).translate(0, -0.16, 0).rotateX(-w).translate(x * 0.08, 0.36, z * 0.18), holz, 0.85)),
  ];
}
/** Gläserner Krug mit Schaumkrone. */
const masskrug = (): THREE.BufferGeometry[] => [
  gefaerbt(new THREE.CylinderGeometry(0.19, 0.2, 0.42, 20).translate(0, 0.2, 0), 0xf6b02a, 0.95), gefaerbt(new THREE.TorusGeometry(0.2, 0.024, 6, 24).rotateX(Math.PI / 2).translate(0, 0.0, 0), 0xe8f0f8, 1), gefaerbt(new THREE.TorusGeometry(0.13, 0.036, 8, 20).scale(0.8, 1.1, 1).translate(0.24, 0.2, 0), 0xe8f0f8, 0.95),
  ...Array.from({ length: 9 }, (_, i) => kugel(0.085, Math.cos(i * 2.4) * 0.12, 0.43 + (i % 3) * 0.025, Math.sin(i * 2.4) * 0.12, 0xfffdf4)), kugel(0.1, 0, 0.47, 0, 0xfffdf4),
];
const teddy = (): THREE.BufferGeometry[] => [
  kugel(0.22, 0, 0.12, 0.12, 0xb8783a, 1.1), kugel(0.14, 0, 0.12, 0.23, 0xe8c08a, 1.15), kugel(0.18, 0, 0.45, 0.14, 0xb8783a), ...[-1, 1].flatMap((s) => [
    kugel(0.075, s * 0.14, 0.6, 0.12, 0xb8783a), kugel(0.045, s * 0.14, 0.6, 0.17, 0xe8c08a), kugel(0.022, s * 0.065, 0.49, 0.305, 0x2a2024), kugel(0.09, s * 0.22, 0.2, 0.2, 0xb8783a), kugel(0.1, s * 0.13, -0.08, 0.24, 0xb8783a), kugel(0.055, s * 0.13, -0.08, 0.325, 0xe8c08a),
  ]), kugel(0.08, 0, 0.41, 0.28, 0xe8c08a), kugel(0.03, 0, 0.44, 0.355, 0x2a2024), ...[-1, 1].map((s) => quader(0.12, 0.09, 0.04, s * 0.065, 0.29, 0.3, 0xf05a9a, 0.025)),
];
/** Heftpflaster, liegt quer, `g` ist die Länge. */
const pflaster = (g: number): THREE.BufferGeometry[] => [
  quader(g, g * 0.34, g * 0.06, 0, 0, 0, 0xf0b088, g * 0.03), quader(g * 0.32, g * 0.345, g * 0.075, 0, 0, 0, 0xfde4cc, g * 0.02),
  ...[-1, 1].flatMap((s) => [0.24, 0.38].flatMap((x) => [-0.08, 0.08].map((y) => gefaerbt(new THREE.CylinderGeometry(g * 0.014, g * 0.014, g * 0.066, 8).rotateX(Math.PI / 2).translate(s * g * x, g * y, 0), 0xc87a54, 1)))),
];

const PLAENE: Record<string, Bauplan> = {
  // Chiggis Mitarbeiter: Blaumann, Bauhelm und Werkzeug
  'fussvolk-1': {
    grund: 'barbar',
    farben: { '1,0': '#5a3a26', '0,1': '#3a6cb8', '1,1': '#3a6cb8', '6,0': '#2c5494', '2,1': '#2c5494', '3,0': '#f0a030', '7,1': '#3a6cb8', '3,2': '#3a3034', '7,0': '#8a8a8a' },
    teile: (modelle) => ({ head: bauhelm(modelle), chest: reflektoren() }),
    // Großer Schraubenschlüssel
    rechts: () => [
      rohr(0.045, V(0, -0.2, 0), V(0, 0.56, 0), 0xb8c0cc), gefaerbt(new THREE.TorusGeometry(0.12, 0.05, 8, 18, Math.PI * 1.5).rotateZ(-Math.PI * 0.25 + Math.PI / 2).translate(0, 0.7, 0), 0xc8d0dc, 0.85),
      gefaerbt(new THREE.TorusGeometry(0.075, 0.035, 8, 16).translate(0, -0.26, 0), 0xb8c0cc, 0.85),
    ],
  },
  'fussvolk-2': {
    grund: 'schurke',
    farben: { '1,0': '#8a4a22', '0,1': '#3a6cb8', '1,1': '#3a6cb8', '5,0': '#f0a030', '6,0': '#2c5494', '7,1': '#3a6cb8', '3,2': '#3a3034', '5,2': '#3a3034', '3,0': '#f0a030' },
    teile: (modelle) => ({ head: bauhelm(modelle), chest: reflektoren() }),
    // Vorschlaghammer
    rechts: () => [rohr(0.036, V(0, -0.26, 0), V(0, 0.62, 0), 0xa87440), quader(0.17, 0.17, 0.36, 0, 0.66, 0, 0x5a6270, 0.03), quader(0.18, 0.18, 0.05, 0, 0.66, 0.16, 0xe8492e, 0.015), quader(0.18, 0.18, 0.05, 0, 0.66, -0.16, 0xe8492e, 0.015)],
  },
  // Joels Jugendgruppe: Kapuzenpulli, Kopfhörer, Handy, Skateboard
  'jugend-1': {
    grund: 'schurke',
    farben: { '1,0': '#3a2418', '0,1': '#ff8a2a', '1,1': '#ff8a2a', '5,0': '#ff8a2a', '6,0': '#e8701a', '7,1': '#3c4a68', '3,2': '#f4f2ee', '5,2': '#3c4a68', '3,0': '#ff8a2a' },
    teile: (modelle) => ({ head: kappe(modelle, 0x2c2b38, true), chest: kapuze(0xff8a2a) }),
    rechts: () => mobil(0x5ad8ff),
  },
  'jugend-2': {
    grund: 'schurke',
    farben: { '1,0': '#e0b050', '0,1': '#28b0a0', '1,1': '#28b0a0', '5,0': '#28b0a0', '6,0': '#1e8a7e', '7,1': '#2c2b38', '3,2': '#f4f2ee', '5,2': '#2c2b38', '3,0': '#28b0a0' },
    teile: (modelle) => ({ head: kopfhoerer(modelle, 0xf4f2ee, 0xd8322e), chest: kapuze(0x28b0a0) }),
    // Skateboard
    links: () => [
      quader(0.3, 1.02, 0.045, 0, 0.12, 0, 0x7a4ac8, 0.02), quader(0.3, 0.2, 0.045, 0, 0.68, 0.045, 0x7a4ac8, 0.02, -0.4), quader(0.3, 0.2, 0.045, 0, -0.44, 0.045, 0x7a4ac8, 0.02, 0.4), quader(0.16, 0.5, 0.05, 0, 0.12, 0.004, 0xffd84a, 0.02),
      ...[-0.24, 0.48].flatMap((y) => [-1, 1].map((s) => gefaerbt(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12).rotateZ(Math.PI / 2).translate(s * 0.13, y, 0.08), 0xfff4dc, 0.9))),
    ],
  },
  'jugend-3': {
    grund: 'schurke',
    farben: { '1,0': '#8a3a22', '0,1': '#8a5ae0', '1,1': '#8a5ae0', '5,0': '#8a5ae0', '6,0': '#6a40bc', '7,1': '#8a8c98', '3,2': '#d8322e', '5,2': '#8a8c98', '3,0': '#8a5ae0' },
    teile: (modelle) => ({ head: muetze(modelle, 0xf2cc3a), chest: kapuze(0x8a5ae0) }),
    rechts: () => mobil(0xff8ad0),
  },
  'oma-hilde': {
    grund: 'magier',
    farben: { '1,0': '#d9d6de', '0,1': '#c9587c', '1,1': '#c9587c', '4,0': '#fff4ea', '5,0': '#c9587c', '3,0': '#fff4ea', '7,1': '#8a6a72', '3,2': '#7a4a3a', '6,1': '#c9587c' },
    ohne: ['2,2', '5,0', '3,0'],
    teile: () => ({
      head: [
        // Dutt mit Haarnadel, dazu die Lesebrille
        kugel(0.25, 0, 2.3, -0.12, 0xd9d6de, 0.86), ring(0.19, 0.035, 0, 2.18, -0.12, 0xb8b4c2), rohr(0.02, V(-0.32, 2.42, -0.1), V(0.32, 2.24, -0.14), 0xd8a840),
        ring(0.125, 0.02, -0.19, 1.63, 0.53, 0xd8a840), ring(0.125, 0.02, 0.19, 1.63, 0.53, 0xd8a840), rohr(0.016, V(-0.07, 1.65, 0.54), V(0.07, 1.65, 0.54), 0xd8a840),
        ...[-1, 1].map((s) => rohr(0.014, V(s * 0.31, 1.65, 0.52), V(s * 0.52, 1.68, 0.1), 0xd8a840)),
      ],
      spine: [schuerze(0xfff8ee), quader(0.26, 0.16, 0.03, 0, 0.62, 0.52, 0xf6c9d4, 0.012, -0.24)],
    }),
    // Schöpfkelle und ein Teller mit Knödel
    rechts: () => [rohr(0.028, V(0, -0.12, 0), V(0, 0.62, 0), 0xc2c6d0), gefaerbt(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.72, 0.1), 0xc2c6d0, 0.7)],
    links: () => [scheibe(0.3, 0.035, 0, 0.09, 0, 0xf6f2ea, 0.36), scheibe(0.2, 0.03, 0, 0.115, 0, 0x8a4a22), kugel(0.17, 0, 0.23, 0, 0xf2dfae)].map((g) => g.rotateZ(-Math.PI / 2).translate(0, 0.16, 0)),
  },
  'hausmeister-schorsch': {
    grund: 'barbar',
    farben: { '1,0': '#b9b2ac', '0,1': '#3f66a0', '1,1': '#c9b28a', '6,0': '#2f4d7c', '2,1': '#3f66a0', '3,0': '#d8b050', '7,1': '#3f66a0', '3,2': '#4a3a34', '7,0': '#8a8a8a' },
    teile: (modelle) => {
      const form = kopfformen(modelle).schaedel;
      const { teile } = cap(form, (seite) => 26 + 6 * Math.cos(seite * RAD), 0x4f7a3c, 2.27, 0.3);
      // Bleistift hinterm Ohr
      const ohr = aufKopf(form, 82, 14, 0.06);
      return { head: [...teile, rohr(0.024, ohr.clone().add(V(0, 0, -0.16)), ohr.clone().add(V(0, 0.02, 0.2)), 0xf0b030)] };
    },
    // Laubbläser: Motor am Griff, langes Rohr nach vorn
    rechts: () => [
      ...[quader(0.3, 0.3, 0.38, 0, -0.02, -0.12, 0xf07a1c, 0.08), quader(0.32, 0.1, 0.2, 0, -0.02, -0.14, 0x2c2a34, 0.03), rohr(0.035, V(0, 0.16, -0.24), V(0, 0.16, 0.05), 0x2c2a34),
      rohr(0.1, V(0, -0.04, 0.04), V(0, -0.1, 0.72), 0x3a3844, 0.085), rohr(0.09, V(0, -0.1, 0.72), V(0, -0.13, 0.98), 0x2c2a34, 0.13)].map((g) => g.rotateX(-Math.PI / 2)),
    ],
  },
  'frau-streng': {
    grund: 'schurke',
    farben: { '1,0': '#4a2f2a', '0,1': '#33508a', '1,1': '#f4f4f0', '5,0': '#1f2230', '6,0': '#1f2230', '7,1': '#26385f', '3,2': '#1f2230', '5,2': '#f4f4f0', '3,0': '#e0b848' },
    teile: () => ({
      head: [
        // Schirmmütze: Band, breiter Teller, lackierter Schirm
        scheibe(0.53, 0.17, 0, 2.02, -0.03, 0x22315a, 0.56), scheibe(0.56, 0.1, 0, 2.14, -0.09, 0x33508a, 0.68), scheibe(0.68, 0.08, 0, 2.22, -0.1, 0x33508a, 0.6),
        gefaerbt(new THREE.TorusGeometry(0.555, 0.022, 6, 30).rotateX(Math.PI / 2).translate(0, 1.99, -0.03), 0xe0b848, 1),
        gitter(20, 4, (u, v) => {
          const a = (u - 0.5) * 2.1;
          const r = 0.53 + v * 0.26 * Math.cos(a * 1.05) ** 0.7;
          return { ort: V(Math.sin(a) * (0.53 + v * 0.07), 1.965 - v * 0.09 - a * a * 0.03, Math.cos(a) * r), farbe: new THREE.Color(0x15161f) };
        }),
        quader(0.13, 0.13, 0.04, 0, 2.1, 0.55, 0xe0b848, 0.03),
        // Trillerpfeife
        quader(0.1, 0.065, 0.14, 0, 1.42, 0.62, 0xd4d8e2, 0.02), kugel(0.062, 0, 1.4, 0.72, 0xd4d8e2),
      ],
      chest: [quader(0.13, 0.13, 0.03, 0.2, 0.98, 0.33, 0xe0b848, 0.03)],
    }),
    // Block mit Strafzetteln und Stift
    links: () => [quader(0.36, 0.48, 0.035, 0, 0.18, 0.06, 0x2c2a34, 0.012), quader(0.31, 0.4, 0.03, 0, 0.17, 0.085, 0xfffdf4, 0.006), ...[0.28, 0.2, 0.12].map((y) => quader(0.2, 0.022, 0.01, 0, y, 0.104, 0xc83a34, 0.002)), quader(0.16, 0.05, 0.05, 0, 0.41, 0.075, 0xb8bcc8, 0.012)],
    rechts: () => [rohr(0.025, V(0, -0.1, 0), V(0, 0.24, 0), 0xc83a34), rohr(0.024, V(0, 0.24, 0), V(0, 0.32, 0), 0xf2d8a0, 0.004)],
  },
  'dj-bassbert': {
    grund: 'kapuze',
    farben: { '1,0': '#2a2030', '0,1': '#32264a', '1,1': '#8a3ae6', '5,0': '#20e0d0', '6,0': '#20e0d0', '7,1': '#20202c', '3,2': '#f4f0ff', '5,2': '#20e0d0', '3,0': '#ff4ac8' },
    teile: () => {
      // Kopfhörer über der Kapuze und eine Sonnenbrille aus einem Stück
      const buegel = new THREE.TorusGeometry(0.68, 0.06, 8, 30, Math.PI).translate(0, 1.66, 0.02);
      return {
        head: [
          gefaerbt(buegel, 0x20202c, 1), ...[-1, 1].flatMap((s) => [
            gefaerbt(new THREE.CylinderGeometry(0.23, 0.23, 0.16, 20).rotateZ(Math.PI / 2).translate(s * 0.67, 1.64, 0.02), 0xff4ac8, 0.8),
            gefaerbt(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20).rotateZ(Math.PI / 2).translate(s * 0.77, 1.64, 0.02), 0x20e0d0, 1),
          ]),
          ...[-1, 1].map((s) => quader(0.27, 0.15, 0.06, s * 0.165, 1.68, 0.53, 0x14101c, 0.05)), quader(0.12, 0.04, 0.05, 0, 1.72, 0.55, 0x14101c, 0.015),
          ...[-1, 1].map((s) => quader(0.09, 0.022, 0.01, s * 0.13, 1.715, 0.563, 0x20e0d0, 0.004)),
        ],
      };
    },
    // Schallplatte
    rechts: () => [
      gefaerbt(new THREE.CylinderGeometry(0.33, 0.33, 0.022, 30).translate(0.3, 0, 0), 0x17141f, 0.9), gefaerbt(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 20).translate(0.3, 0, 0), 0xff4ac8, 0.9),
      gefaerbt(new THREE.TorusGeometry(0.22, 0.008, 4, 30).rotateX(Math.PI / 2).translate(0.3, 0.012, 0), 0x4a4458, 1),
    ],
  },
  'zauber-zenzi': {
    grund: 'magier',
    farben: { '1,0': '#e8b84a', '0,1': '#5a2a9c', '1,1': '#5a2a9c', '4,0': '#f6c93a', '5,0': '#7a3ac8', '3,0': '#f6c93a', '7,1': '#2a1c44', '3,2': '#2a1c44', '6,1': '#7a3ac8' },
    ohne: ['2,2'],
    teile: () => ({
      head: [
        // Zylinder mit Band und Stern
        scheibe(0.78, 0.05, 0, 2.06, -0.04, 0x241a38), scheibe(0.5, 0.56, 0, 2.34, -0.04, 0x2e2248, 0.55), scheibe(0.53, 0.14, 0, 2.17, -0.04, 0xd83a8a, 0.515), scheibe(0.55, 0.03, 0, 2.63, -0.04, 0x241a38),
        gefaerbt(stern(0.14, 0.03).translate(0, 2.42, 0.485), 0xf6c93a, 1),
      ],
      chest: [quader(0.17, 0.12, 0.05, -0.11, 1.2, 0.35, 0xd83a8a, 0.03, 0.1), quader(0.17, 0.12, 0.05, 0.11, 1.2, 0.35, 0xd83a8a, 0.03, 0.1), kugel(0.055, 0, 1.2, 0.38, 0xf6c93a)],
    }),
    // Zauberstab mit Funkenstern, links ein Fächer Karten
    rechts: () => [rohr(0.03, V(0, -0.15, 0), V(0, 0.62, 0), 0x241a38), rohr(0.032, V(0, 0.52, 0), V(0, 0.64, 0), 0xfdfaf2), gefaerbt(stern(0.17, 0.05).translate(0, 0.78, -0.025), 0xffe26a, 1)],
    links: () => [-0.5, -0.17, 0.17, 0.5].map((w, i) => gefaerbt(new THREE.BoxGeometry(0.2, 0.32, 0.012).translate(0, 0.3, i * 0.014).rotateZ(w), i % 2 ? 0xf4e8ff : 0xffffff, 0.95)),
  },
  'tante-trude': {
    grund: 'magier',
    farben: { '1,0': '#c8643a', '0,1': '#e8a23a', '1,1': '#e8a23a', '4,0': '#5a8a8a', '5,0': '#5a8a8a', '3,0': '#5a8a8a', '7,1': '#8a4a5a', '3,2': '#6a4a3a', '6,1': '#e8a23a' },
    ohne: ['2,2', '5,0', '3,0'],
    teile: (modelle) => {
      const form = kopfformen(modelle).schaedel;
      // Lockenwickler in Reihen über den Kopf, dazu eine Schmetterlingsbrille
      const wickler = [[0, 62, 0.02], [-34, 50, 0], [34, 50, 0], [-68, 40, 0], [68, 40, 0], [0, 88, 0.02], [180, 62, 0], [140, 50, 0], [-140, 50, 0]].flatMap(([seite, hoch, dicke]) => {
        const o = aufKopf(form, seite, hoch, 0.1 + dicke);
        const quer = V(Math.cos(seite * RAD), 0, -Math.sin(seite * RAD)).multiplyScalar(0.17);
        return [rohr(0.105, o.clone().sub(quer), o.clone().add(quer), 0xf07ab0), rohr(0.045, o.clone().sub(quer.clone().multiplyScalar(1.12)), o.clone().add(quer.clone().multiplyScalar(1.12)), 0xffd0e4)];
      });
      return {
        head: [
          ...wickler,
          ...[-1, 1].flatMap((s) => [
            gefaerbt(new THREE.TorusGeometry(0.13, 0.028, 6, 20).scale(1.12, 0.86, 1).translate(s * 0.18, 1.65, 0.535), 0x3aa8a0, 1), quader(0.12, 0.045, 0.03, s * 0.33, 1.76, 0.51, 0x3aa8a0, 0.012),
            rohr(0.014, V(s * 0.33, 1.7, 0.5), V(s * 0.52, 1.7, 0.1), 0x3aa8a0),
          ]), rohr(0.02, V(-0.06, 1.66, 0.55), V(0.06, 1.66, 0.55), 0x3aa8a0),
        ],
        spine: [schuerze(0x7ac0b8)],
      };
    },
    // Verstaubte Kiste vom Keller, aus der es leuchtet, und ein Staubwedel
    links: () => [
      quader(0.62, 0.42, 0.44, 0, 0.12, 0.2, 0xb08050, 0.03), quader(0.66, 0.06, 0.48, 0, 0.32, 0.2, 0x8a6038, 0.02), quader(0.5, 0.05, 0.32, 0, 0.35, 0.2, 0xffe88a, 0.02), quader(0.08, 0.4, 0.46, 0, 0.12, 0.2, 0xe8d8b0, 0.01),
      gefaerbt(stern(0.15, 0.05).translate(0.08, 0.5, 0.2), 0xffd23a, 1),
    ],
    rechts: () => [rohr(0.03, V(0, -0.15, 0), V(0, 0.32, 0), 0x8a5a30), ...Array.from({ length: 9 }, (_, i) => kugel(0.13, Math.cos(i * 2.4) * 0.1, 0.4 + (i % 3) * 0.13, Math.sin(i * 2.4) * 0.1, [0xf07ab0, 0xf8a8cc, 0xe05a98][i % 3]))],
  },
  'wuerfel-willi': {
    grund: 'ritter',
    farben: { '1,0': '#5a3a24', '0,1': '#fdfaf2', '1,1': '#2a6a4a', '4,0': '#e8b83a', '5,0': '#2a6a4a', '6,0': '#fdfaf2', '3,0': '#e8b83a', '7,1': '#2c2a38', '3,2': '#1c1a24', '6,1': '#2a6a4a', '2,2': '#2a6a4a' },
    teile: () => ({
      head: [
        // Durchsichtig grüner Augenschirm am Stirnband
        gefaerbt(new THREE.TorusGeometry(0.56, 0.05, 8, 34).rotateX(Math.PI / 2 + 0.12).translate(0, 1.92, 0), 0x1c5a3a, 1),
        gitter(20, 4, (u, v) => {
          const a = (u - 0.5) * 2.4;
          const r = 0.56 + v * 0.34 * Math.cos(a * 0.9) ** 0.7;
          return { ort: V(Math.sin(a) * (0.56 + v * 0.1), 1.9 - v * 0.05 - a * a * 0.03, Math.cos(a) * r), farbe: new THREE.Color(0x3ad07a) };
        }),
        // Schnurrbart
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.1, 12, 8).scale(1.5, 0.55, 0.6).rotateZ(s * -0.3).translate(s * 0.12, 1.43, 0.53), 0x5a3a24, 0.8)),
      ],
      chest: [quader(0.17, 0.1, 0.05, -0.1, 1.2, 0.36, 0xd8322e, 0.03), quader(0.17, 0.1, 0.05, 0.1, 1.2, 0.36, 0xd8322e, 0.03), kugel(0.05, 0, 1.2, 0.39, 0xa82220)],
    }),
    rechts: () => wuerfelform(0.42).map((g) => g.rotateY(0.5).rotateX(0.35).translate(0, 0.3, 0.04)),
    links: () => wuerfelform(0.34).map((g) => g.rotateY(-0.4).rotateX(-0.3).translate(0, 0.27, 0.04)),
  },
  'standl-susi': {
    grund: 'schurke',
    farben: { '1,0': '#d8963a', '0,1': '#fdf4e0', '1,1': '#e8c23a', '5,0': '#4a8a3a', '6,0': '#4a8a3a', '7,1': '#4a6a9a', '3,2': '#8a5a34', '5,2': '#4a8a3a', '3,0': '#d8963a' },
    teile: () => ({
      head: [
        // Strohhut mit Band, dazu zwei Zöpfe
        gitter(34, 5, (u, v) => {
          const a = u * Math.PI * 2;
          const r = 0.5 + v * 0.5;
          return { ort: V(Math.sin(a) * r, 2.02 + Math.sin(a * 3) * 0.03 * v - v * v * 0.1, Math.cos(a) * r - 0.04), farbe: new THREE.Color(v > 0.8 ? 0xd8a83a : 0xf0cc6a) };
        }),
        scheibe(0.54, 0.3, 0, 2.15, -0.04, 0xf0cc6a, 0.46), scheibe(0.555, 0.1, 0, 2.07, -0.04, 0x4a8a3a, 0.545), kugel(0.46, 0, 2.28, -0.04, 0xf0cc6a, 0.24),
        ...[0, 1, 2, 3, 4].map((i) => kugel(0.055, Math.cos(i * 1.257) * 0.09 + 0.36, 2.1 + Math.sin(i * 1.257) * 0.09, 0.44, 0xfffdf6)), kugel(0.055, 0.36, 2.1, 0.47, 0xf6b93a),
        ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => kugel(0.115 - i * 0.012, s * (0.52 + i * 0.02), 1.5 - i * 0.15, 0.08 + i * 0.03, 0xd8963a, 0.9))),
      ],
      spine: [schuerze(0x5aa04a)],
    }),
    // Korb voller Äpfel und ein Preisschild
    links: () => [
      scheibe(0.34, 0.3, 0, 0.1, 0.1, 0xb8803a, 0.42), gefaerbt(new THREE.TorusGeometry(0.42, 0.04, 8, 24).rotateX(Math.PI / 2).translate(0, 0.25, 0.1), 0xd8a052, 1),
      ...[[0, 0.36, 0.1], [0.2, 0.32, 0.18], [-0.2, 0.32, 0.16], [0.08, 0.32, -0.1], [-0.12, 0.32, -0.06], [0, 0.33, 0.32]].map(([x, y, z], i) => kugel(0.13, x, y, z, [0xd8322e, 0x7ab83a, 0xe8542e][i % 3], 0.92)),
    ],
    rechts: () => [rohr(0.028, V(0, -0.15, 0), V(0, 0.55, 0), 0x8a5a34), quader(0.52, 0.36, 0.04, 0, 0.7, 0, 0xfffaea, 0.02), quader(0.46, 0.3, 0.05, 0, 0.7, 0, 0xd8322e, 0.015),
      ...[1, -1].flatMap((s) => [quader(0.05, 0.05, 0.06, -s * 0.07, 0.7 + s * 0.07, 0.004 * s, 0xffffff, 0.01)]), gefaerbt(new THREE.BoxGeometry(0.035, 0.24, 0.062).rotateZ(-0.6).translate(0, 0.7, 0), 0xffffff, 1)],
  },
  'onkel-baldrian': {
    grund: 'barbar',
    farben: { '1,0': '#8a6a4a', '0,1': '#6a78b8', '1,1': '#6a78b8', '6,0': '#4a5896', '2,1': '#4a5896', '3,0': '#e8dcc0', '7,1': '#8e9ad0', '3,2': '#c8a8a0', '7,0': '#e8dcc0' },
    teile: () => ({
      head: [
        // Zipfelmütze, der Zipfel hängt zur Seite
        gefaerbt(new THREE.TorusGeometry(0.55, 0.1, 10, 30).rotateX(Math.PI / 2 - 0.1).translate(0, 2.0, -0.02), 0xf4f0e6, 0.9),
        ...[0, 1, 2, 3, 4, 5].map((i) => kugel(0.52 - i * 0.075, i * i * 0.026, 2.08 + i * 0.15 - i * i * 0.017, -0.04, i % 2 ? 0x8e9ad0 : 0x5a68aa, 0.72)), kugel(0.14, 0.86, 2.2, -0.04, 0xf4f0e6),
        // Halb zugefallene Augen
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.105, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(0.25).translate(s * 0.19, 1.665, 0.43), 0xe8b48e, 1)),
      ],
    }),
    // Tasse Tee mit Untertasse, rechts eine Wärmflasche
    links: () => [scheibe(0.24, 0.03, 0, 0.06, 0.06, 0xf4f0e6), scheibe(0.13, 0.2, 0, 0.18, 0.06, 0xf4f0e6, 0.18), scheibe(0.16, 0.012, 0, 0.275, 0.06, 0xb8742a), gefaerbt(new THREE.TorusGeometry(0.07, 0.022, 6, 14).translate(0.2, 0.19, 0.06), 0xf4f0e6, 1)],
    rechts: () => [quader(0.34, 0.48, 0.14, 0, -0.22, 0.02, 0xd8584a, 0.06), quader(0.13, 0.12, 0.09, 0, 0.06, 0.02, 0xd8584a, 0.03), scheibe(0.06, 0.06, 0, 0.14, 0.02, 0xf4f0e6), ...[-0.08, 0, 0.08].map((x) => quader(0.025, 0.36, 0.16, x, -0.22, 0.02, 0xb84438, 0.01))],
  },
  'trainer-torsten': {
    grund: 'schurke',
    farben: { '1,0': '#2c2430', '0,1': '#d8322e', '1,1': '#d8322e', '5,0': '#fdfaf2', '6,0': '#a82220', '7,1': '#d8322e', '3,2': '#fdfaf2', '5,2': '#fdfaf2', '3,0': '#fdfaf2' },
    teile: () => ({
      head: [
        gefaerbt(new THREE.TorusGeometry(0.545, 0.075, 8, 34).scale(1, 1, 1.5).rotateX(Math.PI / 2 + 0.1).translate(0, 1.93, 0), 0xfdfaf2, 1), gefaerbt(new THREE.TorusGeometry(0.558, 0.072, 8, 34).scale(1, 1, 0.5).rotateX(Math.PI / 2 + 0.1).translate(0, 1.93, 0), 0xd8322e, 1),
        quader(0.3, 0.05, 0.04, 0, 1.425, 0.535, 0x2c2430, 0.02),
      ],
      // Stoppuhr am Band
      chest: [rohr(0.018, V(-0.2, 1.24, 0.24), V(0, 0.92, 0.37), 0xf6c93a), rohr(0.018, V(0.2, 1.24, 0.24), V(0, 0.92, 0.37), 0xf6c93a), gefaerbt(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 18).rotateX(Math.PI / 2).translate(0, 0.86, 0.38), 0xc8ccd8, 1), gefaerbt(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 18).rotateX(Math.PI / 2).translate(0, 0.86, 0.383), 0xffffff, 1)],
    }),
    rechts: () => hantel(0.26, 0x3a3844), links: () => hantel(0.26, 0x3a3844),
  },
  'opa-alfons': {
    grund: 'barbar',
    farben: { '1,0': '#e4e0da', '0,1': '#fdfaf2', '1,1': '#fdfaf2', '6,0': '#7a4a2a', '2,1': '#7a4a2a', '3,0': '#4a7a3a', '7,1': '#7a5a3a', '3,2': '#4a3224', '7,0': '#c8a060' },
    teile: () => ({
      head: [
        // Filzhut mit Kordel und Feder
        gitter(34, 4, (u, v) => {
          const a = u * Math.PI * 2;
          const r = 0.52 + v * 0.24;
          return { ort: V(Math.sin(a) * r, 2.03 + v * v * 0.07 * (1 - Math.cos(a)), Math.cos(a) * r - 0.03), farbe: new THREE.Color(0x4a6a3a) };
        }),
        scheibe(0.55, 0.42, 0, 2.22, -0.03, 0x557844, 0.4), scheibe(0.565, 0.09, 0, 2.08, -0.03, 0xd8b050, 0.55),
        ...[0, 1, 2, 3].map((i) => gefaerbt(new THREE.SphereGeometry(0.1, 8, 6).scale(0.45, 1.5, 0.9).rotateX(-0.3).translate(0.52, 2.25 + i * 0.13, -0.05 - i * 0.05), i % 2 ? 0xf4f0e6 : 0xd8584a, 0.9)),
        // Weißer Rauschebart
        ...[[-0.2, 1.38, 0.42, 0.17], [0.2, 1.38, 0.42, 0.17], [0, 1.32, 0.48, 0.2], [-0.12, 1.2, 0.46, 0.15], [0.12, 1.2, 0.46, 0.15], [0, 1.08, 0.45, 0.13]].map(([x, y, z, r]) => kugel(r, x, y, z, 0xf0ece6, 0.95)),
      ],
      chest: [-1, 1].map((s) => rohr(0.035, V(s * 0.17, 0.62, 0.42), V(s * 0.19, 1.24, 0.3), 0x7a4a2a)),
    }),
    // Knotiger Gehstock
    rechts: () => [rohr(0.045, V(0, -0.72, 0), V(0, 0.2, 0), 0x7a5230, 0.055), gefaerbt(new THREE.TorusGeometry(0.13, 0.05, 8, 16, Math.PI).translate(0, 0.2, 0.0).rotateY(Math.PI / 2).translate(0, 0, 0.13), 0x7a5230, 1), kugel(0.065, 0.02, -0.3, 0, 0x64421f)],
  },
  'turnlehrerin-tina': {
    grund: 'schurke',
    farben: { '1,0': '#b8542a', '0,1': '#2ab89a', '1,1': '#2ab89a', '5,0': '#fdfaf2', '6,0': '#1c8a74', '7,1': '#1c4a6a', '3,2': '#fdfaf2', '5,2': '#fdfaf2', '3,0': '#f6c93a' },
    teile: () => ({
      head: [
        // Pferdeschwanz, Stirnband, Pfeife
        kugel(0.17, 0, 2.02, -0.56, 0xf6c93a, 0.8), ...[0, 1, 2, 3, 4].map((i) => kugel(0.2 - i * 0.022, 0, 2.02 - i * 0.17 - i * i * 0.012, -0.7 - Math.sin(i * 0.8) * 0.12, 0xb8542a, 1.1)),
        gefaerbt(new THREE.TorusGeometry(0.55, 0.055, 8, 34).scale(1, 1, 1.5).rotateX(Math.PI / 2 + 0.12).translate(0, 1.92, 0), 0xf6c93a, 1),
        quader(0.1, 0.065, 0.14, 0, 1.42, 0.62, 0xf07a3a, 0.02), kugel(0.062, 0, 1.4, 0.72, 0xf07a3a),
      ],
      chest: [quader(0.26, 0.03, 0.02, 0, 1.08, 0.375, 0xfdfaf2, 0.008), quader(0.26, 0.03, 0.02, 0, 1.0, 0.38, 0xfdfaf2, 0.008)],
    }),
    // Springseil in der einen, Gymnastikball in der anderen Hand
    links: () => [kugel(0.34, 0, 0.36, 0.1, 0xf07a3a), gefaerbt(new THREE.TorusGeometry(0.342, 0.02, 6, 30).rotateX(0.5).translate(0, 0.36, 0.1), 0xfdfaf2, 1)],
    rechts: () => [rohr(0.04, V(0, -0.14, 0), V(0, 0.16, 0), 0xf6c93a), gefaerbt(new THREE.TorusGeometry(0.26, 0.022, 6, 26).scale(0.7, 1.2, 1).translate(0, -0.42, 0), 0xfdfaf2, 1), gefaerbt(new THREE.TorusGeometry(0.22, 0.022, 6, 26).scale(0.7, 1.2, 1).rotateY(0.6).translate(0, -0.38, 0.02), 0xe8e0d0, 1)],
  },
  'postbote-paul': {
    grund: 'schurke',
    farben: { '1,0': '#6a4428', '0,1': '#2f62a8', '1,1': '#eaf0f8', '5,0': '#1f3f72', '6,0': '#1f3f72', '7,1': '#34425c', '3,2': '#2c2a34', '5,2': '#eaf0f8', '3,0': '#e85a3a' },
    teile: (modelle) => ({
      head: [
        ...kappe(modelle, 0x2f62a8, false),
        // Briefumschlag als Abzeichen an der Mütze, dazu ein Schnurrbart
        quader(0.24, 0.16, 0.03, 0, 2.12, 0.53, 0xfffdf4, 0.012, -0.32), ...[-1, 1].map((s) => gefaerbt(new THREE.BoxGeometry(0.14, 0.018, 0.012).rotateZ(s * 0.62).translate(s * 0.055, 2.135, 0.555), 0xe85a3a, 1)),
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.1, 12, 8).scale(1.5, 0.5, 0.6).rotateZ(s * -0.22).translate(s * 0.12, 1.42, 0.53), 0x6a4428, 0.8)),
      ],
      // Umhängetasche voller Briefe
      chest: [rohr(0.035, V(-0.26, 1.26, 0.2), V(0.1, 0.86, 0.42), 0xb8402a), rohr(0.035, V(0.1, 0.86, 0.42), V(0.42, 0.62, 0.22), 0xb8402a)],
      spine: [
        quader(0.3, 0.42, 0.5, 0.56, 0.46, 0.06, 0xe85a3a, 0.06), quader(0.33, 0.2, 0.53, 0.56, 0.58, 0.06, 0xc8482e, 0.05), quader(0.05, 0.07, 0.1, 0.73, 0.5, 0.06, 0xf6d050, 0.015),
        ...[-0.14, 0, 0.13].map((z, i) => gefaerbt(new THREE.BoxGeometry(0.2, 0.24, 0.025).rotateX((i - 1) * 0.16).translate(0.55, 0.74 + (i % 2) * 0.05, 0.06 + z), [0xfffdf4, 0xf4e6c8, 0xdfeaff][i], 0.95)),
      ],
    }),
    links: () => paeckchen(0.56, 0.42, 0.46).map((g) => g.translate(0, 0.14, 0.22)),
    rechts: () => [quader(0.34, 0.24, 0.02, 0, 0.16, 0.05, 0xfffdf4, 0.006), quader(0.06, 0.07, 0.024, 0.11, 0.22, 0.05, 0xe85a3a, 0.004), ...[0.15, 0.1].map((y) => quader(0.14, 0.014, 0.024, -0.02, y, 0.05, 0x5a6a88, 0.002))],
  },
  'feuerwerkerin-fina': {
    grund: 'schurke',
    farben: { '1,0': '#d8482a', '0,1': '#34303c', '1,1': '#f08a2a', '5,0': '#f08a2a', '6,0': '#25222c', '7,1': '#4a4552', '3,2': '#1f1c24', '5,2': '#f08a2a', '3,0': '#f6c93a' },
    teile: () => ({
      head: [
        // Schutzbrille auf der Stirn, wilder Dutt mit angesengter Spitze
        gefaerbt(new THREE.TorusGeometry(0.555, 0.04, 8, 34).rotateX(Math.PI / 2 + 0.16).translate(0, 1.95, 0), 0x2a2630, 1),
        ...[-1, 1].flatMap((s) => [gefaerbt(new THREE.CylinderGeometry(0.155, 0.165, 0.12, 20).rotateX(Math.PI / 2 - 0.35).translate(s * 0.18, 2.0, 0.53), 0xc88a3a, 0.9), gefaerbt(new THREE.CylinderGeometry(0.12, 0.12, 0.13, 20).rotateX(Math.PI / 2 - 0.35).translate(s * 0.18, 2.003, 0.54), 0x7ae0ff, 1)]),
        ...Array.from({ length: 8 }, (_, i) => { const a = i * 2.4; return gefaerbt(new THREE.ConeGeometry(0.12, 0.42, 7).translate(0, 0.2, 0).rotateX(0.35 + (i % 3) * 0.25).rotateY(a).translate(0, 2.2, -0.16), i % 3 ? 0xd8482a : 0xf07a2a, 0.9); }),
        // Ruß auf der Wange
        gefaerbt(new THREE.SphereGeometry(0.075, 10, 8).scale(1.3, 0.7, 0.25).rotateY(0.6).translate(0.335, 1.49, 0.375), 0x6a4c48, 1),
      ],
      // Gurt mit kleinen Raketen quer über der Brust
      chest: [rohr(0.05, V(-0.27, 1.24, 0.22), V(0.27, 0.72, 0.4), 0x7a4a2a), ...[0, 1, 2].flatMap((i) => {
        const [x, y, z] = [-0.16 + i * 0.16, 1.13 - i * 0.15, 0.37 + i * 0.035];
        return [gefaerbt(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12).translate(x, y, z), [0xe83a4a, 0x3a8ae8, 0x4ac86a][i], 0.95), gefaerbt(new THREE.ConeGeometry(0.06, 0.1, 12).translate(x, y + 0.15, z), 0xf6d050, 0.95)];
      })],
    }),
    rechts: () => feuerwerksrakete(1),
    // Wunderkerze
    links: () => [rohr(0.016, V(0, -0.12, 0), V(0, 0.5, 0), 0x8a8692), gefaerbt(stern(0.2, 0.05).translate(0, 0.56, -0.02), 0xffe88a, 1), gefaerbt(stern(0.13, 0.05).rotateZ(0.6).translate(0, 0.56, 0.02), 0xffffff, 1)],
  },
  'karussell-kalle': {
    grund: 'barbar',
    farben: { '1,0': '#3a2a24', '0,1': '#fdfaf2', '1,1': '#d8322e', '6,0': '#2f3f88', '2,1': '#2f3f88', '3,0': '#f6c93a', '7,1': '#2f3f88', '3,2': '#2c2a34', '7,0': '#f6c93a' },
    teile: () => ({
      head: [
        // Flacher Strohhut mit rotem Band und ein gezwirbelter Bart
        scheibe(0.8, 0.045, 0, 2.03, -0.03, 0xf4dc98), scheibe(0.54, 0.26, 0, 2.17, -0.03, 0xf4dc98, 0.53), scheibe(0.55, 0.12, 0, 2.1, -0.03, 0xd8322e, 0.547),
        ...[-1, 1].flatMap((s) => [gefaerbt(new THREE.SphereGeometry(0.1, 12, 8).scale(1.6, 0.6, 0.6).rotateZ(s * 0.18).translate(s * 0.13, 1.43, 0.53), 0x3a2a24, 0.8), gefaerbt(new THREE.TorusGeometry(0.06, 0.026, 6, 14, Math.PI * 1.4).rotateZ(s > 0 ? -1.2 : 0.5).translate(s * 0.31, 1.49, 0.49), 0x3a2a24, 1)]),
      ],
      chest: [
        // Hosenträger, Fliege und ein Fahrchip an der Kette
        ...[-1, 1].map((s) => rohr(0.04, V(s * 0.17, 0.62, 0.42), V(s * 0.2, 1.25, 0.28), 0x2f3f88)), quader(0.17, 0.11, 0.05, -0.1, 1.2, 0.36, 0xf6c93a, 0.03), quader(0.17, 0.11, 0.05, 0.1, 1.2, 0.36, 0xf6c93a, 0.03), kugel(0.05, 0, 1.2, 0.39, 0xd89a2a),
      ],
    }),
    links: karussellpferd,
    // Glocke zum Losfahren
    rechts: () => [rohr(0.04, V(0, -0.16, 0), V(0, 0.14, 0), 0x7a4a2a), gefaerbt(new THREE.CylinderGeometry(0.07, 0.21, 0.3, 20).translate(0, 0.32, 0), 0xf6c93a, 0.75), gefaerbt(new THREE.TorusGeometry(0.205, 0.03, 8, 24).rotateX(Math.PI / 2).translate(0, 0.46, 0), 0xffe08a, 1), kugel(0.07, 0, 0.5, 0, 0xc88a2a)],
  },
  'fotograf-flori': {
    grund: 'schurke',
    farben: { '1,0': '#5a3a2a', '0,1': '#f4f0e6', '1,1': '#1f9a9a', '5,0': '#1f9a9a', '6,0': '#7a5a3a', '7,1': '#c8a878', '3,2': '#5a3a2a', '5,2': '#1f9a9a', '3,0': '#7a5a3a' },
    teile: () => ({
      head: [
        // Baskenmütze schräg auf dem Kopf, runde Brille
        gefaerbt(new THREE.SphereGeometry(0.62, 26, 14).scale(1.08, 0.36, 1.05).rotateZ(-0.2).translate(0.08, 2.1, -0.08), 0xd8425a, 0.8), rohr(0.03, V(0.13, 2.28, -0.08), V(0.17, 2.42, -0.08), 0xd8425a), gefaerbt(new THREE.TorusGeometry(0.53, 0.05, 8, 30).rotateX(Math.PI / 2 + 0.05).translate(0, 1.97, -0.02), 0xb8304a, 1),
        ring(0.14, 0.024, -0.19, 1.64, 0.53, 0x2a2630), ring(0.14, 0.024, 0.19, 1.64, 0.53, 0x2a2630), rohr(0.018, V(-0.06, 1.66, 0.55), V(0.06, 1.66, 0.55), 0x2a2630),
      ],
      // Schal und Kameragurt
      chest: [gefaerbt(new THREE.TorusGeometry(0.29, 0.1, 10, 26).scale(1.08, 1, 1).rotateX(Math.PI / 2 + 0.1).translate(0, 1.22, 0.02), 0xf0b83a, 0.85), quader(0.16, 0.42, 0.06, 0.15, 0.96, 0.4, 0xf0b83a, 0.03, -0.12), quader(0.165, 0.06, 0.065, 0.15, 0.86, 0.415, 0xd8942a, 0.02, -0.12)],
    }),
    // Kamera mit großem Blitzschirm, in der anderen Hand frische Abzüge
    rechts: () => [
      quader(0.44, 0.3, 0.2, 0, 0.2, 0.06, 0x2c2a34, 0.04), quader(0.46, 0.09, 0.21, 0, 0.3, 0.06, 0xb8bcc8, 0.03), gefaerbt(new THREE.CylinderGeometry(0.115, 0.125, 0.2, 22).rotateX(Math.PI / 2).translate(0, 0.17, 0.24), 0x3a3844, 0.9),
      gefaerbt(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 22).rotateX(Math.PI / 2).translate(0, 0.17, 0.345), 0x7ac8ff, 1), rohr(0.03, V(0.14, 0.34, 0.04), V(0.14, 0.5, 0.04), 0x8a8c98), gefaerbt(new THREE.CylinderGeometry(0.2, 0.09, 0.1, 22).rotateX(Math.PI / 2).translate(0.14, 0.6, 0.1), 0xd8dce8, 0.9),
      gefaerbt(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 22).rotateX(Math.PI / 2).translate(0.14, 0.6, 0.155), 0xfffbe0, 1),
    ],
    links: () => [-0.32, 0, 0.32].flatMap((w, i) => [new THREE.BoxGeometry(0.28, 0.34, 0.014), new THREE.BoxGeometry(0.22, 0.22, 0.018).translate(0, 0.03, 0)].map((g, j) => gefaerbt(g.translate(0, 0.28, i * 0.02).rotateZ(w), j ? [0x7ac86a, 0x5aa8e8, 0xf0a04a][i] : 0xffffff, 0.98))),
  },
  'wirtin-resi': {
    grund: 'magier',
    farben: { '1,0': '#e8b84a', '0,1': '#b8283a', '1,1': '#b8283a', '4,0': '#fffaf0', '5,0': '#8a1c2c', '3,0': '#fffaf0', '7,1': '#8a1c2c', '3,2': '#4a3024', '6,1': '#fffaf0' },
    ohne: ['2,2', '5,0', '3,0'],
    teile: () => ({
      head: [
        // Geflochtener Haarkranz mit Blumen
        ...Array.from({ length: 17 }, (_, i) => { const a = (i / 17) * Math.PI * 2; return gefaerbt(new THREE.SphereGeometry(0.125, 10, 8).scale(1.25, 0.8, 0.8).rotateZ(0.5).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 0.53, 2.0 + Math.sin(a) * -0.05, Math.sin(a) * 0.53 - 0.04), i % 2 ? 0xe8b84a : 0xd8a23a, 0.85); }),
        ...[-0.5, 0, 0.5].flatMap((a) => { const [x, z] = [Math.sin(a) * 0.6, Math.cos(a) * 0.6 - 0.04]; return [...[0, 1, 2, 3, 4].map((i) => kugel(0.05, x + Math.cos(i * 1.257) * 0.075, 2.08 + Math.sin(i * 1.257) * 0.075, z, 0xfffdf6)), kugel(0.05, x, 2.08, z + 0.035, 0xf6b93a)]; }),
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.07, 10, 8).scale(1.2, 0.8, 0.3).rotateY(s * 0.6).translate(s * 0.325, 1.5, 0.385), 0xf09a8a, 1)),
      ],
      spine: [schuerze(0x3f8a50, 0xfff0c8)],
      // Schnürung am Mieder
      chest: [0, 1, 2].flatMap((i) => [1, -1].map((s) => rohr(0.014, V(-0.09 * s, 0.84 + i * 0.1, 0.4 - i * 0.02), V(0.09 * s, 0.92 + i * 0.1, 0.385 - i * 0.02), 0xf6d050))),
    }),
    rechts: () => masskrug().map((g) => g.translate(0, 0.06, 0.12)),
    // Tablett mit Münzen und einer Brezel
    links: () => [scheibe(0.42, 0.035, 0, 0.08, 0, 0xb8bcc8, 0.46), ...[[-0.18, 0.1, 5], [-0.05, 0.22, 3], [-0.26, -0.1, 2]].flatMap(([x, z, n]) => Array.from({ length: n }, (_, i) => scheibe(0.09, 0.03, x + (i % 2) * 0.012, 0.115 + i * 0.034, z, i % 2 ? 0xf6c93a : 0xffe27a))),
      ...[[0.13, 0.06, 0], [0.27, 0.06, 0], [0.2, -0.05, 0]].map(([x, z]) => gefaerbt(new THREE.TorusGeometry(0.085, 0.036, 7, 16).rotateX(Math.PI / 2).translate(x, 0.13, z), 0xa8602a, 0.9))].map((g) => g.rotateZ(-Math.PI / 2).translate(0, 0.16, 0)),
  },
  'professor-pfiffig': {
    grund: 'magier',
    farben: { '1,0': '#f0ede6', '0,1': '#fdfdfb', '1,1': '#fdfdfb', '4,0': '#3aa86a', '5,0': '#e4e6ea', '3,0': '#3aa86a', '7,1': '#4a5468', '3,2': '#2c2a34', '6,1': '#fdfdfb' },
    ohne: ['2,2', '5,0'],
    teile: () => ({
      head: [
        // Glatze mit wilden Büscheln an den Seiten, dicke Brille
        gefaerbt(new THREE.SphereGeometry(0.535, 26, 16).scale(1.02, 0.8, 1.02).translate(0, 1.87, -0.01), 0xf2c49c, 0.95),
        ...[-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => gefaerbt(new THREE.ConeGeometry(0.13, 0.5, 8).translate(0, 0.22, 0).rotateZ(s * (-1.35 + (i % 4) * 0.28)).rotateY((i - 3) * 0.22 * s).translate(s * 0.44, 1.66 + (i % 3) * 0.11, -0.22 + (i % 4) * 0.09), i % 2 ? 0xf4f2ec : 0xdedbd4, 0.95))),
        ...[-1, 1].flatMap((s) => [ring(0.155, 0.034, s * 0.19, 1.65, 0.53, 0x3aa86a), gefaerbt(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 20).rotateX(Math.PI / 2).translate(s * 0.19, 1.65, 0.5), 0xd8f4ff, 1), kugel(0.052, s * 0.17, 1.65, 0.505, 0x2a2630)]), rohr(0.024, V(-0.04, 1.67, 0.55), V(0.04, 1.67, 0.55), 0x3aa86a),
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.1, 10, 8).scale(1.4, 0.45, 0.6).rotateZ(s * 0.4).translate(s * 0.2, 1.87, 0.51), 0xf4f2ec, 0.9)),
      ],
      chest: [quader(0.1, 0.22, 0.05, 0, 1.06, 0.38, 0x3aa86a, 0.02), quader(0.17, 0.16, 0.03, 0.2, 0.96, 0.36, 0xe8eaf0, 0.01), ...[0.16, 0.21, 0.25].map((x, i) => rohr(0.016, V(x, 0.98, 0.385), V(x, 1.1, 0.375), [0xd8322e, 0x2f62a8, 0xf6c93a][i]))],
    }),
    // Kolben mit brodelnder Brühe, rechts ein Schraubendreher
    links: () => [gefaerbt(new THREE.SphereGeometry(0.24, 20, 14).translate(0, 0.16, 0.08), 0x6af08a, 1), gefaerbt(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 16).translate(0, 0.46, 0.08), 0xd8f4f0, 1), gefaerbt(new THREE.TorusGeometry(0.08, 0.022, 6, 18).rotateX(Math.PI / 2).translate(0, 0.59, 0.08), 0xffffff, 1), ...[[0.05, 0.72, 0.1, 0.07], [-0.06, 0.84, 0.06, 0.055], [0.03, 0.95, 0.1, 0.04]].map(([x, y, z, r]) => kugel(r, x, y, z, 0xb0ffc0))],
    rechts: () => [rohr(0.06, V(0, -0.18, 0), V(0, 0.14, 0), 0xf07a2a), scheibe(0.07, 0.04, 0, 0.15, 0, 0x2c2a34), rohr(0.026, V(0, 0.15, 0), V(0, 0.58, 0), 0xd0d4e0), quader(0.08, 0.1, 0.025, 0, 0.62, 0, 0xe8ecf4, 0.008)],
  },
  'trostpreis-trixi': {
    grund: 'schurke',
    farben: { '1,0': '#5a2a5a', '0,1': '#f05a9a', '1,1': '#fdf0f6', '5,0': '#f6c93a', '6,0': '#c83a7a', '7,1': '#5a3a8a', '3,2': '#fdf0f6', '5,2': '#f6c93a', '3,0': '#f6c93a' },
    teile: () => ({
      head: [
        // Große Schleife im Haar und eine Sternenbrille
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.24, 16, 12).scale(1.25, 0.8, 0.5).rotateZ(s * 0.35).translate(s * 0.3, 2.24, 0.1), 0xf6c93a, 0.85)), kugel(0.115, 0, 2.2, 0.16, 0xe8a82a),
        ...[-1, 1].flatMap((s) => [kugel(0.24, s * 0.6, 1.9, -0.16, 0x5a2a5a), ...[0, 1, 2].map((i) => kugel(0.18 - i * 0.03, s * (0.66 + i * 0.02), 1.68 - i * 0.2, -0.14, 0x5a2a5a, 1.1))]),
        ...[-1, 1].flatMap((s) => [gefaerbt(stern(0.185, 0.035).translate(s * 0.19, 1.65, 0.51), 0xf05a9a, 1), gefaerbt(stern(0.12, 0.045).translate(s * 0.19, 1.65, 0.51), 0x3a1c3a, 1)]), rohr(0.02, V(-0.06, 1.66, 0.54), V(0.06, 1.66, 0.54), 0xf05a9a),
      ],
      // Schärpe quer über der Brust
      chest: [rohr(0.07, V(-0.28, 1.22, 0.2), V(0.02, 0.93, 0.38), 0xf6c93a), rohr(0.07, V(0.02, 0.93, 0.38), V(0.3, 0.64, 0.36), 0xf6c93a), gefaerbt(stern(0.09, 0.03).translate(0.0, 0.95, 0.45), 0xffffff, 1)],
    }),
    links: teddy,
    // Eimer voller Lose
    rechts: () => [scheibe(0.24, 0.32, 0, -0.28, 0.02, 0x3a8ae8, 0.18), scheibe(0.25, 0.04, 0, -0.12, 0.02, 0xfdfaf2), gefaerbt(new THREE.TorusGeometry(0.2, 0.018, 6, 20, Math.PI).translate(0, -0.12, 0.02), 0xc8ccd8, 1),
      ...Array.from({ length: 9 }, (_, i) => gefaerbt(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8).rotateZ(1.2 * Math.cos(i * 2)).rotateY(i * 1.3).translate(Math.cos(i * 2.4) * 0.12, -0.08 + (i % 3) * 0.03, 0.02 + Math.sin(i * 2.4) * 0.12), [0xf05a9a, 0xf6c93a, 0x6ad88a, 0xffffff][i % 4], 0.95))],
  },
  'doktor-pflaster': {
    grund: 'ritter',
    farben: { '1,0': '#6a5a4a', '0,1': '#fdfdfb', '1,1': '#5ac8c0', '4,0': '#5ac8c0', '5,0': '#fdfdfb', '6,0': '#fdfdfb', '3,0': '#c8ccd8', '7,1': '#3a8a88', '3,2': '#fdfdfb', '6,1': '#fdfdfb', '2,2': '#fdfdfb' },
    teile: () => ({
      head: [
        // Stirnspiegel am Band, ein Pflaster auf der Wange, buschiger Bart
        gefaerbt(new THREE.TorusGeometry(0.552, 0.042, 8, 34).rotateX(Math.PI / 2 + 0.12).translate(0, 1.94, 0), 0x2c2a34, 1), gefaerbt(new THREE.CylinderGeometry(0.19, 0.15, 0.05, 24).rotateX(Math.PI / 2 - 0.25).translate(0, 2.03, 0.58), 0xe4e8f2, 0.8), gefaerbt(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 14).rotateX(Math.PI / 2 - 0.25).translate(0, 2.03, 0.585), 0x3a3844, 1),
        ...pflaster(0.3).map((g) => g.rotateZ(0.6).rotateY(0.5).translate(0.32, 1.5, 0.49)),
        ...[-1, 1].map((s) => gefaerbt(new THREE.SphereGeometry(0.11, 12, 8).scale(1.5, 0.6, 0.6).rotateZ(s * -0.3).translate(s * 0.12, 1.42, 0.53), 0x6a5a4a, 0.8)),
      ],
      // Stethoskop um den Hals
      chest: [...[-1, 1].map((s) => rohr(0.026, V(s * 0.21, 1.27, 0.18), V(s * 0.08, 0.94, 0.42), 0x2c2a34)), rohr(0.026, V(-0.08, 0.94, 0.42), V(0.08, 0.94, 0.42), 0x2c2a34), rohr(0.024, V(0, 0.94, 0.42), V(0, 0.76, 0.45), 0x2c2a34), gefaerbt(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 18).rotateX(Math.PI / 2).translate(0, 0.72, 0.46), 0xd8dce8, 0.9)],
    }),
    // Riesiges Pflaster und der Arztkoffer mit Herz
    rechts: () => pflaster(0.95).map((g) => g.rotateZ(Math.PI / 2).translate(0, 0.3, 0.06)),
    links: () => [quader(0.62, 0.42, 0.24, 0, -0.36, 0.02, 0x8a4a2a, 0.06), quader(0.64, 0.06, 0.26, 0, -0.24, 0.02, 0x6a3418, 0.02), gefaerbt(new THREE.TorusGeometry(0.13, 0.03, 8, 18, Math.PI).translate(0, -0.15, 0.02), 0x4a2410, 1), quader(0.2, 0.2, 0.01, 0, -0.4, 0.145, 0xfffdf6, 0.004), ...[-1, 1].flatMap((s) => [kugel(0.045, s * 0.032, -0.375, 0.15, 0xe83a4a), kugel(0.045, s * 0.032, -0.375, -0.11, 0xe83a4a)]), gefaerbt(new THREE.ConeGeometry(0.072, 0.1, 4).rotateY(Math.PI / 4).rotateZ(Math.PI).scale(1, 1, 0.4).translate(0, -0.435, 0.15), 0xe83a4a, 1)],
  },
};

const gastaussehen = (plan: Bauplan): Aussehen => {
  // Die Formen entstehen einmal und werden bei jedem Auftritt wieder benutzt
  const teile = einmal((modelle: Modelle) => Object.entries(plan.teile(modelle)).map(([knochen, formen]) => [knochen, buendeln(formen)] as const));
  const haende = einmal(() => [['handslotr', plan.rechts], ['handslotl', plan.links]].flatMap(([platz, formen]) => (typeof formen === 'function' ? [[platz as string, buendeln(formen())] as const] : [])));
  const rumpf = einmal((form: THREE.BufferGeometry) => dreieckeBehalten(form, (feld) => !plan.ohne!.includes(feld)));
  const bauen: Aussehen['bauen'] = (modelle) => {
    const modell = SkeletonUtils.clone(modelle.figuren[plan.grund].scene);
    const netze: THREE.Mesh[] = [];
    modell.traverse((o) => {
      if (o instanceof THREE.Mesh) netze.push(o);
    });
    const textur = farbfelder((netze[0].material as THREE.MeshStandardMaterial).map!, plan.farben);
    const stoff = toonStoff({ map: textur });
    const farbig = toonStoff({ farbig: true, beidseitig: true });
    let skelett: THREE.Skeleton | null = null;
    for (const n of netze) {
      n.material = stoff;
      if (n instanceof THREE.SkinnedMesh) skelett = n.skeleton;
      if (!(n instanceof THREE.SkinnedMesh) || /_(Hat|Cape)$/.test(n.name)) n.removeFromParent();
      else if (plan.ohne && n.name.endsWith('_Body')) n.geometry = rumpf(n.geometry);
    }
    for (const [knochen, form] of teile(modelle)) ansetzen(skelett!, knochen, new THREE.Mesh(form, farbig));
    for (const [platz, form] of haende(0)) modell.getObjectByName(platz)!.add(new THREE.Mesh(form, farbig));
    return { modell, stoffe: [stoff, farbig], texturen: [textur] };
  };
  return { animationen: { steht: plan.steht ?? 'Idle' }, bauen };
};

export const GASTFIGUREN: Record<string, Aussehen> = Object.fromEntries(Object.entries(PLAENE).map(([id, plan]) => [id, gastaussehen(plan)]));
