/* ═══════════════════════════════════════════════════════════════════════════════════
   20 Ab – Kartenlos-Modus: reine Spiellogik (ohne Darstellung, ohne Firebase)

   Einzige Regelquelle: REGELN-20-AB.md. Läuft im Browser (window.KL) und in Node
   (require("./20ab-kartenlos.js")) für die automatischen Tests.

   Grundidee: Der komplette Kartenstand einer Session ("cs") liegt in Firebase. Jede
   Spieleraktion ist eine REINE Funktion  KL.apply(cs, action, ctx) -> neuer Stand
   oder undefined (= Aktion ungültig/veraltet). 20ab.html ruft sie innerhalb einer
   Firebase-Transaktion auf. Dadurch:
     - entscheidet immer der aktuelle Server-Stand, nie ein veralteter Gerätestand,
     - überschreiben sich gleichzeitige Aktionen nicht gegenseitig,
     - wird jeder Schritt (z. B. "nächster Stich") genau einmal ausgeführt, auch wenn
       ihn mehrere Geräte gleichzeitig auslösen.
   ═══════════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  "use strict";

  // ── Konstanten (Regeln Abschnitte 1, 2, 10, 11) ──
  const SUIT_IDS = ["eichel", "herz", "bollen", "blatt"];
  const RANKS = ["A", "10", "K", "O", "U"];
  const RANK_VALUE = { A: 5, "10": 4, K: 3, O: 2, U: 1 };
  const MULTIPLIER = { eichel: 1, bollen: 1, blatt: 1, herz: 2, herzblind: 4 };
  const START_POINTS = 20;
  const HAND_SIZE = 6;
  const TRICKS_PER_ROUND = 6;
  const CENT_PER_POINT = 0.10;
  const HERZ_BLIND_LIMIT = 50;

  // Texte für die Pflicht-Gründe (identisch zu getForcedReason im Punktezähler)
  const FORCED_LABEL = {
    eichel: "🌰 Eichel-Runde Pflicht",
    ansager: "📣 Ansager Pflicht",
    punkte: "⚠️ Punkte ≤ 6 Pflicht",
    serie: "🚨 3. Mal Pflicht",
  };

  // ── Kleine Helfer ──
  // Firebase speichert keine leeren Objekte/Arrays und kein null: solche Felder fehlen
  // nach dem Zurücklesen. arr()/obj() machen daraus wieder etwas Benutzbares.
  function arr(x) {
    if (Array.isArray(x)) return x.filter(v => v !== null && v !== undefined);
    if (x && typeof x === "object") return Object.keys(x).sort((a, b) => a - b).map(k => x[k]);
    return [];
  }
  function obj(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }

  // Firebase lehnt undefined-Werte ab -> vor dem Zurückgeben rekursiv entfernen.
  function clean(v) {
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === "object") {
      const out = {};
      Object.keys(v).forEach(k => { if (v[k] !== undefined) out[k] = clean(v[k]); });
      return out;
    }
    return v;
  }

  function buildDeck() {
    const deck = [];
    SUIT_IDS.forEach(suit => RANKS.forEach(rank => {
      deck.push({ id: `${suit}_${rank}_1`, suit, rank, copy: 1 });
      deck.push({ id: `${suit}_${rank}_2`, suit, rank, copy: 2 });
    }));
    return deck;
  }

  function shuffle(list, rng) {
    const r = rng || Math.random;
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Abschnitt 5.2: maximale Tauschanzahl nach Spielerzahl
  function maxSwap(playerCount) {
    if (playerCount <= 2) return 6;
    if (playerCount === 3) return 5;
    return 4;
  }

  // Abschnitt 9: bei genau 5 Spielern setzt der Geber aus – außer bei Herz Blind
  function sittingOutFor(playerIds, dealerIdx, trumpId) {
    if (trumpId === "herzblind") return null;
    return playerIds.length === 5 ? (playerIds[dealerIdx] || null) : null;
  }

  // Reihenfolge eines Stichs: ab Anspieler reihum in Sitzordnung, nur "mit"-Spieler
  function trickOrder(playerIds, leaderId, mitIds) {
    const n = playerIds.length;
    const start = playerIds.indexOf(leaderId);
    const order = [];
    for (let i = 0; i < n; i++) {
      const pid = playerIds[(start + i) % n];
      if (mitIds.includes(pid)) order.push(pid);
    }
    return order;
  }

  // Abschnitt 6: Farbzwang, dann Stichzwang, sonst frei
  function isLegalPlay(card, hand, ledSuit, trumpId) {
    if (trumpId === "herzblind" || !ledSuit) return true;
    if (hand.some(c => c.suit === ledSuit)) return card.suit === ledSuit;
    if (hand.some(c => c.suit === trumpId)) return card.suit === trumpId;
    return true;
  }

  // Abschnitt 6: höchster Trumpf, sonst höchste Karte der angespielten Farbe,
  // bei gleichen Karten die zuerst gelegte. trumpId ist hier die echte Farbe ("herz"
  // bei Herz Blind).
  function trickWinner(cardsPlayed, playOrder, ledSuit, trumpId) {
    const trumps = playOrder.filter(pid => cardsPlayed[pid].suit === trumpId);
    const pool = trumps.length ? trumps : playOrder.filter(pid => cardsPlayed[pid].suit === ledSuit);
    let best = pool[0];
    pool.slice(1).forEach(pid => {
      if (RANK_VALUE[cardsPlayed[pid].rank] > RANK_VALUE[cardsPlayed[best].rank]) best = pid;
    });
    return best;
  }

  // Abschnitt 5.1: Pflicht zum Mitgehen (Punkte/Serie VOR der Runde)
  function forcedReason(trumpId, ansagerId, playerId, scoreBefore, rausBefore) {
    if (trumpId === "eichel") return "eichel";
    if (trumpId !== "herzblind" && ansagerId && ansagerId === playerId) return "ansager";
    if (scoreBefore <= 6) return "punkte";
    if (rausBefore >= 2) return "serie";
    return null;
  }

  // Abschnitt 10: Punktestände + Raus-Serien aus der Rundenliste eines Spiels.
  // Gleiches Rundenformat wie im Punktezähler (trump-Objekt, playerStatus, playerTricks,
  // sittingOutId, ansagerId, bidTricks), damit gespeicherte Spiele kompatibel bleiben.
  function scoreRounds(playerIds, rounds) {
    const scores = {}, raus = {};
    playerIds.forEach(id => { scores[id] = START_POINTS; raus[id] = 0; });
    arr(rounds).forEach(r => {
      const trumpId = r.trump && r.trump.id;
      const mult = (r.trump && typeof r.trump.multiplier === "number") ? r.trump.multiplier : MULTIPLIER[trumpId];
      const ansagerId = trumpId !== "herzblind" ? (r.ansagerId || null) : null;
      const status = obj(r.playerStatus), tricksMap = obj(r.playerTricks);
      playerIds.forEach(id => {
        if (r.sittingOutId && r.sittingOutId === id) return; // Aussetzen: nichts ändert sich
        const forced = forcedReason(trumpId, ansagerId, id, scores[id], raus[id]);
        const mit = forced ? true : status[id] === "mit";
        if (!mit) { raus[id] += 1; return; }
        raus[id] = 0;
        const tricks = tricksMap[id] || 0;
        if (ansagerId === id && tricks < (r.bidTricks || 0)) scores[id] += (6 + r.bidTricks) * mult;
        else if (tricks > 0) scores[id] -= tricks * mult;
        else scores[id] += 6 * mult;
      });
    });
    return { scores, raus };
  }

  // Abschnitt 11: Geld (fiktiv) – gleiche Formel wie saveGameResult im Punktezähler
  function moneyFor(finalScores, winnerIndices) {
    const losers = finalScores.map((pts, i) => ({ pts, i })).filter(p => !winnerIndices.includes(p.i));
    const pot = losers.reduce((s, l) => s + l.pts * CENT_PER_POINT, 0);
    const perWinner = winnerIndices.length ? Math.round((pot / winnerIndices.length) * 100) / 100 : 0;
    return finalScores.map((pts, i) => winnerIndices.includes(i) ? perWinner : -(pts * CENT_PER_POINT));
  }

  // ── Stand normalisieren (fehlende Felder nach Firebase-Rundreise ergänzen) ──
  function norm(cs) {
    if (!cs || typeof cs !== "object") return null;
    const c = { ...cs };
    c.playerIds = arr(c.playerIds);
    c.joined = { ...obj(c.joined) };
    const hands = {};
    Object.keys(obj(c.hands)).forEach(pid => { hands[pid] = arr(c.hands[pid]); });
    c.hands = hands;
    c.talon = arr(c.talon);
    c.wentMit = { ...obj(c.wentMit) };
    c.swapped = { ...obj(c.swapped) };
    c.cardGameRounds = arr(c.cardGameRounds);
    c.pastGames = arr(c.pastGames);
    c.dealerIdx = c.dealerIdx || 0;
    c.roundNo = c.roundNo || c.cardGameRounds.length + 1;
    c.trumpId = c.trumpId || null;
    c.ansagerId = c.ansagerId || null;
    c.hbCallerId = c.hbCallerId || null;
    if (typeof c.bidTricks !== "number") c.bidTricks = null;
    if (c.reizen) {
      const r = c.reizen;
      c.reizen = {
        order: arr(r.order), turnIdx: r.turnIdx || 0, currentBid: r.currentBid || 0,
        currentBidderId: r.currentBidderId || null, passed: { ...obj(r.passed) },
        finished: !!r.finished, winnerId: r.winnerId || null,
      };
    } else c.reizen = null;
    if (c.trick) {
      const t = c.trick;
      c.trick = {
        order: arr(t.order), turnIdx: t.turnIdx || 0, ledSuit: t.ledSuit || null,
        cardsPlayed: { ...obj(t.cardsPlayed) }, playOrder: arr(t.playOrder),
        tricksWon: { ...obj(t.tricksWon) }, trickNum: t.trickNum || 1,
        resolved: !!t.resolved, winnerId: t.winnerId || null,
      };
    } else c.trick = null;
    if (c.herzBlindOffer) {
      const cand = arr(c.herzBlindOffer.candidates);
      c.herzBlindOffer = cand.length ? { candidates: cand, askIdx: c.herzBlindOffer.askIdx || 0 } : null;
    } else c.herzBlindOffer = null;
    c.hbPending = arr(c.hbPending);
    return c;
  }

  // ── Abgeleitete Werte (für Logik UND Anzeige) ──
  function standings(c) { return scoreRounds(c.playerIds, c.cardGameRounds); }
  function sittingOut(c) { return sittingOutFor(c.playerIds, c.dealerIdx, c.trumpId); }
  function hand(c, pid) { return arr(c.hands[pid]); }

  function forcedFor(c, pid, st) {
    if (!c.trumpId) return null;
    const s = st || standings(c);
    return forcedReason(c.trumpId, c.ansagerId, pid, s.scores[pid], s.raus[pid]);
  }

  // Wer geht (effektiv) mit? Pflicht -> mit, sonst eigene Wahl, unentschieden zählt als mit.
  function mitIds(c, wentMitOverride) {
    const wm = wentMitOverride || c.wentMit;
    const out = sittingOut(c);
    const st = standings(c);
    return c.playerIds.filter(pid => pid !== out && (forcedFor(c, pid, st) || (wm[pid] || "mit") === "mit"));
  }

  // Wer muss sich noch für Mit/Raus entscheiden? (Abschnitt 5: nach der Trumpfwahl entscheidet
  // sich jeder, erst DANACH wird getauscht.) Pflicht-Spieler und der Aussetzer sind automatisch raus
  // aus dieser Frage.
  function undecidedIds(c) {
    if (!c.trumpId || c.trumpId === "herzblind") return [];
    const out = sittingOut(c);
    const st = standings(c);
    return c.playerIds.filter(pid => pid !== out && !forcedFor(c, pid, st) && !c.wentMit[pid]);
  }
  function mitDecisionDone(c) { return !!c.trumpId && undecidedIds(c).length === 0; }

  // Darf dieser Spieler gerade "Raus" wählen? Liefert null oder einen Grund (Text).
  function rausBlockedReason(c, pid) {
    const f = forcedFor(c, pid);
    if (f) return FORCED_LABEL[f];
    const min = c.ansagerId ? 2 : 1;
    if (mitIds(c, { ...c.wentMit, [pid]: "raus" }).length < min) return "Mindestens 2 müssen mitgehen";
    return null;
  }

  // Wer ist gerade woran am Zug? (für Anzeige: Hervorhebung des aktiven Spielers)
  function activePlayerIds(c) {
    if (!c || c.phase !== "playing") return [];
    if (c.herzBlindOffer) return [c.herzBlindOffer.candidates[c.herzBlindOffer.askIdx]];
    if (c.reizen && !c.reizen.finished && !c.trumpId) return [c.reizen.order[c.reizen.turnIdx]];
    if (c.reizen && c.reizen.finished && !c.trumpId) return [c.reizen.winnerId];
    if (c.trick) return c.trick.resolved ? [] : [c.trick.order[c.trick.turnIdx]];
    if (c.trumpId && !mitDecisionDone(c)) return undecidedIds(c);
    if (c.trumpId) return mitIds(c).filter(pid => !c.swapped[pid]);
    return [];
  }

  // ── Sitzordnung für die Tischansicht ──
  // Ich sitze unten (Ego-Perspektive), alle anderen gleichmäßig auf einer Ellipse um den Tisch.
  // Reihenfolge wie im Spiel: der Nächste in der Liste ist "rechts" von mir (Regel "rechts vom
  // Geber" = nächster in der Liste), also gegen den Uhrzeigersinn: unten -> rechts -> oben -> links.
  // Zuschauer (meId fehlt): der erste Spieler sitzt unten.
  // Liefert je Spieler x/y in Prozent der Tischfläche (0..100, Mitte 50/50) und den Winkel.
  function seatLayout(playerIds, meId) {
    const ids = arr(playerIds);
    const n = ids.length;
    if (!n) return [];
    const start = Math.max(0, ids.indexOf(meId));
    return ids.map((_, k) => {
      const rel = k; // 0 = unten (ich), 1 = rechts daneben, ...
      const id = ids[(start + rel) % n];
      const deg = 90 - rel * 360 / n; // Bildschirm-Koordinaten: 90° = unten, 0° = rechts
      const rad = deg * Math.PI / 180;
      const round = v => Math.round(v * 10) / 10;
      return { id, rel, deg: (deg + 360) % 360, x: round(50 + 50 * Math.cos(rad)), y: round(50 + 50 * Math.sin(rad)) };
    });
  }

  // ── Austeilen (Abschnitt 4) ──
  // Bei 5 Spielern bekommt der aussetzende Geber KEINE Karten (Entscheidung Aron,
  // 2026-12-11) -> 16 Karten im Talon, das reicht für jeden Tausch.
  function deal(base, dealerIdx, rng, herzBlindOffer) {
    const ids = base.playerIds;
    const out = sittingOutFor(ids, dealerIdx, null);
    const deck = shuffle(buildDeck(), rng);
    const hands = {};
    ids.forEach(pid => { if (pid !== out) hands[pid] = deck.splice(0, HAND_SIZE); });
    const order = [];
    for (let i = 1; i <= ids.length; i++) {
      const pid = ids[(dealerIdx + i) % ids.length];
      if (pid !== out) order.push(pid); // Reizen beginnt rechts vom Geber, Geber zuletzt
    }
    return {
      ...base,
      phase: "playing",
      dealerIdx,
      roundNo: base.cardGameRounds.length + 1,
      hands, talon: deck,
      reizen: { order, turnIdx: 0, currentBid: 0, currentBidderId: null, passed: {}, finished: false, winnerId: null },
      trumpId: null, ansagerId: null, bidTricks: null, hbCallerId: null,
      wentMit: {}, swapped: {}, trick: null,
      herzBlindOffer: herzBlindOffer || null,
      result: null,
    };
  }

  // Grundfelder eines Spiels, die über alle Runden erhalten bleiben
  function gameBase(c) {
    return {
      sessionId: c.sessionId || null,
      scored: c.scored !== false,
      playerIds: c.playerIds,
      joined: c.joined,
      gameNo: c.gameNo || 1,
      cardGameRounds: c.cardGameRounds,
      pastGames: c.pastGames,
    };
  }

  function newTrick(c, leaderId, order, trickNum, tricksWon) {
    return { order, turnIdx: 0, ledSuit: null, cardsPlayed: {}, playOrder: [], tricksWon: tricksWon || {}, trickNum, resolved: false, winnerId: null };
  }

  // Haben sich alle entschieden und alle "mit"-Spieler getauscht, beginnt der erste Stich.
  function maybeStartTricks(c) {
    if (!c.trumpId || c.trick || !mitDecisionDone(c)) return c;
    const mit = mitIds(c);
    if (!mit.every(pid => c.swapped[pid])) return c;
    return { ...c, trick: newTrick(c, c.ansagerId, trickOrder(c.playerIds, c.ansagerId, mit), 1) };
  }

  // ── Neues Spiel / Session-Start ──
  // opts: { sessionId, playerIds, joined, dealerIdx, scored, pastGames, gameNo }
  function newGameState(opts, rng) {
    const base = {
      sessionId: opts.sessionId || null,
      scored: opts.scored !== false,
      playerIds: opts.playerIds.slice(),
      joined: {},
      gameNo: opts.gameNo || 1,
      cardGameRounds: [],
      pastGames: arr(opts.pastGames),
    };
    base.playerIds.forEach(pid => { if (obj(opts.joined)[pid]) base.joined[pid] = true; });
    const dealerIdx = opts.dealerIdx || 0;
    if (base.playerIds.every(pid => base.joined[pid])) return clean(deal(base, dealerIdx, rng, null));
    return clean({ ...base, phase: "joining", dealerIdx });
  }

  // ── Rundenende (Abschnitte 10, 11, 8) ──
  function finishRound(c, tricksWon, ctx) {
    const isBlind = c.trumpId === "herzblind";
    const out = sittingOut(c);
    const st = standings(c);
    const playerStatus = {}, playerTricks = {};
    c.playerIds.forEach(pid => {
      playerTricks[pid] = tricksWon[pid] || 0;
      if (pid === out) return;
      playerStatus[pid] = (forcedFor(c, pid, st) || (c.wentMit[pid] || "mit") === "mit") ? "mit" : "raus";
    });
    const round = {
      roundNum: c.cardGameRounds.length + 1,
      trump: ctx.trumpObj(c.trumpId),
      playerStatus, playerTricks,
      dealerIdx: c.dealerIdx,
      sittingOutId: out,
      ansagerId: isBlind ? null : c.ansagerId,
      bidTricks: isBlind ? null : c.bidTricks,
    };
    const rounds = [...c.cardGameRounds, round];
    const after = scoreRounds(c.playerIds, rounds).scores;
    const base = { ...gameBase(c), cardGameRounds: rounds };

    const winnerIndices = c.playerIds.map((pid, i) => after[pid] <= 0 ? i : -1).filter(i => i !== -1);
    if (winnerIndices.length) {
      // Spielende: Endstände unter 0 auf 0 kappen, Geld verteilen, nächsten Geber
      // (Sieger, bei mehreren ausgelost) genau EINMAL hier festlegen.
      const finalScores = c.playerIds.map(pid => Math.max(0, after[pid]));
      const money = moneyFor(finalScores, winnerIndices);
      const nextDealerId = c.playerIds[winnerIndices[Math.floor(ctx.rng() * winnerIndices.length)]];
      // Feste Spiel-ID (Session + Spielnummer): Firebase kann eine Transaktion mehrfach
      // ausführen – eine zufällige ID würde dabei wechseln und das Spiel doppelt speichern.
      const gameId = c.sessionId ? `${c.sessionId}-${c.gameNo || 1}` : ctx.newId();
      const result = {
        gameId, playerIds: c.playerIds.slice(), finalScores, winnerIndices, money,
        nextDealerId, finishedAt: ctx.now(), saved: false,
      };
      return {
        ...base, phase: "gameOver", dealerIdx: c.dealerIdx, roundNo: rounds.length,
        result,
        pastGames: [...c.pastGames, { gameId: result.gameId, playerIds: result.playerIds, finalScores, winnerIndices, money }],
      };
    }

    // Herz-Blind-Berechtigung: wer hat mit DIESER Runde die 50 von unten überschritten?
    // Reihenfolge: höchste Punktzahl zuerst, bei Gleichstand ausgelost (Entscheidung Aron, 12.12.2026).
    // Vorne stehen die, die in der Vorrunde noch nicht gefragt wurden, weil jemand angenommen hatte –
    // aber nur, wenn sie noch auf 50 oder mehr stehen, sonst verfällt die Chance (Aron, 12.12.2026).
    const crossers = c.playerIds.filter(pid => st.scores[pid] < HERZ_BLIND_LIMIT && after[pid] >= HERZ_BLIND_LIMIT);
    const pending = c.hbPending.filter(pid => c.playerIds.includes(pid) && after[pid] >= HERZ_BLIND_LIMIT);
    const fresh = shuffle(crossers.filter(pid => !pending.includes(pid)), ctx.rng).sort((a, b) => after[b] - after[a]);
    const candidates = [...pending, ...fresh];
    const offer = candidates.length ? { candidates, askIdx: 0 } : null;
    return deal(base, (c.dealerIdx + 1) % c.playerIds.length, ctx.rng, offer);
  }

  // ── Aktionen ──
  // Jede gibt den neuen Stand zurück oder undefined, wenn sie (jetzt) nicht erlaubt ist.
  const ACTIONS = {
    // Beitreten in der Wartephase; sind alle da, wird ausgeteilt.
    join(c, a, ctx) {
      if (c.phase !== "joining" || !c.playerIds.includes(a.playerId)) return;
      if (c.joined[a.playerId]) return;
      const joined = { ...c.joined, [a.playerId]: true };
      const next = { ...c, joined };
      if (c.playerIds.every(pid => joined[pid])) return deal(gameBase(next), c.dealerIdx, ctx.rng, null);
      return next;
    },

    // Herz-Blind-Angebot annehmen/ablehnen (nur der gerade gefragte Kandidat)
    herzBlind(c, a, ctx) {
      const offer = c.herzBlindOffer;
      if (c.phase !== "playing" || !offer || offer.candidates[offer.askIdx] !== a.playerId) return;
      if (!a.accept) {
        const nextIdx = offer.askIdx + 1;
        return { ...c, herzBlindOffer: nextIdx < offer.candidates.length ? { ...offer, askIdx: nextIdx } : null };
      }
      // Zusage: neu mischen und an ALLE austeilen (auch an den sonst aussetzenden Geber),
      // niemand sieht seine Karten, kein Reizen, kein Tausch, alle mit.
      const deck = shuffle(buildDeck(), ctx.rng);
      const hands = {}, wentMit = {}, swapped = {};
      c.playerIds.forEach(pid => { hands[pid] = deck.splice(0, HAND_SIZE); wentMit[pid] = "mit"; swapped[pid] = true; });
      // Wer noch nicht gefragt wurde, bekommt in der nächsten Runde die Chance (gleiche Reihenfolge).
      // Wer schon abgelehnt hat, nicht mehr.
      const next = {
        ...c, hands, talon: deck, herzBlindOffer: null, hbPending: offer.candidates.slice(offer.askIdx + 1),
        trumpId: "herzblind", ansagerId: null, bidTricks: null, hbCallerId: a.playerId,
        wentMit, swapped,
      };
      next.trick = newTrick(next, a.playerId, trickOrder(c.playerIds, a.playerId, c.playerIds), 1);
      return next;
    },

    // Reizen: höher bieten (Abschnitt 7)
    bid(c, a) {
      const r = c.reizen;
      if (c.phase !== "playing" || c.herzBlindOffer || !r || r.finished || c.trumpId) return;
      if (r.order[r.turnIdx] !== a.playerId) return;
      const amount = a.amount;
      if (!Number.isInteger(amount) || amount <= r.currentBid || amount > 6) return;
      return { ...c, reizen: { ...r, currentBid: amount, currentBidderId: a.playerId, passed: {}, turnIdx: (r.turnIdx + 1) % r.order.length } };
    },

    // Reizen: "gut" (passen, nicht endgültig)
    pass(c, a) {
      const r = c.reizen;
      if (c.phase !== "playing" || c.herzBlindOffer || !r || r.finished || c.trumpId) return;
      if (r.order[r.turnIdx] !== a.playerId) return;
      const passed = { ...r.passed, [a.playerId]: true };
      const nextIdx = (r.turnIdx + 1) % r.order.length;
      if (r.currentBid === 0) {
        // Niemand hat geboten: erst wenn alle "gut" gesagt haben -> Ansage 0, Ansager ist
        // der Erste der Reiz-Reihenfolge.
        if (r.order.every(pid => passed[pid])) {
          return { ...c, reizen: { ...r, passed, finished: true, winnerId: r.order[0], currentBidderId: r.order[0] } };
        }
        return { ...c, reizen: { ...r, passed, turnIdx: nextIdx } };
      }
      if (r.order[nextIdx] === r.currentBidderId) {
        return { ...c, reizen: { ...r, passed, finished: true, winnerId: r.currentBidderId } };
      }
      return { ...c, reizen: { ...r, passed, turnIdx: nextIdx } };
    },

    // Trumpf wählen (nur der Reiz-Gewinner)
    trump(c, a) {
      const r = c.reizen;
      if (c.phase !== "playing" || !r || !r.finished || c.trumpId || r.winnerId !== a.playerId) return;
      if (!SUIT_IDS.includes(a.suitId)) return;
      return maybeStartTricks({ ...c, trumpId: a.suitId, ansagerId: r.winnerId, bidTricks: r.currentBid });
    },

    // Mit / Raus (Abschnitt 5.1)
    wentMit(c, a) {
      if (c.phase !== "playing" || !c.trumpId || c.trumpId === "herzblind" || c.trick) return;
      if (a.status !== "mit" && a.status !== "raus") return;
      if (!c.playerIds.includes(a.playerId) || a.playerId === sittingOut(c)) return;
      if (forcedFor(c, a.playerId)) return;
      if (a.status === "raus" && rausBlockedReason(c, a.playerId)) return;
      // Umentscheiden geht nur, solange noch nicht alle entschieden haben; danach wird getauscht.
      if (mitDecisionDone(c)) return;
      // Die letzte Entscheidung kann den ersten Stich auslösen (wenn niemand mehr tauschen muss).
      return maybeStartTricks({ ...c, wentMit: { ...c.wentMit, [a.playerId]: a.status } });
    },

    // Tauschen (Abschnitt 5.2); cardIds leer = "kein Tausch"
    swap(c, a) {
      if (c.phase !== "playing" || !c.trumpId || c.trumpId === "herzblind" || c.trick) return;
      const pid = a.playerId;
      if (!mitDecisionDone(c)) return; // erst entscheiden alle, dann wird getauscht
      if (c.swapped[pid] || !mitIds(c).includes(pid)) return;
      const ids = arr(a.cardIds);
      const h = hand(c, pid);
      if (new Set(ids).size !== ids.length || !ids.every(id => h.some(card => card.id === id))) return;
      if (ids.length > maxSwap(c.playerIds.length) || ids.length > c.talon.length) return;
      if (ids.length > 0 && standings(c).scores[pid] <= 3) return;
      const next = {
        ...c,
        hands: { ...c.hands, [pid]: [...h.filter(card => !ids.includes(card.id)), ...c.talon.slice(0, ids.length)] },
        talon: c.talon.slice(ids.length),
        swapped: { ...c.swapped, [pid]: true },
      };
      return maybeStartTricks(next);
    },

    // Karte ausspielen (Abschnitt 6)
    play(c, a) {
      const t = c.trick;
      if (c.phase !== "playing" || !t || t.resolved || t.order[t.turnIdx] !== a.playerId) return;
      const h = hand(c, a.playerId);
      const card = h.find(x => x.id === a.cardId);
      if (!card) return;
      const realTrump = c.trumpId === "herzblind" ? "herz" : c.trumpId;
      if (!isLegalPlay(card, h, t.ledSuit, c.trumpId === "herzblind" ? "herzblind" : realTrump)) return;
      const cardsPlayed = { ...t.cardsPlayed, [a.playerId]: card };
      const playOrder = [...t.playOrder, a.playerId];
      const ledSuit = t.ledSuit || card.suit;
      const hands = { ...c.hands, [a.playerId]: h.filter(x => x.id !== card.id) };
      const done = playOrder.length >= t.order.length;
      return {
        ...c, hands,
        trick: {
          ...t, cardsPlayed, playOrder, ledSuit, turnIdx: t.turnIdx + 1,
          resolved: done, winnerId: done ? trickWinner(cardsPlayed, playOrder, ledSuit, realTrump) : null,
        },
      };
    },

    // Nach einem kompletten Stich: nächster Stich oder Rundenwertung. Mehrere Geräte
    // lösen das gleichzeitig aus – trickNum/roundNo sorgen dafür, dass es nur einmal greift.
    advance(c, a, ctx) {
      const t = c.trick;
      if (c.phase !== "playing" || !t || !t.resolved) return;
      if (t.trickNum !== a.trickNum || c.roundNo !== a.roundNo) return;
      const tricksWon = { ...t.tricksWon, [t.winnerId]: (t.tricksWon[t.winnerId] || 0) + 1 };
      if (t.trickNum >= TRICKS_PER_ROUND) return finishRound(c, tricksWon, ctx);
      return { ...c, trick: newTrick(c, t.winnerId, trickOrder(c.playerIds, t.winnerId, t.order), t.trickNum + 1, tricksWon) };
    },

    // Nach Spielende: neues Spiel derselben Session (ggf. mit geänderter Spielerliste)
    newGame(c, a, ctx) {
      if (c.phase !== "gameOver" && c.phase !== "finished") return;
      if (a.afterGameId && (!c.result || c.result.gameId !== a.afterGameId)) return;
      // Gewertetes Spiel muss erst gespeichert sein, sonst ginge das Ergebnis verloren.
      if (c.phase === "gameOver" && c.scored !== false && c.result && !c.result.saved) return;
      const playerIds = arr(a.playerIds).length ? arr(a.playerIds) : c.playerIds;
      // Sieger des letzten Spiels gibt zuerst (Abschnitt 9); Altbestand ohne Ergebnis:
      // Geber aus der Session (fallbackDealerIdx).
      const nextDealerId = c.result && c.result.nextDealerId;
      const won = playerIds.indexOf(nextDealerId);
      const dealerIdx = won !== -1 ? won : Math.min(Math.max(0, a.fallbackDealerIdx || 0), playerIds.length - 1);
      return newGameState({
        sessionId: c.sessionId, playerIds, joined: c.joined, dealerIdx,
        scored: c.scored, pastGames: c.pastGames, gameNo: (c.gameNo || 1) + 1,
      }, ctx.rng);
    },

    // Spielende wurde in die Registry geschrieben
    markSaved(c, a) {
      if (c.phase !== "gameOver" || !c.result || c.result.gameId !== a.gameId || c.result.saved) return;
      return { ...c, result: { ...c.result, saved: true } };
    },
  };

  const DEFAULT_SUITS = {
    eichel: { id: "eichel", label: "Eichel", multiplier: 1 },
    herz: { id: "herz", label: "Herz", multiplier: 2 },
    bollen: { id: "bollen", label: "Bollen", multiplier: 1 },
    blatt: { id: "blatt", label: "Blatt", multiplier: 1 },
    herzblind: { id: "herzblind", label: "Herz Blind", multiplier: 4 },
  };

  // ctx (optional): { suits: Array der SUITS-Objekte aus 20ab.html, rng, newId, now }
  function makeCtx(ctx) {
    const c = ctx || {};
    const suits = c.suits || Object.values(DEFAULT_SUITS);
    return {
      rng: c.rng || Math.random,
      newId: c.newId || (() => Math.random().toString(36).slice(2, 9)),
      now: c.now || (() => new Date().toISOString()),
      trumpObj: id => suits.find(s => s.id === id) || DEFAULT_SUITS[id],
    };
  }

  // Haupteinstieg: Aktion auf einen Stand anwenden.
  function apply(cs, action, ctx) {
    const c = norm(cs);
    if (!c || !action || !ACTIONS[action.type]) return undefined;
    const next = ACTIONS[action.type](c, action, makeCtx(ctx));
    return next ? clean(next) : undefined;
  }

  // ── Speichern eines gewerteten Spiels in die Registry (rein, testbar) ──
  // Hängt das Spiel bei allen beteiligten Spielern an. Gibt undefined zurück, wenn die
  // Registry ungültig ist oder das Spiel (gleiche gameId) schon drinsteht -> so wird ein
  // Spiel garantiert nur EINMAL gespeichert, egal wie viele Geräte es versuchen.
  function addGameToRegistry(registry, result, meta) {
    if (!Array.isArray(registry) || registry.length === 0 || !result || !result.gameId) return undefined;
    if (registry.some(p => p && arr(p.games).some(g => g && g.id === result.gameId))) return undefined;
    const players = result.playerIds.map(pid => {
      const p = registry.find(x => x && x.id === pid);
      return { id: pid, name: p ? p.name : "?" };
    });
    return registry.map(p => {
      if (!p) return p;
      const idx = result.playerIds.indexOf(p.id);
      if (idx === -1) return p;
      return {
        ...p,
        games: [...arr(p.games), {
          id: result.gameId,
          timestamp: meta.timestamp, date: meta.date,
          sessionId: meta.sessionId || null,
          players,
          finalScores: result.finalScores.slice(),
          winnerIndices: result.winnerIndices.slice(),
          rounds: meta.rounds,
          won: result.winnerIndices.includes(idx),
          moneyDelta: result.money[idx],
          abortedManually: false,
          cardMode: true,
        }],
      };
    });
  }

  const KL = {
    SUIT_IDS, RANKS, RANK_VALUE, MULTIPLIER, START_POINTS, HAND_SIZE, TRICKS_PER_ROUND, FORCED_LABEL,
    arr, obj, clean, norm, buildDeck, shuffle, maxSwap, sittingOutFor, trickOrder, isLegalPlay,
    trickWinner, forcedReason, scoreRounds, moneyFor,
    standings, sittingOut, hand, forcedFor, mitIds, undecidedIds, mitDecisionDone, rausBlockedReason, activePlayerIds, seatLayout,
    newGameState, apply, addGameToRegistry,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = KL;
  else root.KL = KL;
})(typeof window !== "undefined" ? window : globalThis);
