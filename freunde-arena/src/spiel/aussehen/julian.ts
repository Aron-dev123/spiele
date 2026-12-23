import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { requisit } from '../kampf/requisiten';
import type { Modelle } from '../modelle';
import { V, quader, rohr } from './bauteile';
import { fussgewicht, schuh } from './beine';
import { type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper } from './index';
import { hemdjacke, koeper, shirt } from './julian-stoffe';
import { type Profil, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, umlegekragen, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, ansetzen, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f2bb9a';
const HAND = '#f6c8aa';
const ROT = '#e2836c';
const HAARTOENE = [0x4b3728, 0x5a4331, 0x6b503a, 0x3f2e22];
const GOLD = 0xe8b64a;
const HOSE = 0xcfb98f;
const SCHUHE = { sohle: 0xffffff, streifen: 0xb9bdc8, oben: 0xfbfbf8, dunkel: 0xc8ccd6, schnur: 0xffffff };

// ---------- Kopf ----------

const ansatz = haaransatz([[0, 37], [18, 37], [34, 35], [48, 25], [60, 9], [70, -4], [79, -9], [88, 10], [104, 12], [116, -6], [136, -24], [180, -29]]);

/** Kurzes braunes Haar: an den Seiten ausrasiert, oben länger und vorn hochgestellt. */
const haare = (schaedel: Kopfform): THREE.BufferGeometry[] => {
  const [dunkel, mittel, haut] = [0x3b2b20, 0x57412f, 0xc99a7c].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 72, 20, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.12);
    const oben = THREE.MathUtils.smoothstep(hoch, 26, 52);
    const rau = Math.sin(seite * 1.7 + hoch * 0.9) * Math.sin(hoch * 1.3 - seite * 0.4);
    // Nach unten hin immer kürzer, bis die Haut durchscheint
    const kurz = 1 - THREE.MathUtils.smoothstep(hoch, -20, 34);
    return { seite, hoch, dicke: (0.03 + oben * 0.05 + rau * 0.006) * saum - 0.007 * (1 - saum), farbe: dunkel.clone().lerp(mittel, 0.35 + rau * 0.35 + oben * 0.2).lerp(haut, 0.34 * kurz + 0.3 * (1 - saum)) };
  })];
  // Vorn steigt es vom Ansatz auf und kippt dann nach hinten und zur Seite, dahinter liegt Reihe auf Reihe
  const auf = (x: number, z: number, dick: number) =>
    aufKopf(schaedel, Math.atan2(x, z) / RAD, Math.acos(Math.min(0.95, Math.hypot(x, z) / 0.5)) / RAD, dick);
  for (let reihe = 0; reihe < 5; reihe++) {
    for (let i = 0; i < 10; i++) {
      const w = Math.sin(i * 2.9 + reihe * 1.7);
      const x = -0.3 + (i + (reihe % 2) * 0.5) * 0.063;
      const z = Math.sqrt(Math.max(0.02, 0.4 ** 2 - x * x)) - reihe * 0.135 + w * 0.012;
      const h = (1 - reihe * 0.11) * (1 - (Math.abs(x) / 0.3) ** 3 * 0.3) + w * 0.06;
      const punkte = [[0, 0, 0.01], [0.01, 0.006, 0.105], [0.04, -0.07, 0.155], [0.085, -0.16, 0.148], [0.12 + w * 0.02, -0.235, 0.13 + w * 0.02]];
      teile.push(strang(punkte.map(([dx, dz, dick]) => auf(x + dx, z + dz, dick * h)), 0.045, HAARTOENE[(i * 3 + reihe) % 4], [10, 5]));
    }
  }
  // Ein paar einzelne Spitzen, damit es nicht wie ein Helm aussieht
  for (const [x, z, h] of [[-0.2, 0.36, 1], [-0.07, 0.41, 1.1], [0.05, 0.4, 1.15], [0.17, 0.37, 1.1], [0.26, 0.26, 1], [0.1, 0.2, 1.1], [-0.12, 0.16, 1.1], [0.02, -0.02, 1], [0.2, 0.05, 1]]) {
    teile.push(strang([[0, 0, 0.02], [0, 0.01, 0.13], [0.03, -0.04, 0.17], [0.075, -0.09, 0.195]].map(([dx, dz, dick]) => auf(x + dx, z + dz, dick * h)), 0.028, HAARTOENE[2], [8, 4]));
  }
  return teile;
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [...haare(schaedel), nase(gesicht, HAUT, ROT, { breit: 0.86, lang: 0.8, rot: 0.34 }), ohr(schaedel, 1, HAUT, '#e08e76'), ohr(schaedel, -1, HAUT, '#e08e76')];
  const [haut, rot] = [HAUT, ROT].map((f) => new THREE.Color(f));

  // Rote Wangen und die Falten vom Lachen
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 12, (u, v) => {
      const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const nah = Math.max(0, 1 - x * x - y * y);
      return { seite: s * (35 + x * 14), hoch: -16.5 + y * 8.5, dicke: 0.0095 * Math.min(1, nah * 3) - 0.006, farbe: haut.clone().lerp(rot, 0.5 * THREE.MathUtils.smoothstep(nah, 0, 0.8)) };
    }));
    // Lachfalte vom Nasenflügel zum Mundwinkel
    const falte = haut.clone().lerp(new THREE.Color(0xa8583f), 0.55);
    teile.push(gitter(14, 2, (u, v) => {
      const breit = Math.sin(u * Math.PI) ** 0.6 * 1.3;
      return { ort: aufKopf(gesicht, s * (12 + 12.5 * u ** 0.8 + (v - 0.5) * breit), -12 - 9.5 * u, 0.013), farbe: falte };
    }));
  }

  // Gerade, kräftige Brauen
  const braue = new THREE.Color(0x4a3527);
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 5, (u, v) => {
      const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
      return { seite: s * (8.5 + u * 28), hoch: 9.6 + 2 * Math.sin(u * 2.4) - u * u * 2.6 - (0.5 - v) * (5 - u * 2), dicke: 0.034 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.92 + 0.3 * v) };
    }));
  }

  // Dreitagebart: Kinn, Kiefer und Oberlippe, überall gleich kurz
  const stoppel = new THREE.Color(0x6b4c3a);
  teile.push(schale(gesicht, 72, 26, (u, v) => {
    const seite = (u - 0.5) * 158;
    const s = Math.abs(seite);
    const oben = s < 16 ? -17.5 : s < 48 ? -17.5 - THREE.MathUtils.smoothstep(s, 16, 40) * 14 : -31.5 + THREE.MathUtils.smoothstep(s, 48, 79) * 30;
    const unten = -64 + Math.max(0, s - 42) * 0.6;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 10, v * 5, (1 - v) * 5));
    const punkt = Math.sin(seite * 5.3 + hoch * 1.9) * Math.sin(hoch * 4.7 - seite * 1.5) * 0.14;
    const kinn = Math.exp(-((seite / 40) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 38, 50);
    return { seite, hoch, dicke: 0.0105 * Math.min(1, saum * 2) - 0.0065 + kinn * 0.004, farbe: haut.clone().lerp(stoppel, Math.max(0, (0.4 + kinn * 0.16 + punkt) * saum)) };
  }));

  // Breites Lachen, oben die Zahnreihe
  const [zahn, luecke, lippe, winkel] = [0xfffaf0, 0xe2d6c9, 0xc8705f, 0x6d2f2a].map((f) => new THREE.Color(f));
  teile.push(gitter(44, 14, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const [oben, unten] = [-24.4 + s * s * 4.6, -34.4 + a ** 2.7 * 14.2];
    const unterlippe = v > 0.8;
    const farbe = v < 0.09 || unterlippe ? lippe : a > 0.9 ? winkel : Math.abs(Math.sin(s * 15.7)) < 0.14 ? luecke : zahn;
    return { ort: aufKopf(gesicht, s * 22, oben + (unten - oben) * v, a > 0.96 || v > 0.97 ? 0.01 : unterlippe ? 0.021 : 0.017), farbe };
  }));
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Runde Sonnenbrille mit dünnem Goldrand, passend vor den Augen. */
const BRILLENHOEHE = 1.632;
const brille = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht } = kopfformen(modelle);
  const [quer, hoch, r] = [0.192, BRILLENHOEHE, 0.152];
  const tief = aufKopf(gesicht, 22, -2).z + 0.07;
  const vor = (x: number) => tief - x * x * 0.72;
  const teile: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const [glas, glanz] = [0x252a38, 0x8fa6c4].map((f) => new THREE.Color(f));
    teile.push(gitter(24, 5, (u, v) => {
      const w = u * Math.PI * 2;
      const [x, y] = [Math.cos(w) * v * r, Math.sin(w) * v * r];
      const streif = THREE.MathUtils.clamp(1 - Math.abs((x + y) / r - 0.75) * 4.5, 0, 1);
      return { ort: V(s * quer + x, hoch + y, vor(s * quer + x) + (1 - v * v) * 0.016), farbe: glas.clone().lerp(glanz, streif * 0.75) };
    }));
    const ring = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
      const w = (i / 24) * Math.PI * 2;
      const x = s * quer + Math.cos(w) * r;
      return V(x, hoch + Math.sin(w) * r, vor(x));
    }), true);
    teile.push(gefaerbt(new THREE.TubeGeometry(ring, 30, 0.0135, 5, true), GOLD, 0.8));
    const ecke = V(s * (quer + r), hoch + 0.045, vor(quer + r));
    teile.push(rohr(0.012, ecke, V(s * 0.49, hoch + 0.05, 0.03), GOLD), rohr(0.012, V(s * 0.49, hoch + 0.05, 0.03), V(s * 0.485, hoch - 0.01, -0.1), GOLD), gefaerbt(new THREE.SphereGeometry(0.018, 8, 6).translate(ecke.x, ecke.y, ecke.z), GOLD));
  }
  const steg = new THREE.CatmullRomCurve3([-0.045, -0.02, 0, 0.02, 0.045].map((x) => V(x, hoch + 0.045 - x * x * 14, tief + 0.012)));
  teile.push(gefaerbt(new THREE.TubeGeometry(steg, 10, 0.012, 6), GOLD, 0.8));
  return buendeln(teile);
});
const brilleAuf = einmal((modelle: Modelle) => brille(modelle).clone().translate(0, -1.241, 0));
/** Dieselbe Brille, ein Bügel steckt im Kragen des Shirts. */
const brilleAmShirt = einmal((modelle: Modelle) => {
  const g = brille(modelle).clone();
  g.computeBoundingBox();
  return g.translate(0, -BRILLENHOEHE, -g.boundingBox!.max.z).scale(0.56, 0.56, 0.3).rotateX(-0.2).rotateZ(-0.16).translate(0.02, 1.098, 0.318);
});

// ---------- Körper ----------

const LEIB: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.212], [1.09, 0.348, 0.252], [0.99, 0.362, 0.278], [0.88, 0.352, 0.278], [0.75, 0.342, 0.272], [0.62, 0.345, 0.276], [0.5, 0.35, 0.284],
];
const umfang = umfangVon(LEIB);
/** Wo die Jacke vorn offen steht, in Grad neben der Mitte. */
const offen = (y: number): number => 23 + 5 * THREE.MathUtils.smoothstep(y, 0.9, 1.15) + 6 * (1 - THREE.MathUtils.smoothstep(y, 0.45, 0.75));
const RIPPEN = 5;
const uvSetzen = (g: THREE.BufferGeometry, breit: number, hoch: number): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * breit * RIPPEN, uv.getY(i) * hoch * RIPPEN);
  return g;
};
const WEISS = new THREE.Color(1, 1, 1);

/** Offene Hemdjacke bis über die Hüfte, der Stoff ist fest und steht unten etwas ab. */
const jacke = (): THREE.BufferGeometry => gitter(60, 24, (u, v) => {
  const y = 1.24 - 0.78 * v;
  const o = offen(y) * RAD;
  const w = o + (Math.PI * 2 - o * 2) * u;
  const [b, t] = umfang(y);
  const weit = Math.min(0.036, 0.012 + v * 0.3) + 0.042 * v * v + 0.01 * Math.sin(w * 6 + v * 4) * v;
  return { ort: V(Math.sin(w) * (b + weit), y, Math.cos(w) * (t + weit)), farbe: WEISS };
});
const kragen = (): THREE.BufferGeometry[] => [-1, 1].flatMap((s) => {
  const { flach, kante } = umlegekragen(s, umfang, offen, 0.05);
  return [uvSetzen(flach, 0.5, 0.13), uvSetzen(kante, 0.5, 0.01)];
});
/** Langer Ärmel mit Manschette, in der Armbeuge wirft er Falten. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => uvSetzen(rundum(24, 26, (u, v) => {
  const x = 0.13 + 0.61 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const bund = THREE.MathUtils.smoothstep(v, 0.84, 0.87);
  const beuge = Math.exp(-(((v - 0.5) / 0.2) ** 2));
  const r = armdicke(x) + 0.024 * Math.min(1, v * 8) + 0.009 * Math.sin(v * 46 + Math.sin(w) * 1.2) * beuge * (1 - bund) + 0.016 * bund;
  const hell = v > 0.835 && v < 0.865 ? 0.5 : v > 0.98 ? 0.6 : 1 + 0.16 * Math.sin(v * 46 + Math.sin(w) * 1.2) * beuge;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: WEISS.clone().multiplyScalar(hell) };
}), 0.75, 0.61);
const aermelloch = (s: 1 | -1): THREE.BufferGeometry => gitter(24, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.74) + 0.04, 0.05, v);
  return { ort: V(s * (0.74 - v * 0.012), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x15151c) };
});

/** Sandfarbene Stoffhose, über dem Schuh ein kleiner Knick. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [
    [0.6, 0.12, 0.84], [0.55, 0.156, 0.92], [0.49, 0.16, 1], [0.42, 0.157, 1.02], [0.36, 0.152, 1], [0.31, 0.15, 1.04], [0.26, 0.144, 1], [0.215, 0.143, 1.02], [0.175, 0.14, 0.94], [0.145, 0.146, 1.04], [0.118, 0.142, 0.96], [0.11, 0.134, 0.66], [0.13, 0.11, 0.5],
  ];
  return rundum(30, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.02;
    const knitter = Math.sin(w * 3 + y * 30) * 0.5 + Math.sin(w * 5 - y * 19) * 0.3;
    const naht = Math.abs(Math.sin(w) * s - 1) < 0.01;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen + knitter * 0.003), y, Math.cos(w) * (r + knitter * 0.003) + 0.012), farbe: new THREE.Color(HOSE).multiplyScalar(hell * (0.96 + knitter * 0.05) * (naht ? 0.8 : 1)) };
  });
};

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  return {
    shirt: haut(rumpfForm(LEIB)(0, 0), rumpfgewicht),
    jacke: haut(jacke(), rumpfgewicht),
    koeper: [...kragen().map((g) => haut(g, rumpfgewicht)), ...seiten.map(([s, n]) => haut(aermel(s), armgewicht(n)))],
    farbig: seiten.flatMap(([s, n]) => [haut(aermelloch(s), armgewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(schuh(s, SCHUHE), fussgewicht(n))]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Squash-Schläger: langer dünner Schaft, kleiner tropfenförmiger Kopf. Steht aufrecht (+y), die Schlagfläche zeigt nach vorn (+z). */
const schlaegerform = einmal(() => {
  const [mitte, rx, ry] = [0.68, 0.152, 0.2];
  const tief = 1.35;
  const rand = (w: number) => {
    const [x, y] = [Math.sin(w), Math.cos(w)];
    return V(x * rx * (y < 0 ? 1 - 0.34 * y * y : 1), mitte + y * ry * (y < 0 ? tief : 1), 0);
  };
  const kopf = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, i) => rand((i / 36) * Math.PI * 2)), true);
  const teile = [gefaerbt(new THREE.TubeGeometry(kopf, 56, 0.0195, 8, true), 0xf0562a, 0.86)];
  // Oben ein heller Schutzstreifen
  const schutz = new THREE.CatmullRomCurve3([-0.62, -0.3, 0, 0.3, 0.62].map((w) => rand(w).add(V(0, 0.006, 0))));
  teile.push(gefaerbt(new THREE.TubeGeometry(schutz, 14, 0.021, 8), 0xfff4e4, 0.9));
  const breite = (y: number) => {
    const c = (y - mitte) / (y < mitte ? ry * tief : ry);
    return rx * Math.sqrt(Math.max(0, 1 - c * c)) * (c < 0 ? 1 - 0.34 * c * c : 1);
  };
  for (let y = mitte - ry * tief + 0.04; y < mitte + ry - 0.01; y += 0.037) teile.push(gefaerbt(new THREE.BoxGeometry(breite(y) * 2, 0.0062, 0.005).translate(0, y, 0.002), 0xfdfcf0, 1));
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.037;
    const [unten, oben] = [-1, 1].map((s) => {
      let [innen, aussen] = [mitte, mitte + s * ry * (s < 0 ? tief : 1)];
      for (let k = 0; k < 14; k++) {
        const h = (innen + aussen) / 2;
        if (breite(h) > Math.abs(x)) innen = h;
        else aussen = h;
      }
      return innen;
    });
    teile.push(gefaerbt(new THREE.BoxGeometry(0.0062, oben - unten, 0.005).translate(x, (oben + unten) / 2, 0), 0xfdfcf0, 1));
  }
  teile.push(rohr(0.017, V(0, 0.12, 0), V(0, mitte - ry * tief, 0), 0x23242e, 0.02), quader(0.05, 0.05, 0.036, 0, mitte - ry * tief - 0.01, 0, 0xf0562a, 0.012));
  teile.push(rundum(12, 18, (u, v) => {
    const w = u * Math.PI * 2;
    const r = 0.032 + 0.003 * Math.sin(v * 48 + w);
    return { ort: V(Math.sin(w) * r, 0.14 - v * 0.27, Math.cos(w) * r), farbe: new THREE.Color(0xffd23a).multiplyScalar(0.84 + 0.16 * Math.sin(v * 48 + w)) };
  }), gefaerbt(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 12).translate(0, -0.135, 0), 0x23242e));
  return buendeln(teile);
});

/** Karten in der linken Hand, gefächert. Die Bilder zeigen zu ihm (−z), auf der Rückseite sind sie blau. */
const faecherform = einmal(() => {
  const ruecken = (b: number, h: number, y: number, farbe: number) => gefaerbt(new THREE.BoxGeometry(b, 0.02, h).translate(0, y, 0), farbe, 1);
  const g = buendeln((['laubkarte', 'eichelkarte', 'schellenkarte'] as const).flatMap((name, i) => {
    const w = (i - 1) * -0.42;
    return [requisit(name).clone(), ruecken(0.46, 0.72, -0.014, 0x4a7fe8), ruecken(0.26, 0.46, -0.02, 0xcfe0ff)]
      .map((t) => t.rotateX(-Math.PI / 2).translate(0, 0.5, i * 0.04).rotateZ(w));
  }));
  return g.scale(0.36, 0.36, 0.36);
});
/** Das Ass. Steht aufrecht, das A zeigt nach vorn (+z). */
const assform = einmal(() => requisit('asskarte').clone().scale(0.29, 0.29, 0.29));

const RUHIG: Haltung = {
  rechts: [[0, -0.2, -1.08], [0, -1.75, 0.75]], links: [[0, -0.5, -1], [0, -0.95, 0.5]], schlaeger: [-0.95, 0.1, -0.3], brust: [0, 0, 0], kopf: [0.02, 0.06, 0],
};
const LAUFEN: Haltung = { ...RUHIG, rechts: [[0, -0.3, -1], [0, -0.95, 0.35]], schlaeger: [0.7, -0.2, 0.25], links: [[0, -0.4, -1.05], [0, -0.9, 0.35]], kopf: [0, 0, 0] };
/** Beim Moderieren: aufrecht, der Schläger ist der Zeigestab. Er wechselt zwischen beiden Haltungen hin und her. */
const ZEIGEN: Haltung = {
  rechts: [[0, -0.55, 0.3], [0, -0.35, 0.25]], links: [[0, -0.45, -0.5], [0, -0.6, 0.75]], schlaeger: [0.5, 0.2, 0.4], brust: [-0.06, 0.16, 0], kopf: [-0.06, -0.2, 0],
};
const ZEIGEN_ZWEI: Haltung = {
  rechts: [[0, -0.75, 0.05], [0, -0.5, 0.35]], links: [[0, -0.85, -0.75], [0, -0.85, 0.5]], schlaeger: [0.8, -0.3, -0.2], brust: [0.02, -0.16, 0], kopf: [0, 0.24, 0],
};
const ABLAUF: Record<string, Ablauf> = {
  // Kurzer flacher Schlag aus dem Handgelenk
  squash: [
    [0, RUHIG],
    [0.5, { rechts: [[0, 0.45, -0.3], [0, -0.9, 0.55]], links: [[0, -0.9, -0.5], [0, -0.7, 0.3]], schlaeger: [-0.5, -0.9, 0.5], brust: [0.05, -0.55, 0], kopf: [0, 0.45, 0] }],
    [1, { rechts: [[0, -0.75, -0.5], [0, -0.3, 0]], links: [[0, -0.3, -0.7], [0, -0.8, 0.3]], schlaeger: [0, 0.2, 1.65], brust: [0.2, 0.3, 0], kopf: [-0.05, -0.2, 0] }],
    [1.5, { rechts: [[0, -1.7, -0.1], [0, -1.05, 0.45]], links: [[0, 0.1, -0.75], [0, -0.8, 0.3]], schlaeger: [-0.4, 1.9, 0.7], brust: [0.12, 0.6, 0], kopf: [0, -0.45, 0] }],
    [2.5, RUHIG],
  ],
  // Weit ausgeholt und von oben durchgezogen
  schmettern: [
    [0, RUHIG],
    [0.55, { rechts: [[0, 0.45, 0.35], [0, -0.75, 1.2]], links: [[0, -0.9, 0.5], [0, -0.3, 0.3]], schlaeger: [-1.2, 0, -0.35], brust: [-0.25, -0.6, 0.12], kopf: [-0.1, 0.45, 0] }],
    [1, { rechts: [[0, -0.85, 0.35], [0, -0.12, 0.15]], links: [[0, -0.3, -0.6], [0, -1, 0.3]], schlaeger: [0.75, 0.1, 0.45], brust: [0.2, 0.35, 0], kopf: [-0.1, -0.25, 0] }],
    [1.5, { rechts: [[0, -1.75, -0.6], [0, -0.55, 0.1]], links: [[0, 0.25, -0.75], [0, -0.7, 0.3]], schlaeger: [2.2, 0.75, 0], brust: [0.45, 0.6, 0], kopf: [-0.2, -0.4, 0] }],
    [2.7, RUHIG],
  ],
  // Die Karten kommen aus der linken Hand, von der rechten Schulter weg nach vorn
  austeilen: [
    [0, RUHIG],
    [0.5, { rechts: [[0, -0.05, -1.05], [0, -1.6, 0.75]], links: [[0, -1.6, -0.35], [0, -1.45, 0.2]], schlaeger: [-0.95, 0.1, -0.3], brust: [0, -0.5, 0], kopf: [0.05, 0.3, 0] }],
    [1, { rechts: [[0, 0.1, -0.95], [0, -1.5, 0.75]], links: [[0, -0.75, -0.12], [0, -0.06, 0.05]], schlaeger: [-0.95, 0.1, -0.3], brust: [0.14, 0.35, 0], kopf: [-0.02, -0.25, 0] }],
    [1.7, { rechts: [[0, 0.1, -0.95], [0, -1.5, 0.75]], links: [[0, -0.2, -0.1], [0, -0.1, 0.1]], schlaeger: [-0.95, 0.1, -0.3], brust: [0.1, 0.5, 0], kopf: [-0.02, -0.4, 0] }],
    [2.8, RUHIG],
  ],
  vortragen: [
    [0, RUHIG],
    [0.6, { rechts: [[0, -0.75, -0.85], [0, -1.2, 0.5]], links: [[0, -0.75, -0.85], [0, -1.2, 0.5]], schlaeger: [0.4, 0.4, 0.4], brust: [0.16, 0, 0], kopf: [0.14, 0, 0] }],
    [1, ZEIGEN],
    [3, ZEIGEN],
  ],
};
const SCHLAG = new Set(['squash', 'schmettern']);

function bauen(modelle: Modelle): Koerper {
  const modell = SkeletonUtils.clone(modelle.figuren.barbar.scene);
  const { skeleton: skelett, bindMatrix } = netzMitNamen(modell, 'Barbarian_Body') as THREE.SkinnedMesh;
  const bindung = bindMatrix.clone();
  const alt: THREE.Mesh[] = [];
  modell.traverse((o) => {
    if (o instanceof THREE.Mesh) alt.push(o);
  });
  alt.forEach((o) => o.removeFromParent());

  const bild = (figur: 'ritter' | 'barbar', teil: string) => (netzMitNamen(modelle.figuren[figur].scene, teil).material as THREE.MeshStandardMaterial).map!;
  const texturen = {
    kopf: farbfelder(bild('ritter', 'Knight_Head'), { '0,0': HAUT }),
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#cfb98f' }),
    shirt: shirt(HAUT), jacke: hemdjacke(), koeper: koeper(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), shirt: toonStoff({ map: texturen.shirt }),
    jacke: toonStoff({ map: texturen.jacke, beidseitig: true }), koeper: toonStoff({ map: texturen.koeper, farbig: true, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
  };
  const [vorn, hinten] = gesichtsteile(modelle);
  haut(dreieckeBehalten(vorn, (feld) => feld !== '1,0'), stoffe.kopf);
  haut(hinten, stoffe.kopf);
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.shirt, stoffe.shirt);
  haut(g.jacke, stoffe.jacke);
  g.koeper.forEach((f) => haut(f, stoffe.koeper));
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '') => {
    const n = new THREE.Mesh(f, farbig);
    n.name = name;
    return n;
  };
  const [aufDerNase, amShirt] = [netz(brilleAuf(modelle), 'Brille'), netz(brilleAmShirt(modelle), 'Brille am Shirt')];
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)), aufDerNase);
  ansetzen(skelett, 'chest', amShirt);
  const [schlaeger, faecher, ass] = [netz(schlaegerform(0), 'Schlaeger'), netz(faecherform(0), 'Karten'), netz(assform(0), 'Ass')];
  modell.getObjectByName('handslotr')!.add(schlaeger);
  modell.getObjectByName('handslotl')!.add(faecher);
  // Das Ass steckt am linken Handgelenk im Ärmel und liegt dort flach auf
  ass.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  ansetzen(skelett, 'lowerarml', ass);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = RUHIG;
  let zeit = Math.random() * 10;
  const stark = { arme: 1, wach: 1, ass: 0 };
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      // Ausgeteilte Karten sind weg, bis er die nächsten aufnimmt
      { teil: faecher, zeigen: (l, handlung, getroffen) => !l.gefallen && handlung !== 'vortragen' && !(l.moderiert && !l.laeuft && !handlung) && !(handlung === 'austeilen' && getroffen) },
      // Pokergesicht: Die Brille kommt auf die Nase, sobald die nächste Fähigkeit gezinkt ist
      { teil: aufDerNase, zeigen: (l) => l.ass },
      { teil: amShirt, zeigen: (l) => !l.ass },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const ziel = ablauf ? haltungBei(ablauf, fortschritt) : l.laeuft ? LAUFEN : l.moderiert && !handlung ? (zeit % 2.2 < 1.1 ? ZEIGEN : ZEIGEN_ZWEI) : RUHIG;
      // Schläge folgen den Schlüsselbildern genau, sonst gleitet er in die neue Haltung
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (!ablauf ? 11 : SCHLAG.has(handlung!) ? 60 : 30)));
      const frei = !!ablauf || (!handlung && !l.siegt && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      stark.ass = weich(stark.ass, Number(l.ass && !l.gefallen), 9);
      const arme = stark.arme * stark.wach;

      const lauf = l.laeuft ? Math.sin(zeit * 11) * 0.1 : Math.sin(zeit * 2.2) * 0.02;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      armR.oben.stellen(armdrehung(-1, [ro[0], ro[1] + lauf, ro[2]]), arme);
      armR.unten.stellen(armdrehung(-1, ru), arme);
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf, lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, lu), arme);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      // Mit dem Ass im Ärmel senkt er den Kopf ein wenig und schaut über den Brillenrand
      genick.drehen((jetzt.kopf[0] + 0.07 * stark.ass) * stark.wach, jetzt.kopf[1] * stark.wach, jetzt.kopf[2] * stark.wach);

      ausrichten(modell, schlaeger, jetzt.schlaeger, arme);
      if (faecher.visible) ausrichten(modell, faecher, [0.55, 0.25, 0.12 + Math.sin(zeit * 1.7) * 0.03], arme);

      // Frisch aufgesetzt rutscht sie noch ein Stück die Nase hinauf
      aufDerNase.position.set(0, -0.11 * (1 - stark.ass), 0.09 * (1 - stark.ass));
      ass.position.set(0.755 + 0.1 * stark.ass, 1.107 + 0.088 + 0.012 * stark.ass, 0);
    },
  };
}

export const julian: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
