import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V, kartachse, quader, rohr } from './bauteile';
import { RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, straehne } from './form';
import type { Aussehen, Koerper } from './index';
import { type Profil, arm, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen } from './kopf';
import { ANZUG, anzugaermel, anzugbein, anzugrumpf, tabelle } from './robin-stoffe';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, ansetzen, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAAR = 0x5f422f;
const HAUT = '#f2bd9a';
const HAND = '#f7cdb0';
const SILBER = 0xd9dee8;
const SCHNAPS = [0xffb52e, 0xf0405a, 0x4fd07a, 0x4ab4ff, 0xff7a2a, 0xc070ff];

// ---------- Kopf ----------

/** Hohe Stirn mit Geheimratsecken, an den Schläfen kurz. */
const ansatz = haaransatz([[0, 39], [16, 40], [33, 47], [47, 39], [57, 23], [67, -3], [79, -7], [86, 12], [104, 14], [116, -3], [135, -23], [180, -29]]);

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile: THREE.BufferGeometry[] = [];
  const [dunkel, hell, haut] = [HAAR, 0xa87e58, 0xe0a684].map((f) => new THREE.Color(f));

  // Oben länger und nach hinten gelegt, vorn mit etwas Stand, an den Seiten kurz
  teile.push(schale(schaedel, 96, 17, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const [x, y, z] = [Math.sin(seite * RAD) * Math.cos(hoch * RAD), Math.sin(hoch * RAD), Math.cos(seite * RAD) * Math.cos(hoch * RAD)];
    const oben = THREE.MathUtils.smoothstep(y, 0.3, 0.6);
    const vorn = Math.max(0, z) * Math.exp(-(((hoch - 62) / 15) ** 2));
    const rille = Math.cos(x * 24 + Math.sin(z * 5 + x * 3) * 1.1);
    const saum = Math.min(1, v * 7);
    const glanz = oben * Math.max(0, 1 - Math.abs(hoch - 66) / 17) * Math.max(0, 0.5 + rille * 0.5);
    return {
      seite, hoch, dicke: (0.022 + oben * (0.062 + rille * 0.02) + vorn * 0.12) * saum - 0.006 * (1 - saum),
      farbe: dunkel.clone().multiplyScalar(0.82 + 0.3 * oben + rille * 0.2 * oben).lerp(haut, (1 - oben) * 0.16 * (1 - Math.min(1, v * 3))).lerp(hell, glanz * 0.55),
    };
  }));
  // Strähnen, die von der Stirn nach hinten fallen
  for (const [seite, hoch, quer, lang, dick] of [
    [-30, 50, -0.05, 0.36, 0.075], [-17, 47, -0.03, 0.44, 0.085], [-4, 46, 0.02, 0.46, 0.09], [10, 47, 0.05, 0.45, 0.085], [23, 49, 0.07, 0.4, 0.08], [36, 51, 0.08, 0.32, 0.07],
  ]) {
    const von = aufKopf(schaedel, seite, hoch, 0.012);
    teile.push(straehne(von, V(von.x + quer, 2.235 - Math.abs(von.x) * 0.3, von.z - lang), dick, seite === -4 || seite === 23 ? 0x76543b : 0x68492f, V(0, 0.115, 0.05)));
  }
  // An den Schläfen stehen ein paar Haare ab, wie nach jedem Helm
  for (const [seite, hoch, raus, hinten, dick] of [
    [56, 34, 0.035, 0.2, 0.055], [72, 29, 0.04, 0.2, 0.055], [92, 30, 0.035, 0.2, 0.055], [-56, 34, 0.035, 0.2, 0.055], [-72, 29, 0.04, 0.2, 0.055], [-92, 30, 0.035, 0.2, 0.055],
  ]) {
    const von = aufKopf(schaedel, seite, hoch, -0.015);
    const s = Math.sign(seite);
    teile.push(straehne(von, von.clone().add(V(s * raus, 0.0, -hinten * Math.abs(Math.sin(seite * RAD)))).add(V(0, 0.03, 0)), dick, 0x654731, V(s * 0.035, 0.02, 0)));
  }

  // Kurzer Bart: am Kinn dichter, zu den Wangen hin nur noch Stoppeln
  const bart = new THREE.Color(0x6a4733);
  teile.push(schale(gesicht, 48, 18, (u, v) => {
    const seite = (u - 0.5) * 172;
    const s = Math.abs(seite);
    const oben = s < 20 ? -15.8 - s * 0.05 : s < 52 ? -16.8 - THREE.MathUtils.smoothstep(s, 20, 52) * 15 : -31.8 + THREE.MathUtils.smoothstep(s, 52, 86) * 33;
    const unten = -57 + Math.max(0, s - 38) * 0.42;
    const hoch = oben + (unten - oben) * v;
    const mund = Math.max(0, 1 - ((seite / 18) ** 2 + ((hoch + 24.5) / 4.6) ** 2));
    const saum = Math.min(1, (u < 0.5 ? u : 1 - u) * 11, v * 6, (1 - v) * 5);
    const kinn = Math.exp(-((seite / 32) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 24, 44);
    const stoppel = 0.006 * Math.sin(seite * 0.9 + hoch * 0.5) * Math.sin(hoch * 0.9 - seite * 0.2);
    return {
      seite, hoch, dicke: mund > 0.02 ? -0.02 : (0.017 + 0.026 * kinn + stoppel) * Math.max(0, saum) - 0.003,
      farbe: bart.clone().multiplyScalar(0.95 + stoppel * 14 - v * 0.1).lerp(haut, 0.34 * (1 - kinn) * (1 - saum * 0.6)),
    };
  }));
  // Breites Grinsen im Bart
  const [zahn, lippe] = [0xfffaf0, 0x7a3b30].map((f) => new THREE.Color(f));
  teile.push(gitter(18, 6, (u, v) => {
    const s = (u - 0.5) * 2;
    const [oben, unten] = [-23.6 + s * s * 4.2, -30.4 + s * s * 11];
    const rand = Math.min(v, 1 - v, (1 - Math.abs(s)) * 1.4) < 0.17;
    return { ort: aufKopf(gesicht, s * 16.5, oben + (unten - oben) * v, rand ? 0.012 : 0.017), farbe: rand ? lippe : zahn };
  }));
  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Kräftige Schultern, der Anzug sitzt locker. */
const KRAEFTIG: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.19, 0.16], [1.16, 0.29, 0.21], [1.09, 0.365, 0.262], [0.99, 0.39, 0.295], [0.88, 0.38, 0.295], [0.75, 0.36, 0.285], [0.6, 0.35, 0.28], [0.48, 0.355, 0.285],
];
const umfang = umfangVon(KRAEFTIG);

/** Hosenbein mit der Außenseite in der Bildmitte. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number][] = [[0.55, 0.09], [0.51, 0.122], [0.45, 0.13], [0.4, 0.128], [0.355, 0.13], [0.31, 0.134], [0.27, 0.127], [0.23, 0.12], [0.2, 0.121], [0.175, 0.132], [0.15, 0.136], [0.142, 0.115]];
  return rundum(26, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2 + (s * Math.PI) / 2;
    const [y, r] = profil[Math.round(v * (profil.length - 1))];
    return { ort: V(s * 0.171 + Math.sin(w) * r, y, Math.cos(w) * r + 0.004), farbe: new THREE.Color(1, 1, 1) };
  });
};

/** Stehkragen, davor eine gelbe Fliege. Ohne die geht er nicht aus dem Haus. */
const kragen = einmal(() => {
  const profil: [number, number][] = [[1.2, 0.2], [1.265, 0.21], [1.285, 0.235], [1.265, 0.26], [1.2, 0.268], [1.13, 0.262], [1.11, 0.23]];
  const ring = rundum(40, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r] = profil[Math.round(v * (profil.length - 1))];
    const vorn = Math.max(0, Math.cos(w)) ** 6;
    return { ort: V(Math.sin(w) * r, y - 0.05 * vorn, Math.cos(w) * r * 0.92), farbe: new THREE.Color(v > 0.3 && v < 0.55 ? 0xffcf33 : v < 0.3 ? 0xb9b4a6 : 0xfbf7ec) };
  });
  const fluegel = (s: number) => {
    const f = new THREE.Shape();
    f.moveTo(0, -0.02);
    f.quadraticCurveTo(s * 0.06, -0.035, s * 0.15, -0.095);
    f.quadraticCurveTo(s * 0.175, 0, s * 0.15, 0.095);
    f.quadraticCurveTo(s * 0.06, 0.035, 0, 0.02);
    f.closePath();
    return gefaerbt(new THREE.ExtrudeGeometry(f, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 }).rotateY(s * 0.3), 0xffcf33, 0.7);
  };
  const fliege = [fluegel(-1), fluegel(1), quader(0.07, 0.085, 0.09, 0, 0, 0.022, 0xd98f00, 0.025)].map((g) => g.scale(1.15, 1.1, 1.1).rotateX(-0.3).translate(0, 1.075, 0.285));
  return buendeln([ring, ...fliege]);
});

/** Schnapsglas: der Boden liegt im Ursprung. */
const glas = (farbe: number, g = 1): THREE.BufferGeometry => buendeln([
  gefaerbt(new THREE.CylinderGeometry(0.047, 0.035, 0.115, 12).translate(0, 0.0575, 0), 0xe6f3fa, 0.8),
  gefaerbt(new THREE.CylinderGeometry(0.0485, 0.041, 0.062, 12).translate(0, 0.064, 0), farbe, 0.85),
  gefaerbt(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 12).translate(0, 0.112, 0), farbe, 1),
]).scale(g, g, g);

/** Schultergurt von der linken Schulter zur rechten Hüfte, rundum stecken Schnapsgläser drin. */
const gurt = einmal(() => {
  const [steil, mitte] = [1.0, 0.875];
  // Wo die schräge Ebene des Gurts den Rumpf schneidet
  const punkt = (y: number, vorn: number): THREE.Vector3 => {
    const [b, t] = umfang(y);
    const x = THREE.MathUtils.clamp((y - mitte) / steil, -b, b);
    return V(x, y, vorn * t * Math.sqrt(Math.max(0, 1 - (x / b) ** 2)));
  };
  const [tief, hoch] = [0.6, 1.17];
  const n = 26;
  const orte = [1, -1].flatMap((vorn) => [...Array(n).keys()].map((i) => {
    const a = (i + 0.5) / n;
    const t = 0.5 - 0.5 * Math.cos((vorn > 0 ? a : 1 - a) * Math.PI);
    return punkt(tief + (hoch - tief) * t, vorn);
  }));
  const kurve = new THREE.CatmullRomCurve3(orte, true);
  const lage = (t: number) => {
    const p = kurve.getPointAt(t);
    const [b, tt] = umfang(p.y);
    const raus = V(p.x / b ** 2, 0, p.z / tt ** 2).normalize();
    const lang = kurve.getTangentAt(t);
    const quer = raus.clone().cross(lang).normalize();
    if (quer.y < 0) quer.negate();
    return { p, raus, quer, lang };
  };
  const leder = [0x6a3d22, 0x8a5430].map((f) => new THREE.Color(f));
  const band = gitter(72, 4, (u, v) => {
    const { p, raus, quer } = lage(u % 1);
    const s = (v - 0.5) * 2;
    return { ort: p.addScaledVector(quer, s * 0.055).addScaledVector(raus, 0.036 - 0.016 * s ** 4), farbe: leder[Math.abs(s) > 0.8 ? 0 : 1] };
  });
  const teile = [band];
  const m = new THREE.Matrix4();
  const laenge = kurve.getLength();
  const anzahl = Math.floor(laenge / 0.128);
  for (let i = 0; i < anzahl; i++) {
    const { p, raus, quer } = lage((i + 0.4) / anzahl);
    // Unter dem Arm und auf der Schulter wäre nur Gedränge
    if (Math.abs(p.x) > 0.3 || p.y > (p.z > 0 ? 1.06 : 1.13)) continue;
    m.makeBasis(quer.clone().cross(raus), quer, raus).setPosition(p.clone().addScaledVector(raus, 0.066).addScaledVector(quer, -0.062));
    teile.push(glas(SCHNAPS[i % SCHNAPS.length], 1.12).applyMatrix4(m));
    teile.push(gefaerbt(new THREE.CylinderGeometry(0.056, 0.054, 0.035, 10).translate(0, 0.04, 0), 0x4a2a18, 0.9).applyMatrix4(m));
  }
  return buendeln(teile);
});

const guertel = einmal(() => {
  const [b, t] = [0.366, 0.294];
  const c = new THREE.Color(0x2a2c33);
  const band = rundum(32, 4, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const dick = Math.sin(v * Math.PI) ** 0.4 * 0.02;
    return { ort: V(Math.sin(w) * (b + dick), 0.55 - v * 0.08, Math.cos(w) * (t + dick)), farbe: c };
  });
  return buendeln([band, quader(0.13, 0.095, 0.035, 0, 0.51, t + 0.028, 0xffcf33, 0.012), quader(0.075, 0.045, 0.04, 0, 0.51, t + 0.03, 0x2a2c33, 0.006)]);
});

/** Silberne Uhr links, Kettchen rechts. */
const uhr = einmal(() => {
  const scheibe = (r: number, y: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(r, r, 0.022, 18).translate(0.708, y, 0), farbe, 0.85);
  return buendeln([
    gefaerbt(new THREE.TorusGeometry(0.093, 0.022, 8, 20).rotateY(Math.PI / 2).translate(0.708, 1.107, 0), SILBER, 0.75),
    scheibe(0.06, 1.212, SILBER), scheibe(0.046, 1.219, 0x23304a), quader(0.008, 0.01, 0.034, 0.708, 1.231, -0.014, 0xffffff, 0.002), quader(0.026, 0.01, 0.008, 0.72, 1.231, 0, 0xffffff, 0.002),
    gefaerbt(new THREE.TorusGeometry(0.09, 0.011, 6, 20).rotateY(Math.PI / 2).translate(-0.705, 1.107, 0), SILBER, 0.8),
  ]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  return {
    rumpf: haut(rumpfForm(KRAEFTIG)(0.012, 0.012), rumpfgewicht),
    aermel: { l: haut(arm(1, 0.14, 0.78, 0.03), armgewicht('l')), r: haut(arm(-1, 0.14, 0.78, 0.03), armgewicht('r')) },
    beine: { l: haut(hosenbein(1), beingewicht('l')), r: haut(hosenbein(-1), beingewicht('r')) },
    gurt: haut(gurt(0), rumpfgewicht),
    uhr: haut(uhr(0), ({ x }) => [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    schuhe: ['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Klemmbrett, der Griff liegt im Ursprung, die Tabelle zeigt nach vorn (+z). */
const brett = einmal(() => buendeln([
  quader(0.5, 0.64, 0.035, 0, 0.36, 0, 0x9a6236, 0.03), quader(0.2, 0.07, 0.05, 0, 0.655, 0.02, SILBER, 0.015), quader(0.09, 0.05, 0.06, 0, 0.69, 0.02, 0xaab2c0, 0.015),
  // Kugelschreiber an der Seite
  rohr(0.016, V(0.262, 0.3, 0.02), V(0.262, 0.56, 0.02), 0x2b57e0), rohr(0.016, V(0.262, 0.56, 0.02), V(0.262, 0.6, 0.02), 0xffcf33),
]));
const blatt = new THREE.PlaneGeometry(0.43, 0.52).translate(0, 0.345, 0.0205);

/** Flasche zum Ausschenken, der Griff liegt im Ursprung. */
const flasche = einmal(() => {
  const profil: [number, number][] = [[0, 0], [0.085, 0.005], [0.092, 0.03], [0.092, 0.26], [0.075, 0.32], [0.036, 0.38], [0.034, 0.5], [0.042, 0.505], [0.042, 0.53], [0, 0.53]];
  return buendeln([
    gefaerbt(new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), 14), 0x2f9a62, 0.7),
    gefaerbt(new THREE.CylinderGeometry(0.0945, 0.0945, 0.13, 14, 1, true).translate(0, 0.16, 0), 0xfff4d8, 0.9),
    gefaerbt(new THREE.CylinderGeometry(0.0955, 0.0955, 0.035, 14, 1, true).translate(0, 0.16, 0), 0xe0384a, 0.9),
  ]).scale(1.25, 1.25, 1.25).translate(0, -0.1, 0);
});

const einsform = (g: number, dick: number): THREE.BufferGeometry => {
  const s = new THREE.Shape([[-26, 22], [2, 50], [20, 50], [20, -32], [36, -32], [36, -50], [-22, -50], [-22, -32], [-4, -32], [-4, 20], [-26, 4]].map(([x, y]) => new THREE.Vector2((x * g) / 100, (y * g) / 100)));
  return new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false });
};
const K = { gruen: 0x13895a, gelb: 0xffcf33, weiss: 0xfbf7ec, schwarz: 0x2a2c33, grau: 0x4c4a56 };
/** Flach, breit, schnell: das Gegenstück zu Arons Mietkart. */
const rennkart = einmal(() => {
  const kaestchen = (b: number, h: number, t: number, x: number, y: number, z: number, f: number) => gefaerbt(new THREE.BoxGeometry(b, h, t).translate(x, y, z), f, 0.92);
  const fluegel = [...Array(8).keys()].flatMap((i) => [0, 1].map((r) => kaestchen(0.145, 0.035, 0.15, (i - 3.5) * 0.145, 0.97 + r * 0.035, -1.02 + r * 0.15, (i + r) % 2 ? K.weiss : K.schwarz)));
  return buendeln([
    quader(0.9, 0.09, 1.9, 0, 0.17, 0, K.grau, 0.03),
    // Keilförmige Nase mit Startnummer
    quader(0.96, 0.1, 0.34, 0, 0.17, 1.12, K.gelb, 0.04), quader(0.7, 0.2, 0.66, 0, 0.29, 0.74, K.gruen, 0.08, 0.27), quader(0.16, 0.21, 0.67, 0, 0.297, 0.742, K.gelb, 0.05, 0.27),
    gefaerbt(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20).rotateX(0.27).translate(0, 0.412, 0.74), K.weiss, 1),
    gefaerbt(einsform(0.22, 0.02).rotateX(-Math.PI / 2 + 0.27).translate(-0.005, 0.424, 0.74), K.schwarz, 1),
    ...[-1, 1].flatMap((s) => [
      quader(0.28, 0.24, 0.92, s * 0.57, 0.27, -0.04, K.gruen, 0.1), quader(0.29, 0.06, 0.7, s * 0.57, 0.38, -0.04, K.gelb, 0.03),
      rohr(0.062, V(s * 0.2, 0.36, -0.95), V(s * 0.26, 0.5, -1.3), 0xb8bac6, 0.085),
      rohr(0.03, V(s * 0.36, 0.3, -0.9), V(s * 0.42, 0.95, -1.0), K.schwarz), quader(0.05, 0.26, 0.4, s * 0.6, 0.98, -0.95, K.gelb, 0.02),
    ]),
    ...fluegel,
    quader(0.72, 0.12, 0.55, 0, 0.27, -0.33, K.schwarz, 0.05), quader(0.72, 0.5, 0.13, 0, 0.5, -0.63, K.schwarz, 0.06, -0.24),
    quader(0.6, 0.28, 0.34, 0, 0.36, -0.86, 0x74727e, 0.05), quader(0.36, 0.09, 0.24, 0, 0.53, -0.86, 0xe0384a, 0.03),
    rohr(0.03, V(0, 0.3, 0.74), V(0, 0.64, 0.47), K.schwarz), gefaerbt(new THREE.TorusGeometry(0.17, 0.035, 8, 18).rotateX(-0.95).translate(0, 0.66, 0.46), K.schwarz),
  ]);
});
const vorn = einmal(() => kartachse(0.2, 0.6, K.gelb));
const hinten = einmal(() => kartachse(0.26, 0.62, K.gelb));
/** Stichflamme am Auspuff, Spitze nach hinten. */
const flamme = einmal(() => {
  const kegel = (r: number, l: number) => new THREE.ConeGeometry(r, l, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -l / 2);
  return buendeln([gefaerbt(kegel(0.13, 0.75), 0xff7a1c, 1), gefaerbt(kegel(0.08, 0.48), 0xfff0a0, 1)]);
});

const SITZ = { y: -0.14, z: 0.1 };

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
    kopf: farbfelder(bild('ritter', 'Knight_Head'), { '0,0': HAUT, '1,0': `#${HAAR.toString(16)}` }),
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': ANZUG.gruen, '3,2': '#f4f0e4' }),
    rumpf: anzugrumpf(), aermel: anzugaermel(), bein: anzugbein(), tabelle: tabelle(),
  };
  const stoffe = Object.fromEntries(Object.entries(texturen).map(([k, map]) => [k, toonStoff({ map })])) as Record<keyof typeof texturen, THREE.MeshToonMaterial>;
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
  };
  gesichtsteile(modelle).forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, ...g.schuhe, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.rumpf, stoffe.rumpf);
  for (const s of ['l', 'r'] as const) {
    haut(g.aermel[s], stoffe.aermel);
    haut(g.beine[s], stoffe.bein);
  }
  haut(g.gurt, farbig);
  haut(g.uhr, farbig);

  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)));
  ansetzen(skelett, 'chest', netz(kragen(0)));
  ansetzen(skelett, 'hips', netz(guertel(0)));

  const klemmbrett = new THREE.Group();
  klemmbrett.add(netz(brett(0)), netz(blatt, stoffe.tabelle));
  // Die Tabelle zeigt nach außen, damit man sie von oben sieht
  klemmbrett.children.forEach((k) => k.rotateY(Math.PI));
  const [buddel, siegerglas] = [netz(flasche(0)), netz(glas(SCHNAPS[0], 2.1))];
  siegerglas.position.set(0, -0.08, 0);
  modell.getObjectByName('handslotr')!.add(klemmbrett, buddel, siegerglas);

  const wagen = new THREE.Group();
  const [achse1, achse2] = [netz(vorn(0)), netz(hinten(0))];
  achse1.position.set(0, 0.2, 0.8);
  achse2.position.set(0, 0.26, -0.72);
  const feuer = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const flammen = [-1, 1].map((s) => {
    const f = netz(flamme(0), feuer);
    f.position.set(s * 0.265, 0.51, -1.31);
    f.rotation.x = 0.35;
    return f;
  });
  wagen.add(netz(rennkart(0)), achse1, achse2, ...flammen);
  modell.add(wagen);

  const zusatz = zusatzFuer(modell, skelett);
  const arme = (['l', 'r'] as const).map((s) => ({ s: s === 'l' ? 1 : -1, oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const brustdreh = zusatz('chest');
  const d = new THREE.Quaternion();
  const drehung = (x: number, y: number, z: number) => d.setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  let zeit = 0;
  let [traegt, lenkt, keule] = [0, 0, 0];
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: wagen, zeigen: (l) => l.faehrt && !l.gefallen },
      // Beim Vorhalten schnellt das Brett mit der Hand nach vorn, solange fehlt es hier
      { teil: klemmbrett, zeigen: (l, handlung, getroffen) => !l.faehrt && !l.traegt && !l.siegt && handlung !== 'ausschenken' && !(handlung === 'vorhalten' && getroffen) && handlung !== 'packen' && handlung !== 'werfen' },
      { teil: buddel, zeigen: (l, handlung) => handlung === 'ausschenken' && !l.gefallen },
      { teil: siegerglas, zeigen: (l) => l.siegt && !l.gefallen },
    ],
    bewegen: (dt, l, handlung) => {
      zeit += dt;
      const weich = 1 - Math.exp(-dt * 18);
      traegt += (Number(l.traegt && !l.gefallen) - traegt) * weich;
      lenkt += (Number(l.faehrt && !l.gefallen) - lenkt) * (l.faehrt ? 1 : weich);
      keule += (Number(!handlung && !l.laeuft && !l.betaeubt && !l.gefallen) - keule) * weich;
      klemmbrett.rotation.set(0.5 * keule, handlung === 'vorhalten' ? Math.PI : 0, 0.55 * keule);
      brustdreh.drehen(-0.16 * traegt, 0, 0);
      for (const a of arme) {
        // Beide Arme nach vorn, die Unterarme als Ablage
        if (traegt > 0.01) {
          a.oben.stellen(drehung(0, a.s * -1.12, a.s * -0.5), traegt);
          a.unten.stellen(drehung(0, a.s * -0.3, a.s * 0.55), traegt);
        } else if (lenkt > 0.01) {
          a.oben.stellen(drehung(0, a.s * -1.25, a.s * -0.85), lenkt);
          a.unten.stellen(drehung(0, a.s * -0.35, a.s * 0.62), lenkt);
        }
      }
      if (!wagen.visible) return;
      wagen.position.set(0, Math.sin(zeit * 40) * 0.008 - SITZ.y, -SITZ.z);
      const rollt = l.rast ? 16 : 0;
      achse1.rotation.x += (dt * rollt) / 0.2;
      achse2.rotation.x += (dt * rollt) / 0.26;
      flammen.forEach((f, i) => f.scale.setScalar(l.rast ? 1.15 + Math.sin(zeit * 21 + i * 2) * 0.18 : 0.45));
    },
  };
}

export const robin: Aussehen = {
  bauen,
  sitz: SITZ,
  animationen: { steht: 'Idle', faehrt: 'Sit_Chair_Idle', siegt: { beginn: 'Cheer', dann: 'Use_Item' } },
};
