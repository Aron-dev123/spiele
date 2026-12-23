import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { streifen } from './bastue-stoffe';
import { V, quader, rohr } from './bauteile';
import { bein, fussgewicht, schuh } from './beine';
import { KOPFMITTE, type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, straehne } from './form';
import type { Aussehen, Koerper, Lage } from './index';
import { type Profil, arm, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen } from './kopf';
import { shirt } from './robin-stoffe';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f1b596';
const HAND = '#f5c3a6';
/** Ihm wird schnell warm. */
const ROT = '#e58673';
const JEANS = 0x6c93c4;
const GOLD = 0xe8b440;
const STEIN = 0x7e1f20;
const HAARTOENE = [0x634530, 0x704e34, 0x7f5a3b, 0x9c734a];
const SCHUHE = { sohle: 0xf6f4ee, streifen: 0xd9d5cb, oben: 0xffffff, dunkel: 0xb9c0cc, schnur: 0xf6f4ee };

// ---------- Kopf ----------

const ansatz = haaransatz([[0, 40], [30, 38], [50, 28], [62, 10], [72, -4], [80, -7], [88, 12], [104, 14], [116, -4], [136, -24], [180, -30]]);
/** Mitte des Schweißbands: vorn hoch auf der Stirn, hinten tief. */
const bandhoehe = (seite: number): number => 21 + 11 * Math.cos(seite * RAD);

const haare = (schaedel: Kopfform): THREE.BufferGeometry[] => {
  const [dunkel, mittel, haut] = [0x4c3424, 0x7a5638, 0xc98f6c].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 72, 18, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.14);
    const wirr = Math.sin(seite * 0.19 + hoch * 0.21) * 0.5 + Math.sin(seite * 0.47 - hoch * 0.34) * 0.35;
    // Über dem Band steht das Haar ab, darunter ist es kurz
    const oben = THREE.MathUtils.smoothstep(hoch, bandhoehe(seite) + 2, bandhoehe(seite) + 16);
    return { seite, hoch, dicke: (0.036 + oben * 0.05 + wirr * 0.016 * (0.3 + oben)) * saum - 0.007 * (1 - saum), farbe: dunkel.clone().lerp(mittel, 0.42 + wirr * 0.5).lerp(haut, 0.4 * (1 - saum)) };
  })];
  // Breite Strähnen, grob nach vorn und zu seiner rechten Seite gestrichen
  const setze = (seite: number, hoch: number, dreh: number, absteht: number, lang: number, dick: number, ton: number) => {
    const von = aufKopf(schaedel, seite, hoch, 0.05);
    const raus = von.clone().sub(KOPFMITTE).normalize();
    const strich = V(-0.8, -0.1, 0.62).applyAxisAngle(V(0, 1, 0), dreh);
    strich.addScaledVector(raus, -strich.dot(raus)).normalize();
    const nach = von.clone().addScaledVector(strich.addScaledVector(raus, absteht).normalize(), lang);
    teile.push(straehne(von, nach, dick, HAARTOENE[ton], raus.clone().multiplyScalar(0.05)));
  };
  const N = 46;
  for (let i = 0; i < N; i++) {
    const seite = (i * 137.508) % 360;
    const hoch = 88 - Math.sqrt((i + 0.5) / N) * (88 - bandhoehe(seite) - 11);
    setze(seite, hoch, Math.sin(i * 2.3) * 0.7, 0.2 + 0.16 * Math.sin(i * 2.9) ** 2, 0.25 + 0.07 * Math.sin(i * 5.1), 0.066, (i * 7) % 3);
  }
  // Oben steht ein Wirbel hoch, mit helleren Spitzen
  [[-20, 74, 0.6, 1.3], [40, 76, -0.4, 1.6], [150, 78, 1.8, 1.4], [-110, 72, -1.2, 1.1], [95, 66, 2.4, 1.2], [10, 62, 0.2, 1.1]].forEach(([s, h, d, a], i) => setze(s, h, d, a, 0.24 + 0.03 * (i % 3), 0.05, 2 + (i % 2)));
  // Ein paar Strähnen fallen über das Band in die Stirn
  [[-40, 48, -47, 22, 1], [-29, 52, -38, 15, 2], [-17, 54, -27, 12, 0], [-6, 55, -14, 16, 3], [5, 54, 2, 21, 1], [17, 52, 19, 25, 2], [30, 49, 36, 23, 0]].forEach(([s1, h1, s2, h2, f]) => {
    const [von, nach] = [aufKopf(schaedel, s1, h1, 0.06), aufKopf(schaedel, s2, h2, 0.055)];
    teile.push(straehne(von, nach, 0.05, HAARTOENE[f], aufKopf(schaedel, (s1 + s2) / 2, (h1 + h2) / 2, 0.19).sub(von.clone().add(nach).multiplyScalar(0.5))));
  });
  return teile;
};

/** Schweißband aus Frottee, silbern mit zwei blauen Streifen. */
const schweissband = (schaedel: Kopfform): THREE.BufferGeometry => {
  const [frottee, streif] = [0xf0f2f7, 0x7f97bd].map((f) => new THREE.Color(f));
  return rundum(72, 10, (u, v) => {
    const seite = u * 360;
    const rund = Math.sin(v * Math.PI) ** 0.45;
    const rau = 0.004 * Math.sin(u * 420 + v * 9) * rund;
    return { ort: aufKopf(schaedel, seite, bandhoehe(seite) + (v - 0.5) * 14, 0.018 + rund * 0.058 + rau), farbe: Math.abs(Math.abs(v - 0.5) - 0.17) < 0.06 ? streif : frottee.clone().multiplyScalar(1 - 0.12 * (1 - rund) + rau * 8) };
  });
};

/** Leicht abstehendes Ohr mit rosiger Muschel. */
const ohr = (schaedel: Kopfform, s: number): THREE.BufferGeometry => {
  const [aussen, innen] = [HAUT, '#df8a76'].map((f) => new THREE.Color(f));
  const g = gitter(18, 10, (u, v) => {
    const w = u * Math.PI * 2;
    const r = v;
    const rand = Math.exp(-(((r - 0.8) / 0.2) ** 2));
    const hinten = r > 0.94;
    return { ort: V(Math.cos(w) * r * 0.082, Math.sin(w) * r * (0.125 - 0.022 * Math.sin(w)), 0.026 * rand - (hinten ? 0.05 : 0)), farbe: aussen.clone().lerp(innen, 0.8 * (1 - THREE.MathUtils.smoothstep(r, 0.35, 0.75))) };
  });
  const ort = aufKopf(schaedel, s * 86, -7, 0.045);
  return g.rotateY(s * 0.62).translate(ort.x + s * 0.012, ort.y, ort.z);
};

/** Kräftige gerade Nase mit roter Spitze. */
const nase = (gesicht: Kopfform): THREE.BufferGeometry => {
  const [haut, spitze] = [HAUT, ROT].map((f) => new THREE.Color(f));
  const [oben, unten] = [aufKopf(gesicht, 0, 7), aufKopf(gesicht, 0, -13.5)];
  return gitter(18, 18, (u, v) => {
    const s = 1 - (1 - v) ** 1.3;
    const x = Math.sin((u - 0.5) * Math.PI) * (0.05 + 0.036 * THREE.MathUtils.smoothstep(s, 0.3, 0.75));
    const breit = 0.044 + 0.03 * THREE.MathUtils.smoothstep(s, 0.35, 0.8);
    const vor = (0.012 + 0.115 * THREE.MathUtils.smoothstep(s, 0, 0.76)) * Math.sqrt(Math.max(0, 1 - THREE.MathUtils.smoothstep(s, 0.8, 1) ** 1.6));
    const fluegel = 0.072 * Math.exp(-(((Math.abs(x) - 0.056) / 0.024) ** 4) - ((s - 0.8) / 0.15) ** 4);
    const ruecken = vor * Math.max(0, 1 - (x / breit) ** 2) ** 0.55;
    const hoch = (ruecken ** 3 + fluegel ** 3) ** (1 / 3);
    const grund = oben.clone().lerp(unten, s);
    return { ort: V(x, grund.y, grund.z - 0.014 - 0.9 * x * x + hoch), farbe: haut.clone().lerp(spitze, 0.62 * Math.exp(-(((s - 0.82) / 0.24) ** 2)) * Math.min(1, hoch * 9)) };
  });
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [...haare(schaedel), schweissband(schaedel), nase(gesicht), ohr(schaedel, 1), ohr(schaedel, -1)];
  const [haut, rot] = [HAUT, ROT].map((f) => new THREE.Color(f));

  // Rote Wangen
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 14, 10, (u, v) => {
      const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const nah = Math.max(0, 1 - x * x - y * y);
      return { seite: s * (36 + x * 17), hoch: -20 + y * 9.5, dicke: 0.011 * Math.min(1, nah * 3) - 0.006, farbe: haut.clone().lerp(rot, 0.85 * THREE.MathUtils.smoothstep(nah, 0, 0.8)) };
    }));
  }

  // Freundlich hochgezogene Brauen
  const braue = new THREE.Color(0x6f4a2f);
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 5, (u, v) => {
      const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
      return { seite: s * (12 + u * 27), hoch: 11.8 + 3.6 * Math.sin(u * 2.5) - u * u * 3.4 - (0.5 - v) * (4.8 - u * 2), dicke: 0.036 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.92 + 0.25 * v) };
    }));
  }

  // Kurzer rötlicher Bart, oben an den Wangen licht, am Kinn dicht
  const [bart, dunkler] = [0x9c6138, 0x6d4128].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 64, 20, (u, v) => {
    const seite = (u - 0.5) * 164;
    const s = Math.abs(seite);
    const oben = s < 21 ? -35.5 : s < 46 ? -35.5 + THREE.MathUtils.smoothstep(s, 21, 46) * 6 : -29.5 + THREE.MathUtils.smoothstep(s, 46, 82) * 29;
    const unten = -64 + Math.max(0, s - 42) * 0.62;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 13, v * 5, (1 - v) * 6));
    const kinn = Math.exp(-((seite / 44) ** 2));
    const strich = Math.sin(seite * 1.1 + Math.sin(hoch * 0.4) * 1.6) * 0.5 + Math.sin(seite * 2.3 + hoch * 0.6) * 0.4;
    const licht = THREE.MathUtils.smoothstep(s, 34, 76) * 0.42 + (1 - saum) * 0.36;
    return { seite, hoch, dicke: (0.024 + 0.03 * kinn + 0.007 * strich) * saum - 0.004, farbe: bart.clone().lerp(dunkler, 0.4 - strich * 0.42).lerp(haut, Math.min(0.75, licht)) };
  }));
  // Breites Grinsen, darüber der kräftige Schnauzer
  const [zahn, lippe] = [0xfffaf0, 0xc26a5e].map((f) => new THREE.Color(f));
  teile.push(gitter(20, 8, (u, v) => {
    const s = (u - 0.5) * 2;
    const [oben, unten] = [-24.4 + s * s * 4.4, -33.4 + s * s * 12];
    const unterlippe = v > 0.72;
    return { ort: aufKopf(gesicht, s * 17, oben + (unten - oben) * v, unterlippe ? 0.02 : v < 0.1 || Math.abs(s) > 0.92 ? 0.01 : 0.015), farbe: unterlippe || Math.abs(s) > 0.9 ? lippe : zahn };
  }));
  const [schnauz, spitzen] = [0x8a5230, 0xb77a45].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 44, 9, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const oben = -14.4 - a * a * 6.5;
    const unten = -23.4 - a * 5 + 2.4 * Math.exp(-((s / 0.13) ** 2));
    const saum = Math.max(0, Math.min(1, (1 - a) * 5, v * 4, (1 - v) * 3.4));
    const haarig = Math.sin(s * 44 + v * 6) * 0.007;
    return { seite: s * 25.5, hoch: oben + (unten - oben) * v, dicke: (0.054 - a * 0.014 + haarig) * saum - 0.004, farbe: schnauz.clone().lerp(spitzen, v * 0.4 + a * 0.35 + (haarig > 0 ? 0.16 : -0.1)) };
  }));

  // Kugelschreiber hinter dem Ohr
  const [spitz, ende] = [aufKopf(schaedel, -62, 3, 0.1), aufKopf(schaedel, -112, 9, 0.12)];
  const weg = ende.clone().sub(spitz);
  const auf = (t: number) => spitz.clone().addScaledVector(weg, t);
  teile.push(rohr(0.01, auf(-0.16), auf(-0.06), 0xc9ced8, 0.022), rohr(0.026, auf(-0.06), auf(0.86), 0x2456c8), rohr(0.026, auf(0.86), auf(0.95), 0xe9edf4), rohr(0.014, auf(0.95), auf(1.03), 0xc9ced8));
  return buendeln(teile).translate(0, -1.241, 0);
});

const tropfenform = einmal(() => {
  const g = new THREE.SphereGeometry(0.026, 8, 8);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.026;
    if (y > 0) p.setXYZ(i, p.getX(i) * (1 - y * 0.75), p.getY(i) * 1.75, p.getZ(i) * (1 - y * 0.75));
  }
  g.computeVertexNormals();
  return gefaerbt(g, 0xd8f2ff, 0.86);
});
/** Schweißtropfen: Winkel zur Seite, Höhe oben und unten. */
const TROPFEN = [[-52, 9, -30], [47, 12, -26], [-20, 14, 3], [68, 6, -34]] as const;

// ---------- Körper ----------

const SHIRT: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.215], [1.09, 0.35, 0.255], [0.99, 0.366, 0.284], [0.88, 0.362, 0.29], [0.75, 0.36, 0.292], [0.62, 0.362, 0.296], [0.5, 0.364, 0.298],
];
const umfang = umfangVon(SHIRT);
const WEISS = new THREE.Color(1, 1, 1);
/** Vier Streifen je Wiederholung, die Streifen liegen knapp fünf Zentimeter auseinander. */
const STREIFEN = 5.2;
const uvSetzen = (g: THREE.BufferGeometry, breit: number, quer = false): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (quer ? uv.getY(i) : uv.getX(i)) * breit * STREIFEN, (quer ? uv.getX(i) : uv.getY(i)) * 1.2);
  return g;
};
/** Wo das Hemd vorn offen steht, in Grad neben der Mitte. */
const offen = (y: number): number => 27 + 5 * THREE.MathUtils.smoothstep(y, 0.85, 1.15) + 7 * (1 - THREE.MathUtils.smoothstep(y, 0.42, 0.7));

/** Offenes weites Hemd bis über die Hüfte. */
const hemd = (): THREE.BufferGeometry => {
  const [oben, unten] = [1.24, 0.43];
  return uvSetzen(gitter(60, 24, (u, v) => {
    const y = oben + (unten - oben) * v;
    const o = offen(y) * RAD;
    const w = o + (Math.PI * 2 - o * 2) * u;
    const [b, t] = umfang(y);
    const falte = 0.014 * Math.sin(w * 6 + v * 3) * v;
    const weit = Math.min(0.03, 0.01 + v * 0.3) + 0.05 * v * v + falte;
    const seite = Math.abs(Math.sin(w)) ** 6;
    return { ort: V(Math.sin(w) * (b + weit), y + seite * 0.045 * THREE.MathUtils.smoothstep(v, 0.8, 1), Math.cos(w) * (t + weit)), farbe: v > 0.97 ? new THREE.Color(0.86, 0.84, 0.8) : WEISS };
  }), 2.3);
};
/** Umgeschlagener Kragen: im Nacken schmal, vorn zwei breite Aufschläge mit Spitze. */
const kragen = (): THREE.BufferGeometry[] => [-1, 1].flatMap((s) => {
  const punkt = (a: number, quer: number): THREE.Vector3 => {
    const vorn = THREE.MathUtils.smoothstep(a, 0.3, 0.44);
    // Im Nacken: ein Band um den Hals, das nach außen fällt
    const w = (180 - 136 * Math.min(1, a / 0.44)) * RAD;
    const hals = V(s * Math.sin(w) * (0.235 + quer * 0.095), 1.262 - quer * 0.055 - 0.02 * Math.min(1, a / 0.44), Math.cos(w) * (0.195 + quer * 0.085));
    // Vorn liegt der Aufschlag flach auf der Brust
    const k = Math.max(0, (a - 0.36) / 0.64);
    const y = 1.235 - 0.42 * k;
    const spitze = 0.36 * Math.min(1, k * 5) * (k < 0.52 ? 0.8 + k * 0.75 : Math.max(0, 1.19 - (k - 0.52) * 2.5));
    const v = offen(y) * RAD - 0.02 + quer * spitze;
    const yq = y + quer * (0.05 - 0.05 * k);
    const [b, t] = umfang(yq);
    const weit = 0.044 + 0.016 * Math.sin(quer * Math.PI);
    return hals.lerp(V(s * Math.sin(v) * (b + weit), yq, Math.cos(v) * (t + weit)), vorn);
  };
  const flach = gitter(40, 5, (u, v) => ({ ort: punkt(u, v), farbe: WEISS }));
  // Dunkle Kante, damit sich der Aufschlag vom Hemd abhebt
  const kante = gitter(40, 1, (u, v) => ({ ort: punkt(u, 1 + v * 0.035).add(V(0, -v * 0.004, -v * 0.012)), farbe: new THREE.Color(0.42, 0.4, 0.4) }));
  return [uvSetzen(flach, 0.13, true), uvSetzen(kante, 0.01, true)];
});
/** Weiter kurzer Ärmel, die Streifen laufen am Arm entlang. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => uvSetzen(rundum(28, 14, (u, v) => {
  const x = 0.12 + 0.36 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = armdicke(x) + 0.03 * Math.min(1, v * 6) + 0.036 * v + 0.008 * Math.sin(w * 5 + v * 6) * v;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: v > 0.95 ? new THREE.Color(0.7, 0.68, 0.66) : WEISS };
}), 1.16);
const aermelloch = (s: 1 | -1): THREE.BufferGeometry => gitter(28, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.48) + 0.064, 0.06, v);
  return { ort: V(s * (0.478 - v * 0.02), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x8d8578) };
});
const einfarbig = (g: THREE.BufferGeometry, farbe: string): THREE.BufferGeometry => {
  const c = new THREE.Color(farbe);
  const f = g.getAttribute('color');
  for (let i = 0; i < f.count; i++) f.setXYZ(i, c.r, c.g, c.b);
  return g;
};

/** Kurze Jeans, vorn heller gewaschen, mit Umschlag und Seitennaht. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.6, 0.12, 0.8], [0.55, 0.16, 0.88], [0.49, 0.17, 0.96], [0.43, 0.174, 1], [0.375, 0.178, 1.02], [0.345, 0.18, 0.9], [0.343, 0.194, 1.24], [0.295, 0.196, 1.2], [0.288, 0.186, 0.7], [0.32, 0.13, 0.4]];
  return rundum(32, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.034;
    const vorn = Math.max(0, Math.cos(w)) ** 2;
    const naht = Math.abs(Math.sin(w) * s - 1) < 0.004;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen), y + Math.sin(w * 2 + s) * 0.004, Math.cos(w) * r + 0.012), farbe: new THREE.Color(JEANS).multiplyScalar(hell * (0.86 + vorn * 0.24) * (naht ? 0.74 : 1)) };
  });
};
const socke = (s: 1 | -1) => rundum(22, 6, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const r = [0.1, 0.114, 0.111, 0.113, 0.111, 0.108, 0.1][Math.round(v * 6)];
  return { ort: V(s * 0.18 + Math.sin(w) * r, 0.235 - v * 0.15, Math.cos(w) * r + 0.004), farbe: new THREE.Color(0xfbfaf5).multiplyScalar(1 - 0.05 * (Math.round(v * 6) % 2)) };
});

/** Kette aus dunkelroten Steinen mit goldenen Zwischenstücken, darunter ein dünnes Goldkettchen. */
const ketten = einmal(() => {
  const auf = (w: number, tief: number): THREE.Vector3 => {
    const y = 1.17 - tief * Math.max(0, Math.cos(w * 1.25)) ** 1.4;
    const [b, t] = umfang(y);
    const brust = Math.exp(-(((y - 1.0) / 0.1) ** 2)) * Math.cos(w) ** 2 * 0.026;
    return V(Math.sin(w) * (b + 0.02), y, Math.cos(w) * (t + brust + 0.022));
  };
  const teile: THREE.BufferGeometry[] = [];
  const N = 13;
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map((k) => auf((k / N - 0.5) * 2.1, 0.085));
    const l = b.clone().sub(a);
    teile.push(rohr(0.021, a.clone().addScaledVector(l, 0.12), a.clone().addScaledVector(l, 0.88), STEIN), gefaerbt(new THREE.SphereGeometry(0.018, 8, 6).translate(a.x, a.y, a.z), GOLD, 0.8));
  }
  const lauf = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => auf((i / 14 - 0.5) * 1.9, 0.19)));
  teile.push(gefaerbt(new THREE.TubeGeometry(lauf, 40, 0.0095, 6), GOLD, 0.85));
  return buendeln(teile);
});

/** Schwarze Sportuhr am linken Arm. */
const uhr = einmal(() => {
  const y = 1.107;
  return buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.094, 0.094, 0.06, 22, 1, true).rotateZ(Math.PI / 2).translate(0.69, y, 0), 0x1d1f28, 0.8),
    gefaerbt(new THREE.CylinderGeometry(0.062, 0.066, 0.036, 20).translate(0.69, y + 0.102, 0), 0x1d1f28), gefaerbt(new THREE.CylinderGeometry(0.047, 0.047, 0.008, 20).translate(0.69, y + 0.122, 0), 0x3a4356, 1),
    quader(0.01, 0.004, 0.04, 0.69, y + 0.128, 0.012, 0xf4f7ff, 0.001), quader(0.028, 0.004, 0.01, 0.702, y + 0.128, 0, 0xf4f7ff, 0.001),
  ]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const je = <T>(f: (s: 1 | -1, n: 'l' | 'r') => T) => ({ l: f(1, 'l'), r: f(-1, 'r') });
  return {
    shirt: haut(rumpfForm(SHIRT)(0, 0), rumpfgewicht),
    gestreift: [hemd(), ...kragen()].map((g) => haut(g, rumpfgewicht)),
    aermel: je((s, n) => haut(aermel(s), armgewicht(n))),
    farbig: [
      haut(ketten(0), () => [['chest', 1]]), haut(uhr(0), () => [['lowerarml', 1]]),
      ...([[1, 'l'], [-1, 'r']] as const).flatMap(([s, n]) => [
        haut(aermelloch(s), armgewicht(n)), haut(einfarbig(arm(s, 0.3, 0.8), HAUT), armgewicht(n)),
        haut(bein(s, HAUT), beingewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(socke(s), beingewicht(n)), haut(schuh(s, SCHUHE), fussgewicht(n)),
      ]),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Welche Balken einer Ziffer leuchten: oben, oben rechts, unten rechts, unten, unten links, oben links, Mitte. */
const ZIFFERN: Record<string, string> = { 0: '1111110', 1: '0110000', 5: '1011011', 8: '1111111' };
/** Großer Taschenrechner. Die Tasten liegen oben (+y), die Anzeige am hinteren Ende (+z), lesbar für den, der ihn hält. */
const rechnerform = einmal(() => {
  const teile = [quader(0.36, 0.07, 0.52, 0, 0, 0, 0x2f3340, 0.028), quader(0.31, 0.02, 0.115, 0, 0.034, 0.172, 0x1a1d26, 0.008), quader(0.285, 0.02, 0.09, 0, 0.038, 0.172, 0xbfe0a8, 0.006)];
  // 08,15 auf der Anzeige
  const [breit, hoch, dick] = [0.026, 0.028, 0.0085];
  [...'0815'].forEach((z, i) => {
    const x = 0.088 - i * 0.055 - (i > 1 ? 0.014 : 0);
    [[0, 2 * hoch, 1], [-breit / 2, 1.5 * hoch, 0], [-breit / 2, 0.5 * hoch, 0], [0, 0, 1], [breit / 2, 0.5 * hoch, 0], [breit / 2, 1.5 * hoch, 0], [0, hoch, 1]].forEach(([dx, dz, quer], k) => {
      if (ZIFFERN[z][k] === '1') teile.push(gefaerbt(new THREE.BoxGeometry(quer ? breit : dick, 0.004, quer ? dick : hoch).translate(x + dx, 0.05, 0.144 + dz), 0x24331f, 1));
    });
  });
  teile.push(gefaerbt(new THREE.BoxGeometry(0.01, 0.004, 0.016).translate(-0.001, 0.05, 0.141), 0x24331f, 1));
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const farbe = c === 3 ? (r === 3 ? 0x3fae5a : 0xff9b3c) : r === 0 && c === 0 ? 0xe2473f : 0xf1eee4;
      teile.push(quader(0.064, 0.03, 0.062, 0.117 - c * 0.078, 0.042, 0.066 - r * 0.082, farbe, 0.01));
    }
  }
  return buendeln(teile);
});
/** Papierstreifen aus dem Rechner: steigt kurz auf und fällt dann nach vorn herunter. */
const streifenform = einmal(() => {
  const [papier, tinte, rot] = [0xfffdf4, 0x6a6f86, 0xd5463c].map((f) => new THREE.Color(f));
  const bogen = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.09, 0.03), V(0, 0.1, 0.11), V(0, -0.02, 0.18), V(0, -0.24, 0.19), V(0, -0.46, 0.22), V(0, -0.62, 0.3), V(0, -0.68, 0.42)]);
  return gitter(12, 72, (u, v) => {
    const p = bogen.getPoint(v);
    const zeile = Math.floor(v * 36) % 2 === 1 && v < 0.94;
    const spalte = (u > 0.12 && u < 0.5) || (u > 0.64 && u < 0.9);
    return { ort: V((0.5 - u) * 0.24, p.y, p.z), farbe: zeile && spalte ? (v > 0.86 ? rot : tinte) : papier };
  });
});
/** Stempel mit Holzgriff, für den Abschluss. */
const stempelform = einmal(() => buendeln([
  quader(0.24, 0.05, 0.15, 0, -0.17, 0, 0xc23a34, 0.012), quader(0.25, 0.06, 0.16, 0, -0.12, 0, 0x3a2a22, 0.02),
  gefaerbt(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 14).translate(0, -0.02, 0), 0xa86c3a), gefaerbt(new THREE.SphereGeometry(0.066, 14, 10).translate(0, 0.08, 0), 0xb97a44),
]));
const kuliform = einmal(() => buendeln([rohr(0.021, V(0, 0, -0.18), V(0, 0, 0.14), 0x2456c8), rohr(0.021, V(0, 0, 0.14), V(0, 0, 0.21), 0xc9ced8, 0.006), rohr(0.012, V(0, 0, -0.22), V(0, 0, -0.18), 0xc9ced8), quader(0.012, 0.02, 0.13, 0, 0.026, -0.11, 0xe9edf4, 0.004)]));

/** Haltungen: Drehung von Ober- und Unterarm. Alle Werte gelten für den linken Arm, rechts wird gespiegelt. */
type Pose = readonly [oben: readonly [number, number, number], unten: readonly [number, number, number]];
const RECHNER: Pose = [[0, -0.62, -0.98], [0, -0.98, 0.46]];
const RECHTS = {
  tippen: [[0, -0.86, -0.82], [0, -1.12, 0.5]],
  /** Handrücken an der Stirn. Die Arme sind kurz, deshalb kommt der Kopf der Hand entgegen. */
  stirn: [[0, -0.95, 0.62], [0, 0.04, 0.12]],
  /** Danach schleudert er den Schweiß weg. */
  weg: [[0, -0.75, -0.2], [0, 0.1, 0.1]],
  hinhalten: [[0, -1.38, -0.22], [0, -0.1, 0.12]],
  einstecken: [[0, -0.7, -0.75], [0, -1.7, 0.5]],
  ausholen: [[0, -0.3, 0.45], [0, 0.2, 0.3]],
  stempeln: [[0, -0.96, -0.66], [0, -0.92, 0.3]],
} satisfies Record<string, Pose>;
type Posenname = keyof typeof RECHTS;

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#6c93c4' }),
    shirt: shirt(HAUT), streifen: streifen(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }),
    shirt: toonStoff({ map: texturen.shirt, beidseitig: true }), streifen: toonStoff({ map: texturen.streifen, beidseitig: true, farbig: true }),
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
  [...g.gestreift, g.aermel.l, g.aermel.r].forEach((f) => haut(f, stoffe.streifen));
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry) => new THREE.Mesh(f, farbig);
  const kopf = modell.getObjectByName('head')!;
  kopf.add(netz(kopfschmuck(modelle)));
  const { gesicht: gesichtsform } = kopfformen(modelle);
  const perlen = TROPFEN.map(() => netz(tropfenform(0)));
  kopf.add(...perlen);

  // Der Rechner liegt in der linken Hand, richtet sich aber nach dem Körper
  const [rechner, bon] = [netz(rechnerform(0)), netz(streifenform(0))];
  rechner.name = 'Taschenrechner';
  bon.name = 'Bon';
  bon.position.set(0, 0.02, 0.24);
  rechner.add(bon);
  const links = modell.getObjectByName('handslotl')!;
  links.add(rechner);
  const [stempel, kuli] = [netz(stempelform(0)), netz(kuliform(0))];
  stempel.name = 'Stempel';
  const rechts = modell.getObjectByName('handslotr')!;
  rechts.add(stempel, kuli);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];
  const [handlage, rumpflage, d] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const winkel = new THREE.Euler();
  const aufDerHand = V(-0.1, 0.075, 0.13);
  const drehung = (s: number, [x, y, z]: readonly number[]) => d.setFromEuler(winkel.set(x, y * s, z * s, 'YXZ'));
  /** Hält einen Gegenstand in der Hand gerade zum Körper, egal wie die Hand steht. */
  const ausrichten = (ding: THREE.Object3D, x: number, y: number, z: number) => {
    ding.parent!.updateWorldMatrix(true, false);
    ding.parent!.getWorldQuaternion(handlage);
    modell.getWorldQuaternion(rumpflage);
    ding.quaternion.copy(handlage.invert()).multiply(rumpflage).multiply(d.setFromEuler(winkel.set(x, y, z, 'YXZ')));
  };

  const anteil = Object.fromEntries(Object.keys(RECHTS).map((p) => [p, 0])) as Record<Posenname, number>;
  const haltung = { rechts: 0, links: 1, fleiss: 0, bon: 0, hitze: 0, tot: 0, schuetteln: 0 };
  /** Welche Haltung des rechten Arms gerade gilt, sonst die reine Animation. */
  const poseVon = (l: Lage, handlung: string | null, f: number): Posenname | null => {
    if (handlung === 'abwischen') return f < 0.86 ? 'stirn' : 'weg';
    if (handlung === 'umbuchen') return f < 1.15 ? 'hinhalten' : 'einstecken';
    if (handlung === 'abschluss') return f < 0.8 ? 'ausholen' : 'stempeln';
    if (handlung === 'ueberstunden' || (l.rechnet && !handlung)) return 'tippen';
    if (handlung || l.laeuft || l.siegt || l.betaeubt || l.fliegt !== null) return null;
    return 'tippen';
  };
  let zeit = Math.random() * 10;
  let letzte: Posenname | null = null;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: stempel, zeigen: (l, handlung) => handlung === 'abschluss' && !l.gefallen },
      { teil: kuli, zeigen: (l, handlung, getroffen) => !l.gefallen && handlung !== 'abschluss' && handlung !== 'umbuchen' && !(handlung === 'buerowurf' && getroffen) },
      { teil: bon, zeigen: (l) => haltung.bon > 0.03 && !l.gefallen },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const pose = poseVon(l, handlung, fortschritt);
      for (const p of Object.keys(anteil) as Posenname[]) anteil[p] = weich(anteil[p], Number(p === pose), pose === 'stempeln' || pose === 'weg' ? 34 : 18);
      // Der Rest fliegt aus den Haaren, wie bei einem nassen Hund
      if (pose === 'weg' && letzte !== 'weg') haltung.schuetteln = 1;
      letzte = pose;
      haltung.schuetteln = weich(haltung.schuetteln, 0, 5);
      haltung.tot = weich(haltung.tot, Number(l.gefallen));
      haltung.rechts = weich(haltung.rechts, Number(!!pose), 20);
      haltung.links = weich(haltung.links, Number(!l.siegt && !l.betaeubt), 12);
      haltung.fleiss = weich(haltung.fleiss, Number(handlung === 'ueberstunden' || l.rechnet), 12);
      haltung.bon = weich(haltung.bon, Number(l.rechnet), l.rechnet ? 0.75 : 14);
      haltung.hitze = weich(haltung.hitze, l.laeuft || handlung ? 1 : 0.35, 0.7);
      const wach = 1 - haltung.tot;

      // Linker Arm hält den Rechner vor den Bauch
      const wippen = Math.sin(zeit * 2.2) * 0.025 + (l.laeuft ? Math.sin(zeit * 11) * 0.05 : 0);
      armL.oben.stellen(drehung(1, [RECHNER[0][0], RECHNER[0][1], RECHNER[0][2] + wippen]), haltung.links * wach);
      armL.unten.stellen(drehung(1, RECHNER[1]), haltung.links * wach);

      // Rechter Arm: Mittel der Haltungen, die gerade zählen
      const summe = Object.values(anteil).reduce((a, b) => a + b, 0) || 1;
      const mittel = (i: 0 | 1) => [0, 1, 2].map((k) => (Object.keys(anteil) as Posenname[]).reduce((a, p) => a + (RECHTS[p][i][k] * anteil[p]) / summe, 0));
      const [oben, unten] = [mittel(0), mittel(1)];
      // Beim Rechnen hämmern die Finger, sonst tippt er nur ab und zu
      const eifer = Math.max(haltung.fleiss, Math.sin(zeit * 0.9) > 0.1 ? 0.45 : 0) * anteil.tippen;
      const tipp = Math.max(0, Math.sin(zeit * (12 + 12 * haltung.fleiss))) * 0.17 * eifer;
      const wisch = anteil.stirn * Math.sin(Math.min(1, fortschritt) * Math.PI * 2) * 0.2;
      armR.oben.stellen(drehung(-1, [oben[0], oben[1] + Math.sin(zeit * 7.3) * 0.05 * eifer, oben[2]]), haltung.rechts * wach);
      armR.unten.stellen(drehung(-1, [unten[0], unten[1] + wisch, unten[2] - tipp]), haltung.rechts * wach);

      ausrichten(rechner, -0.2 * (haltung.links * wach) + 0.03 * Math.sin(zeit * 24) * haltung.fleiss, 0.12, 0.1);
      // Er liegt auf der Hand, ein Stück vor dem Körper
      rechner.position.copy(aufDerHand).applyQuaternion(handlage);
      if (stempel.visible) ausrichten(stempel, 0, 0, 0);
      kuli.rotation.set(0, Math.PI / 2, 0);
      bon.scale.set(1, 0.05 + haltung.bon * 0.95, 0.25 + haltung.bon * 0.75);
      bon.rotation.y = Math.sin(zeit * 3.1) * 0.05;

      // Kopf: über den Rechner gebeugt, beim Stempeln mit Schwung
      const runter = (anteil.tippen * 0.1 + haltung.fleiss * 0.16 + anteil.stempeln * 0.3 - anteil.ausholen * 0.2 + anteil.stirn * 0.14) * wach;
      brust.drehen(haltung.fleiss * 0.1 * wach + anteil.stempeln * 0.22 * wach, 0, 0);
      genick.drehen(runter, (anteil.tippen * -0.1 + Math.sin(zeit * 40) * 0.6 * haltung.schuetteln) * wach, (anteil.stirn * 0.36 - anteil.ausholen * 0.22) * wach);

      // Schweiß läuft herunter, je wärmer, desto schneller
      perlen.forEach((p, i) => {
        const [seite, von, bis] = TROPFEN[i];
        const t = (zeit * (0.16 + haltung.hitze * 0.42) + i * 0.29) % 1;
        const ab = t < 0.3 ? 0 : ((t - 0.3) / 0.7) ** 1.7;
        p.position.copy(aufKopf(gesichtsform, seite + ab * 5 * Math.sign(seite), von + (bis - von) * ab, 0.012)).setY(p.position.y - 1.241);
        p.scale.setScalar(Math.min(1, t * 5, (1 - t) * 7) * (0.72 + haltung.hitze * 0.5));
      });
    },
  };
}

export const bastue: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
