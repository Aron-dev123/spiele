import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import { aermel, drachen, tanktop, weste } from './adi-stoffe';
import { V, glut, glutstoff, quader, rohr, zigarette } from './bauteile';
import { KOPFMITTE, RAD, aufKopf, buendeln, gefaerbt, gitter, kopfAbtasten, rundum, schale, straehne } from './form';
import type { Aussehen, Koerper, Lage } from './index';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, ansetzen, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAAR = 0x2b2024;
const HAUT = '#eab38c';
/** Die Hände holen sich ihre Farbe aus dem dunklen Ende des Verlaufs. */
const HAND = '#f4c9a8';
const SILBER = 0xd5dae4;
const FARBE = { orange: 0xf07a1c, rot: 0xd22a2a, weiss: 0xfdf6ea, schoko: 0x5a3322, neon: 0xffa030 };

// ---------- Kopf ----------

/** Haaransatz: hohe Stirn, Koteletten vor dem Ohr, Bogen ums Ohr, im Nacken tief. */
function ansatz(seite: number): number {
  const s = Math.abs(((seite + 540) % 360) - 180);
  const punkte: [number, number][] = [[0, 35], [30, 36], [48, 27], [60, 22], [68, -6], [80, -8], [86, 12], [104, 14], [116, -4], [135, -24], [180, -30]];
  for (let i = 1; i < punkte.length; i++) {
    const [[a, x], [b, y]] = [punkte[i - 1], punkte[i]];
    if (s <= b) return x + (y - x) * THREE.MathUtils.smoothstep((s - a) / (b - a), 0, 1);
  }
  return -30;
}

const kopfformen = einmal((modelle: Modelle) => {
  const ritter = dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld) => feld === '0,0');
  const barbar = dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Head').geometry, (feld) => feld === '0,0');
  return {
    gesicht: kopfAbtasten(ritter, (m) => Math.abs(m.x) < 0.47),
    schaedel: kopfAbtasten(barbar, (m) => Math.abs(m.x) < 0.47 && !(m.z > 0.42 && m.y < 1.72)),
  };
});

/** Haare, Schnurrbart und Ohrringe in einem Netz. */
const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile: THREE.BufferGeometry[] = [];
  const dunkel = new THREE.Color(HAAR);
  const hell = new THREE.Color(0x6b4c46);
  const geschoren = new THREE.Color(0x9a705c);

  // Straff nach hinten: Die Rillen laufen von der Stirn über den Kopf, an den Seiten ist es kurz geschoren
  teile.push(schale(schaedel, 88, 15, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const [x, y] = [Math.sin(seite * RAD) * Math.cos(hoch * RAD), Math.sin(hoch * RAD)];
    const oben = THREE.MathUtils.smoothstep(y, 0.28, 0.52);
    const rille = Math.cos(x * 34 + Math.sin(seite * RAD) * 0.6);
    const saum = Math.min(1, v * 9);
    const glanz = Math.max(0, 1 - Math.abs(hoch - 60) / 16) * oben * Math.max(0, Math.cos(seite * RAD) * 0.5 + 0.6);
    return {
      seite, hoch, dicke: (0.013 + oben * (0.045 + rille * 0.012)) * saum - 0.006 * (1 - saum),
      farbe: dunkel.clone().multiplyScalar(0.85 + 0.35 * oben + rille * 0.18 * oben).lerp(geschoren, (1 - oben) * 0.42).lerp(hell, Math.min(0.5, glanz * (0.45 + 0.35 * rille))),
    };
  }));
  // Kleiner Zopf am Hinterkopf
  const zopf = aufKopf(schaedel, 180, 30, 0.03);
  const knoten = new THREE.SphereGeometry(0.125, 12, 10).scale(1, 0.92, 0.85);
  teile.push(gefaerbt(knoten.translate(zopf.x, zopf.y + 0.03, zopf.z - 0.075), 0x33262a, 0.7));
  teile.push(gefaerbt(new THREE.TorusGeometry(0.085, 0.024, 8, 16).rotateX(0.45).translate(zopf.x, zopf.y + 0.01, zopf.z - 0.005), FARBE.orange));
  for (const [x, y, z, dick] of [[0, -0.2, -0.1, 0.06], [0.07, -0.17, -0.07, 0.045], [-0.08, -0.16, -0.08, 0.045]]) {
    const von = zopf.clone().add(V(x * 0.3, -0.02, -0.12));
    teile.push(straehne(von, von.clone().add(V(x, y, z)), dick, HAAR, V(0, 0.02, -0.06)));
  }

  // Kräftiger Schnurrbart: in der Mitte geteilt, die Enden biegen sich nach unten
  teile.push(schale(gesicht, 40, 9, (u, v) => {
    const s = u * 2 - 1;
    const a = Math.abs(s);
    const breit = Math.sqrt(Math.max(0, 1 - a ** 3.2));
    const mitte = -17.2 + 1.6 * Math.sin(a * 2.6) - 7.5 * a ** 2.6;
    const hoch = mitte + (0.5 - v) * 2 * (4.4 * breit + 0.3);
    const rund = Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 2));
    const haarig = Math.sin(s * 46 + v * 5) * 0.006;
    const kerbe = Math.exp(-((s / 0.05) ** 2));
    return {
      seite: s * 30, hoch, dicke: (0.028 + 0.062 * breit * rund + haarig) * (1 - 0.45 * kerbe) * Math.min(1, breit * 3) - 0.004,
      farbe: dunkel.clone().multiplyScalar(0.95 + rund * 0.55 * (1 - v * 0.6) + haarig * 40),
    };
  }));

  // Ohrringe
  for (const s of [-1, 1]) {
    teile.push(gefaerbt(new THREE.TorusGeometry(0.045, 0.014, 8, 14).rotateY(Math.PI / 2 + s * 0.35).translate(s * 0.53, 1.475, 0.03), SILBER, 0.8));
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Gesicht des Ritters ohne dessen Haare, dazu knapp darunter der Schädel des Barbaren, damit unter dem Haaransatz keine Lücke bleibt. */
const gesichtsteile = einmal((modelle: Modelle) => {
  const schaedel = dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Head').geometry,
    (feld, m) => feld === '0,0' && Math.abs(m.x) < 0.47 && (m.y > 1.78 || m.z < 0.2));
  const [p, n] = [schaedel.getAttribute('position').clone(), schaedel.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * 0.02, p.getY(i) - n.getY(i) * 0.02, p.getZ(i) - n.getZ(i) * 0.02);
  schaedel.setAttribute('position', p);
  return [dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld, m) => feld !== '1,0' || (m.z > 0.35 && m.y < 1.84)), schaedel];
});

/** Sonnenbrille vor den Augen. Auf den Kopf geschoben ist es dieselbe Form, nur gedreht. */
const brille = einmal((modelle: Modelle) => {
  const { gesicht } = kopfformen(modelle);
  const teile: THREE.BufferGeometry[] = [];
  const tief = aufKopf(gesicht, 22, 4).z + 0.075;
  for (const s of [-1, 1]) {
    const glas = (r: number, vor: number, farbe: number, glanz: number) => gitter(14, 8, (u, v) => {
      const w = u * Math.PI * 2;
      const [x, y] = [Math.cos(w) * v, Math.sin(w) * v];
      const form = (n: number) => Math.sign(n) * Math.abs(n) ** 0.8;
      const quer = 0.185 + form(x) * r * 1.12;
      return {
        ort: V(s * quer, 1.695 + form(y) * r * 0.86 - form(x) * 0.012, tief + vor - quer ** 2 * 0.75 + (1 - v * v) * 0.012),
        farbe: new THREE.Color(farbe).multiplyScalar(1 + glanz * Math.max(0, 1 - Math.abs(x + y - 0.35) * 5)),
      };
    });
    teile.push(glas(0.165, 0, 0x17151d, 0), glas(0.135, 0.014, 0x2c3347, 3.4));
    teile.push(rohr(0.018, V(s * 0.35, 1.72, tief - 0.09), V(s * 0.49, 1.7, 0.05), 0x17151d));
  }
  teile.push(rohr(0.02, V(-0.05, 1.73, tief + 0.005), V(0.05, 1.73, tief + 0.005), 0x17151d));
  return buendeln(teile).translate(...KOPFMITTE.clone().negate().toArray());
});

// ---------- Körper ----------

/** Umfang des Rumpfs: Höhe, halbe Breite, halbe Tiefe. Breite Brust, schmalere Hüfte. */
const RUMPF: [number, number, number][] = [
  [1.27, 0.1, 0.1], [1.215, 0.17, 0.15], [1.16, 0.27, 0.2], [1.09, 0.345, 0.25], [0.99, 0.375, 0.285], [0.88, 0.365, 0.285], [0.75, 0.34, 0.27], [0.6, 0.335, 0.265], [0.48, 0.345, 0.275],
];
const OBEN = RUMPF[0][0];
const UNTEN = RUMPF[RUMPF.length - 1][0];
function umfang(y: number): [number, number] {
  let i = 1;
  while (i < RUMPF.length - 1 && y < RUMPF[i][0]) i++;
  const [a, b] = [RUMPF[i - 1], RUMPF[i]];
  const t = THREE.MathUtils.clamp((a[0] - y) / (a[0] - b[0]), 0, 1);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const WEISS = new THREE.Color(1, 1, 1);
const rumpfgewicht: Gewichte = ({ y }) => {
  const brust = THREE.MathUtils.smoothstep(y, 0.72, 0.98);
  const huefte = 1 - THREE.MathUtils.smoothstep(y, 0.46, 0.68);
  return [['chest', brust], ['hips', huefte * (1 - brust)], ['spine', (1 - huefte) * (1 - brust)]];
};
/** Rumpf mit Naht im Rücken. `weit` lässt Stoff abstehen, unten mehr als oben. */
const rumpf = (weit: number, saum: number) => rundum(40, 20, (u, v) => {
  const y = OBEN + (UNTEN - OBEN) * v;
  const w = (0.5 - u) * Math.PI * 2;
  const [b, t] = umfang(y);
  const brust = Math.exp(-(((y - 1.0) / 0.1) ** 2)) * Math.max(0, Math.cos(w)) ** 2 * (0.028 - 0.024 * Math.exp(-((w / 0.16) ** 2)));
  const ab = weit * THREE.MathUtils.smoothstep(v, 0, 0.3) + saum * THREE.MathUtils.smoothstep(v, 0.6, 1);
  return { ort: V(Math.sin(w) * (b + ab), y, Math.cos(w) * (t + ab + brust)), farbe: WEISS };
});

/** Umfang des Arms: Abstand von der Körpermitte, Halbmesser. */
const ARM: [number, number][] = [[0.13, 0.06], [0.17, 0.115], [0.23, 0.142], [0.3, 0.132], [0.36, 0.134], [0.43, 0.108], [0.5, 0.106], [0.56, 0.116], [0.66, 0.098], [0.74, 0.082], [0.82, 0.08]];
const armdicke = (x: number): number => {
  let i = 1;
  while (i < ARM.length - 1 && x > ARM[i][0]) i++;
  const [a, b] = [ARM[i - 1], ARM[i]];
  const t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  return a[1] + (b[1] - a[1]) * THREE.MathUtils.smoothstep(t, 0, 1);
};
const armgewicht = (s: 'l' | 'r'): Gewichte => ({ x }) => {
  const [ellbogen, gelenk] = [THREE.MathUtils.smoothstep(Math.abs(x), 0.38, 0.52), THREE.MathUtils.smoothstep(Math.abs(x), 0.68, 0.76)];
  return [[`upperarm${s}`, 1 - ellbogen], [`lowerarm${s}`, ellbogen * (1 - gelenk)], [`wrist${s}`, gelenk]];
};
/** Arm in der Grundhaltung, waagerecht zur Seite. Die Außenseite liegt oben und damit in der Bildmitte. */
const arm = (s: 1 | -1, von: number, bis: number, weit = 0) => rundum(20, 22, (u, v) => {
  const x = von + (bis - von) * v;
  const w = (u - 0.5) * Math.PI * 2 * s;
  const r = armdicke(x) + weit * THREE.MathUtils.smoothstep(v, 0.1, 1);
  // Der Bizeps sitzt in der Grundhaltung vorn
  const bizeps = Math.exp(-(((x - 0.34) / 0.07) ** 2)) * Math.max(0, Math.sin(w * s)) * 0.02;
  return { ort: V(s * x, 1.107 + Math.cos(w) * r, Math.sin(w) * (r + bizeps)), farbe: WEISS };
});

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  return {
    tanktop: haut(rumpf(0, 0), rumpfgewicht),
    weste: haut(rumpf(0.022, 0.05), rumpfgewicht),
    arm: { l: haut(arm(1, 0.13, 0.82), armgewicht('l')), r: haut(arm(-1, 0.13, 0.82), armgewicht('r')) },
    aermel: { l: haut(arm(1, 0.14, 0.37, 0.035), armgewicht('l')), r: haut(arm(-1, 0.14, 0.37, 0.035), armgewicht('r')) },
    // Knicklichter hängen teils am Gürtel, teils an den Handgelenken
    lichter: haut(knicklichter(0), ({ x, y }) => (y < 0.9 ? [['hips', 1]] : [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]])),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    hose: [barbar('Barbarian_Body', ['7,1']), ...['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2', '7,1', '2,1', '6,0']))],
  };
});

/** Gürtel mit Schnalle, sitzt an der Hüfte. */
const guertel = (farbe: number, schnalle: number, weit: number) => {
  const [b, t] = [0.345 + weit, 0.275 + weit];
  const c = new THREE.Color(farbe);
  const band = rundum(32, 4, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const dick = Math.sin(v * Math.PI) ** 0.4 * 0.022;
    return { ort: V(Math.sin(w) * (b + dick), 0.545 - v * 0.085, Math.cos(w) * (t + dick)), farbe: c };
  });
  return buendeln([band, quader(0.13, 0.1, 0.035, 0, 0.502, t + 0.03, schnalle, 0.012), quader(0.075, 0.05, 0.04, 0, 0.502, t + 0.032, farbe, 0.006)]);
};
const lederguertel = einmal(() => guertel(0x241d22, SILBER, 0.004));
/** Techno: Gürtel mit leuchtenden Knicklichtern, Tasche am Bein. */
const knicklichter = einmal(() => buendeln([
  ...[[0.3, 0.17, 0.5], [0.345, 0.07, 0.2]].map(([x, z, n]) => rohr(0.02, V(x, 0.5, z), V(x + 0.05 * n, 0.27, z + 0.03), FARBE.neon)),
  ...[-1, 1].map((s) => gefaerbt(new THREE.TorusGeometry(0.093, 0.02, 8, 18).rotateY(Math.PI / 2).translate(s * 0.7, 1.107, 0), s < 0 ? 0x40e0ff : FARBE.neon, 1)),
]));

/** Bewusst kein Toon-Stoff: Der bekäme einen Umriss, und der ließe die Glieder schwarz verschmelzen. */
const silber = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0xffffff, emissive: 0x30343c });

/** Silberkette mit rundem Anhänger, liegt auf der Brust. */
const kette = einmal(() => {
  const glieder: THREE.BufferGeometry[] = [];
  const n = 44;
  for (let i = 0; i < n; i++) {
    const w = (i / n - 0.5) * Math.PI * 1.5;
    const y = 1.2 - 0.15 * Math.cos(w) ** 2 * (Math.cos(w) > 0 ? 1 : 0) + 0.02;
    const [b, t] = umfang(y);
    // Abwechselnd flache und hochkant stehende Glieder
    const glied = new THREE.TorusGeometry(0.017, 0.008, 4, 7).scale(1.35, i % 2 ? 1 : 0.45, i % 2 ? 0.6 : 1.4);
    glieder.push(gefaerbt(glied.rotateY(w).translate(Math.sin(w) * (b + 0.014), y, Math.cos(w) * (t + 0.018)), i % 2 ? SILBER : 0xa4acbc, 0.85));
  }
  const [, t] = umfang(1.02);
  const rund = (r: number, dick: number, vor: number, farbe: number) => gefaerbt(new THREE.CylinderGeometry(r, r, dick, 18).rotateX(Math.PI / 2 - 0.12).translate(0, 1.02, t + 0.035 + vor), farbe, 0.8);
  return buendeln([...glieder, rund(0.062, 0.022, 0, SILBER), rund(0.044, 0.024, 0.004, 0x9aa3b4), rund(0.02, 0.026, 0.008, SILBER)]);
});

/** Gelockerte Krawatte und Hemdkragen. */
const krawatte = einmal(() => {
  const form = new THREE.Shape([[-0.034, 0], [0.034, 0], [0.066, -0.33], [0, -0.41], [-0.066, -0.33]].map(([x, y]) => new THREE.Vector2(x, y)));
  const blatt = new THREE.ExtrudeGeometry(form, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  const kragen = [-1, 1].map((s) => {
    const k = new THREE.Shape([[0, 0], [0.17, 0.05], [0.15, -0.05], [0.045, -0.12]].map(([x, y]) => new THREE.Vector2(s * x, y)));
    return gefaerbt(new THREE.ExtrudeGeometry(k, { depth: 0.024, bevelEnabled: false }).rotateX(-0.6).translate(s * 0.012, 1.18, 0.185), 0xffffff, 0.86);
  });
  return buendeln([
    ...kragen, gefaerbt(blatt.rotateX(-0.07).rotateZ(0.05).translate(0.004, 1.1, 0.292), FARBE.rot, 0.8), quader(0.075, 0.07, 0.05, 0, 1.115, 0.285, 0xb71f22, 0.014),
  ]);
});

/** Verkaufskiste auf dem Rücken, aus der drei große Riegel schauen. */
const kiste = einmal(() => {
  const riegel = (x: number, hoch: number, neigung: number, aussen: number, band: number) => buendeln([
    quader(0.14, 0.5, 0.075, 0, 0.25, 0, aussen, 0.025), quader(0.148, 0.12, 0.083, 0, 0.3, 0, band, 0.02),
    quader(0.12, 0.05, 0.02, 0, 0.51, 0, aussen, 0.004), ...[-0.04, 0, 0.04].map((k) => quader(0.012, 0.045, 0.026, k, 0.512, 0, band, 0.002)),
  ]).rotateZ(neigung).translate(x, hoch, -0.43);
  return buendeln([
    quader(0.52, 0.36, 0.22, 0, 0.8, -0.43, FARBE.orange, 0.03), quader(0.535, 0.1, 0.235, 0, 0.86, -0.43, FARBE.weiss, 0.02), quader(0.54, 0.035, 0.24, 0, 0.795, -0.43, FARBE.rot, 0.01),
    quader(0.45, 0.02, 0.16, 0, 0.975, -0.43, FARBE.schoko, 0.005),
    riegel(-0.15, 0.78, 0.16, FARBE.weiss, FARBE.rot), riegel(0.01, 0.84, -0.03, FARBE.orange, FARBE.weiss), riegel(0.16, 0.76, -0.19, FARBE.rot, FARBE.weiss),
  ]);
});

// ---------- Bewegung ----------

/** Setzt auf die laufende Animation etwas obendrauf, ohne dass es sich von Bild zu Bild aufschaukelt. */
class Zusatz {
  private readonly grund = new THREE.Quaternion();
  private readonly zuletzt = new THREE.Quaternion(0, 0, 0, 0);

  constructor(private readonly knochen: THREE.Object3D, private readonly ruhe: THREE.Quaternion, private readonly eltern: THREE.Quaternion) {}

  /** Haltung der reinen Animation. Steht sie still, schreibt der Mischer den Knochen nicht neu. */
  private lesen(): THREE.Quaternion {
    const q = this.knochen.quaternion;
    if (!q.equals(this.zuletzt)) this.grund.copy(q);
    return q.copy(this.grund);
  }

  /** Blendet zu einer festen Haltung über. `d` ist die Drehung gegenüber der Grundhaltung mit ausgestreckten Armen. */
  stellen(d: THREE.Quaternion, anteil: number): void {
    this.lesen().slerp(HILF.copy(this.eltern).invert().multiply(d).multiply(this.ruhe), anteil);
    this.zuletzt.copy(this.knochen.quaternion);
  }

  /** Dreht zusätzlich um die Achsen des Körpers. */
  drehen(x: number, y: number, z: number): void {
    this.lesen().multiply(HILF.setFromEuler(WINKEL.set(x, y, z)));
    this.zuletzt.copy(this.knochen.quaternion);
  }
}
const HILF = new THREE.Quaternion();
const WINKEL = new THREE.Euler();
/** Schläge je Sekunde, 125 in der Minute. */
const TAKT = 125 / 60;

function bauen(modelle: Modelle): Koerper {
  const modell = SkeletonUtils.clone(modelle.figuren.barbar.scene);
  const skelett = (netzMitNamen(modell, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const bindung = (netzMitNamen(modell, 'Barbarian_Body') as THREE.SkinnedMesh).bindMatrix.clone();
  const alt: THREE.Mesh[] = [];
  modell.traverse((o) => {
    if (o instanceof THREE.Mesh) alt.push(o);
  });
  alt.forEach((o) => o.removeFromParent());

  const bild = (figur: 'ritter' | 'barbar', teil: string) => (netzMitNamen(modelle.figuren[figur].scene, teil).material as THREE.MeshStandardMaterial).map!;
  const barbar = bild('barbar', 'Barbarian_Body');
  const texturen = {
    kopf: farbfelder(bild('ritter', 'Knight_Head'), { '0,0': HAUT, '1,0': `#${HAAR.toString(16)}` }),
    verkauf: farbfelder(barbar, { '7,2': HAND, '7,1': '#6b3e2a', '2,1': '#6b3e2a', '6,0': '#6b3e2a', '3,2': '#f4efe6' }),
    tanz: farbfelder(barbar, { '7,1': '#4a6da8', '2,1': '#3c5a90', '6,0': '#1f1b24', '3,2': '#2a2630' }),
    weste: weste(HAUT), aermel: aermel(), tanktop: tanktop(HAUT), arm: drachen(HAUT, true), armBlank: drachen(HAUT, false),
  };
  const stoffe = Object.fromEntries(Object.entries(texturen).map(([k, map]) => [k, toonStoff({ map })])) as Record<keyof typeof texturen, THREE.MeshToonMaterial>;
  const farbig = toonStoff({ farbig: true, beidseitig: true });
  const leuchtend = new THREE.MeshBasicMaterial({ vertexColors: true });

  const g = koerperteile(modelle);
  const huelle = (...teile: [THREE.BufferGeometry, THREE.Material][]) => {
    const gruppe = new THREE.Group();
    for (const [form, stoff] of teile) {
      const n = new THREE.SkinnedMesh(form, stoff);
      n.bind(skelett, bindung);
      gruppe.add(n);
    }
    modell.add(gruppe);
    return gruppe;
  };
  huelle(...gesichtsteile(modelle).map((f): [THREE.BufferGeometry, THREE.Material] => [f, stoffe.kopf]),
    [g.arm.l, stoffe.armBlank], [g.arm.r, stoffe.arm], ...g.haende.map((f): [THREE.BufferGeometry, THREE.Material] => [f, stoffe.verkauf]));
  const anzug = huelle([g.weste, stoffe.weste], [g.aermel.l, stoffe.aermel], [g.aermel.r, stoffe.aermel], ...g.hose.map((f): [THREE.BufferGeometry, THREE.Material] => [f, stoffe.verkauf]));
  const techno = huelle([g.tanktop, stoffe.tanktop], [g.lichter, leuchtend], ...g.hose.map((f): [THREE.BufferGeometry, THREE.Material] => [f, stoffe.tanz]));

  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  const kopf = modell.getObjectByName('head')!;
  kopf.add(netz(kopfschmuck(modelle)));
  // Geschoben sitzt die Brille auf den Haaren, zum Tanzen vor den Augen
  const [oben, unten] = [netz(brille(modelle)), netz(brille(modelle))];
  for (const b of [oben, unten]) b.position.set(0, KOPFMITTE.y - 1.241, 0);
  oben.rotation.x = -0.9;
  oben.scale.setScalar(1.09);
  oben.position.y += 0.1;
  oben.position.z -= 0.02;
  const rauch = new THREE.Object3D();
  rauch.position.set(0, 0.02, 0.2);
  const imMund = new THREE.Group();
  imMund.add(netz(zigarette(0)), netz(glut, glutstoff), rauch);
  imMund.position.set(-0.13, 0.15, 0.44);
  imMund.rotation.set(0.1, -0.6, 0);
  imMund.scale.setScalar(1.2);
  kopf.add(oben, unten, imMund);

  const tanzteile = [netz(kette(0), silber), netz(lederguertel(0))];
  const verkaufsteile = [netz(krawatte(0)), netz(kiste(0))];
  ansetzen(skelett, 'chest', tanzteile[0], ...verkaufsteile);
  ansetzen(skelett, 'hips', tanzteile[1]);

  // Grundhaltung mit ausgestreckten Armen, daraus lassen sich eigene Posen stellen
  const welt = (name: string) => {
    const q = new THREE.Quaternion();
    new THREE.Matrix4().copy(skelett.boneInverses[skelett.bones.findIndex((b) => b.name === name)]).invert().decompose(V(0, 0, 0), q, V(0, 0, 0));
    return q;
  };
  const zusatz = (name: string) => {
    const k = modell.getObjectByName(name)!;
    return new Zusatz(k, welt(name), welt(k.parent!.name));
  };
  const [kopfdreh, brustdreh, hueftdreh] = [zusatz('head'), zusatz('chest'), zusatz('hips')];
  const arme = (['l', 'r'] as const).map((s) => ({ s: s === 'l' ? 1 : -1, oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const d = new THREE.Quaternion();
  const drehung = (x: number, y: number, z: number) => d.setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

  let zeit = 0;
  let form = false;
  let [tanz, pose, wut] = [0, 0, 0];
  /** Beim Fallen und nach dem Sieg behält er das Outfit, das er gerade trägt. */
  const tanzt = (l: Lage): boolean => {
    if (!l.gefallen && !l.siegt) form = l.verwandelt;
    return form;
  };
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen), rauch,
    wechselteile: [
      { teil: anzug, zeigen: (l) => !tanzt(l) }, ...verkaufsteile.map((teil) => ({ teil, zeigen: (l: Lage) => !tanzt(l) })),
      { teil: techno, zeigen: tanzt }, { teil: tanzteile[0], zeigen: tanzt }, { teil: tanzteile[1], zeigen: tanzt },
      { teil: oben, zeigen: (l) => !tanzt(l) }, { teil: unten, zeigen: tanzt },
      { teil: imMund, zeigen: (l) => (l.getarnt || l.siegt) && !l.gefallen },
    ],
    bewegen: (dt, l, handlung) => {
      zeit += dt;
      const weich = 1 - Math.exp(-dt * 9);
      const frei = !l.gefallen && !handlung && !l.betaeubt;
      tanz += (Number(form && frei && !l.siegt) - tanz) * weich;
      pose += (Number(l.siegt && !l.gefallen) - pose) * weich;
      wut += (Number(l.ausgerastet && !l.gefallen) - wut) * weich;

      // Je höher der Puls, desto röter das Gesicht
      const rot = l.gefallen ? 0 : Math.max(wut, THREE.MathUtils.smoothstep(l.puls, 0.45, 1) * 0.6);
      stoffe.kopf.color.multiply(ROT.setRGB(1, 1 - 0.42 * rot, 1 - 0.5 * rot));

      const schlag = Math.abs(Math.sin(zeit * TAKT * Math.PI));
      const hin = Math.sin(zeit * TAKT * Math.PI);
      const steht = tanz * Number(!l.laeuft);
      modell.position.y += steht * schlag * 0.07;
      kopfdreh.drehen(tanz * (0.24 - schlag * 0.34) + wut * Math.sin(zeit * 47) * 0.05, wut * Math.sin(zeit * 39) * 0.07, tanz * hin * 0.07);
      hueftdreh.drehen(0, steht * hin * 0.2, steht * hin * 0.05);
      brustdreh.drehen(steht * 0.06, -steht * hin * 0.3, 0);
      // Alle acht Schläge wechselt der Arm, der oben ist
      const seite = Math.sin((zeit * TAKT * Math.PI) / 8);
      for (const a of arme) {
        const hoch = THREE.MathUtils.smoothstep(seite * a.s, -0.25, 0.25);
        const anteil = Math.max(steht, pose);
        if (anteil < 0.01) continue;
        if (pose >= steht) {
          // Beide Arme angewinkelt, der Bizeps spannt sich im Wechsel
          const spannt = 0.5 + 0.5 * Math.sin(zeit * 2.4 + a.s);
          a.oben.stellen(drehung(0, a.s * -0.3, a.s * (spannt * 0.16 - 0.08)), pose);
          a.unten.stellen(drehung(0, a.s * -0.1, a.s * (1.02 + spannt * 0.5)), pose);
        } else {
          a.oben.stellen(drehung(0, a.s * (-0.8 + hoch * 0.6), a.s * (hoch * (0.35 + schlag * 0.35) - (1 - hoch) * (0.85 - schlag * 0.2))), steht);
          a.unten.stellen(drehung(0, a.s * -(1 - hoch) * 1.3, a.s * (hoch * (0.8 - schlag * 0.35) + (1 - hoch) * 0.5)), steht);
        }
      }
    },
  };
}
const ROT = new THREE.Color();

export const adiHue: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', siegt: { beginn: 'Cheer', dann: 'Idle' } },
};
