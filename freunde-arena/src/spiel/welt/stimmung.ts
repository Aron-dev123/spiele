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

  constructor(orte: THREE.Vector3[]) {
    const g = new THREE.BufferGeometry().setFromPoints(orte);
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(orte.map((_, i) => i * 2.4), 1));
    this.punkte = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uZeit: this.uZeit, uMass: this.uMass, uBild: { value: lichtfleck() } },
      vertexShader: `attribute float aPhase; uniform float uZeit; uniform float uMass; varying float vStaerke;
        void main() {
          vStaerke = .8 + .13 * sin(uZeit * 9. + aPhase) + .07 * sin(uZeit * 23. + aPhase * 3.);
          vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p;
          gl_PointSize = uMass * 3.4 * vStaerke / -p.z;
        }`,
      fragmentShader: `uniform sampler2D uBild; varying float vStaerke;
        void main() { float a = texture2D(uBild, gl_PointCoord).a; gl_FragColor = vec4(vec3(1., .56, .2) * a * vStaerke * .75, 1.); }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    this.punkte.frustumCulled = false;
  }

  aktualisieren(zeit: number, bildhoehe: number, kamera: THREE.PerspectiveCamera): void {
    this.uZeit.value = zeit;
    this.uMass.value = bildhoehe / (2 * Math.tan((kamera.fov * Math.PI) / 360));
  }
}

/** Langsam fallendes Herbstlaub rund um die Kamera, komplett auf der Grafikkarte gerechnet. */
export class Laub {
  readonly netz: THREE.InstancedMesh;
  private readonly uZeit = { value: 0 };
  private readonly uMitte = { value: new THREE.Vector3() };

  constructor(anzahl: number) {
    const g = new THREE.PlaneGeometry(0.24, 0.15);
    const start = new Float32Array(anzahl * 4);
    let s = 1;
    const zufall = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < start.length; i++) start[i] = zufall();
    g.setAttribute('aStart', new THREE.InstancedBufferAttribute(start, 4));
    this.netz = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uZeit: this.uZeit, uMitte: this.uMitte },
      vertexShader: `attribute vec4 aStart; uniform float uZeit; uniform vec3 uMitte; varying float vTon; varying float vLicht; varying vec2 vP;
        void main() {
          vP = uv * 2. - 1.; vec3 kiste = vec3(34., 9., 28.); float t = uZeit * (.35 + aStart.w * .3);
          vec3 p = aStart.xyz * kiste; p.x += t * .9 + sin(t * 1.7 + aStart.w * 40.) * .8; p.y -= t; p.z += t * .25;
          p = mod(p - uMitte * vec3(1., 0., 1.) , kiste) + (uMitte - kiste * .5) * vec3(1., 0., 1.);
          float a = t * 2.6 + aStart.w * 30., b = t * 1.9 + aStart.x * 20.;
          vec3 q = position; q.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.yz; q.xz = mat2(cos(b), -sin(b), sin(b), cos(b)) * q.xz;
          vTon = aStart.w; vLicht = .75 + .25 * sin(a);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + q, 1.);
        }`,
      fragmentShader: `varying float vTon; varying float vLicht; varying vec2 vP;
        void main() { if (abs(vP.y) > (1. - vP.x * vP.x) * (.95 - .35 * vP.x)) discard; gl_FragColor = vec4(mix(vec3(.75, .3, .1), vec3(.9, .62, .2), vTon) * vLicht, 1.); }`,
      side: THREE.DoubleSide,
    }), anzahl);
    this.netz.frustumCulled = false;
  }

  aktualisieren(zeit: number, mitte: THREE.Vector3): void {
    this.uZeit.value = zeit;
    this.uMitte.value.copy(mitte);
  }
}
