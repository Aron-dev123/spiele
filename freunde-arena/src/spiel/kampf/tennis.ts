import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { TAKT } from '../../regeln/typen';
import type { Funken } from './funken';
import { VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';

/** Größe des Balls beim Matchball. Die Vorlage hat einen Radius von 13 cm. */
const RADIUS = 0.85;
const GROESSE = RADIUS / 0.13;
/** So hoch steigt er beim Abschlag und bei den Sprüngen danach, in Metern. */
const HOEHEN = [11, 3.4, 2.5];
/** Nach dem letzten Aufprall hüpft er noch einmal klein weiter und verschwindet. */
const AUSROLLEN = { dauer: 0.5, weite: 1.7, hoch: 0.9 };
const FILZ = 0xd8f23a;

const schattenform = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const schattenstoff = new THREE.ShaderMaterial({
  uniforms: {}, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec2 vP; void main() { gl_FragColor = vec4(.03, .02, .06, .55 * smoothstep(1., .35, length(vP))); }',
});

interface Flug {
  ball: THREE.Mesh;
  schatten: THREE.Mesh;
  ab: number;
  von: Punkt;
  orte: readonly { x: number; z: number; takt: number }[];
  /** Zählt bis zum nächsten Funken der Spur. */
  uhr: number;
}

/** Cedis Matchball: hoch in die Luft, auf die gewählte Stelle und von dort in Sprüngen weiter. */
export class Matchball {
  readonly gruppe = new THREE.Group();
  private readonly fluege: Flug[] = [];
  private readonly frei: Flug[] = [];

  starten(von: Punkt, ab: number, orte: Flug['orte']): void {
    let f = this.frei.pop();
    if (!f) {
      const ball = new THREE.Mesh(requisit('tennisball'), requisitenstoff);
      ball.renderOrder = VOR_FIGUREN;
      const schatten = new THREE.Mesh(schattenform, schattenstoff);
      schatten.renderOrder = 1;
      f = { ball, schatten, ab, von, orte, uhr: 0 };
      this.gruppe.add(ball, schatten);
    }
    Object.assign(f, { ab, von: { x: von.x, z: von.z }, orte, uhr: 0 });
    f.ball.visible = f.schatten.visible = true;
    this.fluege.push(f);
  }

  leeren(): void {
    for (const f of this.fluege) this.weglegen(f);
    this.fluege.length = 0;
  }

  private weglegen(f: Flug): void {
    f.ball.visible = f.schatten.visible = false;
    this.frei.push(f);
  }

  /** `takt` mit Nachkommastellen zwischen zwei Takten. */
  aktualisieren(takt: number, dt: number, funken: Funken): void {
    for (let i = this.fluege.length - 1; i >= 0; i--) {
      const f = this.fluege[i];
      const letzter = f.orte[f.orte.length - 1];
      const nr = f.orte.findIndex((o) => takt < o.takt);
      const rollt = nr < 0;
      const t = rollt ? ((takt - letzter.takt) * TAKT) / AUSROLLEN.dauer : (takt - (nr ? f.orte[nr - 1].takt : f.ab)) / (f.orte[nr].takt - (nr ? f.orte[nr - 1].takt : f.ab));
      if (t >= 1) {
        this.weglegen(f);
        this.fluege.splice(i, 1);
        continue;
      }
      const start = rollt ? letzter : nr ? f.orte[nr - 1] : f.von;
      const vorletzter = f.orte[f.orte.length - 2] ?? f.von;
      const l = Math.hypot(letzter.x - vorletzter.x, letzter.z - vorletzter.z) || 1;
      const ziel = rollt ? { x: letzter.x + ((letzter.x - vorletzter.x) / l) * AUSROLLEN.weite, z: letzter.z + ((letzter.z - vorletzter.z) / l) * AUSROLLEN.weite } : f.orte[nr];
      const [x, z] = [start.x + (ziel.x - start.x) * t, start.z + (ziel.z - start.z) * t];
      const hoch = rollt ? AUSROLLEN.hoch : HOEHEN[Math.min(nr, HOEHEN.length - 1)];
      const y = 4 * hoch * t * (1 - t) + (nr === 0 ? 1.2 * (1 - t) : 0);
      // Am Boden wird er kurz platt gedrückt. Beim Abschlag wächst er erst auf seine volle Größe
      const platt = nr === 0 ? 0 : Math.exp(-((y / 0.5) ** 2)) * 0.34;
      const gross = GROESSE * (nr === 0 ? Math.min(1, 0.25 + t * 4) : rollt ? Math.min(1, (1 - t) * 2.5) : 1);
      f.ball.position.set(x, y + RADIUS * (1 - platt), z);
      f.ball.scale.set(gross * (1 + platt * 0.4), gross * (1 - platt), gross * (1 + platt * 0.4));
      f.ball.rotation.set(takt * 0.16, Math.atan2(ziel.x - start.x, ziel.z - start.z), 0, 'YXZ');
      f.schatten.position.set(x, 0.045, z);
      f.schatten.scale.setScalar(RADIUS * (gross / GROESSE) * (1.15 + Math.min(1.2, y * 0.12)));
      if ((f.uhr += dt) > 0.02 && y < 9) {
        f.uhr = 0;
        funken.streuen(x, y + RADIUS, z, 2, { farbe: FILZ, leuchten: 0.35, tempo: 0.5, schwere: 0, groesse: 0.62, dauer: 0.4, streuung: 0.4 });
      }
    }
  }
}
