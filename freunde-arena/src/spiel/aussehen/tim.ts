import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { requisit } from '../kampf/requisiten';
import type { Modelle } from '../modelle';
import { drachen } from './adi-stoffe';
import { V, quader, rohr } from './bauteile';
import { bein, fussgewicht, schuh } from './beine';
import { KOPFMITTE, type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, strang } from './form';
import { type Ablauf, type Haltung, armdrehung, ausrichten, haltungBei, mischen } from './haltung';
import type { Aussehen, Koerper, Lage } from './index';
import { type Profil, arm, armdicke, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen, nase, ohr } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';
import { karo, reiseshirt } from './tim-stoffe';

const HAUT = '#efb592';
const HAND = '#f3c2a2';
const ROT = '#dd7a5e';
const HOSE = 0xc9b48c;
const GOLD = 0xe8b84a;
const SCHUHE = { sohle: 0xf2ead8, streifen: 0xc9b48c, oben: 0xffffff, dunkel: 0x6a5a48, schnur: 0xfff6e4 };
/** Vom Nacken bis zur Sonne: innen dunkel, die Spitzen ausgebleicht. */
const HAARTOENE = [0x4a2c18, 0x62401f, 0x7c5128, 0x9a6a38];

// ---------- Kopf ----------

/** Wo die Haare anfangen: tief in der Stirn, um die Ohren herum, im Nacken lang. */
const ansatz = haaransatz([[0, 25], [34, 24], [52, 17], [64, 6], [78, 1], [92, 0], [106, -14], [126, -30], [180, -36]]);

/** Eine Locke: eine Spirale, die sich vom Kopf wegdreht. */
function locke(form: Kopfform, seite: number, hoch: number, gross: number, dreh: number, farbe: number, ab = 0.06): THREE.BufferGeometry {
  const mitte = aufKopf(form, seite, hoch, ab);
  const weg = mitte.clone().sub(KOPFMITTE).normalize();
  const quer = V(0, 1, 0).cross(weg).normalize();
  if (quer.lengthSq() < 0.5) quer.set(1, 0, 0);
  // Jede kippt in eine andere Richtung, sonst sehen sie aus wie Schneckenhäuser
  const [kx, ky] = [Math.sin(dreh * 3.1) * 0.75, Math.cos(dreh * 4.7) * 0.75];
  const achse = weg.clone().addScaledVector(quer, kx).addScaledVector(weg.clone().cross(quer), ky).normalize();
  quer.addScaledVector(achse, -quer.dot(achse)).normalize();
  const auf = achse.clone().cross(quer);
  const rechtsrum = Math.sin(dreh * 7.3) > 0 ? 1 : -1;
  const punkte = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const w = dreh + t * 1.25 * Math.PI * 2 * rechtsrum;
    const r = gross * (1 - 0.42 * t);
    return mitte.clone().addScaledVector(quer, Math.cos(w) * r).addScaledVector(auf, Math.sin(w) * r).addScaledVector(achse, 0.075 * t - 0.012);
  });
  return strang(punkte, gross * 0.36, farbe, [11, 5]);
}
/** Eine Strähne, die sich im Fallen kringelt. */
function kringel(von: THREE.Vector3, nach: THREE.Vector3, weit: number, dreh: number, breit: number, farbe: number): THREE.BufferGeometry {
  const l = nach.clone().sub(von);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), l.clone().normalize());
  return strang(Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    const w = dreh + t * Math.PI * 3.6;
    return V(Math.cos(w), 0, Math.sin(w)).multiplyScalar(weit * Math.min(1, t * 3)).applyQuaternion(q).add(von).addScaledVector(l, t);
  }), breit, farbe, [15, 5]);
}

/** Die Locken ganz oben stecken beim Fliegen unter dem Helm, deshalb liegen sie in einem eigenen Netz. */
const haare = einmal((modelle: Modelle): { oben: THREE.BufferGeometry; unten: THREE.BufferGeometry } => {
  const { schaedel } = kopfformen(modelle);
  const [dunkel, mittel] = [HAARTOENE[0], HAARTOENE[1]].map((f) => new THREE.Color(f));
  const [oben, unten]: THREE.BufferGeometry[][] = [[], []];
  // Dichte Unterlage, damit zwischen den Locken keine Haut durchscheint
  unten.push(schale(schaedel, 40, 11, (u, v) => {
    const seite = u * 360;
    const rand = ansatz(seite) - 1;
    const hoch = rand + (90 - rand) * v;
    const rau = Math.sin(seite * 0.31 + hoch * 0.2) * Math.sin(hoch * 0.27 - seite * 0.11);
    return { seite, hoch, dicke: (0.07 + rau * 0.014) * THREE.MathUtils.smoothstep(v, 0, 0.14) - 0.004, farbe: dunkel.clone().lerp(mittel, 0.4 + rau * 0.4) };
  }));
  // Gleichmäßig über den Kopf verteilt, nach oben hin größer. Der Zufall ist fest, damit alle Tims gleich aussehen
  const LOCKEN = 128;
  for (let i = 0; i < LOCKEN; i++) {
    const [a, b, c] = [2.1, 3.7, 5.3].map((f) => Math.sin((i + 1) * f));
    const hoch = Math.asin(1 - ((i + 0.4) / LOCKEN) * 1.22) / RAD + b * 2.5;
    const seite = i * 137.508 + a * 4;
    if (hoch < 80 && hoch < ansatz(seite) + 2) continue;
    const gross = (0.078 + 0.022 * THREE.MathUtils.smoothstep(hoch, -10, 45)) * (1 + c * 0.14);
    (hoch > 26 ? oben : unten).push(locke(schaedel, seite, hoch, gross, i * 1.9, HAARTOENE[1 + ((i * 5) % 7 > 4 ? 2 : i % 2)], 0.08 + 0.012 * c));
  }
  // Vorn fallen die Kringel in die Stirn
  for (let i = 0; i < 9; i++) {
    const [seite, w] = [-42 + i * 10.5, Math.sin(i * 2.3)];
    const von = aufKopf(schaedel, seite, 33 + w * 3, 0.085);
    const nach = aufKopf(schaedel, seite + w * 7, 15.5 + Math.abs(seite) * -0.09 + w * 3.4, 0.07);
    unten.push(kringel(von, nach, 0.03, i * 1.7, 0.032, HAARTOENE[1 + (i % 3)]));
  }
  // Vokuhila: über den Ohren kurz, hinten fällt es bis auf die Schultern
  for (let reihe = 0; reihe < 2; reihe++) {
    for (let i = 0; i < 11 - reihe; i++) {
      const seite = 104 + (i + reihe * 0.5) * 15.2;
      const w = Math.sin(i * 2.7 + reihe * 4);
      const mitte = 1 - Math.abs(seite - 180) / 90;
      const von = aufKopf(schaedel, seite, reihe ? -6 : -20, 0.05);
      const nach = V(Math.sin(seite * RAD) * (0.43 + reihe * 0.03), 1.2 + reihe * 0.08 - mitte * 0.05 + w * 0.03, Math.cos(seite * RAD) * (0.4 + reihe * 0.05) - 0.03);
      unten.push(kringel(von, nach, 0.034, i * 2.1 + reihe, 0.04, HAARTOENE[(i + reihe * 2) % 4]));
    }
  }
  return { oben: buendeln(oben).translate(0, -1.241, 0), unten: buendeln(unten).translate(0, -1.241, 0) };
});

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const [haut, rot] = [HAUT, ROT].map((f) => new THREE.Color(f));
  const teile = [nase(gesicht, HAUT, ROT, { breit: 0.98, lang: 0.92, rot: 0.6 }), ohr(schaedel, 1, HAUT, '#e08e76'), ohr(schaedel, -1, HAUT, '#e08e76')];

  // Sonnenbrand auf den Wangen und die Falten vom Lachen
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 16, 12, (u, v) => {
      const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const nah = Math.max(0, 1 - x * x - y * y);
      return { seite: s * (36 + x * 14), hoch: -17 + y * 8, dicke: 0.0095 * Math.min(1, nah * 3) - 0.006, farbe: haut.clone().lerp(rot, 0.55 * THREE.MathUtils.smoothstep(nah, 0, 0.8)) };
    }));
    const falte = haut.clone().lerp(new THREE.Color(0xa8583f), 0.6);
    teile.push(gitter(14, 2, (u, v) => ({ ort: aufKopf(gesicht, s * (15 + 16 * u ** 0.8 + (v - 0.5) * Math.sin(u * Math.PI) ** 0.6 * 1.4), -11.5 - 12 * u, 0.013), farbe: falte })));
  }

  // Bartstoppeln an Kinn und Kiefer
  const stoppel = new THREE.Color(0x7a5138);
  teile.push(schale(gesicht, 54, 18, (u, v) => {
    const seite = (u - 0.5) * 158;
    const s = Math.abs(seite);
    const oben = s < 16 ? -17.5 : s < 48 ? -17.5 - THREE.MathUtils.smoothstep(s, 16, 40) * 14 : -31.5 + THREE.MathUtils.smoothstep(s, 48, 79) * 30;
    const hoch = oben + (-64 + Math.max(0, s - 42) * 0.6 - oben) * v;
    const saum = Math.max(0, Math.min(1, (u < 0.5 ? u : 1 - u) * 10, v * 5, (1 - v) * 5));
    const punkt = Math.sin(seite * 5.3 + hoch * 1.9) * Math.sin(hoch * 4.7 - seite * 1.5) * 0.15;
    return { seite, hoch, dicke: 0.0105 * Math.min(1, saum * 2) - 0.0065, farbe: haut.clone().lerp(stoppel, Math.max(0, (0.38 + punkt) * saum)) };
  }));

  // Breites Grinsen, unten guckt die Zunge heraus
  const [zahn, luecke, lippe, winkel, zunge] = [0xfffaf0, 0xe2d6c9, 0xc8705f, 0x6d2f2a, 0xef8078].map((f) => new THREE.Color(f));
  teile.push(gitter(36, 14, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const [oben, unten] = [-26 + s * s * 5.5, -41 + a ** 2.4 * 19];
    const [unterlippe, zungen] = [v > 0.88, v > 0.55 && ((s - 0.06) / 0.4) ** 2 + ((v - 0.9) / 0.27) ** 2 < 1];
    const farbe = v < 0.07 ? lippe : zungen ? zunge : unterlippe ? lippe : a > 0.9 ? winkel : v > 0.62 ? winkel : Math.abs(Math.sin(s * 14.1)) < 0.14 ? luecke : zahn;
    return { ort: aufKopf(gesicht, s * 22, oben + (unten - oben) * v, (a > 0.96 || v > 0.97 ? 0.01 : unterlippe ? 0.022 : 0.017) + (zungen ? 0.012 : 0)), farbe };
  }));

  // Schnauzer: dicht unter der Nase, die Enden hängen um den Mund herum nach unten
  const [bart, hell] = [0x57351c, 0x8a5a2e].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 40, 10, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const tief = -24.2 - THREE.MathUtils.smoothstep(a, 0.66, 1) * 15;
    const hoch = THREE.MathUtils.lerp(-14.8 - THREE.MathUtils.smoothstep(a, 0.42, 1) * 17, tief, v);
    const rund = Math.min(1, (1 - a) * 5) * Math.min(1, v * 4, (1 - v) * 4);
    const haar = Math.sin(s * 46 + v * 5 * Math.sign(s));
    return { seite: s * 28.5, hoch, dicke: (0.05 + haar * 0.006 - 0.018 * a) * Math.sqrt(Math.max(0, rund)) - 0.003, farbe: bart.clone().lerp(hell, 0.35 + haar * 0.3 - v * 0.15) };
  }));
  // Einzelne Haare darüber, damit er buschig wirkt
  for (let i = 0; i < 10; i++) {
    for (const s of [-1, 1]) {
      const [a, w] = [i / 9, Math.sin(i * 2.9 + s)];
      const [seite, hoch] = [2 + a * 19, -16.4 - a ** 2 * 7];
      teile.push(strang([0, 0.5, 1].map((t) => aufKopf(gesicht, s * (seite + t * (4 + a * 4.5)), hoch - t * (5.6 + a * 7.5 + w), 0.044 - t * 0.012 + Math.sin(t * Math.PI) * 0.012)), 0.0145, [0x6b4222, 0x8a5a2e, 0x57351c][i % 3], [4, 4]));
    }
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Kräftige Braue. `lage` schiebt sie hoch oder drückt sie aufs Auge. */
const braue = (gesicht: Kopfform, s: number, lage = 0, schraeg = 0): THREE.BufferGeometry => {
  const farbe = new THREE.Color(0x54341d);
  return schale(gesicht, 16, 5, (u, v) => {
    const rund = Math.min(1, u * 6, (1 - u) * 3) * Math.min(1, v * 4, (1 - v) * 4);
    return { seite: s * (8.5 + u * 28), hoch: 9.4 + lage + schraeg * (u - 0.5) + 2.2 * Math.sin(u * 2.4) - u * u * 2.8 - (0.5 - v) * (5.4 - u * 2), dicke: 0.036 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: farbe.clone().multiplyScalar(0.92 + 0.3 * v) };
  });
};
const brauen = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  return buendeln([braue(gesicht, 1), braue(gesicht, -1)]).translate(0, -1.241, 0);
});
/** Beim Zwinkern: links kneift er das Auge zu, die Braue rutscht herunter, rechts geht sie hoch. */
const zwinkern = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht } = kopfformen(modelle);
  const [haut, strich] = [HAUT, '#5b3420'].map((f) => new THREE.Color(f));
  const lid = schale(gesicht, 14, 10, (u, v) => {
    const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
    const rund = Math.max(0, 1 - (x * x) ** 2 - (y * y) ** 2);
    return { seite: 27 + x * 10.5, hoch: -7 + y * 11, dicke: 0.024 * rund - 0.004, farbe: haut };
  });
  const bogen = (hoch: number, ab: number, lang: number, rauf: number, dick: number) => gitter(14, 2, (u, v) => {
    const x = (u - 0.5) * 2;
    return { ort: aufKopf(gesicht, 27 + x * 10.5 * lang, hoch + rauf * (1 - x * x) + (v - 0.5) * dick * (1 - x * x * 0.7), ab), farbe: strich };
  });
  // Lachfältchen außen am Auge
  const strahlen = [-1, 0, 1].map((i) => gitter(5, 1, (u, v) => ({ ort: aufKopf(gesicht, 39 + u * 7, -7 + i * (2.6 + u * 3.4) + (v - 0.5) * 1.3 * (1 - u), 0.02), farbe: strich })));
  return buendeln([lid, bogen(-8, 0.036, 1, 4.2, 3.6), bogen(-14.5, 0.028, 0.6, -2, 2), ...strahlen, braue(gesicht, 1, -4.6, 5), braue(gesicht, -1, 4.6)]).translate(0, -1.241, 0);
});

/** Offenes linkes Auge als eigenes Netz, damit es beim Zwinkern verschwinden kann. */
const gesichtsnetze = einmal((modelle: Modelle) => {
  const [vorn, hinten] = gesichtsteile(modelle);
  const linkesAuge = (feld: string, m: THREE.Vector3) => feld !== '0,0' && feld !== '1,0' && m.x > 0;
  return { fest: [dreieckeBehalten(vorn, (feld, m) => feld !== '1,0' && !linkesAuge(feld, m)), hinten], auge: dreieckeBehalten(vorn, linkesAuge) };
});

/** Halbschale vom Mopedverleih, mit kurzem Schirm, hellem Streifen und Riemen. */
const helm = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht } = kopfformen(modelle);
  const [schwarz, grau, silber] = [0x23252d, 0x4a4e5a, 0xe4e6e2].map((f) => new THREE.Color(f));
  const [rx, ry, rz, y0] = [0.565, 0.47, 0.595, 1.85];
  const rand = (seite: number) => y0 + 0.05 * Math.cos(seite * RAD);
  const schalen = gitter(48, 14, (u, v) => {
    const seite = u * 360;
    const phi = v * Math.PI * 0.5;
    return { ort: V(Math.sin(seite * RAD) * Math.cos(phi) * rx, rand(seite) + (y0 + ry - rand(seite)) * Math.sin(phi), Math.cos(seite * RAD) * Math.cos(phi) * rz), farbe: v < 0.08 ? grau : schwarz };
  });
  // Zwei helle Streifen von der Stirn bis in den Nacken
  const streifen = [-0.1, 0.1].map((x) => gitter(26, 2, (u, v) => {
    const phi = 0.12 + u * (Math.PI - 0.24);
    const quer = x + (v - 0.5) * 0.085;
    const r = Math.sqrt(1 - (quer / rx) ** 2);
    return { ort: V(quer * 1.012, y0 + ry * r * Math.sin(phi) * 1.012, rz * r * Math.cos(phi) * 1.012), farbe: silber };
  }));
  const schirm = (unten: boolean) => gitter(20, 4, (u, v) => {
    const s = (unten ? 1 - u : u) * 2 - 1;
    const w = s * 62 * RAD;
    const weit = 1 + v * 0.27 * Math.cos(s * 1.3) ** 0.7;
    return { ort: V(Math.sin(w) * rx * weit, rand(s * 62) + 0.02 - v * 0.05 - (unten ? 0.026 : 0), Math.cos(w) * rz * weit), farbe: unten || v > 0.8 ? grau : silber };
  });
  const teile = [schalen, ...streifen, schirm(false), schirm(true), gefaerbt(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 14).rotateX(Math.PI / 2 - 0.4).translate(0, y0 + 0.2, rz * 0.925), GOLD, 1)];
  // Riemen am Ohr vorbei unters Kinn
  const riemen = new THREE.CatmullRomCurve3([V(0.545, y0 + 0.02, 0.1), aufKopf(gesicht, 76, -22, 0.03), aufKopf(gesicht, 60, -48, 0.03), aufKopf(gesicht, 0, -66, 0.03), aufKopf(gesicht, -60, -48, 0.03), aufKopf(gesicht, -76, -22, 0.03), V(-0.545, y0 + 0.02, 0.1)]);
  teile.push(gefaerbt(new THREE.TubeGeometry(riemen, 40, 0.017, 5), 0x23252d, 0.9));
  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Schlank, das Shirt sitzt locker. */
const LEIB: Profil = [
  [1.27, 0.11, 0.11], [1.215, 0.19, 0.16], [1.16, 0.285, 0.208], [1.09, 0.345, 0.25], [0.99, 0.36, 0.276], [0.88, 0.352, 0.276], [0.75, 0.344, 0.272], [0.62, 0.346, 0.276], [0.5, 0.35, 0.284],
];
const umfang = umfangVon(LEIB);
const WEISS = new THREE.Color(1, 1, 1);
const KAROS = 3.4;
const karieren = (g: THREE.BufferGeometry, breit: number, hoch: number): THREE.BufferGeometry => {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * breit * KAROS, uv.getY(i) * hoch * KAROS);
  return g;
};

/** Abgeschnittener Ärmel: ein kurzer Kragen um die Schulter mit rauem Rand. */
const aermelrest = (s: 1 | -1) => rundum(22, 5, (u, v) => {
  const w = (u - 0.5) * Math.PI * 2 * s;
  const x = 0.1 + 0.135 * v + 0.004 * Math.sin(w * 9) * v;
  const r = armdicke(x) + 0.016 + 0.012 * v;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * r), farbe: new THREE.Color(0xf8f3e8).multiplyScalar(v > 0.9 ? 0.72 : 1) };
});

/** Tragegurt von der linken Schulter zur rechten Hüfte, vorn und hinten. */
const gurt = (): THREE.BufferGeometry => {
  const ort = (w: number, ab: number): THREE.Vector3 => {
    const y = 0.905 + 0.33 * Math.cos(w - 58 * RAD);
    const [b, t] = umfang(y);
    const brust = Math.exp(-(((y - 1.0) / 0.1) ** 2)) * Math.max(0, Math.cos(w)) ** 2 * 0.028;
    return V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab + brust));
  };
  const [schwarz, naht] = [0x24252e, 0x5a5c6a].map((f) => new THREE.Color(f));
  return gitter(48, 6, (u, v) => {
    const w = u * Math.PI * 2;
    const [hier, gleich] = [ort(w, 0.03), ort(w + 0.02, 0.03)];
    const lang = gleich.sub(hier).normalize();
    const weg = V(hier.x, 0, hier.z).normalize();
    const quer = lang.cross(weg).normalize();
    const s = (v - 0.5) * 2;
    return { ort: hier.addScaledVector(quer, s * 0.05).addScaledVector(weg, 0.012 * (1 - s ** 4)), farbe: Math.abs(Math.abs(s) - 0.67) < 0.05 ? naht : schwarz };
  });
};
/** Umhängetasche an der rechten Hüfte mit Aufnähern von unterwegs. */
const tasche = einmal(() => {
  const aufnaeher = [[-0.075, 0.03, 0.036, 0xf2c23a], [0.02, 0.055, 0.03, 0x3f9fd8], [0.085, 0.0, 0.033, 0xe8503a], [-0.02, -0.03, 0.03, 0x56b46e]] as const;
  return buendeln([
    quader(0.3, 0.21, 0.12, 0, 0, 0, 0x3a4a3c, 0.04), quader(0.31, 0.11, 0.135, 0, 0.055, 0.004, 0x4a5e4a, 0.035), quader(0.05, 0.05, 0.02, 0, -0.012, 0.072, GOLD, 0.008),
    ...aufnaeher.map(([x, y, r, f]) => gefaerbt(new THREE.CylinderGeometry(r, r, 0.012, 14).rotateX(Math.PI / 2).translate(x, y - 0.012, 0.074), f, 0.9)),
    // Kofferanhänger mit Adresse
    quader(0.06, 0.09, 0.012, 0.115, -0.13, 0.05, 0xfff4de, 0.01, 0.1), rohr(0.007, V(0.115, -0.06, 0.05), V(0.115, -0.09, 0.05), 0xe8503a),
  ]).rotateY(-98 * RAD).translate(-0.43, 0.635, -0.05);
});

/** Das Karohemd: ein Wulst um die Hüfte, hinten hängt der Rest herunter. */
const hueftwulst = () => karieren(rundum(44, 7, (u, v) => {
  const w = u * Math.PI * 2;
  const p = v * Math.PI * 2;
  const knitter = 0.007 * Math.sin(w * 11 + v * 5);
  const y = 0.6 - 0.02 * Math.cos(w) + Math.cos(p) * (0.048 + knitter);
  const [b, t] = umfang(0.6);
  const ab = 0.03 + Math.sin(p) * (0.03 + knitter);
  return { ort: V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab)), farbe: WEISS.clone().multiplyScalar(0.86 + 0.14 * Math.cos(p)) };
}), 2.1, 0.32);
const ruecken = () => karieren(gitter(30, 12, (u, v) => {
  const w = (92 + 176 * u) * RAD;
  const rand = Math.abs(u - 0.5) * 2;
  const falten = Math.sin(u * 34) * 0.014 * v;
  const [b, t] = umfang(0.6);
  const weit = 0.034 + v * 0.075 + falten;
  return { ort: V(Math.sin(w) * (b + weit), 0.6 - v * (0.32 - 0.15 * rand ** 2.6), Math.cos(w) * (t + weit)), farbe: WEISS.clone().multiplyScalar(v > 0.94 ? 0.6 : 0.92 + Math.sin(u * 34) * 0.1 * v) };
}), 1.4, 0.34);
/** Vorn sind die Ärmel verknotet, die Enden baumeln. */
const knoten = (): THREE.BufferGeometry[] => {
  const tief = umfang(0.6)[1] + 0.07;
  const ende = (s: number, lang: number) => karieren(gitter(8, 8, (u, v) => {
    const w = u * Math.PI * 2;
    const r = 0.03 + 0.022 * v;
    return { ort: V(s * (0.025 + 0.085 * v ** 0.8) + Math.cos(w) * r * 1.25, 0.6 - v * lang, tief + 0.012 - v * 0.012 + Math.sin(w) * r * 0.55), farbe: WEISS.clone().multiplyScalar(v > 0.86 ? 0.66 : 1) };
  }), 0.26, lang);
  const mitte = karieren(new THREE.SphereGeometry(0.062, 14, 10).scale(1.15, 0.95, 0.72).translate(0, 0.602, tief + 0.012), 0.3, 0.2);
  mitte.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(mitte.getAttribute('position').count * 3).fill(0.95), 3));
  return [ende(-1, 0.2), ende(1, 0.24), mitte];
};
const hueftgewicht: Gewichte = ({ x, y }) => {
  // Unten schwingt der Stoff mit den Beinen mit
  const tief = 0.55 * (1 - THREE.MathUtils.smoothstep(y, 0.3, 0.52));
  const links = THREE.MathUtils.smoothstep(x, -0.16, 0.16);
  return [['hips', 1 - tief], ['upperlegl', tief * links], ['upperlegr', tief * (1 - links)]];
};

/** Helle Shorts bis zum Knie, einmal umgekrempelt. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.6, 0.12, 0.88], [0.55, 0.164, 0.94], [0.5, 0.176, 1], [0.45, 0.182, 1.04], [0.4, 0.186, 1], [0.362, 0.188, 0.72], [0.36, 0.2, 1.08], [0.318, 0.202, 1.1], [0.31, 0.196, 0.7], [0.33, 0.14, 0.45]];
  return rundum(32, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const innen = Math.max(0, -s * Math.sin(w)) * 0.034;
    const naht = Math.abs(Math.sin(w) * s - 1) < 0.012;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen + Math.sin(w * 5) * 0.004 * v), y, Math.cos(w) * r + 0.012), farbe: new THREE.Color(HOSE).multiplyScalar(hell * (1 - 0.07 * Math.sin(w * 4 + y * 20) * v) * (naht ? 0.8 : 1)) };
  });
};
const socke = (s: 1 | -1) => rundum(22, 6, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const r = [0.1, 0.114, 0.111, 0.113, 0.11, 0.108, 0.1][Math.round(v * 6)];
  return { ort: V(s * 0.18 + Math.sin(w) * r, 0.2 - v * 0.115, Math.cos(w) * r + 0.004), farbe: new THREE.Color(v > 0.12 && v < 0.4 ? 0xe8503a : 0xfbfaf5) };
});

/** Freundschaftsbänder, von jeder Reise eines. Dazu links ein geflochtenes Lederband. */
const baender = einmal(() => {
  const band = (x: number, breit: number, r: number, farben: number[], schief = 0) => {
    const f = farben.map((c) => new THREE.Color(c));
    return rundum(farben.length > 1 ? 36 : 20, 2, (u, v) => {
      const w = u * Math.PI * 2;
      const rund = Math.sin(v * Math.PI) * 0.009;
      return { ort: V(x + (v - 0.5) * breit + Math.cos(w) * schief, 1.107 + Math.cos(w) * (r + rund), Math.sin(w) * (r + rund)), farbe: f[Math.floor(u * 35.99) % f.length] };
    });
  };
  const ende = (x: number, z: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(0.007, 0.011, 0.075, 6).rotateX(0.9).translate(x, 1.107 + 0.075, z), farbe);
  return buendeln([
    band(-0.6, 0.034, 0.107, [0xe8503a, 0xe8503a, 0xf6c83a], 0.004), band(-0.642, 0.03, 0.1, [0x3f9fd8, 0xffffff], -0.004), band(-0.682, 0.034, 0.096, [0x56b46e, 0x56b46e, 0xf490b4, 0xf490b4], 0.004), ende(-0.6, 0.09, 0xf6c83a), ende(-0.68, 0.085, 0x56b46e),
    band(0.655, 0.044, 0.099, [0x6a4426, 0x8f6238], 0.003), band(0.695, 0.02, 0.094, [0xf6c83a]),
  ]);
});
const handgewicht: Gewichte = ({ x }) => [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]];

/** Schwarzes Band mit goldenem Anhänger. */
const kette = einmal(() => {
  const punkte = Array.from({ length: 24 }, (_, i) => {
    const w = (i / 24) * Math.PI * 2;
    const y = 1.222 - 0.105 * Math.max(0, Math.cos(w)) ** 3;
    const [b, t] = umfang(y);
    return V(Math.sin(w) * (b + 0.016) * (1 - 0.35 * Math.max(0, Math.cos(w)) ** 3), y, Math.cos(w) * (t + 0.022));
  });
  const z = umfang(1.1)[1] + 0.034;
  return buendeln([gefaerbt(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte, true), 56, 0.0095, 5, true), 0x2a2430, 0.9), gefaerbt(new THREE.TorusGeometry(0.03, 0.012, 7, 14).translate(0, 1.082, z), GOLD, 0.85)]);
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const seiten = [[1, 'l'], [-1, 'r']] as const;
  return {
    shirt: haut(rumpfForm(LEIB)(0, 0.01), rumpfgewicht),
    arme: seiten.map(([s, n]) => haut(arm(s, 0.13, 0.8), armgewicht(n))),
    karo: [haut(hueftwulst(), rumpfgewicht), haut(ruecken(), hueftgewicht), ...knoten().map((g) => haut(g, () => [['hips', 1]]))],
    farbig: [
      ...seiten.flatMap(([s, n]) => [
        haut(aermelrest(s), armgewicht(n)), haut(hosenbein(s), beingewicht(n)), haut(bein(s, HAUT), beingewicht(n)), haut(socke(s), beingewicht(n)), haut(schuh(s, SCHUHE), fussgewicht(n)),
      ]),
      haut(gurt(), rumpfgewicht), haut(tasche(0), () => [['hips', 1]]), haut(baender(0), handgewicht), haut(kette(0), rumpfgewicht),
    ],
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Der Koffer hängt am Griff unter der Hand. */
const kofferform = einmal(() => requisit('koffer').clone().translate(0, -0.37, 0).scale(0.66, 0.66, 0.66));
/** Ausgestreckter Finger nach oben (+y), die Hand sitzt im Ursprung. `x` versetzt ihn zur Seite. */
const fingerform = (x: number, neigung: number, lang = 0.13): THREE.BufferGeometry =>
  gefaerbt(new THREE.CapsuleGeometry(0.043, lang, 5, 10).translate(0, 0.1 + lang / 2, 0).rotateZ(neigung).translate(x, 0, 0), HAND, 0.86);
const finger = einmal(() => [fingerform(0, 0, 0.16), fingerform(0.06, -0.3, 0.16), fingerform(-0.065, 0.66, 0.11)]);
const daumenform = einmal(() => fingerform(0, 0, 0.11).scale(1.15, 1, 1.15));

const RUHIG: Haltung = {
  rechts: [[0, -0.25, -1.12], [0, -0.5, 0.1]], links: [[0, 0.02, -1.02], [0, -0.45, 0.12]], schlaeger: [0, 0.75, 0], brust: [0, 0, 0], kopf: [0, 0, 0],
};
const LAUFEN: Haltung = { ...RUHIG, rechts: [[0, -0.2, -0.98], [0, -1, 0.25]], links: [[0, 0.12, -0.92], [0, -0.35, 0.1]] };
/** Arme ausgebreitet wie Tragflächen. */
const FLIEGEN: Haltung = { rechts: [[0, 0.12, 0.08], [0, 0.05, 0]], links: [[0, 0.12, 0.08], [0, 0.05, 0]], schlaeger: [0, 1.57, 0.5], brust: [0.42, 0, 0], kopf: [-0.42, 0, 0] };
/** Zeigt die Zahl hoch über dem Kopf. */
const ZEIGEN: Haltung = { ...RUHIG, rechts: [[0, -0.3, 0.42], [0, -0.12, 0.72]], brust: [-0.04, -0.08, 0], kopf: [-0.06, 0.05, 0.08] };
const DAUMEN: Haltung = { ...RUHIG, rechts: [[0, -0.72, -0.32], [0, -0.75, 0.42]], brust: [0, 0.08, 0], kopf: [-0.05, 0, 0.1] };
/** Hand am Mund, der Kopf kommt ihr entgegen. */
const KUSS: Haltung = { ...RUHIG, rechts: [[0, -1.42, 0.24], [0, -0.95, 0.35]], brust: [0.08, 0.16, 0], kopf: [0.2, 0.06, 0.06] };
const ABLAUF: Record<string, Ablauf> = {
  // Kuss von der Hand, dann streckt sich der Arm zum Ziel
  kusshand: [
    [0, RUHIG], [0.5, KUSS],
    [1, { ...RUHIG, rechts: [[0, -1.42, 0.12], [0, -0.05, 0.05]], brust: [0.14, -0.05, 0], kopf: [-0.08, 0, 0] }],
    [1.5, { ...RUHIG, rechts: [[0, -1.1, 0.02], [0, 0.05, 0.1]], brust: [0.1, -0.12, 0], kopf: [-0.1, 0, 0.05] }],
    [2.6, RUHIG],
  ],
  // Dieselbe Geste mit großem Bogen, wie auf der Bühne
  kussschwung: [
    [0, RUHIG], [0.5, KUSS],
    [1, { ...RUHIG, rechts: [[0, -1.7, 0.3], [0, -0.2, 0.1]], brust: [0.04, 0.24, 0], kopf: [-0.05, -0.1, 0] }],
    [1.6, { ...RUHIG, rechts: [[0, 0.15, 0.3], [0, 0.1, 0.15]], brust: [-0.05, -0.42, 0], kopf: [-0.1, 0.32, 0.06] }],
    [2.7, RUHIG],
  ],
  // Ausholen wie beim Hammerwurf, dann lässt er den Griff los
  kofferwurf: [
    [0, RUHIG],
    [0.55, { ...RUHIG, rechts: [[0, -0.9, -0.2], [0, -0.3, 0.1]], links: [[0, 0.85, -0.35], [0, -0.1, 0]], schlaeger: [0, 0.6, 0.7], brust: [0.05, 0.6, 0], kopf: [0, -0.5, 0] }],
    [1, { ...RUHIG, rechts: [[0, 0.3, -0.5], [0, -0.5, 0.2]], links: [[0, -1.4, 0.22], [0, 0, 0]], schlaeger: [-1.2, 1.2, 0], brust: [0.25, -0.35, 0], kopf: [-0.15, 0.28, 0] }],
    [1.6, { ...RUHIG, rechts: [[0, 0.3, -0.6], [0, -0.5, 0.2]], links: [[0, -1.9, 0.35], [0, -0.2, 0.1]], brust: [0.3, -0.6, 0], kopf: [-0.2, 0.45, 0] }],
    [2.7, RUHIG],
  ],
  // Kopf schief, ein Auge zu, mit dem Finger auf das Ziel
  zwinkern: [
    [0, RUHIG],
    [0.5, { ...RUHIG, rechts: [[0, -1.2, 0.1], [0, -1.1, 0.7]], brust: [-0.05, 0.12, 0], kopf: [0, 0.1, 0.12] }],
    [1, { ...RUHIG, rechts: [[0, -1.2, 0.16], [0, -0.12, 0.1]], brust: [0.05, -0.06, 0], kopf: [-0.04, 0.1, 0.26] }],
    [2.1, { ...RUHIG, rechts: [[0, -1.12, 0.2], [0, -0.25, 0.3]], brust: [0.04, -0.04, 0], kopf: [-0.05, 0.1, 0.28] }],
    [2.9, RUHIG],
  ],
  zaehlen: [[0, RUHIG], [1, ZEIGEN], [3, ZEIGEN]],
  lastminute: [[0, FLIEGEN], [1, FLIEGEN], [2, RUHIG]],
};
const SCHNELL = new Set(['kusshand', 'kussschwung', 'kofferwurf']);
/** Alle paar Sekunden zwinkert er von allein, wenn gerade nichts los ist. */
const [ZWINKERPAUSE, ZWINKERZEIT] = [6.5, 0.5];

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#c9b48c' }),
    shirt: reiseshirt(HAUT), arm: drachen(HAUT, false), karo: karo(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), shirt: toonStoff({ map: texturen.shirt }),
    arm: toonStoff({ map: texturen.arm }), karo: toonStoff({ map: texturen.karo, farbig: true, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
    return n;
  };
  const { fest, auge } = gesichtsnetze(modelle);
  fest.forEach((f) => haut(f, stoffe.kopf));
  const offenesAuge = haut(auge, stoffe.kopf);
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.shirt, stoffe.shirt);
  g.arme.forEach((f) => haut(f, stoffe.arm));
  g.karo.forEach((f) => haut(f, stoffe.karo));
  g.farbig.forEach((f) => haut(f, farbig));

  const netz = (f: THREE.BufferGeometry, name = '') => {
    const n = new THREE.Mesh(f, farbig);
    n.name = name;
    return n;
  };
  const { oben, unten } = haare(modelle);
  const [locken, zu, offen, haube] = [netz(oben, 'Locken'), netz(zwinkern(modelle), 'Zwinkern'), netz(brauen(modelle)), netz(helm(modelle), 'Helm')];
  modell.getObjectByName('head')!.add(netz(kopfschmuck(modelle)), netz(unten), locken, zu, offen, haube);
  const [koffer, daumen, zeiger] = [netz(kofferform(0), 'Koffer'), netz(daumenform(0), 'Daumen'), new THREE.Group()];
  const zahlen = finger(0).map((f, i) => netz(f, `Finger ${i + 1}`));
  zeiger.add(...zahlen);
  modell.getObjectByName('handslotl')!.add(koffer);
  modell.getObjectByName('handslotr')!.add(daumen, zeiger);

  const zusatz = zusatzFuer(modell, skelett);
  const [armL, armR] = (['l', 'r'] as const).map((s) => ({ oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];

  let jetzt = RUHIG;
  let zeit = 0;
  const stark = { arme: 1, wach: 1 };
  const wach = (l: Lage) => !l.gefallen && !l.betaeubt;
  const kneift = (l: Lage, handlung: string | null) => wach(l) && (handlung === 'zwinkern' || (!handlung && !l.laeuft && !l.siegt && zeit % ZWINKERPAUSE > ZWINKERPAUSE - ZWINKERZEIT));
  const fliegt = (l: Lage, handlung: string | null) => !l.gefallen && (l.springt || handlung === 'lastminute');
  const zaehlt = (l: Lage, handlung: string | null) => (!wach(l) ? 0 : l.zaehlt && (!handlung || handlung === 'zaehlen') ? l.zaehlt : handlung === 'zaehlen' ? 1 : 0);
  const jubelt = (l: Lage, handlung: string | null) => !l.gefallen && (l.siegt || handlung === 'jubel');
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: zu, zeigen: kneift }, { teil: offenesAuge, zeigen: (l, h) => !kneift(l, h) }, { teil: offen, zeigen: (l, h) => !kneift(l, h) },
      { teil: haube, zeigen: fliegt }, { teil: locken, zeigen: (l, h) => !fliegt(l, h) },
      // Geworfen ist geworfen: Der nächste Koffer kommt erst mit der Abklingzeit
      { teil: koffer, zeigen: (l, h, getroffen) => !l.gefallen && !l.siegt && (h === 'kofferwurf' ? !getroffen : l.qBereit) },
      { teil: daumen, zeigen: jubelt },
      ...zahlen.map((teil, i) => ({ teil, zeigen: (l: Lage, h: string | null) => zaehlt(l, h) > i || (i === 0 && h === 'zwinkern' && !l.gefallen) })),
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const weich = (ist: number, ziel: number, schnell = 16) => ist + (ziel - ist) * (1 - Math.exp(-dt * schnell));
      const ablauf = handlung ? ABLAUF[handlung] : undefined;
      const ruft = zaehlt(l, handlung) > 0;
      const ziel = fliegt(l, handlung) ? FLIEGEN : ruft && !SCHNELL.has(handlung!) ? ZEIGEN : ablauf ? haltungBei(ablauf, fortschritt) : jubelt(l, handlung) ? DAUMEN : l.laeuft ? LAUFEN : RUHIG;
      // Würfe folgen den Schlüsselbildern genau, sonst gleitet er in die neue Haltung
      jetzt = mischen(jetzt, ziel, 1 - Math.exp(-dt * (!ablauf ? 11 : SCHNELL.has(handlung!) ? 60 : 30)));
      const frei = !!ablauf || jubelt(l, handlung) || fliegt(l, handlung) || (!handlung && !l.betaeubt && !l.getragen && l.fliegt === null);
      stark.arme = weich(stark.arme, Number(frei), 14);
      stark.wach = weich(stark.wach, Number(!l.gefallen));
      const arme = stark.arme * stark.wach;

      const lauf = l.laeuft && !ruft ? Math.sin(zeit * 11) : Math.sin(zeit * 2.2) * 0.1;
      const [[ro, ru], [lo, lu]] = [jetzt.rechts, jetzt.links];
      armR.oben.stellen(armdrehung(-1, [ro[0], ro[1] + lauf * 0.34, ro[2]]), arme);
      armR.unten.stellen(armdrehung(-1, ru), arme);
      // Mit Gepäck schwingt der Arm weniger
      armL.oben.stellen(armdrehung(1, [lo[0], lo[1] - lauf * (koffer.visible ? 0.12 : 0.34), lo[2]]), arme);
      armL.unten.stellen(armdrehung(1, lu), arme);
      brust.drehen(jetzt.brust[0] * stark.wach, jetzt.brust[1] * stark.wach, jetzt.brust[2] * stark.wach);
      genick.drehen(jetzt.kopf[0] * stark.wach, jetzt.kopf[1] * stark.wach, jetzt.kopf[2] * stark.wach);

      if (koffer.visible) ausrichten(modell, koffer, [jetzt.schlaeger[0] + lauf * 0.1, jetzt.schlaeger[1], jetzt.schlaeger[2]], arme);
      if (daumen.visible) ausrichten(modell, daumen, [0, 0, 0.12]);
      // Zählen: Finger nach oben. Zwinkern: Finger auf das Ziel
      if (zahlen[0].visible) ausrichten(modell, zeiger, handlung === 'zwinkern' ? [1.45, 0, 0] : [0, 0, 0]);
    },
  };
}

export const tim: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
