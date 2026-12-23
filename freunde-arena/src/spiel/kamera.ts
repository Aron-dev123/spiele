import * as THREE from 'three';
import type { Punkt } from '../regeln/geometrie';

const NEIGUNG = (56 * Math.PI) / 180;
export const ZOOM = { nah: 11, fern: 26, start: 19 };

/** Schräge Kamera von oben mit fester oder freier Führung. */
export class SpielKamera {
  readonly kamera = new THREE.PerspectiveCamera(38, 1, 1, 140);
  /** Punkt am Boden, auf den die Kamera schaut. */
  readonly mitte = new THREE.Vector3();
  private abstand = ZOOM.start;
  private abstandZiel = ZOOM.start;
  private readonly strahl = new THREE.Raycaster();
  private readonly ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private readonly bereich: { x: number; z: number }) {}

  zoomen(schritte: number): void {
    this.abstandZiel = THREE.MathUtils.clamp(this.abstandZiel * 1.09 ** schritte, ZOOM.nah, ZOOM.fern);
  }

  schieben(dx: number, dz: number): void {
    this.mitte.x = THREE.MathUtils.clamp(this.mitte.x + dx, -this.bereich.x, this.bereich.x);
    this.mitte.z = THREE.MathUtils.clamp(this.mitte.z + dz, -this.bereich.z, this.bereich.z);
  }

  zentrieren(p: Punkt): void {
    this.mitte.set(p.x, 0, p.z);
  }

  aktualisieren(dt: number): void {
    this.abstand += (this.abstandZiel - this.abstand) * (1 - Math.exp(-dt * 14));
    this.kamera.position.set(
      this.mitte.x, Math.sin(NEIGUNG) * this.abstand, this.mitte.z + Math.cos(NEIGUNG) * this.abstand,
    );
    this.kamera.lookAt(this.mitte.x, 0.6, this.mitte.z);
    this.kamera.updateMatrixWorld();
  }

  get entfernung(): number {
    return this.abstand;
  }

  /** Bodenpunkt unter der Maus. `x` und `y` laufen von -1 bis 1. */
  bodenpunkt(x: number, y: number): Punkt | null {
    this.strahl.setFromCamera(new THREE.Vector2(x, y), this.kamera);
    const p = this.strahl.ray.intersectPlane(this.ebene, new THREE.Vector3());
    return p && { x: p.x, z: p.z };
  }
}
