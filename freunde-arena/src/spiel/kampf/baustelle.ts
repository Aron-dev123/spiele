import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { FUSSVOLK, kampfdaten, lebt } from '../../regeln/kampf';
import type { Einheit, Flaeche, Spielstand } from '../../regeln/typen';
import { SCHEINFARBEN, V, geldschein, leiterspitze, quader, rohr } from '../aussehen/bauteile';
import { fahnenstab, tuch } from '../aussehen/chiggi';
import { fahnentuch } from '../aussehen/chiggi-stoffe';
import { buendeln, gefaerbt } from '../aussehen/form';
import { fussfleck } from '../effekte';
import { FigurAnsicht, RUHE } from '../figur';
import type { Modelle } from '../modelle';
import type { Funken } from './funken';
import { VOR_FIGUREN, requisitenstoff } from './requisiten';
import { blickfeld } from './blickfeld';

// ---------- Drehleiter ----------

const HOEHE = 1.05;
/** Drei Teile dieser Länge schieben sich ineinander. */
const TEIL = 2.7;
/** Die Leiter beginnt eine halbe Armlänge vor ihm. */
const ANSATZ = 0.5;
const EINFAHREN = 0.26;

/** Ein Leiterteil, liegt flach und zeigt nach +z. */
const leiterteil = (halb: number, farbe: number, sprosse: number): THREE.BufferGeometry => buendeln([
  ...[-1, 1].map((s) => quader(0.075, 0.11, TEIL, s * halb, 0, TEIL / 2, farbe, 0.02)),
  ...Array.from({ length: 9 }, (_, i) => rohr(0.034, V(-halb, 0, 0.16 + i * 0.298), V(halb, 0, 0.16 + i * 0.298), sprosse)),
]);
interface Leiter { gruppe: THREE.Group; teile: THREE.Mesh[]; kopf: THREE.Mesh; geschoss: number | null; von: number; x: number; z: number; alter: number }

/** Fährt mit dem Geschoss aus, bleibt hängen, solange er sich daran zieht, und fährt danach wieder ein. */
export class Drehleiter {
  readonly gruppe = new THREE.Group();
  private readonly formen = [leiterteil(0.33, 0xd8322e, 0xb8bcc6), leiterteil(0.26, 0xdfe3ea, 0xaab0bc), leiterteil(0.19, 0xf4f6fa, 0xaab0bc)];
  private readonly kopfform = leiterspitze();
  private readonly leitern: Leiter[] = [];

  constructor() {
    this.neu();
  }

  private neu(): Leiter {
    const gruppe = new THREE.Group();
    const teil = (form: THREE.BufferGeometry) => {
      const n = new THREE.Mesh(form, requisitenstoff);
      n.renderOrder = VOR_FIGUREN;
      n.castShadow = true;
      gruppe.add(n);
      return n;
    };
    const l: Leiter = { gruppe, teile: this.formen.map(teil), kopf: teil(this.kopfform), geschoss: null, von: 0, x: 0, z: 0, alter: 0 };
    gruppe.visible = false;
    this.gruppe.add(gruppe);
    this.leitern.push(l);
    return l;
  }

  leeren(): void {
    for (const l of this.leitern) l.gruppe.visible = false;
  }

  private spannen(l: Leiter, von: Punkt, x: number, z: number, kopf: boolean): void {
    const weit = Math.hypot(x - von.x, z - von.z);
    const lang = Math.max(0.05, weit - ANSATZ);
    const w = weit > 1e-6 ? Math.atan2(x - von.x, z - von.z) : l.gruppe.rotation.y;
    l.gruppe.position.set(von.x + Math.sin(w) * ANSATZ, HOEHE, von.z + Math.cos(w) * ANSATZ);
    l.gruppe.rotation.y = w;
    const stauch = Math.min(1, lang / TEIL);
    l.teile.forEach((t, i) => {
      t.scale.z = stauch;
      t.position.set(0, i * 0.06, ((lang - TEIL * stauch) * i) / 2);
    });
    l.kopf.visible = kopf;
    l.kopf.position.set(0, 0.12, lang);
  }

  aktualisieren(stand: Spielstand, anteil: number, dt: number, ortVon: (id: number) => Punkt): void {
    const fliegend = stand.geschosse.filter((g) => g.bild === 'leiter' && blickfeld.ding(g));
    for (const g of fliegend) {
      const l = this.leitern.find((x) => x.gruppe.visible && x.geschoss === g.id) ?? this.leitern.find((x) => !x.gruppe.visible) ?? this.neu();
      const zurueck = (g.tempo / 60) * (1 - anteil);
      Object.assign(l, { geschoss: g.id, von: g.von, x: g.x - g.richtungX * zurueck, z: g.z - g.richtungZ * zurueck, alter: 0 });
      l.gruppe.visible = true;
      // Die Spitze selbst ist das Geschoss
      this.spannen(l, ortVon(g.von), l.x, l.z, false);
    }
    for (const l of this.leitern) {
      if (!l.gruppe.visible || fliegend.some((g) => g.id === l.geschoss)) continue;
      const e = stand.einheiten.find((u) => u.id === l.von);
      const zieht = !!e?.verschiebung?.eigen && e.verschiebung.taste === 'q';
      if (!zieht) l.alter += dt;
      const t = Math.min(1, Math.max(0, l.alter - 0.07) / EINFAHREN);
      l.gruppe.visible = t < 1;
      const o = ortVon(l.von);
      this.spannen(l, o, l.x + (o.x - l.x) * t * t, l.z + (o.z - l.z) * t * t, true);
    }
  }
}

// ---------- Einsatzfahne ----------

/** So hoch sitzt der Ursprung des Stabs, wenn die Spitze im Boden steckt. */
const STECKT = 0.56;
const GROSS = 1.4;

interface Fahne { gruppe: THREE.Group; id: number; start: Punkt; alter: number; gesehen: boolean }

/** Die geworfene Fahne: fliegt im Bogen, bleibt stecken, weht und sinkt am Ende weg. */
export class Einsatzfahnen {
  readonly gruppe = new THREE.Group();
  private readonly bild = fahnentuch();
  private readonly stoff = new THREE.MeshLambertMaterial({ map: this.bild, emissiveMap: this.bild, emissive: 0x6a6a6a, side: THREE.DoubleSide });
  private readonly fahnen: Fahne[] = [];
  private zeit = 0;

  constructor() {
    this.neu();
  }

  private neu(): Fahne {
    const gruppe = new THREE.Group();
    for (const n of [new THREE.Mesh(fahnenstab(0), requisitenstoff), new THREE.Mesh(tuch(0).form, this.stoff)]) {
      n.renderOrder = VOR_FIGUREN;
      n.castShadow = true;
      n.frustumCulled = false;
      gruppe.add(n);
    }
    gruppe.visible = false;
    this.gruppe.add(gruppe);
    const f = { gruppe, id: -1, start: { x: 0, z: 0 }, alter: 0, gesehen: false };
    this.fahnen.push(f);
    return f;
  }

  leeren(): void {
    for (const f of this.fahnen) f.gruppe.visible = false;
  }

  beginnen(dt: number): void {
    this.zeit += dt;
    for (const f of this.fahnen) f.gesehen = false;
  }

  /** `flug` ist die Zeit vom Wurf bis zum Einschlag, `alter` und `rest` zählen ab Wurf und bis zum Ende, alles in Sekunden. */
  zeigen(f: Flaeche, werfer: Punkt, flug: number, alter: number, rest: number): void {
    let b = this.fahnen.find((x) => x.gruppe.visible && x.id === f.id);
    if (!b) {
      b = this.fahnen.find((x) => !x.gruppe.visible) ?? this.neu();
      Object.assign(b, { id: f.id, start: { x: werfer.x, z: werfer.z } });
      b.gruppe.visible = true;
    }
    b.gesehen = true;
    const t = Math.min(1, alter / flug);
    const { gruppe } = b;
    gruppe.position.set(b.start.x + (f.x - b.start.x) * t, STECKT * GROSS + (1 - t) * 1.1 + Math.sin(t * Math.PI) * 1.9, b.start.z + (f.z - b.start.z) * t);
    // Im Flug nach vorn gekippt, nach dem Einschlag zittert sie kurz nach
    const seit = alter - flug;
    const kipp = t < 1 ? 1.5 * (1 - t * 0.55) : 0.3 * Math.sin(seit * 30) * Math.exp(-seit * 9);
    const l = Math.hypot(f.x - b.start.x, f.z - b.start.z) || 1;
    gruppe.quaternion.setFromAxisAngle(V((f.z - b.start.z) / l, 0, -(f.x - b.start.x) / l), kipp);
    gruppe.scale.setScalar(GROSS);
    if (rest < 0.25) gruppe.position.y -= (1 - Math.max(0, rest) / 0.25) * 3.2;
  }

  beenden(): void {
    for (const f of this.fahnen) if (!f.gesehen) f.gruppe.visible = false;
    if (this.fahnen.some((f) => f.gruppe.visible)) tuch(0).wehen(this.zeit);
  }
}

// ---------- Bauzaun ----------

const FELD = 1.62;
/** Ein Absperrgitter: zwei rot-weiß gestreifte Balken zwischen Pfosten auf schweren Füßen. */
const absperrgitter = (): THREE.BufferGeometry => {
  const streifen = 9;
  const breit = (FELD + 0.02) / streifen;
  const balken = (y: number, hoch: number) => Array.from({ length: streifen }, (_, i) => {
    const x = -FELD / 2 + i * breit;
    const schraeg = 0.09;
    const form = new THREE.Shape([[0, 0], [breit, 0], [breit + schraeg, hoch], [schraeg, hoch]].map(([a, b]) => new THREE.Vector2(x + a - schraeg / 2, y + b)));
    return gefaerbt(new THREE.ExtrudeGeometry(form, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03), i % 2 ? 0xfdfaf2 : 0xe0302a, 0.92);
  });
  return buendeln([
    ...balken(0.84, 0.27), ...balken(0.36, 0.2),
    ...[-1, 1].flatMap((s) => [rohr(0.045, V(s * (FELD / 2 - 0.02), 0.04, 0), V(s * (FELD / 2 - 0.02), 1.2, 0), 0x8f96a4), quader(0.16, 0.1, 0.56, s * (FELD / 2 - 0.02), 0.05, 0, 0x33303c, 0.03)]),
  ]);
};
const FELDER = 48;
const AN = new THREE.Color(0xffe45a);
const AUS = new THREE.Color(0xb06a10);

/** Alle Bauzäune in zwei Zeichenaufrufen: Gitter und Warnleuchten. */
export class Bauzaeune {
  readonly gruppe = new THREE.Group();
  private readonly gitter = new THREE.InstancedMesh(absperrgitter(), requisitenstoff, FELDER);
  private readonly leuchten = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 12, 9).translate(0, 1.29, 0), new THREE.MeshBasicMaterial(), FELDER);
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private zeit = 0;

  constructor() {
    this.leuchten.setColorAt(0, AN);
    for (const n of [this.gitter, this.leuchten]) {
      n.count = 0;
      n.frustumCulled = false;
      n.renderOrder = VOR_FIGUREN;
      this.gruppe.add(n);
    }
    this.gitter.castShadow = true;
  }

  leeren(): void {
    this.gitter.count = this.leuchten.count = 0;
  }

  aktualisieren(stand: Spielstand, anteil: number, dt: number): void {
    this.zeit += dt;
    let n = 0;
    for (const z of stand.zaeune) {
      if (!blickfeld.ding(z)) continue;
      const felder = Math.round((2 * Math.PI * z.radius) / FELD);
      const alter = (stand.takt + anteil - z.beginn) / 60;
      const rest = (z.bis - stand.takt - anteil) / 60;
      for (let i = 0; i < felder && n < FELDER; i++, n++) {
        const w = ((i + 0.5) / felder) * Math.PI * 2;
        // Läuft einmal im Kreis herum hoch, jedes Feld federt nach
        const rein = Math.min(1, Math.max(0, alter - (i / felder) * 0.16) / 0.13);
        const raus = Math.min(1, Math.max(0, rest - (1 - i / felder) * 0.08) / 0.16);
        const tief = (1 - rein * (1 + 0.22 * Math.sin(rein * Math.PI))) * 1.4 + (1 - raus) * 1.4;
        this.m.compose(V(z.x + Math.sin(w) * z.radius, -tief, z.z + Math.cos(w) * z.radius), this.q.setFromAxisAngle(V(0, 1, 0), w), V(1, 1, 1));
        this.gitter.setMatrixAt(n, this.m);
        // Die Leuchten sitzen auf den Pfosten zwischen zwei Feldern
        const p = (i / felder) * Math.PI * 2;
        this.m.setPosition(z.x + Math.sin(p) * z.radius * 1.01, -tief, z.z + Math.cos(p) * z.radius * 1.01);
        this.leuchten.setMatrixAt(n, this.m);
        this.leuchten.setColorAt(n, Math.floor(this.zeit * 2 + i) % 2 ? AN : AUS);
      }
    }
    if (!n && !this.gitter.count) return;
    this.gitter.count = this.leuchten.count = n;
    this.gitter.instanceMatrix.needsUpdate = this.leuchten.instanceMatrix.needsUpdate = this.leuchten.instanceColor!.needsUpdate = true;
  }
}

// ---------- Geldregen ----------

const JE_FARBE = 56;
interface Schein { ort: THREE.Vector3; tempo: THREE.Vector3; dreh: THREE.Euler; phase: number; alter: number; liegt: number }

/** Scheine fliegen hoch und segeln pendelnd herunter. */
export class Geldregen {
  readonly gruppe = new THREE.Group();
  private readonly stoff = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a2a20 });
  private readonly sorten = SCHEINFARBEN.map((farbe) => {
    const netz = new THREE.InstancedMesh(geldschein(farbe, 0.6, 0.3, 0.05), this.stoff, JE_FARBE);
    netz.count = 0;
    netz.frustumCulled = false;
    netz.renderOrder = VOR_FIGUREN;
    this.gruppe.add(netz);
    return { netz, teile: [] as Schein[] };
  });
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private nr = 0;

  werfen(ort: Punkt, radius: number, anzahl: number): void {
    if (!blickfeld.ort(ort.x, ort.z)) return;
    for (let i = 0; i < anzahl; i++) {
      const { teile } = this.sorten[this.nr % this.sorten.length];
      if (teile.length >= JE_FARBE) teile.shift();
      const w = this.nr++ * 2.4 + Math.random() * 0.6;
      const weit = radius * (0.25 + 0.75 * Math.sqrt((i + 0.5) / anzahl));
      teile.push({
        ort: V(ort.x + Math.sin(w) * 0.35, 1.5, ort.z + Math.cos(w) * 0.35),
        // Der Luftwiderstand bremst sie auf den letzten Metern ab
        tempo: V(Math.sin(w) * weit * 2.6, 5 + Math.random() * 4.5, Math.cos(w) * weit * 2.6),
        dreh: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), phase: Math.random() * 6.28, alter: 0, liegt: 0,
      });
    }
  }

  leeren(): void {
    for (const s of this.sorten) s.teile.length = s.netz.count = 0;
  }

  aktualisieren(dt: number): void {
    for (const { netz, teile } of this.sorten) {
      if (!teile.length && !netz.count) continue;
      for (let i = teile.length - 1; i >= 0; i--) {
        const t = teile[i];
        t.alter += dt;
        if (t.ort.y <= 0.05 && t.tempo.y < 0) {
          t.ort.y = 0.05;
          t.dreh.set(0, t.dreh.y, 0);
          if ((t.liegt += dt) > 0.6) teile.splice(i, 1);
          continue;
        }
        t.tempo.y -= 11 * dt;
        t.tempo.multiplyScalar(Math.exp(-2.7 * dt));
        t.tempo.y = Math.max(t.tempo.y, -1.9);
        t.ort.addScaledVector(t.tempo, dt);
        // Beim Sinken pendeln sie hin und her
        const p = t.alter * 7 + t.phase;
        t.ort.x += Math.cos(p) * dt * 0.8;
        t.dreh.set(Math.sin(p) * 0.8 - 0.15, t.dreh.y + dt * 1.6, Math.cos(p) * 0.6);
      }
      teile.forEach((t, i) => {
        this.s.setScalar(Math.min(1, t.alter / 0.08, (0.6 - t.liegt) / 0.2));
        netz.setMatrixAt(i, this.m.compose(t.ort, this.q.setFromEuler(t.dreh), this.s));
      });
      netz.count = teile.length;
      netz.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---------- Fußvolk ----------

const GROESSE = 0.84;
/** Mehr sind nie gleichzeitig unterwegs. Zur Not springt der ein, der gerade fertig ist. */
const MANN = 3;
const SCHLAGZEIT = 0.24;

interface Mitarbeiter {
  ansicht: FigurAnsicht;
  ort: THREE.Vector3;
  blick: Punkt;
  tut: 'nichts' | 'wartet' | 'rennt' | 'fertig' | 'geht';
  auftrag: number;
  start: Punkt;
  schlaegt: boolean;
  alter: number;
}

/**
 * Chiggis Mitarbeiter. In den Regeln sind sie nur eine Zahl (`passiv.zaehler`) und
 * ein verspäteter Treffer in `stand.spaeter`, hier bekommen sie eine Figur. Gebaut
 * werden sie zu Beginn des Kampfs, damit später nichts ruckelt.
 */
export class Fussvolk {
  readonly gruppe = new THREE.Group();
  private readonly trupps = new Map<number, Mitarbeiter[]>();

  aufbauen(modelle: Modelle, einheiten: readonly Einheit[]): void {
    for (const e of einheiten) {
      if (kampfdaten(e).passive.art !== 'gehilfe') continue;
      this.trupps.set(e.id, Array.from({ length: MANN }, (_, i): Mitarbeiter => {
        const ansicht = new FigurAnsicht(modelle, { id: `fussvolk-${(i % 2) + 1}`, figur: { grundfigur: 'barbar', zubehoer: [], farbton: 0 } });
        ansicht.wurzel.add(fussfleck());
        ansicht.wurzel.visible = false;
        this.gruppe.add(ansicht.wurzel);
        return { ansicht, ort: new THREE.Vector3(), blick: { x: 0, z: 1 }, tut: 'nichts', auftrag: -1, start: { x: 0, z: 0 }, schlaegt: false, alter: 0 };
      }));
    }
  }

  leeren(): void {
    for (const trupp of this.trupps.values()) for (const m of trupp) m.ansicht.entsorgen();
    this.trupps.clear();
  }

  /** Wo der Mitarbeiter mit dieser Nummer wartet: schräg hinter dem Chef. */
  private platz(chef: Punkt, blick: Punkt, nr: number): Punkt {
    const s = nr % 2 ? -1 : 1;
    return { x: chef.x - blick.x * 0.75 + blick.z * s * 1.05, z: chef.z - blick.z * 0.75 - blick.x * s * 1.05 };
  }

  aktualisieren(dt: number, stand: Spielstand, anteil: number, umriss: number, ortVon: (id: number) => Punkt, sichtbar: (id: number) => boolean, funken: Funken): void {
    const wolke = (o: Punkt) => funken.streuen(o.x, 0.5, o.z, 8, { farbe: 0xd8c8a8, leuchten: 0.05, tempo: 1.6, hoch: 1, schwere: 0, groesse: 0.75, dauer: 0.42, streuung: 0.25 });
    for (const [id, trupp] of this.trupps) {
      const chef = stand.einheiten.find((e) => e.id === id)!;
      const [ort, blick, da] = [ortVon(id), { x: chef.blickX, z: chef.blickZ }, sichtbar(id)];
      const setzen = (m: Mitarbeiter, tut: Mitarbeiter['tut']) => Object.assign(m, { tut, alter: 0 });
      const holen = (nr: number): Mitarbeiter => {
        const m = trupp.find((x) => x.tut === 'nichts') ?? trupp.find((x) => x.tut === 'geht') ?? trupp.find((x) => x.tut === 'fertig') ?? trupp[0];
        const p = this.platz(ort, blick, nr);
        m.ort.set(p.x, 0, p.z);
        m.blick = { ...blick };
        m.ansicht.blickSetzen(blick.x, blick.z);
        if (da) wolke(p);
        return m;
      };
      const wartende = () => trupp.filter((m) => m.tut === 'wartet');

      const auftraege = stand.spaeter.filter((s) => s.von === id && s.zeichen === FUSSVOLK);
      for (const s of auftraege) {
        if (trupp.some((m) => m.tut === 'rennt' && m.auftrag === s.id)) continue;
        const m = wartende()[0] ?? holen(0);
        setzen(m, 'rennt');
        Object.assign(m, { auftrag: s.id, start: { x: m.ort.x, z: m.ort.z }, schlaegt: false });
      }
      const soll = lebt(chef) && da && stand.kampf.phase === 'laeuft' ? chef.passiv.zaehler : 0;
      for (let n = wartende().length; n < soll; n++) setzen(holen(n), 'wartet');
      for (const m of wartende().slice(soll)) {
        setzen(m, 'geht');
        if (da) wolke(m.ort);
      }

      for (const m of trupp) {
        const { wurzel } = m.ansicht;
        const [vx, vz] = [m.ort.x, m.ort.z];
        m.alter += dt;
        if (m.tut === 'wartet') {
          const p = this.platz(ort, blick, wartende().indexOf(m));
          const t = 1 - Math.exp(-dt * 10);
          m.ort.x += (p.x - m.ort.x) * t;
          m.ort.z += (p.z - m.ort.z) * t;
          m.blick = blick;
        } else if (m.tut === 'rennt') {
          const s = auftraege.find((x) => x.id === m.auftrag);
          if (s) {
            const ziel = ortVon(s.ziel);
            const l = Math.hypot(ziel.x - m.start.x, ziel.z - m.start.z) || 1;
            const r = { x: (ziel.x - m.start.x) / l, z: (ziel.z - m.start.z) / l };
            const rest = (s.faellig - stand.takt - anteil) / 60;
            // Kurz vor dem Schlag ist er schon da
            const t = Math.min(1, Math.max(0, (stand.takt + anteil - s.beginn) / Math.max(1, s.faellig - s.beginn - 5)));
            m.ort.set(m.start.x + (ziel.x - r.x * 0.95 - m.start.x) * t, 0, m.start.z + (ziel.z - r.z * 0.95 - m.start.z) * t);
            m.blick = r;
            if (!m.schlaegt && rest <= SCHLAGZEIT) {
              m.schlaegt = true;
              m.ansicht.ausholen('krug', Math.max(0.05, rest));
            }
          } else setzen(m, 'fertig');
        } else if (m.tut === 'fertig' && m.alter > 0.42) {
          setzen(m, 'geht');
          wolke(m.ort);
        } else if (m.tut === 'geht' && m.alter > 0.13) setzen(m, 'nichts');
        const zeigen = m.tut !== 'nichts' && (m.tut !== 'wartet' || da);
        wurzel.visible = zeigen;
        if (!zeigen) continue;
        const tempo = dt > 0 ? Math.hypot(m.ort.x - vx, m.ort.z - vz) / dt : 0;
        wurzel.position.copy(m.ort);
        wurzel.scale.setScalar(GROESSE * (m.tut === 'geht' ? Math.max(0.05, 1 - m.alter / 0.13) : m.tut === 'wartet' ? Math.min(1, 0.3 + m.alter / 0.12) : 1));
        m.ansicht.umriss = umriss;
        m.ansicht.aktualisieren(dt, m.blick.x, m.blick.z, { ...RUHE, laeuft: !m.schlaegt && tempo > 0.5, tempo: Math.min(10, tempo), siegt: stand.kampf.phase === 'vorbei' && lebt(chef) });
      }
    }
  }
}
