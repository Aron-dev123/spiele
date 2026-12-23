import * as THREE from 'three';
import { type KartenDaten, umriss } from '../../regeln/karte';

/** Größe der gemalten Bodenfläche in Metern. */
export const BODEN_BREITE = 84;
export const BODEN_TIEFE = 68;

/**
 * Schattenmaske: dunkel am Fuß von Mauern und in Gebüschen. Rot = Mauern,
 * Grün = Gebüsch, Blau = begehbare Fläche.
 */
function maske(karte: KartenDaten): THREE.CanvasTexture {
  const px = 10;
  const c = document.createElement('canvas');
  c.width = BODEN_BREITE * px;
  c.height = BODEN_TIEFE * px;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(px, 0, 0, px, c.width / 2, c.height / 2);
  g.globalCompositeOperation = 'lighter';
  const form = (punkte: { x: number; z: number }[]) => {
    g.beginPath();
    for (const p of punkte) g.lineTo(p.x, p.z);
    g.closePath();
  };
  g.filter = 'blur(5px)';
  g.fillStyle = '#00f';
  form(karte.grenze);
  g.fill();
  g.filter = 'blur(6px)';
  g.fillStyle = g.strokeStyle = '#f00';
  g.lineWidth = 0.7;
  for (const h of karte.hindernisse) {
    form(umriss(h).punkte);
    g.fill();
    g.stroke();
  }
  form(karte.grenze);
  g.stroke();
  g.fillStyle = '#0f0';
  for (const b of karte.buesche) {
    g.beginPath();
    g.ellipse(b.x, b.z, b.radiusX * 1.05, b.radiusZ * 1.05, (-b.grad * Math.PI) / 180, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMaske;
uniform vec2 uGroesse;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float rausch(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * rausch(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
// Unregelmäßige Zellen: xy = Zellmitte, z = Abstand zur Fuge, w = Zufallszahl der Zelle
vec4 zellen(vec2 p, float unruhe) {
  vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), o = .5 + (hash2(n + g) - .5) * unruhe, r = g + o - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(i, j), o = .5 + (hash2(n + g) - .5) * unruhe, r = g + o - f;
    if (dot(mr - r, mr - r) > .00001) md = min(md, dot(.5 * (mr + r), normalize(r - mr)));
  }
  return vec4(p + mr, md, hash(n + mg + 7.7));
}
vec3 farbe(float r, float g, float b) { return pow(vec3(r, g, b) / 255., vec3(2.2)); }

// Pinseltupfer: Farbe wird je Tupfer einmal bestimmt, dadurch wirkt die Fläche gemalt
vec3 wiese(vec2 p) {
  vec2 v = p + (vec2(rausch(p * .11), rausch(p * .11 + 7.)) - .5) * 8.;
  vec2 q = mat2(.88, -.48, .48, .88) * v * vec2(1.5, 3.1) + (vec2(rausch(p * 1.7), rausch(p * 1.7 + 9.)) - .5) * .9;
  vec4 z = zellen(q, 1.); 
  float t = fbm(z.xy * vec2(.11, .055) + 3.) + (z.w - .5) * .16;
  vec3 c = mix(farbe(62., 78., 50.), farbe(96., 106., 58.), smoothstep(.3, .55, t));
  c = mix(c, farbe(142., 124., 66.), smoothstep(.56, .78, t) * .75);
  c *= .93 + .1 * smoothstep(0., .25, z.z);
  return c;
}
vec3 steinfarbe(float w, float t) {
  vec3 c = mix(farbe(128., 121., 112.), farbe(150., 140., 122.), w);
  return mix(c, farbe(118., 122., 120.), smoothstep(.4, .7, t) * .7);
}
// Licht von oben links auf den Plattenkanten
float kante(vec2 p, vec4 z, float mass) {
  vec2 r = normalize(p - z.xy + 1e-4); float rand = 1. - smoothstep(.03, .17, z.z);
  return 1. + rand * dot(r, normalize(vec2(-1., .25))) * mass;
}

void main() {
  vec2 p = (vUv - .5) * uGroesse; p.y = -p.y; // p = (x, z) in Metern
  vec3 m = texture2D(uMaske, vec2(vUv.x, vUv.y)).rgb;
  float weit = length(p);
  vec3 c = wiese(p);

  // Pflaster aus unregelmäßigen Platten, das zum Rand hin zerfällt
  vec2 s = p * .62 + (vec2(rausch(p * .5), rausch(p * .5 + 5.)) - .5) * .5;
  vec4 z = zellen(s, .78);
  float zerfall = fbm(z.xy * .32 + 11.) + z.w * .22 + (1. - smoothstep(14., 5., length(z.xy / .62) * .9)) * .3;
  float innen = smoothstep(.55, .8, m.b);
  float platte = step(zerfall, .74) * innen;
  float fuge = smoothstep(.02, .065, z.z + (rausch(p * 5.) - .5) * .03);
  vec3 stein = steinfarbe(z.w, fbm(p * .35));
  stein *= .94 + .1 * step(.5, rausch(p * vec2(1.6, 3.2) + z.w * 40.)) * rausch(p * 2.);
  stein *= kante(s, z, .22);
  vec3 erde = mix(farbe(92., 88., 62.), farbe(74., 84., 52.), rausch(p * 2.3));
  vec3 pflaster = mix(erde, stein, fuge);
  c = mix(c, mix(c, erde, .5), innen * .6);
  c = mix(c, pflaster, platte);

  // Mosaik in der Mitte mit 13 Feldern: eines für jeden Freund
  float w = atan(p.x, -p.y), feld = 6.2831853 / 13.;
  float r1 = 4.7;
  if (weit < r1 + .3) {
    float ring = weit > 3.75 ? 0. : weit > 3.3 ? 1. : weit > 1.55 ? 2. : 3.;
    float teile = ring == 0. ? 39. : ring == 1. ? 26. : 13.;
    float a = w / 6.2831853 * teile + (ring == 0. ? 0. : ring == 1. ? .5 : 0.);
    float nr = floor(a), quer = min(fract(a), 1. - fract(a)) * 6.2831853 / teile * weit;
    float laengs = min(abs(weit - 3.75), min(abs(weit - 3.3), min(abs(weit - 1.55), abs(weit - r1))));
    float f = smoothstep(.02, .07, min(ring == 3. ? 9. : quer, laengs) + (rausch(p * 6.) - .5) * .03);
    float zu = hash(vec2(nr, ring));
    vec3 k = steinfarbe(zu, .3);
    if (ring == 1.) k = mix(farbe(150., 104., 62.), farbe(166., 122., 74.), zu);
    if (ring == 2.) k = mix(farbe(92., 104., 108.), farbe(108., 116., 114.), zu);
    // Schmaler Strahl in jedem der 13 Felder
    if (ring == 2.) {
      float mitte = abs(fract(a) - .5) * feld * weit, breite = .34 * (3.3 - weit) / 1.75;
      k = mix(k, farbe(176., 142., 88.), (1. - smoothstep(breite - .05, breite, mitte)) * .85);
    }
    if (ring == 3.) {
      float stern = weit * (1. + .32 * cos(w * 13.));
      k = mix(farbe(172., 134., 80.), farbe(98., 106., 108.), smoothstep(1.02, 1.1, stern));
      k = mix(farbe(120., 84., 56.), k, smoothstep(.42, .48, weit));
    }
    k *= .93 + .12 * rausch(p * vec2(2.5, 1.3) + zu * 30.);
    float rand = smoothstep(r1 + .06, r1 - .02, weit + (rausch(p * 3.) - .5) * .12);
    c = mix(c, mix(erde, k, f), rand);
  }

  // Moos und weicher Schatten an Mauern, dunkler Boden unter Gebüsch
  float nah = smoothstep(.02, .75, m.r);
  c = mix(c, farbe(66., 76., 48.), nah * .55 * smoothstep(.35, .6, rausch(p * 1.4) + nah * .25));
  c *= 1. - .42 * smoothstep(.1, 1., m.r);
  c = mix(c, farbe(48., 60., 40.), smoothstep(.1, .8, m.g) * .85);

  // Herbstlaub, zum Wald hin dichter
  for (int i = 0; i < 3; i++) {
    vec2 q = p * (1.5 + float(i) * .45) + float(i) * 13.7, n = floor(q); vec2 h = hash2(n + 3.);
    float dichte = mix(.05, .55, smoothstep(.6, .1, m.b)) + nah * .22 + smoothstep(.55, .75, rausch(p * .3 + 4.)) * .16;
    if (hash(n + 21.) < dichte) {
      vec2 d = fract(q) - .25 - h * .5; float g = h.x * 6.28; d = mat2(cos(g), -sin(g), sin(g), cos(g)) * d;
      float blatt = length(d * vec2(1., 1.9)) - .14 * (1. - .6 * abs(d.x) / .14);
      vec3 lc = mix(farbe(190., 92., 40.), farbe(206., 150., 58.), h.y); lc = mix(lc, farbe(150., 62., 44.), step(.8, hash(n + 5.)));
      c = mix(c, lc * .85, (1. - smoothstep(0., .03, blatt)) * .8);
    }
  }
  // Außen dunkler, damit der Blick auf dem Kampfplatz bleibt
  c *= mix(.62, 1., smoothstep(.0, .7, m.b));
  gl_FragColor = vec4(c, 1.);
}`;

/** Malt den Boden einmal auf der Grafikkarte in eine Textur. */
export function bodenMalen(renderer: THREE.WebGLRenderer, karte: KartenDaten, breite: number): THREE.WebGLRenderTarget {
  const ziel = new THREE.WebGLRenderTarget(breite, Math.round((breite * BODEN_TIEFE) / BODEN_BREITE), {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace,
    depthBuffer: false, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  const textur = maske(karte);
  const material = new THREE.ShaderMaterial({
    uniforms: { uMaske: { value: textur }, uGroesse: { value: new THREE.Vector2(BODEN_BREITE, BODEN_TIEFE) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
  });
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  flaeche.frustumCulled = false;
  const szene = new THREE.Scene();
  szene.add(flaeche);
  renderer.setRenderTarget(ziel);
  renderer.render(szene, new THREE.Camera());
  renderer.setRenderTarget(null);
  textur.dispose();
  material.dispose();
  flaeche.geometry.dispose();
  return ziel;
}
