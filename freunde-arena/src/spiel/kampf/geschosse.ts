import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { type Geschoss, TAKT } from '../../regeln/typen';
import { lichtfleck } from '../welt/stimmung';
import type { Funken, Funkenart } from './funken';
import { type Requisit, VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';
import { blickfeld } from './blickfeld';

interface Stil {
  /** Bei mehreren Gegenständen wechselt es von Wurf zu Wurf. */
  form: 'kugel' | 'bolzen' | Requisit | readonly Requisit[];
  farbe: number;
  kern: number;
  /** Radius der Kugel oder Länge des Bolzens. */
  groesse: number;
  /** Größe des Lichtscheins. Mit 0 bleibt die Farbe des Gegenstands erkennbar. */
  schein: number;
  /** Drehung im Flug: flach wie eine Frisbee oder überschlagend, in Umdrehungen je Sekunde. */
  flach?: number;
  taumeln?: number;
  /** Fliegt nach hinten geneigt, damit man von oben etwas erkennt. Im Bogenmaß. */
  geneigt?: number;
  /** Zeigt immer zur Kamera, um diesen Winkel nach hinten gelehnt. Für flache Bilder mit einer Vorderseite. */
  zurKamera?: number;
  /** Zieht einen Ärmel hinter sich her und schnellt nach dem Treffer zurück. */
  arm?: number;
  /** Trägt einen Text aus den Championdaten (`ansagen`). */
  beschriftet?: boolean;
  /** Springt vom Ziel ab und hüpft noch einmal auf dem Boden. */
  prallt?: boolean;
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
  jonglierball: { form: ['ballRot', 'ballGelb', 'ballBlau'], prallt: true, farbe: 0xfff0d0, kern: 0xffffff, groesse: 1.35, schein: 0, taumeln: 1.7, spur: { farbe: 0xfff0d0, leuchten: 0.2, tempo: 0.15, groesse: 0.17, dauer: 0.22, schwere: 0 }, einschlag: { anzahl: 7, farbe: 0xfff0d8, leuchten: 0.4, tempo: 3, groesse: 0.2, dauer: 0.3 } },
  reaktion: { form: ['herzchen', 'daumen', 'lachgesicht'], farbe: 0xff8aa4, kern: 0xffffff, groesse: 1.3, schein: 0, zurKamera: 0.95, spur: { farbe: 0xffc0d0, leuchten: 0.4, tempo: 0.2, groesse: 0.2, dauer: 0.28, schwere: 0, streuung: 0.08 }, einschlag: { anzahl: 9, farbe: 0xffa8bc, leuchten: 0.5, tempo: 3.4, hoch: 1.2, groesse: 0.24, dauer: 0.35 } },
  buero: { form: ['kuli', 'bueroklammer', 'radierer'], prallt: true, farbe: 0xe8eef8, kern: 0xffffff, groesse: 1.25, schein: 0, taumeln: 1.5, spur: { farbe: 0xe8eef8, leuchten: 0.2, tempo: 0.15, groesse: 0.17, dauer: 0.22, schwere: 0 }, einschlag: { anzahl: 7, farbe: 0xffffff, leuchten: 0.3, tempo: 3.2, groesse: 0.2, dauer: 0.3 } },
  tennisball: { form: 'tennisball', prallt: true, farbe: 0xd8f23a, kern: 0xffffff, groesse: 1.25, schein: 0, taumeln: 2.6, spur: { farbe: 0xd8f23a, leuchten: 0.2, tempo: 0.12, groesse: 0.17, dauer: 0.24, schwere: 0 }, einschlag: { anzahl: 8, farbe: 0xe4f86a, leuchten: 0.3, tempo: 3.2, groesse: 0.2, dauer: 0.3 } },
  ass: { form: 'tennisball', prallt: true, farbe: 0xffe04a, kern: 0xffffff, groesse: 1.5, schein: 1.5, taumeln: 5, spur: { farbe: 0xffd23a, leuchten: 0.8, tempo: 0.3, groesse: 0.46, dauer: 0.34, schwere: 0, streuung: 0.08 }, einschlag: { anzahl: 26, farbe: 0xffe25a, tempo: 7, groesse: 0.42, dauer: 0.45 } },
  aufschlag: { form: 'tennisball', prallt: true, farbe: 0xd8f23a, kern: 0xffffff, groesse: 2.2, schein: 0.9, taumeln: 4, spur: { farbe: 0xd8f23a, leuchten: 0.5, tempo: 0.25, groesse: 0.5, dauer: 0.42, schwere: 0, streuung: 0.1 }, einschlag: { anzahl: 20, farbe: 0xe8fa7a, leuchten: 0.6, tempo: 5.5, groesse: 0.34, dauer: 0.4 } },
  squashball: { form: 'squashball', prallt: true, farbe: 0xffe86a, kern: 0xffffff, groesse: 1.05, schein: 0, taumeln: 3, spur: { farbe: 0xffe86a, leuchten: 0.35, tempo: 0.12, groesse: 0.16, dauer: 0.24, schwere: 0 }, einschlag: { anzahl: 8, farbe: 0xffec8a, leuchten: 0.4, tempo: 3.2, groesse: 0.2, dauer: 0.3 } },
  bandenball: { form: 'squashball', prallt: true, farbe: 0xffd23a, kern: 0xffffff, groesse: 1.7, schein: 1.1, taumeln: 4, spur: { farbe: 0xffd84a, leuchten: 0.6, tempo: 0.2, groesse: 0.42, dauer: 0.4, schwere: 0, streuung: 0.08 }, einschlag: { anzahl: 22, farbe: 0xffe05a, leuchten: 0.7, tempo: 6, groesse: 0.36, dauer: 0.42 } },
  'spielkarte-20ab': { form: ['laubkarte', 'eichelkarte', 'schellenkarte'], farbe: 0xfff0c0, kern: 0xffffff, groesse: 1, schein: 0.9, flach: 3.6, spur: { farbe: 0xffe6a8, leuchten: 0.5, tempo: 0.3, groesse: 0.24, dauer: 0.26, schwere: 0, streuung: 0.12 }, einschlag: { anzahl: 12, farbe: 0xfff4d8, leuchten: 0.4, tempo: 5, groesse: 0.24, dauer: 0.35, schwere: 5 } },
  pokal: { form: 'pokal', prallt: true, farbe: 0xffd24a, kern: 0xffffff, groesse: 1.3, schein: 0, taumeln: 1.6, spur: { farbe: 0xffc85a, leuchten: 0.4, tempo: 0.5, groesse: 0.24, dauer: 0.32, schwere: 6, streuung: 0.14 }, einschlag: { anzahl: 22, farbe: 0xffb52e, leuchten: 0.35, tempo: 4.2, hoch: 2.6, schwere: 10, groesse: 0.32, dauer: 0.55 } },
  gelbschein: { form: 'gelbschein', farbe: 0xffdc3a, kern: 0xffffff, groesse: 1.12, schein: 1.5, flach: 2.6, spur: { farbe: 0xffe04a, tempo: 0.4, groesse: 0.3, dauer: 0.32, schwere: 0, streuung: 0.2 }, einschlag: { anzahl: 18, farbe: 0xffe65a, leuchten: 0.25, tempo: 5, groesse: 0.26, dauer: 0.6, schwere: 6 } },
  kussmund: { form: 'kussmund', farbe: 0xff5a78, kern: 0xffffff, groesse: 0.92, schein: 0, zurKamera: 0.95, spur: { farbe: 0xff9ab0, leuchten: 0.4, tempo: 0.15, groesse: 0.19, dauer: 0.26, schwere: 0, streuung: 0.06 }, einschlag: { anzahl: 9, farbe: 0xff8aa4, leuchten: 0.5, tempo: 3.2, hoch: 1.2, groesse: 0.23, dauer: 0.35 } },
  sprechblase: { form: 'sprechblase', beschriftet: true, farbe: 0xfff4dc, kern: 0xffffff, groesse: 1.25, schein: 0, zurKamera: 0.95, spur: { farbe: 0xfff0d0, leuchten: 0.3, tempo: 0.2, groesse: 0.28, dauer: 0.3, schwere: 0, streuung: 0.4 }, einschlag: { anzahl: 16, farbe: 0xffe08a, tempo: 5, groesse: 0.3, dauer: 0.32 } },
  koffer: { form: 'koffer', farbe: 0xc4783a, kern: 0xffffff, groesse: 1.25, schein: 0, taumeln: 1.1, spur: { farbe: 0xd8c8b0, leuchten: 0.1, tempo: 0.3, groesse: 0.32, dauer: 0.35, schwere: 0, streuung: 0.2 }, einschlag: { anzahl: 14, farbe: 0xc4783a, leuchten: 0.1, tempo: 4, groesse: 0.28, dauer: 0.4 } },
  zwinkerherz: { form: 'zwinkerherz', farbe: 0xff6aa0, kern: 0xffffff, groesse: 1.15, schein: 0, zurKamera: 0.95, spur: { farbe: 0xff8ab8, leuchten: 0.6, tempo: 0.4, groesse: 0.34, dauer: 0.4, schwere: -0.4, streuung: 0.2 }, einschlag: { anzahl: 24, farbe: 0xff6aa0, leuchten: 0.7, tempo: 5, hoch: 2, groesse: 0.36, dauer: 0.5 } },
  hand: { form: 'hand', farbe: 0xffd070, kern: 0xffffff, groesse: 1.35, schein: 1.1, arm: 0xe6cfa4, einschlag: { anzahl: 12, farbe: 0xffd050, tempo: 4, groesse: 0.28, dauer: 0.35 } },
  spielkarte: { form: 'spielkarte', farbe: 0xd8d0ff, kern: 0xffffff, groesse: 0.95, schein: 1.1, flach: 4, spur: { farbe: 0xc8bcff, tempo: 0.3, groesse: 0.24, dauer: 0.24, schwere: 0, streuung: 0.12 }, einschlag: { anzahl: 12, farbe: 0xf4f0ff, leuchten: 0.4, tempo: 5, groesse: 0.24, dauer: 0.35, schwere: 5 } },
  herzbube: { form: 'herzbube', farbe: 0xff3a40, kern: 0xffffff, groesse: 1.4, schein: 2.8, flach: 3, spur: { farbe: 0xff4048, tempo: 0.6, groesse: 0.5, dauer: 0.42, schwere: -0.5, streuung: 0.28 }, einschlag: { anzahl: 40, farbe: 0xff4a50, tempo: 8, groesse: 0.5, dauer: 0.55 } },
  wettkarte: { form: 'wettkarte', farbe: 0xffd050, kern: 0xffffff, groesse: 1.2, schein: 0.6, flach: 3.4, spur: { farbe: 0xffd050, tempo: 0.4, groesse: 0.24, dauer: 0.35, schwere: 1, streuung: 0.16 }, einschlag: { anzahl: 18, farbe: 0xffd050, tempo: 5, groesse: 0.28, dauer: 0.4, schwere: 5 } },
  riegel: { form: 'riegel', farbe: 0xffa850, kern: 0xffffff, groesse: 1.15, schein: 1.2, taumeln: 1.8, spur: { farbe: 0xffb060, tempo: 0.3, groesse: 0.26, dauer: 0.3, schwere: 1, streuung: 0.15 }, einschlag: { anzahl: 22, farbe: 0x6a3a1c, leuchten: 0, tempo: 4.5, hoch: 2, groesse: 0.34, dauer: 0.6, schwere: 9 } },
  tabelle: { form: 'tabelle', farbe: 0x9cc8ff, kern: 0xffffff, groesse: 1.25, schein: 1.1, geneigt: 0.95, spur: { farbe: 0xdfe8ff, leuchten: 0.3, tempo: 0.4, groesse: 0.24, dauer: 0.35, schwere: 0, streuung: 0.35 }, einschlag: { anzahl: 22, farbe: 0xffffff, leuchten: 0.25, tempo: 4.5, hoch: 1.5, groesse: 0.26, dauer: 0.7, schwere: 5 } },
  seil: { form: 'haken', farbe: 0xffa860, kern: 0xffffff, groesse: 1.3, schein: 0.8, einschlag: { anzahl: 12, farbe: 0xffc080, tempo: 5, groesse: 0.28, dauer: 0.3 } },
  klebeband: { form: 'kleberolle', farbe: 0xd8e0f0, kern: 0xffffff, groesse: 1.3, schein: 0.9, taumeln: 1.6, spur: { farbe: 0xdfe4ee, leuchten: 0.2, tempo: 0.2, groesse: 0.24, dauer: 0.4, schwere: 0.5, streuung: 0.06 }, einschlag: { anzahl: 14, farbe: 0xdfe4ee, leuchten: 0.2, tempo: 4, groesse: 0.28, dauer: 0.35 } },
  // Die Leiter dahinter zeichnet `Drehleiter` in `baustelle.ts`
  leiter: { form: 'leiterspitze', farbe: 0xffd84a, kern: 0xffffff, groesse: 1, schein: 0, spur: { farbe: 0xffe08a, leuchten: 0.4, tempo: 0.5, groesse: 0.2, dauer: 0.22, schwere: 4, streuung: 0.3 }, einschlag: { anzahl: 14, farbe: 0xffd890, tempo: 5, groesse: 0.3, dauer: 0.3 } },
  kette: { form: 'bolzen', farbe: 0xd8d4e0, kern: 0xffffff, groesse: 0.55, schein: 0.6, einschlag: { anzahl: 12, farbe: 0xffe9b0, tempo: 5, groesse: 0.28, dauer: 0.3 } },
};
const HOEHE = 1.05;
const kugel = new THREE.SphereGeometry(1, 14, 10);
const bolzen = new THREE.ConeGeometry(0.11, 1, 6).rotateX(Math.PI / 2);
const glied = new THREE.TorusGeometry(0.12, 0.04, 5, 8);
const aermel = new THREE.CylinderGeometry(0.15, 0.2, 1, 12, 1, true).rotateX(Math.PI / 2);
const RUECKZUG = 0.22;
/** Abprallen: Sekunden bis zum Verschwinden, Fallbeschleunigung und Höhe eines liegenden Balls. */
const ABPRALL = { dauer: 0.75, schwere: 15, boden: 0.23 };
/** Geschosse, die an einer Kette oder einem Seil hängen, mit der Farbe der Glieder. */
const GLIEDER: Record<string, THREE.Color | undefined> = { kette: new THREE.Color(0xb8b4c4), seil: new THREE.Color(0xff8a3a) };

interface Bild { wurzel: THREE.Group; schein: THREE.Sprite; koerper: THREE.Object3D; stil: Stil; stoff: THREE.Material[]; uhr: number; arm?: THREE.Mesh }

const schriftfeld = new THREE.PlaneGeometry(1.42, 0.62).translate(0, 0, 0.078);
const schriften = new Map<string, THREE.MeshBasicMaterial>();
/** Text für eine Sprechblase. Jeder wird nur einmal gemalt. */
function schrift(text: string): THREE.MeshBasicMaterial {
  let m = schriften.get(text);
  if (m) return m;
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 224];
  const g = c.getContext('2d')!;
  g.fillStyle = '#a81f26';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Längere Sätze auf zwei Zeilen, geteilt an der Lücke, die der Mitte am nächsten liegt
  const luecken = [...text].flatMap((z, i) => (z === ' ' ? [i] : [])).sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2));
  const zeilen = text.length > 8 && luecken.length ? [text.slice(0, luecken[0]), text.slice(luecken[0] + 1)] : [text];
  let gross = zeilen.length > 1 ? 112 : 156;
  do g.font = `800 ${(gross -= 6)}px 'Alegreya Sans', sans-serif`; while (zeilen.some((z) => g.measureText(z).width > 484));
  zeilen.forEach((z, i) => g.fillText(z, 256, zeilen.length > 1 ? 64 + i * 102 : 118));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  schriften.set(text, (m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })));
  return m;
}

/** Zeichnet alle fliegenden Geschosse und die Kette zwischen Werfer und Ziel. */
export class Geschossbilder {
  readonly gruppe = new THREE.Group();
  /** Was jeder Werfer auf seine Sprechblasen schreibt. */
  readonly aufschriften = new Map<number, readonly string[]>();
  private readonly bilder = new Map<number, Bild>();
  /** Arme, die nach dem Treffer zurückschnellen. */
  private readonly rueckzuege: { bild: Bild; von: number; x: number; z: number; alter: number }[] = [];
  private readonly abpraller: { bild: Bild; vx: number; vy: number; vz: number; alter: number }[] = [];
  private readonly ketten = new THREE.InstancedMesh(glied, new THREE.MeshLambertMaterial({ color: 0xffffff }), 60);
  private readonly werfer = new Map<number, number>();
  private readonly schleppen: { von: number; ziel: number; rest: number; farbe: THREE.Color }[] = [];
  private readonly schein = new THREE.SpriteMaterial({ map: lichtfleck(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });

  constructor(private readonly funken: Funken) {
    this.ketten.frustumCulled = false;
    this.ketten.renderOrder = VOR_FIGUREN;
    this.ketten.count = 0;
    this.gruppe.add(this.ketten);
  }

  /** Lässt die Kette nach dem Treffer gespannt, solange das Ziel herangezogen wird. */
  ketteSpannen(von: number, ziel: number, dauer: number, bild: string): void {
    this.schleppen.push({ von, ziel, rest: dauer, farbe: GLIEDER[bild]! });
  }

  leeren(): void {
    for (const [id] of this.bilder) this.entfernen(id);
    for (const r of this.rueckzuege) this.wegwerfen(r.bild);
    for (const a of this.abpraller) this.wegwerfen(a.bild);
    this.rueckzuege.length = this.abpraller.length = 0;
    this.schleppen.length = 0;
    this.ketten.count = 0;
  }

  private wegwerfen(b: Bild): void {
    b.wurzel.removeFromParent();
    b.arm?.removeFromParent();
    b.stoff.forEach((s) => s.dispose());
  }

  private entfernen(id: number): void {
    this.wegwerfen(this.bilder.get(id)!);
    this.bilder.delete(id);
  }

  /** Spannt den Ärmel zwischen Schulter und Hand. */
  private armSpannen(b: Bild, von: Punkt, x: number, z: number): void {
    if (!b.arm) return;
    const l = Math.hypot(x - von.x, z - von.z);
    const lang = Math.max(0.05, l - 0.45);
    const r = l > 1e-6 ? { x: (x - von.x) / l, z: (z - von.z) / l } : { x: 0, z: 1 };
    b.arm.position.set(von.x + r.x * lang * 0.5, HOEHE, von.z + r.z * lang * 0.5);
    b.arm.rotation.y = b.wurzel.rotation.y = Math.atan2(r.x, r.z);
    b.arm.scale.set(1, 1, lang);
  }

  private neu(g: Geschoss): Bild {
    const stil = STILE[g.bild];
    if (!stil) throw new Error(`Geschossbild „${g.bild}“ gibt es nicht.`);
    const wurzel = new THREE.Group();
    const kern = new THREE.MeshBasicMaterial({ color: stil.kern });
    const huelle = new THREE.MeshBasicMaterial({ color: stil.farbe, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const schein = this.schein.clone();
    schein.color.set(stil.farbe);
    const s = new THREE.Sprite(schein);
    s.scale.setScalar(stil.schein);
    s.visible = stil.schein > 0;
    s.renderOrder = 5;
    this.gruppe.add(wurzel);
    if (stil.form !== 'kugel' && stil.form !== 'bolzen') {
      const koerper = new THREE.Mesh(requisit(typeof stil.form === 'string' ? stil.form : stil.form[g.id % stil.form.length]), requisitenstoff);
      koerper.scale.setScalar(stil.groesse);
      koerper.castShadow = true;
      koerper.renderOrder = VOR_FIGUREN;
      wurzel.add(koerper, s);
      const texte = stil.beschriftet ? this.aufschriften.get(g.von) : undefined;
      if (texte?.length) {
        const feld = new THREE.Mesh(schriftfeld, schrift(texte[g.id % texte.length]));
        feld.renderOrder = VOR_FIGUREN + 1;
        koerper.add(feld);
      }
      const stoff: THREE.Material[] = [kern, huelle, schein];
      let arm: THREE.Mesh | undefined;
      if (stil.arm) {
        const tuch = new THREE.MeshLambertMaterial({ color: stil.arm });
        arm = new THREE.Mesh(aermel, tuch);
        arm.renderOrder = VOR_FIGUREN;
        this.gruppe.add(arm);
        stoff.push(tuch);
      }
      return { wurzel, schein: s, koerper, stil, stoff, uhr: 0, arm };
    }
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
    a.renderOrder = VOR_FIGUREN;
    b.renderOrder = 5;
    wurzel.add(a, b, s);
    return { wurzel, schein: s, koerper: a, stil, stoff: [kern, huelle, schein], uhr: 0 };
  }

  /** `anteil`: Stand zwischen dem vorigen (0) und dem aktuellen Takt (1). */
  aktualisieren(geschosse: readonly Geschoss[], anteil: number, dt: number, ortVon: (id: number) => Punkt): void {
    const da = new Set<number>();
    const m = new THREE.Matrix4();
    let glieder = 0;
    const ketteLegen = (a: Punkt, b: Punkt, farbe: THREE.Color) => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      const w = Math.atan2(b.x - a.x, b.z - a.z);
      for (let d = 0.5; d < l && glieder < 60; d += 0.21, glieder++) {
        const t = d / l;
        m.makeRotationFromEuler(new THREE.Euler(0, w, glieder % 2 ? Math.PI / 2 : 0, 'YXZ'))
          .setPosition(a.x + (b.x - a.x) * t, HOEHE - Math.sin(t * Math.PI) * 0.12, a.z + (b.z - a.z) * t);
        this.ketten.setMatrixAt(glieder, m);
        this.ketten.setColorAt(glieder, farbe);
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
      b.wurzel.visible = blickfeld.ding(g);
      if (!b.wurzel.visible) continue;
      b.wurzel.rotation.y = Math.atan2(g.richtungX, g.richtungZ);
      // Gezinktes und Abgeprallte fliegen größer und leuchten heller
      if (g.kraft !== 1) {
        b.koerper.scale.setScalar(b.stil.groesse * Math.min(1.7, 1 + (g.kraft - 1) * 0.35));
        b.schein.scale.setScalar(b.stil.schein * Math.min(2.6, g.kraft ** 1.3));
      }
      if (b.stil.flach) {
        b.koerper.rotation.y += dt * b.stil.flach * Math.PI * 2;
        b.koerper.rotation.x = 0.35;
      }
      if (b.stil.geneigt) b.koerper.rotation.set(-b.stil.geneigt, 0, Math.sin((g.x + g.z) * 3) * 0.12);
      if (b.stil.zurKamera) b.koerper.rotation.set(-b.stil.zurKamera, -b.wurzel.rotation.y, Math.sin((g.x + g.z) * 2.4) * 0.22, 'YXZ');
      if (b.stil.taumeln) b.koerper.rotation.x += dt * b.stil.taumeln * Math.PI * 2;
      this.armSpannen(b, ortVon(g.von), x, z);
      if (b.stil.spur && (b.uhr += dt) > 0.014) {
        b.uhr = 0;
        this.funken.streuen(x, HOEHE, z, g.bild === 'ramme' ? 4 : g.kraft > 1.3 ? 2 : 1, b.stil.spur);
      }
      const farbe = GLIEDER[g.bild];
      if (farbe) ketteLegen(ortVon(g.von), { x, z }, farbe);
    }
    for (const [id, b] of [...this.bilder]) {
      if (da.has(id)) continue;
      if (!b.wurzel.visible) {
        this.entfernen(id);
      } else if (b.arm) {
        const { x, z } = b.wurzel.position;
        this.rueckzuege.push({ bild: b, von: this.werfer.get(id)!, x, z, alter: 0 });
        this.bilder.delete(id);
      } else if (b.stil.prallt) {
        const w = b.wurzel.rotation.y;
        const seite = ((id * 7) % 5) / 2 - 1;
        this.abpraller.push({ bild: b, vx: -Math.sin(w) * 2.4 + Math.cos(w) * seite, vy: 4.2, vz: -Math.cos(w) * 2.4 - Math.sin(w) * seite, alter: 0 });
        this.bilder.delete(id);
      } else this.entfernen(id);
      this.werfer.delete(id);
    }
    for (const g of geschosse) if (STILE[g.bild].arm) this.werfer.set(g.id, g.von);
    for (let i = this.rueckzuege.length - 1; i >= 0; i--) {
      const r = this.rueckzuege[i];
      r.alter += dt / RUECKZUG;
      if (r.alter >= 1) {
        this.wegwerfen(r.bild);
        this.rueckzuege.splice(i, 1);
        continue;
      }
      const o = ortVon(r.von);
      const t = r.alter * r.alter;
      r.bild.wurzel.position.set(r.x + (o.x - r.x) * t, HOEHE, r.z + (o.z - r.z) * t);
      this.armSpannen(r.bild, o, r.bild.wurzel.position.x, r.bild.wurzel.position.z);
    }
    for (let i = this.abpraller.length - 1; i >= 0; i--) {
      const a = this.abpraller[i];
      const o = a.bild.wurzel.position;
      if ((a.alter += dt) >= ABPRALL.dauer) {
        this.wegwerfen(a.bild);
        this.abpraller.splice(i, 1);
        continue;
      }
      a.vy -= ABPRALL.schwere * dt;
      o.set(o.x + a.vx * dt, o.y + a.vy * dt, o.z + a.vz * dt);
      if (o.y < ABPRALL.boden && a.vy < 0) {
        o.y = ABPRALL.boden;
        a.vy *= -0.5;
      }
      a.bild.koerper.rotation.x -= dt * 9;
      a.bild.wurzel.scale.setScalar(Math.min(1, (ABPRALL.dauer - a.alter) / 0.15));
    }
    for (let i = this.schleppen.length - 1; i >= 0; i--) {
      const s = this.schleppen[i];
      if ((s.rest -= dt) <= 0) this.schleppen.splice(i, 1);
      else ketteLegen(ortVon(s.von), ortVon(s.ziel), s.farbe);
    }
    this.ketten.count = glieder;
    this.ketten.instanceMatrix.needsUpdate = true;
    if (this.ketten.instanceColor) this.ketten.instanceColor.needsUpdate = true;
  }

  einschlagen(bild: string, x: number, z: number): void {
    const e = STILE[bild]?.einschlag;
    if (e) this.funken.streuen(x, HOEHE, z, e.anzahl, e);
  }
}
