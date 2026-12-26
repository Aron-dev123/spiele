import * as THREE from 'three';
import { OHNE_NEBEL } from '../welt/nebel';
import { verlauf } from '../modelle';

/** Farbfeld im Bild einer Grundfigur: Spalte 0 bis 7, Zeile 0 bis 3. */
export type Feld = `${number},${number}`;

/**
 * Malt die Farbfelder einer Grundfigur neu. Jedes Feld ist ein Verlauf von hell
 * nach dunkel, die Figuren holen sich daraus ihre Schattierung.
 */
export function farbfelder(original: THREE.Texture, farben: Partial<Record<Feld, string>>): THREE.CanvasTexture {
  const n = 512;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.drawImage(original.image as CanvasImageSource, 0, 0, n, n);
  for (const [feld, farbe] of Object.entries(farben)) {
    const [x, y] = feld.split(',').map(Number);
    const f = new THREE.Color(farbe);
    const v = g.createLinearGradient(0, y * 128, 0, (y + 1) * 128);
    const hsl = { h: 0, s: 0, l: 0 };
    f.getHSL(hsl, THREE.SRGBColorSpace);
    const ton = (hell: number, warm: number) =>
      `#${new THREE.Color().setHSL((hsl.h + warm + 1) % 1, Math.min(1, hsl.s * (hell < 1 ? 1.12 : 0.95)), Math.min(0.97, hsl.l * hell), THREE.SRGBColorSpace).getHexString()}`;
    v.addColorStop(0, ton(1.12, 0));
    v.addColorStop(0.45, ton(1, 0));
    v.addColorStop(1, ton(0.62, -0.02));
    g.fillStyle = v;
    g.fillRect(x * 64, y * 128, 64, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Karierter Stoff: Grundfarbe, breite Streifen, schmale Linien. */
export interface Karo {
  grund: string;
  streifen: string;
  linie: string;
  /** Breite eines Karos in Metern. */
  mass: number;
}

/** Offene Jacke über dem Hemd. Ohne `hemd` ist das ganze Teil kariert. */
export interface Muster {
  karo: Karo;
  hemd?: string;
}

type Schattierer = Parameters<THREE.Material['onBeforeCompile']>[0];
/** Feines Raster aus 4 mal 4 Punkten. Es braucht im Gegensatz zu echter Durchsichtigkeit keine Sortierung. */
const RASTER = `
  uniform float uSicht;
  float raster(vec2 p) {
    ivec2 i = ivec2(mod(p, 4.));
    int a = i.x + i.y * 4;
    int f[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
    return (float(f[a]) + .5) / 16.;
  }`;

/** Rüstet einen Stoff so aus, dass `sichtSetzen` ihn verblassen lassen kann. */
export function durchscheinend(m: THREE.Material, weiter?: (s: Schattierer) => void): void {
  m.userData.sicht = { value: 1 };
  m.defines = { ...m.defines, ...OHNE_NEBEL };
  m.onBeforeCompile = (s) => {
    s.uniforms.uSicht = m.userData.sicht;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${RASTER}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uSicht < .99 && raster(gl_FragCoord.xy) > uSicht) discard;');
    weiter?.(s);
  };
}
export const sichtSetzen = (m: THREE.Material, wert: number): void => {
  if (m.userData.sicht) m.userData.sicht.value = wert;
};

/** Lichtkante an Figuren, je Karte in ihrer eigenen Farbe. Sie hebt sie vom Boden ab. */
export const randlicht = { value: new THREE.Color(0xffffff) };

/**
 * Gezeichnete Schattierung in weichen Stufen mit hellem Rand. Mit `muster`
 * bekommen alle Punkte mit `aStoff` = 1 ein Karo, berechnet aus ihrer Lage in
 * der Grundhaltung. Dadurch klebt es am Stoff und bleibt auch von Nahem scharf.
 */
export function toonStoff(o: { map?: THREE.Texture; farbig?: boolean; muster?: Muster; beidseitig?: boolean }): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({
    gradientMap: verlauf, vertexColors: !!o.farbig, side: o.beidseitig ? THREE.DoubleSide : THREE.FrontSide, ...(o.map && { map: o.map }),
  });
  durchscheinend(m, (s) => {
    s.uniforms.uRandlicht = randlicht;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRandlicht;').replace('#include <opaque_fragment>', `
      float rand = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);
      outgoingLight += rand * uRandlicht * (.3 + .7 * saturate(normal.y * .8 - normal.x * .45));
      // Bei Treffern leuchten vor allem die Kanten, sonst wäre die Figur einen Moment lang nur ein heller Fleck
      outgoingLight += rand * totalEmissiveRadiance * 1.6;
      #include <opaque_fragment>`);
    if (!o.muster) return;
    const { karo, hemd } = o.muster;
    Object.assign(s.uniforms, {
      uGrund: { value: new THREE.Color(karo.grund) }, uStreifen: { value: new THREE.Color(karo.streifen) }, uLinie: { value: new THREE.Color(karo.linie) },
      uMass: { value: karo.mass }, uHemd: { value: new THREE.Color(hemd ?? karo.grund) }, uOffen: { value: hemd ? 1 : 0 },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aStoff; varying vec3 vRoh; varying float vStoff;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoh = position; vStoff = aStoff;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRoh; varying float vStoff;
        uniform vec3 uGrund, uStreifen, uLinie, uHemd; uniform float uMass, uOffen;
        float band(float x, float mitte, float halb, float w) { float d = abs(fract(x) - mitte); d = min(d, 1. - d); return 1. - smoothstep(halb - w, halb + w, d); }
        vec3 karo(vec2 p) {
          p /= uMass;
          vec2 w = clamp(fwidth(p), .004, .3);
          vec2 breit = vec2(band(p.x, .5, .24, w.x), band(p.y, .5, .24, w.y));
          vec2 fein = vec2(band(p.x, .5, .035, w.x) + band(p.x, .0, .03, w.x), band(p.y, .5, .035, w.y) + band(p.y, .0, .03, w.y));
          vec3 f = mix(uGrund, uStreifen, (breit.x + breit.y) * .5);
          return mix(f, uLinie, min(1., fein.x + fein.y) * .55);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vStoff > .5) {
          float hell = diffuseColor.r;
          // Ärmel liegen in der Grundhaltung waagerecht, dort läuft das Muster um den Arm
          bool arm = abs(vRoh.x) > .3 && vRoh.y > .9 && vStoff < 1.5;
          vec2 p = vStoff > 1.5 ? vRoh.xy : arm ? vec2(vRoh.x, atan(vRoh.z, vRoh.y - 1.107) * .14) : vec2(atan(vRoh.x, vRoh.z) * .36, vRoh.y);
          vec3 stoff = karo(p);
          if (uOffen > .5 && !arm && vRoh.z > 0. && vStoff < 1.5) {
            // Nach unten wird die Öffnung breiter, der Saum ist als dunkle Kante zu sehen
            float kante = .115 + (1.25 - vRoh.y) * .1, x = abs(vRoh.x), w = fwidth(x) + .002;
            stoff = mix(uHemd, stoff, smoothstep(kante - w, kante + w, x));
            stoff *= 1. - .45 * (1. - smoothstep(.012, .012 + w * 1.5, abs(x - kante)));
          }
          diffuseColor.rgb = stoff * hell;
        }`);
  });
  // Three.js legt sonst alle Varianten in denselben Topf
  m.customProgramCacheKey = () => `toon-${o.muster ? (o.muster.hemd ? 'offen' : 'karo') : 'glatt'}`;
  return m;
}

/**
 * Färbt die Kleidung um: Alle kräftigen Farben außer Haut, Haaren und Leder
 * bekommen den Farbton des Champions. Bei Rittern wird auch das graue Metall
 * leicht getönt. Das Ergebnis ist eine eigene Textur.
 */
export function textureUmfaerben(original: THREE.Texture, farbton: number, metallToenen: boolean): THREE.CanvasTexture {
  const n = 512;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(original.image as CanvasImageSource, 0, 0, n, n);
  const bild = g.getImageData(0, 0, n, n);
  const d = bild.data;
  const h6 = farbton / 60;
  const ton = new THREE.Color().setHSL(farbton / 360, 0.75, 0.6, THREE.SRGBColorSpace).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const hellstes = Math.max(ton.r, ton.g, ton.b);
  const metall = [ton.r, ton.g, ton.b].map((k) => 0.55 + (0.45 * k) / hellstes);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const gr = d[i + 1];
    const b = d[i + 2];
    const max = Math.max(r, gr, b);
    const min = Math.min(r, gr, b);
    const spanne = max - min;
    if (max === 0) continue;
    if (spanne / max < 0.16) {
      if (metallToenen) for (let k = 0; k < 3; k++) d[i + k] *= metall[k];
      continue;
    }
    let h = max === r ? ((gr - b) / spanne + 6) % 6 : max === gr ? (b - r) / spanne + 2 : (r - gr) / spanne + 4;
    h *= 60;
    if (h >= 8 && h <= 48) continue;
    // Neue Farbe mit gleicher Helligkeit, etwas kräftiger als im Original
    const s = Math.min(max, spanne * 1.25);
    const x = s * (1 - Math.abs((h6 % 2) - 1));
    const [r2, g2, b2] = [[s, x, 0], [x, s, 0], [0, s, x], [0, x, s], [x, 0, s], [s, 0, x]][Math.floor(h6) % 6];
    d[i] = max - s + r2;
    d[i + 1] = max - s + g2;
    d[i + 2] = max - s + b2;
  }
  g.putImageData(bild, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
