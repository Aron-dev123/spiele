// Zweite Spielart von „Wann war das? 2026“: Jeder tippt am eigenen Handy, eines ist der Host.
// Die Regeln der Lobby stehen in raum.js, die Verbindung in netz.js. Die Bildschirme einer Runde
// kommen aus spiel.js, das diese Funktion mit seinen Bausteinen aufruft.
self.WWD_LOBBY = function (A) {
  "use strict";
  const W = self.WWD, R = self.WWD_RAUM, N = self.WWD_NETZ;
  const { esc, lager, klick, zeige, zufall } = A;
  const GRUND = {
    offline: "Keine Verbindung zum Internet. Prüfe WLAN oder mobile Daten und versuch es noch einmal.",
    gesperrt: "Die Lobby ist noch nicht freigeschaltet. In der Datenbank fehlen die Zugriffsregeln für dieses Spiel.",
    code: "Diese Lobby gibt es nicht. Prüf den Code, vielleicht hat der Host sie schon geschlossen.",
    vergeben: "Den Namen hat in der Lobby schon jemand. Nimm einen anderen.",
    voll: "Die Lobby ist voll, mehr als " + W.MAX_TEILNEHMER + " gehen nicht.",
    name: "Trag zuerst deinen Namen ein.",
    fassung: "Eure Seiten sind verschieden alt. Ladet sie beide neu.",
    raus: "Der Host hat dich aus der Lobby genommen.",
    fenster: "Du spielst in einem anderen Fenster weiter.",
    zu: "Der Host hat die Lobby geschlossen.",
  };

  let rolle = null;                 // "host" oder "gast"
  let raum = null, adresse = "";    // nur beim Host: der Raum selbst
  let netz = null, gang = 0;        // gang entwertet Antworten auf abgebrochene Versuche
  let sicht = null, nr = 0;         // was dieses Handy vom Raum sieht
  let meins = { marke: "", tag: null, ein: false }; // der eigene Tipp, wird dem Host immer wieder gesagt
  let ich = null;                   // beim Gast: { code, id, name }
  let gaeste = new Map();           // beim Host: Adresse im Netz -> Spieler
  const texte = new Map();          // Fragen, die der Host geschickt hat
  const lage = document.getElementById("lage");
  const vonHand = lager.frisch("einst-lobby") || { runden: 10, eigene: false, zeit: 45, stufen: ["leicht", "mittel"], kategorien: W.KATEGORIEN.slice() };

  const melden = text => { lage.textContent = text || ""; lage.hidden = !text; };
  const hostName = () => (sicht && sicht.spieler.find(p => p.host) || { name: "Der Host" }).name;
  const oderListe = namen => (namen.length > 1 ? namen.slice(0, -1).join(", ") + " und " + namen.at(-1) : namen[0] || "");

  // ---------- Eingang: Lobby öffnen oder beitreten ----------
  function eingang(code = "", hinweis = "") {
    aufhoeren(); A.himmel.setze("ruhe");
    const name = (lager.frisch("gast") || {}).name || "";
    zeige(`<main class="bild lobby">
      <div class="kopf"><a href="#" id="zurueck">← Zurück</a></div>
      <h2>${code ? "Mitspielen" : "Jeder am eigenen Handy"}</h2>
      <ul class="hinweise" id="hinweise" aria-live="polite">${hinweis ? `<li>${esc(hinweis)}</li>` : ""}</ul>
      <section class="block"><h3><label for="name">Dein Name oder Teamname</label></h3><input type="text" id="name" maxlength="18" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="${esc(name)}"></section>
      ${code ? "" : `<section class="block"><h3>Neue Lobby</h3><p>Dein Handy wird der Host. Die anderen kommen per QR-Code dazu. Lass diese Seite offen, bis ihr fertig seid.</p><button class="haupt" id="oeffnen">Lobby öffnen</button></section>`}
      <section class="block"><h3><label for="code">${code ? "Code der Lobby" : "Oder mit einem Code beitreten"}</label></h3><div class="codezeile"><input type="text" id="code" class="gross" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="4 Buchstaben" value="${esc(code)}"><button class="${code ? "haupt" : ""}" id="rein">Beitreten</button></div></section>
    </main>`, code && name ? "rein" : "name");
    const feld = document.getElementById("code"), wer = document.getElementById("name");
    const sagen = t => { document.getElementById("hinweise").innerHTML = `<li>${esc(t)}</li>`; scrollTo(0, 0); };
    const mitName = fn => () => { const n = R.saubererName(wer.value); if (!n) { sagen(GRUND.name); return wer.focus(); } fn(n); };
    const rein = mitName(n => { const c = R.codeAus(feld.value); if (!R.CODE.test(c)) { sagen("Der Code hat vier Buchstaben. Er steht auf dem Handy des Hosts."); return feld.focus(); } beitreten({ code: c, id: (lager.frisch("gast") || {}).id || N.kennung(), name: n }, true); });
    feld.oninput = () => { feld.value = R.codeAus(feld.value); };
    feld.onkeydown = ev => { if (ev.key === "Enter") rein(); };
    klick("zurueck", ev => { ev.preventDefault(); ohneCode(); A.anfang(); });
    klick("oeffnen", mitName(n => oeffnen(n))); klick("rein", rein);
  }
  const ohneCode = () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); };

  function verbindeBild(text) {
    zeige(`<main class="bild uebergabe lobby"><div class="mitte"><p class="gross name">Moment</p><p>${esc(text)}</p></div><div class="unten"><button id="abbruch">Abbrechen</button></div></main>`);
    klick("abbruch", () => { aufhoeren(); ohneCode(); A.anfang(); });
  }

  // Beendet, was gerade läuft. Zurück bleibt nur der eigene Name für das nächste Mal.
  function aufhoeren(abschied) {
    gang++;
    if (netz && abschied) { if (rolle === "host") for (const von of gaeste.keys()) netz.senden(von, abschied); else netz.senden(abschied); }
    if (netz) netz.schliessen();
    if (rolle === "host") lager.leg("raum", null);
    if (rolle === "gast") lager.mitZeit("gast", { ...ich, code: "" });
    rolle = null; raum = null; netz = null; sicht = null; ich = null; nr = 0; gaeste = new Map(); texte.clear(); meins = { marke: "", tag: null, ein: false };
    A.stand = null; A.uhrStopp(); if (A.menue.open) A.menue.close(); melden("");
  }

  // ---------- Host ----------
  function oeffnen(name) { lager.mitZeit("gast", { id: N.kennung(), name, code: "" }); hosten(R.neuerRaum(R.neuerCode(zufall), N.kennung(), name, wahl()), N.kennung(), false); }
  const wahl = () => ({ runden: vonHand.runden, zeit: vonHand.zeit, stufen: vonHand.stufen.slice(), kategorien: vonHand.kategorien.slice() });

  async function hosten(r, meineAdresse, fest) {
    const mein = ++gang; rolle = "host"; raum = r; adresse = meineAdresse;
    verbindeBild(fest ? "Die Lobby wird fortgesetzt." : "Die Lobby wird geöffnet.");
    try {
      const n = await N.hosten({ code: () => (fest ? r.code : R.neuerCode(zufall)), fest, adresse, beiNachricht: vomGast, beiWeg: gastWeg,
        beiNetz: an => { if (mein === gang && netz) melden(an ? "" : "Dein Handy hat gerade kein Internet. Neue Mitspieler kommen erst wieder dazu, wenn es zurück ist."); } });
      if (mein !== gang) return n.schliessen();
      netz = n;
    } catch (f) { if (mein === gang) { rolle = null; raum = null; if (fest) lager.leg("raum", null); eingang("", GRUND[f.grund] || GRUND.offline); } return; }
    A.wachHalten(); aendern({ ...raum, code: netz.code });
  }

  // Der Raum hat sich so verändert, dass es alle sehen sollen.
  function aendern(neu) {
    raum = R.aufloesen(neu, A.frageMit); nr = Math.max(nr + 1, Date.now()); sichern();
    for (const [von, id] of gaeste) schicken(von, id);
    anzeigen(R.sicht(raum, raum.host, A.frageMit));
  }
  const schicken = (von, id) => netz.senden(von, { art: "stand", nr, sicht: R.sicht(raum, id, A.frageMit) });
  const sichern = () => lager.mitZeit("raum", { raum, adresse });

  function vomGast(von, n) {
    if (rolle !== "host" || !netz) return;
    if (n.art === "hallo") {
      if (n.fassung !== R.FASSUNG) return abweisen(von, "fassung");
      if (typeof n.id !== "string" || !/^[a-z0-9]{16,40}$/.test(n.id) || n.id === raum.host) return;
      const [neu, grund] = R.beitreten(raum, n.id, n.name);
      if (grund) return abweisen(von, grund);
      for (const [alt, id] of gaeste) if (id === n.id && alt !== von) { gaeste.delete(alt); netz.senden(alt, { art: "nein", grund: "fenster" }); netz.trennen(alt); }
      gaeste.set(von, n.id);
      return neu === raum ? schicken(von, n.id) : aendern(neu);
    }
    const id = gaeste.get(von); if (!id) return;
    if (n.art === "tschuess") { gaeste.delete(von); netz.trennen(von); return aendern(R.verlassen(raum, id)); }
    if (n.art === "ich") { tippen(id, n); if (n.nr !== nr && gaeste.has(von)) schicken(von, id); }
  }
  function abweisen(von, grund) { gaeste.delete(von); netz.senden(von, { art: "nein", grund }); netz.trennen(von); }
  function gastWeg(von) { const id = gaeste.get(von); if (!id) return; gaeste.delete(von); aendern(R.getrennt(raum, id)); }

  // Eine bloße Auswahl geht nur den Host etwas an. Eingeloggte Tipps und Rundenwechsel sehen alle.
  function tippen(id, m) { uebernehmen(R.tippen(raum, id, m)); }
  function uebernehmen(neu) {
    if (neu === raum) return;
    const s = neu.stand, alt = raum.stand;
    if (s.phase !== alt.phase || Object.keys(s.tipps).length !== Object.keys(alt.tipps).length) return aendern(neu);
    raum = neu;
  }

  // Die Uhr des Hosts gilt. War sein Handy gesperrt, steht sie so lange still.
  let uhrAlt = performance.now(), gesichert = 0;
  setInterval(() => {
    const jetzt = performance.now(), ms = Math.min(jetzt - uhrAlt, 1500); uhrAlt = jetzt;
    if (rolle !== "host" || !netz || !raum.stand || raum.stand.phase !== "alle") return;
    uebernehmen(R.vergehen(raum, ms));
    if (jetzt - gesichert > 1000) { gesichert = jetzt; sichern(); }
  }, 200);

  // ---------- Gast ----------
  async function beitreten(wer, neu) {
    const mein = ++gang; rolle = "gast"; ich = wer; lager.mitZeit("gast", wer);
    verbindeBild(neu ? "Du kommst in die Lobby." : "Du kommst zurück in die Lobby.");
    try {
      const n = await N.beitreten({ code: wer.code, neu,
        hallo: () => ({ art: "hallo", id: wer.id, name: wer.name, fassung: R.FASSUNG }),
        puls: () => ({ art: "ich", ...meins, nr }),
        beiNachricht: x => { if (mein === gang) vomHost(x); },
        beiLage: l => { if (mein === gang) { if (l === "da") nr = 0; melden(l === "da" ? "" : `Keine Verbindung zum Host. Sobald ${sicht ? "das Handy von " + hostName() : "sein Handy"} wieder an ist, geht es weiter.`); } } });
      if (mein !== gang) return n.schliessen();
      netz = n; ohneCode(); A.wachHalten();
    } catch (f) { if (mein === gang) eingang(f.grund === "code" ? "" : wer.code, GRUND[f.grund] || GRUND.offline); }
  }

  function vomHost(n) {
    if (n.art === "zu" || n.art === "nein") {
      const grund = n.art === "zu" ? "zu" : n.grund, code = ich.code;
      return eingang(grund === "vergeben" ? code : "", Object.hasOwn(GRUND, grund) ? GRUND[grund] : GRUND.zu);
    }
    if (n.art !== "stand" || !(n.nr >= nr)) return;
    const s = R.lesen(n.sicht); if (!s) return;
    nr = n.nr; anzeigen(s);
  }

  // ---------- Anzeige, für Host und Gäste gleich ----------
  const wartend = (st, tipp) => ({ ...st, phase: "warten", reihenfolge: st.alle, tipps: { [st.ich]: tipp } });
  function anzeigen(neu) {
    sicht = neu; for (const f of neu.fragen) texte.set(f.id, f);
    let st = neu.stand; const alt = A.stand;
    if (!st) { A.stand = null; A.uhrStopp(); return lobbyBild(); }
    if (st.marke !== meins.marke) { meins = { marke: st.marke, tag: st.auswahl, ein: false }; if (st.phase === "tipp") A.klaenge.schritt(); }
    A.merken(st.frage);
    const dieselbe = !!alt && alt.marke === st.marke;
    // Der eigene Tipp ist schon unterwegs, der Host weiß es nur noch nicht
    if (st.phase === "tipp" && dieselbe && (meins.ein || alt.phase === "warten" && st.rest < 500)) st = wartend(st, { tag: meins.tag, zeitablauf: !meins.ein });
    if (dieselbe && alt.phase === st.phase) {
      if (st.phase === "tipp") { if (Math.abs(alt.rest - st.rest) > 1500) alt.rest = st.rest; return; }
      if (st.phase !== "warten") { A.stand = { ...alt, weg: st.weg }; const l = document.getElementById("wartezeile"); if (l) l.textContent = lageText(); return; }
    }
    if (A.menue.open && !dieselbe) A.menue.close();
    A.stand = st;
    if (st.phase === "aufloesung" && alt) A.enthuellen();
    if (st.phase === "ende" && alt) A.feiern();
    A.spielbild();
  }

  // Aus spiel.js: Der Tipp auf diesem Handy ist fertig, eingeloggt oder durch Zeitablauf.
  function getippt(neu) {
    const st = sicht.stand, tipp = neu.tipps[st.ich];
    meins = { marke: st.marke, tag: tipp.tag, ein: !tipp.zeitablauf };
    A.stand = wartend(st, tipp); A.spielbild(); sagen();
  }
  let bremse = 0;
  function gewaehlt(tag) { meins.tag = tag; if (!bremse) bremse = setTimeout(sagen, 300); }
  function sagen() {
    clearTimeout(bremse); bremse = 0;
    if (rolle === "host") tippen(raum.host, meins); else if (netz) netz.senden({ art: "ich", ...meins, nr });
  }

  // Warten, bis alle eingeloggt haben. Wer bei einer Stichfrage nicht dabei ist, schaut zu.
  function warteBild() {
    const st = A.stand, tipp = st.tipps[st.ich], f = frage(st.frage), dabei = st.alle.includes(st.ich);
    const namen = st.alle.map(id => W.teilnehmer(st, id));
    const oben = tipp ? `<p>${tipp.tag === null ? "Die Zeit ist um, du hast kein Datum gewählt." : "Dein Tipp"}</p>${tipp.tag === null ? "" : `<p class="gross name eigenes">${W.datumText(tipp.tag)}</p>`}`
      : `<p class="leise">${st.stich ? "Stichfrage um den letzten Platz. Es spielen nur " + esc(oderListe(namen.map(t => t.name))) + "." : st.ich ? "Du bist ausgestiegen und schaust zu." : "Dieses Spiel läuft schon. Beim nächsten bist du dabei."}</p>`;
    zeige(`<main class="bild uebergabe" style="--f:${dabei ? A.farbe(W.teilnehmer(st, st.ich).nr) : "var(--gold)"}">${A.spielkopf()}
      <div class="mitte">${oben}<p class="${dabei ? "leise" : "frage"}">${esc(f.frage)}</p></div>
      <ul class="stand" aria-label="Wer schon eingeloggt hat">${namen.map(t => { const da = st.fertig.includes(t.id) || tipp && t.id === st.ich; return `<li class="${da ? "fertig" : ""}">${A.punktFarbe(t)}${esc(t.name)}${da ? A.HAKEN + '<span class="unsichtbar">hat eingeloggt</span>' : st.weg.includes(t.id) ? " (nicht verbunden)" : ""}</li>`; }).join("")}</ul>
      <div class="unten"><p class="leise" id="wartezeile" style="text-align:center">${esc(lageText())}</p></div></main>`);
  }
  function lageText() {
    const st = A.stand, weg = st.weg.map(id => W.teilnehmer(st, id).name);
    if (st.phase === "warten") return "Aufgelöst wird, sobald alle eingeloggt haben oder die Zeit um ist.";
    return [weg.length ? "Gerade nicht verbunden: " + oderListe(weg) + "." : "", rolle === "gast" ? (st.phase === "ende" ? `Startet ${hostName()} ein neues Spiel, bist du wieder dabei.` : `Weiter geht es, wenn ${hostName()} tippt.`) : ""].filter(Boolean).join(" ");
  }
  const zeileMitLage = () => `<p class="leise" id="wartezeile" style="text-align:center">${esc(lageText())}</p>`;

  const endeKnoepfe = () => zeileMitLage() + (rolle === "host" ? '<button class="haupt" id="nochmal">Nochmal spielen</button><button id="schluss">Lobby schließen</button>' : '<button id="schluss">Lobby verlassen</button>');
  function endeVerdrahten() { klick("nochmal", () => aendern(R.zurLobby(raum))); klick("schluss", () => gehen()); }

  // ---------- Lobby vor dem Spiel ----------
  function lobbyBild() {
    if (!document.getElementById("dabei")) { A.himmel.setze("ruhe"); if (rolle === "host") hostBild(); else gastBild(); }
    const p = sicht.spieler;
    document.getElementById("dabei").innerHTML = p.map((s, i) => `<li><i class="farbe" style="--f:${A.farbe(i)}"></i><span>${esc(s.name)}<small>${[s.ich ? "du" : "", s.host ? "Host" : "", s.da ? "" : "nicht verbunden"].filter(Boolean).join(", ")}</small></span>${rolle === "host" && !s.host ? `<button data-weg="${i}" aria-label="${esc(s.name)} entfernen">×</button>` : ""}</li>`).join("");
    if (rolle === "host") pruefen();
    else document.getElementById("wartet").textContent = p.filter(s => s.da).length < 2 ? "Es fehlen noch Mitspieler." : `Gleich geht es los. ${hostName()} startet das Spiel.`;
  }

  function hostBild() {
    zeige(`<main class="bild einstellen lobby">
      <div class="kopf"><a href="#" id="zurueck">← Lobby schließen</a></div>
      <section class="einladung"><div class="qr" id="qr"></div><div><h3>Mit der Kamera scannen</h3><p class="leise">oder den Code eingeben</p><p class="gross code">${esc(raum.code)}</p><button id="teilen">Link teilen</button></div></section>
      <section class="block"><h3>Wer ist dabei?</h3><ul class="dabei" id="dabei"></ul></section>
      <details class="block"><summary><h3>Einstellungen</h3><span class="leise" id="kurz"></span></summary><div class="innen">${A.wahlBloecke(vonHand)}</div></details>
      <div class="unten haftet"><ul class="hinweise" id="hinweise" aria-live="polite"></ul><button class="haupt" id="los">Los geht’s</button></div>
    </main>`);
    A.wahlVerdrahten(vonHand, () => { lager.mitZeit("einst-lobby", vonHand); raum = R.einstellen(raum, wahl()); sichern(); pruefen(); });
    document.getElementById("dabei").onclick = ev => { const i = ev.target.closest("button")?.dataset.weg; if (i !== undefined) entfernen(raum.spieler[+i].id); };
    klick("zurueck", ev => { ev.preventDefault(); gehen(); });
    klick("los", () => aendern(R.starten(raum, A.fragen, A.gesehen, zufall)));
    const link = location.origin + location.pathname + "#" + raum.code;
    klick("teilen", async () => {
      try { if (navigator.share) await navigator.share({ title: "Wann war das? 2026", text: "Komm in die Lobby, der Code ist " + raum.code + ".", url: link }); else { await navigator.clipboard.writeText(link); document.getElementById("teilen").textContent = "Link kopiert"; } } catch { /* abgebrochen */ }
    });
    qrZeigen(link);
  }
  function pruefen() {
    const h = R.hinweise(raum, A.fragen), allein = raum.spieler.filter(p => p.da).length < W.MIN_TEILNEHMER;
    document.getElementById("hinweise").innerHTML = (allein ? ["Es fehlt noch mindestens ein zweites Handy."].concat(h.slice(1)) : h).map(t => `<li>${esc(t)}</li>`).join("");
    document.getElementById("los").disabled = h.length > 0;
    document.getElementById("kurz").textContent = `${Number.isInteger(vonHand.runden) ? vonHand.runden : "?"} Runden, ${vonHand.zeit} Sekunden pro Tipp, ${A.vorratText(vonHand)}`;
  }
  function qrZeigen(link) {
    const malen = () => {
      const platz = document.getElementById("qr"); if (!platz) return;
      const q = self.qrcode(0, "M"); q.addData(link); q.make();
      const n = q.getModuleCount(); let d = "";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      platz.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR-Code zur Lobby" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
    };
    if (self.qrcode) return malen();
    const s = document.createElement("script"); s.src = "qr.js"; s.onload = malen; s.onerror = () => document.getElementById("qr")?.remove(); document.head.append(s);
  }

  function gastBild() {
    zeige(`<main class="bild lobby">
      <div class="kopf"><a href="#" id="zurueck">← Lobby verlassen</a><span>Code ${esc(sicht.code)}</span></div>
      <h2>Du bist dabei</h2>
      <section class="block"><h3>In der Lobby</h3><ul class="dabei" id="dabei"></ul></section>
      <div class="merksatz"><p class="gross">Wenig Punkte sind gut.</p><p>Alle bekommen die Frage gleichzeitig. Tippe auf dem Zeitstrahl auf das Datum und logge es ein. Jeder Tag daneben ist ein Punkt. Wer am Ende die meisten hat, verliert.</p></div>
      <div class="unten"><p class="leise" id="wartet" style="text-align:center"></p></div>
    </main>`);
    klick("zurueck", ev => { ev.preventDefault(); gehen(); });
  }

  // ---------- Gehen, entfernen, Menü ----------
  function entfernen(id) {
    for (const [von, wer] of gaeste) if (wer === id) abweisen(von, "raus");
    aendern(R.verlassen(raum, id));
  }
  function gehen() {
    const allein = rolle === "host" && raum.spieler.length < 2;
    const weg = () => { const host = rolle === "host"; aufhoeren(host ? { art: "zu" } : { art: "tschuess" }); A.anfang(); };
    if (allein || rolle === "gast" && (!sicht || !sicht.stand || sicht.stand.phase === "ende")) return weg();
    A.frageStellen(rolle === "host" ? "Lobby schließen?" : "Lobby verlassen?", rolle === "host" ? "Dann ist für alle Schluss, und der Punktestand geht verloren." : "Du steigst damit aus dem Spiel aus.", [[rolle === "host" ? "Für alle schließen" : "Verlassen", weg]], "Hierbleiben");
    if (!A.menue.open) A.menue.showModal();
  }
  function menue() {
    const host = rolle === "host", andere = host ? raum.spieler.filter(p => p.id !== raum.host) : [];
    A.menue.innerHTML = `<h2 id="menue-titel">Spielmenü</h2><p>Code der Lobby: ${esc(sicht.code)}</p><div class="liste"><button id="m-ton">Ton ist ${A.ton ? "an" : "aus"}</button>
      ${andere.length ? '<button id="m-raus">Jemand steigt aus</button>' : ""}<button id="m-ab">${host ? "Lobby schließen" : "Lobby verlassen"}</button><button class="haupt" id="m-zu">Weiterspielen</button></div>`;
    A.tonKnopf(); klick("m-zu", () => A.menue.close()); klick("m-ab", gehen);
    klick("m-raus", () => A.frageStellen("Wer steigt aus?", "Die Punkte bleiben in der Liste, gezählt werden sie nicht mehr.", andere.map(p => [p.name, () => entfernen(p.id)])));
    if (!A.menue.open) A.menue.showModal();
  }

  const frage = id => texte.get(id);
  addEventListener("hashchange", () => { const c = R.codeAus(location.hash); if (R.CODE.test(c) && !(sicht && sicht.code === c)) eingang(c); });
  addEventListener("pagehide", () => { if (rolle === "host" && netz) sichern(); });

  return {
    get an() { return !!rolle; }, get gast() { return rolle === "gast"; },
    eingang, warteBild, frage, getippt, gewaehlt, menue, endeKnoepfe, endeVerdrahten,
    lage: zeileMitLage,
    weiter() { aendern(R.weiter(raum, A.fragen, A.gesehen, zufall)); },
    // Beim Laden der Seite: Einladung im Link, eigene offene Lobby oder ein Spiel, in dem man gerade war
    fortsetzen() {
      const vorhin = k => { const w = lager.lies(k); return w && Date.now() - w.zeit < 3 * 60 * 60 * 1000 ? lager.frisch(k) : null; }; // eine Lobby vom Vorabend bleibt zu
      const code = R.codeAus(location.hash), offen = vorhin("raum"), gast = vorhin("gast");
      const passt = c => !R.CODE.test(code) || code === c;
      if (offen && offen.raum && offen.raum.v === 1 && passt(offen.raum.code) && A.fragen.length && (!offen.raum.stand || A.frageMit.has(offen.raum.stand.frage))) {
        const r = offen.raum; for (const p of r.spieler) p.da = p.id === r.host;
        ohneCode(); hosten(r, offen.adresse, true); return true;
      }
      if (gast && gast.code && passt(gast.code)) { beitreten(gast, false); return true; }
      if (R.CODE.test(code)) { eingang(code); return true; }
      return false;
    },
  };
};
