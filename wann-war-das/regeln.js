// Spielregeln für „Wann war das? 2026“. Kein Browser, keine Uhr, kein verstecktes Math.random:
// jede Funktion bekommt einen Stand und gibt einen neuen zurück. Ungültige Aktionen geben
// denselben Stand unverändert zurück. Getestet mit:  node tools/wann-war-das.test.js
(function (wurzel, bauen) {
  if (typeof module === "object" && module.exports) module.exports = bauen();
  else wurzel.WWD = bauen();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TAGE = 365;            // 2026 ist kein Schaltjahr
  const OHNE_TIPP = 365;       // Punkte, wenn gar kein Datum gewählt wurde
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const WOCHENTAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MONATSLAENGE = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MONATSBEGINN = MONATSLAENGE.reduce((a, l, i) => (a.push(i ? a[i - 1] + MONATSLAENGE[i - 1] : 1), a), []);
  const KATEGORIEN = ["Sport", "Politik", "Kultur und Unterhaltung", "Wirtschaft und Technik", "Wissenschaft", "Kurioses"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const KULANZ = 1000;         // so lange dürfen Tipps vom eigenen Handy nach Ablauf der Zeit unterwegs sein
  const MIN_TEILNEHMER = 2, MAX_TEILNEHMER = 10, MAX_RUNDEN = 50;

  // ---------- Datum ----------
  // Tage werden als Zahl von 1 (1. Januar) bis 365 (31. Dezember) geführt.
  function monatVon(tag) { let m = 11; while (MONATSBEGINN[m] > tag) m--; return m; }
  function tagVon(tag) { const m = monatVon(tag); return { monat: m, tag: tag - MONATSBEGINN[m] + 1 }; }
  function datumText(tag) { const d = tagVon(tag); return d.tag + ". " + MONATE[d.monat]; }
  function wochentag(tag) { return WOCHENTAGE[(4 + tag - 1) % 7]; } // der 1.1.2026 war ein Donnerstag
  function tagAus(datum) {
    const t = /^2026-(\d\d)-(\d\d)$/.exec(datum || "");
    if (!t) return null;
    const m = +t[1], d = +t[2];
    if (m < 1 || m > 12 || d < 1 || d > MONATSLAENGE[m - 1]) return null;
    return MONATSBEGINN[m - 1] + d - 1;
  }
  function gueltigerTag(t) { return Number.isInteger(t) && t >= 1 && t <= TAGE; }

  function punkte(tipp, loesung) { return tipp === null || tipp === undefined ? OHNE_TIPP : Math.abs(tipp - loesung); }

  // ---------- Fragenauswahl ----------
  function passend(fragen, wahl) {
    return fragen.filter(f => wahl.stufen.includes(f.stufe) && wahl.kategorien.includes(f.kategorie));
  }

  // Stellt die Fragen eines Spiels zusammen: noch nicht gespielte zuerst, Monate und
  // Kategorien gemischt, nie zweimal hintereinander dasselbe, wenn es sich vermeiden lässt.
  // Eine Kategorie kommt so oft dran, wie es ihrem Anteil an den Fragen entspricht.
  function planen(fragen, anzahl, gesehen, zufall) {
    const bekannt = new Set(gesehen || []);
    const plan = [], jeKategorie = {}, jeMonat = {}, groesse = {};
    fragen.forEach(f => { groesse[f.kategorie] = (groesse[f.kategorie] || 0) + 1; });
    const mittel = fragen.length / Object.keys(groesse).length;
    let letzte = null;
    const ziehen = topf => {
      while (plan.length < anzahl && topf.length) {
        let bester = 0, wenig = Infinity;
        topf.forEach((f, i) => {
          const m = monatVon(f.tag);
          let strafe = ((jeKategorie[f.kategorie] || 0) + 0.5) * mittel / groesse[f.kategorie] + (jeMonat[m] || 0) + zufall() * 0.9;
          if (letzte) {
            const abstand = Math.abs(m - monatVon(letzte.tag));
            if (f.kategorie === letzte.kategorie) strafe += 100;
            if (abstand === 0) strafe += 100; else if (abstand === 1) strafe += 0.6;
          }
          if (strafe < wenig) { wenig = strafe; bester = i; }
        });
        letzte = topf.splice(bester, 1)[0];
        const m = monatVon(letzte.tag);
        jeKategorie[letzte.kategorie] = (jeKategorie[letzte.kategorie] || 0) + 1;
        jeMonat[m] = (jeMonat[m] || 0) + 1;
        plan.push(letzte.id);
      }
    };
    ziehen(fragen.filter(f => !bekannt.has(f.id)));
    ziehen(fragen.filter(f => bekannt.has(f.id)));
    return plan;
  }

  // ---------- Start ----------
  // Gibt eine Liste von Hinweisen zurück. Ist sie leer, darf gestartet werden.
  function startHinweise(e, fragen) {
    const h = [];
    const wer = e.modus === "team" ? "Teams" : "Spieler";
    const namen = e.namen.map(n => (n || "").trim());
    if (namen.length < MIN_TEILNEHMER) h.push("Es fehlen noch " + wer + ", mindestens zwei müssen es sein.");
    if (namen.length > MAX_TEILNEHMER) h.push("Mehr als " + MAX_TEILNEHMER + " " + wer + " gehen nicht.");
    if (namen.some(n => !n)) h.push("Ein Name fehlt noch.");
    const klein = namen.filter(Boolean).map(n => n.toLocaleLowerCase("de"));
    if (new Set(klein).size !== klein.length) h.push("Zwei Namen sind gleich.");
    if (!Number.isInteger(e.runden) || e.runden < 1 || e.runden > MAX_RUNDEN) h.push("Die Rundenzahl muss zwischen 1 und " + MAX_RUNDEN + " liegen.");
    if (!e.stufen.length) h.push("Wählt mindestens eine Schwierigkeit.");
    if (!e.kategorien.length) h.push("Wählt mindestens eine Kategorie.");
    if (e.stufen.length && e.kategorien.length && Number.isInteger(e.runden)) {
      const da = passend(fragen, e).length;
      if (da < e.runden) h.push("Für " + e.runden + " Runden gibt es in dieser Auswahl nur " + da + " Fragen. Nehmt mehr Kategorien oder Stufen dazu, oder weniger Runden.");
    }
    return h;
  }

  function neuesSpiel(e, fragen, gesehen, zufall) {
    if (startHinweise(e, fragen).length) return null;
    const teilnehmer = e.namen.map((n, i) => ({ id: "t" + (i + 1), nr: i, name: n.trim(), punkte: 0, raus: false }));
    const s = {
      v: 1, modus: e.modus,
      einst: { runden: e.runden, zeit: e.zeit, stufen: e.stufen.slice(), kategorien: e.kategorien.slice() },
      teilnehmer, plan: planen(passend(fragen, e), e.runden, gesehen, zufall),
      runde: 0, phase: "frage", frage: null, reihenfolge: [], dran: 0,
      auswahl: null, rest: 0, tipps: {}, ergebnis: null,
      stich: null, verlierer: [], verlauf: [],
    };
    if (e.gleichzeitig) s.gleichzeitig = true;
    return rundeBeginnen(s);
  }

  // ---------- Ablauf ----------
  const kopie = s => JSON.parse(JSON.stringify(s));
  const aktive = s => s.teilnehmer.filter(t => !t.raus);
  const teilnehmer = (s, id) => s.teilnehmer.find(t => t.id === id);

  // Jede Runde fängt jemand anderes an, weil die Späteren länger nachdenken können.
  function rundeBeginnen(s) {
    const ids = (s.stich ? s.stich.ids : aktive(s).map(t => t.id));
    const versatz = (s.stich ? s.stich.nr - 1 : s.runde) % ids.length;
    s.reihenfolge = ids.slice(versatz).concat(ids.slice(0, versatz));
    s.frage = s.stich ? s.stich.frage : s.plan[s.runde];
    s.phase = "frage"; s.dran = 0; s.auswahl = null; s.tipps = {}; s.ergebnis = null; s.rest = 0;
    if (s.gleichzeitig) { s.phase = "alle"; s.wahl = {}; s.rest = s.einst.zeit * 1000 + KULANZ; }
    return s;
  }

  // Alle haben die Frage gelesen, das Handy geht auf die Reise.
  function losgeben(s) { if (s.phase !== "frage") return s; const n = kopie(s); n.phase = "uebergabe"; return n; }

  // Der nächste Teilnehmer hat das Handy in der Hand, seine Zeit beginnt.
  function uebernehmen(s) {
    if (s.phase !== "uebergabe") return s;
    const n = kopie(s); n.phase = "tipp"; n.auswahl = null; n.rest = n.einst.zeit * 1000; return n;
  }

  function waehlen(s, tag) {
    if (s.phase !== "tipp" || !gueltigerTag(tag)) return s;
    const n = kopie(s); n.auswahl = tag; return n;
  }

  function ablegen(s, zeitablauf) {
    const n = kopie(s);
    n.tipps[n.reihenfolge[n.dran]] = { tag: n.auswahl, zeitablauf };
    n.auswahl = null; n.rest = 0; n.dran++;
    n.phase = n.dran < n.reihenfolge.length ? "uebergabe" : "bereit";
    return n;
  }
  function einloggen(s) { return s.phase === "tipp" && s.auswahl !== null ? ablegen(s, false) : s; }

  // Lässt Zeit vergehen. Bei 0 zählt das zuletzt gewählte Datum, ohne Auswahl gibt es 365 Punkte.
  function vergehen(s, ms) {
    if (s.phase !== "tipp" || !(ms > 0)) return s;
    if (s.rest - ms <= 0) return ablegen(s, true);
    const n = kopie(s); n.rest -= ms; return n;
  }

  // ---------- Alle gleichzeitig, jeder am eigenen Handy ----------
  // Statt frage, uebergabe und tipp gibt es nur die Phase „alle“.
  const tipptNoch = (s, id) => s.phase === "alle" && s.reihenfolge.includes(id) && !s.tipps[id];
  function schliessen(s) { if (s.reihenfolge.every(id => s.tipps[id])) { s.phase = "bereit"; s.rest = 0; } return s; }

  function waehlenVon(s, id, tag) {
    if (!tipptNoch(s, id) || !gueltigerTag(tag)) return s;
    const n = kopie(s); n.wahl[id] = tag; return n;
  }
  function einloggenVon(s, id) {
    if (!tipptNoch(s, id) || !gueltigerTag(s.wahl[id])) return s;
    const n = kopie(s); n.tipps[id] = { tag: n.wahl[id], zeitablauf: false }; return schliessen(n);
  }
  function vergehenAlle(s, ms) {
    if (s.phase !== "alle" || !(ms > 0)) return s;
    const n = kopie(s); n.rest = Math.max(0, n.rest - ms);
    if (n.rest > 0) return n;
    for (const id of n.reihenfolge) if (!n.tipps[id]) n.tipps[id] = { tag: n.wahl[id] ?? null, zeitablauf: true };
    return schliessen(n);
  }

  function aufloesen(s, loesung) {
    if (s.phase !== "bereit" || !gueltigerTag(loesung)) return s;
    const n = kopie(s);
    n.ergebnis = { loesung, punkte: {} };
    for (const id of n.reihenfolge) {
      const p = punkte(n.tipps[id].tag, loesung);
      n.ergebnis.punkte[id] = p;
      if (!n.stich) teilnehmer(n, id).punkte += p;
    }
    n.verlauf.push({ frage: n.frage, stich: !!n.stich, loesung, tipps: n.tipps, punkte: n.ergebnis.punkte });
    n.phase = "aufloesung";
    return n;
  }

  function beenden(s, verlierer) { s.phase = "ende"; s.stich = null; s.verlierer = verlierer; return s; }

  // Wer von diesen Teilnehmern hat die meisten Punkte?
  function schlusslicht(ids, wert) {
    const max = Math.max(...ids.map(wert));
    return ids.filter(id => wert(id) === max);
  }

  function stichfrageStellen(s, ids, fragen, gesehen, zufall) {
    const gespielt = new Set(s.plan.concat(s.verlauf.map(v => v.frage)));
    const frei = fragen.filter(f => !gespielt.has(f.id));
    const topf = passend(frei, s.einst);
    const [frage] = planen(topf.length ? topf : frei, 1, gesehen, zufall);
    if (!frage) return beenden(s, ids); // keine Frage mehr übrig: geteilte Niederlage
    s.stich = { nr: s.stich ? s.stich.nr + 1 : 1, ids, frage };
    return rundeBeginnen(s);
  }

  // Von der Auflösung zur nächsten Runde, zur Stichfrage oder zum Ende.
  function weiter(s, fragen, gesehen, zufall) {
    if (s.phase !== "aufloesung") return s;
    const n = kopie(s);
    if (!n.stich && n.runde + 1 < n.plan.length) { n.runde++; return rundeBeginnen(n); }
    const imSpiel = id => !teilnehmer(n, id).raus;
    const letzte = n.stich
      ? schlusslicht(n.stich.ids.filter(imSpiel), id => n.ergebnis.punkte[id])
      : schlusslicht(aktive(n).map(t => t.id), id => teilnehmer(n, id).punkte);
    return letzte.length === 1 ? beenden(n, letzte) : stichfrageStellen(n, letzte, fragen, gesehen, zufall);
  }

  // Jemand geht nach Hause: Der Teilnehmer scheidet aus der Wertung aus.
  function kannAussteigen(s) { return ["frage", "uebergabe", "alle", "aufloesung"].includes(s.phase); }
  function aussteigen(s, id) {
    const t = teilnehmer(s, id);
    if (!kannAussteigen(s) || !t || t.raus) return s;
    const n = kopie(s);
    teilnehmer(n, id).raus = true;
    const uebrig = aktive(n).map(x => x.id);
    if (uebrig.length < 2) return beenden(n, []);
    if (n.stich) {
      const drin = n.stich.ids.filter(x => x !== id);
      if (drin.length === 1) return beenden(n, drin);
      n.stich.ids = drin;
    }
    if (n.phase === "alle") {
      n.reihenfolge = n.reihenfolge.filter(x => x !== id); delete n.tipps[id]; delete n.wahl[id];
      schliessen(n);
    } else if (n.phase !== "aufloesung") {
      const i = n.reihenfolge.indexOf(id);
      if (i >= 0) {
        n.reihenfolge.splice(i, 1); delete n.tipps[id];
        if (i < n.dran) n.dran--;
        if (n.dran >= n.reihenfolge.length) n.phase = "bereit";
      }
    }
    return n;
  }

  // Rangliste mit geteilten Plätzen, wenige Punkte zuerst. Ausgestiegene stehen hinten ohne Platz.
  function rangliste(s) {
    const liste = aktive(s).slice().sort((a, b) => a.punkte - b.punkte || a.nr - b.nr);
    // Die Stichfrage entscheidet den letzten Platz, nicht die Reihenfolge der Eingabe.
    if (s.phase === "ende" && s.verlierer.length === 1) {
      const i = liste.findIndex(t => t.id === s.verlierer[0]);
      if (i >= 0) liste.push(liste.splice(i, 1)[0]);
    }
    let platz = 0;
    return liste.map((t, i) => {
      const gleich = i > 0 && liste[i - 1].punkte === t.punkte && !(s.phase === "ende" && s.verlierer.length === 1 && s.verlierer[0] === t.id);
      if (!gleich) platz = i + 1;
      return { id: t.id, nr: t.nr, name: t.name, punkte: t.punkte, platz, raus: false };
    }).concat(s.teilnehmer.filter(t => t.raus).map(t => ({ id: t.id, nr: t.nr, name: t.name, punkte: t.punkte, platz: null, raus: true })));
  }

  // Für den Rückblick am Ende: der beste Tipp und die Zahl der Volltreffer.
  function bilanz(s) {
    let bester = null, treffer = 0;
    for (const v of s.verlauf) for (const id of Object.keys(v.punkte)) {
      if (v.tipps[id].tag === null) continue;
      if (v.punkte[id] === 0) treffer++;
      if (!bester || v.punkte[id] < bester.punkte) bester = { id, punkte: v.punkte[id], frage: v.frage };
    }
    return { bester, treffer };
  }

  // ---------- Fragendatei ----------
  // Die Fragen liegen verschleiert auf der Webseite, damit niemand die Lösungen zufällig liest.
  // Das ist kein echter Schutz: Der Schlüssel steckt im Spiel.
  function strom(laenge) {
    const aus = new Uint8Array(laenge); let x = 0x20261231;
    for (let i = 0; i < laenge; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; aus[i] = x & 255; }
    return aus;
  }
  function verpacken(fragen) {
    const roh = new TextEncoder().encode(JSON.stringify(fragen.map(f => [f.id, f.frage, f.kontext, f.tag, KATEGORIEN.indexOf(f.kategorie), f.region === "Deutschland" ? 0 : 1, STUFEN.indexOf(f.stufe), f.aufloesung, f.quelle])));
    const s = strom(roh.length); let t = "";
    for (let i = 0; i < roh.length; i++) t += String.fromCharCode(roh[i] ^ s[i]);
    return btoa(t);
  }
  function entpacken(text) {
    const t = atob(text), s = strom(t.length), roh = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) roh[i] = t.charCodeAt(i) ^ s[i];
    return JSON.parse(new TextDecoder().decode(roh)).map(z => ({
      id: z[0], frage: z[1], kontext: z[2], tag: z[3], kategorie: KATEGORIEN[z[4]],
      region: z[5] ? "international" : "Deutschland", stufe: STUFEN[z[6]], aufloesung: z[7], quelle: z[8],
    }));
  }

  return {
    TAGE, OHNE_TIPP, KULANZ, MONATE, MONATSLAENGE, MONATSBEGINN, KATEGORIEN, STUFEN, MIN_TEILNEHMER, MAX_TEILNEHMER, MAX_RUNDEN,
    monatVon, tagVon, tagAus, datumText, wochentag, punkte, passend, planen, startHinweise, neuesSpiel,
    losgeben, uebernehmen, waehlen, einloggen, vergehen, waehlenVon, einloggenVon, vergehenAlle, aufloesen, weiter, aussteigen, kannAussteigen, rangliste, bilanz, aktive, teilnehmer, verpacken, entpacken,
  };
});
