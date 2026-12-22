"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – Ton. Motor, Geräusche und Musik entstehen im Browser, es werden
   keine Tondateien geladen. Die drei Stücke sind für dieses Spiel geschrieben.
   ════════════════════════════════════════════════════════════════════════════ */
const Ton = {
  c: null, an: true, musikAn: true,
  start() {
    if (this.c) { if (this.c.state === "suspended") this.c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C();
    this.haupt = c.createGain(); this.haupt.gain.value = this.an ? 0.8 : 0; const k = c.createDynamicsCompressor(); this.haupt.connect(k); k.connect(c.destination);
    this.effekt = c.createGain(); this.effekt.gain.value = 0.9; this.effekt.connect(this.haupt); this.musik = c.createGain(); this.musik.gain.value = this.musikAn ? 0.3 : 0; this.musik.connect(this.haupt);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.rausch = n;
    // Motor
    const m = this.motor = { g: c.createGain(), f: c.createBiquadFilter(), a: c.createOscillator(), b: c.createOscillator() }; m.g.gain.value = 0; m.f.type = "lowpass"; m.f.frequency.value = 500; m.a.type = "sawtooth"; m.b.type = "square"; const mb = c.createGain(); mb.gain.value = 0.45; m.a.connect(m.f); m.b.connect(mb); mb.connect(m.f); m.f.connect(m.g); m.g.connect(this.effekt); m.a.start(); m.b.start();
    const q = this.quietsch = { g: c.createGain(), f: c.createBiquadFilter(), s: c.createBufferSource() }; q.s.buffer = n; q.s.loop = true; q.f.type = "bandpass"; q.f.frequency.value = 1500; q.f.Q.value = 5; q.g.gain.value = 0; q.s.connect(q.f); q.f.connect(q.g); q.g.connect(this.effekt); q.s.start();
  },
  schalten(an) { this.an = an; if (this.c) this.haupt.gain.setTargetAtTime(an ? 0.8 : 0, this.c.currentTime, 0.05); },
  musikSchalten(an) { this.musikAn = an; if (this.c) this.musik.gain.setTargetAtTime(an ? 0.3 : 0, this.c.currentTime, 0.1); },
  klang(f, d, o) { if (!this.c) return; o = Object.assign({ art: "square", laut: 0.2, zu: 0, nach: 0, ziel: this.effekt }, o); const c = this.c, t = (o.wann || c.currentTime) + o.nach, a = c.createOscillator(), g = c.createGain(); a.type = o.art; a.frequency.setValueAtTime(f, t); if (o.zu) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.zu), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.laut, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + d); a.connect(g); g.connect(o.ziel); a.start(t); a.stop(t + d + 0.03); },
  zisch(d, f, o) { if (!this.c) return; o = Object.assign({ laut: 0.25, zu: 0, nach: 0, Q: 1, art: "bandpass", ziel: this.effekt }, o); const c = this.c, t = (o.wann || c.currentTime) + o.nach, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; s.loop = true; b.type = o.art; b.Q.value = o.Q; b.frequency.setValueAtTime(f, t); if (o.zu) b.frequency.exponentialRampToValueAtTime(o.zu, t + d); g.gain.setValueAtTime(o.laut, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(b); b.connect(g); g.connect(o.ziel); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); },
  fahrt(k, an) {
    if (!this.c) return; const t = this.c.currentTime, v = Math.abs(k ? k.v : 0) / 33, gang = v < 0.35 ? v / 0.35 : v < 0.7 ? 0.45 + (v - 0.35) / 0.35 * 0.55 : 0.62 + (v - 0.7) * 0.75, f = 62 + gang * 92 + (k && k.turbo > 0 ? 34 : 0);
    this.motor.a.frequency.setTargetAtTime(f, t, 0.05); this.motor.b.frequency.setTargetAtTime(f * 0.502, t, 0.05); this.motor.f.frequency.setTargetAtTime(420 + v * 900, t, 0.06); this.motor.g.gain.setTargetAtTime(an ? 0.055 + v * 0.035 : 0, t, 0.06); this.quietsch.g.gain.setTargetAtTime(an && k && k.drift && k.boden ? 0.09 : 0, t, 0.05); this.quietsch.f.frequency.setTargetAtTime(1250 + (k ? k.driftStufe : 0) * 260 + Math.random() * 120, t, 0.05);
  },
  folge(l, d, o) { l.forEach((m, i) => this.klang(440 * 2 ** ((m - 69) / 12), (o && o.lang) || d * 1.7, Object.assign({ nach: i * d }, o))); },
  spiel(n, w) {
    switch (n) {
      case "tipp": this.klang(620, 0.07, { laut: 0.12 }); break;
      case "wahl": this.folge([72, 79], 0.06, { laut: 0.13 }); break;
      case "zaehler": this.klang(440, 0.22, { laut: 0.25 }); break;
      case "los": this.klang(880, 0.6, { laut: 0.28 }); this.klang(1318, 0.6, { laut: 0.12 }); break;
      case "turbo": this.zisch(0.6, 500, { zu: 3800, laut: 0.4 }); this.klang(180, 0.4, { art: "sawtooth", zu: 620, laut: 0.12 }); break;
      case "driftStufe": this.klang(560 + w * 240, 0.12, { art: "triangle", laut: 0.3 }); break;
      case "kiste": this.folge([76, 81, 84, 88], 0.045, { art: "triangle", laut: 0.24 }); break;
      case "wuerfel": this.klang(700 + Math.random() * 500, 0.04, { laut: 0.06 }); break;
      case "gadgetDa": this.folge([84, 91], 0.07, { art: "triangle", laut: 0.26 }); break;
      case "wurf": this.klang(300, 0.3, { art: "triangle", zu: 900, laut: 0.3 }); this.zisch(0.3, 1200, { zu: 3000, laut: 0.16 }); break;
      case "platsch": this.zisch(0.35, 900, { zu: 200, laut: 0.45, art: "lowpass" }); this.klang(170, 0.2, { art: "sine", zu: 70, laut: 0.4 }); break;
      case "treffer": this.klang(420, 0.6, { art: "sawtooth", zu: 60, laut: 0.26 }); this.zisch(0.4, 700, { laut: 0.35 }); break;
      case "knall": this.zisch(0.9, 900, { zu: 80, laut: 0.8, art: "lowpass" }); this.klang(110, 0.7, { art: "sine", zu: 36, laut: 0.6 }); break;
      case "bande": this.zisch(0.18, 420, { laut: 0.3 + w * 0.4, art: "lowpass" }); break;
      case "rempler": this.klang(150, 0.12, { art: "triangle", zu: 80, laut: 0.4 }); break;
      case "curb": this.klang(94 + (w % 2) * 14, 0.055, { art: "triangle", laut: 0.3 }); break;
      case "landung": this.klang(120, 0.16, { art: "sine", zu: 50, laut: 0.5 }); break;
      case "trick": this.folge([79, 84, 91], 0.05, { art: "square", laut: 0.1 }); break;
      case "hupe": for (const f of [392, 494]) { this.klang(f, 0.16, { art: "sawtooth", laut: 0.12 }); this.klang(f, 0.34, { art: "sawtooth", laut: 0.12, nach: 0.2 }); } break;
      case "haus": this.folge([60, 64, 67, 72], 0.05, { art: "triangle", laut: 0.28 }); break;
      case "alarm": for (let i = 0; i < 4; i++) this.klang(i % 2 ? 880 : 660, 0.12, { nach: i * 0.13, laut: 0.16 }); break;
      case "runde": this.folge([72, 76, 79], 0.09, { art: "triangle", laut: 0.28 }); break;
      case "letzte": this.folge([79, 79, 79, 84], 0.11, { laut: 0.16 }); break;
      case "sieg": this.folge([67, 72, 76, 79, 76, 79, 84], 0.13, { laut: 0.18, lang: 0.4 }); break;
      case "verloren": this.folge([67, 66, 65, 64], 0.24, { art: "triangle", laut: 0.3, lang: 0.4 }); break;
    }
  },

  // ─────────────── Musik ───────────────
  /* Melodie: Note:Schläge, r = Pause. Akkorde: einer pro Takt. */
  stuecke: {
    menue: { bpm: 116, takt: 4, art: "polka", akkorde: "C C F C G G C G C C F C G G C C", mel: "E5:1 G5:.5 E5:.5 C5:1 G4:1 E5:1 G5:.5 E5:.5 C5:2 A4:1 C5:.5 F5:.5 A5:1 F5:1 G5:1.5 E5:.5 C5:2 D5:1 G5:.5 D5:.5 B4:1 G4:1 D5:1 F5:.5 D5:.5 B4:2 C5:.5 E5:.5 G5:1 E5:1 C5:1 D5:1 G4:1 A4:1 B4:1 E5:1 G5:.5 E5:.5 C5:1 G4:1 E5:.5 F5:.5 G5:1 C6:2 A5:1 F5:1 C5:1 F5:1 E5:1 G5:1 C5:2 B4:.5 D5:.5 G5:1 D5:1 B4:1 A4:.5 B4:.5 D5:1 F5:2 E5:1 D5:1 C5:1 B4:1 C5:2 r:2" },
    wernau: { bpm: 158, takt: 4, art: "polka", akkorde: "G G D G C G D D G G D G C G D G Em Em C G Am Am D D", mel: "G5:.5 F#5:.5 G5:.5 A5:.5 B5:1 G5:1 D5:1 B5:1 G5:2 A5:.5 G5:.5 F#5:.5 A5:.5 D5:1 F#5:1 G5:1 B5:1 G5:2 E5:.5 G5:.5 C6:1 B5:.5 A5:.5 G5:1 D5:.5 G5:.5 B5:1 A5:.5 G5:.5 D5:1 F#5:1 A5:1 D6:1 C6:1 A5:2 r:1 D5:1 G5:.5 F#5:.5 G5:.5 A5:.5 B5:1 G5:1 D6:1 B5:1 G5:2 A5:.5 G5:.5 F#5:.5 A5:.5 D5:1 F#5:1 G5:1 B5:1 G5:2 E5:.5 G5:.5 C6:1 B5:.5 A5:.5 G5:1 B5:.5 A5:.5 G5:1 D5:2 A5:1 F#5:1 D5:1 F#5:1 G5:2 r:2 B5:1.5 G5:.5 E5:2 B5:.5 A5:.5 G5:.5 F#5:.5 E5:2 C6:1.5 G5:.5 E5:2 D5:1 G5:1 B5:2 C6:1 A5:.5 C6:.5 E6:1 C6:1 B5:.5 A5:.5 G5:1 A5:2 D5:.5 F#5:.5 A5:.5 D6:.5 C6:1 A5:1 F#5:1 A5:1 D6:2" },
    fellbach: { bpm: 176, takt: 3, art: "walzer", akkorde: "F F C C C C F F F F Bb Bb F C F F Bb Bb F F C C F F Gm Gm F Dm C C F F", mel: "C5:1 F5:1 A5:1 C6:2 A5:1 G5:1 A5:1 G5:1 E5:3 C5:1 E5:1 G5:1 Bb5:2 G5:1 A5:1 G5:1 F5:1 A5:3 C5:1 F5:1 A5:1 C6:2 A5:1 Bb5:1 A5:1 Bb5:1 D6:3 C6:1 A5:1 F5:1 G5:1 A5:1 G5:1 F5:3 r:3 D6:2 Bb5:1 F5:3 C6:2 A5:1 F5:3 G5:1 A5:1 Bb5:1 G5:2 E5:1 A5:1 Bb5:1 A5:1 F5:3 D6:2 Bb5:1 G5:2 Bb5:1 C6:2 A5:1 F5:2 A5:1 G5:1 E5:1 C5:1 G5:1 A5:1 B5:1 C6:1 A5:1 G5:1 F5:3" },
    gaertringen: { bpm: 150, takt: 4, art: "nacht", akkorde: "Am Am F F C C G G Am Am F F G G E E Dm Dm Am Am F G Am E", mel: "A5:1.5 E5:.5 A5:1 C6:1 B5:.5 A5:.5 E5:3 A5:1.5 F5:.5 A5:1 C6:1 B5:.5 A5:.5 F5:3 G5:1.5 E5:.5 G5:1 C6:1 B5:.5 G5:.5 E5:3 D5:1 G5:1 B5:1 D6:1 C6:.5 B5:.5 G5:3 A5:1.5 E5:.5 A5:1 C6:1 E6:.5 D6:.5 C6:3 A5:1.5 C6:.5 F6:1 E6:1 D6:.5 C6:.5 A5:3 B5:1 D6:1 G5:2 B5:.5 C6:.5 D6:1 B5:2 G#5:1 B5:1 E6:2 D6:.5 B5:.5 G#5:1 E5:2 F5:1 A5:1 D6:2 F6:1 E6:.5 D6:.5 A5:2 E5:1 A5:1 C6:2 E6:1 D6:.5 C6:.5 A5:2 A5:1 C6:1 F6:1 C6:1 B5:1 D6:1 G6:1 D6:1 E6:2 C6:1 A5:1 G#5:1 B5:1 E6:2" },
  },
  musikStart(n, tempo) {
    this.musikStopp(); if (!this.c) return; const s = this.stuecke[n]; if (!s) return; const ton = (x) => { const m = /^([A-G])([#b]?)(\d)$/.exec(x); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
    if (!s.fertig) { let t = 0; s.fertig = s.mel.split(" ").map((x) => { const [a, d] = x.split(":"), r = { t, d: +d, m: a === "r" ? 0 : ton(a) }; t += +d; return r; }); s.ak = s.akkorde.split(" ").map((x) => { const moll = x.endsWith("m"), g = ton((moll ? x.slice(0, -1) : x) + "3"); return { g: g > 54 ? g - 12 : g, moll }; }); s.lang = s.ak.length * s.takt; }
    const M = this.lauf = { s, n, tempo: tempo || 1, schlag: 0, wann: this.c.currentTime + 0.08, i: 0 }; const f = (m) => 440 * 2 ** ((m - 69) / 12), z = this.musik;
    const plan = () => { if (this.lauf !== M || !this.c) return; while (M.wann < this.c.currentTime + 0.28) { const t = M.wann, sl = 60 / s.bpm / M.tempo, b = M.schlag % s.lang, takt = Math.floor(b / s.takt), im = b % s.takt, A = s.ak[takt], halb = b % 1 !== 0;
        for (const n of s.fertig) if (n.m && n.t >= b && n.t < b + 0.5) { const d = n.d * sl, w = t + (n.t - b) * sl; this.klang(f(n.m), d * 0.94, { wann: w, art: s.art === "nacht" ? "sawtooth" : "square", laut: s.art === "nacht" ? 0.13 : 0.14, ziel: z }); this.klang(f(n.m - (s.art === "nacht" ? 12 : 0)) * 1.004, d * 0.9, { wann: w, art: "triangle", laut: 0.2, ziel: z }); }
        const dreiklang = [0, A.moll ? 3 : 4, 7];
        if (s.art === "nacht") { this.klang(f(A.g - (halb ? 0 : 12)), sl * 0.42, { wann: t, art: "sawtooth", laut: 0.2, ziel: z }); if (!halb) { if (im % 2 === 0) this.klang(120, 0.16, { wann: t, art: "sine", zu: 42, laut: 0.6, ziel: z }); else this.zisch(0.13, 1900, { wann: t, laut: 0.24, ziel: z }); } else this.zisch(0.04, 8000, { wann: t, laut: 0.12, ziel: z, art: "highpass" }); if (im === 0) for (const q of dreiklang) this.klang(f(A.g + 12 + q), sl * 3.6, { wann: t, art: "triangle", laut: 0.07, ziel: z }); }
        else if (!halb) { const aufs = s.art === "walzer" ? im === 0 : im % 2 === 0; if (aufs) { this.klang(f(A.g - 12 + (im === 2 || (s.art === "walzer" && takt % 2) ? 7 : 0)), sl * 0.8, { wann: t, art: "triangle", laut: 0.5, ziel: z }); this.klang(100, 0.1, { wann: t, art: "sine", zu: 46, laut: 0.4, ziel: z }); } else { for (const q of dreiklang) this.klang(f(A.g + 12 + q), sl * 0.32, { wann: t, art: "square", laut: 0.055, ziel: z }); this.zisch(0.06, 5200, { wann: t, laut: 0.13, ziel: z }); } }
        M.schlag += 0.5; M.wann += sl / 2; } };
    plan(); M.uhr = setInterval(plan, 90);
  },
  musikStopp() { if (this.lauf) { clearInterval(this.lauf.uhr); this.lauf = null; } },
};
if (typeof module !== "undefined") module.exports = { Ton };
