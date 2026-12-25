import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { faehigkeit, hat } from '../../regeln/kampf';
import type { Einheit, Spielstand } from '../../regeln/typen';
import { TAKT } from '../../regeln/typen';
import { bierglas } from '../aussehen/robin';
import { VOR_FIGUREN, requisit, requisitenstoff } from './requisiten';

/** So lange fallen die Hütchen herunter, so lange gleitet Robins eigenes danach neben das des Gegners. */
export const FALLEN = 0.16;
const GLEITEN = 0.24;
const HEBEN = 0.34;
/** So lange bleibt das Bier unter dem dritten noch stehen. */
const BIER = 0.95;
/**
 * Wer mit wem den Platz tauscht. Platz 0 ist der des Gegners, 1 der hinter ihm, an dem Robin auftaucht, 2 der leere gegenüber.
 * Robins Hütchen fängt auf 2 an und landet auf 1, das des Gegners macht die ganze Runde: Wer genau hinsieht, kann mitkommen.
 */
const TAUSCH = [[0, 2], [2, 1], [1, 0]] as const;
const ANFANG = { gegner: 0, robin: 2, leer: 1 };
const REIHE = ['gegner', 'robin', 'leer'] as const;

interface Spiel {
  huetchen: THREE.Mesh[];
  glas: THREE.Object3D;
  tut: 'nichts' | 'wirbelt' | 'hebt';
  beginn: number;
  dauer: number;
  /** Hier stand Robin, als es losging. */
  start: Punkt;
  plaetze: Punkt[];
  groesse: number[];
  ziel: number;
  alter: number;
  getauscht: number;
}

/** Robins Hütchenspiel. In den Regeln sind es zwei verschwundene Figuren, hier bekommen sie drei Verkehrshütchen. */
export class Huetchenspiel {
  readonly gruppe = new THREE.Group();
  private readonly spiele = new Map<number, Spiel>();

  aufbauen(einheiten: readonly Einheit[]): void {
    for (const e of einheiten) {
      if (!(['q', 'w', 'e', 'r'] as const).some((t) => faehigkeit(e, t, false).bausteine.some((b) => b.art === 'huetchen'))) continue;
      const huetchen = REIHE.map((name) => {
        const n = new THREE.Mesh(requisit('verkehrshut'), requisitenstoff);
        n.name = `Hütchen ${name}`;
        n.castShadow = true;
        return n;
      });
      const glas = bierglas();
      for (const n of [...huetchen, glas]) {
        n.visible = false;
        n.renderOrder = VOR_FIGUREN;
      }
      this.gruppe.add(...huetchen, glas);
      this.spiele.set(e.id, { huetchen, glas, tut: 'nichts', beginn: 0, dauer: 1, start: { x: 0, z: 0 }, plaetze: [], groesse: [1, 1, 1], ziel: -1, alter: 0, getauscht: 0 });
    }
  }

  leeren(): void {
    this.gruppe.clear();
    this.spiele.clear();
  }

  /** `frei` sagt, ob an einer Stelle Platz ist, damit das dritte Hütchen nicht in einer Mauer steht. */
  aktualisieren(dt: number, stand: Spielstand, anteil: number, sichtbar: (id: number) => boolean, frei: (p: Punkt) => boolean, tauscht: (ort: Punkt) => void): void {
    for (const [id, s] of this.spiele) {
      const e = stand.einheiten.find((u) => u.id === id)!;
      const v = e.verschiebung;
      const laeuft = !!v && hat(e, 'huetchen');
      if (laeuft && (s.tut !== 'wirbelt' || s.beginn !== v.beginn)) {
        const g = stand.einheiten.find((u) => u !== e && u.zustaende.some((z) => z.art === 'huetchen' && z.von === id));
        if (!g) continue;
        const [x, z] = [v.nach.x - g.x, v.nach.z - g.z];
        const gegenueber = [180, 125, -125].map((grad) => {
          const [c, n] = [Math.cos((grad * Math.PI) / 180), Math.sin((grad * Math.PI) / 180)];
          return { x: g.x + x * c - z * n, z: g.z + x * n + z * c };
        });
        Object.assign(s, {
          tut: 'wirbelt', beginn: v.beginn, dauer: (v.ende - v.beginn) * TAKT, start: { ...v.von }, ziel: g.id, alter: 0, getauscht: 0,
          plaetze: [{ x: g.x, z: g.z }, { ...v.nach }, gegenueber.find(frei) ?? gegenueber[0]], groesse: [g.groesse, e.groesse, 1].map((n) => Math.max(1, n)),
        });
      } else if (!laeuft && s.tut === 'wirbelt') Object.assign(s, { tut: 'hebt', alter: 0 });
      if (s.tut === 'nichts') continue;
      if (s.tut === 'hebt') s.alter += dt;
      if (s.tut === 'hebt' && s.alter > BIER) {
        s.tut = 'nichts';
        for (const n of [...s.huetchen, s.glas]) n.visible = false;
        continue;
      }
      const zeigen = sichtbar(id) || sichtbar(s.ziel);
      const t = s.tut === 'wirbelt' ? (stand.takt + anteil - s.beginn) * TAKT : s.dauer;
      const wirbeln = Math.max(0.01, s.dauer - FALLEN - GLEITEN - 0.08);
      const w = THREE.MathUtils.clamp((t - FALLEN - GLEITEN) / wirbeln, 0, 1) * TAUSCH.length;
      const nr = Math.min(TAUSCH.length - 1, Math.floor(w));
      if (s.tut === 'wirbelt' && w > 0 && nr + 1 > s.getauscht) {
        s.getauscht = nr + 1;
        if (zeigen) tauscht(s.plaetze[0]);
      }
      REIHE.forEach((name, i) => {
        const n = s.huetchen[i];
        // Auf welchem Platz steht es vor dem laufenden Tausch?
        let platz = ANFANG[name];
        for (const [a, b] of TAUSCH.slice(0, nr)) platz = platz === a ? b : platz === b ? a : platz;
        const paar = TAUSCH[nr];
        const dabei = platz === paar[0] || platz === paar[1];
        const um = THREE.MathUtils.smoothstep(w - nr, 0.04, 0.96);
        const [von, nach] = [s.plaetze[platz], s.plaetze[dabei ? (platz === paar[0] ? paar[1] : paar[0]) : platz]];
        let [x, z] = [von.x + (nach.x - von.x) * um, von.z + (nach.z - von.z) * um];
        // Im Bogen aneinander vorbei, einer vorn herum, einer hinten herum
        const bogen = dabei ? Math.sin(um * Math.PI) * 0.85 : 0;
        const lang = Math.hypot(nach.x - von.x, nach.z - von.z) || 1;
        x -= ((nach.z - von.z) / lang) * bogen;
        z += ((nach.x - von.x) / lang) * bogen;
        if (name === 'robin' && t < FALLEN + GLEITEN) {
          const g = THREE.MathUtils.smoothstep(t, FALLEN, FALLEN + GLEITEN);
          [x, z] = [s.start.x + (s.plaetze[ANFANG.robin].x - s.start.x) * g, s.start.z + (s.plaetze[ANFANG.robin].z - s.start.z) * g];
        }
        const gross = s.groesse[i];
        const faellt = Math.min(1, t / FALLEN);
        const hebt = s.tut === 'hebt' ? Math.min(1, s.alter / HEBEN) : 0;
        // Beim Aufschlag staucht es sich kurz
        const stauch = t > FALLEN && t < FALLEN + 0.16 ? Math.sin(((t - FALLEN) / 0.16) * Math.PI) * 0.16 : 0;
        n.visible = zeigen && hebt < 1;
        n.position.set(x, (1 - faellt * faellt) * 4.2 + (1 - (1 - hebt) ** 2) * 4.6, z);
        n.scale.set(gross * (1 + stauch * 0.6), gross * (1 - stauch), gross * (1 + stauch * 0.6)).multiplyScalar(1 - 0.75 * hebt * hebt);
        const schief = dabei && s.tut === 'wirbelt' ? Math.sin(um * Math.PI) * 0.2 : 0;
        n.rotation.set(((nach.z - von.z) / lang) * schief + hebt * 0.5, (w + i) * 2.1, (-(nach.x - von.x) / lang) * schief + hebt * (i - 1) * 0.7);
      });
      // Unter dem dritten steht das Bier. Es kommt erst zum Vorschein und ist dann ausgetrunken
      const leer = s.plaetze[2];
      s.glas.visible = zeigen && s.tut === 'hebt';
      s.glas.position.set(leer.x, 0.02, leer.z);
      s.glas.scale.setScalar(2.1 * THREE.MathUtils.clamp((BIER - s.alter) / 0.18, 0.01, 1));
      s.glas.rotation.y = s.alter * 1.4;
    }
  }

  /** Dort steht das Bier unter dem dritten Hütchen. */
  bierplatz(id: number): Punkt | null {
    return this.spiele.get(id)?.plaetze[2] ?? null;
  }
}
