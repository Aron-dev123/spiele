"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – Rennlogik
   Rechnet das Rennen in festen Schritten von 1/60 s, ganz ohne Grafik. Dadurch
   lässt sie sich auch in Node durchspielen (siehe tools/stuggi-kart.test.js).

   Zwei Arten von Karts:
   - Spieler: freie Fahrt mit Lenken, Driften, Springen
   - Computer: folgt der Ideallinie, Tempo je nach Skill und Stufe
   Was passiert (Treffer, Turbo, Überrundung …), landet in rennen.ereignisse und
   wird von Grafik, Ton und Anzeige abgeholt.
   ════════════════════════════════════════════════════════════════════════════ */
if (typeof module !== "undefined") { Object.assign(globalThis, require("./config.js"), require("./strecken.js")); }

const DT = 1 / 60, SCHWERKRAFT = 34, KART_RADIUS = 1.15;
const DRIFT_STUFEN = [{ ab: 0.65, turbo: 0.6 }, { ab: 1.35, turbo: 1.1 }, { ab: 2.3, turbo: 1.8 }];
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const winkel = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function zufallAus(saat) { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Rennen {
  /* felder: Liste aus FAHRER in Startreihenfolge; spieler: id oder null (nur Computer) */
  constructor({ strecke, fahrer, spieler, stufe, runden, saat }) {
    this.S = strecke; this.stufe = STUFEN[stufe] || STUFEN.mittel; this.runden = runden; this.zufall = zufallAus(saat || 1);
    this.zeit = -3.999; this.phase = "start"; this.ereignisse = []; this.dinge = []; this.dingNr = 0; this.sperre = {}; this.zieleinlauf = 0;
    for (const k of strecke.kisten) { k.da = true; k.t = 0; }
    this.gefahren = strecke.gefahren.map((g) => ({ ...g, d: 0, richtung: 1 }));
    this.karts = fahrer.map((f, i) => this.kartBauen(f, i, f.id === spieler));
    this.spieler = this.karts.find((k) => k.mensch) || null;
    this.rangliste = this.karts.slice(); this.ordnen();
  }

  kartBauen(f, platz, mensch) {
    const S = this.S, s = S.laenge - 6 - platz * 3.6, d = platz % 2 ? 2.6 : -2.6, z = this.zufall;
    const p = weltPunkt(S, s, d, {});
    const form = (z() + z() + z() - 1.5) * 0.008;   // Tagesform
    return {
      f, mensch, platz, x: p.x, z: p.z, y: bodenHoehe(S, s, d), vy: 0, boden: true, luft: 0,
      h: Math.atan2(p.tx, p.tz), v: 0, lenk: 0, gier: 0, i: p.i, s, d, vd: 0, runde: -1, weg: s - S.laenge,
      drift: 0, driftLadung: 0, driftStufe: 0, driftTaste: false, trick: false,
      turbo: 0, turboStark: 1, dreher: 0, schutz: 0, haus: 0, langsam: 0, spaetzle: 0, gelaende: false, aufCurb: false, amRand: false,
      gadget: null, wuerfel: 0, warte: 2, falsch: 0, rang: platz + 1, ziel: 0, ueberrundet: 0, runden: [], rundeStart: 0,
      tempo: this.stufe.tempo * (1 - (10 - f.skill) * REGELN.skillSchritt) + form, spur: (z() - 0.5) * 3.2, phase: z() * 9, startTurbo: mensch ? -1 : z() < f.skill / 14 ? 1 : 0,
    };
  }

  melde(art, kart, mehr) { this.ereignisse.push(Object.assign({ art, kart }, mehr)); }

  schritt(ein) {
    const alt = this.zeit; this.zeit += DT;
    if (this.zeit < 0) {
      const a = Math.ceil(-alt), b = Math.ceil(-this.zeit); if (b < a && b >= 1 && b <= 3) this.melde("zaehler", null, { zahl: b });
      if (this.spieler && ein) { if (ein.drift && !this.spieler.driftTaste) this.spieler.startTurbo = this.zeit; this.spieler.driftTaste = !!ein.drift; }
      for (const g of this.gefahren) this.gefahrBewegen(g);
      return;
    }
    if (this.phase === "start") {
      this.phase = "rennen"; this.melde("los");
      for (const k of this.karts) {
        const gut = k.mensch ? k.startTurbo > -0.45 && k.startTurbo !== -1 : k.startTurbo === 1;
        if (gut) { k.turbo = 0.9; k.turboStark = 1; if (k.mensch) this.melde("startturbo", k); }
      }
    }
    for (const K of this.S.kisten) if (!K.da && (K.t -= DT) <= 0) K.da = true;
    for (const g of this.gefahren) this.gefahrBewegen(g);
    for (const k in this.sperre) this.sperre[k] -= DT;
    for (const k of this.karts) {
      this.zeitgeber(k);
      if (k.mensch) this.fahreMensch(k, ein || {}); else this.fahreComputer(k);
      this.unterwegs(k); this.aufsammeln(k);
    }
    this.beruehrungen(); this.dingeBewegen(); this.ordnen();
  }

  gefahrBewegen(g) {
    const t = (((this.zeit / g.dauer + g.versatz) % 2) + 2) % 2, weite = this.S.w + 3.5, vor = t < 1, u = vor ? t : 2 - t, e = klemme((u - 0.12) / 0.76, 0, 1);
    g.d = -weite + 2 * weite * e; g.richtung = vor ? 1 : -1; g.laeuft = e > 0 && e < 1;
  }

  zeitgeber(k) {
    for (const n of ["turbo", "dreher", "schutz", "haus", "langsam", "spaetzle"]) if (k[n] > 0) { k[n] -= DT; if (k[n] <= 0) { k[n] = 0; if (n === "haus") this.melde("hausWeg", k); } }
    if (k.wuerfel > 0 && (k.wuerfel -= DT) <= 0) { k.wuerfel = 0; k.gadget = this.gadgetZiehen(k); k.warte = this.stufe.geduld * (0.4 + this.zufall() * 1.2); this.melde("gadgetDa", k); }
  }

  // ─────────────── Spieler ───────────────
  fahreMensch(k, ein) {
    const S = this.S, V = REGELN.hoechsttempo, wehrlos = k.dreher > 0;
    const will = wehrlos ? 0 : klemme(ein.lenk || 0, -1, 1);
    k.lenk += (will - k.lenk) * Math.min(1, DT * (Math.abs(will) > Math.abs(k.lenk) ? 9 : 14));
    // Drift: Taste + Einlenken → Hüpfer → Schräglage; je länger, desto mehr Turbo
    const taste = !!ein.drift && !wehrlos, gedrueckt = taste && !k.driftTaste; k.driftTaste = !!ein.drift;
    if (gedrueckt && k.boden && !k.drift) { k.vy = 4.6; k.boden = false; k.huepf = true; k.luft = 0; }
    if (gedrueckt && !k.boden && !k.huepf && k.luft > 0.08 && !k.trick) { k.trick = true; this.melde("trick", k); }
    if (taste && !k.drift && k.v > 13 && Math.abs(will) > 0.25 && (k.boden || k.huepf) && !k.trick) { k.drift = Math.sign(will); k.driftLadung = 0; k.driftStufe = 0; this.melde("driftAn", k); }
    if (k.drift) {
      const innen = will * k.drift;
      if (k.boden && !k.gelaende) k.driftLadung += DT * (0.8 + 0.45 * Math.max(0, innen));
      const st = DRIFT_STUFEN.filter((d) => k.driftLadung >= d.ab).length;
      if (st > k.driftStufe) { k.driftStufe = st; this.melde("driftStufe", k, { stufe: st }); }
      if (!taste || k.v < 9 || wehrlos) { if (k.driftStufe && !wehrlos && k.v >= 9) { this.turboGeben(k, DRIFT_STUFEN[k.driftStufe - 1].turbo, 1); this.melde("driftTurbo", k, { stufe: k.driftStufe }); } k.drift = 0; k.driftLadung = 0; k.driftStufe = 0; this.melde("driftAus", k); }
    }
    // Längs
    let vmax = V; if (k.turbo > 0) vmax *= 1.3 * k.turboStark; else if (k.gelaende) vmax *= 0.56;
    if (k.langsam > 0) vmax *= 0.5; if (k.haus > 0) vmax *= 1.06;
    if (!k.drift) vmax *= 1 - 0.07 * Math.abs(k.lenk); else vmax *= 0.99;
    if (wehrlos) k.v += (0 - k.v) * DT * 3.2;
    else if (ein.bremse) k.v = k.v > 0.5 ? k.v - 46 * DT : Math.max(-9, k.v - 14 * DT);
    else if (k.v < vmax) k.v = Math.min(vmax, k.v + (k.turbo > 0 ? 62 : 6 + 25 * (1 - Math.max(0, k.v) / vmax)) * DT);
    else k.v = Math.max(vmax, k.v - 26 * DT);
    // Quer
    const griff = klemme(Math.abs(k.v) / 12, 0, 1) * (k.v < 0 ? -1 : 1), innen = k.drift ? k.lenk * k.drift : 0;
    const dreh = k.drift ? k.drift * (1.12 + 0.86 * innen) : k.lenk * (1.62 - 0.32 * klemme(k.v / V, 0, 1.3));
    k.gier += (dreh * griff - k.gier) * Math.min(1, DT * 12);
    if (!wehrlos) k.h -= k.gier * DT * (k.boden || k.huepf ? 1 : 0.35);
    // Lenkhilfe: auf Leicht zieht das Kart sanft zurück Richtung Fahrbahn
    const richt = Math.atan2(S.tx[k.i], S.tz[k.i]), ab = winkel(k.h - richt);
    if (this.stufe === STUFEN.leicht && !k.drift && Math.abs(k.d) > S.w * 0.62 && Math.sign(-ab) === Math.sign(k.d) && Math.abs(ab) < 1.2) k.h -= ab * DT * 1.6;
    const weg = k.h + k.drift * 0.13;
    k.x += Math.sin(weg) * k.v * DT; k.z += Math.cos(weg) * k.v * DT;
    this.verorten(k);
    // Bande
    const g = S.grenze[k.i] - KART_RADIUS * 0.6; k.amRand = false;
    if (Math.abs(k.d) > g) {
      const seite = Math.sign(k.d), zu = Math.abs(k.d) - g, quer = Math.sin(ab) * -seite * k.v;   // Tempo gegen die Bande
      k.x -= S.nx[k.i] * seite * zu; k.z -= S.nz[k.i] * seite * zu; k.d = seite * g; k.amRand = true;
      const stoss = klemme(quer / V, 0, 1); if (stoss > 0.12) { this.melde("bande", k, { kraft: stoss }); k.v *= 1 - 0.55 * stoss; if (k.drift) { k.drift = 0; k.driftLadung = 0; k.driftStufe = 0; this.melde("driftAus", k); } }
      k.h -= ab * Math.min(1, DT * (3 + 6 * stoss)); if (stoss > 0.05) k.h -= Math.sign(ab || 1) * 0.02;
    }
    k.falsch = Math.abs(ab) > 2 && k.v > 4 ? k.falsch + DT : 0;
    this.hoehe(k);
    if ((ein.gadget || k.nachhaltig) && k.gadget && !wehrlos) { this.gadgetNutzen(k); }
  }

  /* sucht die nächste Stelle der Mittellinie rund um die letzte bekannte */
  verorten(k) {
    const S = this.S, n = S.n; let best = 1e9, bi = k.i;
    for (let o = -10; o <= 10; o++) { const i = (k.i + o + n) % n, q = (k.x - S.x[i]) ** 2 + (k.z - S.z[i]) ** 2; if (q < best) { best = q; bi = i; } }
    const dx = k.x - S.x[bi], dz = k.z - S.z[bi]; k.i = bi;
    const s = bi * S.ds + klemme(dx * S.tx[bi] + dz * S.tz[bi], -1, 1); k.d = dx * S.nx[bi] + dz * S.nz[bi];
    this.fortschritt(k, s);
  }

  fortschritt(k, s) {
    const L = this.S.laenge; s = ((s % L) + L) % L; const alt = k.s; k.s = s;
    if (alt > L * 0.75 && s < L * 0.25) {
      k.runde++;
      if (k.runde > 0 && k.runde > k.runden.length) { k.runden.push(this.zeit - k.rundeStart); k.rundeStart = this.zeit; if (k.runde < this.runden) this.melde("runde", k, { runde: k.runde + 1, dauer: k.runden[k.runden.length - 1] }); }
      if (k.runde >= this.runden && !k.ziel) { k.ziel = this.zeit; k.einlauf = ++this.zieleinlauf; if (k === this.spieler) { k.mensch = false; k.tempo = 0.86; k.drift = 0; k.gadget = null; this.phase = "ziel"; } this.melde("ziel", k, { platz: k.einlauf }); }
    } else if (alt < L * 0.25 && s > L * 0.75) k.runde--;
    k.weg = k.runde * L + s;
  }

  hoehe(k) {
    const g = bodenHoehe(this.S, k.s, k.d), alt = k.bodenAlt === undefined ? g : k.bodenAlt, steig = klemme((g - alt) / DT, -14, 14);
    k.bodenAlt = g; k.vy -= SCHWERKRAFT * DT; let y = k.y + k.vy * DT;
    if (y <= g || (k.boden && k.vy - steig < 2.6)) {
      if (!k.boden) {
        if (!k.huepf && k.luft > 0.25) { this.melde("landung", k, { luft: k.luft }); if (k.trick) { this.turboGeben(k, 0.8, 1); this.melde("trickTurbo", k); } }
        k.luft = 0; k.huepf = false; k.trick = false;
      }
      y = g; k.vy = steig; k.boden = true;
    } else { if (k.boden) this.melde("absprung", k); k.boden = false; k.luft += DT; }
    k.y = y;
  }

  // ─────────────── Computer ───────────────
  fahreComputer(k) {
    const S = this.S, V = REGELN.hoechsttempo, st = this.stufe, wehrlos = k.dreher > 0, kr = S.k[k.i], sp = this.spieler, L = S.laenge;
    let vmax = V * k.tempo * (1 + 0.011 * Math.sin(this.zeit * 0.31 + k.phase * 7));
    vmax *= 1 - Math.min(0.09, Math.abs(kr) * 1.5);
    if (k.f.schlusslicht && k !== sp) {
      // Schlusslicht: fährt so, dass der Abstand zum Führenden stetig wächst
      const vorn = Math.min(this.vorne(), this.runden * L + 80), ziel = vorn * REGELN.schlusslichtTempo + 6;
      vmax = V * st.tempo * REGELN.schlusslichtTempo * klemme(1 + (ziel - k.weg) * 0.006, 0.55, 1.12);
      if (this.zeit < 2.5) vmax *= 0.8;
    } else if (sp && sp !== k && !sp.ziel) {
      const voraus = (k.weg - sp.weg) / 120; vmax *= voraus > 0 ? 1 - st.bremse * klemme(voraus - 0.15, 0, 1) : 1 + st.sog * klemme(-voraus - 0.15, 0, 1);
    }
    if (k.turbo > 0) vmax = Math.max(vmax * 1.24, vmax + 5); if (k.langsam > 0) vmax *= 0.5; if (k.spaetzle > 0) vmax *= 0.95; if (k.haus > 0) vmax *= 1.05;
    if (wehrlos) k.v += (0 - k.v) * DT * 3.2;
    else if (k.v < vmax) k.v = Math.min(vmax, k.v + (k.turbo > 0 ? 55 : 6 + 26 * (1 - k.v / vmax)) * DT);
    else k.v = Math.max(vmax, k.v - 26 * DT);
    // Spur: Ideallinie voraus, eigene Vorliebe, Hindernissen ausweichen
    const vor = (k.i + Math.round(k.v * 0.35 / S.ds)) % S.n, rand = Math.min(S.w, S.grenze[vor]) - 1.6;
    let ziel = S.linie[vor] * 0.92 + k.spur; if (k.spaetzle > 0) ziel += Math.sin(this.zeit * 5 + k.phase) * 3.5; if (k.f.schlusslicht) ziel += Math.sin(this.zeit * 1.3) * 2.2;
    const meide = (s, d, weit, breit) => { let o = s - k.s; if (o < -L / 2) o += L; if (o > L / 2) o -= L; if (o > 0 && o < weit && Math.abs(d - k.d) < breit) { const seite = k.d === d ? (ziel > d ? 1 : -1) : Math.sign(k.d - d); let z = d + seite * breit; if (Math.abs(z) > rand) z = d - seite * breit; ziel = z; } };
    const klug = k.f.skill / 10;
    for (const o of this.karts) if (o !== k && o.v < k.v - 1) meide(o.s, o.d, 13, 2.5);
    if (!k.f.schlusslicht) { for (const D of this.dinge) if (D.typ === "maultasche" && ((D.nr * 7 + k.platz * 13) % 10) / 10 < 0.35 + klug * 0.55) meide(D.s, D.d, 16, 2.3); for (const g of this.gefahren) meide(g.s, g.d, 22, 4); }
    ziel = klemme(ziel, -rand, rand);
    const willVd = wehrlos ? 0 : klemme((ziel - k.d) * 2.4, -7.5, 7.5) * klemme(k.v / 14, 0, 1);
    k.vd += (willVd - k.vd) * Math.min(1, DT * 6); k.d += k.vd * DT;
    const g = S.grenze[k.i] - 0.8; k.d = klemme(k.d, -g, g);
    const ds = k.v * DT / Math.max(0.5, 1 - kr * k.d); this.fortschritt(k, k.s + ds);
    const p = weltPunkt(S, k.s, k.d, k._p || (k._p = {})); k.x = p.x; k.z = p.z; k.i = p.i;
    const hz = Math.atan2(p.tx, p.tz) - Math.atan2(k.vd, Math.max(6, k.v)); k.h = hz;
    k.gier = klemme(kr * k.v, -2, 2); k.lenk = klemme(k.gier / 1.3 + k.vd * 0.08, -1, 1);
    k.drift = Math.abs(kr) > 1 / 34 && k.v > 20 && k.boden && !wehrlos ? Math.sign(kr) : 0;
    this.hoehe(k); if (!k.boden && k.luft > 0.1 && !k.trick && !k.huepf && k.f.skill >= 7) k.trick = true;
    // Gadget einsetzen
    if (k.gadget && !wehrlos && this.phase !== "start" && !k.ziel) { k.warte -= DT; if (k.warte <= 0 && this.lohntSich(k)) { this.gadgetNutzen(k); k.warte = k.gadget ? 1.6 + this.zufall() * 2 : 0; } }
  }

  vorne() { let m = -1e9; for (const k of this.karts) if (k.weg > m) m = k.weg; return m; }

  lohntSich(k) {
    const L = this.S.laenge, naechster = (richtung) => { let b = 1e9; for (const o of this.karts) if (o !== k) { let q = (o.s - k.s) * richtung; q = ((q % L) + L) % L; if (q < b) b = q; } return b; };
    switch (k.gadget.id) {
      case "viertele": case "bierkiste": return Math.abs(this.S.k[k.i]) < 1 / 60;
      case "maultasche": return naechster(-1) < 26 || k.warte < -6;
      case "brezel": return k.rang > 1 && naechster(1) < 70 || k.warte < -8;
      case "kehrwoche": case "stau": case "spaetzle": return k.rang > 1;
      default: return true;
    }
  }

  // ─────────────── gemeinsame Regeln ───────────────
  turboGeben(k, dauer, stark) { k.turbo = Math.max(k.turbo, dauer); k.turboStark = stark; }

  unterwegs(k) {
    const S = this.S, ad = Math.abs(k.d);
    k.gelaende = k.boden && ad > S.w + 1.1; k.aufCurb = k.boden && S.curb[k.i] === 1 && ad > S.w - 0.9 && ad < S.w + 1.4;
    if (!k.boden) return;
    for (const T of S.turbo) { const o = k.s - T.s; if (o >= 0 && o < T.laenge && Math.abs(k.d - T.d) < T.breite / 2 + 0.4) { if (k.turbo < 0.7) this.melde("turbofeld", k); this.turboGeben(k, 0.95, 1); } }
    if (k.haus > 0) return;
    for (const g of this.gefahren) { if (!g.laeuft) continue; const o = k.s - g.s; if (Math.abs(o) < 1.9 && Math.abs(k.d - g.d) < (g.typ === "faesser" ? 1.9 : 2.3)) { if (k.mensch || k.f.schlusslicht || this.zufall() < 0.12) this.umwerfen(k, 1.1, g.typ); } }
  }

  umwerfen(k, dauer, grund, von) {
    if (k.haus > 0) { this.melde("abgeprallt", k, { grund }); return false; }
    if (k.schutz > 0 || k.dreher > 0 || k.ziel) return false;
    k.dreher = k.mensch ? dauer : dauer * (1.25 - k.f.skill * 0.05); k.schutz = k.dreher + 1.8; k.turbo = 0; if (k.drift) this.melde("driftAus", k); k.drift = 0; k.driftLadung = 0; k.driftStufe = 0;
    this.melde("treffer", k, { grund, von }); return true;
  }

  aufsammeln(k) {
    for (const K of this.S.kisten) {
      if (!K.da) continue; let o = Math.abs(k.s - K.s); if (o > this.S.laenge / 2) o = this.S.laenge - o;
      if (o < 1.7 && Math.abs(k.d - K.d) < 1.75 && k.y - bodenHoehe(this.S, K.s, K.d) < 2.6) { K.da = false; K.t = 4; this.melde("kiste", k, { kiste: K }); if (!k.gadget && !k.wuerfel && !k.ziel) k.wuerfel = k.mensch ? 1.15 : 0.8; }
    }
  }

  gadgetZiehen(k) {
    const r = (k.rang - 1) / Math.max(1, this.karts.length - 1), los = []; let summe = 0;
    for (const id in GADGETS) { let g = GADGETS[id].gewicht(r); if (this.sperre[id] > 0) g = 0; if (g > 0) { summe += g; los.push([id, g]); } }
    let w = this.zufall() * summe, id = los[0][0]; for (const [n, g] of los) { w -= g; if (w <= 0) { id = n; break; } }
    if (REGELN.maxTraeger[id]) this.sperre[id] = REGELN.maxTraeger[id];
    return { id, n: GADGETS[id].anzahl };
  }

  gadgetNutzen(k) {
    const id = k.gadget.id; if (--k.gadget.n <= 0) k.gadget = null;
    this.melde("gadget", k, { id });
    if (id === "viertele") this.turboGeben(k, 1.5, 1.04);
    else if (id === "bierkiste") this.turboGeben(k, 1.25, 1.04);
    else if (id === "haeusle") k.haus = 7;
    else if (id === "maultasche") this.ding("maultasche", k, k.s - 3.2, k.d);
    else if (id === "brezel") this.ding("brezel", k, k.s + 2.6, k.d);
    else if (id === "kehrwoche") { const ziel = this.rangliste.find((o) => o !== k && !o.ziel); if (ziel) this.ding("kehrwoche", k, k.s + 2, k.d, ziel); }
    else if (id === "stau") { for (const o of this.karts) if (o !== k && !o.ziel && !(o.haus > 0)) { o.langsam = o.mensch ? 2.6 : 3; if (o.drift && o.mensch) { o.drift = 0; o.driftLadung = 0; o.driftStufe = 0; this.melde("driftAus", o); } this.melde("imStau", o, { von: k }); } }
    else if (id === "spaetzle") { for (const o of this.karts) if (o !== k && !o.ziel && o.weg > k.weg && !(o.haus > 0)) { o.spaetzle = 5; this.melde("bespritzt", o, { von: k }); } }
  }

  ding(typ, von, s, d, ziel) {
    const L = this.S.laenge; s = ((s % L) + L) % L; const g = this.S.w + 3, D = { nr: ++this.dingNr, typ, von, s, d: klemme(d, -g, g), t: 0, ziel: ziel || null, x: 0, y: 0, z: 0, hoch: 0 };
    if (typ === "brezel") { let b = 75; for (const o of this.karts) if (o !== von) { let q = o.s - von.s; q = ((q % L) + L) % L; if (q > 1 && q < b) { b = q; D.ziel = o; } } }
    if (typ === "maultasche" && this.dinge.filter((x) => x.typ === typ).length > 14) this.dinge.splice(this.dinge.findIndex((x) => x.typ === typ), 1);
    this.dinge.push(D); this.dingOrt(D); return D;
  }
  dingOrt(D) { const p = weltPunkt(this.S, D.s, D.d, D._p || (D._p = {})); D.x = p.x; D.z = p.z; D.i = p.i; D.y = bodenHoehe(this.S, D.s, D.d) + D.hoch; D.h = Math.atan2(p.tx, p.tz); }

  dingeBewegen() {
    const L = this.S.laenge, bleibt = [];
    for (const D of this.dinge) {
      D.t += DT; let weg = false;
      if (D.typ === "brezel") {
        D.s = (D.s + 57 * DT) % L;
        if (D.ziel) { let q = D.ziel.s - D.s; if (q < -L / 2) q += L; if (q > L / 2) q -= L; if (q < -4) D.ziel = null; else if (q < 45) D.d += klemme((D.ziel.d - D.d) * 7, -16, 16) * DT; else D.d += (this.S.linie[D.i] - D.d) * DT * 1.5; }
        else D.d += (this.S.linie[D.i] - D.d) * DT;
        if (D.t > 5) weg = true;
      } else if (D.typ === "kehrwoche") {
        const z = D.ziel; if (!z || z.ziel) weg = true;
        else {
          let q = z.s - D.s; q = ((q % L) + L) % L; if (q > L - 6) q = 0;
          const tempo = Math.max(78, q / 4); if (q > 1.5) D.s = (D.s + Math.min(q, tempo * DT)) % L;
          D.d += (z.d - D.d) * Math.min(1, DT * 4); D.hoch += ((q > 22 ? 6 : 2.4) - D.hoch) * DT * 4;
          if (!D.nah && q < 85) { D.nah = true; this.melde("besenNah", z); }
          if (q <= 2 && D.t > 0.8) { this.melde("knall", z, { x: D.x, y: D.y, z: D.z }); this.umwerfen(z, 1.6, "kehrwoche", D.von); weg = true; }
        }
      } else if (D.t > 90) weg = true;
      if (weg) continue;
      this.dingOrt(D);
      if (D.typ !== "kehrwoche") for (const k of this.karts) {
        if (k === D.von && D.t < 0.7) continue;
        let o = Math.abs(k.s - D.s); if (o > L / 2) o = L - o;
        if (o < 1.7 && Math.abs(k.d - D.d) < 1.65 && k.y - D.y < 1.6 && !k.ziel) {
          if (D.typ === "maultasche" && !k.mensch && !k.f.schlusslicht && this.zufall() < k.f.skill * 0.05) { weg = true; break; }
          this.umwerfen(k, D.typ === "brezel" ? 1.35 : 1.2, D.typ, D.von); weg = true; break;
        }
      }
      if (!weg) bleibt.push(D); else this.melde("dingWeg", null, { ding: D });
    }
    this.dinge = bleibt;
  }

  beruehrungen() {
    const K = this.karts, L = this.S.laenge;
    for (let a = 0; a < K.length; a++) for (let b = a + 1; b < K.length; b++) {
      const p = K[a], q = K[b], dx = q.x - p.x, dz = q.z - p.z, r2 = dx * dx + dz * dz; if (r2 > (2 * KART_RADIUS) ** 2 || Math.abs(p.y - q.y) > 1.6) continue;
      const r = Math.sqrt(r2) || 0.01, tief = 2 * KART_RADIUS - r;
      if (p.haus > 0 && !(q.haus > 0)) this.umwerfen(q, 1.2, "haeusle", p); else if (q.haus > 0 && !(p.haus > 0)) this.umwerfen(p, 1.2, "haeusle", q);
      const schub = (k, vx, vz, anteil) => { if (k.mensch) { k.x += vx * tief * anteil; k.z += vz * tief * anteil; this.verorten(k); } else { k.d += (vx * this.S.nx[k.i] + vz * this.S.nz[k.i]) * tief * anteil; } };
      const nx = dx / r, nz = dz / r; schub(p, -nx, -nz, 0.5); schub(q, nx, nz, 0.5);
      const mensch = p.mensch ? p : q.mensch ? q : null;
      if (mensch) { const o = mensch === p ? q : p, kraft = Math.abs(p.v - q.v); if (!(mensch.stossT > this.zeit)) { mensch.stossT = this.zeit + 0.4; this.melde("rempler", mensch, { anderer: o, kraft }); const vorn = (o.weg - mensch.weg) % L; if (vorn > 0 && mensch.v > o.v) { mensch.v -= (mensch.v - o.v) * 0.45; o.v = Math.min(REGELN.hoechsttempo * 1.1, o.v + 2.5); } } }
    }
  }

  ordnen() {
    this.rangliste.sort((a, b) => (a.ziel && b.ziel ? a.ziel - b.ziel : a.ziel ? -1 : b.ziel ? 1 : b.weg - a.weg));
    this.rangliste.forEach((k, i) => { k.rang = i + 1; });
    if (this.phase === "start") return;
    const L = this.S.laenge, vorn = Math.min(this.runden * L, this.vorne());
    if (this.gewertet) return; if (this.zieleinlauf) this.gewertet = true;   // Überrundungen zählen, bis der Erste im Ziel ist
    for (const k of this.karts) { const u = Math.floor((vorn - k.weg) / L); if (u > k.ueberrundet) { k.ueberrundet = u; this.melde("ueberrundet", k, { zahl: u }); } }
  }

  /* Endstand: Wer noch fährt, wird nach Strecke eingeordnet und hochgerechnet */
  ergebnis() {
    const L = this.S.laenge, ges = this.runden * L, V = REGELN.hoechsttempo;
    return this.rangliste.map((k) => { const schnitt = Math.max(k.weg / Math.max(1, this.zeit), 0.3 * V); return { kart: k, name: k.f.name, zeit: k.ziel || this.zeit + (ges - k.weg) / schnitt, geschaetzt: !k.ziel, ueberrundet: k.ueberrundet, beste: k.runden.length ? Math.min(...k.runden) : 0 }; });
  }
}

/* Fährt selbst: für Tests und als Vorführung im Hauptmenü. koennen 0 (Anfänger) bis 1 (sehr gut) */
function autopilot(R, k, koennen) {
  const S = R.S, vor = Math.round((8 + k.v * 0.32) / S.ds), i = (k.i + vor) % S.n, m = {}, L = S.linie[i];
  weltPunkt(S, i * S.ds, L, m); const soll = Math.atan2(m.x - k.x, m.z - k.z), ab = winkel(k.h - soll);
  let kv = 0; for (let o = 4; o < 34; o += 3) kv += S.k[(k.i + o) % S.n]; kv /= 10;
  const ein = { lenk: klemme(ab * 3.2, -1, 1), drift: false, bremse: false, gadget: false };
  if (koennen > 0.6) {
    if (k.drift) ein.drift = kv * k.drift > 0.006 && !(k.driftStufe >= 2 && kv * k.drift < 0.018); else ein.drift = Math.abs(kv) > 0.02 && Math.sign(ein.lenk) === Math.sign(kv) && Math.abs(ein.lenk) > 0.3;
    if (!k.boden && !k.huepf && !k.trick && k.luft > 0.12) ein.drift = !k.driftTaste;
  } else if (koennen < 0.35) ein.lenk = klemme(ab * 2 + Math.sin(R.zeit * 2.1) * 0.35, -1, 1);
  if (R.zeit > -0.25 && R.zeit < 0 && koennen > 0.6) ein.drift = true;
  if (k.gadget && Math.abs(kv) < 0.015 && R.zeit % 3 < 0.05) ein.gadget = true;
  return ein;
}

if (typeof module !== "undefined") module.exports = { Rennen, autopilot, DT };
