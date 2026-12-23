import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Modelle } from '../modelle';
import type { Aussehen, Koerper } from './index';
import { KOPFMITTE, RAD, aufKopf, buendeln, gefaerbt, gitter, kopfAbtasten, schale, straehne } from './form';
import { farbfelder, toonStoff } from './stoffe';
import { dreieckeBehalten, einmal, koerperteilUebernehmen, netzMitNamen, stoffMarkieren } from './teile';

const HAAR = 0xa9784a;
const BART = 0x8f5233;
const KAPPE = 0x7d1f35;
const PAPIER = 0xf6efdc;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Fünfzackiger Stern als flache Scheibe. */
function stern(radius: number, dick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.42 : radius;
    const w = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false });
}
const quader = (b: number, h: number, t: number, x: number, y: number, z: number, farbe: number, rund = 0.04, neigung = 0): THREE.BufferGeometry =>
  gefaerbt(new RoundedBoxGeometry(b, h, t, 2, rund).rotateX(neigung).translate(x, y, z), farbe);
const rohr = (r: number, von: THREE.Vector3, nach: THREE.Vector3, farbe: number, r2 = r): THREE.BufferGeometry => {
  const l = nach.clone().sub(von);
  const g = new THREE.CylinderGeometry(r2, r, l.length(), 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), l.clone().normalize()));
  return gefaerbt(g.translate(...von.clone().add(nach).multiplyScalar(0.5).toArray()), farbe);
};

/** Unterkante der Kappe: vorn höher als im Nacken. */
const kante = (seite: number): number => 13 + 9 * Math.cos(seite * RAD);

/** Kappe, Bart, Haarspitzen: alles, was fest am Kopf sitzt, in einem Netz. */
const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const ritter = netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry;
  const form = kopfAbtasten(ritter, (m) => m.y < 1.98 && Math.abs(m.x) < 0.56);
  const haut = kopfAbtasten(dreieckeBehalten(ritter, (feld) => feld === '0,0'), (m) => Math.abs(m.x) < 0.5);
  const teile: THREE.BufferGeometry[] = [];

  // Kappe: runde Kuppel, die genau auf dem Haaransatz aufsetzt
  const stoff = new THREE.Color(KAPPE);
  const dunkel = stoff.clone().multiplyScalar(0.62);
  const rand = (seite: number): THREE.Vector3 => {
    let r = 0;
    for (const d of [-20, -10, 0, 10, 20]) r += form(seite + d, kante(seite)) / 5;
    const h = kante(seite) * RAD;
    return V(Math.sin(seite * RAD) * Math.cos(h), Math.sin(h), Math.cos(seite * RAD) * Math.cos(h)).multiplyScalar(r + 0.045).add(KOPFMITTE);
  };
  const kuppel = (seite: number, phi: number): THREE.Vector3 => {
    const r = rand(seite);
    return V(r.x * Math.cos(phi) ** 0.8, r.y + (2.27 - r.y) * Math.sin(phi), (r.z + 0.02) * Math.cos(phi) ** 0.8);
  };
  teile.push(gitter(48, 12, (u, v) => {
    const seite = u * 360;
    const phi = Math.max(0, (v * 13 - 1) / 12) * 90 * RAD;
    const naht = Math.abs(((seite + 30) % 60) - 30) < 4;
    return {
      ort: kuppel(seite, phi).add(V(0, v === 0 ? -0.02 : 0, 0)),
      farbe: v < 0.12 || naht ? dunkel : stoff,
    };
  }));
  // Schirm: oben Stoff, unten dunkel, zur Mitte hin gewölbt
  const schirm = (unten: boolean) => gitter(18, 5, (u, v) => {
    const s = (unten ? 1 - u : u) * 2 - 1;
    const w = s * 58;
    const r = rand(w);
    const weit = v * 0.36 * Math.cos(s * 1.25) ** 0.6;
    return {
      ort: V(r.x * (1 + v * 0.1), r.y - 0.005 - v * 0.05 - s * s * 0.09 * v - (unten ? 0.032 : 0), r.z + weit - 0.03),
      farbe: unten ? dunkel : v > 0.9 ? dunkel : stoff,
    };
  });
  teile.push(schirm(false), schirm(true));
  teile.push(gefaerbt(new THREE.SphereGeometry(0.035, 10, 8).translate(0, 2.29, 0), KAPPE));
  // Weißer Stern vorn, wo sonst ein Markenzeichen säße
  const [tief, hoch] = [kuppel(0, 0.42), kuppel(0, 0.78)];
  const mitte = tief.clone().add(hoch).multiplyScalar(0.5);
  teile.push(gefaerbt(stern(0.115, 0.03).rotateX(-Math.atan2(tief.z - hoch.z, hoch.y - tief.y)).translate(0, mitte.y + 0.005, mitte.z + 0.005), 0xfff6e8, 0.95));

  // Kurzer Vollbart: an den Schläfen dünn, am Kinn dicht
  const bart = new THREE.Color(BART);
  teile.push(schale(haut, 44, 18, (u, v) => {
    const seite = (u - 0.5) * 176;
    const s = Math.abs(seite);
    const oben = s < 24 ? -15.5 - s * 0.06 : s < 52 ? -17 - (s - 24) * 0.02 : -17.5 + (s - 52) * 0.68;
    const unten = -58 + Math.max(0, s - 40) * 0.42;
    const hoch = oben + (unten - oben) * v;
    const mund = Math.max(0, 1 - ((seite / 19) ** 2 + ((hoch + 24) / 3.6) ** 2));
    const saum = Math.min(1, (u < 0.5 ? u : 1 - u) * 14, v * 7, (1 - v) * 5);
    const voll = 0.024 + 0.05 * Math.exp(-((seite / 34) ** 2)) * THREE.MathUtils.smoothstep(-hoch, 22, 44);
    const locke = 0.011 * Math.sin(seite * 0.55 + hoch * 0.2) * Math.sin(hoch * 0.5 - seite * 0.1);
    return {
      seite, hoch, dicke: mund > 0.02 ? -0.02 : (voll + locke) * Math.max(0, saum) - 0.004,
      farbe: bart.clone().multiplyScalar(0.84 + 0.26 * saum + locke * 9 - v * 0.12),
    };
  }));

  // Strubbelige Haare schauen unter der Kappe heraus
  const spitzen: [number, number, number, number, number][] = [
    [-62, 11, 0.13, -0.10, 0.055], [-72, 9, 0.15, -0.14, 0.06], [62, 11, 0.13, -0.11, 0.055], [73, 9, 0.16, -0.13, 0.06],
    [104, 4, 0.13, -0.12, 0.065], [122, 3, 0.15, -0.10, 0.07], [140, 2, 0.14, -0.14, 0.07], [158, 1, 0.16, -0.12, 0.075], [177, 0, 0.15, -0.15, 0.075],
    [196, 1, 0.16, -0.11, 0.075], [214, 2, 0.14, -0.14, 0.07], [233, 3, 0.16, -0.10, 0.07], [252, 4, 0.13, -0.13, 0.065],
  ];
  for (const [seite, hoch, raus, runter, dick] of spitzen) {
    const von = aufKopf(form, seite, hoch, -0.03);
    const aussen = V(Math.sin(seite * RAD), 0, Math.cos(seite * RAD));
    teile.push(straehne(von, von.clone().addScaledVector(aussen, raus).add(V(0, runter, 0)), dick, HAAR, aussen.clone().multiplyScalar(0.05)));
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

/** Netze eines Kopfs ohne Haare, die unter der Kappe herausstehen würden. */
const gesicht = einmal((modelle: Modelle) =>
  dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld, m) =>
    feld !== '1,0' || m.y < KOPFMITTE.y + Math.tan(kante(Math.atan2(m.x, m.z) / RAD) * RAD) * Math.hypot(m.x, m.z) + 0.02 || (m.z > 0.35 && m.y < 1.84)));
const HEMDTEILE = ['Mage_Body', 'Mage_ArmLeft', 'Mage_ArmRight'] as const;
const kleidung = einmal((modelle: Modelle) => new Map(HEMDTEILE.map((name) => {
  const roh = netzMitNamen(modelle.figuren.magier.scene, name).geometry;
  // Knopfleiste und Saum der Robe bekommen die Farbe von Hemd und Jacke
  return [name, stoffMarkieren(roh.clone(), '0,1', (feld, m) =>
    Number(feld === '0,1' || (name === 'Mage_Body' && ((feld === '3,0' && Math.abs(m.x) < 0.08 && m.y > 0.74 && m.y < 3) || (feld === '4,0' && m.y < 0.56)))))];
})));
const umhang = einmal((modelle: Modelle) => stoffMarkieren(netzMitNamen(modelle.figuren.magier.scene, 'Mage_Cape').geometry.clone(), '2,1', () => 2));

/** Leere Hosentaschen: Das Futter hängt heraus. */
const taschen = einmal(() => buendeln([-1, 1].map((s) => {
  const g = new THREE.SphereGeometry(0.1, 10, 8).scale(0.75, 1.25, 0.5);
  return gefaerbt(g.rotateZ(s * 0.25).translate(s * 0.34, 0.33, 0.24), 0xf4ecdc, 0.8);
})).translate(0, -0.406, 0));

const zigarette = einmal(() => buendeln([
  rohr(0.024, V(0, 0, 0), V(0, 0, 0.17), PAPIER, 0.03), rohr(0.026, V(0, 0, -0.03), V(0, 0, 0.012), 0xd8a058),
]));
const glut = new THREE.SphereGeometry(0.033, 8, 6).translate(0, 0, 0.18);
const glutstoff = new THREE.MeshBasicMaterial({ color: 0xff6a20 });

/** Drei Karteikarten als Fächer in der Hand. */
const karten = einmal(() => buendeln([-1, 0, 1].map((i) => {
  const blatt = quader(0.26, 0.36, 0.014, 0, 0.2, i * 0.018, [0xf4d8a0, 0xfaf4e4, 0xd6e6f4][i + 1], 0.006);
  const zeilen = [0.28, 0.21, 0.14].map((y, z) => quader(z === 2 ? 0.1 : 0.17, 0.022, 0.018, 0, y, i * 0.018, z ? 0x7a7484 : 0xb83a3a, 0.002));
  return buendeln([blatt, ...zeilen]).rotateZ(-i * 0.42);
})));

const FAHNE = { rot: 0xc8372f, weiss: 0xf4f0e8, blau: 0x2f4f9e };
const kart = einmal(() => {
  const grau = 0x4c4a56;
  return buendeln([
    quader(0.86, 0.09, 1.75, 0, 0.2, 0.02, grau, 0.03),
    quader(0.92, 0.2, 0.42, 0, 0.27, 0.92, FAHNE.weiss, 0.09, 0.22), quader(0.62, 0.17, 0.5, 0, 0.36, 0.68, FAHNE.rot, 0.07, 0.3),
    ...[-1, 1].flatMap((s) => [
      quader(0.26, 0.25, 0.86, s * 0.56, 0.29, -0.02, FAHNE.blau, 0.09), quader(0.27, 0.06, 0.7, s * 0.56, 0.41, -0.02, FAHNE.weiss, 0.03),
      rohr(0.055, V(s * 0.2, 0.42, -0.98), V(s * 0.24, 0.52, -1.26), 0xb0b0bc, 0.075),
    ]),
    gefaerbt(stern(0.11, 0.05).rotateX(-Math.PI / 2 + 0.3).translate(0, 0.45, 0.68), FAHNE.weiss, 1),
    quader(0.74, 0.13, 0.55, 0, 0.29, -0.33, 0x2c2a34, 0.05), quader(0.74, 0.56, 0.13, 0, 0.55, -0.64, 0x2c2a34, 0.06, -0.18),
    quader(0.6, 0.3, 0.34, 0, 0.4, -0.88, 0x74727e, 0.05), quader(0.4, 0.09, 0.26, 0, 0.58, -0.88, FAHNE.rot, 0.03),
    rohr(0.03, V(0, 0.3, 0.72), V(0, 0.66, 0.46), 0x34323c),
    gefaerbt(new THREE.TorusGeometry(0.17, 0.035, 8, 18).rotateX(-0.95).translate(0, 0.68, 0.45), 0x26242c),
    // Mast für die rote Laterne
    rohr(0.028, V(0.38, 0.3, -0.86), V(0.44, 1.98, -1.02), 0x6a4a34, 0.022), rohr(0.022, V(0.44, 1.96, -1.02), V(0.44, 2.0, -1.36), 0x6a4a34),
  ]);
});
const achse = (r: number, breit: number) => {
  const teile = [-1, 1].flatMap((s) => {
    const x = s * breit;
    const reifen = gefaerbt(new THREE.CylinderGeometry(r, r, 0.2, 18).rotateZ(Math.PI / 2).translate(x, 0, 0), 0x2a2830, 0.8);
    return [reifen, gefaerbt(stern(r * 0.72, 0.03).rotateY(s * (Math.PI / 2)).translate(x + s * 0.09, 0, 0), 0xe8c050, 0.9)];
  });
  return buendeln([...teile, rohr(0.035, V(-breit, 0, 0), V(breit, 0, 0), 0x6a6874)]);
};
const vorderachse = einmal(() => achse(0.2, 0.56));
const hinterachse = einmal(() => achse(0.25, 0.6));
const laternenhuelle = einmal(() => buendeln([
  gefaerbt(new THREE.CylinderGeometry(0.05, 0.13, 0.07, 10).translate(0, -0.06, 0), 0x3a2c26), gefaerbt(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 10).translate(0, -0.33, 0), 0x3a2c26),
  ...[0, 1, 2, 3].map((i) => rohr(0.012, V(Math.cos(i * 1.57) * 0.12, -0.32, Math.sin(i * 1.57) * 0.12), V(Math.cos(i * 1.57) * 0.12, -0.08, Math.sin(i * 1.57) * 0.12), 0x3a2c26)),
]));
const laternenlicht = new THREE.CylinderGeometry(0.095, 0.095, 0.22, 12).translate(0, -0.2, 0);
const laternenstoff = new THREE.MeshBasicMaterial({ color: 0xff2a22 });

function bauen(modelle: Modelle): Koerper {
  const modell = SkeletonUtils.clone(modelle.figuren.magier.scene);
  const bild = (figur: 'magier' | 'ritter' | 'barbar', teil: string) =>
    (netzMitNamen(modelle.figuren[figur].scene, teil).material as THREE.MeshStandardMaterial).map!;
  const texturen = [
    farbfelder(bild('magier', 'Mage_Body'), {
      '0,1': '#ffffff', '1,1': '#ffffff', '2,1': '#ffffff', '4,0': '#d9c7a4', '5,0': '#8a5a38', '7,1': '#46597c', '3,2': '#7a5238',
      '1,2': '#c03a34', '2,2': '#2f4f9e',
    }),
    farbfelder(bild('ritter', 'Knight_Head'), { '1,0': `#${HAAR.toString(16)}`, '0,0': '#f3bf9c' }),
  ];
  const karo = { grund: '#f3ead8', streifen: '#c9a877', linie: '#8a6a4a', mass: 0.17 };
  const [stoff, kopfstoff] = texturen.map((map) => toonStoff({ map }));
  const jacke = toonStoff({ map: texturen[0], muster: { karo, hemd: '#8fc4ea' }, beidseitig: true });
  const farbig = toonStoff({ farbig: true, beidseitig: true });

  const netze: THREE.Mesh[] = [];
  modell.traverse((o) => {
    if (o instanceof THREE.Mesh) netze.push(o);
  });
  for (const n of netze) {
    const kleid = kleidung(modelle).get(n.name as (typeof HEMDTEILE)[number]);
    n.material = stoff;
    if (kleid) {
      n.geometry = kleid;
      n.material = jacke;
    } else if (n.name === 'Mage_Cape') {
      n.geometry = umhang(modelle);
      n.material = jacke;
    } else if (!['Spellbook_open', 'Mage_LegLeft', 'Mage_LegRight', 'Mage_Head'].includes(n.name)) n.removeFromParent();
  }
  const alterKopf = netzMitNamen(modell, 'Mage_Head');
  koerperteilUebernehmen(alterKopf, netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head'), gesicht(modelle), kopfstoff);
  alterKopf.removeFromParent();

  const an = (knochen: string, ...teile: THREE.Object3D[]) => modell.getObjectByName(knochen)!.add(...teile);
  const netz = (g: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(g, m);
  an('head', netz(kopfschmuck(modelle)));
  an('hips', netz(taschen(0)));

  const rauch = new THREE.Object3D();
  rauch.position.set(0, 0.02, 0.2);
  const imMund = new THREE.Group();
  imMund.add(netz(zigarette(0)), netz(glut, glutstoff), rauch);
  imMund.position.set(0.15, 0.185, 0.44);
  imMund.rotation.set(0.1, 0.75, 0);
  imMund.scale.setScalar(1.2);
  const amOhr = netz(zigarette(0));
  amOhr.position.set(0.49, 0.5, -0.1);
  amOhr.rotation.set(-0.35, 0.08, 0);
  an('head', imMund, amOhr);

  const krugVorlage = netzMitNamen(modelle.figuren.barbar.scene, 'Mug');
  const krug = netz(krugVorlage.geometry, toonStoff({ map: bild('barbar', 'Mug') }));
  krug.position.set(0, 0.04, 0);
  const faecher = netz(karten(0));
  faecher.rotation.set(0, Math.PI / 2, 0);
  an('handslotr', krug, faecher);
  const buch = netzMitNamen(modell, 'Spellbook_open');

  const wagen = new THREE.Group();
  const [vorn, hinten] = [netz(vorderachse(0)), netz(hinterachse(0))];
  vorn.position.set(0, 0.2, 0.72);
  hinten.position.set(0, 0.25, -0.72);
  const laterne = new THREE.Group();
  laterne.add(netz(laternenhuelle(0)), netz(laternenlicht, laternenstoff));
  laterne.position.set(0.44, 1.98, -1.36);
  wagen.add(netz(kart(0)), vorn, hinten, laterne);
  modell.add(wagen);

  const arme = ['l', 'r'].map((s) => modell.getObjectByName(`upperarm${s}`)!);
  const hand = modell.getObjectByName('handslotr')!;
  const [q, q2, ort] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
  let zeit = 0;
  const kampfbereit = (l: { pause: boolean; faehrt: boolean; siegt: boolean }) => !l.pause && !l.faehrt && !l.siegt;
  return {
    modell, stoffe: [stoff, kopfstoff, jacke, farbig, krug.material as THREE.MeshToonMaterial], texturen, rauch,
    wechselteile: [
      { teil: wagen, zeigen: (l) => l.faehrt && !l.gefallen },
      { teil: imMund, zeigen: (l) => (l.pause || l.siegt) && !l.gefallen },
      { teil: amOhr, zeigen: (l) => !l.pause && !l.siegt },
      { teil: krug, zeigen: (l) => (l.pause || l.siegt) && !l.faehrt },
      { teil: faecher, zeigen: (l) => kampfbereit(l) && !l.gefallen },
      { teil: buch, zeigen: kampfbereit },
    ],
    bewegen: (dt, l) => {
      zeit += dt;
      if (krug.visible) {
        // Der Krug bleibt aufrecht und kippt nur beim Trinken zum Mund
        hand.updateWorldMatrix(true, false);
        const kippen = THREE.MathUtils.smoothstep(modell.worldToLocal(hand.getWorldPosition(ort)).y, 0.85, 1.12) * 1.1;
        krug.quaternion.copy(hand.getWorldQuaternion(q).invert()).multiply(modell.getWorldQuaternion(q2)).multiply(q.setFromAxisAngle(V(-0.5, 0, -0.86), kippen));
      }
      if (!wagen.visible) return;
      const { y, z } = SITZ;
      const holpern = l.laeuft ? Math.sin(zeit * 31) * 0.012 : Math.sin(zeit * 45) * 0.005;
      wagen.position.set(0, holpern - y, -z);
      vorn.rotation.x += (dt * (l.laeuft ? l.tempo : 0)) / 0.2;
      hinten.rotation.x += (dt * (l.laeuft ? l.tempo : 0)) / 0.25;
      laterne.rotation.set(Math.sin(zeit * 4.1) * 0.22 + (l.laeuft ? 0.3 : 0), 0, Math.sin(zeit * 5.3) * 0.2);
      // Hände ans Lenkrad
      arme.forEach((a, i) => a.rotateX(0.9).rotateY(i ? -0.3 : 0.3).rotateZ(i ? 0.6 : -0.6));
    },
  };
}

const SITZ = { y: -0.12, z: 0.12 };

export const aron: Aussehen = {
  bauen,
  sitz: SITZ,
  animationen: {
    steht: 'Idle', laeuft: { clip: 'Running_B', tempo: 2.6 }, pause: 'Use_Item', faehrt: 'Sit_Chair_Idle',
    stirbt: { clip: 'Death_B', ab: 0.85, tempo: 1.25 }, siegt: { beginn: 'Sit_Floor_Down', dann: 'Sit_Floor_Idle' },
  },
};
