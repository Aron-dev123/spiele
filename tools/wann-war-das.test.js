// Tests für die Spielregeln von „Wann war das? 2026“ (wann-war-das/regeln.js).
// Ausführen:  node tools/wann-war-das.test.js
// Keine Abhängigkeiten. Die Fragen hier sind erfundene Platzhalter, keine echten.
"use strict";
const assert = require("node:assert/strict");
const W = require("../wann-war-das/regeln.js");

let gut = 0; const schlecht = [];
function test(name, fn) {
  try { fn(); gut++; } catch (e) { schlecht.push(name); console.log("✗ " + name + "\n   " + String(e.stack || e).split("\n").slice(0, 4).join("\n   ")); }
}
function wuerfel(start) {
  let a = start >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const fragen = Array.from({ length: 144 }, (_, i) => ({
  id: "f" + i, frage: "Frage " + i, kontext: "Kontext", aufloesung: "Satz", quelle: "https://example.org/" + i, region: i % 5 < 3 ? "Deutschland" : "international",
  tag: W.MONATSBEGINN[i % 12] + (i % 27), kategorie: W.KATEGORIEN[Math.floor(i / 12) % 6], stufe: W.STUFEN[(i + Math.floor(i / 12)) % 3],
}));
const loesung = s => fragen.find(f => f.id === s.frage).tag;
const einst = mehr => Object.assign({ modus: "team", namen: ["Sekt", "Selters"], runden: 5, zeit: 30, stufen: ["leicht", "mittel"], kategorien: W.KATEGORIEN.slice() }, mehr);
const neu = (mehr, gesehen, start) => W.neuesSpiel(einst(mehr), fragen, gesehen || [], wuerfel(start || 1));
const z = wuerfel(99);
const weiter = s => W.weiter(s, fragen, [], z);
// Spielt eine Runde. tipps: je Teilnehmer-Id ein Tag, null = Zeit läuft ohne Auswahl ab.
function runde(s, tipps) {
  s = W.losgeben(s);
  while (s.phase === "uebergabe") {
    const id = s.reihenfolge[s.dran]; s = W.uebernehmen(s);
    const t = typeof tipps === "function" ? tipps(id, loesung(s)) : tipps[id];
    s = t === null ? W.vergehen(s, 30000) : W.einloggen(W.waehlen(s, t));
  }
  assert.equal(s.phase, "bereit");
  return W.aufloesen(s, loesung(s));
}
const daneben = n => (id, l) => (l > 180 ? l - n[id] : l + n[id]);
const punkte = (s, id) => W.teilnehmer(s, id).punkte;

// ---------- Datum ----------
test("Tage und Daten passen zum Kalender 2026", () => {
  for (let t = 1; t <= 365; t++) {
    const d = new Date(Date.UTC(2026, 0, t));
    assert.equal(W.tagAus(d.toISOString().slice(0, 10)), t);
    assert.equal(W.datumText(t), d.getUTCDate() + ". " + W.MONATE[d.getUTCMonth()]);
    assert.equal(W.wochentag(t), d.toLocaleDateString("de-DE", { weekday: "long", timeZone: "UTC" }));
  }
  for (const f of ["2026-02-29", "2026-13-01", "2026-00-10", "2025-05-05", "5.5.2026", "", null]) assert.equal(W.tagAus(f), null);
});

// ---------- Punkte ----------
test("Punkte sind der Abstand in Tagen, Treffer gibt 0, ohne Tipp 365", () => {
  assert.equal(W.punkte(100, 100), 0);
  assert.equal(W.punkte(90, 100), 10);
  assert.equal(W.punkte(110, 100), 10);
  assert.equal(W.punkte(1, 365), 364);
  assert.equal(W.punkte(W.tagAus("2026-02-28"), W.tagAus("2026-03-01")), 1);
  assert.equal(W.punkte(null, 200), 365);
});

// ---------- Zeit und Einloggen ----------
test("Zeit läuft ab: das zuletzt gewählte Datum zählt", () => {
  let s = W.uebernehmen(W.losgeben(neu()));
  assert.equal(s.rest, 30000);
  s = W.waehlen(s, 50); s = W.vergehen(s, 29999); assert.equal(s.phase, "tipp");
  s = W.waehlen(s, 60); s = W.vergehen(s, 1);
  assert.equal(s.phase, "uebergabe");
  assert.deepEqual(Object.values(s.tipps), [{ tag: 60, zeitablauf: true }]);
});
test("Zeit läuft ohne Auswahl ab: 365 Punkte", () => {
  let s = runde(neu(), id => (id === "t1" ? null : 100));
  assert.equal(s.ergebnis.punkte.t1, 365); assert.equal(punkte(s, "t1"), 365);
});
test("Ein eingeloggtes Datum lässt sich nicht mehr ändern", () => {
  let s = W.uebernehmen(W.losgeben(neu()));
  const id = s.reihenfolge[0];
  s = W.einloggen(W.waehlen(s, 77));
  assert.equal(W.waehlen(s, 200), s); assert.equal(W.einloggen(s), s); assert.equal(W.vergehen(s, 5000), s);
  assert.equal(s.tipps[id].tag, 77);
  s = W.waehlen(W.uebernehmen(s), 200); // der Nächste wählt, der erste Tipp bleibt
  assert.equal(s.tipps[id].tag, 77);
});
test("Einloggen ohne Auswahl und unmögliche Tage gehen nicht", () => {
  const s = W.uebernehmen(W.losgeben(neu()));
  assert.equal(W.einloggen(s), s);
  for (const t of [0, 366, -3, 1.5, "7", null, undefined, NaN]) assert.equal(W.waehlen(s, t), s);
});
test("Der Nächste sieht weder Auswahl noch Restzeit des Vorigen", () => {
  let s = W.einloggen(W.waehlen(W.uebernehmen(W.losgeben(neu())), 77));
  assert.equal(s.auswahl, null);
  s = W.uebernehmen(s); assert.equal(s.auswahl, null); assert.equal(s.rest, 30000);
});
test("Aktionen zur falschen Zeit ändern nichts", () => {
  const s = neu();
  for (const f of [x => W.uebernehmen(x), x => W.waehlen(x, 5), x => W.einloggen(x), x => W.vergehen(x, 99999), x => W.aufloesen(x, 5), weiter]) assert.equal(f(s), s);
  const t = W.uebernehmen(W.losgeben(s));
  assert.equal(W.aufloesen(t, 5), t); assert.equal(weiter(t), t); assert.equal(W.losgeben(t), t);
});
test("Zweimal auflösen zählt die Punkte nur einmal", () => {
  let s = runde(neu(), daneben({ t1: 10, t2: 20 }));
  s = W.aufloesen(s, 1);
  assert.equal(punkte(s, "t1"), 10); assert.equal(punkte(s, "t2"), 20);
});

// ---------- Ablauf ----------
test("Jede Runde beginnt jemand anderes, alle kommen gleich oft dran", () => {
  let s = neu({ namen: ["A", "B", "C"], runden: 6 }); const erste = [];
  while (s.phase !== "ende") { if (!s.stich) erste.push(s.reihenfolge[0]); assert.equal(new Set(s.reihenfolge).size, s.reihenfolge.length); s = weiter(runde(s, daneben({ t1: 1, t2: 2, t3: 3 }))); }
  assert.deepEqual(erste, ["t1", "t2", "t3", "t1", "t2", "t3"]);
});
test("Ganze Partie: Punkte summieren sich, wer am meisten hat, verliert", () => {
  let s = neu({ runden: 10 }), n = 0;
  while (s.phase !== "ende") { s = weiter(runde(s, daneben({ t1: 12, t2: 7 }))); n++; }
  assert.equal(n, 10); assert.equal(punkte(s, "t1"), 120); assert.equal(punkte(s, "t2"), 70);
  assert.deepEqual(s.verlierer, ["t1"]);
  assert.deepEqual(W.rangliste(s).map(r => [r.platz, r.id]), [[1, "t2"], [2, "t1"]]);
});
test("Der Stand übersteht das Speichern in jeder Phase", () => {
  let s = neu(); const rund = x => JSON.parse(JSON.stringify(x));
  for (const f of [x => x, W.losgeben, W.uebernehmen, x => W.waehlen(x, 40), x => W.vergehen(x, 12000), W.einloggen, W.uebernehmen, x => W.waehlen(x, 80), W.einloggen, x => W.aufloesen(x, loesung(x)), weiter]) {
    s = f(s); assert.deepEqual(rund(s), s); s = rund(s);
  }
  assert.equal(s.runde, 1); assert.equal(s.phase, "frage");
});
test("Neuladen mitten im Tipp: Auswahl, Restzeit und Punkte bleiben", () => {
  let s = weiter(runde(neu(), daneben({ t1: 3, t2: 4 })));
  s = W.vergehen(W.waehlen(W.uebernehmen(W.losgeben(s)), 123), 11000);
  s = JSON.parse(JSON.stringify(s));
  assert.equal(s.auswahl, 123); assert.equal(s.rest, 19000); assert.equal(punkte(s, "t1"), 3);
});

// ---------- Gleichstand ----------
test("Gleichstand auf dem letzten Platz: Stichfrage nur für die Betroffenen", () => {
  let s = neu({ namen: ["A", "B", "C"], runden: 1 });
  s = weiter(runde(s, daneben({ t1: 9, t2: 2, t3: 9 })));
  assert.equal(s.phase, "frage"); assert.deepEqual(s.stich.ids, ["t1", "t3"]); assert.deepEqual(s.reihenfolge, ["t1", "t3"]);
  assert.ok(!s.plan.includes(s.frage));
  s = weiter(runde(s, daneben({ t1: 1, t3: 5 })));
  assert.equal(s.phase, "ende"); assert.deepEqual(s.verlierer, ["t3"]);
  assert.equal(punkte(s, "t3"), 9, "Stichfrage zählt nicht zu den Punkten");
  assert.deepEqual(W.rangliste(s).map(r => [r.platz, r.id]), [[1, "t2"], [2, "t1"], [3, "t3"]]);
});
test("Stichfrage endet wieder gleich: noch eine, mit neuer Frage und nur für die Gleichen", () => {
  let s = neu({ namen: ["A", "B", "C"], runden: 1 });
  s = weiter(runde(s, daneben({ t1: 9, t2: 9, t3: 9 })));
  const erste = s.frage;
  s = weiter(runde(s, daneben({ t1: 4, t2: 4, t3: 0 })));
  assert.equal(s.stich.nr, 2); assert.deepEqual(s.stich.ids, ["t1", "t2"]); assert.notEqual(s.frage, erste);
  s = weiter(runde(s, daneben({ t1: 4, t2: 0 })));
  assert.deepEqual(s.verlierer, ["t1"]);
});
test("Gleichstand auf dem ersten Platz braucht keine Stichfrage", () => {
  let s = weiter(runde(neu({ namen: ["A", "B", "C"], runden: 1 }), daneben({ t1: 1, t2: 1, t3: 5 })));
  assert.equal(s.phase, "ende"); assert.deepEqual(W.rangliste(s).map(r => r.platz), [1, 1, 3]);
});
test("Gehen die Fragen für Stichfragen aus, verlieren die Gleichen gemeinsam", () => {
  const zwei = fragen.slice(0, 1).map(f => ({ ...f, stufe: "leicht" }));
  let s = W.neuesSpiel(einst({ runden: 1 }), zwei, [], z);
  s = W.losgeben(s); for (let i = 0; i < 2; i++) s = W.einloggen(W.waehlen(W.uebernehmen(s), 10));
  s = W.weiter(W.aufloesen(s, 5), zwei, [], z);
  assert.equal(s.phase, "ende"); assert.deepEqual(s.verlierer, ["t1", "t2"]);
});

// ---------- Startsperre ----------
test("Startsperre: Namen, Rundenzahl, Auswahl und Fragenvorrat", () => {
  const h = m => W.startHinweise(einst(m), fragen);
  assert.equal(h().length, 0);
  assert.equal(h({ namen: ["A"] }).length, 1);
  assert.equal(h({ namen: ["A", " "] }).length, 1);
  assert.equal(h({ namen: ["Sekt", "sekt "] }).length, 1);
  assert.equal(h({ namen: Array.from({ length: 11 }, (_, i) => "N" + i) }).length, 1);
  for (const r of [0, 51, 2.5, NaN]) assert.ok(h({ runden: r }).length >= 1, "Runden " + r);
  assert.ok(h({ stufen: [] }).length); assert.ok(h({ kategorien: [] }).length);
  const da = fragen.filter(f => f.kategorie === "Sport" && f.stufe === "schwer").length;
  assert.match(h({ runden: 20, kategorien: ["Sport"], stufen: ["schwer"] })[0], new RegExp("nur " + da + " Fragen"));
  assert.equal(neu({ namen: ["A"] }), null);
});

// ---------- Ausfall ----------
test("Aussteigen vor dem eigenen Zug: Runde läuft ohne dieses Team weiter", () => {
  let s = W.losgeben(neu({ namen: ["A", "B", "C"] }));
  s = W.einloggen(W.waehlen(W.uebernehmen(s), 50));
  s = W.aussteigen(s, "t2");
  assert.equal(s.phase, "uebergabe"); assert.equal(s.reihenfolge[s.dran], "t3");
  s = W.einloggen(W.waehlen(W.uebernehmen(s), 60)); assert.equal(s.phase, "bereit");
  s = weiter(W.aufloesen(s, loesung(s)));
  assert.deepEqual(s.reihenfolge.slice().sort(), ["t1", "t3"]);
  assert.equal(W.rangliste(s).find(r => r.id === "t2").platz, null);
});
test("Aussteigen nach dem eigenen Tipp verschiebt die Reihenfolge nicht", () => {
  let s = W.losgeben(neu({ namen: ["A", "B", "C"] }));
  s = W.einloggen(W.waehlen(W.uebernehmen(s), 50));
  s = W.aussteigen(s, "t1");
  assert.equal(s.reihenfolge[s.dran], "t2"); assert.deepEqual(s.tipps, {});
});
test("Der Letzte in der Reihe steigt aus: weiter zur Auflösung", () => {
  let s = W.losgeben(neu({ namen: ["A", "B", "C"] }));
  s = W.einloggen(W.waehlen(W.uebernehmen(s), 50)); s = W.einloggen(W.waehlen(W.uebernehmen(s), 50));
  assert.equal(W.aussteigen(s, "t3").phase, "bereit");
});
test("Bleibt nur einer übrig, ist das Spiel vorbei. Mitten im Tipp geht Aussteigen nicht", () => {
  const s = neu();
  const e = W.aussteigen(s, "t1"); assert.equal(e.phase, "ende"); assert.deepEqual(e.verlierer, []);
  const t = W.uebernehmen(W.losgeben(s)); assert.equal(W.aussteigen(t, "t1"), t);
});
test("Aussteigen während der Stichfrage", () => {
  let s = weiter(runde(neu({ namen: ["A", "B", "C"], runden: 1 }), daneben({ t1: 9, t2: 9, t3: 1 })));
  s = W.aussteigen(s, "t1"); assert.equal(s.phase, "ende"); assert.deepEqual(s.verlierer, ["t2"]);
});
test("Aussteigen bei der Auflösung der letzten Runde: der Rest wird gewertet", () => {
  let s = runde(neu({ namen: ["A", "B", "C"], runden: 1 }), daneben({ t1: 20, t2: 9, t3: 1 }));
  s = weiter(W.aussteigen(s, "t1")); assert.deepEqual(s.verlierer, ["t2"]);
});

// ---------- Fragenauswahl ----------
test("Keine Wiederholung im Spiel, nur gewählte Stufen und Kategorien", () => {
  for (let i = 1; i <= 40; i++) {
    const s = neu({ runden: 20, kategorien: ["Sport", "Politik", "Kurioses"] }, [], i);
    assert.equal(new Set(s.plan).size, 20);
    for (const id of s.plan) { const f = fragen.find(x => x.id === id); assert.ok(["Sport", "Politik", "Kurioses"].includes(f.kategorie) && f.stufe !== "schwer"); }
  }
});
test("Nie zweimal hintereinander dieselbe Kategorie oder derselbe Monat, wenn alles gewählt ist", () => {
  for (let i = 1; i <= 60; i++) {
    const p = neu({ runden: 20 }, [], i).plan.map(id => fragen.find(f => f.id === id));
    for (let k = 1; k < p.length; k++) { assert.notEqual(p[k].kategorie, p[k - 1].kategorie); assert.notEqual(W.monatVon(p[k].tag), W.monatVon(p[k - 1].tag)); }
    assert.equal(new Set(p.map(f => W.monatVon(f.tag))).size, 12, "alle Monate kommen vor");
  }
});
test("Eine große Kategorie kommt entsprechend oft dran, eine kleine nicht zu oft", () => {
  const wie = { Sport: 48, Politik: 24, Wissenschaft: 6 }, l = [];
  for (const k in wie) for (let i = 0; i < wie[k]; i++) l.push({ ...fragen[0], id: k + i, kategorie: k, tag: W.MONATSBEGINN[i % 12] + (i % 27) });
  const n = {}; let doppelt = 0;
  for (let g = 0; g < 200; g++) {
    const k = W.planen(l, 10, [], wuerfel(g + 1)).map(id => id.replace(/\d+/, "")); k.forEach((x, i) => { n[x] = (n[x] || 0) + 1; if (x === k[i - 1]) doppelt++; });
  }
  assert.equal(doppelt, 0); assert.ok(n.Sport >= 900 && n.Sport <= 1000, "Sport " + n.Sport); assert.ok(n.Wissenschaft < 300, "Wissenschaft " + n.Wissenschaft);
});

test("Nochmal spielen: zuerst Fragen, die noch nicht dran waren", () => {
  const vorrat = W.passend(fragen, einst()).length; let gesehen = [];
  for (let i = 0; i < Math.floor(vorrat / 20); i++) { const p = neu({ runden: 20 }, gesehen, i + 1).plan; assert.ok(p.every(id => !gesehen.includes(id))); gesehen = gesehen.concat(p); }
  const p = neu({ runden: 20 }, gesehen, 77).plan; // Rest reicht nicht mehr: erst neue, dann bekannte
  const rest = vorrat - gesehen.length;
  assert.equal(p.length, 20); assert.ok(p.slice(0, rest).every(id => !gesehen.includes(id))); assert.ok(p.slice(rest).every(id => gesehen.includes(id)));
});

// ---------- Fragendatei ----------
test("Fragendatei: verpacken und entpacken ist verlustfrei, Klartext taucht nicht auf", () => {
  const f = [{ ...fragen[0], frage: "Grüße „Ä“ 🎆 ß?" }, fragen[7]]; const t = W.verpacken(f);
  assert.deepEqual(W.entpacken(t), f); assert.ok(!Buffer.from(t, "base64").toString("latin1").includes("Frage"));
});

test("Fragendatei der Webseite: vollständig, eindeutig, nicht lesbar", () => {
  const roh = require("node:fs").readFileSync(require("node:path").join(__dirname, "../wann-war-das/fragen.js"), "utf8");
  const text = /var WWD_DATEN = "([A-Za-z0-9+/=]+)";/.exec(roh)[1], l = W.entpacken(text);
  assert.ok(l.length >= 150, "nur " + l.length); assert.equal(new Set(l.map(f => f.id)).size, l.length); assert.equal(new Set(l.map(f => f.frage)).size, l.length);
  for (const f of l) {
    assert.ok(Number.isInteger(f.tag) && f.tag >= 1 && f.tag <= 365, f.id); assert.ok(W.KATEGORIEN.includes(f.kategorie) && W.STUFEN.includes(f.stufe), f.id);
    assert.ok(f.frage && f.kontext && f.aufloesung && f.quelle.startsWith("https://"), f.id);
  }
  assert.equal(new Set(l.map(f => W.monatVon(f.tag))).size, 12);
  const offen = roh + Buffer.from(text, "base64").toString("latin1"); assert.ok(!/https:|Wann wurde|frage/.test(offen.split("\n").slice(1).join("\n")));
  assert.deepEqual(W.startHinweise(einst({ runden: 20 }), l), []);
});


// ---------- Lobby: jeder am eigenen Handy (raum.js) ----------
const R = require("../wann-war-das/raum.js");
const frageMit = new Map(fragen.map(f => [f.id, f]));
const lobbyEinst = mehr => Object.assign({ runden: 3, zeit: 30, stufen: ["leicht", "mittel", "schwer"], kategorien: W.KATEGORIEN.slice() }, mehr);
const ID = n => n.toLowerCase().repeat(20).slice(0, 20);
function lobby(namen, mehr) {
  let r = R.neuerRaum("BCDF", ID(namen[0]), namen[0], lobbyEinst(mehr)), grund;
  for (const n of namen.slice(1)) { [r, grund] = R.beitreten(r, ID(n), n); assert.equal(grund, null); }
  return r;
}
const los = r => R.starten(r, fragen, [], wuerfel(3));
const zeig = (r, n) => R.sicht(r, ID(n), frageMit);
const tippe = (r, n, tag, ein = true) => R.aufloesen(R.tippen(r, ID(n), { marke: zeig(r, n).stand.marke, tag, ein }), frageMit);
const weit = r => R.weiter(r, fragen, [], z);
const richtig = r => loesung(r.stand);
const neben = (r, n) => (richtig(r) > 180 ? richtig(r) - n : richtig(r) + n);

test("Lobby: Codes haben vier Buchstaben ohne Vokale, Eingaben werden großzügig gelesen", () => {
  for (let i = 0; i < 200; i++) assert.match(R.neuerCode(z), R.CODE);
  assert.equal(R.codeAus("#bk mt"), "BKMT"); assert.equal(R.codeAus(null), "");
});
test("Lobby: Beitreten, doppelte Namen, volle Lobby, Rückkehr", () => {
  let r = lobby(["Anna", "Ben"]), g;
  [, g] = R.beitreten(r, ID("x"), " anna "); assert.equal(g, "vergeben");
  [, g] = R.beitreten(r, ID("x"), "\u200b  "); assert.equal(g, "name");
  [r, g] = R.beitreten(r, ID("c"), "  Caro   aus\nUlm mit viel zu langem Namen "); assert.equal(g, null); assert.equal(r.spieler[2].name, "Caro aus Ulm mit v");
  for (let i = 3; i < 10; i++) { [r, g] = R.beitreten(r, ID("s" + i), "S" + i); assert.equal(g, null); }
  [, g] = R.beitreten(r, ID("elf"), "Elf"); assert.equal(g, "voll");
  r = R.getrennt(r, ID("Ben")); assert.equal(r.spieler[1].da, false);
  assert.equal(R.beitreten(r, ID("Ben"), "Ben")[0].spieler[1].da, true);
  const [uebernommen, grund] = R.beitreten(r, ID("neu"), "ben"); assert.equal(grund, null); assert.equal(uebernommen.spieler[1].id, ID("neu")); assert.equal(uebernommen.spieler.length, 10);
  assert.equal(R.getrennt(r, ID("Anna")), r, "der Host ist immer da"); assert.equal(R.verlassen(r, ID("Anna")), r);
});
test("Lobby: Start braucht zwei Verbundene, Abwesende bleiben draußen", () => {
  assert.equal(los(lobby(["Anna"])).stand, null);
  const r = los(R.getrennt(lobby(["Anna", "Ben", "Caro"]), ID("Ben")));
  assert.deepEqual(r.stand.teilnehmer.map(t => t.name), ["Anna", "Caro"]); assert.equal(r.spieler.length, 2);
  assert.equal(los(r), r, "läuft schon"); assert.equal(R.einstellen(r, {}), r);
});
test("Lobby: Aufgelöst wird erst, wenn alle eingeloggt haben, dann stimmen die Punkte", () => {
  let r = los(lobby(["Anna", "Ben", "Caro"]));
  r = tippe(r, "Caro", neben(r, 7)); r = tippe(r, "Anna", neben(r, 0));
  assert.equal(r.stand.phase, "alle"); assert.equal(zeig(r, "Anna").stand.phase, "warten"); assert.equal(zeig(r, "Ben").stand.phase, "tipp");
  assert.equal(tippe(r, "Anna", 100), r, "eingeloggt ist eingeloggt"); assert.equal(tippe(r, "Ben", null).stand.phase, "alle", "ohne Datum kein Einloggen"); assert.equal(tippe(r, "Ben", 999), r);
  r = tippe(r, "Ben", neben(r, 12)); assert.equal(r.stand.phase, "aufloesung");
  assert.deepEqual(r.stand.teilnehmer.map(t => t.punkte), [0, 12, 7]);
});
test("Lobby: Niemand sieht fremde Tipps, Lösungen oder kommende Fragen vorher", () => {
  let r = los(lobby(["Anna", "Ben", "Caro"]));
  r = tippe(r, "Caro", 222); r = tippe(r, "Ben", 111, false);
  for (const n of ["Anna", "Ben"]) {
    const s = zeig(r, n), t = JSON.stringify(s);
    assert.equal(s.stand.ergebnis, null); assert.deepEqual(s.stand.tipps, {}); assert.deepEqual(s.stand.fertig, ["t3"]); assert(!t.includes("222"));
    assert.equal(s.fragen.length, 1); assert.equal(s.fragen[0].aufloesung, ""); assert.equal(s.fragen[0].quelle, ""); assert(!("tag" in s.fragen[0])); assert.deepEqual(s.stand.plan, { length: 3 });
    assert(!t.includes(ID("Anna")) && !t.includes(ID("Ben")), "keine Kennungen anderer");
  }
  assert.equal(zeig(r, "Ben").stand.auswahl, 111); assert.equal(zeig(r, "Anna").stand.auswahl, null); assert.deepEqual(Object.keys(zeig(r, "Caro").stand.tipps), ["t3"]);
});
test("Lobby: Zeitablauf nimmt die letzte Auswahl, ohne Auswahl gibt es 365", () => {
  let r = los(lobby(["Anna", "Ben"])); r = tippe(r, "Anna", neben(r, 4), false);
  r = R.aufloesen(R.vergehen(r, 30000), frageMit); assert.equal(r.stand.phase, "alle", "eine Sekunde für verspätete Tipps"); assert.equal(zeig(r, "Anna").stand.rest, 0);
  r = R.aufloesen(R.vergehen(r, W.KULANZ), frageMit); assert.equal(r.stand.phase, "aufloesung"); assert.deepEqual(r.stand.teilnehmer.map(t => t.punkte), [4, 365]);
});
test("Lobby: Ein verspäteter Tipp zählt nie für die nächste Runde", () => {
  let r = los(lobby(["Anna", "Ben"])); const alt = zeig(r, "Ben").stand.marke;
  r = tippe(tippe(r, "Anna", 5), "Ben", 6); r = weit(r); assert.equal(r.stand.runde, 1);
  assert.equal(R.tippen(r, ID("Ben"), { marke: alt, tag: 6, ein: true }), r);
  assert.equal(R.tippen(r, ID("fremd"), { marke: zeig(r, "Ben").stand.marke, tag: 6, ein: true }), r); assert.equal(R.tippen(r, ID("Ben"), null), r);
});
test("Lobby: Wer geht, hält die anderen nicht auf, Nachzügler warten auf das nächste Spiel", () => {
  let r = los(lobby(["Anna", "Ben", "Caro"])), g;
  r = tippe(tippe(r, "Anna", 5), "Caro", 9);
  [r, g] = R.beitreten(r, ID("Dirk"), "Dirk"); assert.equal(g, null); assert.equal(zeig(r, "Dirk").stand.ich, null); assert.equal(zeig(r, "Dirk").stand.phase, "warten");
  r = R.aufloesen(R.verlassen(r, ID("Ben")), frageMit); assert.equal(r.stand.phase, "aufloesung"); assert.equal(r.stand.teilnehmer[1].raus, true);
  r = R.verlassen(r, ID("Caro")); assert.equal(r.stand.phase, "ende"); assert.deepEqual(r.stand.verlierer, []);
  r = R.zurLobby(r); assert.equal(r.stand, null); r = los(r); assert.deepEqual(r.stand.teilnehmer.map(t => t.name), ["Anna", "Dirk"]); assert.equal(r.spiel, 2);
});
test("Lobby: Verbindung weg und wieder da ändert am Spiel nichts", () => {
  let r = los(lobby(["Anna", "Ben"])); r = tippe(r, "Ben", 50, false); const vorher = r.stand;
  r = R.getrennt(r, ID("Ben")); assert.deepEqual(zeig(r, "Anna").stand.weg, ["t2"]);
  r = R.beitreten(r, ID("Ben"), "Ben")[0]; assert.deepEqual(r.stand, vorher); assert.equal(zeig(r, "Ben").stand.auswahl, 50);
});
test("Lobby: Bei Gleichstand spielen nur die Betroffenen die Stichfrage", () => {
  let r = los(lobby(["Anna", "Ben", "Caro"], { runden: 1 }));
  r = tippe(tippe(tippe(r, "Anna", neben(r, 9)), "Ben", neben(r, 2)), "Caro", neben(r, 9)); r = weit(r);
  assert.deepEqual(r.stand.stich.ids, ["t1", "t3"]); assert.equal(zeig(r, "Ben").stand.phase, "warten"); assert.equal(zeig(r, "Anna").stand.phase, "tipp");
  assert.equal(tippe(r, "Ben", 7), r);
  r = weit(tippe(tippe(r, "Anna", neben(r, 1)), "Caro", neben(r, 3))); assert.equal(r.stand.phase, "ende"); assert.deepEqual(r.stand.verlierer, ["t3"]);
  assert.equal(zeig(r, "Ben").stand.bilanz.bester.id, "t1");
});
test("Lobby: Jede Sicht übersteht den Weg übers Netz, Unsinn wird abgewiesen", () => {
  let r = lobby(["Anna", "<b>Ben</b>", "Caro"], { runden: 4 }); const w = wuerfel(8), hin = () => { for (const p of r.spieler) { const s = R.sicht(r, p.id, frageMit), t = JSON.stringify(s); assert(t.length < 9000, "zu lang: " + t.length); assert.deepEqual(R.lesen(JSON.parse(t)), JSON.parse(t)); } };
  hin(); r = los(r); hin();
  for (let i = 0; i < 200 && r.stand.phase !== "ende"; i++) {
    if (r.stand.phase === "aufloesung") r = weit(r);
    else { const p = r.spieler[Math.floor(w() * r.spieler.length)]; r = R.aufloesen(w() < 0.1 ? R.vergehen(r, 9000) : R.tippen(r, p.id, { marke: R.sicht(r, p.id, frageMit).stand.marke, tag: 1 + Math.floor(w() * 365), ein: w() < 0.7 }), frageMit); }
    hin();
  }
  assert.equal(r.stand.phase, "ende");
  const gut = JSON.stringify(R.sicht(r, r.host, frageMit)), kaputt = fn => { const x = JSON.parse(gut); fn(x); return R.lesen(x); };
  assert(R.lesen(JSON.parse(gut)));
  for (const x of [null, 5, "x", {}, { stand: null }]) assert.equal(R.lesen(x), null);
  assert.equal(kaputt(x => { x.stand.teilnehmer[0].punkte = "<img src=x onerror=alert(1)>"; }), null); assert.equal(kaputt(x => { x.stand.phase = "constructor"; }), null);
  assert.equal(kaputt(x => { x.stand.teilnehmer[0].nr = "1"; }), null); assert.equal(kaputt(x => { x.stand.teilnehmer[0].id = "t1 x"; }), null); assert.equal(kaputt(x => { x.stand.ergebnis.loesung = 400; }), null);
  assert.equal(kaputt(x => { x.fragen[0].quelle = "javascript:alert(1)"; }).fragen[0].quelle, "");
});

console.log((schlecht.length ? "FEHLER: " + schlecht.length + ", " : "") + gut + " Tests bestanden");
process.exit(schlecht.length ? 1 : 0);
