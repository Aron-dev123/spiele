import * as THREE from 'three';

/** Farbstimmung einer Karte. Farben sind Verschiebungen um Null herum, 0,02 ist schon zu sehen. */
export interface Tonung {
  /** Wie stark helle, kräftige Farben überstrahlen. */
  glanz: number;
  /** Ab dieser Helligkeit überstrahlt etwas. Auf hellem Sand muss sie höher liegen, sonst leuchtet der ganze Boden. */
  schwelle: number;
  schatten: readonly [number, number, number];
  lichter: readonly [number, number, number];
}

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const schattierer = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `varying vec2 vUv; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false });

/** Verkleinerungen des Bilds für den Glanz: ein Viertel, ein Achtel, ein Sechzehntel der Kantenlänge. */
const TEILER = [4, 8, 16];

/**
 * Letzter Schritt vor dem Bildschirm: Helles und Buntes bekommt einen weichen
 * Glanz, dazu etwas mehr Kontrast, die Farbstimmung der Karte und dunklere Ecken.
 *
 * Das Spiel wird dafür wie immer gezeichnet und das fertige Bild danach
 * kopiert. So bleiben Kantenglättung und alle Farben der Effekte, wie sie sind.
 */
export class Nachbild {
  private bild: THREE.FramebufferTexture | null = null;
  private readonly groesse = new THREE.Vector2();
  private readonly hoch = TEILER.map(() => this.ebene());
  private readonly runter = TEILER.map(() => this.ebene());
  private readonly szene = new THREE.Scene();
  private readonly kamera = new THREE.Camera();
  private readonly flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly auswahl = schattierer(`uniform sampler2D uBild; uniform vec2 uSchritt; uniform float uSchwelle;
    vec3 hell(vec2 o) {
      vec3 c = texture2D(uBild, vUv + o * uSchritt).rgb;
      float m = max(c.r, max(c.g, c.b)), satt = (m - min(c.r, min(c.g, c.b))) / max(m, .001);
      // Schnee, Papier und weiße Hemden sind hell, sollen aber nicht leuchten
      return c * smoothstep(uSchwelle, 1., m) * mix(.1, 1., smoothstep(.15, .65, satt));
    }
    void main() { gl_FragColor = vec4((hell(vec2(-1., -1.)) + hell(vec2(1., -1.)) + hell(vec2(-1., 1.)) + hell(vec2(1., 1.))) * .25, 1.); }`,
  { uBild: { value: null }, uSchritt: { value: new THREE.Vector2() }, uSchwelle: { value: 0.7 } });
  private readonly verkleinern = schattierer(`uniform sampler2D uBild; uniform vec2 uSchritt;
    void main() {
      vec3 c = texture2D(uBild, vUv).rgb * 4.;
      c += texture2D(uBild, vUv + uSchritt * vec2(-1., -1.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(1., -1.)).rgb;
      c += texture2D(uBild, vUv + uSchritt * vec2(-1., 1.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(1., 1.)).rgb;
      gl_FragColor = vec4(c / 8., 1.);
    }`, { uBild: { value: null }, uSchritt: { value: new THREE.Vector2() } });
  /** Weichzeichnen beim Vergrößern und mit der nächstfeineren Ebene mischen. */
  private readonly vergroessern = schattierer(`uniform sampler2D uBild, uFein; uniform vec2 uSchritt; uniform float uAnteil;
    void main() {
      vec3 c = vec3(0.);
      c += texture2D(uBild, vUv + uSchritt * vec2(-2., 0.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(2., 0.)).rgb;
      c += texture2D(uBild, vUv + uSchritt * vec2(0., -2.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(0., 2.)).rgb;
      c += 2. * (texture2D(uBild, vUv + uSchritt * vec2(-1., -1.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(1., -1.)).rgb);
      c += 2. * (texture2D(uBild, vUv + uSchritt * vec2(-1., 1.)).rgb + texture2D(uBild, vUv + uSchritt * vec2(1., 1.)).rgb);
      gl_FragColor = vec4(c / 12. + texture2D(uFein, vUv).rgb * uAnteil, 1.);
    }`, { uBild: { value: null }, uFein: { value: null }, uSchritt: { value: new THREE.Vector2() }, uAnteil: { value: 0.6 } });
  private readonly mischen = schattierer(`uniform sampler2D uBild, uGlanz; uniform float uStaerke; uniform vec3 uSchatten, uLichter;
    void main() {
      vec3 c = texture2D(uBild, vUv).rgb;
      vec3 g = texture2D(uGlanz, vUv).rgb * uStaerke;
      c = c + g * (1. - c * .75);
      float h = dot(c, vec3(.3, .59, .11));
      c += uSchatten * (1. - smoothstep(0., .55, h)) + uLichter * smoothstep(.4, 1., h);
      c = clamp(c, 0., 1.);
      c = mix(c, c * c * (3. - 2. * c), .26);
      c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.1);
      vec2 p = vUv - vec2(.5, .53);
      c *= 1. - .34 * smoothstep(.32, .86, length(p * vec2(1.05, 1.12)));
      gl_FragColor = vec4(c, 1.);
    }`, {
    uBild: { value: null }, uGlanz: { value: null }, uStaerke: { value: 1 }, uSchatten: { value: new THREE.Vector3() }, uLichter: { value: new THREE.Vector3() },
  });

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.flaeche.frustumCulled = false;
    this.szene.add(this.flaeche);
  }

  private ebene(): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  }

  set tonung(t: Tonung) {
    const u = this.mischen.uniforms;
    u.uStaerke.value = t.glanz;
    this.auswahl.uniforms.uSchwelle.value = t.schwelle;
    u.uSchatten.value.set(...t.schatten);
    u.uLichter.value.set(...t.lichter);
  }

  private malen(material: THREE.ShaderMaterial, ziel: THREE.WebGLRenderTarget | null): void {
    this.flaeche.material = material;
    this.renderer.setRenderTarget(ziel);
    this.renderer.render(this.szene, this.kamera);
  }

  private anpassen(): THREE.FramebufferTexture {
    const { x, y } = this.renderer.getDrawingBufferSize(this.groesse);
    if (this.bild && this.bild.image.width === x && this.bild.image.height === y) return this.bild;
    this.bild?.dispose();
    this.bild = new THREE.FramebufferTexture(x, y);
    this.bild.minFilter = this.bild.magFilter = THREE.LinearFilter;
    this.bild.needsUpdate = true;
    TEILER.forEach((t, i) => {
      for (const e of [this.runter[i], this.hoch[i]]) e.setSize(Math.max(1, Math.round(x / t)), Math.max(1, Math.round(y / t)));
    });
    return this.bild;
  }

  /** Nach dem Zeichnen der Welt aufrufen. Ersetzt das Bild auf dem Schirm. */
  anwenden(): void {
    const bild = this.anpassen();
    this.renderer.copyFramebufferToTexture(bild);
    const schatten = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    const { auswahl, verkleinern, vergroessern, mischen, runter, hoch } = this;
    auswahl.uniforms.uBild.value = bild;
    auswahl.uniforms.uSchritt.value.set(1 / bild.image.width, 1 / bild.image.height);
    this.malen(auswahl, runter[0]);
    for (let i = 1; i < TEILER.length; i++) {
      verkleinern.uniforms.uBild.value = runter[i - 1].texture;
      verkleinern.uniforms.uSchritt.value.set(1 / runter[i - 1].width, 1 / runter[i - 1].height);
      this.malen(verkleinern, runter[i]);
    }
    let grob = runter[TEILER.length - 1];
    for (let i = TEILER.length - 2; i >= 0; i--) {
      const u = vergroessern.uniforms;
      u.uBild.value = grob.texture;
      u.uFein.value = runter[i].texture;
      u.uSchritt.value.set(1 / grob.width, 1 / grob.height);
      this.malen(vergroessern, hoch[i]);
      grob = hoch[i];
    }
    mischen.uniforms.uBild.value = bild;
    mischen.uniforms.uGlanz.value = grob.texture;
    this.malen(mischen, null);
    this.renderer.shadowMap.autoUpdate = schatten;
  }
}
