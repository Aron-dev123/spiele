"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – Karts, Köpfe und Gadget-Modelle
   Alles wird aus einfachen Körpern zusammengesetzt und mit Eckpunktfarben zu
   einem Stück verschmolzen, damit das Handy wenig zu zeichnen hat.
   ════════════════════════════════════════════════════════════════════════════ */
const T = THREE, TINTE = "#17131a";
const farbe = (h) => new T.Color(h);

/* Ein eingefärbtes Teil: g = Körper, f = Farbe, p = Ort, r = Drehung, s = Größe */
function teil(g, f, p, r, s) {
  g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "normal") g.deleteAttribute(n);
  const m = new T.Matrix4().compose(new T.Vector3(...(p || [0, 0, 0])), new T.Quaternion().setFromEuler(new T.Euler(...(r || [0, 0, 0]))), new T.Vector3(...(Array.isArray(s) ? s : [s || 1, s || 1, s || 1])));
  g.applyMatrix4(m); const c = farbe(f), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new T.BufferAttribute(a, 3)); return g;
}
const fuegen = (...t) => T.mergeGeometries(t.flat());
const quader = (x, y, z) => new T.BoxGeometry(x, y, z), rund = (x, y, z, r) => new T.RoundedBoxGeometry(x, y, z, 2, r === undefined ? 0.08 : r);
const rohr = (r1, r2, h, n) => new T.CylinderGeometry(r1, r2, h, n || 12), kugel = (r, a, b) => new T.SphereGeometry(r, a || 14, b || 10);

const stufenBild = (() => { const d = new Uint8Array([120, 190, 235, 255]), t = new T.DataTexture(d, 4, 1, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })();
const comic = new T.MeshToonMaterial({ vertexColors: true, gradientMap: stufenBild });
const comicHell = new T.MeshBasicMaterial({ vertexColors: true });
/* Schwarze Umrisslinie: dasselbe Modell, von innen, ein Stück nach außen geschoben */
function umrissStoff(dicke) {
  const m = new T.MeshBasicMaterial({ color: TINTE, side: T.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position + normalize(normal) * ${dicke.toFixed(3)};`); };
  return m;
}
const umriss = umrissStoff(0.035), umrissFein = umrissStoff(0.022);
umrissFein.customProgramCacheKey = () => "fein";

function figur(geo, opt) { const g = new T.Group(), m = new T.Mesh(geo, (opt && opt.stoff) || comic); m.castShadow = true; g.add(m); if (!opt || opt.linie !== false) g.add(new T.Mesh(geo, opt && opt.fein ? umrissFein : umriss)); return g; }

// ─────────────── Gesichter ───────────────
/* Liefert ein quadratisches Bild, dessen eingeschriebener Kreis das Gesicht ist.
   Dasselbe Bild kommt auf den 3D-Kopf, auf die Namensschilder und in die Menüs. */
const Gesichter = {};
function gesicht(f) {
  if (Gesichter[f.id]) return Gesichter[f.id];
  const c = document.createElement("canvas"); c.width = c.height = 256; const G = Gesichter[f.id] = { leinwand: c, textur: null, kopf: null, foto: false, beiWechsel: [] };
  gesichtMalen(c.getContext("2d"), f.kopf || {}); G.textur = new T.CanvasTexture(c); G.textur.colorSpace = T.SRGBColorSpace; G.textur.anisotropy = 4;
  // Der 3D-Kopf bekommt eine eigene Fassung: Fotos laufen dort zum Rand hin in die Hautfarbe aus
  const kc = document.createElement("canvas"); kc.width = kc.height = 256; kc.getContext("2d").drawImage(c, 0, 0); G.kopf = new T.CanvasTexture(kc); G.kopf.colorSpace = T.SRGBColorSpace; G.kopf.anisotropy = 4;
  if (f.bild) {
    const b = new Image(); b.onload = () => {
      const male = (g, [ax, ay, ag]) => { const q = Math.min(b.naturalWidth, b.naturalHeight) * ag, x = klemme(b.naturalWidth * ax - q / 2, 0, b.naturalWidth - q), y = klemme(b.naturalHeight * ay - q / 2, 0, b.naturalHeight - q); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(b, x, y, q, q, 0, 0, 256, 256); }, rund = f.ausschnitt || [0.5, 0.45, 0.9];
      // Direkt von der Festplatte geöffnet (file://) sperrt der Browser Fotos für 3D. Dann bleibt der gezeichnete Kopf.
      const probe = document.createElement("canvas"); probe.width = probe.height = 1; const pg = probe.getContext("2d"); pg.drawImage(b, 0, 0, 1, 1); try { pg.getImageData(0, 0, 1, 1); } catch (e) { console.warn("Foto geht nur über einen Webserver, gezeichneter Kopf bleibt:", f.bild); return; }
      const g = c.getContext("2d"); g.fillStyle = "#fff1d6"; g.fillRect(0, 0, 256, 256); male(g, rund); G.foto = true;   // heller Grund für freigestellte Köpfe G.textur.needsUpdate = true;
      const w = document.createElement("canvas"); w.width = w.height = 256; const wg = w.getContext("2d"), rand = wg.createRadialGradient(128, 128, 84, 128, 128, 127); rand.addColorStop(0, "#000"); rand.addColorStop(1, "rgba(0,0,0,0)"); wg.fillStyle = rand; wg.setTransform(0.94, 0, 0, 1.06, 7, -7); wg.fillRect(-20, -20, 300, 300); wg.setTransform(1, 0, 0, 1, 0, 0); wg.globalCompositeOperation = "source-in"; male(wg, f.kopfAusschnitt || rund);
      const kg = kc.getContext("2d"); kg.fillStyle = (f.kopf && f.kopf.haut) || "#f0c3a0"; kg.fillRect(0, 0, 256, 256); kg.drawImage(w, 0, 0); G.kopf.needsUpdate = true; for (const neu of G.beiWechsel) neu();
    };
    b.onerror = () => console.warn("Foto fehlt, gezeichneter Kopf bleibt:", f.bild); b.src = f.bild;
  }
  return G;
}
function gesichtMalen(g, k) {
  const haut = k.haut || "#f0c3a0", haar = k.haar || "#4a3222", dunkel = "#" + farbe(haut).multiplyScalar(0.62).getHexString();
  g.lineCap = g.lineJoin = "round"; g.fillStyle = haut; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(255,120,90,.22)"; for (const x of [62, 194]) { g.beginPath(); g.ellipse(x, 158, 24, 17, 0, 0, 7); g.fill(); }
  // Bart
  g.fillStyle = haar;
  if (k.bart === "voll") { g.beginPath(); g.moveTo(8, 128); g.quadraticCurveTo(40, 150, 62, 172); g.quadraticCurveTo(128, 148, 194, 172); g.quadraticCurveTo(216, 150, 248, 128); g.lineTo(256, 256); g.lineTo(0, 256); g.fill(); g.fillStyle = haut; g.beginPath(); g.ellipse(128, 196, 40, 20, 0, 0, 7); g.fill(); }
  if (k.bart === "stoppel") { g.save(); g.globalAlpha = 0.32; g.beginPath(); g.moveTo(14, 140); g.quadraticCurveTo(128, 190, 242, 140); g.lineTo(256, 256); g.lineTo(0, 256); g.fill(); g.restore(); }
  // Mund
  g.fillStyle = "#7a2230"; g.strokeStyle = TINTE; g.lineWidth = 5; g.beginPath(); g.moveTo(92, 188); g.quadraticCurveTo(128, 200, 164, 188); g.quadraticCurveTo(156, 224, 128, 224); g.quadraticCurveTo(100, 224, 92, 188); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(98, 191); g.quadraticCurveTo(128, 201, 158, 191); g.lineTo(154, 200); g.quadraticCurveTo(128, 208, 102, 200); g.fill();
  if (k.bart === "schnauzer") { g.fillStyle = haar; g.beginPath(); g.moveTo(128, 164); g.quadraticCurveTo(96, 160, 74, 190); g.quadraticCurveTo(104, 184, 128, 184); g.quadraticCurveTo(152, 184, 182, 190); g.quadraticCurveTo(160, 160, 128, 164); g.fill(); }
  // Augen
  for (const x of [88, 168]) {
    g.fillStyle = "#fff"; g.strokeStyle = TINTE; g.lineWidth = 5; g.beginPath(); g.ellipse(x, 116, 21, 25, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = TINTE; g.beginPath(); g.ellipse(x + (x < 128 ? 4 : -4), 119, 11, 14, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + (x < 128 ? 0 : -8), 113, 4.5, 0, 7); g.fill();
    g.strokeStyle = haar; g.lineWidth = 12; g.beginPath(); g.moveTo(x - 24, x < 128 ? 78 : 86); g.quadraticCurveTo(x, 70, x + 24, x < 128 ? 86 : 78); g.stroke();
  }
  g.strokeStyle = dunkel; g.lineWidth = 7; g.beginPath(); g.moveTo(126, 126); g.quadraticCurveTo(146, 158, 122, 158); g.stroke();
  if (k.brille) { g.strokeStyle = "#1c1c22"; g.lineWidth = 9; for (const x of [86, 170]) { g.beginPath(); g.arc(x, 117, 33, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(119, 112); g.quadraticCurveTo(128, 105, 137, 112); g.moveTo(53, 110); g.lineTo(6, 98); g.moveTo(203, 110); g.lineTo(250, 98); g.stroke(); }
  // Haaransatz (hinten übernimmt der 3D-Kopf)
  g.fillStyle = haar; g.beginPath();
  switch (k.frisur) {
    case "glatze": break;
    case "seite": g.moveTo(0, 116); g.quadraticCurveTo(22, 74, 70, 62); g.quadraticCurveTo(150, 74, 214, 34); g.quadraticCurveTo(238, 74, 256, 112); g.lineTo(256, 0); g.lineTo(0, 0); break;
    case "locken": g.rect(0, 0, 256, 34); for (let i = 0; i < 9; i++) { const a = Math.PI * (1.02 + i * 0.12); g.moveTo(128, 128); g.arc(128 + Math.cos(a) * 112, 134 + Math.sin(a) * 104, 27, 0, 7); } break;
    default: g.moveTo(0, 120); g.quadraticCurveTo(14, 66, 52, 54); g.quadraticCurveTo(128, 34, 204, 54); g.quadraticCurveTo(242, 66, 256, 120); g.lineTo(256, 0); g.lineTo(0, 0);
  }
  g.fill();
  if (k.frisur === "kappe") { g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, 256, 52); g.fillStyle = "#1a7f4c"; g.beginPath(); g.moveTo(14, 60); g.quadraticCurveTo(128, 22, 242, 60); g.lineTo(256, 78); g.quadraticCurveTo(128, 44, 0, 78); g.fill(); }
  if (k.frisur === "muetze") { g.fillStyle = "#c33a6d"; g.fillRect(0, 0, 256, 48); g.fillStyle = "#fff0f6"; g.beginPath(); g.moveTo(0, 74); g.quadraticCurveTo(128, 44, 256, 74); g.lineTo(256, 44); g.quadraticCurveTo(128, 14, 0, 44); g.fill(); }
}

/* Kopf mit Gesicht nach vorn (+z), Radius 0,46 */
function kopfBauen(f) {
  const k = f.kopf || {}, haut = k.haut || "#f0c3a0", haar = k.haar || "#4a3222", R = 0.46, g = new T.Group(), t = [teil(kugel(R, 20, 14), haut), teil(kugel(0.1, 8, 6), haut, [R - 0.01, -0.02, -0.04], null, [0.6, 1.2, 0.9]), teil(kugel(0.1, 8, 6), haut, [-R + 0.01, -0.02, -0.04], null, [0.6, 1.2, 0.9])];
  const kappe = (ph, r) => new T.SphereGeometry(R * r, 20, 10, 0, Math.PI * 2, 0, ph);
  if (k.frisur === "locken") { for (let i = 0; i < 26; i++) { const a = i * 2.4, h = 0.98 - i / 26 * 1.15, q = Math.sqrt(Math.max(0, 1 - h * h)), z = Math.cos(a) * q; if (z > 0.55) continue; t.push(teil(new T.IcosahedronGeometry(0.15, 1), haar, [Math.sin(a) * q * R, h * R, z * R])); } }
  else if (k.frisur === "kappe") t.push(teil(kappe(1.25, 1.07), "#1a7f4c", [0, 0.03, -0.02], [-0.22, 0, 0]), teil(rohr(0.36, 0.36, 0.04, 16), "#1a7f4c", [0, 0.2, 0.36], [0.12, 0, 0], [0.9, 1, 0.8]), teil(kappe(1.75, 1.03), haar, [0, 0, -0.04], [-0.95, 0, 0]));
  else if (k.frisur === "muetze") t.push(teil(kappe(1.4, 1.09), "#c33a6d", [0, 0.02, -0.02], [-0.25, 0, 0]), teil(new T.TorusGeometry(R * 1.02, 0.06, 8, 22), "#fff0f6", [0, 0.1, -0.05], [Math.PI / 2 - 0.25, 0, 0]), teil(new T.IcosahedronGeometry(0.13, 1), "#fff0f6", [0, 0.58, -0.14]));
  else if (k.frisur !== "glatze") t.push(teil(kappe(1.7, 1.06), haar, [0, 0.02, -0.03], [-0.72, 0, 0]), ...(k.frisur === "seite" ? [teil(kugel(0.2, 10, 8), haar, [0.16, 0.42, 0.16], [0, 0, -0.4], [1.5, 0.6, 1])] : [teil(kugel(0.22, 10, 8), haar, [0, 0.42, 0.1], null, [1.4, 0.5, 1.1])]));
  g.add(figur(fuegen(t), { fein: true }));
  const G = gesicht(f), p = new T.SphereGeometry(R * 1.012, 24, 18, 0, Math.PI, 0, Math.PI), o = p.attributes.position, u = p.attributes.uv;
  for (let i = 0; i < o.count; i++) u.setXY(i, o.getX(i) / (2 * R * 1.03) + 0.5, o.getY(i) / (2 * R * 1.03) + 0.5);
  const m = new T.Mesh(p, new T.MeshToonMaterial({ map: G.kopf, gradientMap: stufenBild })); g.add(m); g.scale.set(1, 1.08, 1);
  return g;
}

// ─────────────── Kart ───────────────
let radGeo = null;
function radForm() { return radGeo || (radGeo = fuegen(teil(rohr(0.36, 0.36, 0.32, 16), "#26242b", null, [0, 0, Math.PI / 2]), teil(rohr(0.2, 0.2, 0.34, 10), "#e8e4da", null, [0, 0, Math.PI / 2]), teil(rohr(0.07, 0.07, 0.37, 6), "#8b8790", null, [0, 0, Math.PI / 2]), teil(quader(0.345, 0.32, 0.06), "#a9a5ae"), teil(quader(0.345, 0.06, 0.32), "#a9a5ae"))); }
const RAD_ORTE = [[-0.72, 0.33, 0.78, 0.92], [0.72, 0.33, 0.78, 0.92], [-0.76, 0.38, -0.74, 1.1], [0.76, 0.38, -0.74, 1.1]];

function kartBauen3D(f) {
  const a = f.farbe, b = f.farbe2, form = new T.Shape(); form.moveTo(-0.15, 0.12); form.lineTo(1.18, 0.14); form.quadraticCurveTo(1.36, 0.2, 1.3, 0.32); form.quadraticCurveTo(0.85, 0.62, 0.2, 0.66); form.lineTo(-0.15, 0.6);
  const nase = new T.ExtrudeGeometry(form, { depth: 0.62, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 2, curveSegments: 8 }); nase.translate(0, 0, -0.31); nase.rotateY(-Math.PI / 2);
  const t = [
    teil(rund(1.1, 0.16, 2.0, 0.07), "#34313a", [0, 0.24, 0]), teil(nase, a, [0, 0.12, 0.08]), teil(rund(0.2, 0.05, 1.02, 0.02), b, [0, 0.63, 0.82], [0.37, 0, 0]),
    teil(rund(0.34, 0.3, 1.15, 0.12), a, [-0.56, 0.36, -0.02]), teil(rund(0.34, 0.3, 1.15, 0.12), a, [0.56, 0.36, -0.02]), teil(rund(0.08, 0.1, 0.9, 0.03), b, [-0.73, 0.38, 0]), teil(rund(0.08, 0.1, 0.9, 0.03), b, [0.73, 0.38, 0]),
    teil(new T.CapsuleGeometry(0.09, 1.0, 4, 8), b, [0, 0.27, 1.4], [0, 0, Math.PI / 2]), teil(rund(0.72, 0.72, 0.16, 0.07), "#2a2730", [0, 0.68, -0.5], [-0.16, 0, 0]), teil(rund(0.7, 0.1, 0.62, 0.04), "#2a2730", [0, 0.36, -0.2]),
    teil(rund(0.84, 0.36, 0.46, 0.08), "#6f6b76", [0, 0.44, -0.86]), teil(rund(0.6, 0.12, 0.34, 0.04), a, [0, 0.66, -0.86]),
    teil(rohr(0.095, 0.07, 0.42, 10), "#c9c5cf", [-0.38, 0.36, -1.14], [-1.3, 0, 0]), teil(rohr(0.095, 0.07, 0.42, 10), "#c9c5cf", [0.38, 0.36, -1.14], [-1.3, 0, 0]),
    teil(new T.TorusGeometry(0.17, 0.035, 6, 14), "#1d1b21", [0, 0.8, 0.3], [-0.5, 0, 0]), teil(rohr(0.03, 0.03, 0.4, 6), "#1d1b21", [0, 0.68, 0.42], [-0.95, 0, 0]),
    teil(quader(1.5, 0.07, 0.07), "#4a4650", [0, 0.34, 0.78]), teil(quader(1.5, 0.07, 0.07), "#4a4650", [0, 0.36, -0.74]),
  ];
  if (f.schlusslicht) t.push(teil(rohr(0.025, 0.025, 0.9, 6), "#3a3640", [0.4, 1.0, -0.98]), teil(rohr(0.15, 0.15, 0.06, 8), "#3a3640", [0.4, 1.62, -0.98]), teil(rohr(0.15, 0.17, 0.05, 8), "#3a3640", [0.4, 1.28, -0.98]));
  const g = new T.Group(), rumpf = new T.Group(); g.add(rumpf); rumpf.add(figur(fuegen(t)));
  if (f.schlusslicht) { const l = new T.Mesh(rohr(0.12, 0.14, 0.28, 8), new T.MeshBasicMaterial({ color: "#ff2a1c" })); l.position.set(0.4, 1.45, -0.98); rumpf.add(l); g.userData.laterne = l; }
  // Schild am Heck: Gesicht des Fahrers, damit man von hinten sieht, wen man jagt
  const schild = new T.Mesh(new T.CircleGeometry(0.25, 20), new T.MeshBasicMaterial({ map: gesicht(f).textur })); schild.position.set(0, 0.55, -1.115); schild.rotation.y = Math.PI; rumpf.add(schild);
  const ring = new T.Mesh(teil(new T.TorusGeometry(0.255, 0.035, 6, 22), b), comic); ring.position.copy(schild.position); rumpf.add(ring);
  // Fahrer
  const fahrer = new T.Group(), arm = (x) => [teil(new T.CapsuleGeometry(0.075, 0.3, 3, 8), a, [x * 0.34, 0.27, 0.13], [-1.0, 0, x * 0.25]), teil(kugel(0.09, 8, 6), "#f4f1ea", [x * 0.18, 0.2, 0.38])];
  fahrer.add(figur(fuegen(teil(new T.CapsuleGeometry(0.25, 0.26, 5, 12), a, [0, 0.16, 0], null, [1.12, 1, 0.8]), teil(quader(0.1, 0.46, 0.05), b, [0, 0.18, 0.19]), teil(rohr(0.13, 0.16, 0.14, 10), b, [0, 0.46, 0]), ...arm(1), ...arm(-1)), { fein: true }));
  const kopf = kopfBauen(f); kopf.position.set(0, 0.9, 0.02); fahrer.add(kopf); fahrer.position.set(0, 0.56, -0.2); rumpf.add(fahrer);
  Object.assign(g.userData, { rumpf, fahrer, kopf }); return g;
}
/* Vier Räder als eigene Meshes, nur für die Vorschau im Menü (im Rennen: InstancedMesh) */
function raederDran(g) { for (const [x, y, z, s] of RAD_ORTE) { const r = figur(radForm(), { fein: true }); r.position.set(x, y, z); r.scale.setScalar(s); g.add(r); } return g; }

// ─────────────── Gadgets und Hindernisse ───────────────
const Modelle = {
  viertele: () => fuegen(teil(new T.LatheGeometry([[0, 0], [0.3, 0], [0.32, 0.05], [0.3, 0.1], [0.36, 0.5], [0.38, 0.8], [0.34, 0.8], [0.3, 0.2], [0, 0.2]].map((p) => new T.Vector2(...p)), 16), "#dff3e6"), teil(rohr(0.375, 0.325, 0.5, 16), "#a51534", [0, 0.36, 0]), teil(new T.TorusGeometry(0.2, 0.055, 8, 16), "#3f9b4d", [0.44, 0.42, 0], null, [0.9, 1.15, 1]), teil(rohr(0.33, 0.33, 0.07, 16), "#3f9b4d", [0, 0.03, 0])),
  bierkiste: () => { const t = [teil(quader(1.1, 0.12, 0.8), "#c4202a", [0, 0.06, 0]), teil(quader(1.1, 0.5, 0.08), "#c4202a", [0, 0.3, 0.38]), teil(quader(1.1, 0.5, 0.08), "#c4202a", [0, 0.3, -0.38]), teil(quader(0.08, 0.5, 0.8), "#c4202a", [0.52, 0.3, 0]), teil(quader(0.08, 0.5, 0.8), "#c4202a", [-0.52, 0.3, 0]), teil(quader(0.6, 0.22, 0.02), "#fff3d6", [0, 0.3, 0.425])]; for (const x of [-0.33, 0, 0.33]) for (const z of [-0.19, 0.19]) t.push(teil(rohr(0.13, 0.13, 0.55, 10), "#6b3a14", [x, 0.4, z]), teil(rohr(0.05, 0.12, 0.2, 10), "#6b3a14", [x, 0.77, z]), teil(rohr(0.055, 0.055, 0.06, 8), "#f2c230", [x, 0.89, z])); return fuegen(t); },
  maultasche: () => { const t = [teil(rund(1.05, 0.42, 0.8, 0.2), "#f3dca4", [0, 0.24, 0]), teil(rund(0.62, 0.1, 0.4, 0.05), "#fbeabf", [0, 0.45, 0])]; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; t.push(teil(kugel(0.1, 7, 5), "#eccd86", [Math.cos(a) * 0.62, 0.17, Math.sin(a) * 0.48], null, [1, 0.6, 1])); } for (const [x, z] of [[-0.2, 0.08], [0.18, -0.07], [0.05, 0.13], [-0.08, -0.12]]) t.push(teil(kugel(0.045, 6, 4), "#4d9a3a", [x, 0.51, z], null, [1, 0.4, 1])); return fuegen(t); },
  brezel: () => { const K = class extends T.Curve { getPoint(u) { const a = u * Math.PI * 2, p = [[-0.24, -0.4], [-0.1, -0.1], [0.12, 0.12], [0.42, 0.36], [0.6, 0.12], [0.5, -0.24], [0.2, -0.5], [0, -0.55], [-0.2, -0.5], [-0.5, -0.24], [-0.6, 0.12], [-0.42, 0.36], [-0.12, 0.12], [0.1, -0.1], [0.24, -0.4]], f = u * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)), r = f - i, g = (j) => p[klemme(j, 0, p.length - 1)], c = (n) => { const [p0, p1, p2, p3] = [g(i - 1)[n], g(i)[n], g(i + 1)[n], g(i + 2)[n]]; return 0.5 * (2 * p1 + (p2 - p0) * r + (2 * p0 - 5 * p1 + 4 * p2 - p3) * r * r + (3 * p1 - p0 - 3 * p2 + p3) * r * r * r); }; return new T.Vector3(c(0), -c(1), Math.sin(a * 1.5) * 0.05); } }; const t = [teil(new T.TubeGeometry(new K(), 60, 0.125, 8), "#b4601c")]; for (const [x, y] of [[0.5, 0.2], [0.58, -0.02], [-0.52, 0.18], [-0.56, -0.1], [0.12, 0.5], [-0.2, 0.48], [0.3, 0.42], [0.36, -0.32], [-0.38, -0.32]]) t.push(teil(quader(0.07, 0.07, 0.07), "#fffdf5", [x, y, 0.12], [x * 5, y * 7, 1])); return fuegen(t); },
  spaetzle: () => { const t = [teil(new T.LatheGeometry([[0, 0], [0.3, 0], [0.62, 0.34], [0.66, 0.42], [0.58, 0.4], [0, 0.2]].map((p) => new T.Vector2(...p)), 20), "#3b6fc4"), teil(kugel(0.52, 14, 8), "#f6d765", [0, 0.34, 0], null, [1, 0.55, 1])]; const z = zufallAus(5); for (let i = 0; i < 34; i++) { const a = z() * 6.3, r = Math.sqrt(z()) * 0.48; t.push(teil(new T.CapsuleGeometry(0.045, 0.2 + z() * 0.14, 2, 5), i % 3 ? "#ffe27d" : "#f1c544", [Math.cos(a) * r, 0.62 - r * r * 0.75 + z() * 0.05, Math.sin(a) * r], [1.4 + z() * 0.4, z() * 6, 0])); } return fuegen(t); },
  haeusle: () => { const t = [teil(quader(1, 0.62, 0.8), "#fff4dc", [0, 0.31, 0]), teil(quader(0.22, 0.4, 0.04), "#7a3f1c", [-0.22, 0.2, 0.41]), teil(quader(0.24, 0.22, 0.04), "#8fd0ee", [0.22, 0.36, 0.41])]; const d = new T.Shape(); d.moveTo(-0.52, 0); d.lineTo(0, 0.5); d.lineTo(0.52, 0); const g = new T.ExtrudeGeometry(d, { depth: 0.8, bevelEnabled: false }); t.push(teil(g, "#fff4dc", [0, 0.62, -0.4])); for (const s of [1, -1]) t.push(teil(quader(0.84, 0.1, 0.98), "#c43d24", [s * 0.31, 0.9, 0], [0, 0, -s * 0.766])); t.push(teil(quader(0.16, 0.36, 0.16), "#a24a34", [0.3, 1.05, -0.15])); for (const x of [-0.48, 0, 0.48]) t.push(teil(quader(0.05, 0.62, 0.03), "#5a3418", [x, 0.31, 0.405])); t.push(teil(quader(1, 0.05, 0.03), "#5a3418", [0, 0.6, 0.405])); return fuegen(t); },
  kehrwoche: () => { const t = [teil(rohr(0.045, 0.045, 1.5, 8), "#c98d4b", [0, 1.05, 0]), teil(rund(0.7, 0.16, 0.2, 0.05), "#d8322c", [0, 0.34, 0])]; for (let i = -5; i <= 5; i++) for (const z of [-0.05, 0.05]) t.push(teil(quader(0.05, 0.36, 0.05), i % 2 ? "#f0d489" : "#e0bd62", [i * 0.062, 0.12, z], [z * 2, 0, i * 0.03])); t.push(teil(quader(0.62, 0.42, 0.04), "#ffffff", [0, 1.25, 0.06]), teil(quader(0.5, 0.06, 0.05), "#1c1c22", [0, 1.34, 0.065]), teil(quader(0.36, 0.05, 0.05), "#1c1c22", [0, 1.22, 0.065])); return fuegen(t); },
  stau: () => { const t = [], auto = (x, z, f) => t.push(teil(rund(0.4, 0.2, 0.72, 0.07), f, [x, 0.2, z]), teil(rund(0.34, 0.18, 0.36, 0.07), "#bfe3f2", [x, 0.36, z - 0.03]), teil(rund(0.3, 0.06, 0.3, 0.02), f, [x, 0.45, z - 0.03]), teil(quader(0.42, 0.14, 0.16), "#1d1b21", [x, 0.1, z + 0.22]), teil(quader(0.42, 0.14, 0.16), "#1d1b21", [x, 0.1, z - 0.22]), teil(quader(0.09, 0.07, 0.03), "#ff3a24", [x - 0.13, 0.22, z + 0.36]), teil(quader(0.09, 0.07, 0.03), "#ff3a24", [x + 0.13, 0.22, z + 0.36])); auto(-0.26, 0.42, "#2d7fd6"); auto(0.26, 0.36, "#e6b422"); auto(-0.26, -0.42, "#3aa655"); auto(0.26, -0.46, "#cfd3da"); return fuegen(t); },
  kistle: () => { const t = [teil(rund(1.25, 1.25, 1.25, 0.12), "#f7b52c"), teil(quader(0.26, 1.28, 1.28), "#e2352e"), teil(quader(1.28, 1.28, 0.26), "#e2352e")]; for (const s of [1, -1]) t.push(teil(new T.TorusGeometry(0.2, 0.075, 7, 14), "#e2352e", [s * 0.2, 0.8, 0], [0, 0, s * 0.5], [1.2, 0.8, 1.4])); t.push(teil(kugel(0.12, 8, 6), "#ff6257", [0, 0.72, 0])); return fuegen(t); },
  ente: () => fuegen(teil(kugel(0.42, 12, 8), "#f2ead8", [0, 0.42, 0], null, [0.9, 0.8, 1.35]), teil(new T.ConeGeometry(0.2, 0.4, 7), "#d9cdb2", [0, 0.56, -0.62], [-1.1, 0, 0]), teil(rohr(0.13, 0.16, 0.4, 8), "#f4f4f0", [0, 0.74, 0.4]), teil(kugel(0.24, 10, 8), "#1f7a45", [0, 1.02, 0.44]), teil(rund(0.2, 0.07, 0.3, 0.03), "#f29b1d", [0, 0.98, 0.74]), teil(kugel(0.045, 5, 4), "#111", [0.15, 1.08, 0.6]), teil(kugel(0.045, 5, 4), "#111", [-0.15, 1.08, 0.6]), teil(quader(0.12, 0.05, 0.22), "#f29b1d", [0.14, 0.03, 0.08]), teil(quader(0.12, 0.05, 0.22), "#f29b1d", [-0.14, 0.03, 0.08])),
  fass: () => { const t = [teil(new T.LatheGeometry([[0, -0.85], [0.62, -0.85], [0.78, -0.35], [0.8, 0], [0.78, 0.35], [0.62, 0.85], [0, 0.85]].map((p) => new T.Vector2(...p)), 14), "#a9672d")]; for (const y of [-0.6, -0.25, 0.25, 0.6]) t.push(teil(new T.TorusGeometry(Math.abs(y) > 0.4 ? 0.72 : 0.79, 0.045, 5, 18), "#4a4650", [0, y, 0], [Math.PI / 2, 0, 0])); t.push(teil(kugel(0.11, 6, 5), "#7a1530", [0.8, 0, 0])); const g = fuegen(t); g.rotateX(Math.PI / 2); return g; },
  wildschwein: () => { const t = [teil(kugel(0.6, 12, 9), "#5a4334", [0, 0.78, -0.1], null, [0.85, 0.85, 1.4]), teil(kugel(0.42, 10, 8), "#4c382b", [0, 0.8, 0.72], [0.3, 0, 0], [0.85, 0.9, 1.1]), teil(rohr(0.17, 0.24, 0.36, 9), "#6d5443", [0, 0.66, 1.18], [1.35, 0, 0]), teil(rohr(0.17, 0.17, 0.05, 9), "#c98f84", [0, 0.62, 1.36], [1.35, 0, 0]), teil(quader(0.1, 0.24, 1.3), "#33241b", [0, 1.28, -0.05])]; for (const s of [1, -1]) t.push(teil(new T.ConeGeometry(0.13, 0.28, 6), "#4c382b", [s * 0.24, 1.2, 0.56], [-0.2, 0, -s * 0.3]), teil(new T.ConeGeometry(0.045, 0.24, 6), "#fff8e6", [s * 0.2, 0.72, 1.18], [0.3, 0, -s * 0.5]), teil(kugel(0.055, 5, 4), "#ffdf6b", [s * 0.27, 0.94, 0.98])); for (const [x, z] of [[-0.28, 0.45], [0.28, 0.45], [-0.28, -0.55], [0.28, -0.55]]) t.push(teil(rohr(0.1, 0.07, 0.5, 6), "#33241b", [x, 0.24, z])); return fuegen(t); },
};
const modellSpeicher = {};
const modell = (n) => modellSpeicher[n] || (modellSpeicher[n] = Modelle[n]());

/* Rendert die Gadget-Modelle einmal als Bildchen für die Anzeige */
function gadgetBilder(renderer) {
  const szene = new T.Scene(), kam = new T.PerspectiveCamera(30, 1, 0.1, 20), aus = {}; szene.add(new T.HemisphereLight("#ffffff", "#9a8fa8", 2.4)); const l = new T.DirectionalLight("#ffffff", 2.4); l.position.set(-2, 4, 4); szene.add(l);
  renderer.setPixelRatio(1); renderer.setSize(192, 192, false); renderer.setClearColor(0, 0);
  for (const n of [...Object.keys(GADGETS), "kistle"]) {
    const g = figur(modell(n)); szene.add(g); g.geometry; const geo = modell(n); geo.computeBoundingBox(); geo.computeBoundingSphere(); const s = geo.boundingSphere; g.position.copy(s.center).multiplyScalar(-1);
    const gr = new T.Group(); gr.add(g); gr.rotation.set(n === "brezel" ? 0 : 0.42, n === "brezel" ? -0.25 : n === "kehrwoche" ? -0.3 : -0.55, n === "kehrwoche" ? -0.5 : 0); szene.add(gr); kam.position.set(0, 0, s.radius * 3.75); renderer.render(szene, kam);
    const c = document.createElement("canvas"); c.width = c.height = 192; c.getContext("2d").drawImage(renderer.domElement, 0, 0); aus[n] = c.toDataURL("image/png"); szene.remove(gr);
  }
  return aus;
}
