import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { type Requisit, VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';
import { blickfeld } from './blickfeld';

/** Gegenstände, die kurz aus dem Boden springen und wieder verschwinden, etwa Kusis Reckstange. */
export class Aufsteller {
  readonly gruppe = new THREE.Group();
  private readonly teile: { netz: THREE.Mesh; alter: number; dauer: number }[] = [];

  zeigen(art: Requisit, ort: Punkt, richtung: Punkt, dauer: number): void {
    if (!blickfeld.ort(ort.x, ort.z)) return;
    let t = this.teile.find((x) => !x.netz.visible);
    if (!t) {
      const netz = new THREE.Mesh(requisit(art), requisitenstoff);
      netz.renderOrder = VOR_FIGUREN;
      netz.castShadow = true;
      this.teile.push((t = { netz, alter: 0, dauer }));
      this.gruppe.add(netz);
    }
    t.netz.geometry = requisit(art);
    Object.assign(t, { alter: 0, dauer });
    t.netz.position.set(ort.x, 0, ort.z);
    t.netz.rotation.y = Math.atan2(richtung.x, richtung.z);
    t.netz.scale.set(1, 0.01, 1);
    t.netz.visible = true;
  }

  leeren(): void {
    for (const t of this.teile) t.netz.visible = false;
  }

  aktualisieren(dt: number): void {
    for (const t of this.teile) {
      if (!t.netz.visible) continue;
      t.alter += dt;
      const rein = Math.min(1, t.alter / 0.09);
      const raus = Math.min(1, Math.max(0, t.dauer - t.alter) / 0.14);
      // Schießt hoch, federt kurz nach und sinkt wieder ein
      t.netz.scale.y = Math.max(0.01, rein * raus * (1 + 0.1 * Math.sin(t.alter * 34) * Math.exp(-t.alter * 11)));
      t.netz.visible = t.alter < t.dauer;
    }
  }
}
