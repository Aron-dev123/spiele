/**
 * Zufall aus einem gespeicherten Startwert (Verfahren: sfc32).
 * Der Zustand sind vier ganze Zahlen im Spielstand. Gleicher Startwert und
 * gleiche Befehle ergeben deshalb immer dasselbe Spiel.
 */
export type ZufallsZustand = [number, number, number, number];

export function zufallAusStartwert(startwert: number): ZufallsZustand {
  const z: ZufallsZustand = [startwert >>> 0, 0x9e3779b9, 0x243f6a88, 0xb7e15162];
  for (let i = 0; i < 15; i++) naechsteZahl(z);
  return z;
}

/** Liefert eine Zahl ab 0 und kleiner als 1 und rückt den Zustand weiter. */
export function naechsteZahl(z: ZufallsZustand): number {
  const t = (((z[0] + z[1]) | 0) + z[3]) | 0;
  z[3] = (z[3] + 1) >>> 0;
  z[0] = (z[1] ^ (z[1] >>> 9)) >>> 0;
  z[1] = (z[2] + (z[2] << 3)) >>> 0;
  z[2] = (((z[2] << 21) | (z[2] >>> 11)) + t) >>> 0;
  return (t >>> 0) / 4294967296;
}

/** Ganze Zahl von 0 bis ausschließlich `anzahl`. */
export function ganzeZahl(z: ZufallsZustand, anzahl: number): number {
  return Math.floor(naechsteZahl(z) * anzahl);
}
