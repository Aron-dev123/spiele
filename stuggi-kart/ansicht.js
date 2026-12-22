"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – alles, was man im Rennen sieht: Karts, Kamera, Effekte
   Die Regeln stehen in rennen.js, hier wird nur gezeichnet.
   ════════════════════════════════════════════════════════════════════════════ */

/* Vorrat an Teilchen für Staub, Funken, Flammen und Konfetti */
class Teilchen {
  constructor(szene, max) {
    this.max = max; this.nr = 0; this.leben = new Float32Array(max); this.dauer = new Float32Array(max); this.tempo = new Float32Array(max * 3); this.schwer = new Float32Array(max); this.wachs = new Float32Array(max);
    const g = this.geo = new T.BufferGeometry(); this.o = new Float32Array(max * 3); this.f = new Float32Array(max * 3); this.g = new Float32Array(max * 3);
    for (const [n, a] of [["position", this.o], ["farbe", this.f], ["gr", this.g]]) { const b = new T.BufferAttribute(a, 3); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); }
    this.stoff = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hoch: { value: 500 } }, vertexShader: "attribute vec3 farbe, gr; uniform float hoch; varying vec3 vF; varying vec2 vA; void main(){ vF = farbe; vA = gr.yz; vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_PointSize = gr.y <= 0. ? 0. : min(160., gr.x*hoch/max(.5,-p.z)); }",
      fragmentShader: "varying vec3 vF; varying vec2 vA; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q); float a = vA.y > .5 ? 1. : smoothstep(.5,.4,r); if (a*vA.x < .01) discard; gl_FragColor = vec4(vF, a*min(1.,vA.x));\n#include <colorspace_fragment>\n}" });
    this.netz = new T.Points(g, this.stoff); this.netz.frustumCulled = false; this.netz.renderOrder = 5; szene.add(this.netz); this.q = new T.Color();
  }
  neu(x, y, z, vx, vy, vz, leben, gr, f, opt) {
    const i = this.nr = (this.nr + 1) % this.max, j = i * 3; opt = opt || {}; this.o[j] = x; this.o[j + 1] = y; this.o[j + 2] = z; this.tempo[j] = vx; this.tempo[j + 1] = vy; this.tempo[j + 2] = vz;
    this.leben[i] = this.dauer[i] = leben; this.schwer[i] = opt.schwer || 0; this.wachs[i] = opt.wachs || 0; this.g[j] = gr; this.g[j + 1] = 1; this.g[j + 2] = opt.eckig ? 1 : 0; this.q.set(f); this.f[j] = this.q.r; this.f[j + 1] = this.q.g; this.f[j + 2] = this.q.b;
  }
  schritt(dt) { for (let i = 0; i < this.max; i++) { if (this.leben[i] <= 0) continue; const j = i * 3; this.leben[i] -= dt; if (this.leben[i] <= 0) { this.g[j + 1] = 0; continue; } this.tempo[j + 1] -= this.schwer[i] * dt; for (let k = 0; k < 3; k++) this.o[j + k] += this.tempo[j + k] * dt; this.g[j] += this.wachs[i] * dt; this.g[j + 1] = Math.min(1, this.leben[i] / this.dauer[i] * 1.8); } for (const n of ["position", "farbe", "gr"]) this.geo.attributes[n].needsUpdate = true; }
}

const DRIFT_FARBEN = ["#ffffff", "#ffd23f", "#ff7a1f", "#ff3df0"], KONFETTI = ["#ffcc00", "#e5322d", "#1f6fe0", "#17a05d", "#ffffff", "#ff7ca8"];
const mischen = (a, b, t) => a + (b - a) * t;

class RennAnsicht {
  constructor(R, S, bilder) {
    this.R = R; this.S = S; this.welt = weltBauen(S); const sz = this.szene = this.welt.szene; this.kamera = new T.PerspectiveCamera(66, 1.7, 0.3, 1600); this.t = 0; this.wackel = 0; this.kamGier = 0; this.kamY = null; this.teilchen = new Teilchen(sz, 900); this.bilder = {};
    for (const n of ["stau", "spaetzle"]) { const t = new T.CanvasTexture(new Image()); const b = new Image(); b.onload = () => { t.image = b; t.needsUpdate = true; }; b.src = bilder[n]; t.colorSpace = T.SRGBColorSpace; this.bilder[n] = t; }
    this.karts = R.karts.map((k) => this.kartDazu(k));
    const nR = R.karts.length * 4; this.raeder = new T.InstancedMesh(radForm(), comic, nR); this.raederLinie = new T.InstancedMesh(radForm(), umrissFein, nR); this.raeder.castShadow = true; this.raeder.frustumCulled = this.raederLinie.frustumCulled = false; sz.add(this.raeder, this.raederLinie);
    // Päckle
    this.kisten = S.kisten.map((K) => { const g = figur(modell("kistle")), p = weltPunkt(S, K.s, K.d, {}); g.position.set(p.x, bodenHoehe(S, K.s, K.d) + 1.15, p.z); g.scale.setScalar(0.88); sz.add(g); return g; });
    // Enten, Fässer, Wildschweine
    this.gefahren = R.gefahren.map((g) => { const gr = new T.Group(), n = g.typ === "faesser" ? 1 : g.typ === "enten" ? 4 : 3; gr.userData.teile = []; for (let i = 0; i < n; i++) { const m = figur(modell({ enten: "ente", faesser: "fass", wildschweine: "wildschwein" }[g.typ])); m.scale.setScalar(g.typ === "enten" ? (i ? 0.8 : 1.35) : g.typ === "faesser" ? 1.15 : i ? 0.72 : 1.05); gr.add(m); gr.userData.teile.push(m); } sz.add(gr); return gr; });
    this.dinge = new Map();
    // Bremsspuren
    const sp = new T.PlaneGeometry(0.3, 1).rotateX(-Math.PI / 2); this.spuren = new T.InstancedMesh(sp, new T.MeshBasicMaterial({ color: "#0c0b10", transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 420); this.spuren.count = 0; this.spurNr = 0; this.spuren.frustumCulled = false; sz.add(this.spuren);
    this.M = new T.Matrix4(); this.M2 = new T.Matrix4(); this.v = new T.Vector3(); this.v2 = new T.Vector3(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.eins = new T.Vector3(1, 1, 1);
    for (const k of R.karts) this.merken(k);
  }

  kartDazu(k) {
    const g = kartBauen3D(k.f), a = { k, g, ...g.userData, gier: 0, roll: 0, neig: 0, platt: 0, platteV: 0, kreisel: 0, rad: 0, spurT: 0, blockNr: -1 }; this.szene.add(g);
    // Flammen am Auspuff
    const fl = new T.Group(); for (const x of [-0.38, 0.38]) for (const [f, s] of [["#ff6a1a", 1], ["#ffe45c", 0.6]]) { const m = new T.Mesh(new T.ConeGeometry(0.17 * s, 1.15 * s, 8), new T.MeshBasicMaterial({ color: f, transparent: true, opacity: 0.92 })); m.rotation.x = -Math.PI / 2 - 0.2; m.position.set(x, 0.44, -1.62 + (1 - s) * 0.3); fl.add(m); } fl.visible = false; a.rumpf.add(fl); a.flammen = fl;
    // Häusle als Schutz
    const h = new T.Mesh(modell("haeusle"), new T.MeshToonMaterial({ vertexColors: true, gradientMap: stufenBild, transparent: true, opacity: 0.5, depthWrite: false })); h.scale.set(3.1, 2.7, 3.7); h.visible = false; g.add(h); a.haus = h;
    // Schatten direkt unterm Kart, auch ohne Schattenwurf der Sonne
    const s = new T.Mesh(new T.PlaneGeometry(2.7, 3.5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: RennAnsicht.schattenBild(), transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); this.szene.add(s); a.schatten = s;
    if (this.welt.thema.nacht) { const l = new T.Mesh(new T.PlaneGeometry(6, 13).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: RennAnsicht.lichtBild(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); this.szene.add(l); a.licht = l; }
    if (k !== this.R.spieler) { const sch = new T.Sprite(new T.SpriteMaterial({ map: this.namensBild(k.f), depthWrite: false, transparent: true, fog: false })); sch.scale.set(2.5, 0.72, 1); sch.renderOrder = 6; this.szene.add(sch); a.schild = sch; }
    const st = new T.Sprite(new T.SpriteMaterial({ map: this.bilder.stau, depthWrite: false, transparent: true, fog: false })); st.visible = false; st.renderOrder = 6; this.szene.add(st); a.status = st;
    return a;
  }
  static schattenBild() { return this._s || (this._s = malGrund(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, "rgba(0,0,0,.95)"); r.addColorStop(0.6, "rgba(0,0,0,.6)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })); }
  static lichtBild() { return this._l || (this._l = malGrund(64, 128, (g) => { const d = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const v = (127 - y) / 127, b = 5 + v * 20, q = (x - 31.5) / b, i = (y * 64 + x) * 4; d.data[i] = 255; d.data[i + 1] = 238; d.data[i + 2] = 190; d.data[i + 3] = 150 * Math.exp(-q * q * 2.2) * Math.min(1, v * 9) * (1 - v) ** 1.3; } g.putImageData(d, 0, 0); })); }
  namensBild(f) {
    const t = malGrund(320, 92, () => {}), G = gesicht(f), mal = () => { const g = t.image.getContext("2d"); g.clearRect(0, 0, 320, 92); g.font = `800 50px ${SCHRIFT}`; const b = Math.min(300, 92 + g.measureText(f.name).width + 26), x = (320 - b) / 2; g.fillStyle = "rgba(21,20,26,.82)"; g.beginPath(); g.roundRect(x, 10, b, 72, 36); g.fill(); g.save(); g.beginPath(); g.arc(x + 42, 46, 38, 0, 7); g.clip(); g.drawImage(G.leinwand, x + 4, 8, 76, 76); g.restore(); g.strokeStyle = f.farbe; g.lineWidth = 7; g.beginPath(); g.arc(x + 42, 46, 38, 0, 7); g.stroke(); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(f.name, x + 90, 49); t.needsUpdate = true; };
    mal(); G.beiWechsel.push(mal); return t;
  }
  merken(k) { const v = k._v || (k._v = {}); v.x = k.x; v.y = k.y; v.z = k.z; v.h = k.h; }

  // ─────────────── Ereignisse aus der Rennlogik ───────────────
  ereignis(e) {
    const P = this.teilchen, k = e.kart, a = k && this.karts.find((x) => x.k === k), ich = k && k === this.R.spieler; if (!a && e.art !== "dingWeg") return; const z = Math.random;
    const spritzer = (x, y, zz, n, f, tempo, gr, opt) => { for (let i = 0; i < n; i++) { const w = z() * 6.3, r = tempo * (0.4 + z() * 0.6); P.neu(x, y, zz, Math.cos(w) * r, tempo * (0.4 + z() * 0.8), Math.sin(w) * r, 0.5 + z() * 0.5, gr * (0.6 + z() * 0.8), Array.isArray(f) ? f[Math.floor(z() * f.length)] : f, Object.assign({ schwer: 18 }, opt)); } };
    switch (e.art) {
      case "treffer": a.kreisel = 1; a.kreiselDauer = k.dreher; spritzer(k.x, k.y + 0.8, k.z, 16, ["#ffe14d", "#ffffff", "#ff8a1f"], 7, 0.45); if (ich) this.wackel = 0.55; break;
      case "knall": spritzer(e.x, e.y + 1, e.z, 40, ["#f0d489", "#e0bd62", "#d8322c", "#ffffff"], 12, 0.6, { eckig: true }); break;
      case "kiste": { const p = weltPunkt(this.S, e.kiste.s, e.kiste.d, {}); spritzer(p.x, k.y + 1.1, p.z, 14, ["#f7b52c", "#e2352e", "#fff3dc"], 6, 0.36, { eckig: true }); break; }
      case "landung": a.platteV = -5; spritzer(k.x, k.y + 0.1, k.z, 8, this.welt.thema.nacht ? "#7a86b0" : "#d8cdb8", 4, 0.5, { schwer: 4, wachs: 1 }); if (ich) this.wackel = Math.max(this.wackel, 0.16); break;
      case "bande": spritzer(k.x, k.y + 0.5, k.z, 4 + e.kraft * 12, ["#ffe14d", "#ffffff"], 5, 0.2); if (ich) this.wackel = Math.max(this.wackel, e.kraft * 0.5); break;
      case "trick": a.salto = 1; break;
      case "rempler": if (ich) this.wackel = Math.max(this.wackel, 0.12); a.platteV = -2; break;
      case "abgeprallt": spritzer(k.x, k.y + 1.2, k.z, 12, ["#fff4dc", "#c43d24"], 6, 0.35, { eckig: true }); break;
      case "ziel": if (ich || e.platz === 1) for (let i = 0; i < 90; i++) P.neu(k.x + (z() - 0.5) * 12, k.y + 5 + z() * 6, k.z + (z() - 0.5) * 12, (z() - 0.5) * 4, 1 + z() * 2, (z() - 0.5) * 4, 2 + z() * 1.6, 0.24 + z() * 0.18, KONFETTI[i % 6], { schwer: 3.4, eckig: true }); break;
      case "bespritzt": spritzer(k.x, k.y + 1.6, k.z, 12, ["#ffe27d", "#f1c544"], 4, 0.3); break;
    }
  }

  // ─────────────── ein Bild ───────────────
  bild(dt, r, opt) {
    const R = this.R, S = this.S, P = this.teilchen, sp = R.spieler, N = this.welt.thema; this.t += dt; opt = opt || {}; let ri = 0;
    this.karts.forEach((a, idx) => {
      const k = a.k, v = k._v, x = mischen(v.x, k.x, r), y = mischen(v.y, k.y, r), z = mischen(v.z, k.z, r), h = v.h + winkel(k.h - v.h) * r; a.x = x; a.y = y; a.z = z; a.h = h;
      const g = a.g, gl = (n, ziel, f) => { a[n] += (ziel - a[n]) * Math.min(1, dt * f); }; g.position.set(x, y, z);
      const vorn = (bodenHoehe(S, k.s + 1.2, k.d) - bodenHoehe(S, k.s - 1.2, k.d)) / 2.4, richt = Math.cos(winkel(h - Math.atan2(S.tx[k.i], S.tz[k.i])));
      gl("neig", k.boden ? -Math.atan(vorn) * richt : klemme(-k.vy * 0.035, -0.5, 0.45), 14); gl("gier", -k.drift * (k.mensch ? 0.42 : 0.3), 9); gl("roll", k.lenk * klemme(k.v / 30, 0, 1) * 0.07 + (k.drift ? k.drift * 0.05 : 0), 9);
      if (k.aufCurb) { a.roll += Math.sin(this.t * 60) * 0.012; }
      a.platteV += (-a.platt * 260 - a.platteV * 15) * dt; a.platt = klemme(a.platt + a.platteV * dt, -0.3, 0.25);
      if (a.kreisel > 0) { a.kreisel = k.dreher > 0 ? k.dreher / a.kreiselDauer : 0; } const dreh = a.kreisel > 0 ? (1 - a.kreisel ** 2) * Math.PI * 4 : 0;
      if (a.salto > 0) a.salto = k.boden ? 0 : Math.max(0, a.salto - dt * 2.1); const salto = a.salto > 0 ? (1 - a.salto) * Math.PI * 2 : 0;
      g.rotation.set(a.neig, h, 0, "YXZ"); a.rumpf.rotation.set(0, a.gier + dreh + salto, a.roll); a.rumpf.scale.set(1 - a.platt * 0.35, 1 + a.platt, 1 - a.platt * 0.35); a.rumpf.position.y = k.dreher > 0 ? Math.sin(a.kreisel * Math.PI) * 0.35 : 0;
      a.fahrer.rotation.z = -k.lenk * 0.16 - k.drift * 0.1; a.fahrer.rotation.x = k.turbo > 0 ? -0.12 : 0; a.kopf.rotation.y = -k.lenk * 0.35; a.kopf.rotation.z = k.dreher > 0 ? Math.sin(this.t * 25) * 0.25 : Math.sin(this.t * 9 + idx) * 0.02;
      if (a.laterne) a.laterne.material.color.set(Math.sin(this.t * 7) > 0 ? "#ff2a1c" : "#8c1710");
      const da = !(k.schutz > 0 && k.dreher <= 0 && k.mensch && Math.sin(this.t * 40) > 0.3); g.visible = da;
      a.flammen.visible = k.turbo > 0; if (k.turbo > 0) { a.flammen.scale.set(1, 1, 0.8 + Math.random() * 0.5); if (Math.random() < 0.6) P.neu(x - Math.sin(h) * 1.6, y + 0.5, z - Math.cos(h) * 1.6, (Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2, 0.26, 0.3, Math.random() < 0.5 ? "#ffb52e" : "#ff6a1a", { wachs: -0.8 }); }
      a.haus.visible = k.haus > 0 && !(k.haus < 1.4 && Math.sin(this.t * 22) > 0); if (a.haus.visible) { a.haus.rotation.y = Math.sin(this.t * 3) * 0.1; a.haus.position.y = 0.1 + Math.abs(Math.sin(this.t * 6)) * 0.16; }
      // Räder
      g.updateMatrixWorld(true); a.rad += k.v * dt / 0.36;
      RAD_ORTE.forEach(([rx, ry, rz, rs], j) => { this.e.set(a.rad, j < 2 ? -k.lenk * 0.42 : 0, 0, "YXZ"); this.M.compose(this.v.set(rx, ry, rz), this.q.setFromEuler(this.e), this.v2.setScalar(da ? rs : 0)); this.M2.multiplyMatrices(a.rumpf.matrixWorld, this.M); this.raeder.setMatrixAt(ri, this.M2); this.raederLinie.setMatrixAt(ri++, this.M2); });
      // Schatten, Licht, Schilder
      const bo = bodenHoehe(S, k.s, k.d); a.schatten.position.set(x, bo + 0.07, z); a.schatten.rotation.set(a.neig, h + a.gier, 0, "YXZ"); a.schatten.scale.setScalar(1 + klemme(y - bo, 0, 3) * 0.12); a.schatten.material.opacity = 0.55 - klemme(y - bo, 0, 3) * 0.13;
      if (a.licht) { a.licht.position.set(x + Math.sin(h) * 7.4, bo + 0.12, z + Math.cos(h) * 7.4); a.licht.rotation.set(a.neig, h + Math.PI, 0, "YXZ"); }
      if (a.schild) { const w = this.kamera.position.distanceTo(g.position); a.schild.visible = !opt.ohneSchilder && w < 75 && w > 5 && da; a.schild.position.set(x, y + 2.75, z); const s = klemme(w / 16, 0.75, 2.4); a.schild.scale.set(2.5 * s, 0.72 * s, 1); a.schild.material.opacity = klemme((75 - w) / 20, 0, 1); }
      const zust = k.langsam > 0 ? "stau" : k.spaetzle > 0 && k !== sp ? "spaetzle" : null; a.status.visible = !!zust; if (zust) { a.status.material.map = this.bilder[zust]; a.status.position.set(x, y + (a.schild ? 3.9 : 2.7) + Math.sin(this.t * 8) * 0.1, z); a.status.scale.setScalar(1.25); }
      this.welt.uKart.value[idx].set(x, y, z, k.boden && Math.abs(k.d) > S.w - 1.8 ? 1 : 0);
      // Staub, Funken, Spuren
      const hint = (s) => [x - Math.sin(h + a.gier) * 0.8 + Math.cos(h + a.gier) * s, z - Math.cos(h + a.gier) * 0.8 - Math.sin(h + a.gier) * s], nah = Math.abs(x - this.kamera.position.x) + Math.abs(z - this.kamera.position.z) < 90;
      if (nah && k.gelaende && k.v > 8 && Math.random() < 0.6) { const [px, pz] = hint((Math.random() - 0.5) * 1.6); P.neu(px, y + 0.2, pz, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.6, 0.5, Math.random() < 0.5 ? N.erde : N.gras[1], { schwer: 5, wachs: 1.2 }); }
      if (nah && k.aufCurb && k.v > 12 && Math.random() < 0.5) { const [px, pz] = hint(Math.sign(k.d) * 0.7); P.neu(px, y + 0.15, pz, (Math.random() - 0.5) * 3, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.35, 0.16, N.glut, { schwer: 14 }); }
      if (nah && k.drift && k.boden && k.v > 10) {
        for (const s of [-0.76, 0.76]) { const [px, pz] = hint(s); if (k.mensch && k.driftStufe) for (let q = 0; q < 2; q++) P.neu(px, y + 0.14, pz, Math.cos(h) * s * 4 + (Math.random() - 0.5) * 3 - Math.sin(h) * 3, 2 + Math.random() * 3.4, -Math.sin(h) * s * 4 + (Math.random() - 0.5) * 3 - Math.cos(h) * 3, 0.32, 0.2 + k.driftStufe * 0.04, DRIFT_FARBEN[k.driftStufe], { schwer: 16 }); else if (Math.random() < 0.3) P.neu(px, y + 0.2, pz, (Math.random() - 0.5), 0.8, (Math.random() - 0.5), 0.5, 0.4, "#c9c6cf", { wachs: 1.6 }); }
        if (k === sp && (a.spurT -= dt * k.v) <= 0 && !k.gelaende) { a.spurT = 0.85; for (const s of [-0.72, 0.72]) { const [px, pz] = hint(s); this.e.set(a.neig, h, 0, "YXZ"); this.M.compose(this.v.set(px, bo + 0.055, pz), this.q.setFromEuler(this.e), this.eins); this.spuren.setMatrixAt(this.spurNr, this.M); this.spurNr = (this.spurNr + 1) % 420; this.spuren.count = Math.max(this.spuren.count, this.spurNr); } this.spuren.instanceMatrix.needsUpdate = true; }
      }
    });
    this.raeder.instanceMatrix.needsUpdate = this.raederLinie.instanceMatrix.needsUpdate = true;
    this.kisten.forEach((g, i) => { const K = S.kisten[i], z = K.da ? 0.88 : 0, s = g.scale.x + (z - g.scale.x) * Math.min(1, dt * 9); g.scale.setScalar(s); g.visible = s > 0.03; g.rotation.y = this.t * 1.5 + i; g.position.y = bodenHoehe(S, K.s, K.d) + 1.15 + Math.sin(this.t * 2.6 + i) * 0.14; });
    R.gefahren.forEach((G, i) => { const g = this.gefahren[i]; g.userData.teile.forEach((m, j) => { const d = G.d - (G.typ === "faesser" ? 0 : G.richtung * j * 1.5), p = weltPunkt(S, G.s + (j % 2 ? 0.7 : -0.2) * (j ? 1 : 0), d, this._p || (this._p = {})), h = Math.atan2(p.tx, p.tz), l = G.laeuft; m.position.set(p.x, bodenHoehe(S, G.s, 0) + (G.typ === "faesser" ? 0.92 : l ? Math.abs(Math.sin(this.t * (G.typ === "enten" ? 9 : 12) + j)) * 0.16 : 0), p.z); if (G.typ === "faesser") { m.rotation.set(0, h, 0); m.children.forEach((c) => { c.rotation.z = -d / 0.92; }); } else { m.rotation.set(0, h - G.richtung * Math.PI / 2, l ? Math.sin(this.t * 10 + j) * 0.1 : 0); } }); });
    this.dingeZeichnen(dt); P.schritt(dt); this.ampelSchalten();
    this.welt.schrittAnzeige(this.t, this.kamera, this.karts[opt.folge !== undefined ? opt.folge : Math.max(0, R.karts.indexOf(sp))].g.position);
  }
  ampelSchalten() { const t = this.R.zeit, an = t < -3 || t > 4 ? 0 : t < 0 ? 3 - Math.floor(-t) : 4; this.welt.ampel.forEach((m, i) => m.material.color.set(an === 4 ? "#2fe06a" : i < an ? "#ff3a24" : "#3a363f")); }

  dingeZeichnen(dt) {
    const leben = new Set();
    for (const D of this.R.dinge) {
      leben.add(D.nr); let g = this.dinge.get(D.nr); if (!g) { g = figur(modell(D.typ)); if (D.typ === "brezel") g.scale.setScalar(1.15); if (D.typ === "kehrwoche") g.scale.setScalar(1.9); if (D.typ === "maultasche") g.scale.setScalar(1.35); this.szene.add(g); this.dinge.set(D.nr, g); }
      g.position.set(D.x, D.y + (D.typ === "brezel" ? 0.75 : 0), D.z);
      if (D.typ === "brezel") { g.rotation.set(-Math.PI / 2 + 0.3, 0, this.t * 16); if (Math.random() < 0.5) this.teilchen.neu(D.x, D.y + 0.7, D.z, 0, 0.5, 0, 0.4, 0.22, "#fffdf5", { eckig: true, schwer: 6 }); }
      else if (D.typ === "kehrwoche") { g.rotation.set(0.5, D.h, Math.sin(this.t * 14) * 0.7, "YXZ"); this.teilchen.neu(D.x + (Math.random() - 0.5), D.y + 0.4, D.z + (Math.random() - 0.5), 0, 0.6, 0, 0.7, 0.5, Math.random() < 0.5 ? "#e0bd62" : "#d9d2c4", { wachs: 1.4 }); }
      else { g.rotation.y = D.nr; const s = 1.35 * Math.min(1, D.t * 6); g.scale.set(s, s * (1 + Math.sin(this.t * 6 + D.nr) * 0.05), s); }
    }
    for (const [nr, g] of this.dinge) if (!leben.has(nr)) { this.szene.remove(g); this.dinge.delete(nr); }
  }

  // ─────────────── Kamera ───────────────
  format(b, h) { this.kamera.aspect = b / h; this.hochkant = b < h; this.teilchen.stoff.uniforms.hoch.value = h * 0.9; }
  schau(fov) { if (Math.abs(this.kamera.fov - fov) > 0.01) this.kamera.fov = fov; this.kamera.updateProjectionMatrix(); }
  kameraHinten(dt, sofort) {
    const a = this.karts.find((x) => x.k === this.R.spieler) || this.karts[0], k = a.k, K = this.kamera; const h = a.h - k.drift * 0.1;
    this.kamGier = sofort ? h : this.kamGier + winkel(h - this.kamGier) * Math.min(1, dt * 6.2); this.kamY = sofort || this.kamY === null ? a.y : this.kamY + (a.y - this.kamY) * Math.min(1, dt * (a.y < this.kamY ? 9 : 7));
    this.weit = sofort ? 1 : (this.weit || 1) + ((k.turbo > 0 ? 1.13 : 1) - (this.weit || 1)) * Math.min(1, dt * 5); this.wackel = Math.max(0, this.wackel - dt * 1.3);
    const w = this.wackel * this.wackel * 1.6 + (k.aufCurb ? 0.022 : 0), s = () => (Math.random() - 0.5) * w * 2, ab = (this.hochkant ? 7.4 : 6.1) * mischen(1, 1.06, (this.weit - 1) * 7), ho = this.hochkant ? 3.7 : 2.85, sx = Math.sin(this.kamGier), cz = Math.cos(this.kamGier);
    K.position.set(a.x - sx * ab + s(), this.kamY + ho + s(), a.z - cz * ab + s()); K.lookAt(a.x + sx * 5.5, this.kamY + (this.hochkant ? 0.9 : 1.15) + s() * 0.5, a.z + cz * 5.5); this.schau((this.hochkant ? 74 : 62) * this.weit);
  }
  /* Rundflug vor dem Start: f von 0 bis 1 */
  kameraFlug(f) {
    const S = this.S, orte = { wernau: [[0.13, 0.25, 9, 16], [0.62, 0.52, 14, 20], [0.93, 0.995, 6, 10]], fellbach: [[0.36, 0.46, 12, 18], [0.66, 0.77, 10, 14], [0.93, 0.995, 6, 10]], gaertringen: [[0.86, 0.75, 13, 16], [0.36, 0.5, 9, 14], [0.94, 0.995, 6, 10]] }[S.id], n = orte.length, i = Math.min(n - 1, Math.floor(f * n)), u = f * n - i, [a, b, h, seite] = orte[i], s = mischen(a, b, u) * S.laenge, p = weltPunkt(S, s, seite, {}), q = weltPunkt(S, s + (b > a ? 34 : -34), 0, {});
    const y = Math.max(bodenHoehe(S, s, 0), this.welt.hoeheBei(p.x, p.z)) + h; this.kamera.position.set(p.x, y, p.z); this.kamera.lookAt(q.x, bodenHoehe(S, s + (b > a ? 34 : -34), 0) + 1, q.z); this.schau(this.hochkant ? 78 : 60);
  }
  /* Fernsehkamera für Menü und Zieleinlauf */
  kameraFern(dt, a, art) {
    const w = this.t * (art === "ziel" ? 0.5 : 0.12) + a.h * (art === "ziel" ? 1 : 0), ab = art === "ziel" ? 6.5 : 9, K = this.kamera; const x = a.x + Math.sin(w) * ab, z = a.z + Math.cos(w) * ab; K.position.set(x, Math.max(a.y + (art === "ziel" ? 2.4 : 3.6), this.welt.hoeheBei(x, z) + 1.4), z); K.lookAt(a.x, a.y + 1.1, a.z); this.schau(this.hochkant ? 72 : 55);
  }
  weg() { for (const a of this.karts) if (a.schild) a.schild.material.map.dispose(); this.welt.weg(); }
}

/* Drehscheibe für die Fahrerwahl und Podest für die Siegerehrung */
class Buehne {
  constructor() {
    this.szene = new T.Scene(); this.kamera = new T.PerspectiveCamera(34, 1, 0.1, 200); this.t = 0; this.szene.add(new T.HemisphereLight("#ffffff", "#5b6a8c", 2.1)); const l = this.licht = new T.DirectionalLight("#fff4dd", 2.8); l.position.set(-5, 9, 7); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); l.shadow.normalBias = 0.04; this.szene.add(l);
    this.gruppe = new T.Group(); this.szene.add(this.gruppe); this.speicher = {}; this.teilchen = new Teilchen(this.szene, 260);
  }
  kart(f) { return this.speicher[f.id] || (this.speicher[f.id] = raederDran(kartBauen3D(f))); }
  leeren() { while (this.gruppe.children.length) this.gruppe.remove(this.gruppe.children[0]); }
  scheibe(r, h, f, y) { const m = figur(teil(rohr(r, r, h, 48), f)); m.position.y = y - h / 2; m.children[0].receiveShadow = true; this.gruppe.add(m); return m; }
  zeigeFahrer(f) { this.leeren(); this.art = "wahl"; this.scheibe(2.05, 0.3, "#ffcc00", 0); this.scheibe(2.3, 0.22, "#15141a", -0.24); const k = this.kart(f); k.position.set(0, 0, 0); k.scale.setScalar(1); this.gruppe.add(k); this.k = k; this.sprung = 1; }
  zeigePodest(plaetze, schluss) {
    this.leeren(); this.art = "podest"; const ho = [1.5, 0.95, 0.55], xs = [0, -2.9, 2.9], fa = ["#ffc93c", "#c6d0e2", "#d9884e"]; this.podest = [];
    plaetze.slice(0, 3).forEach((f, i) => { const b = figur(teil(rund(2.6, ho[i], 3.1, 0.08), fa[i], [0, ho[i] / 2, 0])); b.position.x = xs[i]; b.children[0].receiveShadow = true; this.gruppe.add(b); const t = malGrund(128, 128, (g) => { g.fillStyle = fa[i]; g.fillRect(0, 0, 128, 128); g.fillStyle = "#15141a"; g.font = `800 118px ${SCHRIFT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(i + 1, 64, 72); }), z = new T.Mesh(new T.PlaneGeometry(ho[i] * 0.8, ho[i] * 0.8), new T.MeshBasicMaterial({ map: t })); z.position.set(xs[i], ho[i] / 2, 1.57); this.gruppe.add(z); const k = this.kart(f); k.position.set(xs[i], ho[i], 0); k.scale.setScalar(0.92); k.rotation.y = -xs[i] * 0.07; this.gruppe.add(k); this.podest.push(k); });
    if (schluss) { const k = this.kart(schluss); k.position.set(5.3, 0, 1.2); k.scale.setScalar(0.92); k.rotation.y = -0.75; this.gruppe.add(k); this.letzter = k; } else this.letzter = null;
    this.scheibe(8.5, 0.3, "#2c5f9e", 0);
  }
  bild(dt, verh, seite) {
    this.t += dt; const K = this.kamera; K.aspect = verh; const z = Math.random;
    if (this.art === "wahl") { this.sprung = Math.max(0, this.sprung - dt * 3); this.gruppe.rotation.y = this.t * 0.7 + 0.5; this.k.position.y = Math.sin((1 - this.sprung) * Math.PI) * 0.5 * (this.sprung > 0 ? 1 : 0); K.fov = 34; K.position.set(0, 2.7, verh < 1 ? 13.5 : 9.2); K.lookAt(0, 0.8, 0); }
    else { this.gruppe.rotation.y = Math.sin(this.t * 0.35) * 0.12; (this.podest || []).forEach((k, i) => { const u = k.userData; u.fahrer.position.y = 0.56 + Math.abs(Math.sin(this.t * (7 - i) + i)) * (0.24 - i * 0.05); u.fahrer.rotation.z = Math.sin(this.t * (7 - i) + i) * 0.12; }); if (this.letzter) { const u = this.letzter.userData; u.kopf.rotation.x = 0.35 + Math.sin(this.t * 1.5) * 0.05; if (u.laterne) u.laterne.material.color.set(Math.sin(this.t * 7) > 0 ? "#ff2a1c" : "#8c1710"); } if (z() < 0.7) this.teilchen.neu((z() - 0.5) * 14, 7, (z() - 0.5) * 6, (z() - 0.5) * 2, -1, 0, 3.4, 0.16 + z() * 0.1, KONFETTI[Math.floor(z() * 6)], { eckig: true, schwer: 1 }); K.fov = 36; const a = verh < 1 ? 20.5 / Math.max(0.42, verh) : Math.max(19, 35 / verh); K.position.set(1, a * 0.24, a); K.lookAt(1, 1.5, 0); }
    if (seite) K.setViewOffset(verh, 1, seite[0] * verh, seite[1], verh, 1); else K.clearViewOffset(); this.teilchen.stoff.uniforms.hoch.value = 700; this.teilchen.schritt(dt); K.updateProjectionMatrix();
  }
}
