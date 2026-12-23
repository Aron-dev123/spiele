import * as THREE from 'three';
import { type KartenDaten, type Kartenstil, umriss } from '../../regeln/karte';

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

/** Nummer des Stils im Schattierer und Farben des Mosaiks: zwei je Ring, dann Strahl und Stern. */
const STILE: Record<Kartenstil, { nr: number; mosaik: number[] }> = {
  herbst: { nr: 0, mosaik: [0x96683e, 0xa67a4a, 0x5c686c, 0x6c7472, 0xb08e58, 0xac8650] },
  frost: { nr: 1, mosaik: [0x5a8cb8, 0x7aa8cc, 0x8fb6d2, 0xa8cae0, 0xe4f2fa, 0x4a7cb0] },
  oase: { nr: 2, mosaik: [0x2f8f8c, 0x48a89c, 0xe2d2a8, 0xf0e2bc, 0x2f7f98, 0xd8963c] },
  glut: { nr: 3, mosaik: [0x6a2a22, 0x7e3626, 0x3a3238, 0x463c44, 0xc85a24, 0xe08a2c] },
  teich: { nr: 4, mosaik: [0x7a9a5c, 0x8cac68, 0x8a968c, 0x9ca89a, 0xd890b0, 0xe8b0c8] },
  zelt: { nr: 5, mosaik: [0x3a78c4, 0x4a86cc, 0xe8dcc4, 0xf4ead4, 0x3a78c4, 0xe8b040] },
};

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMaske;
uniform vec2 uGroesse;
uniform vec3 uMosaik[6];
/** Becken: Mitte, Halbmesser, dazu Kosinus und Sinus der Drehung. */
uniform vec4 uBecken[4];
uniform vec2 uDrehung[4];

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
vec3 tupfer(vec2 p, vec3 dunkel, vec3 hell, vec3 fleck) {
  vec2 v = p + (vec2(rausch(p * .11), rausch(p * .11 + 7.)) - .5) * 8.;
  vec2 q = mat2(.88, -.48, .48, .88) * v * vec2(1.5, 3.1) + (vec2(rausch(p * 1.7), rausch(p * 1.7 + 9.)) - .5) * .9;
  vec4 z = zellen(q, 1.);
  float t = fbm(z.xy * vec2(.11, .055) + 3.) + (z.w - .5) * .16;
  vec3 c = mix(dunkel, hell, smoothstep(.3, .55, t));
  c = mix(c, fleck, smoothstep(.56, .78, t) * .75);
  return c * (.93 + .1 * smoothstep(0., .25, z.z));
}
// Abstand zum nächsten Becken in Metern, am Ufer 0
float ufer(vec2 p) {
  float d = 99.;
  for (int i = 0; i < 4; i++) {
    vec2 v = p - uBecken[i].xy, r = uBecken[i].zw; if (r.x < .1) continue;
    vec2 q = vec2(v.x * uDrehung[i].x - v.y * uDrehung[i].y, v.x * uDrehung[i].y + v.y * uDrehung[i].x);
    float k = length(q / r); d = min(d, (k - 1.) * length(q) / max(k, .001));
  }
  return d;
}
#if STIL == 0
vec3 wiese(vec2 p) { return tupfer(p, farbe(62., 78., 50.), farbe(96., 106., 58.), farbe(142., 124., 66.)); }
#elif STIL == 1
vec3 wiese(vec2 p) {
  // Verwehter Schnee: lange weiche Wellen mit blauen Schatten
  float h = fbm(p * vec2(.16, .34) + 3.) + .25 * fbm(p * .9);
  float hang = fbm((p + vec2(-.5, .3)) * vec2(.16, .34) + 3.) + .25 * fbm((p + vec2(-.5, .3)) * .9) - h;
  vec3 c = mix(farbe(150., 176., 212.), farbe(222., 232., 246.), smoothstep(.35, .85, h));
  c *= 1. + clamp(hang * 2.6, -.2, .1);
  return c + step(.985, hash(floor(p * 9.))) * .1;
}
#elif STIL == 2
vec3 wiese(vec2 p) {
  float h = fbm(p * .13 + 5.);
  float w = p.x * 1.3 + p.y * 3.4 + (rausch(p * .35) - .5) * 9. + h * 6.;
  vec3 c = mix(farbe(206., 164., 100.), farbe(238., 206., 146.), smoothstep(.3, .7, h));
  // Windrippen: helle Kante, dunkle Rückseite
  float r = fract(w / 3.4); c *= .93 + .12 * smoothstep(0., .5, r) - .1 * smoothstep(.72, 1., r);
  return c * (.97 + .06 * hash(floor(p * 14.)));
}
#elif STIL == 3
vec3 glutriss(vec2 p, float mass, float breit, out float a) {
  vec4 z = zellen(p * mass + (vec2(rausch(p * .8), rausch(p * .8 + 5.)) - .5) * .7, 1.);
  float offen = smoothstep(.42, .62, fbm(z.xy * .5 + p * .08));
  a = (1. - smoothstep(0., breit, z.z)) * offen;
  return mix(farbe(224., 60., 14.), farbe(255., 206., 96.), smoothstep(.45, 1., a));
}
vec3 wiese(vec2 p) {
  vec4 z = zellen(p * .8, 1.);
  vec3 c = mix(farbe(44., 36., 42.), farbe(70., 58., 62.), fbm(z.xy * .6)) * (.86 + .22 * smoothstep(0., .2, z.z));
  float a; vec3 g = glutriss(p, .3, .16, a);
  return mix(c, g, a);
}
#elif STIL == 4
vec3 wiese(vec2 p) {
  vec3 c = tupfer(p, farbe(52., 112., 56.), farbe(96., 156., 66.), farbe(142., 184., 82.));
  // Gänseblümchen und Mohn in Grüppchen
  vec2 q = p * 2.1, n = floor(q); vec2 h = hash2(n + 5.);
  if (hash(n + 3.) < smoothstep(.5, .72, rausch(p * .28 + 2.)) * .5) {
    float d = length(fract(q) - .3 - h * .4); vec3 b = h.x < .5 ? farbe(250., 250., 244.) : h.x < .75 ? farbe(246., 150., 190.) : farbe(250., 214., 80.);
    c = mix(c, b, 1. - smoothstep(.1, .14, d)); c = mix(c, farbe(244., 190., 60.), 1. - smoothstep(.03, .05, d));
  }
  return c;
}
#else
vec3 wiese(vec2 p) { return tupfer(p, farbe(58., 70., 40.), farbe(84., 92., 48.), farbe(112., 98., 60.)); }
#endif
vec3 bretter(vec2 p, vec3 a, vec3 b, out float fuge) {
  float reihe = floor(p.y / .52), v = p.x + hash(vec2(reihe, 2.)) * 9., nr = floor(v / 3.1);
  vec2 f = vec2(fract(v / 3.1) * 3.1, fract(p.y / .52) * .52);
  float rand = min(min(f.x, 3.1 - f.x), min(f.y, .52 - f.y));
  fuge = smoothstep(.0, .035, rand);
  float w = hash(vec2(reihe, nr));
  float maser = rausch(vec2(p.x * 1.3, p.y * 16.) + w * 50.) * .6 + rausch(vec2(p.x * 4., p.y * 40.) + w * 9.) * .4;
  vec3 c = mix(a, b, w * .7 + maser * .3) * (.88 + .16 * maser);
  float nagel = min(length(f - vec2(.14, .26)), length(f - vec2(2.96, .26)));
  return mix(c * .55, c, smoothstep(.02, .05, nagel));
}
#if STIL == 1
#define S1 farbe(122., 142., 168.)
#define S2 farbe(150., 170., 194.)
#define S3 farbe(108., 134., 160.)
#elif STIL == 2
#define S1 farbe(206., 164., 104.)
#define S2 farbe(230., 192., 130.)
#define S3 farbe(214., 156., 100.)
#elif STIL == 3
#define S1 farbe(92., 82., 92.)
#define S2 farbe(118., 106., 112.)
#define S3 farbe(104., 78., 78.)
#elif STIL == 4
#define S1 farbe(134., 142., 128.)
#define S2 farbe(164., 168., 148.)
#define S3 farbe(118., 138., 112.)
#else
#define S1 farbe(128., 121., 112.)
#define S2 farbe(150., 140., 122.)
#define S3 farbe(118., 122., 120.)
#endif
vec3 steinfarbe(float w, float t) { return mix(mix(S1, S2, w), S3, smoothstep(.4, .7, t) * .7); }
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
  float fuge = smoothstep(.02, .065, z.z + (rausch(p * 5.) - .5) * .03);
  vec3 stein = steinfarbe(z.w, fbm(p * .35));
  stein *= .94 + .1 * step(.5, rausch(p * vec2(1.6, 3.2) + z.w * 40.)) * rausch(p * 2.);
  stein *= kante(s, z, .22);
  float see = ufer(p);
#if STIL == 0
  vec3 erde = mix(farbe(92., 88., 62.), farbe(74., 84., 52.), rausch(p * 2.3));
  c = mix(c, mix(c, erde, .5), innen * .6);
  c = mix(c, mix(erde, stein, fuge), step(zerfall, .74) * innen);
#elif STIL == 1
  vec3 erde = farbe(206., 222., 240.);
  c = mix(c, mix(erde, stein, fuge), step(zerfall, .6) * innen);
  // Spiegelglatte Eisflächen mit weißen Sprüngen
  float eis = smoothstep(.56, .6, fbm(p * .24 + 21.) - (1. - innen)) + (1. - smoothstep(.9, 1.5, see + rausch(p * 1.6) * .6)); eis = clamp(eis, 0., 1.);
  vec4 sprung = zellen(p * .55 + (vec2(rausch(p), rausch(p + 4.)) - .5) * .5, 1.);
  vec3 ec = mix(farbe(118., 176., 212.), farbe(170., 216., 238.), fbm(p * .7 + p.yx * .4)); ec = mix(farbe(236., 247., 253.), ec, smoothstep(.0, .035, sprung.z));
  c = mix(c, ec, eis);
  // Schnee, der liegen geblieben ist
  float schnee = smoothstep(.5, .6, fbm(p * .5 + 40.) + smoothstep(.05, .8, m.r) * .3 + (1. - innen) * .5 - eis * .3);
  c = mix(c, wiese(p), schnee * .94);
#elif STIL == 2
  // Verlegte Sandsteinplatten im Läuferverband, halb zugeweht
  vec2 b = p + (vec2(rausch(p * .7), rausch(p * .7 + 3.)) - .5) * .12; float zeile = floor(b.y / 1.15); b.x += mod(zeile, 2.) * 1.05;
  vec2 bf = vec2(fract(b.x / 2.1) * 2.1, fract(b.y / 1.15) * 1.15); float bw = hash(vec2(floor(b.x / 2.1), zeile) + 9.);
  float bk = min(min(bf.x, 2.1 - bf.x), min(bf.y, 1.15 - bf.y));
  vec3 erde = farbe(196., 154., 96.);
  vec3 ziegel = steinfarbe(bw, fbm(p * .35)) * (.92 + .13 * rausch(p * vec2(1.3, 4.) + bw * 30.)) * (1. + (1. - smoothstep(.03, .12, bk)) * .1);
  float sandig = fbm(vec2(floor(b.x / 2.1), zeile) * .37 + 5.) * .6 + fbm(p * .4 + 8.) * .55 + smoothstep(6., 16., weit) * .22;
  c = mix(c, mix(erde, ziegel, smoothstep(.01, .05, bk)), (1. - smoothstep(.62, .7, sandig)) * innen);
  // Feuchtes Grün rund ums Wasser
  float gras = 1. - smoothstep(.5, 1.5, see + (fbm(p * 1.4) - .5) * 1.6);
  c = mix(c, tupfer(p * 1.3, farbe(82., 128., 58.), farbe(122., 164., 72.), farbe(176., 176., 90.)), gras);
#elif STIL == 3
  // Sechseckige Basaltköpfe
  vec2 h = p * .82, hr = vec2(1., 1.732), ha = mod(h, hr) - hr * .5, hb = mod(h - hr * .5, hr) - hr * .5;
  vec2 hv = dot(ha, ha) < dot(hb, hb) ? ha : hb, hn = h - hv; hv = abs(hv);
  float hk = .5 - max(dot(hv, vec2(.5, .866)), hv.x), hw = hash(hn * 3.1 + .5);
  vec3 erde = farbe(40., 32., 38.);
  vec3 kopf = steinfarbe(hw, fbm(p * .3)) * (.8 + .32 * hw) * (.93 + .12 * rausch(p * 3.)) * (1. + (1. - smoothstep(.03, .1, hk)) * .16);
  float glimmt = smoothstep(.56, .68, fbm(p * .2 + 31.)) + (1. - smoothstep(.2, 1.7, see)); glimmt = clamp(glimmt, 0., 1.);
  vec3 naht = mix(erde, mix(farbe(214., 58., 16.), farbe(255., 176., 70.), rausch(p * 1.3)), glimmt);
  c = mix(c, mix(naht, kopf, smoothstep(.012, .05, hk)), innen);
#elif STIL == 4
  vec3 erde = mix(farbe(104., 140., 74.), farbe(92., 128., 66.), rausch(p * 2.3));
  // Ein Kiesweg führt rundum, dazwischen runde Trittsteine im Gras
  c = mix(c, tupfer(p * 1.2, farbe(78., 134., 60.), farbe(112., 164., 72.), farbe(150., 186., 86.)), innen * .8);
  vec4 tr = zellen(p * .5, .55); float stein4 = step(tr.w, .5) * (1. - smoothstep(.62, .68, length(p * .5 - tr.xy) * 2. + (rausch(p * 1.6) - .5) * .22));
  vec3 trs = steinfarbe(hash(tr.xy * 9.), fbm(p * .5)) * (.9 + .16 * rausch(p * 2.6)); c = mix(c, c * .72, (1. - smoothstep(.62, .8, length(p * .5 - tr.xy) * 2.)) * step(tr.w, .5) * innen);
  c = mix(c, trs, stein4 * innen);
  float kies = 1. - smoothstep(.5, 1.1, see + (rausch(p * 2.) - .5) * .5);
  vec4 ks = zellen(p * 3.4, 1.); c = mix(c, mix(farbe(120., 126., 104.), farbe(192., 190., 166.), ks.w) * (.8 + .3 * smoothstep(0., .15, ks.z)), kies);
  // Vier Stege: flaches Wasser darunter, Bohlen darüber
  vec2 pa = abs(p); vec2 sq = vec2(0.); float steg = 9.;
  float west = max(pa.y - 2.5, abs(pa.x - 10.6) - 1.9), nord = max(pa.x - 2.7, abs(pa.y - 7.3) - 1.8);
  float nass = 1. - smoothstep(-.1, .35, min(west, nord) + (rausch(p * 1.5) - .5) * .5);
  c = mix(c, mix(farbe(58., 132., 142.), farbe(104., 178., 170.), rausch(p * 1.1)), nass);
  float bf4; vec3 holz; float auf;
  if (west < nord) { holz = bretter(p.yx, farbe(142., 98., 60.), farbe(184., 134., 84.), bf4); auf = max(pa.y - 1.95, abs(pa.x - 10.6) - 2.5); }
  else { holz = bretter(p, farbe(142., 98., 60.), farbe(184., 134., 84.), bf4); auf = max(pa.x - 2.15, abs(pa.y - 7.3) - 2.4); }
  c *= 1. - .3 * (1. - smoothstep(0., .35, auf)); c = mix(c, mix(farbe(44., 62., 58.), holz, bf4), step(auf, 0.)); 
  c = mix(c, holz * .74, step(auf, 0.) * step(-.17, auf));
#else
  float bfz; vec3 erde = farbe(70., 44., 28.);
  vec3 dielen = bretter(p, farbe(158., 108., 62.), farbe(204., 152., 94.), bfz);
  c = mix(c, mix(erde, dielen, bfz), innen);
#endif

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
    if (ring == 1.) k = mix(uMosaik[0], uMosaik[1], zu);
    if (ring == 2.) k = mix(uMosaik[2], uMosaik[3], zu);
    // Schmaler Strahl in jedem der 13 Felder
    if (ring == 2.) {
      float mitte = abs(fract(a) - .5) * feld * weit, breite = .34 * (3.3 - weit) / 1.75;
      k = mix(k, uMosaik[4], (1. - smoothstep(breite - .05, breite, mitte)) * .85);
    }
    if (ring == 3.) {
      float stern = weit * (1. + .32 * cos(w * 13.));
      k = mix(uMosaik[5], uMosaik[2], smoothstep(1.02, 1.1, stern));
      k = mix(uMosaik[0] * .7, k, smoothstep(.42, .48, weit));
    }
    k *= .93 + .12 * rausch(p * vec2(2.5, 1.3) + zu * 30.);
    float rand = smoothstep(r1 + .06, r1 - .02, weit + (rausch(p * 3.) - .5) * .12);
    vec3 grund = erde;
#if STIL == 3
    grund = mix(erde, farbe(255., 120., 40.), .5 + .5 * rausch(p * 2.));
#elif STIL == 1
    rand *= 1. - smoothstep(.56, .64, fbm(p * .6 + 44.)) * .85;
#elif STIL == 2
    rand *= 1. - smoothstep(.58, .68, fbm(p * .5 + 12.)) * .8;
#endif
    c = mix(c, mix(grund, k, f), rand);
  }

  // Moos und weicher Schatten an Mauern, dunkler Boden unter Gebüsch
  float nah = smoothstep(.02, .75, m.r);
#if STIL == 0 || STIL == 4
  c = mix(c, farbe(66., 76., 48.), nah * .55 * smoothstep(.35, .6, rausch(p * 1.4) + nah * .25));
#elif STIL == 2
  c = mix(c, wiese(p), nah * .8 * smoothstep(.3, .6, rausch(p * 1.1) + nah * .3));
#endif
  c *= 1. - (STIL == 1 ? .3 : .42) * smoothstep(.1, 1., m.r);
#if STIL == 1
  c = mix(c, farbe(150., 178., 196.), smoothstep(.1, .8, m.g) * .85);
#elif STIL == 2
  c = mix(c, farbe(134., 132., 66.), smoothstep(.1, .8, m.g) * .85);
#elif STIL == 3
  c = mix(c, farbe(66., 34., 28.), smoothstep(.1, .8, m.g) * .85);
#else
  c = mix(c, farbe(48., 60., 40.), smoothstep(.1, .8, m.g) * .85);
#endif

#if STIL == 0 || STIL == 5
  // Herbstlaub, zum Wald hin dichter. Im Festzelt sind es Papierschnipsel
  for (int i = 0; i < 3; i++) {
    vec2 q = p * (1.5 + float(i) * .45) + float(i) * 13.7, n = floor(q); vec2 h = hash2(n + 3.);
    float dichte = mix(.05, .55, smoothstep(.6, .1, m.b)) + nah * .22 + smoothstep(.55, .75, rausch(p * .3 + 4.)) * .16;
    if (hash(n + 21.) < dichte) {
      vec2 d = fract(q) - .25 - h * .5; float g = h.x * 6.28; d = mat2(cos(g), -sin(g), sin(g), cos(g)) * d;
      float blatt = length(d * vec2(1., 1.9)) - .14 * (1. - .6 * abs(d.x) / .14);
      vec3 lc = mix(farbe(190., 92., 40.), farbe(206., 150., 58.), h.y); lc = mix(lc, farbe(150., 62., 44.), step(.8, hash(n + 5.)));
#if STIL == 5
      blatt = max(abs(d.x) - .1, abs(d.y) - .05); lc = h.y < .3 ? farbe(58., 120., 196.) : h.y < .6 ? farbe(246., 240., 228.) : h.y < .8 ? farbe(232., 176., 64.) : farbe(214., 66., 60.);
#endif
      c = mix(c, lc * .85, (1. - smoothstep(0., .03, blatt)) * .8);
    }
  }
#endif
  // Außen dunkler, damit der Blick auf dem Kampfplatz bleibt
  c *= mix(STIL == 1 ? .74 : STIL == 2 ? .84 : STIL == 3 ? .8 : .66, 1., smoothstep(.0, .7, m.b));
  gl_FragColor = vec4(c, 1.);
}`;

const materialien = new Map<Kartenstil, THREE.ShaderMaterial>();
const farben = (liste: number[]) => liste.map((f) => new THREE.Color(f));

/** Malt den Boden einmal auf der Grafikkarte in eine Textur. `ziel` wird wiederverwendet, wenn die Karte wechselt. */
export function bodenMalen(renderer: THREE.WebGLRenderer, karte: KartenDaten, breite: number, ziel?: THREE.WebGLRenderTarget | null): THREE.WebGLRenderTarget {
  if (ziel?.width !== breite) {
    ziel?.dispose();
    ziel = new THREE.WebGLRenderTarget(breite, Math.round((breite * BODEN_TIEFE) / BODEN_BREITE), {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace,
      depthBuffer: false, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    });
  }
  const textur = maske(karte);
  let material = materialien.get(karte.stil);
  if (!material) {
    const { nr, mosaik } = STILE[karte.stil];
    material = new THREE.ShaderMaterial({
      defines: { STIL: nr },
      uniforms: {
        uMaske: { value: null }, uGroesse: { value: new THREE.Vector2(BODEN_BREITE, BODEN_TIEFE) }, uMosaik: { value: farben(mosaik) },
        uBecken: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uDrehung: { value: Array.from({ length: 4 }, () => new THREE.Vector2(1, 0)) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: FRAGMENT, depthTest: false, depthWrite: false,
    });
    materialien.set(karte.stil, material);
  }
  const { uMaske, uBecken, uDrehung } = material.uniforms;
  uMaske.value = textur;
  const becken = karte.hindernisse.filter((h) => h.art === 'becken');
  for (let i = 0; i < 4; i++) {
    const b = becken[i];
    const w = ((b?.grad ?? 0) * Math.PI) / 180;
    uBecken.value[i].set(b?.x ?? 0, b?.z ?? 0, b?.radiusX ?? 0, b?.radiusZ ?? 0);
    uDrehung.value[i].set(Math.cos(w), Math.sin(w));
  }
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  flaeche.frustumCulled = false;
  const szene = new THREE.Scene();
  szene.add(flaeche);
  const vorher = renderer.getRenderTarget();
  renderer.setRenderTarget(ziel);
  renderer.render(szene, new THREE.Camera());
  renderer.setRenderTarget(vorher);
  uMaske.value = null;
  textur.dispose();
  flaeche.geometry.dispose();
  return ziel;
}
