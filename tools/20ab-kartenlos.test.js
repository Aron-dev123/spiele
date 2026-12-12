// Tests für die Kartenlos-Spiellogik (20ab-kartenlos.js) gegen REGELN-20-AB.md.
// Ausführen:  node tools/20ab-kartenlos.test.js
// Keine Abhängigkeiten, kein Firebase – rein lokal.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const KL = require("../20ab-kartenlos.js");

let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failures.push(name); console.log("✗ " + name + "\n   " + (e.stack || e).toString().split("\n").slice(0, 4).join("\n   ")); }
}

// Reproduzierbarer Zufall
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let idCounter = 0;
function ctx(seed) { return { rng: rngFrom(seed || 1), newId: () => "g" + (++idCounter), now: () => "2026-12-11T20:00:00.000Z" }; }

// Simuliert die Firebase-Rundreise: null, leere Objekte und leere Arrays verschwinden.
function fb(v) {
  if (v === null || v === undefined) return undefined;
  if (Array.isArray(v)) { const a = v.map(fb).filter(x => x !== undefined); return a.length ? a : undefined; }
  if (typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v)) { const x = fb(v[k]); if (x !== undefined) o[k] = x; }
    return Object.keys(o).length ? o : undefined;
  }
  return v;
}
// Firebase-Transaktion nachbauen: Aktion auf den (rundgereisten) Server-Stand anwenden.
function tx(cs, action, c) {
  const next = KL.apply(fb(cs) || null, action, c);
  if (next !== undefined) {
    assert.doesNotThrow(() => JSON.stringify(next));
    assert.ok(!JSON.stringify(next, (k, v) => (v === undefined ? "__UNDEF__" : v)).includes("__UNDEF__"), "undefined im Stand");
  }
  return next;
}

const T = { eichel: { id: "eichel", multiplier: 1 }, herz: { id: "herz", multiplier: 2, double: true }, bollen: { id: "bollen", multiplier: 1 }, blatt: { id: "blatt", multiplier: 1 }, herzblind: { id: "herzblind", multiplier: 4, double: true } };
const card = (suit, rank, copy = 1) => ({ id: `${suit}_${rank}_${copy}`, suit, rank, copy });

// ═══════════ Abschnitt 2: Kartensatz ═══════════
test("Deck: 40 Karten, jede genau zweimal", () => {
  const d = KL.buildDeck();
  assert.equal(d.length, 40);
  assert.equal(new Set(d.map(c => c.id)).size, 40);
  assert.equal(new Set(d.map(c => c.suit + c.rank)).size, 20);
});

// ═══════════ Abschnitt 6: Stichregeln ═══════════
test("Stich: höchster Trumpf gewinnt", () => {
  const cp = { A: card("eichel", "A"), B: card("herz", "U"), C: card("herz", "K") };
  assert.equal(KL.trickWinner(cp, ["A", "B", "C"], "eichel", "herz"), "C");
});
test("Stich: ohne Trumpf höchste Karte der angespielten Farbe, fremde Farbe gewinnt nie", () => {
  const cp = { A: card("eichel", "O"), B: card("blatt", "A"), C: card("eichel", "10") };
  assert.equal(KL.trickWinner(cp, ["A", "B", "C"], "eichel", "herz"), "C");
});
test("Stich: zwei gleiche Karten -> zuerst gelegte gewinnt", () => {
  const cp = { A: card("bollen", "A", 1), B: card("bollen", "A", 2) };
  assert.equal(KL.trickWinner(cp, ["B", "A"], "bollen", "herz"), "B");
  assert.equal(KL.trickWinner(cp, ["A", "B"], "bollen", "herz"), "A");
});
test("Farbzwang vor Stichzwang, sonst frei; kein Überstechzwang", () => {
  const hand = [card("eichel", "U"), card("herz", "A"), card("blatt", "K")];
  assert.equal(KL.isLegalPlay(hand[0], hand, "eichel", "herz"), true);
  assert.equal(KL.isLegalPlay(hand[1], hand, "eichel", "herz"), false);
  const noLed = [card("herz", "U"), card("blatt", "K")];
  assert.equal(KL.isLegalPlay(noLed[0], noLed, "eichel", "herz"), true);
  assert.equal(KL.isLegalPlay(noLed[1], noLed, "eichel", "herz"), false);
  const free = [card("blatt", "K"), card("bollen", "O")];
  assert.equal(KL.isLegalPlay(free[1], free, "eichel", "herz"), true);
  assert.equal(KL.isLegalPlay(noLed[1], noLed, "eichel", "herzblind"), true, "Herz Blind: kein Zwang");
});

// ═══════════ Abschnitt 5.2: Tausch-Limits ═══════════
test("Tausch-Limit nach Spielerzahl", () => {
  assert.deepEqual([2, 3, 4, 5].map(KL.maxSwap), [6, 5, 4, 4]);
});

// ═══════════ Abschnitt 17: Beispielrunden (Wertung) ═══════════
const P4 = ["A", "B", "C", "D"];
const R1 = { roundNum: 1, trump: T.herz, dealerIdx: 0, ansagerId: "D", bidTricks: 3, playerStatus: { A: "mit", B: "raus", C: "mit", D: "mit" }, playerTricks: { A: 3, B: 0, C: 1, D: 2 } };
const R2 = { roundNum: 2, trump: T.eichel, dealerIdx: 1, ansagerId: "C", bidTricks: 2, playerStatus: { A: "mit", B: "mit", C: "mit", D: "mit" }, playerTricks: { A: 0, B: 4, C: 2, D: 0 } };
const R3 = { roundNum: 3, trump: T.blatt, dealerIdx: 2, ansagerId: "A", bidTricks: 1, playerStatus: { A: "mit", B: "raus", C: "mit", D: "mit" }, playerTricks: { A: 1, B: 0, C: 5, D: 0 } };

test("Beispiel Runde 1: A14 B20 C18 D38, B Serie 1", () => {
  const s = KL.scoreRounds(P4, [R1]);
  assert.deepEqual(s.scores, { A: 14, B: 20, C: 18, D: 38 });
  assert.deepEqual(s.raus, { A: 0, B: 1, C: 0, D: 0 });
});
test("Beispiel Runde 2: A20 B16 C16 D44, Serien 0", () => {
  const s = KL.scoreRounds(P4, [R1, R2]);
  assert.deepEqual(s.scores, { A: 20, B: 16, C: 16, D: 44 });
  assert.deepEqual(s.raus, { A: 0, B: 0, C: 0, D: 0 });
});
test("Beispiel Runde 3: A19 B16 C11 D50, B Serie 1", () => {
  const s = KL.scoreRounds(P4, [R1, R2, R3]);
  assert.deepEqual(s.scores, { A: 19, B: 16, C: 11, D: 50 });
  assert.deepEqual(s.raus, { A: 0, B: 1, C: 0, D: 0 });
});
test("Beispiel Abschnitt 11: Geld A−2 B0 C7 D15", () => {
  const final = [0, 0, 7, 15];
  const m = KL.moneyFor(final, [0, 1]);
  assert.equal(m[0], 1.1); assert.equal(m[1], 1.1);
  assert.equal(Math.round(m[2] * 100), -70); assert.equal(Math.round(m[3] * 100), -150);
});

// ═══════════ Abschnitt 7 + 17: Reizen genau wie in den Beispielen ═══════════
function reizenState(order) {
  return { phase: "playing", playerIds: P4, dealerIdx: 0, roundNo: 1, hands: {}, talon: [], reizen: { order, turnIdx: 0, currentBid: 0, passed: {}, finished: false } };
}
function runReizen(order, steps) {
  let cs = reizenState(order);
  for (const [pid, what] of steps) {
    const a = what === "gut" ? { type: "pass", playerId: pid } : { type: "bid", playerId: pid, amount: what };
    const next = tx(cs, a, ctx());
    assert.ok(next, `Reiz-Schritt ${pid} ${what} abgelehnt`);
    cs = next;
  }
  return cs.reizen;
}
test("Reizen Beispiel Runde 1 -> Ansager D, Ansage 3 (C wird nach 'gut' erneut gefragt)", () => {
  const r = runReizen(["B", "C", "D", "A"], [["B", 2], ["C", "gut"], ["D", 3], ["A", "gut"], ["B", "gut"], ["C", "gut"]]);
  assert.equal(r.finished, true); assert.equal(r.winnerId, "D"); assert.equal(r.currentBid, 3);
});
test("Reizen Beispiel Runde 2 -> Ansager C, Ansage 2", () => {
  const r = runReizen(["C", "D", "A", "B"], [["C", 2], ["D", "gut"], ["A", "gut"], ["B", "gut"]]);
  assert.equal(r.finished, true); assert.equal(r.winnerId, "C"); assert.equal(r.currentBid, 2);
});
test("Reizen Beispiel Runde 3 -> Ansager A, Ansage 1", () => {
  const r = runReizen(["D", "A", "B", "C"], [["D", "gut"], ["A", 1], ["B", "gut"], ["C", "gut"], ["D", "gut"]]);
  assert.equal(r.finished, true); assert.equal(r.winnerId, "A"); assert.equal(r.currentBid, 1);
});
test("Reizen: niemand bietet -> Ansage 0, Ansager = Erster der Reihenfolge", () => {
  const r = runReizen(["B", "C", "D", "A"], [["B", "gut"], ["C", "gut"], ["D", "gut"], ["A", "gut"]]);
  assert.equal(r.finished, true); assert.equal(r.winnerId, "B"); assert.equal(r.currentBid, 0);
});
test("Reizen: falscher Spieler / zu niedriges Gebot wird abgelehnt", () => {
  const cs = reizenState(["B", "C", "D", "A"]);
  assert.equal(tx(cs, { type: "bid", playerId: "C", amount: 2 }, ctx()), undefined);
  const after = tx(cs, { type: "bid", playerId: "B", amount: 3 }, ctx());
  assert.equal(tx(after, { type: "bid", playerId: "C", amount: 3 }, ctx()), undefined);
  assert.equal(tx(after, { type: "bid", playerId: "C", amount: 7 }, ctx()), undefined);
});
test("Ansage 0: Ansager mit 0 Stichen bekommt +6×Mult (kein 'Verfehlt')", () => {
  const r = { trump: T.bollen, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 0, B: 6 } };
  assert.deepEqual(KL.scoreRounds(["A", "B"], [r]).scores, { A: 26, B: 14 });
});

// ═══════════ Abschnitt 5.1: Pflicht zum Mitgehen ═══════════
test("Pflicht: Eichel, Ansager, ≤6 Punkte, 3. Mal raus", () => {
  assert.equal(KL.forcedReason("eichel", "X", "A", 20, 0), "eichel");
  assert.equal(KL.forcedReason("blatt", "A", "A", 20, 0), "ansager");
  assert.equal(KL.forcedReason("herzblind", "A", "A", 20, 0), null);
  assert.equal(KL.forcedReason("blatt", "X", "A", 6, 0), "punkte");
  assert.equal(KL.forcedReason("blatt", "X", "A", 7, 2), "serie");
  assert.equal(KL.forcedReason("blatt", "X", "A", 7, 1), null);
});
test("Aussetzen (5 Spieler) lässt die Raus-Serie unverändert", () => {
  const ids = ["A", "B", "C", "D", "E"];
  const r1 = { trump: T.blatt, ansagerId: "B", bidTricks: 1, sittingOutId: null, playerStatus: { A: "raus", B: "mit", C: "mit", D: "mit", E: "mit" }, playerTricks: { B: 3, C: 3 } };
  const r2 = { trump: T.blatt, ansagerId: "C", bidTricks: 1, sittingOutId: "A", playerStatus: { B: "mit", C: "mit", D: "mit", E: "mit" }, playerTricks: { B: 3, C: 3 } };
  assert.equal(KL.scoreRounds(ids, [r1, r2]).raus.A, 1);
});

// ═══════════ Vergleich mit dem Punktezähler (calculateScoresFromRounds in 20ab.html) ═══════════
function loadScorekeeper() {
  const src = fs.readFileSync(path.join(__dirname, "..", "20ab.html"), "utf8");
  const start = src.indexOf("function calculateScoresFromRounds(");
  const end = src.indexOf("\n}\n", start);
  assert.ok(start > 0 && end > start, "calculateScoresFromRounds nicht gefunden");
  return new Function("MAX_POINTS", src.slice(start, end + 2) + "\nreturn calculateScoresFromRounds;")(20);
}
test("Wertung identisch zum Punktezähler (2000 Zufallsspiele, 2–5 Spieler)", () => {
  const calc = loadScorekeeper();
  const rng = rngFrom(42);
  const pick = a => a[Math.floor(rng() * a.length)];
  for (let g = 0; g < 2000; g++) {
    const n = 2 + Math.floor(rng() * 4);
    const ids = ["A", "B", "C", "D", "E"].slice(0, n);
    const rounds = [];
    for (let r = 0; r < 1 + Math.floor(rng() * 12); r++) {
      const trump = pick(Object.values(T));
      const out = n === 5 && trump.id !== "herzblind" ? pick(ids) : null;
      const active = ids.filter(id => id !== out);
      const ansagerId = trump.id === "herzblind" ? null : pick(active);
      const playerStatus = {}, playerTricks = {};
      active.forEach(id => { playerStatus[id] = rng() < 0.7 ? "mit" : "raus"; });
      let left = 6;
      active.forEach((id, i) => { const t = i === active.length - 1 ? left : Math.floor(rng() * (left + 1)); playerTricks[id] = t; left -= t; });
      rounds.push({ trump, ansagerId, bidTricks: Math.floor(rng() * 7), sittingOutId: out, playerStatus, playerTricks });
    }
    const mine = KL.scoreRounds(ids, rounds);
    const theirs = calc(ids.map(id => ({ id })), rounds);
    assert.deepEqual(ids.map(id => mine.scores[id]), theirs.scores, `Spiel ${g}`);
    assert.deepEqual(mine.raus, theirs.consecutiveRaus, `Serie Spiel ${g}`);
  }
});

// ═══════════ Austeilen, 5 Spieler, Herz Blind ═══════════
test("Austeilen 4 Spieler: je 6 Karten, Talon 16, Reizen ab rechts vom Geber", () => {
  const cs = KL.newGameState({ playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 0 }, rngFrom(3));
  assert.equal(cs.phase, "playing");
  P4.forEach(id => assert.equal(cs.hands[id].length, 6));
  assert.equal(cs.talon.length, 16);
  assert.deepEqual(cs.reizen.order, ["B", "C", "D", "A"]);
});
test("Austeilen 5 Spieler: Geber bekommt KEINE Karten, Talon 16, reizt nicht mit", () => {
  const ids = ["A", "B", "C", "D", "E"];
  const cs = KL.newGameState({ playerIds: ids, joined: { A: 1, B: 1, C: 1, D: 1, E: 1 }, dealerIdx: 2 }, rngFrom(4));
  assert.equal(cs.hands.C, undefined);
  assert.equal(cs.talon.length, 16);
  assert.deepEqual(cs.reizen.order, ["D", "E", "A", "B"]);
});
test("Herz Blind: Angebot nach Überschreiten der 50 (Beispiel Runde 3), Zusage teilt neu an alle aus", () => {
  // Stand: Runden 1+2 gespielt, Runde 3 läuft, 6. Stich ist entschieden. A1 C5 D0 wie im Beispiel.
  const cs = {
    phase: "playing", playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 2, roundNo: 3,
    cardGameRounds: [R1, R2], hands: {}, talon: [], trumpId: "blatt", ansagerId: "A", bidTricks: 1,
    wentMit: { B: "raus" }, swapped: { A: true, C: true, D: true },
    reizen: { order: ["D", "A", "B", "C"], finished: true, winnerId: "A", currentBid: 1 },
    trick: { order: ["C", "D", "A"], trickNum: 6, resolved: true, winnerId: "C", tricksWon: { A: 1, C: 4 }, cardsPlayed: { C: card("blatt", "A") }, playOrder: ["C"] },
  };
  const next = tx(cs, { type: "advance", trickNum: 6, roundNo: 3 }, ctx(5));
  assert.ok(next);
  assert.deepEqual(KL.scoreRounds(P4, next.cardGameRounds).scores, { A: 19, B: 16, C: 11, D: 50 });
  assert.equal(next.dealerIdx, 3, "Geber ist jetzt D");
  assert.deepEqual(next.herzBlindOffer.candidates, ["D"]);
  assert.equal(tx(next, { type: "bid", playerId: next.reizen.order[0], amount: 1 }, ctx()), undefined, "kein Reizen während des Angebots");
  assert.equal(tx(next, { type: "herzBlind", playerId: "A", accept: true }, ctx()), undefined, "nur der Kandidat");
  const hb = tx(next, { type: "herzBlind", playerId: "D", accept: true }, ctx(6));
  assert.equal(hb.trumpId, "herzblind");
  P4.forEach(id => assert.equal(hb.hands[id].length, 6));
  assert.deepEqual(hb.trick.order, ["D", "A", "B", "C"], "D spielt an, alle mit");
  assert.ok(!hb.ansagerId, "kein Ansager bei Herz Blind");
});
test("Herz Blind zu fünft: auch der Geber bekommt nach Zusage Karten und spielt mit", () => {
  const ids = ["A", "B", "C", "D", "E"];
  let cs = KL.newGameState({ playerIds: ids, joined: { A: 1, B: 1, C: 1, D: 1, E: 1 }, dealerIdx: 0 }, rngFrom(7));
  cs = { ...cs, herzBlindOffer: { candidates: ["A"], askIdx: 0 } };
  const hb = tx(cs, { type: "herzBlind", playerId: "A", accept: true }, ctx(8));
  ids.forEach(id => assert.equal(hb.hands[id].length, 6));
  assert.equal(KL.sittingOut(KL.norm(hb)), null);
  assert.equal(hb.trick.order.length, 5);
});
test("Herz Blind Gleichstand: Ablehnung fragt den Nächsten, danach normales Reizen", () => {
  let cs = KL.newGameState({ playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 0 }, rngFrom(9));
  cs = { ...cs, herzBlindOffer: { candidates: ["C", "A"], askIdx: 0 } };
  const n1 = tx(cs, { type: "herzBlind", playerId: "C", accept: false }, ctx());
  assert.equal(n1.herzBlindOffer.askIdx, 1);
  const n2 = tx(n1, { type: "herzBlind", playerId: "A", accept: false }, ctx());
  assert.ok(!n2.herzBlindOffer);
  assert.ok(tx(n2, { type: "pass", playerId: "B" }, ctx()));
});

test("Herz Blind Reihenfolge: höchste Punktzahl zuerst, Gleichstand ausgelost", () => {
  // 5 Spieler, E ist Geber und setzt aus. Vorher A/B/C je 44, D 20. Letzte Runde Herz (×2):
  // A Ansager 2, macht 1 -> +16 = 60; B und C 0 Stiche -> +12 = 56; D 5 Stiche -> 10.
  const P5 = ["A", "B", "C", "D", "E"];
  const pre = [
    { trump: T.herz, ansagerId: "A", bidTricks: 6, playerStatus: { A: "mit", B: "mit", C: "mit", D: "mit", E: "mit" }, playerTricks: { E: 6 } },
    { trump: T.blatt, ansagerId: "B", bidTricks: 6, playerStatus: { A: "raus", B: "mit", C: "mit", D: "mit", E: "raus" }, playerTricks: { D: 6 } },
    { trump: T.blatt, ansagerId: "D", bidTricks: 1, playerStatus: { A: "raus", B: "raus", C: "mit", D: "mit", E: "raus" }, playerTricks: { D: 6 } },
  ];
  assert.deepEqual(KL.scoreRounds(P5, pre).scores, { A: 44, B: 44, C: 44, D: 20, E: 8 });
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const cs = {
      phase: "playing", playerIds: P5, joined: { A: 1, B: 1, C: 1, D: 1, E: 1 }, dealerIdx: 4, roundNo: 4,
      cardGameRounds: pre, hands: {}, talon: [], trumpId: "herz", ansagerId: "A", bidTricks: 2,
      wentMit: { A: "mit", B: "mit", C: "mit", D: "mit" }, swapped: { A: true, B: true, C: true, D: true },
      reizen: { order: ["A", "B", "C", "D"], finished: true, winnerId: "A", currentBid: 2 },
      trick: { order: ["A", "B", "C", "D"], trickNum: 6, resolved: true, winnerId: "D", tricksWon: { A: 1, D: 4 }, cardsPlayed: { A: card("herz", "A") }, playOrder: ["A"] },
    };
    const next = tx(cs, { type: "advance", trickNum: 6, roundNo: 4 }, ctx(seed));
    assert.deepEqual(KL.scoreRounds(P5, next.cardGameRounds).scores, { A: 60, B: 56, C: 56, D: 10, E: 8 });
    const cand = next.herzBlindOffer.candidates;
    assert.equal(cand[0], "A", "höchste Punktzahl zuerst");
    assert.deepEqual(cand.slice(1).sort(), ["B", "C"]);
    seen.add(cand.join(""));
  }
  assert.equal(seen.size, 2, "Gleichstand B/C wird ausgelost");
});
test("Herz Blind: Wer noch nicht gefragt wurde, ist nächste Runde zuerst dran; wer abgelehnt hat, nicht", () => {
  let cs = KL.newGameState({ playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 0 }, rngFrom(9));
  cs = { ...cs, herzBlindOffer: { candidates: ["A", "B", "C"], askIdx: 0 } };
  const n1 = tx(cs, { type: "herzBlind", playerId: "A", accept: false }, ctx());
  const hb = tx(n1, { type: "herzBlind", playerId: "B", accept: true }, ctx(3));
  assert.deepEqual(hb.hbPending, ["C"], "nur C wartet, A hat abgelehnt");
  // Runde-3-Beispiel mit wartendem B: B steht nur auf 16 -> seine Chance verfällt, nur D wird gefragt.
  const r3 = {
    phase: "playing", playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 2, roundNo: 3,
    cardGameRounds: [R1, R2], hands: {}, talon: [], trumpId: "blatt", ansagerId: "A", bidTricks: 1,
    wentMit: { B: "raus" }, swapped: { A: true, C: true, D: true }, hbPending: ["B"],
    reizen: { order: ["D", "A", "B", "C"], finished: true, winnerId: "A", currentBid: 1 },
    trick: { order: ["C", "D", "A"], trickNum: 6, resolved: true, winnerId: "C", tricksWon: { A: 1, C: 4 }, cardsPlayed: { C: card("blatt", "A") }, playOrder: ["C"] },
  };
  const next = tx(r3, { type: "advance", trickNum: 6, roundNo: 3 }, ctx(5));
  assert.deepEqual(next.herzBlindOffer.candidates, ["D"], "B ist unter 50: Chance verfallen");
  assert.ok(!next.hbPending, "Warteliste ist verbraucht");
});
test("Herz Blind: Wartender über 50 kommt vor dem neuen Überschreiter", () => {
  // Vorher A 38, B 56, C 20 (2x raus), D 2. Letzte Runde Blatt: A Ansager 6 verfehlt -> 50,
  // B 0 Stiche -> 62, C 6 Stiche -> 14, D 0 Stiche -> 8. B wartet aus der Vorrunde.
  const pre = [
    { trump: T.herz, ansagerId: "B", bidTricks: 6, playerStatus: { A: "mit", B: "mit", C: "raus", D: "mit" }, playerTricks: { D: 6 } },
    { trump: T.blatt, ansagerId: "B", bidTricks: 6, playerStatus: { A: "mit", B: "mit", C: "raus", D: "mit" }, playerTricks: { D: 6 } },
  ];
  assert.deepEqual(KL.scoreRounds(P4, pre).scores, { A: 38, B: 56, C: 20, D: 2 });
  const state = pending => ({
    phase: "playing", playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 2, roundNo: 3,
    cardGameRounds: pre, hands: {}, talon: [], trumpId: "blatt", ansagerId: "A", bidTricks: 6,
    wentMit: { A: "mit", B: "mit", C: "mit", D: "mit" }, swapped: { A: true, B: true, C: true, D: true }, hbPending: pending,
    reizen: { order: ["D", "A", "B", "C"], finished: true, winnerId: "A", currentBid: 6 },
    trick: { order: ["A", "B", "C", "D"], trickNum: 6, resolved: true, winnerId: "C", tricksWon: { C: 5 }, cardsPlayed: { C: card("blatt", "A") }, playOrder: ["C"] },
  });
  const next = tx(state(["B"]), { type: "advance", trickNum: 6, roundNo: 3 }, ctx(5));
  assert.deepEqual(KL.scoreRounds(P4, next.cardGameRounds).scores, { A: 50, B: 62, C: 14, D: 8 });
  assert.deepEqual(next.herzBlindOffer.candidates, ["B", "A"], "erst der Wartende, dann der Neue (genau 50 reicht)");
  const n2 = tx(next, { type: "herzBlind", playerId: "B", accept: false }, ctx());
  assert.equal(n2.herzBlindOffer.candidates[n2.herzBlindOffer.askIdx], "A", "lehnt B ab, wird A gefragt");
  const n3 = tx(state(["C"]), { type: "advance", trickNum: 6, roundNo: 3 }, ctx(5));
  assert.deepEqual(n3.herzBlindOffer.candidates, ["A"], "C steht auf 14: Chance verfallen");
});

// ═══════════ Mit/Raus, Tauschen, Rennsituationen ═══════════
function afterTrump(trumpId, ansagerId, seed) {
  const cs = KL.newGameState({ playerIds: P4, joined: { A: 1, B: 1, C: 1, D: 1 }, dealerIdx: 0 }, rngFrom(seed || 11));
  return { ...cs, reizen: { ...cs.reizen, finished: true, winnerId: ansagerId, currentBid: 2 }, trumpId, ansagerId, bidTricks: 2 };
}
// Alle Unentschlossenen entscheiden sich (Standard: mit)
function decideAll(cs, raus) {
  for (const pid of KL.undecidedIds(KL.norm(fb(cs)))) cs = tx(cs, { type: "wentMit", playerId: pid, status: (raus || []).includes(pid) ? "raus" : "mit" }, ctx());
  return cs;
}
test("Erst entscheiden alle Mit/Raus, dann wird getauscht; danach kein Wechsel mehr", () => {
  let cs = afterTrump("blatt", "B");
  assert.deepEqual(KL.undecidedIds(KL.norm(fb(cs))), ["A", "C", "D"], "Ansager B muss nicht gefragt werden");
  assert.deepEqual(KL.activePlayerIds(KL.norm(fb(cs))), ["A", "C", "D"]);
  assert.equal(tx(cs, { type: "swap", playerId: "B", cardIds: [] }, ctx()), undefined, "Tauschen erst nach allen Entscheidungen");
  cs = tx(cs, { type: "wentMit", playerId: "A", status: "raus" }, ctx());
  cs = tx(cs, { type: "wentMit", playerId: "A", status: "mit" }, ctx());
  assert.equal(cs.wentMit.A, "mit", "umentscheiden, solange nicht alle entschieden haben");
  cs = tx(cs, { type: "wentMit", playerId: "C", status: "mit" }, ctx());
  cs = tx(cs, { type: "wentMit", playerId: "D", status: "raus" }, ctx());
  assert.ok(!cs.trick);
  assert.equal(tx(cs, { type: "wentMit", playerId: "A", status: "raus" }, ctx()), undefined, "nach allen Entscheidungen fest");
  assert.equal(tx(cs, { type: "swap", playerId: "D", cardIds: [] }, ctx()), undefined, "Raus-Spieler tauscht nicht");
  for (const id of ["A", "B", "C"]) cs = tx(cs, { type: "swap", playerId: id, cardIds: [] }, ctx());
  assert.ok(cs.trick, "Stich hat begonnen");
  assert.deepEqual(cs.trick.order, ["B", "C", "A"]);
});
test("Eichel: niemand muss sich entscheiden, es geht direkt ans Tauschen", () => {
  const cs = afterTrump("eichel", "B");
  assert.deepEqual(KL.undecidedIds(KL.norm(fb(cs))), []);
  assert.ok(tx(cs, { type: "swap", playerId: "A", cardIds: [] }, ctx()));
});
test("Mindestens 2 müssen mit: letzter Raus wird abgelehnt", () => {
  let cs = afterTrump("blatt", "B");
  cs = tx(cs, { type: "wentMit", playerId: "A", status: "raus" }, ctx());
  cs = tx(cs, { type: "wentMit", playerId: "C", status: "raus" }, ctx());
  assert.equal(KL.rausBlockedReason(KL.norm(fb(cs)), "D"), "Mindestens 2 müssen mitgehen");
  assert.equal(tx(cs, { type: "wentMit", playerId: "D", status: "raus" }, ctx()), undefined);
});
test("Eichel: niemand darf raus", () => {
  const cs = afterTrump("eichel", "B");
  assert.equal(tx(cs, { type: "wentMit", playerId: "A", status: "raus" }, ctx()), undefined);
});
test("Tauschen: Limit, fremde Karten, Doppelte und ≤3 Punkte werden abgelehnt", () => {
  const cs = decideAll(afterTrump("blatt", "B"));
  const h = cs.hands.A.map(c => c.id);
  assert.equal(tx(cs, { type: "swap", playerId: "A", cardIds: h.slice(0, 5) }, ctx()), undefined, "max 4 bei 4 Spielern");
  assert.equal(tx(cs, { type: "swap", playerId: "A", cardIds: [cs.hands.B[0].id] }, ctx()), undefined, "fremde Karte");
  assert.equal(tx(cs, { type: "swap", playerId: "A", cardIds: [h[0], h[0]] }, ctx()), undefined, "doppelt");
  const ok = tx(cs, { type: "swap", playerId: "A", cardIds: h.slice(0, 4) }, ctx());
  assert.equal(ok.hands.A.length, 6); assert.equal(ok.talon.length, 12);
  assert.equal(tx(ok, { type: "swap", playerId: "A", cardIds: [] }, ctx()), undefined, "nur einmal");
  const low = { ...afterTrump("blatt", "B"), cardGameRounds: [{ trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 6, B: 0 } }, { trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 6, B: 0 } }, { trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 5, B: 1 } }] };
  assert.equal(KL.standings(KL.norm(low)).scores.A, 3);
  Object.assign(low, decideAll(low));
  assert.equal(tx(low, { type: "swap", playerId: "A", cardIds: [h[0]] }, ctx()), undefined, "≤3 Punkte: kein Tausch");
  assert.ok(tx(low, { type: "swap", playerId: "A", cardIds: [] }, ctx()), "'Kein Tausch' geht");
});
test("Gleichzeitiges Tauschen zweier Spieler geht nicht verloren (Transaktion auf Server-Stand)", () => {
  const base = decideAll(afterTrump("blatt", "B"));
  const s1 = tx(base, { type: "swap", playerId: "A", cardIds: [base.hands.A[0].id] }, ctx());
  const s2 = tx(s1, { type: "swap", playerId: "C", cardIds: [base.hands.C[0].id] }, ctx());
  assert.ok(s2.swapped.A && s2.swapped.C);
  const all = [...s2.hands.A, ...s2.hands.C].map(c => c.id);
  assert.equal(new Set(all).size, all.length, "keine Karte doppelt gezogen");
});
test("Gleichzeitiger Beitritt geht nicht verloren; ausgeteilt wird, wenn alle da sind", () => {
  let cs = { phase: "joining", playerIds: P4, joined: { A: true }, dealerIdx: 1, scored: false };
  cs = tx(cs, { type: "join", playerId: "B" }, ctx());
  cs = tx(cs, { type: "join", playerId: "C" }, ctx());
  assert.equal(tx(cs, { type: "join", playerId: "C" }, ctx()), undefined, "doppelt = keine Änderung");
  cs = tx(cs, { type: "join", playerId: "D" }, ctx());
  assert.equal(cs.phase, "playing"); assert.equal(cs.dealerIdx, 1); assert.equal(cs.scored, false);
});
test("'Nächster Stich' greift nur einmal, auch wenn alle Geräte ihn auslösen", () => {
  let cs = decideAll(afterTrump("blatt", "B"));
  for (const id of P4) cs = tx(cs, { type: "swap", playerId: id, cardIds: [] }, ctx());
  for (let i = 0; i < 4; i++) {
    const n = KL.norm(fb(cs));
    const pid = n.trick.order[n.trick.turnIdx];
    const h = n.hands[pid];
    cs = tx(cs, { type: "play", playerId: pid, cardId: h.find(c => KL.isLegalPlay(c, h, n.trick.ledSuit, n.trumpId)).id }, ctx());
  }
  assert.equal(cs.trick.resolved, true);
  const once = tx(cs, { type: "advance", trickNum: 1, roundNo: 1 }, ctx());
  assert.equal(once.trick.trickNum, 2);
  assert.equal(tx(once, { type: "advance", trickNum: 1, roundNo: 1 }, ctx()), undefined, "zweites Gerät: nichts passiert");
  assert.equal(tx(once, { type: "play", playerId: once.trick.order[1], cardId: "x" }, ctx()), undefined, "nicht am Zug");
});
test("Unerlaubte Karte (Farbzwang) wird abgelehnt", () => {
  const cs = {
    phase: "playing", playerIds: ["A", "B"], roundNo: 1, trumpId: "herz", ansagerId: "A", bidTricks: 1,
    hands: { A: [card("eichel", "A")], B: [card("eichel", "U"), card("herz", "A")] },
    trick: { order: ["A", "B"], turnIdx: 1, ledSuit: "eichel", cardsPlayed: { A: card("eichel", "K") }, playOrder: ["A"], trickNum: 1 },
  };
  assert.equal(tx(cs, { type: "play", playerId: "B", cardId: "herz_A_1" }, ctx()), undefined);
  assert.ok(tx(cs, { type: "play", playerId: "B", cardId: "eichel_U_1" }, ctx()));
});

// ═══════════ Spielende + Registry ═══════════
test("Spielende: gameOver mit Ergebnis, Geld, nächstem Geber; Registry genau einmal", () => {
  // A steht bei 2 Punkten und macht im 6. Stich seinen 2. Stich -> 0 -> Sieger.
  const pre = [{ trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 6, B: 0 } },
    { trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 6, B: 0 } },
    { trump: T.blatt, ansagerId: "A", bidTricks: 0, playerStatus: { A: "mit", B: "mit" }, playerTricks: { A: 6, B: 0 } }];
  assert.equal(KL.scoreRounds(["A", "B"], pre).scores.A, 2);
  const cs = {
    phase: "playing", scored: true, sessionId: "S1", playerIds: ["A", "B"], joined: { A: true, B: true }, dealerIdx: 1, roundNo: 4,
    cardGameRounds: pre, hands: {}, talon: [], trumpId: "blatt", ansagerId: "B", bidTricks: 1, swapped: { A: true, B: true },
    reizen: { order: ["A", "B"], finished: true, winnerId: "B", currentBid: 1 },
    trick: { order: ["A", "B"], trickNum: 6, resolved: true, winnerId: "A", tricksWon: { A: 1, B: 4 }, cardsPlayed: { A: card("blatt", "A") }, playOrder: ["A"] },
  };
  const over = tx(cs, { type: "advance", trickNum: 6, roundNo: 4 }, ctx(12));
  assert.equal(over.phase, "gameOver");
  // Firebase kann die Transaktion mehrfach ausführen: die Spiel-ID muss dabei gleich bleiben
  // (im Browser-Test landete das Spiel sonst doppelt in der Registry).
  assert.equal(tx(cs, { type: "advance", trickNum: 6, roundNo: 4 }, ctx(99)).result.gameId, over.result.gameId);
  assert.equal(over.result.gameId, "S1-1");
  assert.deepEqual(over.result.finalScores, [0, 34]);
  assert.deepEqual(over.result.winnerIndices, [0]);
  assert.equal(over.result.nextDealerId, "A");
  assert.equal(over.result.money[0], 3.4);
  assert.equal(over.pastGames.length, 1);
  assert.equal(tx(over, { type: "advance", trickNum: 6, roundNo: 4 }, ctx()), undefined, "kein zweites Spielende");

  const reg = [{ id: "A", name: "T1", games: [] }, { id: "B", name: "T2" }, { id: "Z", name: "Fremd", games: [{ id: "old" }] }];
  const meta = { timestamp: "t", date: "11.12.2026", sessionId: "S1", rounds: over.cardGameRounds };
  const r1 = KL.addGameToRegistry(reg, over.result, meta);
  assert.equal(r1[0].games.length, 1); assert.equal(r1[1].games.length, 1); assert.equal(r1[2].games.length, 1);
  assert.equal(r1[0].games[0].won, true); assert.equal(r1[1].games[0].moneyDelta, -3.4000000000000004);
  assert.equal(KL.addGameToRegistry(r1, over.result, meta), undefined, "zweiter Versuch: nichts");
  assert.equal(KL.addGameToRegistry(null, over.result, meta), undefined, "leere Registry nie überschreiben");
  assert.equal(KL.addGameToRegistry([], over.result, meta), undefined);

  assert.equal(tx(over, { type: "newGame", afterGameId: over.result.gameId }, ctx()), undefined, "erst speichern, dann neues Spiel");
  const saved = tx(over, { type: "markSaved", gameId: over.result.gameId }, ctx());
  assert.equal(saved.result.saved, true);
  const ng = tx(saved, { type: "newGame", afterGameId: over.result.gameId }, ctx(13));
  assert.equal(ng.phase, "playing"); assert.equal(ng.dealerIdx, 0, "Sieger A gibt zuerst"); assert.equal(ng.gameNo, 2);
  assert.equal(ng.pastGames.length, 1); assert.equal(KL.arr(ng.cardGameRounds).length, 0);
  assert.equal(tx(ng, { type: "newGame", afterGameId: over.result.gameId }, ctx()), undefined, "nicht doppelt");
});
test("Neues Spiel mit neuem Spieler -> Beitrittsphase", () => {
  const over = { phase: "gameOver", playerIds: ["A", "B"], joined: { A: true, B: true }, scored: false, result: { gameId: "g", nextDealerId: "B" } };
  const ng = tx(over, { type: "newGame", afterGameId: "g", playerIds: ["A", "B", "C"] }, ctx());
  assert.equal(ng.phase, "joining"); assert.equal(ng.dealerIdx, 1); assert.equal(ng.scored, false);
});

// ═══════════ Zufällige Komplettspiele (2–5 Spieler) mit Firebase-Rundreise ═══════════
function randomStep(cs, rng) {
  const c = KL.norm(fb(cs));
  const pick = a => a[Math.floor(rng() * a.length)];
  if (c.phase === "joining") return { type: "join", playerId: c.playerIds.find(p => !c.joined[p]) };
  if (c.herzBlindOffer) return { type: "herzBlind", playerId: c.herzBlindOffer.candidates[c.herzBlindOffer.askIdx], accept: rng() < 0.5 };
  if (!c.reizen.finished && !c.trumpId) {
    const pid = c.reizen.order[c.reizen.turnIdx];
    return (rng() < 0.25 && c.reizen.currentBid < 4) ? { type: "bid", playerId: pid, amount: c.reizen.currentBid + 1 } : { type: "pass", playerId: pid };
  }
  if (!c.trumpId) return { type: "trump", playerId: c.reizen.winnerId, suitId: pick(KL.SUIT_IDS) };
  if (!c.trick && !KL.mitDecisionDone(c)) {
    const pid = pick(KL.undecidedIds(c));
    return { type: "wentMit", playerId: pid, status: (rng() < 0.3 && !KL.rausBlockedReason(c, pid)) ? "raus" : "mit" };
  }
  if (!c.trick) {
    const open = KL.mitIds(c).filter(p => !c.swapped[p]);
    const pid = pick(open);
    const lim = KL.standings(c).scores[pid] <= 3 ? 0 : Math.min(KL.maxSwap(c.playerIds.length), c.talon.length);
    const n = Math.floor(rng() * (lim + 1));
    return { type: "swap", playerId: pid, cardIds: KL.shuffle(c.hands[pid], rng).slice(0, n).map(x => x.id) };
  }
  if (c.trick.resolved) return { type: "advance", trickNum: c.trick.trickNum, roundNo: c.roundNo };
  const pid = c.trick.order[c.trick.turnIdx];
  const h = c.hands[pid];
  const legal = h.filter(x => KL.isLegalPlay(x, h, c.trick.ledSuit, c.trumpId));
  return { type: "play", playerId: pid, cardId: pick(legal).id };
}
test("300 zufällige Komplettspiele laufen ohne Hänger bis zum Sieger durch", () => {
  const rng = rngFrom(2026);
  let rounds = 0, blind = 0;
  for (let g = 0; g < 300; g++) {
    const n = 2 + (g % 4);
    const ids = ["A", "B", "C", "D", "E"].slice(0, n);
    let cs = KL.newGameState({ playerIds: ids, joined: { A: true }, dealerIdx: g % n, scored: true }, rng);
    const c2 = ctx(g + 100);
    let steps = 0;
    while (KL.norm(fb(cs)).phase !== "gameOver") {
      const c = KL.norm(fb(cs));
      // Invariante: zu Beginn jedes Stichs haben alle Mitspieler gleich viele Karten
      if (c.trick && c.trick.playOrder.length === 0) {
        const want = 7 - c.trick.trickNum;
        c.trick.order.forEach(pid => assert.equal(c.hands[pid].length, want, `Handgröße Spiel ${g}`));
      }
      if (c.trick && c.trick.trickNum === 1 && c.trick.playOrder.length === 0 && c.trumpId === "herzblind") blind++;
      const a = randomStep(cs, rng);
      const next = tx(cs, a, c2);
      assert.ok(next, `Spiel ${g}: Aktion ${JSON.stringify(a)} abgelehnt -> Hänger`);
      if (a.type === "advance" && a.trickNum === 6) rounds++;
      cs = next;
      assert.ok(++steps < 200000, `Spiel ${g}: kein Ende`);
    }
    const end = KL.norm(fb(cs));
    const sc = KL.standings(end).scores;
    assert.ok(end.result.winnerIndices.every(i => sc[ids[i]] <= 0));
    end.cardGameRounds.forEach(r => {
      const total = Object.values(r.playerTricks || {}).reduce((s, x) => s + x, 0);
      assert.equal(total, 6, "6 Stiche pro Runde");
    });
  }
  assert.ok(blind > 0, "Herz Blind kam vor");
  console.log(`   (${rounds} Runden gespielt, davon ${blind} Herz-Blind-Runden)`);
});

test("Tisch: ich unten, Nächster rechts, gleichmäßig verteilt (2–5 Spieler)", () => {
  for (let n = 2; n <= 5; n++) {
    const ids = ["A", "B", "C", "D", "E"].slice(0, n);
    const seats = KL.seatLayout(ids, "C".charCodeAt(0) - 65 < n ? "C" : "A");
    const me = seats[0];
    assert.equal(seats.length, n);
    assert.deepEqual([me.x, me.y], [50, 100], "ich sitze unten in der Mitte");
    // jeder Spieler genau einmal, Reihenfolge = Spielreihenfolge ab mir
    assert.deepEqual([...seats.map(s => s.id)].sort(), ids);
    seats.forEach((s, k) => assert.equal(s.id, ids[(ids.indexOf(me.id) + k) % n]));
    // gleiche Abstände
    seats.forEach((s, k) => k && assert.equal(Math.round((seats[k - 1].deg - s.deg + 360) % 360), Math.round(360 / n)));
    // alles innerhalb der Tischfläche
    seats.forEach(s => assert.ok(s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100));
  }
  // 2 Spieler: Gegner genau gegenüber; 4 Spieler: Nächster rechts, dann oben, dann links
  assert.deepEqual(KL.seatLayout(["A", "B"], "A").map(s => [s.x, s.y]), [[50, 100], [50, 0]]);
  assert.deepEqual(KL.seatLayout(["A", "B", "C", "D"], "B").map(s => s.id + ":" + s.x + "/" + s.y), ["B:50/100", "C:100/50", "D:50/0", "A:0/50"]);
  // Zuschauer: erster Spieler unten
  assert.equal(KL.seatLayout(["A", "B", "C"], null)[0].id, "A");
  assert.deepEqual(KL.seatLayout(undefined, "A"), []);
});

console.log(`\n${passed} bestanden, ${failures.length} fehlgeschlagen`);
process.exit(failures.length ? 1 : 0);
