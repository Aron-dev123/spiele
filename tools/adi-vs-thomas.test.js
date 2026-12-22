// Browsertests für „Adi vs. Thomas“ (adi-vs-thomas/index.html).
// Ausführen:  node tools/adi-vs-thomas.test.js        (braucht Playwright mit Chromium)
// Die meisten Tests rechnen die Spiellogik im Browser ohne Bild vor, damit es schnell geht.
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const SEITE = pathToFileURL(path.join(__dirname, "..", "adi-vs-thomas", "index.html")).href;

const tests = [];
const test = (name, fn, opt) => tests.push({ name, fn, opt: opt || {} });

// Läuft in der Seite: kleine Helfer zum Vorspulen
function helfer() {
  TEST_API.lauf.an = false; CONFIG.thomas.blockChance = [0, 0, 0];
  window.S = (sek) => TEST_API.schritte(Math.round(sek * 60));
  window.bis = (fn, max) => { for (let i = 0; i < (max || 30) * 60; i++) { if (fn()) return true; TEST_API.schritte(1); } return false; };
  // Runde ohne Zufall: Thomas greift nicht an, keine Deko, keine Würfe
  window.ruhig = (runde, stufe) => { neuerKampf(stufe || "mittel"); Spiel.kampfBeginnen(runde || 1); K.phase = "kampf"; K.pt = 0; window.still(); return K; };
  window.still = () => { K.th.denk = K.th.spezT = K.gefahrT = K.omaT = 1e9; K.pulliWar = K.baumWar = K.transWar = true; };
  window.halte = (...n) => { Eingabe.leeren(); for (const x of n) Eingabe.gehalten[x] = true; };
  window.abstand = (d) => { K.adi.x = 560; K.th.x = 560 + d; K.adi.blick = 1; K.th.blick = -1; };
}

// ── Ablauf ────────────────────────────────────────────────────────────────
test("Kompletter Durchlauf bis zum Sieg über die Bedienoberfläche", async (p) => {
  assert.ok(await p.isVisible("#menue"));
  assert.equal(await p.getAttribute('[data-stufe="mittel"]', "aria-pressed"), "true", "Bescherung ist vorausgewählt");
  await p.click("#k-start");
  assert.equal(await p.evaluate(() => Spiel.zustand), "intro");
  const dauer = await p.evaluate(() => { let n = 0; while (Spiel.zustand === "intro" && n < 1200) { TEST_API.schritte(1); n++; } return n / 60; });
  assert.ok(dauer > 9 && dauer < 12, "Intro dauert etwa 10 s, war " + dauer);
  for (const r of [1, 2]) {
    const st = await p.evaluate(() => ({ r: K.runde, a: K.adi.energie, t: K.th.energie, phase: K.phase, cd: Object.values(K.adi.cd) }));
    assert.deepEqual(st, { r, a: 100, t: [100, 130][r - 1], phase: "ansage", cd: [0, 0, 0] });
    await p.evaluate(() => { S(2.1); still(); K.th.energie = 2; abstand(165); });
    await p.keyboard.down("k"); await p.evaluate(() => S(.5)); await p.keyboard.up("k");
    assert.equal(await p.evaluate(() => K.th.zustand), "amBoden", "Haken schlägt Thomas nieder");
    if (r === 2) {
      await p.evaluate(() => bis(() => K.phase === "kampf", 12));
      assert.equal(await p.evaluate(() => K.th.energie), 25, "Thomas steht in Runde 2 mit 25 Energie auf");
      await p.evaluate(() => { still(); TEST_API.energie("thomas", 0); });
    }
    await p.evaluate(() => bis(() => K.phase === "fertig", 20));
    if (r < 2) { assert.ok(await p.isVisible("#karte")); assert.equal(await p.textContent("#karteTitel"), "Runde " + (r + 1)); await p.click("#k-weiter"); }
  }
  assert.equal(await p.evaluate(() => Spiel.zustand), "sieg");
  await p.evaluate(() => S(8));
  assert.ok(await p.isVisible("#ende")); assert.equal(await p.textContent("#k-nochmal"), "Nochmal spielen"); assert.match(await p.textContent("#statistik"), /Volltreffer/);
  await p.click("#k-nochmal"); assert.deepEqual(await p.evaluate(() => [Spiel.zustand, K.runde, K.stat.treffer]), ["intro", 1, 0]);
});
test("Intro: Fächerdame und Dämonenmaske liegen auf Armen mit Schulter, Ellenbogen und Hand", async (p) => {
  const e = await p.evaluate(() => {
    TEST_API.lauf.an = false; const l = document.createElement("canvas"); l.width = 1280; l.height = 720; const c = l.getContext("2d", { willReadFrequently: true }), V = { links: 0, oben: 0, breite: 1280, hoehe: 720 }, haut = (x, y) => { const [r, g, b] = c.getImageData(x, y, 1, 1).data; return r > 190 && g > 110 && g < 205 && b > 75 && b < 170 && r - b > 45; };
    nahTattoos(c, 1, 1.9, 5.9, V); const v = 96, w = -96, q = (x, y) => haut(Math.round(738 + x * .8), Math.round(-243 + y * .8)), o = (x, y) => haut(Math.round(v + x * .8), Math.round(w + y * .8));
    return { schulter: o(250, 200), ellenbogen: o(240, 960), unterarmWeg: o(0, 1000), handflaeche: q(262, 1040), finger: [[191, 1150], [247, 1165], [300, 1160], [350, 1125], [100, 1100]].map(([x, y]) => q(x, y)), daneben: q(560, 1150), bilder: ["dame", "maskeNah"].map(n => TATTOOS[n].bild.height > 1000) };
  });
  assert.deepEqual(e, { schulter: true, ellenbogen: true, unterarmWeg: true, handflaeche: true, finger: [true, true, true, true, true], daneben: false, bilder: [true, true] });
});
for (const r of [1, 2]) test("Niederlage in Runde " + r + " führt zu ENTERBT, Revanche startet Runde 1 ohne Intro", async (p) => {
  await p.evaluate((r) => { ruhig(r); TEST_API.energie("adi", 0); bis(() => Spiel.zustand !== "kampf", 25); }, r);
  assert.equal(await p.evaluate(() => Spiel.zustand), "niederlage");
  await p.evaluate(() => S(8)); assert.equal(await p.textContent("#k-nochmal"), "Revanche"); assert.match(await p.textContent("#statistik"), new RegExp("Runde" + r + " von 2"));
  await p.click("#k-nochmal"); assert.deepEqual(await p.evaluate(() => [Spiel.zustand, K.runde, K.adi.energie, K.th.energie, K.stat.treffer]), ["kampf", 1, 100, 100, 0]);
});
test("Adi steht nur einmal pro Runde auf, Thomas nur im Finale", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; ruhig(1); TEST_API.energie("adi", 0); bis(() => K.phase === "zaehlen", 5); for (let i = 0; i < 40 && K.phase === "zaehlen"; i++) { Spiel.irgendwas("finger"); S(1 / 8); } bis(() => K.phase === "kampf", 3); r.nach = K.adi.energie; r.phase = K.phase;
    still(); TEST_API.energie("adi", 0); bis(() => K.phase === "zaehlen", 5); for (let i = 0; i < 100 && K.phase === "zaehlen"; i++) { Spiel.irgendwas("finger"); S(1 / 8); } r.zweites = K.ergebnis && K.ergebnis.sieger;
    ruhig(1); TEST_API.energie("adi", 0); bis(() => K.phase === "zaehlen", 5); for (let i = 0; i < 200 && K.phase === "zaehlen"; i++) { if (i % 8 === 0) Spiel.irgendwas("finger"); S(1 / 8); } r.langsam = K.ergebnis.sieger;
    ruhig(1); TEST_API.energie("thomas", 0); bis(() => K.phase === "ende", 15); r.thomas1 = K.ergebnis.sieger;
    ruhig(2); TEST_API.energie("thomas", 0); bis(() => K.phase === "kampf", 15); r.stand = K.th.energie; still(); TEST_API.energie("thomas", 0); bis(() => K.phase === "ende", 15); r.thomas2 = K.ergebnis.sieger; return r;
  });
  assert.deepEqual(e, { nach: 25, phase: "kampf", zweites: "thomas", langsam: "thomas", thomas1: "adi", stand: 25, thomas2: "adi" });
});
test("Zeitablauf: höherer Prozentwert gewinnt, Gleichstand geht an Thomas", async (p) => {
  const e = await p.evaluate(() => [[60, 70], [50, 70], [50, 65], [100, 130]].map(([a, t]) => { ruhig(2); K.th.wut = 0; K.adi.energie = a; K.th.energie = t; K.zeit = .05; S(.2); return K.ergebnis.sieger; }));
  assert.deepEqual(e, ["adi", "thomas", "thomas", "thomas"]);
});

// ── Fähigkeiten ───────────────────────────────────────────────────────────
test("Dancemoves: 60 % schneller, danach 3 s außer Puste, dann 20 s Abklingzeit", async (p) => {
  const e = await p.evaluate(() => {
    const tempo = () => { K.adi.x = 320; K.adi.vx = 0; K.th.x = 960; halte("rechts"); S(.4); const x = K.adi.x; S(.2); return (K.adi.x - x) / .2; }; const r = {};
    ruhig(1); r.normal = tempo(); aermelReisst(1); K.th.wut = 0; faehigkeitTaste("tanz"); r.musik = Ton.stueckName; r.tanz = tempo() / r.normal; r.wutSteigt = K.th.wut > 5; bis(() => K.adi.faeh.phase === "puste", 7); r.musikDanach = Ton.stueckName; r.puste = tempo() / r.normal; K.adi.ausdauer = 40; halte(); S(.5); r.erholt = K.adi.ausdauer; r.cdVorher = K.adi.cd.tanz; bis(() => !K.adi.faeh, 4); r.cd = K.adi.cd.tanz; S(19.7); r.cdFast = faehigkeitBereit("tanz"); S(.5); r.bereit = faehigkeitBereit("tanz"); return r;
  });
  assert.ok(Math.abs(e.tanz - 1.6) < .05, "Tanz ×" + e.tanz); assert.ok(Math.abs(e.puste - .6) < .05, "Puste ×" + e.puste);
  assert.equal(e.musik, "techno"); assert.equal(e.musikDanach, "kampf1"); assert.equal(e.erholt, 40, "keine Ausdauer-Erholung"); assert.equal(e.cdVorher, 0); assert.ok(e.cd > 19.9 && e.cd <= 20); assert.equal(e.cdFast, false); assert.equal(e.bereit, true); assert.ok(e.wutSteigt);
});
test("Zigarette: 3 s Nebel ohne Wutanstieg, danach sofort volle Wut; 8 s nur eine Hand", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; ruhig(1); abstand(170); aermelReisst(1); faehigkeitTaste("zigarette"); bis(() => K.th.nebel > 0, 2); r.nebel = K.th.nebel; const w0 = K.th.wut; Eingabe.druecke("haken"); S(.1); r.haken = K.adi.zustand; Eingabe.leeren(); Eingabe.druecke("jab"); S(.05); r.jab = K.adi.zustand; Eingabe.leeren(); S(1); thomasSiehtTattoos(); r.wutGleich = K.th.wut <= w0 + .001;
    bis(() => K.th.nebel <= 0, 4); r.wut = K.th.wut; r.wutT = K.th.wutT; r.raucht = !!K.adi.faeh; K.th.wutT = 0; K.th.wut = 0; K.adi.energie = 90; K.adi.unverw = 0; halte("block"); S(.1); K.adi.ausdauer = 100; trefferAdi(10); r.halb = 90 - K.adi.energie; bis(() => !K.adi.faeh, 9); r.cd = K.adi.cd.zigarette;
    ruhig(1); halte("block"); S(.1); trefferAdi(10); r.voll = 100 - K.adi.energie; return r;
  });
  assert.ok(e.nebel > 2.9 && e.nebel <= 3); assert.equal(e.haken, "steht"); assert.equal(e.jab, "jab"); assert.ok(e.wutGleich); assert.ok(e.wut > 99); assert.ok(e.wutT > 5.9); assert.ok(e.raucht); assert.ok(e.cd > 21.9); assert.ok(e.halb > e.voll * 2.5, "Block halb: " + e.halb + " statt " + e.voll);
});
test("Zigarette: benebelter Thomas schlägt oft daneben", async (p) => {
  const n = await p.evaluate(() => { let d = 0; for (let i = 0; i < 200; i++) { ruhig(1); K.th.nebel = 3; schlagStart("jab", 1); if (K.th.daneben) d++; } return d; }); assert.ok(n > 120 && n < 180, "daneben " + n + "/200");
});
test("Cuba Libre: ein Schluck, dann macht genau der nächste Treffer mehr Schaden", async (p) => {
  const e = await p.evaluate(() => {
    const C = CONFIG.faehigkeiten.cuba, r = {}; const schlag = (n) => { abstand(165); setze(K.th, "steht"); K.th.denk = 9; K.adi.ausdauer = 100; const v = K.th.energie; Eingabe.druecke(n); S(.1); Eingabe.leeren(); bis(() => K.adi.zustand === "steht", 2); return +(v - K.th.energie).toFixed(2); };
    for (const n of ["jab", "haken"]) { ruhig(1); r[n] = schlag(n); ruhig(1); abstand(165); faehigkeitTaste("cuba"); r.zustand = K.adi.zustand; Eingabe.druecke(n); S(.3); r.beimTrinken = K.adi.zustand; Eingabe.leeren(); bis(() => K.adi.wumms > 0, 2); r.dauer = +K.uhr.toFixed(1); r.cd = K.adi.cd.cuba; r[n + "Stark"] = schlag(n); r[n + "Danach"] = schlag(n); }
    r.faktor = C.wumms; r.energie = K.adi.energie; return r;
  });
  assert.ok(Math.abs(e.jabStark - e.jab * e.faktor) < .02 && Math.abs(e.hakenStark - e.haken * e.faktor) < .02, JSON.stringify(e)); assert.equal(e.jabDanach, e.jab); assert.equal(e.hakenDanach, e.haken);
  assert.equal(e.zustand, "trinkt"); assert.equal(e.beimTrinken, "trinkt"); assert.ok(e.dauer >= .6 && e.dauer <= .8); assert.ok(e.cd > 24.9); assert.equal(e.energie, 100);
});
test("Cuba Libre: daneben und geblockt verbraucht die Wirkung nicht, nach 10 s ist sie weg", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}, los = (d) => { ruhig(1); abstand(d); faehigkeitTaste("cuba"); bis(() => K.adi.wumms > 0, 2); }, hau = () => { Eingabe.druecke("haken"); S(.1); Eingabe.leeren(); bis(() => K.adi.zustand === "steht", 2); };
    los(500); hau(); r.daneben = K.adi.wumms > 8; abstand(165); setze(K.th, "block", 9); const v = K.th.energie; hau(); r.block = [K.adi.wumms > 7, v - K.th.energie < 3];
    los(500); const t = K.uhr; faehigkeitTaste("cuba"); r.nochmal = K.adi.zustand; faehigkeitTaste("tanz"); r.tanz = K.adi.faeh.art; bis(() => K.adi.wumms <= 0, 12); r.haelt = Math.round(K.uhr - t); return r;
  });
  assert.deepEqual(e, { daneben: true, block: [true, true], nochmal: "steht", tanz: "tanz", haelt: 10 });
});
test("Cuba Libre: jeder Treffer beim Trinken lässt das Glas fallen, die Taste zeigt die Restzeit", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}, taste = () => { TEST_API.zeichnen(); const q = document.getElementById("f-cuba"); return [q.querySelector("em").textContent, q.classList.contains("aktiv")]; };
    ruhig(1); faehigkeitTaste("cuba"); S(.4); trefferAdi(5); S(.1); r.weg = [K.adi.faeh, K.adi.wumms, K.adi.cd.cuba > 24.8]; S(2); r.bleibtWeg = K.adi.wumms;
    ruhig(1); faehigkeitTaste("cuba"); S(.1); r.trinkt = taste(); bis(() => K.adi.wumms > 0, 2); r.voll = taste(); S(3); r.spaeter = taste(); K.adi.wumms = 0; r.danach = taste(); return r;
  });
  assert.deepEqual(e, { weg: [null, 0, true], bleibtWeg: 0, trinkt: ["1", true], voll: ["10", true], spaeter: ["7", true], danach: ["23", false] });
});
test("Es ist immer nur eine Fähigkeit aktiv, jede mit sichtbarer Abklingzeit am Knopf", async (p) => {
  const e = await p.evaluate(() => { const r = {}; ruhig(1); TEST_API.zeichnen(); const kl = (n) => document.getElementById("f-" + n).className; r.start = ["tanz", "zigarette", "cuba"].every(n => kl(n).includes("bereit")); faehigkeitTaste("tanz"); faehigkeitTaste("cuba"); r.art = K.adi.faeh.art; S(1); TEST_API.zeichnen(); r.aktiv = kl("tanz").includes("aktiv"); bis(() => K.adi.faeh.phase === "puste", 7); TEST_API.zeichnen(); r.nachteil = kl("tanz").includes("nachteil"); bis(() => !K.adi.faeh, 4); S(3); TEST_API.zeichnen(); r.zahl = document.querySelector("#f-tanz em").textContent; r.w = +document.getElementById("f-tanz").style.getPropertyValue("--w"); return r; });
  assert.deepEqual([e.start, e.art, e.aktiv, e.nachteil], [true, "tanz", true, true]); assert.match(e.zahl, /^1[78]$/); assert.ok(Math.abs(e.w - .85) < .02);
});
test("Lebensbalken stehen über beiden Köpfen, zeigen die Energie und verschwinden am Boden", async (p) => {
  const e = await p.evaluate(() => {
    const alt = comicText, seh = () => { const l = []; comicText = (...a) => { l.push(a); alt(...a); }; for (let i = 0; i < 40; i++) { l.length = 0; TEST_API.zeichnen(); } comicText = alt; const f = (b, w) => l.filter(a => a[1] === String(w) && Math.abs(a[2] - b.x) < 12).map(a => Math.round(BODEN - a[3])); return [f(K.adi, Math.ceil(K.adi.energie)), f(K.th, Math.ceil(K.th.energie))]; };
    const r = {}; ruhig(2); K.adi.x = 400; K.th.x = 900; K.adi.energie = 71.2; K.th.energie = 113; r.steht = seh(); K.adi.y = 100; r.springt = seh(); K.adi.y = 0; TEST_API.energie("thomas", 0); S(.1); r.boden = seh(); return r;
  });
  assert.equal(e.steht[0].length, 1); assert.equal(e.steht[1].length, 1); assert.ok(e.steht[0][0] > 330 && e.steht[1][0] > 345, JSON.stringify(e)); assert.equal(e.springt[0][0], e.steht[0][0] + 100); assert.equal(e.boden[1].length, 0);
});
for (const n of ["tanz", "zigarette", "cuba"]) test("Sonderfall " + n + ": Rundenende und K.o. mitten in der Fähigkeit", async (p) => {
  const e = await p.evaluate((n) => {
    const r = [], pruefe = (was) => r.push(was + ":" + [K.adi.faeh, K.th.nebel, K.adi.wumms, Ton.stueckName === "techno"].map(x => (x ? 1 : 0)).join(""));
    const los = (runde, d) => { ruhig(runde); abstand(300); faehigkeitTaste(n); S(d); };
    for (const d of n === "tanz" ? [1, 7] : n === "zigarette" ? [.3, 2, 6] : [.5, 2.5]) {
      los(1, d); K.zeit = .01; S(.3); pruefe("zeit"); los(1, d); TEST_API.energie("thomas", 0); bis(() => K.phase === "ende", 12); pruefe("koThomas"); bis(() => K.phase === "fertig", 5); Spiel.karteWeiter(); r.push(Object.values(K.adi.cd).join("") + K.runde);
      los(1, d); TEST_API.energie("adi", 0); S(.2); pruefe("koAdi"); bis(() => Spiel.zustand === "niederlage", 20); r.push(Spiel.zustand);
      los(2, d); TEST_API.energie("thomas", 0); bis(() => K.phase === "kampf", 12); S(.2); r.push("weiter:" + K.phase); S(12);
    }
    if (n === "cuba") { ruhig(1); abstand(165); faehigkeitTaste("cuba"); bis(() => K.adi.wumms > 0, 2); abstand(165); K.th.energie = 1; Eingabe.druecke("haken"); bis(() => K.phase === "ende", 12); pruefe("koMitHaken"); }
    return r;
  }, n);
  for (const x of e) if (/^koAdi/.test(x)) assert.match(x, /:0..0$/, x); else if (/^(zeit|ko)/.test(x)) assert.match(x, /:0000$/, x); else if (/^weiter/.test(x)) assert.equal(x, "weiter:kampf"); else assert.ok(x === "0002" || x === "niederlage", x);
});

// ── Wut und Tattoos ───────────────────────────────────────────────────────
test("Ärmel reißt bei zwei Dritteln und einem Drittel, Pulli verdeckt die Tattoos wieder", async (p) => {
  const e = await p.evaluate(() => { const r = []; ruhig(1); const h = (s) => { K.adi.unverw = 0; trefferAdi(s); r.push(K.adi.aermel); }; h(33); h(1); h(32); h(1); K.dinge.push({ art: "pulli", x: K.adi.x, y: 0, t: 0, w: 0, flug: 0 }); S(.05); r.push(K.adi.aermel, K.adi.pulli); const w = K.th.wut; abstand(400); setze(K.adi, "steht"); Eingabe.druecke("haken"); S(.3); r.push(K.th.wut - w < 1); return r; });
  assert.deepEqual(e, [0, 1, 1, 2, 0, true, true]);
});
test("Haken mit sichtbaren Tattoos hebt die Wut deutlich, volle Leiste gibt 6 s Wut mit 25 % mehr Schaden", async (p) => {
  const e = await p.evaluate(() => { const r = {}; ruhig(1); abstand(400); aermelReisst(1); const w = K.th.wut; Eingabe.druecke("haken"); S(.5); r.plus = K.th.wut - w; trefferAdi(10); r.normal = 100 - K.adi.energie; ruhig(1); wutPlus(100); r.t = K.th.wutT; trefferAdi(10); r.wuetend = 100 - K.adi.energie; bis(() => K.th.wutT <= 0, 7); r.danach = K.th.wut; return r; });
  assert.ok(e.plus > 15); assert.equal(e.normal, 10); assert.equal(e.wuetend, 12.5); assert.equal(e.t, 6); assert.equal(e.danach, 0);
});
test("Thomas blockt nie, bevor man den Schlag sehen konnte", async (p) => {
  const min = await p.evaluate(() => { let m = 9, geblockt = 0; CONFIG.thomas.blockChance = [1, 1, 1]; for (let i = 0; i < 60; i++) { ruhig(2); K.th.denk = 5; abstand(180); Eingabe.druecke("haken"); for (let k = 0; k < 30; k++) { TEST_API.schritte(1); if (K.th.zustand === "block") { geblockt++; m = Math.min(m, K.adi.zt); break; } } } return [m, geblockt]; });
  assert.equal(min[1], 60); assert.ok(min[0] >= .2, "frühester Block nach " + min[0]);
});

// ── Thomas' Spezialangriffe: trifft ohne Gegenmittel, verfehlt mit ────────
const ANGRIFFE = {
  bierbauch: { ohne: () => {}, mit: () => { if (["bauchLauf", "bauchFlug"].includes(K.th.zustand)) halte(K.th.blick > 0 ? "rechts" : "links"); }, ende: "bauchLiegen", start: 620 },
  weizen: { ohne: () => {}, mit: () => { if (["weizenAusholen", "weizenWurf"].includes(K.th.zustand) || K.dinge.some(d => d.art === "weizen")) halte("ducken"); else halte(); }, start: 560 },
  bobbycar: { ohne: () => {}, mit: () => { if (K.th.zustand === "bobbyFahrt" && Math.abs(K.th.x - K.adi.x) < 215 && !window.gesprungen) { window.gesprungen = true; Eingabe.druecke("springen"); } }, ende: "benommen", start: 560 },
  transporter: { ohne: () => {}, mit: () => { const w = K.th.wagen; if (w && !window.gesprungen && Math.abs(w.x - K.adi.x) < 330) { window.gesprungen = true; Eingabe.druecke("springen"); } }, ende: "benommen", start: 640 },
};
for (const [n, A] of Object.entries(ANGRIFFE)) for (const stufe of ["leicht", "mittel", "schwer", "irre"]) test("Angriff " + n + " (" + stufe + "): trifft ohne, verfehlt mit Gegenmittel", async (p) => {
  const e = await p.evaluate(([n, mit, stufe, ende, start]) => {
    const lauf = (fn, seite) => { ruhig(2, stufe); window.gesprungen = false; K.adi.x = seite < 0 ? 1280 - start : start; K.th.x = K.adi.x + seite * 260; const f = eval("(" + fn + ")"); spezialStart(n); let ang = 0, sah = false; const z0 = K.th.zustand; for (let i = 0; i < 60 * 9; i++) { f(); K.th.denk = 9; TEST_API.schritte(1); if (K.th.zustand === z0) ang++; if (K.th.zustand === ende) sah = true; if (K.th.zustand === "steht" && !K.dinge.length && i > 30) break; } return { schaden: +(100 - K.adi.energie).toFixed(1), ang: ang / 60, sah }; };
    return [lauf("()=>{}", 1), lauf(mit, 1), lauf(mit, -1)];
  }, [n, A.mit.toString(), stufe, A.ende || "", A.start]);
  assert.ok(e[0].schaden > 5, "ohne Gegenmittel getroffen"); assert.equal(e[1].schaden, 0, "mit Gegenmittel von links"); assert.equal(e[2].schaden, 0, "mit Gegenmittel von rechts"); if (A.ende) assert.ok(e[1].sah, "danach offen oder benommen");
});
test("Bierbauchklatscher lässt sich auch aus der Ecke vermeiden", async (p) => {
  const e = await p.evaluate(() => { ruhig(1, "schwer"); K.adi.x = X_MIN + 2; K.th.x = X_MIN + 290; spezialStart("bierbauch"); for (let i = 0; i < 300 && K.th.zustand !== "bauchLiegen"; i++) { if (K.th.zustand === "bauchFlug") halte("rechts"); TEST_API.schritte(1); } return [K.th.zustand, K.adi.energie]; }); assert.deepEqual(e, ["bauchLiegen", 100]);
});
test("Ganze Ringbreite: Bierbauch, Glas und Bobbycar reichen von Ecke zu Ecke, Thomas läuft hinterher", async (p) => {
  const e = await p.evaluate(() => { const r = {}; for (const n of ["bierbauch", "weizen", "bobbycar"]) for (const s of [-1, 1]) { ruhig(2); K.adi.x = s < 0 ? X_MIN : X_MAX; K.th.x = s < 0 ? X_MAX : X_MIN; spezialStart(n); bis(() => K.adi.energie < 100, 7); r[n + s] = K.adi.energie < 100; } ruhig(1); K.adi.x = X_MIN; K.th.x = X_MAX; const x = K.th.x; S(1); r.weit = x - K.th.x > 160; ruhig(1); K.adi.x = X_MIN; K.th.x = X_MIN + 350; S(.6); r.nah = K.th.x > X_MIN + 260; return r; });
  for (const k in e) assert.ok(e[k], k);
});
test("Transporter: Sprungfenster über eine halbe Sekunde breit, Adi landet auf dem Dach und fährt mit", async (p) => {
  const e = await p.evaluate(() => [160, 250, 350, 450, 550].map(d => { ruhig(2); K.adi.x = 640; K.th.x = 900; spezialStart("transporter"); bis(() => K.th.wagen && Math.abs(K.th.wagen.x - K.adi.x) < d, 6); Eingabe.druecke("springen"); const surf = bis(() => K.th.wagen && K.th.wagen.surf, 1.5); bis(() => K.th.zustand === "benommen", 5); return [surf, K.adi.energie]; }));
  assert.deepEqual(e, Array(5).fill([true, 100]));
});
test("Transporter kommt in jeder Runde genau einmal, wenn Thomas unter 40 % fällt, in Runde 1 schwächer", async (p) => {
  const e = await p.evaluate(() => { const lauf = (n) => { const r = {}; ruhig(n); K.transWar = false; abstand(300); K.th.energie = K.th.max * .41; S(.3); r.vorher = K.transWar; K.th.energie = K.th.max * .39; S(.3); r.war = K.transWar; r.z = K.th.zustand; bis(() => K.th.zustand === "steht", 12); let z = 0; for (let i = 0; i < 600; i++) { TEST_API.schritte(1); if (K.th.zustand === "transWeg") z++; } r.nochmal = z; ruhig(n); spezialStart("transporter"); bis(() => K.adi.energie < 100, 8); r.schaden = Math.round(100 - K.adi.energie); return r; }; return [lauf(1), lauf(2)]; });
  assert.deepEqual(e, [14, 28].map(schaden => ({ vorher: false, war: true, z: "transWeg", nochmal: 0, schaden })));
});
test("Spezialangriffe erscheinen erst ab ihrer Runde", async (p) => {
  const e = await p.evaluate(() => [1, 2].map(r => { const s = new Set(); for (let i = 0; i < 40; i++) { ruhig(r); spezialStart(); s.add(K.th.letzterSp); } return [...s].sort().join(); })); assert.deepEqual(e, ["bierbauch,weizen", "bierbauch,bobbycar,weizen"]);
});

// ── Deko und Familie ──────────────────────────────────────────────────────
test("Deko-Gefahren warnen etwa eine Sekunde, treffen auch Thomas und sind vermeidbar", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; const lauf = (art, vor, tick) => { ruhig(2); gefahrStart(art); vor(); const w = K.gefahr.d; for (let i = 0; i < 60 * 9 && K.gefahr; i++) { if (tick) tick(); K.th.denk = 1e9; TEST_API.schritte(1); } return [+(100 - K.adi.energie).toFixed(1), +(K.th.max - K.th.energie).toFixed(1), w]; };
    r.kugelnAdi = lauf("kugeln", () => { K.gefahr.seite = -1; K.adi.x = 500; K.th.x = 800; }); r.kugelnSprung = lauf("kugeln", () => { K.gefahr.seite = -1; K.adi.x = 500; K.th.x = 800; }, () => { if (K.gefahr.kugeln.some(k => !k.weg && k.x < K.adi.x && K.adi.x - k.x < 95) && K.adi.y === 0) { Eingabe.leeren(); Eingabe.druecke("springen"); } });
    r.funkenBeide = lauf("funken", () => { K.gefahr.seite = 1; K.adi.x = RING_R - 233; K.th.x = RING_R - 53; }); r.funkenAdi = lauf("funken", () => { K.gefahr.seite = -1; K.adi.x = RING_L + 50; K.th.x = 800; });
    r.baumAdi = lauf("baum", () => { K.gefahr.x = 500; K.adi.x = 500; K.th.x = 900; }); r.baumWeg = lauf("baum", () => { K.gefahr.x = 500; K.adi.x = 500; K.th.x = 900; }, () => halte("links")); r.baumThomas = lauf("baum", () => { K.gefahr.x = 700; K.adi.x = 500; K.th.x = 700; }); return r;
  });
  assert.ok(e.kugelnAdi[0] >= 5 && e.kugelnAdi[1] >= 5, "Kugeln " + e.kugelnAdi); assert.equal(e.kugelnSprung[0], 0, "drübergesprungen"); assert.deepEqual(e.funkenBeide.slice(0, 2), [0, 7]); assert.equal(e.funkenAdi[0], 7); assert.equal(e.baumAdi[0], 15); assert.equal(e.baumWeg[0], 0); assert.equal(e.baumThomas[1], 15); assert.equal(e.baumThomas[0], 0);
  for (const k in e) assert.ok(e[k][2] >= .9 && e[k][2] <= 1.4);
});
test("Gefahren erst ab Runde 2, immer nur eine, Christbaum nur einmal", async (p) => {
  const e = await p.evaluate(() => [1, 2].map(r => { const s = {}; for (let j = 0; j < 3; j++) { ruhig(r); K.gefahrT = 3; K.baumWar = false; let war = null; for (let i = 0; i < 60 * 80; i++) { K.adi.energie = 100; K.th.energie = K.th.max; TEST_API.schritte(1); if (K.gefahr && K.gefahr !== war) s[K.gefahr.art] = (s[K.gefahr.art] || 0) + 1; war = K.gefahr; } } return s; }));
  assert.deepEqual(e[0], {}); assert.ok(e[1].kugeln && e[1].funken); assert.equal(e[1].baum, 3);
});
test("Plätzchen: wer zuerst da ist, bekommt Energie; Thomas läuft hin. Pulli kommt einmal pro Runde", async (p) => {
  const e = await p.evaluate(() => { const r = {}; ruhig(1); K.adi.energie = 50; K.dinge.push({ art: "keks", sorte: 0, x: K.adi.x, y: 0, t: 0, w: 0, flug: 0 }); S(.05); r.adi = K.adi.energie; ruhig(1); K.adi.x = 340; K.th.x = 700; K.th.energie = 50; K.th.denk = 1; K.dinge.push({ art: "keks", sorte: 0, x: 900, y: 0, t: 0, w: 0, flug: 0 }); bis(() => K.th.energie > 50, 4); r.thomas = K.th.energie; ruhig(2); K.pulliWar = false; let n = 0, w = 0; for (let i = 0; i < 60 * 85; i++) { TEST_API.schritte(1); const d = K.dinge.filter(d => d.art === "pulli").length; if (d > w) n++; w = d; } r.pullis = n; return r; });
  assert.deepEqual(e, { adi: 56, thomas: 56, pullis: 1 });
});

test("Vierte Stufe „Rauchen am Esstisch“: im Menü wählbar, wird gemerkt, Thomas meckert und haut härter zu", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; Spiel.insMenue(); const k = [...document.querySelectorAll("#stufen button")]; r.namen = k.map(b => b.querySelector("b").textContent); k[3].click(); r.gewaehlt = [Spiel.stufe, k[3].getAttribute("aria-pressed"), localStorage.getItem("advt-stufe")];
    r.passt = k.every(b => { const q = document.createRange(); q.selectNodeContents(b.querySelector("b")); const t = q.getBoundingClientRect(), z = b.querySelector("small").getBoundingClientRect(); return z.left - t.right > 6 && z.right < b.getBoundingClientRect().right; }) && document.querySelector("#menue .mitte").offsetTop + document.querySelector("#menue .mitte").offsetHeight <= 712;
    neuerKampf(Spiel.stufe); Spiel.kampfBeginnen(1); const alt = Blasen.sprich, l = []; Blasen.sprich = function (wer, was, ...a) { l.push(was); return alt.call(this, wer, was, ...a); }; S(2.2); Blasen.sprich = alt; r.spruch = l.includes("thomasEsstisch");
    const schaden = (s) => { ruhig(1, s); trefferAdi(10); return Math.round(100 - K.adi.energie); }; r.schaden = ["leicht", "mittel", "schwer", "irre"].map(schaden); r.alleDa = Object.keys(CONFIG.schwierigkeit).every(s => CONFIG.ulti.adi.ausweichen[s] > 0); return r;
  });
  assert.deepEqual(e, { namen: ["Stille Nacht", "Bescherung", "Enterbungsgefahr", "Rauchen am Esstisch"], gewaehlt: ["irre", "true", "irre"], passt: true, spruch: true, schaden: [7, 10, 13, 20], alleDa: true });
});

// ── Ultis ─────────────────────────────────────────────────────────────────
test("Adis Ulti: trifft hart, lässt sich ausweichen, geht einmal pro Runde", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}, wurf = (vor, chance) => { ruhig(1); abstand(400); CONFIG.ulti.adi.ausweichen.mittel = chance; vor(); ultiTaste(); r.steht = !!K.ultiBild; const z = K.zeit; S(.5); r.haelt = K.zeit === z; let duckt = false; bis(() => { duckt = duckt || K.th.zustand === "weicht"; return !K.dinge.some(d => d.art === "packung") && !K.adi.ulti; }, 6); return [Math.round(100 - K.th.energie), K.th.zustand, duckt]; };
    r.frei = wurf(() => {}, 1); r.pech = wurf(() => {}, 0); r.nebel = wurf(() => { K.th.nebel = 9; }, 1); r.schlag = wurf(() => { setze(K.th, "hakenAn", 9); }, 1); r.block = wurf(() => { setze(K.th, "block", 9); }, 0); r.bobby = wurf(() => { setze(K.th, "bobbyHupe", 9); K.th.sp = {}; }, 1);
    abstand(300); setze(K.th, "steht"); S(1); ultiTaste(); r.nochmal = K.adi.zustand; TEST_API.energie("thomas", 0); bis(() => K.phase === "fertig", 15); Spiel.karteWeiter(); r.runde2 = [K.runde, K.adi.ulti, K.th.ulti]; return r;
  });
  const treffer = [28, "benommen", false]; assert.deepEqual(e, { steht: true, haelt: true, frei: [0, "steht", true], pech: treffer, nebel: treffer, schlag: treffer, block: treffer, bobby: treffer, nochmal: "steht", runde2: [2, true, true] });
});
test("Adis Ulti: beim Ausholen unverwundbar, nicht beim Trinken, mit glühenden Fäusten und Zigarette möglich, K.o. möglich", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; CONFIG.ulti.adi.ausweichen.mittel = 0; ruhig(1); abstand(300); ultiTaste(); bis(() => !K.ultiBild, 2); S(.2); trefferAdi(20, { schwer: true }); r.schutz = K.adi.energie; bis(() => !K.adi.ulti, 2); r.geworfen = !K.adi.ulti;
    ruhig(1); faehigkeitTaste("cuba"); S(.5); ultiTaste(); r.trinkt = [K.adi.zustand, K.adi.ulti]; bis(() => K.adi.wumms > 0, 3); abstand(300); ultiTaste(); r.wurf = K.adi.zustand; TEST_API.zeichnen(); bis(() => K.adi.zustand === "steht" && !K.dinge.length, 4); r.schaden = Math.round(100 - K.th.energie); r.nochDa = K.adi.wumms > 0;
    ruhig(1); faehigkeitTaste("zigarette"); S(1); ultiTaste(); r.kippe = K.adi.zustand; TEST_API.zeichnen();
    ruhig(1); abstand(300); K.th.energie = 20; ultiTaste(); bis(() => K.phase === "ende", 15); r.ko = K.ergebnis.sieger; return r;
  });
  assert.deepEqual(e, { schutz: 100, geworfen: true, trinkt: ["trinkt", true], wurf: "ultiWurf", schaden: 28, nochDa: true, kippe: "ultiWurf", ko: "adi" });
});
test("Thomas’ Freistoß: springen hilft auf jeder Stufe, stehen und ducken nicht, blocken nur halb", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}; const lauf = (stufe, x, tick) => { ruhig(1, stufe); K.adi.x = x; K.th.x = x > 640 ? x - 200 : x + 200; ultiThomas(); let t = 0, ball = false; for (let i = 0; i < 60 * 9; i++) { halte(); const b = K.dinge.find(d => d.art === "ball"); if (b) ball = true; if (b && (b.jetzt || t)) t += 1 / 60; if (tick) tick(t); K.th.denk = 1e9; TEST_API.schritte(1); if (K.th.zustand !== "steht") r["dann" + stufe] = K.th.zustand; if (ball && !b) break; } halte(); return Math.round(100 - K.adi.energie); };
    r.steht = lauf("mittel", 640); r.jubel = r.dannmittel; r.duckt = lauf("mittel", 640, () => halte("ducken")); r.block = lauf("mittel", 640, () => halte("block")); r.trikot = K.th.trikot;
    for (const s of ["leicht", "mittel", "schwer", "irre"]) for (const [n, x] of [["mitte", 640], ["nah", 700], ["links", X_MIN], ["rechts", X_MAX]]) { let war = false; r[s + n] = lauf(s, x, (t) => { if (t > (s === "leicht" ? .1 : .3) && !war) { war = true; Eingabe.puffer.springen = Eingabe.zeit + .1; } }); }
    r.offen = r.dannmittel; delete r.dannleicht; delete r.dannmittel; delete r.dannschwer; delete r.dannirre; return r;
  });
  assert.deepEqual(e, { steht: 28, jubel: "ultiJubel", duckt: 28, block: 14, trikot: true, leichtmitte: 0, leichtnah: 0, mittelnah: 0, schwernah: 0, leichtlinks: 0, leichtrechts: 0, mittelmitte: 0, mittellinks: 0, mittelrechts: 0, schwermitte: 0, schwerlinks: 0, schwerrechts: 0, irremitte: 0, irrenah: 0, irrelinks: 0, irrerechts: 0, offen: "benommen" });
});
test("Thomas’ Freistoß: starker Treffer und Packung unterbrechen ihn, benebelt schießt er drüber", async (p) => {
  const e = await p.evaluate(() => {
    const r = {}, bisAnlauf = () => { ruhig(1); abstand(300); ultiThomas(); bis(() => K.th.zustand === "ultiAnlauf", 6); }; bisAnlauf(); r.ball = K.dinge.filter(d => d.art === "ball").length; K.adi.wumms = 5; trefferThomas(2.5, "jab"); r.cuba = K.th.zustand; bis(() => !K.dinge.length, 4); r.ballWeg = K.dinge.length; r.heil1 = K.adi.energie;
    bisAnlauf(); const d = { art: "packung", h: 230 }; packungTrifft(d, 1); r.packung = K.th.zustand; bis(() => !K.dinge.length, 4); r.heil2 = K.adi.energie;
    bisAnlauf(); K.th.nebel = 9; bis(() => K.dinge.some(d => d.phase === "fliegt"), 4); bis(() => !K.dinge.length, 4); r.nebel = K.adi.energie; return r;
  });
  assert.deepEqual(e, { ball: 1, cuba: "getroffen", ballWeg: 0, heil1: 100, packung: "benommen", heil2: 100, nebel: 100 });
});
test("Thomas’ Freistoß kommt von selbst, genau einmal pro Runde, nie zusammen mit Deko-Gefahr, Trikot nur in dieser Runde", async (p) => {
  const e = await p.evaluate(() => [1, 2].map(n => { ruhig(n); const vorher = K.th.trikot; K.th.denk = .1; K.transWar = true; K.gefahrT = 4; const max = K.th.max; let mal = 0, zusammen = 0, war = false, frueh = false; for (let i = 0; i < 60 * 85; i++) { K.adi.energie = 100; K.th.energie = max * (K.uhr < 12 ? .9 : .6); K.adi.unverw = 1; TEST_API.schritte(1); const da = ultiLaeuft(); if (da && !war) { mal++; if (K.uhr < 12) frueh = true; } war = da; if (da && K.gefahr) zusammen++; } return [vorher, mal, zusammen, frueh, K.th.trikot]; }));
  assert.deepEqual(e, [[false, 1, 0, false, true], [false, 1, 0, false, true]]);
});
test("Testament bei Adis Niederlage: kein Weizenlager mehr", async (p) => {
  const e = await p.evaluate(() => { neuerKampf("mittel"); Spiel.enden("niederlage"); S(2.5); const alt = stift.fillText, l = []; stift.fillText = function (t, ...a) { l.push(t); return alt.call(this, t, ...a); }; TEST_API.zeichnen(); stift.fillText = alt; return l; });
  assert.ok(e.includes("Das Haus") && e.includes("TM Tours")); assert.ok(!e.some(t => /lager/i.test(t)), e.join());
});
test("Ultis und Rundenende: Zeitablauf und K.o. mittendrin räumen Ball und Packung auf", async (p) => {
  const e = await p.evaluate(() => {
    const r = []; for (const wer of ["adi", "thomas"]) for (const d of [.3, 1.2, 2, 2.9, 3.5]) for (const was of ["zeit", "koThomas", "koAdi"]) {
      ruhig(1); abstand(400); TEST_API.ulti(wer); K.th.denk = 1e9; for (let i = 0; i < d * 60; i++) TEST_API.schritte(1); if (K.phase !== "kampf") { r.push(wer + d + was + " " + K.phase); continue; }
      if (was === "zeit") K.zeit = .01; else TEST_API.energie(was === "koAdi" ? "adi" : "thomas", 0); for (let i = 0; i < 60 * 14 && K && !Spiel.karteOffen && Spiel.zustand === "kampf"; i++) { TEST_API.schritte(1); if (i % 40 === 0) TEST_API.zeichnen(); }
      if (Spiel.karteOffen) { Spiel.karteWeiter(); if (K.th.trikot || K.th.y || K.ultiBild || !K.adi.ulti || K.dinge.length) r.push("Rest nach " + wer + d + was); } else if (Spiel.zustand !== "niederlage") r.push("hängt " + wer + d + was + Spiel.zustand);
    } return r; });
  assert.deepEqual(e, []);
});
test("Sonnenbrille sitzt nur während der Dancemoves auf der Nase", async (p) => {
  const e = await p.evaluate(() => { const alt = kopfAdi, r = []; const auf = () => { let w; kopfAdi = (c, o) => { w = o.brilleAuf; alt(c, o); }; TEST_API.zeichnen(); kopfAdi = alt; return w; }; ruhig(1); r.push(auf()); faehigkeitTaste("tanz"); S(1); r.push(auf()); S(5.5); r.push(K.adi.faeh.phase, auf()); return r; });
  assert.deepEqual(e, [0, 1, "puste", 0]);
});

// ── Vollbild ──────────────────────────────────────────────────────────────
test("Vollbild: Start blendet die Browserleiste aus, Verlassen pausiert, Abschalten wird gemerkt", async (p) => {
  const voll = () => p.evaluate(() => !!document.fullscreenElement); assert.equal(await p.textContent("#k-voll"), "Vollbild"); await p.click("#k-start"); await p.waitForFunction(() => document.fullscreenElement); await p.evaluate(() => { Spiel.kampfBeginnen(1); K.phase = "kampf"; }); await p.evaluate(() => document.exitFullscreen()); await p.waitForSelector("#pause.an"); await p.click("#k-fortsetzen"); await p.waitForFunction(() => document.fullscreenElement);
  await p.keyboard.press("p"); await p.waitForSelector("#pause.an"); assert.ok(await voll(), "P pausiert ohne das Vollbild zu verlassen"); assert.equal(await p.textContent("#k-vollPause"), "Fenster"); await p.click("#k-vollPause"); await p.waitForFunction(() => !document.fullscreenElement); await p.click("#k-fortsetzen"); await p.waitForTimeout(200); assert.equal(await voll(), false, "bleibt aus"); assert.equal(await p.evaluate(() => localStorage.getItem("advt-vollbild")), "0");
});
test("Vollbild am iPhone: Anleitung für den Home-Bildschirm, Start geht trotzdem, als App kein Knopf", async (p) => {
  await p.evaluate(() => { for (const n of ["requestFullscreen", "webkitRequestFullscreen"]) Object.defineProperty(Element.prototype, n, { value: undefined, configurable: true }); }); await p.tap("#k-voll"); assert.ok(await p.isVisible("#vollhilfe")); await p.tap("#k-vollZu"); assert.ok(await p.isVisible("#menue"));
  await p.tap("#k-start"); assert.equal(await p.evaluate(() => Spiel.zustand), "intro"); await p.evaluate(() => { Spiel.insMenue(); Object.defineProperty(navigator, "standalone", { value: true, configurable: true }); Vollbild.zeigen(); }); assert.equal(await p.isVisible("#k-voll"), false);
}, { touch: true, w: 844, h: 390 });
test("Handy: Ulti geht durch Tippen, aber nicht durch Hinüberrutschen vom Springen", async (p, ctx) => {
  await p.evaluate(() => { document.body.classList.remove("tastatur"); ruhig(1); }); const m = async (id) => { const b = await p.locator(id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, cdp = await ctx.newCDPSession(p), sende = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts }), U = await m("#f-ulti"), J = await m("#t-springen"), z = () => p.evaluate(() => K.adi.zustand);
  await sende("touchStart", [J]); await sende("touchMove", [U]); assert.equal(await z(), "steht"); await sende("touchEnd", []); await sende("touchStart", [U]); assert.equal(await z(), "ultiWurf"); await sende("touchEnd", []);
}, { touch: true, w: 844, h: 390 });

// ── Bedienung ─────────────────────────────────────────────────────────────
test("Tastatur: alle Tasten wirken, Esc pausiert", async (p) => {
  await p.evaluate(() => ruhig(1));
  for (const [t, n] of [["a", "links"], ["ArrowLeft", "links"], ["d", "rechts"], ["ArrowRight", "rechts"], ["s", "ducken"], ["ArrowDown", "ducken"], ["l", "block"], ["w", "springen"], ["ArrowUp", "springen"], ["j", "jab"], ["k", "haken"]]) { await p.keyboard.down(t); assert.ok(await p.evaluate(n => Eingabe.gehalten[n], n), t); await p.keyboard.up(t); assert.ok(!(await p.evaluate(n => Eingabe.gehalten[n], n)), t + " losgelassen"); }
  for (const [t, n] of [["1", "tanz"], ["2", "zigarette"], ["3", "cuba"], ["4", "ulti"], ["u", "ulti"]]) { await p.evaluate(() => ruhig(1)); await p.keyboard.press(t); assert.equal(await p.evaluate(() => (K.adi.faeh ? K.adi.faeh.art : K.adi.zustand === "ultiWurf" ? "ulti" : null)), n); }
  await p.keyboard.press("Escape"); assert.ok(await p.isVisible("#pause")); const z = await p.evaluate(() => { const z = K.zeit; S(1); return K.zeit === z; }); assert.ok(z, "Uhr steht"); await p.keyboard.press("Escape"); assert.ok(!(await p.isVisible("#pause")));
});
test("Handy: drei Finger gleichzeitig, Rutschen von links nach rechts, nichts scrollt", async (p, ctx) => {
  await p.evaluate(() => { document.body.classList.remove("tastatur"); ruhig(1); }); const m = async (id) => { const b = await p.locator(id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const L = await m("#t-links"), R = await m("#t-rechts"), B = await m("#t-block"), J = await m("#t-jab"), cdp = await ctx.newCDPSession(p), sende = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i })) }); const geh = () => p.evaluate(() => Object.keys(Eingabe.gehalten).filter(k => Eingabe.gehalten[k]).sort().join());
  await sende("touchStart", [L]); assert.equal(await geh(), "links"); await sende("touchStart", [L, B]); await sende("touchStart", [L, B, J]); assert.equal(await geh(), "block,jab,links"); await sende("touchMove", [R, B, J]); assert.equal(await geh(), "block,jab,rechts"); await sende("touchEnd", []); assert.equal(await geh(), "");
  const T = await m("#f-tanz"); await sende("touchStart", [T]); await sende("touchEnd", []); assert.equal(await p.evaluate(() => K.adi.faeh.art), "tanz");
  assert.deepEqual(await p.evaluate(() => [scrollX, scrollY, visualViewport.scale]), [0, 0, 1]);
}, { touch: true });
for (const [n, w, h, rand] of [["iPhone", 844, 390, 47], ["iPhone in Safari", 844, 331, 59], ["iPhone SE", 667, 375, 0], ["iPhone Pro Max", 932, 430, 59], ["iPad", 1024, 768, 0]]) test("Tasten auf " + n + ": groß genug, im Bild, ohne Überlappung, neben den Boxern", async (p) => {
  // sichere Ränder (Kamerainsel, Home-Balken) nachstellen, weil der Testbrowser keine hat
  if (rand) await p.addStyleTag({ content: ":root { --sl: " + rand + "px !important; --sr: " + rand + "px !important; --su: 21px !important; }" });
  await p.evaluate(() => { document.body.classList.remove("tastatur"); ruhig(1); anpassen(); });
  const r = await p.evaluate(() => { const l = [...document.querySelectorAll("#tasten [data-taste], #pauseTaste")].map(e => { const q = e.getBoundingClientRect(); return { n: e.id, x: q.left, y: q.top, r: q.right, u: q.bottom }; }); const px = (x) => V.x + (x * V.kz + V.kx) * V.s, py = (y) => V.y + (y * V.kz + V.ky) * V.s; return { l, boxer: { x: px(X_MIN - 74), r: px(X_MAX + 66), u: py(BODEN + 8), y: py(230) } }; });
  for (const a of r.l) { assert.ok(a.r - a.x >= 43, a.n + " ist " + (a.r - a.x) + " px breit"); assert.ok(a.x >= rand && a.y >= 0 && a.r <= w - rand && a.u <= h - (rand ? 21 : 0), a.n + " im sicheren Bereich"); const b = r.boxer; assert.ok(a.r <= b.x + 1 || a.x >= b.r - 1 || a.y >= b.u - 1 || a.u <= b.y + 1, a.n + " verdeckt Boxer " + JSON.stringify([a, b])); for (const c of r.l) if (c !== a) assert.ok(a.r <= c.x || c.r <= a.x || a.u <= c.y || c.u <= a.y, a.n + " überlappt " + c.n); }
}, { touch: true, w, h });
test("Hochformat zeigt den Drehhinweis und pausiert den Kampf", async (p) => {
  await p.evaluate(() => ruhig(1)); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForFunction(() => document.body.classList.contains("hochkant")); assert.ok(await p.isVisible("#drehen")); assert.equal(await p.evaluate(() => Spiel.pause), true); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForFunction(() => !document.body.classList.contains("hochkant")); assert.ok(await p.isVisible("#pause"));
}, { touch: true, w: 844, h: 390 });
test("Ton startet nach dem ersten Tippen und lässt sich abschalten", async (p) => {
  assert.equal(await p.evaluate(() => !!Ton.ctx), false); await p.click("#k-ton"); assert.equal(await p.textContent("#k-ton"), "Ton: aus"); await p.click("#k-ton"); assert.equal(await p.textContent("#k-ton"), "Ton: an"); assert.ok(await p.evaluate(() => !!Ton.ctx));
  await p.evaluate(() => { for (const n in EFFEKTE) Ton.effekt(n); for (const n in STUECKE) Ton.musik(n); }); await p.waitForTimeout(400);
});
test("Läuft in Echtzeit: Intro, Kampf und beide Enden zeichnen ohne Fehler", async (p) => {
  await p.evaluate(() => { TEST_API.lauf.an = true; TEST_API.lauf.tempo = 4; }); await p.click("#k-start"); await p.waitForFunction(() => Spiel.zustand === "kampf", null, { timeout: 15000 }); await p.waitForTimeout(1500); for (const s of ["bierbauch", "weizen", "bobbycar", "transporter"]) { await p.evaluate(s => { TEST_API.runde(2); TEST_API.spezial(s); }, s); await p.waitForTimeout(1500); } await p.evaluate(() => Spiel.enden("niederlage")); await p.waitForTimeout(2600); await p.evaluate(() => Spiel.enden("sieg")); await p.waitForTimeout(2600);
});
test("Testmodus nur mit ?debug=1", async (p) => { assert.ok(await p.$("#test")); await p.goto(SEITE); await p.waitForSelector("#menue.an"); assert.equal(await p.$("#test"), null); assert.equal(await p.evaluate(() => typeof window.TEST_API), "undefined"); });

(async () => {
  const browser = await chromium.launch(); let i = 0, ok = 0; const nur = process.argv[2], liste = tests.filter(t => !nur || t.name.includes(nur)), fehler = [];
  const arbeiter = async () => { while (i < liste.length) { const t = liste[i++], o = t.opt; const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 720 }, hasTouch: !!o.touch, isMobile: !!o.touch }), p = await ctx.newPage(), konsole = []; p.on("pageerror", e => konsole.push(String(e.stack || e))); p.on("console", m => { if (["error", "warning"].includes(m.type())) konsole.push(m.text()); });
    try { await p.goto(SEITE + "?debug=1"); await p.waitForFunction(() => window.TEST_API); await p.evaluate(helfer); if (t.name !== "Testmodus nur mit ?debug=1") await p.evaluate(() => (document.getElementById("test").style.display = "none")); await t.fn(p, ctx); assert.deepEqual(konsole, [], "Fehler in der Konsole"); ok++; } catch (e) { fehler.push(t.name); console.log("✗ " + t.name + "\n   " + String(e.stack || e).split("\n").slice(0, 12).join("\n   ")); }
    await ctx.close(); } };
  await Promise.all([1, 2, 3, 4].map(arbeiter)); await browser.close(); console.log(ok + " von " + liste.length + " Tests bestanden" + (fehler.length ? ", " + fehler.length + " fehlgeschlagen" : "")); process.exit(fehler.length ? 1 : 0);
})();
