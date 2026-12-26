import type { Kartenstil } from '../../regeln/karte';
import type { Tonung } from '../nachbild';
import type { Bodenleben } from './bodenleben';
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
  /** Farbe der Lichtkante an Figuren. */
  rand: number;
  tonung: Tonung;
  leben: Bodenleben;
}

export const STILE: Record<Kartenstil, Stil> = {
  herbst: {
    himmel: 0x2b2a33, nebel: { farbe: 0x3a3540, nah: 34, fern: 74 },
    sonne: { farbe: 0xffdca8, staerke: 3.75, aus: [-12, 15.5, 5] }, licht: { himmel: 0xbccdf2, boden: 0x5e4c44, staerke: 1.45 }, bodenglut: 0,
    stein: { ton: 0xffffff, menge: 0 }, baum: { ton: 0xffffff, menge: 0 },
    busch: { unten: 0x355440, oben: [0x6fa260, 0xa2b560], spitze: 0xffffff, spitzenmenge: 0 }, flamme: 0xffc37c, flug: 'laub',
    rand: 0xc8a684, tonung: { glanz: 0.62, schwelle: 0.7, schatten: [-0.008, 0, 0.022], lichter: [0.022, 0.008, -0.018] },
    leben: { mass: 3.4, tempo: 0.42, dunkel: [0.8, 0.82, 0.88], hell: [1.1, 1.06, 0.99], glimmen: 0 },
  },
  frost: {
    himmel: 0x8fa9c8, nebel: { farbe: 0xa9bfd8, nah: 30, fern: 70 },
    sonne: { farbe: 0xffe6cc, staerke: 2.95, aus: [-14, 12, 6] }, licht: { himmel: 0xa8c6f4, boden: 0x5c78a8, staerke: 1.3 }, bodenglut: 0,
    stein: { ton: 0x8ea6c6, menge: 0.85, auflage: 0xeef6ff, auflagenmenge: 1 }, baum: { ton: 0x3f7a78, menge: 0.95, auflage: 0xeaf4ff, auflagenmenge: 0.85, schwelle: 0.62 },
    busch: { unten: 0x2c5260, oben: [0x5a9a94, 0x7fb8b0], spitze: 0xf4faff, spitzenmenge: 0.95 }, flamme: 0x7cc8ff, flug: 'schnee',
    rand: 0xb8d8ff, tonung: { glanz: 0.55, schwelle: 0.7, schatten: [-0.016, 0, 0.026], lichter: [0.012, 0.006, -0.004] },
    leben: { mass: 6.5, tempo: 0.7, dunkel: [0.84, 0.89, 0.97], hell: [1.05, 1.04, 1.03], glimmen: 0 },
  },
  oase: {
    himmel: 0xe8c890, nebel: { farbe: 0xe9cc98, nah: 36, fern: 82 },
    sonne: { farbe: 0xffeec4, staerke: 3.35, aus: [-8, 17, 4] }, licht: { himmel: 0xe8e2e6, boden: 0xa87a4a, staerke: 1.25 }, bodenglut: 0,
    stein: { ton: 0xd8a868, menge: 0.8, auflage: 0xf0d49a, auflagenmenge: 0.6 }, baum: { ton: 0xb8904c, menge: 0.8 },
    busch: { unten: 0x5a6a2c, oben: [0x9cae48, 0xd2c662], spitze: 0xf0dc98, spitzenmenge: 0.45 }, flamme: 0xffc37c, flug: 'sand',
    rand: 0xe8c08a, tonung: { glanz: 0.35, schwelle: 0.95, schatten: [0.004, -0.004, 0.02], lichter: [0.004, 0, -0.004] },
    leben: { mass: 7.5, tempo: 0.6, dunkel: [0.85, 0.85, 0.9], hell: [1.05, 1.03, 0.99], glimmen: 0 },
  },
  glut: {
    himmel: 0x1a0f14, nebel: { farbe: 0x3a1a18, nah: 34, fern: 72 },
    sonne: { farbe: 0xffcaa0, staerke: 3.1, aus: [10, 14.5, 6] }, licht: { himmel: 0xb89ab8, boden: 0xe0602e, staerke: 1.7 }, bodenglut: 0.5,
    stein: { ton: 0x6a5e6c, menge: 0.95, glut: 0xc83408 }, baum: { ton: 0x4a3c46, menge: 0.95, glut: 0xb83008 },
    busch: { unten: 0x3c1a18, oben: [0x8c3a28, 0xb8602c], spitze: 0xffb04a, spitzenmenge: 0.7 }, flamme: 0xff8a4a, flug: 'funken',
    rand: 0xff9a60, tonung: { glanz: 0.6, schwelle: 0.7, schatten: [0.012, -0.006, 0.016], lichter: [0.02, 0.004, -0.014] },
    leben: { mass: 4.5, tempo: 0.35, dunkel: [0.84, 0.82, 0.88], hell: [1.12, 1.05, 0.98], glimmen: 0.35 },
  },
  teich: {
    himmel: 0x6aa6b4, nebel: { farbe: 0x8cc0be, nah: 34, fern: 78 },
    sonne: { farbe: 0xfff0c2, staerke: 3.5, aus: [11, 15, 4] }, licht: { himmel: 0xc2e8f2, boden: 0x4c7040, staerke: 1.45 }, bodenglut: 0,
    stein: { ton: 0x9aa89c, menge: 0.5, auflage: 0x7fb458, auflagenmenge: 0.75 }, baum: { ton: 0x74b04c, menge: 0.75 },
    busch: { unten: 0x1f5a3c, oben: [0x3fa05c, 0x74c45a], spitze: 0xf6a0c8, spitzenmenge: 0.6 }, flamme: 0xffd89c, flug: 'pollen',
    rand: 0xe6f4b8, tonung: { glanz: 0.58, schwelle: 0.7, schatten: [-0.01, 0.008, 0.014], lichter: [0.018, 0.012, -0.012] },
    leben: { mass: 3.2, tempo: 0.4, dunkel: [0.78, 0.85, 0.86], hell: [1.1, 1.07, 0.97], glimmen: 0 },
  },
  zelt: {
    himmel: 0x241a22, nebel: { farbe: 0x2e2028, nah: 34, fern: 66 },
    sonne: { farbe: 0xffd89c, staerke: 3, aus: [-6, 17, 8] }, licht: { himmel: 0xf4dcc4, boden: 0x8a5030, staerke: 1.6 }, bodenglut: 0,
    stein: { ton: 0xb08660, menge: 0.6 }, baum: { ton: 0xffffff, menge: 0 },
    busch: { unten: 0x355440, oben: [0x6fa260, 0xa2b560], spitze: 0xffffff, spitzenmenge: 0 }, flamme: 0xffd08a, flug: 'konfetti',
    rand: 0xffcf90, tonung: { glanz: 0.65, schwelle: 0.7, schatten: [0.008, -0.004, 0.014], lichter: [0.018, 0.008, -0.014] },
    leben: { mass: 5.5, tempo: 0.8, dunkel: [0.86, 0.82, 0.9], hell: [1.14, 1.06, 0.94], glimmen: 0 },
  },
};
