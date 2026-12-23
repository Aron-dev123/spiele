import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tiefeAussen, vieleck } from '../../regeln/geometrie';
import type { KartenDaten, Kartenstil, Mauerteil } from '../../regeln/karte';
import { naechsteZahl, zufallAusStartwert } from '../../regeln/zufall';
import { WAHLFELDER } from '../../daten/karten/festzelt';
import { verlauf } from '../modelle';
import { NATUR, type Naturteil, naturteil } from './natur';
import { STILE, type Umfaerbung } from './stile';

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
const BAUM = /^(tree|rock)/;

/** Einmal zerlegte Bauteile. Sie bleiben beim Kartenwechsel erhalten, nur ihre Lagen werden neu berechnet. */
const zerlegt = new Map<string, { geometrie: THREE.BufferGeometry; vorlage: THREE.MeshStandardMaterial }[]>();
const stoffe = new Map<string, THREE.Material>();

function umfaerben(m: THREE.MeshToonMaterial, u: Umfaerbung): void {
  const werte = {
    uTon: { value: new THREE.Color(u.ton) }, uAuflage: { value: new THREE.Color(u.auflage ?? 0) }, uGlut: { value: new THREE.Color(u.glut ?? 0) },
    uMengen: { value: new THREE.Vector3(u.menge, u.auflagenmenge ?? 0, u.schwelle ?? 0.3) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, werte);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vOben; varying vec3 vOrt;')
      .replace('#include <project_vertex>', 'vOben = normalize(mat3(instanceMatrix) * objectNormal).y; vOrt = (instanceMatrix * vec4(transformed, 1.)).xyz;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOben; varying vec3 vOrt; uniform vec3 uTon, uAuflage, uGlut; uniform vec3 uMengen;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grau = dot(diffuseColor.rgb, vec3(.3, .59, .11));
        diffuseColor.rgb = mix(diffuseColor.rgb, uTon * (.35 + grau * 2.1), uMengen.x);
        float rau = sin(vOrt.x * 5.3 + sin(vOrt.z * 4.1)) * sin(vOrt.z * 6.1 + vOrt.y * 3.) * .16;
        diffuseColor.rgb = mix(diffuseColor.rgb, uAuflage, smoothstep(uMengen.z, uMengen.z + .32, vOben + rau) * uMengen.y);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlut * pow(1. - smoothstep(0., 1.5, vOrt.y), 2.) * .55;');
  };
}

/**
 * Sammelt alle Kulissenteile und legt gleiche Teile in einem einzigen
 * Zeichenaufruf ab. Das hält die Bildrate auch mit vielen Bäumen hoch.
 */
class Bauplatz {
  private readonly lagen = new Map<string, THREE.Matrix4[]>();

  constructor(private readonly vorlage: THREE.Object3D, private readonly stil: Kartenstil) {}

  private stuecke(name: string): Stueck[] {
    if (name in NATUR) return [{ geometrie: naturteil(name as Naturteil), material: this.stoff('natur') }];
    let liste = zerlegt.get(name);
    if (!liste) {
      const wurzel = this.vorlage.getObjectByName(name);
      if (!wurzel) throw new Error(`Kulissenteil „${name}“ fehlt.`);
      wurzel.updateWorldMatrix(true, true);
      const jeMaterial = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
      wurzel.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
        for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
        const m = o.material as THREE.MeshStandardMaterial;
        jeMaterial.set(m, [...(jeMaterial.get(m) ?? []), g]);
      });
      liste = [...jeMaterial].map(([vorlage, g]) => ({ vorlage, geometrie: mergeGeometries(g)! }));
      // Die kurzen Mauerteile haben ihren Nullpunkt am Rand. Alle Mauerteile mittig ausrichten.
      if (name.startsWith('wall')) {
        const kiste = new THREE.Box3().setFromObject(wurzel);
        for (const s of liste) s.geometrie.translate(-(kiste.min.x + kiste.max.x) / 2, 0, 0);
      }
      zerlegt.set(name, liste);
    }
    const art = name.startsWith('banner') || name.startsWith('torch') ? 'bunt' : BAUM.test(name) ? 'baum' : 'stein';
    return liste.map((s) => ({ geometrie: s.geometrie, material: this.stoff(art, s.vorlage) }));
  }

  private stoff(art: 'stein' | 'baum' | 'bunt' | 'natur', vorlage?: THREE.MeshStandardMaterial): THREE.Material {
    const eigen = art === 'natur' ? (this.stil === 'glut' ? 'glut' : '') : art === 'bunt' ? '' : this.stil;
    const name = `${art} ${vorlage?.name ?? ''} ${eigen}`;
    let neu = stoffe.get(name) as THREE.MeshToonMaterial | undefined;
    if (!neu) {
      neu = vorlage
        ? new THREE.MeshToonMaterial({ map: vorlage.map, gradientMap: verlauf, color: 0xf2ebe2 })
        : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: verlauf });
      if (art === 'stein' || art === 'baum') umfaerben(neu, STILE[this.stil][art]);
      else if (eigen === 'glut') umfaerben(neu, { ton: 0, menge: 0, glut: 0xc83408 });
      stoffe.set(name, neu);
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

/** Bauteil und Größe von/bis. */
type Pflanzliste = readonly (readonly [string, number, number])[];
interface Umgebung {
  /** Höhere Dinge im Hintergrund und kleine dazwischen. */
  gross: Pflanzliste;
  klein: Pflanzliste;
  /** Bauteil am Rand der Kampffläche, 4 m lang. */
  rand: string;
  saeule: string;
  fels: string;
  mauer?: string;
}
const NADELBAEUME: Pflanzliste = [['tree_pine_orange_large', 0.85, 1.25], ['tree_pine_orange_medium', 0.9, 1.3], ['tree_pine_yellow_large', 0.8, 1.15], ['tree_pine_yellow_medium', 0.9, 1.25]];
const STEINE: Pflanzliste = ['rock_single_A', 'rock_single_C', 'rock_single_D', 'rock_single_E'].map((n) => [n, 3, 6.5] as const);
const UMGEBUNG: Record<Kartenstil, Umgebung> = {
  herbst: {
    gross: [...NADELBAEUME, ['tree_pine_orange_large', 0.95, 1.3], ['tree_single_A', 4.2, 6.2], ['tree_single_B', 4, 5.6], ['tree_dead_large', 0.9, 1.2]],
    klein: STEINE, rand: 'barrier', saeule: 'pillar', fels: 'rubble_large',
  },
  frost: {
    gross: [...NADELBAEUME, ...NADELBAEUME, ['tree_dead_large', 0.9, 1.2], ['eiszapfen', 1.1, 1.7]],
    klein: [...STEINE, ['schneehaufen', 0.7, 1.5], ['schneehaufen', 0.9, 1.6], ['schneemann', 0.9, 1.1]], rand: 'barrier', saeule: 'eiszapfen', fels: 'eisblock', mauer: 'eiswand',
  },
  oase: {
    gross: [['palme', 0.85, 1.25], ['palme', 0.95, 1.3], ['kaktus', 0.9, 1.4], ['sandstein', 2.8, 4.6], ['duene', 2.4, 4]],
    klein: [...STEINE, ['kaktus', 0.5, 0.8], ['duene', 0.9, 1.8], ['krug', 0.8, 1.1], ['schilf', 0.8, 1.1]], rand: 'barrier', saeule: 'palmenfuss', fels: 'sandstein',
  },
  glut: {
    gross: [['felsnadel', 0.8, 1.4], ['felsnadel', 0.9, 1.3], ['tree_dead_large', 0.9, 1.2], ['basaltsaeule', 1.1, 1.9], ['glutkristall', 1, 1.6]],
    klein: [['schlacke', 0.8, 1.8], ['schlacke', 0.7, 1.5], ['glutkristall', 0.4, 0.8]], rand: 'barrier', saeule: 'basaltsaeule', fels: 'basaltsaeule', mauer: 'basaltwand',
  },
  teich: {
    gross: [['laubbaum', 0.9, 1.4], ['laubbaum', 1, 1.5], ['bluetenbaum', 0.9, 1.3], ['tree_single_A', 4.2, 6], ['tree_single_B', 4, 5.6]],
    klein: [...STEINE, ['blumen', 1, 1.6], ['blumen', 1.1, 1.8], ['schilf', 0.9, 1.3]], rand: 'zaun', saeule: 'steinlaterne', fels: 'rubble_large',
  },
  zelt: { gross: [], klein: [], rand: 'bande', saeule: 'mast', fels: 'rubble_large' },
};

export function kulisseBauen(vorlage: THREE.Object3D, karte: KartenDaten): Kulisse {
  const platz = new Bauplatz(vorlage, karte.stil);
  const flammen: THREE.Vector3[] = [];
  const zufall = zufallAusStartwert(20);
  const r = (von: number, bis: number) => von + naechsteZahl(zufall) * (bis - von);
  const waehle = <T>(liste: readonly T[]): T => liste[Math.floor(naechsteZahl(zufall) * liste.length)];
  const u = UMGEBUNG[karte.stil];

  let nr = 0;
  for (const h of karte.hindernisse) {
    if (h.art === 'mauer') {
      const w = (h.grad * Math.PI) / 180;
      let a = -h.laenge / 2;
      for (const teil of h.teile) {
        const [name, gespiegelt] = MAUER[teil];
        const l = teil === 'ganz' || teil === 'rissig' ? 4 : 2;
        const mitte = a + l / 2;
        const ort = [h.x + Math.cos(w) * mitte, 0, h.z - Math.sin(w) * mitte] as const;
        // Winzige Höhenunterschiede verhindern Flimmern, wo sich Mauern überschneiden
        const klein = 1 - (nr++ % 4) * 0.012;
        if (u.mauer) platz.setzen(u.mauer, ...ort, h.grad + (nr % 2) * 180, 1, klein, 1);
        else platz.setzen(name, ...ort, h.grad + (gespiegelt ? 180 : 0), 1, MAUERHOEHE * klein, 1);
        a += l;
      }
    } else if (h.art === 'saeule') {
      if (u.saeule === 'pillar') platz.setzen('pillar', h.x, 0, h.z, 0, h.radius * 1.22, 0.6, h.radius * 1.22);
      else platz.setzen(u.saeule, h.x, 0, h.z, h.x < 0 ? 20 : 200, h.radius, 1, h.radius);
    } else if (h.art === 'fels') {
      if (u.fels === 'rubble_large') platz.setzen('rubble_large', h.x, 0, h.z, h.grad, h.breite / 7.9, 0.45, h.tiefe / 3.1);
      else platz.setzen(u.fels, h.x, 0, h.z, h.grad, h.breite, 1.9, h.tiefe);
    } else beckenrand(platz, karte.stil, h, r);
  }

  if (karte.stil === 'zelt') return festzelt(platz, karte, flammen);

  // Brüstung entlang der Grenze, Pfosten an den Ecken
  const g = karte.grenze;
  const grenze = vieleck(g);
  g.forEach((p, i) => {
    const { l, ux, uz, grad } = kante(p, g[(i + 1) % g.length]);
    const aussen = { x: uz * 0.32, z: -ux * 0.32 };
    const anzahl = Math.round(l / 4);
    for (let k = 0; k < anzahl; k++) {
      const m = ((k + 0.5) / anzahl) * l;
      platz.setzen(u.rand, p.x + ux * m + aussen.x, 0, p.z + uz * m + aussen.z, u.rand === 'zaun' ? grad + 180 : grad, l / anzahl / 4, 0.92, 1);
    }
    const nach = Math.hypot(p.x, p.z);
    const ex = p.x * (1 + 0.42 / nach);
    const ez = p.z * (1 + 0.42 / nach);
    if (u.rand === 'zaun') {
      platz.setzen('steinlaterne', ex, 0, ez, 0, 0.62, 0.92, 0.62);
      flammen.push(new THREE.Vector3(ex, 1.55, ez));
    } else {
      platz.setzen('column', ex, 0, ez, grad + 22.5, 1.35, 1.15, 1.35);
      platz.setzen('torch_lit', ex, 1.72, ez, 0, 1.15);
      flammen.push(new THREE.Vector3(ex, 2.5, ez));
    }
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
    // Hier steht der Gaststar
    { x: -3.4, z: -halbeTiefe - 1.2, r: 1.8 },
  ];
  const frei = (x: number, z: number, abstand: number) => {
    if (tiefeAussen(grenze, { x, z }) < 1.2 + abstand * 0.6) return false;
    if (belegt.some((b) => Math.hypot(b.x - x, b.z - z) < b.r * 0.5 + abstand)) return false;
    belegt.push({ x, z, r: abstand });
    return true;
  };
  // In der Wüste und in der Lava steht weniger herum als im Wald
  const weit = karte.stil === 'oase' ? 1.75 : karte.stil === 'glut' ? 1.45 : 1;
  for (let i = 0; i < 1500; i++) {
    const x = r(-41, 41);
    const z = r(-33, 24);
    // Ein Baum darf nichts verdecken, was bis zu 6 Meter hinter ihm auf dem Kampfplatz liegt
    if (z > 0 && (tiefeAussen(grenze, { x, z: z - 6 }) < 0.5 || Math.abs(x) < 21)) continue;
    if (z > 12 && Math.abs(x) < 27) continue;
    const dicht = z < -halbeTiefe - 3 || Math.abs(x) > halbeBreite + 4 ? 1.45 : 1.9;
    if (!frei(x, z, dicht * weit)) continue;
    const [name, a, b] = waehle(u.gross);
    platz.setzen(name, x, -0.05, z, r(0, 360), r(a, b));
  }
  for (let i = 0; i < 260; i++) {
    const x = r(-34, 34);
    const z = r(-22, 26);
    if (!frei(x, z, 1.2)) continue;
    const [name, a, b] = waehle(u.klein);
    platz.setzen(name, x, -0.05, z, name === 'schneemann' ? r(-40, 40) : r(0, 360), r(a, b));
  }
  return { gruppe: platz.bauen(), flammen };
}

function kante(p: { x: number; z: number }, q: { x: number; z: number }) {
  const l = Math.hypot(q.x - p.x, q.z - p.z);
  const [ux, uz] = [(q.x - p.x) / l, (q.z - p.z) / l];
  return { l, ux, uz, grad: (Math.atan2(-uz, ux) * 180) / Math.PI };
}

/** Steine, Schilf oder Schlacke rund ums Wasser und Seerosen darauf. */
function beckenrand(
  platz: Bauplatz, stil: Kartenstil, h: { x: number; z: number; radiusX: number; radiusZ: number; grad: number }, r: (von: number, bis: number) => number,
): void {
  const w = (h.grad * Math.PI) / 180;
  const ort = (a: number, mass: number) => {
    const [u, v] = [Math.cos(a) * h.radiusX * mass, Math.sin(a) * h.radiusZ * mass];
    return [h.x + u * Math.cos(w) + v * Math.sin(w), h.z - u * Math.sin(w) + v * Math.cos(w)] as const;
  };
  const umfang = Math.PI * (h.radiusX + h.radiusZ);
  const stein = { glut: 'schlacke', frost: 'schneehaufen' }[stil as string];
  const n = Math.round(umfang / (stil === 'frost' ? 0.95 : 0.8));
  for (let i = 0; i < n; i++) {
    const [x, z] = ort((i / n) * Math.PI * 2, 1);
    const g = r(0.8, 1.2);
    if (stein) platz.setzen(stein, x, stil === 'frost' ? -0.03 : -0.06, z, r(0, 360), g * (stil === 'frost' ? 0.36 : 0.62));
    else platz.setzen(['rock_single_A', 'rock_single_C', 'rock_single_D'][i % 3], x, -0.06, z, r(0, 360), g * 1.9);
  }
  if (stil === 'teich' || stil === 'oase') {
    for (let i = 0; i < 5; i++) {
      const [x, z] = ort(r(0, 6.28), r(0.86, 0.94));
      platz.setzen('schilf', x, 0, z, r(0, 360), r(0.7, 1));
    }
  }
  if (stil === 'teich') {
    for (let i = 0; i < 9; i++) {
      const [x, z] = ort(i * 2.4, 0.25 + 0.55 * ((i * 0.37) % 1));
      platz.setzen(i % 3 ? 'seerosenblatt' : 'seerose', x, 0.06, z, r(0, 360), r(0.3, 0.52), 1);
    }
  }
  if (stil === 'frost') {
    for (let i = 0; i < 5; i++) {
      const [x, z] = ort(i * 2.4 + 0.6, 0.3 + 0.34 * ((i * 0.41) % 1));
      platz.setzen('scholle', x, 0.05, z, r(0, 360), r(0.3, 0.6), 1);
    }
  }
}

/** Zeltwände, Biertische, Lichterketten und die drei Podeste für die Gäste. */
function festzelt(platz: Bauplatz, karte: KartenDaten, flammen: THREE.Vector3[]): Kulisse {
  const g = karte.grenze;
  g.forEach((p, i) => {
    const { l, ux, uz, grad } = kante(p, g[(i + 1) % g.length]);
    const n = Math.max(1, Math.round(l / 4));
    for (let k = 0; k < n; k++) {
      const m = ((k + 0.5) / n) * l;
      platz.setzen('bande', p.x + ux * m + uz * 0.2, 0, p.z + uz * m - ux * 0.2, grad + 180, l / n / 4, 1, 1);
    }
  });
  for (const f of WAHLFELDER) platz.setzen('podest', f.x, 0, GASTREIHE, 9);
  // Hinten und an den Seiten Zeltwand, vorn offen
  for (let i = -4; i <= 4; i++) platz.setzen('zeltwand', i * 4, 0, -14.5);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) platz.setzen('zeltwand', s * 18, 0, -12.5 + i * 4, s * -90);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) platz.setzen('biertisch', s * 15.2, 0, -10.6 + i * 4.4, 90, 0.95);
    for (const x of [4, 9.6]) platz.setzen('biertisch', s * x, 0, 10.6, 0, 0.95);
  }
  const maste = [-13, -4.4, 4.4, 13];
  for (const x of maste) {
    platz.setzen('mast', x, 0, -11.6);
    flammen.push(new THREE.Vector3(x, 5.5, -11.6));
  }
  maste.slice(1).forEach((x, i) => {
    const [a, b] = [maste[i], x];
    platz.setzen('lichterkette', (a + b) / 2, 5.3, -11.5, 0, (b - a) / 4, 1.5, 1);
    flammen.push(new THREE.Vector3((a + b) / 2, 4.5, -11.5));
  });
  return { gruppe: platz.bauen(), flammen };
}
/** z-Reihe, in der im Festzelt die drei Gäste stehen. */
export const GASTREIHE = -8.9;
