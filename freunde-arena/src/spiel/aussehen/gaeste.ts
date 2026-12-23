import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Grundfigur } from '../../daten/champions';
import type { Modelle } from '../modelle';
import { V, quader, rohr } from './bauteile';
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
const schuerze = (farbe: number) => {
  const [stoff, rand] = [new THREE.Color(farbe), new THREE.Color(0xe06a86)];
  return gitter(24, 12, (u, v) => {
    const a = (u - 0.5) * (1.5 + v * 0.7);
    const y = 0.98 - v * 0.62;
    const r = 0.4 + v * 0.17;
    return { ort: V(Math.sin(a) * r * 1.06, y, Math.cos(a) * r * 0.94 + 0.02), farbe: v > 0.9 || u < 0.05 || u > 0.95 ? rand : stoff };
  });
};

const PLAENE: Record<string, Bauplan> = {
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
