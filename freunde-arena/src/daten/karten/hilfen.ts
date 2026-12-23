import type { Hindernis } from '../../regeln/karte';
import type { Punkt } from '../../regeln/geometrie';

/** Stellt etwas doppelt auf, um 180° gedreht, damit beide Seiten gleich gut dran sind. */
export const gedreht = <T extends { id: string; x: number; z: number }>(t: T): T[] => [
  { ...t, id: `${t.id}-a` },
  { ...t, id: `${t.id}-b`, x: -t.x, z: -t.z, ...('grad' in t ? { grad: (t.grad as number) + 180 } : {}) },
];
/** Dasselbe für bloße Orte: Immer zwei hintereinander liegen sich gegenüber. */
export const paar = (x: number, z: number): Punkt[] => [{ x, z }, { x: -x, z: -z }];

/** Achteck mit abgeschrägten Ecken, `ecke` ist die Länge der Schräge auf jeder Achse. */
export const achteck = (breite: number, tiefe: number, ecke: number): Punkt[] => [
  { x: -breite + ecke, z: -tiefe }, { x: breite - ecke, z: -tiefe }, { x: breite, z: -tiefe + ecke }, { x: breite, z: tiefe - ecke },
  { x: breite - ecke, z: tiefe }, { x: -breite + ecke, z: tiefe }, { x: -breite, z: tiefe - ecke }, { x: -breite, z: -tiefe + ecke },
];

export const start = (x: number): Punkt[][] => [
  [{ x: -x, z: -1.3 }, { x: -x, z: 1.3 }],
  [{ x, z: 1.3 }, { x, z: -1.3 }],
];

/** Mauer aus ganzen Stücken von 4 Metern. */
export const wall = (id: string, x: number, z: number, laenge: number, grad: number): Hindernis =>
  ({ art: 'mauer', id, x, z, laenge, grad, teile: Array.from({ length: laenge / 4 }, () => 'ganz' as const) });
