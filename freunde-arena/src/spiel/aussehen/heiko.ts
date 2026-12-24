import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V, quader, rohr } from './bauteile';
import { fussgewicht, schuh } from './beine';
import { type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import { armbild, geripptesTop, hemdstoff } from './heiko-stoffe';
import type { Aussehen, Koerper, Lage } from './index';
import { type Profil, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, umlegekragen, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f2bd9c';
/** Magnesia an den Händen, deshalb heller als der Rest. */
const HAND = '#fae6d8';
const ROT = '#e08a70';
const HOSE = 0xf4f3ee;
const GOLD = 0xe8b84a;
const SCHLAEPPCHEN = { sohle: 0xd9cfbc, streifen: 0xd9cfbc, oben: 0xfffdf6, dunkel: 0xe8e2d2, schnur: 0xfffdf6 };
const HAARTOENE = [0x4e3120, 0x68432a, 0x855a36, 0xa67748];

// ---------- Kopf ----------

/** Hohe Stirn, kurze Seiten, Koteletten bis in den Bart. */
const ansatz = haaransatz([[0, 38], [28, 35], [46, 26], [58, 12], [68, -8], [80, -12], [88, 8], [104, 10], [118, -10], [138, -30], [180, -36]]);

/** Oben lang und verwuschelt, nach vorn rechts gestrichen. An den Seiten kurz. */
const haare = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { schaedel } = kopfformen(modelle);
  const [dunkel, mittel] = [HAARTOENE[0], HAARTOENE[1]].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 64, 16, (u, v) => {
    const seite = u * 360;
    const rand = ansatz(seite);
    const hoch = rand + (90 - rand) * v;
    const rau = Math.sin(seite * 0.9 + hoch * 0.7) * Math.sin(hoch * 0.8 - seite * 0.33);
    const oben = THREE.MathUtils.smoothstep(hoch, 18, 46);
    return { seite, hoch, dicke: (0.028 + 0.06 * oben + rau * 0.01) * THREE.MathUtils.smoothstep(v, 0, 0.14) - 0.004, farbe: dunkel.clone().lerp(mittel, 0.35 + rau * 0.5 + oben * 0.2) };
  })];
  // Büschel: Jedes kommt von oben hinten, hebt sich und fällt nach vorn und zu seiner rechten Seite
  let nr = 0;
  const bueschel = (seite: number, hoch: number, dreh: number, lang: number, heben: number, dick: number) => {
    const w = Math.sin(++nr * 2.7);
    const von = aufKopf(schaedel, seite, hoch, 0.05);
    const nach = aufKopf(schaedel, seite + dreh, hoch - lang, 0.075 + 0.03 * w);
    const mitte = von.clone().lerp(nach, 0.5).add(aufKopf(schaedel, seite + dreh * 0.5, hoch - lang * 0.5, 0).sub(V(0, 1.66, 0)).normalize().multiplyScalar(heben));
    teile.push(strang([von, mitte, nach], dick * (1 + w * 0.12), HAARTOENE[1 + (nr * 5) % 3], [9, 5]));
  };
  // Von hinten nach vorn in Reihen, die vorderste hängt in die Stirn. Der Zufall ist fest, damit alle Heikos gleich aussehen
  const wirr = (i: number, k: number) => Math.sin(i * 2.399 + k * 1.7);
  for (let i = 0; i < 20; i++) bueschel(118 - i * 18, 84 + wirr(i, 1) * 4, -34 + wirr(i, 2) * 30, 26 + wirr(i, 3) * 8, 0.1 + 0.05 * wirr(i, 4), 0.046);
  for (let i = 0; i < 24; i++) bueschel(98 - i * 8.6, 72 + wirr(i, 5) * 5, -30 + wirr(i, 6) * 20, 27 + wirr(i, 7) * 9, 0.1 + 0.05 * wirr(i, 8), 0.046);
  for (let i = 0; i < 21; i++) {
    const s = 58 - i * 5.4;
    bueschel(s + 14, 60 + wirr(i, 9) * 5, -28 + wirr(i, 1) * 15, 27 + wirr(i, 2) * 8 + (i > 9 ? 6 : 0), 0.085 + 0.035 * wirr(i, 3), 0.043);
  }
  // Am Hinterkopf und über den Ohren stehen ein paar Spitzen ab
  for (let i = 0; i < 26; i++) {
    const seite = 74 + i * 8.6;
    const w = wirr(i, 4);
    const von = aufKopf(schaedel, seite, 60 + w * 8, 0.05);
    const nach = aufKopf(schaedel, seite + w * 13, 30 + wirr(i, 5) * 11, 0.1 + 0.035 * wirr(i, 6));
    teile.push(strang([von, aufKopf(schaedel, seite + w * 5, 46 + w * 8, 0.1), nach], 0.045, HAARTOENE[(i * 2) % 3], [8, 5]));
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Eine kräftige Braue. */
const braue = (gesicht: Kopfform, s: number): THREE.BufferGeometry => {
  const farbe = new THREE.Color(0x5a3a24);
  return schale(gesicht, 16, 5, (u, v) => {
    const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
    // Die linke zieht er etwas hoch
    const hoch = 9.6 + (s > 0 ? 2.2 : 0) + 3 * Math.sin(u * 2.3) - u * u * 3 - (0.5 - v) * (4.8 - u * 1.8);
    return { seite: s * (9 + u * 26), hoch, dicke: 0.034 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: farbe.clone().multiplyScalar(0.92 + 0.3 * Math.sin(u * 30 + v * 4) ** 2) };
  });
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [nase(gesicht, HAUT, ROT, { breit: 0.98, lang: 1.02, rot: 0.5 }), ohr(schaedel, 1, HAUT, '#e2957e'), ohr(schaedel, -1, HAUT, '#e2957e'), braue(gesicht, 1), braue(gesicht, -1)];

  // Kurzer Vollbart, rötlich braun, zu den Ohren hin ausgedünnt. Um den Mund bleibt er frei
  const [bart, hell, haut] = [0x7a4a2a, 0xa66a3e, HAUT].map((f) => new THREE.Color(f));
  const mund = (seite: number, hoch: number) => (seite / 19.5) ** 2 + ((hoch + 30.5) / 7.4) ** 2;
  teile.push(schale(gesicht, 72, 26, (u, v) => {
    const seite = (u - 0.5) * 166;
    const s = Math.abs(seite);
    // Oberkante: Schnauzer unter der Nase, dann am Mund vorbei, über die Wange bis zur Kotelette
    const oben = s < 24 ? -14.6 - (s / 24) ** 2 * 5 : -19.6 - 5.5 * Math.sin(Math.min(1, (s - 24) / 26) * Math.PI) + THREE.MathUtils.smoothstep(s, 48, 83) * 24;
    const unten = -66 + Math.max(0, s - 40) * 0.72;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 9, v * 6, (1 - v) * 6));
    const haar = Math.sin(seite * 2.9 + hoch * 1.7) * Math.sin(hoch * 2.6 - seite * 0.8);
    const offen = THREE.MathUtils.smoothstep(mund(seite, hoch), 0.86, 1.3);
    const dick = (0.036 + haar * 0.006 - 0.014 * THREE.MathUtils.smoothstep(s, 46, 80)) * Math.sqrt(saum) * offen;
    return { seite, hoch, dicke: dick - 0.005, farbe: haut.clone().lerp(bart.clone().lerp(hell, 0.45 + haar * 0.45), Math.min(1, saum * 2.2) * Math.min(1, offen * 1.6)) };
  }));
  // Breites Lachen
  const [zahn, luecke, lippe, winkel] = [0xfffaf2, 0xe4d9cd, 0xc9705e, 0x70322b].map((f) => new THREE.Color(f));
  teile.push(gitter(32, 12, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const [oben, unten] = [-25.4 + s * s * 3.8, -37.5 + a ** 2.3 * 15];
    const farbe = v < 0.08 ? lippe : v > 0.86 ? lippe : a > 0.9 ? winkel : v > 0.74 ? winkel : Math.abs(Math.sin(s * 14.1)) < 0.13 ? luecke : zahn;
    return { ort: aufKopf(gesicht, s * 19, oben + (unten - oben) * v, a > 0.96 || v > 0.97 || v < 0.03 ? 0.008 : v > 0.86 ? 0.024 : 0.018), farbe };
  }));

  // Links oben am Ohr ein silberner Ring, unten hängt ein spitzes Dreieck aus hellem Holz
  const o = aufKopf(schaedel, 86, -7, 0.045);
  teile.push(
    gefaerbt(new THREE.TorusGeometry(0.034, 0.0105, 6, 14).rotateY(0.5).translate(o.x + 0.05, o.y + 0.1, o.z - 0.035), 0xdfe5ee, 0.85),
    gefaerbt(new THREE.TorusGeometry(0.02, 0.008, 6, 12).translate(o.x + 0.035, o.y - 0.125, o.z + 0.005), 0xdfe5ee, 0.85),
    gefaerbt(new THREE.ConeGeometry(0.042, 0.15, 4).rotateX(Math.PI).scale(1, 1, 0.6).translate(o.x + 0.035, o.y - 0.225, o.z + 0.005), GOLD, 0.8),
  );
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Eckige schwarze Partybrille mit gelben Gläsern, Mitte zwischen den Augen im Ursprung, Blick nach vorn (+z). */
const brillenfront = (): THREE.BufferGeometry[] => {
  const glas = (s: 1 | -1) => {
    const ecken = (r: number) => [[-0.15, 0.1], [0.12, 0.115], [0.17, 0.05], [0.15, -0.09], [0.06, -0.135], [-0.08, -0.13], [-0.155, -0.05]].map(([x, y]) => new THREE.Vector2(x * r * s, y * r));
    const rahmen = new THREE.Shape(ecken(1.12));
    rahmen.holes.push(new THREE.Path(ecken(0.84)));
    return [
      gefaerbt(new THREE.ExtrudeGeometry(rahmen, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), 0x1b1a22, 0.85),
      gefaerbt(new THREE.ExtrudeGeometry(new THREE.Shape(ecken(0.88)), { depth: 0.012, bevelEnabled: false }).translate(0, 0, 0.018), 0xffc62e, 0.72),
      quader(0.03, 0.13, 0.006, 0, 0, 0.034, 0xfff3b8, 0.002).applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.5)).translate(-0.03, 0.01, 0),
    ].map((g) => g.translate(s * 0.198, 0, 0));
  };
  return [...glas(1), ...glas(-1), quader(0.09, 0.05, 0.05, 0, 0.03, 0.022, 0x1b1a22, 0.014)];
};
const brilleAuf = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const vorn = aufKopf(gesicht, 0, -5, 0.085);
  const buegel = [-1, 1].map((s) => rohr(0.02, V(s * 0.35, vorn.y + 0.05, vorn.z + 0.01), aufKopf(schaedel, s * 92, 5, 0.05), 0x1b1a22, 0.016));
  return buendeln([buendeln(brillenfront()).scale(0.92, 0.88, 1).translate(0, vorn.y, vorn.z), ...buegel]).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Turnerkreuz: breite Brust und Schultern, schmale Taille. */
const LEIB: Profil = [
  [1.27, 0.13, 0.125], [1.215, 0.215, 0.175], [1.16, 0.32, 0.225], [1.09, 0.385, 0.27], [0.99, 0.402, 0.298], [0.88, 0.374, 0.282], [0.75, 0.325, 0.256], [0.62, 0.318, 0.255], [0.5, 0.334, 0.27],
];
const umfang = umfangVon(LEIB);
const WEISS = new THREE.Color(1, 1, 1);
const STREIFEN = 1.35;
const uvSetzen = (g: THREE.BufferGeometry, breit: number, quer = false): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (quer ? uv.getY(i) : uv.getX(i)) * breit * STREIFEN, quer ? uv.getX(i) : uv.getY(i));
  return g;
};
/** Wo das Hemd vorn offen steht, in Grad neben der Mitte. Weit genug, dass man das Top sieht. */
const offen = (y: number): number => 34 + 4 * THREE.MathUtils.smoothstep(y, 0.85, 1.15) + 10 * (1 - THREE.MathUtils.smoothstep(y, 0.5, 0.78));

const hemd = (): THREE.BufferGeometry => {
  const [oben, unten] = [1.24, 0.5];
  return uvSetzen(gitter(60, 24, (u, v) => {
    const y = oben + (unten - oben) * v;
    const o = offen(y) * RAD;
    const w = o + (Math.PI * 2 - o * 2) * u;
    const [b, t] = umfang(y);
    const falte = 0.013 * Math.sin(w * 7 + v * 3) * v;
    // Unten fällt der Stoff gerade von der Brust, die Taille liegt frei darunter
    const [bb, bt] = umfang(0.99);
    const haengt = THREE.MathUtils.smoothstep(v, 0.35, 0.8) * 0.75;
    const weit = Math.min(0.026, 0.01 + v * 0.3) + 0.02 * v * v + falte;
    return { ort: V(Math.sin(w) * (b + Math.max(0, bb - b) * haengt + weit), y + Math.abs(Math.sin(w)) ** 6 * 0.05 * THREE.MathUtils.smoothstep(v, 0.8, 1), Math.cos(w) * (t + Math.max(0, bt - t) * haengt + weit)), farbe: v > 0.97 ? new THREE.Color(0.84, 0.8, 0.78) : WEISS };
  }), 2.4);
};
const kragen = (): THREE.BufferGeometry[] => [-1, 1].flatMap((s) => {
  const { flach, kante } = umlegekragen(s, umfang, offen, 0.04);
  return [uvSetzen(flach, 0.16, true), uvSetzen(kante, 0.01, true)];
});

/** Kräftiger als bei allen anderen: Schulter, Bizeps und Unterarm treten hervor. */
const dicke = (x: number): number => armdicke(x) * (1.32 - 0.2 * THREE.MathUtils.smoothstep(x, 0.6, 0.8));
const muskelarm = (s: 1 | -1): THREE.BufferGeometry => rundum(22, 24, (u, v) => {
  const x = 0.13 + 0.67 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const glocke = (mitte: number, breit: number) => Math.exp(-(((x - mitte) / breit) ** 2));
  const bizeps = glocke(0.345, 0.065) * Math.max(0, Math.sin(w * s)) * 0.046;
  const trizeps = glocke(0.34, 0.07) * Math.max(0, -Math.sin(w * s)) * 0.032;
  const elle = glocke(0.56, 0.06) * Math.max(0, Math.cos(w)) * 0.022;
  const r = dicke(x) + bizeps + trizeps + elle;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: WEISS };
});
/** Weiter kurzer Ärmel, endet über dem Bizeps. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => uvSetzen(rundum(28, 12, (u, v) => {
  const x = 0.12 + 0.27 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = dicke(x) + 0.022 * Math.min(1, v * 6) + 0.036 * v + 0.007 * Math.sin(w * 5 + v * 6) * v;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: v > 0.94 ? new THREE.Color(0.72, 0.68, 0.66) : WEISS };
}), 1.3);
const aermelloch = (s: 1 | -1): THREE.BufferGeometry => gitter(28, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(dicke(0.39) + 0.056, 0.06, v);
  return { ort: V(s * (0.388 - v * 0.02), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x8d746c) };
});

/** Lange weiße Turnhose mit Steg: Oberschenkel und Wade zeichnen sich ab, außen eine rote Biese. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.62, 0.12, 0.84], [0.56, 0.166, 0.92], [0.5, 0.178, 0.97], [0.44, 0.172, 1], [0.38, 0.15, 1], [0.33, 0.137, 0.97], [0.28, 0.146, 1], [0.23, 0.145, 1], [0.18, 0.122, 0.98], [0.13, 0.106, 0.95], [0.075, 0.104, 0.9]];
  return rundum(30, 30, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const stelle = v * (profil.length - 1);
    const i = Math.min(profil.length - 2, Math.floor(stelle));
    const t = stelle - i;
    const [y, r, hell] = [0, 1, 2].map((k) => profil[i][k] + (profil[i + 1][k] - profil[i][k]) * t);
    const wade = Math.exp(-(((y - 0.25) / 0.06) ** 2)) * Math.max(0, -Math.cos(w)) * 0.026;
    const schenkel = Math.exp(-(((y - 0.47) / 0.07) ** 2)) * Math.max(0, Math.cos(w)) * 0.018;
    const innen = Math.max(0, -s * Math.sin(w)) * 0.034 * THREE.MathUtils.smoothstep(y, 0.3, 0.5);
    const biese = Math.sin(w) * s > 0.955;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen), y, Math.cos(w) * (r + wade + schenkel) + 0.01), farbe: new THREE.Color(biese ? 0xd8402f : HOSE).multiplyScalar(hell * (0.94 + 0.06 * Math.cos(w))) };
  });
};

/** Bund und Schritt der Turnhose, geht nahtlos in die Beine über. */
const bund = () => rundum(40, 12, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.66 - 0.28 * v;
  const [b, t] = umfang(Math.max(0.5, y));
  const rund = Math.sqrt(Math.max(0, 1 - (Math.max(0, 0.52 - y) / 0.142) ** 2));
  return { ort: V(Math.sin(w) * (b + 0.016) * rund, y, Math.cos(w) * (t + 0.016) * rund), farbe: new THREE.Color(v < 0.12 ? 0xd8402f : HOSE).multiplyScalar(1 - 0.16 * v) };
});
/** Turnschläppchen, an den Enden zugemacht. */
const schlaeppchen = (s: 1 | -1) => buendeln([
  schuh(s, SCHLAEPPCHEN), ...[[-0.145, 0.05], [0.3, 0.081]].map(([z, y]) => gefaerbt(new THREE.SphereGeometry(0.036, 10, 8).scale(0.6, 1, 0.5).translate(s * 0.172, y, z), SCHLAEPPCHEN.sohle, 0.9)),
]).scale(1, 0.86, 0.96);

/** Feine Goldkette mit kleinem schwarzem Anhänger. */
const kette = einmal(() => {
  const punkte = Array.from({ length: 26 }, (_, i) => {
    const w = (i / 26) * Math.PI * 2;
    const vorn = Math.max(0, Math.cos(w)) ** 3;
    const y = 1.225 - 0.15 * vorn;
    const [b, t] = umfang(y);
    return V(Math.sin(w) * (b + 0.016) * (1 - 0.35 * vorn), y, Math.cos(w) * (t + 0.02 + vorn * 0.012));
  });
  const z = umfang(1.05)[1] + 0.045;
  return buendeln([gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte, true), 60, 0.0105, 5, true), GOLD, 0.85), quader(0.042, 0.068, 0.02, 0, 1.032, z, 0x23222c, 0.01), gefaerbt(new THREE.TorusGeometry(0.013, 0.005, 5, 10).translate(0, 1.07, z), GOLD, 0.9)]);
});
/** Goldene Uhr und ein geflochtenes helles Band am linken Arm. */
const uhr = einmal(() => {
  const y = 1.107;
  const glied = [new THREE.Color(GOLD), new THREE.Color(0xffe08a), new THREE.Color(0xb98a2c)];
  const band = rundum(36, 4, (u, v) => {
    const w = u * Math.PI * 2;
    const r = 0.106 + 0.008 * Math.sin(v * Math.PI);
    return { ort: V(0.69 + (v - 0.5) * 0.066, y + Math.cos(w) * r, Math.sin(w) * r), farbe: glied[(Math.floor(u * 35.99) + Math.round(v * 4)) % 3] };
  });
  const zopf = rundum(30, 2, (u, v) => {
    const w = u * Math.PI * 2;
    return { ort: V(0.625 + (v - 0.5) * 0.026 + Math.cos(w) * 0.004, y + Math.cos(w) * (0.118 + Math.sin(v * Math.PI) * 0.008), Math.sin(w) * (0.118 + Math.sin(v * Math.PI) * 0.008)), farbe: new THREE.Color(Math.floor(u * 29.99) % 2 ? 0xf2e2c4 : 0xcdb48c) };
  });
  return buendeln([
    band, zopf,
    gefaerbt(new THREE.CylinderGeometry(0.066, 0.07, 0.034, 22).translate(0.69, y + 0.118, 0), GOLD), gefaerbt(new THREE.CylinderGeometry(0.052, 0.052, 0.008, 22).translate(0.69, y + 0.137, 0), 0xfff0c0, 1),
    quader(0.008, 0.004, 0.042, 0.69, y + 0.143, 0.014, 0x3a2c1a, 0.001), quader(0.028, 0.004, 0.008, 0.702, y + 0.143, 0, 0x3a2c1a, 0.001),
  ]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  // Die Brille hängt an einem Bügel im Ausschnitt, ein Glas über dem anderen
  const z = umfang(0.98)[1] + 0.055;
  const haengt = buendeln([...brillenfront(), rohr(0.02, V(0.36, 0.05, 0.02), V(0.44, 0.05, -0.07), 0x1b1a22)]).scale(0.6, 0.6, 0.6).rotateZ(Math.PI / 2 + 0.16).rotateX(-0.06).translate(0.1, 0.925, z);
  return {
    top: haut(rumpfForm(LEIB)(0, 0), rumpfgewicht),
    hemd: [hemd(), ...kragen()].map((g) => haut(g, rumpfgewicht)).concat(seiten.map(([s, n]) => haut(aermel(s), armgewicht(n)))),
    arme: seiten.map(([s, n]) => haut(muskelarm(s), armgewicht(n))),
    farbig: [
      haut(kette(0), () => [['chest', 1]]), haut(uhr(0), () => [['lowerarml', 1]]), haut(bund(), rumpfgewicht),
      ...seiten.flatMap(([s, n]) => [haut(aermelloch(s), armgewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(schlaeppchen(s), fussgewicht(n))]),
    ],
    brille: haut(haengt, () => [['chest', 1]]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Schlankes hohes Glas, wie es im Kranz serviert wird. */
const [GLASHOCH, GRIFF] = [0.5, 0.2];
const glasradius = (y: number) => 0.078 + 0.026 * (y / GLASHOCH);
const glasfest = einmal(() => buendeln([
  gefaerbt(new THREE.CylinderGeometry(0.08, 0.078, 0.05, 18).translate(0, 0.025, 0), 0xe6f2f8, 0.85),
  gefaerbt(new THREE.TorusGeometry(glasradius(GLASHOCH), 0.009, 6, 24).rotateX(Math.PI / 2).translate(0, GLASHOCH, 0), 0xf2fbff, 0.9),
]).translate(0, -GRIFF, 0));
const glaswand = einmal(() => new THREE.LatheGeometry([0, 0.5, 1].map((t) => new THREE.Vector2(glasradius(t * GLASHOCH) + 0.003, t * GLASHOCH)), 20).translate(0, -GRIFF, 0));
/** Bier von fast leer bis randvoll. */
const FUELLUNGEN = [0.13, 0.24, 0.35, 0.45];
const bier = einmal(() => FUELLUNGEN.map((hoch) => {
  const saft = [0, 0.5, 1].map((t) => 0.05 + (hoch - 0.05) * t).map((y) => new THREE.Vector2(glasradius(y) - 0.006, y));
  return buendeln([
    gefaerbt(new THREE.LatheGeometry(saft, 18), 0xf6a81c, 0.84), gefaerbt(new THREE.CylinderGeometry(glasradius(hoch) + 0.002, glasradius(hoch) - 0.004, 0.06, 18).translate(0, hoch + 0.03, 0), 0xfffaf0, 0.94),
  ]).translate(0, -GRIFF, 0);
}));
/** Schaum an der Faust, solange der nächste Schlag aufgeladen ist. */
const schaumfaust = einmal(() => buendeln(Array.from({ length: 13 }, (_, i) => {
  const [w, h] = [i * 2.4, Math.asin(1 - ((i + 0.5) / 13) * 2)];
  const r = 0.055 + (i % 3) * 0.018;
  return gefaerbt(new THREE.SphereGeometry(r, 9, 7).translate(Math.cos(w) * Math.cos(h) * 0.13, Math.sin(h) * 0.13, Math.sin(w) * Math.cos(h) * 0.13), i % 4 === 1 ? 0xffb52a : 0xfffaf0, 0.9);
})));

// ---------- Haltungen ----------

const RUHIG: Haltung = {
  rechts: [[0, -0.2, -0.92], [0, -0.55, 0.12]], links: [[0, -0.1, -0.9], [0, -1.12, 0.32]], schlaeger: [0, 0, 0], brust: [0, 0, 0], kopf: [0, 0, 0],
};
/** Ohne Glas hängen beide Arme gleich. */
const LEER: Haltung = { ...RUHIG, links: [[0, -0.2, -0.92], [0, -0.55, 0.12]] };
const LAUFEN: Haltung = { ...LEER, rechts: [[0, -0.15, -0.94], [0, -1.15, 0.2]], links: [[0, -0.15, -0.94], [0, -1.15, 0.2]] };
/** Fäuste oben. */
const DECKUNG: Haltung = { ...RUHIG, rechts: [[0, -0.75, -0.62], [0, -1.6, 0.5]], links: [[0, -0.95, -0.5], [0, -1.35, 0.5]] };
/** Beide Arme am Kopf vorbei nach oben. */
const GESTRECKT: Haltung = { ...LEER, rechts: [[0, -0.72, 1.12], [0, -0.1, 0.1]], links: [[0, -0.72, 1.12], [0, -0.1, 0.1]], brust: [-0.16, 0, 0], kopf: [-0.22, 0, 0] };
/** Kreuzhang: Arme waagerecht, Brust raus. */
const KREUZ: Haltung = { ...LEER, rechts: [[0, 0.02, 0.05], [0, 0, 0.02]], links: [[0, 0.02, 0.05], [0, 0, 0.02]], brust: [-0.08, 0, 0], kopf: [-0.1, 0, 0] };
/** So hängt er am Reck, die Hände vor dem Gesicht. */
const REICHWEITE: Haltung = { ...LEER, rechts: [[0, -1.25, 0.72], [0, -0.12, 0.1]], links: [[0, -1.25, 0.72], [0, -0.12, 0.1]], brust: [0, 0, 0], kopf: [-0.12, 0, 0] };
/** Gelandet: Arme hoch, Brust raus, wie vor den Kampfrichtern. */
const GESTANDEN: Haltung = { ...LEER, rechts: [[0, -0.12, 0.82], [0, 0, 0.12]], links: [[0, -0.12, 0.82], [0, 0, 0.12]], brust: [-0.18, 0, 0], kopf: [-0.18, 0, 0] };
const JUBELN: Haltung = { ...RUHIG, rechts: [[0, -0.3, 0.62], [0, -0.9, 0.7]], links: [[0, -0.95, 0.42], [0, -0.5, 0.5]], brust: [-0.08, 0, 0], kopf: [-0.12, 0, 0.06] };
const ABLAUF: Record<string, Ablauf> = {
  turnfaust: [
    [0, RUHIG], [0.5, { ...DECKUNG, rechts: [[0, 0.5, -0.4], [0, -1.7, 0.2]], brust: [0, -0.5, 0], kopf: [0, 0.4, 0] }],
    [1, { ...DECKUNG, rechts: [[0, -1.5, 0.02], [0, -0.04, 0]], brust: [0.1, 0.5, 0], kopf: [-0.05, -0.4, 0] }],
    [1.5, { ...DECKUNG, rechts: [[0, -1.5, 0], [0, -0.2, 0]], brust: [0.1, 0.42, 0], kopf: [-0.05, -0.32, 0] }], [2.4, RUHIG],
  ],
  turnkick: [[0, RUHIG], [0.4, DECKUNG], [1, { ...DECKUNG, brust: [-0.16, 0, 0] }], [1.6, DECKUNG], [2.6, RUHIG]],
  // Kinnhaken von ganz unten
  prosit: [
    [0, RUHIG], [0.5, { ...DECKUNG, rechts: [[0, 0.1, -1.25], [0, -1.3, -0.1]], brust: [0.3, -0.62, 0], kopf: [-0.2, 0.5, 0] }],
    [1, { ...DECKUNG, rechts: [[0, -1.35, 0.35], [0, -0.5, 0.9]], brust: [-0.16, 0.5, 0], kopf: [-0.12, -0.36, 0] }],
    [1.7, { ...DECKUNG, rechts: [[0, -1.2, 0.72], [0, -0.35, 0.8]], brust: [-0.26, 0.62, 0], kopf: [-0.1, -0.46, 0] }], [2.8, RUHIG],
  ],
  // Ansetzen, Kopf in den Nacken, leer
  aufex: [
    [0, RUHIG], [0.5, { ...RUHIG, links: [[0, -1.6, 0.42], [0, -0.4, 0.15]], schlaeger: [-1.1, 0, 0], kopf: [0.02, 0.04, 0] }],
    [1, { ...RUHIG, links: [[0, -1.6, 0.6], [0, -0.35, 0.2]], schlaeger: [-1.8, 0, 0], brust: [-0.1, 0, 0], kopf: [-0.2, 0, 0] }],
    [1.9, { ...RUHIG, links: [[0, -1.6, 0.72], [0, -0.35, 0.25]], schlaeger: [-2.15, 0, 0], brust: [-0.14, 0, 0], kopf: [-0.3, 0, 0] }],
    [2.6, { ...RUHIG, links: [[0, -0.9, -0.2], [0, -0.3, 0.1]], schlaeger: [-3, 0, 0], kopf: [0.05, 0, 0] }], [3.4, RUHIG],
  ],
};
/** So hoch hängt die Reckstange. Die Hände greifen an dieser Stelle des Körpers. */
const RECKHOEHE = 2.9;
const HAENDE = V(0, 1.62, 0.62);
const MITTE = V(0, 1.05, 0);
const BEINE = ['upperleg', 'lowerleg', 'foot'] as const;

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#f4f3ee' }),
    top: geripptesTop(HAUT), tattoo: armbild(HAUT, true), arm: armbild(HAUT, false), hemd: hemdstoff(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), top: toonStoff({ map: texturen.top }),
    tattoo: toonStoff({ map: texturen.tattoo }), arm: toonStoff({ map: texturen.arm }), hemd: toonStoff({ map: texturen.hemd, farbig: true, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
    return n;
  };
  const [vorn, hinten] = gesichtsteile(modelle);
  [dreieckeBehalten(vorn, (feld) => feld !== '1,0'), hinten].forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.top, stoffe.top);
  g.arme.forEach((f, i) => haut(f, i ? stoffe.arm : stoffe.tattoo));
  g.hemd.forEach((f) => haut(f, stoffe.hemd));
  g.farbig.forEach((f) => haut(f, farbig));
  const amTop = new THREE.Group();
  amTop.name = 'Brille am Top';
  modell.add(amTop);
  amTop.add(haut(g.brille, farbig));

  const netz = (f: THREE.BufferGeometry, name = '', stoff: THREE.Material = farbig) => {
    const n = new THREE.Mesh(f, stoff);
    n.name = name;
    return n;
  };
  const aufNase = netz(brilleAuf(modelle), 'Brille auf der Nase');
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)), netz(haare(modelle)), aufNase);
  const glas = new THREE.Group();
  glas.name = 'Bierglas';
  const inhalt = bier(0).map((f) => netz(f));
  const wand = netz(glaswand(0), '', new THREE.MeshBasicMaterial({ color: 0xdff2fb, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  const kern = new THREE.Group();
  glas.add(kern.add(netz(glasfest(0)), wand, ...inhalt));
  modell.getObjectByName('handslotl')!.add(glas);
  const schaum = netz(schaumfaust(0), 'Schaum an der Faust');
  modell.getObjectByName('handslotr')!.add(schaum);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const beine = [1, -1].map((s) => BEINE.map((k) => ({ s, k, z: zusatz(`${k}${s > 0 ? 'l' : 'r'}`) }))).flat();
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = RUHIG;
  let zeit = 0;
  /** Drehung um die Querachse und Versatz des ganzen Körpers beim Turnen. */
  const lagePunkt = V(0, 0, 0);
  const versatz = V(0, 0, 0);
  const dreh = new THREE.Quaternion();
  const [EULER, HILF] = [new THREE.Euler(), new THREE.Quaternion()];
  let gestreckt = 0;
  let steht = 0;
  let zuletzt: string | null = null;
  const stark = { arme: 1, wach: 1 };
  const uebung = (l: Lage, handlung: string | null): 'q' | 'e' | 'r' | null => {
    if (l.gefallen) return null;
    if (l.springt && (l.sprungtaste === 'q' || l.sprungtaste === 'e' || l.sprungtaste === 'r')) return l.sprungtaste;
    return handlung === 'riesenfelge' ? 'r' : null;
  };
  const jubelt = (l: Lage, handlung: string | null) => !l.gefallen && (l.siegt || handlung === 'jubel');
  const trinkt = (handlung: string | null) => handlung === 'aufex';
  const hatGlas = (l: Lage, handlung: string | null) => !l.gefallen && (trinkt(handlung) || ((l.wBereit || l.siegt) && !uebung(l, handlung) && steht <= 0));
  /** Dreht den Körper um einen seiner Punkte und legt diesen an `ort`. */
  const drehenUm = (punkt: THREE.Vector3, ort: THREE.Vector3, x: number, y: number, anteil: number) => {
    HILF.setFromEuler(EULER.set(x, y, 0, 'YXZ'));
    lagePunkt.copy(punkt).applyQuaternion(HILF).negate().add(ort);
    versatz.lerp(lagePunkt, anteil);
    dreh.copy(HILF);
  };
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      // Nach dem Bier sitzt die Brille auf der Nase, sonst hängt sie am Top
      { teil: aufNase, zeigen: (l) => l.seite === 2 && !l.gefallen }, { teil: amTop, zeigen: (l) => l.seite !== 2 || l.gefallen },
      { teil: glas, zeigen: hatGlas }, { teil: schaum, zeigen: (l, h) => l.geladen && !l.gefallen && !trinkt(h) },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const turnt = uebung(l, handlung);
      if (zuletzt === 'r' && !turnt && !l.springt && !l.betaeubt && !handlung) steht = 0.75;
      zuletzt = l.springt ? turnt : null;
      steht = l.laeuft || handlung || turnt || l.gefallen ? 0 : Math.max(0, steht - dt);

      // ---------- Der ganze Körper ----------
      const t = l.springt ? l.sprungzeit : 0;
      versatz.set(0, 0, 0);
      if (turnt === 'q') {
        // Rücken voran, wie es sich gehört: halbe Drehung, dann einmal rückwärts über die Hände
        const halb = Math.PI * THREE.MathUtils.smoothstep(t, 0, 0.2);
        drehenUm(MITTE, MITTE, -Math.PI * 2 * THREE.MathUtils.smoothstep(t, 0.06, 0.97), halb, 1);
      } else if (turnt === 'r' && !l.springt) {
        const f = Math.min(1, fortschritt);
        const hoch = THREE.MathUtils.smoothstep(f, 0, 0.16);
        // Erst schwingen die Beine zurück, dann geht es vorwärts einmal ganz herum
        const w = f < 0.2 ? 0.55 * THREE.MathUtils.smoothstep(f, 0.04, 0.2) : 0.55 - (Math.PI * 2 + 1.35) * ((f - 0.2) / 0.8) ** 1.25;
        drehenUm(HAENDE, V(0, RECKHOEHE, 0.1), w, 0, hoch);
      } else if (turnt === 'r') {
        // Abgang: Vom Reck aus noch ein Salto, gelandet wird auf beiden Füßen
        const w = -0.8 - (Math.PI * 2 - 0.8) * Math.min(1, t / 0.86) ** 0.8;
        drehenUm(HAENDE, V(0, RECKHOEHE, 0.1), w, 0, 1);
        drehenUm(MITTE, MITTE, w, 0, THREE.MathUtils.smoothstep(t, 0, 0.4));
      } else {
        // Nach dem Flickflack dreht er sich weiter in Laufrichtung, statt zu springen
        dreh.slerp(HILF.identity(), 1 - Math.exp(-dt * 16));
      }
      modell.quaternion.copy(dreh);
      modell.position.add(versatz);

      // ---------- Arme, Beine, Kopf ----------
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const inHand = hatGlas(l, handlung);
      const ziel = turnt === 'e' ? KREUZ : turnt === 'q' ? GESTRECKT : turnt === 'r' ? (l.springt && t > 0.3 ? GESTRECKT : REICHWEITE)
        : ablauf ? haltungBei(ablauf, fortschritt) : jubelt(l, handlung) ? JUBELN : steht > 0 ? GESTANDEN : l.laeuft ? (inHand ? { ...LAUFEN, links: RUHIG.links } : LAUFEN) : inHand ? RUHIG : LEER;
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (turnt ? 34 : !ablauf ? 11 : trinkt(handlung) ? 30 : 60)));
      const frei = !!turnt || !!ablauf || steht > 0 || jubelt(l, handlung) || (!handlung && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), turnt ? 40 : 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      const arme = stark.arme * stark.wach;
      const lauf = l.laeuft && !turnt ? Math.sin(zeit * 11) : Math.sin(zeit * 2.2) * 0.08;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      armR.oben.stellen(armdrehung(-1, [ro[0], ro[1] + lauf * 0.5, ro[2]]), arme);
      armR.unten.stellen(armdrehung(-1, ru), arme);
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf * (inHand ? 0.1 : 0.5), lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, lu), arme);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      genick.drehen(jetzt.kopf[0] * stark.wach, jetzt.kopf[1] * stark.wach, jetzt.kopf[2] * stark.wach);
      // Beine gestreckt und geschlossen, Fußspitzen lang. Beim Kreuzhang zittert es ein wenig
      gestreckt = weich(gestreckt, Number(!!turnt), turnt ? 30 : 13);
      if (gestreckt > 0.01) {
        const zittern = turnt === 'e' ? Math.sin(zeit * 38) * 0.018 : 0;
        const bogen = turnt === 'q' ? 0.3 : turnt === 'r' ? 0.12 : 0;
        for (const { s, k, z } of beine) z.stellen(HILF.setFromEuler(EULER.set(k === 'foot' ? 0.75 : k === 'lowerleg' ? bogen * 0.8 : bogen + zittern, 0, k === 'upperleg' ? -s * 0.1 : 0)), gestreckt * stark.wach);
      }

      if (inHand) {
        ausrichten(modell, glas, [jetzt.schlaeger[0] + lauf * 0.05, jetzt.schlaeger[1], jetzt.schlaeger[2]], arme);
        // Beim Trinken greift er kurz unter dem Rand, sonst steckt das Glas im Gesicht
        kern.position.y = weich(kern.position.y, trinkt(handlung) && fortschritt < 2.2 ? -0.27 : 0, 22);
        // In einem Zug: Beim Treffer ist es halb leer, kurz danach ganz
        const voll = !trinkt(handlung) ? 3 : fortschritt < 0.75 ? 3 : fortschritt < 1.05 ? 2 : fortschritt < 1.35 ? 1 : fortschritt < 1.65 ? 0 : -1;
        inhalt.forEach((n, i) => (n.visible = i === voll));
      }
      if (schaum.visible) schaum.scale.setScalar(1 + 0.1 * Math.sin(zeit * 9));
    },
  };
}

export const heiko: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
