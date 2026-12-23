import * as THREE from 'three';
import type { Modelle } from '../modelle';
import { kopfAbtasten } from './form';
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
