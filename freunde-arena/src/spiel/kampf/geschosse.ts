import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { type Geschoss, TAKT } from '../../regeln/typen';
import { lichtfleck } from '../welt/stimmung';
import type { Funken, Funkenart } from './funken';

interface Stil {
  form: 'kugel' | 'bolzen';
  farbe: number;
  kern: number;
  /** Radius der Kugel oder Länge des Bolzens. */
  groesse: number;
  schein: number;
  spur?: Funkenart;
  einschlag: Funkenart & { anzahl: number };
}

/** Aussehen je Geschossbild aus den Championdaten. */
export const STILE: Record<string, Stil> = {
  funke: { form: 'kugel', farbe: 0xff9a3c, kern: 0xfff0c0, groesse: 0.13, schein: 0.8, spur: { farbe: 0xff7a20, tempo: 0.4, groesse: 0.22, dauer: 0.22, schwere: 0 }, einschlag: { anzahl: 8, farbe: 0xffa040, tempo: 3, groesse: 0.28, dauer: 0.3 } },
  feuerball: { form: 'kugel', farbe: 0xff6a1c, kern: 0xffe9a8, groesse: 0.27, schein: 1.9, spur: { farbe: 0xff5a14, tempo: 0.7, groesse: 0.5, dauer: 0.35, schwere: -2, streuung: 0.12 }, einschlag: { anzahl: 26, farbe: 0xff7a24, tempo: 6, groesse: 0.5, dauer: 0.45 } },
  frost: { form: 'kugel', farbe: 0x58c8ff, kern: 0xf0fcff, groesse: 0.32, schein: 1.9, spur: { farbe: 0x7adcff, tempo: 0.8, groesse: 0.36, dauer: 0.5, schwere: 1, streuung: 0.25 }, einschlag: { anzahl: 24, farbe: 0x9ae8ff, tempo: 4.5, groesse: 0.36, dauer: 0.6 } },
  bolzen: { form: 'bolzen', farbe: 0xffe2a0, kern: 0xfff8e4, groesse: 0.75, schein: 0.5, einschlag: { anzahl: 6, farbe: 0xffe0a0, tempo: 3.5, groesse: 0.2, dauer: 0.22 } },
  'bolzen-gross': { form: 'bolzen', farbe: 0x7dffb0, kern: 0xf2fff6, groesse: 1.7, schein: 1.3, spur: { farbe: 0x58f09a, tempo: 0.4, groesse: 0.34, dauer: 0.3, schwere: 0 }, einschlag: { anzahl: 16, farbe: 0x8affb8, tempo: 5, groesse: 0.34, dauer: 0.35 } },
  splitter: { form: 'bolzen', farbe: 0x7dffb0, kern: 0xf2fff6, groesse: 0.6, schein: 0.6, einschlag: { anzahl: 7, farbe: 0x8affb8, tempo: 3.5, groesse: 0.24, dauer: 0.28 } },
  ramme: { form: 'bolzen', farbe: 0x3cff8e, kern: 0xffffff, groesse: 3, schein: 3.4, spur: { farbe: 0x30e87c, tempo: 1.6, groesse: 0.8, dauer: 0.5, schwere: 0, streuung: 0.5 }, einschlag: { anzahl: 40, farbe: 0x70ffa8, tempo: 9, groesse: 0.6, dauer: 0.5 } },
  kette: { form: 'bolzen', farbe: 0xd8d4e0, kern: 0xffffff, groesse: 0.55, schein: 0.6, einschlag: { anzahl: 12, farbe: 0xffe9b0, tempo: 5, groesse: 0.28, dauer: 0.3 } },
};
const HOEHE = 1.05;
const kugel = new THREE.SphereGeometry(1, 14, 10);
const bolzen = new THREE.ConeGeometry(0.11, 1, 6).rotateX(Math.PI / 2);
const glied = new THREE.TorusGeometry(0.12, 0.04, 5, 8);

/** Zeichnet alle fliegenden Geschosse und die Kette zwischen Werfer und Ziel. */
export class Geschossbilder {
  readonly gruppe = new THREE.Group();
  private readonly bilder = new Map<number, { wurzel: THREE.Group; stil: Stil; stoff: THREE.Material[]; uhr: number }>();
  private readonly ketten = new THREE.InstancedMesh(glied, new THREE.MeshLambertMaterial({ color: 0xb8b4c4 }), 60);
  private readonly schleppen: { von: number; ziel: number; rest: number }[] = [];
  private readonly schein = new THREE.SpriteMaterial({ map: lichtfleck(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });

  constructor(private readonly funken: Funken) {
    this.ketten.frustumCulled = false;
    this.ketten.count = 0;
    this.gruppe.add(this.ketten);
  }

  /** Lässt die Kette nach dem Treffer gespannt, solange das Ziel herangezogen wird. */
  ketteSpannen(von: number, ziel: number, dauer: number): void {
    this.schleppen.push({ von, ziel, rest: dauer });
  }

  leeren(): void {
    for (const [id] of this.bilder) this.entfernen(id);
    this.schleppen.length = 0;
    this.ketten.count = 0;
  }

  private entfernen(id: number): void {
    const b = this.bilder.get(id)!;
    b.wurzel.removeFromParent();
    b.stoff.forEach((s) => s.dispose());
    this.bilder.delete(id);
  }

  private neu(g: Geschoss): { wurzel: THREE.Group; stil: Stil; stoff: THREE.Material[]; uhr: number } {
    const stil = STILE[g.bild];
    if (!stil) throw new Error(`Geschossbild „${g.bild}“ gibt es nicht.`);
    const wurzel = new THREE.Group();
    const kern = new THREE.MeshBasicMaterial({ color: stil.kern });
    const huelle = new THREE.MeshBasicMaterial({ color: stil.farbe, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const form = stil.form === 'kugel' ? kugel : bolzen;
    const a = new THREE.Mesh(form, kern);
    const b = new THREE.Mesh(form, huelle);
    if (stil.form === 'kugel') {
      a.scale.setScalar(stil.groesse * 0.72);
      b.scale.setScalar(stil.groesse * 1.15);
    } else {
      const dick = Math.sqrt(stil.groesse) * 1.1;
      a.scale.set(dick, dick, stil.groesse);
      b.scale.set(dick * 2.1, dick * 2.1, stil.groesse * 1.25);
    }
    const schein = this.schein.clone();
    schein.color.set(stil.farbe);
    const s = new THREE.Sprite(schein);
    s.scale.setScalar(stil.schein);
    s.renderOrder = b.renderOrder = 5;
    wurzel.add(a, b, s);
    this.gruppe.add(wurzel);
    return { wurzel, stil, stoff: [kern, huelle, schein], uhr: 0 };
  }

  /** `anteil`: Stand zwischen dem vorigen (0) und dem aktuellen Takt (1). */
  aktualisieren(geschosse: readonly Geschoss[], anteil: number, dt: number, ortVon: (id: number) => Punkt): void {
    const da = new Set<number>();
    const m = new THREE.Matrix4();
    let glieder = 0;
    const ketteLegen = (a: Punkt, b: Punkt) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const w = Math.atan2(b.x - a.x, b.z - a.z);
      for (let d = 0.5; d < l && glieder < 60; d += 0.21, glieder++) {
        const t = d / l;
        m.makeRotationFromEuler(new THREE.Euler(0, w, glieder % 2 ? Math.PI / 2 : 0, 'YXZ'))
          .setPosition(a.x + (b.x - a.x) * t, HOEHE - Math.sin(t * Math.PI) * 0.12, a.z + (b.z - a.z) * t);
        this.ketten.setMatrixAt(glieder, m);
      }
    };
    for (const g of geschosse) {
      da.add(g.id);
      let b = this.bilder.get(g.id);
      if (!b) this.bilder.set(g.id, (b = this.neu(g)));
      const zurueck = g.tempo * TAKT * (1 - anteil);
      const x = g.x - g.richtungX * zurueck;
      const z = g.z - g.richtungZ * zurueck;
      b.wurzel.position.set(x, HOEHE, z);
      b.wurzel.rotation.y = Math.atan2(g.richtungX, g.richtungZ);
      if (b.stil.spur && (b.uhr += dt) > 0.014) {
        b.uhr = 0;
        this.funken.streuen(x, HOEHE, z, g.bild === 'ramme' ? 4 : 1, b.stil.spur);
      }
      if (g.bild === 'kette') ketteLegen(ortVon(g.von), { x, z });
    }
    for (const id of [...this.bilder.keys()]) if (!da.has(id)) this.entfernen(id);
    for (let i = this.schleppen.length - 1; i >= 0; i--) {
      const s = this.schleppen[i];
      if ((s.rest -= dt) <= 0) this.schleppen.splice(i, 1);
      else ketteLegen(ortVon(s.von), ortVon(s.ziel));
    }
    this.ketten.count = glieder;
    this.ketten.instanceMatrix.needsUpdate = true;
  }

  einschlagen(bild: string, x: number, z: number): void {
    const e = STILE[bild]?.einschlag;
    if (e) this.funken.streuen(x, HOEHE, z, e.anzahl, e);
  }
}
