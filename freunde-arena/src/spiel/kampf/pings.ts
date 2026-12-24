import * as THREE from 'three';
import type { Pingart } from '../../regeln/typen';
import { el } from '../oberflaeche/dom';

/** Gekreuzte Klingen und ein Pfeil zurück. Die Formen unterscheiden sich, nicht nur die Farben. */
const BILD: Record<Pingart, string> = {
  angriff: '<path d="M9 9l22 22M31 9L9 31M6 27l7 7M34 27l-7 7" /><path d="M9 9h5M9 9v5M31 9h-5M31 9v5" />',
  rueckzug: '<path d="M33 31V19a7 7 0 0 0-7-7H8" /><path d="M16 4l-8 8 8 8" />',
};
const DAUER = 2.6;

interface Zeichen { e: HTMLElement; rest: number; ort: () => { x: number; z: number } }

/** Zeichen an den Partner: ein Schild über der Stelle oder dem Gegner, das nur das eigene Team sieht. */
export class Pings {
  private zeichen: Zeichen[] = [];
  private readonly v = new THREE.Vector3();

  constructor(private readonly wurzel: HTMLElement) {}

  /** `ort` wird in jedem Bild neu gefragt, damit das Zeichen einem laufenden Gegner folgt. */
  zeigen(was: Pingart, ort: () => { x: number; z: number }): void {
    // Ein neues Zeichen löst das alte ab
    this.leeren();
    const e = el('div', { class: `ping ${was}` });
    e.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${BILD[was]}</svg>`;
    e.append(el('span', {}, was === 'angriff' ? 'Angriff' : 'Zurück'));
    this.wurzel.append(e);
    e.animate([{ scale: 2.2, opacity: 0 }, { scale: 0.92, opacity: 1, offset: 0.75 }, { scale: 1, opacity: 1 }], { duration: 240, easing: 'ease-out' });
    this.zeichen.push({ e, rest: DAUER, ort });
  }

  aktualisieren(dt: number, kamera: THREE.Camera): void {
    for (const z of this.zeichen) {
      z.rest -= dt;
      const o = z.ort();
      this.v.set(o.x, 0.6, o.z).project(kamera);
      z.e.style.translate = `calc(${(((this.v.x + 1) / 2) * window.innerWidth).toFixed(1)}px - 50%) calc(${(((1 - this.v.y) / 2) * window.innerHeight).toFixed(1)}px - 100%)`;
      z.e.style.opacity = Math.min(1, Math.max(0, z.rest / 0.3)).toFixed(2);
      if (z.rest <= 0) z.e.remove();
    }
    this.zeichen = this.zeichen.filter((z) => z.rest > 0);
  }

  leeren(): void {
    for (const z of this.zeichen) z.e.remove();
    this.zeichen = [];
  }
}
