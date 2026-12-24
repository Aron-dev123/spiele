import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { SCHEINFARBEN, V, geldschein, quader, rohr } from './bauteile';
import { fussgewicht, schuh } from './beine';
import { BLAU, blaumann, fahnentuch } from './chiggi-stoffe';
import { type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper, Lage } from './index';
import { type Profil, arm, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, umlegekragen, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f3c3a4';
const HAND = '#f6cdb2';
const ROT = '#e08f78';
const GOLD = 0xf2c23a;
const LEDER = 0x7a4a26;
const SCHUHE = { sohle: 0x3a3230, streifen: 0x8a5a2c, oben: 0xc98a45, dunkel: 0x5a3a20, schnur: 0xf2d27a };
/** Dunkelblond, die Spitzen heller. */
const HAARTOENE = [0x8a6538, 0xa67c46, 0xbf9354, 0xd4aa66];

// ---------- Kopf ----------

const ansatz = haaransatz([[0, 31], [28, 32], [44, 27], [58, 13], [74, 6], [90, 1], [104, -12], [126, -24], [180, -27]]);

/** An den Seiten kurz, oben etwas länger und nach vorn oben gestrubbelt. */
const haare = (schaedel: Kopfform): THREE.BufferGeometry[] => {
  const [dunkel, mittel, haut] = [0x8a6538, 0xb08648, 0xe2b48e].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 60, 18, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.12);
    const oben = THREE.MathUtils.smoothstep(hoch, 24, 50);
    const rau = Math.sin(seite * 1.7 + hoch * 0.9) * Math.sin(hoch * 1.3 - seite * 0.4);
    const kurz = 1 - THREE.MathUtils.smoothstep(hoch, -20, 32);
    return { seite, hoch, dicke: (0.026 + oben * 0.04 + rau * 0.006) * saum - 0.007 * (1 - saum), farbe: dunkel.clone().lerp(mittel, 0.4 + rau * 0.35 + oben * 0.25).lerp(haut, 0.36 * kurz + 0.3 * (1 - saum)) };
  })];
  const auf = (x: number, z: number, dick: number) =>
    aufKopf(schaedel, Math.atan2(x, z) / RAD, Math.acos(Math.min(0.95, Math.hypot(x, z) / 0.5)) / RAD, dick);
  // Innerhalb der Krone stehen die Haare hoch
  for (let i = 0; i < 24; i++) {
    const [r, w] = [0.3 * Math.sqrt((i + 0.5) / 24), i * 2.4];
    const [x, z, q] = [Math.sin(w) * r - 0.02, Math.cos(w) * r - 0.07, Math.sin(i * 2.9)];
    teile.push(strang([auf(x, z, 0.02), auf(x + 0.01, z + 0.03, 0.085), auf(x + 0.03 + q * 0.02, z + 0.09, 0.115 + q * 0.015), auf(x + 0.07 + q * 0.03, z + 0.17, 0.1 + q * 0.03)], 0.052, HAARTOENE[(i * 3) % 4], [7, 5]));
  }
  // Vorn schauen die Spitzen unter dem Reif hervor und fallen zur Seite
  for (let i = 0; i < 12; i++) {
    const [seite, q] = [-46 + i * 8.4, Math.sin(i * 2.3)];
    const h = 44 - (Math.abs(seite) / 46) ** 2 * 5;
    teile.push(strang([aufKopf(schaedel, seite, h, 0.05), aufKopf(schaedel, seite + 3, h - 6, 0.1), aufKopf(schaedel, seite + 8 + q * 3, h - 10.5 - q * 2, 0.088), aufKopf(schaedel, seite + 14 + q * 4, h - 12 - q * 3, 0.05)], 0.034, HAARTOENE[(i * 5 + 1) % 4], [8, 5]));
  }
  return teile;
};

/** Krone: glatter Reif, acht Zacken mit Kugeln, vorn ein roter Stein. Sitzt ein wenig schief. */
const krone = (): THREE.BufferGeometry[] => {
  const [gold, hell, schatten] = [GOLD, 0xffe07a, 0xa87418].map((f) => new THREE.Color(f));
  const ZACKEN = 8;
  const form = (w: number, y: number): THREE.Vector3 => {
    const r = 1 + 0.34 * y;
    return V(Math.sin(w) * 0.462 * r, y, Math.cos(w) * 0.486 * r);
  };
  const rand = (w: number): number => {
    const t = Math.abs((((w / (Math.PI * 2)) * ZACKEN) % 1) - 0.5) * 2;
    return 0.15 + 0.2 * (1 - t) ** 1.15;
  };
  const wand = (innen: boolean) => gitter(ZACKEN * 10, 6, (u, v) => {
    const w = (innen ? 1 - u : u) * Math.PI * 2;
    const p = form(w, rand(w) * v);
    if (innen) p.multiply(V(0.95, 1, 0.95));
    return { ort: p, farbe: innen ? schatten : v < 0.4 ? gold : gold.clone().lerp(hell, (v - 0.4) * 1.2) };
  });
  const reif = (y: number, dick: number) => gefaerbt(new THREE.TorusGeometry(1, dick, 6, 48).rotateX(Math.PI / 2).scale(0.468 * (1 + 0.34 * y), 0.47, 0.492 * (1 + 0.34 * y)).translate(0, y, 0), 0xffd65a, 0.85);
  const teile = [wand(false), wand(true), reif(0.008, 0.05), reif(0.125, 0.034)];
  for (let i = 0; i < ZACKEN; i++) {
    const w = ((i + 0.5) / ZACKEN) * Math.PI * 2;
    teile.push(gefaerbt(new THREE.SphereGeometry(0.042, 10, 8).translate(...form(w, 0.365).toArray()), 0xffe07a, 0.8));
    const stein = i === 0 ? 0xe2231f : i % 2 ? 0x2f6fe0 : 0xe2231f;
    const p = form((i / ZACKEN) * Math.PI * 2, 0.068).multiply(V(1.02, 1, 1.02));
    teile.push(gefaerbt(new THREE.SphereGeometry(i ? 0.034 : 0.05, 10, 8).scale(1, 0.85, 1).translate(...p.toArray()), stein, 0.75));
  }
  const lage = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.1, 0, -0.11)).setPosition(0.02, 2.015, -0.015);
  return teile.map((t) => t.applyMatrix4(lage));
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const [haut, rot] = [HAUT, ROT].map((f) => new THREE.Color(f));
  const teile = [
    ...haare(schaedel), ...krone(), nase(gesicht, HAUT, ROT, { breit: 0.84, lang: 0.98, rot: 0.42 }),
    ohr(schaedel, 1, HAUT, '#e6937c'), ohr(schaedel, -1, HAUT, '#e6937c'),
  ];

  // Rosige Wangen
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 14, 10, (u, v) => {
      const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const nah = Math.max(0, 1 - x * x - y * y);
      return { seite: s * (37 + x * 13), hoch: -17 + y * 8, dicke: 0.0095 * Math.min(1, nah * 3) - 0.006, farbe: haut.clone().lerp(rot, 0.42 * THREE.MathUtils.smoothstep(nah, 0, 0.8)) };
    }));
  }

  // Helle Brauen, die rechte zieht er hoch: Er weiß es besser
  const braue = new THREE.Color(0x966a38);
  for (const s of [-1, 1]) {
    const hoeher = s < 0 ? 3.4 : 0;
    teile.push(schale(gesicht, 16, 5, (u, v) => {
      const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
      return { seite: s * (8.5 + u * 27), hoch: 9.2 + hoeher + (2 + hoeher * 0.5) * Math.sin(u * 2.4) - u * u * 2.8 - (0.5 - v) * (4.4 - u * 1.8), dicke: 0.032 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.92 + 0.3 * v) };
    }));
  }

  // Helle Bartstoppeln
  const stoppel = new THREE.Color(0xb08a5c);
  teile.push(schale(gesicht, 54, 18, (u, v) => {
    const seite = (u - 0.5) * 156;
    const s = Math.abs(seite);
    const oben = s < 16 ? -17.5 : s < 48 ? -17.5 - THREE.MathUtils.smoothstep(s, 16, 40) * 14 : -31.5 + THREE.MathUtils.smoothstep(s, 48, 78) * 28;
    const hoch = oben + (-64 + Math.max(0, s - 42) * 0.6 - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 10, v * 5, (1 - v) * 5));
    const punkt = Math.sin(seite * 5.3 + hoch * 1.9) * Math.sin(hoch * 4.7 - seite * 1.5) * 0.17;
    const kinn = Math.exp(-((seite / 26) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 36, 48);
    return { seite, hoch, dicke: 0.0105 * Math.min(1, saum * 2) - 0.0065 + kinn * 0.004, farbe: haut.clone().lerp(stoppel, Math.max(0, (0.36 + kinn * 0.2 + punkt) * saum)) };
  }));

  // Zufriedenes Schmunzeln, ein Mundwinkel höher als der andere
  const [lippe, strich] = [0xcf8070, 0x7e3d33].map((f) => new THREE.Color(f));
  const bogen = (s: number): number => -28.6 + s * s * 4.4 - s * 2.1;
  teile.push(gitter(30, 6, (u, v) => {
    const s = (u - 0.5) * 2;
    const dick = 5.2 * (1 - s * s * 0.72);
    return { ort: aufKopf(gesicht, s * 17 - 1, bogen(s) + (0.42 - v) * dick, 0.012 + 0.012 * Math.sin(v * Math.PI)), farbe: Math.abs(v - 0.42) < 0.13 || Math.abs(s) > 0.95 ? strich : lippe };
  }));

  // Heller Schnauzer, schmal und kurz
  const [bart, hell] = [0xa3743e, 0xd2a262].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 36, 8, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const oben = -15.6 - THREE.MathUtils.smoothstep(a, 0.3, 1) * 7.5;
    const tief = -22.4 - THREE.MathUtils.smoothstep(a, 0.5, 1) * 4.6;
    const rund = Math.min(1, (1 - a) * 4) * Math.min(1, v * 4, (1 - v) * 4) * (1 - 0.45 * Math.exp(-((s / 0.07) ** 2)));
    const haar = Math.sin(s * 42 + v * 5 * Math.sign(s));
    return { seite: s * 21, hoch: THREE.MathUtils.lerp(oben, tief, v), dicke: (0.034 + haar * 0.005 - 0.012 * a) * Math.sqrt(Math.max(0, rund)) - 0.003, farbe: bart.clone().lerp(hell, 0.42 + haar * 0.34) };
  }));
  return buendeln(teile).translate(0, -1.241, 0);
});

const ohneBrauen = einmal((gesicht: THREE.BufferGeometry) => dreieckeBehalten(gesicht, (feld) => feld !== '1,0'));

// ---------- Körper ----------

/** Groß und schlank, der Blaumann sitzt locker. */
const LEIB: Profil = [
  [1.27, 0.11, 0.11], [1.215, 0.19, 0.16], [1.16, 0.29, 0.21], [1.09, 0.36, 0.258], [0.99, 0.378, 0.288], [0.88, 0.37, 0.288], [0.75, 0.356, 0.28], [0.62, 0.35, 0.28], [0.48, 0.355, 0.288],
];
const umfang = umfangVon(LEIB);
const STOFF = new THREE.Color(BLAU);
const faerben = (g: THREE.BufferGeometry, farbe: THREE.ColorRepresentation): THREE.BufferGeometry => gefaerbt(g, farbe, 1);

/** Kragen, vorn offen, mit dunkler Kante. */
const kragen = (): THREE.BufferGeometry[] => [-1, 1].flatMap((s) => {
  const { flach, kante } = umlegekragen(s, umfang, (y) => 34 * THREE.MathUtils.clamp((y - 1.03) / 0.24, 0, 1) ** 1.25, 0.02);
  return [faerben(flach, 0x4a80d0), faerben(kante, 0x1c3870)];
});

/** Weiter Ärmel bis über den Ellbogen, unten zweimal umgeschlagen. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => {
  const profil: [x: number, ab: number, hell: number][] = [[0.11, 0.004, 1], [0.17, 0.022, 1], [0.24, 0.028, 1.02], [0.32, 0.034, 1], [0.4, 0.052, 0.98], [0.455, 0.05, 0.72], [0.458, 0.07, 1.32], [0.5, 0.074, 1.36], [0.54, 0.07, 1.3], [0.548, 0.05, 0.6], [0.53, 0.012, 0.45]];
  return rundum(26, profil.length - 1, (u, v) => {
    const w = (u - 0.5) * Math.PI * 2 * s;
    const [x, ab, hell] = profil[Math.round(v * (profil.length - 1))];
    const r = armdicke(x) + ab + 0.006 * Math.sin(w * 5 + x * 22) * Math.min(1, v * 3);
    return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: STOFF.clone().multiplyScalar(hell * (0.97 + 0.05 * Math.sin(w * 4 + x * 30))) };
  });
};

/** Weites Hosenbein mit Kniepolster und Reflexstreifen, fällt auf den Stiefel. */
const hosenbein = (s: 1 | -1) => {
  const profil: [y: number, r: number][] = [
    [0.6, 0.12], [0.55, 0.166], [0.49, 0.176], [0.43, 0.176], [0.405, 0.177], [0.4, 0.175], [0.35, 0.172], [0.3, 0.17], [0.27, 0.169], [0.265, 0.169], [0.236, 0.17], [0.232, 0.17], [0.204, 0.171], [0.2, 0.171], [0.172, 0.172], [0.168, 0.172], [0.13, 0.176], [0.112, 0.17], [0.108, 0.158], [0.125, 0.12],
  ];
  const [polster, naht, gelb, silber] = [0x27406e, 0xb8d0f4, 0xf0d23c, 0xe9edf2].map((f) => new THREE.Color(f));
  return rundum(34, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.03;
    const knitter = Math.sin(w * 3 + y * 30) * 0.5 + Math.sin(w * 5 - y * 19) * 0.3;
    const knie = Math.cos(w) > 0.5 && y > 0.268 && y < 0.402;
    const streifen = y < 0.234 && y > 0.17;
    const mitte = y < 0.206 && y > 0.198;
    const seitennaht = Math.abs(Math.sin(w) * s - 1) < 0.012;
    const farbe = knie ? polster : streifen ? (mitte ? silber : gelb) : seitennaht ? naht : STOFF.clone().multiplyScalar(y < 0.11 ? 0.6 : 0.96 + knitter * 0.05);
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen + knitter * 0.003), y, Math.cos(w) * (r + knitter * 0.003 + (knie ? 0.012 : 0)) + 0.012), farbe };
  });
};

/** Werkzeuggürtel mit goldener Schnalle, Hammer, Zollstock und einem Bündel Scheine. */
const guertel = einmal(() => {
  const [leder, dunkel] = [LEDER, 0x4e2e16].map((f) => new THREE.Color(f));
  const band = rundum(40, 6, (u, v) => {
    const w = u * Math.PI * 2;
    const p = v * Math.PI * 2;
    const [b, t] = umfang(0.6);
    const ab = 0.026 + Math.sin(p) * 0.014;
    return { ort: V(Math.sin(w) * (b + ab), 0.6 + Math.cos(p) * 0.043, Math.cos(w) * (t + ab)), farbe: Math.abs(Math.cos(p)) > 0.8 ? dunkel : leder };
  });
  const z = umfang(0.6)[1] + 0.045;
  const rechts = [
    quader(0.2, 0.2, 0.1, 0, -0.07, 0, 0x8f5a30, 0.03), quader(0.21, 0.07, 0.11, 0, 0.02, 0.002, LEDER, 0.02),
    ...[-0.03, 0, 0.03].map((x, i) => quader(0.026, 0.24, 0.035, x - 0.04, 0.09, 0, i === 1 ? 0xffe07a : 0xf2c230, 0.006)),
    rohr(0.016, V(0.05, 0, 0), V(0.05, 0.16, 0), 0xd8322e), rohr(0.016, V(0.05, 0.16, 0), V(0.05, 0.19, 0), 0xf6dfae, 0.004),
  ].map((g) => g.rotateY(-72 * RAD).translate(-0.4, 0.55, 0.12));
  const links = [
    rohr(0.022, V(0, -0.34, 0), V(0, 0.05, 0), 0xc08a4c), quader(0.18, 0.075, 0.07, 0.005, 0.06, 0, 0x9aa0ae, 0.016), quader(0.05, 0.1, 0.08, 0.075, 0.06, 0, 0x7a8090, 0.012), rohr(0.012, V(-0.05, 0.0, 0.04), V(0.05, 0.0, 0.04), 0x4e2e16),
  ].map((g) => g.rotateY(80 * RAD).translate(0.425, 0.58, 0.04));
  const buendel = SCHEINFARBEN.map((f, i) => geldschein(f, 0.24, 0.13, 0.004).rotateX(Math.PI / 2).rotateZ(1.25 + i * 0.22).translate(-0.19 + i * 0.022, 1.085, umfang(1.05)[1] + 0.03 + i * 0.004));
  return { hueft: buendeln([band, quader(0.13, 0.1, 0.03, 0, 0.6, z, GOLD, 0.02), quader(0.07, 0.045, 0.034, 0, 0.6, z, 0x8a5a1c, 0.008), ...rechts, ...links]), brust: buendeln(buendel) };
});

/** Goldene Uhr am linken Handgelenk, braunes Lederband. */
const uhr = einmal(() => {
  const [band, gold] = [0x6a3f22, GOLD].map((f) => new THREE.Color(f));
  return buendeln([
    rundum(24, 2, (u, v) => {
      const w = u * Math.PI * 2;
      const r = 0.094 + Math.sin(v * Math.PI) * 0.008;
      return { ort: V(0.68 + (v - 0.5) * 0.05, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: band };
    }),
    gefaerbt(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 18).translate(0.68, 1.107 + 0.108, 0), gold, 0.9), gefaerbt(new THREE.CylinderGeometry(0.04, 0.04, 0.034, 18).translate(0.68, 1.107 + 0.108, 0), 0xfffaf0, 1),
    quader(0.006, 0.006, 0.03, 0.68, 1.107 + 0.126, -0.012, 0x2a2430, 0.002), quader(0.022, 0.006, 0.006, 0.69, 1.107 + 0.126, 0, 0x2a2430, 0.002),
  ]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  const { hueft, brust } = guertel(0);
  return {
    anzug: haut(rumpfForm(LEIB)(0.006, 0.012), rumpfgewicht),
    farbig: [
      ...seiten.flatMap(([s, n]) => [
        haut(aermel(s), armgewicht(n)), haut(faerben(arm(s, 0.42, 0.8), HAUT), armgewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(schuh(s, SCHUHE), fussgewicht(n)),
      ]),
      ...kragen().map((g) => haut(g, rumpfgewicht)), haut(hueft, () => [['hips', 1]]), haut(brust, () => [['chest', 1]]), haut(uhr(0), () => [['lowerarml', 1]]),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** So lang ist der Fahnenstab über und unter der Hand. */
const STAB = { unten: -0.52, oben: 1.62 };
const TUCH = { breit: 0.98, hoch: 0.65 };
/** Holzstab mit goldener Spitze, die Hand sitzt im Ursprung. */
export const fahnenstab = einmal(() => buendeln([
  rohr(0.032, V(0, STAB.unten, 0), V(0, STAB.oben, 0), 0x9a6a3a), gefaerbt(new THREE.SphereGeometry(0.06, 12, 8).translate(0, STAB.oben, 0), GOLD, 0.8),
  gefaerbt(new THREE.ConeGeometry(0.062, 0.24, 8).translate(0, STAB.oben + 0.14, 0), 0xffe07a, 0.75), rohr(0.02, V(0, STAB.unten, 0), V(0, STAB.unten - 0.12, 0), 0xc9ccd6, 0.05),
  ...[0, 1].map((i) => rohr(0.042, V(0, STAB.oben - 0.1 - i * (TUCH.hoch - 0.03), 0), V(0, STAB.oben - 0.07 - i * (TUCH.hoch - 0.03), 0), GOLD)),
]));

/** Das Tuch weht. Alle Fahnen teilen sich eine Form, also bewegt sie sich überall gleich. */
export const tuch = einmal(() => {
  const g = new THREE.PlaneGeometry(TUCH.breit, TUCH.hoch, 14, 6).translate(TUCH.breit / 2 + 0.03, STAB.oben - 0.085 - TUCH.hoch / 2, 0);
  // Das Bild steht in der Leinwand richtig herum, Three.js zählt von unten
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const ruhe = (g.getAttribute('position') as THREE.BufferAttribute).clone();
  let zuletzt = -1;
  return {
    form: g,
    /** `zeit` in Sekunden. Zwei Aufrufe im selben Bild rechnen nur einmal. */
    wehen(zeit: number): void {
      if (Math.abs(zeit - zuletzt) < 1e-4) return;
      zuletzt = zeit;
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        const t = ruhe.getX(i) / TUCH.breit;
        const w = t * 6.2 - zeit * 7;
        p.setXYZ(i, ruhe.getX(i) * (1 - 0.05 * t), ruhe.getY(i) - 0.07 * t * t + 0.02 * t * Math.sin(w * 0.7), Math.sin(w) * 0.085 * Math.sqrt(t));
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
});

/** Fünf Scheine als Fächer, die Hand hält sie unten. */
const faecher = einmal(() => buendeln([0, 1, 2, 3, 4].map((i) => geldschein(SCHEINFARBEN[[0, 1, 0, 2, 0][i]], 0.44, 0.22, 0.012)
  .rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 0.24, i * 0.012).rotateZ((2 - i) * 0.36))));

const RUHIG: Haltung = {
  rechts: [[0, -0.42, -0.72], [0, -0.75, 0.28]], links: [[0, -0.3, -0.95], [0, -1.05, 0.62]], schlaeger: [0.03, 0, 0.05], brust: [0, 0, 0], kopf: [-0.05, 0, 0],
};
const LAUFEN: Haltung = { ...RUHIG, rechts: [[0, -0.32, -0.7], [0, -0.85, 0.3]], schlaeger: [-0.24, 0, 0.1] };
/** Fahne in die Luft, Scheine hinterher. */
const JUBELN: Haltung = { rechts: [[0, -0.35, 0.6], [0, -0.15, 0.55]], links: [[0, -0.3, 0.4], [0, -0.3, 0.75]], schlaeger: [0, 0, 0.12], brust: [-0.06, 0, 0], kopf: [-0.12, 0, 0] };
/** Fahne voraus beim Sprung, zum Einrammen. */
const SPRINGEN: Haltung = { rechts: [[0, -0.9, 0.55], [0, -0.35, 0.3]], links: [[0, -0.6, 0.5], [0, -0.4, 0.4]], schlaeger: [0.55, 0, 0.1], brust: [0.16, 0, 0], kopf: [-0.12, 0, 0] };
const ABLAUF: Record<string, Ablauf> = {
  // Die Stange saust von hinten oben auf den Gegner
  fahnenhieb: [
    [0, RUHIG],
    [0.5, { ...RUHIG, rechts: [[0, -0.5, 0.5], [0, -1.1, 0.4]], schlaeger: [-0.9, 0, 0.2], brust: [-0.08, -0.3, 0], kopf: [0, 0.2, 0] }],
    [1, { ...RUHIG, rechts: [[0, -1.3, -0.15], [0, -0.2, 0]], schlaeger: [1.35, 0.2, 0], brust: [0.2, 0.28, 0], kopf: [-0.12, -0.2, 0] }],
    [1.5, { ...RUHIG, rechts: [[0, -1.3, -0.35], [0, -0.3, 0]], schlaeger: [1.6, 0.2, 0], brust: [0.2, 0.32, 0], kopf: [-0.12, -0.22, 0] }],
    [2.6, RUHIG],
  ],
  // Mit dem Bündel Scheine quer übers Gesicht
  scheinklatsche: [
    [0, RUHIG],
    [0.5, { ...RUHIG, links: [[0, 0.5, -0.05], [0, -0.5, 0.35]], brust: [0, 0.42, 0], kopf: [0, -0.3, 0] }],
    [1, { ...RUHIG, links: [[0, -1.35, 0.02], [0, -0.5, 0]], brust: [0.08, -0.3, 0], kopf: [-0.05, 0.2, 0] }],
    [1.5, { ...RUHIG, links: [[0, -1.75, -0.1], [0, -0.95, 0]], brust: [0.08, -0.5, 0], kopf: [-0.05, 0.36, 0] }],
    [2.6, RUHIG],
  ],
  // Arm nach vorn: dorthin soll die Leiter
  drehleiter: [
    [0, RUHIG],
    [0.5, { ...RUHIG, links: [[0, -0.9, 0.5], [0, -0.9, 0.5]], brust: [-0.05, 0.12, 0], kopf: [0, 0, 0] }],
    [1, { ...RUHIG, links: [[0, -1.42, 0.05], [0, -0.05, 0.05]], schlaeger: [-0.2, 0, 0.15], brust: [0.14, -0.12, 0], kopf: [-0.1, 0.08, 0] }],
    [2.4, { ...RUHIG, links: [[0, -1.4, 0.08], [0, -0.1, 0.05]], schlaeger: [-0.2, 0, 0.15], brust: [0.1, -0.12, 0], kopf: [-0.1, 0.08, 0] }],
    [3.6, RUHIG],
  ],
  // Mit beiden Händen in die Luft
  geldregen: [
    [0, RUHIG],
    [0.6, { ...RUHIG, links: [[0, -1.1, -0.9], [0, -0.7, 0]], brust: [0.2, 0, 0], kopf: [0.05, 0, 0] }],
    [1, { ...RUHIG, rechts: [[0, -0.35, 0.35], [0, -0.15, 0.5]], links: [[0, -0.5, 0.65], [0, -0.1, 0.4]], schlaeger: [0, 0, 0.2], brust: [-0.16, 0, 0], kopf: [-0.2, 0, 0] }],
    [2.2, { ...RUHIG, rechts: [[0, -0.1, 0.2], [0, -0.1, 0.4]], links: [[0, 0.1, 0.25], [0, -0.05, 0.35]], schlaeger: [0, 0, 0.3], brust: [-0.18, 0, 0], kopf: [-0.24, 0, 0.05] }],
    [3.4, RUHIG],
  ],
  // Wie ein Speerwurf
  fahnenwurf: [
    [0, RUHIG],
    [0.55, { ...RUHIG, rechts: [[0, 0.35, 0.5], [0, -1.2, 0.5]], links: [[0, -1.3, 0.2], [0, -0.1, 0]], schlaeger: [0.9, 0, 0], brust: [-0.12, -0.5, 0], kopf: [0, 0.4, 0] }],
    [1, { ...RUHIG, rechts: [[0, -1.2, 0.5], [0, -0.3, 0]], links: [[0, 0.1, -0.7], [0, -0.5, 0]], schlaeger: [1.3, 0, 0], brust: [0.28, 0.35, 0], kopf: [-0.2, -0.25, 0] }],
    [1.6, { ...RUHIG, rechts: [[0, -1.6, -0.5], [0, -0.3, 0]], brust: [0.3, 0.45, 0], kopf: [-0.2, -0.3, 0] }],
    [2.7, RUHIG],
  ],
  absperrung: [[0, SPRINGEN], [1, SPRINGEN], [2, RUHIG]],
};
const SCHNELL = new Set(['fahnenhieb', 'scheinklatsche', 'fahnenwurf']);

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': BLAU }),
    anzug: blaumann(HAUT), tuch: fahnentuch(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), anzug: toonStoff({ map: texturen.anzug }), tuch: toonStoff({ map: texturen.tuch, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
  };
  const [gesicht, schaedel] = gesichtsteile(modelle);
  // Die Brauen des Ritters fallen weg, er hat eigene
  [ohneBrauen(gesicht), schaedel].forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.anzug, stoffe.anzug);
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '', stoff: THREE.Material = farbig) => {
    const n = new THREE.Mesh(f, stoff);
    n.name = name;
    return n;
  };
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)));
  const [fahne, wind, scheine] = [new THREE.Group(), new THREE.Group(), netz(faecher(0), 'Scheine')];
  fahne.name = 'Fahne';
  wind.add(netz(tuch(0).form, 'Tuch', stoffe.tuch));
  fahne.add(netz(fahnenstab(0)), wind);
  modell.getObjectByName('handslotr')!.add(fahne);
  modell.getObjectByName('handslotl')!.add(scheine);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = RUHIG;
  let zeit = 0;
  let weht = Math.PI;
  let nachLinks = true;
  const stark = { arme: 1, wach: 1 };
  const jubelt = (l: Lage, handlung: string | null) => !l.gefallen && (l.siegt || handlung === 'jubel');
  const springt = (l: Lage, handlung: string | null) => !l.gefallen && (l.springt || handlung === 'absperrung');
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      // Geworfen ist geworfen, danach zieht er die nächste
      { teil: fahne, zeigen: (l, h, getroffen) => !l.gefallen && !(h === 'fahnenwurf' && getroffen) },
      { teil: scheine, zeigen: (l, h, getroffen) => !l.gefallen && !(h === 'geldregen' && getroffen) },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const ziel = springt(l, handlung) ? SPRINGEN : ablauf ? haltungBei(ablauf, fortschritt) : jubelt(l, handlung) ? JUBELN : l.laeuft ? LAUFEN : RUHIG;
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (!ablauf ? 11 : SCHNELL.has(handlung!) ? 60 : 30)));
      const frei = !!ablauf || jubelt(l, handlung) || springt(l, handlung) || (!handlung && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      const arme = stark.arme * stark.wach;

      const lauf = l.laeuft ? Math.sin(zeit * 11) : Math.sin(zeit * 2.2) * 0.1;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      armR.oben.stellen(armdrehung(-1, [ro[0], ro[1] + lauf * 0.1, ro[2]]), arme);
      armR.unten.stellen(armdrehung(-1, ru), arme);
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf * 0.26, lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, lu), arme);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      genick.drehen(jetzt.kopf[0] * stark.wach, jetzt.kopf[1] * stark.wach, jetzt.kopf[2] * stark.wach);

      if (fahne.visible) {
        ausrichten(modell, fahne, [jetzt.schlaeger[0] + (l.laeuft ? lauf * 0.05 : 0), jetzt.schlaeger[1], jetzt.schlaeger[2]], stark.wach);
        // Das Tuch weht immer quer zur Kamera und weg vom Körper, sonst sieht man nur seine Kante
        const winkel = modell.parent?.parent?.rotation.y ?? 0;
        const seite = -Math.cos(winkel) - Math.sin(winkel);
        if (Math.abs(seite) > 0.2) nachLinks = seite < 0;
        let d = (nachLinks ? Math.PI : 0) + 0.18 - weht;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        weht += d * (1 - Math.exp(-dt * 9));
        wind.rotation.y = weht - winkel;
        tuch(0).wehen(zeit);
      }
      if (scheine.visible) ausrichten(modell, scheine, [handlung === 'scheinklatsche' ? 0.5 : -0.3, handlung === 'scheinklatsche' ? -0.8 : 0.1, handlung === 'drehleiter' ? 0 : -0.15], stark.wach);
    },
  };
}

export const chiggi: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
