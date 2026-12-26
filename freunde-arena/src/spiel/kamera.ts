import * as THREE from 'three';
import type { Punkt } from '../regeln/geometrie';

const NEIGUNG = (56 * Math.PI) / 180;
/** Federung der Kamera: Ein Stoß ist nach etwa einer Viertelsekunde ausgependelt. */
const FEDER = { haerte: 460, daempfung: 25 };
/** Ein Stoß der Stärke 1 schiebt das Bild mit diesem Anfangstempo etwa einen Meter weit. */
const STOSSTEMPO = 44;
export const ZOOM = { nah: 11, fern: 22, start: 19 };

/** Schräge Kamera von oben mit fester oder freier Führung. */
export class SpielKamera {
  readonly kamera = new THREE.PerspectiveCamera(38, 1, 1, 140);
  /** Punkt am Boden, auf den die Kamera schaut. */
  readonly mitte = new THREE.Vector3();
  private abstand = ZOOM.start;
  private abstandZiel = ZOOM.start;
  private unruhe = 0;
  private uhr = 0;
  private readonly ruck = { x: 0, z: 0, vx: 0, vz: 0 };
  /** Ausgeschaltet wackelt und ruckt nichts. */
  beweglich = true;
  private fest: { abstand: number; neigung: number } | null = null;
  private readonly strahl = new THREE.Raycaster();
  private readonly ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private readonly bereich: { x: number; z: number }) {}

  /** Leichtes Wackeln bei schweren Treffern, `staerke` in Metern. */
  wackeln(staerke: number): void {
    this.unruhe = Math.max(this.unruhe, staerke);
  }

  /** Schiebt das Bild in eine Richtung, von wo es zurückfedert. `staerke` ist der Ausschlag in Metern. */
  stossen(x: number, z: number, staerke: number): void {
    const l = Math.hypot(x, z);
    if (l < 1e-6) return;
    const r = this.ruck;
    r.vx += (x / l) * staerke * STOSSTEMPO;
    r.vz += (z / l) * staerke * STOSSTEMPO;
    // Viele Treffer auf einmal sollen das Bild nicht wegreißen
    const v = Math.hypot(r.vx, r.vz) / (0.42 * STOSSTEMPO);
    if (v > 1) Object.assign(r, { vx: r.vx / v, vz: r.vz / v });
  }

  zoomen(schritte: number): void {
    this.abstandZiel = THREE.MathUtils.clamp(this.abstandZiel * 1.09 ** schritte, ZOOM.nah, ZOOM.fern);
  }

  schieben(dx: number, dz: number): void {
    this.mitte.x = THREE.MathUtils.clamp(this.mitte.x + dx, -this.bereich.x, this.bereich.x);
    this.mitte.z = THREE.MathUtils.clamp(this.mitte.z + dz, -this.bereich.z, this.bereich.z);
  }

  /** Blickt fest auf einen Ort, flacher als im Kampf und so, dass `breit` Meter quer ins Bild passen. */
  ueberblick(p: Punkt, breit: number, neigung: number): void {
    this.mitte.set(p.x, 0, p.z);
    const halb = Math.tan((this.kamera.fov * Math.PI) / 360) * this.kamera.aspect;
    this.fest = { abstand: THREE.MathUtils.clamp(breit / 2 / halb, 25.4, 44), neigung: (neigung * Math.PI) / 180 };
  }

  /** Zurück zu Neigung und Abstand des Kampfs. */
  loslassen(): void {
    this.fest = null;
  }

  zentrieren(p: Punkt): void {
    this.mitte.set(p.x, 0, p.z);
  }

  /** Bleibt an einem Punkt dran, zieht bei Sprüngen aber weich nach. Ohne vergangene Zeit springt sie gleich hin. */
  folgen(p: Punkt, dt: number): void {
    const naeher = dt > 0 ? 1 - Math.exp(-dt * 17) : 1;
    this.mitte.set(this.mitte.x + (p.x - this.mitte.x) * naeher, 0, this.mitte.z + (p.z - this.mitte.z) * naeher);
  }

  private federn(dt: number): void {
    const r = this.ruck;
    // In kleinen Schritten, sonst schaukelt sich die Feder bei wenigen Bildern je Sekunde auf
    for (let rest = dt; rest > 0; rest -= 1 / 120) {
      const t = Math.min(rest, 1 / 120);
      r.vx -= (r.x * FEDER.haerte + r.vx * FEDER.daempfung) * t;
      r.vz -= (r.z * FEDER.haerte + r.vz * FEDER.daempfung) * t;
      r.x += r.vx * t;
      r.z += r.vz * t;
    }
  }

  aktualisieren(dt: number): void {
    this.abstand += (this.abstandZiel - this.abstand) * (1 - Math.exp(-dt * 14));
    this.unruhe *= Math.exp(-dt * 7);
    this.uhr += dt;
    this.federn(dt);
    // Schwingungen statt Zufall: Zufall je Bild zittert bei hoher Bildrate nur noch, statt zu wackeln
    const u = this.beweglich && this.unruhe > 0.004 ? this.unruhe * 0.4 : 0;
    const r = this.beweglich ? this.ruck : { x: 0, z: 0 };
    const x = this.mitte.x + r.x + u * (Math.sin(this.uhr * 58) + 0.6 * Math.sin(this.uhr * 97 + 1.3));
    const z = this.mitte.z + r.z + u * (Math.cos(this.uhr * 66) + 0.6 * Math.sin(this.uhr * 83 + 2.1));
    const { abstand, neigung } = this.fest ?? { abstand: this.abstand, neigung: NEIGUNG };
    this.kamera.position.set(x, Math.sin(neigung) * abstand, z + Math.cos(neigung) * abstand);
    this.kamera.lookAt(x, 0.6, z);
    this.kamera.updateMatrixWorld();
  }

  get entfernung(): number {
    return this.fest?.abstand ?? this.abstand;
  }

  /** Bodenpunkt unter der Maus. `x` und `y` laufen von -1 bis 1. */
  bodenpunkt(x: number, y: number): Punkt | null {
    this.strahl.setFromCamera(new THREE.Vector2(x, y), this.kamera);
    const p = this.strahl.ray.intersectPlane(this.ebene, new THREE.Vector3());
    return p && { x: p.x, z: p.z };
  }
}
