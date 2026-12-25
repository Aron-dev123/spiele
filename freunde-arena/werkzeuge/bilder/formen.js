// Baukasten für die kleinen Modelle, aus denen die Bilder von Items und Augments entstehen.
// Maße: Ein Gegenstand ist etwa 2 groß, y zeigt nach oben, z zum Betrachter. Winkel in Grad.
// Farben: '#rrggbb', davor wahlweise ein Stoff: m: Metall, l: Lack, s: Stoff, g: Glas, e: leuchtet, h: Holz
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

const GRAD = Math.PI / 180;
Object.assign(T.Object3D.prototype, {
  /** verschieben */
  an(x = 0, y = 0, z = 0) { this.position.set(x, y, z); return this; },
  /** drehen */
  dr(x = 0, y = 0, z = 0) { this.rotation.set(x * GRAD, y * GRAD, z * GRAD); return this; },
  /** Größe */
  gr(x = 1, y = x, z = x) { this.scale.set(x, y, z); return this; },
  /** Blick auf das fertige Modell: seitlich, von oben, gekippt */
  blick(seite = -28, oben = 20, kippen = 0) { this.userData.blick = [seite, oben, kippen]; return this; },
});

const holzbild = () => {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 34; i++) {
    g.strokeStyle = `rgba(70,30,10,${0.12 + 0.2 * ((i * 37) % 10) / 10})`;
    g.lineWidth = 1 + ((i * 13) % 5);
    g.beginPath();
    for (let y = 0; y <= 256; y += 16) g.lineTo(i * 8 + Math.sin(y / 40 + i) * 4, y);
    g.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
};
let holz;
const stoffe = new Map();
export function stoff(farbe) {
  if (farbe.isMaterial) return farbe;
  if (stoffe.has(farbe)) return stoffe.get(farbe);
  const [, art = '', f] = /^(?:(\w):)?(.+)$/.exec(farbe);
  const m = new T.MeshPhysicalMaterial({ color: f, roughness: 0.55, side: T.DoubleSide, envMapIntensity: 0.55 });
  if (art === 'm') Object.assign(m, { metalness: 0.92, roughness: 0.3, envMapIntensity: 1.5 });
  if (art === 'l') Object.assign(m, { roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.8 });
  if (art === 's') Object.assign(m, { roughness: 1, envMapIntensity: 0.35 });
  if (art === 'g') Object.assign(m, { roughness: 0.08, transparent: true, opacity: 0.5, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
  if (art === 'e') { m.emissive.set(f); m.emissiveIntensity = 0.75; }
  if (art === 'h') { m.map = holz ??= holzbild(); m.roughness = 0.7; }
  stoffe.set(farbe, m);
  return m;
}
let nr = 0;
const netz = (geo, farbe, id = ++nr) => {
  const m = new T.Mesh(geo, stoff(farbe));
  m.castShadow = m.receiveShadow = !farbe.isMaterial && !/^g:/.test(farbe);
  m.userData.id = id;
  return m;
};

export const G = (...teile) => { const g = new T.Group(); g.add(...teile.flat(9).filter(Boolean)); return g; };
/** Alles gilt als ein Teil: keine Trennlinien dazwischen. */
export const EIN = (...teile) => { const g = G(...teile); const id = ++nr; g.traverse((o) => { if (o.isMesh) o.userData.id = id; }); return g; };
/** `n`-mal, f(i, Winkel in Grad) */
export const N = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i * 360) / n));
/** Kasten: Breite, Höhe, Tiefe */
export const K = (b, h, t, farbe, rund = 0.06) => netz(new RoundedBoxGeometry(b, h, t, 4, Math.min(rund, b / 2.01, h / 2.01, t / 2.01)), farbe);
/** Drehkörper aus [Radius, Höhe]. `glatt` rundet die Linie. */
export const L = (punkte, farbe, glatt = false) => {
  let p = punkte.map(([x, y]) => new T.Vector2(Math.max(0, x), y));
  if (glatt) p = new T.SplineCurve(p).getPoints(punkte.length * 8).map((v) => (v.x < 0 ? new T.Vector2(0, v.y) : v));
  return netz(new T.LatheGeometry(p, 48), farbe);
};
/** Zylinder, unten Radius r, oben r2, mit gebrochenen Kanten */
export const Z = (r, h, farbe, r2 = r, rund = 0.04) => {
  const k = Math.min(rund, r * 0.5, h * 0.45);
  const k2 = Math.min(k, r2 * 0.5);
  const bogen = (R, y, q, von) => N(5, (i) => { const w = ((von + (i * 90) / 4) * Math.PI) / 180; return [R - q + Math.cos(w) * q, y + Math.sin(w) * q]; });
  return L([[0, -h / 2], ...bogen(r, -h / 2 + k, k, -90), ...bogen(r2, h / 2 - k2, k2, 0), [0, h / 2]], farbe);
};
export const KU = (r, farbe, x = 1, y = 1, z = 1) => netz(new T.SphereGeometry(r, 40, 28), farbe).gr(x, y, z);
/** Halbkugel, offen nach unten */
export const HK = (r, farbe, bis = 90) => netz(new T.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, bis * GRAD), farbe);
/** Ring in der xy-Ebene */
export const RI = (R, r, farbe, grad = 360) => netz(new T.TorusGeometry(R, r, 18, 64, grad * GRAD), farbe);
/** Schlauch oder Draht durch Punkte, mit runden Enden */
export const R = (punkte, r, farbe, zu = false) => {
  const v = punkte.map((p) => new T.Vector3(p[0], p[1], p[2] ?? 0));
  const id = ++nr;
  const kurve = v.length === 2 ? new T.LineCurve3(...v) : new T.CatmullRomCurve3(v, zu, 'centripetal');
  const g = new T.Group();
  g.add(netz(new T.TubeGeometry(kurve, v.length === 2 ? 1 : v.length * 14, r, 14, zu), farbe, id));
  if (!zu) for (const p of [v[0], v.at(-1)]) { const k = netz(new T.SphereGeometry(r, 16, 12), farbe, id); k.position.copy(p); g.add(k); }
  return g;
};
/** Platte aus einem SVG-Pfad im Feld 48 × 48 */
export const P = (pfad, tiefe, farbe, rund = 0.05) => {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${pfad}"/></svg>`);
  const formen = paths.flatMap((p) => SVGLoader.createShapes(p));
  const q = Math.min(rund, tiefe * 0.45);
  const geo = new T.ExtrudeGeometry(formen, { depth: Math.max(0.001, tiefe - 2 * q) * 24, bevelEnabled: q > 0, bevelThickness: q * 24, bevelSize: q * 24, bevelOffset: -q * 24, bevelSegments: 4, curveSegments: 20 });
  geo.translate(-24, -24, (-(tiefe - 2 * q) * 24) / 2);
  geo.scale(1 / 24, 1 / 24, 1 / 24);
  geo.rotateX(Math.PI);
  return netz(geo, farbe);
};
/** Stern oder Zahnrad: außen, innen, Zacken */
export const S = (aussen, innen, zacken, tiefe, farbe, rund = 0.05, breit = 0) => {
  const p = [];
  for (let i = 0; i < zacken; i++) {
    const w = (i / zacken) * Math.PI * 2 - Math.PI / 2;
    const s = Math.PI / zacken;
    for (const [r, d] of breit ? [[innen, -s * (breit + 0.25)], [aussen, -s * breit], [aussen, s * breit], [innen, s * (breit + 0.25)]] : [[aussen, 0], [innen, s]]) p.push(`${24 + Math.cos(w + d) * r * 24} ${24 + Math.sin(w + d) * r * 24}`);
  }
  return P(`M${p.join('L')}z`, tiefe, farbe, rund);
};
/** Bemalte Fläche: `malen` zeichnet in ein Feld, das 100 Punkte breit ist. */
export const B = (b, h, malen, art = '') => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: Math.round((512 * h) / b) });
  const g = c.getContext('2d');
  g.scale(5.12, 5.12);
  g.lineCap = g.lineJoin = 'round';
  malen(g, (100 * h) / b);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new T.MeshPhysicalMaterial({ map: t, transparent: true, alphaTest: 0.02, roughness: art === 'm' ? 0.3 : 0.6, metalness: art === 'm' ? 0.8 : 0, envMapIntensity: 0.5 });
  if (art === 'e') { m.emissive.set('#fff'); m.emissiveMap = t; m.emissiveIntensity = 0.7; }
  const n = new T.Mesh(new T.PlaneGeometry(b, h), m);
  n.receiveShadow = true;
  n.userData.id = -1;
  return n;
};
/** Schrift auf einer Fläche */
export const TX = (text, h, farbe, art = '') => B(h * Math.max(1, text.length * 0.66), h, (g, H) => {
  g.fillStyle = farbe;
  g.font = `900 ${H * 0.8}px "Alegreya Sans", "DejaVu Sans", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 50, H * 0.58);
}, art);
/** Münze */
export const MUENZE = (r = 0.4) => G(Z(r, r * 0.3, 'm:#ffc23a', r, 0.05), Z(r * 0.72, r * 0.34, 'm:#ffdc6a', r * 0.72, 0.03)).dr(90, 0, 0);
/** Lichtkegel: durchscheinend und unbelichtet */
export const LICHT = (punkte, farbe, deckung = 0.55) => netz(new T.LatheGeometry(punkte.map(([x, y]) => new T.Vector2(x, y)), 48), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: deckung, side: T.DoubleSide, depthWrite: false }));
/** Herz, Blitz, Flamme als Platte */
export const HERZ = (r, tiefe, farbe) => P('M24 42C8 30 5 22 5 16 5 9 10 6 15 6c4 0 7 2 9 6 2-4 5-6 9-6 5 0 10 3 10 10 0 6-3 14-19 26z', tiefe / r, farbe, 0.16).gr(r);
export const BLITZ = (r, tiefe, farbe) => P('M29 3 9 27h12l-5 18 23-26H27l7-16z', tiefe / r, farbe, 0.06).gr(r);
export const FLAMME = (r, tiefe, farbe) => P('M25 3c2 9 13 15 13 27 0 9-6 15-14 15S10 39 10 30c0-6 4-9 6-14 2 3 3 5 5 6 3-6 5-12 4-19z', tiefe / r, farbe, 0.12).gr(r);
/** Musiknote */
export const NOTE = (r, tiefe, farbe) => P('M20 8v22a7 6 0 11-4-5V4l22-3v22a7 6 0 11-4-5V6z', tiefe / r, farbe, 0.04).gr(r);
/** Funkeln */
export const FUNKE = (r, farbe = '#ffffff') => S(r, r * 0.3, 4, 0.05, farbe, 0.01);
/** Zufall mit festem Anfang, damit jedes Bild immer gleich aussieht */
export const zufall = (s = 1) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
export { T };
