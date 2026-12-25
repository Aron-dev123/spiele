import * as THREE from 'three';
import { type GastDaten, gastNach } from '../../daten/gaeste';
import { KNALL, PFLANZEN, PORTAL } from '../../daten/pflanzen';
import type { Punkt } from '../../regeln/geometrie';
import { flaechenDaten } from '../../regeln/kampf';
import type { KartenDaten } from '../../regeln/karte';
import { type Einheit, type Spielstand, inTakten } from '../../regeln/typen';
import { fussfleck } from '../effekte';
import { FigurAnsicht, RUHE } from '../figur';
import type { Modelle } from '../modelle';
import type { Wellenbilder } from './flaechen';
import type { Funken } from './funken';
import { Portalbilder } from './portale';
import { BREZELN, type Requisit, VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';
import { NEON } from './tanzflaeche';

/** Farbe des Rings. Violett kommt sonst weder bei Teams noch im Laub vor. */
export const RINGFARBE = 0x8a52ff;
/** So hoch ist die Bierkiste, auf der ein Gaststar steht. */
const KISTENHOEHE = 0.95;
/** So lange vor dem Aufschlag fällt der Knödel sichtbar vom Himmel. */
const KNOEDELFALL = 0.5;
const RAKETENFALL = 0.65;
const GASTBILD: Record<string, Requisit | undefined> = { knoedel: 'knoedel', halteverbot: 'halteverbot', drop: 'lautsprecher', postpaket: 'postpaket', feuerwerk: 'feuerwerksrakete', karussell: 'karussell' };
const RAKETENFARBEN = [0xff5a7a, 0x5ac8ff, 0xffd84a, 0x7aff9a];

const ringboden = () => new THREE.ShaderMaterial({
  uniforms: { uR: { value: 20 }, uMitte: { value: new THREE.Vector2() }, uZeit: { value: 0 }, uAlpha: { value: 0 }, uFarbe: { value: new THREE.Color(RINGFARBE) } },
  vertexShader: 'varying vec2 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec2 vW; uniform float uR, uZeit, uAlpha; uniform vec2 uMitte; uniform vec3 uFarbe;
    void main() {
      vec2 p = vW - uMitte; float d = length(p) - uR;
      if (d < -1.6) discard;
      // Ziehende Schwaden aus drei Wellen
      float s = sin(p.x * .9 + uZeit * .7 + sin(p.y * .6 - uZeit * .4) * 1.6) * sin(p.y * .8 - uZeit * .5 + sin(p.x * .5) * 1.4);
      float a = smoothstep(0., 1.4, d) * (.4 + s * .12), kante = 1. - smoothstep(.05, .2, abs(d));
      a = max(a, kante) + (1. - smoothstep(0., 1.6, -d)) * step(d, 0.) * .28;
      gl_FragColor = vec4(mix(uFarbe * .75, vec3(.93, .85, 1.), kante * .8), a * uAlpha);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false,
});
const ringwand = (boden: THREE.ShaderMaterial) => new THREE.ShaderMaterial({
  uniforms: { uZeit: boden.uniforms.uZeit, uAlpha: boden.uniforms.uAlpha, uFarbe: boden.uniforms.uFarbe },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform float uZeit, uAlpha; uniform vec3 uFarbe;
    void main() {
      float h = 1. - vUv.y, streif = .7 + .3 * sin(vUv.x * 150. + uZeit * 1.1) * sin(vUv.x * 67. - uZeit * .8);
      gl_FragColor = vec4(uFarbe, 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= h * h * streif * .55 * uAlpha;
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

/** Ein Kreis aus so vielen Bögen, wie die Pflanze Leben hat, mit Lücken dazwischen. */
const BOEGEN = new Map<number, THREE.BufferGeometry[]>();
function bogenformen(leben: number): THREE.BufferGeometry[] {
  const luecke = leben > 1 ? 0.24 : 0;
  const winkel = (Math.PI * 2) / leben;
  const da = BOEGEN.get(leben) ?? Array.from({ length: leben }, (_, i) =>
    new THREE.RingGeometry(1.02, 1.2, 40, 1, Math.PI / 2 + i * winkel + luecke / 2, winkel - luecke).rotateX(-Math.PI / 2).translate(0, 0.05, 0));
  BOEGEN.set(leben, da);
  return da;
}
const bogenstoff = (farbe: number) => new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
const BOGENSTOFF = { brezelstrauch: bogenstoff(0x8dff5e), knallerbsen: bogenstoff(0xff8a4a) };

interface Pflanzenbild {
  gruppe: THREE.Group;
  brezeln: THREE.Mesh[];
  /** Leuchtender Ring am Boden, ein Bogen je Leben. */
  boegen: THREE.Mesh[];
  bodenring: THREE.Group;
  alter: number;
  /** Sekunden seit dem letzten Treffer, für das Wackeln. */
  seitTreffer: number;
}
interface Aufsteller { netz: THREE.Mesh; alter: number; weg: number | null; bild: string; x: number; z: number }

/** Was sich auf der Karte anklicken lässt, außer Gegnern. */
export type Kartenziel = { art: 'pflanze'; id: number } | { art: 'portal'; id: number };

/** Alles, was von der Karte selbst kommt: der schrumpfende Ring, die Beete und der Gaststar. */
export class Kartenbilder {
  readonly gruppe = new THREE.Group();
  private readonly boden = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), ringboden());
  private readonly wand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), ringwand(this.boden.material));
  private readonly pflanzen = new Map<number, Pflanzenbild>();
  readonly portale = new Portalbilder();
  private readonly aufsteller = new Map<number, Aufsteller>();
  private gast: { daten: GastDaten; figur: FigurAnsicht; fleck: THREE.Mesh; blick: Punkt; besuch: number } | null = null;
  private readonly beete = new THREE.Group();
  private readonly kiste = new THREE.Mesh(requisit('bierkiste'), requisitenstoff);
  private readonly stuerme: { x: number; z: number; rx: number; rz: number; halb: number; alter: number }[] = [];
  private zeit = 0;
  private grenze: KartenDaten['grenze'] = [];
  /** Hier steht der Gaststar, wenn er nichts tut: hinter der nördlichen Brüstung zwischen den beiden Türmen, links neben der Uhr. */
  private standplatz: Punkt = { x: -3.4, z: -15.7 };

  constructor(private readonly modelle: Modelle, private readonly funken: Funken, private readonly wellen: Wellenbilder) {
    this.boden.position.y = 0.07;
    this.boden.renderOrder = 3;
    this.wand.renderOrder = 5;
    this.boden.visible = this.wand.visible = this.kiste.visible = false;
    this.kiste.castShadow = true;
    this.gruppe.add(this.beete, this.boden, this.wand, this.kiste, this.portale.gruppe);
  }

  aufbauen(karte: KartenDaten, { ereignisse: { gast, pflanzen }, portale }: Spielstand): void {
    this.leeren();
    this.grenze = karte.grenze;
    this.standplatz = { x: -3.4, z: Math.min(...karte.grenze.map((p) => p.z)) - 1.2 };
    this.kiste.position.set(this.standplatz.x, 0, this.standplatz.z);
    for (const b of pflanzen ? [...karte.beete, ...karte.knallerbsen] : []) {
      const beet = new THREE.Mesh(requisit('beet'), requisitenstoff);
      beet.position.set(b.x, 0, b.z);
      beet.receiveShadow = true;
      this.beete.add(beet);
    }
    this.portale.aufbauen(portale);
    if (!gast) return;
    const daten = gastNach(gast);
    const figur = new FigurAnsicht(this.modelle, daten);
    const fleck = fussfleck();
    figur.umriss = 0.03;
    this.gast = { daten, figur, fleck, blick: { x: 0, z: 1 }, besuch: 0 };
    this.kiste.visible = true;
    this.gruppe.add(figur.wurzel, fleck);
    this.hinstellen(this.standplatz, KISTENHOEHE);
  }

  private hinstellen(p: Punkt, hoch: number): void {
    this.gast!.figur.wurzel.position.set(p.x, hoch, p.z);
    this.gast!.fleck.position.set(p.x, hoch + 0.02, p.z);
  }

  leeren(): void {
    this.boden.visible = this.wand.visible = this.kiste.visible = false;
    this.beete.clear();
    this.portale.leeren();
    (this.boden.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 0;
    for (const p of this.pflanzen.values()) p.gruppe.removeFromParent();
    this.pflanzen.clear();
    for (const a of this.aufsteller.values()) a.netz.removeFromParent();
    this.aufsteller.clear();
    this.stuerme.length = 0;
    this.gast?.figur.entsorgen();
    this.gast?.fleck.removeFromParent();
    this.gast = null;
  }

  /** Der Gaststar legt los. Der Hausmeister kommt dafür mit seinem Laubbläser an den Rand des Hofs. */
  gastTritt(stand: Spielstand): void {
    if (!this.gast) return;
    const { daten, figur } = this.gast;
    const wind = daten.auftritt?.ort === 'wind' ? daten.auftritt : null;
    figur.ausholen(wind ? 'vorhalten' : 'rede', wind ? 0.5 : 0.3);
    if (!wind) return;
    const f = stand.flaechen.filter((x) => x.gast === daten.id).pop();
    if (!f) return;
    // Von innen entlang der Windrichtung zurück bis an die Brüstung
    const quer = { x: f.x + f.richtungX * 19, z: f.z + f.richtungZ * 19 };
    const g = this.grenze;
    let weit = 16;
    g.forEach((a, i) => {
      const b = g[(i + 1) % g.length];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const nenner = -f.richtungX * dz + f.richtungZ * dx;
      if (Math.abs(nenner) < 1e-6) return;
      const t = ((a.x - quer.x) * dz - (a.z - quer.z) * dx) / nenner;
      const u = ((a.x - quer.x) * -f.richtungZ + (a.z - quer.z) * f.richtungX) / nenner;
      if (t > 0 && u >= 0 && u <= 1) weit = t;
    });
    const ort = { x: quer.x - f.richtungX * (weit - 0.7), z: quer.z - f.richtungZ * (weit - 0.7) };
    this.hinstellen(ort, 0);
    this.gast.blick = { x: f.richtungX, z: f.richtungZ };
    figur.blickSetzen(f.richtungX, f.richtungZ);
    this.gast.besuch = wind.flaeche.verzoegerung + 1.1;
    this.funken.streuen(ort.x, 0.5, ort.z, 14, { farbe: 0xb8a888, leuchten: 0.05, tempo: 2.4, hoch: 1.4, schwere: 0, groesse: 1.1, dauer: 0.7, streuung: 0.5 });
  }

  /** Laub fegt über den Hof. */
  stuermen(w: { x: number; z: number; richtungX: number; richtungZ: number }, grad: number): void {
    this.stuerme.push({ x: w.x, z: w.z, rx: w.richtungX, rz: w.richtungZ, halb: Math.tan((grad / 2) * (Math.PI / 180)), alter: 0 });
  }

  /** Liegt der Punkt schon im Ring? */
  static draussen(stand: Spielstand, p: Punkt): boolean {
    return !!stand.ring && Math.hypot(p.x - stand.ring.x, p.z - stand.ring.z) > stand.ring.radius;
  }

  /** `ich`: die eigene Figur, beim Zuschauen null. `ziel`: Pflanze oder Portal unter der Maus. */
  aktualisieren(stand: Spielstand, dt: number, anteil: number, ich: Einheit | null, ziel: Kartenziel | null): void {
    this.zeit += dt;
    this.ringZeichnen(stand, dt);
    this.pflanzenZeichnen(stand, dt, ziel?.art === 'pflanze' ? ziel.id : null);
    const pause = ich ? Math.max(0, ich.portalAb - stand.takt) : 0;
    this.portale.aktualisieren(this.zeit, pause ? Math.min(0.999, 1 - pause / inTakten(PORTAL.abklingzeit)) : 1, ziel?.art === 'portal');
    this.gastflaechenZeichnen(stand, dt, anteil);
    for (const s of [...this.stuerme]) {
      s.alter += dt;
      if (s.alter > 1) this.stuerme.splice(this.stuerme.indexOf(s), 1);
      const vorn = s.alter * 44;
      for (let i = 0; i < Math.min(9, dt * 420); i++) {
        const weit = Math.max(1.5, vorn - Math.random() * 13);
        if (weit > 36) continue;
        const seite = (Math.random() * 2 - 1) * s.halb * weit;
        this.funken.streuen(s.x + s.rx * weit - s.rz * seite, 0.3 + Math.random() * 1.8, s.z + s.rz * weit + s.rx * seite, 1, {
          farbe: [0xd9762a, 0xe0a030, 0xb8502a, 0x9a8a3a, 0xf0ece0][i % 5], leuchten: i % 5 === 4 ? 0.3 : 0.05, tempo: 1.6, hoch: 0.8, schwere: 2, groesse: i % 5 === 4 ? 0.8 : 0.32, dauer: 0.6, wind: { x: s.rx * 17, z: s.rz * 17 },
        });
      }
    }
    if (!this.gast) return;
    const { figur, daten } = this.gast;
    if (this.gast.besuch > 0 && (this.gast.besuch -= dt) <= 0) {
      this.gast.blick = { x: 0, z: 1 };
      this.hinstellen(this.standplatz, KISTENHOEHE);
      figur.blickSetzen(0, 1);
    }
    figur.aktualisieren(dt, this.gast.blick.x, this.gast.blick.z, { ...RUHE, siegt: false });
    // Der DJ wippt im Takt
    if (daten.id === 'dj-bassbert') figur.wurzel.position.y = KISTENHOEHE + Math.abs(Math.sin(this.zeit * 7)) * 0.09;
  }

  private ringZeichnen(stand: Spielstand, dt: number): void {
    const u = (this.boden.material as THREE.ShaderMaterial).uniforms;
    const { ring } = stand;
    this.boden.visible = this.wand.visible = !!ring;
    if (!ring) return;
    u.uAlpha.value = Math.min(1, u.uAlpha.value + dt * 1.2);
    u.uZeit.value = this.zeit;
    u.uR.value = ring.radius;
    u.uMitte.value.set(ring.x, ring.z);
    this.wand.position.set(ring.x, 0.05, ring.z);
    this.wand.scale.set(Math.max(0.01, ring.radius), 2.4, Math.max(0.01, ring.radius));
  }

  /** Pflanze unter diesem Bodenpunkt. Der Strauch ist hoch, deshalb zählt auch, was dahinter liegt. */
  pflanzeBei(stand: Spielstand, p: Punkt): number | null {
    let beste: { id: number; weite: number } | null = null;
    for (const x of stand.pflanzen) {
      const dz = p.z - x.z;
      const weite = Math.hypot(p.x - x.x, dz < 0 ? Math.max(0, -dz - 0.75) : dz);
      if (weite < 1.05 && (!beste || weite < beste.weite)) beste = { id: x.id, weite };
    }
    return beste?.id ?? null;
  }

  private pflanzenZeichnen(stand: Spielstand, dt: number, unterMaus: number | null): void {
    for (const p of stand.pflanzen) {
      let b = this.pflanzen.get(p.id);
      if (!b) {
        const teil = (art: Requisit) => {
          const m = new THREE.Mesh(requisit(art), requisitenstoff);
          m.castShadow = true;
          m.renderOrder = VOR_FIGUREN;
          return m;
        };
        const gruppe = new THREE.Group();
        gruppe.position.set(p.x, 0.04, p.z);
        const brezeln = p.art === 'brezelstrauch' ? BREZELN.map(([x, y, z, kipp, seite]) => {
          const m = teil('brezel');
          m.position.set(x, y, z);
          m.rotation.set(kipp, seite, 0, 'YXZ');
          m.scale.setScalar(1.5);
          return m;
        }) : [];
        const schein = fussfleck();
        (schein.material as THREE.MeshBasicMaterial).color.set(PFLANZEN[p.art].farbe);
        schein.position.y = 0.03;
        schein.scale.setScalar(1.9);
        const boegen = bogenformen(PFLANZEN[p.art].leben).map((f) => new THREE.Mesh(f, BOGENSTOFF[p.art]));
        const bodenring = new THREE.Group().add(...boegen);
        gruppe.add(teil(p.art), ...brezeln, schein, bodenring);
        this.gruppe.add(gruppe);
        this.pflanzen.set(p.id, (b = { gruppe, brezeln, boegen, bodenring, alter: 0, seitTreffer: 9 }));
      }
      b.alter += dt;
      b.seitTreffer += dt;
      for (const teile of [b.brezeln, b.boegen]) teile.forEach((m, i) => (m.visible = i < p.leben));
      const t = Math.min(1, b.alter / 0.7);
      // Knallkugeln pulsieren, als könnten sie jeden Moment platzen
      const prall = p.art === 'knallerbsen' ? 0.035 * Math.sin(this.zeit * 5 + p.id) : 0;
      b.gruppe.scale.setScalar(Math.max(0.01, (t < 1 ? 1.12 * Math.sin(t * 1.9) : 1.06 + prall) * (unterMaus === p.id ? 1.12 : 1)));
      b.gruppe.rotation.z = Math.sin(this.zeit * 1.7 + p.id) * 0.04 + Math.sin(b.seitTreffer * 34) * 0.22 * Math.exp(-b.seitTreffer * 7);
      // Der Strauch wackelt, der Ring bleibt am Boden
      b.bodenring.rotation.z = -b.gruppe.rotation.z;
      if (Math.random() < dt * 3) this.funken.streuen(p.x, 0.9, p.z, 1, { farbe: PFLANZEN[p.art].farbe, tempo: 0.3, hoch: 0.9, schwere: 0, groesse: 0.2, dauer: 0.9, streuung: 0.5 });
    }
    for (const [id, b] of this.pflanzen) {
      if (stand.pflanzen.some((p) => p.id === id)) continue;
      b.gruppe.removeFromParent();
      this.pflanzen.delete(id);
    }
  }

  /** Eine Pflanze wurde getroffen: Der Strauch wackelt, die Knallerbsen fliegen in alle Richtungen. */
  getroffen(x: { pflanze: number; was: keyof typeof PFLANZEN; x: number; z: number }): void {
    const b = this.pflanzen.get(x.pflanze);
    if (b) b.seitTreffer = 0;
    if (x.was === 'brezelstrauch') {
      this.wellen.zeigen(x, 1.3, PFLANZEN.brezelstrauch.farbe, 0.35);
      this.funken.streuen(x.x, 0.9, x.z, 9, { farbe: 0xe0a050, leuchten: 0.1, tempo: 3.4, hoch: 3, schwere: 12, groesse: 0.24, dauer: 0.6, streuung: 0.3 });
      this.funken.streuen(x.x, 0.7, x.z, 9, { farbe: 0x6cbc54, leuchten: 0.05, tempo: 2.6, hoch: 2.4, schwere: 7, groesse: 0.24, dauer: 0.7, streuung: 0.4 });
      return;
    }
    this.wellen.zeigen(x, KNALL.radius, 0xffa040, 0.45);
    this.wellen.zeigen(x, KNALL.radius * 0.7, 0xfff0c0, 0.3, { hoehe: 0.7 });
    [0xff7a3a, 0xffc04a, 0xff5a3a].forEach((farbe) => this.funken.streuen(x.x, 0.6, x.z, 14, { farbe, tempo: 8, hoch: 4, schwere: 10, groesse: 0.42, dauer: 0.65, streuung: 0.4 }));
    this.funken.streuen(x.x, 0.4, x.z, 14, { farbe: 0xd8d0ca, leuchten: 0.05, tempo: 3.4, hoch: 1, schwere: -0.3, groesse: 1.1, dauer: 0.9, streuung: 0.6 });
  }

  /** Fallende Knödel, Halteverbotsschilder und die Box des DJs. */
  private gastflaechenZeichnen(stand: Spielstand, dt: number, anteil: number): void {
    for (const f of stand.flaechen) {
      if (!f.gast) continue;
      const d = flaechenDaten(stand, f);
      const bis = (f.naechsteWelle - stand.takt - anteil) / 60;
      if (d.bild === 'laubwind') {
        // Erste Blätter wirbeln schon in dem Streifen, in dem es gleich bläst
        const weit = 4 + Math.random() * 28;
        const seite = (Math.random() * 2 - 1) * Math.tan((7.5 * Math.PI) / 180) * weit;
        if (Math.random() < dt * 34) {
          this.funken.streuen(f.x + f.richtungX * weit - f.richtungZ * seite, 0.15, f.z + f.richtungZ * weit + f.richtungX * seite, 1,
            { farbe: Math.random() < 0.5 ? 0xd9762a : 0xe0a030, leuchten: 0.05, tempo: 0.4, hoch: 1.4, schwere: 2, groesse: 0.28, dauer: 0.8, wind: { x: f.richtungX * 3, z: f.richtungZ * 3 } });
        }
        continue;
      }
      const art = GASTBILD[d.bild];
      if (!art) continue;
      let a = this.aufsteller.get(f.id);
      if (!a) {
        const netz = new THREE.Mesh(requisit(art), requisitenstoff);
        netz.castShadow = true;
        netz.renderOrder = VOR_FIGUREN;
        this.gruppe.add(netz);
        // Schilder stehen am hinteren Rand, damit sie niemanden verdecken
        this.aufsteller.set(f.id, (a = { netz, alter: 0, weg: null, bild: d.bild, x: f.x, z: f.z - (d.bild === 'halteverbot' ? d.form.radius * 0.95 : 0) }));
      }
      a.alter += dt;
      const { netz } = a;
      if (d.bild === 'knoedel') {
        netz.visible = bis < KNOEDELFALL;
        // Von hinten oben, sonst fliegt er der Kamera durchs Bild
        const hoch = (Math.max(0, bis) / KNOEDELFALL) ** 1.2;
        netz.position.set(a.x, 0.45 + hoch * 6.5, a.z - hoch * 5);
        netz.scale.setScalar(1 - 0.45 * hoch);
        netz.rotation.x += dt * 5;
      } else if (d.bild === 'postpaket') {
        // Schwebt die ganze Zeit am Fallschirm herunter und schaukelt dabei
        const hoch = Math.min(1, Math.max(0, bis) / 1.7);
        netz.position.set(a.x + Math.sin(a.alter * 3 + f.id) * 0.25 * hoch, hoch * 6, a.z - hoch * 3);
        netz.rotation.set(0.12, Math.sin(a.alter * 1.4) * 0.4, Math.sin(a.alter * 3 + f.id) * 0.16 * Math.min(1, hoch * 3));
        netz.scale.setScalar(0.95);
      } else if (d.bild === 'feuerwerk') {
        netz.visible = bis < RAKETENFALL;
        const hoch = Math.max(0, bis) / RAKETENFALL;
        netz.position.set(a.x + hoch * 1.6, hoch * 8.5, a.z - hoch * 5);
        netz.rotation.set(-0.5, 0, -0.16);
        if (netz.visible) this.funken.streuen(netz.position.x + 0.2, netz.position.y + 2.2, netz.position.z - 0.6, 2, { farbe: RAKETENFARBEN[f.id % 4], tempo: 1.2, hoch: 1.5, schwere: 3, groesse: 0.5, dauer: 0.45, streuung: 0.12 });
        else if (Math.random() < dt * 9) this.funken.streuen(a.x, 0.1, a.z, 1, { farbe: RAKETENFARBEN[f.id % 4], tempo: 0.5, hoch: 1.6, schwere: 1, groesse: 0.28, dauer: 0.7, streuung: d.form.radius * 0.8 });
      } else if (d.bild === 'karussell') {
        // Dreht sich immer schneller, und der ganze Kreis dreht sich mit
        const voll = 1 - Math.max(0, bis) / 1.9;
        netz.position.set(a.x, 0, a.z);
        netz.rotation.y += dt * (1.5 + voll * voll * 11);
        netz.scale.setScalar(Math.max(0.01, Math.min(1, a.alter / 0.25)) * 0.74);
        for (let i = 0; i < dt * (30 + voll * 90); i++) {
          const w = Math.random() * Math.PI * 2;
          const r = d.form.radius * (0.45 + Math.random() * 0.5);
          const zug = 2 + voll * 6;
          this.funken.streuen(f.x + Math.cos(w) * r, 0.15 + Math.random() * 0.4, f.z + Math.sin(w) * r, 1, { farbe: NEON[i % NEON.length], tempo: 0.1, schwere: 0, groesse: 0.3, dauer: 0.5, wind: { x: -Math.sin(w) * zug - Math.cos(w) * zug * voll, z: Math.cos(w) * zug - Math.sin(w) * zug * voll } });
        }
      } else {
        netz.position.set(a.x, 0, a.z);
        const t = Math.min(1, a.alter / 0.22);
        const schlag = d.bild === 'drop' ? 1 + 0.07 * Math.max(0, Math.cos(((3.2 - bis) * Math.PI * 2) / 0.8)) ** 6 : 1;
        netz.scale.setScalar(Math.max(0.01, (t < 1 ? 1.1 * Math.sin(t * 1.9) : 1.04) * schlag * (d.bild === 'drop' ? 1.25 : 1)));
        // Nach hinten gelehnt, sonst sieht man von oben nur den Deckel
        if (d.bild === 'drop') netz.rotation.x = -0.5;
      }
      if (d.bild === 'drop') {
        // Vier Schläge bis zum Drop, jeder weiter als der letzte
        const vorher = Math.floor((3.2 - bis - dt) / 0.8);
        const schlag = Math.floor((3.2 - bis) / 0.8);
        if (schlag !== vorher && schlag < 4) this.wellen.zeigen(f, d.form.radius * (0.45 + schlag * 0.18), NEON[schlag % NEON.length], 0.5);
      }
    }
    for (const [id, a] of this.aufsteller) {
      if (stand.flaechen.some((f) => f.id === id)) continue;
      a.weg = (a.weg ?? 0) + dt;
      const t = a.weg / (a.bild === 'knoedel' ? 0.9 : a.bild === 'postpaket' ? 0.8 : a.bild === 'feuerwerk' ? 0.05 : 0.35);
      if (t >= 1) {
        a.netz.removeFromParent();
        this.aufsteller.delete(id);
      } else if (a.bild === 'knoedel') {
        // Klatscht auf, bleibt kurz liegen und ist aufgegessen
        const platt = 1 - 0.45 * Math.max(0, 1 - t * 4);
        const klein = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
        a.netz.rotation.set(0, 0, 0);
        a.netz.position.y = 0.42 * platt * klein;
        a.netz.scale.set(klein * (2 - platt), klein * platt, klein * (2 - platt));
      } else if (a.bild === 'postpaket') {
        // Der Schirm ist weg, das Paket hüpft noch einmal und ist ausgepackt
        a.netz.geometry = requisit('paketallein');
        a.netz.rotation.set(0, 0, 0);
        a.netz.position.set(a.x, Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.35 * (1 - t), a.z);
        a.netz.scale.setScalar(t > 0.65 ? Math.max(0.01, 1 - (t - 0.65) / 0.35) : 1);
      } else a.netz.scale.setScalar(1 - t);
    }
  }
}
