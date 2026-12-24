import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import type { KartenDaten } from '../../regeln/karte';
import { SICHTWEITE, VERRATEN, blickweiten } from '../../regeln/sicht';

/** Kantenlänge einer Rasterzelle und Größe des Rasters in Zellen. Es reicht ein Stück über jede Karte hinaus. */
const ZELLE = 0.4;
const [SPALTEN, ZEILEN] = [120, 100];
const ZELLEN = SPALTEN * ZEILEN;
const STRAHLEN = 480;
/** So schnell zieht der Nebel auf und zu, je Sekunde. */
const TEMPO = 11;

const daten = new Uint8Array(ZELLEN).fill(255);
const textur = new THREE.DataTexture(daten, SPALTEN, ZEILEN, THREE.RedFormat);
textur.minFilter = textur.magFilter = THREE.LinearFilter;
textur.needsUpdate = true;
// Three.js legt für jedes Material eine Abschrift der Werte an. Der Nebel soll überall derselbe bleiben
textur.clone = () => textur;

/** Für Schattierer außerhalb von Three.js: färbt `c` an der Stelle `ort` (Weltkoordinaten x, z) ein. */
export const NEBEL_GLSL = `
  uniform sampler2D tNebel;
  vec3 imNebel(vec3 c, vec2 ort) {
    float frei = texture2D(tNebel, ort / vec2(${(SPALTEN * ZELLE).toFixed(1)}, ${(ZEILEN * ZELLE).toFixed(1)}) + .5).r;
    float grau = dot(c, vec3(.3, .59, .11));
    return mix(mix(vec3(grau), c, .5) * vec3(.36, .39, .5), c, frei);
  }`;
export const nebelWert = { value: textur };

/** Wer diese Kennung in `defines` trägt, bleibt auch am Rand des Nebels hell: Figuren sind entweder ganz zu sehen oder gar nicht. */
export const OHNE_NEBEL = { OHNE_NEBEL: '' };

// Der Nebel hängt sich an die Stelle, an der Three.js die Ferne einfärbt. So gilt er für jedes Material der Welt
const S = THREE.ShaderChunk as Record<string, string>;
S.fog_pars_vertex += '\n#ifdef USE_FOG\n  varying vec2 vNebelOrt;\n#endif';
S.fog_vertex += '\n#ifdef USE_FOG\n  vNebelOrt = (cameraPosition + mvPosition.xyz * mat3(viewMatrix)).xz;\n#endif';
S.fog_pars_fragment += `\n#ifdef USE_FOG\n  varying vec2 vNebelOrt;${NEBEL_GLSL}\n#endif`;
S.fog_fragment += '\n#if defined(USE_FOG) && !defined(OHNE_NEBEL)\n  gl_FragColor.rgb = imNebel(gl_FragColor.rgb, vNebelOrt);\n#endif';
for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms.fogColor) s.uniforms.tNebel = nebelWert;

const klemmen = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Rechnet aus, welche Stellen der Karte im Blick liegen, und legt das Ergebnis als kleines Bild für die Schattierer ab. */
export class Nebel {
  private readonly ziel = new Float32Array(ZELLEN).fill(1);
  private readonly wert = new Float32Array(ZELLEN).fill(1);
  private readonly zwischen = new Float32Array(ZELLEN);
  private readonly weiten = new Float32Array(STRAHLEN);
  private zuletzt = '';
  private ruht = true;
  private sofort = true;

  /** Das nächste Bild springt gleich auf den richtigen Stand, statt aufzuziehen. */
  neu(): void {
    this.sofort = true;
  }

  /** `augen` sind die Orte des eigenen Teams, `kreise` die aufgedeckten Gegner. Ohne `augen` gibt es keinen Nebel. */
  aktualisieren(dt: number, karte: KartenDaten, augen: readonly Punkt[] | null, kreise: readonly Punkt[]): void {
    const jetzt = augen ? [karte.id, ...[...augen, null, ...kreise].map((p) => (p ? `${p.x.toFixed(2)},${p.z.toFixed(2)}` : '|'))].join(' ') : '';
    if (jetzt !== this.zuletzt) {
      this.zuletzt = jetzt;
      this.ruht = false;
      this.rechnen(karte, augen, kreise);
    }
    if (this.ruht && !this.sofort) return;
    const naeher = this.sofort ? 1 : 1 - Math.exp(-dt * TEMPO);
    let groesste = 0;
    for (let i = 0; i < ZELLEN; i++) {
      const weg = this.ziel[i] - this.wert[i];
      if (weg === 0) continue;
      const w = Math.abs(weg) < 0.004 ? this.ziel[i] : this.wert[i] + weg * naeher;
      groesste = Math.max(groesste, Math.abs(this.ziel[i] - w));
      this.wert[i] = w;
      daten[i] = w * 255 + 0.5;
    }
    this.ruht = groesste === 0;
    this.sofort = false;
    textur.needsUpdate = true;
  }

  private rechnen(karte: KartenDaten, augen: readonly Punkt[] | null, kreise: readonly Punkt[]): void {
    const { ziel, zwischen, weiten } = this;
    if (!augen) {
      ziel.fill(1);
      return;
    }
    ziel.fill(0);
    /** Ruft `f` für alle Zellen im Umkreis auf und behält den helleren Wert. */
    const umkreis = (p: Punkt, r: number, f: (dx: number, dz: number, d: number) => number) => {
      const [x0, z0] = [p.x / ZELLE + SPALTEN / 2 - 0.5, p.z / ZELLE + ZEILEN / 2 - 0.5];
      const w = r / ZELLE;
      for (let j = Math.max(0, Math.ceil(z0 - w)); j <= Math.min(ZEILEN - 1, z0 + w); j++) {
        for (let i = Math.max(0, Math.ceil(x0 - w)); i <= Math.min(SPALTEN - 1, x0 + w); i++) {
          const [dx, dz] = [(i - x0) * ZELLE, (j - z0) * ZELLE];
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d > r) continue;
          const nr = j * SPALTEN + i;
          if (ziel[nr] < 1) ziel[nr] = Math.max(ziel[nr], f(dx, dz, d));
        }
      }
    };
    for (const p of augen) {
      blickweiten(karte, p, STRAHLEN, weiten);
      umkreis(p, SICHTWEITE + 0.5, (dx, dz, d) => {
        if (d < 0.6) return 1;
        const w = ((Math.atan2(dz, dx) / (2 * Math.PI) + 1) % 1) * STRAHLEN;
        const i = Math.floor(w);
        const weit = weiten[i % STRAHLEN] * (1 - w + i) + weiten[(i + 1) % STRAHLEN] * (w - i);
        return klemmen((weit - d) / 0.7 + 0.5);
      });
    }
    for (const p of kreise) umkreis(p, VERRATEN.radius + 0.5, (_x, _z, d) => klemmen((VERRATEN.radius - d) / 0.9 + 0.5));
    // Weiche Ränder: jede Zelle mit ihren Nachbarn mischen, erst quer, dann längs
    for (let i = 0; i < ZELLEN; i++) {
      const x = i % SPALTEN;
      zwischen[i] = ziel[i] * 0.5 + (ziel[x ? i - 1 : i] + ziel[x < SPALTEN - 1 ? i + 1 : i]) * 0.25;
    }
    for (let i = 0; i < ZELLEN; i++) {
      ziel[i] = zwischen[i] * 0.5 + (zwischen[i >= SPALTEN ? i - SPALTEN : i] + zwischen[i < ZELLEN - SPALTEN ? i + SPALTEN : i]) * 0.25;
    }
  }
}
