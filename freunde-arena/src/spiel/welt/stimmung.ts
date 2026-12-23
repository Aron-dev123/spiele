import * as THREE from 'three';

let fleck: THREE.CanvasTexture | null = null;

/** Weicher runder Lichtfleck als Textur, einmal gemalt und überall benutzt. */
export function lichtfleck(): THREE.CanvasTexture {
  if (fleck) return fleck;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.35, 'rgba(255,255,255,.45)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 64);
  return (fleck = new THREE.CanvasTexture(c));
}

/** Flackernder Schein um die Fackeln, alle in einem Zeichenaufruf. */
export class Fackelschein {
  readonly punkte: THREE.Points;
  private readonly uZeit = { value: 0 };
  private readonly uMass = { value: 1 };

  constructor(orte: THREE.Vector3[], farbe: THREE.ColorRepresentation) {
    const g = new THREE.BufferGeometry().setFromPoints(orte);
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(orte.map((_, i) => i * 2.4), 1));
    this.punkte = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uZeit: this.uZeit, uMass: this.uMass, uBild: { value: lichtfleck() }, uFarbe: { value: new THREE.Color(farbe) } },
      vertexShader: `attribute float aPhase; uniform float uZeit; uniform float uMass; varying float vStaerke;
        void main() {
          vStaerke = .8 + .13 * sin(uZeit * 9. + aPhase) + .07 * sin(uZeit * 23. + aPhase * 3.);
          vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p;
          gl_PointSize = uMass * 3.4 * vStaerke / -p.z;
        }`,
      fragmentShader: `uniform sampler2D uBild; uniform vec3 uFarbe; varying float vStaerke;
        void main() { float a = texture2D(uBild, gl_PointCoord).a; gl_FragColor = vec4(uFarbe * a * vStaerke * .75, 1.); }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    this.punkte.frustumCulled = false;
  }

  aktualisieren(zeit: number, bildhoehe: number, kamera: THREE.PerspectiveCamera): void {
    this.uZeit.value = zeit;
    this.uMass.value = bildhoehe / (2 * Math.tan((kamera.fov * Math.PI) / 360));
  }

  entsorgen(): void {
    this.punkte.geometry.dispose();
    (this.punkte.material as THREE.Material).dispose();
  }
}

export type Flugart = 'laub' | 'schnee' | 'sand' | 'funken' | 'pollen' | 'konfetti';
interface Flugdaten {
  /** Menge im Vergleich zum Laub. */
  menge: number;
  breite: number;
  hoehe: number;
  /** Meter pro Sekunde: mit dem Wind, nach oben (negativ: fällt), Schlingern quer dazu. */
  wind: number;
  steigt: number;
  schlingern: number;
  /** 0 Blatt, 1 weicher runder Punkt, 2 Rechteck. Punkte drehen sich immer zur Kamera. */
  form: 0 | 1 | 2;
  farben: readonly [number, number];
  /** 1 leuchtet und addiert sich zum Bild. */
  leuchtet?: boolean;
}
const FLUG: Record<Flugart, Flugdaten> = {
  laub: { menge: 1, breite: 0.24, hoehe: 0.15, wind: 0.9, steigt: -1, schlingern: 0.8, form: 0, farben: [0xe0945a, 0xf3cf7c] },
  schnee: { menge: 2.6, breite: 0.12, hoehe: 0.12, wind: 0.7, steigt: -1.5, schlingern: 0.6, form: 1, farben: [0xffffff, 0xe4f0ff] },
  sand: { menge: 1.5, breite: 0.5, hoehe: 0.035, wind: 9, steigt: -0.25, schlingern: 0.5, form: 1, farben: [0xf6dca4, 0xe8c078] },
  funken: { menge: 1.2, breite: 0.09, hoehe: 0.09, wind: 0.5, steigt: 1.7, schlingern: 1.1, form: 1, farben: [0xffb050, 0xff5a1e], leuchtet: true },
  pollen: { menge: 0.8, breite: 0.13, hoehe: 0.13, wind: 0.5, steigt: 0.12, schlingern: 1.4, form: 1, farben: [0xfff2a8, 0xd8ffb0], leuchtet: true },
  konfetti: { menge: 0.8, breite: 0.13, hoehe: 0.08, wind: 0.2, steigt: -0.8, schlingern: 0.5, form: 2, farben: [0x4a90e0, 0xffe08a] },
};
const farbtext = (f: number) => { const c = new THREE.Color(f); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** Was in der Luft liegt: Laub, Schnee, Sand, Funken. Rund um die Kamera, komplett auf der Grafikkarte gerechnet. */
export class Flug {
  readonly netz: THREE.InstancedMesh;
  private readonly uZeit = { value: 0 };
  private readonly uMitte = { value: new THREE.Vector3() };

  constructor(art: Flugart, menge: number) {
    const d = FLUG[art];
    const anzahl = Math.round(menge * d.menge);
    const g = new THREE.PlaneGeometry(d.breite, d.hoehe);
    const start = new Float32Array(anzahl * 4);
    let s = 1;
    const zufall = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < start.length; i++) start[i] = zufall();
    g.setAttribute('aStart', new THREE.InstancedBufferAttribute(start, 4));
    const z = (n: number) => n.toFixed(3);
    this.netz = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uZeit: this.uZeit, uMitte: this.uMitte },
      vertexShader: `attribute vec4 aStart; uniform float uZeit; uniform vec3 uMitte; varying float vTon; varying float vLicht; varying vec2 vP;
        void main() {
          vP = uv * 2. - 1.; vec3 kiste = vec3(34., 9., 28.); float t = uZeit * (.35 + aStart.w * .3);
          vec3 p = aStart.xyz * kiste; p.x += t * ${z(d.wind)} + sin(t * 1.7 + aStart.w * 40.) * ${z(d.schlingern)}; p.y += t * ${z(d.steigt)}; p.z += t * ${z(d.wind * 0.28)} + cos(t * 1.3 + aStart.x * 30.) * ${z(d.schlingern * 0.5)};
          p = mod(p - uMitte * vec3(1., 0., 1.) , kiste) + (uMitte - kiste * .5) * vec3(1., 0., 1.);
          vTon = aStart.w;
          ${d.form === 1 ? `
          // Am Boden und ganz oben ausblenden, damit nichts plötzlich auftaucht
          vLicht = smoothstep(0., .8, p.y) * (1. - smoothstep(7.6, 9., p.y)) * ${d.leuchtet ? '(.65 + .35 * sin(uZeit * 2. + aStart.y * 40.))' : '1.'};
          vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.6 + aStart.w * .8); gl_Position = projectionMatrix * v;` : `
          float a = t * 2.6 + aStart.w * 30., b = t * 1.9 + aStart.x * 20.;
          vec3 q = position; q.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.yz; q.xz = mat2(cos(b), -sin(b), sin(b), cos(b)) * q.xz;
          vLicht = .75 + .25 * sin(a); gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.);`}
        }`,
      fragmentShader: `varying float vTon; varying float vLicht; varying vec2 vP;
        void main() {
          vec3 f = mix(${farbtext(d.farben[0])}, ${farbtext(d.farben[1])}, ${d.form === 2 ? 'step(.5, vTon)' : 'vTon'});
          ${d.form === 0 ? 'if (abs(vP.y) > (1. - vP.x * vP.x) * (.95 - .35 * vP.x)) discard; gl_FragColor = vec4(f * vLicht, 1.);'
            : d.form === 2 ? 'gl_FragColor = vec4(f * vLicht, 1.);'
              : 'float a = 1. - smoothstep(.2, 1., length(vP)); gl_FragColor = vec4(f, a * vLicht * .85);'}
          #include <colorspace_fragment>
        }`,
      side: THREE.DoubleSide, transparent: d.form === 1, depthWrite: d.form !== 1, blending: d.leuchtet ? THREE.AdditiveBlending : THREE.NormalBlending,
    }), anzahl);
    this.netz.frustumCulled = false;
    this.netz.renderOrder = d.form === 1 ? 4 : 0;
  }

  aktualisieren(zeit: number, mitte: THREE.Vector3): void {
    this.uZeit.value = zeit;
    this.uMitte.value.copy(mitte);
  }

  entsorgen(): void {
    this.netz.geometry.dispose();
    (this.netz.material as THREE.Material).dispose();
    this.netz.dispose();
  }
}
