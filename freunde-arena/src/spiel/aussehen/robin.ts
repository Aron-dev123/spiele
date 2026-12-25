import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { POKALGRIFF, requisit, requisitenstoff } from '../kampf/requisiten';
import type { Modelle } from '../modelle';
import { drachen } from './adi-stoffe';
import { V, kartachse, quader, rohr } from './bauteile';
import { RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, straehne } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper } from './index';
import { type Profil, arm, armgewicht, beingewicht, rumpfForm, rumpfgewicht, zusatzFuer } from './koerper';
import { cap, gesichtsteile, haaransatz, kopfformen } from './kopf';
import { pokalschrift, shirt, shirtaermel } from './robin-stoffe';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAAR = 0x5f422f;
const HAUT = '#f2bd9a';
const HAND = '#f7cdb0';
const JEANS = 0xa3c4e8;
const SILBER = 0xd9dee8;
const SCHWARZ = 0x2b2c33;
const GOLD = 0xf2bb3a;

// ---------- Kopf ----------

/** Unterkante der Cap: vorn hoch auf der Stirn, damit man das Gesicht sieht. */
const kante = (seite: number): number => 19 + 11 * Math.cos(seite * RAD);
/** Koteletten vor dem Ohr, Bogen ums Ohr, im Nacken kurz. */
const ansatz = haaransatz([[0, 34], [46, 34], [57, 21], [67, -3], [79, -7], [86, 12], [104, 14], [116, -3], [135, -23], [180, -29]]);

const einsform = (g: number, dick: number): THREE.BufferGeometry => {
  const s = new THREE.Shape([[-26, 22], [2, 50], [20, 50], [20, -32], [36, -32], [36, -50], [-22, -50], [-22, -32], [-4, -32], [-4, 20], [-26, 4]].map(([x, y]) => new THREE.Vector2((x * g) / 100, (y * g) / 100)));
  return new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false });
};
/** Kleine Zielflagge am Stiel, liegt in der Ebene und zeigt nach vorn. */
const zielflagge = (): THREE.BufferGeometry[] => {
  const teile = [gefaerbt(new THREE.BoxGeometry(0.02, 0.27, 0.02).translate(0, 0.02, 0.012), GOLD, 1)];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) teile.push(gefaerbt(new THREE.BoxGeometry(0.05, 0.05, 0.02).translate(0.037 + c * 0.05, 0.125 - r * 0.05 - c * 0.008, 0.012), (r + c) % 2 ? 0x55565f : 0xffffff, 1));
  }
  return teile;
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile: THREE.BufferGeometry[] = [];
  const [dunkel, haut] = [HAAR, 0xe0a684].map((f) => new THREE.Color(f));

  const { teile: kappe, kuppel } = cap(schaedel, kante, SCHWARZ, 2.3, 0.4);
  teile.push(...kappe);
  /** Legt einen flachen Aufdruck auf die gewölbte Vorderseite. */
  const aufbuegeln = (g: THREE.BufferGeometry, seite: number, hoch: number) => {
    const ort = (x: number, y: number) => kuppel(seite + (x / 0.6) / RAD, hoch + y / 0.42);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const o = ort(x, y);
      const raus = ort(x + 0.02, y).sub(o).cross(ort(x, y + 0.02).sub(o)).normalize();
      o.addScaledVector(raus, z + 0.004);
      p.setXYZ(i, o.x, o.y, o.z);
    }
    g.computeVertexNormals();
    teile.push(g);
  };
  aufbuegeln(gefaerbt(einsform(0.3, 0.028), GOLD, 1).scale(1.3, 1.13, 1).translate(0, 0.006, 0), -9, 0.43);
  aufbuegeln(gefaerbt(einsform(0.3, 0.042), 0xffffff, 1), -9, 0.43);
  for (const f of zielflagge()) aufbuegeln(f, 11, 0.36);

  // Unter der Cap: kurz an den Seiten
  teile.push(schale(schaedel, 72, 8, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (Math.max(unten + 2, kante(seite) + 7) - unten) * v;
    const saum = Math.min(1, v * 4);
    return { seite, hoch, dicke: 0.03 * saum - 0.006 * (1 - saum), farbe: dunkel.clone().multiplyScalar(0.86 + 0.1 * Math.cos(seite * 0.4)).lerp(haut, 0.2 * (1 - Math.min(1, v * 2))) };
  }));
  // Verwuschelte Spitzen schauen heraus, im Nacken etwas länger
  for (const [seite, hoch, raus, runter, dick] of [
    [56, 22, 0.05, -0.1, 0.05], [70, 19, 0.07, -0.09, 0.052], [98, 16, 0.08, -0.06, 0.055], [118, 8, 0.07, -0.11, 0.055], [134, 3, 0.05, -0.13, 0.055], [150, 0, 0.06, -0.15, 0.058], [167, -1, 0.05, -0.16, 0.06],
  ]) {
    for (const s of [-1, 1]) {
      const von = aufKopf(schaedel, s * seite, hoch, -0.02);
      const aussen = V(s * Math.sin(seite * RAD), 0, Math.cos(seite * RAD) - 0.35);
      teile.push(straehne(von, von.clone().addScaledVector(aussen, raus).add(V(0, runter, 0)), dick, s > 0 ? 0x68492f : 0x5f422f, aussen.clone().multiplyScalar(0.04)));
    }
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

/** Zwei Nummern zu groß: Das Shirt fällt gerade von den Schultern bis über die Hüfte. */
const OVERSIZE: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.215], [1.09, 0.365, 0.268], [0.99, 0.385, 0.3], [0.88, 0.38, 0.305], [0.75, 0.385, 0.312], [0.62, 0.395, 0.325], [0.52, 0.4, 0.332], [0.46, 0.392, 0.325],
];

/** Weites Hosenbein aus heller Jeans, das sich über dem Schuh staucht. Außen läuft eine Naht. */
const jeansbein = (s: 1 | -1) => {
  // Höhe, Halbmesser, Helligkeit
  const profil: [number, number, number][] = [
    [0.6, 0.12, 0.8], [0.55, 0.158, 0.84], [0.5, 0.166, 0.9], [0.44, 0.168, 0.96], [0.39, 0.17, 1.02], [0.35, 0.172, 1.1], [0.31, 0.174, 1.12], [0.27, 0.172, 1.04], [0.235, 0.178, 1.06], [0.21, 0.17, 0.9],
    [0.185, 0.184, 1.1], [0.155, 0.176, 0.92], [0.13, 0.19, 1.12], [0.095, 0.19, 1.06], [0.075, 0.18, 0.9], [0.09, 0.14, 0.55],
  ];
  return rundum(30, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const falten = Math.sin(w * 3 + y * 46) * 0.006 * (y < 0.25 ? 1.4 : 0.7);
    const naht = Math.exp(-(((w - (s * Math.PI) / 2) / 0.11) ** 2));
    // Innen flacher, sonst scheuern die Beine aneinander
    const innen = Math.max(0, -s * Math.sin(w)) * 0.03;
    return {
      ort: V(s * 0.18 + Math.sin(w) * (r + falten - innen), y, Math.cos(w) * (r + falten) + 0.012),
      farbe: new THREE.Color(JEANS).multiplyScalar(hell * (1 - 0.26 * naht)),
    };
  });
};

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
    shirt: haut(rumpfForm(OVERSIZE)(0, 0.01), rumpfgewicht),
    // Die Ärmel reichen bis zum Ellbogen und stehen ab
    aermel: { l: haut(arm(1, 0.14, 0.57, 0.1), armgewicht('l')), r: haut(arm(-1, 0.14, 0.57, 0.1), armgewicht('r')) },
    arme: { l: haut(arm(1, 0.3, 0.8), armgewicht('l')), r: haut(arm(-1, 0.3, 0.8), armgewicht('r')) },
    jeans: { l: haut(jeansbein(1), beingewicht('l')), r: haut(jeansbein(-1), beingewicht('r')) },
    uhr: haut(uhr(0), ({ x }) => [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    schuhe: ['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Halbmesser des Bierglases: unten schmal, zum Rand hin weit, ganz oben wieder etwas enger. */
const GLAS: [number, number][] = [[0, 0.098], [0.1, 0.104], [0.3, 0.124], [0.44, 0.138], [0.52, 0.136], [0.58, 0.13]];
const glasradius = (y: number): number => {
  let i = 1;
  while (i < GLAS.length - 1 && y > GLAS[i][0]) i++;
  const [[a, r], [b, q]] = [GLAS[i - 1], GLAS[i]];
  return r + (q - r) * THREE.MathUtils.clamp((y - a) / (b - a), 0, 1);
};
/** So weit unter der Mitte liegt der Boden, die Hand greift ungefähr mittig zu. */
const GRIFF = 0.24;
/** Glasboden, Goldrand und ein blaues Etikett mit goldener 1 auf beiden Seiten. */
/** Eigene Kopie, der Umriss rechnet Werte in die Form hinein. */
const zettelform = einmal(() => requisit('tabelle').clone());
const glasfest = einmal(() => {
  const etikett = [0, Math.PI].flatMap((dreh) => {
    const band = (weit: number, hoch: number, ab: number, farbe: number) => gitter(8, 3, (u, v) => {
      const y = 0.3 + (v - 0.5) * hoch;
      const w = dreh + (u - 0.5) * weit;
      return { ort: V(Math.sin(w) * (glasradius(y) + ab), y, Math.cos(w) * (glasradius(y) + ab)), farbe: new THREE.Color(farbe) };
    });
    return [band(1.5, 0.21, 0.008, GOLD), band(1.36, 0.185, 0.011, 0x2338b0), gefaerbt(einsform(0.14, 0.012).translate(-0.007, 0.3, glasradius(0.3) + 0.004).rotateY(dreh), 0xffd35a, 1)];
  });
  return buendeln([
    gefaerbt(new THREE.CylinderGeometry(0.1, 0.096, 0.035, 18).translate(0, 0.017, 0), 0xdcebf2, 0.85),
    gefaerbt(new THREE.TorusGeometry(0.13, 0.0095, 6, 24).rotateX(Math.PI / 2).translate(0, 0.58, 0), GOLD, 0.85), ...etikett,
  ]).translate(0, -GRIFF, 0);
});
const glaswand = einmal(() => new THREE.LatheGeometry(GLAS.map(([y, r]) => new THREE.Vector2(r + 0.002, y)), 20).translate(0, -GRIFF, 0));
/** Bier mit Schaumkrone, von fast leer bis randvoll. */
const FUELLUNGEN = [0.14, 0.27, 0.4, 0.52];
const bier = einmal(() => FUELLUNGEN.map((hoch, nr) => {
  const punkte = [...Array(7).keys()].map((i) => {
    const y = 0.035 + ((hoch - 0.035) * i) / 6;
    return new THREE.Vector2(glasradius(y) - 0.008, y);
  });
  const oben = glasradius(hoch) - 0.004;
  const voll = nr === FUELLUNGEN.length - 1;
  // Der Schaum bekommt keinen Umriss, sonst sieht er aus wie Popcorn
  const schaum = [gefaerbt(new THREE.CylinderGeometry(oben + 0.002, oben, 0.06, 18).translate(0, hoch + 0.02, 0), 0xfffaf0, 0.92)];
  // Randvoll quillt der Schaum über
  if (voll) for (let i = 0; i < 7; i++) schaum.push(gefaerbt(new THREE.SphereGeometry(i ? 0.056 : 0.078, 9, 7).scale(1, 0.72, 1).translate(i ? Math.cos(i * 1.047) * 0.078 : 0, 0.6 + (i % 2) * 0.008, i ? Math.sin(i * 1.047) * 0.078 : 0), 0xffffff, 0.9));
  return [gefaerbt(new THREE.LatheGeometry(punkte, 18), 0xf08c08, 0.82).translate(0, -GRIFF, 0), buendeln(schaum).translate(0, -GRIFF, 0)] as const;
}));

const glasstoff = einmal(() => new THREE.MeshBasicMaterial({ color: 0xdff2fb, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
/** Ein volles Glas zum Hinstellen, der Boden liegt auf null. Unter dem dritten Hütchen steht so eines. */
export function bierglas(): THREE.Object3D {
  const glas = new THREE.Group();
  glas.name = 'Bier unterm Hütchen';
  glas.add(...[glasfest(0), ...bier(0)[FUELLUNGEN.length - 1]].map((f) => new THREE.Mesh(f, requisitenstoff)), new THREE.Mesh(glaswand(0), glasstoff(0)));
  for (const n of glas.children) n.position.y = GRIFF;
  return new THREE.Group().add(glas);
}

/** Eigene Kopie wie bei der Tabelle, dazu der Schriftzug auf dem blauen Band rund um den Kelch. */
const pokalform = einmal(() => requisit('pokal').clone());
const schriftform = einmal(() => new THREE.CylinderGeometry(0.2085, 0.1995, 0.1, 24, 1, true, -1.35, 2.7).translate(0, 0.505 - POKALGRIFF, 0));

/** Linker Arm mit dem Pokal. Rechts hält er weiter sein Glas, `schlaeger` ist hier die Lage des Pokals. */
const TRAGEN: Haltung = {
  rechts: [[-0.38, 0, -1.02], [0, -1.3, 0]], links: [[-0.2, -0.1, -1], [0, -1.35, 0.15]], schlaeger: [0.08, 0.1, -0.12], brust: [0, 0, 0], kopf: [0, 0, 0],
};
const HOCH: Haltung = { ...TRAGEN, links: [[0, -0.1, 0.62], [0, -0.05, 0.35]], schlaeger: [0, 0, 0] };
/** Holt über der Schulter aus und schleudert ihn nach vorn. */
const WURF: Ablauf = [
  [0, TRAGEN],
  [0.55, { ...TRAGEN, links: [[0, 0.5, 0.55], [0, -0.7, 1.1]], schlaeger: [-0.9, 0, 0.3], brust: [-0.18, 0.5, 0] }],
  [1, { ...TRAGEN, links: [[0, -1, 0.35], [0, -0.1, 0.1]], schlaeger: [0.9, 0, 0], brust: [0.16, -0.4, 0] }],
  [1.5, { ...TRAGEN, links: [[0, -1.6, -0.55], [0, -0.4, 0]], schlaeger: [1.4, 0, 0], brust: [0.3, -0.55, 0] }],
  [2.6, TRAGEN],
];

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
/** Mit diesen Bewegungen schlägt er mit dem Glas zu. */
const SCHLAEGE: ReadonlySet<string> = new Set(['krug', 'schlag']);
/** Dafür braucht er die linke Hand. */
const LINKS: ReadonlySet<string> = new Set(['huetchenspiel', 'vorhalten']);
/** Sekunden nach dem letzten Schlag, bis wieder jemand nachgeschenkt hat. */
const NACHSCHENKEN = 2.6;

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#8fb2d8', '3,2': '#f4f0e4' }),
    shirt: shirt(HAUT), aermel: shirtaermel(), arm: drachen(HAUT, false), schrift: pokalschrift(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), arm: toonStoff({ map: texturen.arm }),
    shirt: toonStoff({ map: texturen.shirt, beidseitig: true }), aermel: toonStoff({ map: texturen.aermel, beidseitig: true }),
    schrift: toonStoff({ map: texturen.schrift }),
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
  haut(g.shirt, stoffe.shirt);
  for (const s of ['l', 'r'] as const) {
    haut(g.aermel[s], stoffe.aermel);
    haut(g.arme[s], stoffe.arm);
    haut(g.jeans[s], farbig);
  }
  haut(g.uhr, farbig);

  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)));

  const [rechts, links] = [modell.getObjectByName('handslotr')!, modell.getObjectByName('handslotl')!];
  const krug = new THREE.Group();
  krug.name = 'Bierglas';
  const inhalt = bier(0).map(([fluessig, schaum]) => netz(fluessig).add(netz(schaum, requisitenstoff)));
  const wand = netz(glaswand(0), glasstoff(0));
  krug.add(netz(glasfest(0)), wand, ...inhalt);
  rechts.add(krug);
  const [pokal, zettel] = [new THREE.Group(), netz(zettelform(0))];
  pokal.name = 'Pokal';
  pokal.add(netz(pokalform(0)), netz(schriftform(0), stoffe.schrift));
  pokal.scale.setScalar(1.15);
  zettel.position.y = 0.3;
  links.add(pokal, zettel);

  const wagen = new THREE.Group();
  wagen.name = 'Kart';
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
  const [hand, rumpf] = [new THREE.Quaternion(), new THREE.Quaternion()];
  let zeit = 0;
  let [lenkt, haelt, stemmt] = [0, 1, 1];
  let jetzt = TRAGEN;
  let [voll, seit, schlug] = [1, 99, false];
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: wagen, zeigen: (l) => l.faehrt && !l.gefallen },
      // Im Kart braucht er beide Hände
      { teil: krug, zeigen: (l) => !l.faehrt },
      // Nach dem Wurf ist die linke Hand leer, bis er den Pokal wiederhat
      { teil: pokal, zeigen: (l, handlung, getroffen) => !l.faehrt && (handlung === 'pokalwurf' ? !getroffen : l.qBereit && !(handlung && LINKS.has(handlung))) },
      // Beim Vorhalten fliegt die Tabelle los, danach fehlt sie hier
      { teil: zettel, zeigen: (l, handlung, getroffen) => handlung === 'vorhalten' && !getroffen && !l.gefallen },
      ...inhalt.map((teil, i) => ({ teil, zeigen: () => i === Math.round(voll * (FUELLUNGEN.length - 1)) })),
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      // Bei jedem Schlag schwappt etwas heraus, danach wird nachgeschenkt
      const schlaegt = !!handlung && SCHLAEGE.has(handlung);
      if (schlaegt && !schlug) voll = Math.max(0, voll - 0.2);
      schlug = schlaegt;
      seit = schlaegt ? 0 : seit + dt;
      if (seit > NACHSCHENKEN) voll = Math.min(1, voll + dt * 2.5);

      const weich = 1 - Math.exp(-dt * 18);
      lenkt += (Number(l.faehrt && !l.gefallen) - lenkt) * (l.faehrt ? 1 : weich);
      const wirft = handlung === 'pokalwurf';
      const ruhig = (!handlung || wirft) && !l.gefallen && !l.betaeubt && !l.faehrt && !l.siegt && !l.getragen && l.fliegt === null;
      haelt += (Number(ruhig) - haelt) * (1 - Math.exp(-dt * (ruhig ? 9 : 26)));
      const links = (wirft || pokal.visible) && !l.gefallen && !l.betaeubt && !l.getragen && l.fliegt === null;
      stemmt += (Number(links) - stemmt) * (1 - Math.exp(-dt * (links ? 14 : 20)));
      jetzt = mischen(jetzt, wirft ? haltungBei(WURF, fortschritt) : l.siegt ? HOCH : TRAGEN, 1 - Math.exp(-dt * (wirft ? 60 : 9)));
      brustdreh.drehen(jetzt.brust[0] * stemmt, jetzt.brust[1] * stemmt, 0);
      for (const a of arme) {
        if (lenkt > 0.01) {
          a.oben.stellen(drehung(0, a.s * -1.25, a.s * -0.85), lenkt);
          a.unten.stellen(drehung(0, a.s * -0.35, a.s * 0.62), lenkt);
        } else if (a.s < 0 && haelt > 0.01) {
          // Rechts trägt er das Glas vor sich her, auch beim Laufen
          a.oben.stellen(drehung(-0.38 + Math.sin(zeit * (l.laeuft ? 15 : 2)) * 0.05, 0, a.s * -1.02), haelt);
          a.unten.stellen(drehung(0, a.s * -1.3, 0), haelt);
        }
      }
      if (stemmt > 0.01 && lenkt < 0.01) {
        const [oben, unten] = jetzt.links;
        const wippt = wirft || l.siegt ? 0 : Math.sin(zeit * (l.laeuft ? 15 : 2) + 1.2) * 0.04;
        arme[0].oben.stellen(armdrehung(1, [oben[0] + wippt, oben[1], oben[2]]), stemmt);
        arme[0].unten.stellen(armdrehung(1, unten), stemmt);
        if (pokal.visible) ausrichten(modell, pokal, jetzt.schlaeger, stemmt);
      }
      if (krug.visible) {
        // Solange er nicht zuschlägt, bleibt das Glas senkrecht. Verschüttet wird nichts
        rechts.getWorldQuaternion(hand).invert();
        modell.getWorldQuaternion(rumpf);
        krug.quaternion.identity().slerp(hand.multiply(rumpf), haelt);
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
