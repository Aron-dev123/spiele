import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V, quader, rohr, tennisball } from './bauteile';
import { bein, fussgewicht, schuh } from './beine';
import { trikot } from './cedi-stoffe';
import { type Kopfform, aufKopf, buendeln, gefaerbt, gitter, rundum, schale } from './form';
import type { Aussehen, Koerper, Lage } from './index';
import { type Profil, arm, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f4c2a4';
const HAND = '#f8d0b5';
const ROT = '#e58f7c';
const HAARTOENE = [0x241914, 0x2e211a, 0x3a2a21, 0x4a372b];
const [GRUEN, WEISS] = [0x1c8a4a, 0xfbfaf4];
const HOSE = 0xf0eee6;
const SCHUHE = { sohle: 0xffffff, streifen: GRUEN, oben: 0xfafaf6, dunkel: 0xc9d2cc, schnur: 0xffffff };

// ---------- Kopf ----------

const ansatz = haaransatz([[0, 33], [26, 34], [46, 26], [60, 10], [71, -5], [79, -8], [88, 10], [104, 12], [116, -6], [136, -26], [180, -31]]);

/** Haarsträhne entlang mehrerer Punkte auf dem Kopf, zum Ende hin spitz. */
function strang(orte: THREE.Vector3[], breit: number, farbe: number): THREE.BufferGeometry {
  const kurve = new THREE.CatmullRomCurve3(orte);
  const [N, R] = [16, 6];
  const g = new THREE.TubeGeometry(kurve, N, breit, R);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (R + 1)) / N;
    const m = kurve.getPointAt(t);
    const dick = Math.min(1, 0.45 + t * 3) * Math.max(0.05, 1 - Math.max(0, (t - 0.45) / 0.55) ** 1.7);
    v.fromBufferAttribute(p, i).sub(m).multiplyScalar(dick).add(m);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return gefaerbt(g, farbe, 0.78);
}

/** Dunkles, dichtes Haar mit Mittelscheitel. Links und rechts fällt es wie ein Vorhang in die Stirn. */
const haare = (schaedel: Kopfform): THREE.BufferGeometry[] => {
  const [dunkel, mittel, haut] = [0x211712, 0x35261e, 0xc49a80].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 72, 20, (u, v) => {
    const seite = u * 360;
    const s = Math.abs(((seite + 540) % 360) - 180);
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.14);
    const strich = Math.sin(seite * 0.33 + hoch * 0.12) * 0.5 + Math.sin(seite * 0.71 - hoch * 0.2) * 0.35;
    const oben = THREE.MathUtils.smoothstep(hoch, 12, 48);
    // Am Scheitel liegt das Haar flach an
    const scheitel = Math.exp(-((Math.sin((seite * Math.PI) / 180) * Math.cos((hoch * Math.PI) / 180) / 0.09) ** 2)) * Number(s < 90 || hoch > 74);
    return { seite, hoch, dicke: (0.04 + oben * 0.06 * (1 - scheitel * 0.8) + strich * 0.01) * saum - 0.007 * (1 - saum), farbe: dunkel.clone().lerp(mittel, 0.4 + strich * 0.5).lerp(haut, 0.32 * (1 - saum)) };
  })];
  const weg = (s: number, punkte: [number, number, number][], breit: number, ton: number) =>
    teile.push(strang(punkte.map(([seite, hoch, dick]) => aufKopf(schaedel, s * seite, hoch, dick)), breit, HAARTOENE[ton % 4]));
  for (const s of [-1, 1]) {
    const k = s > 0 ? 0 : 3;
    // Schwung vom Scheitel zur Seite, von der Stirn bis zum Wirbel
    for (let i = 0; i < 8; i++) {
      const h = 41 + i * 6;
      const w = Math.sin(i * 2.7 + s) * 3;
      const breit = 1 / Math.max(0.35, Math.cos((h * Math.PI) / 180));
      weg(s, [[2.5 * breit, h, 0.055], [15 * breit, h + 3, 0.13], [33 * Math.min(1.7, breit), h - 5 + w, 0.135], [Math.min(96, 47 * breit), h - 19 + w, 0.105], [Math.min(112, 58 * breit), h - 35 + w, 0.066]], 0.068, i + k);
    }
    // Vorhang: fällt neben der Stirn bis an die Brauen
    weg(s, [[3, 40, 0.05], [15, 45, 0.13], [31, 37, 0.145], [42, 23, 0.115], [45, 9, 0.07]], 0.062, 1 + k);
    weg(s, [[4, 37, 0.045], [17, 40, 0.12], [35, 30, 0.13], [50, 14, 0.1], [56, -2, 0.066]], 0.06, 2 + k);
    // Seiten und Hinterkopf
    for (let i = 0; i < 6; i++) weg(s, [[62 + i * 19, 46, 0.09], [66 + i * 19, 28, 0.1], [69 + i * 19, 8 - i * 3, 0.066]], 0.066, i + k);
  }
  // Einzelne dünne Strähnen
  weg(-1, [[4, 41, 0.05], [15, 43, 0.12], [26, 30, 0.13], [27, 16, 0.09], [23, 7, 0.06]], 0.026, 0);
  weg(-1, [[6, 42, 0.05], [21, 43, 0.13], [35, 28, 0.13], [36, 12, 0.07]], 0.03, 3);
  weg(1, [[5, 41, 0.05], [19, 43, 0.13], [32, 27, 0.13], [36, 10, 0.08], [33, 3, 0.055]], 0.028, 2);
  return teile;
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [...haare(schaedel), nase(gesicht, HAUT, ROT, { breit: 0.92, lang: 0.9, rot: 0.34 }), ohr(schaedel, 1, HAUT, '#e39a84'), ohr(schaedel, -1, HAUT, '#e39a84')];
  const [haut, rot] = [HAUT, ROT].map((f) => new THREE.Color(f));

  // Leicht rote Wangen
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 14, 10, (u, v) => {
      const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const nah = Math.max(0, 1 - x * x - y * y);
      return { seite: s * (35 + x * 15), hoch: -17 + y * 8.5, dicke: 0.009 * Math.min(1, nah * 3) - 0.006, farbe: haut.clone().lerp(rot, 0.5 * THREE.MathUtils.smoothstep(nah, 0, 0.8)) };
    }));
  }

  // Kräftige dunkle Brauen
  const braue = new THREE.Color(0x2b1f19);
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 5, (u, v) => {
      const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
      return { seite: s * (9.5 + u * 29), hoch: 10.6 + 2.7 * Math.sin(u * 2.6) - u * u * 3.6 - (0.5 - v) * (5.6 - u * 2.2), dicke: 0.036 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.92 + 0.3 * v) };
    }));
  }

  // Bartschatten: ganz flach, am Kinn dunkler, zu den Wangen hin läuft er aus
  const stoppel = new THREE.Color(0x4a372e);
  teile.push(schale(gesicht, 64, 20, (u, v) => {
    const seite = (u - 0.5) * 156;
    const s = Math.abs(seite);
    const oben = s < 21 ? -34.5 : s < 46 ? -34.5 + THREE.MathUtils.smoothstep(s, 21, 46) * 7 : -27.5 + THREE.MathUtils.smoothstep(s, 46, 78) * 25;
    const unten = -63 + Math.max(0, s - 42) * 0.6;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 10, v * 4, (1 - v) * 5));
    const kinn = Math.exp(-((seite / 34) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 36, 46);
    const punkt = (Math.sin(seite * 5.1 + hoch * 1.7) * Math.sin(hoch * 4.3 - seite * 1.3)) * 0.12;
    return { seite, hoch, dicke: 0.0105 * Math.min(1, saum * 2) - 0.0065 + kinn * 0.006, farbe: haut.clone().lerp(stoppel, Math.max(0, (0.42 + kinn * 0.3 + punkt - THREE.MathUtils.smoothstep(s, 30, 74) * 0.3) * saum)) };
  }));

  // Verschmitzter Mund, ein Winkel höher als der andere
  const [zahn, lippe] = [0xfffaf0, 0xd07a6e].map((f) => new THREE.Color(f));
  teile.push(gitter(20, 8, (u, v) => {
    const s = (u - 0.5) * 2;
    const [oben, unten] = [-26 + s * s * 3 + s * 1.3, -33.2 + s * s * 10.2 + s * 1.3];
    const unterlippe = v > 0.62;
    return { ort: aufKopf(gesicht, s * 14.5, oben + (unten - oben) * v, unterlippe ? 0.022 : v < 0.1 || Math.abs(s) > 0.92 ? 0.01 : 0.015), farbe: unterlippe || Math.abs(s) > 0.9 ? lippe : zahn };
  }));
  // Schnauzer, an den Mundwinkeln ein Stück heruntergezogen
  const [schnauz, spitzen] = [0x241a15, 0x46342a].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 48, 9, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const zug = THREE.MathUtils.smoothstep(a, 0.6, 1) * 7.5;
    const oben = -15.4 - a * a * 6.4 - zug * 0.75;
    const unten = -23.6 - a * 3.4 - zug + 2.6 * Math.exp(-((s / 0.12) ** 2));
    const saum = Math.max(0, Math.min(1, (1 - a) * 6, v * 4, (1 - v) * 3.4));
    const haarig = Math.sin(s * 40 + v * 6) * 0.006;
    return { seite: s * 22.5, hoch: oben + (unten - oben) * v, dicke: (0.046 - a * 0.012 + haarig) * saum - 0.004, farbe: schnauz.clone().lerp(spitzen, v * 0.35 + a * 0.3 + (haarig > 0 ? 0.14 : -0.1)) };
  }));
  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

const LEIB: Profil = [
  [1.27, 0.1, 0.1], [1.215, 0.18, 0.155], [1.16, 0.28, 0.205], [1.09, 0.34, 0.245], [0.99, 0.356, 0.272], [0.88, 0.35, 0.276], [0.75, 0.342, 0.274], [0.6, 0.35, 0.28], [0.48, 0.362, 0.292],
];
const umfang = umfangVon(LEIB);

/** Weiter kurzer Ärmel mit schwarzem Bündchen und roter Kante. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => {
  const [stoff, bund, kante] = [WEISS, 0x1d1b22, 0xc8202c].map((f) => new THREE.Color(f));
  return rundum(28, 20, (u, v) => {
    const x = 0.12 + 0.34 * v;
    const w = (u - 0.5) * Math.PI * 2 * s;
    const r = armdicke(x) + 0.026 * Math.min(1, v * 6) + 0.03 * v + (v < 0.86 ? 0.007 * Math.sin(w * 5 + v * 6) * v : 0.004);
    return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: v > 0.96 ? kante : v > 0.84 ? bund : stoff.clone().multiplyScalar(1 - 0.1 * Math.max(0, -Math.cos(w)) - 0.05 * Math.sin(w * 5 + v * 6) * v) };
  });
};
const aermelloch = (s: 1 | -1): THREE.BufferGeometry => gitter(28, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.46) + 0.058, 0.06, v);
  return { ort: V(s * (0.458 - v * 0.02), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x8a8c96) };
});
const einfarbig = (g: THREE.BufferGeometry, farbe: string): THREE.BufferGeometry => {
  const c = new THREE.Color(farbe);
  const f = g.getAttribute('color');
  for (let i = 0; i < f.count; i++) f.setXYZ(i, c.r, c.g, c.b);
  return g;
};

/** Weiße kurze Hose bis knapp übers Knie, mit Knitterfalten. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.62, 0.12, 0.86], [0.56, 0.166, 0.94], [0.5, 0.176, 1], [0.44, 0.182, 1], [0.38, 0.188, 0.98], [0.33, 0.194, 0.97], [0.322, 0.194, 0.8], [0.312, 0.196, 0.98], [0.3, 0.19, 0.7], [0.33, 0.14, 0.45]];
  return rundum(32, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.036;
    const knitter = Math.sin(w * 3 + y * 34) * 0.5 + Math.sin(w * 5 - y * 21) * 0.3;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen + knitter * 0.004), y, Math.cos(w) * (r + knitter * 0.004) + 0.012), farbe: new THREE.Color(HOSE).multiplyScalar(hell * (0.95 + knitter * 0.05)) };
  });
};
const socke = (s: 1 | -1) => rundum(22, 8, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const i = Math.round(v * 8);
  const r = [0.102, 0.12, 0.117, 0.119, 0.114, 0.113, 0.11, 0.107, 0.1][i];
  return { ort: V(s * 0.18 + Math.sin(w) * r, 0.25 - v * 0.165, Math.cos(w) * r + 0.004), farbe: i === 2 ? new THREE.Color(GRUEN) : new THREE.Color(0xfbfaf5).multiplyScalar(1 - 0.05 * (i % 2)) };
});

/** Grün-weißer Fanschal, einmal um den Hals. Ein Ende hängt vorn, das andere hinten. Bewusst ohne Wappen und Schrift. */
const schal = einmal(() => {
  const [gruen, weiss] = [GRUEN, WEISS].map((f) => new THREE.Color(f));
  const masche = (a: number, b: number) => 0.94 + 0.08 * Math.sin(a) * Math.sin(b);
  const block = (t: number, n: number) => (Math.floor(t * n) % 2 ? weiss : gruen);
  const ring = rundum(26, 72, (u, v) => {
    const w = v * Math.PI * 2;
    const q = u * Math.PI * 2;
    // Vorn liegt er tiefer und dicker als im Nacken
    const vorn = 0.5 + 0.5 * Math.cos(w);
    const dick = 0.062 + 0.014 * vorn + 0.006 * Math.sin(w * 9);
    const [b, t] = [0.235 + Math.cos(q) * dick, 0.205 + Math.cos(q) * dick + vorn * 0.035];
    return { ort: V(Math.sin(w) * b, 1.262 - vorn * 0.055 + Math.sin(q) * dick * 0.95, Math.cos(w) * t), farbe: block(v, 14).clone().multiplyScalar(masche(v * 420, u * 40)) };
  });
  const ende = (mitte: number, bis: number, dreh: number) => {
    const oben = 1.2;
    const breit = 0.105;
    const seite = (innen: boolean) => gitter(12, 44, (u, v) => {
      const y = oben + (bis - oben) * v;
      const [b, t] = umfang(y);
      const quer = (innen ? 0.5 - u : u - 0.5) * 2;
      const w = mitte + (quer * breit) / b + dreh * v;
      const brust = Math.exp(-(((y - 1.0) / 0.1) ** 2)) * Math.max(0, Math.cos(w)) ** 2 * 0.026;
      const rand = Math.max(0, 1 - quer * quer) ** 0.35;
      const weit = 0.026 + (innen ? 0 : 0.026 * rand) + brust + 0.012 * Math.sin(v * 7) * v;
      // Unten hängen Fransen heraus
      const franse = v > 0.93;
      return { ort: V(Math.sin(w) * (b + weit), y + (franse && Math.floor(u * 12.01) % 2 ? 0.03 : 0), Math.cos(w) * (t + weit)), farbe: (franse ? (Math.floor(u * 6) % 2 ? weiss : gruen) : block(v, 8)).clone().multiplyScalar(masche(v * 180, u * 40)) };
    });
    return [seite(false), seite(true)];
  };
  return buendeln([ring, ...ende(0.42, 0.7, 0.1), ...ende(Math.PI + 0.5, 0.78, 0.1)]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  return {
    trikot: haut(rumpfForm(LEIB)(0.008, 0.026), rumpfgewicht),
    farbig: [
      haut(schal(0), rumpfgewicht),
      ...([[1, 'l'], [-1, 'r']] as const).flatMap(([s, n]) => [
        haut(aermel(s), armgewicht(n)), haut(aermelloch(s), armgewicht(n)), haut(einfarbig(arm(s, 0.3, 0.8), HAUT), armgewicht(n)),
        haut(bein(s, HAUT), beingewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(socke(s), beingewicht(n)), haut(schuh(s, SCHUHE), fussgewicht(n)),
      ]),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Abstand von der Hand bis zur Mitte der Schlagfläche. */
const BLATT = 0.62;
/** Tennisschläger, steht aufrecht (+y), die Schlagfläche zeigt nach vorn (+z). */
const schlaegerform = einmal(() => {
  const [rx, ry] = [0.205, 0.27];
  const rahmen = rundum(8, 40, (u, v) => {
    const [w, q] = [v * Math.PI * 2, u * Math.PI * 2];
    const d = 0.022;
    return { ort: V(Math.sin(w) * (rx + Math.cos(q) * d), BLATT + Math.cos(w) * (ry + Math.cos(q) * d), Math.sin(q) * d * 1.15), farbe: new THREE.Color(Math.abs(Math.sin(w)) > 0.82 ? 0xd8f23a : 0x20242e) };
  });
  const teile = [rahmen];
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.041;
    const lang = ry * Math.sqrt(1 - (x / rx) ** 2);
    teile.push(gefaerbt(new THREE.BoxGeometry(0.0075, lang * 2, 0.006).translate(x, BLATT, 0), 0xfdfcf0, 1));
  }
  for (let i = -5; i <= 5; i++) {
    const y = i * 0.045;
    const lang = rx * Math.sqrt(1 - (y / ry) ** 2);
    teile.push(gefaerbt(new THREE.BoxGeometry(lang * 2, 0.0075, 0.006).translate(0, BLATT + y, 0.002), 0xfdfcf0, 1));
  }
  // Herz des Schlägers und Griff mit Wickelband
  for (const s of [-1, 1]) teile.push(rohr(0.018, V(s * 0.018, 0.17, 0), V(s * 0.115, BLATT - ry * 0.83, 0), 0x20242e));
  teile.push(rohr(0.027, V(0, 0.12, 0), V(0, 0.2, 0), 0x20242e), gefaerbt(new THREE.CylinderGeometry(0.044, 0.044, 0.025, 12).translate(0, -0.125, 0), 0x20242e));
  teile.push(rundum(12, 18, (u, v) => {
    const w = u * Math.PI * 2;
    const r = 0.034 + 0.003 * Math.sin(v * 44 + w);
    return { ort: V(Math.sin(w) * r, 0.13 - v * 0.25, Math.cos(w) * r), farbe: new THREE.Color(0xf4f2ea).multiplyScalar(0.86 + 0.14 * Math.sin(v * 44 + w)) };
  }));
  return buendeln(teile);
});

/** Teller Spaghetti mit Tomatensoße und einem Blatt Basilikum. Oben ist +y. */
const tellerform = einmal(() => {
  const nudel = (i: number): THREE.BufferGeometry => {
    const [w, r] = [i * 2.4, 0.045 + (i % 5) * 0.017];
    const kringel = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => {
      const a = w + k * 0.9;
      const weit = r + 0.028 * Math.sin(k * 1.7 + i);
      return V(Math.cos(a) * weit, 0.055 + (1 - weit / 0.15) * 0.075 + 0.012 * Math.sin(k * 2.1 + i), Math.sin(a) * weit);
    }));
    return gefaerbt(new THREE.TubeGeometry(kringel, 12, 0.013, 5), i % 3 ? 0xf2cf6a : 0xe6b94e, 0.9);
  };
  const profil = [[0.001, 0], [0.12, 0], [0.15, 0.015], [0.225, 0.045], [0.22, 0.055], [0.145, 0.03], [0.001, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  return buendeln([
    gefaerbt(new THREE.LatheGeometry(profil, 28), 0xfdfcf8, 0.9), gefaerbt(new THREE.SphereGeometry(0.135, 18, 10).scale(1, 0.62, 1).translate(0, 0.03, 0), 0xe0b048, 0.9),
    ...Array.from({ length: 15 }, (_, i) => nudel(i)),
    gefaerbt(new THREE.SphereGeometry(0.075, 14, 8).scale(1.15, 0.5, 1).translate(0, 0.125, 0), 0xc8321e, 0.85),
    ...[0.4, 2.6, 4.4].map((w) => gefaerbt(new THREE.SphereGeometry(0.026, 8, 6).translate(Math.cos(w) * 0.05, 0.15, Math.sin(w) * 0.05), 0x8f3a1e)),
    gefaerbt(new THREE.SphereGeometry(0.035, 10, 6).scale(1.2, 0.3, 0.7).rotateZ(0.4).translate(0.01, 0.17, 0.01), 0x3f9a3a),
  ]);
});
/** Gabel mit aufgewickelten Nudeln, zeigt nach oben (+y). */
const gabelform = einmal(() => buendeln([
  rohr(0.016, V(0, -0.1, 0), V(0, 0.2, 0), 0xc9ced8, 0.011), quader(0.075, 0.03, 0.014, 0, 0.21, 0, 0xc9ced8, 0.005),
  ...[-0.03, -0.01, 0.01, 0.03].map((x) => rohr(0.006, V(x, 0.22, 0), V(x, 0.33, 0), 0xc9ced8)),
  ...Array.from({ length: 5 }, (_, i) => gefaerbt(new THREE.TorusGeometry(0.042 - Math.abs(i - 2) * 0.007, 0.014, 6, 14).rotateX(Math.PI / 2 + (i % 2 ? 0.25 : -0.2)).translate(0, 0.245 + i * 0.019, 0), i % 2 ? 0xf2cf6a : 0xe6b94e, 0.9)),
  gefaerbt(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 0.6, 1).translate(0.012, 0.325, 0.012), 0xc8321e),
]));

type Winkel = readonly [number, number, number];
/** Haltung zu einem Zeitpunkt. Arme als Drehung von Ober- und Unterarm, der Schläger als Drehung gegenüber dem Körper. */
interface Haltung {
  rechts: readonly [Winkel, Winkel];
  links: readonly [Winkel, Winkel];
  schlaeger: Winkel;
  brust: Winkel;
  kopf: Winkel;
}
const RUHIG: Haltung = {
  rechts: [[0, -0.62, -0.95], [0, -0.82, 0.62]], links: [[0, -0.35, -1.05], [0, -0.7, 0.25]], schlaeger: [1.42, -0.42, 0], brust: [0, 0, 0], kopf: [0.1, 0.06, 0],
};
const LAUFEN: Haltung = { ...RUHIG, rechts: [[0, -0.3, -1], [0, -0.95, 0.35]], schlaeger: [0.75, -0.2, 0.25], kopf: [0, 0, 0] };
/** Schlüsselbilder je Bewegung. 0 ist der Anfang, 1 der Moment, in dem der Ball getroffen wird. */
const ABLAUF: Record<string, readonly (readonly [number, Haltung])[]> = {
  vorhand: [
    [0, RUHIG],
    [0.5, { rechts: [[0, 0.6, -0.3], [0, -0.2, 0.25]], links: [[0, -1.1, -0.25], [0, -0.3, 0.1]], schlaeger: [0, -0.95, 1.2], brust: [0, -0.62, 0], kopf: [0, 0.5, 0] }],
    [1, { rechts: [[0, -0.75, -0.2], [0, -0.35, 0.1]], links: [[0, -0.5, -0.4], [0, -0.7, 0.2]], schlaeger: [0, 0.35, 1.4], brust: [0.08, 0.3, 0], kopf: [0.05, -0.2, 0] }],
    [1.55, { rechts: [[0, -1.75, 0.2], [0, -1.15, 0.35]], links: [[0, 0.1, -0.6], [0, -0.9, 0.2]], schlaeger: [-0.2, 2.1, 0.8], brust: [0.08, 0.65, 0], kopf: [0.04, -0.5, 0] }],
    [2.7, RUHIG],
  ],
  rueckhand: [
    [0, RUHIG],
    [0.5, { rechts: [[0, -1.95, -0.2], [0, -0.95, 0.1]], links: [[0, 0.2, -0.45], [0, -0.7, 0.2]], schlaeger: [0, 0.85, -1.2], brust: [0, 0.72, 0], kopf: [0, -0.55, 0] }],
    [1, { rechts: [[0, -1.3, -0.12], [0, -0.1, 0.08]], links: [[0, 0.35, -0.5], [0, -0.3, 0.1]], schlaeger: [0, -0.45, -1.4], brust: [0.05, 0.1, 0], kopf: [0.05, -0.1, 0] }],
    [1.55, { rechts: [[0, -0.35, 0.35], [0, 0.05, 0.25]], links: [[0, 0.5, -0.4], [0, -0.2, 0.1]], schlaeger: [0, -2.1, -0.95], brust: [0, -0.4, 0], kopf: [0, 0.3, 0] }],
    [2.7, RUHIG],
  ],
  aufschlag: [
    [0, RUHIG],
    [0.55, { rechts: [[0, 0.35, 0.25], [0, -0.75, 1.25]], links: [[0, -0.75, 1.15], [0, -0.15, 0.25]], schlaeger: [-0.75, 0, -0.35], brust: [-0.3, -0.45, 0.12], kopf: [-0.35, 0.3, 0] }],
    [1, { rechts: [[0, -0.75, 1.2], [0, -0.1, 0.3]], links: [[0, -0.6, -0.3], [0, -1, 0.2]], schlaeger: [0.35, 0, 0.1], brust: [0.12, 0.25, 0], kopf: [-0.2, -0.1, 0] }],
    [1.5, { rechts: [[0, -1.75, -0.45], [0, -0.55, 0.1]], links: [[0, 0.2, -0.7], [0, -0.7, 0.2]], schlaeger: [2.2, 0.7, 0], brust: [0.42, 0.5, 0], kopf: [-0.12, -0.35, 0] }],
    [2.6, RUHIG],
  ],
  matchball: [
    [0, RUHIG],
    [0.6, { rechts: [[0, 0.35, -0.95], [0, -0.25, 0.1]], links: [[0, -1, 0.75], [0, -0.2, 0.2]], schlaeger: [-2.3, 0.1, 0.2], brust: [0.32, -0.6, 0], kopf: [-0.45, 0.4, 0] }],
    [1, { rechts: [[0, -1.15, 0.7], [0, -0.1, 0.25]], links: [[0, -0.2, -0.3], [0, -0.6, 0.2]], schlaeger: [0.5, 0.2, 0], brust: [-0.18, 0.3, 0], kopf: [-0.4, -0.1, 0] }],
    [1.6, { rechts: [[0, -1.5, 1.25], [0, -0.7, 0.5]], links: [[0, 0.1, -0.2], [0, -0.5, 0.2]], schlaeger: [-0.9, 1.2, 0], brust: [-0.3, 0.5, 0], kopf: [-0.5, -0.3, 0] }],
    [2.6, { rechts: [[0, -1.4, 1.1], [0, -0.7, 0.5]], links: [[0, 0.1, -0.2], [0, -0.5, 0.2]], schlaeger: [-0.8, 1.2, 0], brust: [-0.25, 0.4, 0], kopf: [-0.5, -0.3, 0] }],
    [3.4, RUHIG],
  ],
  // Erst beugt er sich vor und holt Luft, dann breitet er die Arme aus: Na?
  flachwitz: [
    [0, RUHIG],
    [0.8, { rechts: [[0, -0.7, -0.8], [0, -1, 0.5]], links: [[0, -0.95, -0.55], [0, -1.05, 0.85]], schlaeger: [1.1, 0.6, 0], brust: [0.22, 0, 0], kopf: [0.12, 0, -0.16] }],
    [1.4, { rechts: [[0, -0.42, -0.35], [0, -0.55, 0.75]], links: [[0, -0.42, -0.35], [0, -0.55, 0.75]], schlaeger: [0.35, 0, 0.75], brust: [-0.14, 0, 0], kopf: [-0.16, 0, 0.2] }],
    [3.4, { rechts: [[0, -0.42, -0.35], [0, -0.55, 0.75]], links: [[0, -0.42, -0.35], [0, -0.55, 0.75]], schlaeger: [0.35, 0, 0.75], brust: [-0.14, 0, 0], kopf: [-0.16, 0, -0.18] }],
    [4.2, RUHIG],
  ],
  pasta: [
    [0, RUHIG],
    [0.35, { rechts: [[0, -1.05, -0.7], [0, -0.95, 0.35]], links: [[0, -0.72, -0.72], [0, -0.95, 0.42]], schlaeger: [2.5, 0.5, 0], brust: [0.12, 0, 0], kopf: [0.3, 0.06, 0] }],
    [0.9, { rechts: [[0, -1.12, 0.08], [0, -1.05, 0.62]], links: [[0, -0.72, -0.72], [0, -0.95, 0.42]], schlaeger: [0.2, 1.1, -1.1], brust: [0.02, 0, 0], kopf: [0.12, 0, 0] }],
    [1.35, { rechts: [[0, -1.12, 0.08], [0, -1.05, 0.62]], links: [[0, -0.72, -0.72], [0, -0.95, 0.42]], schlaeger: [0.2, 1.1, -1.1], brust: [0, 0, 0], kopf: [-0.06, 0, 0] }],
    [1.9, RUHIG],
  ],
};
const SCHLAG = new Set(['vorhand', 'rueckhand', 'aufschlag', 'matchball']);

/** Haltung zwischen zwei Schlüsselbildern. */
function mischen(a: Haltung, b: Haltung, t: number): Haltung {
  const w = (x: Winkel, y: Winkel): Winkel => [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as unknown as Winkel;
  const arme = (x: Haltung['rechts'], y: Haltung['rechts']) => [w(x[0], y[0]), w(x[1], y[1])] as const;
  return { rechts: arme(a.rechts, b.rechts), links: arme(a.links, b.links), schlaeger: w(a.schlaeger, b.schlaeger), brust: w(a.brust, b.brust), kopf: w(a.kopf, b.kopf) };
}
function haltungBei(ablauf: readonly (readonly [number, Haltung])[], f: number): Haltung {
  let i = 1;
  while (i < ablauf.length - 1 && f > ablauf[i][0]) i++;
  const [[a, von], [b, nach]] = [ablauf[i - 1], ablauf[i]];
  const t = THREE.MathUtils.clamp((f - a) / (b - a), 0, 1);
  // Auf den Treffer zu wird der Arm immer schneller, danach läuft er aus
  return mischen(von, nach, b === 1 ? t ** 1.8 : a === 1 ? 1 - (1 - t) ** 1.8 : t * t * (3 - 2 * t));
}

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#f0eee6' }),
    trikot: trikot(HAUT),
  };
  const stoffe = { kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), trikot: toonStoff({ map: texturen.trikot, beidseitig: true }) };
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
  haut(g.trikot, stoffe.trikot);
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '') => {
    const n = new THREE.Mesh(f, farbig);
    n.name = name;
    return n;
  };
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)));
  const [schlaeger, gabel, teller, ball] = [netz(schlaegerform(0), 'Schlaeger'), netz(gabelform(0), 'Gabel'), netz(tellerform(0), 'Teller'), netz(tennisball(0), 'Tennisball')];
  modell.getObjectByName('handslotr')!.add(schlaeger, gabel);
  modell.getObjectByName('handslotl')!.add(teller);
  modell.add(ball);
  ball.scale.setScalar(0.62);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];
  const [handlage, rumpflage, d, soll] = [0, 1, 2, 3].map(() => new THREE.Quaternion());
  const winkel = new THREE.Euler();
  const ort = new THREE.Vector3();
  const drehung = (s: number, [x, y, z]: Winkel) => d.setFromEuler(winkel.set(x, y * s, z * s, 'YXZ'));
  /** Dreht einen Gegenstand in der Hand gegenüber dem Körper, egal wie die Hand steht. */
  const ausrichten = (ding: THREE.Object3D, [x, y, z]: Winkel, anteil = 1) => {
    ding.parent!.updateWorldMatrix(true, false);
    ding.parent!.getWorldQuaternion(handlage);
    modell.getWorldQuaternion(rumpflage);
    soll.copy(handlage.invert()).multiply(rumpflage).multiply(d.setFromEuler(winkel.set(x, y, z, 'YXZ')));
    ding.quaternion.identity().slerp(soll, anteil);
  };

  let jetzt = RUHIG;
  let zeit = Math.random() * 10;
  const stark = { arme: 1, wach: 1, spielt: 0 };
  /** Lässt er gerade einen Ball auf dem Schläger tanzen? */
  const spielt = (l: Lage, handlung: string | null) => !handlung && !l.laeuft && !l.gefallen && !l.betaeubt && !l.siegt && !l.getragen && !l.verwirrt && !l.faehrt && l.fliegt === null;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: schlaeger, zeigen: (_, handlung) => handlung !== 'pasta' },
      { teil: gabel, zeigen: (l, handlung) => handlung === 'pasta' && !l.gefallen },
      { teil: teller, zeigen: (l, handlung) => handlung === 'pasta' && !l.gefallen },
      { teil: ball, zeigen: (l, handlung, getroffen) => (spielt(l, handlung) && stark.spielt > 0.6) || (!getroffen && !l.gefallen && (handlung === 'aufschlag' || handlung === 'matchball')) },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const ziel = ablauf ? haltungBei(ablauf, fortschritt) : l.laeuft ? LAUFEN : RUHIG;
      // Schläge folgen den Schlüsselbildern genau, sonst gleitet er in die neue Haltung
      jetzt = mischen(jetzt, ziel, ablauf ? 1 - Math.exp(-dt * (SCHLAG.has(handlung!) ? 60 : 26)) : 1 - Math.exp(-dt * 11));
      const frei = !!ablauf || (!handlung && !l.siegt && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      stark.spielt = weich(stark.spielt, Number(spielt(l, handlung)), spielt(l, handlung) ? 5 : 40);
      const arme = stark.arme * stark.wach;

      // Der Ball tanzt auf den Saiten, der Schläger gibt bei jedem Aufsetzen nach
      const huepf = (zeit * 1.55) % 1;
      const stups = Math.exp(-((Math.min(huepf, 1 - huepf) / 0.09) ** 2)) * stark.spielt;
      const lauf = l.laeuft ? Math.sin(zeit * 11) * 0.1 : Math.sin(zeit * 2.2) * 0.02;
      const [ro, ru] = jetzt.rechts;
      const [lo, lu] = jetzt.links;
      armR.oben.stellen(drehung(-1, [ro[0], ro[1] + lauf, ro[2]]), arme);
      armR.unten.stellen(drehung(-1, [ru[0], ru[1], ru[2] + stups * 0.13]), arme);
      // Beim Laufen und Stehen schwingt der linke Arm frei mit
      const links = arme * (ablauf ? 1 : l.laeuft ? 0.15 : 0.7);
      armL.oben.stellen(drehung(1, lo), links);
      armL.unten.stellen(drehung(1, lu), links);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      const lachen = handlung === 'flachwitz' && fortschritt > 1.2 ? Math.sin(zeit * 26) * 0.06 : 0;
      genick.drehen((jetzt.kopf[0] + lachen) * stark.wach, jetzt.kopf[1] * stark.wach, jetzt.kopf[2] * stark.wach);

      const [sx, sy, sz] = jetzt.schlaeger;
      ausrichten(schlaeger, [sx - stups * 0.1, sy, sz], Math.max(arme, l.siegt ? 0 : arme));
      if (gabel.visible) ausrichten(gabel, [sx, sy, sz]);
      if (teller.visible) {
        ausrichten(teller, [0, 0, 0]);
        teller.position.set(-0.05, 0.07, 0.1).applyQuaternion(teller.quaternion);
      }
      if (!ball.visible) return;
      modell.updateWorldMatrix(true, false);
      if (handlung) {
        // Hochwurf: aus der linken Hand bis über den Kopf, dort trifft ihn der Schläger
        const t = THREE.MathUtils.clamp((fortschritt - 0.25) / 0.75, 0, 1);
        teller.parent!.getWorldPosition(ort);
        modell.worldToLocal(ort);
        ball.position.copy(ort);
        // Am Ende liegt er genau auf der Schlagfläche
        schlaeger.updateWorldMatrix(true, false);
        modell.worldToLocal(schlaeger.localToWorld(ort.set(0, BLATT, 0.05)));
        ball.position.lerp(ort, t ** 1.5);
        ball.position.y += Math.sin(t * Math.PI) * (handlung === 'matchball' ? 0.7 : 0.95);
      } else {
        schlaeger.updateWorldMatrix(true, false);
        modell.worldToLocal(schlaeger.localToWorld(ort.set(0, BLATT, 0)));
        ball.position.set(ort.x, ort.y + 0.09 + 4 * huepf * (1 - huepf) * 0.42, ort.z);
      }
      ball.rotation.set(zeit * 5, zeit * 2, 0);
    },
  };
}

export const cedi: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
