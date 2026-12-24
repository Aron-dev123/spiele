import * as THREE from 'three';
import { championNach } from '../../daten/champions';
import type { Punkt } from '../../regeln/geometrie';
import { JUGEND, kampfdaten, lebt } from '../../regeln/kampf';
import type { Einheit, Spielstand } from '../../regeln/typen';
import { RUHE } from '../aussehen';
import { fussfleck } from '../effekte';
import { FigurAnsicht } from '../figur';
import type { Modelle } from '../modelle';
import type { Funken } from './funken';

const GROESSE = 0.76;
/** So stehen sie um den Gegner herum, gemessen vom Platz, an dem Joel landet. */
const PLAETZE = [1.45, -1.35, 3.05];
/** Alle so viele Sekunden sagt einer etwas. */
const REDEPAUSE = 0.42;

interface Kind { ansicht: FigurAnsicht; ort: THREE.Vector3; blick: Punkt; start: Punkt; weg: Punkt }
interface Trupp {
  kinder: Kind[];
  tut: 'nichts' | 'rennt' | 'quatscht' | 'geht';
  auftrag: number;
  ziel: number;
  /** Von hier kamen sie, vom Gegner aus gesehen. */
  winkel: number;
  alter: number;
  bleibt: number;
  bisWort: number;
  worte: number;
}

/**
 * Joels Jugendgruppe. In den Regeln ist sie nur ein Eintrag in `stand.spaeter` und die
 * Bremse danach, hier bekommt sie drei Figuren. Gebaut werden sie zu Beginn des Kampfs.
 */
export class Jugendgruppe {
  readonly gruppe = new THREE.Group();
  private readonly trupps = new Map<number, Trupp>();

  aufbauen(modelle: Modelle, einheiten: readonly Einheit[]): void {
    for (const e of einheiten) {
      const b = Object.values(kampfdaten(e).faehigkeiten).flatMap((f) => f.bausteine).find((x) => x.art === 'gruppe');
      if (b?.art !== 'gruppe') continue;
      const kinder = PLAETZE.map((_, i): Kind => {
        const ansicht = new FigurAnsicht(modelle, { id: `jugend-${i + 1}`, figur: { grundfigur: 'barbar', zubehoer: [], farbton: 0 } });
        ansicht.wurzel.add(fussfleck());
        ansicht.wurzel.visible = false;
        ansicht.wurzel.name = `Jugend ${i + 1}`;
        this.gruppe.add(ansicht.wurzel);
        return { ansicht, ort: new THREE.Vector3(), blick: { x: 0, z: 1 }, start: { x: 0, z: 0 }, weg: { x: 0, z: 0 } };
      });
      this.trupps.set(e.id, { kinder, tut: 'nichts', auftrag: -1, ziel: -1, winkel: 0, alter: 0, bleibt: b.dauer, bisWort: 0, worte: Math.floor(Math.random() * 9) });
    }
  }

  leeren(): void {
    for (const t of this.trupps.values()) for (const k of t.kinder) k.ansicht.entsorgen();
    this.trupps.clear();
  }

  aktualisieren(
    dt: number, stand: Spielstand, anteil: number, umriss: number, ortVon: (id: number) => Punkt, sichtbar: (id: number) => boolean, funken: Funken,
    sagen: (ort: Punkt, text: string) => void,
  ): void {
    const wolke = (o: Punkt) => funken.streuen(o.x, 0.5, o.z, 7, { farbe: 0xd8c8a8, leuchten: 0.05, tempo: 1.6, hoch: 1, schwere: 0, groesse: 0.7, dauer: 0.4, streuung: 0.25 });
    for (const [id, t] of this.trupps) {
      const chef = stand.einheiten.find((e) => e.id === id)!;
      const wechseln = (tut: Trupp['tut']) => Object.assign(t, { tut, alter: 0 });
      const s = stand.spaeter.find((x) => x.von === id && x.zeichen === JUGEND);
      if (s && s.id !== t.auftrag) {
        // Sie kommen hinter Joel hervor
        const o = ortVon(id);
        wechseln('rennt');
        const z = ortVon(s.ziel);
        Object.assign(t, { auftrag: s.id, ziel: s.ziel, winkel: Math.atan2(o.x - z.x, o.z - z.z), bisWort: 0.1 });
        t.kinder.forEach((k, i) => {
          const seite = [0.95, -0.95, 0][i];
          k.start = { x: o.x + chef.blickZ * seite - chef.blickX * (i === 2 ? 1 : 0.3), z: o.z - chef.blickX * seite - chef.blickZ * (i === 2 ? 1 : 0.3) };
          k.ort.set(k.start.x, 0, k.start.z);
          k.ansicht.blickSetzen(chef.blickX, chef.blickZ);
          if (sichtbar(id)) wolke(k.start);
        });
      }
      if (t.tut === 'nichts') continue;
      t.alter += dt;
      const wen = stand.einheiten.find((e) => e.id === t.ziel);
      const mitte = ortVon(t.ziel);
      const da = !!wen && lebt(wen);
      if (t.tut === 'rennt' && !s) wechseln(da ? 'quatscht' : 'geht');
      if (t.tut === 'quatscht' && (t.alter > t.bleibt || !da || stand.kampf.phase !== 'laeuft')) wechseln('geht');
      const zeigen = t.tut === 'rennt' ? sichtbar(id) || sichtbar(t.ziel) : sichtbar(t.ziel);
      if (t.tut === 'geht' && t.alter === 0) for (const k of t.kinder) k.weg = { x: k.ort.x - mitte.x, z: k.ort.z - mitte.z };

      let redner = -1;
      if (t.tut === 'quatscht' && (t.bisWort -= dt) <= 0) {
        const texte = championNach(chef.champion).gruppentexte ?? [];
        redner = t.worte++ % t.kinder.length;
        t.bisWort = REDEPAUSE;
        if (zeigen && texte.length) sagen(t.kinder[redner].ort, texte[(t.worte * 3) % texte.length]);
      }
      t.kinder.forEach((k, i) => {
        const { wurzel } = k.ansicht;
        const [vx, vz] = [k.ort.x, k.ort.z];
        const w = t.winkel + PLAETZE[i];
        const platz = { x: mitte.x + Math.sin(w) * 1.15, z: mitte.z + Math.cos(w) * 1.15 };
        if (t.tut === 'rennt' && s) {
          const um = Math.min(1, Math.max(0, (stand.takt + anteil - s.beginn) / Math.max(1, s.faellig - s.beginn)));
          // Im Bogen, damit keiner durch den Gegner hindurchrennt
          const bogen = Math.sin(um * Math.PI) * [0.5, -0.5, 1.2][i];
          k.ort.set(k.start.x + (platz.x - k.start.x) * um + Math.cos(t.winkel) * bogen, 0, k.start.z + (platz.z - k.start.z) * um - Math.sin(t.winkel) * bogen);
        } else if (t.tut === 'quatscht') {
          const nach = 1 - Math.exp(-dt * 9);
          k.ort.x += (platz.x - k.ort.x) * nach;
          k.ort.z += (platz.z - k.ort.z) * nach;
        } else {
          const l = Math.hypot(k.weg.x, k.weg.z) || 1;
          k.ort.x += (k.weg.x / l) * dt * 5.5;
          k.ort.z += (k.weg.z / l) * dt * 5.5;
        }
        const [dx, dz] = t.tut === 'geht' ? [k.weg.x, k.weg.z] : [mitte.x - k.ort.x, mitte.z - k.ort.z];
        const l = Math.hypot(dx, dz) || 1;
        k.blick = { x: dx / l, z: dz / l };
        if (redner === i) k.ansicht.ausholen((['rede', 'packen', 'arme'] as const)[(t.worte + i) % 3], 0.24);
        wurzel.visible = zeigen;
        if (!zeigen) return;
        const tempo = dt > 0 ? Math.hypot(k.ort.x - vx, k.ort.z - vz) / dt : 0;
        wurzel.position.copy(k.ort);
        wurzel.scale.setScalar(GROESSE * (t.tut === 'geht' ? Math.max(0.05, 1 - Math.max(0, t.alter - 0.3) / 0.15) : Math.min(1, t.tut === 'rennt' ? 0.4 + t.alter / 0.12 : 1)));
        k.ansicht.umriss = umriss;
        k.ansicht.aktualisieren(dt, k.blick.x, k.blick.z, { ...RUHE, laeuft: tempo > 0.8 && t.tut !== 'quatscht', tempo: Math.min(9, tempo) });
      });
      if (t.tut === 'geht' && t.alter > 0.45) {
        for (const k of t.kinder) {
          if (zeigen) wolke(k.ort);
          k.ansicht.wurzel.visible = false;
        }
        wechseln('nichts');
      }
    }
  }
}
