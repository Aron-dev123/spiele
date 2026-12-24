/** Nur der Teil, den `vereinfachen.ts` benutzt. Three.js liefert für diese Datei keine Typen mit. */
declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    supported: boolean;
    ready: Promise<void>;
    getScale(orte: Float32Array, schritt: number): number;
    simplifyWithAttributes(
      folge: Uint32Array, orte: Float32Array, schritt: number, merkmale: Float32Array, merkmalschritt: number, gewichte: number[],
      gesperrt: Uint8Array | null, zielzahl: number, zielfehler: number, schalter?: string[],
    ): [folge: Uint32Array, fehler: number];
  };
}
