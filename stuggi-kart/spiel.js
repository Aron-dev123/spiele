"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – Ablauf: Menüs, Eingabe, Anzeige, Hauptschleife
   Testmodus: index.html?test=1 stellt das Objekt TEST bereit (siehe ganz unten).
   ════════════════════════════════════════════════════════════════════════════ */
const $ = (id) => document.getElementById(id), SPEICHER = "stuggi-kart", FRAGE = new URLSearchParams(location.search);
const Merk = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (e) { /* privat oder leer */ } return { d, sichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(d)); } catch (e) { /* dann eben nicht */ } } }; })();
const gueltig = (v, l, s) => (l.includes(v) ? v : s);
const Wahl = { fahrer: gueltig(Merk.d.fahrer, FAHRER.map((f) => f.id), FAHRER[0].id), strecke: gueltig(Merk.d.strecke, STRECKEN.map((s) => s.id), "wernau"), runden: gueltig(Merk.d.runden, REGELN.rundenAuswahl, REGELN.rundenVoreinstellung), stufe: gueltig(Merk.d.stufe, Object.keys(STUFEN), REGELN.stufeVoreinstellung) };
const zeitText = (t) => { const h = Math.round(t * 100), m = Math.floor(h / 6000), s = Math.floor(h / 100) % 60, c = h % 100; return `${m}:${String(s).padStart(2, "0")},${String(c).padStart(2, "0")}`; };
const fahrerVon = (id) => FAHRER.find((f) => f.id === id);
const Gebaut = {}; const strecke = (id) => Gebaut[id] || (Gebaut[id] = streckeBauen(STRECKEN.find((s) => s.id === id)));

let zeichner, bilder, buehne, R = null, A = null, zustand = "lade", rest = 0, flug = 0, vorfuehrung = false, zielZeit = 0, letzteBlock = -1;

// ─────────────── Eingabe ───────────────
const Ein = { tasten: {}, touchLenk: 0, touchDrift: false, touchBremse: false, gadget: false, lesen() { const t = this.tasten, l = (t.ArrowLeft || t.KeyA ? -1 : 0) + (t.ArrowRight || t.KeyD ? 1 : 0), e = { lenk: l || this.touchLenk, drift: !!(t.ShiftLeft || t.ShiftRight || this.touchDrift), bremse: !!(t.ArrowDown || t.KeyS || this.touchBremse), gadget: this.gadget }; this.gadget = false; return e; }, leeren() { this.tasten = {}; this.touchLenk = 0; this.touchDrift = this.touchBremse = this.gadget = false; document.querySelectorAll(".tk.an, .pad i.an").forEach((x) => x.classList.remove("an")); } };
const beruehrt = (an) => document.body.classList.toggle("beruehr", an);
function eingabeAnbinden() {
  if (matchMedia("(pointer: coarse)").matches) beruehrt(true);
  addEventListener("touchstart", () => beruehrt(true), { passive: true });
  addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"].includes(e.code) && imRennen()) e.preventDefault(); if (e.repeat) return;
    if (imRennen()) beruehrt(false); Ein.tasten[e.code] = true;
    if (e.code === "Space" && zustand === "rennen") Ein.gadget = true;
    if (zustand === "flug" && ["Space", "Enter"].includes(e.code)) flug = 1;
    if (e.code === "Escape" || e.code === "KeyP") { if (zustand === "rennen" || zustand === "flug") pause(true); else if (zustand === "pause") pause(false); else if (zustand === "hilfe") zeige("titel"); }
  });
  addEventListener("keyup", (e) => { Ein.tasten[e.code] = false; }); addEventListener("blur", () => Ein.leeren());
  const lenk = $("lenk"), teile = lenk.querySelectorAll("i"); let finger = null;
  const setzen = (e) => { const r = lenk.querySelector(".pad").getBoundingClientRect(), u = (e.clientX - r.left - r.width / 2) / (r.width / 2); Ein.touchLenk = Math.abs(u) < 0.07 ? 0 : klemme(u * 1.75, -1, 1); teile[0].classList.toggle("an", Ein.touchLenk < 0); teile[1].classList.toggle("an", Ein.touchLenk > 0); };
  lenk.addEventListener("pointerdown", (e) => { finger = e.pointerId; try { lenk.setPointerCapture(finger); } catch (x) { /* egal */ } setzen(e); e.preventDefault(); });
  lenk.addEventListener("pointermove", (e) => { if (e.pointerId === finger) setzen(e); });
  const los = (e) => { if (e.pointerId !== finger) return; finger = null; Ein.touchLenk = 0; teile.forEach((t) => t.classList.remove("an")); }; lenk.addEventListener("pointerup", los); lenk.addEventListener("pointercancel", los);
  const knopf = (id, an) => { const k = $(id), f = (v) => (e) => { e.preventDefault(); k.classList.toggle("an", v); an(v); }; k.addEventListener("pointerdown", (e) => { try { k.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } f(true)(e); }); k.addEventListener("pointerup", f(false)); k.addEventListener("pointercancel", f(false)); };
  knopf("k-drift", (v) => { Ein.touchDrift = v; }); knopf("k-bremse", (v) => { Ein.touchBremse = v; }); knopf("k-gadget", (v) => { if (v) Ein.gadget = true; });
  addEventListener("contextmenu", (e) => e.preventDefault()); addEventListener("gesturestart", (e) => e.preventDefault()); addEventListener("dblclick", (e) => e.preventDefault());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (zustand === "rennen" || zustand === "flug") pause(true); if (Ton.c) Ton.c.suspend(); } else if (Ton.c) Ton.c.resume(); });
  addEventListener("pointerdown", () => { Ton.start(); if (!Ton.lauf && ["titel", "fahrer", "strecke"].includes(zustand)) Ton.musikStart("menue"); if (zustand === "flug" && flug > 0.04) flug = 1; });
}
const imRennen = () => ["rennen", "flug", "ziel", "pause"].includes(zustand);
const ruettel = (m) => { if (navigator.vibrate && document.body.classList.contains("beruehr")) try { navigator.vibrate(m); } catch (e) { /* egal */ } };

// ─────────────── Menüs ───────────────
function zeige(n) { zustand = n; document.querySelectorAll(".schirm").forEach((s) => s.classList.toggle("da", s.id === n)); $("hud").classList.toggle("da", imRennen()); $("hud").classList.toggle("ruhig", n === "flug"); if (n === "fahrer") buehne.zeigeFahrer(fahrerVon(Wahl.fahrer)); if (["titel", "fahrer", "strecke"].includes(n) && Ton.c && (!Ton.lauf || Ton.lauf.n !== "menue")) Ton.musikStart("menue"); if (!imRennen()) { $("tempo").classList.remove("da"); $("spritzer").classList.remove("da"); $("h-warnung").classList.remove("da"); } }
function rundesBild(f, g) { const c = document.createElement("canvas"); c.width = c.height = g || 128; const G = gesicht(f), mal = () => { const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(G.leinwand, 0, 0, c.width, c.height); }; mal(); G.beiWechsel.push(mal); c.style.setProperty("--f", f.farbe); return c; }
function knopfreihe(ziel, werte, art) { ziel.textContent = ""; for (const [w, t] of werte) { const b = document.createElement("button"); b.textContent = t; b.dataset.wert = w; b.setAttribute("aria-pressed", String(Wahl[art]) === String(w)); b.onclick = () => { Wahl[art] = w; Ton.spiel("tipp"); for (const x of ziel.children) x.setAttribute("aria-pressed", x === b); rekordeZeigen(); merken(); }; ziel.append(b); } }
function merken() { Object.assign(Merk.d, Wahl); Merk.sichern(); }
function rekordeZeigen() { for (const s of STRECKEN) { const r = (Merk.d.rekorde || {})[s.id + "-" + Wahl.runden]; $("ort-" + s.id).querySelector("em").textContent = r ? `Bestzeit ${zeitText(r.zeit)}` : "Noch keine Bestzeit"; } }
function fahrerZeigen() { const f = fahrerVon(Wahl.fahrer); $("f-name").textContent = f.name; $("f-balken").innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < f.skill ? "an" : ""}"></i>`).join(""); $("f-balken").setAttribute("aria-label", `Skill ${f.skill} von 10`); for (const k of $("gitter").children) k.setAttribute("aria-pressed", k.dataset.id === f.id); if (zustand === "fahrer") buehne.zeigeFahrer(f); }
function menuesBauen() {
  for (const f of FAHRER) { const b = document.createElement("button"); b.className = "kachel"; b.dataset.id = f.id; b.style.setProperty("--f", f.farbe); b.append(rundesBild(f, 192), f.name); b.onclick = () => { Wahl.fahrer = f.id; Ton.spiel("wahl"); fahrerZeigen(); merken(); }; $("gitter").append(b); } if (FAHRER.length > 8) { const zeilen = FAHRER.length > 10 ? 3 : 2; $("gitter").style.gridTemplateColumns = `repeat(${Math.ceil(FAHRER.length / zeilen)}, minmax(0, 1fr))`; $("gitter").style.setProperty("--z", zeilen); }
  for (const s of STRECKEN) { const S = strecke(s.id); let p = "", x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < S.n; i += 4) { p += (i ? "L" : "M") + S.x[i].toFixed(0) + " " + S.z[i].toFixed(0); x0 = Math.min(x0, S.x[i]); x1 = Math.max(x1, S.x[i]); z0 = Math.min(z0, S.z[i]); z1 = Math.max(z1, S.z[i]); }
    const b = document.createElement("button"); b.className = "ort"; b.id = "ort-" + s.id; b.innerHTML = `<b>${s.name}</b><span>${s.zusatz}</span><svg viewBox="${x0 - 14} ${z0 - 14} ${x1 - x0 + 28} ${z1 - z0 + 28}" aria-hidden="true"><path d="${p}Z" fill="none" stroke="#15141a" stroke-width="17" stroke-linejoin="round"/><path d="M${S.x[0]} ${S.z[0] - 15}v30" stroke="#d71f1f" stroke-width="9"/></svg><em></em>`; b.onclick = () => { Wahl.strecke = s.id; Ton.spiel("wahl"); orteMarkieren(); merken(); }; $("orte").append(b); }
  const orteMarkieren = () => { for (const s of STRECKEN) $("ort-" + s.id).setAttribute("aria-pressed", s.id === Wahl.strecke); }; orteMarkieren();
  knopfreihe($("w-runden"), REGELN.rundenAuswahl.map((r) => [r, r]), "runden"); knopfreihe($("w-stufe"), Object.entries(STUFEN).map(([k, s]) => [k, s.name]), "stufe"); rekordeZeigen(); fahrerZeigen();
  $("h-gadgets").innerHTML = Object.entries(GADGETS).map(([k, g]) => `<div><img src="${bilder[k]}" alt=""><b>${g.name}</b><span>${g.text}</span></div>`).join("");
  const klick = (id, f) => { $(id).onclick = () => { Ton.spiel("tipp"); f(); }; };
  klick("t-start", () => zeige("fahrer")); klick("t-hilfe", () => zeige("hilfe")); klick("h-zu", () => zeige("titel")); klick("f-weiter", () => zeige("strecke")); klick("s-start", () => { vollbild(); rennenLaden(); });
  document.querySelectorAll("[data-zu]").forEach((b) => { b.onclick = () => { Ton.spiel("tipp"); zeige(b.dataset.zu); }; });
  klick("h-pause", () => pause(true)); klick("p-weiter", () => pause(false)); klick("p-neu", rennenLaden); klick("p-ende", () => { zeige("strecke"); vorfuehren(); }); klick("e-nochmal", rennenLaden); klick("e-strecke", () => { zeige("strecke"); vorfuehren(); }); klick("e-fahrer", () => { zeige("fahrer"); vorfuehren(); });
  Ton.an = Merk.d.ton !== false; Ton.musikAn = Merk.d.musik !== false; const stand = () => { $("t-ton").classList.toggle("aus", !Ton.an); $("t-musik").classList.toggle("aus", !Ton.musikAn); $("p-ton").textContent = Ton.an ? "Ton ausschalten" : "Ton einschalten"; $("p-musik").textContent = Ton.musikAn ? "Musik ausschalten" : "Musik einschalten"; Merk.d.ton = Ton.an; Merk.d.musik = Ton.musikAn; Merk.sichern(); }; stand();
  for (const v of ["t", "p"]) { $(v + "-ton").onclick = () => { Ton.schalten(!Ton.an); stand(); Ton.spiel("tipp"); }; $(v + "-musik").onclick = () => { Ton.musikSchalten(!Ton.musikAn); stand(); }; }
}
function vollbild() { if (!document.body.classList.contains("beruehr") || document.fullscreenElement) return; const e = document.documentElement; if (e.requestFullscreen) e.requestFullscreen({ navigationUI: "hide" }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape")).catch(() => { /* iPhone und eingebettete Seiten erlauben das nicht */ }); }

// ─────────────── Rennen aufbauen ───────────────
function startfeld(spieler) {
  const misch = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const ich = fahrerVon(spieler), rest = FAHRER.filter((f) => f !== ich), fest = rest.filter((f) => f.immerDabei), frei = misch(rest.filter((f) => !f.immerDabei)), n = REGELN.feldgroesse - (ich ? 1 : 0), dabei = [...fest, ...frei].slice(0, n);
  // Das Schlusslicht startet ganz vorn. Es hilft nichts.
  const feld = [...dabei.filter((f) => f.schlusslicht), ...misch(dabei.filter((f) => !f.schlusslicht))]; if (ich) feld.splice(Math.min(5, feld.length), 0, ich); return feld;
}
function aufbauen(id, spieler, runden, stufe) { if (A) A.weg(); const S = strecke(id); R = new Rennen({ strecke: S, fahrer: startfeld(spieler), spieler, stufe, runden, saat: Math.floor(Math.random() * 1e9) }); A = new RennAnsicht(R, S, bilder); rest = 0; groesse(); A.welt.schatten(Guete.stufe < 2); }
function vorfuehren() { vorfuehrung = true; aufbauen(Wahl.strecke, null, 99, "mittel"); for (let i = 0; i < 60 * 9; i++) { R.schritt(null); R.ereignisse.length = 0; } for (const k of R.karts) A.merken(k); }
function rennenLaden() {
  zeige("lade"); Ton.musikStopp(); Ton.fahrt(null, false); Ein.leeren();
  setTimeout(() => { // erst den Ladebildschirm zeigen, dann rechnen
    vorfuehrung = false; aufbauen(Wahl.strecke, Wahl.fahrer, Wahl.runden, Wahl.stufe); zeichner.compile(A.szene, A.kamera); anzeigeStart(); flug = 0; zielZeit = 0; zeige("flug"); const s = STRECKEN.find((x) => x.id === Wahl.strecke); $("h-schild").innerHTML = `<b>${s.name}</b><span>${s.zusatz}</span>`; $("h-schild").classList.add("da"); Ton.musikStart(Wahl.strecke);
    $("drehen").classList.add("da"); setTimeout(() => $("drehen").classList.remove("da"), 5000);
  }, 60);
}
let vorPause = "rennen";
function pause(an) { if (an) { vorPause = zustand; zeige("pause"); Ton.fahrt(null, false); if (Ton.lauf) Ton.musik.gain.setTargetAtTime(Ton.musikAn ? 0.1 : 0, Ton.c.currentTime, 0.1); Ein.leeren(); } else { zeige(vorPause); Ton.musikSchalten(Ton.musikAn); } }

// ─────────────── Anzeige im Rennen ───────────────
const H = { platz: 0, runde: "", gadget: "", t: 0, karte: null, koepfe: [], meldungen: [], mT: 0, wT: 0 };
function anzeigeStart() {
  const L = $("h-leiter"); L.textContent = ""; L.style.setProperty("--n", R.karts.length); H.koepfe = R.karts.map((k) => { const c = rundesBild(k.f, 96); if (k === R.spieler) c.className = "ich"; L.append(c); return { k, c, rang: 0 }; });
  Object.assign(H, { platz: 0, runde: "", gadget: null, meldungen: [], mT: 0, wT: 0, los: false }); $("h-meldung").classList.remove("da"); $("h-warnung").classList.remove("da"); $("spritzer").classList.remove("da"); karteVorbereiten(); anzeige(1);
}
function karteVorbereiten() { const c = $("h-karte"), q = Math.min(2, devicePixelRatio || 1), b = c.clientWidth || 120, h = c.clientHeight || 100; c.width = b * q; c.height = h * q; if (!R) return; const S = R.S; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < S.n; i += 3) { x0 = Math.min(x0, S.x[i]); x1 = Math.max(x1, S.x[i]); z0 = Math.min(z0, S.z[i]); z1 = Math.max(z1, S.z[i]); } const ra = 13, m = Math.min((b - ra * 2) / (x1 - x0), (h - ra * 2) / (z1 - z0)); H.karte = { q, m, ox: b / 2 - (x0 + x1) / 2 * m, oz: h / 2 - (z0 + z1) / 2 * m, b, h, pfad: new Path2D() }; for (let i = 0; i < S.n; i += 3) H.karte.pfad.lineTo(S.x[i] * m + H.karte.ox, S.z[i] * m + H.karte.oz); H.karte.pfad.closePath(); }
function karteZeichnen() {
  const K = H.karte, g = $("h-karte").getContext("2d"), S = R.S; if (!K) return; g.setTransform(K.q, 0, 0, K.q, 0, 0); g.clearRect(0, 0, K.b, K.h); g.lineJoin = "round"; g.strokeStyle = "rgba(21,20,26,.75)"; g.lineWidth = 8.5; g.stroke(K.pfad); g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(K.pfad); g.fillStyle = "#d71f1f"; g.fillRect(S.x[0] * K.m + K.ox - 2, S.z[0] * K.m + K.oz - 5, 4, 10);
  for (const h of [...H.koepfe].sort((a, b) => (a.k === R.spieler) - (b.k === R.spieler) || b.k.rang - a.k.rang)) { const x = h.k.x * K.m + K.ox, z = h.k.z * K.m + K.oz, r = h.k === R.spieler ? 10 : 7.5; g.save(); g.beginPath(); g.arc(x, z, r, 0, 7); g.clip(); g.drawImage(h.c, x - r, z - r, r * 2, r * 2); g.restore(); g.strokeStyle = h.k === R.spieler ? "#fff" : h.k.f.farbe; g.lineWidth = h.k === R.spieler ? 2.6 : 1.8; g.beginPath(); g.arc(x, z, r, 0, 7); g.stroke(); }
}
function melden(t, d) { H.meldungen.push([t, d || 1.7]); if (H.meldungen.length > 2) H.meldungen.shift(); }
function gross(t) { const g = $("h-gross"); g.textContent = t; g.classList.remove("da"); void g.offsetWidth; g.classList.add("da"); }
function gadgetZeigen(k) {
  const w = k.wuerfel > 0, id = w ? Object.keys(GADGETS)[Math.floor(H.t * 14) % 8] : k.gadget ? k.gadget.id : "", schl = id + (k.gadget ? k.gadget.n : "") + w; if (schl === H.gadget) return; const neu = !w && id && H.gadget && H.gadget.endsWith("true"); H.gadget = schl; if (w) Ton.spiel("wuerfel");
  const h = id ? `<img src="${bilder[id]}" alt="${GADGETS[id].name}">` + (!w && k.gadget.n > 1 ? `<b class="umr">${k.gadget.n}</b>` : "") : ""; const a = $("h-gadget"); a.innerHTML = h; a.classList.toggle("wuerfel", w); if (neu) { a.classList.remove("neu"); void a.offsetWidth; a.classList.add("neu"); } a.style.opacity = id ? 1 : 0.3; $("k-gadget").innerHTML = h; $("k-gadget").classList.toggle("voll", !!id && !w);
}
function anzeige(dt) {
  const k = R.spieler; H.t += dt; if (H.rang !== undefined && k.rang !== H.platz) { const p = $("h-platz"); p.innerHTML = `${k.rang}<small>.</small>`; if (H.platz) { p.classList.remove("hopp"); void p.offsetWidth; p.classList.add("hopp"); } H.platz = k.rang; } H.rang = k.rang;
  const r = `Runde ${klemme(k.runde + 1, 1, R.runden)} / ${R.runden}`; if (r !== H.runde) { H.runde = r; $("h-runde").textContent = r; } $("h-zeit").textContent = zeitText(Math.max(0, k.ziel || R.zeit)); gadgetZeigen(k);
  for (const h of H.koepfe) if (h.rang !== h.k.rang) { h.rang = h.k.rang; h.c.style.transform = `translateX(calc(var(--k) * ${h.rang - 1}))`; }
  const m = $("h-meldung"); if (H.mT > 0) { H.mT -= dt; if (H.mT <= 0) m.classList.remove("da"); } else if (H.meldungen.length) { const [t, d] = H.meldungen.shift(); m.textContent = t; m.classList.add("da"); H.mT = d; }
  if (H.wT > 0 && (H.wT -= dt) <= 0) $("h-warnung").classList.remove("da"); if (k.falsch > 1.2) warnen("Falsche Richtung", 0.4);
  $("tempo").classList.toggle("da", k.turbo > 0 && zustand === "rennen"); karteZeichnen();
}
function warnen(t, d) { const w = $("h-warnung"); w.textContent = t; w.classList.add("da"); H.wT = d; }
function spritzen() { const c = $("spritzer"), g = c.getContext("2d"), b = c.width = innerWidth, h = c.height = innerHeight, m = Math.min(b, h), z = Math.random; g.lineCap = "round"; for (let n = 0; n < 9; n++) { const x = b * (0.12 + z() * 0.76), y = h * (0.1 + z() * 0.72); for (let i = 0; i < 13; i++) { const a = z() * 6.3, r = Math.sqrt(z()) * m * 0.17, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, w = z() * 6.3, l = m * (0.03 + z() * 0.05), q = (d, f) => { g.strokeStyle = f; g.lineWidth = d; g.beginPath(); g.moveTo(px - Math.cos(w) * l, py - Math.sin(w) * l); g.quadraticCurveTo(px + Math.sin(w) * l * 0.6, py - Math.cos(w) * l * 0.6, px + Math.cos(w) * l, py + Math.sin(w) * l); g.stroke(); }; q(m * 0.042, "#6b4a12"); q(m * 0.032, i % 3 ? "#ffe27d" : "#f3c946"); } } c.classList.remove("da"); void c.offsetWidth; c.classList.add("da"); }

function ereignisseVerteilen() {
  const sp = R.spieler; for (const e of R.ereignisse) {
    A.ereignis(e); if (vorfuehrung) continue; const ich = e.kart === sp, name = e.kart && e.kart.f.name, von = e.von && e.von.f.name;
    switch (e.art) {
      case "zaehler": Ton.spiel("zaehler"); gross(e.zahl); break;
      case "los": Ton.spiel("los"); gross("Los!"); break;
      case "startturbo": Ton.spiel("turbo"); melden("Guter Start", 1.2); break;
      case "driftStufe": if (ich) Ton.spiel("driftStufe", e.stufe); break;
      case "driftTurbo": case "trickTurbo": case "turbofeld": if (ich) { Ton.spiel("turbo"); ruettel(25); } break;
      case "trick": if (ich) Ton.spiel("trick"); break;
      case "landung": if (ich) { Ton.spiel("landung"); ruettel(30); } break;
      case "bande": if (ich) { Ton.spiel("bande", e.kraft); ruettel(20 + e.kraft * 60); } break;
      case "rempler": Ton.spiel("rempler"); ruettel(20); break;
      case "kiste": if (ich) Ton.spiel("kiste"); break;
      case "gadgetDa": if (ich) Ton.spiel("gadgetDa"); break;
      case "gadget": if (ich) Ton.spiel({ viertele: "turbo", bierkiste: "turbo", maultasche: "platsch", brezel: "wurf", kehrwoche: "wurf", spaetzle: "platsch", stau: "hupe", haeusle: "haus" }[e.id]); if (ich && e.id === "stau") melden("Stau auf allen Spuren"); break;
      case "treffer":
        if (ich) { Ton.spiel("treffer"); ruettel([60, 40, 90]); melden({ brezel: `Brezel von ${von}`, maultasche: e.von === sp ? "Eigene Maultasche" : `Maultasche von ${von}`, kehrwoche: `Kehrwoche. ${von} hat gefegt`, haeusle: `${von} fährt im Häusle durch`, enten: "Enten haben Vorfahrt", faesser: "Vom Weinfass erwischt", wildschweine: "Wildwechsel" }[e.grund]); }
        else if (e.von === sp) { Ton.spiel("treffer"); melden({ brezel: `Brezel trifft ${name}`, maultasche: `${name} rutscht auf deiner Maultasche aus`, kehrwoche: `${name} wird weggefegt`, haeusle: `${name} geht aus dem Weg` }[e.grund] || "Treffer"); }
        else if (e.kart.f.schlusslicht && ["enten", "faesser", "wildschweine"].includes(e.grund) && Math.random() < 0.5) melden(`${name} übersieht ${{ enten: "die Enten", faesser: "ein Weinfass", wildschweine: "die Wildschweine" }[e.grund]}`, 1.4);
        break;
      case "knall": Ton.spiel("knall"); break;
      case "besenNah": if (ich) { warnen("Kehrwoche im Anflug", 1.6); Ton.spiel("alarm"); } break;
      case "imStau": if (ich) { melden(`${von} löst einen Stau aus`); Ton.spiel("hupe"); } break;
      case "bespritzt": if (ich) { spritzen(); Ton.spiel("platsch"); melden(`Spätzle von ${von}`); } break;
      case "abgeprallt": if (ich) Ton.spiel("rempler"); break;
      case "ueberrundet": if (ich) melden("Du wurdest überrundet"); else if (e.kart.f.schlusslicht) melden(`${name}: ${e.zahl}. Überrundung`, 1.8); break;
      case "runde": if (ich) { if (e.runde === R.runden) { Ton.spiel("letzte"); melden("Letzte Runde", 1.6); if (Ton.lauf) Ton.lauf.tempo = 1.14; } else { Ton.spiel("runde"); melden(zeitText(e.dauer), 1.3); } } break;
      case "ziel": if (ich) { zielZeit = 0.001; zustand = "ziel"; $("hud").classList.add("ruhig"); Ton.musikStopp(); Ton.spiel(e.platz <= 3 ? "sieg" : "verloren"); gross("Ziel!"); ruettel([40, 40, 40]); } break;
    }
  }
  R.ereignisse.length = 0;
}

function endstand() {
  const L = R.ergebnis(), ich = L.findIndex((e) => e.kart === R.spieler), erste = L[0], e = L[ich], schl = `${Wahl.strecke}-${R.runden}`, alt = (Merk.d.rekorde = Merk.d.rekorde || {})[schl]; let neu = false; if (!alt || e.zeit < alt.zeit) { Merk.d.rekorde[schl] = { zeit: e.zeit, fahrer: e.kart.f.id }; neu = true; Merk.sichern(); } rekordeZeigen();
  $("e-titel").textContent = `Platz ${ich + 1} in ${STRECKEN.find((s) => s.id === Wahl.strecke).name}`; $("e-rekord").textContent = (neu ? "Neue Bestzeit " : "Bestzeit ") + zeitText(Merk.d.rekorde[schl].zeit) + (e.beste ? `, schnellste Runde ${zeitText(e.beste)}` : "");
  const T0 = $("tabelle"); T0.textContent = ""; L.forEach((x, i) => { const li = document.createElement("li"); if (i === ich) li.className = "ich"; const n = document.createElement("b"); n.textContent = x.name; const p = document.createElement("b"); p.textContent = i + 1; const z = document.createElement("span"); z.textContent = x.ueberrundet ? `${x.ueberrundet}× überrundet` : i ? `+${(x.zeit - erste.zeit).toFixed(2).replace(".", ",")}` : zeitText(x.zeit); li.append(p, rundesBild(x.kart.f, 96), n, z); T0.append(li); });
  const letzter = L[L.length - 1].kart.f; buehne.zeigePodest(L.map((x) => x.kart.f), L.length > 3 ? letzter : null); zeige("ende"); Ton.fahrt(null, false); Ton.musikStart("menue");
}

// ─────────────── Bildschleife ───────────────
/* Güte: startet hoch und geht von selbst herunter, wenn das Gerät nicht nachkommt */
const Guete = { stufe: klemme(+FRAGE.get("guete") || 0, 0, 4), summe: 0, n: 0, fest: FRAGE.has("guete"), faktor: [2, 1.5, 1.5, 1.15, 0.85], pruefen(dt) { if (this.fest || dt > 0.2) return; this.summe += dt; if (++this.n < 75) return; const s = this.summe / this.n; this.summe = this.n = 0; if (s > 0.0225 && this.stufe < 4) { this.stufe++; if (A) A.welt.schatten(this.stufe < 2); groesse(); } } };
function groesse() { const b = innerWidth, h = innerHeight; zeichner.setPixelRatio(Math.min(devicePixelRatio || 1, Guete.faktor[Guete.stufe])); zeichner.setSize(b, h, false); if (A) A.format(b, h); if (R && R.spieler) karteVorbereiten(); }
let vorher = 0;
function schritte(dt) { rest = Math.min(rest + dt, 0.12); while (rest >= DT) { for (const k of R.karts) A.merken(k); R.schritt(zustand === "rennen" ? Ein.lesen() : null); ereignisseVerteilen(); rest -= DT; } }
function bild(ms) {
  requestAnimationFrame(bild); const dt = Math.min(0.1, (ms - vorher) / 1000 || 0.016), roh = (ms - vorher) / 1000; vorher = ms; if (zustand === "lade" || zustand === "pause" || TEST_LAUF.halt) return; einBild(dt); if (zustand === "rennen") Guete.pruefen(roh);
}
function einBild(dt) {
  const verh = innerWidth / innerHeight, hoch = verh < 1;
  if (zustand === "fahrer" || zustand === "ende") { buehne.bild(dt, verh, zustand === "fahrer" ? (hoch ? [0, 0.2] : [-0.24, 0.08]) : hoch ? [0, 0.27] : [0.23, -0.06]); zeichner.render(buehne.szene, buehne.kamera); return; }
  if (!A) return;
  if (zustand === "flug") { flug += dt / 6; A.kameraFlug(Math.min(0.999, flug)); A.bild(dt, 1, {}); if (flug >= 1) { zeige("rennen"); $("h-schild").classList.remove("da"); A.kameraHinten(0, true); } }
  else if (vorfuehrung) { schritte(dt); A.bild(dt, rest / DT, { folge: 2 }); A.kameraFern(dt, A.karts[Math.floor(A.t / 9) % A.karts.length]); }
  else {
    schritte(dt); A.bild(dt, rest / DT); const k = R.spieler;
    if (zustand === "ziel") { zielZeit += dt; A.kameraFern(dt, A.karts.find((a) => a.k === k), "ziel"); if (zielZeit > 4.2) { endstand(); return; } } else A.kameraHinten(dt);
    Ton.fahrt(k, zustand === "rennen" && R.zeit > -3.5); if (k.aufCurb && k.v > 6) { const b = Math.floor(k.s / 2); if (b !== letzteBlock) { letzteBlock = b; Ton.spiel("curb", b); ruettel(9); } } anzeige(dt);
  }
  zeichner.render(A.szene, A.kamera);
}

// ─────────────── Start ───────────────
const TEST_LAUF = { halt: false };
async function start() {
  try { zeichner = new T.WebGLRenderer({ canvas: $("bild"), antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: FRAGE.has("test") }); } catch (e) { $("lade").innerHTML = "<h2 style='text-align:center;padding:24px'>Dieses Gerät kann kein 3D im Browser darstellen (WebGL fehlt).</h2>"; return; }
  await Promise.all([600, 700, 800].map((g) => document.fonts.load(`${g} 20px "Barlow Condensed"`))).catch(() => { /* Ersatzschrift genügt */ });
  bilder = gadgetBilder(zeichner); zeichner.shadowMap.enabled = true; zeichner.shadowMap.type = T.PCFShadowMap; buehne = new Buehne(); buehne.szene.background = farbe("#0f5ab8");
  menuesBauen(); eingabeAnbinden(); addEventListener("resize", groesse); vorfuehren(); zeige("titel"); requestAnimationFrame(bild);
}
start();
if (FRAGE.has("test")) window.TEST = { lauf: TEST_LAUF, get R() { return R; }, get A() { return A; }, get zustand() { return zustand; }, Wahl, Ein, Guete, einBild, zeige, rennenLaden, autopilot, ueberspringen() { flug = 1; }, /* spult das Rennen ohne Bild vor; der Autopilot lenkt */ vor(sek, koennen) { for (let i = 0; i < sek * 60 && zustand === "rennen"; i++) { for (const k of R.karts) A.merken(k); R.schritt(autopilot(R, R.spieler, koennen === undefined ? 1 : koennen)); ereignisseVerteilen(); } A.bild(0, 1); A.kameraHinten(0, true); } };
