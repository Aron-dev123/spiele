import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiefeAussen, vieleck } from '../../regeln/geometrie';
import type { KartenDaten, Mauerteil } from '../../regeln/karte';
import { naechsteZahl, zufallAusStartwert } from '../../regeln/zufall';
import { verlauf } from '../modelle';

interface Stueck {
  geometrie: THREE.BufferGeometry;
  material: THREE.Material;
}

const MAUER: Record<Mauerteil, [string, boolean]> = {
  ganz: ['wall', false],
  rissig: ['wall_cracked', false],
  halb: ['wall_half', false],
  'auslauf-rechts': ['wall_half_endcap_sloped', false],
  'auslauf-links': ['wall_half_endcap_sloped', true],
};
const MAUERHOEHE = 0.4;

/**
 * Sammelt alle Kulissenteile und legt gleiche Teile in einem einzigen
 * Zeichenaufruf ab. Das hält die Bildrate auch mit vielen Bäumen hoch.
 */
class Bauplatz {
  private readonly teile = new Map<string, Stueck[]>();
  private readonly lagen = new Map<string, THREE.Matrix4[]>();
  private readonly materialien = new Map<string, THREE.Material>();

  constructor(private readonly vorlage: THREE.Object3D) {}

  private stuecke(name: string): Stueck[] {
    let liste = this.teile.get(name);
    if (liste) return liste;
    const wurzel = this.vorlage.getObjectByName(name);
    if (!wurzel) throw new Error(`Kulissenteil „${name}“ fehlt.`);
    wurzel.updateWorldMatrix(true, true);
    const jeMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
    wurzel.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      const m = this.material(o.material as THREE.MeshStandardMaterial);
      jeMaterial.set(m, [...(jeMaterial.get(m) ?? []), g]);
    });
    liste = [...jeMaterial].map(([material, g]) => ({ material, geometrie: mergeGeometries(g)! }));
    // Die kurzen Mauerteile haben ihren Nullpunkt am Rand. Alle Mauerteile mittig ausrichten.
    if (name.startsWith('wall')) {
      const kiste = new THREE.Box3().setFromObject(wurzel);
      for (const s of liste) s.geometrie.translate(-(kiste.min.x + kiste.max.x) / 2, 0, 0);
    }
    this.teile.set(name, liste);
    return liste;
  }

  private material(m: THREE.MeshStandardMaterial): THREE.Material {
    let neu = this.materialien.get(m.name);
    if (!neu) {
      neu = new THREE.MeshToonMaterial({ map: m.map, gradientMap: verlauf, color: 0xf2ebe2 });
      this.materialien.set(m.name, neu);
    }
    return neu;
  }

  setzen(name: string, x: number, y: number, z: number, grad = 0, sx = 1, sy = sx, sz = sx): void {
    const lage = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (grad * Math.PI) / 180),
      new THREE.Vector3(sx, sy, sz),
    );
    this.lagen.set(name, [...(this.lagen.get(name) ?? []), lage]);
  }

  bauen(): THREE.Group {
    const gruppe = new THREE.Group();
    for (const [name, lagen] of this.lagen) {
      for (const s of this.stuecke(name)) {
        const netz = new THREE.InstancedMesh(s.geometrie, s.material, lagen.length);
        lagen.forEach((l, i) => netz.setMatrixAt(i, l));
        netz.name = name;
        netz.castShadow = netz.receiveShadow = true;
        netz.computeBoundingSphere();
        gruppe.add(netz);
      }
    }
    return gruppe;
  }
}

export interface Kulisse {
  gruppe: THREE.Group;
  /** Orte der Fackelflammen. */
  flammen: THREE.Vector3[];
}

export function kulisseBauen(vorlage: THREE.Object3D, karte: KartenDaten): Kulisse {
  const platz = new Bauplatz(vorlage);
  const flammen: THREE.Vector3[] = [];
  const zufall = zufallAusStartwert(20);
  const r = (von: number, bis: number) => von + naechsteZahl(zufall) * (bis - von);
  const waehle = <T>(liste: T[]): T => liste[Math.floor(naechsteZahl(zufall) * liste.length)];

  let nr = 0;
  for (const h of karte.hindernisse) {
    if (h.art === 'mauer') {
      const w = (h.grad * Math.PI) / 180;
      let a = -h.laenge / 2;
      for (const teil of h.teile) {
        const [name, gespiegelt] = MAUER[teil];
        const l = teil === 'ganz' || teil === 'rissig' ? 4 : 2;
        const mitte = a + l / 2;
        // Winzige Höhenunterschiede verhindern Flimmern, wo sich Mauern überschneiden
        const hoehe = MAUERHOEHE * (1 - (nr++ % 4) * 0.012);
        platz.setzen(name, h.x + Math.cos(w) * mitte, 0, h.z - Math.sin(w) * mitte, h.grad + (gespiegelt ? 180 : 0), 1, hoehe, 1);
        a += l;
      }
    } else if (h.art === 'saeule') {
      platz.setzen('pillar', h.x, 0, h.z, 0, h.radius * 1.22, 0.6, h.radius * 1.22);
    } else {
      platz.setzen('rubble_large', h.x, 0, h.z, h.grad, h.breite / 7.9, 0.45, h.tiefe / 3.1);
    }
  }

  // Brüstung entlang der Grenze, Pfosten an den Ecken
  const g = karte.grenze;
  const grenze = vieleck(g);
  g.forEach((p, i) => {
    const q = g[(i + 1) % g.length];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    const u = { x: (q.x - p.x) / l, z: (q.z - p.z) / l };
    const aussen = { x: u.z * 0.32, z: -u.x * 0.32 };
    const grad = (Math.atan2(-u.z, u.x) * 180) / Math.PI;
    const anzahl = Math.round(l / 4);
    for (let k = 0; k < anzahl; k++) {
      const m = ((k + 0.5) / anzahl) * l;
      platz.setzen('barrier', p.x + u.x * m + aussen.x, 0, p.z + u.z * m + aussen.z, grad, l / anzahl / 4, 0.92, 1);
    }
    const nach = Math.hypot(p.x, p.z);
    const ex = p.x * (1 + 0.42 / nach);
    const ez = p.z * (1 + 0.42 / nach);
    platz.setzen('column', ex, 0, ez, grad + 22.5, 1.35, 1.15, 1.35);
    platz.setzen('torch_lit', ex, 1.72, ez, 0, 1.15);
    flammen.push(new THREE.Vector3(ex, 2.5, ez));
  });

  // Tore mit Bannern: an jeder Seite eine Teamfarbe
  const halbeBreite = Math.max(...g.map((p) => p.x));
  const halbeTiefe = Math.max(...g.map((p) => p.z));
  const tor = (x: number, z: number, grad: number, banner: string) => {
    const w = (grad * Math.PI) / 180;
    platz.setzen('wall', x, 0, z, grad, 1, 0.95, 1);
    for (const s of [-1, 1]) {
      platz.setzen('pillar', x + Math.cos(w) * 2.5 * s, 0, z - Math.sin(w) * 2.5 * s, grad, 1, 1.1, 1);
    }
    platz.setzen(banner, x + Math.sin(w) * 0.62, 0.35, z + Math.cos(w) * 0.62, grad, 1.12, 1, 1);
  };
  tor(-halbeBreite - 1.5, 0, 90, 'banner_patternA_blue');
  tor(halbeBreite + 1.5, 0, -90, 'banner_patternA_red');
  tor(-6, -halbeTiefe - 1.5, 0, 'banner_patternA_green');
  tor(6, -halbeTiefe - 1.5, 0, 'banner_patternA_yellow');

  platz.setzen('barrel_large', -halbeBreite - 1.7, 0, 4.4, 20, 0.62);
  platz.setzen('crates_stacked', -halbeBreite - 1.8, 0, -4.6, 75, 0.75);
  platz.setzen('barrel_large', halbeBreite + 1.8, 0, -4.4, 20, 0.62);
  platz.setzen('crates_stacked', halbeBreite + 1.9, 0, 4.5, 200, 0.75);
  platz.setzen('post_lantern', 0, 0, -halbeTiefe - 1.4, 90, 1.05);

  // Wald ringsum. Vorn (zur Kamera hin) bleibt es niedrig, sonst verdeckt er den Kampf.
  const belegt: { x: number; z: number; r: number }[] = [
    { x: -halbeBreite - 1.5, z: 0, r: 5.4 }, { x: halbeBreite + 1.5, z: 0, r: 5.4 },
    { x: -6, z: -halbeTiefe - 1.5, r: 3.4 }, { x: 6, z: -halbeTiefe - 1.5, r: 3.4 }, { x: 0, z: -halbeTiefe - 1.4, r: 1.5 },
  ];
  const frei = (x: number, z: number, abstand: number) => {
    if (tiefeAussen(grenze, { x, z }) < 1.2 + abstand * 0.6) return false;
    if (belegt.some((b) => Math.hypot(b.x - x, b.z - z) < b.r * 0.5 + abstand)) return false;
    belegt.push({ x, z, r: abstand });
    return true;
  };
  const baeume: [string, number, number][] = [
    ['tree_pine_orange_large', 0.85, 1.25], ['tree_pine_orange_medium', 0.9, 1.3], ['tree_pine_yellow_large', 0.8, 1.15],
    ['tree_pine_yellow_medium', 0.9, 1.25], ['tree_pine_orange_large', 0.95, 1.3], ['tree_single_A', 4.2, 6.2],
    ['tree_single_B', 4, 5.6], ['tree_dead_large', 0.9, 1.2],
  ];
  for (let i = 0; i < 1500; i++) {
    const x = r(-41, 41);
    const z = r(-33, 24);
    // Ein Baum darf nichts verdecken, was bis zu 6 Meter hinter ihm auf dem Kampfplatz liegt
    if (z > 0 && (tiefeAussen(grenze, { x, z: z - 6 }) < 0.5 || Math.abs(x) < 21)) continue;
    if (z > 12 && Math.abs(x) < 27) continue;
    const dicht = z < -halbeTiefe - 3 || Math.abs(x) > halbeBreite + 4 ? 1.45 : 1.9;
    if (!frei(x, z, dicht)) continue;
    const [name, a, b] = waehle(baeume);
    platz.setzen(name, x, -0.05, z, r(0, 360), r(a, b));
  }
  for (let i = 0; i < 260; i++) {
    const x = r(-34, 34);
    const z = r(-22, 26);
    if (!frei(x, z, 1.2)) continue;
    platz.setzen(waehle(['rock_single_A', 'rock_single_C', 'rock_single_D', 'rock_single_E']), x, -0.05, z, r(0, 360), r(3, 6.5));
  }
  return { gruppe: platz.bauen(), flammen };
}
