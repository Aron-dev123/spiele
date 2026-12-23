import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { drachen } from './adi-stoffe';
import { V, quader } from './bauteile';
import { KOPFMITTE, type Kopfform, RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale } from './form';
import type { Aussehen, Koerper } from './index';
import { laufhemd, startnummer } from './janik-stoffe';
import { type Profil, arm, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { haaransatz, kopfformen } from './kopf';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f3c0a0';
const HAND = '#f7cfb3';
const BART = 0x4c3022;
const HOSE = 0x1b2b40;
const LEUCHTGELB = 0xd8f23a;
const TUERKIS = 0x17b3a4;

// ---------- Kopf ----------

/** Wo die Glatze unten endet: über den Brauen, vor den Ohren, im Nacken. */
const ansatz = haaransatz([[0, 19], [40, 19], [62, 14], [74, 4], [84, -5], [98, -9], [110, -20], [146, -28], [180, -32]]);
const hoehenwinkel = (p: THREE.Vector3) => Math.atan2(p.y - KOPFMITTE.y, Math.hypot(p.x, p.z)) / RAD;
const seitenwinkel = (p: THREE.Vector3) => Math.atan2(p.x, p.z) / RAD;
/** Stelle in der Farbtabelle, aus der die Haut kommt. Je größer `dunkel`, desto dunkler. */
const hautfeld = (dunkel: number): [number, number] => [0.5 / 8, dunkel / 4];
const HELL = 0.38;

/** Gesicht und Hinterkopf bis zum Rand der Glatze. Nach oben läuft die Haut in einen einzigen Ton aus, damit man keinen Übergang sieht. */
const gesichtsform = einmal((modelle: Modelle): THREE.BufferGeometry[] => {
  const unterhalb = (m: THREE.Vector3, rand: number) => hoehenwinkel(m) < ansatz(seitenwinkel(m)) + rand;
  const ritter = dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld, m) => feld === '2,0' || (feld === '0,0' && unterhalb(m, 5)));
  const nacken = dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Head').geometry, (feld, m) => feld === '0,0' && Math.abs(m.x) < 0.47 && m.z < 0.2 && unterhalb(m, 5));
  const [v, r, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const [g, tiefer] of [[ritter, 0], [nacken, 0.02]] as const) {
    const [p, n, uv] = [g.getAttribute('position').clone(), g.getAttribute('normal').clone(), g.getAttribute('uv').clone()];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (uv.getX(i) < 1 / 8 && uv.getY(i) < 1 / 4) {
        const [x, y] = hautfeld(HELL);
        const oben = THREE.MathUtils.smoothstep(hoehenwinkel(v), -16, 6);
        uv.setXY(i, THREE.MathUtils.lerp(uv.getX(i), x, oben), THREE.MathUtils.lerp(uv.getY(i), y, oben));
      }
      w.fromBufferAttribute(n, i);
      const [hoch, seite] = [hoehenwinkel(v), Math.abs(seitenwinkel(v))];
      r.copy(v).sub(KOPFMITTE).normalize();
      // Zum Rand hin zeigt die Fläche dorthin, wohin auch die Kuppel zeigt. Darüber taucht sie unter ihr weg
      p.setXYZ(i, ...v.addScaledVector(w, -tiefer).addScaledVector(r, -0.06 * THREE.MathUtils.smoothstep(hoch, ansatz(seite) - 1, ansatz(seite) + 3)).toArray());
      if (uv.getX(i) >= 1 / 8 || (Math.abs(v.x) > 0.44 && Math.abs(v.z + 0.01) < 0.075 && v.y < 1.69)) continue;
      const tief = ansatz(seite) - THREE.MathUtils.lerp(13, 40, THREE.MathUtils.smoothstep(seite, 28, 60));
      n.setXYZ(i, ...w.lerp(r, THREE.MathUtils.smoothstep(hoch, tief, ansatz(seite) - 1)).normalize().toArray());
    }
    g.setAttribute('position', p);
    g.setAttribute('normal', n);
    g.setAttribute('uv', uv);
  }
  return [ritter, nacken];
});

/** Blank polierter Schädel, eiförmig und höher als bei den anderen. An den Seiten ein Hauch rasierter Haare. */
const kuppel = einmal((modelle: Modelle): Kopfform => {
  const HOCH = 0.54;
  const { gesicht, schaedel: hinten } = kopfformen(modelle);
  // Vorn und an der Schläfe sitzt der Rand auf dem Gesicht, dahinter auf dem Schädel
  const schaedel: Kopfform = (seite, hoch) => {
    const s = Math.abs(((seite + 540) % 360) - 180);
    return THREE.MathUtils.lerp(gesicht(seite, hoch), hinten(seite, hoch), THREE.MathUtils.smoothstep(s, 64, 76));
  };
  const rand = (seite: number): number => {
    let r = 0;
    for (let d = -12; d <= 12; d += 3) r += schaedel(seite + d, ansatz(seite)) / 9;
    return r;
  };
  return (seite: number, hoch: number): number => {
    const h0 = ansatz(seite);
    const [r0, s0, c0] = [rand(seite), Math.sin(h0 * RAD), Math.cos(h0 * RAD)];
    // Ellipsoid, das am Rand genau auf der Haut aufsitzt
    const q = Math.max(1, (1 / r0 ** 2 - (s0 / HOCH) ** 2) / c0 ** 2);
    const [s, c] = [Math.sin(hoch * RAD), Math.cos(hoch * RAD)];
    const ei = 1 / Math.sqrt(q * c * c + (s / HOCH) ** 2);
    return THREE.MathUtils.lerp(schaedel(seite, hoch), ei, THREE.MathUtils.smoothstep(hoch - h0, 0, 7));
  };
});
const glatze = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const form = kuppel(modelle);
  const uv: [number, number][] = [];
  const g = schale(form, 96, 30, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite) - 2;
    const hoch = unten + (90 - unten) * v;
    const s = Math.abs(((seite + 540) % 360) - 180);
    const rasiert = THREE.MathUtils.smoothstep(s, 58, 100) * (1 - THREE.MathUtils.smoothstep(hoch, 18, 52)) * Math.min(1, v * 4);
    uv.push(hautfeld(HELL + 0.12 * rasiert));
    return { seite, hoch, dicke: 0.012 * THREE.MathUtils.smoothstep(v, 0, 0.06) - 0.006, farbe: new THREE.Color(1, 1, 1) };
  });
  // Am Rand dieselbe Lichtrichtung wie im Gesicht, damit kein Übergang zu sehen ist
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  const [r, w] = [new THREE.Vector3(), new THREE.Vector3()];
  uv.forEach(([x, y], i) => {
    g.getAttribute('uv').setXY(i, x, y);
    r.fromBufferAttribute(p, i).sub(KOPFMITTE);
    const ueber = hoehenwinkel(w.copy(r).add(KOPFMITTE)) - ansatz(seitenwinkel(r));
    w.fromBufferAttribute(n, i).lerp(r.normalize(), 1 - THREE.MathUtils.smoothstep(ueber, 4, 26)).normalize();
    n.setXYZ(i, w.x, w.y, w.z);
  });
  return g.translate(0, -1.241, 0);
});

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht } = kopfformen(modelle);
  const haut = new THREE.Color(HAUT);
  const teile: THREE.BufferGeometry[] = [];

  // Lichtflecken auf der Politur: ein großer, gebogen wie ein Fenster, und ein kleiner daneben
  const form = kuppel(modelle);
  for (const [seite, hoch, breit, lang] of [[-36, 50, 15, 7.5], [-12, 55.5, 4.5, 4.5]]) {
    teile.push(gitter(32, 6, (u, v) => {
      const w = u * Math.PI * 2;
      const [ds, dh] = [Math.cos(w) * v * breit, Math.sin(w) * v * lang];
      return { ort: aufKopf(form, seite + ds / Math.cos((hoch + dh) * RAD), hoch + dh - (ds / breit) ** 2 * 2.5, 0.009), farbe: new THREE.Color(1, 1, 1) };
    }));
  }

  // Kräftige, gerade Brauen
  const braue = new THREE.Color(0x54392a);
  for (const s of [-1, 1]) {
    teile.push(schale(gesicht, 14, 5, (u, v) => {
      const rund = Math.min(1, u * 7, (1 - u) * 3.4) * Math.min(1, v * 4, (1 - v) * 4);
      const hoch = 9.4 + 2 * Math.sin(Math.min(1, u * 1.25) * 1.9) - u * u * 3.2 + (0.5 - v) * -(5.6 - u * 2.6);
      return { seite: s * (8.5 + u * 29), hoch, dicke: 0.034 * Math.sqrt(Math.max(0, rund)) - 0.002, farbe: braue.clone().multiplyScalar(0.94 + 0.16 * v) };
    }));
  }

  // Kurzer Vollbart: am Kiefer dicht, zu den Koteletten dünner, um den Mund herum geschlossen
  const bart = new THREE.Color(BART);
  teile.push(schale(gesicht, 64, 22, (u, v) => {
    const seite = (u - 0.5) * 158;
    const s = Math.abs(seite);
    const oben = s < 24 ? -15.5 - s * 0.12 : s < 50 ? -18.4 - THREE.MathUtils.smoothstep(s, 24, 48) * 11 : -29.4 + THREE.MathUtils.smoothstep(s, 50, 79) * 26;
    const unten = -58 + Math.max(0, s - 40) * 0.5;
    const hoch = oben + (unten - oben) * v;
    const mund = Math.max(0, 1 - ((seite / 22) ** 2 + ((hoch + 29 - (seite / 22) ** 2 * 3.4) / 6.6) ** 2));
    // Unter der Lippe zwei kleine kahle Stellen
    const fleck = Math.exp(-(((s - 9) / 6) ** 2) - ((hoch + 38.5) / 3.2) ** 2);
    const saum = Math.min(1, (u < 0.5 ? u : 1 - u) * 14, v * 6, (1 - v) * 5);
    const kinn = Math.exp(-((seite / 48) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 30, 46);
    const stoppel = 0.005 * Math.sin(seite * 1.1 + hoch * 0.6) * Math.sin(hoch * 1.1 - seite * 0.24);
    const duenn = 1 - 0.45 * THREE.MathUtils.smoothstep(s, 52, 78);
    return {
      seite, hoch, dicke: mund > 0.02 ? -0.02 : (0.022 + 0.03 * kinn + stoppel) * duenn * Math.max(0, saum) * (1 - 0.5 * fleck) - 0.003,
      farbe: bart.clone().multiplyScalar(1 + stoppel * 18 - v * 0.14).lerp(haut, Math.min(0.75, 0.08 * (1 - kinn) + 0.4 * fleck)),
    };
  }));
  // Offenes Lachen mit einer Reihe Zähne
  const [zahn, lippe] = [0xfffaf0, 0xc0705f].map((f) => new THREE.Color(f));
  teile.push(gitter(22, 7, (u, v) => {
    const s = (u - 0.5) * 2;
    const [oben, unten] = [-26 + s * s * 5.2, -35 + s * s * 13.4];
    const rand = Math.min(v, 1 - v, (1 - Math.abs(s)) * 1.4) < 0.15;
    return { ort: aufKopf(gesicht, s * 19, oben + (unten - oben) * v, rand ? 0.016 : 0.02), farbe: rand ? lippe : zahn };
  }));
  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Pik als flaches Zeichen. */
const pik = (g: number): THREE.BufferGeometry => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.55 * g);
  s.bezierCurveTo(0.12 * g, 0.3 * g, 0.5 * g, 0.12 * g, 0.5 * g, -0.12 * g);
  s.bezierCurveTo(0.5 * g, -0.42 * g, 0.14 * g, -0.4 * g, 0.05 * g, -0.2 * g);
  s.lineTo(0.16 * g, -0.55 * g);
  s.lineTo(-0.16 * g, -0.55 * g);
  s.lineTo(-0.05 * g, -0.2 * g);
  s.bezierCurveTo(-0.14 * g, -0.4 * g, -0.5 * g, -0.42 * g, -0.5 * g, -0.12 * g);
  s.bezierCurveTo(-0.5 * g, 0.12 * g, -0.12 * g, 0.3 * g, 0, 0.55 * g);
  return new THREE.ShapeGeometry(s, 5);
};

/** Schlank, das Hemd liegt an und hängt unten locker über der Hose. */
const LAEUFER: Profil = [
  [1.27, 0.1, 0.1], [1.215, 0.17, 0.15], [1.16, 0.265, 0.196], [1.09, 0.335, 0.242], [0.99, 0.352, 0.268], [0.88, 0.338, 0.264], [0.75, 0.322, 0.256], [0.62, 0.332, 0.266], [0.52, 0.348, 0.282],
];
const umfang = umfangVon(LAEUFER);

/** Startnummer auf Bauch oder Rücken, folgt der Rundung und steht an den Ecken etwas ab. */
const nummer = (hinten: boolean): THREE.BufferGeometry => gitter(14, 8, (u, v) => {
  const w = (0.5 - u) * 66 * RAD + (hinten ? Math.PI : 0);
  const y = (hinten ? 1.04 : 0.985) - v * 0.27;
  const [b, t] = umfang(y);
  const ecke = (Math.abs(u - 0.5) * 2) ** 4 * (Math.abs(v - 0.5) * 2) ** 2 * 0.022;
  return { ort: V(Math.sin(w) * (b + 0.03 + ecke), y, Math.cos(w) * (t + 0.034 + ecke)), farbe: new THREE.Color(1, 1, 1) };
});

/** Kurze Laufhose mit geschlitzter Seite und leuchtendem Rand. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.6, 0.12, 0.9], [0.55, 0.166, 0.96], [0.5, 0.182, 1], [0.45, 0.19, 1.06], [0.405, 0.196, 1.14], [0.392, 0.194, 0.7], [0.42, 0.13, 0.4]];
  return rundum(32, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const i = Math.round(v * (profil.length - 1));
    const [y, r, hell] = profil[i];
    const aussen = Math.exp(-(((w - (s * Math.PI) / 2) / 0.3) ** 2));
    const innen = Math.max(0, -s * Math.sin(w)) * 0.034;
    // Der Schlitz zieht den Saum an der Außenseite nach oben
    const hoch = aussen * 0.055 * THREE.MathUtils.smoothstep(v, 0.3, 0.7);
    const rand = i === 4 || i === 5;
    return {
      ort: V(s * 0.18 + Math.sin(w) * (r - innen + Math.sin(w * 5) * 0.004 * v), y + hoch, Math.cos(w) * r + 0.012),
      farbe: new THREE.Color(rand ? LEUCHTGELB : HOSE).multiplyScalar(rand ? 0.95 : hell * (1 - 0.1 * Math.sin(w * 4) * v)),
    };
  });
};
/** Kräftige Läuferwade. */
const BEIN: [number, number][] = [[0.5, 0.14], [0.42, 0.138], [0.35, 0.128], [0.3, 0.133], [0.25, 0.136], [0.2, 0.12], [0.15, 0.102], [0.1, 0.094]];
const bein = (s: 1 | -1) => rundum(24, 24, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.5 - 0.4 * v;
  let i = 1;
  while (i < BEIN.length - 1 && y < BEIN[i][0]) i++;
  const [a, b] = [BEIN[i - 1], BEIN[i]];
  const t = THREE.MathUtils.smoothstep((a[0] - y) / (a[0] - b[0]), 0, 1);
  const r = a[1] + (b[1] - a[1]) * t;
  const wade = Math.exp(-(((y - 0.26) / 0.06) ** 2)) * Math.max(0, -Math.cos(w)) * 0.022;
  const knie = Math.exp(-(((y - 0.365) / 0.03) ** 2)) * Math.max(0, Math.cos(w)) ** 3 * 0.012;
  return { ort: V(s * 0.18 + Math.sin(w) * r, y, Math.cos(w) * (r + wade + knie) + 0.006), farbe: new THREE.Color(HAUT).multiplyScalar(1 - 0.1 * Math.max(0, -s * Math.sin(w))) };
});
const socke = (s: 1 | -1) => rundum(22, 6, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const r = [0.1, 0.113, 0.11, 0.112, 0.11, 0.108, 0.1][Math.round(v * 6)];
  const streifen = v > 0.3 && v < 0.55;
  return { ort: V(s * 0.18 + Math.sin(w) * r, 0.205 - v * 0.12, Math.cos(w) * r + 0.004), farbe: new THREE.Color(streifen ? TUERKIS : 0xfbfaf5) };
});

/** Laufschuh: dicke helle Sohle, vorn hochgebogen, leuchtendes Obermaterial, dunkle Ferse, Schnürung. */
const schuh = (s: 1 | -1): THREE.BufferGeometry => {
  const [hinten, vorn] = [-0.145, 0.3];
  const breite = (t: number) => (0.084 + 0.034 * Math.exp(-(((t - 0.68) / 0.24) ** 2))) * Math.min(1, Math.sqrt(t * 9), Math.sqrt((1 - t) * 5));
  const spitze = (t: number) => 0.045 * THREE.MathUtils.smoothstep(t, 0.72, 1) + 0.012 * (1 - THREE.MathUtils.smoothstep(t, 0, 0.12));
  const mitte = (t: number) => s * (0.172 + 0.012 * Math.sin(t * Math.PI));
  const [weiss, gelb, tuerkis, dunkel] = [0xffffff, LEUCHTGELB, TUERKIS, 0x16324a].map((f) => new THREE.Color(f));
  const sohle = rundum(28, 20, (u, v) => {
    const w = u * Math.PI * 2;
    const b = breite(v) + 0.014;
    const [x, y] = [Math.sin(w), Math.cos(w)];
    const eckig = 1 / Math.max(Math.abs(x) ** 0.6, Math.abs(y) ** 0.6, 0.72);
    return { ort: V(mitte(v) + x * b * Math.min(1.05, eckig * 0.9), 0.036 + spitze(v) + y * 0.034, hinten + (vorn - hinten) * v), farbe: y < -0.55 ? dunkel : Math.abs(y) < 0.2 ? tuerkis : weiss };
  });
  const oben = gitter(22, 24, (u, v) => {
    const w = (u - 0.5) * Math.PI;
    const hoehe = 0.068 + 0.09 * (1 - THREE.MathUtils.smoothstep(v, 0.4, 0.82)) + 0.012 * (1 - THREE.MathUtils.smoothstep(v, 0, 0.12));
    const b = breite(v);
    const zunge = v > 0.36 && v < 0.7 && Math.abs(w) < 0.42;
    const schnur = zunge && Math.sin(v * 120) > 0;
    const seite = Math.abs(w) > 0.85 && Math.abs(v - 0.5 - (Math.PI / 2 - Math.abs(w)) * 0.32) < 0.06;
    return {
      ort: V(mitte(v) + Math.sin(w) * b, 0.055 + spitze(v) + Math.max(0, Math.cos(w)) ** 0.75 * hoehe + (schnur ? 0.006 : 0), hinten + 0.006 + (vorn - hinten - 0.014) * v),
      farbe: schnur ? weiss : zunge ? dunkel : v < 0.13 ? tuerkis : seite ? dunkel : gelb,
    };
  });
  return buendeln([sohle, oben]);
};
const fussgewicht = (s: 'l' | 'r'): Gewichte => ({ z }) => {
  const zehen = THREE.MathUtils.smoothstep(z, 0.08, 0.17);
  return [[`foot${s}`, 1 - zehen], [`toes${s}`, zehen]];
};

/** Laufuhr links, Schweißband rechts. */
const handgelenk = einmal(() => {
  const y = 1.107;
  const band = (x: number, breit: number, r: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(r, r, breit, 22, 1, true).rotateZ(Math.PI / 2).translate(x, y, 0), farbe, 0.8);
  return buendeln([
    band(0.69, 0.055, 0.094, 0x20242e), quader(0.1, 0.034, 0.112, 0.69, y + 0.1, 0, 0x20242e, 0.014), quader(0.07, 0.01, 0.082, 0.69, y + 0.118, 0, 0xd8f23a, 0.003),
    quader(0.012, 0.006, 0.05, 0.704, y + 0.1245, 0, 0x20242e, 0.001), quader(0.012, 0.006, 0.05, 0.676, y + 0.1245, 0, 0x20242e, 0.001),
    band(-0.66, 0.1, 0.1, LEUCHTGELB), band(-0.66, 0.028, 0.103, 0xffffff),
  ]);
});

/** Zwei Spielkarten im Hosenbund. Für alle Fälle. */
const karten = einmal(() => buendeln([[-0.025, 0.24, 0xd0332e], [0.03, -0.14, 0x20242e]].flatMap(([x, schief, farbe], i) => {
  const zeichen = (g: number, zx: number, zy: number) => (i ? pik(g) : new THREE.PlaneGeometry(g * 0.72, g * 0.72).rotateZ(Math.PI / 4)).translate(zx, zy, 0.006);
  return [quader(0.135, 0.2, 0.008, 0, 0, 0, 0xfffdf6, 0.003), gefaerbt(zeichen(0.075, 0.004, -0.004), farbe, 1), gefaerbt(zeichen(0.034, -0.044, 0.072), farbe, 1), gefaerbt(zeichen(0.034, 0.044, -0.072), farbe, 1)]
    .map((g) => g.rotateZ(schief).translate(x, 0, i * 0.014).rotateY(-0.95).translate(-0.3, 0.6, 0.21));
})));

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const je = <T>(f: (s: 1 | -1, n: 'l' | 'r') => T) => ({ l: f(1, 'l'), r: f(-1, 'r') });
  return {
    hemd: haut(rumpfForm(LAEUFER)(0, 0.012), rumpfgewicht),
    nummern: [false, true].map((h) => haut(nummer(h), rumpfgewicht)),
    arme: je((s, n) => haut(arm(s, 0.13, 0.8), armgewicht(n))),
    hose: je((s, n) => haut(hosenbein(s), beingewicht(n))),
    beine: je((s, n) => haut(bein(s), beingewicht(n))),
    socken: je((s, n) => haut(socke(s), beingewicht(n))),
    schuhe: je((s, n) => haut(schuh(s), fussgewicht(n))),
    karten: haut(karten(0), () => [['hips', 1]]),
    handgelenk: haut(handgelenk(0), ({ x }) => [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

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
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#1b2b40' }),
    hemd: laufhemd(HAUT), nummer: startnummer(), arm: drachen(HAUT, false),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf, beidseitig: true }), barbar: toonStoff({ map: texturen.barbar }), arm: toonStoff({ map: texturen.arm }),
    hemd: toonStoff({ map: texturen.hemd, beidseitig: true }), nummer: toonStoff({ map: texturen.nummer, beidseitig: true }),
  };
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const g = koerperteile(modelle);
  const haut = (form: THREE.BufferGeometry, stoff: THREE.Material) => {
    const n = new THREE.SkinnedMesh(form, stoff);
    n.bind(skelett, bindung);
    modell.add(n);
  };
  gesichtsform(modelle).forEach((f) => haut(f, stoffe.kopf));
  [...g.haende, g.huefte].forEach((f) => haut(f, stoffe.barbar));
  haut(g.hemd, stoffe.hemd);
  for (const f of g.nummern) haut(f, stoffe.nummer);
  for (const s of ['l', 'r'] as const) {
    haut(g.arme[s], stoffe.arm);
    for (const f of [g.beine[s], g.hose[s], g.socken[s], g.schuhe[s]]) haut(f, farbig);
  }
  haut(g.karten, farbig);
  haut(g.handgelenk, farbig);
  const kopf = modell.getObjectByName('head')!;
  kopf.add(new THREE.Mesh(glatze(modelle), stoffe.kopf), new THREE.Mesh(kopfschmuck(modelle), farbig));

  const zusatz = zusatzFuer(modell, skelett);
  const arme = (['l', 'r'] as const).map((s) => ({ s: s === 'l' ? 1 : -1, oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];
  const d = new THREE.Quaternion();
  const winkel = new THREE.Euler();
  const drehung = (x: number, y: number, z: number) => d.setFromEuler(winkel.set(x, y, z, 'YXZ'));
  const haltung = { neigen: 0, schuss: 0, jubel: 0, sprint: 0 };
  let zeit = 0;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const ueberblenden = (was: keyof typeof haltung, ziel: number, schnell = 20) => (haltung[was] += ((l.gefallen ? 0 : ziel) - haltung[was]) * (1 - Math.exp(-dt * schnell)));
      const neigen = ueberblenden('neigen', Number(handlung === 'verneigen' && fortschritt < 3), 26);
      const schuss = ueberblenden('schuss', Number(handlung === 'startschuss' && fortschritt < 2.6), 26);
      const jubel = ueberblenden('jubel', Number(l.siegt || handlung === 'jubel'), 9);
      // Je schneller er läuft, desto weiter lehnt er sich nach vorn
      const sprint = ueberblenden('sprint', handlung === 'sprint' ? 1 : l.laeuft ? THREE.MathUtils.smoothstep(l.tempo, 5.2, 9) * 0.9 : 0, 12);

      // Kurz aufrichten, dann senkt sich die Glatze zum Gegner
      const senken = fortschritt < 0.45 ? -0.25 * Math.sin((fortschritt / 0.45) * Math.PI * 0.5) : THREE.MathUtils.lerp(-0.25, 1, THREE.MathUtils.smoothstep(fortschritt, 0.45, 1));
      brust.drehen(neigen * senken * 0.62 + sprint * 0.3 - jubel * 0.08, 0, 0);
      genick.drehen(neigen * senken * 0.72 - sprint * 0.2 - schuss * 0.14 - jubel * 0.14, 0, jubel * Math.sin(zeit * 7) * 0.05);
      for (const a of arme) {
        if (neigen > 0.01) {
          a.oben.stellen(drehung(0, a.s * 0.5, a.s * -0.7), neigen * 0.85);
          a.unten.stellen(drehung(0, a.s * -0.7, 0), neigen * 0.85);
        } else if (schuss > 0.01 && a.s < 0) {
          a.oben.stellen(drehung(0, a.s * -0.25, a.s * 1.12), schuss);
          a.unten.stellen(drehung(0, 0, a.s * 0.2), schuss);
        } else if (jubel > 0.01) {
          // Beide Arme hoch wie beim Zieleinlauf
          a.oben.stellen(drehung(0, a.s * -0.3, a.s * (0.86 + Math.sin(zeit * 8) * 0.1)), jubel);
          a.unten.stellen(drehung(0, 0, a.s * 0.3), jubel);
        }
      }
    },
  };
}

export const janik: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
