// Prüft die Spielregeln von „Quer durch 2027“: node --test tools/fuenf-vor-zwoelf.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = require("../fuenf-vor-zwoelf/regeln.js"), A = require("../fuenf-vor-zwoelf/aufgaben.js");
const wuerfel = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const einst = (mehr = {}) => Object.assign({ teams: [{ name: "Rot", leute: ["A", "B"] }, { name: "Blau", leute: ["C", "D"] }], laenge: "normal", zeit: 60, material: [] }, mehr);
const spiel = (mehr, s) => R.neuesSpiel(einst(mehr), wuerfel(s));
const auf = (s, art) => Object.assign({}, s, { pos: s.pos.map((p, i) => (i === s.dran ? s.felder.indexOf(art) : p)) });
const lauf = (s, art = "erklaeren", stufe = "mittel") => R.starten(R.aufdecken(R.beginnen(auf(s, art), stufe, "x")));

test("Jahr: jede Länge geht vom 1. Januar durch alle Monate bis zum Ziel", () => {
  assert.equal(R.datum(7, 36), "11. März"); assert.equal(R.datum(17, 24, "knapp"), "16. Sept."); assert.equal(R.datum(47, 48, "zahl"), "22.12.");
  for (const l of Object.values(R.LAENGEN)) {
    assert.equal(R.datum(0, l), "1. Januar"); assert.equal(R.datum(l, l), "Ziel"); assert.equal(R.monat(l - 1, l), 11);
    const felder = Array.from({ length: l }, (_, i) => i); assert.equal(new Set(felder.map(i => R.datum(i, l))).size, l); assert.equal(felder.filter(i => R.monatsAnfang(i, l)).length, 12);
  }
});
test("Brett: nach 2, 3 oder 4 Schritten kommt immer eine andere Aufgabe, alle sechs Arten kommen vor", () => {
  for (let k = 1; k < 200; k++) for (const l of Object.values(R.LAENGEN)) {
    const f = R.brett(l, wuerfel(k)); assert.equal(f.length, l + 1); assert.equal(f[l], "ziel"); assert.equal(new Set(f).size, 7);
    assert.ok(!["datum", "alle"].includes(f[0]));
    for (let i = 0; i < l; i++) for (const n of [1, 2, 3, 4]) if (i + n < l) assert.notEqual(f[i], f[i + n]);
  }
});
test("Aufgabe geschafft: Leicht 2, Mittel 3, Knifflig 4 Felder, sonst stehen bleiben", () => {
  for (const [stufe, n] of [["leicht", 2], ["mittel", 3], ["knifflig", 4]]) {
    const s = lauf(spiel(), "zeichnen", stufe), vor = s.pos[s.dran];
    assert.equal(R.werten(s, s.dran).pos[s.dran], vor + n);
    assert.equal(R.werten(s, null).pos[s.dran], vor);
    assert.equal(R.werten(s, 1 - s.dran), s, "das andere Team darf hier nicht punkten");
  }
});
test("Alle raten: das schnellste Team zieht, auch die Gegner", () => {
  const s = lauf(spiel(), "alle"), g = 1 - s.dran; const n = R.werten(s, g);
  assert.equal(n.pos[g], 3); assert.equal(n.pos[s.dran], s.pos[s.dran]);
});
test("Wer vormacht, wechselt im Team, auch wenn es nicht geklappt hat. Wissen zählt dabei nicht", () => {
  let s = spiel(); const t = s.dran, erste = R.vormacher(s); assert.equal(R.ratende(s).length, 1); assert.notEqual(R.ratende(s)[0], erste);
  s = R.weiter(R.werten(lauf(s), null)); s = R.weiter(R.werten(lauf(s), null));
  assert.equal(s.dran, t); assert.notEqual(R.vormacher(s), erste);
  const zweite = R.vormacher(s); let w = R.beginnen(auf(s, "wissen"), "leicht", "w"); w = R.weiter(R.werten(R.antworten(w), t)); w = R.weiter(R.werten(lauf(w), null));
  assert.equal(R.vormacher(w), zweite);
});
test("Zeit läuft nur im Lauf und endet bei null", () => {
  let s = R.aufdecken(R.beginnen(auf(spiel(), "erklaeren"), "leicht", "x")); assert.equal(R.vergehen(s, 1000), s);
  s = R.starten(s); assert.equal(R.vergehen(s, 1000).aufgabe.rest, 59000); assert.equal(R.vergehen(s, 99999).aufgabe.rest, 0);
});
test("Joker: jeder einmal je Team", () => {
  let s = R.aufdecken(R.beginnen(auf(spiel(), "erklaeren"), "leicht", "x"));
  s = R.tauschen(s, "y"); assert.equal(s.aufgabe.id, "y"); assert.equal(R.tauschen(s, "z"), s); assert.equal(s.joker[1 - s.dran].tausch, true);
  s = R.starten(s); const z = R.mehrZeit(s); assert.equal(z.aufgabe.rest, 90000); assert.equal(R.mehrZeit(z), z); assert.equal(R.tauschen(s, "q"), s);
});
test("Wann war das?: das nähere Team zieht 3 Felder, bei gleichem Abstand alle", () => {
  const d = R.beginnen(auf(spiel(), "datum"), null, "q"), [a, b] = d.aufgabe.reihe; assert.equal(a, d.dran);
  let n = R.tippen(R.tippen(d, 100), 200); assert.equal(n.phase, "aufloesen"); n = R.datumWerten(n, 190); assert.deepEqual(n.aufgabe.gewinner, [b]);
  n = R.datumZiehen(n); assert.equal(n.pos[b], 3); assert.equal(n.pos[a], d.pos[a]);
  const g = R.datumZiehen(R.datumWerten(R.tippen(R.tippen(d, 100), 200), 150)); assert.equal(g.pos[a], d.pos[a] + 3); assert.equal(g.pos[b], 3);
  assert.equal(R.tippen(d, 0), d); assert.equal(R.tippen(d, 366), d);
});
test("Nach jeder zweiten Runde kommt eine Challenge und danach das Team, das dran ist", () => {
  let s = spiel(); const start = s.dran, wann = [];
  for (let i = 0; i < 24; i++) {
    s = R.weiter(R.werten(lauf(s), null));
    if (s.phase === "challenge") { wann.push(i + 1); s = R.naechsteChallenge(s, A.CHALLENGES, [], wuerfel(i + 1)); const vor = s.pos.slice(); s = R.challengeWerten(s, 1); assert.equal(s.pos[1], Math.min(36, vor[1] + 3)); s = R.weiter(s); assert.equal(s.dran, start); }
    assert.equal(s.phase, "brett"); s = Object.assign({}, s, { pos: [0, 0] });
  }
  assert.deepEqual(wann, [4, 8, 12, 16, 20, 24]); assert.equal(new Set(s.challenges).size, 6);
  const u = R.challengeWerten(Object.assign({}, s, { phase: "challenge" }), null); assert.deepEqual(u.pos, [1, 1]);
});
test("Challenges: nur was mit dem vorhandenen Material geht, ohne Material bleiben genug übrig", () => {
  assert.ok(R.passende(A.CHALLENGES, []).length >= 15); assert.ok(R.passende(A.CHALLENGES, []).every(c => !c.material.length));
  assert.equal(R.passende(A.CHALLENGES, Object.keys(A.MATERIAL)).length, A.CHALLENGES.length);
  for (const m of Object.keys(A.MATERIAL)) assert.ok(A.CHALLENGES.some(c => c.material.includes(m)), m);
});
test("Ziel: nach dem Dezember ist Schluss, dann entscheidet die Zielaufgabe", () => {
  let s = spiel(); s = Object.assign({}, s, { pos: s.pos.map((_, i) => (i === s.dran ? s.felder.lastIndexOf("erklaeren") : 0)) });
  const t = s.dran; s = R.starten(R.aufdecken(R.beginnen(s, "knifflig", "x"))); while (s.pos[t] < 36) s = Object.assign(R.werten(s, t), { phase: "lauf" });
  assert.equal(s.pos[t], 36); s = Object.assign({}, s, { phase: "brett", dran: t, aufgabe: null }); assert.equal(R.beginnen(s, "leicht", "x"), s);
  const v = R.zielVorschlaege(s, A.ZIEL, wuerfel(3)); assert.equal(v.length, 3); assert.equal(new Set(v.map(id => A.ZIEL.find(z => z.id === id).was)).size, 3);
  const z = R.zielWaehlen(s, A.ZIEL.find(x => x.id === "zwei-aus-drei")); assert.equal(z.phase, "ziel");
  assert.equal(R.zielErgebnis(z.aufgabe), null); assert.equal(R.zielErgebnis(R.zielTreffer(R.zielTreffer(z, true), true).aufgabe), true); assert.equal(R.zielErgebnis(R.zielTreffer(R.zielTreffer(z, false), false).aufgabe), false);
  const e = R.zielWerten(z, true); assert.equal(e.phase, "ende"); assert.equal(e.sieger, t); assert.equal(R.rangliste(e)[0].team.nr, t);
  const n = R.weiter(R.zielWerten(z, false)); assert.equal(n.pos[t], 36); assert.equal(n.dran, 1 - t);
});
test("Ziehen: Neues zuerst, dann das am längsten Zurückliegende", () => {
  const l = ["a", "b", "c"].map(id => ({ id })); assert.equal(R.ziehen(l, ["a", "c"], wuerfel()).id, "b"); assert.equal(R.ziehen(l, ["b", "a", "c", "b"], wuerfel()).id, "a"); assert.equal(R.ziehen(l, [], wuerfel(), ["a", "b", "c"]), null);
});
test("Drei und vier Teams funktionieren, falsche Aufstellungen nicht", () => {
  const vier = { teams: [1, 2, 3, 4].map(i => ({ name: "T" + i, leute: ["a", "b", "c"] })) }; let s = spiel(vier); for (let i = 0; i < 8; i++) s = R.weiter(R.werten(lauf(s), null)); assert.equal(s.phase, "challenge");
  assert.throws(() => spiel({ teams: [{ name: "x", leute: ["a", "b"] }] })); assert.throws(() => spiel({ teams: [{ name: "x", leute: ["a"] }, { name: "y", leute: ["a", "b"] }] }));
});
test("Bis zu fünf Personen je Team: alle machen reihum vor, sechs sind zu viele", () => {
  const leute = ["a", "b", "c", "d", "e"]; let s = spiel({ teams: [{ name: "A", leute }, { name: "B", leute }] }); const t = s.dran, wer = [];
  for (let i = 0; i < 10; i++) { if (s.dran === t) { wer.push(R.vormacher(s)); assert.equal(R.ratende(s).length, 4); } s = R.weiter(R.werten(lauf(s), null)); if (s.phase === "challenge") s = R.weiter(R.challengeWerten(s, null)); s = Object.assign({}, s, { pos: [0, 0] }); }
  assert.deepEqual(wer.slice().sort(), leute); assert.throws(() => spiel({ teams: [{ name: "A", leute: [...leute, "f"] }, { name: "B", leute }] }));
});
test("Anleitungen: jede Feldart, jeder Joker, jede Challenge und Zielaufgabe ist erklärt", () => {
  for (const f of ["erklaeren", "zeichnen", "pantomime", "wissen", "datum", "alle"]) { const x = A.FELDER[f]; assert.ok(x.name && x.kurz && x.so.length >= 3 && x.geschafft, f); }
  for (const j of Object.values(A.JOKER)) assert.ok(j.name && j.kurz && j.wann);
  assert.equal(new Set(A.CHALLENGES.map(c => c.id)).size, A.CHALLENGES.length);
  for (const c of A.CHALLENGES) assert.ok(c.name && c.wer && c.braucht && c.so.length >= 3 && c.sieg, c.id);
  for (const z of A.ZIEL) assert.ok(z.name && z.so.length >= 3 && z.brauche >= 1, z.id);
  const text = JSON.stringify(A); assert.ok(!/[–—]/.test(text), "Gedankenstrich"); assert.ok(!/ß?\u201d|"\w/.test(text.replace(/"/g, "")), "falsche Anführungszeichen");
});
const datei = path.join(__dirname, "../fuenf-vor-zwoelf/inhalte.js");
test("Inhalte: vollständig, eindeutig und im Repository nicht lesbar", { skip: !fs.existsSync(datei) }, () => {
  const roh = fs.readFileSync(datei, "utf8"), I = R.entpacken(roh.match(/"([^"]+)"/)[1]);
  assert.ok(!/Pizza|verboten|antwort/.test(roh));
  for (const p of ["erklaeren", "zeichnen", "pantomime", "wissen"]) for (const st of R.STUFEN) assert.ok(I[p].filter(x => x.stufe === st).length >= 25, p + " " + st);
  const ids = ["erklaeren", "zeichnen", "pantomime", "wissen", "schaetzen"].flatMap(p => I[p].map(x => x.id)); assert.equal(new Set(ids).size, ids.length);
  for (const b of I.erklaeren) assert.equal(new Set(b.verboten).size, 4, b.id);
  for (const w of I.wissen) { assert.ok(w.frage && w.antwort); assert.equal(w.falsch.length, w.stufe === "leicht" ? 3 : 0, w.id); assert.ok(!w.falsch.includes(w.antwort)); }
  assert.deepEqual(R.entpacken(R.verpacken(I)), I);
});
