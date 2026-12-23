import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';

type Netz = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

const boden = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const VERTEX = 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/** Hält je Kennung ein Netz bereit und räumt auf, was in einem Bild nicht mehr gezeigt wurde. */
abstract class Bodenbilder {
  readonly gruppe = new THREE.Group();
  private readonly netze = new Map<number, Netz>();
  private readonly gesehen = new Set<number>();

  protected abstract stoff(): THREE.ShaderMaterial;

  beginnen(): void {
    this.gesehen.clear();
  }

  protected holen(id: number, ort: Punkt, radius: number): Netz {
    let n = this.netze.get(id);
    if (!n) {
      n = new THREE.Mesh(boden, this.stoff());
      n.renderOrder = 1;
      n.frustumCulled = false;
      this.netze.set(id, n);
      this.gruppe.add(n);
    }
    this.gesehen.add(id);
    n.position.set(ort.x, 0.032, ort.z);
    n.scale.set(radius, 1, radius);
    return n;
  }

  beenden(): void {
    for (const [id, n] of this.netze) {
      if (this.gesehen.has(id)) continue;
      n.removeFromParent();
      n.material.dispose();
      this.netze.delete(id);
    }
  }
}

/** Bastüs Schweißpfütze: unregelmäßiger Rand, kleine Spritzer daneben, wandernde Lichter. */
export class Pfuetzen extends Bodenbilder {
  protected stoff(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uZeit: { value: 0 }, uAlpha: { value: 0 }, uAuf: { value: 0 }, uArt: { value: 0 } },
      transparent: true, depthWrite: false, vertexShader: VERTEX,
      fragmentShader: `varying vec2 vP; uniform float uZeit, uAlpha, uAuf, uArt;
        float rand(float w) { return .84 + .07 * sin(w * 3. + uArt) + .05 * sin(w * 5. - uArt * 2.3) + .03 * sin(w * 9. + uArt * 4.1); }
        float welle(vec2 p) { return sin(p.x * 7. + uZeit * 1.3 + sin(p.y * 5. - uZeit)) * sin(p.y * 8. - uZeit * 1.1 + sin(p.x * 4. + uZeit * .7)); }
        void main() {
          float r = length(vP), w = atan(vP.y, vP.x);
          // Tiefe: über 0 ist Wasser, negativ trockener Boden
          float tief = rand(w) * uAuf - r;
          for (int i = 0; i < 6; i++) {
            float a = uArt + float(i) * 1.047 + sin(float(i) * 3.7) * .3;
            tief = max(tief, (.055 + .02 * sin(float(i) * 2.1)) * uAuf - length(vP - vec2(cos(a), sin(a)) * (.93 * uAuf)));
          }
          if (tief < 0.) discard;
          float saum = 1. - smoothstep(0., .05, tief);
          float glanz = smoothstep(.62, .8, welle(vP)) * smoothstep(.04, .16, tief);
          float licht = smoothstep(.05, .0, abs(length(vP - vec2(-.3, -.34)) - .2)) * step(vP.x + vP.y, -.62) * uAuf;
          vec3 farbe = mix(vec3(.17, .46, .62), vec3(.42, .74, .84), smoothstep(.45, .02, tief));
          farbe = mix(farbe, vec3(.95, 1., 1.), clamp(saum * .55 + glanz * .8 + licht * .9, 0., 1.));
          gl_FragColor = vec4(farbe, 1.);
          #include <colorspace_fragment>
          gl_FragColor.a = uAlpha * min(1., .5 + saum * .35 + glanz * .4 + licht * .4) * smoothstep(0., .012, tief);
        }`,
    });
  }

  /** `alter` seit dem Aufprall und `rest` in Sekunden. */
  zeigen(id: number, ort: Punkt, radius: number, alter: number, rest: number): void {
    if (alter <= 0) return;
    const u = this.holen(id, ort, radius).material.uniforms;
    const t = Math.min(1, alter / 0.28);
    // Schwappt kurz über und zieht sich dann zurück
    u.uAuf.value = 1 - (1 - t) ** 3 * Math.cos(t * 5);
    u.uZeit.value = alter;
    u.uArt.value = id * 1.7;
    u.uAlpha.value = Math.min(1, Math.max(0, rest + 0.25) / 0.5);
  }
}

const ZEILEN = 13;

/**
 * Das Kontenblatt in drei Lagen, je Farbkanal eine: Rot die Linien, Grün die
 * Zahlen, Blau der rote Strich mit Stempel. So reicht eine einzige Textur.
 */
let blatt: THREE.CanvasTexture | null = null;
function kontenblatt(): THREE.CanvasTexture {
  if (blatt) return blatt;
  const n = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'lighter';
  const hoch = n / ZEILEN;
  g.fillStyle = '#f00';
  for (let i = 0; i <= ZEILEN; i++) g.fillRect(0, i * hoch - 2, n, 4);
  for (const x of [0.2, 0.5, 0.512, 0.8]) g.fillRect(x * n - 3, 0, 6, n);
  g.fillStyle = '#0f0';
  g.textBaseline = 'middle';
  g.font = `800 ${hoch * 0.66}px 'Alegreya Sans', sans-serif`;
  let zahl = 7;
  for (let i = 1; i < ZEILEN - 1; i++) {
    for (const x of [0.48, 0.78]) {
      zahl = (zahl * 137 + 71) % 9973;
      if (zahl % 5 === 0) continue;
      g.textAlign = 'right';
      g.fillText(`${(zahl % 890) + 10},${String(zahl % 97).padStart(2, '0')}`, x * n, (i + 0.54) * hoch);
    }
    g.fillRect(0.06 * n, (i + 0.38) * hoch, (0.05 + (zahl % 7) * 0.012) * n, hoch * 0.26);
  }
  g.fillStyle = g.strokeStyle = '#00f';
  for (const y of [0.815, 0.838]) g.fillRect(0.2 * n, y * n, 0.6 * n, 11);
  // Unterhalb der Mitte, denn dort steht Bastü davor
  g.translate(n / 2, n * 0.675);
  g.rotate(-0.09);
  g.lineWidth = 14;
  g.beginPath();
  g.roundRect(-0.3 * n, -0.092 * n, 0.6 * n, 0.184 * n, 24);
  g.stroke();
  g.textAlign = 'center';
  g.font = `700 ${n * 0.142}px 'Grenze Gotisch Variable', serif`;
  g.fillText('Geht auf!', 0, 6, 0.56 * n);
  blatt = new THREE.CanvasTexture(c);
  blatt.anisotropy = 8;
  return blatt;
}

/** Großes Kontenblatt unter Bastü: füllt sich während des Jahresabschlusses, am Ende kommt der Strich darunter. */
export class Kontenblatt extends Bodenbilder {
  /** Fertige Blätter, die nach dem Stempel kurz liegen bleiben. */
  private readonly fertige: { id: number; ort: Punkt; radius: number; alter: number }[] = [];
  private naechste = 1000;

  protected stoff(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uBlatt: { value: kontenblatt() }, uStand: { value: 0 }, uSchluss: { value: 0 }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, vertexShader: VERTEX,
      fragmentShader: `varying vec2 vP; uniform sampler2D uBlatt; uniform float uStand, uSchluss, uAlpha;
        void main() {
          float r = length(vP);
          if (r > 1.) discard;
          vec2 uv = vP * .5 + .5;
          vec3 t = texture2D(uBlatt, vec2(uv.x, 1. - uv.y)).rgb;
          // Zeile für Zeile, von links nach rechts
          float zeile = uv.y * ${ZEILEN}., stelle = (floor(zeile) + uv.x) / ${ZEILEN}.;
          float da = step(stelle, uStand), feder = da * smoothstep(uStand - .03, uStand, stelle) * (1. - uSchluss);
          vec3 farbe = mix(vec3(.76, .71, .58), vec3(.34, .5, .58), t.r * .8);
          farbe = mix(farbe, vec3(.03, .06, .22), t.g * da);
          farbe = mix(farbe, vec3(1., .78, .2), feder * .7);
          farbe = mix(farbe, vec3(.72, .015, .02), t.b * uSchluss);
          gl_FragColor = vec4(farbe, 1.);
          #include <colorspace_fragment>
          gl_FragColor.a = uAlpha * smoothstep(1., .985, r) * min(1., .5 + uSchluss * .42 + (t.g * da + t.r * .25) * .4 + t.b * uSchluss);
        }`,
    });
  }

  /** Läuft noch: `anteil` ist der Teil der Zeit, der schon um ist. */
  zeigen(id: number, ort: Punkt, radius: number, anteil: number, sicht: number): void {
    const u = this.holen(id, ort, radius).material.uniforms;
    u.uStand.value = anteil;
    u.uSchluss.value = 0;
    u.uAlpha.value = sicht * Math.min(1, anteil * 14) * 0.8;
  }

  /** Strich drunter: Das Blatt bleibt kurz liegen und verblasst. */
  schliessen(ort: Punkt, radius: number): void {
    this.fertige.push({ id: this.naechste++, ort: { x: ort.x, z: ort.z }, radius, alter: 0 });
  }

  fertigeZeigen(dt: number): void {
    for (let i = this.fertige.length - 1; i >= 0; i--) {
      const f = this.fertige[i];
      if ((f.alter += dt) > 1.5) {
        this.fertige.splice(i, 1);
        continue;
      }
      const u = this.holen(f.id, f.ort, f.radius).material.uniforms;
      u.uStand.value = 1;
      u.uSchluss.value = Math.min(1, f.alter / 0.07);
      u.uAlpha.value = Math.min(1, (1.5 - f.alter) / 0.6);
    }
  }

  leeren(): void {
    this.fertige.length = 0;
  }
}
