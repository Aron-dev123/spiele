"use strict";
/* ════════════════════════════════════════════════════════════════════════════
   STUGGI KART – Streckenverläufe
   punkte: [x, z, höhe]. Norden ist -z. Die Runde läuft in Reihenfolge der Punkte,
   Start und Ziel liegen beim Anteil 0. Alle anderen Orte sind Anteile der Runde
   (0 bis 1); d ist der Abstand zur Mittellinie, positiv = rechts.
   ════════════════════════════════════════════════════════════════════════════ */
const STRECKEN = [
  {
    id: "wernau", name: "Wernau", zusatz: "Neckar und Baggerseen", land: "Kreis Esslingen", halbeBreite: 7.6,
    punkte: [
      [0, 70, 2], [55, 71, 2], [105, 66, 2.4], [133, 38, 5], [135, 0, 7.4], [134, -38, 5], [126, -84, 2],
      [98, -118, 2], [58, -112, 2], [34, -76, 2], [0, -60, 2.5], [-30, -84, 3], [-37, -130, 2.5], [-72, -160, 2],
      [-114, -140, 2], [-134, -92, 2.2], [-135, -38, 5], [-135, 0, 7.4], [-133, 38, 5], [-112, 74, 2.4], [-76, 88, 2], [-40, 74, 2],
    ],
    bruecke: (x, z) => Math.abs(z) < 25,
    turbo: [{ a: 0.115, d: 3 }, { a: 0.43, d: -2 }, { a: 0.735, d: 0 }],
    kisten: [0.085, 0.315, 0.56, 0.86],
    rampen: [{ a: 0.508, hoehe: 1.7 }],
    gefahren: [{ typ: "enten", a: 0.36, dauer: 9 }, { typ: "enten", a: 0.64, dauer: 11, versatz: 0.4 }],
  },
  {
    id: "fellbach", name: "Fellbach", zusatz: "Weinberge am Kappelberg", land: "Rems-Murr-Kreis", halbeBreite: 7.4,
    punkte: [
      [-25, 92, 2], [30, 92, 2], [82, 86, 3], [120, 62, 6], [127, 20, 10], [96, -6, 13], [50, 2, 16],
      [8, 14, 19], [-28, -4, 22], [-22, -42, 24], [24, -52, 26], [84, -50, 28], [130, -72, 30.5], [130, -112, 32],
      [86, -130, 32], [28, -122, 30], [-28, -104, 27], [-74, -76, 22], [-90, -32, 16], [-118, 2, 11], [-150, 38, 6],
      [-146, 80, 3], [-108, 100, 2], [-68, 94, 2],
    ],
    bruecke: () => false,
    turbo: [{ a: 0.09, d: 0 }, { a: 0.262, d: -3 }, { a: 0.715, d: 2 }],
    kisten: [0.055, 0.235, 0.485, 0.79],
    rampen: [{ a: 0.61, hoehe: 1.9 }, { a: 0.745, hoehe: 1.7 }],
    gefahren: [{ typ: "faesser", a: 0.43, dauer: 5 }, { typ: "faesser", a: 0.86, dauer: 6, versatz: 0.5 }],
  },
  {
    id: "gaertringen", name: "Gärtringen", zusatz: "A81 und Schönbuch bei Nacht", land: "Kreis Böblingen", halbeBreite: 7.4,
    punkte: [
      [30, 52, 2], [-22, 51, 2], [-70, 62, 2], [-92, 95, 2], [-130, 112, 2], [-166, 88, 3], [-172, 44, 6], [-170, 0, 8.6],
      [-156, -42, 6], [-118, -72, 4], [-76, -56, 4], [-36, -62, 5], [-18, -102, 6.5], [18, -132, 7], [56, -112, 6],
      [72, -72, 5], [103, -60, 5], [130, -80, 5.6], [158, -76, 6], [174, -44, 6.6], [175, 0, 8.6], [164, 42, 5], [124, 60, 2.4], [78, 54, 2],
    ],
    bruecke: (x, z) => Math.abs(z) < 23,
    turbo: [{ a: 0.045, d: -3 }, { a: 0.255, d: 0 }, { a: 0.915, d: 2 }],
    kisten: [0.02, 0.215, 0.475, 0.76],
    rampen: [{ a: 0.955, hoehe: 1.8 }],
    gefahren: [{ typ: "wildschweine", a: 0.405, dauer: 7 }, { typ: "wildschweine", a: 0.62, dauer: 8, versatz: 0.3 }],
  },
];

/* Rechnet aus den Punkten eine Mittellinie mit gleichmäßigem Abstand von etwa 1 Einheit. */
function streckeBauen(def) {
  const P = def.punkte, m = P.length, roh = [];
  const kn = (a, b) => Math.pow(Math.hypot(a[0] - b[0], a[1] - b[1]), 0.5);
  for (let i = 0; i < m; i++) {
    const p0 = P[(i + m - 1) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
    const t0 = 0, t1 = t0 + kn(p0, p1), t2 = t1 + kn(p1, p2), t3 = t2 + kn(p2, p3);
    for (let j = 0; j < 40; j++) {
      const t = t1 + (t2 - t1) * j / 40, q = [];
      for (let c = 0; c < 3; c++) {
        const a1 = (t1 - t) / (t1 - t0) * p0[c] + (t - t0) / (t1 - t0) * p1[c], a2 = (t2 - t) / (t2 - t1) * p1[c] + (t - t1) / (t2 - t1) * p2[c], a3 = (t3 - t) / (t3 - t2) * p2[c] + (t - t2) / (t3 - t2) * p3[c];
        const b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2, b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3;
        q.push((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2);
      }
      roh.push(q);
    }
  }
  const weg = [0];
  for (let i = 1; i <= roh.length; i++) { const a = roh[i - 1], b = roh[i % roh.length]; weg.push(weg[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
  const laenge = weg[roh.length], n = Math.round(laenge), ds = laenge / n;
  const feld = () => new Float32Array(n);
  const S = { def, id: def.id, n, ds, laenge, w: def.halbeBreite, x: feld(), y: feld(), z: feld(), tx: feld(), tz: feld(), nx: feld(), nz: feld(), k: feld(), steigung: feld(), linie: feld(), grenze: feld(), curb: new Uint8Array(n), bruecke: new Uint8Array(n) };
  let j = 0;
  for (let i = 0; i < n; i++) {
    const ziel = i * ds; while (weg[j + 1] < ziel) j++;
    const f = (ziel - weg[j]) / (weg[j + 1] - weg[j]), a = roh[j], b = roh[(j + 1) % roh.length];
    S.x[i] = a[0] + (b[0] - a[0]) * f; S.z[i] = a[1] + (b[1] - a[1]) * f; S.y[i] = a[2] + (b[2] - a[2]) * f;
  }
  const glatt = (f, r) => { const g = f.slice(); for (let i = 0; i < n; i++) { let s = 0, g0 = 0; for (let o = -r; o <= r; o++) { const w = r + 1 - Math.abs(o); s += g[(i + o + n) % n] * w; g0 += w; } f[i] = s / g0; } };
  glatt(S.y, 8); glatt(S.x, 3); glatt(S.z, 3);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, dx = S.x[b] - S.x[a], dz = S.z[b] - S.z[a], l = Math.hypot(dx, dz);
    S.tx[i] = dx / l; S.tz[i] = dz / l; S.nx[i] = -S.tz[i]; S.nz[i] = S.tx[i]; S.steigung[i] = (S.y[b] - S.y[a]) / l;
  }
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; S.k[i] = ((S.tx[b] - S.tx[a]) * S.nx[i] + (S.tz[b] - S.tz[a]) * S.nz[i]) / (2 * ds); }
  glatt(S.k, 4);
  // Ideallinie: in der Kurve innen, davor und danach weich hinüber
  for (let i = 0; i < n; i++) S.linie[i] = Math.max(-1, Math.min(1, S.k[i] * 45)) * (S.w - 2.4);
  glatt(S.linie, 16); glatt(S.linie, 10);
  // Curbs überall, wo es kurvig ist
  const kurvig = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (Math.abs(S.k[i]) > 1 / 75) for (let o = -9; o <= 9; o++) kurvig[(i + o + n) % n] = 1;
  for (let i = 0; i < n; i++) {
    S.bruecke[i] = def.bruecke(S.x[i], S.z[i]) ? 1 : 0;
    S.curb[i] = kurvig[i] && !S.bruecke[i] ? 1 : 0;
    S.grenze[i] = S.bruecke[i] ? S.w - 0.7 : S.w + 5.2;
  }
  glatt(S.grenze, 5);
  const an = (a) => ((a % 1) + 1) % 1 * laenge;
  S.turbo = def.turbo.map((t) => ({ s: an(t.a), d: t.d, laenge: 7, breite: 5 }));
  S.rampen = def.rampen.map((r) => ({ s: an(r.a), hoehe: r.hoehe, laenge: 7.5, breite: S.w * 2 - 3 }));
  S.kisten = []; def.kisten.forEach((a) => { for (const d of [-4.8, -1.6, 1.6, 4.8]) S.kisten.push({ s: an(a), d, da: true, t: 0 }); });
  S.gefahren = def.gefahren.map((g) => ({ typ: g.typ, s: an(g.a), dauer: g.dauer, versatz: g.versatz || 0 }));
  return S;
}

/* Höhe der Fahrbahn an Position s (Strecke) und d (seitlich), Rampen eingerechnet */
function bodenHoehe(S, s, d) {
  const f = s / S.ds, i = Math.floor(f), r = f - i, a = ((i % S.n) + S.n) % S.n, b = (a + 1) % S.n;
  let y = S.y[a] + (S.y[b] - S.y[a]) * r;
  for (const R of S.rampen) { let o = s - R.s; if (o < -S.laenge / 2) o += S.laenge; if (o >= 0 && o <= R.laenge && Math.abs(d) < R.breite / 2) y += R.hoehe * o / R.laenge; }
  return y;
}
/* Weltposition zu s und d */
function weltPunkt(S, s, d, aus) {
  const f = s / S.ds, i = Math.floor(f), r = f - i, a = ((i % S.n) + S.n) % S.n, b = (a + 1) % S.n;
  aus.x = S.x[a] + (S.x[b] - S.x[a]) * r + (S.nx[a] + (S.nx[b] - S.nx[a]) * r) * d;
  aus.z = S.z[a] + (S.z[b] - S.z[a]) * r + (S.nz[a] + (S.nz[b] - S.nz[a]) * r) * d;
  aus.tx = S.tx[a] + (S.tx[b] - S.tx[a]) * r; aus.tz = S.tz[a] + (S.tz[b] - S.tz[a]) * r; aus.i = a;
  return aus;
}

if (typeof module !== "undefined") module.exports = { STRECKEN, streckeBauen, bodenHoehe, weltPunkt };
