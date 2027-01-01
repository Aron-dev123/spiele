// Oberfläche von „Quer durch 2027“. Die Regeln stehen in regeln.js, die Anleitungen in aufgaben.js,
// Begriffe und Fragen in inhalte.js (wird erzeugt). Der Spielstand liegt nur auf diesem Gerät.
{
  "use strict";
  const R = self.FVE, A = self.FVE_AUFGABEN, W = self.WWD;
  const buehne = document.getElementById("buehne"), blatt = document.getElementById("blatt"), ansage = document.getElementById("ansage");
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  const I = R.entpacken(FVE_DATEN), DATUM = typeof WWD_DATEN === "string" && W ? W.entpacken(WWD_DATEN) : [];
  const eintragMit = new Map([...I.erklaeren, ...I.zeichnen, ...I.pantomime, ...I.wissen, ...I.schaetzen, ...DATUM].map(x => [x.id, x]));
  const TEAMS = [["Team Rot", "#f5294d", "#fff", "#ff93a4"], ["Team Blau", "#2f6bff", "#fff", "#9cbcff"], ["Team Gelb", "#ffcc00", "#0c0d13", "#fff0a3"], ["Team Grün", "#0f9d58", "#fff", "#7fe8b4"]];
  const FARBE = { erklaeren: "#ffb020", zeichnen: "#ff7650", pantomime: "#ab8ffb", wissen: "#3cd3f2", datum: "#c4ee3a", alle: "#ff7ac6" };
  const LAENGEN = { kurz: ["Kurz", `${R.LAENGEN.kurz} Felder, etwa 45 Minuten`], normal: ["Normal", `${R.LAENGEN.normal} Felder, etwa eine Stunde`], lang: ["Lang", `${R.LAENGEN.lang} Felder, etwa 90 Minuten`] };
  const STUFE = { leicht: "Leicht", mittel: "Mittel", knifflig: "Knifflig" };
  const TAG_MS = 24 * 60 * 60 * 1000;
  const esc = t => String(t).replace(/[&<>"']/g, z => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);
  const zufall = () => { const z = new Uint32Array(1); crypto.getRandomValues(z); return z[0] / 4294967296; };
  const eins = liste => liste[Math.floor(zufall() * liste.length)];
  const felder = n => n + (n === 1 ? " Feld" : " Felder"), tage = n => n + (n === 1 ? " Tag" : " Tage");
  const und = l => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " und " + l[l.length - 1]);

  // ---------- Speicher ----------
  // Spielstand und Namen verschwinden nach 24 Stunden. Die Nummern gespielter Begriffe bleiben,
  // damit beim nächsten Spiel zuerst neue kommen.
  const lager = {
    lies(k, vorn = "fuenf-vor-zwoelf:") { try { return JSON.parse(localStorage.getItem(vorn + k)); } catch { return null; } },
    leg(k, w, vorn = "fuenf-vor-zwoelf:") { try { w === null ? localStorage.removeItem(vorn + k) : localStorage.setItem(vorn + k, JSON.stringify(w)); } catch { /* ohne Speicher spielbar */ } },
    frisch(k) { const w = this.lies(k); if (w && Date.now() - w.zeit < TAG_MS && w.zeit <= Date.now() + 60000) return w.wert; if (w) this.leg(k, null); return null; },
    mitZeit(k, wert) { this.leg(k, wert === null ? null : { zeit: Date.now(), wert }); },
  };
  const WWD_VORN = "wann-war-das:";
  let gesehen = lager.lies("gesehen") || [];
  let ton = lager.lies("ton") !== false;
  let e = Object.assign({ teams: [0, 1].map(() => ({ name: "", leute: ["", ""] })), laenge: "normal", zeit: 60, material: [] }, lager.frisch("einst"));
  e.material = e.material.filter(m => A.MATERIAL[m]);
  let stand = null, vorher = null;
  const gespeichert = () => { const s = lager.frisch("spiel"); return s && s.v === 1 && (!s.aufgabe || !s.aufgabe.id || eintragMit.has(s.aufgabe.id)) ? s : null; };
  function gemerkt(id) { gesehen = gesehen.filter(x => x !== id); gesehen.push(id); lager.leg("gesehen", gesehen); }
  function zieh(art, stufe, ausser) {
    if (art === "datum") {
      // gemeinsam mit „Wann war das? 2026“, damit dort nichts doppelt kommt
      const schon = lager.lies("gesehen", WWD_VORN) || [], f = R.ziehen(DATUM, [...schon, ...gesehen], zufall, ausser);
      if (!schon.includes(f.id)) lager.leg("gesehen", [...schon, f.id], WWD_VORN);
      gemerkt(f.id); return f;
    }
    const x = R.ziehen(I[art].filter(b => !stufe || !b.stufe || b.stufe === stufe), gesehen, zufall, ausser); gemerkt(x.id); return x;
  }
  // Listen ohne Nummern (Themen, Zungenbrecher …) laufen gemischt durch
  const stapel = {}; const vomStapel = k => { if (!stapel[k] || !stapel[k].length) stapel[k] = R.mische(I[k], zufall); return stapel[k].pop(); };

  // ---------- Ton und Bildschirm ----------
  let klang = null, wach = null;
  function wecken() { try { klang = klang || new (self.AudioContext || self.webkitAudioContext)(); if (klang.state === "suspended") klang.resume(); } catch { klang = null; } }
  function piep(hz, dauer, art = "sine", laut = 0.16, nach = 0, ziel = hz) {
    if (!ton || !klang) return;
    const t = klang.currentTime + nach, o = klang.createOscillator(), g = klang.createGain();
    o.type = art; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, ziel), t + dauer);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
    o.connect(g).connect(klang.destination); o.start(t); o.stop(t + dauer);
  }
  const klaenge = {
    schritt: () => piep(520, 0.05, "triangle", 0.08), zug: i => piep(440 + i * 70, 0.14, "triangle", 0.16), los: () => { piep(520, 0.1, "triangle"); piep(780, 0.18, "triangle", 0.16, 0.09); },
    tick: s => piep(s <= 3 ? 1175 : 880, 0.09, "square", 0.07), aus: () => { piep(230, 0.35, "sawtooth", 0.14, 0, 180); piep(170, 0.6, "sawtooth", 0.14, 0.3, 90); },
    gut: () => [523, 659, 784].forEach((h, i) => piep(h, 0.25, "triangle", 0.14, i * 0.08)), schade: () => piep(300, 0.35, "sine", 0.12, 0, 190),
    sieg: () => [523, 659, 784, 1047, 784, 1047].forEach((h, i) => piep(h, 0.35, "triangle", 0.15, i * 0.13)),
  };
  async function wachHalten() { try { if (stand && stand.phase !== "ende" && document.visibilityState === "visible" && !wach) { wach = await navigator.wakeLock.request("screen"); wach.addEventListener("release", () => { wach = null; }); } } catch { wach = null; } }
  document.addEventListener("visibilitychange", wachHalten);

  // ---------- Vollbild ----------
  // Am iPhone erlaubt Safari das für Webseiten nicht. Dort hilft das Symbol auf dem Home-Bildschirm.
  const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), IPHONE = /iPhone|iPod/.test(navigator.userAgent);
  const voll = {
    geht: () => { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); },
    an: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    alsApp: () => navigator.standalone === true || (!voll.an() && ["fullscreen", "standalone"].some(m => matchMedia(`(display-mode: ${m})`).matches)),
    moeglich: () => !voll.alsApp() && (voll.geht() || APPLE),
    async rein() { const d = document.documentElement; try { await (d.requestFullscreen ? d.requestFullscreen({ navigationUI: "hide" }) : d.webkitRequestFullscreen()); return true; } catch { return false; } },
    // Wer es einmal eingeschaltet hat, bekommt es beim nächsten Spielstart wieder. Das iPad verlässt das Vollbild zum Beispiel beim Tippen von Namen.
    wieder() { if (lager.lies("vollbild") && voll.geht() && !voll.an() && !voll.alsApp()) voll.rein(); },
    async um() {
      if (voll.an()) { lager.leg("vollbild", null); return (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
      if (voll.geht() && await voll.rein()) return lager.leg("vollbild", true);
      blattAuf(`<h2 id="blatt-titel">Vollbild</h2><p>${IPHONE ? "Am iPhone gibt es für Webseiten kein Vollbild. Es geht aber über ein Symbol auf dem Home-Bildschirm, dann startet das Spiel ohne Browserleiste." : "Der Browser lässt hier kein Vollbild zu. Es geht aber über ein Symbol auf dem Home-Bildschirm."}</p>${schritteListe(["Öffnet im Browser das Menü „Teilen“, das Quadrat mit dem Pfeil nach oben. Manchmal steckt es hinter den drei Punkten.", "Wählt „Zum Home-Bildschirm“ und dann „Hinzufügen“.", "Startet das Spiel über das neue Symbol."])}<p class="sieg-t">Macht das vor dem Spielen. Namen und ein angefangenes Spiel ziehen nicht mit um.</p><button class="haupt" data-zu>Verstanden</button>`);
    },
    text: () => (voll.an() ? "Vollbild ausschalten" : "Vollbild einschalten"),
    knopf: () => (voll.moeglich() ? `<button class="rund" id="voll" aria-label="${voll.text()}"><svg class="sym-l" viewBox="0 0 24 24" aria-hidden="true">${VOLLSYMBOL}</svg></button>` : ""),
  };
  const VOLLSYMBOL = '<g class="zu"><path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3"/></g><g class="offen"><path d="M9 4v3a2 2 0 0 1-2 2H4M20 9h-3a2 2 0 0 1-2-2V4M15 20v-3a2 2 0 0 1 2-2h3M4 15h3a2 2 0 0 1 2 2v3"/></g>';
  for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, () => {
    document.body.classList.toggle("voll", voll.an()); document.body.classList.toggle("ipad", APPLE && !IPHONE);
    const k = document.getElementById("voll"), m = document.getElementById("m-voll"); if (k) k.setAttribute("aria-label", voll.text()); if (m) m.textContent = voll.text();
  });

  // ---------- Bilder ----------
  const P = (d, k) => `<path d="${d}"${k ? ` class="${k}"` : ""}/>`;
  const SYMBOL = {
    erklaeren: P("M6.5 4.5h11a3 3 0 0 1 3 3v5.5a3 3 0 0 1-3 3H13l-4.6 4v-4H6.500a3 3 0 0 1-3-3V7.500a3 3 0 0 1 3-3z", "fl") + P("M8 8.800h8M8 12h4.500"),
    zeichnen: P("M4.200 19.800l1.100-4.900L15.900 4.300a2.200 2.200 0 0 1 3.100 0l.7.7a2.200 2.200 0 0 1 0 3.100L9.100 18.700z", "fl") + P("M13.600 6.600l3.800 3.800M14 20h6"),
    pantomime: '<circle cx="12" cy="5" r="2.700" class="voll"/>' + P("M12 9.500v5.500M12 15l-3.800 5.500M12 15l3.800 5.500M5 8.200l7 2.800 7-3.600"),
    wissen: P("M12 3.200a8.800 8.800 0 1 0 0 17.600 8.800 8.800 0 0 0 0-17.600z", "fl") + P("M9.300 9.600a2.800 2.800 0 1 1 3.900 2.600c-.8.35-1.200.9-1.200 1.900") + '<circle cx="12" cy="16.900" r="1.250" class="voll"/>',
    datum: P("M6.500 5.500h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z", "fl") + P("M3.800 10.300h16.400M8.300 3.300v3.900M15.700 3.300v3.900") + '<circle cx="15" cy="15.300" r="1.700" class="voll"/>',
    alle: P("M4.500 9.800h2.700l6.300-4.300v13l-6.300-4.300H4.500a1 1 0 0 1-1-1v-2.400a1 1 0 0 1 1-1z", "fl") + P("M16.800 9.300a4 4 0 0 1 0 5.400M19.300 6.600a8 8 0 0 1 0 10.800"),
    ziel: P("M12 3.200l2.700 5.600 6.100.8-4.500 4.200 1.200 6.100L12 16.900l-5.500 3 1.200-6.100-4.500-4.200 6.100-.8z", "fl"),
    joker: P("M12 3.500l1.900 5.100a2.600 2.600 0 0 0 1.500 1.500l5.100 1.900-5.100 1.900a2.600 2.600 0 0 0-1.500 1.500L12 20.500l-1.900-5.100a2.600 2.600 0 0 0-1.500-1.500L3.500 12l5.100-1.900a2.600 2.600 0 0 0 1.500-1.500z", "fl"),
  };
  const symbol = a => `<svg class="sym-l" viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[a]}</svg>`;
  const PUNKTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';
  const teamName = i => esc(stand.teams[i].name), tf = i => `--t:${TEAMS[i][1]};--ts:${TEAMS[i][2]};--tl:${TEAMS[i][3]}`;
  const marke = i => `<i class="marke" style="${tf(i)}"></i>`;

  // Das Spielfeld ist das Jahr als Spirale. Am Monatsanfang steht der Monat im Feld.
  // Dunkle Felder zeigen nur ihr Symbol in Farbe, erreichbare Felder leuchten.
  const misch = (farbe, teil, grund = [22, 24, 34]) => "rgb(" + [1, 3, 5].map((s, i) => Math.round(parseInt(farbe.slice(s, s + 2), 16) * teil + grund[i] * (1 - teil))).join(" ") + ")";
  function brettSvg(arten, pos, mach = [], hell = false) {
    const n = arten.length - 1, runden = n / 12, breit = (196 - 42) / (runden + 11 / 12 + 0.04), hoch = breit * 0.82;
    const aussen = i => 197 - i / 12 * breit, ort = (r, i) => { const w = i / 12 * 2 * Math.PI; return [200 + r * Math.sin(w), 200 - r * Math.cos(w)]; };
    const f1 = v => v.toFixed(1), punkt = (r, i) => ort(r, i).map(f1).join(" "), linie = (von, bis, tiefe, d = 8) => { const p = []; for (let k = 0; k <= d; k++) { const j = von + (bis - von) * k / d; p.push(punkt(aussen(j) - tiefe, j)); } return p; };
    const mitte = i => (i >= n ? [200, 200] : ort(aussen(i) - hoch / 2, i));
    // 3 Einheiten Rand je Seite, der runde Strich darum füllt ihn wieder auf
    const winkel = r => 3.9 / r * 12 / (2 * Math.PI);
    const flaeche = i => { const a = winkel(aussen(i)), u = winkel(aussen(i) - hoch); return "M" + linie(i - 0.5 + a, i + 0.5 - a, 3).join("L") + "L" + linie(i + 0.5 - u, i - 0.5 + u, hoch - 3).join("L") + "Z"; };
    const kante = i => { const a = winkel(aussen(i)); return "M" + linie(i - 0.5 + a, i + 0.5 - a, 0.9).join("L"); };
    let aus = "";
    for (let i = 0; i < n; i++) {
      const c = FARBE[arten[i]], an = hell || mach.includes(i), [x, y] = mitte(i), g = Math.min(hoch * 0.7, (aussen(i) - hoch / 2) * 0.4), neu = R.monatsAnfang(i, n), dy = neu ? hoch * 0.19 : 0, gr = neu ? g * 0.8 : g, ton = misch(c, hell ? 0.94 : an ? 1 : 0.23), schrift = an ? "#0c0d13" : c;
      if (an && !hell) aus += `<path class="an" d="${flaeche(i)}" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width="15" stroke-linejoin="round"/>`;
      aus += `<path d="${flaeche(i)}" fill="${ton}" stroke="${ton}" stroke-width="6" stroke-linejoin="round"/><path d="${kante(i)}" fill="none" stroke="#fff" stroke-opacity="${an ? 0.6 : 0.14}" stroke-width="1.1" stroke-linecap="round"/><g class="sym" style="color:${schrift}" transform="translate(${f1(x - gr / 2)} ${f1(y - gr / 2 + dy)}) scale(${(gr / 24).toFixed(3)})">${SYMBOL[arten[i]]}</g>`;
      if (neu) aus += `<text class="std" fill="${schrift}" x="${f1(x)}" y="${f1(y - hoch * 0.17)}">${R.MONATE[R.monat(i, n)].slice(0, 3)}</text>`;
    }
    // Lichtspur: so weit ist jedes Team schon
    const spur = pos.map((p, t) => `<path class="band" data-b="${t}" pathLength="${n}" stroke="${TEAMS[t][1]}" stroke-width="${f1(Math.max(2, breit * 0.07))}" stroke-dasharray="${p} ${n * 2}" ${p ? "" : 'visibility="hidden"'} d="M${linie(0, n - 0.6, breit * (0.89 + (t - (pos.length - 1) / 2) * 0.075), n * 6).join("L")}"/>`).join("");
    const striche = Array.from({ length: 60 }, (_, i) => { const g = i % 5 === 0; return `<path d="M${punkt(g ? 205 : 207, i / 5)}L${punkt(211, i / 5)}" stroke="#fff" stroke-opacity="${g ? 0.5 : 0.18}" stroke-width="${g ? 1.8 : 1}" stroke-linecap="round"/>`; }).join("");
    const zielAn = mach.some(i => i >= n);
    aus += `${zielAn ? '<circle class="an" cx="200" cy="200" r="46" fill="none" stroke="#ff7650" stroke-opacity=".6" stroke-width="10"/>' : ""}<circle cx="200" cy="200" r="38" fill="#11131b" stroke="url(#fve-ziel)" stroke-width="${zielAn ? 6 : 4}"/><text class="zahl" x="200" y="205">${R.JAHR}</text><text class="uhr" x="200" y="219">Ziel</text>`;
    const steine = pos.map((p, t) => `<g class="stein" data-t="${t}">${stand && t === stand.dran && stand.phase === "brett" ? `<circle class="welle" r="12" fill="none" stroke="${TEAMS[t][1]}" stroke-width="3"/>` : ""}<g class="kern"><ellipse cy="5" rx="12" ry="11" fill="#000" opacity=".45"/><circle r="11.500" fill="url(#fve-t${t})" stroke="#fff" stroke-width="2.600"/><text y="4.600" fill="${TEAMS[t][2]}">${t + 1}</text></g></g>`).join("");
    const defs = `<defs><linearGradient id="fve-ziel" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffd36b"/><stop offset=".5" stop-color="#ff7650"/><stop offset="1" stop-color="#ff62ba"/></linearGradient>${TEAMS.map((t, i) => `<radialGradient id="fve-t${i}" cx=".33" cy=".26" r=".8"><stop stop-color="${t[3]}"/><stop offset=".65" stop-color="${t[1]}"/></radialGradient>`).join("")}</defs>`;
    return { html: `<svg class="brett" viewBox="-12 -12 424 424" role="img" aria-label="Spielfeld: das Jahr ${R.JAHR}. ${pos.map((p, t) => (stand ? teamName(t) : TEAMS[t][0]) + (p >= n ? " steht am Ziel" : " steht auf dem " + R.datum(p, n))).join(", ")}.">${defs}${striche}${aus}${spur}${steine}</svg>`, mitte };
  }
  function steineSetzen(svg, mitte, pos, hopp) {
    pos.forEach((p, t) => {
      const dort = pos.map((q, i) => i).filter(i => pos[i] === p), k = dort.indexOf(t), v = (k - (dort.length - 1) / 2) * 18, [x, y] = mitte(p), ziel = x === 200 && y === 200;
      const g = svg.querySelector(`[data-t="${t}"]`); g.style.transform = `translate(${x + v}px, ${y + (ziel ? 38 : dort.length > 1 ? 5 : 0)}px)`;
      const b = svg.querySelector(`[data-b="${t}"]`); b.setAttribute("stroke-dasharray", `${p} 999`); b.setAttribute("visibility", p ? "visible" : "hidden");
      if (hopp && hopp[t]) g.querySelector(".kern").animate?.([{ transform: "none" }, { transform: "translateY(-13px) scale(1.25)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    });
  }

  // ---------- Bausteine ----------
  let uhr = 0, uhrAlt = 0, halten = 0, nachspiel = 0;
  let zuletzt = "";
  // farbe setzt den Lichtschein. Neue Ansichten gleiten herein, ein Neuzeichnen derselben Ansicht nicht.
  function zeige(html, fokus, farbe = "", ansicht = "") {
    const s = ansicht || (stand ? [stand.phase, stand.zuege, stand.aufgabe && [stand.aufgabe.id, stand.aufgabe.offen, stand.aufgabe.stelle, stand.aufgabe.laeuft], stand.challenges.length].join() : "start") + farbe;
    document.body.dataset.f = farbe; buehne.className = s === zuletzt ? "" : "neu"; zuletzt = s; buehne.offsetWidth;
    clearInterval(uhr); clearTimeout(halten); clearTimeout(nachspiel); buehne.innerHTML = html; scrollTo(0, 0);
    klick("menue-auf", menueAuf); (fokus ? document.getElementById(fokus) : buehne)?.focus({ preventScroll: true });
  }
  const klick = (id, fn) => { const k = document.getElementById(id); if (k) k.onclick = ev => { wecken(); fn(ev); }; };
  const jeder = (wahl, fn, wo = buehne) => wo.querySelectorAll(wahl).forEach(k => { k.onclick = ev => { wecken(); fn(k, ev); }; });
  const MENUE = `<button class="rund" id="menue-auf" aria-label="Spielmenü">${PUNKTE}</button>`;
  const kopf = (chip, links = `${marke(stand.dran)}<span>${teamName(stand.dran)}</span>`) => `<div class="kopf"><div class="wer">${links}</div>${chip ? `<span class="chip">${chip}</span>` : ""}${MENUE}</div>`;
  // Auf dem Spielfeld steht oben, welches Team bei welchem Datum ist
  const standKopf = () => `<div class="kopf"><div class="stand${stand.teams.length > 2 ? " viele" : ""}">${stand.teams.map((t, i) => `<div class="${i === stand.dran ? "dran" : ""}" ${i === stand.dran ? 'aria-current="true"' : ""}>${marke(i)}<span><i>${esc(t.name)}</i><b>${R.datum(stand.pos[i], stand.laenge, stand.teams.length > 2 ? "zahl" : "knapp")}</b></span></div>`).join("")}</div>${MENUE}</div>`;
  const kachel = (a, stil = "") => `<span class="kachel" style="${stil || `--k:var(--${a})`}">${symbol(a)}</span>`;
  const gesicht = (name, t) => `<div class="gesicht" style="${tf(t)}" aria-hidden="true">${esc([...name.trim()][0].toUpperCase())}${/^Person \d$/.test(name) ? name.slice(-1) : ""}</div>`;
  const schritteListe = l => `<ol class="so">${l.map(z => `<li><span>${esc(z)}</span></li>`).join("")}</ol>`;
  const feldAnleitung = a => `${schritteListe(A.FELDER[a].so)}<p class="sieg-t"><b>${a === "datum" || a === "alle" ? "Wer zieht?" : "Geschafft?"}</b> ${esc(A.FELDER[a].geschafft)}</p>`;
  const artFarbe = a => `--k:var(--${a})`;

  // ---------- Blatt: Anleitungen und Menü ----------
  let nachBlatt = null;
  function blattAuf(html, danach) {
    blatt.innerHTML = `<div class="blatt">${html}</div>`; nachBlatt = danach || null; if (!blatt.open) blatt.showModal(); blatt.scrollTop = 0;
    jeder("[data-zu]", () => blattZu(true), blatt);
  }
  function blattZu(ja) { const f = ja && nachBlatt; nachBlatt = null; blatt.close(); if (f) f(); }
  blatt.addEventListener("click", ev => { if (ev.target === blatt) blattZu(false); });
  blatt.addEventListener("close", () => { nachBlatt = null; uhrAlt = performance.now(); });
  const feldHilfe = (a, danach) => blattAuf(`<h2 id="blatt-titel" style="${artFarbe(a)}">${kachel(a)}${esc(A.FELDER[a].name)}</h2><p>${esc(A.FELDER[a].kurz)}</p><div style="${artFarbe(a)};display:grid;gap:14px">${feldAnleitung(a)}</div><button class="haupt" data-zu>${danach ? "Verstanden, los geht’s" : "Verstanden"}</button>`, danach);
  function anleitung() {
    const klapp = (titel, inhalt, stil = "", sym = "") => `<details style="${stil}"><summary>${sym}${esc(titel)}</summary><div>${inhalt}</div></details>`;
    blattAuf(`<h2 id="blatt-titel">So geht’s</h2>
      ${A.ABLAUF.map(([t, z]) => `<h3>${esc(t)}</h3>${schritteListe(z)}`).join("")}
      <h3>Die Felder</h3>${Object.keys(A.FELDER).map(a => klapp(A.FELDER[a].name, `<p>${esc(A.FELDER[a].kurz)}</p>${feldAnleitung(a)}`, artFarbe(a), kachel(a))).join("")}
      <h3>Joker</h3><p>Jedes Team hat jeden Joker einmal pro Spiel.</p>${Object.values(A.JOKER).map(j => klapp(j.name, `<p>${esc(j.kurz)}</p><p><b>Wann?</b> ${esc(j.wann)}</p>`)).join("")}
      <h3>Challenges</h3>${schritteListe(A.CHALLENGE_TEXT)}${A.CHALLENGES.map(c => klapp(c.name, challengeText(c))).join("")}
      <h3>Das Ziel</h3>${schritteListe(A.ZIEL_TEXT)}${A.ZIEL.map(z => klapp(z.name, schritteListe(z.so))).join("")}
      <button class="haupt" data-zu>Alles klar</button>`);
  }
  const challengeText = c => `<dl class="braucht"><div><dt>Wer spielt</dt><dd>${esc(c.wer)}</dd></div><div><dt>Ihr braucht</dt><dd>${esc(c.braucht)}</dd></div></dl>${schritteListe(c.so)}<p class="sieg-t"><b>Gewonnen hat:</b> ${esc(c.sieg)}</p>`;
  function menueAuf() {
    blattAuf(`<h2 id="blatt-titel">Pause</h2><button class="neben" id="m-hilfe">So geht’s</button><button class="neben" id="m-brett">Spielfeld ansehen</button><button class="neben" id="m-ton" aria-pressed="${ton}">${ton ? "Ton ausschalten" : "Ton einschalten"}</button>${voll.moeglich() ? `<button class="neben" id="m-voll">${voll.text()}</button>` : ""}<button class="neben" id="m-ende">Spiel verlassen</button><button class="haupt" data-zu>Weiterspielen</button>`);
    klick("m-hilfe", anleitung); klick("m-voll", voll.um);
    klick("m-ton", () => { ton = !ton; lager.leg("ton", ton); menueAuf(); });
    klick("m-ende", () => { blatt.close(); startbild(); });
    klick("m-brett", () => {
      const b = brettSvg(stand.felder, stand.pos);
      blattAuf(`<h2 id="blatt-titel">So steht es</h2>${b.html}<ul class="liste">${stand.teams.map((t, i) => `<li>${marke(i)}<span>${esc(t.name)}</span><span>${R.datum(stand.pos[i], stand.laenge)}</span><i class="weg-b" style="${tf(i)};width:${stand.pos[i] / stand.laenge * 100}%"></i></li>`).join("")}</ul><button class="haupt" data-zu>Zurück zum Spiel</button>`);
      steineSetzen(blatt.querySelector(".brett"), b.mitte, stand.pos);
    });
  }

  // ---------- Start und Einrichten ----------
  const zierfelder = R.brett(36, (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11));
  function startbild() {
    const alt = gespeichert(); stand = null; const b = brettSvg(zierfelder, [17, 21], [], true);
    zeige(`<main class="bild start"><div class="kopf"><a href="../index.html">← Zurück</a>${voll.knopf()}</div><h1>Quer<br>durch ${R.JAHR}</h1><p class="unter"><span>Erklären, zeichnen, vorspielen, raten. Wer ist zuerst durch das Jahr?</span></p>
      <div class="buehnenbild" aria-hidden="true">${b.html}</div>
      <div class="unten">${alt && alt.phase !== "ende" ? '<button class="haupt" id="weiter">Weiterspielen</button><button class="neben" id="neu">Neues Spiel</button>' : '<button class="haupt" id="neu">Neues Spiel</button>'}<button class="neben" id="hilfe">So geht’s</button></div></main>`);
    steineSetzen(buehne.querySelector(".brett"), b.mitte, [17, 21]);
    klick("voll", voll.um); klick("weiter", () => { voll.wieder(); vorher = lager.frisch("vorher"); setzen(alt); }); klick("neu", einrichten); klick("hilfe", anleitung);
  }
  function einrichten() {
    const da = R.passende(A.CHALLENGES, e.material).length;
    const oben = scrollY;
    zeige(`<main class="bild"><div class="kopf"><button class="link" id="zurueck">← Zurück</button>${voll.knopf()}</div><h1 style="font-size:42px">Neues Spiel</h1>
      <section class="karte"><h2>Wer spielt mit?</h2>${e.teams.map((t, i) => `<div class="teamfeld" style="${tf(i)}">${marke(i)}<input id="team-${i}" aria-label="Name von Team ${i + 1}" maxlength="18" placeholder="${TEAMS[i][0]}" value="${esc(t.name)}">
        <div class="leute">${t.leute.map((p, j) => `<input id="p-${i}-${j}" aria-label="Team ${i + 1}, Person ${j + 1}" maxlength="14" placeholder="Person ${j + 1}" value="${esc(p)}">`).join("")}</div>
        <div class="zeile">${t.leute.length < R.MAX_LEUTE ? `<button class="klein" data-pp="${i}">+ Person</button>` : ""}${t.leute.length > R.MIN_LEUTE ? `<button class="klein" data-pm="${i}">− Person</button>` : ""}</div></div>`).join("")}
        <div class="zeile">${e.teams.length < R.MAX_TEAMS ? '<button class="klein" id="tp">+ Team</button>' : ""}${e.teams.length > R.MIN_TEAMS ? '<button class="klein" id="tm">− Team</button>' : ""}</div></section>
      <section class="karte"><h2>Wie lange?</h2><div class="wahl" id="laenge">${Object.entries(LAENGEN).map(([k, [n, t]]) => `<button data-w="${k}" aria-pressed="${e.laenge === k}">${n}<small>${t}</small></button>`).join("")}</div>
        <h2>Zeit je Aufgabe</h2><div class="wahl" id="zeit">${R.ZEITEN.map(z => `<button data-w="${z}" aria-pressed="${e.zeit === z}">${z} Sekunden</button>`).join("")}</div></section>
      <section class="karte"><h2>Was habt ihr da?</h2><p>Papier und zwei Stifte braucht ihr auf jeden Fall. Der Rest ist für die Challenges zwischendurch, es kommen nur passende.</p>
        <div class="wahl" id="material">${Object.entries(A.MATERIAL).map(([k, n]) => `<button data-w="${k}" aria-pressed="${e.material.includes(k)}">${n}</button>`).join("")}</div><p><b>${da} Challenges</b> passen dazu.</p></section>
      <div class="unten"><button class="haupt" id="los">Los geht’s</button></div></main>`, "", "", "einrichten");
    scrollTo(0, oben);
    const lesen = () => { e.teams.forEach((t, i) => { t.name = document.getElementById("team-" + i).value; t.leute = t.leute.map((_, j) => document.getElementById(`p-${i}-${j}`).value); }); lager.mitZeit("einst", e); };
    buehne.querySelectorAll("input").forEach(i => { i.oninput = lesen; });
    const um = fn => () => { lesen(); fn(); lager.mitZeit("einst", e); einrichten(); };
    klick("voll", voll.um); klick("zurueck", () => { lesen(); startbild(); });
    klick("tp", um(() => e.teams.push({ name: "", leute: ["", ""] }))); klick("tm", um(() => e.teams.pop()));
    jeder("[data-pp]", k => um(() => e.teams[+k.dataset.pp].leute.push(""))()); jeder("[data-pm]", k => um(() => e.teams[+k.dataset.pm].leute.pop())());
    jeder("#laenge button", k => um(() => { e.laenge = k.dataset.w; })()); jeder("#zeit button", k => um(() => { e.zeit = +k.dataset.w; })());
    jeder("#material button", k => um(() => { const m = k.dataset.w; e.material = e.material.includes(m) ? e.material.filter(x => x !== m) : [...e.material, m]; })());
    klick("los", () => {
      lesen(); voll.wieder(); vorher = null; lager.leg("vorher", null);
      const teams = e.teams.map((t, i) => ({ name: t.name.trim() || TEAMS[i][0], leute: t.leute.map((p, j) => p.trim() || "Person " + (j + 1)) }));
      setzen(Object.assign(R.neuesSpiel({ teams, laenge: e.laenge, zeit: e.zeit, material: e.material }, zufall), { erklaert: [] }));
    });
  }

  // ---------- Spielstand ----------
  const sichern = () => { if (stand) lager.mitZeit("spiel", stand); };
  const BILDER = { brett: brettBild, geheim: geheimBild, begriff: begriffBild, lauf: laufBild, wissen: wissenBild, datum: datumBild, aufloesen: aufloesenBild, geloest: geloestBild, zug: zugBild, challenge: challengeBild, ziel: zielBild, ende: endeBild };
  function setzen(neu) {
    if (stand && neu !== stand && ["zug", "ende"].includes(neu.phase) && ["lauf", "wissen", "challenge", "ziel"].includes(stand.phase)) { vorher = stand; lager.mitZeit("vorher", vorher); }
    stand = neu; sichern(); wachHalten(); BILDER[stand.phase]();
  }
  // Vertippt: zurück zur Entscheidung, ohne dass die Zeit neu läuft
  function zurueck() {
    if (!vorher) return; const a = vorher.aufgabe; stand = null;
    const s = a && a.laeuft ? Object.assign({}, vorher, { aufgabe: Object.assign({}, a, { rest: 0 }) }) : vorher; vorher = null; lager.leg("vorher", null); setzen(s);
  }
  // Zählt die Zeit der laufenden Aufgabe herunter, das offene Blatt hält sie an
  function uhrLaeuft(beiEnde) {
    clearInterval(uhr); uhrAlt = performance.now(); let gesichert = 0; uhrZeigen();
    if (stand.aufgabe.rest <= 0) return;
    uhr = setInterval(() => {
      const jetzt = performance.now(), dt = jetzt - uhrAlt; uhrAlt = jetzt; if (blatt.open) return;
      const alt = Math.ceil(stand.aufgabe.rest / 1000); stand = R.vergehen(stand, dt); if (jetzt - gesichert > 500) { gesichert = jetzt; sichern(); }
      const s = Math.ceil(stand.aufgabe.rest / 1000); if (s !== alt) { uhrZeigen(); if (s > 0 && s <= 10) klaenge.tick(s); if (s === 10) ansage.textContent = "Noch 10 Sekunden"; }
      const b = document.getElementById("balken"); if (b) b.style.strokeDashoffset = 1 - Math.min(1, stand.aufgabe.rest / ganz());
      if (stand.aufgabe.rest <= 0) { clearInterval(uhr); sichern(); klaenge.aus(); navigator.vibrate?.([120, 60, 120]); ansage.textContent = "Die Zeit ist um"; beiEnde(); }
    }, 100);
  }
  const ganz = () => { const a = stand.aufgabe; return (a.art === "wissen" ? R.WISSEN_ZEIT : a.ziel ? A.ZIEL.find(z => z.id === a.ziel).zeit || 60 : stand.zeit) * 1000; };
  function uhrZeigen() { const z = document.getElementById("zahl"); if (!z) return; const s = Math.ceil(stand.aufgabe.rest / 1000); z.textContent = s; buehne.firstElementChild.classList.toggle("knapp", s <= 10); }
  const zeitHtml = eng => (stand.aufgabe.rest <= 0 ? '<p class="um">Zeit um!</p>' : `<div class="zeit${eng ? " eng" : ""}" role="timer"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle id="balken" cx="60" cy="60" r="54" pathLength="1" style="stroke-dashoffset:${1 - Math.min(1, stand.aufgabe.rest / ganz())}"/></svg><p class="gross" id="zahl"></p></div>`);

  // ---------- Spielfeld ----------
  const bisChallenge = () => R.CHALLENGE_ALLE - (stand.runde - 1) % R.CHALLENGE_ALLE;
  const jokerKnopf = (k, id) => (stand.joker[stand.dran][k] ? `<div class="joker"><button id="${id}">${symbol("joker")}Joker: ${A.JOKER[k].name}</button></div>` : "");
  const ecken = () => { const n = bisChallenge(); return `<div class="ecke l">Runde<b>${stand.runde}</b></div><div class="ecke r">Challenge<b>${n === 1 ? "gleich" : "in " + n + " Runden"}</b><span class="pips" aria-hidden="true">${Array.from({ length: R.CHALLENGE_ALLE }, (_, i) => i + 1).map(k => `<i class="${k <= R.CHALLENGE_ALLE + 1 - n ? "an" : ""}"></i>`).join("")}</span></div>`; };
  function brettBild() {
    if (R.amZiel(stand)) return zielWahlBild();
    const p = stand.pos[stand.dran], art = stand.umArt || R.feldart(stand), F = A.FELDER[art], duell = art === "datum";
    const b = brettSvg(stand.felder, stand.pos, duell ? [p + 3] : R.STUFEN.map(s => p + R.SCHRITTE[s]).map(z => Math.min(z, stand.laenge)));
    const wer = art === "wissen" ? `${teamName(stand.dran)} berät sich gemeinsam.` : duell ? "Alle Teams tippen." : art === "alle" ? `<b>${esc(R.vormacher(stand))}</b> macht es vor, alle raten.` : `<b>${esc(R.vormacher(stand))}</b> ${{ erklaeren: "erklärt", zeichnen: "zeichnet", pantomime: "spielt vor" }[art]}, ${R.ratende(stand).length > 2 ? "die anderen raten" : esc(und(R.ratende(stand))) + (R.ratende(stand).length > 1 ? " raten" : " rät")}.`;
    zeige(`<main class="bild tafel">${standKopf()}<div class="feld-r">${ecken()}${b.html}</div>
      <section class="zug"><div class="oben">${kachel(art)}<h2>${F.name}</h2><button class="hilfe" id="hilfe">So geht’s</button></div><p>${esc(F.kurz)}</p><p>${wer}</p></section>
      <div class="unten">${duell ? `<button class="haupt" id="los">Los, es geht um ${felder(R.DATUM_SCHRITTE)}</button>` : `<div class="stufen">${R.STUFEN.map((s, i) => `<button data-s="${s}" aria-label="${STUFE[s]}, ${felder(R.SCHRITTE[s])}"><b>+${R.SCHRITTE[s]}</b>${STUFE[s]}<small>${[0, 1, 2].map(k => `<i class="${k <= i ? "an" : ""}"></i>`).join("")}</small></button>`).join("")}</div>`}
      ${stand.umArt ? "" : jokerKnopf("feld", "joker")}</div></main>`, "", art);
    steineSetzen(buehne.querySelector(".brett"), b.mitte, stand.pos);
    klick("hilfe", () => feldHilfe(art)); klick("los", () => los(art, null)); jeder("[data-s]", k => los(art, k.dataset.s));
    klick("joker", () => {
      blattAuf(`<h2 id="blatt-titel">Andere Aufgabe</h2><p>Was möchtet ihr stattdessen? Der Joker ist danach weg.</p>${[...R.VORMACHEN, "wissen"].filter(a => a !== art).map(a => `<button class="artknopf" style="${artFarbe(a)}" data-a="${a}">${kachel(a)}<span>${A.FELDER[a].name}</span></button>`).join("")}<button class="haupt" data-zu>Doch nicht</button>`);
      jeder("[data-a]", k => { const a = k.dataset.a; blatt.close(); setzen(Object.assign(R.jokerNutzen(stand, "feld"), { umArt: a })); }, blatt);
    });
  }
  // Beim ersten Mal in einem Spiel wird jede Aufgabe von selbst erklärt
  function los(art, stufe) {
    if (!stand.erklaert.includes(art)) return feldHilfe(art, () => { stand = Object.assign({}, stand, { erklaert: [...stand.erklaert, art] }); los(art, stufe); });
    const form = art === "alle" ? eins(R.VORMACHEN) : art, x = zieh(form, stufe), n = R.beginnen(stand, stufe, x.id, art, form);
    n.umArt = null; if (form === "wissen") n.aufgabe.auswahl = auswahl(x); klaenge.los(); setzen(n);
  }
  const auswahl = x => (x.falsch.length ? R.mische([x.antwort, ...x.falsch], zufall) : null);

  // ---------- Erklären, Zeichnen, Pantomime, Alle raten ----------
  const aufKopf = () => { const a = stand.aufgabe, k = a.art === "alle" ? "alle" : a.form; return kopf(`${symbol(k)}${A.FELDER[k].name} <b>+${R.SCHRITTE[a.stufe]}</b>`); };
  const lichtArt = () => (stand.aufgabe.art === "ziel" ? "ziel" : stand.aufgabe.art);
  const auf = inhalt => `<main class="bild auf">${inhalt}</main>`, zeigeAuf = (inhalt, fokus) => zeige(auf(inhalt), fokus, lichtArt());
  const TUT = { erklaeren: "erklärt", zeichnen: "zeichnet", pantomime: "spielt vor" };
  function geheimBild() {
    const a = stand.aufgabe, v = R.vormacher(stand), gegner = stand.teams.filter((_, i) => i !== stand.dran).map(t => t.name);
    zeigeAuf(`${aufKopf()}<div class="mitte">${gesicht(v, stand.dran)}<p>Handy an</p><p class="gross">${esc(v)}</p><p><b>${esc(v)} ${TUT[a.form]}</b>${a.art === "alle" ? ", alle Teams raten mit." : "."}</p>
      <p>${a.form === "erklaeren" && a.art !== "alle" ? `Jemand von ${esc(gegner.join(" oder "))} schaut mit aufs Handy und achtet auf die verbotenen Wörter.` : a.form === "erklaeren" ? "Die verbotenen Wörter stehen auf dem Handy." : "Nur diese Person darf den Begriff sehen."}</p></div>
      <div class="unten"><button class="haupt" id="zeig">Begriff zeigen</button><button class="link" id="hilfe">So geht’s: ${A.FELDER[a.form].name}</button></div>`);
    klick("zeig", () => setzen(R.aufdecken(stand))); klick("hilfe", () => feldHilfe(a.form));
  }
  const zettel = (x, form, art = { erklaeren: "Erkläre das", zeichnen: "Zeichne das", pantomime: "Spiele das vor" }[form]) => `<div class="zettel"><p class="art">${form ? symbol(form) : ""}${art}</p><p class="gross" lang="de">${esc(x.wort || x.antwort)}</p>${form === "erklaeren" && x.verboten ? `<p class="unsichtbar">Diese Wörter sind verboten:</p><ul class="verboten">${x.verboten.map(v => `<li><span lang="de">${esc(v)}</span></li>`).join("")}</ul>` : ""}</div>`;
  const gesucht = x => zettel(x, "", "Gesucht war"), antwortKarte = x => zettel(x, "", "Die Antwort");
  function begriffBild() {
    const a = stand.aufgabe, x = eintragMit.get(a.id);
    zeigeAuf(`${aufKopf()}<div class="mitte">${zettel(x, a.form)}</div><div class="unten">${a.getauscht ? "" : jokerKnopf("tausch", "joker")}<button class="haupt" id="start">Zeit starten</button></div>`);
    klick("start", () => { klaenge.los(); setzen(R.starten(stand)); });
    klick("joker", () => setzen(R.tauschen(stand, zieh(a.form, a.stufe, [a.id]).id)));
  }
  const KURZ = '<button class="neben" id="kurz">Begriff noch einmal zeigen</button>', MERK = { zeichnen: "Ohne Buchstaben, ohne Zahlen, ohne zu reden.", pantomime: "Ohne einen Ton und ohne auf Dinge im Raum zu zeigen." };
  // Zeigt den Begriff kurz groß und versteckt ihn wieder
  const verdeckt = (x, form) => { const z = document.getElementById("zettel"); z.innerHTML = `${KURZ}<p class="merk">${MERK[form]}</p>`; klick("kurz", () => { z.innerHTML = zettel(x, form); clearTimeout(halten); halten = setTimeout(() => verdeckt(x, form), 2500); }); };
  function laufBild() {
    const a = stand.aufgabe, x = eintragMit.get(a.id), um = a.rest <= 0, offen = a.form === "erklaeren" || um;
    zeigeAuf(`${aufKopf()}${zeitHtml(a.form === "erklaeren")}<div id="zettel">${um ? gesucht(x) : offen ? zettel(x, a.form) : ""}</div>
      <div class="unten">${um ? "" : jokerKnopf("zeit", "joker")}${a.art === "alle" ? `<p class="wer-g">Wer hat es zuerst gesagt?</p><div class="sieger">${stand.teams.map((t, i) => `<button data-t="${i}" style="${tf(i)}">${esc(t.name)}</button>`).join("")}<button class="breit" data-t="-">Niemand</button></div>` : '<button class="haupt gut" data-t="ja">Geschafft</button><button class="neben" data-t="-">Nicht geschafft</button>'}</div>`);
    uhrLaeuft(laufBild);
    if (!offen) verdeckt(x, a.form);
    klick("joker", () => { klaenge.gut(); setzen(R.mehrZeit(stand)); });
    jeder("[data-t]", k => { const t = k.dataset.t; setzen(R.werten(stand, t === "-" ? null : t === "ja" ? stand.dran : +t)); });
  }

  // ---------- Wissen ----------
  const wahlHtml = (a, x) => (!a.auswahl ? "" : a.offen ? `<div class="antworten">${a.auswahl.map(w => `<div class="${w === x.antwort ? "ja" : w === a.wahl ? "nein" : ""}">${esc(w)}</div>`).join("")}</div>` : `<div class="antworten">${a.auswahl.map((w, i) => `<button data-w="${i}">${esc(w)}</button>`).join("")}</div>`);
  function wissenBild() {
    const a = stand.aufgabe, x = eintragMit.get(a.id), leicht = !!a.auswahl, richtig = a.wahl === x.antwort, andere = stand.teams[(stand.dran + 1) % stand.teams.length].name;
    const frage = `<p class="frage">${esc(x.frage)}</p>`, loes = leicht ? "" : antwortKarte(x);
    zeigeAuf(a.offen ? `${aufKopf()}<div class="mitte">${frage}<div style="width:100%">${leicht ? wahlHtml(a, x) : loes}</div>${leicht ? `<p class="gross ${richtig ? "richtig" : "falsch"}" style="font-size:38px">${richtig ? "Richtig!" : a.wahl === null ? "Keine Antwort" : "Leider falsch"}</p>` : ""}</div>
        <div class="unten">${leicht ? '<button class="haupt" id="fertig">Weiter</button>' : '<button class="haupt gut" id="ja">Richtig</button><button class="neben" id="nein">Falsch</button>'}</div>`
      : `${aufKopf()}${a.laeuft ? zeitHtml(leicht) : `<p class="hinweis"><b>${esc(andere)}</b> nimmt das Handy und liest vor. ${teamName(stand.dran)} antwortet.</p>`}<div class="mitte">${frage}<div style="width:100%">${wahlHtml(a, x)}</div></div>
        <div class="unten">${a.laeuft ? (a.rest > 0 ? jokerKnopf("zeit", "mehr") : "") : a.getauscht ? "" : jokerKnopf("tausch", "joker").replace("Neuer Begriff", "Neue Frage")}${a.laeuft ? (leicht ? (a.rest <= 0 ? '<button class="neben" id="zeig">Keine Antwort</button>' : '<p class="hinweis">Tippt die Antwort an, auf die sich das Team festlegt.</p>') : '<button class="haupt" id="zeig">Antwort zeigen</button>') : '<button class="haupt" id="start">Zeit starten</button>'}</div>`);
    if (a.laeuft && !a.offen) uhrLaeuft(wissenBild);
    klick("start", () => { klaenge.los(); setzen(R.starten(stand)); });
    klick("joker", () => { const n = zieh("wissen", a.stufe, [a.id]); stand = R.tauschen(stand, n.id); stand.aufgabe.auswahl = auswahl(n); setzen(stand); });
    klick("mehr", () => { klaenge.gut(); setzen(R.mehrZeit(stand)); }); klick("zeig", () => setzen(R.antworten(stand)));
    jeder("[data-w]", k => { if (!stand.aufgabe.laeuft) stand = R.starten(stand); const w = a.auswahl[+k.dataset.w]; (w === x.antwort ? klaenge.gut : klaenge.schade)(); setzen(R.antworten(stand, w)); });
    klick("fertig", () => setzen(R.werten(stand, richtig ? stand.dran : null)));
    klick("ja", () => setzen(R.werten(stand, stand.dran))); klick("nein", () => setzen(R.werten(stand, null)));
  }

  // ---------- Wann war das? ----------
  const strahlHtml = () => `<div class="strahl" id="strahl" role="slider" tabindex="0" aria-label="Datum" aria-valuemin="1" aria-valuemax="365"><div class="monate">${W.MONATE.map((m, i) => `<i style="flex:${W.MONATSLAENGE[i]}">${m[0]}</i>`).join("")}</div><div class="zeiger" id="zeiger" hidden></div></div>
    <div class="schritte">${[[-7, "− 7", "Tage"], [-1, "−", "1 Tag"], [1, "+", "1 Tag"], [7, "+ 7", "Tage"]].map(([n, a, b]) => `<button data-n="${n}" aria-label="${Math.abs(n) === 1 ? "Einen Tag" : "Eine Woche"} ${n < 0 ? "früher" : "später"}"><b>${a}</b>${b}</button>`).join("")}</div>`;
  function strahlAn(fertigText, fertig) {
    let tag = null; const strahl = document.getElementById("strahl"), z = document.getElementById("zeiger"), ein = document.getElementById("ein"), d = document.getElementById("datum");
    const setz = t => {
      tag = t; d.textContent = W.datumText(t); z.hidden = false; z.style.left = (t - 0.5) / 365 * 100 + "%"; ein.disabled = false; ein.textContent = fertigText;
      strahl.querySelectorAll("i").forEach((m, i) => m.classList.toggle("an", i === W.monatVon(t))); strahl.setAttribute("aria-valuenow", t); strahl.setAttribute("aria-valuetext", W.datumText(t));
    };
    const bewegen = n => setz(tag === null ? 183 : Math.min(365, Math.max(1, tag + n)));
    const ausZeiger = ev => { const r = strahl.getBoundingClientRect(); setz(Math.min(365, Math.max(1, Math.floor((ev.clientX - r.left) / r.width * 365) + 1))); };
    strahl.onpointerdown = ev => { wecken(); strahl.setPointerCapture(ev.pointerId); ausZeiger(ev); };
    strahl.onpointermove = ev => { if (strahl.hasPointerCapture(ev.pointerId)) ausZeiger(ev); };
    strahl.onkeydown = ev => { const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[ev.key]; if (n) { ev.preventDefault(); bewegen(n); } };
    const s = buehne.querySelector(".schritte");
    s.onpointerdown = ev => { const k = ev.target.closest("button"); if (!k) return; wecken(); let pause = 420; clearTimeout(halten); const lauf = () => { bewegen(+k.dataset.n); klaenge.schritt(); halten = setTimeout(lauf, pause); pause = Math.max(55, pause * 0.72); }; lauf(); for (const a of ["pointerup", "pointercancel"]) addEventListener(a, () => clearTimeout(halten), { once: true }); };
    s.onclick = ev => { if (ev.detail === 0) { const k = ev.target.closest("button"); if (k) bewegen(+k.dataset.n); } };
    ein.onclick = () => { if (tag !== null) { wecken(); klaenge.los(); fertig(tag); } };
  }
  const duellKopf = () => kopf(`${symbol("datum")}Wann war das? <b>+${R.DATUM_SCHRITTE}</b>`);
  function datumBild(bereit = false) {
    const a = stand.aufgabe, f = eintragMit.get(a.id), t = R.amTipp(stand), erstes = a.stelle === 0;
    if (!bereit) {
      zeigeAuf(`${duellKopf()}<p class="frage">${esc(f.frage)}</p><p class="kontext">${esc(f.kontext)}</p><div class="mitte"><p>${erstes ? "Lest die Frage laut vor. Dann geht das Handy an" : "Der Tipp ist verdeckt. Weiter an"}</p><p class="gross">${teamName(t)}</p><p>Die anderen schauen weg.</p></div><div class="unten"><button class="haupt" id="weiter">Tipp eingeben</button></div>`);
      return klick("weiter", () => datumBild(true));
    }
    zeigeAuf(`${kopf("", `${marke(t)}<span>${teamName(t)} tippt</span>`)}<p class="frage">${esc(f.frage)}</p><p class="kontext">${esc(f.kontext)}</p>
      <div class="mitte"><p class="gross" id="datum" style="font-size:clamp(30px,9.6vw,48px)">Tippt auf den Zeitstrahl</p></div>${strahlHtml()}<div class="unten"><button class="haupt" id="ein" disabled>Erst ein Datum wählen</button></div>`, "strahl");
    document.getElementById("zeiger").style.setProperty("--t", TEAMS[t][1]);
    strahlAn("Tipp verdecken", tag => setzen(R.tippen(stand, tag)));
  }
  function aufloesenBild() {
    zeigeAuf(`${duellKopf()}<div class="mitte"><p class="gross">Alle Tipps sind drin</p><p>Legt das Handy so hin, dass alle etwas sehen.</p></div><div class="unten"><button class="haupt" id="weiter">Auflösen</button></div>`);
    klick("weiter", () => { klaenge.gut(); setzen(R.datumWerten(stand, eintragMit.get(stand.aufgabe.id).tag)); });
  }
  const loesungHtml = (f, pins) => `<p class="frage">${esc(f.frage)}</p><p class="gross datum-gr" style="font-size:clamp(44px,14vw,72px);color:var(--f)">${W.datumText(f.tag)}</p><p class="kontext">${esc(f.aufloesung)}</p>
    <div class="strahl" style="cursor:default"><div class="monate">${W.MONATE.map((m, i) => `<i style="flex:${W.MONATSLAENGE[i]}" class="${i === W.monatVon(f.tag) ? "an" : ""}">${m[0]}</i>`).join("")}</div><div class="zeiger loes" style="left:${(f.tag - 0.5) / 365 * 100}%"></div>${pins.map(([t, tag]) => `<div class="zeiger" style="${tf(t)};left:${(tag - 0.5) / 365 * 100}%"></div>`).join("")}</div>`;
  function geloestBild() {
    const a = stand.aufgabe, f = eintragMit.get(a.id), reihe = a.reihe.slice().sort((x, y) => a.abstand[x] - a.abstand[y]);
    zeigeAuf(`${duellKopf()}${loesungHtml(f, a.reihe.map(t => [t, a.tipps[t]]))}<ul class="liste">${reihe.map(t => `<li class="${a.gewinner.includes(t) ? "sieg" : ""}">${marke(t)}<span>${teamName(t)}<br><small>${W.datumText(a.tipps[t])}</small></span><span>${a.abstand[t] ? tage(a.abstand[t]) + " daneben" : "Genau richtig!"}</span></li>`).join("")}</ul>
      <div class="unten"><button class="haupt" id="weiter">${a.gewinner.length > 1 ? "Gleich nah, beide ziehen" : teamName(a.gewinner[0]) + " zieht vor"}</button></div>`);
    if (a.gewinner.length > 2) document.getElementById("weiter").textContent = "Gleich nah, alle ziehen";
    klick("weiter", () => setzen(R.datumZiehen(stand)));
  }

  // ---------- Vorziehen ----------
  function zugBild() {
    const { von, nach, grund } = stand.letzte, wer = stand.teams.map((_, i) => i).filter(i => nach[i] > von[i]), b = brettSvg(stand.felder, von);
    const x = stand.aufgabe && stand.aufgabe.id && eintragMit.get(stand.aufgabe.id), titel = grund === "ziel-daneben" ? "Noch nicht geschafft" : !wer.length ? (stand.pos[stand.dran] >= stand.laenge ? "Alle bleiben stehen" : `${teamName(stand.dran)} bleibt stehen`) : wer.length === 1 ? (nach[wer[0]] >= stand.laenge ? `${teamName(wer[0])} erreicht das Ziel!` : `${teamName(wer[0])} zieht ${felder(nach[wer[0]] - von[wer[0]])} vor`) : wer.length === stand.teams.length ? "Alle ziehen vor" : und(wer.map(teamName)) + " ziehen vor";
    const text = grund === "ziel-daneben" ? `${teamName(stand.dran)} versucht es im nächsten Zug noch einmal.` : wer.some(i => nach[i] >= stand.laenge) ? "Im nächsten Zug kommt die Zielaufgabe." : grund === "daneben" && x && x.wort ? `Gesucht war „${esc(x.wort)}“.` : grund === "challenge" && wer.length > 1 ? "Unentschieden, jedes Team darf ein Feld weiter." : wer.length === 1 ? `Weiter geht es am ${R.datum(nach[wer[0]], stand.laenge)}.` : "";
    const unDo = vorher && !(stand.aufgabe && stand.aufgabe.auswahl) && !(stand.aufgabe && stand.aufgabe.art === "datum");
    const plus = wer.length === 1 ? nach[wer[0]] - von[wer[0]] : wer.length ? Math.max(...wer.map(i => nach[i] - von[i])) : 0;
    zeige(`<main class="bild tafel">${standKopf()}<div class="feld-r">${ecken()}${b.html}</div><div class="zugtext" ${wer.length ? `style="${tf(wer[0])}"` : ""}>${plus ? `<p class="plus" aria-hidden="true">+${plus}</p>` : ""}<p class="gross">${titel}</p><p>${text}</p></div><div class="unten"><button class="haupt" id="weiter">Weiter</button>${unDo ? '<button class="link" id="undo">Vertippt? Zurück</button>' : ""}</div></main>`);
    const svg = buehne.querySelector(".brett"); let jetzt = von.slice(); steineSetzen(svg, b.mitte, jetzt);
    if (!wer.length) klaenge.schade();
    else if (ruhig.matches) { steineSetzen(svg, b.mitte, nach); klaenge.gut(); }
    else { let i = 0; const schritt = () => { const vor = jetzt; jetzt = jetzt.map((p, t) => Math.min(p + 1, nach[t])); steineSetzen(svg, b.mitte, jetzt, jetzt.map((p, t) => p > vor[t])); klaenge.zug(i++); if (jetzt.some((p, t) => p < nach[t])) nachspiel = setTimeout(schritt, 290); }; nachspiel = setTimeout(schritt, 350); }
    klick("weiter", () => { vorher = null; lager.leg("vorher", null); setzen(R.weiter(stand)); }); klick("undo", zurueck);
  }

  // ---------- Challenge ----------
  function stoppuhr(ziel, sek, fertig) {
    const bis = performance.now() + sek * 1000; let alt = sek; ziel.textContent = sek; clearInterval(uhr);
    uhr = setInterval(() => { const s = Math.max(0, Math.ceil((bis - performance.now()) / 1000)); if (s !== alt) { alt = s; ziel.textContent = s || "Zeit um!"; if (s && s <= 5) klaenge.tick(s); } if (!s) { clearInterval(uhr); klaenge.aus(); navigator.vibrate?.([120, 60, 120]); if (fertig) fertig(); } }, 100);
  }
  function challengeBild() {
    if (!stand.wahlFuer || stand.wahlFuer !== stand.zuege) { const gespielt = lager.lies("challenges") || [], n = R.naechsteChallenge(stand, A.CHALLENGES, gespielt, zufall); n.wahlFuer = stand.zuege; stand = n; sichern(); }
    const id = stand.challenges[stand.challenges.length - 1], c = A.CHALLENGES.find(x => x.id === id);
    zeige(`<main class="bild chal">${kopf(`Challenge <b>+${R.CHALLENGE_SCHRITTE}</b>`, "<span>Alle gegeneinander</span>")}
      <h1>${esc(c.name)}</h1>${challengeText(c)}<div class="extra" id="extra" hidden></div>
      <div class="unten"><p class="wer-g">Wer hat gewonnen?</p><div class="sieger">${stand.teams.map((t, i) => `<button data-t="${i}" style="${tf(i)}">${esc(t.name)}</button>`).join("")}<button class="breit" data-t="-">Unentschieden</button></div><button class="link" id="andere">Andere Challenge</button></div></main>`, "", "challenge");
    extraBauen(c);
    jeder("[data-t]", k => { const t = k.dataset.t; const l = (lager.lies("challenges") || []).filter(x => x !== id); lager.leg("challenges", [...l, id]); setzen(R.challengeWerten(stand, t === "-" ? null : +t)); });
    klick("andere", () => { stand = Object.assign({}, stand, { wahlFuer: null }); setzen(stand); });
  }
  function extraBauen(c) {
    const x = document.getElementById("extra"), art = c.extra; if (!art && !c.zeit) return; x.hidden = false;
    let offen = false; const bild = (html, tu) => { x.innerHTML = html; if (offen) x.scrollIntoView({ block: x.offsetHeight > innerHeight * 0.8 ? "start" : "center", behavior: ruhig.matches ? "auto" : "smooth" }); if (tu) for (const [id, fn] of Object.entries(tu)) klick(id, () => { offen = true; fn(); }); };
    const uhrKnopf = `<p class="gross" id="x-uhr" hidden></p><button class="neben" id="x-zeit">${c.zeit === 240 ? "4 Minuten" : c.zeit + " Sekunden"} starten</button>`;
    const uhrLos = fertig => { const u = document.getElementById("x-uhr"); u.hidden = false; klaenge.los(); stoppuhr(u, c.zeit, fertig); };
    if (!art) return bild(uhrKnopf, { "x-zeit": () => uhrLos() });
    if (art === "buchstabe") { const los = () => bild(`<p>Euer Buchstabe</p><p class="gross" style="font-size:64px">${eins([..."ABDEFGHIKLMNOPRSTUW"])}</p><button class="neben" id="x">Anderer Buchstabe</button>`, { x: los }); return bild('<button class="neben" id="x">Buchstabe</button>', { x: los }); }
    if (art === "kategorie") { const los = () => bild(`<p>Euer Thema</p><p class="gross">${esc(vomStapel("kategorien"))}</p><button class="neben" id="x">Anderes Thema</button>`, { x: los }); return los(); }
    if (art === "zungenbrecher") { const los = () => bild(`<p style="font-weight:800;font-size:21px">${esc(vomStapel("zungenbrecher"))}</p><button class="neben" id="x">Anderer Zungenbrecher</button>`, { x: los }); return los(); }
    if (art === "blind") { const wort = vomStapel("blind"), zu = () => bild('<p>Nur für die Personen, die zeichnen</p><button class="neben" id="x">Begriff zeigen</button>', { x: auf1 }), auf1 = () => bild(`<p class="gross">${esc(wort)}</p><button class="neben" id="x">Gemerkt, verdecken</button>`, { x: zu }); return zu(); }
    if (art === "schaetzen") { const f = zieh("schaetzen"); return bild(`<p style="font-weight:800;font-size:20px">${esc(f.frage)}</p><button class="neben" id="x">Antwort zeigen</button>`, { x: () => bild(`<p>${esc(f.frage)}</p><p class="gross">${esc(f.antwort)}</p>`) }); }
    if (art === "merken") {
      const worte = R.mische(I.merken, zufall).slice(0, 12), gitter = `<div class="worte">${worte.map(w => `<span>${esc(w)}</span>`).join("")}</div>`;
      const zeig = () => bild(`<p class="gross" id="x-uhr"></p>${gitter}`) || stoppuhr(document.getElementById("x-uhr"), 20, () => bild(`<p>Schreibt auf, was ihr noch wisst.</p><p class="gross" id="x-uhr" hidden></p><button class="neben" id="x-zeit">Eine Minute starten</button><button class="neben" id="x">Wörter wieder zeigen</button>`, { "x-zeit": () => uhrLos(), x: () => { clearInterval(uhr); bild(gitter); } }));
      return bild('<button class="neben" id="x">Los, 20 Sekunden merken</button>', { x: zeig });
    }
    if (art === "zeitgefuehl") {
      const zeiten = []; const dran = () => { const i = zeiten.length; if (i >= stand.teams.length) { const best = Math.min(...zeiten.map(z => Math.abs(z - 20))); return bild(`<ul class="liste">${zeiten.map((z, t) => `<li class="${Math.abs(z - 20) === best ? "sieg" : ""}">${marke(t)}<span>${teamName(t)}</span><span>${z.toFixed(1).replace(".", ",")} Sekunden</span></li>`).join("")}</ul><button class="neben" id="x">Noch einmal</button>`, { x: () => { zeiten.length = 0; dran(); } }); }
        bild(`<p>${marke(i)} <b>${teamName(i)}</b> ist dran.</p><button class="neben" id="x" style="min-height:90px">Start</button>`, { x: () => { const t0 = performance.now(); klaenge.los(); bild(`<p>Tippt nach genau 20 Sekunden.</p><button class="neben" id="x" style="min-height:90px">Stopp</button>`, { x: () => { zeiten.push((performance.now() - t0) / 1000); klaenge.schritt(); dran(); } }); } }); };
      return dran();
    }
    if (art === "reaktion") return bild('<button class="neben" id="x">Duell starten</button>', { x: () => reaktion(x) });
  }
  function reaktion(x) {
    const siege = stand.teams.map(() => 0), d = document.createElement("div"); d.className = "duell"; let phase = "warten", w = 0; if (stand.teams.length > 2) d.style.gridTemplateColumns = "1fr 1fr";
    d.innerHTML = stand.teams.map((t, i) => `<button data-d="${i}" style="${tf(i)}"><span></span><small></small></button>`).join(""); document.body.append(d);
    const text = (a, b) => d.querySelectorAll("button").forEach((k, i) => { k.firstElementChild.textContent = typeof a === "function" ? a(i) : a; k.lastElementChild.textContent = b || `${stand.teams[i].name}: ${siege[i]} von 3`; });
    const runde = () => { phase = "warten"; d.classList.remove("los"); text("Warten …"); w = setTimeout(() => { phase = "los"; d.classList.add("los"); text("Jetzt!"); piep(880, 0.15, "square", 0.12); }, 1800 + zufall() * 4200); };
    const punkt = (i, grund) => { clearTimeout(w); phase = "pause"; siege[i]++; d.classList.remove("los"); navigator.vibrate?.(40); klaenge.gut(); text(k => (k === i ? "Punkt!" : grund)); if (siege[i] >= 3) { phase = "ende"; text(k => (k === i ? "Gewonnen!" : "Verloren"), "Zum Schließen tippen"); w = setTimeout(() => { phase = "zu"; }, 900); } else w = setTimeout(runde, 1800); };
    d.onpointerdown = ev => { const k = ev.target.closest("button"); if (!k) return; ev.preventDefault(); const i = +k.dataset.d;
      if (phase === "zu") { d.remove(); const s = siege.indexOf(3); x.innerHTML = `<p>${marke(s)} <b>${teamName(s)}</b> gewinnt ${siege.slice().sort((a, b) => b - a).join(" zu ")}.</p><button class="neben" id="x">Noch einmal</button>`; klick("x", () => reaktion(x)); }
      else if (phase === "los") punkt(i, "Zu langsam");
      else if (phase === "warten") { if (siege.length === 2) punkt(1 - i, "Zu früh"); else { clearTimeout(w); phase = "pause"; text(k2 => (k2 === i ? "Zu früh" : "Noch einmal")); w = setTimeout(runde, 1600); } } };
    runde();
  }

  // ---------- Ziel ----------
  function zielWahlBild() {
    if (!stand.vorschlag || stand.vorschlag.zug !== stand.zuege) { stand = Object.assign({}, stand, { vorschlag: { zug: stand.zuege, ids: R.zielVorschlaege(stand, A.ZIEL, zufall) } }); sichern(); }
    const gegner = stand.teams.filter((_, i) => i !== stand.dran).map(t => t.name);
    zeige(`<main class="bild chal zielwahl">${kopf(`${symbol("ziel")}Ziel erreicht`)}<h1>Zielaufgabe</h1><p class="kontext"><b>${esc(und(gegner))}</b> ${gegner.length > 1 ? "suchen" : "sucht"} aus, was ${teamName(stand.dran)} schaffen muss. Klappt es, ist das Spiel gewonnen.</p>
      <div class="auswahl">${stand.vorschlag.ids.map(id => { const z = A.ZIEL.find(y => y.id === id); return `<button data-z="${id}">${kachel(z.was)}<b>${esc(z.name)}</b><span>${esc(z.so[0])} ${esc(z.so[z.so.length - 1])}</span></button>`; }).join("")}</div></main>`, "", "ziel");
    jeder("[data-z]", k => { klaenge.los(); setzen(R.zielWaehlen(stand, A.ZIEL.find(z => z.id === k.dataset.z))); });
  }
  const neuesZiel = () => { const a = stand.aufgabe, x = zieh(a.form, A.ZIEL.find(z => z.id === a.ziel).stufe, a.ids); stand = Object.assign({}, stand, { aufgabe: Object.assign({}, a, { id: x.id, ids: [...a.ids, x.id], offen: false, auswahl: null }) }); };
  function zielBild() {
    const a = stand.aufgabe, z = A.ZIEL.find(y => y.id === a.ziel), x = a.id && eintragMit.get(a.id), zk = kopf(`${esc(z.name)}${z.was === "datum" ? "" : ` <b>${a.treffer} von ${a.brauche}</b>`}`);
    const nach = ja => { const n = R.zielTreffer(stand, ja), erg = R.zielErgebnis(n.aufgabe); (ja ? klaenge.gut : klaenge.schade)(); if (erg !== null) return setzen(R.zielWerten(n, erg)); stand = n; neuesZiel(); setzen(stand); };
    if (!x) {
      const vor = z.was === "wissen" || z.was === "datum" ? `<b>${teamName(stand.dran)}</b> spielt zusammen.` : `Handy an <b>${esc(R.vormacher(stand))}</b>. ${esc(und(R.ratende(stand)))} ${R.ratende(stand).length > 1 ? "raten" : "rät"}.`;
      zeigeAuf(`${kopf(`${symbol("ziel")}Zielaufgabe`)}<h1 style="font-size:clamp(38px,12vw,60px)">${esc(z.name)}</h1>${schritteListe(z.so)}<p class="sieg-t">${vor}${z.zeit ? " Der erste Begriff erscheint, sobald ihr startet." : ""}</p><div class="unten"><button class="haupt" id="start">${z.zeit ? "Zeit starten" : "Los geht’s"}</button></div>`);
      return klick("start", () => { klaenge.los(); neuesZiel(); setzen(z.zeit ? R.starten(stand) : stand); });
    }
    if (z.was === "wissen") {
      zeigeAuf(`${zk}<div class="mitte"><p>Frage ${a.gespielt + 1} von ${a.von}. Das andere Team liest vor.</p><p class="frage">${esc(x.frage)}</p>${a.offen ? antwortKarte(x) : ""}</div><div class="unten">${a.offen ? '<button class="haupt gut" id="ja">Richtig</button><button class="neben" id="nein">Falsch</button>' : '<button class="haupt" id="zeig">Antwort zeigen</button>'}</div>`);
      klick("zeig", () => setzen(Object.assign({}, stand, { aufgabe: Object.assign({}, a, { offen: true }) }))); klick("ja", () => nach(true)); return klick("nein", () => nach(false));
    }
    if (z.was === "datum") {
      if (a.offen) { const ab = Math.abs(a.tipp - x.tag), ja = ab <= z.spanne; zeigeAuf(`${zk}${loesungHtml(x, [[stand.dran, a.tipp]])}<div class="mitte"><p class="gross ${ja ? "richtig" : "falsch"}" style="font-size:36px">${ab ? tage(ab) + " daneben" : "Genau richtig!"}</p><p>${ja ? "Das reicht!" : `Erlaubt sind höchstens ${z.spanne} Tage.`}</p></div><div class="unten"><button class="haupt" id="weiter">Weiter</button></div>`); return klick("weiter", () => nach(ja) ); }
      zeigeAuf(`${zk}<p class="frage">${esc(x.frage)}</p><p class="kontext">${esc(x.kontext)}</p><div class="mitte"><p class="gross" id="datum" style="font-size:clamp(30px,9.6vw,48px)">Tippt auf den Zeitstrahl</p></div>${strahlHtml()}<div class="unten"><button class="haupt" id="ein" disabled>Erst ein Datum wählen</button></div>`);
      document.getElementById("zeiger").style.setProperty("--t", TEAMS[stand.dran][1]);
      return strahlAn("Festlegen", tag => setzen(Object.assign({}, stand, { aufgabe: Object.assign({}, a, { offen: true, tipp: tag }) })));
    }
    const um = a.rest <= 0;
    zeigeAuf(`${zk}${zeitHtml(true)}${um ? gesucht(x) : `<div id="zettel">${zettel(x, z.was)}</div>`}<div class="unten"><button class="haupt gut" id="ja">${um ? "Gerade noch geschafft" : "Erraten"}</button><button class="neben" id="nein">${um ? "Nicht geschafft" : "Überspringen"}</button></div>`);
    uhrLaeuft(zielBild); klick("ja", () => nach(true));
    // Beim Zeichnen und Vorspielen verschwindet der Begriff nach vier Sekunden, damit ihn niemand abliest
    if (!um && z.was !== "erklaeren") nachspiel = setTimeout(() => verdeckt(x, z.was), 4000);
    klick("nein", () => { if (stand.aufgabe.rest <= 0) return setzen(R.zielWerten(stand, false)); stand = R.zielTreffer(stand, false); neuesZiel(); setzen(stand); });
  }

  function endeBild() {
    const b = brettSvg(stand.felder, stand.pos), r = R.rangliste(stand), bunt = [...Object.values(FARBE)];
    zeige(`<main class="bild ende">${Array.from({ length: 26 }, (_, i) => `<i class="konfetti" style="left:${(i * 37) % 100}%;background:${bunt[i % 6]};animation-delay:${-(i * 0.41) % 3.6}s"></i>`).join("")}<div class="krone">${gesicht(stand.teams[stand.sieger].name.replace(/^(Team|Die|Der|Das) (?=.)/i, ""), stand.sieger)}<h1 lang="de">${teamName(stand.sieger)} gewinnt!</h1></div>${b.html}
      <ul class="liste">${r.map(z => `<li>${marke(z.team.nr)}<span>${esc(z.team.name)}<br><small>${stand.bilanz[z.team.nr].geschafft} Aufgaben geschafft, ${stand.bilanz[z.team.nr].challenges} ${stand.bilanz[z.team.nr].challenges === 1 ? "Challenge" : "Challenges"} gewonnen</small></span><span>${R.datum(z.pos, stand.laenge)}</span><i class="weg-b" style="${tf(z.team.nr)};width:${z.pos / stand.laenge * 100}%"></i></li>`).join("")}</ul>
      <div class="unten"><button class="haupt" id="neu">Neues Spiel</button><button class="neben" id="start">Zur Startseite</button>${vorher ? '<button class="link" id="undo">Vertippt? Zurück</button>' : ""}</div></main>`);
    steineSetzen(buehne.querySelector(".brett"), b.mitte, stand.pos); klaenge.sieg(); if (wach) wach.release();
    klick("neu", () => { lager.leg("spiel", null); einrichten(); }); klick("start", () => { lager.leg("spiel", null); startbild(); }); klick("undo", zurueck);
  }

  startbild();
}
