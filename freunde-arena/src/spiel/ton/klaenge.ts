import { Klang, type Verlauf, huelle, lautfolge, wuerfel } from './bausteine';

interface Rezept {
  dauer: number;
  /** Lautstärke von 0 bis 1 im Verhältnis zu den anderen Klängen. */
  spitze: number;
  /** Verschiedene Fassungen, damit sich häufige Klänge nicht wie eine Maschine wiederholen. */
  fassungen?: number;
  schleife?: boolean;
  bauen: (k: Klang, z: () => number) => Klang;
}

/** Kurzes Zischen eines schnellen Gegenstands. */
const wischen = (k: Klang, von: number, hoch: number, lang: number, laut = 1): Klang =>
  k.rauschen({ lang, f: [[0, von], [lang * 0.45, hoch], [lang, von * 0.8]], guete: 1.6, laut, form: (t) => Math.sin((Math.PI * t) / lang) ** 2 });
const aufschlag = (k: Klang, f: number, laut = 1, ab = 0): Klang =>
  k.ton({ ab, lang: 0.3, f: [[0, f * 2.4], [0.035, f], [0.3, f * 0.6]], laut, halb: 0.055 }).rauschen({ ab, lang: 0.12, f: 1500, art: 'tief', laut: laut * 0.7, halb: 0.018 });
const muenze = (k: Klang, ab: number, f: number, laut = 1): Klang =>
  k.metall({ ab, lang: 0.35, f, laut, halb: 0.07, verhaeltnis: [1, 1.47, 2.09, 2.56, 3.4] });
const trompete = [1, 0.8, 0.72, 0.5, 0.34, 0.22, 0.14, 0.08];
const note = (halbton: number) => 440 * 2 ** (halbton / 12);

/**
 * Alle Klänge des Spiels. Sie werden beim Start ausgerechnet, es gibt keine
 * Tondateien und damit auch keine fremden Lizenzen.
 */
export const REZEPTE = {
  // Bedienung
  knopf: { dauer: 0.1, spitze: 0.3, bauen: (k) => k.ton({ lang: 0.09, f: [[0, 520], [0.03, 760]], laut: 0.7, halb: 0.018, teile: [1, 0.3] }).rauschen({ lang: 0.03, f: 3200, laut: 0.3, halb: 0.004 }) },
  abgelehnt: { dauer: 0.2, spitze: 0.3, bauen: (k) => k.ton({ lang: 0.09, f: 190, laut: 0.8, halb: 0.03, teile: [1, 0.5, 0.3] }).ton({ ab: 0.09, lang: 0.11, f: 150, laut: 0.8, halb: 0.03, teile: [1, 0.5, 0.3] }) },
  bereit: { dauer: 0.3, spitze: 0.18, bauen: (k) => k.ton({ lang: 0.28, f: note(12), laut: 0.6, halb: 0.05, teile: [1, 0, 0.2] }).ton({ ab: 0.05, lang: 0.24, f: note(19), laut: 0.5, halb: 0.05 }) },
  pingangriff: { dauer: 0.4, spitze: 0.42, bauen: (k) => { [[0, 10], [0.07, 17], [0.14, 22]].forEach(([ab, h]) => k.ton({ ab, lang: 0.24, f: note(h), laut: 0.7, an: 0.003, halb: 0.05, teile: [1, 0.4, 0.3, 0.1] })); return k.hall(0.15); } },
  pingrueckzug: { dauer: 0.5, spitze: 0.42, bauen: (k) => { [[0, 17], [0.11, 10]].forEach(([ab, h]) => k.ton({ ab, lang: 0.34, f: [[0, note(h)], [0.3, note(h - 1)]], laut: 0.7, an: 0.006, halb: 0.08, teile: [1, 0.5, 0.15] })); return k.hall(0.15); } },
  zaehlen: { dauer: 0.3, spitze: 0.4, bauen: (k) => k.metall({ lang: 0.3, f: 640, laut: 0.8, halb: 0.05, verhaeltnis: [1, 2.76, 5.4] }).ton({ lang: 0.2, f: 320, laut: 0.5, halb: 0.04 }) },
  gong: { dauer: 1.6, spitze: 0.55, bauen: (k) => k.metall({ lang: 1.6, f: 196, laut: 1, halb: 0.42, verhaeltnis: [1, 1.48, 2.02, 2.74, 3.76, 5.1] }).ton({ lang: 0.6, f: [[0, 130], [0.6, 96]], laut: 0.8, halb: 0.16 }).rauschen({ lang: 0.1, f: 2400, laut: 0.4, halb: 0.02 }) },
  sieg: {
    dauer: 2, spitze: 0.5, bauen: (k) => {
      ([[0, 0, 0.16], [0.16, 0, 0.1], [0.27, 4, 0.16], [0.43, 7, 0.3], [0.74, 4, 0.14], [0.89, 12, 0.95]] as const).forEach(([ab, h, lang]) => {
        for (const [d, l] of [[0, 0.8], [-5, 0.45], [-12, 0.3]] as const) k.ton({ ab, lang: lang + 0.08, f: note(h + d), laut: l, an: 0.018, halb: lang * 1.1, teile: trompete, zittern: ab > 0.8 ? 0.006 : 0 });
      });
      return k.hall(0.35);
    },
  },
  niederlage: { dauer: 1.7, spitze: 0.42, bauen: (k) => { [[0, -5], [0.28, -6], [0.56, -7], [0.84, -9]].forEach(([ab, h], i) => k.ton({ ab, lang: i === 3 ? 0.85 : 0.3, f: i === 3 ? [[0, note(h)], [0.8, note(h - 1.2)]] : note(h), laut: 0.8, an: 0.03, halb: i === 3 ? 0.4 : 0.2, teile: [1, 0.7, 0.5, 0.4, 0.2, 0.1], zittern: i === 3 ? 0.02 : 0 })); return k.hall(0.3); } },

  // Treffer und Kills
  volltreffer: { dauer: 0.34, spitze: 0.6, fassungen: 3, bauen: (k, z) => aufschlag(k, 82 + z() * 10, 1.3)
    .rauschen({ lang: 0.05, f: 3400 + z() * 500, guete: 0.7, laut: 0.75, halb: 0.009 })
    .ton({ lang: 0.12, f: [[0, 880 + z() * 90], [0.09, 420]], laut: 0.28, halb: 0.02, teile: [1, 0.4] }).saettigen(1.7) },
  erledigt: { dauer: 1.1, spitze: 0.62, bauen: (k) => {
    aufschlag(k, 58, 1.4).metall({ lang: 1, f: 392, laut: 0.34, halb: 0.2, verhaeltnis: [1, 1.5, 2.02, 2.98] });
    ([[0.03, 3], [0.15, 10]] as const).forEach(([ab, h]) => k.ton({ ab, lang: 0.55, f: note(h), laut: 0.55, an: 0.01, halb: 0.17, teile: trompete }));
    return k.hall(0.3);
  } },
  doppelkill: { dauer: 1.5, spitze: 0.68, bauen: (k) => {
    aufschlag(k, 54, 1.5);
    aufschlag(k, 54, 1.2, 0.14);
    ([[0.03, 3], [0.14, 10], [0.27, 15]] as const).forEach(([ab, h], i) => {
      for (const [d, l] of [[0, 0.62], [-5, 0.36]] as const) k.ton({ ab, lang: i === 2 ? 1 : 0.2, f: note(h + d), laut: l, an: 0.01, halb: i === 2 ? 0.3 : 0.1, teile: trompete, zittern: i === 2 ? 0.005 : 0 });
    });
    return k.hall(0.35);
  } },

  // Kusi
  klimmzug: { dauer: 0.5, spitze: 0.42, fassungen: 2, bauen: (k, z) => {
    k.metall({ lang: 0.42, f: 310 + z() * 40, laut: 0.7, halb: 0.09, verhaeltnis: [1, 2.32, 4.1, 6.3] });
    return wischen(k, 300, 1200 + z() * 200, 0.4, 0.8);
  } },
  kopfnuss: { dauer: 0.5, spitze: 0.74, fassungen: 2, bauen: (k, z) => aufschlag(k, 74 + z() * 8, 1.2)
    .ton({ lang: 0.26, f: [[0, 640 + z() * 40], [0.05, 420], [0.26, 330]], laut: 0.8, halb: 0.045, teile: [1, 0.2, 0.35] })
    .rauschen({ lang: 0.05, f: 1900, laut: 0.6, halb: 0.01 }).saettigen(1.8) },
  wischen: { dauer: 0.8, spitze: 0.5, fassungen: 2, bauen: (k, z) => {
    // Nasser Mopp, dann quietscht der Boden
    k.rauschen({ lang: 0.5, f: [[0, 700], [0.18, 2600 + z() * 300], [0.5, 900]], guete: 0.8, laut: 0.9, an: 0.05, halb: 0.14 });
    for (const ab of [0.3, 0.43]) k.ton({ ab, lang: 0.1, f: [[0, 1500 + z() * 200], [0.09, 2300 + z() * 200]], laut: 0.28, an: 0.015, halb: 0.05 });
    for (let i = 0; i < 6; i++) k.ton({ ab: 0.12 + z() * 0.4, lang: 0.06, f: [[0, 500 + z() * 500], [0.05, 1100 + z() * 500]], laut: 0.3, halb: 0.02 });
    return k;
  } },
  sauber: { dauer: 0.6, spitze: 0.3, bauen: (k) => { [16, 23, 28].forEach((h, i) => k.ton({ ab: i * 0.06, lang: 0.4, f: note(h), laut: 0.5, an: 0.005, halb: 0.09, teile: [1, 0, 0.2] })); return k.hall(0.3); } },
  laptop: { dauer: 0.7, spitze: 0.36, bauen: (k, z) => {
    k.rauschen({ lang: 0.03, f: 1800, laut: 0.7, halb: 0.006 }).ton({ lang: 0.05, f: 260, laut: 0.6, halb: 0.012 });
    [3, 10].forEach((h, i) => k.ton({ ab: 0.1 + i * 0.1, lang: 0.4, f: note(h), laut: 0.5, an: 0.02, halb: 0.11, teile: [1, 0.25, 0.1] }));
    for (let i = 0; i < 6; i++) k.rauschen({ ab: 0.36 + i * 0.05 + z() * 0.012, lang: 0.02, f: 3000 + z() * 1200, laut: 0.35, halb: 0.004 });
    return k;
  } },
  abgemeldet: { dauer: 0.5, spitze: 0.34, bauen: (k) => { [10, 3].forEach((h, i) => k.ton({ ab: i * 0.12, lang: 0.34, f: note(h), laut: 0.6, an: 0.01, halb: 0.09, teile: [1, 0.25, 0.1] })); return k.rauschen({ lang: 0.08, f: 5200, laut: 0.3, halb: 0.02 }); } },
  klingeln: { dauer: 1.5, spitze: 0.5, bauen: (k) => {
    // Eigene kleine Melodie, dazu brummt das Handy
    [12, 19, 15, 22, 12, 19, 24].forEach((h, i) => k.ton({ ab: i * 0.095, lang: 0.2, f: note(h), laut: 0.5, an: 0.004, halb: 0.05, teile: [1, 0.5, 0.25, 0.12] }));
    for (const ab of [0, 0.38, 0.76]) k.ton({ ab, lang: 0.28, f: 138, laut: 0.5, an: 0.02, halb: 0.2, teile: [1, 0.8, 0.6, 0.4], zittern: 0.02 });
    return k.hall(0.2);
  } },

  // Joel
  mausschlag: { dauer: 0.36, spitze: 0.46, fassungen: 3, bauen: (k, z) => {
    // Hohles Plastik, danach ein Doppelklick
    k.ton({ lang: 0.09, f: [[0, 680 + z() * 90], [0.02, 360], [0.09, 300]], laut: 0.9, halb: 0.016, teile: [1, 0.5, 0.35] }).rauschen({ lang: 0.05, f: 2100 + z() * 500, laut: 0.9, halb: 0.008 });
    const hoch = 2300 + z() * 400;
    for (const ab of [0.13, 0.22]) k.ton({ ab, lang: 0.02, f: hoch, laut: 0.55, halb: 0.004 }).rauschen({ ab, lang: 0.014, f: 4200, laut: 0.6, halb: 0.003 }).ton({ ab: ab + 0.035, lang: 0.016, f: hoch * 0.8, laut: 0.3, halb: 0.004 });
    return k;
  } },
  kombozahl: { dauer: 0.24, spitze: 0.3, bauen: (k) => {
    // Kurzer Piepser wie aus einem alten Spielautomaten
    const eckig = [1, 0, 0.33, 0, 0.2, 0, 0.14];
    return k.ton({ lang: 0.08, f: note(3), laut: 0.7, an: 0.002, halb: 0.06, teile: eckig }).ton({ ab: 0.07, lang: 0.16, f: note(10), laut: 0.7, an: 0.002, halb: 0.05, teile: eckig });
  } },
  kombovoll: { dauer: 0.85, spitze: 0.42, bauen: (k) => {
    const eckig = [1, 0, 0.33, 0, 0.2, 0, 0.14];
    [3, 7, 10, 15, 19, 22].forEach((h, i) => k.ton({ ab: i * 0.055, lang: i === 5 ? 0.5 : 0.09, f: note(h), laut: 0.6, an: 0.002, halb: i === 5 ? 0.13 : 0.06, teile: eckig, zittern: i === 5 ? 0.012 : 0 }));
    return k.rauschen({ ab: 0.27, lang: 0.3, f: 6500, laut: 0.25, halb: 0.06 }).hall(0.2);
  } },
  ansagen: { dauer: 0.62, spitze: 0.52, fassungen: 3, bauen: (k, z) => {
    const f = 118 + z() * 16;
    return wischen(k.stimme({ laute: lautfolge(['neee', 'so ned', 'las es'][Math.floor(z() * 3)]), hoehe: [[0, f * 1.25], [0.12, f * 1.45], [0.4, f * 0.85]], laut: 1.4, tempo: 1.05 }).saettigen(1.7), 380, 1500, 0.3, 0.6).hall(0.15);
  } },
  ansagetreffer: { dauer: 0.42, spitze: 0.56, fassungen: 2, bauen: (k, z) => aufschlag(k, 110 + z() * 15, 1.1).ton({ lang: 0.3, f: [[0, 700], [0.04, 340], [0.3, 180]], laut: 0.6, halb: 0.05, teile: [1, 0.4] }).saettigen(1.8) },
  fingerpfiff: { dauer: 0.62, spitze: 0.36, bauen: (k) => {
    // Auf zwei Fingern: kurz, dann lang nach oben
    for (const [ab, lang, von, bis] of [[0, 0.13, 1700, 2300], [0.17, 0.36, 1750, 2900]]) k.ton({ ab, lang, f: [[0, von], [lang * 0.55, bis], [lang, bis * 0.92]], laut: 0.8, an: 0.02, halb: 0.4, teile: [1, 0.1], zittern: 0.006 }).rauschen({ ab, lang, f: bis, laut: 0.25, an: 0.02, halb: 0.3, guete: 5 });
    return k.hall(0.25);
  } },
  gequatsche: { dauer: 1.9, spitze: 0.44, fassungen: 2, bauen: (k, z) => {
    // Drei Stimmen gleichzeitig, jede in ihrer eigenen Höhe
    const silben = ['di', 'ka', 'a', 'ta', 'bo', 'mal', 'nei', 'eko', 'das', 'lan', 'io', 'no', 'ku', 'mi', 'den', 'so'];
    for (const [ab, f] of [[0, 175], [0.12, 232], [0.3, 285]]) {
      const text = Array.from({ length: 11 }, (_, i) => silben[Math.floor(z() * silben.length)] + (i % 4 === 3 ? ' ' : '')).join('');
      k.stimme({ ab, laute: lautfolge(text), hoehe: Array.from({ length: 10 }, (_, i): [number, number] => [i * 0.15, f * (0.86 + z() * 0.36)]), laut: 0.8, tempo: 1.5 });
    }
    return k.hall(0.12);
  } },
  hantelfall: { dauer: 0.95, spitze: 0.74, bauen: (k, z) => {
    // Erst der dumpfe Aufprall, dann klirren die Scheiben
    aufschlag(k, 52, 1.5).rauschen({ lang: 0.3, f: [[0, 1400], [0.3, 300]], art: 'tief', laut: 1, halb: 0.05 });
    for (const [ab, stark] of [[0.01, 1], [0.13, 0.55], [0.22, 0.35], [0.29, 0.22]]) k.metall({ ab, lang: 0.5, f: 390 + z() * 60, laut: stark, halb: 0.05, verhaeltnis: [1, 1.63, 2.71, 4.2, 6.1] });
    return k.saettigen(1.5);
  } },
  husten: { dauer: 0.62, spitze: 0.42, fassungen: 3, bauen: (k, z) => {
    for (const ab of [0, 0.19 + z() * 0.05, 0.36 + z() * 0.05]) {
      k.rauschen({ ab, lang: 0.15, f: [[0, 900 + z() * 400], [0.15, 520]], laut: 1, an: 0.004, halb: 0.03, guete: 1.1 }).ton({ ab, lang: 0.13, f: [[0, 250 + z() * 50], [0.13, 130]], laut: 0.8, an: 0.004, halb: 0.03, teile: [1, 0.8, 0.6, 0.5, 0.4, 0.3], zittern: 0.08 });
    }
    return k.saettigen(1.6);
  } },
  palmeschiesst: { dauer: 1.15, spitze: 0.7, bauen: (k, z) => {
    // Erde bricht auf, der Stamm schnellt hoch und federt, oben rascheln die Blätter
    aufschlag(k, 58, 1.3).rauschen({ lang: 0.4, f: [[0, 500], [0.4, 1500]], art: 'tief', laut: 1, halb: 0.1 }).ton({ ab: 0.02, lang: 0.34, f: [[0, 110], [0.3, 620]], laut: 0.7, an: 0.02, halb: 0.2, teile: [1, 0.5, 0.3] });
    k.ton({ ab: 0.3, lang: 0.7, f: 150, laut: 0.7, an: 0.005, halb: 0.14, teile: [1, 0.4, 0.5, 0.2], zittern: 0.09 });
    for (let i = 0; i < 9; i++) k.rauschen({ ab: 0.3 + z() * 0.6, lang: 0.12, f: 4200 + z() * 2200, laut: 0.35, an: 0.02, halb: 0.03 });
    return k.hall(0.2);
  } },
  palmsprung: { dauer: 1.1, spitze: 0.86, bauen: (k, z) => {
    aufschlag(k, 46, 1.6).ton({ lang: 0.6, f: [[0, 140], [0.1, 48], [0.6, 34]], laut: 1.2, halb: 0.17 }).rauschen({ lang: 0.6, f: [[0, 2600], [0.5, 300]], art: 'tief', laut: 1, halb: 0.12 });
    k.stimme({ laute: lautfolge('raaaaa'), hoehe: [[0, 190], [0.12, 230], [0.5, 120]], laut: 0.9, tempo: 1.1 }).saettigen(2.1);
    // Kokosnüsse
    for (const ab of [0.3, 0.44, 0.52]) k.ton({ ab, lang: 0.1, f: [[0, 520 + z() * 160], [0.03, 340]], laut: 0.8, halb: 0.015, teile: [1, 0.3] });
    return k.hall(0.2);
  } },

  // Kev
  kissenschlag: { dauer: 0.4, spitze: 0.5, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.2, f: [[0, 170 + z() * 20], [0.04, 88], [0.2, 60]], laut: 0.9, halb: 0.035 })
    .rauschen({ lang: 0.36, f: [[0, 1500 + z() * 300], [0.36, 420]], art: 'tief', laut: 1, an: 0.004, halb: 0.05 }).rauschen({ ab: 0.05, lang: 0.3, f: 4200, laut: 0.14, an: 0.05, halb: 0.08 }) },
  plumps: { dauer: 1, spitze: 0.82, bauen: (k, z) => {
    // Erst der Bauch, dann klatschen Hände und Füße hinterher
    aufschlag(k, 44, 1.5).ton({ lang: 0.6, f: [[0, 130], [0.1, 46], [0.6, 32]], laut: 1.3, halb: 0.16 }).rauschen({ lang: 0.45, f: [[0, 1100], [0.45, 260]], art: 'tief', laut: 1.1, halb: 0.09 });
    for (const ab of [0.09, 0.13, 0.17]) k.rauschen({ ab, lang: 0.07, f: 1300 + z() * 500, laut: 0.8, halb: 0.014 });
    return k.stimme({ ab: 0.03, laute: lautfolge('uum'), hoehe: [[0, 150], [0.25, 92]], laut: 0.6 }).saettigen(1.9);
  } },
  schnarcher: { dauer: 0.44, spitze: 0.68, fassungen: 3, bauen: (k, z) => {
    // Das Gaumensegel flattert etwa dreißigmal in der Sekunde
    const [n, takt] = [12, 0.031 + z() * 0.003];
    for (let i = 0; i < n; i++) {
      const [ab, stark] = [i * takt, Math.sin(((i + 1.5) / (n + 1.5)) * Math.PI) ** 0.6];
      k.ton({ ab, lang: takt * 1.5, f: [[0, 150 + i * 4], [takt, 86]], laut: stark, halb: 0.011, teile: [1, 0.8, 0.6, 0.45, 0.3, 0.2] }).rauschen({ ab, lang: takt * 1.4, f: 620 + z() * 260, laut: stark * 0.9, halb: 0.009, guete: 1.4 });
    }
    return k.saettigen(2.2).hall(0.12);
  } },
  tiefschnarcher: { dauer: 0.96, spitze: 0.62, fassungen: 3, bauen: (k, z) => {
    // Rasselnd einatmen, pfeifend ausatmen
    for (let i = 0; i < 15; i++) {
      const [ab, stark] = [i * 0.034, ((i + 2) / 17) ** 0.7];
      k.ton({ ab, lang: 0.05, f: [[0, 104 + i * 3 + z() * 8], [0.04, 64]], laut: stark, halb: 0.014, teile: [1, 0.85, 0.6, 0.5, 0.3, 0.2] }).rauschen({ ab, lang: 0.046, f: 430 + i * 22 + z() * 120, laut: stark, halb: 0.011, guete: 1.6 });
    }
    k.saettigen(2.1);
    return k.rauschen({ ab: 0.54, lang: 0.4, f: [[0, 1700], [0.4, 900]], laut: 0.35, an: 0.06, halb: 0.16 }).ton({ ab: 0.55, lang: 0.38, f: [[0, 980 + z() * 90], [0.12, 1250], [0.38, 640]], laut: 0.3, an: 0.05, halb: 0.14, zittern: 0.012 });
  } },
  aufgeschreckt: { dauer: 1.5, spitze: 0.86, bauen: (k, z) => {
    // Ein letzter Schnarcher bleibt stecken, dann brüllt er los
    aufschlag(k, 50, 1.4, 0.02).ton({ ab: 0.02, lang: 0.8, f: [[0, 150], [0.12, 48], [0.8, 34]], laut: 1.2, halb: 0.2 }).rauschen({ ab: 0.02, lang: 0.9, f: [[0, 2600], [0.9, 300]], art: 'tief', laut: 1.1, halb: 0.18 });
    k.stimme({ laute: lautfolge('uaaaaaaa'), hoehe: [[0, 170], [0.1, 290], [0.35, 270], [0.75, 150]], laut: 1.3, tempo: 1.05 }).saettigen(2.3);
    for (let i = 0; i < 6; i++) k.metall({ ab: 0.05 + z() * 0.4, lang: 0.3, f: 500 + z() * 500, laut: 0.14, halb: 0.05 });
    return k.hall(0.28);
  } },
  zudecken: { dauer: 0.6, spitze: 0.42, fassungen: 2, bauen: (k, z) => wischen(k, 300, 1500 + z() * 300, 0.34, 1.2).rauschen({ ab: 0.24, lang: 0.3, f: [[0, 800], [0.3, 260]], art: 'tief', laut: 1, an: 0.01, halb: 0.06 }).ton({ ab: 0.26, lang: 0.2, f: [[0, 120], [0.2, 70]], laut: 0.6, halb: 0.05 }) },
  gleichgueltig: { dauer: 0.6, spitze: 0.44, fassungen: 2, bauen: (k, z) => k.ton({ lang: 0.24, f: [[0, 520], [0.05, 260], [0.24, 210]], laut: 0.7, halb: 0.045, teile: [1, 0.2, 0.3] }).stimme({ ab: 0.09, laute: lautfolge('mmmmm'), hoehe: [[0, 128 + z() * 8], [0.12, 138], [0.32, 104]], laut: 1.2 }) },

  // Heiko
  flickflack: { dauer: 0.62, spitze: 0.46, fassungen: 2, bauen: (k, z) => {
    // Hände, Füße, Hände, Füße
    for (const [ab, f] of [[0.02, 130], [0.17, 105], [0.31, 130], [0.45, 98]]) k.ton({ ab, lang: 0.12, f: [[0, f * 2], [0.03, f + z() * 10], [0.12, f * 0.7]], laut: 0.9, halb: 0.028 }).rauschen({ ab, lang: 0.07, f: 1200 + z() * 400, laut: 0.7, halb: 0.012 });
    return wischen(k, 420, 1700 + z() * 300, 0.55, 0.7);
  } },
  ringe: { dauer: 1.05, spitze: 0.44, bauen: (k, z) => {
    // Holz klackt an die Hände, die Gurte knarzen unter dem Gewicht
    for (const [ab, f] of [[0, 760], [0.05, 690]]) k.ton({ ab, lang: 0.09, f: [[0, f * 1.3], [0.02, f]], laut: 0.9, halb: 0.014, teile: [1, 0.5, 0.25] }).rauschen({ ab, lang: 0.04, f: 2300, laut: 0.5, halb: 0.006 });
    for (let i = 0; i < 16; i++) k.rauschen({ ab: 0.16 + i * 0.05 + z() * 0.02, lang: 0.03, f: 900 + z() * 500, laut: 0.5 - i * 0.02, halb: 0.008, guete: 3 });
    return k.ton({ ab: 0.1, lang: 0.9, f: [[0, note(-14)], [0.9, note(-7)]], laut: 0.35, an: 0.3, halb: 0.5, teile: [1, 0.6, 0.4, 0.2], zittern: 0.012 });
  } },
  ringstoss: { dauer: 0.7, spitze: 0.74, fassungen: 2, bauen: (k, z) => aufschlag(k, 66 + z() * 6, 1.3).ton({ lang: 0.5, f: [[0, 150], [0.09, 56], [0.5, 40]], laut: 1, halb: 0.12 })
    .rauschen({ lang: 0.6, f: [[0, 600], [0.12, 3000], [0.6, 700]], laut: 0.9, an: 0.02, halb: 0.12, guete: 0.8 }).saettigen(2) },
  reckschwung: { dauer: 1.15, spitze: 0.5, bauen: (k) => {
    // Hände an den Stahl, einmal ganz herum, die Stange federt nach
    k.metall({ lang: 0.6, f: 236, laut: 0.8, halb: 0.1, verhaeltnis: [1, 2.32, 4.1, 6.3] }).rauschen({ lang: 0.05, f: 1800, laut: 0.8, halb: 0.01 });
    k.rauschen({ ab: 0.1, lang: 0.7, f: [[0, 260], [0.25, 700], [0.55, 2600], [0.7, 1500]], guete: 1.3, laut: 1.3, form: (t) => Math.min(1, t / 0.5) ** 1.6 * Math.min(1, (0.7 - t) / 0.12) });
    return k.metall({ ab: 0.74, lang: 0.4, f: 118, laut: 0.9, halb: 0.08, verhaeltnis: [1, 2.02, 3.1, 5.2] });
  } },
  abgang: { dauer: 1.9, spitze: 0.82, bauen: (k, z) => {
    // Satte Landung auf der Matte, dann jubelt die Halle
    aufschlag(k, 54, 1.5).ton({ lang: 0.6, f: [[0, 140], [0.1, 50], [0.6, 36]], laut: 1.2, halb: 0.15 }).rauschen({ lang: 0.4, f: [[0, 900], [0.4, 240]], art: 'tief', laut: 1, halb: 0.09 }).saettigen(2);
    [[0.14, 7], [0.24, 12], [0.34, 16]].forEach(([ab, h], i) => k.ton({ ab, lang: i === 2 ? 0.7 : 0.16, f: note(h - 5), laut: 0.34, an: 0.01, halb: i === 2 ? 0.24 : 0.08, teile: trompete }));
    for (let i = 0; i < 64; i++) k.rauschen({ ab: 0.16 + z() * 1.5, lang: 0.03, f: 1300 + z() * 1500, laut: 0.16 + z() * 0.16, halb: 0.007 });
    return k.hall(0.3);
  } },
  aufex: { dauer: 1.35, spitze: 0.5, fassungen: 2, bauen: (k, z) => {
    // Vier große Schlucke, Glas ab, zufriedenes Aah
    for (let i = 0; i < 4; i++) k.ton({ ab: i * 0.085, lang: 0.075, f: [[0, 210 + i * 26], [0.05, 440 + i * 34 + z() * 40]], laut: 0.95, an: 0.008, halb: 0.024, teile: [1, 0.45, 0.2] }).rauschen({ ab: i * 0.085, lang: 0.05, f: 700 + z() * 200, laut: 0.4, halb: 0.014, guete: 2 });
    k.metall({ ab: 0.4, lang: 0.3, f: 1900 + z() * 160, laut: 0.35, halb: 0.05, verhaeltnis: [1, 2.4, 3.9] });
    return k.stimme({ ab: 0.5, laute: lautfolge('aaaaaaa'), hoehe: [[0, 175], [0.12, 160], [0.6, 105]], laut: 1.1 });
  } },
  prosit: { dauer: 0.75, spitze: 0.72, fassungen: 2, bauen: (k, z) => aufschlag(k, 70 + z() * 8, 1.3).metall({ ab: 0.01, lang: 0.6, f: 1480 + z() * 160, laut: 0.6, halb: 0.11, verhaeltnis: [1, 2.32, 3.86, 5.2] })
    .rauschen({ ab: 0.03, lang: 0.5, f: [[0, 5200], [0.5, 2600]], laut: 0.5, halb: 0.1, guete: 0.8 }).saettigen(1.7) },
  seitenwechsel: { dauer: 0.5, spitze: 0.3, bauen: (k) => {
    // Kurzer Pfiff, dahinter ein Anstoßen
    k.ton({ lang: 0.16, f: [[0, 2100], [0.05, 2500], [0.16, 2450]], laut: 0.5, an: 0.012, halb: 0.12, zittern: 0.03 }).rauschen({ lang: 0.16, f: 2500, laut: 0.5, an: 0.012, halb: 0.09, guete: 6 });
    return k.metall({ ab: 0.15, lang: 0.34, f: 1760, laut: 0.5, halb: 0.07, verhaeltnis: [1, 2.32, 3.86] });
  } },

  // Allgemeiner Kampf
  schritt: { dauer: 0.11, spitze: 0.13, fassungen: 4, bauen: (k, z) => k.rauschen({ lang: 0.1, f: 420 + z() * 220, art: 'tief', laut: 0.9, halb: 0.014 }).rauschen({ ab: 0.012, lang: 0.08, f: 2600 + z() * 900, laut: 0.18, halb: 0.02 }) },
  // Janik: schnelle Schritte, Glanz, Wette, Zieleinlauf
  spurt: { dauer: 0.5, spitze: 0.42, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 5; i++) k.rauschen({ ab: i * 0.07, lang: 0.06, f: 900 + z() * 500, laut: 0.8, halb: 0.012, guete: 0.8 }).ton({ ab: i * 0.07, lang: 0.05, f: [[0, 180], [0.05, 90]], laut: 0.5, halb: 0.014 }); return wischen(k, 500, 2300 + z() * 300, 0.42); } },
  warm: { dauer: 0.4, spitze: 0.26, bauen: (k) => { [4, 11].forEach((h, i) => k.ton({ ab: i * 0.07, lang: 0.28, f: note(h), laut: 0.5, an: 0.006, halb: 0.07, teile: [1, 0.3, 0.1] })); return k.rauschen({ lang: 0.25, f: [[0, 900], [0.25, 3200]], laut: 0.3, an: 0.05, halb: 0.08 }); } },
  glanz: { dauer: 1, spitze: 0.42, fassungen: 2, bauen: (k, z) => { [0, 7, 12, 19, 24].forEach((h, i) => k.metall({ ab: i * 0.028, lang: 0.8, f: note(h + 7) * (1 + z() * 0.004), laut: 0.34, halb: 0.16, verhaeltnis: [1, 2, 3.01] })); return wischen(k, 1800, 6400, 0.3, 0.7).hall(0.45); } },
  pokern: { dauer: 0.5, spitze: 0.42, bauen: (k) => { k.rauschen({ lang: 0.05, f: 2100, laut: 1, halb: 0.01 }); [0, 0.13, 0.24].forEach((ab, i) => k.metall({ ab: 0.06 + ab, lang: 0.12, f: 1500 + i * 220, laut: 0.5, halb: 0.02, verhaeltnis: [1, 1.6, 2.4] }).rauschen({ ab: 0.06 + ab, lang: 0.05, f: 2600, laut: 0.4, halb: 0.008 })); return k; } },
  gewonnen: { dauer: 1.3, spitze: 0.5, bauen: (k, z) => { [0, 4, 7, 12, 16].forEach((h, i) => k.ton({ ab: i * 0.075, lang: i === 4 ? 0.7 : 0.2, f: note(h + 3), laut: 0.5, an: 0.006, halb: i === 4 ? 0.2 : 0.06, teile: [1, 0.5, 0.3, 0.2] })); for (let i = 0; i < 10; i++) muenze(k, 0.3 + i * 0.07 + z() * 0.02, 2000 + z() * 1300, 0.35); return k.hall(0.25); } },
  verloren: { dauer: 1.5, spitze: 0.44, bauen: (k) => { [[0, 2], [0.26, 1], [0.52, 0]].forEach(([ab, h]) => k.ton({ ab, lang: 0.26, f: note(h - 10), laut: 0.6, an: 0.03, halb: 0.2, teile: trompete })); return k.ton({ ab: 0.78, lang: 0.7, f: [[0, note(-11)], [0.7, note(-13)]], laut: 0.7, an: 0.03, halb: 0.5, teile: trompete, zittern: 0.035 }).hall(0.2); } },
  // Janko: Handy, Herzen, Nase
  tippen: { dauer: 0.16, spitze: 0.26, fassungen: 3, bauen: (k, z) => k.rauschen({ lang: 0.02, f: 3600 + z() * 600, laut: 0.7, halb: 0.004 }).ton({ ab: 0.015, lang: 0.12, f: [[0, 620 + z() * 60], [0.06, 1250 + z() * 90]], laut: 0.7, an: 0.004, halb: 0.03, teile: [1, 0.2] }) },
  plopp: { dauer: 0.18, spitze: 0.42, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.12, f: [[0, 300 + z() * 60], [0.045, 980 + z() * 160]], laut: 1, an: 0.003, halb: 0.022, teile: [1, 0.3] }).rauschen({ lang: 0.05, f: 2200, laut: 0.5, halb: 0.01 }).ton({ lang: 0.1, f: [[0, 150], [0.05, 80]], laut: 0.7, halb: 0.02 }) },
  blitzlicht: { dauer: 0.75, spitze: 0.52, bauen: (k) => {
    // Verschluss auf, Verschluss zu, dann lädt der Blitz leise nach
    for (const [ab, f] of [[0, 3400], [0.075, 2300]]) k.rauschen({ ab, lang: 0.04, f, laut: 1.3, halb: 0.008, guete: 0.8 }).metall({ ab, lang: 0.08, f: f * 0.8, laut: 0.3, halb: 0.012, verhaeltnis: [1, 1.7, 2.6] });
    k.rauschen({ lang: 0.2, f: [[0, 5200], [0.2, 1400]], laut: 0.7, halb: 0.05 });
    return k.ton({ ab: 0.16, lang: 0.55, f: [[0, 1700], [0.55, 5200]], laut: 0.14, an: 0.1, halb: 0.3, teile: [1, 0.3] });
  } },
  herzchen: { dauer: 0.3, spitze: 0.2, bauen: (k) => k.ton({ lang: 0.26, f: note(14), laut: 0.6, an: 0.004, halb: 0.05, teile: [1, 0.12, 0.2] }).ton({ ab: 0.03, lang: 0.22, f: note(21), laut: 0.25, an: 0.004, halb: 0.04 }) },
  storyvoll: { dauer: 1.2, spitze: 0.42, bauen: (k, z) => { [2, 6, 9, 14, 18].forEach((h, i) => k.ton({ ab: i * 0.06, lang: i === 4 ? 0.7 : 0.3, f: note(h), laut: 0.5, an: 0.005, halb: i === 4 ? 0.2 : 0.07, teile: [1, 0.4, 0.2] })); for (let i = 0; i < 9; i++) k.ton({ ab: 0.3 + i * 0.06, lang: 0.12, f: note(26 + z() * 12), laut: 0.16, an: 0.004, halb: 0.03 }); return k.hall(0.3); } },
  filter: { dauer: 0.9, spitze: 0.38, bauen: (k, z) => { for (let i = 0; i < 14; i++) k.ton({ ab: i * 0.028, lang: 0.35, f: note([0, 2, 4, 7, 9][i % 5] + 12 * Math.floor(i / 5) + 5), laut: 0.36, an: 0.004, halb: 0.06, teile: [1, 0.2, 0.25] }); k.rauschen({ lang: 0.5, f: [[0, 1800], [0.5, 7000 + z() * 600]], laut: 0.25, an: 0.15, halb: 0.14 }); return k.hall(0.4); } },
  schnueffeln: { dauer: 0.95, spitze: 0.5, fassungen: 2, bauen: (k, z) => {
    // Drei kurze Züge durch die Nase, dann ein langer
    for (const [ab, lang, laut] of [[0, 0.11, 0.7], [0.17, 0.11, 0.8], [0.34, 0.11, 0.9], [0.53, 0.36, 1.1]]) {
      k.rauschen({ ab, lang, f: [[0, 1100 + z() * 150], [lang, 2500 + z() * 300]], guete: 2.2, laut, form: (t) => Math.sin((Math.PI * t) / lang) ** 0.7 });
      k.rauschen({ ab, lang, f: 480 + z() * 60, guete: 3, laut: laut * 0.6, form: (t) => Math.sin((Math.PI * t) / lang) });
    }
    return k;
  } },
  gruppenbild: { dauer: 1.2, spitze: 0.55, bauen: (k) => {
    for (const [ab, f] of [[0, 3200], [0.09, 2100]]) k.rauschen({ ab, lang: 0.05, f, laut: 1.4, halb: 0.01, guete: 0.8 }).metall({ ab, lang: 0.1, f: f * 0.8, laut: 0.35, halb: 0.014, verhaeltnis: [1, 1.7, 2.6] });
    [14, 9, 6, 2, -3].forEach((h, i) => k.ton({ ab: 0.2 + i * 0.05, lang: 0.35, f: note(h), laut: 0.4 - i * 0.05, an: 0.005, halb: 0.08, teile: [1, 0.3, 0.15] }));
    return k.rauschen({ ab: 0.15, lang: 0.6, f: [[0, 5200], [0.6, 500]], laut: 0.6, an: 0.05, halb: 0.2 }).hall(0.35);
  } },
  // Bastü
  kuli: { dauer: 0.24, spitze: 0.3, fassungen: 3, bauen: (k, z) => {
    for (const [ab, f] of [[0, 3300], [0.045, 2500]]) k.rauschen({ ab, lang: 0.02, f: f + z() * 300, laut: 1, halb: 0.004 }).ton({ ab, lang: 0.03, f: f * 0.6, laut: 0.4, halb: 0.005 });
    return wischen(k, 600, 1900 + z() * 400, 0.2, 0.7);
  } },
  klacken: { dauer: 0.2, spitze: 0.46, fassungen: 3, bauen: (k, z) => { for (const [ab, laut] of [[0, 1], [0.05 + z() * 0.02, 0.45], [0.1 + z() * 0.03, 0.25]]) k.ton({ ab, lang: 0.05, f: [[0, 1500 + z() * 500], [0.04, 900]], laut, halb: 0.009, teile: [1, 0.4, 0.3] }).rauschen({ ab, lang: 0.03, f: 2600, laut: laut * 0.6, halb: 0.005 }); return k.ton({ lang: 0.1, f: [[0, 260], [0.05, 130]], laut: 0.6, halb: 0.02 }); } },
  abwischen: { dauer: 0.5, spitze: 0.44, fassungen: 2, bauen: (k, z) => {
    // Hand über die Stirn, dann fliegen die Tropfen
    k.rauschen({ lang: 0.24, f: [[0, 900], [0.24, 2100 + z() * 300]], guete: 1.2, laut: 0.8, form: (t) => Math.sin((Math.PI * t) / 0.24) });
    for (let i = 0; i < 8; i++) k.ton({ ab: 0.2 + z() * 0.2, lang: 0.07, f: [[0, 700 + z() * 500], [0.06, 1500 + z() * 700]], laut: 0.4, halb: 0.016 });
    return k.rauschen({ ab: 0.18, lang: 0.26, f: [[0, 1000], [0.1, 3000], [0.26, 1400]], guete: 1.4, laut: 0.6, an: 0.03, halb: 0.08 });
  } },
  ausrutschen: { dauer: 0.75, spitze: 0.56, fassungen: 2, bauen: (k, z) => {
    // Quietschen, Pfeifen nach unten, Plumps
    k.ton({ lang: 0.12, f: [[0, 1300 + z() * 200], [0.1, 2100]], laut: 0.35, an: 0.01, halb: 0.05 });
    k.ton({ ab: 0.06, lang: 0.34, f: [[0, 1700 + z() * 150], [0.34, 420]], laut: 0.6, an: 0.01, halb: 0.22, teile: [1, 0.12, 0.1], zittern: 0.02 });
    aufschlag(k, 92, 1.2, 0.38);
    return k.rauschen({ ab: 0.38, lang: 0.3, f: [[0, 3000], [0.3, 900]], guete: 0.8, laut: 0.8, an: 0.005, halb: 0.06 });
  } },
  tastatur: { dauer: 0.75, spitze: 0.42, fassungen: 2, bauen: (k, z) => {
    for (let i = 0; i < 13; i++) { const ab = i * 0.043 + z() * 0.014; k.rauschen({ ab, lang: 0.025, f: 1900 + z() * 1400, laut: 0.7 + z() * 0.3, halb: 0.005 }).ton({ ab, lang: 0.03, f: 340 + z() * 160, laut: 0.4, halb: 0.008 }); }
    return muenze(k, 0.6, 1980, 0.35);
  } },
  buchen: { dauer: 0.62, spitze: 0.46, bauen: (k, z) => {
    for (let i = 0; i < 7; i++) k.rauschen({ ab: z() * 0.2, lang: 0.05, f: 2800 + z() * 3000, laut: 0.4 + z() * 0.4, halb: 0.008 });
    [[0.16, 7], [0.26, 14]].forEach(([ab, h]) => k.ton({ ab, lang: 0.3, f: note(h), laut: 0.5, an: 0.004, halb: 0.07, teile: [1, 0.3, 0.2] }));
    return wischen(k, 500, 1800, 0.26, 0.8);
  } },
  beleg: { dauer: 0.12, spitze: 0.2, fassungen: 3, bauen: (k, z) => { for (let i = 0; i < 3; i++) k.rauschen({ ab: i * 0.025 + z() * 0.01, lang: 0.03, f: 3400 + z() * 1800, laut: 0.8, halb: 0.007 }); return k.ton({ ab: 0.03, lang: 0.05, f: 520 + z() * 80, laut: 0.35, halb: 0.01 }); } },
  ueberredet: { dauer: 0.42, spitze: 0.26, bauen: (k) => { [[0, 4], [0.1, 2], [0.2, 11]].forEach(([ab, h]) => k.ton({ ab, lang: 0.2, f: note(h), laut: 0.6, an: 0.006, halb: 0.05, teile: [1, 0.25, 0.2] })); return k.hall(0.15); } },
  rechenmaschine: { dauer: 0.9, spitze: 0.46, bauen: (k, z) => {
    for (let i = 0; i < 16; i++) k.metall({ ab: i * 0.036, lang: 0.05, f: 900 + z() * 240, laut: 0.5, halb: 0.008, verhaeltnis: [1, 1.7, 2.6] }).rauschen({ ab: i * 0.036, lang: 0.02, f: 2200, laut: 0.6, halb: 0.004 });
    k.rauschen({ ab: 0.56, lang: 0.2, f: [[0, 700], [0.2, 1700]], guete: 2, laut: 0.7, an: 0.03, halb: 0.09 });
    return k.metall({ ab: 0.66, lang: 0.24, f: 2100, laut: 0.4, halb: 0.06 });
  } },
  bilanz: { dauer: 1.5, spitze: 0.72, bauen: (k, z) => {
    // Stempel auf den Tisch, Kasse auf, Papier fliegt
    aufschlag(k, 64, 1.4).rauschen({ lang: 0.08, f: 1200, laut: 0.9, halb: 0.014 }).saettigen(2);
    k.metall({ ab: 0.12, lang: 1.2, f: 2093, laut: 0.55, halb: 0.24, verhaeltnis: [1, 1.5, 2.01, 3.2] }).metall({ ab: 0.2, lang: 1.1, f: 2637, laut: 0.45, halb: 0.22, verhaeltnis: [1, 1.5, 2.01] });
    for (let i = 0; i < 8; i++) muenze(k, 0.22 + i * 0.05 + z() * 0.02, 2800 + z() * 1400, 0.22);
    for (let i = 0; i < 14; i++) k.rauschen({ ab: 0.1 + z() * 0.6, lang: 0.05, f: 2600 + z() * 3400, laut: 0.25 + z() * 0.25, halb: 0.01 });
    return k.hall(0.25);
  } },
  // Cedi: Ball auf Saite, Ball auf Boden, Witz mit Trommel und Grillen, Nudeln
  ballschlag: { dauer: 0.26, spitze: 0.42, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.16, f: [[0, 560 + z() * 60], [0.03, 330 + z() * 30], [0.16, 250]], laut: 1, an: 0.002, halb: 0.026, teile: [1, 0.35, 0.2] })
    .saite({ lang: 0.2, f: 410 + z() * 50, laut: 0.35, dumpf: 0.5 }).rauschen({ lang: 0.03, f: 2300, laut: 0.7, halb: 0.006 }) },
  balltreffer: { dauer: 0.2, spitze: 0.46, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.14, f: [[0, 380 + z() * 50], [0.05, 190 + z() * 20]], laut: 1, an: 0.002, halb: 0.024, teile: [1, 0.3] }).rauschen({ lang: 0.07, f: 1500 + z() * 300, art: 'tief', laut: 0.7, halb: 0.012 }) },
  ass: { dauer: 0.4, spitze: 0.56, fassungen: 2, bauen: (k, z) => wischen(k.ton({ lang: 0.18, f: [[0, 760 + z() * 60], [0.03, 420], [0.18, 300]], laut: 1.2, an: 0.002, halb: 0.03, teile: [1, 0.4, 0.3] }).rauschen({ lang: 0.05, f: 2600, laut: 1, halb: 0.009 }), 1200, 4200, 0.32, 0.8) },
  asstreffer: { dauer: 0.7, spitze: 0.66, fassungen: 2, bauen: (k, z) => aufschlag(k, 96 + z() * 8, 1.2).ton({ lang: 0.2, f: [[0, 620], [0.05, 260]], laut: 0.8, halb: 0.035, teile: [1, 0.3] })
    .metall({ ab: 0.02, lang: 0.6, f: note(15), laut: 0.35, halb: 0.12, verhaeltnis: [1, 2, 3.01] }).metall({ ab: 0.07, lang: 0.55, f: note(22), laut: 0.28, halb: 0.12, verhaeltnis: [1, 2, 3.01] }).saettigen(1.6) },
  aufschlagen: { dauer: 0.5, spitze: 0.66, fassungen: 2, bauen: (k, z) => wischen(k.ton({ lang: 0.24, f: [[0, 640 + z() * 40], [0.04, 260], [0.24, 170]], laut: 1.3, an: 0.002, halb: 0.045, teile: [1, 0.45, 0.25] }).saite({ lang: 0.3, f: 300, laut: 0.5, dumpf: 0.4 }).rauschen({ lang: 0.06, f: 2000, laut: 1, halb: 0.01 }), 800, 3400, 0.42, 0.9) },
  punkt: { dauer: 0.2, spitze: 0.16, bauen: (k) => k.ton({ lang: 0.18, f: note(19), laut: 0.6, an: 0.003, halb: 0.035, teile: [1, 0.2, 0.15] }) },
  spielgewonnen: { dauer: 0.6, spitze: 0.3, bauen: (k) => { [[0, 12], [0.07, 16], [0.14, 19]].forEach(([ab, h]) => k.ton({ ab, lang: 0.34, f: note(h), laut: 0.5, an: 0.004, halb: 0.08, teile: [1, 0.35, 0.2] })); return k.hall(0.2); } },
  pointe: { dauer: 1.35, spitze: 0.6, bauen: (k, z) => {
    // Zwei Trommeln, dann das Becken
    for (const [ab, f, laut] of [[0, 210, 0.9], [0.13, 150, 1], [0.36, 78, 1.2]]) k.ton({ ab, lang: 0.26, f: [[0, f * 1.7], [0.04, f], [0.26, f * 0.8]], laut, an: 0.002, halb: 0.05, teile: [1, 0.3] }).rauschen({ ab, lang: 0.07, f: 1700, laut: laut * 0.6, halb: 0.013 });
    for (let i = 0; i < 5; i++) k.metall({ ab: 0.36, lang: 0.95, f: 3100 + z() * 2600, laut: 0.14, halb: 0.2 });
    return k.rauschen({ ab: 0.36, lang: 0.95, f: [[0, 7200], [0.95, 5200]], laut: 0.7, an: 0.004, halb: 0.2, guete: 0.8 });
  } },
  grillen: { dauer: 1.5, spitze: 0.17, bauen: (k) => {
    for (const ab of [0, 0.5, 1]) for (let i = 0; i < 4; i++) k.ton({ ab: ab + i * 0.055, lang: 0.045, f: 4300, laut: 0.7, an: 0.012, halb: 0.02, teile: [1, 0.3] });
    return k;
  } },
  schluerfen: { dauer: 0.95, spitze: 0.46, fassungen: 2, bauen: (k, z) => {
    // Gabel am Teller, langer Zug, zufriedenes Schmatzen
    for (const ab of [0, 0.09]) k.metall({ ab, lang: 0.16, f: 2600 + z() * 300, laut: 0.3, halb: 0.03, verhaeltnis: [1, 1.62, 2.7] });
    k.rauschen({ ab: 0.2, lang: 0.46, f: [[0, 700], [0.4, 2700 + z() * 300], [0.46, 3400]], guete: 3.2, laut: 1, form: (t) => Math.sin((Math.PI * t) / 0.46) ** 0.6 * (0.55 + 0.45 * Math.abs(Math.sin(t * 78))) });
    for (const ab of [0.72, 0.82]) k.ton({ ab, lang: 0.07, f: [[0, 260], [0.03, 520 + z() * 80]], laut: 0.6, an: 0.004, halb: 0.018, teile: [1, 0.4] }).rauschen({ ab, lang: 0.04, f: 1600, laut: 0.4, halb: 0.008 });
    return k;
  } },
  matchballhoch: { dauer: 0.95, spitze: 0.7, bauen: (k) => {
    k.ton({ lang: 0.3, f: [[0, 520], [0.05, 170], [0.3, 110]], laut: 1.4, an: 0.002, halb: 0.06, teile: [1, 0.5, 0.3] }).saite({ lang: 0.35, f: 190, laut: 0.6, dumpf: 0.4 }).rauschen({ lang: 0.08, f: 1800, laut: 1, halb: 0.014 });
    return k.ton({ ab: 0.06, lang: 0.85, f: [[0, 420], [0.85, 1750]], laut: 0.35, an: 0.05, halb: 0.4, teile: [1, 0.15], zittern: 0.008 }).rauschen({ ab: 0.04, lang: 0.6, f: [[0, 700], [0.6, 3000]], laut: 0.5, an: 0.04, halb: 0.16, guete: 1.5 });
  } },
  matchballfall: { dauer: 0.75, spitze: 0.84, fassungen: 3, bauen: (k, z) => aufschlag(k, 58 + z() * 8, 1.4)
    .ton({ lang: 0.45, f: [[0, 300], [0.06, 128 + z() * 10], [0.3, 170], [0.45, 150]], laut: 0.9, an: 0.003, halb: 0.09, teile: [1, 0.4, 0.2] })
    .rauschen({ lang: 0.5, f: [[0, 1800], [0.5, 300]], art: 'tief', laut: 0.7, halb: 0.09 }).saettigen(1.7) },
  // Julian: Ball gegen Wand, Karten im Fächer, Steuerbescheid, Workshop
  squashschlag: { dauer: 0.22, spitze: 0.4, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.1, f: [[0, 820 + z() * 80], [0.02, 470 + z() * 40], [0.1, 380]], laut: 1, an: 0.001, halb: 0.015, teile: [1, 0.4, 0.3] }).saite({ lang: 0.14, f: 620 + z() * 60, laut: 0.3, dumpf: 0.6 }).rauschen({ lang: 0.03, f: 3000, laut: 0.8, halb: 0.005 }) },
  squashwand: { dauer: 0.42, spitze: 0.56, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.16, f: [[0, 420 + z() * 40], [0.03, 230], [0.16, 200]], laut: 1.2, an: 0.001, halb: 0.028, teile: [1, 0.5, 0.25] }).rauschen({ lang: 0.05, f: 1500, laut: 0.9, halb: 0.009 }).hall(0.35) },
  squashtreffer: { dauer: 0.34, spitze: 0.6, fassungen: 2, bauen: (k, z) => aufschlag(k, 128 + z() * 14, 1).ton({ lang: 0.16, f: [[0, 560], [0.05, 280]], laut: 0.8, an: 0.002, halb: 0.03, teile: [1, 0.35] }).rauschen({ lang: 0.05, f: 2300, laut: 0.7, halb: 0.009 }).saettigen(1.6) },
  austeilen: { dauer: 0.4, spitze: 0.4, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 3; i++) k.rauschen({ ab: i * 0.055, lang: 0.07, f: [[0, 2600 + z() * 500], [0.07, 5200]], laut: 1, an: 0.004, halb: 0.018, guete: 1.1 }).ton({ ab: i * 0.055, lang: 0.03, f: 900 + i * 160, laut: 0.35, halb: 0.006 }); return wischen(k, 900, 3000, 0.3, 0.6); } },
  kartenklatsch: { dauer: 0.2, spitze: 0.44, fassungen: 3, bauen: (k, z) => k.rauschen({ lang: 0.06, f: 2100 + z() * 500, laut: 1.2, halb: 0.01, guete: 0.8 }).ton({ lang: 0.07, f: [[0, 300 + z() * 40], [0.05, 180]], laut: 0.7, halb: 0.015 }) },
  alledrei: { dauer: 0.6, spitze: 0.5, bauen: (k) => { [0, 0.07, 0.14].forEach((ab, i) => k.rauschen({ ab, lang: 0.05, f: 2200, laut: 0.9, halb: 0.009 }).ton({ ab, lang: 0.16, f: note([7, 4, 0][i]), laut: 0.6, an: 0.003, halb: 0.04, teile: trompete })); return aufschlag(k, 110, 0.9, 0.2); } },
  steuerbescheid: { dauer: 0.85, spitze: 0.54, bauen: (k, z) => {
    // Papier, Stempel, Geld klimpert
    k.rauschen({ lang: 0.16, f: [[0, 2400], [0.16, 5200]], laut: 0.6, an: 0.02, halb: 0.06 });
    aufschlag(k, 118, 1.1, 0.14).rauschen({ ab: 0.14, lang: 0.05, f: 1300, laut: 0.7, halb: 0.01 });
    for (let i = 0; i < 6; i++) muenze(k, 0.26 + i * 0.06 + z() * 0.02, 2500 + i * 160 + z() * 200, 0.3);
    return k.hall(0.15);
  } },
  workshop: { dauer: 1.3, spitze: 0.62, bauen: (k, z) => {
    // Stühle rücken, dann klingelt die Moderation
    for (let i = 0; i < 6; i++) k.rauschen({ ab: i * 0.07 + z() * 0.03, lang: 0.12, f: [[0, 420 + z() * 240], [0.12, 700 + z() * 300]], guete: 3, laut: 0.8, an: 0.01, halb: 0.04 }).ton({ ab: i * 0.07 + 0.05, lang: 0.05, f: 190 + z() * 70, laut: 0.7, halb: 0.012 });
    for (const [ab, laut] of [[0.42, 0.6], [0.62, 0.45]]) k.metall({ ab, lang: 0.65, f: 2093, laut, halb: 0.2, verhaeltnis: [1, 2.01, 3.03] });
    return k.hall(0.25);
  } },
  filzstift: { dauer: 0.32, spitze: 0.26, fassungen: 4, bauen: (k, z) => {
    // Quietscht zweimal über das Papier
    for (const ab of [0, 0.13]) k.ton({ ab, lang: 0.11, f: [[0, 1750 + z() * 500], [0.11, 2300 + z() * 500]], laut: 0.35, an: 0.015, halb: 0.06, zittern: 0.03 }).rauschen({ ab, lang: 0.12, f: 3400 + z() * 800, laut: 0.6, an: 0.015, halb: 0.05, guete: 1.6 });
    return k;
  } },
  assbereit: { dauer: 0.42, spitze: 0.24, bauen: (k) => { k.rauschen({ lang: 0.06, f: [[0, 2600], [0.06, 5000]], laut: 0.9, halb: 0.015 }); [[0.05, 12], [0.12, 19]].forEach(([ab, h]) => k.ton({ ab, lang: 0.28, f: note(h), laut: 0.5, an: 0.004, halb: 0.07, teile: [1, 0.3, 0.2] })); return k.hall(0.2); } },
  gezinkt: { dauer: 0.75, spitze: 0.46, bauen: (k) => { wischen(k, 1200, 5200, 0.14, 1); [5, 9, 12, 17].forEach((h, i) => k.ton({ ab: 0.07 + i * 0.045, lang: 0.45, f: note(h), laut: 0.42, an: 0.004, halb: 0.11, teile: [1, 0.4, 0.25, 0.1] })); return k.metall({ ab: 0.26, lang: 0.45, f: note(24), laut: 0.25, halb: 0.12, verhaeltnis: [1, 2, 3.01] }).hall(0.3); } },
  // Tim: Kusshand, viel zu voller Koffer, Durchsage am Flughafen, und dann zählt er
  kusswurf: { dauer: 0.3, spitze: 0.34, fassungen: 3, bauen: (k, z) => wischen(k, 900, 2600, 0.26, 0.5).ton({ lang: 0.09, f: [[0, 620 + z() * 80], [0.05, 1500 + z() * 200], [0.09, 1100]], laut: 0.8, an: 0.012, halb: 0.022, teile: [1, 0.3] }).rauschen({ ab: 0.055, lang: 0.04, f: 3600, laut: 1.1, halb: 0.007, guete: 1.4 }) },
  kusstreffer: { dauer: 0.24, spitze: 0.36, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.08, f: [[0, 480 + z() * 60], [0.03, 980 + z() * 100], [0.08, 760]], laut: 0.9, an: 0.003, halb: 0.02, teile: [1, 0.3] }).rauschen({ lang: 0.03, f: 2800, laut: 0.8, halb: 0.006 }).ton({ ab: 0.03, lang: 0.18, f: note(19), laut: 0.22, an: 0.004, halb: 0.05 }) },
  kofferwurf: { dauer: 0.5, spitze: 0.46, fassungen: 2, bauen: (k, z) => { for (const ab of [0, 0.06]) k.metall({ ab, lang: 0.12, f: 1900 + z() * 300, laut: 0.4, halb: 0.02 }); return wischen(k, 260, 900 + z() * 150, 0.44, 1.2).ton({ ab: 0.02, lang: 0.2, f: [[0, 130], [0.2, 210]], laut: 0.5, an: 0.03, halb: 0.07, teile: [1, 0.5, 0.3] }); } },
  kofferplatz: { dauer: 0.85, spitze: 0.62, fassungen: 2, bauen: (k, z) => {
    // Aufprall, die Schlösser springen auf, dann flattert Stoff
    aufschlag(k, 88 + z() * 10, 1.2);
    for (const ab of [0.03, 0.08]) k.metall({ ab, lang: 0.16, f: 2300 + z() * 500, laut: 0.45, halb: 0.025 });
    for (let i = 0; i < 9; i++) k.rauschen({ ab: 0.08 + i * 0.05 + z() * 0.03, lang: 0.09, f: 900 + z() * 1100, laut: 0.55 - i * 0.03, an: 0.01, halb: 0.025, guete: 0.9 });
    return k.saettigen(1.4);
  } },
  // Chiggi
  antreten: { dauer: 0.3, spitze: 0.3, fassungen: 2, bauen: (k, z) => { for (const ab of [0, 0.1]) k.ton({ ab, lang: 0.08, f: [[0, 190 + z() * 30], [0.08, 95]], laut: 0.8, halb: 0.02 }).rauschen({ ab, lang: 0.05, f: 900 + z() * 300, laut: 0.6, halb: 0.01 }); return k; } },
  getrappel: { dauer: 0.62, spitze: 0.3, fassungen: 3, bauen: (k, z) => { for (let i = 0; i < 6; i++) k.ton({ ab: i * 0.092 + z() * 0.01, lang: 0.07, f: [[0, 170 + z() * 40], [0.07, 80]], laut: 0.8, halb: 0.016 }).rauschen({ ab: i * 0.092, lang: 0.05, f: 700 + z() * 600, laut: 0.5, halb: 0.01 }); return k; } },
  werkzeug: { dauer: 0.5, spitze: 0.46, fassungen: 3, bauen: (k, z) => aufschlag(k, 130 + z() * 20, 0.8).metall({ lang: 0.45, f: 1050 + z() * 350, laut: 0.7, halb: 0.05, verhaeltnis: [1, 2.76, 5.4, 8.93] }) },
  leiter: { dauer: 0.62, spitze: 0.44, fassungen: 2, bauen: (k, z) => {
    // Motor surrt, die drei Teile rasten nacheinander ein
    k.ton({ lang: 0.42, f: [[0, 170], [0.3, 420 + z() * 30], [0.42, 380]], laut: 0.6, an: 0.02, halb: 0.3, teile: [1, 0.7, 0.55, 0.4, 0.3, 0.2] }).rauschen({ lang: 0.4, f: [[0, 700], [0.35, 2300]], laut: 0.5, an: 0.02, halb: 0.2 });
    for (const ab of [0.1, 0.21, 0.33]) k.metall({ ab, lang: 0.25, f: 880 + ab * 900 + z() * 80, laut: 0.5, halb: 0.035, verhaeltnis: [1, 1.9, 3.3] });
    return k.saettigen(1.3);
  } },
  leitertreffer: { dauer: 0.6, spitze: 0.5, fassungen: 2, bauen: (k, z) => aufschlag(k, 105 + z() * 12, 1).metall({ lang: 0.55, f: 640 + z() * 90, laut: 0.8, halb: 0.09, verhaeltnis: [1, 1.63, 2.71, 4.2] }).rauschen({ lang: 0.04, f: 3000, laut: 0.6, halb: 0.008 }) },
  leiterzug: { dauer: 0.6, spitze: 0.42, bauen: (k) => { for (let i = 0; i < 11; i++) k.metall({ ab: i * 0.036, lang: 0.08, f: 1300 + i * 60, laut: 0.4, halb: 0.012 }); return wischen(k, 420, 1900, 0.5, 1.1).ton({ lang: 0.42, f: [[0, 240], [0.4, 560]], laut: 0.35, an: 0.03, halb: 0.2, teile: [1, 0.6, 0.4, 0.2] }); } },
  geldregen: { dauer: 0.9, spitze: 0.36, fassungen: 2, bauen: (k, z) => {
    // Bündel wird aufgeblättert, dazwischen klimpern Münzen
    for (let i = 0; i < 14; i++) k.rauschen({ ab: i * 0.028 + z() * 0.008, lang: 0.05, f: 2400 + z() * 2600, laut: 0.7, halb: 0.009 });
    k.rauschen({ ab: 0.12, lang: 0.7, f: [[0, 1700], [0.7, 3600]], laut: 0.35, an: 0.1, halb: 0.24, guete: 0.8 });
    for (let i = 0; i < 5; i++) muenze(k, 0.2 + i * 0.09 + z() * 0.05, 2700 + z() * 1500, 0.32);
    return k;
  } },
  fahnenwurf: { dauer: 0.5, spitze: 0.36, fassungen: 2, bauen: (k, z) => { wischen(k, 260, 980 + z() * 150, 0.36, 1); for (let i = 0; i < 5; i++) k.rauschen({ ab: 0.06 + i * 0.075, lang: 0.07, f: 620 + z() * 260, art: 'tief', laut: 0.8, an: 0.006, halb: 0.016 }); return k; } },
  fahnenstich: { dauer: 0.75, spitze: 0.6, fassungen: 2, bauen: (k, z) => { aufschlag(k, 84 + z() * 10, 1.3).ton({ ab: 0.02, lang: 0.4, f: 175 + z() * 15, laut: 0.7, an: 0.003, halb: 0.09, teile: [1, 0.3, 0.5, 0.2], zittern: 0.05 }); for (let i = 0; i < 4; i++) k.rauschen({ ab: 0.14 + i * 0.12, lang: 0.09, f: 560 + z() * 300, art: 'tief', laut: 0.6 - i * 0.1, an: 0.008, halb: 0.022 }); return k; } },
  bauzaun: { dauer: 1.1, spitze: 0.72, fassungen: 2, bauen: (k, z) => {
    // Er landet, dann knallt ein Gitter nach dem anderen aus dem Boden
    aufschlag(k, 58, 1.5);
    for (let i = 0; i < 9; i++) k.metall({ ab: 0.03 + i * 0.026, lang: 0.4, f: 420 + z() * 380, laut: 0.5, halb: 0.06, verhaeltnis: [1, 1.71, 2.9, 4.6] }).rauschen({ ab: 0.03 + i * 0.026, lang: 0.04, f: 1900 + z() * 900, laut: 0.5, halb: 0.008 });
    return k.metall({ ab: 0.3, lang: 0.7, f: 310, laut: 0.5, halb: 0.16, verhaeltnis: [1, 2.4, 3.9] }).saettigen(1.4);
  } },
  zaunweg: { dauer: 0.6, spitze: 0.36, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 6; i++) k.metall({ ab: i * 0.045 + z() * 0.02, lang: 0.25, f: 520 + z() * 300 - i * 30, laut: 0.5, halb: 0.035, verhaeltnis: [1, 1.71, 2.9] }); return k.rauschen({ ab: 0.05, lang: 0.4, f: [[0, 1200], [0.4, 400]], laut: 0.5, an: 0.03, halb: 0.12 }); } },
  zwinkern: { dauer: 0.6, spitze: 0.34, bauen: (k) => k.ton({ lang: 0.4, f: note(24), laut: 0.5, an: 0.002, halb: 0.07, teile: [1, 0.2, 0.3] }).metall({ ab: 0.05, lang: 0.5, f: note(31), laut: 0.35, halb: 0.1, verhaeltnis: [1, 2, 3.01] }).hall(0.3) },
  betoert: { dauer: 0.95, spitze: 0.4, bauen: (k) => { [0, 4, 7, 11, 12, 16].forEach((h, i) => k.ton({ ab: i * 0.052, lang: 0.55, f: note(h + 3), laut: 0.42, an: 0.006, halb: 0.13, teile: [1, 0.35, 0.12] })); return k.ton({ ab: 0.32, lang: 0.55, f: [[0, note(15)], [0.2, note(19)], [0.55, note(14)]], laut: 0.35, an: 0.05, halb: 0.2, zittern: 0.02 }).hall(0.35); } },
  lastminute: { dauer: 1.5, spitze: 0.5, bauen: (k) => {
    // Gong wie vor einer Durchsage, darüber zieht der Propeller los
    [[0, 7], [0.24, 3]].forEach(([ab, h]) => k.ton({ ab, lang: 1.1, f: note(h), laut: 0.5, an: 0.004, halb: 0.26, teile: [1, 0.25, 0.3, 0.08] }));
    return k.rauschen({ lang: 0.85, f: [[0, 260], [0.3, 1500], [0.85, 420]], laut: 1, guete: 1.1, form: (t) => Math.min(1, t / 0.12) * Math.max(0, 1 - t / 0.85) * (0.55 + 0.45 * Math.abs(Math.sin(t * 150))) }).hall(0.25);
  } },
  stempeln: { dauer: 0.42, spitze: 0.48, fassungen: 2, bauen: (k, z) => k.ton({ lang: 0.05, f: 1400 + z() * 200, laut: 0.3, halb: 0.01 }).rauschen({ lang: 0.03, f: 2600, laut: 0.6, halb: 0.006 }).ton({ ab: 0.07, lang: 0.16, f: [[0, 260], [0.03, 130], [0.16, 100]], laut: 1.2, an: 0.002, halb: 0.03, teile: [1, 0.4] }).rauschen({ ab: 0.07, lang: 0.06, f: 1100, laut: 0.9, halb: 0.011 }).metall({ ab: 0.2, lang: 0.2, f: 2100, laut: 0.16, halb: 0.03 }) },
  eins: { dauer: 0.6, spitze: 0.5, bauen: (k) => aufschlag(k, 92, 0.7).stimme({ ab: 0.01, laute: lautfolge('aains'), hoehe: [[0, 165], [0.18, 185], [0.45, 150]], laut: 1.5 }).ton({ lang: 0.4, f: note(0), laut: 0.22, an: 0.004, halb: 0.09, teile: [1, 0.4, 0.2] }).hall(0.2) },
  zwei: { dauer: 0.6, spitze: 0.58, bauen: (k) => aufschlag(k, 84, 0.9).stimme({ ab: 0.01, laute: lautfolge('tsuaai'), hoehe: [[0, 185], [0.2, 210], [0.5, 175]], laut: 1.5 }).ton({ lang: 0.4, f: note(4), laut: 0.24, an: 0.004, halb: 0.09, teile: [1, 0.4, 0.2] }).hall(0.2) },
  drei: { dauer: 1.3, spitze: 0.8, bauen: (k) => {
    aufschlag(k, 58, 1.6).ton({ lang: 0.6, f: [[0, 140], [0.1, 54], [0.6, 36]], laut: 1.1, halb: 0.14 });
    k.stimme({ ab: 0.01, laute: lautfolge('draaaaai'), hoehe: [[0, 200], [0.2, 265], [0.7, 190]], laut: 1.7 });
    [7, 11, 14, 19].forEach((h, i) => k.ton({ ab: 0.03 + i * 0.05, lang: 0.8, f: note(h), laut: 0.34, an: 0.006, halb: 0.18, teile: [1, 0.4, 0.2, 0.1] }));
    return k.saettigen(1.5).hall(0.35);
  } },
  startschuss: { dauer: 1.3, spitze: 0.6, bauen: (k) => { k.rauschen({ lang: 0.3, f: 2400, laut: 1.4, halb: 0.022, guete: 0.6 }).ton({ lang: 0.2, f: [[0, 420], [0.06, 90]], laut: 1.1, halb: 0.03 }); for (let i = 0; i < 6; i++) k.metall({ ab: 0.22 + i * 0.14, lang: 0.6, f: 1180, laut: 0.45, halb: 0.09, verhaeltnis: [1, 2.02, 2.76, 4.1] }); return k.saettigen(1.6).hall(0.3); } },
  ueberrundet: { dauer: 0.42, spitze: 0.44, fassungen: 2, bauen: (k, z) => aufschlag(wischen(k, 700, 3200 + z() * 400, 0.26, 1.1), 120, 0.7, 0.05).metall({ ab: 0.06, lang: 0.3, f: 1320 + z() * 60, laut: 0.35, halb: 0.06, verhaeltnis: [1, 2.02, 2.76] }) },
  zieleinlauf: { dauer: 2, spitze: 0.56, bauen: (k, z) => {
    // Zielband reißt, kurze Fanfare, dahinter klatscht das Publikum
    k.rauschen({ lang: 0.12, f: [[0, 1800], [0.12, 5200]], laut: 1, halb: 0.03, guete: 1.2 });
    [[0.06, 0, 0.13], [0.2, 0, 0.13], [0.34, 5, 0.7]].forEach(([ab, h, lang]) => { for (const t of [0, 4, 7]) k.ton({ ab, lang: lang + 0.06, f: note(h + t), laut: 0.42, an: 0.012, halb: lang, teile: trompete }); });
    for (let i = 0; i < 70; i++) k.rauschen({ ab: 0.2 + z() * 1.6, lang: 0.03, f: 1300 + z() * 1500, laut: 0.24 + z() * 0.2, halb: 0.007 });
    return k.hall(0.3);
  } },
  schwung: { dauer: 0.24, spitze: 0.3, fassungen: 3, bauen: (k, z) => wischen(k, 420 + z() * 120, 1500 + z() * 500, 0.22) },
  treffer: { dauer: 0.3, spitze: 0.6, fassungen: 3, bauen: (k, z) => aufschlag(k, 95 + z() * 28).rauschen({ lang: 0.05, f: 2900 + z() * 800, laut: 0.45, halb: 0.008 }).saettigen(2) },
  betaeubt: { dauer: 0.75, spitze: 0.46, fassungen: 2, bauen: (k, z) => {
    // Dumpfer Schlag, danach klingelt der Kopf
    aufschlag(k, 58 + z() * 6, 1.1).ton({ lang: 0.7, f: [[0, 1870 + z() * 60], [0.7, 1840]], laut: 0.3, an: 0.004, halb: 0.24, teile: [1, 0, 0.12], zittern: 0.004 });
    return k.metall({ lang: 0.4, f: 520 + z() * 40, laut: 0.4, halb: 0.09, verhaeltnis: [1, 1.52, 2.31] }).hall(0.2);
  } },
  wucht: { dauer: 0.55, spitze: 0.72, fassungen: 2, bauen: (k, z) => aufschlag(k, 62 + z() * 10, 1.3).ton({ lang: 0.5, f: [[0, 130], [0.09, 52], [0.5, 38]], laut: 1, halb: 0.13 }).rauschen({ lang: 0.35, f: [[0, 2400], [0.3, 300]], art: 'tief', laut: 0.6, halb: 0.05 }).saettigen(2.4) },
  sehne: { dauer: 0.4, spitze: 0.36, fassungen: 3, bauen: (k, z) => k.saite({ lang: 0.36, f: 128 + z() * 22, laut: 0.9, dumpf: 0.6 }).rauschen({ ab: 0.01, lang: 0.16, f: [[0, 3200], [0.16, 1100]], laut: 0.5, halb: 0.03 }) },
  zauber: { dauer: 0.42, spitze: 0.34, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.36, f: [[0, 340 + z() * 60], [0.12, 780 + z() * 80], [0.36, 540]], laut: 0.6, an: 0.012, halb: 0.09, teile: [1, 0.35, 0.18] }).rauschen({ lang: 0.36, f: [[0, 900], [0.1, 3400], [0.36, 1300]], laut: 0.5, an: 0.02, halb: 0.07, guete: 2 }).hall(0.3) },
  zischen: { dauer: 0.32, spitze: 0.3, fassungen: 3, bauen: (k, z) => k.rauschen({ lang: 0.3, f: [[0, 5200 + z() * 900], [0.3, 2800]], laut: 0.8, halb: 0.05, guete: 0.9 }).ton({ lang: 0.12, f: [[0, 260], [0.1, 120]], laut: 0.7, halb: 0.03 }) },
  feuer: { dauer: 0.6, spitze: 0.45, fassungen: 2, bauen: (k, z) => k.rauschen({ lang: 0.58, f: [[0, 260], [0.14, 1150 + z() * 200], [0.58, 280]], art: 'tief', laut: 1, an: 0.06, halb: 0.13 }).rauschen({ lang: 0.5, f: 2600, laut: 0.25, an: 0.05, halb: 0.1 }) },
  explosion: { dauer: 0.95, spitze: 0.75, fassungen: 2, bauen: (k, z) => k.ton({ lang: 0.6, f: [[0, 150], [0.12, 48], [0.6, 34]], laut: 1.2, halb: 0.14 }).rauschen({ lang: 0.9, f: [[0, 3600 + z() * 500], [0.18, 900], [0.9, 180]], art: 'tief', laut: 1.2, halb: 0.12 }).saettigen(2.2).hall(0.35) },
  frost: { dauer: 0.7, spitze: 0.4, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 7; i++) k.metall({ ab: i * 0.028, lang: 0.45, f: 1500 + z() * 1900, laut: 0.35, halb: 0.07 }); return k.rauschen({ lang: 0.4, f: [[0, 7000], [0.4, 3000]], laut: 0.35, halb: 0.07 }).hall(0.4); } },
  stern: { dauer: 0.6, spitze: 0.5, fassungen: 3, bauen: (k, z) => aufschlag(k, 80 + z() * 14, 1).metall({ lang: 0.55, f: 880 + z() * 260, laut: 0.4, halb: 0.09 }).hall(0.3) },
  erde: { dauer: 0.8, spitze: 0.66, fassungen: 2, bauen: (k, z) => { aufschlag(k, 52, 1.2); for (let i = 0; i < 7; i++) k.rauschen({ ab: 0.06 + z() * 0.45, lang: 0.09, f: 500 + z() * 900, laut: 0.4, halb: 0.014 }); return k.rauschen({ lang: 0.7, f: 170, art: 'tief', laut: 1.4, halb: 0.16 }).saettigen(2); } },
  fels: { dauer: 1.3, spitze: 0.9, bauen: (k, z) => { aufschlag(k, 42, 1.4); for (let i = 0; i < 16; i++) k.rauschen({ ab: 0.05 + z() * 0.85, lang: 0.12, f: 350 + z() * 1100, laut: 0.55 * (1 - i / 22), halb: 0.02 }); return k.ton({ lang: 0.9, f: [[0, 110], [0.15, 38], [0.9, 28]], laut: 1.4, halb: 0.22 }).rauschen({ lang: 1.2, f: 210, art: 'tief', laut: 1.6, halb: 0.24 }).saettigen(2.6).hall(0.3); } },
  kette: { dauer: 0.5, spitze: 0.42, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 6; i++) k.metall({ ab: i * 0.045 + z() * 0.012, lang: 0.2, f: 1250 + z() * 700, laut: 0.5, halb: 0.025 }); return k; } },
  staerkung: { dauer: 0.75, spitze: 0.4, bauen: (k) => { [0, 4, 7, 12].forEach((h, i) => k.ton({ ab: i * 0.055, lang: 0.5, f: note(h - 5), laut: 0.5, an: 0.01, halb: 0.12, teile: [1, 0.3, 0.12] })); return k.hall(0.35); } },
  sprung: { dauer: 0.36, spitze: 0.34, fassungen: 2, bauen: (k, z) => wischen(k, 260, 1050 + z() * 240, 0.34) },
  gefallen: { dauer: 0.9, spitze: 0.6, bauen: (k) => aufschlag(k, 70, 1).ton({ ab: 0.03, lang: 0.8, f: [[0, 330], [0.75, 98]], laut: 0.55, an: 0.02, halb: 0.2, teile: [1, 0.5, 0.35, 0.2] }).hall(0.3) },
  belebt: { dauer: 1.1, spitze: 0.36, bauen: (k) => { [0, 3, 7, 10, 15].forEach((h, i) => k.ton({ ab: i * 0.075, lang: 0.7, f: note(h), laut: 0.45, an: 0.015, halb: 0.16, teile: [1, 0.25, 0.1] })); return k.rauschen({ lang: 0.8, f: [[0, 900], [0.8, 4200]], laut: 0.2, an: 0.25, halb: 0.16 }).hall(0.4); } },

  // Aron
  // Kurzes Sausen beim Werfen, dumpfer Klaps beim Treffen: ein mit Körnern gefüllter Stoffball
  ballwurf: { dauer: 0.22, spitze: 0.26, fassungen: 3, bauen: (k, z) => wischen(k, 520 + z() * 80, 1500 + z() * 300, 0.2) },
  ballklaps: { dauer: 0.2, spitze: 0.42, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.12, f: [[0, 300 + z() * 50], [0.08, 150]], laut: 0.9, halb: 0.022, teile: [1, 0.25] }).rauschen({ lang: 0.09, f: 1100 + z() * 300, art: 'tief', laut: 0.9, halb: 0.014 }).rauschen({ ab: 0.02, lang: 0.12, f: 3800, laut: 0.18, halb: 0.03 }) },
  karte: {
    dauer: 0.42, spitze: 0.42, fassungen: 3, bauen: (k, z) => {
      // Papier flattert: Rauschen, das vierzigmal pro Sekunde an- und abschwillt
      const takt = 38 + z() * 8;
      return k.rauschen({ lang: 0.05, f: 4200, laut: 0.8, halb: 0.008 }).rauschen({ ab: 0.02, lang: 0.38, f: [[0, 2600], [0.38, 1700]], guete: 0.9, laut: 0.7, form: (t) => huelle(t, 0.02, 0.09) * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * takt * t))) });
    },
  },
  stempel: { dauer: 0.6, spitze: 0.56, fassungen: 3, bauen: (k, z) => {
    // Der Zettel klatscht hin, dann kommt der Stempel: erst das Kissen, dann das Papier
    k.rauschen({ lang: 0.09, f: 1900 + z() * 500, laut: 0.9, halb: 0.012, guete: 0.8 });
    for (const [ab, laut] of [[0.09, 0.5], [0.21, 1]]) k.ton({ ab, lang: 0.13, f: [[0, 240 + z() * 30], [0.05, 105]], laut, halb: 0.026, teile: [1, 0.3] }).rauschen({ ab, lang: 0.05, f: 1100, laut: laut * 0.8, halb: 0.01 });
    return k.metall({ ab: 0.24, lang: 0.34, f: note(19 + Math.floor(z() * 3) * 2), laut: 0.24, halb: 0.07, verhaeltnis: [1, 2, 3.01] }).hall(0.12);
  } },
  griff: { dauer: 0.34, spitze: 0.4, fassungen: 2, bauen: (k, z) => k.ton({ lang: 0.3, f: [[0, 190], [0.12, 460 + z() * 60], [0.3, 330]], laut: 0.5, an: 0.01, halb: 0.08, teile: [1, 0.6, 0.3, 0.15] }).rauschen({ lang: 0.26, f: [[0, 700], [0.12, 2100], [0.26, 900]], laut: 0.6, an: 0.03, halb: 0.06 }) },
  muenzen: { dauer: 0.95, spitze: 0.34, fassungen: 3, bauen: (k, z) => { for (let i = 0; i < 9; i++) muenze(k, 0.02 + i * 0.058 + z() * 0.03, 2300 + z() * 1700, 0.55 - i * 0.025); return k.hall(0.15); } },
  leer: { dauer: 0.5, spitze: 0.34, bauen: (k) => muenze(k, 0, 1500, 0.4).ton({ ab: 0.12, lang: 0.34, f: [[0, 240], [0.3, 150]], laut: 0.8, an: 0.02, halb: 0.12, teile: [1, 0.7, 0.5, 0.3] }) },
  hupe: { dauer: 0.62, spitze: 0.42, bauen: (k) => { for (const [ab, lang] of [[0, 0.13], [0.2, 0.36]]) for (const f of [311, 392]) k.ton({ ab, lang, f: [[0, f], [lang * 0.8, f], [lang, f * 0.9]], laut: 0.5, an: 0.012, halb: 0.6, teile: [0.6, 1, 0.8, 0.6, 0.35, 0.2] }); return k; } },
  motor: {
    dauer: 1, spitze: 0.34, schleife: true, bauen: (k) => {
      // Zwölf Zündungen je Sekunde, jede fünfte setzt aus: ein müder Motor
      const n = 24;
      for (let i = 0; i < n; i++) {
        if (i % 5 === 3) continue;
        k.ton({ ab: i / n, lang: 0.09, f: [[0, 105], [0.09, 62]], laut: 0.9, halb: 0.018, teile: [1, 0.7, 0.4, 0.3] });
        k.rauschen({ ab: i / n, lang: 1 / n, f: 620, laut: 0.55, halb: 0.01, guete: 0.9 });
      }
      return k.saettigen(1.6);
    },
  },
  pause: {
    dauer: 1.5, spitze: 0.38, bauen: (k, z) => {
      // Drei Bälle werfen und fangen, Feuerzeug, erster Zug
      for (let i = 0; i < 4; i++) {
        const ab = i * 0.19;
        k.rauschen({ ab: ab + 0.03, lang: 0.13, f: [[0, 700 + z() * 90], [0.07, 1700 + i * 120], [0.13, 700]], guete: 1.6, laut: 0.25, form: (s) => Math.sin((Math.PI * s) / 0.13) ** 2 });
        k.ton({ ab, lang: 0.12, f: [[0, 250 + i * 34], [0.1, 150 + i * 20]], laut: 0.9, halb: 0.028, teile: [1, 0.25] }).rauschen({ ab, lang: 0.07, f: 900, art: 'tief', laut: 0.7, halb: 0.014 });
      }
      for (const ab of [0.78, 0.92]) k.rauschen({ ab, lang: 0.03, f: 4600 + z() * 600, laut: 0.8, halb: 0.004 }).ton({ ab, lang: 0.02, f: 2400, laut: 0.4, halb: 0.004 });
      return k.rauschen({ ab: 0.98, lang: 0.5, f: [[0, 3600], [0.5, 1500]], laut: 0.35, an: 0.09, halb: 0.12 });
    },
  },
  solo: {
    dauer: 1.35, spitze: 0.72, bauen: (k) => {
      const hoehe: Verlauf = [[0, 150], [0.2, 172], [0.42, 160], [0.62, 190], [0.95, 232], [1.25, 150]];
      return k.stimme({ laute: lautfolge('soolo espaaañooool'), hoehe, laut: 1, tempo: 1.08 }).hall(0.3);
    },
  },
  gebrabbel: {
    dauer: 1.9, spitze: 0.4, fassungen: 2, bauen: (k, z) => {
      const silben = ['ke', 'no', 'pa', 'ra', 'el', 'ta', 'ko', 'mo', 'es', 'to', 'bi', 'en', 'ka', 'tai', 'po', 'da', 'le', 'si', 'mañ', 'la', 'un', 'pe'];
      const text = Array.from({ length: 13 }, (_, i) => silben[Math.floor(z() * silben.length)] + (i % 5 === 4 ? ' ' : '')).join('');
      const hoehe: [number, number][] = Array.from({ length: 12 }, (_, i) => [i * 0.17, 135 + z() * 85]);
      return k.stimme({ laute: lautfolge(text), hoehe, laut: 1, tempo: 1.15 }).hall(0.2);
    },
  },
  welle: { dauer: 0.4, spitze: 0.34, fassungen: 3, bauen: (k, z) => k.saite({ lang: 0.38, f: note(-9 + Math.floor(z() * 3) * 5), laut: 0.6, dumpf: 0.4 }).saite({ ab: 0.018, lang: 0.36, f: note(-2 + Math.floor(z() * 2) * 5), laut: 0.5, dumpf: 0.35 }).ton({ lang: 0.2, f: [[0, 120], [0.15, 70]], laut: 0.7, halb: 0.05 }) },
  ole: {
    dauer: 1.5, spitze: 0.78, bauen: (k) => {
      aufschlag(k, 58, 1.1);
      for (const h of [-5, -1, 2, 7]) k.ton({ lang: 0.75, f: [[0, note(h - 0.6)], [0.05, note(h)]], laut: 0.32, an: 0.014, halb: 0.2, teile: trompete, zittern: 0.005 });
      for (const [ab, h] of [[0.03, 190], [0.05, 238], [0.045, 285]]) k.stimme({ ab, laute: lautfolge('ooleeeee'), hoehe: [[0, h], [0.18, h * 1.25], [0.75, h * 1.02]], laut: 0.6 });
      return k.rauschen({ lang: 0.9, f: [[0, 5200], [0.9, 2400]], laut: 0.25, halb: 0.16 }).hall(0.4);
    },
  },

  // Adi Hü
  kartenwurf: { dauer: 0.24, spitze: 0.4, fassungen: 3, bauen: (k, z) => wischen(k, 1500 + z() * 300, 4200 + z() * 700, 0.2).rauschen({ lang: 0.035, f: 3600, laut: 1, halb: 0.006 }) },
  kartentreffer: { dauer: 0.26, spitze: 0.52, fassungen: 3, bauen: (k, z) => k.rauschen({ lang: 0.07, f: 1700 + z() * 500, laut: 1, halb: 0.01, guete: 0.8 }).ton({ lang: 0.2, f: [[0, 260 + z() * 40], [0.04, 120]], laut: 0.9, halb: 0.035 }).saettigen(1.8) },
  herzwurf: { dauer: 0.5, spitze: 0.46, fassungen: 2, bauen: (k, z) => { wischen(k, 700, 3000 + z() * 400, 0.34); for (const [ab, h] of [[0, 3], [0.045, 7], [0.09, 10]]) k.ton({ ab, lang: 0.36, f: note(h), laut: 0.35, an: 0.006, halb: 0.09, teile: [1, 0.5, 0.25] }); return k.hall(0.2); } },
  herztreffer: { dauer: 1, spitze: 0.46, bauen: (k) => { aufschlag(k, 58, 1.4); for (const h of [-9, -2, 3, 10]) k.ton({ ab: 0.02, lang: 0.6, f: note(h), laut: 0.34, an: 0.008, halb: 0.15, teile: trompete }); return k.metall({ lang: 0.8, f: 720, laut: 0.4, halb: 0.12 }).saettigen(1.8).hall(0.35); } },
  papier: {
    dauer: 0.34, spitze: 0.36, fassungen: 3, bauen: (k, z) => {
      for (let i = 0; i < 9; i++) k.rauschen({ ab: z() * 0.22, lang: 0.05, f: 2800 + z() * 3600, laut: 0.4 + z() * 0.5, halb: 0.008 });
      return wischen(k, 500, 1600 + z() * 300, 0.3, 0.8);
    },
  },
  kleben: { dauer: 0.55, spitze: 0.52, fassungen: 2, bauen: (k, z) => { aufschlag(k, 105, 0.7); for (let i = 0; i < 5; i++) k.ton({ ab: 0.04 + i * 0.06 + z() * 0.02, lang: 0.09, f: [[0, 130 + z() * 60], [0.06, 300 + z() * 120]], laut: 0.5 - i * 0.06, an: 0.01, halb: 0.03, teile: [1, 0.4, 0.2] }); return k.rauschen({ lang: 0.4, f: [[0, 700], [0.4, 260]], art: 'tief', laut: 0.7, an: 0.01, halb: 0.07 }); } },
  feuerzeug: {
    dauer: 1, spitze: 0.4, bauen: (k, z) => {
      for (const ab of [0, 0.11]) k.rauschen({ ab, lang: 0.03, f: 4600 + z() * 600, laut: 0.9, halb: 0.004 }).ton({ ab, lang: 0.02, f: 2400, laut: 0.4, halb: 0.004 });
      return k.rauschen({ ab: 0.13, lang: 0.8, f: [[0, 700], [0.15, 2300], [0.8, 500]], laut: 0.75, an: 0.07, halb: 0.16, guete: 0.8 });
    },
  },
  daneben: { dauer: 0.75, spitze: 0.42, bauen: (k) => k.ton({ lang: 0.24, f: note(-14), laut: 0.8, an: 0.012, halb: 0.12, teile: trompete }).ton({ ab: 0.22, lang: 0.5, f: [[0, note(-18)], [0.45, note(-20)]], laut: 0.8, an: 0.012, halb: 0.18, teile: trompete, zittern: 0.02 }) },
  wut: {
    dauer: 1.1, spitze: 0.6, bauen: (k) => {
      const hoehe: Verlauf = [[0, 105], [0.18, 190], [0.5, 172], [0.95, 100]];
      k.stimme({ laute: lautfolge('uaaaaaaaaa'), hoehe, laut: 1.3 }).saettigen(3);
      return aufschlag(k, 55, 0.8).rauschen({ lang: 0.7, f: [[0, 900], [0.3, 2200], [0.7, 500]], laut: 0.25, an: 0.06, halb: 0.16 }).hall(0.25);
    },
  },
  herzschlag: { dauer: 0.4, spitze: 0.5, bauen: (k) => k.ton({ lang: 0.16, f: [[0, 88], [0.05, 52]], laut: 1, an: 0.006, halb: 0.035 }).ton({ ab: 0.17, lang: 0.2, f: [[0, 74], [0.05, 46]], laut: 0.75, an: 0.006, halb: 0.04 }) },
  verwandeln: {
    dauer: 1, spitze: 0.62, bauen: (k, z) => {
      for (let i = 0; i < 26; i++) k.rauschen({ ab: z() * 0.4, lang: 0.06, f: 1900 + z() * 4200, laut: 0.5 + z() * 0.5, halb: 0.01 });
      return k.rauschen({ lang: 0.75, f: [[0, 300], [0.6, 5200]], laut: 0.5, form: (t) => (t / 0.75) ** 2 }).ton({ lang: 0.75, f: [[0, 110], [0.7, 660]], laut: 0.3, an: 0.5, halb: 0.2, teile: [1, 0.6, 0.4, 0.3] });
    },
  },
  techno: {
    // Genau zwei Schläge bei 125 in der Minute. Jede Welle der Tanzfläche spielt den nächsten Teil
    dauer: 1.02, spitze: 0.62, fassungen: 4, bauen: (k, z) => {
      const S = 0.48;
      const lauf = [[-33, -33, -30], [-33, -21, -33], [-33, -26, -28], [-33, -33, -21]][Math.floor(z() * 4)];
      for (const s of [0, 1]) {
        k.ton({ ab: s * S, lang: 0.26, f: [[0, 190], [0.03, 82], [0.12, 50], [0.26, 44]], laut: 1.5, halb: 0.075 }).rauschen({ ab: s * S, lang: 0.02, f: 3200, laut: 0.5, halb: 0.003 });
        k.rauschen({ ab: s * S + S / 2, lang: 0.1, f: 9000, art: 'hoch', laut: 0.42, halb: 0.024 });
        for (let i = 0; i < 3; i++) k.ton({ ab: s * S + (i + 1) * S * 0.25, lang: 0.11, f: note(lauf[(i + s) % 3]), laut: 0.5, an: 0.004, halb: 0.05, teile: [1, 0.8, 0.55, 0.42, 0.3, 0.2] });
      }
      return k.rauschen({ ab: S, lang: 0.16, f: 1700, laut: 0.55, halb: 0.03, guete: 0.8 }).saettigen(1.7);
    },
  },
  strobo: { dauer: 0.6, spitze: 0.44, fassungen: 2, bauen: (k, z) => k.rauschen({ lang: 0.05, f: 5200, laut: 1, halb: 0.008 }).ton({ lang: 0.5, f: [[0, 3200 + z() * 300], [0.5, 900]], laut: 0.35, halb: 0.09 }).ton({ lang: 0.3, f: [[0, 420], [0.28, 90]], laut: 0.7, halb: 0.07, teile: [1, 0.5, 0.4, 0.3] }).hall(0.35) },

  // Robin
  pokalwurf: { dauer: 0.5, spitze: 0.42, fassungen: 2, bauen: (k, z) => wischen(k, 380, 1500 + z() * 250, 0.26, 0.9).metall({ ab: 0.03, lang: 0.4, f: 720 + z() * 60, laut: 0.25, halb: 0.09, verhaeltnis: [1, 2.02, 3.1] }) },
  pokaltreffer: {
    dauer: 0.95, spitze: 0.52, fassungen: 3, bauen: (k, z) => {
      // Blech auf Kopf, dann scheppert der Pokal über den Boden und läuft aus
      const f = 520 + z() * 60;
      aufschlag(k, 110, 0.8);
      for (const [ab, laut] of [[0, 1], [0.27, 0.4], [0.41, 0.28], [0.5, 0.18]]) k.metall({ ab, lang: 0.5, f: f * (1 + ab * 0.3), laut, halb: 0.1, verhaeltnis: [1, 1.52, 2.38, 3.9, 5.2] }).rauschen({ ab, lang: 0.03, f: 3000, laut: laut * 0.5, halb: 0.006 });
      return k.rauschen({ ab: 0.03, lang: 0.4, f: [[0, 2300], [0.4, 700]], laut: 0.4, an: 0.02, halb: 0.09 });
    },
  },
  glasschlag: { dauer: 0.45, spitze: 0.4, fassungen: 3, bauen: (k, z) => k.metall({ lang: 0.42, f: 1350 + z() * 350, laut: 0.7, halb: 0.055, verhaeltnis: [1, 2.32, 4.25, 6.63] }).rauschen({ lang: 0.04, f: 3400, laut: 0.5, halb: 0.007 }).rauschen({ ab: 0.04, lang: 0.3, f: [[0, 2400], [0.3, 800]], laut: 0.4, an: 0.02, halb: 0.06 }) },
  kasse: {
    dauer: 0.85, spitze: 0.5, fassungen: 2, bauen: (k, z) => {
      // Schublade springt auf, dann die Klingel
      k.rauschen({ lang: 0.05, f: 2400, laut: 0.9, halb: 0.008 }).rauschen({ ab: 0.05, lang: 0.09, f: 900, laut: 0.8, halb: 0.02 });
      aufschlag(k, 120, 0.8, 0.09);
      k.metall({ ab: 0.13, lang: 0.7, f: 2350 + z() * 120, laut: 0.6, halb: 0.14, verhaeltnis: [1, 1.5, 2.01, 3.2] });
      for (let i = 0; i < 4; i++) muenze(k, 0.17 + i * 0.05 + z() * 0.02, 3000 + z() * 1200, 0.3);
      return k;
    },
  },
  tabelle: {
    dauer: 0.5, spitze: 0.36, fassungen: 2, bauen: (k, z) => {
      for (let i = 0; i < 6; i++) k.rauschen({ ab: i * 0.045, lang: 0.05, f: 2600 + z() * 2600, laut: 0.5, halb: 0.01 });
      return wischen(k, 700, 2300 + z() * 300, 0.36);
    },
  },
  fehlerton: { dauer: 0.7, spitze: 0.46, fassungen: 2, bauen: (k, z) => { [7, 3, 8, -1, 5].forEach((h, i) => k.ton({ ab: i * 0.085, lang: 0.09, f: note(h - 9 + Math.floor(z() * 2)), laut: 0.6, an: 0.004, halb: 0.05, teile: [1, 0, 0.5, 0, 0.33, 0, 0.2] })); return k.ton({ ab: 0.44, lang: 0.24, f: [[0, 196], [0.22, 150]], laut: 0.8, an: 0.006, halb: 0.1, teile: [1, 0, 0.5, 0, 0.33, 0, 0.2] }).rauschen({ lang: 0.05, f: 1800, laut: 0.7, halb: 0.01 }); } },
  vollgas: {
    dauer: 1.05, spitze: 0.6, bauen: (k, z) => {
      // Reifen quietschen, der Motor dreht hoch
      k.ton({ lang: 0.4, f: [[0, 1250], [0.1, 1480 + z() * 80], [0.4, 1180]], laut: 0.3, an: 0.015, halb: 0.16, teile: [1, 0.5, 0.6, 0.3], zittern: 0.02 }).rauschen({ lang: 0.4, f: 2700, laut: 0.35, an: 0.02, halb: 0.12 });
      return k.ton({ lang: 1, f: [[0, 95], [0.35, 210], [0.42, 165], [0.95, 300]], laut: 1, an: 0.03, halb: 0.55, teile: [1, 0.85, 0.7, 0.6, 0.45, 0.35, 0.25, 0.2] }).rauschen({ lang: 1, f: [[0, 500], [0.9, 1700]], laut: 0.5, an: 0.05, halb: 0.4 }).saettigen(2.6);
    },
  },
  rennmotor: {
    dauer: 1, spitze: 0.36, schleife: true, bauen: (k) => {
      const n = 60;
      for (let i = 0; i < n; i++) k.ton({ ab: i / n, lang: 1 / n, f: [[0, 230], [1 / n, 140]], laut: 0.9, halb: 0.0032, teile: [1, 0.8, 0.6, 0.4, 0.3] }).rauschen({ ab: i / n, lang: 1 / n, f: 1100, laut: 0.35, halb: 0.0028, guete: 0.9 });
      return k.saettigen(1.8);
    },
  },
  rempler: { dauer: 0.6, spitze: 0.68, fassungen: 2, bauen: (k, z) => { aufschlag(k, 74 + z() * 12, 1.2); for (let i = 0; i < 4; i++) k.metall({ ab: 0.01 + i * 0.05, lang: 0.3, f: 420 + z() * 500, laut: 0.4 - i * 0.07, halb: 0.05 }); return k.ton({ ab: 0.08, lang: 0.4, f: [[0, 260], [0.16, 640]], laut: 0.35, an: 0.02, halb: 0.09, teile: [1, 0.3] }).saettigen(2); } },
  huetchenplopp: { dauer: 0.42, spitze: 0.62, fassungen: 2, bauen: (k, z) => aufschlag(k, 96 + z() * 12, 0.9).ton({ lang: 0.22, f: [[0, 430 + z() * 40], [0.05, 210], [0.22, 150]], laut: 0.9, halb: 0.05, teile: [1, 0.35, 0.2] }).rauschen({ lang: 0.07, f: 1300, laut: 0.7, halb: 0.014 }) },
  huetchenschub: { dauer: 0.34, spitze: 0.42, fassungen: 3, bauen: (k, z) => {
    // Hohles Plastik rutscht über den Boden, am Ende stößt es an
    k.rauschen({ lang: 0.26, f: [[0, 700 + z() * 200], [0.12, 1700 + z() * 300], [0.26, 800]], guete: 0.9, laut: 0.9, an: 0.04, halb: 0.12 });
    return k.ton({ ab: 0.2, lang: 0.1, f: [[0, 320 + z() * 60], [0.08, 210]], laut: 0.7, halb: 0.02, teile: [1, 0.4, 0.2] });
  } },
  huetchenauf: { dauer: 0.7, spitze: 0.5, fassungen: 2, bauen: (k, z) => {
    // Der Korken macht „plopp“, danach ein kleines „Tadaa“
    k.ton({ lang: 0.1, f: [[0, 260 + z() * 30], [0.07, 880]], laut: 1, an: 0.004, halb: 0.04, teile: [1, 0.2] });
    [[0.1, 7], [0.2, 12]].forEach(([ab, h]) => k.ton({ ab, lang: ab > 0.15 ? 0.4 : 0.1, f: note(h), laut: 0.55, an: 0.008, halb: ab > 0.15 ? 0.13 : 0.06, teile: [1, 0.6, 0.45, 0.3, 0.15] }));
    return wischen(k, 500, 1900, 0.3, 0.6).hall(0.15);
  } },
  hauruck: { dauer: 0.75, spitze: 0.6, bauen: (k) => { const hoehe: Verlauf = [[0, 120], [0.16, 175], [0.3, 160], [0.42, 240], [0.7, 190]]; return wischen(k.stimme({ laute: lautfolge('oooop aaaa'), hoehe, laut: 1.1, tempo: 1.1 }).saettigen(1.6), 300, 1100, 0.4, 0.5).hall(0.2); } },
  abflug: { dauer: 0.95, spitze: 0.46, bauen: (k, z) => { wischen(k, 500, 2200 + z() * 300, 0.4, 1.1); return k.ton({ ab: 0.04, lang: 0.8, f: [[0, 760], [0.16, 1240], [0.8, 420]], laut: 0.5, an: 0.03, halb: 0.36, teile: [1, 0.12, 0.05], zittern: 0.012 }).stimme({ ab: 0.02, laute: lautfolge('uaaaaaaaa'), hoehe: [[0, 280], [0.2, 420], [0.75, 230]], laut: 0.5 }).hall(0.2); } },
  bauchlandung: { dauer: 1.1, spitze: 0.84, bauen: (k, z) => { aufschlag(k, 46, 1.5).rauschen({ lang: 0.1, f: 1300, laut: 1.1, halb: 0.02, guete: 0.7 }); for (let i = 0; i < 9; i++) k.rauschen({ ab: 0.06 + z() * 0.5, lang: 0.09, f: 400 + z() * 900, laut: 0.4, halb: 0.018 }); return k.ton({ lang: 0.7, f: [[0, 120], [0.12, 42], [0.7, 30]], laut: 1.3, halb: 0.18 }).metall({ ab: 0.05, lang: 0.7, f: 1050, laut: 0.25, halb: 0.11 }).saettigen(2.4).hall(0.3); } },

  // Match: Shop, Augments, Sperrstunde
  kauf: { dauer: 0.5, spitze: 0.36, fassungen: 2, bauen: (k, z) => { muenze(k, 0, 2100 + z() * 300, 0.7); muenze(k, 0.07, 2900 + z() * 300, 0.6); return k.rauschen({ ab: 0.1, lang: 0.2, f: [[0, 1900], [0.2, 700]], laut: 0.4, halb: 0.05 }); } },
  wuerfeln: { dauer: 0.55, spitze: 0.4, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 6; i++) k.ton({ ab: 0.02 + i * 0.07 + z() * 0.03, lang: 0.05, f: 700 + z() * 700, laut: 0.7, halb: 0.008 }).rauschen({ ab: 0.02 + i * 0.07, lang: 0.05, f: 2300 + z() * 900, laut: 0.5, halb: 0.009 }); return k.hall(0.15); } },
  los: { dauer: 1.3, spitze: 0.42, bauen: (k) => { for (let i = 0; i < 9; i++) k.ton({ ab: i * 0.045, lang: 0.05, f: note(i % 2 ? 7 : 3), laut: 0.4, an: 0.004, halb: 0.03, teile: [1, 0.3] }); [0, 4, 7, 12].forEach((h, i) => k.ton({ ab: 0.46 + i * 0.03, lang: 0.75, f: note(h), laut: 0.5, an: 0.012, halb: 0.2, teile: trompete })); return k.hall(0.35); } },
  augment: { dauer: 1.5, spitze: 0.44, bauen: (k) => { [0, 7, 12, 16, 19].forEach((h, i) => k.ton({ ab: i * 0.07, lang: 1.1, f: note(h - 7), laut: 0.45, an: 0.02, halb: 0.28, teile: [1, 0.4, 0.2, 0.1], zittern: 0.004 })); k.metall({ ab: 0.3, lang: 1, f: 1760, laut: 0.25, halb: 0.2 }); return k.rauschen({ lang: 1.2, f: [[0, 1200], [0.5, 5200], [1.2, 3000]], laut: 0.18, an: 0.3, halb: 0.3 }).hall(0.45); } },
  sperrstunde: { dauer: 1.9, spitze: 0.5, bauen: (k) => { for (let i = 0; i < 5; i++) k.metall({ ab: i * 0.2, lang: 1, f: 920, laut: 0.8, halb: 0.17, verhaeltnis: [1, 2.02, 2.76, 4.1, 5.4] }); return k.hall(0.3); } },
  // Kartenereignisse
  biss: { dauer: 0.42, spitze: 0.44, fassungen: 3, bauen: (k, z) => { for (let i = 0; i < 6; i++) k.rauschen({ ab: i * 0.022 + z() * 0.012, lang: 0.05, f: 900 + z() * 1700, laut: 0.9, halb: 0.009 }); [0, 7].forEach((h, i) => k.ton({ ab: 0.12 + i * 0.06, lang: 0.24, f: note(h + 5), laut: 0.42, halb: 0.06, teile: [1, 0.3] })); return k; } },
  knallerbsen: { dauer: 0.8, spitze: 0.62, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 15; i++) k.rauschen({ ab: (i * i * 0.0022) + z() * 0.03, lang: 0.05, f: 2200 + z() * 3000, laut: 1.1 * (1 - i / 22), halb: 0.006, guete: 0.8 }); return aufschlag(k, 74, 1.3).saettigen(1.8).hall(0.25); } },
  portal: { dauer: 1.3, spitze: 0.42, bauen: (k) => { k.ton({ lang: 1.2, f: [[0, 180], [0.5, 520], [1.2, 980]], laut: 0.5, an: 0.08, halb: 0.4, teile: [1, 0.5, 0.35, 0.2], zittern: 0.02 }); [0, 3, 7, 10].forEach((h, i) => k.ton({ ab: i * 0.1, lang: 0.6, f: note(h + 3), laut: 0.28, an: 0.03, halb: 0.18 })); return k.rauschen({ lang: 1.2, f: [[0, 500], [1.2, 4200]], laut: 0.4, an: 0.2, halb: 0.4, guete: 2.4 }).hall(0.45); } },
  portalraus: { dauer: 0.8, spitze: 0.42, bauen: (k) => k.ton({ lang: 0.5, f: [[0, 1100], [0.18, 420], [0.5, 300]], laut: 0.6, an: 0.01, halb: 0.12, teile: [1, 0.5, 0.3] }).rauschen({ lang: 0.6, f: [[0, 4800], [0.6, 700]], laut: 0.6, an: 0.01, halb: 0.12, guete: 1.6 }).hall(0.35) },
  // Festzelt: Trommelwirbel und Tusch
  wirbel: { dauer: 4.4, spitze: 0.4, bauen: (k, z) => { for (let i = 0; i < 104; i++) { const t = i / 24; k.rauschen({ ab: t + z() * 0.006, lang: 0.05, f: 1700 + z() * 500, laut: 0.3 + 0.7 * (t / 4.3), halb: 0.014, guete: 0.8 }).ton({ ab: t, lang: 0.05, f: 190, laut: 0.3 + 0.35 * (t / 4.3), halb: 0.014 }); } return k.hall(0.15); } },
  tusch: { dauer: 1.7, spitze: 0.52, bauen: (k, z) => { [[0, 0.16], [0.2, 0.16], [0.4, 1.1]].forEach(([ab, lang]) => { for (const h of [-5, 0, 4, 7]) k.ton({ ab, lang: lang + 0.08, f: note(h + (ab > 0.3 ? 5 : 0)), laut: 0.5, an: 0.015, halb: lang, teile: trompete, zittern: ab > 0.3 ? 0.005 : 0 }); }); return k.rauschen({ ab: 0.4, lang: 1.2, f: 7200 + z(), art: 'hoch', laut: 0.5, halb: 0.25 }).hall(0.35); } },
  ernten: { dauer: 0.5, spitze: 0.38, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 5; i++) k.rauschen({ ab: i * 0.035 + z() * 0.02, lang: 0.06, f: 1500 + z() * 2200, laut: 0.7, halb: 0.012 }); [0, 5].forEach((h, i) => k.ton({ ab: 0.1 + i * 0.07, lang: 0.3, f: note(h + 7), laut: 0.5, halb: 0.07, teile: [1, 0.3] })); return k; } },
  pfiff: { dauer: 0.85, spitze: 0.42, bauen: (k) => k.ton({ lang: 0.22, f: [[0, 2300], [0.05, 2750], [0.22, 2700]], laut: 0.8, an: 0.01, halb: 0.4, zittern: 0.05 }).ton({ ab: 0.3, lang: 0.5, f: [[0, 2350], [0.06, 2800], [0.4, 2780], [0.5, 2200]], laut: 0.9, an: 0.01, halb: 0.6, zittern: 0.05 }).rauschen({ lang: 0.8, f: 3100, laut: 0.16, an: 0.01, halb: 0.5 }).hall(0.3) },
  strafzettel: { dauer: 0.4, spitze: 0.44, fassungen: 2, bauen: (k, z) => k.rauschen({ lang: 0.16, f: [[0, 2600 + z() * 500], [0.16, 5200]], laut: 0.9, an: 0.02, halb: 0.09, guete: 1.6 }).ton({ ab: 0.17, lang: 0.15, f: [[0, 220], [0.1, 110]], laut: 1, halb: 0.035 }).rauschen({ ab: 0.17, lang: 0.1, f: 1400, laut: 0.8, halb: 0.016 }) },
  laubblaeser: {
    dauer: 2.2, spitze: 0.4, bauen: (k) => {
      const an = (t: number) => Math.min(1, t / 0.5) * Math.min(1, (2.2 - t) / 0.5);
      return k.rauschen({ lang: 2.2, f: [[0, 500], [0.6, 1500], [1.7, 1900], [2.2, 700]], guete: 0.8, laut: 1, form: (t) => an(t) * (0.8 + 0.2 * Math.sin(t * 190)) })
        .ton({ lang: 2.2, f: [[0, 90], [0.6, 172], [1.7, 190], [2.2, 100]], laut: 0.7, an: 0.4, halb: 2, teile: [1, 0.8, 0.6, 0.5, 0.35, 0.2] }).saettigen(1.6);
    },
  },
  tuerklingel: { dauer: 1.6, spitze: 0.42, bauen: (k) => { for (const [ab, h] of [[0, 7], [0.22, 3], [0.62, 7], [0.84, 3]]) k.metall({ ab, lang: 0.7, f: note(h), laut: 0.7, halb: 0.16, verhaeltnis: [1, 2.01, 3.02, 4.2] }); return k.hall(0.2); } },
  paketlandung: { dauer: 0.7, spitze: 0.55, fassungen: 2, bauen: (k, z) => aufschlag(k, 104 + z() * 16, 1).rauschen({ lang: 0.12, f: 900, laut: 0.8, halb: 0.03 }).rauschen({ ab: 0.14, lang: 0.4, f: [[0, 2400 + z() * 500], [0.4, 4800]], laut: 0.5, an: 0.03, halb: 0.12 }) },
  feuerwerk: {
    dauer: 1.5, spitze: 0.66, fassungen: 3, bauen: (k, z) => {
      // Knall, danach knistert es noch nach
      aufschlag(k, 66 + z() * 14, 1.4).rauschen({ lang: 0.3, f: [[0, 2600], [0.3, 500]], laut: 1.2, halb: 0.05, guete: 0.7 });
      for (let i = 0; i < 22; i++) k.rauschen({ ab: 0.16 + z() * 1.0, lang: 0.04, f: 3200 + z() * 3600, laut: 0.35 + z() * 0.3, halb: 0.006 });
      return k.saettigen(1.5).hall(0.35);
    },
  },
  drehorgel: {
    dauer: 2.1, spitze: 0.36, bauen: (k) => {
      // Walzer, der schneller wird
      let ab = 0;
      [[0, -12], [7, -5], [7, -5], [4, -12], [9, -5], [9, -5], [12, -12], [16, -5], [12, -5]].forEach(([hoch, tief], i) => {
        const lang = 0.26 - i * 0.013;
        for (const [h, laut] of [[hoch, 0.6], [tief, 0.35]]) k.ton({ ab, lang: lang * 0.92, f: note(h - 2), laut, an: 0.015, halb: 0.4, teile: [1, 0.1, 0.42, 0.05, 0.2], zittern: 0.006 });
        ab += lang;
      });
      return k.hall(0.2);
    },
  },
  karussell: { dauer: 0.9, spitze: 0.5, bauen: (k) => k.rauschen({ lang: 0.8, f: [[0, 500], [0.3, 2200], [0.8, 700]], laut: 0.9, an: 0.08, halb: 0.2 }).ton({ lang: 0.6, f: [[0, 520], [0.5, 1300]], laut: 0.4, an: 0.02, halb: 0.2, teile: [1, 0.3] }).hall(0.2) },
  lunte: { dauer: 1.1, spitze: 0.34, bauen: (k) => k.rauschen({ lang: 0.9, f: [[0, 3800], [0.9, 5600]], laut: 0.6, an: 0.05, halb: 0.6 }).ton({ ab: 0.3, lang: 0.75, f: [[0, 700], [0.75, 2300]], laut: 0.5, an: 0.05, halb: 0.5, teile: [1, 0.2], zittern: 0.01 }) },
  knoedel: { dauer: 0.6, spitze: 0.6, fassungen: 2, bauen: (k, z) => aufschlag(k, 88 + z() * 14, 1.1).ton({ ab: 0.02, lang: 0.3, f: [[0, 160], [0.12, 330 + z() * 60], [0.3, 200]], laut: 0.7, halb: 0.07, teile: [1, 0.25] }).rauschen({ lang: 0.2, f: 480, art: 'tief', laut: 0.9, halb: 0.05 }) },
  drop: { dauer: 1.6, spitze: 0.8, bauen: (k) => { for (let i = 0; i < 4; i++) k.ton({ ab: i * 0.36, lang: 0.34, f: [[0, 190], [0.05, 58], [0.34, 46]], laut: 1.2, halb: 0.11 }).rauschen({ ab: i * 0.36 + 0.18, lang: 0.1, f: 8000, art: 'hoch', laut: 0.24, halb: 0.02 }); [0, 3, 7].forEach((h) => k.ton({ lang: 1.4, f: note(h - 12), laut: 0.3, an: 0.01, halb: 0.4, teile: [1, 0.8, 0.6, 0.5, 0.4, 0.3] })); return k.saettigen(1.8).hall(0.25); } },
  // Zauber und Items
  husch: {
    dauer: 0.7, spitze: 0.48, bauen: (k) => {
      // Zischen, ein heller Schlag und nachklingendes Gold
      wischen(k, 900, 5200, 0.16, 1.1).ton({ ab: 0.07, lang: 0.4, f: [[0, 520], [0.05, 1760], [0.4, 1320]], laut: 0.55, an: 0.005, halb: 0.08, teile: [1, 0.35, 0.2] });
      [0, 5, 9].forEach((h, i) => k.metall({ ab: 0.09 + i * 0.035, lang: 0.5, f: note(h + 14), laut: 0.22, halb: 0.12, verhaeltnis: [1, 2, 3.01] }));
      return k.hall(0.35);
    },
  },
  puste: { dauer: 0.45, spitze: 0.42, fassungen: 2, bauen: (k, z) => k.rauschen({ lang: 0.42, f: [[0, 600], [0.08, 2100 + z() * 400], [0.42, 700]], guete: 0.8, laut: 1, an: 0.015, halb: 0.12 }).ton({ lang: 0.2, f: [[0, 210], [0.2, 90]], laut: 0.5, halb: 0.05 }) },
  platsch: { dauer: 0.6, spitze: 0.44, fassungen: 2, bauen: (k, z) => { for (let i = 0; i < 9; i++) k.ton({ ab: 0.03 + z() * 0.32, lang: 0.09, f: [[0, 500 + z() * 700], [0.08, 1100 + z() * 900]], laut: 0.35, halb: 0.02 }); return k.rauschen({ lang: 0.5, f: [[0, 1400], [0.08, 3600], [0.5, 900]], guete: 0.8, laut: 1, an: 0.01, halb: 0.09 }); } },
  tuer: { dauer: 0.75, spitze: 0.6, bauen: (k) => { k.ton({ lang: 0.28, f: [[0, 480], [0.14, 640], [0.28, 560]], laut: 0.3, an: 0.03, halb: 0.2, teile: [1, 0.6, 0.7, 0.4, 0.3], zittern: 0.05 }); aufschlag(k, 105, 1.3, 0.27); return k.metall({ ab: 0.42, lang: 0.25, f: 820, laut: 0.4, halb: 0.03 }).hall(0.15); } },
  trotz: { dauer: 1.1, spitze: 0.55, bauen: (k) => { aufschlag(k, 90, 0.9); [0, 7, 12].forEach((h) => k.ton({ ab: 0.03, lang: 0.9, f: note(h - 5), laut: 0.5, an: 0.03, halb: 0.24, teile: trompete })); return k.metall({ lang: 0.9, f: 520, laut: 0.5, halb: 0.2 }).hall(0.35); } },
  motorsense: { dauer: 0.7, spitze: 0.5, bauen: (k) => { for (let i = 0; i < 44; i++) k.ton({ ab: i / 66, lang: 1 / 60, f: [[0, 340], [1 / 60, 180]], laut: 0.8, halb: 0.003, teile: [1, 0.8, 0.6, 0.4] }); return k.rauschen({ lang: 0.66, f: [[0, 1800], [0.3, 4200], [0.66, 2200]], laut: 0.5, an: 0.05, halb: 0.3 }).saettigen(1.8); } },
  lasso: { dauer: 0.45, spitze: 0.4, fassungen: 2, bauen: (k, z) => { wischen(k, 380, 1300 + z() * 200, 0.2); return k.rauschen({ ab: 0.14, lang: 0.28, f: [[0, 700], [0.28, 2100]], laut: 0.8, an: 0.05, halb: 0.12, guete: 2 }); } },
  klebeband: { dauer: 0.5, spitze: 0.44, fassungen: 2, bauen: (k, z) => k.rauschen({ lang: 0.46, f: [[0, 1600], [0.46, 3600 + z() * 600]], guete: 1.4, laut: 1, form: (t) => Math.min(1, t / 0.02) * Math.min(1, (0.46 - t) / 0.03) * (0.45 + 0.55 * Math.abs(Math.sin(t * 420))) }) },
  ausgeloest: { dauer: 0.3, spitze: 0.26, fassungen: 3, bauen: (k, z) => k.ton({ lang: 0.26, f: [[0, 560 + z() * 160], [0.06, 1050], [0.26, 820]], laut: 0.6, an: 0.006, halb: 0.06, teile: [1, 0.35, 0.2] }).hall(0.2) },
} satisfies Record<string, Rezept>;
export type Klangname = keyof typeof REZEPTE;

/** Rechnet eine Fassung eines Klangs aus. */
export function klangRechnen(name: Klangname, fassung = 0): Float32Array<ArrayBuffer> {
  const r: Rezept = REZEPTE[name];
  const nummer = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) + fassung * 977;
  const z = wuerfel(nummer);
  return r.bauen(new Klang(r.dauer, z), z).fertig(r.spitze, r.schleife);
}
export const fassungen = (name: Klangname): number => (REZEPTE[name] as Rezept).fassungen ?? 1;
export const istSchleife = (name: Klangname): boolean => !!(REZEPTE[name] as Rezept).schleife;

/** Start und Einschlag je Geschossbild. */
export const GESCHOSSTON: Record<string, readonly [Klangname, Klangname]> = {
  funke: ['zauber', 'zischen'], reaktion: ['tippen', 'plopp'], feuerball: ['feuer', 'explosion'], frost: ['frost', 'frost'], bolzen: ['sehne', 'treffer'], 'bolzen-gross': ['sehne', 'wucht'],
  buero: ['kuli', 'klacken'], splitter: ['sehne', 'treffer'], tennisball: ['ballschlag', 'balltreffer'], ass: ['ass', 'asstreffer'], aufschlag: ['aufschlagen', 'asstreffer'], ramme: ['wucht', 'wucht'], kette: ['kette', 'treffer'], jonglierball: ['ballwurf', 'ballklaps'], gelbschein: ['karte', 'stempel'], hand: ['griff', 'treffer'],
  pokal: ['pokalwurf', 'pokaltreffer'], kussmund: ['kusswurf', 'kusstreffer'], koffer: ['kofferwurf', 'kofferplatz'], sprechblase: ['ansagen', 'ansagetreffer'], zwinkerherz: ['zwinkern', 'kusstreffer'], squashball: ['squashschlag', 'balltreffer'], bandenball: ['squashschlag', 'squashtreffer'], 'spielkarte-20ab': ['austeilen', 'kartenklatsch'],
  spielkarte: ['kartenwurf', 'kartentreffer'], herzbube: ['herzwurf', 'herztreffer'], wettkarte: ['kartenwurf', 'pokern'], riegel: ['papier', 'kleben'], tabelle: ['tabelle', 'fehlerton'], seil: ['lasso', 'griff'], klebeband: ['klebeband', 'kleben'], leiter: ['leiter', 'leitertreffer'],
};
/** Klang je Welle einer Fläche. Bei `stau` übernimmt der Motor. */
export const FLAECHENTON: Record<string, Klangname | null> = {
  hantel: 'hantelfall', kuechenqualm: null, palmsprung: 'palmsprung', ringstoss: 'ringstoss', abgang: 'abgang', platscher: 'plumps', schnarchen: 'schnarcher', tiefschlaf: 'tiefschnarcher', aufwachen: 'aufgeschreckt',
  hieb: 'wucht', wirbel: 'schwung', glut: 'explosion', sterne: 'stern', erde: 'erde', fels: 'fels', stau: null, spanisch: 'welle', tanzflaeche: 'techno', stroboskop: 'strobo', bauchlandung: 'bauchlandung',
  maehen: 'motorsense', rakete: 'explosion', rauswurf: 'tuer', knoedel: 'knoedel', postpaket: 'paketlandung', feuerwerk: 'feuerwerk', karussell: 'karussell', laubwind: 'sprung', halteverbot: 'strafzettel', drop: 'drop', luftstoss: 'puste', nass: 'platsch', putzen: 'wischen', blitzlicht: 'blitzlicht', anruf: 'klingeln', spiegelglatze: 'glanz', zielband: 'zieleinlauf',
  schweisspfuetze: 'platsch', bilanz: 'bilanz', flachwitz: 'pointe', matchball: 'matchballfall', stuhlkreis: 'filzstift', klamotten: 'kofferplatz', baum: 'eins', geldregen: 'geldregen', fahnenspitze: 'fahnenstich', fahne: null, bauzaun: null,
};
