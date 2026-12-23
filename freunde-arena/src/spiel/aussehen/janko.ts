import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { V, quader } from './bauteile';
import { KOPFMITTE, type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale } from './form';
import type { Aussehen, Koerper, Lage } from './index';
import { karoshirt, strick } from './janko-stoffe';
import { type Profil, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#eebb95';
const HAND = '#f4c8a6';
const DUNKEL = 0x2a211d;
const HOSE = 0x3b3f4d;
const GOLD = 0xf0b93a;

// ---------- Kopf ----------

/** Rund um Stirn und Ohren sauber ausrasiert, im Nacken kurz. */
const ansatz = haaransatz([[0, 36], [36, 34], [52, 25], [63, 6], [72, -6], [80, -9], [87, 11], [104, 13], [116, -4], [136, -24], [180, -30]]);
/** Bis hierher reichen die silbernen Locken herunter. */
const lockengrenze = haaransatz([[0, 37], [40, 36], [70, 31], [110, 27], [180, 20]]);

/**
 * Eine Locke liegt wie eine Schnecke auf dem Kopf: außen am Haaransatz, zur Mitte hin angehoben.
 * Helle und dunkle Streifen entlang der Locke sehen aus wie einzelne Strähnen.
 */
const locke = (von: THREE.Vector3, hoch: THREE.Vector3, quer: THREE.Vector3, gross: number, dick: number, farbe: number, dreh: number): THREE.BufferGeometry => {
  const seitlich = hoch.clone().cross(quer);
  const [N, R] = [15, 6];
  const bogen = new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const w = dreh + t * Math.PI * 2 * 1.4;
    const r = gross * (1 - 0.74 * t);
    return von.clone().addScaledVector(quer, Math.cos(w) * r).addScaledVector(seitlich, Math.sin(w) * r).addScaledVector(hoch, -0.02 + gross * 0.85 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5));
  }));
  const g = new THREE.TubeGeometry(bogen, N, dick, R);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  const [hell, tief, c] = [new THREE.Color(farbe), new THREE.Color(0x6f7383), new THREE.Color()];
  const farben = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (R + 1)) / N;
    const m = bogen.getPointAt(t);
    v.fromBufferAttribute(p, i).sub(m).multiplyScalar(0.62 + 0.38 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) - 0.5 * THREE.MathUtils.smoothstep(t, 0.7, 1)).add(m);
    p.setXYZ(i, v.x, v.y, v.z);
    c.copy(tief).lerp(hell, 0.3 + 0.7 * THREE.MathUtils.smoothstep(t, 0, 0.4)).multiplyScalar(i % (R + 1) % 2 ? 0.88 : 1.02).toArray(farben, i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(farben, 3));
  return g;
};

const SILBERTOENE = [0xdfe1ea, 0xc2c6d3, 0xf0f1f6, 0xa9aebe, 0xd3d6e1];
const haare = (schaedel: Kopfform): THREE.BufferGeometry[] => {
  const [seiten, haut, silber, wurzel] = [DUNKEL, 0xc98f6c, 0xb9bdca, 0x767a88].map((f) => new THREE.Color(f));
  const teile = [
    // Kurze dunkle Seiten, zum Rand hin ausrasiert
    schale(schaedel, 56, 8, (u, v) => {
      const seite = u * 360;
      const unten = ansatz(seite);
      const hoch = unten + (Math.max(unten + 3, lockengrenze(seite) + 12) - unten) * v;
      const saum = THREE.MathUtils.smoothstep(v, 0, 0.3);
      const rau = 0.005 * Math.sin(seite * 1.3 + hoch) * Math.sin(hoch * 1.1);
      return { seite, hoch, dicke: (0.036 + rau) * saum - 0.006 * (1 - saum), farbe: seiten.clone().multiplyScalar(0.9 + rau * 24).lerp(haut, 0.45 * (1 - saum)) };
    }),
    // Darunter eine geschlossene silberne Schicht, damit zwischen den Locken keine Lücke bleibt
    schale(schaedel, 44, 8, (u, v) => {
      const seite = u * 360;
      const unten = lockengrenze(seite);
      const hoch = unten + (90 - unten) * v;
      const saum = THREE.MathUtils.smoothstep(v, 0, 0.12);
      const welle = Math.sin(seite * 0.21 + hoch * 0.3) * Math.sin(hoch * 0.24);
      return { seite, hoch, dicke: (0.085 + welle * 0.018) * saum + 0.012, farbe: silber.clone().lerp(wurzel, 0.35 - welle * 0.35 + 0.4 * (1 - saum)) };
    }),
  ];
  const setze = (seite: number, hoch: number, gross: number, dick: number, nr: number, dreh: number, kipp = 0) => {
    const von = aufKopf(schaedel, seite, hoch, 0.07);
    const quer = V(Math.cos(seite * RAD), 0, -Math.sin(seite * RAD));
    // Jede Locke kippt ein wenig in eine andere Richtung
    const raus = von.clone().sub(KOPFMITTE).normalize().applyAxisAngle(quer, kipp).applyAxisAngle(V(0, 1, 0), Math.sin(nr * 4.1) * 0.35);
    teile.push(locke(von, raus, quer.sub(raus.clone().multiplyScalar(quer.dot(raus))).normalize(), gross, dick, SILBERTOENE[nr % SILBERTOENE.length], dreh));
  };
  // Gleichmäßig über den Oberkopf verteilt wie die Kerne einer Sonnenblume
  const N = 42;
  for (let i = 0; i < N; i++) {
    const seite = (i * 137.508) % 360;
    const grenze = lockengrenze(seite) + 5;
    const hoch = 90 - Math.sqrt((i + 0.5) / N) * (90 - grenze);
    // Zum Rand hin kleiner, sonst sieht er aus wie ein Pilz
    const mitte = THREE.MathUtils.smoothstep(hoch, grenze, grenze + 26);
    setze(seite, hoch, 0.086 + 0.036 * mitte + ((i * 7) % 5) * 0.005, 0.041 + 0.009 * mitte, i, i * 2.1, Math.sin(i * 2.7) * 0.4);
  }
  // Vorn fallen ein paar größere in die Stirn
  [[-36, 38, 2.4], [-23, 36, 0.4], [-8, 39, 1.6], [6, 36, 3.4], [20, 39, 0.9], [34, 37, 2.8]].forEach(([seite, hoch, dreh], i) => setze(seite, hoch, 0.098 + (i % 2) * 0.012, 0.045, i * 2 + 1, dreh, 0.45));
  return teile;
};

const NASE_UNTEN = -14;
/** Entfernung der Haut, wo das Grundmodell seine eigene kleine Nase hat. Die würde sonst unter seiner hervorschauen. */
const glatt = (seite: number, hoch: number, weit: number): number => {
  const t = (1 - THREE.MathUtils.smoothstep(Math.abs(seite), 14, 24)) * THREE.MathUtils.smoothstep(hoch, -28, -23) * (1 - THREE.MathUtils.smoothstep(hoch, 6, 12));
  return weit + (Math.min(weit, 0.466) - weit) * t;
};
const glattesGesicht = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  return (seite: number, hoch: number) => glatt(seite, hoch, gesicht(seite, hoch));
});
/** Seine Nase: langer Rücken mit kleinem Höcker, runde Spitze, breite Flügel. Links ein goldener Ring. */
const nase = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const gesicht = glattesGesicht(modelle);
  const [haut, spitze] = [HAUT, '#dd8f76'].map((f) => new THREE.Color(f));
  const [oben, unten] = [aufKopf(gesicht, 0, 8), aufKopf(gesicht, 0, NASE_UNTEN)];
  // Weg von oben nach unten: Stelle, Vorsprung, halbe Breite
  const verlauf: [number, number, number][] = [[0, 0.004, 0.036], [0.14, 0.05, 0.042], [0.34, 0.106, 0.05], [0.5, 0.13, 0.057], [0.62, 0.153, 0.068], [0.72, 0.168, 0.076], [0.8, 0.17, 0.079], [0.86, 0.161, 0.078], [0.91, 0.143, 0.075], [0.95, 0.114, 0.071], [0.98, 0.074, 0.066], [1, 0, 0.06]];
  const lies = (t: number) => {
    let i = 1;
    while (i < verlauf.length - 1 && t > verlauf[i][0]) i++;
    const [a, b] = [verlauf[i - 1], verlauf[i]];
    const s = THREE.MathUtils.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    return [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
  };
  const form = gitter(22, 24, (u, v) => {
    // Unten enger gestaffelt, dort knickt die Form am stärksten
    const s = 1 - (1 - v) ** 1.35;
    const zone = Math.exp(-(((s - 0.77) / 0.15) ** 4));
    // Die Spalten folgen der Breite und liegen am Rand dichter, sonst wird er zackig
    const x = Math.sin((u - 0.5) * Math.PI) * Math.max(lies(s)[1] * 1.02, 0.105 * zone);
    // Die Flügel enden etwas höher als die Spitze
    const [vor, breit] = lies(Math.min(1, s * (1 + 15 * x * x)));
    const grund = V(0, 0, 0).lerpVectors(oben, unten, s);
    const ruecken = vor * Math.max(0, 1 - (x / breit) ** 2) ** 0.54;
    const fluegel = 0.098 * Math.exp(-(((Math.abs(x) - 0.066) / 0.026) ** 4)) * zone;
    // Rücken und Nasenflügel gehen weich ineinander über
    const hoch = (ruecken ** 3 + fluegel ** 3) ** (1 / 3);
    return { ort: V(x, grund.y, grund.z - 0.02 - 0.9 * x * x + hoch), farbe: haut.clone().lerp(spitze, 0.5 * Math.exp(-(((s - 0.86) / 0.2) ** 2)) * Math.min(1, hoch * 7)) };
  });
  const ring = gefaerbt(new THREE.TorusGeometry(0.029, 0.0085, 8, 18).rotateY(0.6).translate(0.096, unten.y + 0.024, unten.z + 0.055), GOLD, 0.85);
  return buendeln([form, ring]).translate(-oben.x, -(oben.y + unten.y) / 2, -unten.z);
});
/** Ort der Nase am Kopf. Sie ist ein eigenes Netz, weil sie beim Schnuppern größer wird. */
const nasenort = einmal((modelle: Modelle) => {
  const gesicht = glattesGesicht(modelle);
  const [oben, unten] = [aufKopf(gesicht, 0, 8), aufKopf(gesicht, 0, NASE_UNTEN)];
  return V(0, (oben.y + unten.y) / 2 - 1.241, unten.z);
});

/** Gesicht ohne die Brauen des Grundmodells, er bekommt eigene. Das linke Auge ist ein eigenes Teil, damit er es zukneifen kann. */
const gesicht = einmal((modelle: Modelle) => {
  const linkesAuge = (feld: string, m: THREE.Vector3) => feld === '2,0' && m.x > 0;
  const [vorn, hinten] = gesichtsteile(modelle);
  // Eigene Kopie, die Form des Grundmodells teilen sich alle
  const ort = vorn.getAttribute('position').clone();
  const normale = vorn.getAttribute('normal').clone();
  vorn.setAttribute('position', ort).setAttribute('normal', normale);
  for (let i = 0; i < ort.count; i++) {
    const v = V(ort.getX(i), ort.getY(i), ort.getZ(i)).sub(KOPFMITTE);
    const weit = v.length();
    const neu = glatt(Math.atan2(v.x, v.z) / RAD, Math.asin(v.y / weit) / RAD, weit);
    if (weit - neu < 1e-4) continue;
    v.normalize();
    normale.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(neu).add(KOPFMITTE);
    ort.setXYZ(i, v.x, v.y, v.z);
  }
  return { fest: [dreieckeBehalten(vorn, (feld, m) => feld !== '1,0' && !linkesAuge(feld, m)), hinten], auge: dreieckeBehalten(vorn, linkesAuge) };
});

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { schaedel } = kopfformen(modelle);
  const gesicht = glattesGesicht(modelle);
  const teile = haare(schaedel);
  const haut = new THREE.Color(HAUT);

  // Dichte dunkle Brauen mit Bogen
  const braue = new THREE.Color(0x33261f);
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 5, (u, v) => {
      const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
      const hoch = 13.4 + 3.4 * Math.sin(u * 2.7) - u * u * 5.6 + (0.5 - v) * -(5.6 - u * 2.6);
      return { seite: s * (7.6 + u * 31), hoch, dicke: 0.04 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.94 + 0.2 * v) };
    }));
  }

  // Vollbart: zu den Koteletten hin kurz, am Kinn lang und dicht
  const bart = new THREE.Color(DUNKEL);
  teile.push(schale(gesicht, 60, 22, (u, v) => {
    const seite = (u - 0.5) * 166;
    const s = Math.abs(seite);
    const oben = s < 24 ? -14.8 - s * 0.1 : s < 50 ? -17.2 - THREE.MathUtils.smoothstep(s, 24, 48) * 9 : -26.2 + THREE.MathUtils.smoothstep(s, 50, 82) * 28;
    const unten = -66 + Math.max(0, s - 44) * 0.62;
    const hoch = oben + (unten - oben) * v;
    const mund = 1 - ((seite / 19) ** 2 + ((hoch + 28.2 - (seite / 19) ** 2 * 4) / 5.2) ** 2);
    // Zum Mund hin taucht der Bart weich unter die Haut
    const lippen = THREE.MathUtils.smoothstep(mund, -0.12, 0.2);
    const fleck = Math.exp(-(((s - 10) / 5.5) ** 2) - ((hoch + 37) / 2.8) ** 2);
    const saum = Math.min(1, (u < 0.5 ? u : 1 - u) * 14, v * 7, (1 - v) * 6);
    const kinn = Math.exp(-((seite / 50) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 30, 50);
    const strich = Math.sin(seite * 0.8 + Math.sin(hoch * 0.3) * 1.4) * 0.5 + Math.sin(seite * 1.9 + hoch * 0.4) * 0.3;
    const duenn = 1 - 0.55 * THREE.MathUtils.smoothstep(s, 50, 80);
    return {
      seite, hoch, dicke: (0.034 + 0.074 * kinn + 0.006 * strich) * duenn * Math.max(0, saum) * (1 - 0.6 * fleck) * (1 - lippen) - 0.003 - 0.012 * lippen,
      farbe: bart.clone().multiplyScalar(0.94 + strich * 0.2 - v * 0.1).lerp(haut, 0.34 * (1 - duenn) + 0.22 * fleck + 0.5 * lippen + (v < 0.5 ? 0.3 * (1 - Math.min(1, saum * 1.6)) : 0)),
    };
  }));
  // Geschlossener Mund mit zufriedenem Lächeln
  const [lippe, spalt] = [0xc9705f, 0x7c352f].map((f) => new THREE.Color(f));
  teile.push(gitter(20, 8, (u, v) => {
    const s = (u - 0.5) * 2;
    const [oben, unten] = [-25.2 + s * s * 4.4 + 0.7 * Math.exp(-((s / 0.14) ** 2)) * -1, -31.6 + s * s * 9.6];
    const wulst = Math.sin(v * Math.PI * 2 + Math.PI) ** 2 * 0.012;
    const linieMitte = Math.abs(v - 0.46) < 0.08;
    return { ort: aufKopf(gesicht, s * 15.5, oben + (unten - oben) * v, linieMitte ? 0.008 : 0.01 + wulst), farbe: linieMitte ? spalt : lippe };
  }));
  // Kleine goldene Ringe im Ohr
  for (const s of [-1, 1]) {
    const ohr = aufKopf(schaedel, s * 82, -21, 0.05);
    teile.push(gefaerbt(new THREE.TorusGeometry(0.029, 0.009, 6, 14).rotateY(s * 0.4).translate(ohr.x, ohr.y, ohr.z), GOLD, 0.8));
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Zugekniffenes Auge für das Foto, links wie auf seinen Bildern. */
const zwinkern = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht } = kopfformen(modelle);
  const [haut, strich] = [HAUT, '#5b3a2c'].map((f) => new THREE.Color(f));
  const lid = schale(gesicht, 14, 10, (u, v) => {
    const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
    const rund = Math.max(0, 1 - (x * x) ** 2 - (y * y) ** 2);
    return { seite: 27 + x * 10.5, hoch: -7 + y * 11, dicke: 0.022 * rund - 0.004, farbe: haut };
  });
  const falten = [[-8.5, 0.036, 1], [-13, 0.03, 0.55]].map(([hoch, ab, lang]) => gitter(12, 2, (u, v) => {
    const x = (u - 0.5) * 2;
    return { ort: aufKopf(gesicht, 27 + x * 9.5 * lang, hoch + 3 * (1 - x * x) + (v - 0.5) * 3 * (1 - x * x * 0.7), ab), farbe: strich };
  }));
  return buendeln([lid, ...falten]).translate(0, -1.241, 0);
});

// ---------- Körper ----------

const SHIRT: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.215], [1.09, 0.35, 0.255], [0.99, 0.366, 0.282], [0.88, 0.358, 0.284], [0.75, 0.35, 0.28], [0.62, 0.352, 0.284], [0.5, 0.354, 0.288],
];
const umfang = umfangVon(SHIRT);
/** So oft wiederholt sich der Strick je Meter. */
const MASCHEN = 2.6;
const uvSetzen = (g: THREE.BufferGeometry, breit: number, hoch: number): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * breit * MASCHEN, uv.getY(i) * hoch * MASCHEN);
  return g;
};
const WEISS = new THREE.Color(1, 1, 1);
/** Wo die Jacke vorn offen steht, in Grad neben der Mitte. */
const offen = (y: number): number => 31 + 6 * THREE.MathUtils.smoothstep(y, 0.85, 1.15);

/** Offene Strickjacke bis über die Hüfte. */
const jacke = (): THREE.BufferGeometry => {
  const [oben, unten] = [1.24, 0.46];
  return uvSetzen(gitter(54, 26, (u, v) => {
    const y = oben + (unten - oben) * v;
    const o = offen(y) * RAD;
    const w = o + (Math.PI * 2 - o * 2) * u;
    const [b, t] = umfang(y);
    const saum = v > 0.93;
    const falte = 0.012 * Math.sin(w * 7 + v * 5) * v;
    const weit = Math.min(0.055, 0.012 + v * 0.3) + 0.018 * v + falte - (saum ? 0.018 : 0);
    return { ort: V(Math.sin(w) * (b + weit), y, Math.cos(w) * (t + weit)), farbe: WEISS };
  }), 2.1, 0.78);
};
/** Dicker Schalkragen: liegt im Nacken und läuft vorn als breite Kante bis zum Saum. */
const kragen = (): THREE.BufferGeometry => {
  const mitte = (t: number): THREE.Vector3 => {
    const s = Math.sign(t) || 1;
    const a = Math.abs(t);
    if (a < 0.34) {
      const k = a / 0.34;
      const w = (180 - 128 * k) * RAD;
      return V(s * Math.sin(w) * 0.285, 1.235 - 0.03 * k * k, Math.cos(w) * 0.25);
    }
    const k = (a - 0.34) / 0.66;
    const y = THREE.MathUtils.lerp(1.205, 0.47, k ** 0.92);
    const w = THREE.MathUtils.lerp(52, offen(y), THREE.MathUtils.smoothstep(k, 0, 0.2)) * RAD;
    const [b, d] = umfang(y);
    const weit = 0.05;
    return V(s * Math.sin(w) * THREE.MathUtils.lerp(0.285, b + weit, Math.min(1, k * 5)), y, Math.cos(w) * THREE.MathUtils.lerp(0.25, d + weit, Math.min(1, k * 5)));
  };
  return uvSetzen(gitter(92, 12, (u, v) => {
    const t = (u - 0.5) * 2;
    const m = mitte(t);
    const lauf = mitte(Math.min(1, t + 0.01)).sub(mitte(Math.max(-1, t - 0.01))).normalize();
    const raus = V(m.x, 0.12 * Math.max(0, 1 - Math.abs(t) * 2.4), m.z).normalize();
    const quer = lauf.clone().cross(raus).normalize();
    const w = v * Math.PI * 2;
    // Oben am Hals breit umgeschlagen, nach unten schmaler
    const a = Math.abs(t);
    const [breit, dick] = [0.062 + 0.03 * (1 - THREE.MathUtils.smoothstep(a, 0.3, 0.75)), 0.04 + 0.014 * (1 - THREE.MathUtils.smoothstep(a, 0.3, 0.7))];
    const ende = Math.min(1, (1 - a) * 30 + 0.2);
    return { ort: m.addScaledVector(quer, Math.cos(w) * breit * ende).addScaledVector(raus, Math.sin(w) * dick * ende), farbe: WEISS };
  }), 2.4, 0.3);
};
/** Weiter Ärmel mit umgeschlagenem Bündchen. */
const aermel = (s: 1 | -1): THREE.BufferGeometry => uvSetzen(rundum(22, 24, (u, v) => {
  const x = 0.13 + 0.6 * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const bund = THREE.MathUtils.smoothstep(v, 0.8, 0.84);
  const r = armdicke(x) + 0.03 * Math.min(1, v * 8) + 0.016 * Math.sin(v * 24) * Math.max(0, 0.4 + 0.6 * Math.sin(w)) * (1 - bund) * v + 0.022 * bund;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: WEISS };
}), 0.9, 0.62);
const stulpe = (s: 1 | -1): THREE.BufferGeometry => uvSetzen(gitter(22, 2, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = THREE.MathUtils.lerp(armdicke(0.73) + 0.052, 0.05, v);
  return { ort: V(s * (0.73 - v * 0.01), 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0.45, 0.45, 0.5) };
}), 0.9, 0.05);

/** Dunkle Jeans mit hellem Umschlag über dem Schuh. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [
    [0.6, 0.12, 0.85], [0.55, 0.156, 0.92], [0.49, 0.162, 1], [0.42, 0.16, 1.05], [0.36, 0.156, 1.12], [0.31, 0.156, 1.08], [0.26, 0.15, 1], [0.215, 0.152, 1.06], [0.18, 0.146, 0.9], [0.178, 0.166, 2.1], [0.115, 0.168, 1.95], [0.11, 0.15, 0.7], [0.13, 0.12, 0.5],
  ];
  return rundum(30, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.022;
    const naht = Math.abs(Math.sin(w) * s - 1) < 0.02;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen), y + Math.sin(w * 2 + s) * 0.004, Math.cos(w) * r + 0.012), farbe: new THREE.Color(HOSE).multiplyScalar(hell * (naht ? 1.5 : 1)) };
  });
};

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const je = <T>(f: (s: 1 | -1, n: 'l' | 'r') => T) => ({ l: f(1, 'l'), r: f(-1, 'r') });
  return {
    shirt: haut(rumpfForm(SHIRT)(0, 0), rumpfgewicht),
    jacke: [jacke(), kragen()].map((g) => haut(g, rumpfgewicht)),
    aermel: je((s, n) => [aermel(s), stulpe(s)].map((g) => haut(g, armgewicht(n)))),
    hose: je((s, n) => haut(hosenbein(s), beingewicht(n))),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    schuhe: ['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Handy mit rot-weiß karierter Hülle. Vorn (+z) die Linsen und das Blitzlicht, hinten der Bildschirm mit seiner Story. */
const handyform = einmal(() => {
  const teile = [quader(0.3, 0.54, 0.05, 0, 0, 0, 0x24222c, 0.022)];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) teile.push(gefaerbt(new THREE.BoxGeometry(0.088, 0.083, 0.012).translate((c - 1) * 0.089, (r - 2.5) * 0.084, 0.024), (r + c) % 2 ? 0xe03a42 : 0xfdf8f2, 1));
  teile.push(quader(0.13, 0.16, 0.022, -0.068, 0.16, 0.036, 0x2c2a35, 0.01));
  for (const y of [0.195, 0.125]) teile.push(gefaerbt(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16).rotateX(Math.PI / 2).translate(-0.082, y, 0.05), 0x8fa6c8, 0.7), gefaerbt(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 12).rotateX(Math.PI / 2).translate(-0.082, y, 0.062), 0x14141c, 1));
  teile.push(gefaerbt(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10).rotateX(Math.PI / 2).translate(-0.03, 0.205, 0.05), 0xfff6c8, 1));
  // Bildschirm: Fortschrittsbalken der Story, ein Gesicht, unten ein Herz
  teile.push(gefaerbt(new THREE.BoxGeometry(0.262, 0.49, 0.008).translate(0, 0, -0.024), 0x7fd0ff, 1), gefaerbt(new THREE.BoxGeometry(0.262, 0.2, 0.004).translate(0, -0.145, -0.027), 0xffb45c, 1));
  for (let i = 0; i < 3; i++) teile.push(gefaerbt(new THREE.BoxGeometry(0.07, 0.012, 0.006).translate((i - 1) * 0.08, 0.218, -0.029), i < 2 ? 0xffffff : 0xd6ecff, 1));
  teile.push(gefaerbt(new THREE.CircleGeometry(0.07, 20).rotateY(Math.PI).translate(0, 0.02, -0.03), 0xf4c8a6, 1), gefaerbt(new THREE.CircleGeometry(0.074, 20, 0, Math.PI).rotateY(Math.PI).translate(0, 0.035, -0.031), 0xe4e6ee, 1), gefaerbt(new THREE.CircleGeometry(0.066, 20, Math.PI, Math.PI).rotateY(Math.PI).translate(0, 0.004, -0.031), DUNKEL, 1));
  const herz = new THREE.Shape();
  herz.moveTo(0, -0.034);
  herz.bezierCurveTo(-0.062, 0.006, -0.034, 0.046, 0, 0.018);
  herz.bezierCurveTo(0.034, 0.046, 0.062, 0.006, 0, -0.034);
  teile.push(gefaerbt(new THREE.ShapeGeometry(herz, 8).rotateY(Math.PI).translate(-0.085, -0.19, -0.031), 0xff3f5e, 1));
  return buendeln(teile);
});
/** Zeige- und Mittelfinger als V, dazu sein goldener Ring. */
const zweiFinger = einmal(() => buendeln([-1, 1].map((s) => gefaerbt(new THREE.CapsuleGeometry(0.036, 0.15, 4, 10).translate(0, 0.17, 0).rotateZ(-s * 0.24).translate(s * 0.028, 0, 0).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2), HAND, 0.9))));
const blitzform = einmal(() => {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const [r, w] = [i % 2 ? 0.09 : i % 4 ? 0.26 : 0.42, (i / 16) * Math.PI * 2];
    s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r);
  }
  return new THREE.ShapeGeometry(s);
});
const BLITZSTOFF = new THREE.MeshBasicMaterial({ color: 0xfffbe0, side: THREE.DoubleSide, transparent: true, depthWrite: false });

/** Haltungen des rechten Arms: Drehung von Ober- und Unterarm, dazu die Lage des Handys. Bei null steht es aufrecht, die Linsen zeigen nach vorn. */
type Pose = { oben: [number, number, number]; unten: [number, number, number]; handy: [number, number, number] };
const POSEN = {
  /** Handy vor der Brust, Blick auf den Bildschirm. */
  schauen: { oben: [0, -0.8, -0.85], unten: [0, -0.8, 0.75], handy: [0.7, 0.1, -0.08] },
  /** Beim Laufen filmt er nach vorn. */
  filmen: { oben: [0, -1.05, -0.12], unten: [0, -0.25, 0.42], handy: [0, 0, 0] },
  selfie: { oben: [0, -1.22, 0.2], unten: [0, 0, 0.16], handy: [-0.05, 0, 0] },
  filtern: { oben: [0, -1.02, -0.36], unten: [0, -0.5, 0.42], handy: [0.3, 0, 0] },
  gruppenbild: { oben: [0, -0.72, 0.62], unten: [0, 0.1, 0.4], handy: [0.45, -0.35, 0.2] },
} satisfies Record<string, Pose>;
type Posenname = keyof typeof POSEN;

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#3b3f4d', '3,2': '#f4f2ee' }),
    shirt: karoshirt(HAUT), strick: strick(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }),
    shirt: toonStoff({ map: texturen.shirt, beidseitig: true }), strick: toonStoff({ map: texturen.strick, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material): THREE.SkinnedMesh => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
    return n;
  };
  const { fest, auge: linkesAuge } = gesicht(modelle);
  fest.forEach((f) => haut(f, stoffe.kopf));
  // In einer eigenen Gruppe, damit auch sein Umriss mit verschwindet
  const offenesAuge = new THREE.Group();
  modell.add(offenesAuge);
  offenesAuge.add(haut(linkesAuge, stoffe.kopf));
  [...g.haende, ...g.schuhe, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.shirt, stoffe.shirt);
  [...g.jacke, ...g.aermel.l, ...g.aermel.r].forEach((f) => haut(f, stoffe.strick));
  haut(g.hose.l, farbig);
  haut(g.hose.r, farbig);

  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  const kopf = modell.getObjectByName('head')!;
  const [zinken, auge] = [netz(nase(modelle)), netz(zwinkern(modelle))];
  zinken.name = 'Nase';
  zinken.position.copy(nasenort(modelle));
  kopf.add(netz(kopfschmuck(modelle)), zinken, auge);

  const [handy, finger] = [netz(handyform(0)), netz(zweiFinger(0))];
  handy.name = 'Handy';
  const blitz = new THREE.Mesh(blitzform(0), BLITZSTOFF);
  blitz.position.set(-0.03, 0.2, 0.15);
  handy.add(blitz);
  handy.position.set(0.1, 0, 0.2);
  const hand = modell.getObjectByName('handslotr')!;
  hand.add(handy);
  const [handlage, rumpflage] = [new THREE.Quaternion(), new THREE.Quaternion()];
  // Die linke Hand zeigt in die andere Richtung als die rechte
  finger.rotation.set(Math.PI / 2, Math.PI, 0);
  modell.getObjectByName('handslotl')!.add(finger);

  const zusatz = zusatzFuer(modell, skelett);
  const [rechts, links] = (['r', 'l'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];
  const d = new THREE.Quaternion();
  const winkel = new THREE.Euler();
  /** Winkel gelten für den linken Arm, rechts sind sie gespiegelt. */
  const drehung = (s: number, [x, y, z]: readonly number[]) => d.setFromEuler(winkel.set(x, y * s, z * s, 'YXZ'));
  const anteil: Record<Posenname, number> = { schauen: 1, filmen: 0, selfie: 0, filtern: 0, gruppenbild: 0 };
  const haltung = { peace: 0, wisch: 0, tippen: 0, riechen: 0, tot: 0 };
  const kneift = (l: Lage, handlung: string | null) => (l.siegt || handlung === 'gruppenbild' || handlung === 'selfie' || handlung === 'jubel') && !l.gefallen;
  let zeit = Math.random() * 10;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: auge, zeigen: kneift }, { teil: offenesAuge, zeigen: (l, handlung) => !kneift(l, handlung) },
      { teil: finger, zeigen: (l, handlung) => (l.siegt || handlung === 'gruppenbild' || handlung === 'jubel') && !l.gefallen },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 18) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const foto = l.siegt || handlung === 'jubel' || handlung === 'gruppenbild';
      const pose: Posenname = foto ? 'gruppenbild' : handlung === 'selfie' ? 'selfie' : handlung === 'filtern' ? 'filtern' : l.laeuft ? 'filmen' : 'schauen';
      for (const p of Object.keys(anteil) as Posenname[]) anteil[p] = weich(anteil[p], Number(p === pose), handlung === 'selfie' ? 30 : 14);
      haltung.tot = weich(haltung.tot, Number(l.gefallen));
      haltung.peace = weich(haltung.peace, Number(foto));
      haltung.wisch = weich(haltung.wisch, Number(handlung === 'filtern' && fortschritt < 3), 26);
      haltung.tippen = weich(haltung.tippen, Number(handlung === 'tippen'), 30);
      haltung.riechen = weich(haltung.riechen, Number(handlung === 'schnuppern'), 16);
      const wach = 1 - haltung.tot;

      // Rechter Arm: Mittel aller Haltungen, die gerade zählen
      const summe = Object.values(anteil).reduce((a, b) => a + b, 0) || 1;
      const mittel = (von: (p: Pose) => readonly number[]) => [0, 1, 2].map((i) => (Object.keys(anteil) as Posenname[]).reduce((a, p) => a + (von(POSEN[p])[i] * anteil[p]) / summe, 0));
      const ruettel = Math.sin(zeit * 2.1) * 0.03 + (l.laeuft ? Math.sin(zeit * 11) * 0.05 : 0);
      const [oben, unten] = [mittel((p) => p.oben), mittel((p) => p.unten)];
      // Beim Angriff stößt das Handy die Reaktion nach vorn
      const stoss = haltung.tippen * Math.exp(-(((fortschritt - 1) / 0.35) ** 2));
      rechts.oben.stellen(drehung(-1, [oben[0], oben[1] - stoss * 0.3, oben[2] + ruettel + stoss * 0.3]), wach);
      rechts.unten.stellen(drehung(-1, unten), wach);
      // Das Handy richtet sich nach dem Körper, nicht nach der Hand. Sonst hinge es bei jeder Armhaltung anders schief
      hand.updateWorldMatrix(true, false);
      hand.getWorldQuaternion(handlage);
      modell.getWorldQuaternion(rumpflage);
      const [hx, hy, hz] = mittel((p) => p.handy);
      handy.quaternion.copy(handlage.invert()).multiply(rumpflage).multiply(d.setFromEuler(winkel.set(hx, hy, hz, 'YXZ')));

      // Linker Arm: Finger zum V, über den Bildschirm wischen oder darauf tippen
      if (haltung.peace > 0.01) {
        links.oben.stellen(drehung(1, [0, -0.62, -0.38]), haltung.peace * wach);
        links.unten.stellen(drehung(1, [0, -0.3, 1.75 + Math.sin(zeit * 5) * 0.06]), haltung.peace * wach);
      } else if (haltung.wisch > 0.01) {
        const zug = THREE.MathUtils.smoothstep(fortschritt, 0.3, 1.5);
        links.oben.stellen(drehung(1, [0, -1.5 + zug * 0.9, -0.3]), haltung.wisch * wach);
        links.unten.stellen(drehung(1, [0, -0.6 + zug * 0.5, 0.35]), haltung.wisch * wach);
      } else if (haltung.tippen > 0.01) {
        links.oben.stellen(drehung(1, [0, -1.25, -0.62 + stoss * 0.2]), haltung.tippen * wach);
        links.unten.stellen(drehung(1, [0, -0.85, 0.3]), haltung.tippen * wach);
      }

      // Kopf: aufs Handy schauen, beim Schnuppern die Nase hoch und hin und her
      const schnueffeln = haltung.riechen * wach;
      const runter = anteil.schauen * (1 - haltung.riechen) * wach * 0.2;
      brust.drehen(schnueffeln * -0.12 - haltung.peace * wach * 0.06, 0, 0);
      genick.drehen(
        runter - schnueffeln * (0.3 + Math.sin(zeit * 24) * 0.045) - haltung.peace * wach * 0.2,
        schnueffeln * Math.sin(zeit * 5.5) * 0.4 - runter * 0.7 + haltung.peace * wach * -0.12, haltung.peace * wach * 0.14,
      );
      const gross = 1 + schnueffeln * (0.55 + Math.sin(zeit * 24) * 0.12);
      zinken.scale.set(gross, 1 + (gross - 1) * 0.6, gross);

      // Der Blitz leuchtet nur einen Augenblick
      const hell = (handlung === 'selfie' || handlung === 'gruppenbild') && !l.gefallen ? Math.max(0, 1 - Math.abs(fortschritt - 1.12) / 0.5) : 0;
      blitz.visible = hell > 0.02;
      blitz.scale.setScalar(0.3 + hell * 0.8);
      blitz.rotation.z = zeit * 2;
    },
  };
}

export const janko: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
