import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** So weit darf sich die Oberfläche verschieben, in Metern. Im Kampf ist das weniger als ein Bildpunkt. */
const SPIELRAUM = 0.007;
/** Wie viel Meter Abweichung ein ganzer Sprung in Normale, Farbe oder Texturort wert ist. */
const GEWICHTE: Record<string, number> = { normal: 0.012, color: 0.05, uv: 0.4 };
/** Kleinere Formen bleiben, wie sie sind. */
const KLEIN = 150;

/** Einmal abwarten, bevor die erste Figur entsteht. */
export const vereinfacherBereit: Promise<void> = MeshoptSimplifier.supported ? MeshoptSimplifier.ready : Promise.resolve();

const fertige = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

type Werte = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const zahlen = (a: Werte): Float32Array => {
  const z = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) z[i * a.itemSize + k] = a.getComponent(i, k);
  return z;
};

/** Nimmt nur die Ecken mit, die noch gebraucht werden. */
function auszug(a: Werte, ecken: Uint32Array): THREE.BufferAttribute {
  const { itemSize } = a;
  const [feld, schritt, versatz] = a instanceof THREE.InterleavedBufferAttribute ? [a.data.array, a.data.stride, a.offset] : [a.array, itemSize, 0];
  const neu = new (feld.constructor as Float32ArrayConstructor)(ecken.length * itemSize);
  for (let i = 0; i < ecken.length; i++) for (let k = 0; k < itemSize; k++) neu[i * itemSize + k] = feld[ecken[i] * schritt + versatz + k];
  return new THREE.BufferAttribute(neu, itemSize, a.normalized);
}

/**
 * Leichtere Fassung einer Form für den Kampf. Haare und Bärte bestehen aus vielen
 * Strähnen, von oben ist davon kaum etwas zu sehen. Jede Form wird nur einmal gerechnet.
 */
export function vereinfacht(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const schon = fertige.get(g);
  if (schon) return schon;
  const neu = rechnen(g);
  fertige.set(g, neu);
  return neu;
}

function rechnen(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  if (!MeshoptSimplifier.supported || !g.index || g.index.count < KLEIN * 3) return g;
  const orte = zahlen(p);
  const mass = MeshoptSimplifier.getScale(orte, 3);
  const dazu = Object.keys(GEWICHTE).filter((n) => g.hasAttribute(n));
  const breite = dazu.reduce((s, n) => s + g.getAttribute(n).itemSize, 0);
  const merkmale = new Float32Array(p.count * breite);
  const gewichte: number[] = [];
  for (const n of dazu) {
    const a = g.getAttribute(n);
    const spalte = gewichte.length;
    for (let i = 0; i < p.count; i++) for (let k = 0; k < a.itemSize; k++) merkmale[i * breite + spalte + k] = a.getComponent(i, k);
    for (let k = 0; k < a.itemSize; k++) gewichte.push(GEWICHTE[n] / mass);
  }
  const [ecken] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(g.index.array), orte, 3, merkmale, breite, gewichte, null, 0, SPIELRAUM / mass);
  if (ecken.length > g.index.count * 0.85) return g;
  const neueNummer = new Map<number, number>();
  const folge = ecken.map((e) => {
    if (!neueNummer.has(e)) neueNummer.set(e, neueNummer.size);
    return neueNummer.get(e)!;
  });
  const gebraucht = Uint32Array.from(neueNummer.keys());
  const neu = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) neu.setAttribute(name, auszug(a as Werte, gebraucht));
  neu.setIndex(new THREE.BufferAttribute(gebraucht.length < 65536 ? Uint16Array.from(folge) : folge, 1));
  return neu;
}
