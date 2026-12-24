import * as THREE from 'three';
import type { Modelle } from '../modelle';
import { V } from './bauteile';
import { KOPFMITTE, type Kopfform, RAD, aufKopf, gefaerbt, gitter, kopfAbtasten } from './form';
import { dreieckeBehalten, einmal, netzMitNamen } from './teile';

/** Kopf für eigene Figuren: Gesicht vom Ritter, Schädel vom Barbaren. Haare und Bärte setzt jede Figur selbst darauf. */

export const kopfformen = einmal((modelle: Modelle) => {
  const ritter = dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld) => feld === '0,0');
  const barbar = dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Head').geometry, (feld) => feld === '0,0');
  return {
    gesicht: kopfAbtasten(ritter, (m) => Math.abs(m.x) < 0.47),
    schaedel: kopfAbtasten(barbar, (m) => Math.abs(m.x) < 0.47 && !(m.z > 0.42 && m.y < 1.72)),
  };
});

/** Gesicht des Ritters ohne dessen Haare, dazu knapp darunter der Schädel des Barbaren, damit unter dem Haaransatz keine Lücke bleibt. */
export const gesichtsteile = einmal((modelle: Modelle) => {
  const schaedel = dreieckeBehalten(netzMitNamen(modelle.figuren.barbar.scene, 'Barbarian_Head').geometry,
    (feld, m) => feld === '0,0' && Math.abs(m.x) < 0.47 && (m.y > 1.78 || m.z < 0.2));
  const [p, n] = [schaedel.getAttribute('position').clone(), schaedel.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * 0.02, p.getY(i) - n.getY(i) * 0.02, p.getZ(i) - n.getZ(i) * 0.02);
  schaedel.setAttribute('position', p);
  return [dreieckeBehalten(netzMitNamen(modelle.figuren.ritter.scene, 'Knight_Head').geometry, (feld, m) => feld !== '1,0' || (m.z > 0.35 && m.y < 1.84)), schaedel];
});

/**
 * Unterkante der Haare je Richtung, aus wenigen Punkten weich verbunden.
 * Punkte: Winkel zur Seite (0 vorn, 180 hinten) und Höhe, beide Kopfhälften sind gleich.
 */
export const haaransatz = (punkte: [seite: number, hoch: number][]) => (seite: number): number => {
  const s = Math.abs(((seite + 540) % 360) - 180);
  for (let i = 1; i < punkte.length; i++) {
    const [[a, x], [b, y]] = [punkte[i - 1], punkte[i]];
    if (s <= b) return x + (y - x) * THREE.MathUtils.smoothstep((s - a) / (b - a), 0, 1);
  }
  return punkte[punkte.length - 1][1];
};

/** Leicht abstehendes Ohr mit rosiger Muschel. */
export const ohr = (schaedel: Kopfform, s: number, haut: string, muschel: string): THREE.BufferGeometry => {
  const [aussen, innen] = [haut, muschel].map((f) => new THREE.Color(f));
  const g = gitter(18, 10, (u, v) => {
    const w = u * Math.PI * 2;
    const r = v;
    const rand = Math.exp(-(((r - 0.8) / 0.2) ** 2));
    const hinten = r > 0.94;
    return { ort: V(Math.cos(w) * r * 0.082, Math.sin(w) * r * (0.125 - 0.022 * Math.sin(w)), 0.026 * rand - (hinten ? 0.05 : 0)), farbe: aussen.clone().lerp(innen, 0.8 * (1 - THREE.MathUtils.smoothstep(r, 0.35, 0.75))) };
  });
  const ort = aufKopf(schaedel, s * 86, -7, 0.045);
  return g.rotateY(s * 0.62).translate(ort.x + s * 0.012, ort.y, ort.z);
};

/** Kräftige gerade Nase. `breit` und `lang` strecken sie, `rot` sagt, wie stark die Spitze gefärbt ist. */
export const nase = (gesicht: Kopfform, hautton: string, spitzenton: string, m = { breit: 1, lang: 1, rot: 0.62 }): THREE.BufferGeometry => {
  const [haut, spitze] = [hautton, spitzenton].map((f) => new THREE.Color(f));
  const [oben, unten] = [aufKopf(gesicht, 0, 7), aufKopf(gesicht, 0, -13.5)];
  return gitter(18, 18, (u, v) => {
    const s = 1 - (1 - v) ** 1.3;
    const x = Math.sin((u - 0.5) * Math.PI) * (0.05 + 0.036 * THREE.MathUtils.smoothstep(s, 0.3, 0.75));
    const breit = 0.044 + 0.03 * THREE.MathUtils.smoothstep(s, 0.35, 0.8);
    const vor = (0.012 + 0.115 * m.lang * THREE.MathUtils.smoothstep(s, 0, 0.76)) * Math.sqrt(Math.max(0, 1 - THREE.MathUtils.smoothstep(s, 0.8, 1) ** 1.6));
    const fluegel = 0.072 * Math.exp(-(((Math.abs(x) - 0.056) / 0.024) ** 4) - ((s - 0.8) / 0.15) ** 4);
    const ruecken = vor * Math.max(0, 1 - (x / breit) ** 2) ** 0.55;
    const hoch = (ruecken ** 3 + fluegel ** 3) ** (1 / 3);
    const grund = oben.clone().lerp(unten, s);
    return { ort: V(x * m.breit, grund.y, grund.z - 0.014 - 0.9 * x * x + hoch), farbe: haut.clone().lerp(spitze, m.rot * Math.exp(-(((s - 0.82) / 0.24) ** 2)) * Math.min(1, hoch * 9)) };
  });
};

/** Cap mit Schirm nach vorn. `kante` ist die Unterkante je Richtung, `kuppel` liefert Punkte auf dem Stoff für Aufdrucke. */
export function cap(form: Kopfform, kante: (seite: number) => number, farbe: number, gipfel = 2.27, schirmweite = 0.36) {
  const stoff = new THREE.Color(farbe);
  const dunkel = stoff.clone().multiplyScalar(0.62);
  const rand = (seite: number): THREE.Vector3 => {
    let r = 0;
    for (const d of [-20, -10, 0, 10, 20]) r += form(seite + d, kante(seite)) / 5;
    const h = kante(seite) * RAD;
    return V(Math.sin(seite * RAD) * Math.cos(h), Math.sin(h), Math.cos(seite * RAD) * Math.cos(h)).multiplyScalar(r + 0.045).add(KOPFMITTE);
  };
  const kuppel = (seite: number, phi: number): THREE.Vector3 => {
    const r = rand(seite);
    return V(r.x * Math.cos(phi) ** 0.8, r.y + (gipfel - r.y) * Math.sin(phi), (r.z + 0.02) * Math.cos(phi) ** 0.8);
  };
  // Runde Kuppel, die genau auf dem Haaransatz aufsetzt
  const teile = [gitter(48, 12, (u, v) => {
    const seite = u * 360;
    const phi = Math.max(0, (v * 13 - 1) / 12) * 90 * RAD;
    const naht = Math.abs(((seite + 30) % 60) - 30) < 4;
    return { ort: kuppel(seite, phi).add(V(0, v === 0 ? -0.02 : 0, 0)), farbe: v < 0.12 || naht ? dunkel : stoff };
  })];
  // Schirm: oben Stoff, unten dunkel, zur Mitte hin gewölbt
  const schirm = (unten: boolean) => gitter(18, 5, (u, v) => {
    const s = (unten ? 1 - u : u) * 2 - 1;
    const r = rand(s * 58);
    const weit = v * schirmweite * Math.cos(s * 1.25) ** 0.6;
    return {
      ort: V(r.x * (1 + v * 0.1), r.y - 0.005 - v * 0.05 - s * s * 0.09 * v - (unten ? 0.032 : 0), r.z + weit - 0.03),
      farbe: unten || v > 0.9 ? dunkel : stoff,
    };
  });
  teile.push(schirm(false), schirm(true), gefaerbt(new THREE.SphereGeometry(0.035, 10, 8).translate(0, gipfel + 0.02, 0), farbe));
  return { teile, kuppel };
}

/** Das Grundgesicht ohne dessen eigene Brauen, dahinter der Schädel. Alle teilen sich dieselben Formen. */
export const gesichtOhneBrauen = einmal((modelle: Modelle) => {
  const [vorn, hinten] = gesichtsteile(modelle);
  return [dreieckeBehalten(vorn, (feld) => feld !== '1,0'), hinten];
});
