import type { Kartenstil } from '../../regeln/karte';
import type { Flugart } from './stimmung';

/**
 * Färbt die gekauften Bauteile um, ohne ihre Bilder anzufassen. `ton` ersetzt den Farbton,
 * `auflage` legt sich auf alles, was nach oben zeigt (Schnee, Sand, Moos), `glut` leuchtet von unten.
 */
export interface Umfaerbung {
  ton: number;
  menge: number;
  auflage?: number;
  auflagenmenge?: number;
  /** Ab wie viel „oben“ sich etwas darauf legt, 1 ist waagrecht. */
  schwelle?: number;
  glut?: number;
}

export interface Stil {
  himmel: number;
  nebel: { farbe: number; nah: number; fern: number };
  sonne: { farbe: number; staerke: number; aus: readonly [number, number, number] };
  licht: { himmel: number; boden: number; staerke: number };
  /** Wie stark der Boden von selbst leuchtet, für Lavarisse. */
  bodenglut: number;
  stein: Umfaerbung;
  baum: Umfaerbung;
  busch: { unten: number; oben: readonly [number, number]; spitze: number; spitzenmenge: number };
  flamme: number;
  flug: Flugart;
}

export const STILE: Record<Kartenstil, Stil> = {
  herbst: {
    himmel: 0x2b2a33, nebel: { farbe: 0x3a3540, nah: 34, fern: 74 },
    sonne: { farbe: 0xffe2b8, staerke: 3.1, aus: [-11, 17, 5] }, licht: { himmel: 0xc9d4ee, boden: 0x6a5a48, staerke: 1.75 }, bodenglut: 0,
    stein: { ton: 0xffffff, menge: 0 }, baum: { ton: 0xffffff, menge: 0 },
    busch: { unten: 0x355440, oben: [0x6fa260, 0xa2b560], spitze: 0xffffff, spitzenmenge: 0 }, flamme: 0xffc37c, flug: 'laub',
  },
  frost: {
    himmel: 0x8fa9c8, nebel: { farbe: 0xa9bfd8, nah: 30, fern: 70 },
    sonne: { farbe: 0xffeedd, staerke: 2.35, aus: [-13, 14, 6] }, licht: { himmel: 0xbcd4f6, boden: 0x7088b0, staerke: 1.65 }, bodenglut: 0,
    stein: { ton: 0x8ea6c6, menge: 0.85, auflage: 0xeef6ff, auflagenmenge: 1 }, baum: { ton: 0x3f7a78, menge: 0.95, auflage: 0xeaf4ff, auflagenmenge: 0.85, schwelle: 0.62 },
    busch: { unten: 0x2c5260, oben: [0x5a9a94, 0x7fb8b0], spitze: 0xf4faff, spitzenmenge: 0.95 }, flamme: 0x7cc8ff, flug: 'schnee',
  },
  oase: {
    himmel: 0xe8c890, nebel: { farbe: 0xe9cc98, nah: 36, fern: 82 },
    sonne: { farbe: 0xfff0c4, staerke: 3.6, aus: [-6, 19, 3] }, licht: { himmel: 0xfff0d8, boden: 0xb08a54, staerke: 1.55 }, bodenglut: 0,
    stein: { ton: 0xd8a868, menge: 0.8, auflage: 0xf0d49a, auflagenmenge: 0.6 }, baum: { ton: 0xb8904c, menge: 0.8 },
    busch: { unten: 0x5a6a2c, oben: [0x9cae48, 0xd2c662], spitze: 0xf0dc98, spitzenmenge: 0.45 }, flamme: 0xffc37c, flug: 'sand',
  },
  glut: {
    himmel: 0x1a0f14, nebel: { farbe: 0x3a1a18, nah: 34, fern: 72 },
    sonne: { farbe: 0xffd2b0, staerke: 2.7, aus: [9, 16, 6] }, licht: { himmel: 0xc4a8b4, boden: 0xd0603a, staerke: 2 }, bodenglut: 0.5,
    stein: { ton: 0x6a5e6c, menge: 0.95, glut: 0xc83408 }, baum: { ton: 0x4a3c46, menge: 0.95, glut: 0xb83008 },
    busch: { unten: 0x3c1a18, oben: [0x8c3a28, 0xb8602c], spitze: 0xffb04a, spitzenmenge: 0.7 }, flamme: 0xff8a4a, flug: 'funken',
  },
  teich: {
    himmel: 0x6aa6b4, nebel: { farbe: 0x8cc0be, nah: 34, fern: 78 },
    sonne: { farbe: 0xfff6d8, staerke: 2.9, aus: [10, 17, 4] }, licht: { himmel: 0xd6f2f4, boden: 0x5a8048, staerke: 1.8 }, bodenglut: 0,
    stein: { ton: 0x9aa89c, menge: 0.5, auflage: 0x7fb458, auflagenmenge: 0.75 }, baum: { ton: 0x74b04c, menge: 0.75 },
    busch: { unten: 0x1f5a3c, oben: [0x3fa05c, 0x74c45a], spitze: 0xf6a0c8, spitzenmenge: 0.6 }, flamme: 0xffd89c, flug: 'pollen',
  },
  zelt: {
    himmel: 0x241a22, nebel: { farbe: 0x2e2028, nah: 34, fern: 66 },
    sonne: { farbe: 0xffe0b0, staerke: 2.6, aus: [-5, 18, 8] }, licht: { himmel: 0xffe6c4, boden: 0x8a5a3c, staerke: 1.9 }, bodenglut: 0,
    stein: { ton: 0xb08660, menge: 0.6 }, baum: { ton: 0xffffff, menge: 0 },
    busch: { unten: 0x355440, oben: [0x6fa260, 0xa2b560], spitze: 0xffffff, spitzenmenge: 0 }, flamme: 0xffd08a, flug: 'konfetti',
  },
};
