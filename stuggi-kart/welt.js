"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – die drei Orte in 3D
   weltBauen(S) baut aus einem Streckenverlauf Gelände, Fahrbahn, Curbs, Häuser,
   Bäume und die Wahrzeichen. Vereinfacht, nicht maßstabsgetreu.
   ════════════════════════════════════════════════════════════════════════════ */
const THEMEN = {
  wernau: {
    oben: "#2f8fe6", unten: "#d5f0fb", nebel: [130, 430], sonne: "#fff3d6", sonneStark: 2.7, himmelLicht: "#e4f4ff", bodenLicht: "#7da35a", lichtStark: 1.75, sonnenOrt: [-0.5, 0.75, 0.45],
    gras: ["#86c94c", "#5fae3c", "#a4d65e"], erde: "#b59a6a", asphalt: "#5d626b", curb: ["#e5322d", "#ffffff"], glut: "#ffe07a", bande: "#f3f6f8", bande2: "#2a78d2", pfosten: "#6b7480", laub: ["#4d9d3a", "#6cb845", "#3b8a45", "#8cc84b"], wasser: ["#2f93c9", "#7fd4ec"],
    schild: ["Wernau", "(Neckar)", "Kreis Esslingen"],
  },
  fellbach: {
    oben: "#5b7fc7", unten: "#ffc98c", nebel: [150, 470], sonne: "#ffcf8a", sonneStark: 3.0, himmelLicht: "#ffe2c0", bodenLicht: "#a07848", lichtStark: 1.45, sonnenOrt: [-0.75, 0.42, -0.3],
    gras: ["#b3b347", "#93a23c", "#cdbb52"], erde: "#a87c4d", asphalt: "#69606a", curb: ["#8f1737", "#ffedcf"], glut: "#ffb347", bande: "#a9713d", bande2: "#8a5527", pfosten: "#6e421d", laub: ["#d98a26", "#c4542a", "#e5b033", "#8d9a37"], wasser: ["#2f93c9", "#7fd4ec"],
    schild: ["Fellbach", "", "Rems-Murr-Kreis"],
  },
  gaertringen: {
    oben: "#0a1034", unten: "#36488f", nebel: [90, 380], sonne: "#a9c0ff", sonneStark: 1.5, himmelLicht: "#8ea2ee", bodenLicht: "#2c3a5e", lichtStark: 1.7, sonnenOrt: [0.45, 0.7, -0.35], nacht: true,
    gras: ["#3b7250", "#2f6047", "#478059"], erde: "#5a5464", asphalt: "#4a4f66", curb: ["#ff3d7f", "#f4f7ff"], glut: "#4df3ff", bande: "#aab4cc", bande2: "#8792b0", pfosten: "#6f7a98", laub: ["#2c6a4c", "#24583f", "#3a7a57", "#2e6d60"], wasser: ["#2f93c9", "#7fd4ec"],
    schild: ["Gärtringen", "", "Kreis Böblingen"],
  },
};

const rauschen = (() => { const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }; const w = (t) => t * t * (3 - 2 * t); const r = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = w(x - i), v = w(y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }; return (x, y) => r(x, y) * 0.65 + r(x * 2.3 + 7, y * 2.3 - 3) * 0.35; })();
const sanft = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function malGrund(b, h, f) { const c = document.createElement("canvas"); c.width = b; c.height = h; f(c.getContext("2d"), b, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const SCHRIFT = '"Barlow Condensed","Arial Narrow",sans-serif';

function weltBauen(S) {
  const N = THEMEN[S.id], szene = new T.Scene(), z = zufallAus(S.n * 31 + 7), n = S.n, bewegt = [], uZeit = { value: 0 }, uKart = { value: Array.from({ length: 12 }, () => new T.Vector4(0, 0, 0, 0)) };
  szene.fog = new T.Fog(N.unten, N.nebel[0], N.nebel[1]);
  szene.add(new T.HemisphereLight(N.himmelLicht, N.bodenLicht, N.lichtStark));
  const sonne = new T.DirectionalLight(N.sonne, N.sonneStark), sr = new T.Vector3(...N.sonnenOrt).normalize(); sonne.castShadow = true; sonne.shadow.mapSize.set(1024, 1024);
  Object.assign(sonne.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 190 }); sonne.shadow.bias = -0.0012; sonne.shadow.normalBias = 0.05; szene.add(sonne, sonne.target);

  // ─────────────── Himmel ───────────────
  const himmel = new T.Mesh(new T.SphereGeometry(900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: farbe(N.oben) }, b: { value: farbe(N.unten) }, s: { value: sr }, f: { value: farbe(N.nacht ? "#f3f1ff" : N.sonne) }, nacht: { value: N.nacht ? 1 : 0 } },
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `uniform vec3 a,b,s,f; uniform float nacht; varying vec3 v; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      void main(){ vec3 d = normalize(v); float t = pow(smoothstep(-.02,.62,d.y),.7); vec3 c = mix(b,a,t); float g = max(dot(d,s),0.);
      c += f*(pow(g,14.)*(nacht>.5?.12:.28)); c = mix(c, f*(nacht>.5?1.:1.35), smoothstep(nacht>.5?.9982:.9965, nacht>.5?.9986:.9975, g));
      if(nacht>.5){ vec2 q = vec2(atan(d.x,d.z)*48., d.y*62.); vec2 i = floor(q), r = fract(q)-.5; float x = h(i); vec2 o = vec2(h(i+3.)-.5,h(i+9.)-.5)*.6; c += step(.93,x)*smoothstep(.12,.02,length(r-o))*smoothstep(.04,.3,d.y)*(.5+.5*h(i+1.)); }
      gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
      }` })); himmel.renderOrder = -10; szene.add(himmel); bewegt.push((t, k) => himmel.position.copy(k.position));

  // ─────────────── Gelände ───────────────
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, S.x[i]); x1 = Math.max(x1, S.x[i]); z0 = Math.min(z0, S.z[i]); z1 = Math.max(z1, S.z[i]); }
  const RAND = 210, ZELLE = 5; x0 -= RAND; x1 += RAND; z0 -= RAND; z1 += RAND; const GX = Math.ceil((x1 - x0) / ZELLE) + 1, GZ = Math.ceil((z1 - z0) / ZELLE) + 1, H = new Float32Array(GX * GZ), D = new Float32Array(GX * GZ);
  const SEEN = S.id === "wernau" ? [[72, -52, 34, 24], [-86, -98, 27, 30], [40, -168, 46, 26], [-5, -112, 22, 17], [190, -110, 34, 48], [-196, -120, 34, 40]] : [];
  const see = (x, zz) => { let m = 9; for (const [a, b, c, d] of SEEN) m = Math.min(m, Math.hypot((x - a) / c, (zz - b) / d) + (rauschen(x * 0.05, zz * 0.05) - 0.5) * 0.25); return m; };
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const x = x0 + gx * ZELLE, zz = z0 + gz * ZELLE; let nah = 1e9, ny = 0, sw = 0, sy = 0;
    for (let i = 0; i < n; i += 4) { const q = (x - S.x[i]) ** 2 + (zz - S.z[i]) ** 2; if (q < nah) { nah = q; ny = S.y[i]; } const w = 1 / (q * Math.sqrt(q) + 60); sw += w; sy += S.y[i] * w; }
    const d = Math.sqrt(nah), g = gx + gz * GX; D[g] = d; let h = sy / sw, frei = sanft(S.w + 14, S.w + 70, d);
    if (S.id === "wernau") h = Math.min(h, 3.2) + (rauschen(x * 0.016, zz * 0.016) - 0.4) * 9 * frei + sanft(100, 330, Math.abs(zz + 40)) * 26 * frei;
    else if (S.id === "fellbach") h += (rauschen(x * 0.014, zz * 0.014) - 0.42) * 9 * frei + Math.max(0, -100 - zz) * 0.16 * frei, h += (2 + rauschen(x * 0.014, zz * 0.014) * 3 - h) * frei * sanft(10, 95, zz);
    else h = Math.min(h, 7) + (rauschen(x * 0.02, zz * 0.02) - 0.35) * 15 * frei + Math.max(0, -120 - zz) * 0.12 * frei;
    if (d < S.w + 14) h = Math.min(ny - 1.6, h);
    if (S.id === "wernau") { const f = Math.abs(zz + Math.sin(x * 0.012) * 3); h += (-4 - h) * (1 - sanft(17, 30, f)); const s = see(x, zz); if (d > S.w + 9) h += (-2.2 - h) * (1 - sanft(0.72, 1.08, s)); }
    if (S.id === "gaertringen") h += (-0.3 - h) * (1 - sanft(20, 31, Math.abs(zz)));
    H[g] = h;
  }
  const gitter = (F, x, zz) => { const a = klemme((x - x0) / ZELLE, 0, GX - 1.001), b = klemme((zz - z0) / ZELLE, 0, GZ - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = i + j * GX; return (F[k] * (1 - u) + F[k + 1] * u) * (1 - v) + (F[k + GX] * (1 - u) + F[k + GX + 1] * u) * v; };
  const hoeheBei = (x, zz) => gitter(H, x, zz), abstand = (x, zz) => gitter(D, x, zz);
  {
    const p = new Float32Array(GX * GZ * 3), c = new Float32Array(GX * GZ * 3), ix = [], g1 = N.gras.map(farbe), er = farbe(N.erde), sand = farbe("#e3cf95"), q = new T.Color();
    for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
      const g = gx + gz * GX, x = x0 + gx * ZELLE, zz = z0 + gz * ZELLE, h = H[g]; p[g * 3] = x; p[g * 3 + 1] = h; p[g * 3 + 2] = zz;
      const r = rauschen(x * 0.03, zz * 0.03), steil = Math.abs(H[Math.min(g + 1, GX * GZ - 1)] - h) + Math.abs(H[Math.min(g + GX, GX * GZ - 1)] - h);
      q.copy(g1[0]).lerp(g1[1], sanft(0.35, 0.65, r)); q.lerp(g1[2], sanft(0.55, 0.75, rauschen(x * 0.011 + 9, zz * 0.011)) * 0.8); q.lerp(er, sanft(3.4, 6.5, steil) * 0.7);
      if (S.id === "wernau" && h < 1.5) q.copy(sand).lerp(er, sanft(0.4, -2, h)); if (gx < GX - 1 && gz < GZ - 1) ix.push(g, g + GX, g + 1, g + 1, g + GX, g + GX + 1);
      const s = 0.93 + z() * 0.14; c[g * 3] = q.r * s; c[g * 3 + 1] = q.g * s; c[g * 3 + 2] = q.b * s;
    }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(p, 3)); geo.setAttribute("color", new T.BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; szene.add(m);
  }
  if (S.id === "wernau") {
    const w = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.ShaderMaterial({ fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { t: uZeit, a: { value: farbe(N.wasser[0]) }, b: { value: farbe(N.wasser[1]) } }),
      vertexShader: "varying vec2 p;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix*vec4(position,1.); p = w.xz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}",
      fragmentShader: `uniform float t; uniform vec3 a,b; varying vec2 p;\n#include <fog_pars_fragment>\nfloat w(vec2 q){ return sin(q.x+sin(q.y*1.3+t*.7))*sin(q.y*.9-t*.5+sin(q.x*.7)); }
        void main(){ float h = w(p*.32+vec2(t*.5,0.))+.55*w(p*.71-vec2(t*.4,t*.2)); vec3 c = mix(a,b,smoothstep(-1.,1.3,h)*.55); c = mix(c, vec3(1.), smoothstep(.98,1.06,h)*.75); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` }));
    w.position.set((x0 + x1) / 2, 0.35, (z0 + z1) / 2); szene.add(w);
  }

  // ─────────────── Bänder entlang der Strecke ───────────────
  const glattB = (() => { const f = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let o = -4; o <= 4; o++) s += S.bruecke[(i + o + n) % n]; f[i] = s / 9; } return f; })();
  /* quer(i): Liste aus [d, höhe, farbe] von links nach rechts; von..bis in Proben */
  function band(quer, opt) {
    const o = Object.assign({ von: 0, bis: n, schritt: 1 }, opt), p = [], c = [], uv = [], ix = []; let sp = 0, reihe = 0;
    for (let j = o.von; j <= o.bis; j += o.schritt) { const i = ((j % n) + n) % n, q = quer(i, j); sp = q.length; for (const [d, h, f, u] of q) { p.push(S.x[i] + S.nx[i] * d, S.y[i] + h, S.z[i] + S.nz[i] * d); if (f) c.push(f.r, f.g, f.b); uv.push(u === undefined ? d : u, j * S.ds); } if (reihe++) for (let a = 0; a < sp - 1; a++) { const k = (reihe - 2) * sp + a; ix.push(k, k + 1, k + sp, k + 1, k + sp + 1, k + sp); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); if (c.length) g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const W = S.w, asphalt = malGrund(512, 512, (g, b, h) => {
    g.fillStyle = N.asphalt; g.fillRect(0, 0, b, h); const zz = zufallAus(3);
    for (let i = 0; i < 9000; i++) { const v = zz(); g.fillStyle = v < 0.5 ? "rgba(0,0,0,.10)" : "rgba(255,255,255,.08)"; g.fillRect(zz() * b, zz() * h, 2 + zz() * 2, 2 + zz() * 2); }
    const m = (d) => (d + W) / (2 * W) * b, gr = g.createLinearGradient(0, 0, b, 0); gr.addColorStop(0.12, "rgba(0,0,0,0)"); gr.addColorStop(0.3, "rgba(0,0,0,.16)"); gr.addColorStop(0.5, "rgba(0,0,0,.03)"); gr.addColorStop(0.7, "rgba(0,0,0,.16)"); gr.addColorStop(0.88, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, b, h);
    g.fillStyle = N.nacht ? "#eef2ff" : "#f6f4ec"; g.fillRect(m(-W + 0.45), 0, 9, h); g.fillRect(m(W - 0.45) - 9, 0, 9, h); g.fillRect(b / 2 - 4, h * 0.1, 8, h * 0.4);
  }); asphalt.wrapT = T.RepeatWrapping; asphalt.repeat.set(1, 1 / 13);
  const strasse = new T.Mesh(band(() => [[-W, 0, null, 0], [0, 0, null, 0.5], [W, 0, null, 1]]), new T.MeshLambertMaterial({ map: asphalt })); strasse.receiveShadow = true; szene.add(strasse);
  { // Seitenstreifen: auf Land Wiese, auf Brücken Beton
    const ga = farbe(N.gras[0]), gb = farbe(N.gras[1]), be = farbe(N.nacht ? "#7f88a6" : "#c9c6bd"), dr = farbe(N.nacht ? "#4c5470" : "#8f8c86"), er = farbe(N.erde), l = (a, b, t) => a + (b - a) * t, q = new T.Color();
    for (const s of [-1, 1]) { const g = band((i) => { const b = glattB[i], r = rauschen(S.x[i] * 0.09, S.z[i] * 0.09), f = q.clone().copy(ga).lerp(gb, r).lerp(be, b), e = er.clone().lerp(be, b), z4 = f.clone().lerp(dr, b); const R = [[W, -0.015, e], [l(W + 1.5, W + 0.5, b), l(-0.03, 0.02, b), e], [l(W + 1.6, W + 0.7, b), l(-0.03, 0.02, b), f], [l(W + 6.6, W + 0.9, b), l(-0.12, -0.5, b), f], [l(W + 13, W + 0.8, b), l(-3.4, -1.7, b), z4], [l(W + 13.1, 0, b), l(-3.5, -1.9, b), z4]].map(([d, h, c]) => [d * s, h, c]); return s < 0 ? R.reverse() : R; }); const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; szene.add(m); }
  }
  { // Bande: durchgehendes Band mit Pfosten, auf der Brücke wird sie zum Geländer
    const a = farbe(N.bande), b = farbe(N.bande2);
    for (const s of [-1, 1]) for (const [u, o, f] of [[0.42, 0.68, a], [0.76, 1.0, b]]) szene.add(new T.Mesh(band((i) => { const d = (S.grenze[i] + 0.35) * s; return [[d, u, f], [d, o, f]]; }, { schritt: 2 }), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    const orte = []; for (let i = 0; i < n; i += 5) for (const s of [-1, 1]) orte.push([i, (S.grenze[i] + 0.45) * s]);
    verteilen(teil(quader(0.16, 1.15, 0.16), N.pfosten, [0, 0.5, 0]), orte.map(([i, d]) => ortAn(i, d, 0)), { schatten: false });
  }

  function ortAn(i, d, h, dreh, gr) { i = ((Math.round(i) % n) + n) % n; return { x: S.x[i] + S.nx[i] * d, y: S.y[i] + (h || 0), z: S.z[i] + S.nz[i] * d, r: Math.atan2(S.tx[i], S.tz[i]) + (dreh || 0), s: gr || 1 }; }
  function verteilen(geo, orte, opt) {
    opt = opt || {}; if (!orte.length) return null; const m = new T.InstancedMesh(geo, opt.stoff || new T.MeshLambertMaterial({ vertexColors: true, flatShading: !!opt.kantig }), orte.length), M = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), hoch = new T.Vector3(0, 1, 0);
    orte.forEach((o, i) => { q.setFromAxisAngle(hoch, o.r || 0); const g = o.s || 1; m.setMatrixAt(i, M.compose(p.set(o.x, o.y, o.z), q, Array.isArray(g) ? s.set(...g) : s.setScalar(g))); if (o.f) m.setColorAt(i, o.f); });
    m.castShadow = opt.schatten !== false; m.receiveShadow = false; m.computeBoundingSphere(); szene.add(m); return m;
  }
  /* zufällige Plätze: r = [kleinster, größter] Abstand zur Mittellinie */
  function streuen(anzahl, r, ok, mach) { const l = []; let v = anzahl * 14; while (l.length < anzahl && v-- > 0) { const i = Math.floor(z() * n), d = (z() < 0.5 ? -1 : 1) * (r[0] + (r[1] - r[0]) * Math.pow(z(), 1.4)), x = S.x[i] + S.nx[i] * d, zz = S.z[i] + S.nz[i] * d; if (abstand(x, zz) < r[0] - 0.5) continue; const h = hoeheBei(x, zz); if (ok && !ok(x, zz, h)) continue; l.push(Object.assign({ x, y: h - 0.15, z: zz, r: z() * 6.3, s: 1 }, mach && mach(x, zz, h))); } return l; }
  const toene = (l) => { const f = l.map(farbe); return () => f[Math.floor(z() * f.length)]; };
  const trocken = S.id === "wernau" ? (x, zz, h) => h > 1.6 && Math.abs(zz) > 27 : S.id === "gaertringen" ? (x, zz) => Math.abs(zz) > 30 : () => true;

  // ─────────────── Curbs: jeder Block einzeln ───────────────
  /* Die Blöcke sinken wie Klaviertasten ein, wenn ein Kart darüberfährt, und leuchten
     auf. Dazu läuft alle paar Sekunden eine Welle in Fahrtrichtung durch. */
  {
    const qg = quader(1.4, 0.34, 1.95); { const q = qg.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setX(i, q.getX(i) * 0.74); q.setZ(i, q.getZ(i) * 0.93); } qg.computeVertexNormals(); }
    const geo = teil(qg, "#ffffff"), orte = [], fa = N.curb.map(farbe), lauf = []; let nr = 0;
    for (let i = 0; i < n; i += 2) if (S.curb[i]) { nr++; for (const s of [-1, 1]) { const k = S.k[i] * s; orte.push(Object.assign(ortAn(i, (W + 0.62) * s, -0.03), { f: fa[nr % 2], s: [1, 1, S.ds * 2 * (1 - S.k[i] * s * (W + 0.62)) / 1.99] })); lauf.push(i); } }
    geo.setAttribute("aLauf", new T.InstancedBufferAttribute(new Float32Array(lauf), 1));
    const st = new T.MeshLambertMaterial({ vertexColors: true }); st.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uZeit, uKart, uGlut: { value: farbe(N.glut) } });
      s.vertexShader = "attribute float aLauf; uniform float uZeit; uniform vec4 uKart[12]; varying float vGlut;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 mitte = instanceMatrix[3].xyz; float druck = 0.; for (int i = 0; i < 12; i++) { float a = distance(mitte.xz, uKart[i].xz); druck = max(druck, uKart[i].w * (1. - smoothstep(.7, 3.4, a))); }
        float welle = pow(max(0., sin(aLauf * .055 - uZeit * 3.2)), 10.); transformed.y += welle * .13 - druck * .2; vGlut = max(druck, welle * ${N.nacht ? ".75" : ".4"});`);
      s.fragmentShader = "uniform vec3 uGlut; varying float vGlut;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += uGlut * vGlut * .75 + diffuseColor.rgb * ${N.nacht ? ".55" : ".08"};`);
    };
    const m = verteilen(geo, orte, { stoff: st, schatten: false }); m.receiveShadow = true;
  }

  // ─────────────── Turbofelder, Rampen, Start ───────────────
  const pfeile = malGrund(256, 256, (g, b, h) => { g.fillStyle = "#1c2540"; g.fillRect(0, 0, b, h); g.lineJoin = "miter"; for (const [y, f] of [[0, "#ffd21f"], [128, "#ff8a1f"]]) { g.fillStyle = f; for (const o of [0, 256]) { g.beginPath(); g.moveTo(20, y + 20 + o - 0); g.lineTo(128, y + 90 + o); g.lineTo(236, y + 20 + o); g.lineTo(236, y - 38 + o); g.lineTo(128, y + 32 + o); g.lineTo(20, y - 38 + o); g.fill(); } } });
  pfeile.wrapT = T.RepeatWrapping; pfeile.repeat.set(1, 1 / 4);
  for (const t of S.turbo) { const a = Math.round(t.s / S.ds), m = new T.Mesh(band(() => [[t.d - t.breite / 2, 0.05, null, 0], [t.d + t.breite / 2, 0.05, null, 1]], { von: a, bis: a + Math.round(t.laenge / S.ds) }), new T.MeshBasicMaterial({ map: pfeile, polygonOffset: true, polygonOffsetFactor: -2 })); szene.add(m); }
  bewegt.push((t) => { pfeile.offset.y = -t * 1.9 % 1; });
  const streifen = malGrund(256, 128, (g, b, h) => { g.fillStyle = "#ffcf1f"; g.fillRect(0, 0, b, h); g.fillStyle = "#1d1b21"; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + 32, h); g.lineTo(i * 64 + 64 + 32, 0); g.lineTo(i * 64 + 64, 0); g.fill(); } });
  for (const r of S.rampen) { const a = Math.round(r.s / S.ds), l = Math.round(r.laenge / S.ds), b = r.breite / 2, hh = (j) => r.hoehe * klemme((j - a) / l, 0, 1) + 0.03; const o = { von: a, bis: a + l };
    const deck = new T.Mesh(band((i, j) => [[-b, hh(j), null, 0], [b, hh(j), null, 1]], o), new T.MeshLambertMaterial({ map: malGrund(256, 256, (g) => { g.fillStyle = "#c47a35"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(60,30,10,.35)"; for (let i = 0; i < 8; i++) g.fillRect(0, i * 32, 256, 3); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(70, 70); g.lineTo(128, 190); g.lineTo(186, 70); g.lineTo(128, 105); g.fill(); }) })); deck.material.map.wrapT = T.RepeatWrapping; deck.material.map.repeat.set(1, 1 / 7.6); deck.material.map.offset.y = -r.s / 7.6 % 1; deck.receiveShadow = true; szene.add(deck);
    const e = ortAn(a + l, 0, 0), wand = new T.Mesh(new T.PlaneGeometry(b * 2, r.hoehe), new T.MeshLambertMaterial({ map: streifen, side: T.DoubleSide })); wand.position.set(e.x, e.y + r.hoehe / 2, e.z); wand.rotation.y = e.r; szene.add(wand);
    for (const s of [-1, 1]) szene.add(new T.Mesh(band((i, j) => [[b * s, 0, farbe("#8a4f1f")], [b * s, hh(j), farbe("#a9652c")]], o), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))); }
  const ampel = [];
  { // Ziellinie und Startbogen
    const karo = malGrund(256, 64, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? "#15141a" : "#fff"; g.fillRect(x * 16, y * 16, 16, 16); } });
    const zl = new T.Mesh(band((i, j) => [[-W, 0.04, null, 0], [W, 0.04, null, 1]], { von: 0, bis: 3 }), new T.MeshLambertMaterial({ map: karo, polygonOffset: true, polygonOffsetFactor: -2 })); karo.wrapT = T.RepeatWrapping; karo.repeat.set(1, 1 / (3 * S.ds)); szene.add(zl);
    const o = ortAn(4, 0, 0), bo = new T.Group(); bo.position.set(o.x, o.y, o.z); bo.rotation.y = o.r; const br = W + 2.6;
    const t = [teil(rund(br * 2 + 1.6, 2.5, 0.7, 0.18), "#ffcc00", [0, 8.1, 0])]; for (const s of [-1, 1]) { t.push(teil(rund(1.1, 9.4, 1.1, 0.12), "#1d1b21", [s * br, 4.6, 0]), teil(rund(1.7, 0.7, 1.7, 0.1), "#ffcc00", [s * br, 0.3, 0])); } bo.add(figur(fuegen(t)));
    const tafel = malGrund(1024, 176, (g, b, h) => { g.fillStyle = "#ffcc00"; g.fillRect(0, 0, b, h); g.fillStyle = "#15141a"; g.font = `800 150px ${SCHRIFT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("STUGGI KART", b / 2, h / 2 + 8); });
    for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(br * 1.66, 2.05), new T.MeshBasicMaterial({ map: tafel, fog: true })); m.position.set(0, 8.1, 0.37 * s); if (s < 0) m.rotation.y = Math.PI; bo.add(m); }
    bo.add(figur(teil(rund(4.6, 1.5, 0.6, 0.2), "#1d1b21", [0, 5.9, 0]))); for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.CircleGeometry(0.52, 20), new T.MeshBasicMaterial({ color: "#3a363f" })); m.position.set(1.4 - i * 1.4, 5.9, -0.33); m.rotation.y = Math.PI; bo.add(m); ampel.push(m); }
    szene.add(bo);
  }
  // Kurventafeln außen an engen Kurven
  { const orte = []; let letzte = -99; for (let i = 0; i < n; i++) { const k = S.k[i]; if (Math.abs(k) > 1 / 33 && !S.bruecke[i] && i - letzte > 7) { letzte = i; orte.push([i, k]); } }
    for (const r of [1, -1]) { const b = malGrund(256, 128, (g) => { g.fillStyle = "#e2251f"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#fff"; for (const x of [18, 138]) { g.beginPath(); const X = (v) => (r > 0 ? v : 256 - v); g.moveTo(X(x), 12); g.lineTo(X(x + 44), 12); g.lineTo(X(x + 96), 64); g.lineTo(X(x + 44), 116); g.lineTo(X(x), 116); g.lineTo(X(x + 52), 64); g.fill(); } });
      const l = orte.filter(([, k]) => Math.sign(k) === r).map(([i, k]) => ortAn(i, -Math.sign(k) * (S.grenze[i] + 1.1), 1.35, Math.PI)); const g = new T.PlaneGeometry(3.4, 1.5); verteilen(g, l, { stoff: new (N.nacht ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ map: b, side: T.DoubleSide }), schatten: false }); } }

  // ─────────────── Pflanzen ───────────────
  const laub = toene(N.laub), baum = fuegen(teil(rohr(0.28, 0.42, 2.6, 6), "#6b4a30", [0, 1.2, 0]), teil(new T.IcosahedronGeometry(1.75, 1), "#ffffff", [0, 3.7, 0]), teil(new T.IcosahedronGeometry(1.35, 0), "#e6e6e6", [1.05, 3.1, 0.5]), teil(new T.IcosahedronGeometry(1.3, 0), "#dcdcdc", [-0.95, 3.0, -0.6]), teil(new T.IcosahedronGeometry(1.15, 0), "#ffffff", [0.1, 5.0, 0.1]));
  const tanne = fuegen(teil(rohr(0.22, 0.34, 1.6, 6), "#5b3f2b", [0, 0.7, 0]), teil(new T.ConeGeometry(2.0, 3.0, 8), "#dcdcdc", [0, 2.6, 0]), teil(new T.ConeGeometry(1.55, 2.6, 8), "#eeeeee", [0, 4.3, 0]), teil(new T.ConeGeometry(1.05, 2.3, 8), "#ffffff", [0, 5.9, 0]));
  const wald = S.id === "gaertringen", mach = (a, b) => () => ({ s: a + z() * b, f: laub() }), nichtWein = S.id === "fellbach" ? (x, zz) => zz > 55 || zz < -140 || abstand(x, zz) > 62 : trocken;
  verteilen(baum, streuen(wald ? 170 : S.id === "wernau" ? 260 : 150, [S.w + 9, 120], nichtWein, mach(0.75, 0.75)), { kantig: true });
  verteilen(tanne, streuen(wald ? 420 : 60, [S.w + 9, wald ? 90 : 150], wald ? (x, zz) => zz < -34 || (Math.abs(zz) > 30 && z() < 0.12) : nichtWein, mach(0.8, 0.9)), { kantig: true });
  { // Grasbüschel und Blumen: billig, geben aber viel Tempogefühl
    const g = fuegen(...[0, 1, 2].map((i) => teil(new T.ConeGeometry(0.11, 0.62, 3, 1, true), "#ffffff", [Math.sin(i * 2.1) * 0.16, 0.24, Math.cos(i * 2.1) * 0.16], [Math.cos(i * 2.1) * 0.35, 0, -Math.sin(i * 2.1) * 0.35]))), l = [], t = toene(N.gras), bl = toene(S.id === "wernau" ? ["#ffffff", "#ffe14d", "#ff7ca8"] : S.id === "fellbach" ? ["#ffb02e", "#e8542b", "#fff0c2"] : ["#8fb6ff", "#d3c1ff"]);
    for (let i = 0; i < 1500; i++) { const j = Math.floor(z() * n); if (S.bruecke[j] || glattB[j] > 0) continue; const d = (z() < 0.5 ? -1 : 1) * (W + 1.9 + z() * 4.4); l.push(Object.assign(ortAn(j, d, -0.1, z() * 6), { s: 0.7 + z() * 0.9, f: z() < 0.16 ? bl() : t() })); } verteilen(g, l, { schatten: false }); }

  // ─────────────── Häuser ───────────────
  const fensterStoff = new T.MeshBasicMaterial({ color: N.nacht ? "#ffd77a" : "#4d6e8c" });
  function haus(b, h, t, dach, wand, fach) {
    const k = [teil(quader(b, h, t), wand, [0, h / 2 - 1, 0], null, [1, 1 + 2 / h, 1])], d = new T.Shape(), dh = t * 0.62; d.moveTo(-t / 2, 0); d.lineTo(0, dh); d.lineTo(t / 2, 0); const g = new T.ExtrudeGeometry(d, { depth: b, bevelEnabled: false }); g.rotateY(Math.PI / 2); k.push(teil(g, wand, [-b / 2, h, 0]));
    const w = Math.atan2(dh, t / 2), l = Math.hypot(dh, t / 2) + 0.7; for (const s of [1, -1]) k.push(teil(quader(b + 0.8, 0.28, l), dach, [0, h + dh / 2 - 0.05, s * t / 4 + s * 0.12], [s * w, 0, 0])); k.push(teil(quader(0.7, 1.7, 0.7), "#8c4a3a", [b * 0.28, h + dh * 0.85, 0.6]));
    if (fach) { const f = "#5b3520", q = 0.22; for (const s of [1, -1]) { for (const y of [0.1, h / 2, h - 0.1]) k.push(teil(quader(b + 0.1, q, 0.1), f, [0, y, s * t / 2])); for (let x = -b / 2; x <= b / 2 + 0.01; x += b / 4) k.push(teil(quader(q, h, 0.1), f, [x, h / 2, s * t / 2])); for (const x of [-b * 0.375, b * 0.375]) k.push(teil(quader(q, h * 0.62, 0.1), f, [x, h * 0.75, s * t / 2], [0, 0, x > 0 ? 0.6 : -0.6])); for (const y of [0.1, h / 2, h]) k.push(teil(quader(0.1, q, t + 0.1), f, [s * b / 2, y, 0])); for (let q2 = -t / 2; q2 <= t / 2 + 0.01; q2 += t / 3) k.push(teil(quader(0.1, h, q), f, [s * b / 2, h / 2, q2])); } }
    const fe = []; for (const s of [1, -1]) for (const y of [h * 0.28, h * 0.74]) for (const x of [-b * 0.25, 0, b * 0.25]) fe.push(teil(quader(b * 0.13, h * 0.24, 0.14), "#ffffff", [x + (fach ? b * 0.125 : 0) * 0, y, s * t / 2])); for (const s of [1, -1]) for (const y of [h * 0.28, h * 0.74]) fe.push(teil(quader(0.14, h * 0.24, t * 0.16), "#ffffff", [s * b / 2, y, 0]));
    return { rumpf: fuegen(k), fenster: fuegen(fe) };
  }
  const HT = N.nacht ? ["#c9c3da", "#b7b9d6", "#d3c6c6"] : ["#fff3dc", "#f7dfc0", "#eef0ea", "#ffe3b3"], hf = toene(HT), arten = [haus(9, 6, 7.5, "#c2482c", "#ffffff", true), haus(8, 5.2, 7, "#a83a2a", "#ffffff", false), haus(11, 7.2, 8, "#7c3b2e", "#ffffff", true)];
  function dorf(anzahl, ok, r) { const l = []; let v = 5000; while (l.length < anzahl && v-- > 0) { const i = Math.floor(z() * n), s = z() < 0.5 ? -1 : 1, d = r[0] + Math.floor(z() * 3) * 15 + z() * 3, x = S.x[i] + S.nx[i] * s * d, zz = S.z[i] + S.nz[i] * s * d; if (abstand(x, zz) < r[0] - 1 || !trocken(x, zz, hoeheBei(x, zz)) || !ok(x, zz) || l.some((q) => Math.hypot(q.x - x, q.z - zz) < 13)) continue; l.push({ x, y: hoeheBei(x, zz) + 0.4, z: zz, r: Math.atan2(S.tx[i], S.tz[i]) + Math.PI / 2 * 1, s: 0.9 + z() * 0.3, f: hf(), a: Math.floor(z() * 3) }); } arten.forEach((h, a) => { const t = l.filter((q) => q.a === a); verteilen(h.rumpf, t); verteilen(h.fenster, t.map((q) => ({ ...q, f: null })), { stoff: fensterStoff, schatten: false }); }); return l; }
  function kirche(x, zz, r, doppelt) { const t = [teil(quader(9, 10, 18), HT[0], [0, 4, 0])], tuerme = doppelt ? [-4, 4] : [0]; const d = new T.Shape(); d.moveTo(-5, 0); d.lineTo(0, 6); d.lineTo(5, 0); t.push(teil(new T.ExtrudeGeometry(d, { depth: 18.6, bevelEnabled: false }), "#a5432f", [0, 9, -9.3])); for (const q of tuerme) t.push(teil(quader(5, 22, 5), HT[0], [q, 10, 11]), teil(new T.ConeGeometry(3.9, 13, 4), N.nacht ? "#42506e" : "#4f7f78", [q, 27.4, 11], [0, Math.PI / 4, 0]), teil(quader(0.25, 2.4, 0.25), "#e8b93a", [q, 34.6, 11]), teil(quader(1.2, 0.25, 0.25), "#e8b93a", [q, 34.9, 11]), teil(rohr(1.2, 1.2, 0.2, 14), "#fffdf2", [q, 17.6, 13.55], [Math.PI / 2, 0, 0])); const g = new T.Mesh(fuegen(t), new T.MeshLambertMaterial({ vertexColors: true })); g.position.set(x, hoeheBei(x, zz) - 0.2, zz); g.rotation.y = r; g.castShadow = true; szene.add(g); }

  // ─────────────── Schilder ───────────────
  function ortsschild(i, d, ende) { const t = malGrund(512, 330, (g, b, h) => { g.fillStyle = "#15141a"; g.fillRect(0, 0, b, h); g.fillStyle = "#ffcc00"; g.beginPath(); g.roundRect(9, 9, b - 18, h - 18, 22); g.fill(); g.fillStyle = "#15141a"; g.textAlign = "center"; g.textBaseline = "middle"; const [a, m, u] = N.schild; let gr = 128; g.font = `700 ${gr}px ${SCHRIFT}`; while (g.measureText(a).width > b - 60) g.font = `700 ${gr -= 4}px ${SCHRIFT}`; g.fillText(a, b / 2, m ? 96 : 118); if (m) { g.font = `600 58px ${SCHRIFT}`; g.fillText(m, b / 2, 184); } g.font = `600 44px ${SCHRIFT}`; g.fillText(u, b / 2, m ? 258 : 244); if (ende) { g.strokeStyle = "#d71f1f"; g.lineWidth = 20; g.beginPath(); g.moveTo(24, h - 26); g.lineTo(b - 24, 26); g.stroke(); } });
    const o = ortAn(i, d, 0), g = new T.Group(); g.position.set(o.x, o.y - 0.2, o.z); g.rotation.y = o.r + Math.PI - Math.sign(d) * -0.15; const m = new T.Mesh(new T.PlaneGeometry(4.4, 2.84), new T.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: N.nacht ? 0.75 : 0.12 })); m.position.y = 3.2; const r = new T.Mesh(fuegen(teil(quader(4.4, 2.84, 0.1), "#8b8f99", [0, 3.2, -0.07]), teil(rohr(0.09, 0.09, 4.6, 8), "#8b8f99", [-1.7, 1.4, -0.14]), teil(rohr(0.09, 0.09, 4.6, 8), "#8b8f99", [1.7, 1.4, -0.14])), new T.MeshLambertMaterial({ vertexColors: true })); r.castShadow = true; g.add(m, r); szene.add(g); return g; }
  function tafel(i, d, zeilen, f, b, hoch) { const t = malGrund(768, 384, (g, B, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, B, h); g.fillStyle = f; g.beginPath(); g.roundRect(10, 10, B - 20, h - 20, 26); g.fill(); g.fillStyle = "#fff"; g.textBaseline = "middle"; zeilen.forEach((q, j) => { g.font = `700 ${q[1]}px ${SCHRIFT}`; g.fillText(q[0], 52, q[2]); }); }); const o = ortAn(i, d, 0), g = new T.Group(); g.position.set(o.x, o.y, o.z); g.rotation.y = o.r + Math.PI; const m = new T.Mesh(new T.PlaneGeometry(b, b / 2), new T.MeshLambertMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: N.nacht ? 0.8 : 0.1 })); m.position.y = hoch; const r = new T.Mesh(fuegen(teil(quader(b, b / 2, 0.12), "#8b8f99", [0, hoch, -0.08]), teil(rohr(0.13, 0.13, hoch + b / 4 + 1.5, 8), "#8b8f99", [-b * 0.32, (hoch + b / 4) / 2 - 0.8, -0.2]), teil(rohr(0.13, 0.13, hoch + b / 4 + 1.5, 8), "#8b8f99", [b * 0.32, (hoch + b / 4) / 2 - 0.8, -0.2])), new T.MeshLambertMaterial({ vertexColors: true })); g.add(m, r); szene.add(g); }
  ortsschild(S.n - 34, S.w + 7.6, false);

  // ─────────────── Publikum ───────────────
  { const g = fuegen(teil(new T.CylinderGeometry(0.24, 0.34, 1.25, 6), "#ffffff", [0, 0.7, 0]), teil(new T.CylinderGeometry(0.08, 0.08, 0.6, 4), "#ffffff", [0.38, 1.35, 0], [0, 0, -0.5]), teil(new T.CylinderGeometry(0.08, 0.08, 0.6, 4), "#ffffff", [-0.38, 1.35, 0], [0, 0, 0.5])), kg = fuegen(teil(new T.IcosahedronGeometry(0.28, 1), "#e8b48f", [0, 1.62, 0]), teil(new T.SphereGeometry(0.31, 7, 3, 0, 6.3, 0, 1.4), "#4a3222", [0, 1.66, -0.03]), teil(new T.IcosahedronGeometry(0.1, 0), "#e8b48f", [0.53, 1.66, 0]), teil(new T.IcosahedronGeometry(0.1, 0), "#e8b48f", [-0.53, 1.66, 0])), l = [], t = toene(["#e5322d", "#1f6fe0", "#ffd23f", "#17a05d", "#ffffff", "#8b3fd1", "#ff7ca8"]);
    const reihe = (a, b, s) => { for (let i = a; i < b; i += 1.1) { const j = ((Math.round(i) % n) + n) % n; if (S.bruecke[j] || glattB[j] > 0 || z() < 0.18) continue; for (const r of [0, 1.3]) if (z() < 0.75) l.push(Object.assign(ortAn(j, s * (S.grenze[j] + 1.5 + r), -0.25 - r * 0.25, -s * Math.PI / 2), { f: t(), s: 0.95 + z() * 0.25 })); } };
    reihe(-30, 46, -1); reihe(-24, 40, 1); for (const r of S.rampen) reihe(r.s + 6, r.s + 26, z() < 0.5 ? 1 : -1);
    const st = new T.MeshLambertMaterial({ vertexColors: true }); st.onBeforeCompile = (s) => { s.uniforms.uZeit = uZeit; s.vertexShader = "uniform float uZeit;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n float ph = instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3; transformed.y += abs(sin(uZeit*5.+ph))*.42; transformed.x += sin(uZeit*5.+ph)*.05*transformed.y;"); }; verteilen(g, l, { stoff: st }); verteilen(kg, l.map((q) => ({ ...q, f: null })), { stoff: st, schatten: false }); }

  // ─────────────── Ort für Ort ───────────────
  const fahrend = (geo, x, y, zz, r, tempo, weit, opt) => { const m = figur(geo, Object.assign({ linie: false, stoff: new T.MeshLambertMaterial({ vertexColors: true }) }, opt)); m.position.set(x, y, zz); m.rotation.y = r; szene.add(m); bewegt.push((t) => { m.position.x = ((x + t * tempo + weit) % (2 * weit) + 2 * weit) % (2 * weit) - weit; }); return m; };
  const bahn = (haupt, streif, wagen) => { const t = []; for (let i = 0; i < wagen; i++) { const x = (i - (wagen - 1) / 2) * 17; t.push(teil(rund(16.4, 3.4, 3, 0.4), haupt, [x, 2.5, 0]), teil(quader(16, 1.1, 3.06), "#26303c", [x, 3.0, 0]), teil(quader(16.42, 0.4, 3.08), streif, [x, 1.55, 0]), teil(quader(13, 0.7, 2.3), "#33313a", [x, 0.6, 0])); for (const q of [-5, 0, 5]) t.push(teil(quader(1.5, 2.5, 3.1), streif, [x + q, 2.35, 0])); } return fuegen(t); };
  const gleis = (zz, y) => { const t = [teil(quader(760, 0.5, 5), N.erde, [0, y - 0.25, zz]), teil(quader(760, 0.18, 0.14), "#7d7f87", [0, y + 0.08, zz - 0.75]), teil(quader(760, 0.18, 0.14), "#7d7f87", [0, y + 0.08, zz + 0.75])]; szene.add(new T.Mesh(fuegen(t), new T.MeshLambertMaterial({ vertexColors: true }))); };

  if (S.id === "wernau") {
    dorf(34, (x, zz) => zz > 40 && zz < 178 && Math.abs(zz - 124) > 10, [S.w + 15, 0]); kirche(20, 104, 0.4);
    gleis(124, 3.4); fahrend(bahn("#d8232a", "#f3f3f3", 3), 0, 3.4, 124, 0, 24, 330);
    fahrend(fuegen(teil(rund(44, 2.6, 8.4, 0.9), "#2b3f63", [0, 0.6, 0]), teil(quader(34, 1.2, 6.6), "#b5532d", [-2, 2.1, 0]), teil(quader(36, 0.4, 7.6), "#e9e4d8", [-2, 1.9, 0]), teil(quader(6, 3.6, 5.6), "#f4f1e8", [17.5, 3.4, 0]), teil(quader(6.1, 1.1, 5.7), "#29465e", [17.5, 4.2, 0]), teil(quader(7, 0.3, 6.4), "#c4202a", [17.5, 5.3, 0]), teil(rohr(0.08, 0.08, 4, 5), "#777", [20.4, 6.6, 0]), teil(quader(1.8, 1.1, 0.06), "#1d1b21", [21.3, 8, 0]), teil(quader(1.8, 0.36, 0.08), "#ffcc00", [21.3, 7.66, 0]), teil(quader(1.8, 0.36, 0.08), "#d8232a", [21.3, 8, 0])), 60, 0.2, 0, Math.PI, -4, 300);
    const segel = fuegen(teil(new T.CapsuleGeometry(0.7, 2.6, 3, 8), "#ffffff", [0, 0.4, 0], [Math.PI / 2, 0, 0], [1, 1, 0.7]), teil(rohr(0.06, 0.06, 6, 5), "#8a6a48", [0, 3.4, 0.2]), (() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0, 5); s.lineTo(2.4, 0); const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); return teil(g, "#ffffff", [0, 1.1, 0.1], [0, Math.PI / 2, 0]); })());
    SEEN.slice(0, 5).forEach(([a, b, c, d], j) => { const m = new T.Mesh(segel, new T.MeshLambertMaterial({ color: ["#ffffff", "#ffd8a8", "#ffb3b3", "#c7e6ff", "#fff1a8"][j], vertexColors: true, side: T.DoubleSide })); szene.add(m); bewegt.push((t) => { const w = t * 0.14 + j * 2; m.position.set(a + Math.cos(w) * c * 0.38, 0.35 + Math.sin(t * 1.4 + j) * 0.08, b + Math.sin(w) * d * 0.38); m.rotation.set(Math.sin(t + j) * 0.06, -w, 0.1); }); });
    const schilf = fuegen(...[0, 1, 2, 3].map((i) => teil(rohr(0.03, 0.05, 1.8, 4), "#8fae4a", [Math.sin(i * 1.7) * 0.3, 0.7, Math.cos(i * 1.7) * 0.3], [0.1 * Math.sin(i), 0, 0.1 * Math.cos(i)])), teil(rohr(0.08, 0.08, 0.4, 5), "#7a4a24", [0.3, 1.5, 0])); const sl = []; for (const [a, b, c, d] of SEEN) for (let i = 0; i < 26; i++) { const w = z() * 6.3, x = a + Math.cos(w) * c * 0.93, zz = b + Math.sin(w) * d * 0.93; if (abstand(x, zz) > S.w + 8) sl.push({ x, y: Math.max(0.1, hoeheBei(x, zz)), z: zz, r: w, s: 0.9 + z() * 0.6 }); } verteilen(schilf, sl, { schatten: false });
    [[-120, 70, -190, "#e5322d"], [90, 92, -240, "#ffd23f"], [230, 78, -60, "#1f6fe0"]].forEach(([x, y, zz, f], j) => { const t = [teil(kugel(9, 12, 10), "#ffffff", [0, 0, 0], null, [1, 1.12, 1]), teil(new T.ConeGeometry(6.2, 6.5, 12, 1, true), f, [0, -9.6, 0], [Math.PI, 0, 0]), teil(rund(2.4, 1.7, 2.4, 0.2), "#8a5a2c", [0, -14.6, 0])]; for (let i = 0; i < 6; i++) t.push(teil(new T.SphereGeometry(9.08, 3, 10, i * Math.PI / 3, Math.PI / 6), f, null, null, [1, 1.12, 1])); const m = figur(fuegen(t), { linie: false, stoff: new T.MeshLambertMaterial({ vertexColors: true, fog: false }) }); szene.add(m); bewegt.push((q) => m.position.set(x + Math.sin(q * 0.05 + j) * 14, y + Math.sin(q * 0.3 + j * 2) * 2, zz)); });
  }
  if (S.id === "fellbach") {
    // Rebzeilen folgen den Wegen am Hang
    const rebe = fuegen(teil(new T.CylinderGeometry(0.42, 0.62, 1.5, 4), "#ffffff", [0, 1.2, 0], [0, Math.PI / 4, 0], [1, 1, 1]).scale(1, 1, 3.3), teil(new T.IcosahedronGeometry(0.6, 0), "#e2e2e2", [0.08, 1.85, 0.5], null, [1, 1, 1.6])), l = [], t = toene(["#c9a227", "#d9822b", "#b5432a", "#9aa034", "#e0b53a", "#7f9434"]);
    for (let j = 0; j < 8; j++) { let f = t(); for (let i = 0; i < n; i += 3) { if (i % 60 === 0) f = t(); for (const s of [-1, 1]) { const d = S.w + 9.5 + j * 4.6, x = S.x[i] + S.nx[i] * d * s, zz = S.z[i] + S.nz[i] * d * s; if (zz > 48 || zz < -168 || abstand(x, zz) < d - 1.6 || i % 60 < 5 || 1 - S.k[i] * d * s < 0.35) continue; l.push({ x, y: hoeheBei(x, zz) - 0.2, z: zz, r: Math.atan2(S.tx[i], S.tz[i]), s: [1, 0.9 + z() * 0.25, Math.min(1.7, Math.max(0.6, 1 - S.k[i] * d * s))], f: f.clone().multiplyScalar(0.85 + z() * 0.3) }); } } }
    verteilen(rebe, l, { schatten: false, kantig: true });
    dorf(36, (x, zz) => zz > 62 && zz < 190 && Math.abs(zz - 132) > 11 && Math.hypot(x - 178, zz - 112) > 26, [S.w + 15, 0]); kirche(-60, 156, 2.9, true);
    gleis(132, 2.2); fahrend(bahn("#f6c700", "#1d1b21", 2), 0, 2.2, 132, 0, -15, 330);
    { // Schwabenlandtower: schmale weiße Scheibe mit Balkonbändern
      const t = [teil(rund(15, 70, 13, 3.2), "#33475c", [0, 33, 0])]; for (let i = 0; i < 23; i++) t.push(teil(rund(16.6 - (i % 2) * 0.5, 0.75, 14.4 - (i % 2) * 0.5, 0.36), "#f7f4ee", [0, 1.6 + i * 2.95, 0])); t.push(teil(rund(11, 5, 9, 1), "#f7f4ee", [0, 69.5, 0]), teil(rohr(0.15, 0.15, 7, 5), "#d8232a", [0, 75, 0])); const m = new T.Mesh(fuegen(t), new T.MeshLambertMaterial({ vertexColors: true })); m.position.set(178, 1, 112); m.rotation.y = 0.5; m.castShadow = true; szene.add(m); }
    { // Fernsehturm am Horizont
      const p = [[0, 0], [5, 0], [2.6, 40], [2.2, 118], [6.5, 122], [7.4, 126], [7.4, 134], [6.2, 137], [2, 138], [1, 140], [0.9, 164], [0.4, 166], [0.3, 182], [0, 182]], m = new T.Mesh(fuegen(teil(new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), 14), "#8d86a8"), teil(rohr(7.5, 7.5, 2.4, 14), "#5d5880", [0, 130, 0]), teil(rohr(0.95, 0.95, 8, 8), "#c65a63", [0, 152, 0])), new T.MeshLambertMaterial({ vertexColors: true, fog: false })); m.position.set(-330, 4, -330); szene.add(m); }
    const fa = streuen(34, [S.w + 7.2, S.w + 8.5], (x, zz) => zz < 60, () => ({ s: 0.85 })); const fg = modell("fass").clone(); fg.rotateX(Math.PI / 2); fg.translate(0, 0.9, 0); verteilen(fg, fa.map((q) => ({ ...q, y: hoeheBei(q.x, q.z) + 1 })));
    tafel(Math.round(n * 0.2), -(S.w + 8.6), [["Kappelberg", 118, 118], ["Weinwanderweg", 84, 262]], "#7a4a1f", 6, 3.4);
  }
  if (S.id === "gaertringen") {
    dorf(40, (x, zz) => zz > 60 && zz < 210, [S.w + 15, 0]); kirche(-20, 128, 2.6);
    { // A81
      const t = malGrund(64, 512, (g) => { g.fillStyle = "#3a3f55"; g.fillRect(0, 0, 64, 512); g.fillStyle = "#e8ecff"; for (const y of [22, 222, 286, 486]) g.fillRect(0, y, 64, 5); for (const y of [122, 386]) g.fillRect(0, y, 30, 5); g.fillStyle = "#3f7a55"; g.fillRect(0, 238, 64, 36); }); t.wrapS = T.RepeatWrapping; t.repeat.set(80, 1); const m = new T.Mesh(new T.PlaneGeometry(960, 34).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: t })); m.position.y = 0.05; szene.add(m);
      const leit = []; for (const zz of [-1.4, 1.4]) leit.push(teil(quader(960, 0.3, 0.1), "#aab4cc", [0, 0.8, zz])); szene.add(new T.Mesh(fuegen(leit), new T.MeshLambertMaterial({ vertexColors: true })));
      const wagen = fuegen(teil(rund(4.4, 0.85, 1.9, 0.25), "#ffffff", [0, 0.75, 0]), teil(rund(2.4, 0.75, 1.65, 0.25), "#33415e", [-0.2, 1.4, 0]), teil(quader(4.2, 0.4, 1.95), "#1d1b21", [0, 0.3, 0])), licht = fuegen(teil(quader(0.12, 0.26, 0.45), "#fffbe0", [2.2, 0.8, 0.6]), teil(quader(0.12, 0.26, 0.45), "#fffbe0", [2.2, 0.8, -0.6]), teil(quader(0.12, 0.24, 0.45), "#ff2a1c", [-2.2, 0.85, 0.6]), teil(quader(0.12, 0.24, 0.45), "#ff2a1c", [-2.2, 0.85, -0.6])), AN = 64, f = toene(["#e8ecf5", "#8792b0", "#c3283a", "#2f63c7", "#2b2f3d", "#d9b13a"]);
      const autos = Array.from({ length: AN }, (_, i) => ({ x: (z() * 2 - 1) * 400, spur: i % 4, v: (i % 4 === 1 || i % 4 === 2 ? 46 : 32) + z() * 5 })), A = verteilen(wagen, autos.map((a) => ({ x: a.x, y: 0, z: 0, f: f() })), { schatten: false }), B = verteilen(licht, autos.map((a) => ({ x: a.x, y: 0, z: 0 })), { stoff: comicHell, schatten: false }), M = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), p = new T.Vector3(), e = new T.Vector3(1, 1, 1); A.frustumCulled = B.frustumCulled = false;
      bewegt.push((t) => { autos.forEach((a, i) => { const r = a.spur < 2 ? -1 : 1, x = ((a.x + r * a.v * t + 420) % 840 + 840) % 840 - 420; M.compose(p.set(x, 0.1, [-12.2, -5.6, 5.6, 12.2][a.spur]), r > 0 ? q1 : q2, e); A.setMatrixAt(i, M); B.setMatrixAt(i, M); }); A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; });
    }
    // Straßenlaternen mit Lichtkegel auf der Fahrbahn
    const la = [], ke = []; for (let i = 14; i < n; i += 38) { if (S.z[i] < -80 || S.bruecke[i]) continue; const s = (i / 38 | 0) % 2 ? 1 : -1; la.push(ortAn(i, s * (S.grenze[i] + 1), -0.2, s > 0 ? -Math.PI / 2 : Math.PI / 2)); ke.push(ortAn(i, s * 3.4, 0.09)); }
    verteilen(fuegen(teil(rohr(0.1, 0.16, 7.4, 6), "#56607e", [0, 3.7, 0]), teil(rohr(0.08, 0.08, 3.4, 5), "#56607e", [0, 7.3, 1.6], [Math.PI / 2, 0, 0])), la, { schatten: false }); verteilen(teil(rund(0.7, 0.2, 1.3, 0.08), "#fff0bf", [0, 7.2, 3.1]), la, { stoff: comicHell, schatten: false });
    const schein = malGrund(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,226,150,.62)"); r.addColorStop(0.5, "rgba(255,210,120,.24)"); r.addColorStop(1, "rgba(255,200,110,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    verteilen(new T.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), ke, { stoff: new T.MeshBasicMaterial({ map: schein, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }), schatten: false });
    tafel(Math.round(n * 0.885), S.w + 9.5, [["A81  Stuttgart", 96, 86], ["Gärtringen", 116, 208], ["Ausfahrt 1000 m", 66, 312]], "#0b4ea2", 8.5, 5.2); tafel(Math.round(n * 0.33), -(S.w + 8.8), [["Schönbuch", 124, 120], ["Naturpark", 88, 262]], "#7a4a1f", 6, 3.4);
    { const t = malGrund(256, 232, (g) => { g.fillStyle = "#fff"; g.strokeStyle = "#e2251f"; g.lineWidth = 26; g.lineJoin = "round"; g.beginPath(); g.moveTo(128, 24); g.lineTo(236, 210); g.lineTo(20, 210); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#15141a"; g.beginPath(); g.ellipse(124, 152, 40, 22, -0.1, 0, 7); g.fill(); g.beginPath(); g.ellipse(168, 150, 20, 14, 0.3, 0, 7); g.fill(); for (const x of [96, 112, 140, 154]) g.fillRect(x, 164, 8, 30); g.beginPath(); g.moveTo(150, 140); g.lineTo(156, 118); g.lineTo(166, 138); g.fill(); }); for (const h of S.gefahren) { const o = ortAn(h.s / S.ds - 46, S.w + 6.4, 0), m = new T.Mesh(new T.PlaneGeometry(2.6, 2.36), new T.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide })); m.position.set(o.x, o.y + 3, o.z); m.rotation.y = o.r + Math.PI; const p = new T.Mesh(teil(rohr(0.07, 0.07, 3, 6), "#8b8f99"), new T.MeshLambertMaterial({ vertexColors: true })); p.position.set(o.x, o.y + 1, o.z); szene.add(m, p); } }
  }
  // Wolken
  if (!N.nacht) { const w = fuegen(teil(new T.IcosahedronGeometry(9, 1), "#ffffff", [0, 0, 0], null, [1.4, 0.7, 1]), teil(new T.IcosahedronGeometry(7, 1), "#ffffff", [11, -1, 2], null, [1.3, 0.65, 1]), teil(new T.IcosahedronGeometry(7, 1), "#ffffff", [-11, -1.4, -1], null, [1.3, 0.6, 1])), l = []; for (let i = 0; i < 16; i++) { const a = z() * 6.3, r = 230 + z() * 300; l.push({ x: Math.cos(a) * r, y: 95 + z() * 70, z: Math.sin(a) * r, r: z() * 3, s: 1 + z() * 1.4 }); } const m = verteilen(w, l, { stoff: new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: S.id === "fellbach" ? "#b06a50" : "#a9c4d8", emissiveIntensity: 0.6 }), schatten: false }); bewegt.push((t) => { m.position.x = Math.sin(t * 0.01) * 60; }); }

  return {
    szene, thema: N, ampel, uKart, hoeheBei, abstand,
    schrittAnzeige(t, kamera, mitte) { uZeit.value = t; for (const b of bewegt) b(t, kamera); sonne.target.position.copy(mitte); sonne.position.copy(mitte).addScaledVector(sr, 95); },
    weg() { szene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !Object.values(modellSpeicher).includes(o.geometry) && o.geometry !== radGeo) o.geometry.dispose(); if (o.material && o.material !== comic && o.material !== umriss && o.material !== umrissFein && o.material !== comicHell) { for (const k of ["map", "emissiveMap"]) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } }); sonne.dispose(); },
    schatten: (an) => { sonne.castShadow = an; },
  };
}
