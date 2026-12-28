// Lobby von „Wann war das? 2026“: Jeder tippt am eigenen Handy, eines davon ist der Host.
// Der Host führt den Raum und rechnet, die anderen bekommen nur ihre Sicht darauf.
// Wie regeln.js ohne Browser und ohne Uhr. Getestet mit:  node tools/wann-war-das.test.js
(function (wurzel, bauen) {
  if (typeof module === "object" && module.exports) module.exports = bauen(require("./regeln.js"));
  else wurzel.WWD_RAUM = bauen(wurzel.WWD);
})(typeof self !== "undefined" ? self : this, function (W) {
  "use strict";

  const FASSUNG = 1; // hochzählen, wenn alte und neue Seiten sich nicht mehr verstehen
  const BUCHSTABEN = "BCDFGHJKLMNPQRSTVWXZ", CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/; // ohne Vokale entstehen keine Wörter

  const neuerCode = zufall => Array.from({ length: 4 }, () => BUCHSTABEN[Math.floor(zufall() * BUCHSTABEN.length)]).join("");
  const codeAus = t => String(t || "").toUpperCase().replace(/[^A-Z]/g, "");
  function saubererName(t) {
    const ohne = String(t ?? "").replace(/\s+/g, " ").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/ +/g, " ").trim();
    return [...ohne].slice(0, 18).join("").trim();
  }

  const kopie = r => JSON.parse(JSON.stringify(r));
  const finde = (r, id) => r.spieler.find(p => p.id === id);
  const laeuft = r => !!r.stand && r.stand.phase !== "ende";
  // Gehört zu genau einer Frage in genau einem Spiel. So landet ein verspäteter Tipp nie in der nächsten Runde.
  const marke = r => [r.spiel, r.stand.runde, r.stand.stich ? r.stand.stich.nr : 0].join(".");

  function neuerRaum(code, id, name, einst) {
    return { v: 1, code, host: id, spieler: [{ id, name: saubererName(name), da: true }], einst, spiel: 0, plaetze: {}, stand: null };
  }

  // Gibt [Raum, Grund] zurück. Ohne Grund ist die Person dabei.
  function beitreten(r, id, name) {
    const n = kopie(r), alt = finde(n, id);
    if (alt) { if (alt.da) return [r, null]; alt.da = true; return [n, null]; }
    const sauber = saubererName(name), klein = sauber.toLocaleLowerCase("de");
    if (!sauber) return [r, "name"];
    const gleich = n.spieler.find(p => p.name.toLocaleLowerCase("de") === klein);
    if (gleich) {
      // Dieselbe Person mit einem anderen Browser: Sie bekommt ihren verwaisten Platz zurück.
      if (gleich.da || gleich.id === n.host) return [r, "vergeben"];
      if (n.plaetze[gleich.id]) { n.plaetze[id] = n.plaetze[gleich.id]; delete n.plaetze[gleich.id]; }
      gleich.id = id; gleich.da = true;
      return [n, null];
    }
    if (n.spieler.length >= W.MAX_TEILNEHMER) return [r, "voll"];
    n.spieler.push({ id, name: sauber, da: true });
    return [n, null];
  }

  function getrennt(r, id) {
    const p = finde(r, id);
    if (!p || !p.da || id === r.host) return r;
    const n = kopie(r); finde(n, id).da = false; return n;
  }

  function verlassen(r, id) {
    if (!finde(r, id) || id === r.host) return r;
    const n = kopie(r);
    n.spieler = n.spieler.filter(p => p.id !== id);
    if (n.stand && n.plaetze[id]) n.stand = W.aussteigen(n.stand, n.plaetze[id]);
    delete n.plaetze[id];
    return n;
  }

  const einstellungen = r => ({ ...r.einst, modus: "einzel", gleichzeitig: true, namen: r.spieler.filter(p => p.da).map(p => p.name) });
  const hinweise = (r, fragen) => W.startHinweise(einstellungen(r), fragen);
  function einstellen(r, einst) { if (laeuft(r)) return r; const n = kopie(r); n.einst = einst; return n; }

  // Es spielen alle mit, die gerade verbunden sind.
  function starten(r, fragen, gesehen, zufall) {
    if (laeuft(r)) return r;
    const stand = W.neuesSpiel(einstellungen(r), fragen, gesehen, zufall);
    if (!stand) return r;
    const n = kopie(r);
    n.spieler = n.spieler.filter(p => p.da); n.spiel++; n.stand = stand;
    n.plaetze = Object.fromEntries(n.spieler.map((p, i) => [p.id, stand.teilnehmer[i].id]));
    return n;
  }
  function zurLobby(r) { if (!r.stand || laeuft(r)) return r; const n = kopie(r); n.stand = null; n.plaetze = {}; return n; }

  const mitStand = (r, stand) => (stand === r.stand ? r : { ...r, stand });
  // Was ein Handy über den eigenen Tipp meldet. Dieselbe Meldung darf beliebig oft kommen.
  function tippen(r, id, m) {
    const platz = r.plaetze[id];
    if (!r.stand || !platz || !m || m.marke !== marke(r)) return r;
    const s = W.waehlenVon(r.stand, platz, m.tag);
    return mitStand(r, m.ein ? W.einloggenVon(s, platz) : s);
  }
  const vergehen = (r, ms) => (r.stand ? mitStand(r, W.vergehenAlle(r.stand, ms)) : r);
  // Sind alle Tipps da, wird sofort aufgelöst.
  const aufloesen = (r, frageMit) => (r.stand && r.stand.phase === "bereit" ? mitStand(r, W.aufloesen(r.stand, frageMit.get(r.stand.frage).tag)) : r);
  const weiter = (r, fragen, gesehen, zufall) => (r.stand ? mitStand(r, W.weiter(r.stand, fragen, gesehen, zufall)) : r);

  // ---------- Was ein einzelnes Handy sieht ----------
  // Fremde Tipps, die Lösung und kommende Fragen verlassen den Host erst, wenn sie dran sind.
  // Wer gerade tippt, bekommt einen Stand, als wäre er allein an der Reihe. So passt der Tippbildschirm für beide Spielarten.
  function sicht(r, id, frageMit) {
    const v = { fassung: FASSUNG, code: r.code, spieler: r.spieler.map(p => ({ name: p.name, da: p.da, host: p.id === r.host, ich: p.id === id })), stand: null, fragen: [] };
    const s = r.stand; if (!s) return v;
    const ich = r.plaetze[id] || null, offen = s.phase === "alle";
    const tippt = offen && s.reihenfolge.includes(ich) && !s.tipps[ich];
    const frage = (fid, ganz) => { const f = frageMit.get(fid); return { id: fid, frage: f.frage, kontext: f.kontext, aufloesung: ganz ? f.aufloesung : "", quelle: ganz ? f.quelle : "" }; };
    const da = new Set(r.spieler.filter(p => p.da).map(p => r.plaetze[p.id]));
    v.stand = {
      v: 1, modus: "einzel", marke: marke(r), ich, phase: offen ? (tippt ? "tipp" : "warten") : s.phase,
      einst: { zeit: s.einst.zeit }, plan: { length: s.plan.length }, runde: s.runde, stich: s.stich && { nr: s.stich.nr, ids: s.stich.ids },
      teilnehmer: s.teilnehmer, frage: s.frage, alle: s.reihenfolge, reihenfolge: tippt ? [ich] : s.reihenfolge, dran: 0,
      fertig: Object.keys(s.tipps), weg: s.teilnehmer.filter(t => !t.raus && !da.has(t.id)).map(t => t.id),
      auswahl: tippt ? s.wahl[ich] ?? null : null, rest: offen ? Math.max(0, Math.round(s.rest - W.KULANZ)) : 0,
      tipps: offen ? (s.tipps[ich] ? { [ich]: s.tipps[ich] } : {}) : s.tipps,
      ergebnis: offen ? null : s.ergebnis, verlierer: s.verlierer, verlauf: [], bilanz: s.phase === "ende" ? W.bilanz(s) : null,
    };
    v.fragen.push(frage(s.frage, !offen));
    const b = v.stand.bilanz && v.stand.bilanz.bester;
    if (b && b.frage !== s.frage) v.fragen.push(frage(b.frage, true));
    return v;
  }

  // Was übers Netz kommt, kann jeder geschrieben haben. Hier wird die Sicht neu zusammengesetzt,
  // mit nichts als geprüften Zahlen und Texten. Passt etwas nicht, kommt null.
  function lesen(x) {
    const nein = () => { throw new Error("unlesbar"); };
    const zahl = (w, von, bis) => (Number.isInteger(w) && w >= von && w <= bis ? w : nein());
    const text = (w, laenge) => (typeof w === "string" ? w.slice(0, laenge) : nein());
    const platz = w => (/^t\d{1,2}$/.test(w) ? w : nein());
    const liste = (w, fn, hoechstens = W.MAX_TEILNEHMER) => (Array.isArray(w) && w.length <= hoechstens ? w.map(fn) : nein());
    const tag = w => (w === null ? null : zahl(w, 1, W.TAGE)), viel = 365 * 200;
    const jePlatz = (w, fn) => Object.fromEntries(liste(Object.keys(w), k => [platz(k), fn(w[k])]));
    const phase = w => (["tipp", "warten", "aufloesung", "ende"].includes(w) ? w : nein());
    try {
      const s = x.stand;
      return {
        fassung: zahl(x.fassung, 1, 9999), code: CODE.test(x.code) ? x.code : nein(),
        spieler: liste(x.spieler, p => ({ name: text(p.name, 40), da: p.da === true, host: p.host === true, ich: p.ich === true })),
        fragen: liste(x.fragen, f => ({ id: text(f.id, 20), frage: text(f.frage, 400), kontext: text(f.kontext, 600), aufloesung: text(f.aufloesung, 900), quelle: /^https:\/\//.test(f.quelle) ? text(f.quelle, 600) : "" })),
        stand: s === null ? null : {
          v: 1, modus: "einzel", marke: text(s.marke, 20), ich: s.ich === null ? null : platz(s.ich), phase: phase(s.phase),
          einst: { zeit: zahl(s.einst.zeit, 1, 600) }, plan: { length: zahl(s.plan.length, 1, W.MAX_RUNDEN) }, runde: zahl(s.runde, 0, W.MAX_RUNDEN),
          stich: s.stich === null ? null : { nr: zahl(s.stich.nr, 1, 999), ids: liste(s.stich.ids, platz) },
          teilnehmer: liste(s.teilnehmer, t => ({ id: platz(t.id), nr: zahl(t.nr, 0, 99), name: text(t.name, 40), punkte: zahl(t.punkte, 0, viel), raus: t.raus === true })),
          frage: text(s.frage, 20), alle: liste(s.alle, platz), reihenfolge: liste(s.reihenfolge, platz), dran: 0, fertig: liste(s.fertig, platz), weg: liste(s.weg, platz),
          auswahl: tag(s.auswahl), rest: zahl(s.rest, 0, 600000), tipps: jePlatz(s.tipps, t => ({ tag: tag(t.tag), zeitablauf: t.zeitablauf === true })),
          ergebnis: s.ergebnis === null ? null : { loesung: zahl(s.ergebnis.loesung, 1, W.TAGE), punkte: jePlatz(s.ergebnis.punkte, p => zahl(p, 0, 365)) },
          verlierer: liste(s.verlierer, platz), verlauf: [],
          bilanz: s.bilanz === null ? null : { treffer: zahl(s.bilanz.treffer, 0, 9999), bester: s.bilanz.bester === null ? null : { id: platz(s.bilanz.bester.id), punkte: zahl(s.bilanz.bester.punkte, 0, 365), frage: text(s.bilanz.bester.frage, 20) } },
        },
      };
    } catch { return null; }
  }

  return { FASSUNG, CODE, neuerCode, codeAus, saubererName, laeuft, neuerRaum, beitreten, getrennt, verlassen, hinweise, einstellen, starten, zurLobby, tippen, vergehen, aufloesen, weiter, sicht, lesen };
});
