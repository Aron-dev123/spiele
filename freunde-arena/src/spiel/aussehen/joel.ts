import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V, quader } from './bauteile';
import { bein, fussgewicht } from './beine';
import { type Kopfform, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper, Lage } from './index';
import { SCHLITZ, beintattoos, schnuerhemd } from './joel-stoffe';
import { type Profil, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtOhneBrauen, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f4c5a9';
const ROT = '#e48e78';
const HEMD = 0x2a2a33;
const LEDER = 0x1e1a1e;
const HOSE = 0xe9e0cb;
const SILBER = 0xdfe5ee;
const HAARTOENE = [0x33241b, 0x432f22, 0x553d2c];
const BART = [0x8e5a37, 0xa86d43, 0xc48a5a];

// ---------- Kopf ----------

/** Gerade Ansatzlinie mit Ecken an den Schläfen, Koteletten bis in den Bart. */
const ansatz = haaransatz([[0, 35], [30, 35.5], [42, 33], [50, 21], [60, 7], [70, -6], [80, -11], [88, 7], [104, 9], [118, -8], [138, -26], [180, -32]]);

/** Sehr kurz: An den Seiten schimmert die Haut durch, oben stehen die Haare wie eine Bürste. */
const haare = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { schaedel } = kopfformen(modelle);
  const [haut, dunkel, mittel] = [HAUT, HAARTOENE[0], HAARTOENE[2]].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 84, 22, (u, v) => {
    const seite = u * 360;
    const rand = ansatz(seite);
    const hoch = rand + (90 - rand) * v;
    const vorn = 1 - THREE.MathUtils.smoothstep(Math.abs(((seite + 180) % 360) - 180), 34, 50);
    const oben = Math.max(vorn, THREE.MathUtils.smoothstep(hoch, 14, 44));
    const korn = Math.sin(seite * 3.1 + hoch * 1.9) * Math.sin(hoch * 3.7 - seite * 1.3) * (1 - THREE.MathUtils.smoothstep(hoch, 66, 80));
    return {
      seite, hoch, dicke: (0.02 + 0.036 * oben + korn * 0.006) * THREE.MathUtils.smoothstep(v, 0, 0.07) - 0.004,
      farbe: haut.clone().lerp(dunkel, (0.9 + 0.1 * oben) * (0.5 + 0.5 * Math.max(vorn, THREE.MathUtils.smoothstep(v, 0, 0.17)))).lerp(mittel, Math.max(0, korn) * 0.35),
    };
  })];
  // Kurze Büschel, von hinten nach vorn gestrichen. Die vorderste Reihe steht über der Stirn hoch
  const wirr = (i: number, k: number) => Math.sin(i * 2.399 + k * 1.7);
  let nr = 0;
  const bueschel = (seite: number, hoch: number, dreh: number, lang: number, spitze: number, dick: number, bauch = 0.03) => {
    const w = wirr(++nr, 4);
    const von = aufKopf(schaedel, seite, hoch, 0.018);
    const nach = aufKopf(schaedel, seite + dreh, hoch - lang, spitze + 0.014 * w);
    const mitte = von.clone().lerp(nach, 0.5).add(aufKopf(schaedel, seite + dreh * 0.5, hoch - lang * 0.5, 0).sub(V(0, 1.66, 0)).normalize().multiplyScalar(bauch + 0.008 * w));
    teile.push(strang([von, mitte, nach], dick, HAARTOENE[(nr * 5) % 3], [6, 5]));
  };
  for (let i = 0; i < 17; i++) bueschel(100 + i * 9.8, 66 + wirr(i, 2) * 4, wirr(i, 6) * 14, 15 + wirr(i, 7) * 4, 0.04, 0.042, 0.02);
  for (let i = 0; i < 16; i++) bueschel(180 - i * 22.5, 82 + wirr(i, 1) * 3, 14 + wirr(i, 2) * 14, 19 + wirr(i, 3) * 4, 0.05, 0.046, 0.024);
  for (let i = 0; i < 17; i++) bueschel(74 - i * 9.2, 64 + wirr(i, 5) * 3, wirr(i, 6) * 13, 17 + wirr(i, 7) * 4, 0.055, 0.043);
  for (let i = 0; i < 15; i++) bueschel(-46 + i * 6.6, 47 + wirr(i, 8) * 1.5, 5 + wirr(i, 9) * 7, 10 + wirr(i, 3) * 2, 0.085, 0.036, 0.008);
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Kräftig, dunkel und etwas buschig. `lage` schiebt sie hoch, `schraeg` kippt sie: innen tief sieht wütend aus. */
const braue = (gesicht: Kopfform, s: number, lage: number, schraeg: number): THREE.BufferGeometry[] => {
  const farbe = new THREE.Color(0x4a3426);
  const hoehe = (u: number) => 9.4 + lage + schraeg * (u - 0.5) + 3.2 * Math.sin(u * 2.3) - u * u * 3.4;
  return [schale(gesicht, 36, 7, (u, v) => {
    const rund = Math.min(1, u * 9, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
    // Oben fransen die Härchen aus
    const haar = Math.sin(u * 62 + v * 3);
    const breit = 7.4 - u * 3 + (v < 0.5 ? haar * 0.7 : 0);
    return { seite: s * (7.5 + u * 29), hoch: hoehe(u) + (0.5 - v) * breit, dicke: (0.044 + haar * 0.0018) * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: farbe.clone().multiplyScalar(1 + 0.16 * haar) };
  })];
};
const brauen = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const paar = (lage: number, schraeg: number) => buendeln([...braue(gesicht, 1, lage, schraeg), ...braue(gesicht, -1, lage, schraeg)]).translate(0, -1.241, 0);
  return { ruhig: paar(1.4, -1), boese: paar(-3.4, 13) };
});

const gesichtsfest = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [nase(gesicht, HAUT, ROT, { breit: 1, lang: 1.02, rot: 0.5 }), ohr(schaedel, 1, HAUT, '#e2957e'), ohr(schaedel, -1, HAUT, '#e2957e')];
  const [haut, dunkel, mittel, hell] = [HAUT, ...BART].map((f) => new THREE.Color(f));
  // Kurzer rötlicher Bart: an den Wangen nur Stoppeln, am Kinn dichter
  teile.push(schale(gesicht, 80, 24, (u, v) => {
    const seite = (u - 0.5) * 168;
    const s = Math.abs(seite);
    const oben = s < 19 ? -39.5 : -39.5 + THREE.MathUtils.smoothstep(s, 19, 80) * 41;
    const unten = -66 + Math.max(0, s - 40) * 0.7;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 6, v * (s < 19 ? 5 : 2.3), (1 - v) * 4));
    const kinn = 1 - THREE.MathUtils.smoothstep(s, 18, 44);
    const korn = Math.sin(seite * 5.3 + hoch * 1.9) * Math.sin(hoch * 4.7 - seite * 1.5);
    return { seite, hoch, dicke: (0.012 + 0.016 * kinn + korn * 0.003 * kinn) * Math.min(1, saum * 2) - 0.0065, farbe: haut.clone().lerp(mittel.clone().lerp(hell, 0.4 + korn * 0.4), Math.max(0, (0.72 + 0.2 * kinn + korn * 0.2) * saum)) };
  }));
  // Schnauzer: heller als die Haare, weich nach unten gezogen
  teile.push(schale(gesicht, 40, 10, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const oben = -14.4 - THREE.MathUtils.smoothstep(a, 0.25, 1) * 8;
    const unten = -22 - THREE.MathUtils.smoothstep(a, 0.5, 1) * 7;
    const rund = Math.min(1, (1 - a) * 4) * Math.min(1, v * 4, (1 - v) * 4);
    const haar = Math.sin(s * 40 + v * 5 * Math.sign(s));
    return { seite: s * 25.5, hoch: oben + (unten - oben) * v, dicke: (0.05 + haar * 0.006 - 0.022 * a) * Math.sqrt(Math.max(0, rund)) - 0.003, farbe: dunkel.clone().lerp(hell, 0.42 + haar * 0.36 - v * 0.15) };
  }));
  for (let i = 0; i < 9; i++) {
    for (const s of [-1, 1]) {
      const a = i / 8;
      const [seite, hoch] = [1.5 + a * 18, -15.8 - a ** 2 * 4.6];
      teile.push(strang([0, 0.5, 1].map((t) => aufKopf(gesicht, s * (seite + t * (3.5 + a * 3)), hoch - t * (6 + a * 2.6), 0.047 - a * 0.01 - t * 0.012 + Math.sin(t * Math.PI) * 0.01)), 0.014, BART[i % 3], [4, 4]));
    }
  }
  // Kleiner Ring am linken Nasenflügel
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Ohne Umriss, sonst bliebe von dem kleinen Ring nur ein schwarzer Punkt. */
const RINGSTOFF = new THREE.MeshBasicMaterial({ color: 0xeaf0f8 });
/** Kleiner silberner Ring am linken Nasenflügel. */
const nasenring = einmal((modelle: Modelle) => {
  const n = aufKopf(kopfformen(modelle).gesicht, 7.4, -9.6, 0.074);
  return gefaerbt(new THREE.TorusGeometry(0.026, 0.0082, 8, 20).rotateY(0.62).translate(n.x + 0.012, n.y - 0.006, n.z), SILBER, 0.95).translate(0, -1.241, 0);
});

/** Breites Grinsen oder ein Mund, der gerade sehr deutlich etwas sagt. */
const muender = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const [zahn, luecke, lippe, winkel, zunge] = [0xfffaf2, 0xe6dbcf, 0xd07c6a, 0x6a2c28, 0xe07a76].map((f) => new THREE.Color(f));
  const lacht = gitter(32, 10, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const [oben, unten] = [-24 + s * s * 3.4, -38.4 + a ** 2.2 * 16.6];
    const farbe = v < 0.1 || v > 0.84 ? lippe : a > 0.9 || v > 0.72 ? winkel : Math.abs(Math.sin(s * 14.1)) < 0.13 ? luecke : zahn;
    return { ort: aufKopf(gesicht, s * 19, oben + (unten - oben) * v, a > 0.96 || v > 0.97 || v < 0.03 ? 0.006 : v > 0.84 ? 0.022 : 0.016), farbe };
  });
  const ruft = gitter(26, 10, (u, v) => {
    const w = u * Math.PI * 2;
    const [x, y] = [Math.cos(w) * v, Math.sin(w) * v];
    const farbe = v > 0.86 ? lippe : y > 0.5 ? zahn : (x / 0.62) ** 2 + ((y + 0.62) / 0.46) ** 2 < 1 ? zunge : winkel;
    return { ort: aufKopf(gesicht, x * 13, -33 + y * 9.5, v > 0.86 ? 0.036 : 0.026), farbe };
  });
  return { lacht: lacht.translate(0, -1.241, 0), ruft: ruft.translate(0, -1.241, 0) };
});

// ---------- Körper ----------

const LEIB: Profil = [
  [1.27, 0.13, 0.125], [1.215, 0.21, 0.175], [1.16, 0.315, 0.225], [1.09, 0.375, 0.268], [0.99, 0.396, 0.296], [0.88, 0.384, 0.292], [0.75, 0.35, 0.272], [0.66, 0.338, 0.264], [0.5, 0.344, 0.272],
];
const umfang = umfangVon(LEIB);
const WEISS = new THREE.Color(1, 1, 1);
const faerben = (g: THREE.BufferGeometry, farbe: THREE.ColorRepresentation): THREE.BufferGeometry => {
  const c = new THREE.Color(farbe);
  const f = g.getAttribute('color');
  for (let i = 0; i < f.count; i++) f.setXYZ(i, c.r, c.g, c.b);
  return g;
};
/** Stelle vorn auf dem Hemd, `grad` neben der Mitte. */
const aufHemd = (grad: number, y: number, ab: number): THREE.Vector3 => {
  const [b, t] = umfang(y);
  const w = (grad * Math.PI) / 180;
  return V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab) + 0.026 * Math.exp(-(((y - 1) / 0.1) ** 2)) * Math.max(0, Math.cos(w)) ** 2 * (1 - Math.exp(-((w / 0.16) ** 2))));
};

/** Unter dem Gürtel fällt das Hemd in weichen Falten über die Hose. */
const schoss = () => rundum(56, 9, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const falte = Math.sin(w * 11 + Math.sin(w * 3) * 1.4);
  const y = 0.7 - (0.155 + 0.012 * Math.sin(w * 2 + 0.6)) * v;
  const [b, t] = umfang(Math.max(0.5, y));
  const weit = 0.022 + 0.04 * v ** 0.8 + falte * 0.021 * v;
  return { ort: V(Math.sin(w) * (b + weit), y + falte * 0.01 * v, Math.cos(w) * (t + weit)), farbe: new THREE.Color(HEMD).multiplyScalar((v > 0.9 ? 1.5 : 1.12) + falte * 0.34 * v) };
});
/** Unterseite des Schoßes, sonst schaut man von unten ins Hemd. */
const schossinnen = () => gitter(40, 1, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const [b, t] = umfang(0.5);
  const r = 1 - v * 0.7;
  return { ort: V(Math.sin(w) * (b + 0.03) * r, 0.552 + v * 0.01, Math.cos(w) * (t + 0.03) * r), farbe: new THREE.Color(0x121118) };
});
/** Stehkragen, vorn offen, die Ecken leicht nach außen gebogen. */
const kragen = () => [0, 1].map((innen) => gitter(44, 5, (u, v) => {
  const a = 24 + (360 - 48) * u;
  const w = (a * Math.PI) / 180;
  const vorn = 1 - THREE.MathUtils.smoothstep(Math.min(a, 360 - a), 24, 80);
  const r = 0.006 + 0.022 * v + vorn * 0.03 * v - innen * 0.014;
  return {
    ort: V(Math.sin(w) * (0.232 + r), 1.2 + v * 0.115 - vorn * 0.05 + 0.03 * Math.max(0, -Math.cos(w)), Math.cos(w) * (0.205 + r) + 0.012),
    farbe: new THREE.Color(HEMD).multiplyScalar(innen ? 0.62 : v > 0.82 ? 1.75 : 1.25),
  };
}));
/** Kurze Kappe über der Schulter, der Arm kommt darunter frei heraus. */
const kappe = (s: 1 | -1): THREE.BufferGeometry => rundum(28, 8, (u, v) => {
  const x = 0.11 + 0.125 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = armdicke(x) * 1.12 + 0.02 * Math.min(1, v * 5) + 0.026 * v;
  // Oben steht der Stoff weiter über als unten
  return { ort: V(s * (x + Math.max(0, Math.cos(w)) * 0.04 * v), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(HEMD).multiplyScalar(v > 0.86 ? 1.7 : 1.15) };
});
const armloch = (s: 1 | -1): THREE.BufferGeometry => gitter(28, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.235) * 1.12 + 0.044, 0.08, v);
  return { ort: V(s * (0.234 + Math.max(0, Math.cos(w)) * 0.038 * (1 - v)), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x14131a) };
});
/** Trainierter Arm. */
const arm = (s: 1 | -1): THREE.BufferGeometry => rundum(22, 24, (u, v) => {
  const x = 0.15 + 0.65 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const glocke = (mitte: number, breit: number) => Math.exp(-(((x - mitte) / breit) ** 2));
  const r = armdicke(x) * (1.13 - 0.1 * THREE.MathUtils.smoothstep(x, 0.6, 0.8)) + glocke(0.345, 0.065) * Math.max(0, Math.sin(w * s)) * 0.032 + glocke(0.34, 0.07) * Math.max(0, -Math.sin(w * s)) * 0.02;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(HAUT).lerp(new THREE.Color(ROT), 0.12 * glocke(0.27, 0.04) + 0.1 * glocke(0.47, 0.05)) };
});

/** Ledergürtel mit Schnalle, das lange Ende hängt herunter. Hinten links steckt ein kleiner Beutel. */
const guertel = einmal(() => {
  const band = rundum(48, 4, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const y = 0.715 - 0.062 * v;
    const [b, t] = umfang(y);
    const rund = 0.026 + 0.014 * Math.sin(v * Math.PI);
    return { ort: V(Math.sin(w) * (b + rund), y, Math.cos(w) * (t + rund)), farbe: new THREE.Color(LEDER).multiplyScalar(v < 0.2 || v > 0.8 ? 2.4 : 1.5) };
  });
  const vorn = aufHemd(-14, 0.684, 0.05);
  const dreh = -0.32;
  const an = (g: THREE.BufferGeometry) => g.rotateY(dreh).translate(vorn.x, vorn.y, vorn.z);
  const schnalle = [quader(0.013, 0.086, 0.016, -0.042, 0, 0, SILBER, 0.004), quader(0.013, 0.086, 0.016, 0.042, 0, 0, SILBER, 0.004), quader(0.095, 0.013, 0.016, 0, 0.04, 0, SILBER, 0.004), quader(0.095, 0.013, 0.016, 0, -0.04, 0, SILBER, 0.004), quader(0.075, 0.01, 0.014, 0, 0, 0.006, SILBER, 0.004)].map(an);
  const ende = gitter(3, 12, (u, v) => {
    const bogen = Math.sin(v * Math.PI * 0.5);
    const breit = 0.058 * (v > 0.9 ? 1 - ((v - 0.9) / 0.1) ** 2 * 0.8 : 1);
    return { ort: V(vorn.x - 0.02 - bogen * 0.05 + (u - 0.5) * breit, vorn.y - 0.01 - v * 0.24, vorn.z + 0.022 + v * 0.05), farbe: new THREE.Color(LEDER).multiplyScalar(u === 0 || u === 1 ? 2.3 : 1.6) };
  });
  const loecher = [0.35, 0.5, 0.65].map((v) => gefaerbt(new THREE.SphereGeometry(0.0085, 6, 5).translate(vorn.x - 0.02 - Math.sin(v * Math.PI * 0.5) * 0.05, vorn.y - 0.01 - v * 0.24, vorn.z + 0.026 + v * 0.05), 0xb8b0a8, 1));
  const seite = aufHemd(96, 0.64, 0.055);
  const beutel = [
    gefaerbt(new THREE.SphereGeometry(1, 14, 12).scale(0.062, 0.092, 0.09).translate(seite.x + 0.02, seite.y - 0.075, seite.z), 0x4a2c30, 0.7),
    gefaerbt(new THREE.TorusGeometry(0.036, 0.012, 6, 14).rotateX(Math.PI / 2).translate(seite.x + 0.012, seite.y + 0.008, seite.z), 0x2c1a1e, 0.9),
  ];
  return buendeln([band, ...schnalle, ende, ...loecher, ...beutel]);
});
/** Kreuzschnürung im Schlitz, zwei lange Bändel, an einem eine Holzperle. Darunter liegt die silberne Kette. */
const schnuerung = einmal(() => {
  const faden = (punkte: THREE.Vector3[], dick = 0.0085, farbe = 0x3a3844, felder = 14) => gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), felder, dick, 5), farbe, 0.9);
  const stufen = [0.99, 1.035, 1.08, 1.125];
  const breit = (y: number) => 3 + ((y - SCHLITZ.unten) / 0.3) ** 0.8 * 13;
  const kreuze = stufen.slice(0, 3).flatMap((y, i) => [-1, 1].map((s) => faden([aufHemd(s * breit(y), y, 0.012), aufHemd(0, (y + stufen[i + 1]) / 2, 0.02 + (s > 0 ? 0.006 : 0)), aufHemd(-s * breit(stufen[i + 1]), stufen[i + 1], 0.012)], 0.0085, 0x565464, 6)));
  const bommel = (s: number, lang: number) => {
    const von = aufHemd(s * breit(1.125), 1.125, 0.016);
    const unten = 1.125 - lang;
    return { faden: faden([von, aufHemd(s * 13, 1.05, 0.03), aufHemd(s * 12, (1.05 + unten) / 2, 0.026), aufHemd(s * 11, unten, 0.024)]), ort: aufHemd(s * 11, unten, 0.028) };
  };
  const [l, r] = [bommel(1, 0.27), bommel(-1, 0.36)];
  const kette = Array.from({ length: 24 }, (_, i) => {
    const w = (i / 24) * Math.PI * 2;
    const vorn = Math.max(0, Math.cos(w)) ** 3;
    const y = 1.232 - 0.105 * vorn;
    const [b, t] = umfang(y);
    return V(Math.sin(w) * (b + 0.012) * (1 - 0.4 * vorn), y, Math.cos(w) * (t + 0.012 + vorn * 0.01));
  });
  return buendeln([
    ...kreuze, l.faden, r.faden,
    gefaerbt(new THREE.SphereGeometry(0.0225, 12, 9).scale(1, 1.35, 1).translate(l.ort.x, l.ort.y, l.ort.z + 0.006), 0xd9a566, 0.7),
    ...[[l.ort, 0.045], [r.ort, 0.012]].map(([o, ab]) => gefaerbt(new THREE.SphereGeometry(0.0165, 8, 7).translate((o as THREE.Vector3).x, (o as THREE.Vector3).y - (ab as number), (o as THREE.Vector3).z), 0x45434f, 0.8)),
    gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kette, true), 72, 0.0095, 5, true), SILBER, 0.8),
  ]);
});

/** Kurze helle Hose mit Umschlag, endet deutlich über dem Knie. */
const hosenbein = (s: 1 | -1) => rundum(28, 8, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const profil: [number, number, number][] = [[0.6, 0.13, 0.8], [0.56, 0.166, 0.94], [0.5, 0.176, 1], [0.452, 0.181, 1], [0.45, 0.189, 1.05], [0.422, 0.19, 1.05], [0.42, 0.178, 0.8], [0.44, 0.13, 0.4]];
  const i = Math.min(profil.length - 1, Math.round(v * 8));
  const [y, r, hell] = profil[Math.min(i, profil.length - 1)];
  const innen = Math.max(0, -s * Math.sin(w)) * 0.036;
  const falte = 0.004 * Math.sin(w * 6 + y * 40);
  return { ort: V(s * 0.18 + Math.sin(w) * (r + falte - innen), y, Math.cos(w) * (r + falte) + 0.008), farbe: new THREE.Color(HOSE).multiplyScalar(hell * (0.94 + 0.06 * Math.cos(w))) };
});
const bund = () => rundum(40, 10, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.62 - 0.185 * v;
  const [b, t] = umfang(0.5);
  const rund = Math.sqrt(Math.max(0, 1 - (Math.max(0, 0.51 - y) / 0.08) ** 2));
  return { ort: V(Math.sin(w) * (b + 0.012) * rund, y, Math.cos(w) * (t + 0.012) * rund), farbe: new THREE.Color(HOSE).multiplyScalar(1 - 0.2 * v) };
});

/** Barfuß in braunen Sandalen: Korksohle, zwei breite Riemen, je eine Schnalle außen. */
const sandale = (s: 1 | -1): THREE.BufferGeometry => {
  const x = s * 0.178;
  const breite = (t: number) => (0.086 + 0.032 * Math.exp(-(((t - 0.68) / 0.26) ** 2))) * Math.min(1, Math.sqrt(t * 9), Math.sqrt((1 - t) * 7));
  const [hinten, vorn] = [-0.135, 0.285];
  const sohle = (y: number, dick: number, weit: number, farbe: number) => rundum(24, 16, (u, v) => {
    const w = u * Math.PI * 2;
    const [a, h] = [Math.sin(w), Math.cos(w)];
    const eckig = 1 / Math.max(Math.abs(a) ** 0.6, Math.abs(h) ** 0.6, 0.72);
    return { ort: V(x + s * 0.01 * Math.sin(v * Math.PI) + a * (breite(v) + weit) * Math.min(1.05, eckig * 0.9), y + h * dick, hinten + (vorn - hinten) * v), farbe: new THREE.Color(farbe).multiplyScalar(h > 0.4 ? 1 : 0.84) };
  });
  const fuss = gefaerbt(new THREE.SphereGeometry(1, 18, 12).scale(0.079, 0.062, 0.155).translate(x, 0.08, 0.055), HAUT, 0.88);
  const ferse = gefaerbt(new THREE.SphereGeometry(1, 14, 10).scale(0.074, 0.075, 0.085).translate(x, 0.095, -0.045), HAUT, 0.88);
  // Der große Zeh liegt innen
  const zehen = [0, 1, 2, 3, 4].map((i) => gefaerbt(new THREE.SphereGeometry(1, 9, 7).scale(i ? 0.0175 : 0.026, i ? 0.018 : 0.023, 0.032).translate(x - s * (0.052 - i * 0.027 - (i ? 0.006 : 0)), 0.079, 0.228 - i * i * 0.0036), HAUT, 0.9));
  const riemen = (z: number, hoch: number) => [
    gitter(16, 4, (u, v) => {
      const w = (u - 0.5) * Math.PI;
      const rand = v < 0.2 || v > 0.8;
      return { ort: V(x + Math.sin(w) * 0.108, 0.055 + Math.max(0, Math.cos(w)) ** 0.7 * hoch, z + (v - 0.5) * 0.068), farbe: new THREE.Color(rand ? 0x4a3024 : 0x6a4632) };
    }),
    gefaerbt(new THREE.TorusGeometry(0.021, 0.0062, 5, 4).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2).rotateZ(-s * 0.72).translate(x + s * 0.079, 0.055 + hoch * 0.82, z), 0xc9a25a, 0.95),
  ];
  return buendeln([sohle(0.018, 0.018, 0.012, 0x3a2a22), sohle(0.042, 0.02, 0.008, 0xc69a66), fuss, ferse, ...zehen, ...riemen(0.035, 0.105), ...riemen(0.135, 0.082)]);
};
/** Uhr mit silbernem Gliederband am linken Arm. */
const uhr = einmal(() => {
  const y = 1.107;
  const band = rundum(36, 4, (u, v) => {
    const w = u * Math.PI * 2;
    const r = 0.101 + 0.008 * Math.sin(v * Math.PI);
    return { ort: V(0.69 + (v - 0.5) * 0.062, y + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color([0xeef2f8, 0xb9c2d0, 0x98a2b2][(Math.floor(u * 35.99) + Math.round(v * 4)) % 3]) };
  });
  return buendeln([
    band, gefaerbt(new THREE.CylinderGeometry(0.062, 0.066, 0.034, 22).translate(0.69, y + 0.113, 0), 0xc4ccd8), gefaerbt(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 22).translate(0.69, y + 0.132, 0), 0x25304a, 1),
    quader(0.007, 0.004, 0.04, 0.69, y + 0.138, 0.013, 0xf4f8ff, 0.001), quader(0.026, 0.004, 0.007, 0.701, y + 0.138, 0, 0xf4f8ff, 0.001),
  ]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  return {
    hemd: haut(rumpfForm(LEIB)(0.012, 0, 0.68), rumpfgewicht),
    beine: seiten.map(([s, n]) => haut(faerben(bein(s, HAUT), WEISS), beingewicht(n))),
    farbig: [
      ...[schoss(), schossinnen(), bund()].map((g) => haut(g, rumpfgewicht)), ...kragen().map((g) => haut(g, () => [['chest', 1]])),
      haut(guertel(0), rumpfgewicht), haut(schnuerung(0), () => [['chest', 1]]), haut(uhr(0), () => [['lowerarml', 1]]),
      ...seiten.flatMap(([s, n]) => [haut(arm(s), armgewicht(n)), haut(kappe(s), armgewicht(n)), haut(armloch(s), armgewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(sandale(s), fussgewicht(n))]),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Computermaus ----------

/** Erfundene Zockermaus: hinten der Buckel, vorn (+z) die zwei Tasten mit dem Rad dazwischen und das Kabel. Rundherum läuft ein Leuchtstreifen. */
export const maus = einmal(() => {
  const [weiss, dunkel, blau, orange] = [0xf4f3f8, 0x2c2b38, 0x35e0cc, 0xff8a3a];
  const rumpf = new THREE.SphereGeometry(1, 24, 16);
  const p = rumpf.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.09, Math.max(p.getY(i), -0.28) * 0.088 * (1 - 0.3 * p.getZ(i)), p.getZ(i) * 0.155);
  rumpf.computeVertexNormals();
  return buendeln([
    gefaerbt(rumpf, weiss, 0.8),
    gefaerbt(new THREE.CylinderGeometry(1, 1, 0.017, 28).scale(0.0935, 1, 0.1585).translate(0, -0.008, 0), blau, 1),
    // Fuge zwischen den Tasten, dahinter die Querfuge
    quader(0.008, 0.02, 0.13, 0, 0.05, 0.085, dunkel, 0.003, 0.42), quader(0.15, 0.02, 0.008, 0, 0.074, 0.012, dunkel, 0.003),
    gefaerbt(new THREE.CylinderGeometry(0.029, 0.029, 0.026, 14).rotateZ(Math.PI / 2).translate(0, 0.062, 0.066), blau, 1),
    quader(0.022, 0.014, 0.03, 0, 0.087, -0.028, orange, 0.005),
    ...[0.03, -0.028].map((z) => quader(0.014, 0.02, 0.046, 0.086, 0.026, z, dunkel, 0.005)),
    gefaerbt(new THREE.ConeGeometry(0.02, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0.004, 0.17), dunkel, 1),
  ]);
});
/** Mauspad mit buntem Rand. Die linke Hand hält es, mit der rechten schiebt er die Maus. */
const mauspad = einmal(() => buendeln([
  quader(0.66, 0.018, 0.48, 0, 0, 0, 0xff8a3a, 0.008), quader(0.62, 0.02, 0.44, 0, 0.004, 0, 0x2c2b38, 0.008),
  quader(0.2, 0.004, 0.03, 0.16, 0.015, 0.12, 0x35e0cc, 0.001), quader(0.03, 0.004, 0.2, 0.245, 0.015, 0.035, 0x35e0cc, 0.001),
]));
/** So lang ist das Kabel beim Zuschlagen. */
const KABEL = 0.86;
/** Kabel von der Hand nach vorn, in der Mitte leicht durchgebogen. Ein Ende liegt im Ursprung, das andere bei z = 1. */
const kabel = einmal(() => gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.035, 0.3), V(-0.02, 0.03, 0.65), V(0, 0, 1)]), 20, 0.0175, 6), 0x3b3a4c, 0.9));
const stecker = einmal(() => buendeln([gefaerbt(new THREE.CapsuleGeometry(0.03, 0.07, 4, 10), 0x2c2b38, 0.8), quader(0.036, 0.05, 0.014, 0, -0.075, 0, SILBER, 0.003)]));
/** Beim Spielen führt das Kabel von der Maus über den Rand des Pads in den Beutel am Gürtel. */
const SPIELORT = V(0, 0.93, 0.56);
const spielkabel = einmal(() => gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(-0.15, 0.93, 0.8), V(-0.08, 0.84, 0.9), V(0.1, 0.7, 0.82), V(0.24, 0.6, 0.62), V(0.41, 0.56, 0.36), V(0.45, 0.62, 0.08),
]), 26, 0.0155, 6), 0x3b3a4c, 0.9));

// ---------- Haltungen ----------

const LEER: Haltung = {
  rechts: [[0, -0.2, -0.98], [0, -0.6, 0.12]], links: [[0, -0.2, -0.98], [0, -0.6, 0.12]], schlaeger: [0.3, 0, 0], brust: [0, 0, 0], kopf: [0, 0, 0],
};
/** Zockt: links das Pad, rechts die Maus, der Blick geht nach unten. */
const ZOCKEN: Haltung = { ...LEER, rechts: [[0, -0.72, -0.92], [0, -1.18, 0.42]], links: [[0, -0.72, -0.92], [0, -1.18, 0.42]], kopf: [0.12, 0, 0] };
const LAUFEN: Haltung = { ...LEER, rechts: [[0, -0.15, -0.95], [0, -1.15, 0.2]], links: [[0, -0.15, -0.95], [0, -1.15, 0.2]], schlaeger: [-0.5, 0, 0] };
const DECKUNG: Haltung = { ...LEER, links: [[0, -0.95, -0.5], [0, -1.35, 0.5]] };
/** Hantel über dem Kopf, Arme durchgestreckt. */
const HOCH: Haltung = { ...LEER, rechts: [[0, -0.62, 1.05], [0, -0.1, 0.12]], links: [[0, -0.62, 1.05], [0, -0.1, 0.12]], brust: [-0.1, 0, 0], kopf: [-0.16, 0, 0], schlaeger: [1.4, 0, 0] };
const TIEF: Haltung = { ...LEER, rechts: [[0, -1.25, -0.85], [0, -0.12, 0]], links: [[0, -1.25, -0.85], [0, -0.12, 0]], brust: [0.42, 0, 0], kopf: [-0.3, 0, 0], schlaeger: [1.4, 0, 0] };
const HINTER: Haltung = { ...LEER, rechts: [[0, -0.2, 1.3], [0, 0.35, 0.35]], links: [[0, -0.2, 1.3], [0, 0.35, 0.35]], brust: [-0.42, 0, 0], kopf: [-0.3, 0, 0], schlaeger: [-2.4, 0, 0] };
/** Schimpft von der Palme herunter: eine Faust oben, die andere Hand zeigt nach unten. */
const SCHIMPFEN: Haltung = { ...LEER, rechts: [[0, -0.6, 0.62], [0, -0.75, 0.95]], links: [[0, -1.2, -0.42], [0, -0.1, 0]], brust: [0.2, 0, 0], kopf: [0.24, 0, 0], schlaeger: [-0.6, 0, 0] };
const SPRUNG: Haltung = { ...LEER, rechts: [[0, -0.7, 0.85], [0, -0.7, 0.75]], links: [[0, -1.1, 0.15], [0, -0.5, 0.2]], brust: [0.12, 0, 0], kopf: [-0.1, 0, 0], schlaeger: [-2, 0, 0] };
const JUBELN: Haltung = { ...LEER, rechts: [[0, -0.3, 0.72], [0, -0.75, 0.85]], links: [[0, -0.3, 0.72], [0, -0.75, 0.85]], brust: [-0.08, 0, 0], kopf: [-0.14, 0, 0], schlaeger: [-1.2, 0, 0] };
const ABLAUF: Record<string, Ablauf> = {
  // Über den Kopf und von oben drauf
  maushieb: [
    [0, { ...DECKUNG, rechts: [[0, -0.2, 0.3], [0, -0.7, 0.5]], schlaeger: [-1.9, 0, 0] }],
    [0.5, { ...DECKUNG, rechts: [[0, 0.1, 0.72], [0, -0.9, 0.95]], schlaeger: [-2.7, 0.2, 0], brust: [-0.18, -0.4, 0], kopf: [0.08, 0.32, 0] }],
    [1, { ...DECKUNG, rechts: [[0, -1.42, 0.12], [0, -0.1, 0.05]], schlaeger: [0.18, 0, 0], brust: [0.22, 0.28, 0], kopf: [-0.12, -0.22, 0] }],
    [1.4, { ...DECKUNG, rechts: [[0, -1.35, -0.45], [0, -0.1, 0]], schlaeger: [1.15, 0, 0], brust: [0.26, 0.32, 0], kopf: [-0.12, -0.24, 0] }], [2.3, LEER],
  ],
  // Einmal um sich herum, waagerecht
  mausschwung: [
    [0, { ...DECKUNG, rechts: [[0, 0.2, 0.05], [0, -0.3, 0.1]], schlaeger: [0, -1.9, 0] }],
    [0.45, { ...DECKUNG, rechts: [[0, 0.55, 0.05], [0, -0.35, 0.1]], schlaeger: [0, -2.7, 0], brust: [0, -0.62, 0], kopf: [0, 0.5, 0] }],
    [1, { ...DECKUNG, rechts: [[0, -1.35, 0.02], [0, -0.15, 0]], schlaeger: [0.08, 0.1, 0], brust: [0.08, 0.42, 0], kopf: [0, -0.34, 0] }],
    [1.45, { ...DECKUNG, rechts: [[0, -1.75, 0], [0, -0.7, 0]], schlaeger: [0.2, 1.5, 0], brust: [0.08, 0.6, 0], kopf: [0, -0.48, 0] }], [2.4, LEER],
  ],
  // Finger nach vorn, Klartext
  ansage: [
    [0, LEER], [0.4, { ...LEER, links: [[0, -0.7, -0.3], [0, -1.7, 0.3]], brust: [-0.12, 0.3, 0], kopf: [-0.12, -0.2, 0] }],
    [1, { ...LEER, links: [[0, -1.42, 0.08], [0, -0.05, 0]], brust: [0.18, -0.28, 0], kopf: [-0.02, 0.24, 0] }],
    [2.6, { ...LEER, links: [[0, -1.42, 0.02], [0, -0.1, 0]], brust: [0.16, -0.24, 0], kopf: [-0.02, 0.2, 0] }], [3.8, LEER],
  ],
  // Los, ihr drei: Arm hoch und nach vorn
  losschicken: [
    [0, LEER], [0.5, { ...LEER, links: [[0, 0.1, 0.95], [0, -0.5, 0.6]], brust: [-0.12, 0.28, 0], kopf: [-0.05, -0.2, 0] }],
    [1, { ...LEER, links: [[0, -1.3, 0.35], [0, -0.05, 0]], brust: [0.14, -0.24, 0], kopf: [-0.02, 0.2, 0] }],
    [3, { ...LEER, links: [[0, -1.35, 0.15], [0, -0.08, 0]], brust: [0.12, -0.2, 0], kopf: [-0.02, 0.18, 0] }], [4.4, LEER],
  ],
  umsetzen: [[0, LEER], [1, TIEF], [2, TIEF], [3.4, LEER]],
  werfen: [[0, HOCH], [1, HINTER], [5, HINTER], [9, LEER]],
  // Kocht erst einmal hoch: Fäuste geballt, Brust raus
  palme: [[0, LEER], [1, { ...LEER, rechts: [[0, -0.35, -0.75], [0, -1.7, 0.2]], links: [[0, -0.35, -0.75], [0, -1.7, 0.2]], brust: [-0.18, 0, 0], kopf: [-0.2, 0, 0] }], [2, SCHIMPFEN]],
};
const RUFT = new Set(['ansage', 'losschicken', 'umsetzen', 'werfen', 'palme']);
const SCHLAEGT = new Set(['maushieb', 'mausschwung']);
const BEINE = ['upperleg', 'lowerleg'] as const;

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAUT, '7,1': '#e9e0cb' }),
    hemd: schnuerhemd(HAUT), beinL: beintattoos(HAUT, 'l'), beinR: beintattoos(HAUT, 'r'),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), hemd: toonStoff({ map: texturen.hemd }),
    beinL: toonStoff({ map: texturen.beinL }), beinR: toonStoff({ map: texturen.beinR }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });
  /** Alles aus Haut am Kopf: Es läuft rot an, wenn er auf der Palme ist. */
  const gesichtsstoff = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
    return n;
  };
  gesichtOhneBrauen(modelle).forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.hemd, stoffe.hemd);
  g.beine.forEach((f, i) => haut(f, i ? stoffe.beinR : stoffe.beinL));
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '', stoff: THREE.Material = farbig) => {
    const n = new THREE.Mesh(f, stoff);
    n.name = name;
    return n;
  };
  const [stirn, mund] = [brauen(modelle), muender(modelle)];
  const [ruhig, boese, lacht, ruft] = [netz(stirn.ruhig, 'Brauen'), netz(stirn.boese, 'Brauen zusammengezogen'), netz(mund.lacht, 'Grinsen', gesichtsstoff), netz(mund.ruft, 'Mund offen', gesichtsstoff)];
  modell.getObjectByName('head')!.add(netz(gesichtsfest(modelle), '', gesichtsstoff), netz(nasenring(modelle), 'Nasenring', RINGSTOFF), netz(haare(modelle)), ruhig, boese, lacht, ruft);

  // Zum Spielen hält er das Mauspad vor dem Bauch, sonst hängt die Maus am Kabel in der rechten Hand
  const spiel = new THREE.Group();
  spiel.name = 'Maus auf dem Pad';
  const [unterlage, spielmaus] = [netz(mauspad(0)), netz(maus(0))];
  unterlage.position.copy(SPIELORT);
  spielmaus.scale.setScalar(1.3);
  unterlage.add(spielmaus);
  spiel.add(unterlage, netz(spielkabel(0)));
  modell.add(spiel);
  const schleuder = new THREE.Group();
  schleuder.name = 'Maus am Kabel';
  const [leine, klopper, griff] = [netz(kabel(0)), netz(maus(0)), netz(stecker(0))];
  klopper.scale.setScalar(1.75);
  griff.rotation.x = Math.PI / 2;
  schleuder.add(leine, klopper, griff);
  modell.getObjectByName('handslotr')!.add(schleuder);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const beine = [1, -1].map((s) => BEINE.map((k) => ({ s, k, z: zusatz(`${k}${s > 0 ? 'l' : 'r'}`) }))).flat();
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = ZOCKEN;
  let zeit = 0;
  let zorn = 0;
  let hocke = 0;
  /** Wie weit die Maus aus der Hand am Kabel hängt, 0 bis 1. */
  let raus = 0;
  let hebt = 0;
  const stark = { arme: 1, wach: 1 };
  const [EULER, HILF] = [new THREE.Euler(), new THREE.Quaternion()];
  const oben = (l: Lage) => !l.gefallen && l.oben;
  const zockt = (l: Lage, h: string | null) => !l.gefallen && !h && !l.laeuft && !l.springt && !l.traegt && !l.siegt && !l.betaeubt && !l.getragen && l.fliegt === null && !l.wuetend;
  const wuetend = (l: Lage, h: string | null) => !l.gefallen && (l.wuetend || h === 'palme' || oben(l));
  const offen = (l: Lage, h: string | null) => !l.gefallen && ((h !== null && RUFT.has(h)) || l.traegt || oben(l) || l.siegt);
  return {
    modell, stoffe: [...Object.values(stoffe), farbig, gesichtsstoff], texturen: Object.values(texturen),
    wechselteile: [
      { teil: spiel, zeigen: zockt }, { teil: schleuder, zeigen: (l, h) => !zockt(l, h) && !l.gefallen },
      { teil: boese, zeigen: wuetend }, { teil: ruhig, zeigen: (l, h) => !wuetend(l, h) },
      { teil: ruft, zeigen: offen }, { teil: lacht, zeigen: (l, h) => !offen(l, h) },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const spielt = zockt(l, handlung);
      hebt = l.traegt ? hebt + dt : 0;
      const palme = oben(l);
      const ziel = l.traegt ? mischen(TIEF, HOCH, THREE.MathUtils.smoothstep(hebt, 0.02, 0.24)) : palme ? SCHIMPFEN : ablauf ? haltungBei(ablauf, fortschritt)
        : l.springt ? SPRUNG : l.siegt && !l.gefallen ? JUBELN : l.laeuft ? LAUFEN : spielt ? ZOCKEN : LEER;
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (ablauf || l.traegt ? 60 : palme || l.springt ? 26 : 13)));
      const frei = l.traegt || l.springt || !!ablauf || l.siegt || (!handlung && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      const arme = stark.arme * stark.wach;
      const lauf = l.laeuft && !handlung ? Math.sin(zeit * 11) : 0;
      // Oben auf der Palme schüttelt er die Faust, beim Spielen klickt er wie wild
      const faust = palme ? Math.sin(zeit * 26) * 0.16 : 0;
      const daumen = spielt ? Math.sin(zeit * 17) * Math.max(0, Math.sin(zeit * 2.3)) * 0.05 : 0;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      // Mal ruhig zielen, mal ruckartig herumreißen
      const schub = spielt ? Math.sin(zeit * 2.3) * 0.6 + Math.tanh(Math.sin(zeit * 1.1) * 9) * 0.4 : 0;
      armR.oben.stellen(armdrehung(-1, [ro[0] + schub * 0.05, ro[1] + lauf * 0.5, ro[2] + faust]), arme);
      armR.unten.stellen(armdrehung(-1, [ru[0], ru[1] + daumen, ru[2] + faust]), arme);
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf * 0.5, lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, [lu[0], lu[1] - daumen, lu[2]]), arme);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      genick.drehen(jetzt.kopf[0] * stark.wach, jetzt.kopf[1] * stark.wach + faust * 0.5, jetzt.kopf[2] * stark.wach);
      // Auf der Palme hockt er, beim Zupacken geht er in die Knie
      const knie = palme ? 1 : handlung === 'umsetzen' || (l.traegt && hebt < 0.16) ? 0.55 : l.springt ? 0.5 : 0;
      hocke = weich(hocke, knie, 20);
      if (hocke > 0.01) {
        for (const { s, k, z } of beine) z.stellen(HILF.setFromEuler(EULER.set(k === 'upperleg' ? -1.15 * hocke : 0.75 * hocke, 0, k === 'upperleg' ? s * 0.32 * hocke : 0)), Math.min(1, hocke * 2) * stark.wach);
        modell.position.y -= 0.1 * hocke;
      }

      raus = weich(raus, Number(!!handlung && SCHLAEGT.has(handlung) && fortschritt < 1.7) || Number(l.springt && !palme) * 0.6, handlung && SCHLAEGT.has(handlung) ? 34 : 12);
      if (spielt) {
        unterlage.rotation.set(0.34 + Math.sin(zeit * 2.1) * 0.02, 0, Math.sin(zeit * 1.7) * 0.03);
        spielmaus.position.set(-0.15 + schub * 0.05, 0.04, 0.02 + Math.sin(zeit * 3.1) * 0.025);
        spielmaus.rotation.y = schub * 0.2;
      } else {
        ausrichten(modell, schleuder, [jetzt.schlaeger[0], jetzt.schlaeger[1], jetzt.schlaeger[2]], arme);
        const lang = KABEL * raus;
        leine.visible = raus > 0.05;
        griff.visible = raus > 0.05;
        leine.scale.set(1, 1, Math.max(0.01, lang));
        // In der Hand zeigt sie nach vorn, am Kabel zeigen die Tasten zur Hand
        klopper.rotation.set(0, Math.PI * Math.min(1, raus * 3), raus * Math.sin(zeit * 9) * 0.3);
        klopper.position.set(-0.12 * (1 - raus), 0, 0.02 + lang + 0.14 * raus);
      }

      zorn = weich(zorn, Number(wuetend(l, handlung)), 7);
      if (zorn > 0.01) for (const m of [stoffe.kopf, gesichtsstoff]) m.color.multiply(FARBE.setRGB(1, 1 - 0.36 * zorn, 1 - 0.42 * zorn));
    },
  };
}
const FARBE = new THREE.Color();

export const joel: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
