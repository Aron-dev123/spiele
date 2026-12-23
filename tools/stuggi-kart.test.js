// Tests für „Stuggi Kart“ (stuggi-kart/).
// Ausführen:  node tools/stuggi-kart.test.js            alles
//             node tools/stuggi-kart.test.js logik      nur Rennlogik, ohne Browser
//             node tools/stuggi-kart.test.js browser    nur Oberfläche (braucht Playwright mit Chromium)
//             node tools/stuggi-kart.test.js browser Fotos   nur Tests, deren Name „Fotos“ enthält
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), http = require("node:http"), path = require("node:path"), { pathToFileURL } = require("node:url");
const ORDNER = path.join(__dirname, "..", "stuggi-kart");
const { Rennen, autopilot, DT } = require(path.join(ORDNER, "rennen.js"));   // legt FAHRER, STRECKEN, REGELN … global ab

const logik = [], browser = [];
const rechne = (name, fn) => logik.push({ name, fn }), klicke = (name, fn, opt) => browser.push({ name, fn, opt: opt || {} });

// ── Hilfen für die Rennlogik ──────────────────────────────────────────────
const Gebaut = Object.fromEntries(STRECKEN.map((s) => [s.id, streckeBauen(s)]));
const JEMAND = FAHRER.find((f) => !f.immerDabei).id;   // irgendein Freund ohne festen Platz
const fahrer = (id) => FAHRER.find((f) => f.id === id);
/* Rennt ohne Bild durch. spieler: id oder null, koennen: 0 bis 1 für den Autopiloten, jeSchritt: Beobachter */
function lauf({ ort, stufe = "mittel", runden = 3, spieler = null, koennen = 0.5, saat = 1, jeSchritt }) {
  let a = saat * 7919 + 3; const z = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const rest = FAHRER.filter((f) => f.id !== spieler && !f.schlusslicht); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const feld = [...FAHRER.filter((f) => f.schlusslicht && f.id !== spieler), ...rest]; if (spieler) feld.splice(5, 0, fahrer(spieler));
  const R = new Rennen({ strecke: Gebaut[ort], fahrer: feld, spieler, stufe, runden, saat });
  for (let n = 0; n < 60 * 60 * 25; n++) { R.schritt(spieler && R.spieler.mensch ? autopilot(R, R.spieler, koennen) : null); if (jeSchritt) jeSchritt(R); R.ereignisse.length = 0; if (spieler ? R.phase === "ziel" : R.zieleinlauf >= 1) break; }
  return R;
}
const kart = (R, id) => R.karts.find((k) => k.f.id === id);

// ── Rennlogik ─────────────────────────────────────────────────────────────
rechne("Drei Strecken sind geschlossen, fahrbar und kommen sich selbst nicht zu nahe", () => {
  assert.deepEqual(STRECKEN.map((s) => s.name), ["Wernau", "Fellbach", "Gärtringen"]);
  for (const s of STRECKEN) {
    const S = Gebaut[s.id]; assert.ok(S.laenge > 850 && S.laenge < 1300, `${s.name}: Länge ${S.laenge}`);
    assert.ok(Math.hypot(S.x[0] - S.x[S.n - 1], S.z[0] - S.z[S.n - 1]) < 3, s.name + " ist geschlossen");
    let k = 0, nah = 1e9; for (let i = 0; i < S.n; i++) { k = Math.max(k, Math.abs(S.k[i])); if (i % 5 === 0) for (let j = i + 90; j < S.n - Math.max(0, 90 - i); j += 5) nah = Math.min(nah, Math.hypot(S.x[i] - S.x[j], S.z[i] - S.z[j])); }
    assert.ok(1 / k > 12, `${s.name}: engste Kurve ${(1 / k).toFixed(1)}`); assert.ok(nah > 30, `${s.name}: Abschnitte ${nah.toFixed(0)} auseinander`);
  }
});
rechne("Aron wird in 20 Runden auf jeder Strecke und Stufe Letzter und mindestens 5-mal überrundet", () => {
  for (const s of STRECKEN) for (const stufe of Object.keys(STUFEN)) for (const [spieler, saat] of [[null, 1], [JEMAND, 2]]) {
    const R = lauf({ ort: s.id, stufe, runden: 20, spieler, koennen: 1, saat }), a = kart(R, "aron");
    assert.ok(a.ueberrundet >= 5, `${s.name}/${stufe}: nur ${a.ueberrundet}× überrundet`); assert.equal(a.rang, 8, `${s.name}/${stufe}: Aron auf Platz ${a.rang}`);
  }
});
rechne("Robin gewinnt am häufigsten, Robin und Kusi stehen meistens auf den ersten zwei Plätzen", () => {
  for (const s of STRECKEN) {
    const N = 30, n = { rSieg: 0, r2: 0, k2: 0, kSieg: 0, aLetzter: 0 };
    for (let i = 0; i < N; i++) { const R = lauf({ ort: s.id, saat: 300 + i }), r = kart(R, "robin").rang, k = kart(R, "kusi").rang; n.rSieg += r === 1; n.kSieg += k === 1; n.r2 += r <= 2; n.k2 += k <= 2; n.aLetzter += kart(R, "aron").rang === 8; }
    assert.ok(n.rSieg > n.kSieg && n.rSieg >= N * 0.5, `${s.name}: Robin ${n.rSieg}/${N} Siege, Kusi ${n.kSieg}`);
    assert.ok(n.r2 >= N * 0.8, `${s.name}: Robin ${n.r2}/${N} unter den ersten zwei`); assert.ok(n.k2 >= N * 0.6, `${s.name}: Kusi ${n.k2}/${N} unter den ersten zwei`); assert.equal(n.aLetzter, N, s.name + ": Aron immer Letzter");
  }
});
rechne("Skill gilt nur für den Computer: selbst gefahren ist Aron so schnell wie Robin", () => {
  const zeit = (id) => { let t = 0; for (let i = 0; i < 6; i++) t += Math.min(...lauf({ ort: "wernau", spieler: id, koennen: 1, saat: 20 + i }).spieler.runden); return t / 6; };
  const a = zeit("aron"), r = zeit("robin"); assert.ok(Math.abs(a - r) < 1.2, `Rundenzeit Aron ${a.toFixed(2)}, Robin ${r.toFixed(2)}`);
  const R = lauf({ ort: "wernau", spieler: "aron", koennen: 1, stufe: "leicht", saat: 5 }); assert.ok(R.spieler.rang <= 3, "Mit Aron kann man vorne landen, war Platz " + R.spieler.rang);
});
rechne("Leicht ist leichter als Schwer", () => {
  const platz = (stufe) => { let p = 0; for (const s of STRECKEN) for (let i = 0; i < 5; i++) p += lauf({ ort: s.id, stufe, spieler: JEMAND, koennen: 0.5, saat: 60 + i }).spieler.rang; return p / 15; };
  const l = platz("leicht"), m = platz("mittel"), s = platz("schwer"); assert.ok(l < m && m < s, `Plätze im Schnitt ${l.toFixed(1)} / ${m.toFixed(1)} / ${s.toFixed(1)}`);
});
rechne("Alle acht Gadgets kommen vor und tun etwas", () => {
  const da = new Set(), treffer = new Set(), arten = new Set();
  for (const s of STRECKEN) for (let i = 0; i < 4; i++) lauf({ ort: s.id, runden: 5, stufe: "schwer", spieler: JEMAND, koennen: i % 2 ? 1 : 0.4, saat: 80 + i, jeSchritt: (R) => { for (const e of R.ereignisse) { arten.add(e.art); if (e.art === "gadget") da.add(e.id); if (e.art === "treffer") treffer.add(e.grund); } } });
  assert.deepEqual([...da].sort(), Object.keys(GADGETS).sort());
  for (const g of ["brezel", "maultasche", "kehrwoche", "enten", "faesser", "wildschweine"]) assert.ok(treffer.has(g), "Treffer durch " + g);
  for (const e of ["imStau", "bespritzt", "besenNah", "driftTurbo", "turbofeld", "ueberrundet", "landung"]) assert.ok(arten.has(e), "Ereignis " + e);
});
rechne("Kein Kart verschwindet: Positionen bleiben gültig und neben der Strecke ist Schluss", () => {
  for (const s of STRECKEN) lauf({ ort: s.id, spieler: JEMAND, koennen: 0, saat: 7, jeSchritt: (R) => { for (const k of R.karts) if (!Number.isFinite(k.x + k.y + k.z + k.v + k.h) || Math.abs(k.d) > 40 || k.v > 70) assert.fail(`${s.name}: ${k.f.name} d=${k.d} v=${k.v} y=${k.y}`); } });
});
rechne("Wer nur Gas gibt und nicht lenkt, bleibt nicht für immer hängen", () => {
  const R = new Rennen({ strecke: Gebaut.fellbach, fahrer: FAHRER.slice(0, 8), spieler: JEMAND, stufe: "mittel", runden: 3, saat: 3 }); const nichts = { lenk: 0, drift: false, bremse: false, gadget: false };
  for (let i = 0; i < 60 * 20; i++) { R.schritt(nichts); R.ereignisse.length = 0; }
  const s0 = R.spieler.weg; for (let i = 0; i < 60 * 25; i++) { R.schritt(autopilot(R, R.spieler, 0.5)); R.ereignisse.length = 0; } assert.ok(R.spieler.weg - s0 > 300, "kommt nach dem Unfall wieder in Fahrt, war " + (R.spieler.weg - s0).toFixed(0));
});

// ── Oberfläche ────────────────────────────────────────────────────────────
const TYP = { ".html": "text/html", ".js": "text/javascript", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const WURZEL = path.join(__dirname, "..");
const server = () => new Promise((r) => { const s = http.createServer((q, a) => { const f = path.join(WURZEL, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(WURZEL) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" }); a.end(fs.readFileSync(f)); }).listen(0, "127.0.0.1", () => r({ url: `http://127.0.0.1:${s.address().port}/`, zu: () => s.close() })); });
const HANDY = { viewport: { width: 740, height: 340 }, hasTouch: true, isMobile: true };
const bis = (p, z) => p.waitForFunction((x) => window.TEST && TEST.zustand === x, z, { timeout: 45000 });
/* Zieleinlauf bis zum Endstand abspielen */
const insZiel = (p) => p.evaluate(() => { TEST.vor(1500, 1); for (let i = 0; i < 40 && TEST.zustand === "ziel"; i++) TEST.einBild(0.3); return TEST.zustand; });
/* öffnet das Rennen und hält die Bildschleife an, damit der Test die Zeit bestimmt */
async function insRennen(p, wahl) { await p.waitForFunction(() => window.TEST && TEST.zustand !== "lade", null, { timeout: 45000 }); await p.evaluate((w) => { Object.assign(TEST.Wahl, w); TEST.lauf.halt = true; TEST.rennenLaden(); }, wahl || {}); await bis(p, "flug"); await p.evaluate(() => { TEST.ueberspringen(); TEST.einBild(0.016); }); assert.equal(await p.evaluate(() => TEST.zustand), "rennen"); }

klicke("Kompletter Durchlauf: Fahrer, Strecke, Rennen, Endstand, nochmal", async (p) => {
  await bis(p, "titel"); await p.click("#t-start"); await p.click("[data-id=aron]"); assert.equal(await p.textContent("#f-name"), "Aron"); assert.equal(await p.locator(".kachel").count(), await p.evaluate(() => FAHRER.length));
  await p.click("#f-weiter"); await p.click("#ort-fellbach"); await p.click('#w-stufe [data-wert="leicht"]'); assert.equal(await p.locator(".ort").count(), 3); assert.deepEqual(await p.locator("#w-runden button").allTextContents(), ["3", "5", "10", "20"]);
  await p.click("#s-start"); await bis(p, "flug"); await p.evaluate(() => { TEST.lauf.halt = true; TEST.ueberspringen(); TEST.einBild(0.016); }); assert.equal(await insZiel(p), "ende"); assert.match(await p.textContent("#e-titel"), /^Platz \d in Fellbach$/); assert.equal(await p.locator("#tabelle li").count(), 8); assert.match(await p.textContent("#tabelle li.ich"), /Aron/);
  assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem("stuggi-kart")).rekorde["fellbach-3"].zeit > 60), "Bestzeit gespeichert");
  await p.click("#e-nochmal"); await bis(p, "flug"); assert.equal(await p.evaluate(() => TEST.R.runden), 3);
});
klicke("20 Runden: Endstand zeigt Arons Überrundungen", async (p) => {
  await insRennen(p, { fahrer: "robin", strecke: "wernau", runden: 20 }); assert.equal(await insZiel(p), "ende");
  const letzter = await p.textContent("#tabelle li:last-child"), m = letzter.match(/Aron(\d+)× überrundet/); assert.ok(m && +m[1] >= 5, letzter);
});
klicke("Handy: lenken, driften, bremsen und Gadget per Finger, auch gleichzeitig", async (p) => {
  await insRennen(p, { fahrer: "kusi", strecke: "wernau", runden: 3 }); await p.evaluate(() => TEST.vor(6, 1)); const cdp = await p.context().newCDPSession(p);
  const mitte = async (sel, fx) => { const b = await p.locator(sel).boundingBox(); assert.ok(b && b.width >= 44 && b.height >= 44, sel + " ist groß genug zum Treffen"); return { x: b.x + b.width * (fx === undefined ? 0.5 : fx), y: b.y + b.height / 2 }; };
  const re = { ...(await mitte("#lenk .pad", 0.85)), id: 1 }, li = { ...(await mitte("#lenk .pad", 0.15)), id: 1 }, dr = { ...(await mitte("#k-drift")), id: 2 }, br = { ...(await mitte("#k-bremse")), id: 3 }, ga = { ...(await mitte("#k-gadget")), id: 4 };
  const druck = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints }), stand = () => p.evaluate(() => [Math.sign(TEST.Ein.touchLenk), TEST.Ein.touchDrift, TEST.Ein.touchBremse]);
  await druck("touchStart", [re]); assert.deepEqual(await stand(), [1, false, false]); await druck("touchStart", [dr]); assert.deepEqual(await stand(), [1, true, false], "lenken und driften zugleich");
  await druck("touchMove", [li, dr]); assert.deepEqual(await stand(), [-1, true, false], "Finger rüberziehen wechselt die Richtung"); await druck("touchEnd", [dr]); assert.deepEqual(await stand(), [-1, false, false]); await druck("touchEnd", [li]); assert.deepEqual(await stand(), [0, false, false], "loslassen lenkt geradeaus");
  await druck("touchStart", [br]); assert.deepEqual(await stand(), [0, false, true]); await druck("touchEnd", [br]);
  await p.evaluate(() => { const k = TEST.R.spieler; k.wuerfel = 0; k.dreher = 0; k.turbo = 0; k.gadget = { id: "viertele", n: 1 }; TEST.einBild(1 / 60); }); assert.ok(await p.locator("#k-gadget img").isVisible(), "Gadget steht auf dem Knopf");
  await druck("touchStart", [ga]); await druck("touchEnd", [ga]); assert.deepEqual(await p.evaluate(() => { TEST.einBild(1 / 30); return [TEST.R.spieler.gadget, TEST.R.spieler.turbo > 0]; }), [null, true]);
}, { kontext: HANDY });
klicke("PC: Tasten lenken, driften, setzen Gadgets ein, Esc macht Pause", async (p) => {
  await insRennen(p, { fahrer: JEMAND, strecke: "gaertringen", runden: 5 }); await p.evaluate(() => TEST.vor(6, 1)); const lies = () => p.evaluate(() => { const e = TEST.Ein.lesen(); return [e.lenk, e.drift, e.bremse, e.gadget]; });
  await p.keyboard.down("ArrowLeft"); await p.keyboard.down("Shift"); assert.deepEqual(await lies(), [-1, true, false, false]); await p.keyboard.up("ArrowLeft"); await p.keyboard.up("Shift"); await p.keyboard.down("d"); await p.keyboard.down("s"); assert.deepEqual(await lies(), [1, false, true, false]); await p.keyboard.up("d"); await p.keyboard.up("s"); await p.keyboard.press("Space"); assert.deepEqual(await lies(), [0, false, false, true]); assert.deepEqual(await lies(), [0, false, false, false]);
  await p.keyboard.press("Escape"); assert.ok(await p.isVisible("#pause")); await p.keyboard.press("Escape"); assert.equal(await p.evaluate(() => TEST.zustand), "rennen"); await p.click("#h-pause"); await p.click("#p-ende"); assert.equal(await p.evaluate(() => TEST.zustand), "strecke");
});
klicke("Läuft in Echtzeit ohne Vorspulen und pausiert, wenn die Seite in den Hintergrund geht", async (p) => {
  await bis(p, "titel"); await p.evaluate(() => { TEST.Wahl.strecke = "wernau"; TEST.rennenLaden(); }); await bis(p, "flug"); await p.waitForTimeout(400); await p.mouse.click(400, 200); await bis(p, "rennen"); await p.waitForFunction(() => TEST.R.zeit > 1.5, null, { timeout: 45000 }); assert.ok(await p.evaluate(() => TEST.R.spieler.v > 5), "Gas kommt von selbst");
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); assert.equal(await p.evaluate(() => TEST.zustand), "pause"); const z = await p.evaluate(() => TEST.R.zeit); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => TEST.R.zeit), z);
}, { kontext: { viewport: { width: 640, height: 360 } } });
klicke("Fotos: vorhandenes Bild ersetzt den gezeichneten Kopf, fehlendes nicht; zwölf Freunde passen", async (p) => {
  await bis(p, "titel"); assert.deepEqual(await p.evaluate(() => [gesicht(FAHRER[0]).foto, gesicht(FAHRER[1]).foto]), [true, false]); await p.evaluate(() => TEST.zeige("fahrer")); assert.equal(await p.locator(".kachel").count(), 12);
  const farbe = await p.evaluate(() => [...document.querySelector("[data-id=robin] canvas").getContext("2d").getImageData(96, 96, 1, 1).data]); assert.ok(farbe[1] > 180 && farbe[0] < 60, "Bild ist in der Kachel, war " + farbe);
  await knoepfeImBild(p, "fahrer");
  await insRennen(p, { fahrer: "robin" }); assert.equal(await p.evaluate(() => TEST.R.karts.length), 8);
}, { kontext: HANDY, warnung: /Foto fehlt|404/, vorher: async (p) => {
  await p.route("**/config.js", async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()) + `
    FAHRER.splice(8); for (const f of FAHRER) f.bild = ""; FAHRER[0].bild = "fahrer/probe.svg"; FAHRER[1].bild = "fahrer/gibtsnicht.jpg"; delete FAHRER[0].ausschnitt; delete FAHRER[0].kopfAusschnitt;
    for (let n = 9; n <= 12; n++) FAHRER.push({ id: "probe" + n, name: "Freund " + n, skill: 5, farbe: "#888888", farbe2: "#ffffff", bild: "", kopf: {} });` }); });
  await p.route("**/probe.svg", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#0c0"/></svg>' }));
} });
const GROESSEN = [["kleines Handy quer", 568, 320], ["Handy quer", 844, 390], ["Handy hoch", 375, 667], ["schmales Handy hoch", 320, 568], ["Tablet", 1024, 768], ["PC", 1440, 900]];
/* Jeder sichtbare Knopf eines Schirms muss in jeder Größe ganz im Bild sein und seinen Text fassen */
async function knoepfeImBild(p, schirm, groessen = GROESSEN) {
  for (const [name, w, h] of groessen) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate((an) => document.body.classList.toggle("beruehr", an), w < 1100); await p.waitForTimeout(420);
    const raus = await p.evaluate((s) => { const l = [...document.querySelectorAll(`#${s} button`)].filter((b) => b.offsetParent); return l.length ? l.map((b) => [b, b.getBoundingClientRect()]).filter(([b, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || b.scrollWidth > b.clientWidth + 2).map(([b, r]) => `${b.id || b.textContent} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`) : ["kein Knopf sichtbar"]; }, schirm);
    assert.deepEqual(raus, [], `${schirm} auf ${name} (${w}×${h})`);
  }
}
klicke("Alle Knöpfe sind in sechs Bildschirmgrößen im Bild", async (p) => {
  await bis(p, "titel"); await p.evaluate(() => { TEST.lauf.halt = true; }); for (const s of ["titel", "fahrer", "strecke", "pause", "hilfe"]) { await p.evaluate((x) => TEST.zeige(x), s); await knoepfeImBild(p, s); }
  await insRennen(p, { strecke: "wernau", runden: 3, stufe: "leicht" }); await knoepfeImBild(p, "touch", GROESSEN.slice(0, 5)); assert.equal(await insZiel(p), "ende"); await knoepfeImBild(p, "ende");
}, { kontext: HANDY });
klicke("Alle in config.js eingetragenen Fotos werden geladen", async (p) => { await bis(p, "titel"); await p.waitForFunction(() => FAHRER.every((f) => !f.bild || gesicht(f).foto), null, { timeout: 5000 }); });
klicke("Startet auch direkt von der Festplatte und lädt nichts aus dem Internet", async (p, extern) => { await bis(p, "titel"); assert.deepEqual(extern, []); }, { datei: true, warnung: /Foto geht nur über einen Webserver/ });
klicke("Startseite führt zum Spiel", async (p) => { await p.click('a[href="stuggi-kart/index.html"]'); await p.waitForURL(/stuggi-kart\/index\.html/); await p.waitForFunction(() => document.querySelector("#titel.da"), null, { timeout: 45000 }); }, { seite: "index.html" });

// ── Läufer: Browsertests nebeneinander, drei auf einmal ───────────────────
(async () => {
  const nur = process.argv[2], suche = process.argv[3]; if (suche) for (const l of [logik, browser]) l.splice(0, l.length, ...l.filter((x) => x.name.includes(suche))); let gut = 0; const schlecht = [];
  const einer = async (t, fn) => { const t0 = Date.now(); try { await fn(); gut++; console.log(`  ok    ${t.name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); } catch (e) { schlecht.push(t.name); console.log(`  FEHLT ${t.name}\n        ${String(e.stack || e).split("\n").slice(0, 6).join("\n        ")}`); } };
  if (nur !== "browser") for (const t of logik) await einer(t, async () => t.fn());
  if (nur !== "logik") {
    const { chromium } = require("playwright"), b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), s = await server(), liste = browser.slice();
    const arbeiter = async () => { for (let t; (t = liste.shift());) await einer(t, async () => {
      const k = await b.newContext(t.opt.kontext || { viewport: { width: 960, height: 540 } }), p = await k.newPage(), fehler = [], extern = []; p.on("pageerror", (e) => fehler.push(String(e.stack || e))); p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && !(t.opt.warnung && t.opt.warnung.test(m.text()))) fehler.push(m.text()); }); p.on("request", (r) => { if (!/^(file|data|blob):/.test(r.url()) && !r.url().startsWith(s.url)) extern.push(r.url()); });
      try { if (t.opt.vorher) await t.opt.vorher(p); const q = `?test=1&guete=${4}`; await p.goto(t.opt.seite ? s.url + t.opt.seite : t.opt.datei ? pathToFileURL(path.join(ORDNER, "index.html")).href + q : s.url + "stuggi-kart/index.html" + q); await t.fn(p, extern); if (!t.opt.seite) assert.deepEqual(fehler, [], "Fehler in der Konsole"); } finally { await k.close(); }
    }); };
    await Promise.all([arbeiter(), arbeiter(), arbeiter()]); await b.close(); s.zu();
  }
  console.log(`\n${gut} bestanden, ${schlecht.length} fehlgeschlagen`); process.exit(schlecht.length ? 1 : 0);
})();
