// Fotostudio: setzt ein Modell ins Bild und belichtet es mit vielen einzelnen Lichtern nacheinander. So entstehen weiche Schatten.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { zufall } from './formen.js';

// Probebögen kommen mit einem Drittel der Lichter aus. Augments stehen groß auf den Karten, Items meist klein im Regal
const { schnell, GROSS } = globalThis.STUDIO;
const RAND = 0.9;
const LICHTER = [
  // Richtung, Streuung, Stärke, Farbe, Anzahl
  [[-0.62, 0.95, 0.75], 0.16, 2.5, '#fff0d8', 11],
  [[0, 0.75, 0.6], 1.15, 1.75, '#d8e2ff', 20],
  [[0.95, 0.35, -0.75], 0.22, 1.9, '#ffb070', 5],
].map(([...l]) => { if (schnell) l[4] = Math.ceil(l[4] / 3.5); return l; });
const renderer = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(GROSS, GROSS, false);
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.NoToneMapping;
const umgebung = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
const lage = { type: T.HalfFloatType, format: T.RGBAFormat };
const einzeln = new T.WebGLRenderTarget(GROSS, GROSS, { ...lage, samples: 4 });
const summe = new T.WebGLRenderTarget(GROSS, GROSS, lage);
const teile = new T.WebGLRenderTarget(GROSS, GROSS, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
const flach = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const scheibe = new T.Mesh(new T.PlaneGeometry(2, 2));
const VERT = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const dazu = new T.ShaderMaterial({
  vertexShader: VERT, fragmentShader: 'varying vec2 u; uniform sampler2D b; uniform float w; void main() { gl_FragColor = min(texture2D(b, u), vec4(24.0)) * w; }',
  uniforms: { b: { value: einzeln.texture }, w: { value: 1 } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, transparent: true,
});
const fertig = new T.ShaderMaterial({
  vertexShader: VERT, uniforms: { b: { value: summe.texture }, t: { value: teile.texture }, px: { value: 1 / GROSS }, fein: { value: GROSS / 768 } }, depthTest: false, depthWrite: false, blending: T.NoBlending,
  fragmentShader: `varying vec2 u; uniform sampler2D b, t; uniform float px, fein;
    vec3 ton(vec3 c) { float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); const float s = 0.76; if (p < s) return c; float d = 1.0 - s; float n = 1.0 - d * d / (p + d - s); c *= n / p; float g = 1.0 - 1.0 / (0.15 * (p - n) + 1.0); return mix(c, vec3(n), g); }
    void main() {
      vec4 c = texture2D(b, u);
      vec3 f = c.a > 0.001 ? c.rgb / max(c.a, 0.001) : vec3(0.0);
      f = ton(f * 1.02);
      float grau = dot(f, vec3(0.3, 0.59, 0.11));
      f = clamp(mix(vec3(grau), f, 1.16), 0.0, 1.0);
      f = mix(12.92 * f, 1.055 * pow(f, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, f));
      // Linien, wo zwei Teile aneinanderstoßen
      vec3 hier = texture2D(t, u).rgb; float linie = 0.0;
      for (int i = 0; i < 16; i++) { float w = float(i) * 0.3927; for (int j = 1; j <= 2; j++) { vec3 da = texture2D(t, u + vec2(cos(w), sin(w)) * px * 2.4 * fein * float(j)).rgb; linie += distance(hier, da) > 0.002 ? 1.0 : 0.0; } }
      f = mix(f, f * vec3(0.24, 0.16, 0.25), smoothstep(0.1, 0.55, linie / 32.0) * 0.85);
      // dicker dunkler Umriss
      float a = c.a, um = 0.0;
      for (int i = 0; i < 32; i++) { float w = float(i) * 0.19635; for (int j = 1; j <= 4; j++) um = max(um, texture2D(b, u + vec2(cos(w), sin(w)) * px * 4.5 * fein * float(j)).a); }
      um = smoothstep(0.66, 0.86, um);
      float alles = a + (1.0 - a) * um;
      vec3 dunkel = vec3(0.085, 0.05, 0.11);
      gl_FragColor = vec4((f * a + dunkel * (1.0 - a) * um), alles);
    }`,
});

/** Liefert die Bildfläche mit dem freigestellten Modell. */
export function foto(modell) {
  const [seite, oben, kippen] = modell.userData.blick ?? [-28, 20, 0];
  const szene = new T.Scene();
  szene.environment = umgebung;
  const dreher = new T.Group();
  dreher.add(modell);
  modell.updateMatrixWorld(true);
  const kasten = new T.Box3().setFromObject(modell, true);
  const mitte = kasten.getCenter(new T.Vector3());
  const radius = kasten.getSize(new T.Vector3()).length() / 2;
  dreher.position.copy(mitte).multiplyScalar(-1);
  const kipper = new T.Group();
  kipper.add(dreher);
  szene.add(kipper);
  const kamera = new T.PerspectiveCamera(24, 1, 0.1, 100);
  const [s, o] = [(seite * Math.PI) / 180, (oben * Math.PI) / 180];
  const weite = radius * 5.4;
  kamera.position.set(Math.sin(-s) * Math.cos(o) * weite, Math.sin(o) * weite, Math.cos(s) * Math.cos(o) * weite);
  kamera.up.set(0, 1, 0);
  kamera.lookAt(0, 0, 0);
  kamera.rotateZ((-kippen * Math.PI) / 180);
  kamera.updateMatrixWorld();
  szene.updateMatrixWorld(true);
  // Bild genau auf das Modell zuschneiden
  const e = [Infinity, Infinity, -Infinity, -Infinity];
  const v = new T.Vector3();
  szene.traverse((n) => {
    if (!n.isMesh) return;
    const p = n.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).project(kamera);
      e[0] = Math.min(e[0], v.x); e[1] = Math.min(e[1], v.y); e[2] = Math.max(e[2], v.x); e[3] = Math.max(e[3], v.y);
    }
  });
  const g = (2 * RAND) / Math.max(e[2] - e[0], e[3] - e[1]);
  const passend = new T.Matrix4().makeScale(g, g, 1).setPosition((-g * (e[0] + e[2])) / 2, (-g * (e[1] + e[3])) / 2, 0);
  kamera.projectionMatrix.premultiply(passend);
  kamera.projectionMatrixInverse.copy(kamera.projectionMatrix).invert();
  const licht = new T.DirectionalLight();
  licht.castShadow = true;
  licht.shadow.mapSize.setScalar(schnell ? 512 : 1024);
  licht.shadow.bias = -0.0004;
  licht.shadow.normalBias = 0.012 * radius;
  Object.assign(licht.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 6 });
  licht.shadow.radius = 2;
  szene.add(licht, licht.target);
  const alle = LICHTER.reduce((n, l) => n + l[4], 0);
  const w = zufall(7);
  renderer.setRenderTarget(summe);
  renderer.clear();
  renderer.autoClear = true;
  for (const [richtung, streuung, staerke, farbe, anzahl] of LICHTER) for (let i = 0; i < anzahl; i++) {
    const r = new T.Vector3(...richtung).normalize();
    const z = new T.Vector3(w() * 2 - 1, w() * 2 - 1, w() * 2 - 1);
    r.addScaledVector(z.normalize(), streuung * Math.cbrt(w())).normalize();
    // Lichter folgen der Kamera, damit jedes Bild gleich beleuchtet ist
    licht.position.copy(r.applyQuaternion(kamera.quaternion)).multiplyScalar(radius * 3);
    licht.intensity = (staerke * alle) / anzahl;
    licht.color.set(farbe);
    renderer.setRenderTarget(einzeln);
    renderer.render(szene, kamera);
    dazu.uniforms.w.value = 1 / alle;
    scheibe.material = dazu;
    renderer.autoClear = false;
    renderer.setRenderTarget(summe);
    renderer.render(scheibe, flach);
    renderer.autoClear = true;
  }
  // Teile einzeln einfärben, daraus werden die Trennlinien
  const alt = new Map();
  szene.traverse((n) => {
    if (!n.isMesh) return;
    alt.set(n, n.material);
    const id = n.userData.id;
    n.visible = id !== -1 && !(n.material.transparent && n.material.opacity < 1);
    n.material = new T.MeshBasicMaterial({ color: new T.Color().setRGB(((id * 73) % 255) / 255, ((id * 151) % 255) / 255, ((id * 31) % 255) / 255, T.LinearSRGBColorSpace), side: T.DoubleSide });
  });
  szene.environment = null;
  renderer.setRenderTarget(teile);
  renderer.render(szene, kamera);
  for (const [n, m] of alt) { n.material.dispose(); n.material = m; n.visible = true; }
  scheibe.material = fertig;
  renderer.setRenderTarget(null);
  renderer.render(scheibe, flach);
  szene.traverse((n) => n.isMesh && n.geometry.dispose());
  licht.shadow.map?.dispose();
  return renderer.domElement;
}

/** Verkleinert in Schritten, damit nichts flimmert. */
export function verkleinern(quelle, seite) {
  let bild = quelle;
  for (let b = GROSS; b > seite;) {
    b = Math.max(seite, b / 2);
    const c = Object.assign(document.createElement('canvas'), { width: b, height: b });
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bild, 0, 0, b, b);
    bild = c;
  }
  return bild;
}
