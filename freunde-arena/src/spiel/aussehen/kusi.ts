import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { requisit } from '../kampf/requisiten';
import type { Modelle } from '../modelle';
import { drachen } from './adi-stoffe';
import { V, quader, rohr } from './bauteile';
import { RAD, aufKopf, buendeln, gefaerbt, gitter, rundum, schale, straehne } from './form';
import type { Aussehen, Koerper } from './index';
import { type Profil, arm, armgewicht, beingewicht, rumpfForm, rumpfgewicht, umfangVon, zusatzFuer } from './koerper';
import { gesichtsteile, haaransatz, kopfformen } from './kopf';
import { bein, tuch } from './kusi-stoffe';
import { shirt, shirtaermel } from './robin-stoffe';
import { farbfelder, toonStoff } from './stoffe';
import { type Gewichte, dreieckeBehalten, einmal, haeuten, netzMitNamen } from './teile';

const HAUT = '#f4c3a2';
const HAND = '#f8d2b6';
const WESTE = 0x747a45;
const FUTTER = 0x3c3f2a;
const HOSE = 0x34343f;
const GOLD = 0xe8b440;
const SILBER = 0xd9dee8;
const BRILLE = 0x2b2126;
/** Sein Kopf ist deutlich größer als der aller anderen. */
const KOPFGROESSE = 1.24;

// ---------- Kopf ----------

/** Hohe Stirn, über den Ohren nach hinten, im Nacken lang. */
const ansatz = haaransatz([[0, 41], [30, 39], [50, 30], [62, 13], [71, -8], [79, -12], [87, 10], [104, 12], [117, -10], [138, -33], [180, -40]]);

/** Glänzend zurückgekämmt: Rillen laufen von der Stirn nach hinten. */
const haare = (schaedel: ReturnType<typeof kopfformen>['schaedel']): THREE.BufferGeometry[] => {
  const [hell, dunkel, haut] = [0xf0cc82, 0xa87a3c, 0xe0a684].map((f) => new THREE.Color(f));
  const teile = [schale(schaedel, 96, 22, (u, v) => {
    const seite = u * 360;
    const unten = ansatz(seite);
    const hoch = unten + (90 - unten) * v;
    const [sw, sh] = [Math.sin(seite * RAD) * Math.cos(hoch * RAD), Math.cos(seite * RAD) * Math.cos(hoch * RAD)];
    // Strähnen folgen der Kammrichtung, deshalb zählt nur, wie weit links oder rechts der Punkt liegt
    const rille = Math.sin(sw * 21 + Math.sin(sh * 3) * 0.6) * 0.5 + Math.sin(sw * 47 + 1) * 0.28;
    const vorn = Math.max(0, Math.cos(seite * RAD));
    const tolle = 0.075 * vorn * Math.exp(-(((hoch - 56) / 17) ** 2));
    const saum = THREE.MathUtils.smoothstep(v, 0, 0.16);
    const farbe = hell.clone().lerp(dunkel, 0.42 - rille * 0.42 + (1 - saum) * 0.22).lerp(haut, (1 - saum) * 0.3 * vorn);
    return { seite, hoch, dicke: (0.058 + tolle + rille * 0.016 * Math.min(1, (90 - hoch) / 24)) * saum - 0.008 * (1 - saum), farbe };
  })];
  // Im Nacken und hinter den Ohren stehen die Spitzen nach außen ab
  for (const [seite, hoch, raus, runter, dick] of [
    [76, -3, 0.04, -0.13, 0.045], [98, 11, 0.13, -0.09, 0.05], [106, 3, 0.2, -0.15, 0.052], [112, -5, 0.15, -0.11, 0.05], [119, -9, 0.24, -0.17, 0.056], [127, -16, 0.17, -0.12, 0.054], [135, -21, 0.25, -0.18, 0.058], [144, -24, 0.17, -0.13, 0.056], [152, -28, 0.24, -0.19, 0.06], [161, -29, 0.16, -0.14, 0.058], [170, -31, 0.23, -0.2, 0.06], [178, -30, 0.15, -0.15, 0.056],
    [104, 12, 0.11, -0.1, 0.05], [122, 0, 0.13, -0.12, 0.054], [139, -9, 0.13, -0.13, 0.056], [156, -16, 0.12, -0.14, 0.058], [173, -18, 0.12, -0.15, 0.058],
  ]) {
    for (const s of [-1, 1]) {
      const von = aufKopf(schaedel, s * seite, hoch, -0.01);
      const aussen = V(s * Math.sin(seite * RAD), 0, Math.cos(seite * RAD) * 0.8);
      // Erst fällt die Strähne, dann biegt sich die Spitze nach oben weg
      teile.push(straehne(von, von.clone().addScaledVector(aussen, raus).add(V(0, runter, 0)), dick, [0xe8c070, 0xc99a4e, 0xd9ad5e][seite % 3], V(-s * 0.02, -0.08, 0)));
    }
  }
  return teile;
};

/** Sonnenbrille mit dickem Rahmen, hochgeschoben in die Haare. */
const brille = (schaedel: ReturnType<typeof kopfformen>['schaedel']): THREE.BufferGeometry[] => {
  const rahmen = (s: 1 | -1) => {
    const aussen = new THREE.Shape([[-0.17, 0.115], [0.17, 0.13], [0.185, 0.02], [0.13, -0.125], [-0.1, -0.125], [-0.17, -0.02]].map(([x, y]) => new THREE.Vector2(x * s, y)));
    const loch = [[-0.12, 0.07], [0.125, 0.08], [0.135, 0.01], [0.1, -0.08], [-0.075, -0.08], [-0.12, -0.01]].map(([x, y]) => new THREE.Vector2(x * s, y));
    aussen.holes.push(new THREE.Path(loch));
    const o = { bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 };
    return [
      gefaerbt(new THREE.ExtrudeGeometry(aussen, { depth: 0.05, ...o }), BRILLE, 0.85),
      gefaerbt(new THREE.ExtrudeGeometry(new THREE.Shape(loch), { depth: 0.012, bevelEnabled: false }).translate(0, 0, 0.022), 0x4c6076, 0.55),
      // Ein Streifen Himmel spiegelt sich im Glas
      quader(0.05, 0.13, 0.006, s * 0.02, 0.005, 0.038, 0xa9c6dc, 0.002).applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.45)),
    ].map((g) => g.translate(s * 0.205, 0, 0));
  };
  const vorn = buendeln([...rahmen(1), ...rahmen(-1), quader(0.1, 0.05, 0.06, 0, 0.055, 0.03, BRILLE, 0.015)]);
  // Sie liegt schräg auf der Tolle, die Gläser zeigen nach vorn oben
  const auf = aufKopf(schaedel, 0, 57, 0.12);
  vorn.scale(0.84, 0.84, 0.84).rotateX(-0.82).translate(auf.x, auf.y, auf.z);
  const buegel = [-1, 1].flatMap((s) => {
    const [ecke, ohr] = [auf.clone().add(V(s * 0.325, 0.05, -0.02)), aufKopf(schaedel, s * 100, 13, 0.075)];
    const knick = aufKopf(schaedel, s * 74, 37, 0.105);
    return [rohr(0.024, ecke, knick, BRILLE), rohr(0.024, knick, ohr, BRILLE, 0.018), gefaerbt(new THREE.SphereGeometry(0.026, 8, 6).translate(knick.x, knick.y, knick.z), BRILLE)];
  });
  return [vorn, ...buegel];
};

const kopfschmuck = einmal((modelle: Modelle): THREE.BufferGeometry => {
  const { gesicht, schaedel } = kopfformen(modelle);
  const teile = [...haare(schaedel), ...brille(schaedel)];

  // Blonder Schnauzer, an den Enden etwas länger
  const [bart, spitze] = [0xe0b469, 0xb98644].map((f) => new THREE.Color(f));
  teile.push(schale(gesicht, 40, 8, (u, v) => {
    const s = (u - 0.5) * 2;
    const a = Math.abs(s);
    const oben = -14.2 - a * a * 5.5;
    const unten = -19.4 - a * 5.4 + 1.6 * Math.exp(-((s / 0.12) ** 2));
    const saum = Math.min(1, (1 - a) * 5, v * 4, (1 - v) * 3.4);
    const haarig = Math.sin(s * 46 + v * 5) * 0.006;
    return { seite: s * 23.5, hoch: oben + (unten - oben) * v, dicke: (0.043 - a * 0.01 + haarig) * Math.max(0, saum) - 0.004, farbe: bart.clone().lerp(spitze, v * 0.55 + (haarig < 0 ? 0.2 : 0)) };
  }));
  // Freches Lächeln, ein Mundwinkel höher als der andere
  const [zahn, lippe] = [0xfffaf0, 0xb0584c].map((f) => new THREE.Color(f));
  teile.push(gitter(18, 6, (u, v) => {
    const s = (u - 0.5) * 2;
    const schief = s * 1.3;
    const [oben, unten] = [-25.6 + s * s * 4 + schief, -32 + s * s * 10.4 + schief];
    const rand = Math.min(v, 1 - v, (1 - Math.abs(s)) * 1.4) < 0.17;
    return { ort: aufKopf(gesicht, s * 14.5, oben + (unten - oben) * v, rand ? 0.012 : 0.017), farbe: rand ? lippe : zahn };
  }));
  // Perlenohrringe an kleinen Goldhaken
  for (const s of [-1, 1]) {
    const ohr = aufKopf(schaedel, s * 80, -21, 0.05);
    teile.push(gefaerbt(new THREE.TorusGeometry(0.03, 0.01, 6, 12).translate(ohr.x, ohr.y + 0.045, ohr.z), GOLD, 0.8), gefaerbt(new THREE.SphereGeometry(0.047, 12, 10).scale(1, 1.15, 1).translate(ohr.x, ohr.y - 0.03, ohr.z), 0xfffdf6, 0.86));
  }
  return buendeln(teile).translate(0, -1.241, 0);
});

// ---------- Körper ----------

/** Weites Shirt bis über die Hüfte. */
const SHIRT: Profil = [
  [1.27, 0.12, 0.12], [1.215, 0.2, 0.165], [1.16, 0.3, 0.215], [1.09, 0.355, 0.26], [0.99, 0.372, 0.288], [0.88, 0.366, 0.292], [0.75, 0.366, 0.296], [0.62, 0.374, 0.304], [0.5, 0.376, 0.308],
];
const umfang = umfangVon(SHIRT);

/** Offene Steppweste: dicke Wülste, dazwischen Nähte. Vorn bleibt das Shirt frei. */
const weste = (): THREE.BufferGeometry => {
  const [oben, unten] = [1.235, 0.565];
  const [stoff, naht, futter] = [WESTE, 0x4d5230, FUTTER].map((f) => new THREE.Color(f));
  const punkt = (u: number, v: number, ab: number) => {
    const y = oben + (unten - oben) * v;
    const offen = (24 + 13 * v + 16 * (1 - THREE.MathUtils.smoothstep(v, 0, 0.16))) * RAD;
    const w = offen + (Math.PI * 2 - offen * 2) * u;
    const [b, t] = umfang(y);
    const rand = Math.min(1, u * 16, (1 - u) * 16);
    const wulst = Math.sqrt(Math.abs(Math.sin(v * Math.PI * 5.5))) * Math.min(1, v * 9);
    const weit = 0.012 + ab * (0.02 + 0.046 * wulst) * Math.sqrt(rand);
    return { y, w, wulst: wulst * rand, ort: V(Math.sin(w) * (b + weit), y, Math.cos(w) * (t + weit + 0.012)) };
  };
  const aussen = gitter(56, 34, (u, v) => {
    const p = punkt(u, v, 1);
    const seite = Math.min(u, 1 - u);
    const kante = seite < 0.016 || v < 0.03 || v > 0.985;
    return { ort: p.ort, farbe: kante ? naht : naht.clone().lerp(stoff, Math.min(1, p.wulst * 1.25)).multiplyScalar(1.06 - v * 0.16) };
  });
  const kragen = gitter(40, 4, (u, v) => {
    const w = (46 + 268 * u) * RAD;
    const [b, t] = umfang(1.2);
    const weit = 0.035 - Math.abs(v - 0.5) * 0.03;
    return { ort: V(Math.sin(w) * (b * 0.94 + weit), 1.17 + v * 0.115, Math.cos(w) * (t * 0.95 + weit)), farbe: v > 0.86 || v < 0.1 ? naht : stoff };
  });
  // Brusttaschen mit Klappe und Druckknopf
  const taschen = [-1, 1].flatMap((s) => {
    const p = punkt(s > 0 ? 0.105 : 0.895, 0.62, 1).ort;
    const dreh = s * 0.72;
    return [
      quader(0.19, 0.15, 0.035, 0, 0, 0, 0x687040, 0.014), quader(0.205, 0.06, 0.045, 0, 0.062, 0.004, WESTE, 0.012), gefaerbt(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8).rotateX(Math.PI / 2).translate(0, 0.045, 0.03), SILBER, 0.8),
    ].map((g) => g.rotateY(dreh).translate(p.x * 1.03, p.y, p.z * 1.03));
  });
  const innen = gitter(8, 6, (u, v) => {
    const p = punkt(u * 0.03, v, 0.2);
    return { ort: p.ort, farbe: futter };
  });
  return buendeln([aussen, kragen, innen, ...taschen]);
};

/** Kurze weite Hose, darunter Bein und Socke. Nur die Hose und die Socke tragen eigene Farben. */
const hosenbein = (s: 1 | -1) => {
  const profil: [number, number, number][] = [[0.6, 0.13, 0.9], [0.54, 0.164, 0.95], [0.47, 0.174, 1], [0.41, 0.178, 1.02], [0.36, 0.184, 1.06], [0.325, 0.188, 1.12], [0.31, 0.186, 0.8], [0.33, 0.14, 0.45]];
  return rundum(30, profil.length - 1, (u, v) => {
    const w = (0.5 - u) * Math.PI * 2;
    const [y, r, hell] = profil[Math.round(v * (profil.length - 1))];
    const cord = 1 + 0.07 * Math.sin(w * 30);
    const innen = Math.max(0, -s * Math.sin(w)) * 0.03;
    return { ort: V(s * 0.18 + Math.sin(w) * (r - innen), y + Math.sin(w * 2 + s) * 0.005, Math.cos(w) * r + 0.012), farbe: new THREE.Color(HOSE).multiplyScalar(hell * cord) };
  });
};
const WADE: [number, number][] = [[0.4, 0.132], [0.34, 0.132], [0.28, 0.122], [0.22, 0.12], [0.17, 0.112], [0.12, 0.1]];
const wade = (s: 1 | -1) => rundum(24, 20, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const y = 0.4 - 0.28 * v;
  let i = 1;
  while (i < WADE.length - 1 && y < WADE[i][0]) i++;
  const [a, b] = [WADE[i - 1], WADE[i]];
  const r = a[1] + ((b[1] - a[1]) * (a[0] - y)) / (a[0] - b[0]);
  return { ort: V(s * 0.18 + Math.sin(w) * r, y, Math.cos(w) * r + 0.012), farbe: new THREE.Color(1, 1, 1) };
});
const socke = (s: 1 | -1) => rundum(22, 5, (u, v) => {
  const w = (0.5 - u) * Math.PI * 2;
  const r = [0.112, 0.124, 0.122, 0.126, 0.124, 0.12][Math.round(v * 5)];
  const streifen = v > 0.15 && v < 0.35;
  return { ort: V(s * 0.18 + Math.sin(w) * r, 0.2 - v * 0.12, Math.cos(w) * r + 0.012), farbe: new THREE.Color(streifen ? 0xc8752e : 0xf6f4ee) };
});

/** Tuch um den Hals, vorn verknotet, mit zwei Zipfeln. */
const halstuch = (): THREE.BufferGeometry[] => {
  const ring = gitter(48, 8, (u, v) => {
    const w = (u - 0.5) * Math.PI * 2;
    const q = v * Math.PI * 2;
    const vorn = Math.max(0, Math.cos(w)) ** 3;
    const falte = 1 + 0.12 * Math.sin(w * 9 + q * 2);
    const [breit, tief] = [0.262, 0.222];
    const r = 0.052 * falte;
    return { ort: V(Math.sin(w) * (breit + Math.cos(q) * r), 1.215 - vorn * 0.075 + Math.sin(q) * (0.062 + vorn * 0.012), Math.cos(w) * (tief + Math.cos(q) * r) + vorn * 0.055), farbe: new THREE.Color(1, 1, 1) };
  });
  const uv = ring.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i));
  const knoten = new THREE.SphereGeometry(0.066, 14, 10).scale(1.05, 0.95, 0.85).translate(0, 1.12, 0.335);
  const zipfel = [-1, 1].map((s) => gitter(6, 6, (u, v) => {
    const breit = 0.03 + 0.058 * Math.sin(Math.min(1, v * 1.15) * 2.2);
    const x = s * (0.012 + v * 0.1) + (u - 0.5) * 2 * breit * (v > 0.95 ? 0.3 : 1);
    return { ort: V(x, 1.1 - v * 0.23 - Math.abs(u - 0.5) * 0.02, 0.345 + Math.sin(u * Math.PI) * 0.02 - v * 0.012 + (s > 0 ? 0.008 : 0)), farbe: new THREE.Color(1, 1, 1) };
  }));
  for (const z of zipfel) {
    const p = z.getAttribute('uv');
    for (let i = 0; i < p.count; i++) p.setXY(i, 0.1 + p.getX(i) * 0.2, p.getY(i));
  }
  return [ring, knoten, ...zipfel];
};

/** Goldene Digitaluhr links, dünnes Silberkettchen rechts. */
const schmuck = einmal(() => {
  const y = 1.107;
  return buendeln([
    ...[-0.024, -0.008, 0.008, 0.024].map((d) => gefaerbt(new THREE.TorusGeometry(0.094, 0.0115, 6, 22).rotateY(Math.PI / 2).translate(0.7 + d, y, 0), GOLD, 0.72)),
    quader(0.105, 0.03, 0.115, 0.7, y + 0.1, 0, GOLD, 0.012), quader(0.075, 0.01, 0.07, 0.7, y + 0.116, 0, 0xb9c3ae, 0.003), quader(0.012, 0.006, 0.044, 0.7, y + 0.122, 0, 0x2a2e2a, 0.001),
    gefaerbt(new THREE.TorusGeometry(0.09, 0.012, 6, 22).rotateY(Math.PI / 2).translate(-0.7, y, 0), SILBER, 0.8),
  ]);
});
/** Perlenkette, die unter dem Tuch hervorschaut. */
const kette = einmal(() => buendeln([...Array(15).keys()].map((i) => {
  const w = (i - 7) * 0.098;
  return gefaerbt(new THREE.SphereGeometry(0.0165, 8, 6).translate(Math.sin(w) * 0.27, 1.1 - Math.cos(w * 1.9) * 0.055, 0.212 + Math.cos(w) * 0.105), 0xfff6e2, 0.8);
})));

const koerperteile = einmal((modelle: Modelle) => {
  const barbar = (name: string, felder: string[]) =>
    dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, name).geometry, (feld) => felder.includes(feld));
  const skelett = (netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Body') as THREE.SkinnedMesh).skeleton;
  const haut = (g: THREE.BufferGeometry, w: Gewichte) => haeuten(skelett, g, w);
  const brust: Gewichte = () => [['chest', 1]];
  const je = <T>(f: (s: 1 | -1, n: 'l' | 'r') => T) => ({ l: f(1, 'l'), r: f(-1, 'r') });
  return {
    shirt: haut(rumpfForm(SHIRT)(0, 0.008), rumpfgewicht),
    weste: haut(weste(), rumpfgewicht),
    aermel: je((s, n) => haut(arm(s, 0.14, 0.53, 0.055), armgewicht(n))),
    arme: je((s, n) => haut(arm(s, 0.3, 0.8), armgewicht(n))),
    hose: je((s, n) => haut(hosenbein(s), beingewicht(n))),
    waden: je((s, n) => haut(wade(s), beingewicht(n))),
    socken: je((s, n) => haut(socke(s), beingewicht(n))),
    tuch: halstuch().map((g) => haut(g, brust)),
    kette: haut(kette(0), brust),
    schmuck: haut(schmuck(0), ({ x }) => [[x > 0 ? 'lowerarml' : 'lowerarmr', 1]]),
    haende: ['Barbarian_ArmLeft', 'Barbarian_ArmRight'].map((n) => barbar(n, ['7,2'])),
    schuhe: ['Barbarian_LegLeft', 'Barbarian_LegRight'].map((n) => barbar(n, ['3,2'])),
    huefte: barbar('Barbarian_Body', ['7,1']),
  };
});

// ---------- Gegenstände ----------

/** Zeigefinger und kleiner Finger für die Pommesgabel, auf der Faust. */
const gabel = einmal(() => buendeln([-1, 1].map((s) => gefaerbt(new THREE.CapsuleGeometry(0.036, 0.13, 4, 10).rotateZ(-s * 0.16).translate(s * 0.066, 0.165, 0).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2), HAND, 0.9))));
/** Eigene Kopien, der Umriss rechnet Werte in die Form hinein. */
const [moppform, laptopform, handyform] = (['mopp', 'laptop', 'handy'] as const).map((n) => einmal(() => requisit(n).clone()));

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
    kopf: farbfelder(bild('ritter', 'Knight_Head'), { '0,0': HAUT, '1,0': '#c0903f' }),
    barbar: farbfelder(bild('barbar', 'Barbarian_Body'), { '7,2': HAND, '7,1': '#34343f', '3,2': '#f6f4ee' }),
    shirt: shirt(HAUT), aermel: shirtaermel(), arm: drachen(HAUT, false), beinL: bein('l', HAUT), beinR: bein('r', HAUT), tuch: tuch(),
  };
  const stoffe = {
    kopf: toonStoff({ map: texturen.kopf }), barbar: toonStoff({ map: texturen.barbar }), arm: toonStoff({ map: texturen.arm }),
    shirt: toonStoff({ map: texturen.shirt, beidseitig: true }), aermel: toonStoff({ map: texturen.aermel, beidseitig: true }),
    beinL: toonStoff({ map: texturen.beinL }), beinR: toonStoff({ map: texturen.beinR }), tuch: toonStoff({ map: texturen.tuch, beidseitig: true }),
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
  g.tuch.forEach((f) => haut(f, stoffe.tuch));
  for (const s of ['l', 'r'] as const) {
    haut(g.aermel[s], stoffe.aermel);
    haut(g.arme[s], stoffe.arm);
    haut(g.waden[s], s === 'l' ? stoffe.beinL : stoffe.beinR);
    haut(g.hose[s], farbig);
    haut(g.socken[s], farbig);
  }
  for (const f of [g.weste, g.kette, g.schmuck]) haut(f, farbig);

  const netz = (f: THREE.BufferGeometry, m: THREE.Material = farbig) => new THREE.Mesh(f, m);
  const kopf = modell.getObjectByName('head')!;
  kopf.add(netz(kopfschmuck(modelle)));

  const rechts = modell.getObjectByName('handslotr')!;
  const [mopp, laptop, handy, finger] = [netz(moppform(0)), netz(laptopform(0)), netz(handyform(0)), netz(gabel(0))];
  [mopp.name, laptop.name, handy.name] = ['Mopp', 'Laptop', 'Handy'];
  mopp.rotation.x = Math.PI;
  mopp.position.y = 0.25;
  // Aufrecht, der Bildschirm zeigt vom Arm weg nach vorn
  handy.position.set(0.1, 0, 0.24);
  handy.quaternion.setFromAxisAngle(V(1, 1, 1).normalize(), (Math.PI * 2) / 3);
  rechts.add(mopp, handy, finger);
  laptop.position.set(0, 0.3, 0.52);
  modell.add(laptop);

  const zusatz = zusatzFuer(modell, skelett);
  const arme = (['l', 'r'] as const).map((s) => ({ s: s === 'l' ? 1 : -1, oben: zusatz(`upperarm${s}`), unten: zusatz(`lowerarm${s}`) }));
  const beine = (['l', 'r'] as const).map((s) => zusatz(`upperleg${s}`));
  const [brust, genick] = [zusatz('chest'), zusatz('head')];
  const d = new THREE.Quaternion();
  const drehung = (x: number, y: number, z: number) => d.setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  const haltung = { klimmzug: 0, nuss: 0, anruf: 0, tippen: 0, gabel: 0 };
  let zeit = 0;
  return {
    modell, stoffe: [...Object.values(stoffe), farbig], texturen: Object.values(texturen),
    wechselteile: [
      { teil: mopp, zeigen: (l, handlung) => handlung === 'wischen' && !l.gefallen },
      { teil: handy, zeigen: (l, handlung) => handlung === 'telefonieren' && !l.gefallen },
      { teil: laptop, zeigen: (l) => l.arbeitet && !l.gefallen },
      { teil: finger, zeigen: (l, handlung) => (l.siegt || handlung === 'jubel') && !l.gefallen },
    ],
    bewegen: (dt, l, handlung, fortschritt) => {
      zeit += dt;
      const lebt = !l.gefallen;
      const ueberblenden = (was: keyof typeof haltung, an: boolean, schnell = 20) => (haltung[was] += (Number(an && lebt) - haltung[was]) * (1 - Math.exp(-dt * schnell)));
      const zug = ueberblenden('klimmzug', handlung === 'klimmzug' && fortschritt < 2.6);
      const nuss = ueberblenden('nuss', handlung === 'kopfnuss', 40);
      const anruf = ueberblenden('anruf', handlung === 'telefonieren');
      const tippen = ueberblenden('tippen', l.arbeitet, 30);
      const jubel = ueberblenden('gabel', l.siegt || handlung === 'jubel', 9);
      // Der Mischer lässt die Größe der Knochen in Ruhe
      kopf.scale.setScalar(KOPFGROESSE);

      // Kopfnuss: erst ausholen, dann nach vorn schnellen
      const wucht = fortschritt < 0.72 ? -0.45 * Math.sin((Math.min(1, fortschritt / 0.6) * Math.PI) / 2) : THREE.MathUtils.lerp(-0.45, 0.85, Math.min(1, (fortschritt - 0.72) / 0.28)) * Math.max(0, 1 - Math.max(0, fortschritt - 1.15) * 1.4);
      brust.drehen(nuss * wucht * 0.75 + tippen * 0.16, 0, 0);
      genick.drehen(nuss * wucht * 0.6 + tippen * 0.2 - jubel * 0.12, Math.sin(zeit * 0.9) * 0.12 * tippen, jubel * Math.sin(zeit * 7) * 0.05);
      // Am höchsten Punkt schwingen die Beine nach vorn
      const schwung = zug * THREE.MathUtils.smoothstep(fortschritt, 0.9, 1.5);
      for (const b of beine) b.drehen(-1.25 * schwung, 0, 0);
      modell.rotation.x = -0.6 * schwung;
      for (const a of arme) {
        if (zug > 0.01) {
          a.oben.stellen(drehung(0, a.s * -0.75, a.s * 0.5), zug);
          a.unten.stellen(drehung(0, a.s * -0.1, a.s * 0.55), zug);
        } else if (tippen > 0.01) {
          a.oben.stellen(drehung(0, a.s * -1.05, a.s * -0.78), tippen);
          a.unten.stellen(drehung(Math.sin(zeit * 23 + a.s * 1.6) * 0.09, a.s * -0.35, a.s * 0.45), tippen);
        } else if (nuss > 0.01) {
          // Arme nach hinten, der Kopf hat Vorfahrt
          a.oben.stellen(drehung(0, a.s * 0.5, a.s * -0.75), nuss * 0.85);
          a.unten.stellen(drehung(0, a.s * -0.7, 0), nuss * 0.85);
        } else if (a.s < 0 && anruf > 0.01) {
          a.oben.stellen(drehung(0, a.s * -1.25, a.s * 0.02), anruf);
          a.unten.stellen(drehung(0, 0, a.s * (0.12 + Math.sin(zeit * 40) * 0.03)), anruf);
        } else if (a.s < 0 && jubel > 0.01) {
          a.oben.stellen(drehung(0, a.s * -0.75, a.s * (0.12 + Math.sin(zeit * 7) * 0.12)), jubel);
          a.unten.stellen(drehung(0, a.s * 0.25, a.s * 1.1), jubel);
        }
      }
    },
  };
}

export const kusi: Aussehen = {
  bauen,
  animationen: { steht: 'Unarmed_Idle', arbeitet: 'Sit_Floor_Idle', siegt: { beginn: 'Cheer', dann: 'Unarmed_Idle' } },
};
