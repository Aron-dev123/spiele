import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V } from './bauteile';
import { fussgewicht } from './beine';
import { type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper, Lage } from './index';
import { flagge, karohose } from './kev-stoffe';
import { type Profil, arm, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { shirt, shirtaermel } from './robin-stoffe';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, ansetzen, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f1bb9c';
const ROT = '#de8570';
const HAARTOENE = [0x54402f, 0x745840, 0x8b6c4d];
const BART = [0x38261b, 0x553a28, 0x6d4c34];

// ---------- Kopf ----------

/** Gerade Stirn, an den Seiten so kurz, dass die Haut durchscheint. */
const ansatz = haaransatz([[0, 36], [24, 35], [44, 30], [56, 18], [66, 2], [78, -4], [88, 8], [104, 9], [118, -8], [138, -28], [180, -34]]);

/** Oben ein kurzer, nach vorn gewuschelter Schopf, darunter sauber ausrasiert. Der Schopf ist ein eigenes Teil, er verschwindet unter der Decke. */
const haare = einmal((modelle: Modelle) => {
  const { schaedel } = kopfformen(modelle);
  const [dunkel, mittel, hell, haut] = [HAARTOENE[0], HAARTOENE[1], HAARTOENE[2], 0xcf9a7c].map((f) => new THREE.Color(f));
  /** Wie weit die Haare an dieser Stelle abstehen: Büschel, die von hinten nach vorn laufen und sich dabei schlängeln. */
  const welle = (seite: number, hoch: number) => {
    const [x, z] = [Math.sin(seite * RAD) * Math.cos(hoch * RAD), Math.cos(seite * RAD) * Math.cos(hoch * RAD)];
    const quer = x * 15 + 1.5 * Math.sin(z * 5.2 + x * 4) + z * 2.4;
    return Math.abs(Math.sin(quer)) ** 0.6 * (0.72 + 0.28 * Math.sin(z * 11 + Math.floor(quer / Math.PI) * 2.3));
  };
  const kurz = schale(schaedel, 104, 30, (u, v) => {
    const seite = u * 360;
    const rand = ansatz(seite);
    const hoch = rand + (90 - rand) * v;
    const rau = Math.sin(seite * 0.9 + hoch * 0.7) * Math.sin(hoch * 0.8 - seite * 0.33);
    // Je weiter oben, desto länger: unten nur Stoppeln
    const oben = THREE.MathUtils.smoothstep(hoch, 26, 48);
    const lang = THREE.MathUtils.smoothstep(hoch, -34, 30);
    const w = welle(seite, hoch);
    return {
      seite, hoch, dicke: (0.012 + 0.012 * lang + oben * (0.07 + 0.075 * w) + rau * 0.004) * THREE.MathUtils.smoothstep(v, 0, 0.05) - 0.004,
      farbe: haut.clone().lerp(dunkel, 0.42 + 0.5 * lang).lerp(mittel, oben * (0.2 + 0.95 * w)).lerp(hell, oben * Math.max(0, w - 0.75) * 1.6),
    };
  });
  const teile: THREE.BufferGeometry[] = [];
  let nr = 0;
  const wirr = (i: number, k: number) => Math.sin(i * 2.399 + k * 1.7);
  /** Eine Strähne geht erst nach vorn und stellt sich dann auf. `auf` ist der Anteil nach oben. */
  const bueschel = (seite: number, hoch: number, lang: number, dick: number, auf: number) => {
    nr++;
    const von = aufKopf(schaedel, seite, hoch, 0.05);
    const raus = aufKopf(schaedel, seite, hoch, 1).sub(aufKopf(schaedel, seite, hoch, 0));
    const kipp = V(0.22 + 0.34 * wirr(nr, 1), auf, 0.62 - 0.3 * auf + 0.16 * wirr(nr, 2)).multiplyScalar(lang);
    const mitte = von.clone().addScaledVector(raus, lang * 0.3).addScaledVector(kipp, 0.45).add(V(0, 0, lang * 0.12));
    teile.push(strang([von, mitte, von.clone().addScaledVector(raus, lang * (0.24 + 0.12 * wirr(nr, 5))).add(kipp)], dick * (1 + 0.16 * wirr(nr, 3)), HAARTOENE[1 + (nr * 7) % 2], [7, 6]));
  };
  // Vorn stehen die Spitzen über die Stirn hinaus, oben schauen nur einzelne heraus
  for (let i = 0; i < 17; i++) bueschel(-64 + i * 8, 42 + wirr(i, 4) * 2.5 - Math.abs(i - 8) * 0.6, 0.24 + 0.05 * wirr(i, 5) - Math.abs(i - 8) * 0.008, 0.064, 0.86);
  for (let i = 0; i < 11; i++) bueschel(-70 + i * 14, 56 + wirr(i, 6) * 4, 0.26 + 0.05 * wirr(i, 7), 0.066, 0.62);
  for (let i = 0; i < 9; i++) bueschel(i * 40 + 12 * wirr(i, 8), 71 + wirr(i, 1) * 5, 0.22 + 0.04 * wirr(i, 9), 0.06, 0.42);
  return { kurz: kurz.translate(0, -1.241, 0), schopf: buendeln(teile).translate(0, -1.241, 0) };
});

/** `lage` schiebt die Braue hoch, `schraeg` kippt sie: Innen tief sieht wütend aus. */
const braue = (gesicht: Kopfform, s: number, lage = 0, schraeg = 0): THREE.BufferGeometry => {
  const farbe = new THREE.Color(0x412b1d);
  return schale(gesicht, 16, 5, (u, v) => {
    const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
    return { seite: s * (8.5 + u * 27), hoch: 9 + lage + schraeg * (u - 0.5) + 2 * Math.sin(u * 2.4) - u * u * 1.6 - (0.5 - v) * (6.6 - u * 2), dicke: 0.042 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: farbe.clone().multiplyScalar(0.92 + 0.3 * v) };
  });
};
const gesichtsfest = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [nase(gesicht, HAUT, ROT, { breit: 1.06, lang: 1.04, rot: 0.55 }), ohr(schaedel, 1, HAUT, '#e2937c'), ohr(schaedel, -1, HAUT, '#e2937c')];
  // Bartstoppeln: kaum dicker als die Haut, nur ein Schatten
  const [haut, stoppel] = [HAUT, '#6f5547'].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 76, 24, (u, v) => {
    const seite = (u - 0.5) * 170;
    const s = Math.abs(seite);
    const oben = s < 20 ? -34 : -34 + THREE.MathUtils.smoothstep(s, 20, 80) * 32;
    const unten = -66 + Math.max(0, s - 40) * 0.7;
    const hoch = oben + (unten - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 8, v * 4, (1 - v) * 5));
    const punkt = Math.sin(seite * 5.3 + hoch * 1.9) * Math.sin(hoch * 4.7 - seite * 1.5) * 0.16;
    return { seite, hoch, dicke: 0.0105 * Math.min(1, saum * 2) - 0.0065, farbe: haut.clone().lerp(stoppel, Math.max(0, (0.44 + punkt) * saum)) };
  }));
  // Der Schnauzer: dicht, dunkel, breiter als der Mund, die Enden ein Stück heruntergezogen
  const [bart, hell] = [BART[0], BART[2]].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 44, 12, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const oben = -13.8 - THREE.MathUtils.smoothstep(a, 0.3, 1) * 13;
    const unten = -25.6 - THREE.MathUtils.smoothstep(a, 0.55, 1) * 10.5;
    const rund = Math.min(1, (1 - a) * 4.5) * Math.min(1, v * 4, (1 - v) * 4);
    const haar = Math.sin(s * 44 + v * 5 * Math.sign(s));
    return { seite: s * 29.5, hoch: oben + (unten - oben) * v, dicke: (0.068 + haar * 0.007 - 0.026 * a) * Math.sqrt(Math.max(0, rund)) - 0.003, farbe: bart.clone().lerp(hell, 0.3 + haar * 0.3 - v * 0.15) };
  }));
  for (let i = 0; i < 12; i++) {
    for (const s of [-1, 1]) {
      const [a, w] = [i / 11, Math.sin(i * 2.9 + s)];
      const [seite, hoch] = [1.5 + a * 21, -15.6 - a ** 2 * 6];
      teile.push(strang([0, 0.5, 1].map((t) => aufKopf(gesicht, s * (seite + t * (4 + a * 4)), hoch - t * (8 + a * 5.5 + w), 0.062 - a * 0.012 - t * 0.012 + Math.sin(t * Math.PI) * 0.014)), 0.016, BART[i % 3], [4, 4]));
    }
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

const brauen = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const paar = (lage: number, schraeg: number) => buendeln([braue(gesicht, 1, lage, schraeg), braue(gesicht, -1, lage, schraeg)]).translate(0, -1.241, 0);
  return { ruhig: paar(2.6, -2), boese: paar(-3.2, 12) };
});
/** Die Augen als eigenes Netz, damit sie hinter geschlossenen Lidern verschwinden. */
const gesichtsnetze = einmal((modelle: Modelle) => {
  const [vorn, hinten] = gesichtsteile(modelle);
  return { fest: [dreieckeBehalten(vorn, (feld) => feld === '0,0'), hinten], augen: dreieckeBehalten(vorn, (feld) => feld !== '0,0' && feld !== '1,0') };
});
/** Augenlider: auf halb acht, wie fast immer, oder ganz zu. */
const lider = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const [haut, strich] = ['#e9ae8f', '#4a2c1e'].map((f) => new THREE.Color(f));
  const lid = (s: number, bis: number) => {
    const [oben, mitte] = [5, -7];
    return [
      schale(gesicht, 16, 10, (u, v) => {
        const x = (u - 0.5) * 2;
        const bogen = Math.sqrt(Math.max(0, 1 - x * x * 0.92));
        const hoch = THREE.MathUtils.lerp(mitte + (oben - mitte) * bogen, bis - (bis < mitte ? 2.6 * bogen : 0), v);
        const saum = Math.min(1, (1 - Math.abs(x)) * 6, v * 5);
        return { seite: s * 27 + x * 11.5, hoch, dicke: 0.032 * Math.sqrt(Math.max(0, saum)) - 0.003, farbe: haut };
      }),
      gitter(16, 2, (u, v) => {
        const x = (u - 0.5) * 2;
        const bogen = Math.sqrt(Math.max(0, 1 - x * x * 0.92));
        return { ort: aufKopf(gesicht, s * 27 + x * 11.8, bis - (bis < mitte ? 2.6 * bogen : 0) + (v - 0.5) * 3 * (1 - x * x * 0.6), 0.036), farbe: strich };
      }),
    ];
  };
  const paar = (bis: number) => buendeln([...lid(1, bis), ...lid(-1, bis)]).translate(0, -1.241, 0);
  return { halb: paar(-1.6), zu: paar(-11.5) };
});
/** Ein kleines zufriedenes Lächeln oder, beim Schnarchen, ein weit offener Mund. */
const muender = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const [lippe, dunkel, zunge, zahn] = [0xc67763, 0x5b2226, 0xe07a76, 0xfffaf0].map((f) => new THREE.Color(f));
  const zu = gitter(20, 3, (u, v) => {
    const s = (u - 0.5) * 2;
    return { ort: aufKopf(gesicht, s * 13.5, -30.4 + s * s * 3 - v * (4.4 - s * s * 3.8), v === 0 || v === 1 ? 0.012 : 0.024), farbe: v < 0.3 ? dunkel : lippe };
  });
  const auf = gitter(24, 10, (u, v) => {
    const w = u * Math.PI * 2;
    const r = v;
    const [x, y] = [Math.cos(w) * r, Math.sin(w) * r];
    const farbe = r > 0.86 ? lippe : y > 0.55 ? zahn : ((x / 0.62) ** 2 + ((y + 0.62) / 0.46) ** 2) < 1 ? zunge : dunkel;
    return { ort: aufKopf(gesicht, x * 11.5, -34.5 + y * 10.5, r > 0.86 ? 0.045 : 0.034), farbe };
  });
  return { zu: zu.translate(0, -1.241, 0), auf: auf.translate(0, -1.241, 0) };
});
/** Blase an der Nase. Ihr Ansatz liegt im Ursprung, damit sie von dort aus wächst. */
const blase = einmal(() => new THREE.SphereGeometry(0.15, 18, 14).translate(0, -0.07, 0.13));

// ---------- Körper ----------

/** Kräftig und breit, das Shirt sitzt locker. */
const LEIB: Profil = [
  [1.27, 0.13, 0.125], [1.215, 0.22, 0.18], [1.16, 0.33, 0.235], [1.09, 0.395, 0.285], [0.99, 0.418, 0.322], [0.88, 0.414, 0.336], [0.75, 0.408, 0.34], [0.62, 0.404, 0.336], [0.5, 0.402, 0.33],
];
const umfang = umfangVon(LEIB);
const WEISS = new THREE.Color(1, 1, 1);
const faerben = (g: THREE.BufferGeometry, farbe: string): THREE.BufferGeometry => {
  const c = new THREE.Color(farbe);
  const f = g.getAttribute('color');
  for (let i = 0; i < f.count; i++) f.setXYZ(i, c.r, c.g, c.b);
  return g;
};
/** Ärmel bis kurz vor den Ellbogen. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => rundum(26, 12, (u, v) => {
  const x = 0.12 + 0.31 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = armdicke(x) * 1.08 + 0.022 * Math.min(1, v * 6) + 0.034 * v + 0.007 * Math.sin(w * 5 + v * 6) * v;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: WEISS };
});
const aermelloch = (s: 1 | -1): THREE.BufferGeometry => gitter(26, 1, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.43) * 1.08 + 0.055, 0.06, v);
  return { ort: V(s * (0.428 - v * 0.02), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0x8f8b98) };
});

const KARO = 2.6;
const karoUv = (g: THREE.BufferGeometry, quer: number, hoch: number): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.round(uv.getX(i) * quer * KARO * 100) / 100, uv.getY(i) * hoch * KARO);
  return g;
};
/** Weite Schlafanzughose mit weichem Saum, der auf den Hausschuhen aufliegt. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.6, 0.14, 0.84], [0.55, 0.176, 0.92], [0.48, 0.184, 1], [0.4, 0.178, 1], [0.32, 0.17, 0.97], [0.24, 0.166, 1], [0.17, 0.163, 1], [0.12, 0.17, 0.92], [0.095, 0.166, 0.72], [0.12, 0.12, 0.4]];
  return karoUv(rundum(30, 27, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const stelle = v * (profil.length - 1);
    const i = Math.min(profil.length - 2, Math.floor(stelle));
    const t = stelle - i;
    const [y, r, hell] = [0, 1, 2].map((k) => profil[i][k] + (profil[i + 1][k] - profil[i][k]) * t);
    const innen = Math.max(0, -s * Math.sin(w)) * 0.036 * THREE.MathUtils.smoothstep(y, 0.2, 0.5);
    const falte = 0.007 * Math.sin(w * 5 + y * 26);
    return { ort: V(s * 0.18 + Math.sin(w) * (r + falte - innen), y, Math.cos(w) * (r + falte) + 0.01), farbe: new THREE.Color(1, 1, 1).multiplyScalar(hell * (0.92 + 0.08 * Math.cos(w))) };
  }), 0.77, 0.5);
};
const bund = () => karoUv(rundum(44, 12, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.62 - 0.26 * v;
  const rund = Math.sqrt(Math.max(0, 1 - (Math.max(0, 0.5 - y) / 0.142) ** 2));
  return { ort: V(Math.sin(w) * 0.375 * rund, y, Math.cos(w) * 0.305 * rund), farbe: new THREE.Color(1, 1, 1).multiplyScalar(1 - 0.18 * v) };
}), 1.54, 0.26);
/** Hausschuh aus rotem Filz mit hellem Fellrand, hinten offen. */
const hausschuh = (s: 1 | -1): THREE.BufferGeometry => {
  const x = s * 0.18;
  const fell = Array.from({ length: 15 }, (_, i) => {
    const w = (i / 15) * Math.PI * 2;
    return gefaerbt(new THREE.SphereGeometry(0.034 + (i % 3) * 0.005, 8, 6).translate(x + Math.sin(w) * 0.098, 0.128 - 0.035 * Math.cos(w) - 0.02, 0.055 + Math.cos(w) * 0.088), i % 2 ? 0xfff8ea : 0xf0e4d0, 0.86);
  });
  return buendeln([
    gefaerbt(new THREE.SphereGeometry(1, 22, 10).scale(0.128, 0.034, 0.235).translate(x, 0.036, 0.075), 0x6a4636, 0.8),
    gefaerbt(new THREE.SphereGeometry(1, 22, 14).scale(0.124, 0.118, 0.17).translate(x, 0.05, 0.142), 0xb8434a, 0.72),
    // Weiße Socke
    gefaerbt(new THREE.SphereGeometry(1, 16, 12).scale(0.09, 0.1, 0.12).translate(x, 0.085, -0.02), 0xf6f3ec, 0.8),
    ...fell,
  ]);
};
/** Knoten vor dem Hals, der den Umhang hält. */
const knoten = einmal(() => {
  const z = umfang(1.18)[1] + 0.045;
  const zipfel = (s: number, farbe: number) => strang([V(s * 0.02, 1.185, z), V(s * 0.09, 1.13, z + 0.035), V(s * 0.12, 1.03, z + 0.06)], 0.042, farbe, [8, 6]);
  return buendeln([gefaerbt(new THREE.SphereGeometry(0.058, 12, 10).scale(1.15, 0.9, 0.9).translate(0, 1.19, z), 0xc8283a, 0.75), zipfel(1, 0x2b3f86), zipfel(-1, 0xf6efe6)]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  return {
    shirt: haut(rumpfForm(LEIB)(0, 0), rumpfgewicht),
    aermel: seiten.map(([s, n]) => haut(aermel(s), armgewicht(n))),
    hose: [haut(bund(), rumpfgewicht), ...seiten.map(([s, n]) => haut(hosenbein(s), beingewicht(n)))],
    farbig: [
      haut(knoten(0), () => [['chest', 1]]),
      ...seiten.flatMap(([s, n]) => [haut(faerben(arm(s, 0.3, 0.8, 0.008), HAUT), armgewicht(n)), haut(aermelloch(s), armgewicht(n)), haut(hausschuh(s), fussgewicht(n))]),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Umhang ----------

const [QUER, HOCH] = [18, 14];
/** Stützstellen von oben (0) nach unten (1): Winkel bis zum Rand, Halbmesser zur Seite und nach hinten, Höhe. */
type Bahn = readonly (readonly [v: number, winkel: number, breit: number, tief: number, hoch: number])[];
/** Hängt von den Schultern, hinter den Armen vorbei. */
const HAENGT: Bahn = [[0, 158, 0.2, 0.19, 1.275], [0.1, 108, 0.36, 0.29, 1.262], [0.18, 80, 0.46, 0.355, 1.19], [0.26, 67, 0.51, 0.39, 1.08], [0.62, 57, 0.62, 0.45, 0.63], [1, 53, 0.76, 0.54, 0.14]];
/** Über den Kopf gezogen: Nur das Gesicht schaut heraus, vor der Brust hält er ihn zu. */
const HAUBE: Bahn = [
  [0, 180, 0.02, 0.02, 2.55], [0.1, 180, 0.35, 0.36, 2.48], [0.2, 160, 0.6, 0.62, 2.28], [0.3, 136, 0.72, 0.74, 1.98], [0.4, 131, 0.73, 0.74, 1.66], [0.5, 138, 0.65, 0.65, 1.41],
  [0.58, 166, 0.56, 0.52, 1.22], [0.72, 172, 0.64, 0.56, 0.88], [1, 170, 0.7, 0.62, 0.24],
];
const anBahn = (b: Bahn, v: number): number[] => {
  let i = 1;
  while (i < b.length - 1 && v > b[i][0]) i++;
  const t = (v - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
  return [1, 2, 3, 4].map((k) => b[i - 1][k] + (b[i][k] - b[i - 1][k]) * t);
};

/** Wie der Umhang gerade fällt. Alle Werte von 0 bis 1, `zeit` in Sekunden. */
interface Fall {
  zeit: number;
  /** Fahrtwind: Der Umhang steht nach hinten ab. */
  wind: number;
  haube: number;
  /** Ausgebreitet unter ihm, wenn er auf dem Rücken liegt. */
  laken: number;
}

/**
 * Der Umhang ist ein dünnes, geschlossenes Tuch mit Vorder- und Rückseite, damit er einen Umriss bekommt.
 * Er bewegt sich bei jeder Figur anders, deshalb hat jede ihre eigene Form.
 */
function umhangForm() {
  const n = (QUER + 1) * (HOCH + 1);
  const g = new THREE.BufferGeometry();
  const ort = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3);
  const uv = new Float32Array(n * 2 * 2);
  const ix: number[] = [];
  for (let j = 0; j <= HOCH; j++) {
    for (let i = 0; i <= QUER; i++) {
      const a = j * (QUER + 1) + i;
      for (const k of [a, a + n]) uv.set([i / QUER, j / HOCH], k * 2);
      if (i < QUER && j < HOCH) {
        const [b, c, d] = [a + 1, a + QUER + 1, a + QUER + 2];
        ix.push(a, d, b, a, c, d, a + n, b + n, d + n, a + n, d + n, c + n);
      }
    }
  }
  // Rundherum zunähen
  const rand = [
    ...Array.from({ length: QUER }, (_, i) => i), ...Array.from({ length: HOCH }, (_, j) => j * (QUER + 1) + QUER),
    ...Array.from({ length: QUER }, (_, i) => n - 1 - i), ...Array.from({ length: HOCH }, (_, j) => (HOCH - j) * (QUER + 1)),
  ];
  rand.forEach((a, i) => {
    const b = rand[(i + 1) % rand.length];
    ix.push(a, b, b + n, a, b + n, a + n);
  });
  g.setAttribute('position', ort);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(ix);
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  const stellen = (f: Fall): void => {
    for (let j = 0; j <= HOCH; j++) {
      const v = j / HOCH;
      const [h, k] = [anBahn(HAENGT, v), anBahn(HAUBE, v)];
      for (let i = 0; i <= QUER; i++) {
        const s = 1 - (i / QUER) * 2;
        const w = s * h[0] * RAD;
        const welle = Math.cos(s * 10.5 + Math.sin(f.zeit * 1.3) * 0.3);
        p.set(Math.sin(w) * h[1], h[3], -Math.cos(w) * h[2] - 0.034 * v * welle);
        // Im Laufen hebt er sich und flattert, im Stehen atmet er nur
        const tief = Math.max(0, 1.2 - p.y);
        const schwung = f.wind * (0.55 + 0.5 * v + 0.12 * Math.sin(f.zeit * 11 - v * 5 + s * 1.4)) + 0.025 * Math.sin(f.zeit * 1.9 - v * 2);
        p.y += tief * (1 - Math.cos(schwung));
        p.z -= tief * Math.sin(schwung) - 0.05 * f.wind * v * Math.sin(f.zeit * 14 + s * 5 - v * 4);
        if (f.laken > 0.001) p.lerp(q.set(s * (0.5 + 0.36 * v) + 0.03 * Math.sin(v * 9), 1.42 - v * 1.45, -0.36 - (1.05 - 1.42 + v * 1.45) * -0.2 + 0.018 * Math.sin(s * 7 + v * 8)), f.laken);
        if (f.haube > 0.001) {
          const kw = s * k[0] * RAD;
          const bauch = 1 + 0.03 * v * Math.sin(s * 14 + f.zeit * 2);
          p.lerp(q.set(Math.sin(kw) * k[1] * bauch, k[3], -Math.cos(kw) * k[2] * bauch), f.haube);
        }
        ort.setXYZ(j * (QUER + 1) + i, p.x, p.y, p.z);
      }
    }
    // Die Innenseite liegt eine Stoffdicke weiter innen
    ort.array.copyWithin(n * 3, 0, n * 3);
    g.computeVertexNormals();
    const normale = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) ort.setXYZ(i + n, ort.getX(i) - normale.getX(i) * 0.02, ort.getY(i) - normale.getY(i) * 0.02, ort.getZ(i) - normale.getZ(i) * 0.02);
    g.computeVertexNormals();
    ort.needsUpdate = true;
    // Der Umriss nimmt dieselben Normalen
    g.setAttribute('aGlatt', normale);
    normale.needsUpdate = true;
  };
  stellen({ zeit: 0, wind: 0, haube: 0, laken: 0 });
  return { form: g, stellen };
}

// ---------- Kissen ----------

/** Kopfkissen mit blauen Streifen und Paspel, die Hand hält eine schmale Seite. */
const kissen = einmal(() => {
  const [breit, lang, dick] = [0.27, 0.4, 0.15];
  const [hell, streifen] = [new THREE.Color(0xfffdf6), new THREE.Color(0x7ea6dc)];
  const punkt = (x: number, y: number, seite: number) => {
    const bauch = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4)));
    // Die Ecken stehen ab, dazwischen zieht sich der Stoff ein
    const ein = (a: number) => 1 - 0.1 * (1 - a * a);
    return V(x * breit * ein(y), lang + y * lang * ein(x), seite * dick * bauch);
  };
  const flaeche = (seite: 1 | -1) => gitter(24, 14, (u, v) => {
    const [x, y] = [(u - 0.5) * 2 * seite, (0.5 - v) * 2];
    return { ort: punkt(x, y, seite), farbe: (Math.floor(u * 23.99) % 4 < 1 ? streifen : hell).clone().multiplyScalar(0.94 + 0.06 * y) };
  });
  const rand = Array.from({ length: 40 }, (_, i) => {
    const w = (i / 40) * 4;
    const [k, t] = [Math.floor(w), (w % 1) * 2 - 1];
    const [x, y] = [[t, 1], [1, -t], [-t, -1], [-1, t]][k];
    return punkt(x, y, 0);
  });
  return buendeln([flaeche(1), flaeche(-1), gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rand, true, 'catmullrom', 0.1), 80, 0.016, 5, true), 0x4d78bd, 0.9)]).translate(0, -0.03, 0);
});

// ---------- Haltungen ----------

const RUHIG: Haltung = {
  rechts: [[0, -0.2, -1], [0, -0.75, 0.15]], links: [[0, -0.15, -1.05], [0, -0.45, 0.1]], schlaeger: [2.2, 0, 0.1], brust: [0.03, 0, 0], kopf: [0.05, 0, 0.05],
};
const LAUFEN: Haltung = { ...RUHIG, rechts: [[0, -0.25, -0.98], [0, -1.05, 0.2]], links: [[0, -0.2, -0.98], [0, -1.05, 0.2]], schlaeger: [1.9, 0, 0.15], kopf: [0, 0, 0] };
/** Bei der Bauchlandung: alle viere von sich. */
const FLACH: Haltung = { rechts: [[0, 0.1, 0.45], [0, -0.1, 0.2]], links: [[0, 0.1, 0.45], [0, -0.1, 0.2]], schlaeger: [-0.5, 0, 0.6], brust: [-0.12, 0, 0], kopf: [-0.55, 0, 0] };
/** Schläft im Stehen: Kopf im Nacken, Arme baumeln. */
const NICKT: Haltung = { rechts: [[0, 0, -1.22], [0, -0.12, 0.02]], links: [[0, 0, -1.22], [0, -0.12, 0.02]], schlaeger: [2.7, 0, 0.1], brust: [-0.14, 0, 0], kopf: [-0.34, 0, 0.12] };
/** Beide Hände halten die Decke vor der Brust zu. */
const ZUGEDECKT: Haltung = { rechts: [[0, -1, -0.78], [0, -1.75, 0.5]], links: [[0, -1, -0.78], [0, -1.75, 0.5]], schlaeger: [2.9, 0, 0], brust: [0.12, 0, 0], kopf: [0.06, 0, 0] };
/** Auf dem Rücken: ein Arm neben dem Kopf, eine Hand auf dem Bauch. */
const SCHLAEFT: Haltung = { rechts: [[0, 0.1, 0.5], [0, -0.9, 0.9]], links: [[0, -0.75, -0.82], [0, -1.45, -0.15]], schlaeger: [0, 0, 0], brust: [0.02, 0, 0], kopf: [-0.06, 0, 0.14] };
/** Aufgeschreckt: Fäuste hoch, Kopf vor. Das Kissen zeigt nach außen, sonst steckt es im Kopf. */
const GRANTIG: Haltung = { rechts: [[0, 0, 0.42], [0, -0.15, 0.62]], links: [[0, -0.2, 0.42], [0, -0.45, 0.8]], schlaeger: [-0.15, 0, 0.75], brust: [-0.1, 0, 0], kopf: [0.18, 0, 0] };
const JUBELN: Haltung = { ...GRANTIG, kopf: [-0.12, 0, 0.08] };
const ABLAUF: Record<string, Ablauf> = {
  // Weit ausgeholt von der Seite
  kissenhieb: [
    [0, RUHIG], [0.5, { ...RUHIG, rechts: [[0, 0.65, -0.2], [0, -0.35, 0.25]], links: [[0, -0.9, -0.4], [0, -0.6, 0.2]], schlaeger: [-0.1, -1, 1.1], brust: [0, -0.7, 0], kopf: [0, 0.55, 0] }],
    [1, { ...RUHIG, rechts: [[0, -1.05, -0.1], [0, -0.25, 0.05]], links: [[0, -0.3, -0.6], [0, -0.8, 0.2]], schlaeger: [1.35, 0.35, 0], brust: [0.1, 0.4, 0], kopf: [0.05, -0.3, 0] }],
    [1.6, { ...RUHIG, rechts: [[0, -1.8, 0.05], [0, -0.9, 0.2]], links: [[0, 0.2, -0.7], [0, -0.8, 0.2]], schlaeger: [1.3, 1.6, 0], brust: [0.1, 0.72, 0], kopf: [0.05, -0.55, 0] }], [2.8, RUHIG],
  ],
  // Von oben mit beiden Händen
  kissenwucht: [
    [0, RUHIG], [0.55, { ...RUHIG, rechts: [[0, -0.95, 1.1], [0, -0.75, 0.35]], links: [[0, -0.95, 1.1], [0, -0.75, 0.35]], schlaeger: [-1.1, 0, 0], brust: [-0.24, 0, 0], kopf: [-0.2, 0, 0] }],
    [1, { ...RUHIG, rechts: [[0, -1.4, 0.02], [0, -0.2, 0]], links: [[0, -1.4, 0.02], [0, -0.2, 0]], schlaeger: [1.5, 0, 0], brust: [0.26, 0, 0], kopf: [-0.1, 0, 0] }],
    [1.6, { ...RUHIG, rechts: [[0, -1.35, -0.5], [0, -0.2, 0]], links: [[0, -1.35, -0.5], [0, -0.2, 0]], schlaeger: [2.2, 0, 0], brust: [0.4, 0, 0], kopf: [-0.2, 0, 0] }], [2.8, RUHIG],
  ],
};
const MITTE = V(0, 1.05, 0);
/** So hoch liegt die Körpermitte auf dem Bauch und auf dem Rücken. Beim Schlafen liegt der Kopf auf dem Kissen höher als die Füße. */
const [BAUCH, RUECKEN, SCHRAEG] = [0.4, 0.47, 0.24];
/** Sekunden, die er nach der Bauchlandung liegen bleibt und nach dem Aufwachen die Fäuste oben hat. */
const [LIEGEN, WUETEND] = [0.28, 0.9];
/** Steht er so viele Sekunden nur herum, nickt er kurz ein und wacht nach der zweiten Zeit wieder auf. */
const [EINNICKEN, NICKRUNDE] = [6, 9.5];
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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAUT, '7,1': '#2c437c' }),
    shirt: shirt(HAUT), aermel: shirtaermel(), hose: karohose(), flagge: flagge(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), shirt: toonStoff({ map: texturen.shirt }), aermel: toonStoff({ map: texturen.aermel, beidseitig: true }),
    hose: toonStoff({ map: texturen.hose, farbig: true, beidseitig: true }), flagge: toonStoff({ map: texturen.flagge }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
    return n;
  };
  const gesicht = gesichtsnetze(modelle);
  gesicht.fest.forEach((f) => haut(f, stoffe.kopf));
  const offen = haut(gesicht.augen, stoffe.kopf);
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.shirt, stoffe.shirt);
  g.aermel.forEach((f) => haut(f, stoffe.aermel));
  g.hose.forEach((f) => haut(f, stoffe.hose));
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '', stoff: THREE.Material = farbig) => {
    const n = new THREE.Mesh(f, stoff);
    n.name = name;
    return n;
  };
  const tuch = umhangForm();
  ansetzen(skelett, 'chest', netz(tuch.form, 'Umhang', stoffe.flagge));

  const [augen, mund] = [lider(modelle), muender(modelle)];
  const [halb, zu, mundZu, mundAuf, ruhig, boese] = [
    netz(augen.halb, 'Augen halb offen'), netz(augen.zu, 'Augen zu'), netz(mund.zu), netz(mund.auf, 'Mund offen'), netz(brauen(modelle).ruhig), netz(brauen(modelle).boese, 'Böse Brauen'),
  ];
  const schopf = netz(haare(modelle).schopf, 'Schopf');
  const seifenblase = netz(blase(0), 'Schlafblase', new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55, depthWrite: false }));
  const nasenloch = aufKopf(kopfformen(modelle).gesicht, 6, -16, 0.1);
  seifenblase.position.set(nasenloch.x, nasenloch.y - 1.241, nasenloch.z);
  seifenblase.rotation.y = 0.5;
  modell.getObjectByName('head')!.add(netz(gesichtsfest(modelle)), netz(haare(modelle).kurz), schopf, halb, zu, mundZu, mundAuf, ruhig, boese, seifenblase);

  const inHand = netz(kissen(0), 'Kissen');
  modell.getObjectByName('handslotr')!.add(inHand);
  // Beim Schlafen liegt dasselbe Kissen quer unter dem Kopf
  const unterKopf = netz(kissen(0), 'Kissen unter dem Kopf');
  unterKopf.rotation.set(SCHRAEG * 0.6, 0, Math.PI / 2);
  unterKopf.position.set(0.88, 1.72, -0.5);
  unterKopf.scale.set(2.3, 2.25, 1.3);
  modell.add(unterKopf);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const beine = [1, -1].map((s) => BEINE.map((k) => ({ s, k, z: zusatz(`${k}${s > 0 ? 'l' : 'r'}`) }))).flat();
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = RUHIG;
  let zeit = 0;
  /** Wie flach er auf dem Bauch oder auf dem Rücken liegt, wie weit die Decke über dem Kopf ist, wie stark der Umhang weht. */
  const wert = { bauch: 0, ruecken: 0, haube: 0, wind: 0 };
  const stark = { arme: 1, wach: 1 };
  let liegt = 0;
  let grantig = 0;
  let steht = 0;
  let zuletzt: string | null = null;
  const [EULER, HILF, versatz] = [new THREE.Euler(), new THREE.Quaternion(), V(0, 0, 0)];

  const schlaeft = (l: Lage) => !l.gefallen && l.springt && l.sprungtaste === 'r' && l.sprungzeit < 0.94;
  const nickt = (l: Lage, handlung: string | null) => !l.gefallen && (l.schnarcht || handlung === 'schnarchen' || handlung === 'tiefschlaf' || steht % NICKRUNDE > EINNICKEN);
  const augenZu = (l: Lage, handlung: string | null) => l.gefallen || schlaeft(l) || nickt(l, handlung);
  const wuetet = (l: Lage) => !l.gefallen && (grantig > 0 || (l.springt && l.sprungtaste === 'r' && !schlaeft(l)));
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen), formen: [tuch.form],
    wechselteile: [
      { teil: zu, zeigen: augenZu }, { teil: offen, zeigen: (l, h) => !augenZu(l, h) }, { teil: halb, zeigen: (l, h) => !augenZu(l, h) && !wuetet(l) },
      { teil: mundAuf, zeigen: (l, h) => schlaeft(l) || nickt(l, h) || wuetet(l) }, { teil: mundZu, zeigen: (l, h) => !(schlaeft(l) || nickt(l, h) || wuetet(l)) },
      { teil: boese, zeigen: wuetet }, { teil: ruhig, zeigen: (l) => !wuetet(l) },
      { teil: schopf, zeigen: () => wert.haube < 0.45 }, { teil: seifenblase, zeigen: (l, h) => schlaeft(l) || nickt(l, h) },
      { teil: inHand, zeigen: (l) => !l.gefallen && !schlaeft(l) }, { teil: unterKopf, zeigen: schlaeft },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      steht = l.laeuft || handlung || l.springt || l.betaeubt || l.getragen || l.fliegt !== null || l.gefallen || l.siegt || l.zugedeckt || l.verwirrt ? 0 : steht + dt;
      const platscht = !l.gefallen && l.springt && l.sprungtaste === 'q';
      const imSchlaf = schlaeft(l);
      if (zuletzt === 'q' && !platscht) liegt = LIEGEN;
      if (l.springt && l.sprungtaste === 'r' && !imSchlaf) grantig = WUETEND;
      zuletzt = platscht ? 'q' : null;
      liegt = l.gefallen || l.betaeubt ? 0 : Math.max(0, liegt - dt);
      grantig = l.gefallen ? 0 : Math.max(0, grantig - dt);

      // ---------- Der ganze Körper ----------
      wert.bauch = platscht ? THREE.MathUtils.smoothstep(l.sprungzeit, 0.05, 0.62) : weich(wert.bauch, liegt > 0 ? 1 : 0, l.laeuft ? 20 : 12);
      wert.ruecken = weich(wert.ruecken, imSchlaf ? 1 : 0, imSchlaf ? 9 : 26);
      const [vor, zurueck] = [wert.bauch * (Math.PI / 2 - 0.06), wert.ruecken * (Math.PI / 2 - SCHRAEG)];
      HILF.setFromEuler(EULER.set(vor - zurueck, wert.ruecken * 0.42, 0, 'YXZ'));
      const hoehe = 1.05 + (BAUCH - 1.05) * wert.bauch * (platscht ? THREE.MathUtils.smoothstep(l.sprungzeit, 0.3, 1) : 1) + (RUECKEN - 1.05) * wert.ruecken;
      versatz.copy(MITTE).applyQuaternion(HILF).negate();
      versatz.y += hoehe;
      modell.quaternion.copy(HILF);
      modell.position.add(versatz);

      // ---------- Arme, Beine, Kopf ----------
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const eingenickt = nickt(l, handlung);
      const jubelt = !l.gefallen && (l.siegt || handlung === 'jubel');
      const ziel = imSchlaf ? SCHLAEFT : platscht || liegt > 0 ? FLACH : ablauf ? haltungBei(ablauf, fortschritt) : wuetet(l) ? GRANTIG : eingenickt ? NICKT
        : jubelt ? JUBELN : l.zugedeckt ? ZUGEDECKT : l.laeuft ? LAUFEN : RUHIG;
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (ablauf ? 60 : platscht || wuetet(l) ? 30 : 12)));
      const frei = imSchlaf || platscht || liegt > 0 || !!ablauf || eingenickt || wuetet(l) || jubelt || (!handlung && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 16);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      const arme = stark.arme * stark.wach;
      const ruht = imSchlaf || platscht || liegt > 0;
      const lauf = ruht ? 0 : l.laeuft ? Math.sin(zeit * 10) : Math.sin(zeit * 1.9) * 0.08;
      /** Atemzug beim Schnarchen, im Takt der Wellen. */
      const atem = imSchlaf ? Math.sin(l.sprungzeit * 3 * ((Math.PI * 2) / 0.9)) : eingenickt ? Math.sin(zeit * 15) : 0;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      armR.oben.stellen(armdrehung(-1, [ro[0], ro[1] + lauf * 0.32, ro[2]]), arme);
      armR.unten.stellen(armdrehung(-1, ru), arme);
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf * 0.4, lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, lu), arme);
      brust.drehen((jetzt.brust[0] - atem * 0.055) * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      genick.drehen((jetzt.kopf[0] - atem * 0.05) * stark.wach, jetzt.kopf[1] * stark.wach, (jetzt.kopf[2] + (l.laeuft || ruht ? 0 : Math.sin(zeit * 0.8) * 0.03)) * stark.wach);
      const streck = Math.max(wert.bauch, wert.ruecken) * stark.wach;
      if (streck > 0.01) {
        for (const { s, k, z } of beine) {
          // Auf dem Bauch: Beine lang und gespreizt. Auf dem Rücken: ein Knie angewinkelt
          const knie = wert.ruecken > 0.05 && s < 0 ? 0.55 : 0.06;
          const x = wert.ruecken > 0.05 ? (k === 'upperleg' ? -knie : k === 'lowerleg' ? knie * 0.9 : 0.2) : k === 'foot' ? 0.6 : 0.05;
          z.stellen(HILF.setFromEuler(EULER.set(x, 0, k === 'upperleg' ? s * 0.22 : s * 0.22)), streck);
        }
      }
      if (inHand.visible) ausrichten(modell, inHand, [jetzt.schlaeger[0] + lauf * 0.12, jetzt.schlaeger[1], jetzt.schlaeger[2]], stark.wach);
      if (seifenblase.visible) seifenblase.scale.setScalar(0.55 + 0.45 * atem);

      wert.haube = weich(wert.haube, l.zugedeckt && !l.gefallen && !imSchlaf ? 1 : 0, 17);
      wert.wind = weich(wert.wind, l.gefallen || imSchlaf ? 0 : platscht ? 1.15 * (1 - THREE.MathUtils.smoothstep(l.sprungzeit, 0.6, 1)) : l.laeuft ? 0.62 : ablauf ? 0.3 : 0, 9);
      tuch.stellen({ zeit, wind: wert.wind, haube: wert.haube, laken: l.gefallen ? 0 : wert.ruecken });
    },
  };
}

export const kev: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
