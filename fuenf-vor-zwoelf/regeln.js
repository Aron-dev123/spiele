// Spielregeln von „Quer durch 2027“. Reine Funktionen ohne Oberfläche, mit Node testbar.
(function (w, f) { const m = f(); if (typeof module === "object" && module.exports) module.exports = m; else w.FVE = m; })(typeof self !== "undefined" ? self : this, () => {
  "use strict";
  const JAHR = 2027, MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const KURZ = { Januar: "Jan.", Februar: "Feb.", August: "Aug.", September: "Sept.", Oktober: "Okt.", November: "Nov.", Dezember: "Dez." };
  const LAENGEN = { kurz: 24, normal: 36, lang: 48 };
  const STUFEN = ["leicht", "mittel", "knifflig"], SCHRITTE = { leicht: 2, mittel: 3, knifflig: 4 };
  const DATUM_SCHRITTE = 3, CHALLENGE_SCHRITTE = 3, UNENTSCHIEDEN_SCHRITTE = 1, CHALLENGE_ALLE = 2;
  const ZEITEN = [45, 60, 90], WISSEN_ZEIT = 45, MEHR_ZEIT = 30;
  const VORMACHEN = ["erklaeren", "zeichnen", "pantomime"];
  const MIN_TEAMS = 2, MAX_TEAMS = 4, MIN_LEUTE = 2, MAX_LEUTE = 5;

  const mische = (liste, zufall) => { const a = liste.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Das Spielfeld ist ein Jahr: je nach Länge zwei, drei oder vier Felder pro Monat.
  // form: "voll" 11. September, "knapp" 11. Sept., "zahl" 11.9.
  const monat = (feld, laenge) => Math.floor(feld / (laenge / 12)), monatsAnfang = (feld, laenge) => feld % (laenge / 12) === 0;
  const tag = (feld, laenge) => { const je = laenge / 12; return { 2: [1, 16], 3: [1, 11, 21], 4: [1, 8, 15, 22] }[je][feld % je]; };
  const datum = (feld, laenge, form = "voll") => { if (feld >= laenge) return "Ziel"; const m = monat(feld, laenge), t = tag(feld, laenge); return form === "zahl" ? `${t}.${m + 1}.` : `${t}. ${form === "knapp" ? KURZ[MONATE[m]] || MONATE[m] : MONATE[m]}`; };

  // Fünf Felder wiederholen sich in gleicher Reihenfolge. So landet man nach 2, 3 oder 4 Schritten
  // immer auf einer anderen Aufgabe. Der fünfte Platz wechselt zwischen „Wann war das?“ und „Alle raten“.
  function brett(laenge, zufall) {
    const folge = mische([...VORMACHEN, "wissen", "beide"], zufall), zuerst = zufall() < 0.5 ? 0 : 1;
    // Auf dem Startfeld beginnt niemand mit dem Duell
    while (folge[0] === "beide") folge.push(folge.shift());
    const felder = []; let n = zuerst;
    for (let i = 0; i < laenge; i++) { const f = folge[i % 5]; felder.push(f === "beide" ? ["datum", "alle"][n++ % 2] : f); }
    felder.push("ziel");
    return felder;
  }

  // Noch nie gespielte Einträge zuerst, danach die, die am längsten her sind.
  function ziehen(liste, gesehen, zufall, ausser = []) {
    const frei = liste.filter(x => !ausser.includes(x.id)); if (!frei.length) return null;
    const neu = frei.filter(x => !gesehen.includes(x.id));
    if (neu.length) return neu[Math.floor(zufall() * neu.length)];
    return frei.reduce((a, b) => (gesehen.lastIndexOf(b.id) < gesehen.lastIndexOf(a.id) ? b : a));
  }

  function neuesSpiel(einst, zufall) {
    const teams = einst.teams.map((t, i) => ({ nr: i, name: t.name, leute: t.leute.slice() }));
    if (teams.length < MIN_TEAMS || teams.length > MAX_TEAMS || teams.some(t => t.leute.length < MIN_LEUTE || t.leute.length > MAX_LEUTE)) throw new Error("Es braucht 2 bis 4 Teams mit je 2 bis 5 Personen.");
    const laenge = LAENGEN[einst.laenge]; if (!laenge) throw new Error("Unbekannte Spiellänge");
    return {
      v: 1, teams, laenge, zeit: einst.zeit, material: einst.material.slice(), felder: brett(laenge, zufall),
      pos: teams.map(() => 0), vorn: teams.map(() => 0), joker: teams.map(() => ({ tausch: true, zeit: true, feld: true })),
      dran: Math.floor(zufall() * teams.length), zuege: 0, runde: 1, phase: "brett", aufgabe: null, letzte: null,
      challenges: [], zielaufgaben: [], sieger: null, bilanz: teams.map(() => ({ geschafft: 0, versucht: 0, challenges: 0 })),
    };
  }

  const feldart = s => s.felder[s.pos[s.dran]];
  const amZiel = (s, t = s.dran) => s.pos[t] >= s.laenge;
  // Wer macht vor? Im Team reihum, unabhängig vom Ausgang.
  const vormacher = s => { const t = s.teams[s.dran]; return t.leute[s.vorn[s.dran] % t.leute.length]; };
  const ratende = s => { const v = s.vorn[s.dran] % s.teams[s.dran].leute.length; return s.teams[s.dran].leute.filter((_, i) => i !== v); };

  // Aufgabe starten. art ist nur beim Joker „Andere Aufgabe“ gesetzt.
  function beginnen(s, stufe, eintrag, art = feldart(s), form = art) {
    if (s.phase !== "brett" || amZiel(s)) return s;
    if (!s.felder.includes(art) || art === "ziel") return s;
    const n = Object.assign({}, s, { aufgabe: { art, form, stufe, id: eintrag, rest: (art === "wissen" ? WISSEN_ZEIT : s.zeit) * 1000, tipps: {}, offen: false } });
    n.phase = art === "datum" ? "datum" : art === "wissen" ? "wissen" : "geheim";
    if (art === "datum") { n.aufgabe.reihe = s.teams.map((_, i) => (s.dran + i) % s.teams.length); n.aufgabe.stelle = 0; n.aufgabe.stufe = null; }
    return n;
  }
  const aufdecken = s => (s.phase === "geheim" ? Object.assign({}, s, { phase: "begriff" }) : s);
  function starten(s) {
    if (!["begriff", "wissen", "ziel"].includes(s.phase) || s.aufgabe.laeuft || s.aufgabe.offen) return s;
    return Object.assign({}, s, { phase: s.phase === "begriff" ? "lauf" : s.phase, aufgabe: Object.assign({}, s.aufgabe, { laeuft: true }) });
  }
  function vergehen(s, ms) {
    if (!s.aufgabe || !s.aufgabe.laeuft || s.aufgabe.offen || s.aufgabe.rest <= 0) return s;
    return Object.assign({}, s, { aufgabe: Object.assign({}, s.aufgabe, { rest: Math.max(0, s.aufgabe.rest - ms) }) });
  }
  function antworten(s, wahl = null) { // Wissensfrage aufdecken, wahl = angetippte Antwort bei „Leicht“
    if (s.phase !== "wissen" || s.aufgabe.offen) return s;
    return Object.assign({}, s, { aufgabe: Object.assign({}, s.aufgabe, { offen: true, laeuft: false, wahl }) });
  }
  function jokerNutzen(s, welcher) {
    if (!s.joker[s.dran][welcher]) return null;
    return Object.assign({}, s, { joker: s.joker.map((j, i) => (i === s.dran ? Object.assign({}, j, { [welcher]: false }) : j)) });
  }
  function tauschen(s, neueId) {
    if (!["begriff", "wissen"].includes(s.phase) || s.aufgabe.laeuft || s.aufgabe.offen || !neueId) return s;
    const n = jokerNutzen(s, "tausch"); return n ? Object.assign(n, { aufgabe: Object.assign({}, s.aufgabe, { id: neueId, getauscht: true }) }) : s;
  }
  function mehrZeit(s) {
    if (!["lauf", "wissen"].includes(s.phase) || !s.aufgabe.laeuft || s.aufgabe.rest <= 0) return s;
    const n = jokerNutzen(s, "zeit"); return n ? Object.assign(n, { aufgabe: Object.assign({}, s.aufgabe, { rest: s.aufgabe.rest + MEHR_ZEIT * 1000 }) }) : s;
  }

  // ---------- Werten und ziehen ----------
  // schritte: { Team: Felder }
  function ziehenLassen(s, schritte, grund) {
    const von = s.pos.slice(), pos = s.pos.map((p, i) => Math.min(s.laenge, p + (schritte[i] || 0)));
    return Object.assign({}, s, { pos, letzte: { von, nach: pos.slice(), grund }, phase: "zug" });
  }
  function werten(s, team) { // team: Nummer des Teams, das es geschafft hat, oder null
    const a = s.aufgabe; if (!a || !["lauf", "wissen"].includes(s.phase)) return s;
    if (team !== null && a.art !== "alle" && team !== s.dran) return s;
    const bilanz = s.bilanz.map((b, i) => (i === s.dran ? Object.assign({}, b, { versucht: b.versucht + 1 }) : b));
    if (team !== null) bilanz[team] = Object.assign({}, bilanz[team], { geschafft: bilanz[team].geschafft + 1 });
    return ziehenLassen(Object.assign({}, s, { bilanz }), team === null ? {} : { [team]: SCHRITTE[a.stufe] }, team === null ? "daneben" : "geschafft");
  }

  // ---------- Wann war das? ----------
  const amTipp = s => s.aufgabe.reihe[s.aufgabe.stelle];
  function tippen(s, tag) {
    if (s.phase !== "datum" || !(tag >= 1 && tag <= 365)) return s;
    const a = Object.assign({}, s.aufgabe, { tipps: Object.assign({}, s.aufgabe.tipps, { [amTipp(s)]: tag }), stelle: s.aufgabe.stelle + 1 });
    return Object.assign({}, s, { aufgabe: a, phase: a.stelle >= a.reihe.length ? "aufloesen" : "datum" });
  }
  function datumWerten(s, loesung) {
    if (s.phase !== "aufloesen") return s;
    const ab = {}; for (const t of s.aufgabe.reihe) ab[t] = Math.abs(s.aufgabe.tipps[t] - loesung);
    const best = Math.min(...Object.values(ab)), wer = s.aufgabe.reihe.filter(t => ab[t] === best);
    const bilanz = s.bilanz.map((b, i) => ({ geschafft: b.geschafft + (wer.includes(i) ? 1 : 0), versucht: b.versucht + 1, challenges: b.challenges }));
    return Object.assign({}, s, { phase: "geloest", bilanz, aufgabe: Object.assign({}, s.aufgabe, { loesung, abstand: ab, gewinner: wer }) });
  }
  function datumZiehen(s) {
    if (s.phase !== "geloest") return s;
    return ziehenLassen(s, Object.fromEntries(s.aufgabe.gewinner.map(t => [t, DATUM_SCHRITTE])), "geschafft");
  }

  // ---------- Reihenfolge ----------
  // nach jeder zweiten Runde (jedes Team hatte zwei Aufgaben) kommt eine Challenge, solange eine passt
  function weiter(s) {
    if (s.phase !== "zug") return s;
    const n = Object.assign({}, s, { aufgabe: null });
    if (s.letzte && s.letzte.grund === "challenge") { n.phase = "brett"; return n; }
    const machtVor = s.aufgabe && (VORMACHEN.includes(s.aufgabe.form) || s.aufgabe.ziel);
    if (machtVor) n.vorn = s.vorn.map((v, i) => (i === s.dran ? v + 1 : v));
    n.zuege = s.zuege + 1; n.dran = (s.dran + 1) % s.teams.length; n.phase = "brett";
    if (n.zuege % s.teams.length === 0) { n.runde = s.runde + 1; if (s.runde % CHALLENGE_ALLE === 0) n.phase = "challenge"; }
    return n;
  }

  // ---------- Challenge ----------
  const passende = (alle, material) => alle.filter(c => c.material.every(m => material.includes(m)));
  function naechsteChallenge(s, alle, gesehen, zufall) {
    const p = passende(alle, s.material), c = ziehen(p, gesehen, zufall, s.challenges) || ziehen(p, gesehen, zufall, s.challenges.slice(-1));
    return c && Object.assign({}, s, { challenges: [...s.challenges, c.id] });
  }
  function challengeWerten(s, team) { // null = unentschieden
    if (s.phase !== "challenge") return s;
    const bilanz = s.bilanz.map((b, i) => (i === team ? Object.assign({}, b, { challenges: b.challenges + 1 }) : b));
    const schritte = team === null ? Object.fromEntries(s.teams.map((_, i) => [i, UNENTSCHIEDEN_SCHRITTE])) : { [team]: CHALLENGE_SCHRITTE };
    return ziehenLassen(Object.assign({}, s, { bilanz }), schritte, "challenge");
  }

  // ---------- Ziel ----------
  function zielVorschlaege(s, alle, zufall) {
    const neu = mische(alle.filter(z => !s.zielaufgaben.includes(z.id)), zufall), alt = mische(alle.filter(z => s.zielaufgaben.includes(z.id)), zufall);
    // möglichst drei verschiedene Arten anbieten
    const wahl = []; for (const z of [...neu, ...alt]) if (wahl.length < 3 && !wahl.some(w => w.was === z.was)) wahl.push(z);
    return wahl.map(z => z.id);
  }
  function zielWaehlen(s, z) {
    if (s.phase !== "brett" || !amZiel(s)) return s;
    return Object.assign({}, s, { phase: "ziel", zielaufgaben: [...s.zielaufgaben, z.id], aufgabe: { art: "ziel", form: z.was, ziel: z.id, brauche: z.brauche, von: z.von || 0, treffer: 0, gespielt: 0, ids: [], rest: (z.zeit || 0) * 1000, tipps: {} } });
  }
  function zielTreffer(s, ja) {
    if (s.phase !== "ziel") return s;
    const a = Object.assign({}, s.aufgabe, { treffer: s.aufgabe.treffer + (ja ? 1 : 0), gespielt: s.aufgabe.gespielt + 1 });
    return Object.assign({}, s, { aufgabe: a });
  }
  const zielErgebnis = a => (a.treffer >= a.brauche ? true : a.von && a.von - a.gespielt < a.brauche - a.treffer ? false : null);
  function zielWerten(s, ja) {
    if (s.phase !== "ziel") return s;
    if (ja) return Object.assign({}, s, { phase: "ende", sieger: s.dran });
    return ziehenLassen(s, {}, "ziel-daneben");
  }
  const rangliste = s => s.teams.map(t => ({ team: t, pos: s.pos[t.nr], sieger: s.sieger === t.nr })).sort((a, b) => b.sieger - a.sieger || b.pos - a.pos || a.team.nr - b.team.nr);

  // ---------- Inhalte ----------
  // Begriffe und Fragen liegen verschleiert auf der Webseite, damit niemand sie zufällig liest.
  // Das ist kein echter Schutz: Der Schlüssel steckt im Spiel.
  function strom(laenge) {
    const aus = new Uint8Array(laenge); let x = 0x2300055;
    for (let i = 0; i < laenge; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; aus[i] = x & 255; }
    return aus;
  }
  function verpacken(inhalte) {
    const roh = new TextEncoder().encode(JSON.stringify(inhalte)), s = strom(roh.length); let t = "";
    for (let i = 0; i < roh.length; i++) t += String.fromCharCode(roh[i] ^ s[i]);
    return btoa(t);
  }
  function entpacken(text) {
    const t = atob(text), s = strom(t.length), roh = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) roh[i] = t.charCodeAt(i) ^ s[i];
    return JSON.parse(new TextDecoder().decode(roh));
  }

  return {
    LAENGEN, STUFEN, SCHRITTE, DATUM_SCHRITTE, CHALLENGE_SCHRITTE, UNENTSCHIEDEN_SCHRITTE, CHALLENGE_ALLE, ZEITEN, WISSEN_ZEIT, MEHR_ZEIT, VORMACHEN, MIN_TEAMS, MAX_TEAMS, MIN_LEUTE, MAX_LEUTE,
    JAHR, MONATE, mische, monat, monatsAnfang, datum, brett, ziehen, neuesSpiel, feldart, amZiel, vormacher, ratende, beginnen, aufdecken, starten, vergehen, antworten, jokerNutzen, tauschen, mehrZeit, werten, amTipp, tippen, datumWerten, datumZiehen, weiter,
    passende, naechsteChallenge, challengeWerten, zielVorschlaege, zielWaehlen, zielTreffer, zielErgebnis, zielWerten, rangliste, verpacken, entpacken,
  };
});
