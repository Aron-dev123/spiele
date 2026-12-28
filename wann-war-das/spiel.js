// Oberfläche von „Wann war das? 2026“. Die Regeln stehen in regeln.js, die Fragen in fragen.js
// (wird erzeugt, nicht von Hand ändern). Der Spielstand liegt nur auf diesem Gerät.
{
  "use strict";
  const W = self.WWD;
  const buehne = document.getElementById("buehne"), menue = document.getElementById("menue"), ansage = document.getElementById("ansage");
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  const FARBEN = ["#ff6b9a", "#4cc9f0", "#c8ff00", "#b69cff", "#ff9f43", "#3ddbc0", "#ffffff", "#ff5a4d", "#7f9bff", "#9df2a5"];
  const TEAMNAMEN = ["Team Sekt", "Team Selters", "Team Raclette", "Team Fondue", "Team Konfetti", "Team Kater", "Team Wunderkerze", "Team Berliner", "Team Luftschlange", "Team Mitternacht"];
  const ZEITEN = [15, 30, 45, 60], RUNDEN = [5, 10, 15, 20];
  const TAG_MS = 24 * 60 * 60 * 1000;

  const fragen = typeof WWD_DATEN === "string" ? W.entpacken(WWD_DATEN) : [];
  const frageMit = new Map(fragen.map(f => [f.id, f]));
  const esc = t => String(t).replace(/[&<>"']/g, z => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);
  const zufall = () => { const z = new Uint32Array(1); crypto.getRandomValues(z); return z[0] / 4294967296; };
  const farbe = nr => FARBEN[nr % FARBEN.length];
  const tage = n => n + (n === 1 ? " Tag" : " Tage");
  const pkt = n => n + (n === 1 ? " Punkt" : " Punkten");

  // ---------- Speicher ----------
  // Spielstand und Namen verschwinden nach 24 Stunden. Die Nummern gespielter Fragen bleiben,
  // damit „Nochmal spielen“ zuerst neue Fragen bringt.
  const lager = {
    lies(k) { try { return JSON.parse(localStorage.getItem("wann-war-das:" + k)); } catch { return null; } },
    leg(k, w) { try { w === null ? localStorage.removeItem("wann-war-das:" + k) : localStorage.setItem("wann-war-das:" + k, JSON.stringify(w)); } catch { /* ohne Speicher spielbar */ } },
    frisch(k) { const w = this.lies(k); if (w && Date.now() - w.zeit < TAG_MS && w.zeit <= Date.now() + 60000) return w.wert; if (w) this.leg(k, null); return null; },
    mitZeit(k, wert) { this.leg(k, { zeit: Date.now(), wert }); },
  };
  let gesehen = lager.lies("gesehen") || [];
  let ton = lager.lies("ton") !== false;

  const standard = () => ({ modus: "team", namen: ["", ""], runden: 10, eigene: false, zeit: 30, stufen: ["leicht", "mittel"], kategorien: W.KATEGORIEN.slice() });
  let e = Object.assign(standard(), lager.frisch("einst"));
  let stand = null;
  const gespeichert = () => { const s = lager.frisch("spiel"); return s && s.v === 1 && frageMit.has(s.frage) && s.plan.every(id => frageMit.has(id)) ? s : null; };

  // In einer Lobby führt der Host den Spielstand, hier wird dann nichts gespeichert.
  const sichern = () => { if (stand && !lobby.an) lager.mitZeit("spiel", stand); };
  const vorgabe = i => (e.modus === "team" ? TEAMNAMEN[i] : "Spieler " + (i + 1));
  const einstellungen = () => ({ modus: e.modus, namen: e.namen.map((n, i) => n.trim() || vorgabe(i)), runden: e.runden, zeit: e.zeit, stufen: e.stufen, kategorien: e.kategorien });

  // ---------- Ton ----------
  let klang = null;
  function wecken() { try { klang = klang || new (self.AudioContext || self.webkitAudioContext)(); if (klang.state === "suspended") klang.resume(); } catch { klang = null; } }
  function piep(hz, dauer, art = "sine", laut = 0.16, nach = 0, ziel = hz) {
    if (!ton || !klang) return;
    const t = klang.currentTime + nach, o = klang.createOscillator(), g = klang.createGain();
    o.type = art; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, ziel), t + dauer);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
    o.connect(g).connect(klang.destination); o.start(t); o.stop(t + dauer);
  }
  function knall(nach = 0, laut = 0.3) {
    if (!ton || !klang) return;
    const n = Math.floor(klang.sampleRate * 0.7), b = klang.createBuffer(1, n, klang.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const q = klang.createBufferSource(), f = klang.createBiquadFilter(), g = klang.createGain();
    q.buffer = b; f.type = "lowpass"; f.frequency.value = 900; g.gain.value = laut; q.connect(f).connect(g).connect(klang.destination); q.start(klang.currentTime + nach);
  }
  const klaenge = {
    schritt: () => piep(520, 0.04, "triangle", 0.06),
    ein: () => { piep(520, 0.1, "triangle"); piep(780, 0.18, "triangle", 0.16, 0.09); },
    tick: s => piep(s <= 3 ? 1175 : 880, 0.09, "square", 0.07),
    aus: () => piep(220, 0.5, "sawtooth", 0.12, 0, 110),
    rakete: nach => { piep(420, 0.55, "sine", 0.05, nach, 1500); knall(nach + 0.6, 0.2); },
    loesung: nach => { knall(nach + 0.6, 0.45); [523, 659, 784, 1047].forEach((h, i) => piep(h, 0.35, "triangle", 0.12, nach + 0.65 + i * 0.09)); },
  };

  // ---------- Bildschirm wach halten ----------
  let wach = null;
  async function wachHalten() { try { if ((lobby.an || stand && stand.phase !== "ende") && document.visibilityState === "visible" && !wach) { wach = await navigator.wakeLock.request("screen"); wach.addEventListener("release", () => { wach = null; }); } } catch { wach = null; } }

  // ---------- Himmel: Sterne, Dächer, Feuerwerk ----------
  const himmel = (() => {
    const c = document.getElementById("himmel"), x = c.getContext("2d"), BUNT = ["#ff6b9a", "#ffd166", "#4cc9f0", "#f4f1ff", "#b69cff"];
    let b = 0, h = 0, laeuft = false, stimmung = "", funken = [], raketen = [], naechste = 0, alt = 0, kulisse = null;
    const wuerfel = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    function malen() {
      const r = wuerfel(2026), k = document.createElement("canvas"), y = k.getContext("2d"); k.width = c.width; k.height = c.height; y.scale(c.width / b, c.height / h);
      const g = y.createLinearGradient(0, 0, 0, h);
      if (stimmung === "fest") { g.addColorStop(0, "#0d0d10"); g.addColorStop(0.55, "#17143a"); g.addColorStop(1, "#3a1d4d"); } else { g.addColorStop(0, "#15122b"); g.addColorStop(0.5, "#0d0d10"); }
      y.fillStyle = g; y.fillRect(0, 0, b, h);
      for (let i = 0; i < b * h / 9000; i++) { y.globalAlpha = 0.15 + r() * (stimmung === "fest" ? 0.6 : 0.25); y.fillStyle = "#fff"; const s = r() < 0.12 ? 2 : 1.1; y.fillRect(r() * b, r() * h * 0.7, s, s); }
      y.globalAlpha = 1;
      if (stimmung === "fest") for (const [boden, hoch, ton, licht] of [[0.2, 0.13, "#2b2054", 0.14], [0.11, 0.12, "#110f1e", 0.36]]) {
        let p = -10;
        while (p < b) {
          const w = 34 + r() * 62, o = h - h * boden - r() * h * hoch, art = r();
          y.fillStyle = ton; y.beginPath(); y.moveTo(p, h); y.lineTo(p, o);
          if (art < 0.45) y.lineTo(p + w / 2, o - w * 0.42); else if (art < 0.55) { y.lineTo(p + w * 0.35, o); y.lineTo(p + w * 0.5, o - w * 1.7); y.lineTo(p + w * 0.65, o); }
          y.lineTo(p + w, o); y.lineTo(p + w, h); y.fill();
          y.fillStyle = "#ffd166";
          for (let v = o + 14; v < h - 6; v += 19) for (let u = p + 9; u < p + w - 11; u += 14) if (r() < licht) { y.globalAlpha = 0.35 + r() * 0.55; y.fillRect(u, v, 5, 8); }
          y.globalAlpha = 1; p += w + (r() < 0.3 ? 8 : 0);
        }
      }
      kulisse = k;
    }
    function groesse() { const d = Math.min(devicePixelRatio || 1, 2); b = innerWidth; h = innerHeight; c.width = b * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); malen(); zeichne(); }
    function platzen(px, py, kraft = 1) {
      const f = BUNT[Math.floor(Math.random() * BUNT.length)], n = Math.round(46 * kraft), z = Math.random() < 0.3 ? "#ffffff" : f;
      for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2 + Math.random() * 0.2, v = (60 + Math.random() * 110) * kraft; funken.push({ x: px, y: py, vx: Math.cos(w) * v, vy: Math.sin(w) * v, l: 1, r: 0.55 + Math.random() * 0.4, f: i % 3 ? f : z }); }
    }
    function zeichne() {
      if (!kulisse) return;
      x.globalAlpha = 1; x.drawImage(kulisse, 0, 0, b, h);
      x.lineCap = "round";
      for (const r of raketen) { x.globalAlpha = 0.8; x.strokeStyle = "#ffd9a0"; x.lineWidth = 2; x.beginPath(); x.moveTo(r.x, r.y); x.lineTo(r.x - r.vx * 0.05, r.y + 16); x.stroke(); }
      for (const f of funken) { x.globalAlpha = Math.max(0, f.l); x.strokeStyle = f.f; x.lineWidth = 2.2; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x - f.vx * 0.045, f.y - f.vy * 0.045); x.stroke(); }
      x.globalAlpha = 1;
    }
    function bild(t) {
      if (!laeuft) return;
      const dt = Math.min((t - alt) / 1000, 0.05); alt = t;
      if (t > naechste) { raketen.push({ x: b * (0.12 + Math.random() * 0.76), y: h * 0.86, vx: (Math.random() - 0.5) * 40, ziel: h * (0.08 + Math.random() * 0.26) }); naechste = t + 700 + Math.random() * 1300; }
      for (const r of raketen) { r.y -= (r.y - r.ziel + 40) * dt * 2.1; r.x += r.vx * dt; if (r.y < r.ziel + 8) { r.fertig = true; platzen(r.x, r.y, 0.75 + Math.random() * 0.6); } }
      raketen = raketen.filter(r => !r.fertig);
      for (const f of funken) { f.vx *= 1 - 1.3 * dt; f.vy = f.vy * (1 - 1.3 * dt) + 48 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.l -= f.r * dt; }
      funken = funken.filter(f => f.l > 0);
      zeichne(); requestAnimationFrame(bild);
    }
    function an() { if (!laeuft && stimmung === "fest" && !ruhig.matches && !document.hidden) { laeuft = true; alt = performance.now(); naechste = alt + 200; requestAnimationFrame(bild); } }
    function setze(s) {
      if (s === stimmung) return; stimmung = s; laeuft = false; funken = []; raketen = [];
      if (s === "fest" && ruhig.matches) { /* stehendes Feuerwerk statt bewegtem */ setTimeout(() => { [[0.24, 0.16], [0.74, 0.11], [0.55, 0.27]].forEach(([u, v]) => platzen(b * u, h * v)); for (const f of funken) { f.x += f.vx * 0.5; f.y += f.vy * 0.5; f.l = 0.9; } zeichne(); }, 0); }
      malen(); zeichne(); setTimeout(an, 30);
    }
    addEventListener("resize", groesse); document.addEventListener("visibilitychange", () => { if (document.hidden) laeuft = false; else an(); });
    b = innerWidth; h = innerHeight; stimmung = "ruhe"; groesse();
    return { setze };
  })();

  // ---------- Bausteine ----------
  const PUNKTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';
  const HAKEN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const rundeText = () => (stand.stich ? "Stichfrage" : "Runde " + (stand.runde + 1) + " von " + stand.plan.length);
  const spielkopf = links => `<div class="kopf"><span class="wer">${links || rundeText()}</span>${links ? `<span>${rundeText()}</span>` : ""}<button class="punkte-knopf" id="menue-auf" aria-label="Spielmenü">${PUNKTE}</button></div>`;
  const punktFarbe = t => `<i class="farbe" style="--f:${farbe(t.nr)}"></i>`;
  function zeige(html, fokus) {
    buehne.innerHTML = html; scrollTo(0, 0);
    const m = document.getElementById("menue-auf"); if (m) m.onclick = menueAuf;
    (fokus ? document.getElementById(fokus) : buehne)?.focus({ preventScroll: true });
  }
  const klick = (id, fn) => { const k = document.getElementById(id); if (k) k.onclick = ev => { wecken(); fn(ev); }; };

  // ---------- Startbild ----------
  function startbild() {
    himmel.setze("fest"); stand = null;
    zeige(`<main class="bild start">
      <div class="kopf"><a href="../index.html">← Zurück</a></div>
      <div class="titel"><h1>Wann war das? <span class="jahr">2026</span></h1>
      <p>Das Quiz zum Jahr, das gleich vorbei ist. Alle tippen auf ein Datum, reihum oder gleichzeitig.</p></div>
      <div class="unten"><button class="haupt" id="neu">Ein Handy geht reihum</button><button class="haupt zweit" id="lobby">Jeder am eigenen Handy</button><button class="still" id="regeln">So geht’s</button></div>
    </main>`);
    klick("neu", einstellen); klick("lobby", () => lobby.eingang()); klick("regeln", () => regeln(startbild, "Alles klar"));
    if (!fragen.length) document.querySelector(".unten").innerHTML = '<p>Die Fragen konnten nicht geladen werden. Bitte lade die Seite neu.</p>';
  }

  // ---------- Einstellungen ----------
  const auswahl = (name, werte, an, art = "checkbox") => werte.map(([w, t]) => `<label><input type="${art}" name="${name}" value="${esc(w)}"${an(w) ? " checked" : ""}><span>${esc(t)}</span></label>`).join("");
  // Runden, Zeit, Schwierigkeit und Kategorien, für beide Spielarten gleich
  const wahlBloecke = e => `
      <section class="block"><h3>Runden</h3><div class="wahl">${auswahl("runden", RUNDEN.map(r => [r, r]), w => !e.eigene && e.runden === w, "radio")}
        <label class="eigene" style="cursor:text"><span class="unsichtbar">Eigene Rundenzahl</span><input type="number" id="eigene" inputmode="numeric" min="1" max="${W.MAX_RUNDEN}" placeholder="Eigene Zahl" value="${e.eigene ? e.runden || "" : ""}"></label></div></section>
      <section class="block"><h3>Zeit pro Tipp</h3><div class="wahl">${auswahl("zeit", ZEITEN.map(z => [z, z + " Sekunden"]), w => e.zeit === w, "radio")}</div></section>
      <section class="block"><h3>Schwierigkeit</h3><div class="wahl">${auswahl("stufen", W.STUFEN.filter(s => fragen.some(f => f.stufe === s)).map(s => [s, s[0].toUpperCase() + s.slice(1)]), w => e.stufen.includes(w))}</div></section>
      <section class="block"><h3>Kategorien</h3><div class="wahl">${auswahl("kategorien", W.KATEGORIEN.map(k => [k, k]), w => e.kategorien.includes(w))}</div></section>`;
  function wahlVerdrahten(e, geaendert) {
    const eigene = document.getElementById("eigene");
    eigene.oninput = () => { document.querySelectorAll("[name=runden]").forEach(r => { r.checked = false; }); e.eigene = true; e.runden = eigene.value === "" ? NaN : Number(eigene.value); geaendert(); };
    buehne.querySelector("main").onchange = ev => {
      const { name, value } = ev.target;
      if (name === "modus") e.modus = value;
      else if (name === "runden") { e.runden = +value; e.eigene = false; eigene.value = ""; }
      else if (name === "zeit") e.zeit = +value;
      else if (name === "stufen" || name === "kategorien") e[name] = [...document.querySelectorAll(`[name=${name}]:checked`)].map(i => i.value);
      else return;
      geaendert(name);
    };
  }
  function vorratText(e) {
    const da = W.passend(fragen, e), neue = da.filter(f => !gesehen.includes(f.id)).length;
    return da.length + (da.length === 1 ? " passende Frage" : " passende Fragen") + (neue < da.length ? ", davon " + neue + " noch nicht gespielt" : "");
  }

  function einstellen() {
    himmel.setze("ruhe");
    zeige(`<main class="bild einstellen">
      <div class="kopf"><a href="#" id="zurueck">← Zurück</a></div>
      <h2>Wer spielt mit?</h2>
      <div class="zwei" role="radiogroup" aria-label="Spielmodus">${[["team", "Teams"], ["einzel", "Jeder für sich"]].map(([w, t]) => `<label><input type="radio" name="modus" value="${w}"${e.modus === w ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
      <section class="block"><ul class="namen" id="namen"></ul><button class="still" id="dazu" style="width:100%"></button></section>${wahlBloecke(e)}
      <div class="unten haftet"><p class="leise" id="vorrat"></p><ul class="hinweise" id="hinweise" aria-live="polite"></ul><button class="haupt" id="los">Weiter zu den Regeln</button></div>
    </main>`);
    const namen = document.getElementById("namen");
    function namenZeigen(fokus) {
      namen.innerHTML = e.namen.map((n, i) => `<li><i class="farbe" style="--f:${farbe(i)}"></i><input type="text" id="name-${i}" data-i="${i}" maxlength="18" autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-label="Name ${i + 1}" placeholder="${esc(vorgabe(i))}" value="${esc(n)}"><button data-weg="${i}" aria-label="${esc(n || vorgabe(i))} entfernen"${e.namen.length <= 2 ? " disabled" : ""}>×</button></li>`).join("");
      const d = document.getElementById("dazu"); d.textContent = e.modus === "team" ? "Team hinzufügen" : "Person hinzufügen"; d.disabled = e.namen.length >= W.MAX_TEILNEHMER;
      if (fokus !== undefined) document.getElementById("name-" + fokus)?.focus();
    }
    function pruefen() {
      const h = W.startHinweise(einstellungen(), fragen);
      document.getElementById("hinweise").innerHTML = h.map(t => `<li>${esc(t)}</li>`).join("");
      document.getElementById("vorrat").textContent = vorratText(e);
      document.getElementById("los").disabled = h.length > 0;
      lager.mitZeit("einst", e);
    }
    namenZeigen(); pruefen();
    namen.oninput = ev => { e.namen[+ev.target.dataset.i] = ev.target.value; pruefen(); };
    namen.onkeydown = ev => { if (ev.key === "Enter") { const i = +ev.target.dataset.i + 1; const n = document.getElementById("name-" + i); n ? n.focus() : ev.target.blur(); } };
    namen.onclick = ev => { const i = ev.target.closest("button")?.dataset.weg; if (i !== undefined && e.namen.length > 2) { e.namen.splice(+i, 1); namenZeigen(); pruefen(); } };
    klick("dazu", () => { e.namen.push(""); namenZeigen(e.namen.length - 1); pruefen(); });
    wahlVerdrahten(e, name => { if (name === "modus") namenZeigen(); pruefen(); });
    klick("zurueck", ev => { ev.preventDefault(); startbild(); });
    klick("los", () => regeln(einstellen, "Los geht’s", beginnen));
  }

  // ---------- Regeln ----------
  function regeln(zurueck, knopf, weiter) {
    himmel.setze("ruhe");
    zeige(`<main class="bild">
      <div class="kopf"><a href="#" id="zurueck">← Zurück</a></div>
      <div class="merksatz"><p class="gross">Wenig Punkte sind gut.</p><p>Jeder Tag daneben ist ein Punkt. Wer am Ende die meisten hat, verliert.</p></div>
      <svg class="beispiel" viewBox="0 0 340 92" role="img" aria-label="Beispiel: Tipp 3. Juni, richtig 15. Juni, das sind 12 Punkte">
        <rect x="0" y="52" width="340" height="12" rx="6" fill="#2a2a37"/><rect x="90" y="52" width="150" height="12" fill="#ff6b9a"/>
        <circle cx="90" cy="58" r="10" fill="#4cc9f0" stroke="#0d0d10" stroke-width="3"/><circle cx="240" cy="58" r="10" fill="#ffd166" stroke="#0d0d10" stroke-width="3"/>
        <text x="90" y="88" text-anchor="middle">Tipp: 3. Juni</text><text x="240" y="88" text-anchor="middle">Richtig: 15. Juni</text><text x="165" y="38" text-anchor="middle" style="font-size:17px">12 Tage daneben = 12 Punkte</text></svg>
      <ol class="regeln">
        <li><strong>Vorlesen</strong>Jemand liest die Frage laut vor. Alle Ereignisse sind aus dem Jahr 2026.</li>
        <li><strong>Handy weitergeben</strong>${!weiter ? "Alle tippen nacheinander verdeckt auf ein Datum. Die Zeit dafür stellt ihr vorher ein. Hat jeder sein eigenes Handy, tippen alle gleichzeitig." : e.modus === "team" ? `Jedes Team tippt verdeckt auf ein Datum und hat dafür ${e.zeit} Sekunden.` : `Alle tippen verdeckt auf ein Datum und haben dafür je ${e.zeit} Sekunden.`} Eingeloggt ist eingeloggt.</li>
        <li><strong>Auflösen</strong>Läuft die Zeit ab, zählt das zuletzt gewählte Datum. Wer nichts gewählt hat, bekommt 365 Punkte. Ein Volltreffer kostet nichts.</li>
      </ol>
      <div class="unten haftet"><button class="haupt" id="weiter">${knopf}</button></div>
    </main>`);
    klick("zurueck", ev => { ev.preventDefault(); zurueck(); }); klick("weiter", weiter || zurueck);
  }

  function beginnen() {
    const neu = W.neuesSpiel(einstellungen(), fragen, gesehen, zufall);
    if (neu) setzen(neu); else einstellen();
  }

  // ---------- Spiel ----------
  function setzen(neu) {
    if (neu === stand) return;
    if (lobby.an) return lobby.getippt(neu);
    stand = neu; sichern(); wachHalten(); spielbild();
  }
  const wer = () => W.teilnehmer(stand, stand.reihenfolge[stand.dran]);

  function spielbild() {
    uhrStopp();
    himmel.setze(stand.phase === "ende" ? "fest" : "ruhe");
    ({ frage: frageBild, uebergabe: uebergabeBild, tipp: tippBild, warten: lobby.warteBild, bereit: bereitBild, aufloesung: aufloesungBild, ende: endeBild })[stand.phase]();
  }

  const frageVon = id => lobby.frage(id) || frageMit.get(id);
  function merken(id) { if (frageMit.has(id) && !gesehen.includes(id)) { gesehen.push(id); lager.leg("gesehen", gesehen); } }

  function frageBild() {
    const f = frageMit.get(stand.frage), erster = wer();
    merken(f.id);
    const betroffen = stand.stich ? stand.stich.ids.map(id => W.teilnehmer(stand, id).name) : null;
    zeige(`<main class="bild">${spielkopf()}
      <div class="mitte">${betroffen ? `<p class="leise">Gleichstand auf dem letzten Platz. Diese Frage spielen nur ${esc(betroffen.slice(0, -1).join(", ") + " und " + betroffen.at(-1))}. Wer weiter daneben liegt, verliert.</p>` : ""}
        <p class="frage">${esc(f.frage)}</p><p class="kontext">${esc(f.kontext)}</p></div>
      <div class="unten"><p class="leise" style="text-align:center">Laut vorlesen, dann geht das Handy reihum.</p><button class="haupt" id="weiter">Handy an ${esc(erster.name)}</button></div></main>`);
    klick("weiter", () => setzen(W.losgeben(stand)));
  }

  const reihe = () => `<ul class="stand" aria-label="Wer schon getippt hat">${stand.reihenfolge.map((id, i) => { const t = W.teilnehmer(stand, id), fertig = i < stand.dran; return `<li class="${fertig ? "fertig" : ""}">${punktFarbe(t)}${esc(t.name)}${fertig ? HAKEN + '<span class="unsichtbar">hat eingeloggt</span>' : ""}</li>`; }).join("")}</ul>`;

  function uebergabeBild() {
    const t = wer();
    zeige(`<main class="bild uebergabe" style="--f:${farbe(t.nr)}">${spielkopf()}
      <div class="mitte"><p>Gib das Handy an</p><p class="gross name">${esc(t.name)}</p><p class="leise">Die Zeit läuft erst, wenn ihr auf den Knopf tippt.</p></div>
      ${reihe()}<div class="unten"><button class="haupt" id="weiter">${stand.modus === "team" ? "Wir sind bereit" : "Ich bin bereit"}</button></div></main>`);
    klick("weiter", () => { klaenge.schritt(); setzen(W.uebernehmen(stand)); });
  }

  // ---------- Tippen ----------
  let uhr = 0, uhrAlt = 0, halten = 0;
  function uhrStopp() { clearInterval(uhr); uhr = 0; clearTimeout(halten); halten = 0; }

  function tippBild() {
    const f = frageVon(stand.frage), t = wer();
    zeige(`<main class="bild tipp" id="tipp" style="--f:${farbe(t.nr)}">${spielkopf(punktFarbe(t) + esc(t.name))}
      <div class="uhr" role="timer"><div class="balken"><i id="balken"></i></div><span class="zahl" id="zahl"></span></div>
      <p class="frage">${esc(f.frage)}</p><p class="kontext">${esc(f.kontext)}</p>
      <div class="datum" id="datum"></div>
      <div class="strahl" id="strahl" role="slider" tabindex="0" aria-label="Datum" aria-valuemin="1" aria-valuemax="365"><div class="monate">${W.MONATE.map((m, i) => `<i style="flex:${W.MONATSLAENGE[i]}">${m[0]}</i>`).join("")}</div><div class="zeiger" id="zeiger" hidden></div></div>
      <div class="schritte">${[[-7, "− 7", "Tage"], [-1, "−", "1 Tag"], [1, "+", "1 Tag"], [7, "+ 7", "Tage"]].map(([n, a, b]) => `<button data-n="${n}" aria-label="${Math.abs(n) === 1 ? "Einen Tag" : "Eine Woche"} ${n < 0 ? "früher" : "später"}"><b>${a}</b>${b}</button>`).join("")}</div>
      <button class="haupt" id="ein"></button></main>`, "strahl");
    const strahl = document.getElementById("strahl"), ein = document.getElementById("ein");
    const bewegen = n => { if (stand.phase === "tipp") waehlen(stand.auswahl === null ? 183 : Math.min(365, Math.max(1, stand.auswahl + n))); };
    const ausZeiger = ev => { const r = strahl.getBoundingClientRect(); waehlen(Math.min(365, Math.max(1, Math.floor((ev.clientX - r.left) / r.width * 365) + 1))); };
    strahl.onpointerdown = ev => { wecken(); strahl.setPointerCapture(ev.pointerId); ausZeiger(ev); };
    strahl.onpointermove = ev => { if (strahl.hasPointerCapture(ev.pointerId)) ausZeiger(ev); };
    strahl.onkeydown = ev => {
      const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[ev.key];
      if (n) { ev.preventDefault(); bewegen(n); } else if (ev.key === "Enter") { ev.preventDefault(); ein.click(); }
    };
    // Gedrückt halten läuft weiter
    buehne.querySelector(".schritte").onpointerdown = ev => {
      const k = ev.target.closest("button"); if (!k) return; wecken();
      const n = +k.dataset.n; let pause = 420; clearTimeout(halten);
      const lauf = () => { bewegen(n); klaenge.schritt(); halten = setTimeout(lauf, pause); pause = Math.max(55, pause * 0.72); };
      lauf(); const ende = () => clearTimeout(halten); for (const a of ["pointerup", "pointercancel"]) addEventListener(a, ende, { once: true });
    };
    buehne.querySelector(".schritte").onclick = ev => { if (ev.detail === 0) { const k = ev.target.closest("button"); if (k) bewegen(+k.dataset.n); } }; // Tastatur
    ein.onclick = () => { wecken(); if (stand.auswahl === null) return; klaenge.ein(); navigator.vibrate?.(30); setzen(W.einloggen(stand)); };
    datumZeigen(); uhrZeigen(true);
    uhrAlt = performance.now(); let gesichert = 0;
    uhr = setInterval(() => {
      const jetzt = performance.now(), vorher = Math.ceil(stand.rest / 1000), n = W.vergehen(stand, jetzt - uhrAlt); uhrAlt = jetzt;
      if (n.phase !== "tipp") { klaenge.aus(); navigator.vibrate?.([60, 40, 60]); return setzen(n); }
      stand = n; if (jetzt - gesichert > 400) { gesichert = jetzt; sichern(); }
      const s = Math.ceil(stand.rest / 1000); if (s !== vorher) { uhrZeigen(); if (s <= 10) klaenge.tick(s); if (s === 10) ansage.textContent = "Noch 10 Sekunden"; }
      document.getElementById("balken").style.transform = "scaleX(" + stand.rest / (stand.einst.zeit * 1000) + ")";
    }, 100);
  }
  function waehlen(tag) { const n = W.waehlen(stand, tag); if (n !== stand) { stand = n; sichern(); datumZeigen(); if (lobby.an) lobby.gewaehlt(tag); } }
  function datumZeigen() {
    const a = stand.auswahl, ein = document.getElementById("ein"), z = document.getElementById("zeiger"), strahl = document.getElementById("strahl");
    document.getElementById("datum").innerHTML = a === null ? `<p class="gross leer">${stand.modus === "team" ? "Tippt" : "Tippe"} auf den Zeitstrahl</p>` : `<p class="gross">${W.datumText(a)}</p><p>${W.wochentag(a)}</p>`;
    ein.disabled = a === null; ein.textContent = a === null ? "Erst ein Datum wählen" : "Einloggen";
    z.hidden = a === null; if (a !== null) z.style.left = (a - 0.5) / 365 * 100 + "%";
    strahl.querySelectorAll("i").forEach((m, i) => m.classList.toggle("an", a !== null && i === W.monatVon(a)));
    strahl.setAttribute("aria-valuenow", a ?? 183); strahl.setAttribute("aria-valuetext", a === null ? "Noch kein Datum gewählt" : W.datumText(a));
  }
  function uhrZeigen(erstes) {
    const s = Math.ceil(stand.rest / 1000), z = document.getElementById("zahl"); z.textContent = s;
    document.getElementById("tipp").classList.toggle("knapp", s <= 10);
    if (s <= 10 && !erstes) { z.classList.remove("schlag"); void z.offsetWidth; z.classList.add("schlag"); }
    document.getElementById("balken").style.transform = "scaleX(" + stand.rest / (stand.einst.zeit * 1000) + ")";
  }

  function bereitBild() {
    zeige(`<main class="bild uebergabe" style="--f:var(--gold)">${spielkopf()}
      <div class="mitte"><p class="gross name">Alle Tipps sind drin</p><p>Legt das Handy so hin, dass alle etwas sehen.</p></div>
      ${reihe()}<div class="unten"><button class="haupt" id="weiter">Auflösen</button></div></main>`);
    klick("weiter", () => { const n = stand.reihenfolge.length; aufloesungKlang = n; setzen(W.aufloesen(stand, frageMit.get(stand.frage).tag)); });
  }

  // ---------- Auflösung: jeder Tipp steigt als Rakete von seinem Tag auf ----------
  let aufloesungKlang = 0;
  const TAKT = 0.4;
  function nachthimmel(platz) {
    const gross = Math.min(1.8, Math.max(1, platz / 520)), breite = Math.round(platz / gross); // auf dem Fernseher alles größer
    const tipps = stand.reihenfolge.map(id => ({ t: W.teilnehmer(stand, id), tag: stand.tipps[id].tag })).filter(z => z.tag !== null).sort((a, b) => a.tag - b.tag);
    const zeile = 27, oben = 46, hoehe = oben + Math.max(3, tipps.length) * zeile + 44, boden = hoehe - 24, x = tag => 10 + (tag - 0.5) / 365 * (breite - 20);
    const stern = (r, n, f, dicke) => Array.from({ length: n }, (_, i) => { const w = i / n * 2 * Math.PI, a = r * (i % 2 ? 0.45 : 0.35), b = i % 2 ? r * 0.75 : r; return `<line x1="${(Math.cos(w) * a).toFixed(1)}" y1="${(Math.sin(w) * a).toFixed(1)}" x2="${(Math.cos(w) * b).toFixed(1)}" y2="${(Math.sin(w) * b).toFixed(1)}" stroke="${f}" stroke-width="${dicke}" stroke-linecap="round"/>`; }).join("");
    const rakete = (px, py, f, text, v, gold) => {
      const rechts = px < breite * 0.6, tx = rechts ? px + (gold ? 26 : 17) : px - (gold ? 26 : 17);
      return `<g style="--v:${v}s"><line class="spur" pathLength="1" x1="${px}" y1="${boden}" x2="${px}" y2="${py}" stroke="${f}" stroke-width="${gold ? 3 : 2}" stroke-opacity="${gold ? 0.9 : 0.55}"/><g transform="translate(${px} ${py})"><g class="knall">${stern(gold ? 23 : 13, gold ? 20 : 12, f, gold ? 2.6 : 2.2)}</g></g>
        <text class="schild" x="${tx}" y="${py + 5}" text-anchor="${rechts ? "start" : "end"}" fill="${gold ? f : "#f0f0f0"}"${gold ? ' style="font-size:15px;font-weight:700"' : ""}>${esc(text)}</text></g>`;
    };
    const achse = W.MONATE.map((m, i) => `<rect x="${x(W.MONATSBEGINN[i] - 0.5)}" y="${boden}" width="${Math.max(1, x(W.MONATSBEGINN[i] + W.MONATSLAENGE[i] - 0.5) - x(W.MONATSBEGINN[i] - 0.5) - 1.5)}" height="4" rx="2" fill="${i % 2 ? "#3a3a49" : "#55556a"}"/><text class="m" x="${x(W.MONATSBEGINN[i] + 14)}" y="${boden + 20}" text-anchor="middle">${breite > 440 ? m.slice(0, 3) : m[0]}</text>`).join("");
    const v = tipps.length * TAKT + 0.3, l = stand.ergebnis.loesung;
    return { v, svg: `<svg class="nachthimmel" viewBox="0 0 ${breite} ${hoehe}" height="${Math.round(hoehe * gross)}" role="img" aria-label="Zeitstrahl: richtig ist der ${W.datumText(l)}. ${tipps.map(z => esc(z.t.name) + ": " + W.datumText(z.tag)).join(", ")}">${achse}
      ${rakete(x(l), 26, "#ffd166", W.datumText(l), v, true)}${tipps.map((z, i) => rakete(x(z.tag), oben + (i + 1) * zeile, farbe(z.t.nr), z.t.name, i * TAKT)).join("")}</svg>` };
  }

  function aufloesungBild() {
    const f = frageVon(stand.frage), r = stand.ergebnis, stich = !!stand.stich;
    const letzte = !stich && stand.runde + 1 >= stand.plan.length;
    const reihen = stand.reihenfolge.map(id => ({ t: W.teilnehmer(stand, id), p: r.punkte[id], tipp: stand.tipps[id] })).sort((a, b) => a.p - b.p || a.t.nr - b.t.nr);
    const text = z => (z.tipp.tag === null ? "Kein Tipp, Zeit abgelaufen" : W.datumText(z.tipp.tag) + (z.p === 0 ? ", Volltreffer" : ", " + tage(z.p) + " daneben"));
    zeige(`<main class="bild aufloesung">${spielkopf()}
      <p class="frage">${esc(f.frage)}</p>
      <div class="spalten"><div class="spalte"><p class="gross loesung nach" id="loesung">${W.datumText(r.loesung)}</p><div id="nachthimmel"></div><p class="hintergrund nach">${esc(f.aufloesung)} <a href="${esc(f.quelle)}" target="_blank" rel="noopener">Quelle</a></p></div>
      <div class="spalte nach"><table class="tafel"><thead><tr><th>${stich ? "Stichfrage, zählt nicht zum Punktestand" : "Weniger ist besser"}</th><th>Runde</th>${stich ? "" : "<th>Gesamt</th>"}</tr></thead><tbody>
        ${reihen.map(z => `<tr class="${z.p === 0 ? "treffer" : ""}"><td><span class="wer">${punktFarbe(z.t)}${esc(z.t.name)}${z.t.id === stand.ich ? " (du)" : ""}</span><small>${text(z)}</small></td><td class="plus">+${z.p}</td>${stich ? "" : `<td class="plus">${z.t.punkte}</td>`}</tr>`).join("")}</tbody></table>
        <div class="unten haftet">${lobby.an ? lobby.lage() : ""}${lobby.gast ? "" : `<button class="haupt" id="weiter">${stich ? "Weiter" : letzte ? "Zum Endstand" : "Nächste Runde"}</button>`}</div></div></div></main>`);
    const platz = document.getElementById("nachthimmel"), male = () => { const n = nachthimmel(Math.max(280, Math.round(platz.clientWidth))); platz.innerHTML = n.svg; return n.v; };
    const v = male(); let breite = platz.clientWidth;
    buehne.querySelectorAll(".nach").forEach(n => n.style.setProperty("--v", (n.id === "loesung" ? v + 0.55 : v + 1) + "s"));
    const beobachter = new ResizeObserver(() => { if (!platz.isConnected) return beobachter.disconnect(); if (platz.clientWidth !== breite) { breite = platz.clientWidth; male(); } }); beobachter.observe(platz);
    if (aufloesungKlang) { const n = reihen.filter(z => z.tipp.tag !== null).length; if (!ruhig.matches) for (let i = 0; i < n; i++) klaenge.rakete(i * TAKT); klaenge.loesung(ruhig.matches ? 0 : v); aufloesungKlang = 0; }
    ansage.textContent = "Richtig ist der " + W.datumText(r.loesung);
    klick("weiter", () => (lobby.an ? lobby.weiter() : setzen(W.weiter(stand, fragen, gesehen, zufall))));
  }

  // ---------- Ende ----------
  function endeBild() {
    const liste = W.rangliste(stand), dabei = liste.filter(t => !t.raus), max = Math.max(1, ...liste.map(t => t.punkte));
    const verlierer = stand.verlierer.map(id => W.teilnehmer(stand, id));
    const { bester, treffer } = stand.bilanz || W.bilanz(stand);
    const sieger = dabei.filter(t => t.platz === 1).map(t => t.name);
    zeige(`<main class="bild ende"><div class="kopf">${lobby.an ? "" : '<a href="../index.html">← Alle Spiele</a>'}</div>
      <div class="spalten"><div class="spalte">${verlierer.length ? `<p class="gross verlierer" style="--f:${farbe(verlierer[0].nr)}">${esc(verlierer.map(t => t.name).join(" und "))} ${verlierer.length > 1 ? "verlieren" : "verliert"}</p>` : '<p class="gross verlierer">Spiel beendet</p>'}
        ${verlierer.length && sieger.length && !sieger.includes(verlierer[0].name) ? `<p style="font-size:19px">${esc(sieger.join(" und "))} ${sieger.length > 1 ? "gewinnen" : "gewinnt"} mit ${pkt(dabei[0].punkte)}.</p>` : ""}
        <div class="merker">${bester ? `<p>Bester Tipp des Abends: ${esc(W.teilnehmer(stand, bester.id).name)} mit ${bester.punkte === 0 ? "einem Volltreffer" : "nur " + tage(bester.punkte) + " Abstand"} bei „${esc(frageVon(bester.frage).frage)}“</p>` : ""}${treffer > 1 ? `<p>Volltreffer insgesamt: ${treffer}</p>` : ""}</div></div>
      <div class="spalte"><ol class="rang">${liste.map(t => `<li style="--f:${farbe(t.nr)};--w:${t.raus ? 0 : Math.round(t.punkte / max * 100)}%"><b>${t.platz ?? "–"}</b><span>${esc(t.name)}${t.id === stand.ich ? " (du)" : ""}${t.raus ? " (ausgestiegen)" : ""}</span><b>${t.punkte}</b></li>`).join("")}</ol>
        ${lobby.an ? lobby.endeKnoepfe() : '<button class="haupt" id="nochmal">Nochmal spielen</button><button id="anders">Andere Einstellungen</button>'}</div></div></main>`);
    if (!endeKlang) { endeKlang = true; [0, 0.5, 0.9, 1.6].forEach(n => klaenge.rakete(n)); }
    if (lobby.an) return lobby.endeVerdrahten();
    klick("nochmal", () => {
      endeKlang = false; const alt = stand, namen = W.aktive(alt).map(t => t.name);
      const neu = W.neuesSpiel({ ...alt.einst, modus: alt.modus, namen: namen.length > 1 ? namen : alt.teilnehmer.map(t => t.name) }, fragen, gesehen, zufall);
      if (neu) setzen(neu); else { stand = null; lager.leg("spiel", null); einstellen(); }
    });
    klick("anders", () => { endeKlang = false; stand = null; lager.leg("spiel", null); einstellen(); });
  }
  let endeKlang = false;

  // ---------- Menü ----------
  function menueAuf() {
    if (lobby.an) return lobby.menue();
    const kann = W.kannAussteigen(stand), da = W.aktive(stand);
    menue.innerHTML = `<h2 id="menue-titel">Spielmenü</h2><div class="liste"><button id="m-ton">Ton ist ${ton ? "an" : "aus"}</button>
      ${kann ? `<button id="m-raus">Jemand steigt aus</button>` : ""}<button id="m-ab">Spiel abbrechen</button><button class="haupt" id="m-zu">Weiterspielen</button></div>`;
    tonKnopf();
    klick("m-zu", () => menue.close());
    klick("m-ab", () => frageStellen("Spiel abbrechen?", "Der Punktestand geht verloren.", [["Abbrechen und zum Start", () => { uhrStopp(); lager.leg("spiel", null); startbild(); }]]));
    klick("m-raus", () => frageStellen("Wer steigt aus?", da.length > 2 ? "Die anderen spielen ohne diesen Platz weiter." : "Danach ist das Spiel zu Ende, weil nur noch einer übrig ist.", da.map(t => [t.name, () => setzen(W.aussteigen(stand, t.id))])));
    if (!menue.open) menue.showModal();
  }
  function tonKnopf() { klick("m-ton", () => { ton = !ton; lager.leg("ton", ton); document.getElementById("m-ton").textContent = "Ton ist " + (ton ? "an" : "aus"); klaenge.ein(); }); }
  function frageStellen(titel, text, knoepfe, zu = "Weiterspielen") {
    menue.innerHTML = `<h2 id="menue-titel">${esc(titel)}</h2><p>${esc(text)}</p><div class="liste">${knoepfe.map(([t], i) => `<button id="k-${i}">${esc(t)}</button>`).join("")}<button class="haupt" id="k-zu">${zu}</button></div>`;
    knoepfe.forEach(([, fn], i) => klick("k-" + i, () => { menue.close(); fn(); })); klick("k-zu", () => menue.close());
  }

  // ---------- Lobby: jeder am eigenen Handy (lobby.js) ----------
  // Die Lobby zeigt ihre Runden mit den Bildschirmen von hier und meldet sich über „lobby“.
  const lobby = self.WWD_LOBBY({
    fragen, frageMit, lager, esc, zufall, farbe, klaenge, himmel, menue, HAKEN,
    zeige, klick, punktFarbe, spielkopf, wahlBloecke, wahlVerdrahten, vorratText, tonKnopf, frageStellen, spielbild, uhrStopp, merken, wachHalten,
    get ton() { return ton; }, get gesehen() { return gesehen; },
    get stand() { return stand; }, set stand(s) { stand = s; },
    enthuellen() { aufloesungKlang = 1; }, feiern() { endeKlang = false; },
    anfang,
  });
  function anfang() {
    uhrStopp(); stand = gespeichert();
    if (stand) { endeKlang = true; spielbild(); wachHalten(); } else startbild();
  }

  // ---------- Los ----------
  addEventListener("pagehide", sichern);
  document.addEventListener("visibilitychange", () => { if (document.hidden) sichern(); else wachHalten(); });
  if (!lobby.fortsetzen()) anfang();
}
