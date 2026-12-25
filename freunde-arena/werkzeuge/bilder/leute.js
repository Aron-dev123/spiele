// Köpfe, Figuren und Dinge, die auf mehreren Fähigkeitsbildern vorkommen.
import { EIN, G, HK, K, KU, L, N, R, RI, S, T, TX, Z, stoff } from './formen.js';

export const rad = (g) => (g * Math.PI) / 180;
const TINTE = '#1d1720';

/** Kopf nach vorn. `haar`, `bart`: Farbe, `frisur`: kurz, zurueck, locken, stachel, lang oder glatze, `auge`: auf, zu, froh oder zwinkern, `mund`: froh, offen, lachen, strich oder sauer */
export function KOPF({ haut = '#e9b68e', haar = '#4a2f20', frisur = 'kurz', bart, schnauz, auge = 'auf', mund = 'froh', braue = 0 } = {}) {
  const w = (i) => (i ? -1 : 1);
  const locke = (r, x, y, z) => KU(r, haar).an(x, y, z);
  const haare = {
    glatze: () => [],
    kurz: () => [EIN(HK(0.67, haar, 84).dr(-26, 0, 0).an(0, 0.04, -0.03), N(5, (i) => KU(0.17, haar, 1.1, 0.8, 1).an(-0.36 + i * 0.18, 0.5 - Math.abs(i - 2) * 0.05, 0.36)))],
    locken: () => [EIN(HK(0.66, haar, 88).dr(-24, 0, 0).an(0, 0.03, -0.04), N(9, (i) => locke(0.17, Math.cos(rad(-12 + i * 25.5)) * 0.58, 0.16 + Math.sin(rad(-12 + i * 25.5)) * 0.46, 0.24)), N(5, (i) => locke(0.17, -0.4 + i * 0.2, 0.55 - Math.abs(i - 2) * 0.05, 0.4)), N(4, (i) => locke(0.19, -0.33 + i * 0.22, 0.68, 0.1)))],
    stachel: () => [EIN(HK(0.66, haar, 86).dr(-26, 0, 0).an(0, 0.03, -0.03), N(9, (i) => L([[0.15, 0], [0.09, 0.22], [0, 0.4]], haar).dr([38, 26, 40, 5, 0, 8, -20, -18, -22][i], 0, [28, 0, -28, 42, 0, -42, 30, 0, -30][i]).an([-0.32, 0, 0.32, -0.42, 0, 0.42, -0.3, 0, 0.3][i], [0.47, 0.54, 0.47, 0.42, 0.62, 0.42, 0.44, 0.55, 0.44][i], [0.34, 0.38, 0.34, 0.04, 0.1, 0.04, -0.25, -0.2, -0.25][i])))],
    // nach hinten gestrichen, an den Seiten bis zu den Ohren
    zurueck: () => [EIN(HK(0.68, haar, 86).dr(-26, 0, 0).an(0, 0.05, -0.04), N(5, (i) => KU(0.2, haar, 0.8, 0.8, 1.3).an(-0.38 + i * 0.19, 0.56 - Math.abs(i - 2) * 0.05, 0.24)), N(6, (i) => KU(0.15, haar, 0.7, 1.25, 1).an(w(i % 2) * (0.6 - Math.floor(i / 2) * 0.02), 0.3 - Math.floor(i / 2) * 0.17, -0.02 - Math.floor(i / 2) * 0.1)))],
    lang: () => [EIN(HK(0.69, haar, 100).dr(-32, 0, 0).an(0, 0.04, -0.05), N(2, (i) => KU(0.24, haar, 0.65, 1.7, 1).an(w(i) * 0.58, -0.16, -0.04)), N(4, (i) => KU(0.2, haar, 1.1, 0.75, 1).an(-0.33 + i * 0.22, 0.52, 0.34)))],
  }[frisur]();
  const bogen = (zu) => N(2, (i) => RI(0.1, 0.028, TINTE, 180).dr(0, 0, zu ? 180 : 0).an(w(i) * 0.23, zu ? 0.12 : 0.04, 0.565));
  const offen = (i) => [KU(0.095, TINTE, 0.8, 1.25, 0.5).an(w(i) * 0.23, 0.07, 0.53), KU(0.032, '#ffffff').an(w(i) * 0.23 + 0.03, 0.12, 0.585)];
  const augen = { auf: () => [offen(0), offen(1)], zu: () => bogen(true), froh: () => bogen(false), zwinkern: () => [offen(1), bogen(false)[0]] }[auge]();
  const munde = {
    froh: () => [RI(0.13, 0.03, bart ? '#f2d6c8' : TINTE, 150).dr(0, 0, 195).an(0, -0.17, 0.6)],
    offen: () => [KU(0.13, '#5a1520', 0.9, 1.15, 0.5).an(0, -0.26, 0.56)],
    lachen: () => [HK(0.2, '#5a1520').dr(180).gr(1.1, 1, 0.5).an(0, -0.16, 0.55), K(0.34, 0.07, 0.07, '#ffffff', 0.03).an(0, -0.18, 0.62)],
    strich: () => [K(0.2, 0.045, 0.05, bart ? '#f2d6c8' : TINTE, 0.02).an(0, -0.24, 0.6)],
    sauer: () => [RI(0.12, 0.03, bart ? '#f2d6c8' : TINTE, 150).dr(0, 0, 15).an(0, -0.32, 0.57)],
  }[mund]();
  return G(
    EIN(KU(0.63, haut, 1, 0.98, 0.94), N(2, (i) => KU(0.14, haut, 0.6, 1, 0.9).an(w(i) * 0.63, -0.04, 0))), haare,
    bart && EIN(HK(0.65, bart, 56).dr(150, 0, 0).gr(1, 1, 0.97), N(2, (i) => KU(0.13, bart, 0.8, 1.5, 1).an(w(i) * 0.5, -0.16, 0.3))),
    (schnauz ?? bart) && N(2, (i) => KU(0.12, schnauz ?? bart, 1.35, 0.6, 0.6).an(w(i) * 0.11, -0.13, 0.6).dr(0, 0, w(i) * -14)),
    KU(0.085, haut, 1, 0.9, 1).an(0, -0.03, 0.62), munde, augen,
    haar && N(2, (i) => K(0.24, 0.07, 0.08, frisur === 'glatze' ? bart ?? haar : haar, 0.03).an(w(i) * 0.23, 0.28, 0.53).dr(0, 0, w(i) * braue)),
  );
}

/** Die Köpfe der Freunde, wie sie im Spiel aussehen. */
export const FREUND = {
  aron: (o) => KOPF({ haar: '#7a4a2a', bart: '#9a5528', frisur: 'stachel', ...o }),
  kusi: (o) => KOPF({ haar: '#d9b25a', haut: '#efbf98', frisur: 'zurueck', schnauz: '#c99440', ...o }),
  janik: (o) => KOPF({ frisur: 'glatze', haar: '#6a4630', bart: '#6a4630', haut: '#f0bd9a', ...o }),
  janko: (o) => KOPF({ haar: '#b9b9c2', bart: '#3a2f30', frisur: 'locken', ...o }),
  bastue: (o) => KOPF({ haar: '#5e3d28', frisur: 'locken', bart: '#6a452c', ...o }),
  tim: (o) => KOPF({ haar: '#4c2f20', frisur: 'locken', bart: '#b98668', schnauz: '#4c2f20', ...o }),
  chiggi: (o) => KOPF({ haar: '#c89a4a', ...o }),
  kev: (o) => KOPF({ haar: '#6a4028', schnauz: '#5a3622', ...o }),
  joel: (o) => KOPF({ haar: '#3c281e', bart: '#3c281e', ...o }),
  robin: (o) => G(KOPF({ haar: '#2e2220', bart: '#4a3226', ...o }), CAP('#23232e')),
};
export function CAP(f, zeichen) {
  return G(EIN(HK(0.7, f, 84).dr(-14, 0, 0).an(0, 0.08, -0.02), K(0.86, 0.07, 0.5, f, 0.03).an(0, 0.26, 0.76).dr(8, 0, 0)), KU(0.07, f).an(0, 0.78, -0.18), zeichen && TX(zeichen, 0.42, '#ffffff').an(0, 0.5, 0.61).dr(-24, 0, 0));
}

/** Ganze Figur aus Punkten: hals, hueft, und je zwei Arme und Beine als Punktlisten. */
export const MANN = ({ hals, hueft, arme, beine, kopf, hemd = '#ffffff', hose = '#3a4a78', haut = '#e9b68e', schuh = '#f4f0e6', gross = 0.5, neigung = [0, 0, 0] }) => G(
  R([hals, hueft], 0.21, hemd), KU(0.215, hose).an(...hueft),
  arme.map((a) => [R(a, 0.085, haut), KU(0.115, haut).an(...a.at(-1)), KU(0.125, hemd).an(...a[0])]),
  beine.map((b) => [R(b, 0.115, hose), KU(0.15, schuh, 1.15, 0.8, 1.1).an(...b.at(-1))]),
  kopf.gr(gross).dr(...neigung).an(hals[0] + Math.sin(rad(-neigung[2])) * 0.42, hals[1] + Math.cos(rad(neigung[2])) * 0.42, (hals[2] ?? 0) + 0.02));

/** Kugelkeil, für Wasserbälle */
const KEIL = (r, f, von, weite) => { const m = new T.Mesh(new T.SphereGeometry(r, 24, 24, rad(von), rad(weite)), stoff(f)); m.castShadow = m.receiveShadow = true; m.userData.id = 9000 + von + Math.round(r * 100); return m; };
export const WASSERBALL = (r, f) => G(N(6, (i, g) => KEIL(r, i % 2 ? '#fffaf0' : f, g, 60)), N(2, (i) => KU(r * 0.2, i ? f : '#fffaf0', 1, 0.4, 1).an(0, i ? -r * 0.96 : r * 0.96, 0)));

/** Offene Hand mit Fingern nach oben, Fläche zum Betrachter. `finger`: wie viele gestreckt sind */
export const HAND = (haut = '#f0bf98', finger = 4, daumen = true) => EIN(K(0.72, 0.72, 0.28, haut, 0.14), N(4, (i) => (i < finger ? R([[-0.26 + i * 0.175, 0.28, 0], [-0.31 + i * 0.205, 0.78 - Math.abs(i - 1.4) * 0.07, 0.03]], 0.092, haut) : KU(0.12, haut, 0.85, 1, 1.2).an(-0.26 + i * 0.175, 0.32, 0.14))),
  daumen ? R([[0.3, -0.12, 0.03], [0.5, 0.05, 0.08], [0.6, 0.28, 0.1]], 0.1, haut) : R([[0.3, -0.1, 0.05], [0.18, 0.02, 0.2], [-0.06, 0.06, 0.22]], 0.1, haut));
/** Faust nach rechts */
export const FAUST = (haut = '#f0bf98') => EIN(K(0.62, 0.7, 0.66, haut, 0.2), N(4, (i) => K(0.3, 0.165, 0.62, haut, 0.08).an(0.3, 0.255 - i * 0.17, 0.02)), R([[-0.05, 0.28, 0.32], [0.24, 0.2, 0.4], [0.32, 0.02, 0.38]], 0.1, haut));

/** Kart von vorn rechts */
export const KART = (lack, sitz = '#2a2733') => G(K(1.9, 0.16, 0.72, '#4a4654', 0.05).an(0, -0.3, 0), K(0.62, 0.3, 0.8, lack, 0.1).an(0.78, -0.15, 0), K(0.34, 0.12, 1.2, lack, 0.05).an(1.12, -0.32, 0), N(2, (i) => K(0.95, 0.28, 0.24, lack, 0.09).an(-0.1, -0.2, i ? -0.5 : 0.5)),
  EIN(K(0.5, 0.14, 0.56, sitz, 0.06).an(-0.3, -0.12, 0), K(0.16, 0.72, 0.56, sitz, 0.07).an(-0.56, 0.2, 0).dr(0, 0, 12)), K(0.42, 0.34, 0.5, 'm:#aab4c4', 0.06).an(-0.92, -0.05, 0), Z(0.04, 0.5, 'm:#c9d2de').dr(0, 0, 48).an(0.36, 0.1, 0), RI(0.2, 0.045, sitz).dr(0, 68, 0).an(0.16, 0.28, 0),
  N(4, (i) => G(Z(i < 2 ? 0.34 : 0.27, 0.27, '#26232e', undefined, 0.07).dr(90), Z(0.15, 0.3, 'm:#dfe6ef').dr(90), KU(0.06, lack).an(0, 0, 0.16)).an([-0.78, -0.78, 0.76, 0.76][i], [-0.32, -0.32, -0.38, -0.38][i], [0.62, -0.62, 0.6, -0.6][i])));

/** Spielkarte, `malen` in der Mitte */
export const KARTE = (mitte, ecke, f = '#1d1720', rueck = '#c8283a') => G(K(1.05, 1.5, 0.05, '#fffdf6', 0.02), K(1.09, 1.54, 0.03, rueck, 0.015).an(0, 0, -0.035), mitte, ecke && [TX(ecke, 0.34, f).an(-0.36, 0.55, 0.032), TX(ecke, 0.34, f).dr(0, 0, 180).an(0.36, -0.55, 0.032)]);
/** Sprechblase mit Zipfel unten links */
export const BLASE = (b, h, f, tiefe = 0.24) => EIN(K(b, h, tiefe, f, 0.12), L([[0.2, 0], [0.1, -0.26], [0, -0.5]], f).gr(1, 1, 0.55).dr(0, 0, -26).an(-b * 0.24, -h * 0.42, 0));
/** Handy, `schirm` liegt auf dem Glas */
export const HANDY = (schirm, f = '#22202c') => G(K(0.98, 1.78, 0.16, f, 0.075), K(0.86, 1.6, 0.03, '#3a3550', 0.012).an(0, 0, 0.075), schirm);
/** Fahrtwind: Striche nach links */
export const WIND = (liste, f = '#fff6dc') => liste.map(([x, y, l, z = 0]) => R([[x, y, z], [x - l, y, z]], 0.042, f));
export const TENNISBALL = (r) => G(KU(r, 's:#d4ee35'), N(2, (i) => RI(r * 0.86, r * 0.055, '#ffffff').dr(0, i ? 52 : -52, 0).an(i ? r * 0.62 : -r * 0.62, 0, r * 0.3)));
/** Drei Z in steigender Größe */
export const ZZZ = (f = 'e:#bfe0ff') => N(3, (i) => TX('Z', [0.34, 0.46, 0.62][i], f.replace('e:', ''), 'e').an([0, 0.26, 0.62][i], [0, 0.3, 0.68][i], 0));
