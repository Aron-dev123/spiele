import { type Punkt, type Vieleck, rechteck, regelmaessigesVieleck, vieleck } from './geometrie';

/**
 * Hindernisse blockieren den Weg. `mauer` besteht aus Bauteilen von 2 oder 4
 * Metern Länge, damit das Aussehen genau zur Sperrfläche passt.
 */
export type Hindernis =
  | { art: 'mauer'; id: string; x: number; z: number; laenge: number; grad: number; teile: Mauerteil[] }
  | { art: 'saeule'; id: string; x: number; z: number; radius: number }
  | { art: 'fels'; id: string; x: number; z: number; breite: number; tiefe: number; grad: number }
  /** Wasser oder Lava: Niemand kommt hindurch, aber man sieht und schießt darüber. */
  | { art: 'becken'; id: string; x: number; z: number; radiusX: number; radiusZ: number; grad: number };

/** Nur fürs Aussehen: Boden, Licht, Mauern und alles rundherum. */
export type Kartenstil = 'herbst' | 'frost' | 'oase' | 'glut' | 'teich' | 'zelt';

/** Nur fürs Aussehen: Bauteile einer Mauer von links nach rechts, zusammen so lang wie die Mauer. */
export type Mauerteil = 'ganz' | 'rissig' | 'halb' | 'auslauf-links' | 'auslauf-rechts';
export const TEIL_LAENGE: Record<Mauerteil, number> = {
  ganz: 4, rissig: 4, halb: 2, 'auslauf-links': 2, 'auslauf-rechts': 2,
};

/** Ovales Gebüsch: begehbar, verbirgt Figuren. */
export interface Busch {
  id: string;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  grad: number;
}

export interface KartenDaten {
  id: string;
  stil: Kartenstil;
  name: string;
  beschreibung: string;
  /** Konvexe Außengrenze des begehbaren Bodens. */
  grenze: Punkt[];
  hindernisse: Hindernis[];
  buesche: Busch[];
  /** Hier wachsen Brezelsträucher. Immer zwei hintereinander liegen sich gegenüber. */
  beete: Punkt[];
  /** Hier stehen Knallerbsenbüsche. */
  knallerbsen: Punkt[];
  /** Mögliche Portale. Je Kampf wird ein gegenüberliegendes Paar gezogen. */
  portale: Punkt[][];
  /** Startfelder, je Seite zwei Plätze. */
  startfelder: Punkt[][];
}

export const MAUERDICKE = 1;

export function umriss(h: Hindernis): Vieleck {
  switch (h.art) {
    case 'mauer':
      return vieleck(rechteck(h.x, h.z, h.laenge, MAUERDICKE, h.grad));
    case 'saeule':
      return vieleck(regelmaessigesVieleck(h.x, h.z, h.radius, 8));
    case 'fels': {
      // Achteck im Rechteck: abgeschnittene Ecken passen besser zu runden Felsen
      const e = 0.28;
      const w = (h.grad * Math.PI) / 180;
      const c = Math.cos(w);
      const s = Math.sin(w);
      const b = h.breite / 2;
      const t = h.tiefe / 2;
      const eb = h.breite * e;
      const et = h.tiefe * e;
      return vieleck(
        [
          [-b + eb, -t], [b - eb, -t], [b, -t + et], [b, t - et],
          [b - eb, t], [-b + eb, t], [-b, t - et], [-b, -t + et],
        ].map(([u, v]) => ({ x: h.x + u * c + v * s, z: h.z - u * s + v * c })),
      );
    }
    case 'becken': {
      const w = (h.grad * Math.PI) / 180;
      const [c, s] = [Math.cos(w), Math.sin(w)];
      return vieleck(Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * 2 * Math.PI;
        const [u, v] = [Math.cos(a) * h.radiusX, Math.sin(a) * h.radiusZ];
        return { x: h.x + u * c + v * s, z: h.z - u * s + v * c };
      }));
    }
  }
}

export function inBusch(b: Busch, p: Punkt): boolean {
  const w = (b.grad * Math.PI) / 180;
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  const u = (dx * Math.cos(w) - dz * Math.sin(w)) / b.radiusX;
  const v = (dx * Math.sin(w) + dz * Math.cos(w)) / b.radiusZ;
  return u * u + v * v <= 1;
}
