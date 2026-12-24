import * as THREE from 'three';
import { championNach } from '../../daten/champions';
import { ATTRAPPE, type Einheit, type Spielstand } from '../../regeln/typen';
import { Standring, fussfleck } from '../effekte';
import { FigurAnsicht, RUHE } from '../figur';
import type { Modelle } from '../modelle';
import { blickfeld } from './blickfeld';
import { type Seite, TEAMFARBEN } from './farben';

export interface Attrappenbild {
  ansicht: FigurAnsicht;
  ort: THREE.Vector3;
}

const kannDas = (champion: string): boolean =>
  Object.values(championNach(champion).kampf.faehigkeiten).some((f) => f.bausteine.some((b) => b.art === 'attrappe'));

/**
 * Doppelgänger, die am Laptop sitzen bleiben, während der echte Champion
 * verschwindet. Jede Figur wird schon zu Beginn des Kampfs gebaut und nur
 * eingeblendet, damit es beim Zaubern nicht ruckelt.
 */
export class Attrappen {
  readonly gruppe = new THREE.Group();
  /** Nach Id der Attrappe, also `ATTRAPPE` plus Id des Besitzers. */
  private readonly bilder = new Map<number, Attrappenbild & { alter: number }>();

  aufbauen(modelle: Modelle, einheiten: readonly Einheit[], seite: (e: Einheit) => Seite): void {
    for (const e of einheiten) {
      if (!kannDas(e.champion)) continue;
      const ansicht = new FigurAnsicht(modelle, championNach(e.champion));
      ansicht.wurzel.add(new Standring(new THREE.Color(TEAMFARBEN[seite(e)])).netz, fussfleck());
      ansicht.wurzel.visible = false;
      this.gruppe.add(ansicht.wurzel);
      this.bilder.set(ATTRAPPE + e.id, { ansicht, ort: new THREE.Vector3(), alter: 0 });
    }
  }

  leeren(): void {
    for (const b of this.bilder.values()) b.ansicht.entsorgen();
    this.bilder.clear();
  }

  bild(id: number): Attrappenbild | null {
    return this.bilder.get(id) ?? null;
  }

  /** Orte aller Doppelgänger, die gerade stehen. */
  get orte(): THREE.Vector3[] {
    return [...this.bilder.values()].filter((b) => b.ansicht.wurzel.visible).map((b) => b.ort);
  }

  aktualisieren(dt: number, stand: Spielstand, umriss: number): void {
    for (const [id, b] of this.bilder) {
      const a = stand.attrappen.find((x) => x.id === id);
      const { wurzel } = b.ansicht;
      if (!a || !blickfeld.ding(a)) {
        wurzel.visible = false;
        if (!a) b.alter = 0;
        continue;
      }
      if (!wurzel.visible) b.ansicht.blickSetzen(a.blickX, a.blickZ);
      wurzel.visible = true;
      b.alter += dt;
      b.ort.set(a.x, 0, a.z);
      wurzel.position.copy(b.ort);
      wurzel.scale.setScalar(stand.einheiten.find((e) => e.id === a.von)!.groesse);
      b.ansicht.umriss = umriss;
      b.ansicht.aktualisieren(dt, a.blickX, a.blickZ, { ...RUHE, arbeitet: true });
    }
  }
}
