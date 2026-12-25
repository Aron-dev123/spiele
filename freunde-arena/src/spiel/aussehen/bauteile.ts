import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buendeln, gefaerbt, gitter } from './form';
import { einmal } from './teile';

/** Kleinteile, die mehrere Figuren benutzen. */
const PAPIER = 0xf6efdc;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Fünfzackiger Stern als flache Scheibe. */
export function stern(radius: number, dick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.42 : radius;
    const w = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: dick, bevelEnabled: false });
}
export const quader = (b: number, h: number, t: number, x: number, y: number, z: number, farbe: number, rund = 0.04, neigung = 0): THREE.BufferGeometry =>
  gefaerbt(new RoundedBoxGeometry(b, h, t, rund < 0.031 ? 1 : 2, rund).rotateX(neigung).translate(x, y, z), farbe);
export const rohr = (r: number, von: THREE.Vector3, nach: THREE.Vector3, farbe: number, r2 = r): THREE.BufferGeometry => {
  const l = nach.clone().sub(von);
  const g = new THREE.CylinderGeometry(r2, r, l.length(), 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), l.clone().normalize()));
  return gefaerbt(g.translate(...von.clone().add(nach).multiplyScalar(0.5).toArray()), farbe);
};

export const BALLFARBEN = [0xe0392f, 0xf5b81e, 0x2f7fd0];
/** Jonglierball aus sechs Stoffstreifen, abwechselnd bunt und hell. */
export const jonglierball = (bunt: number, radius = 0.115): THREE.BufferGeometry => {
  const [a, b] = [bunt, 0xfff6e4].map((f) => new THREE.Color(f));
  return gitter(24, 12, (u, v) => {
    const [w, h] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return { ort: V(Math.cos(w) * Math.cos(h), Math.sin(h), Math.sin(w) * Math.cos(h)).multiplyScalar(radius), farbe: Math.floor(u * 5.999) % 2 ? a : b };
  });
};

/** Tennisball mit heller Naht, 26 cm dick, damit man ihn von oben noch erkennt. */
export const tennisball = einmal(() => {
  const r = 0.13;
  const filz = gitter(28, 18, (u, v) => {
    const [w, h] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    const rau = Math.sin(u * 190) * Math.sin(v * 130);
    return { ort: V(Math.cos(w) * Math.cos(h), Math.sin(h), Math.sin(w) * Math.cos(h)).multiplyScalar(r), farbe: new THREE.Color(0xd4ee2c).multiplyScalar(0.96 + rau * 0.05) };
  });
  // Die Naht schlängelt sich in einer geschlossenen Welle um den Ball
  const naht = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * Math.PI * 2;
    return V(0.72 * Math.cos(t) + 0.28 * Math.cos(3 * t), 0.72 * Math.sin(t) - 0.28 * Math.sin(3 * t), 0.9 * Math.sin(2 * t)).normalize().multiplyScalar(r * 0.985);
  }), true);
  return buendeln([filz, gefaerbt(new THREE.TubeGeometry(naht, 72, 0.0105, 5, true), 0xfffff2, 1)]);
});

export const zigarette = einmal(() => buendeln([
  rohr(0.024, V(0, 0, 0), V(0, 0, 0.17), PAPIER, 0.03), rohr(0.026, V(0, 0, -0.03), V(0, 0, 0.012), 0xd8a058),
]));
export const glut = new THREE.SphereGeometry(0.033, 8, 6).translate(0, 0, 0.18);
export const glutstoff = new THREE.MeshBasicMaterial({ color: 0xff6a20 });

/** Zwei Räder mit Achse, Sterne als Felgen. */
export const kartachse = (r: number, breit: number, felge = 0xe8c050) => {
  const teile = [-1, 1].flatMap((s) => {
    const x = s * breit;
    const reifen = gefaerbt(new THREE.CylinderGeometry(r, r, 0.2, 18).rotateZ(Math.PI / 2).translate(x, 0, 0), 0x2a2830, 0.8);
    return [reifen, gefaerbt(stern(r * 0.72, 0.03).rotateY(s * (Math.PI / 2)).translate(x + s * 0.09, 0, 0), felge, 0.9)];
  });
  return buendeln([...teile, rohr(0.035, V(-breit, 0, 0), V(breit, 0, 0), 0x6a6874)]);
};

/** Grün, Lila und Orange, damit man auch von oben sieht, dass es Geld ist. */
export const SCHEINFARBEN = [0x74c46a, 0xb48ae0, 0xf0a04a];
/** Erfundener Geldschein mit heller Kante, rundem Bild und zwei Streifen. Liegt flach, quer entlang x. */
export const geldschein = (farbe: number, breit = 0.46, tief = 0.23, welle = 0.02): THREE.BufferGeometry => {
  const [grund, hell, dunkel] = [new THREE.Color(farbe), new THREE.Color(0xfff8e6), new THREE.Color(farbe).multiplyScalar(0.5)];
  return gitter(22, 11, (u, v) => {
    const [x, y] = [(u - 0.5) * 2, (v - 0.5) * 2];
    const r = Math.hypot(x * 2, y);
    const saum = Math.abs(x) > 0.93 || Math.abs(y) > 0.88;
    const streifen = Math.abs(Math.abs(x) - 0.72) < 0.06 && Math.abs(y) < 0.62;
    return { ort: V((x * breit) / 2, Math.sin(x * 2.6) * welle, (y * tief) / 2), farbe: saum ? hell : r < 0.34 ? dunkel : r < 0.64 ? hell : streifen ? dunkel : grund };
  });
};

/** Leiterspitze: Querbalken mit rot-weißen Streifen, zwei Haken und ein gelbes Licht. */
export const leiterspitze = (): THREE.BufferGeometry => buendeln([
  ...[0, 1, 2, 3, 4].map((i) => quader(0.18, 0.17, 0.13, (i - 2) * 0.18, 0, 0, i % 2 ? 0xfdfaf2 : 0xd8322e, 0.015)),
  ...[-1, 1].flatMap((s) => [rohr(0.035, V(s * 0.3, 0, 0.04), V(s * 0.3, -0.04, 0.26), 0x8a909c), rohr(0.035, V(s * 0.3, -0.04, 0.26), V(s * 0.3, -0.2, 0.24), 0x8a909c)]),
  gefaerbt(new THREE.SphereGeometry(0.085, 10, 8).translate(0, 0.14, 0), 0xffd02a, 1),
]);

/** Paket mit Schnur und Schleife, Mitte im Ursprung. */
export const paeckchen = (b: number, h: number, t: number): THREE.BufferGeometry[] => [
  quader(b, h, t, 0, 0, 0, 0xc8955a, 0.03), quader(b * 1.02, h * 1.02, t * 0.13, 0, 0, 0, 0xe85a3a, 0.01), quader(b * 0.13, h * 1.02, t * 1.02, 0, 0, 0, 0xe85a3a, 0.01), quader(b * 0.32, h * 0.26, 0.012, b * 0.26, -h * 0.2, t / 2 + 0.004, 0xfffdf4, 0.004),
  ...[-1, 1].map((s) => gefaerbt(new THREE.TorusGeometry(h * 0.17, h * 0.05, 7, 16).scale(1, 0.62, 1).rotateZ(s * 0.5).translate(s * h * 0.18, h * 0.6, 0), 0xf07a5a, 0.9)),
];
/** Feuerwerksrakete am Stab, Spitze oben. */
export const feuerwerksrakete = (g: number): THREE.BufferGeometry[] => [
  rohr(0.022, V(0, -0.45, -0.09), V(0, 0.5, -0.09), 0xd8b078), gefaerbt(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 18).translate(0, 0.46, 0.03), 0xe83a4a, 0.85), gefaerbt(new THREE.ConeGeometry(0.17, 0.28, 18).translate(0, 0.84, 0.03), 0xf6d050, 0.85),
  ...[0.32, 0.5].map((y) => gefaerbt(new THREE.CylinderGeometry(0.124, 0.124, 0.07, 18).translate(0, y, 0.03), 0xfffdf6, 0.95)), rohr(0.014, V(0, 0.22, 0.03), V(0.07, 0.08, 0.1), 0x4a4048),
].map((f) => f.scale(g, g, g));
