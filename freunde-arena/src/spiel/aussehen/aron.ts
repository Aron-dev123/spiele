import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { drachen } from './adi-stoffe';
import { karateaermel, karatejacke } from './aron-stoffe';
import type { Aussehen, Koerper } from './index';
import { BALLFARBEN, V, glut, jonglierball, glutstoff, kartachse, quader, rohr, stern, zigarette } from './bauteile';
import { KOPFMITTE, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, straehne } from './form';
import { type Profil, arm, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAAR = 0xa9784a;
const BART = 0x8f5233;
const HAUT = '#f3bf9c';
const HAND = '#f7cdb0';
const LEINEN = 0xf3ead6;
const GUERTEL = 0x2d2b34;
const BLAU = 0x33539c;

// ---------- Kopf ----------

const ansatz = haaransatz([[0, 37], [44, 35], [57, 22], [67, -3], [79, -8], [87, 12], [104, 13], [117, -6], [136, -25], [180, -31]]);
/** Mitte des Stirnbands je Richtung: vorn hoch auf der Stirn, hinten tiefer. */
const bandhoehe = (seite: number): number => 23 + 9 * Math.cos(seite * RAD);

/** Haare, Stirnband, Bart: alles, was fest am Kopf sitzt, in einem Netz. */
const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile: THREE.BufferGeometry[] = [];
  const [dunkel, hell, haut] = [0x7f5630, 0xc08d58, 0xe0a684].map((f) => new THREE.Color(f));

  // Verstrubbelt: Der Schopf ist unruhig, überall stehen Büschel ab
  teile.push(schale(schaedel, 88, 20, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const wirr = Math.sin(seite * 0.21 + hoch * 0.16) * 0.5 + Math.sin(seite * 0.37 - hoch * 0.24 + 1) * 0.35 * Math.cos(hoch * RAD);
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.2);
    // Unter dem Band liegt das Haar an
    const druck = 1 - 0.75 * Math.exp(-(((hoch - bandhoehe(seite)) / 8) ** 2));
    return {
      seite, hoch, dicke: (0.07 + wirr * 0.022) * saum * druck - 0.008 * (1 - saum),
      farbe: dunkel.clone().lerp(hell, 0.45 + wirr * 0.5).lerp(haut, (1 - saum) * 0.25),
    };
  }));
  const bueschel: [number, number, number, number, number, number][] = [
    // Richtung, Höhe, wie weit hinaus, wie weit hinauf, zur Seite, Dicke
    [0, 58, 0.16, 0.12, 0.1, 0.085], [28, 52, 0.18, 0.08, 0.1, 0.08], [-26, 54, 0.17, 0.11, -0.09, 0.085], [54, 50, 0.18, 0.06, 0.05, 0.08], [-54, 50, 0.19, 0.06, -0.04, 0.08],
    [14, 74, 0.08, 0.17, 0.12, 0.09], [-40, 74, 0.1, 0.17, -0.08, 0.09], [70, 72, 0.12, 0.13, 0.05, 0.09], [-100, 70, 0.14, 0.13, -0.05, 0.09], [150, 74, 0.1, 0.15, 0.06, 0.09], [-150, 72, 0.12, 0.14, -0.05, 0.09],
    [88, 46, 0.2, 0.05, 0, 0.08], [-88, 46, 0.2, 0.05, 0, 0.08], [118, 48, 0.19, 0.06, 0, 0.085], [-120, 47, 0.19, 0.06, 0, 0.085], [152, 48, 0.18, 0.05, 0, 0.085], [-154, 48, 0.18, 0.05, 0, 0.085], [180, 52, 0.18, 0.08, 0, 0.09],
    // Unter dem Band
    [104, 0, 0.13, -0.11, 0, 0.06], [122, -3, 0.15, -0.1, 0, 0.064], [140, -8, 0.14, -0.13, 0, 0.066], [160, -11, 0.15, -0.12, 0, 0.068], [180, -12, 0.14, -0.15, 0, 0.068],
    [-104, 0, 0.13, -0.11, 0, 0.06], [-122, -3, 0.15, -0.1, 0, 0.064], [-140, -8, 0.14, -0.13, 0, 0.066], [-160, -11, 0.15, -0.12, 0, 0.068],
  ];
  bueschel.forEach(([seite, hoch, raus, hinauf, quer, dick], i) => {
    const von = aufKopf(schaedel, seite, hoch, 0);
    const aussen = V(Math.sin(seite * RAD), 0, Math.cos(seite * RAD));
    teile.push(straehne(von, von.clone().addScaledVector(aussen, raus).add(V(quer, hinauf, 0)), dick, [HAAR, 0xb98450, 0x946539][i % 3], aussen.clone().multiplyScalar(0.05).add(V(0, 0.04, 0))));
  });
  // Zwei Fransen fallen neben dem Stern über das Band
  for (const [seite, quer] of [[-24, -0.04], [-33, -0.08]]) {
    const von = aufKopf(schaedel, seite, 47, 0.05);
    teile.push(straehne(von, aufKopf(gesicht, seite + quer * 60, 25, 0.075), 0.045, HAAR, V(quer * 0.5, 0.02, 0.09)));
  }

  // Stirnband mit blauem Rand, hinten verknotet, die Enden flattern
  const [stoff, rand] = [0xfdf8ec, BLAU].map((f) => new THREE.Color(f));
  const auf = (seite: number, hoch: number, ab: number) => {
    let r = 0;
    for (const d of [-14, -7, 0, 7, 14]) r += schaedel(seite + d, hoch) / 5;
    const h = hoch * RAD;
    return V(Math.sin(seite * RAD) * Math.cos(h), Math.sin(h), Math.cos(seite * RAD) * Math.cos(h)).multiplyScalar(r + ab).add(KOPFMITTE);
  };
  teile.push(gitter(64, 6, (u, v) => {
    const seite = u * 360;
    const ab = 0.03 + 0.032 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.4;
    return { ort: auf(seite, bandhoehe(seite) + (v - 0.5) * 13, ab), farbe: v < 0.2 || v > 0.8 ? rand : stoff };
  }));
  const vorn = auf(0, bandhoehe(0), 0.066);
  teile.push(gefaerbt(stern(0.07, 0.02).rotateX(-0.42).translate(vorn.x, vorn.y, vorn.z - 0.008), BLAU, 1));
  const knoten = auf(180, bandhoehe(180), 0.08);
  teile.push(gefaerbt(new THREE.SphereGeometry(0.075, 12, 9).scale(1.2, 0.9, 0.8).translate(knoten.x, knoten.y, knoten.z), 0xfdf8ec, 0.8));
  for (const s of [-1, 1]) {
    teile.push(gitter(3, 8, (u, v) => {
      const breit = 0.045 + v * 0.03;
      const welle = Math.sin(v * 4.4 + s) * 0.035;
      return { ort: knoten.clone().add(V(s * (0.03 + v * 0.15) + (u - 0.5) * 2 * breit, -v * 0.42 + (u - 0.5) * s * 0.05, -0.03 - v * 0.13 + welle)), farbe: v > 0.84 ? rand : stoff };
    }));
  }

  // Kurzer Vollbart: an den Schläfen dünn, am Kinn dicht
  const bart = new THREE.Color(BART);
  teile.push(schale(gesicht, 44, 18, (u, v) => {
    const seite = (u - 0.5) * 176;
    const s = Math.abs(seite);
    const oben = s < 24 ? -15.5 - s * 0.06 : s < 52 ? -17 - (s - 24) * 0.02 : -17.5 + (s - 52) * 0.68;
    const unten = -58 + Math.max(0, s - 40) * 0.42;
    const hoch = oben + (unten - oben) * v;
    const mund = Math.max(0, 1 - ((seite / 19) ** 2 + ((hoch + 24) / 3.6) ** 2));
    const saum = Math.min(1, (u < 0.5 ? u : 1 - u) * 14, v * 7, (1 - v) * 5);
    const voll = 0.024 + 0.05 * Math.exp(-((seite / 34) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 22, 44);
    const locke = 0.011 * Math.sin(seite * 0.55 + hoch * 0.2) * Math.sin(hoch * 0.5 - seite * 0.1);
    return {
      seite, hoch, dicke: mund > 0.02 ? -0.02 : (voll + locke) * Math.max(0, saum) - 0.004,
      farbe: bart.clone().multiplyScalar(0.84 + 0.26 * saum + locke * 9 - v * 0.12),
    };
  }));

  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Weite Jacke, die über dem Gürtel etwas bauscht und darunter absteht. */
const JACKE: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.215], [1.09, 0.362, 0.264], [0.99, 0.384, 0.298], [0.88, 0.382, 0.306], [0.77, 0.376, 0.305], [0.7, 0.35, 0.284], [0.65, 0.346, 0.28], [0.6, 0.366, 0.296], [0.52, 0.402, 0.328], [0.45, 0.428, 0.35],
];
const umfang = umfangVon(JACKE);

/** Schwarzer Gürtel mit Knoten und zwei Enden. */
const guertel = einmal(() => {
  const farbe = new THREE.Color(GUERTEL);
  const reif = rundum(40, 5, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const y = 0.712 - v * 0.085;
    const [b, t] = umfang(y);
    const ab = 0.016 + 0.018 * Math.sin(v * Math.PI);
    return { ort: V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab)), farbe: farbe.clone().multiplyScalar(v === 0 || v === 1 ? 0.7 : 1.12) };
  });
  const z = umfang(0.67)[1] + 0.04;
  const enden = [-1, 1].map((s) => gitter(2, 6, (u, v) => ({
    ort: V(s * (0.03 + v * 0.1) + (u - 0.5) * 0.085, 0.665 - v * 0.27, z + 0.012 + Math.sin(v * 2.2) * 0.075 + (s > 0 ? 0.01 : 0)), farbe: v > 0.88 ? new THREE.Color(0xe0a92e) : farbe.clone().multiplyScalar(1.2 - v * 0.25),
  })));
  return buendeln([reif, quader(0.115, 0.1, 0.075, 0, 0.67, z, 0x3a3844, 0.03), ...enden]);
});

/** Weite Hose, die über dem Knöchel endet. */
const hosenbein = (s: 1 | -1) => {
  // Höhe, Halbmesser, Helligkeit
  const profil: [number, number, number][] = [[0.6, 0.12, 0.86], [0.54, 0.16, 0.9], [0.46, 0.17, 0.94], [0.38, 0.176, 0.97], [0.31, 0.18, 1], [0.25, 0.184, 0.98], [0.2, 0.19, 1], [0.165, 0.192, 1.02], [0.15, 0.188, 0.8], [0.17, 0.13, 0.5]];
  return rundum(28, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const falte = Math.sin(w * 3 + y * 30) * 0.007;
    const innen = Math.max(0, -s * Math.sin(w)) * 0.034;
    return { ort: V(s * 0.18 + Math.sin(w) * (r + falte - innen), y, Math.cos(w) * (r + falte) + 0.012), farbe: new THREE.Color(LEINEN).multiplyScalar(hell * (1 + falte * 9)) };
  });
};
/** Strohsandale: dicke Sohle und zwei Riemen über dem hellen Socken. */
const sandale = einmal((_: 0) => ({ 1: sandalenform(1), [-1]: sandalenform(-1) }) as Record<1 | -1, THREE.BufferGeometry>);
const sandalenform = (s: 1 | -1): THREE.BufferGeometry => buendeln([
  gefaerbt(new THREE.CylinderGeometry(0.165, 0.165, 0.055, 22).scale(1, 1, 1.45).translate(s * 0.18, 0.02, 0.075), 0xc99a5a, 0.7),
  // Riemen: von beiden Seiten zur Mitte und dort zwischen den Zehen hinunter
  ...[-1, 1].map((x) => gefaerbt(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(s * 0.17 + x * 0.142, 0.04, 0.13), V(s * 0.17 + x * 0.12, 0.17, 0.17), V(s * 0.17, 0.142, 0.235)), 10, 0.02, 6), 0x7a2f34, 0.8)),
  gefaerbt(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(s * 0.17, 0.145, 0.225), V(s * 0.17, 0.12, 0.31), V(s * 0.17, 0.04, 0.31)), 8, 0.02, 6), 0x7a2f34, 0.8),
]);

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const je = <T>(f: (s: 1 | -1, n: 'l' | 'r') => T) => ({ l: f(1, 'l'), r: f(-1, 'r') });
  return {
    jacke: haut(rumpfForm(JACKE)(0, 0), rumpfgewicht),
    guertel: haut(guertel(0), rumpfgewicht),
    aermel: je((s, n) => haut(arm(s, 0.14, 0.62, 0.1), armgewicht(n))),
    arme: je((s, n) => haut(arm(s, 0.3, 0.8), armgewicht(n))),
    hose: je((s, n) => haut(hosenbein(s), beingewicht(n))),
    sandalen: je((s, n) => haut(sandale(0)[s], () => [[`foot${n}`, 1]])),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    schuhe: ['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Drei Gelbscheine als Fächer in der Hand, jeder mit Stempel. */
const karten = einmal(() => buendeln([-1, 0, 1].map((i) => {
  const blatt = quader(0.26, 0.36, 0.014, 0, 0.2, i * 0.018, [0xf2bc12, 0xffd21f, 0xffe04e][i + 1], 0.006);
  const zeilen = [0.32, 0.26, 0.2].map((y, z) => quader(z === 2 ? 0.1 : 0.19, 0.026, 0.018, z === 2 ? -0.045 : 0, y, i * 0.018, z ? 0xfff6c4 : 0x6a4a08, 0.002));
  const stempel = gefaerbt(new THREE.TorusGeometry(0.042, 0.011, 6, 14).translate(0.05, 0.11, i * 0.018 + 0.006), 0xd8262e, 1);
  return buendeln([blatt, stempel, ...zeilen]).rotateZ(-i * 0.42);
})));

const FAHNE = { rot: 0xc8372f, weiss: 0xf4f0e8, blau: 0x2f4f9e };
const kart = einmal(() => {
  const grau = 0x4c4a56;
  return buendeln([
    quader(0.86, 0.09, 1.75, 0, 0.2, 0.02, grau, 0.03),
    quader(0.92, 0.2, 0.42, 0, 0.27, 0.92, FAHNE.weiss, 0.09, 0.22), quader(0.62, 0.17, 0.5, 0, 0.36, 0.68, FAHNE.rot, 0.07, 0.3),
    ...[-1, 1].flatMap((s) => [
      quader(0.26, 0.25, 0.86, s * 0.56, 0.29, -0.02, FAHNE.blau, 0.09), quader(0.27, 0.06, 0.7, s * 0.56, 0.41, -0.02, FAHNE.weiss, 0.03),
      rohr(0.055, V(s * 0.2, 0.42, -0.98), V(s * 0.24, 0.52, -1.26), 0xb0b0bc, 0.075),
    ]),
    gefaerbt(stern(0.11, 0.05).rotateX(-Math.PI / 2 + 0.3).translate(0, 0.45, 0.68), FAHNE.weiss, 1),
    quader(0.74, 0.13, 0.55, 0, 0.29, -0.33, 0x2c2a34, 0.05), quader(0.74, 0.56, 0.13, 0, 0.55, -0.64, 0x2c2a34, 0.06, -0.18),
    quader(0.6, 0.3, 0.34, 0, 0.4, -0.88, 0x74727e, 0.05), quader(0.4, 0.09, 0.26, 0, 0.58, -0.88, FAHNE.rot, 0.03),
    rohr(0.03, V(0, 0.3, 0.72), V(0, 0.66, 0.46), 0x34323c),
    gefaerbt(new THREE.TorusGeometry(0.17, 0.035, 8, 18).rotateX(-0.95).translate(0, 0.68, 0.45), 0x26242c),
    // Mast für die rote Laterne
    rohr(0.028, V(0.38, 0.3, -0.86), V(0.44, 1.98, -1.02), 0x6a4a34, 0.022), rohr(0.022, V(0.44, 1.96, -1.02), V(0.44, 2.0, -1.36), 0x6a4a34),
  ]);
});
const vorderachse = einmal(() => kartachse(0.2, 0.56));
const hinterachse = einmal(() => kartachse(0.25, 0.6));
const laternenhuelle = einmal(() => buendeln([
  gefaerbt(new THREE.CylinderGeometry(0.05, 0.13, 0.07, 10).translate(0, -0.06, 0), 0x3a2c26), gefaerbt(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 10).translate(0, -0.33, 0), 0x3a2c26),
  ...[0, 1, 2, 3].map((i) => rohr(0.012, V(Math.cos(i * 1.57) * 0.12, -0.32, Math.sin(i * 1.57) * 0.12), V(Math.cos(i * 1.57) * 0.12, -0.08, Math.sin(i * 1.57) * 0.12), 0x3a2c26)),
]));
const laternenlicht = new THREE.CylinderGeometry(0.095, 0.095, 0.22, 12).translate(0, -0.2, 0);
const laternenstoff = new THREE.MeshBasicMaterial({ color: 0xff2a22 });

const baelle = einmal(() => BALLFARBEN.map((f) => jonglierball(f)));
const [unten, oben] = [[[-0.1, 0.07, 0.03], [0.11, 0.07, 0]], [[0.005, 0.25, 0.015]]];
const inDieHand = (orte: number[][], ab: number) => buendeln(orte.map(([x, y, z], i) => baelle(0)[i + ab].clone().rotateZ(i + ab).translate(x, y, z)));
/** Alle drei in einer Hand: zwei unten, einer obendrauf. Der obere fliegt beim Angriff. */
const handvoll = einmal(() => [inDieHand(unten, 0), inDieHand(oben, 2)]);
/** Sekunden, die ein Ball von einer Hand zur anderen braucht. Ein Drittel davon ruht er in der Hand. */
const WURF = 0.92;
const RUHT = 0.32;

function bauen(modelle: Modelle): Koerper {
  const modell = SkeletonUtils.clone(modelle.figuren.barbar.scene);
  const { skeleton: skelett, bindMatrix } = netzMitNamen(modell, 'Barbarian_Body') as THREE.SkinnedMesh;
  const bindung = bindMatrix.clone();
  const alt: THREE.Mesh[] = [];
  modell.traverse((o) => {
    if (o instanceof THREE.Mesh) alt.push(o);
  });
  alt.forEach((o) => o.removeFromParent());

  const bild = (figur: 'ritter' | 'barbar' | 'magier', teil: string) => (netzMitNamen(modelle.figuren[figur].scene, teil).material as THREE.MeshStandardMaterial).map!;
  const texturen = {
    kopf: farbfelder(bild('ritter', 'Knight_Head'), { '0,0': HAUT, '1,0': '#8a5f38' }),
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#e8dcc2', '3,2': '#fbf5e6' }),
    jacke: karatejacke(HAUT), aermel: karateaermel(), arm: drachen(HAUT, false),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), arm: toonStoff({ map: texturen.arm }),
    jacke: toonStoff({ map: texturen.jacke, beidseitig: true }), aermel: toonStoff({ map: texturen.aermel, beidseitig: true }), buch: toonStoff({ map: bild('magier', 'Mage_Body') }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
  };
  gesichtsteile(modelle).forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, ...g.schuhe, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.jacke, stoffe.jacke);
  haut(g.guertel, farbig);
  for (const s of ['l', 'r'] as const) {
    haut(g.aermel[s], stoffe.aermel);
    haut(g.arme[s], stoffe.arm);
    haut(g.hose[s], farbig);
    haut(g.sandalen[s], farbig);
  }

  const an = (knochen: string, ...teile: THREE.Object3D[]) => modell.getObjectByName(knochen)!.add(...teile);
  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  an('head', netz(kopfschmuck(modelle)));

  const rauch = new THREE.Object3D();
  rauch.position.set(0, 0.02, 0.2);
  const imMund = new THREE.Group();
  imMund.add(netz(zigarette(0)), netz(glut, glutstoff), rauch);
  imMund.position.set(0.15, 0.185, 0.44);
  imMund.rotation.set(0.1, 0.75, 0);
  imMund.scale.setScalar(1.2);
  const amOhr = netz(zigarette(0));
  amOhr.position.set(0.53, 0.47, -0.12);
  amOhr.rotation.set(-0.35, 0.08, 0);
  an('head', imMund, amOhr);

  const faecher = netz(karten(0));
  faecher.rotation.set(0, Math.PI / 2, 0);
  const inDerHand = new THREE.Group();
  const obenauf = new THREE.Group();
  obenauf.name = 'Wurfball';
  obenauf.add(netz(handvoll(0)[1]));
  inDerHand.add(netz(handvoll(0)[0]), obenauf);
  inDerHand.rotation.set(0, Math.PI / 2, 0);
  an('handslotr', faecher, inDerHand);
  // Das Wörterbuch hängt im Original genauso an der linken Hand
  const vorlage = netzMitNamen(modelle.figuren.magier.scene, 'Spellbook_open');
  const buch = netz(vorlage.geometry, stoffe.buch);
  buch.position.copy(vorlage.position);
  buch.quaternion.copy(vorlage.quaternion);
  buch.scale.copy(vorlage.scale);
  an(vorlage.parent!.name, buch);
  const luft = new THREE.Group();
  luft.name = 'Jonglage';
  inDerHand.name = 'Bälle';
  const fliegend = baelle(0).map((f) => netz(f));
  luft.add(...fliegend);
  modell.add(luft);

  const wagen = new THREE.Group();
  const [vorn, hinten] = [netz(vorderachse(0)), netz(hinterachse(0))];
  vorn.position.set(0, 0.2, 0.72);
  hinten.position.set(0, 0.25, -0.72);
  const laterne = new THREE.Group();
  laterne.add(netz(laternenhuelle(0)), netz(laternenlicht, laternenstoff));
  laterne.position.set(0.44, 1.98, -1.36);
  wagen.add(netz(kart(0)), vorn, hinten, laterne);
  modell.add(wagen);

  const zusatz = zusatzFuer(modell, skelett);
  const genick = zusatz('head');
  const arme = (['l', 'r'] as const).map((s) => ({
    s: s === 'l' ? 1 : -1, oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`), knochen: modell.getObjectByName(`upperarm${s}`)!, hand: modell.getObjectByName(`handslot${s}`)!, ort: V(0, 0, 0),
  }));
  const d = new THREE.Quaternion();
  const drehung = (x: number, y: number, z: number) => d.setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  let zeit = 0;
  /** Wie sehr er gerade jongliert, von 0 bis 1. */
  let spielt = 0;
  const kampfbereit = (l: { pause: boolean; faehrt: boolean; siegt: boolean }) => !l.pause && !l.faehrt && !l.siegt;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen), rauch,
    wechselteile: [
      { teil: wagen, zeigen: (l) => l.faehrt && !l.gefallen },
      { teil: imMund, zeigen: (l) => (l.pause || l.siegt) && !l.gefallen },
      { teil: amOhr, zeigen: (l) => !l.pause && !l.siegt },
      { teil: luft, zeigen: () => spielt > 0.55 },
      { teil: inDerHand, zeigen: (l, handlung) => spielt <= 0.55 && !l.faehrt && handlung !== 'karte' },
      { teil: obenauf, zeigen: (_, handlung, getroffen) => handlung !== 'ballwurf' || !getroffen },
      { teil: faecher, zeigen: (l, handlung, getroffen) => handlung === 'karte' && !getroffen && !l.gefallen },
      { teil: buch, zeigen: kampfbereit },
    ],
    bewegen: (dt, l, handlung) => {
      zeit += dt;
      const an = (l.pause || l.siegt) && !l.faehrt && !l.gefallen && !handlung;
      spielt += (Number(an) - spielt) * (1 - Math.exp(-dt * (an ? 7 : 22)));
      if (spielt > 0.01) {
        // Die Hände kreisen gegenläufig: innen werfen, außen fangen
        const takt = (zeit / WURF) * 1.5;
        for (const a of arme) {
          const w = (takt + (a.s > 0 ? 0.5 : 0)) * Math.PI * 2;
          a.oben.stellen(drehung(0, a.s * -0.5, a.s * (-0.92 + Math.cos(w) * 0.09)), spielt);
          a.unten.stellen(drehung(0, a.s * (-0.98 + Math.sin(w) * 0.16), a.s * 0.42), spielt);
        }
        // Der Blick folgt den Bällen
        genick.drehen(-0.13 * spielt, Math.sin(takt * Math.PI) * 0.07 * spielt, 0);
        modell.updateWorldMatrix(true, true);
        for (const a of arme) modell.worldToLocal(a.hand.getWorldPosition(a.ort));
        fliegend.forEach((b, i) => {
          const p = (zeit / WURF + (i * 2) / 3) % 2;
          const [von, nach] = p < 1 ? [arme[1], arme[0]] : [arme[0], arme[1]];
          const t = Math.max(0, ((p % 1) - RUHT) / (1 - RUHT));
          b.position.lerpVectors(von.ort, nach.ort, t);
          b.position.y += 0.1 + 4 * t * (1 - t) * 1.12;
          b.position.z += 0.05 + Math.sin(t * Math.PI) * 0.24;
          b.rotation.set(zeit * 5 + i, i * 2, zeit * 3);
        });
      }
      if (!wagen.visible) return;
      const { y, z } = SITZ;
      const holpern = l.laeuft ? Math.sin(zeit * 31) * 0.012 : Math.sin(zeit * 45) * 0.005;
      wagen.position.set(0, holpern - y, -z);
      vorn.rotation.x += (dt * (l.laeuft ? l.tempo : 0)) / 0.2;
      hinten.rotation.x += (dt * (l.laeuft ? l.tempo : 0)) / 0.25;
      laterne.rotation.set(Math.sin(zeit * 4.1) * 0.22 + (l.laeuft ? 0.3 : 0), 0, Math.sin(zeit * 5.3) * 0.2);
      // Hände ans Lenkrad
      for (const a of arme) a.knochen.rotateX(0.9).rotateY(a.s * 0.3).rotateZ(a.s * -0.6);
    },
  };
}

const SITZ = { y: -0.12, z: 0.12 };

export const aron: Aussehen = {
  bauen,
  sitz: SITZ,
  animationen: {
    steht: 'Idle', laeuft: { clip: 'Running_B', tempo: 2.6 }, faehrt: 'Sit_Chair_Idle',
    stirbt: { clip: 'Death_B', ab: 0.85, tempo: 1.25 }, siegt: { beginn: 'Sit_Floor_Down', dann: 'Sit_Floor_Idle' },
  },
};
