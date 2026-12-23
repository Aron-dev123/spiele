import * as THREE from 'three';
import type { Taste } from '../../daten/faehigkeiten';
import type { Punkt } from '../../regeln/geometrie';
import { championNach } from '../../daten/champions';
import { BELEBUNG, belebbar, flaechenDaten } from '../../regeln/kampf';
import type { Flaeche, Spielstand } from '../../regeln/typen';
import { TEAMFARBEN } from './farben';
import { Flaechenbilder, Wellenbilder } from './flaechen';
import { Funken } from './funken';
import { Geschossbilder } from './geschosse';
import { Leitkegel, Muenzregen, Schriftkreis } from './requisiten';

const sternform = new THREE.OctahedronGeometry(0.24);
const FALLZEIT = 0.42;
/** Alle Flächenbilder, die `welle` zeichnen kann. */
export const FLAECHENBILDER = ['hieb', 'wirbel', 'glut', 'sterne', 'erde', 'fels', 'stau', 'spanisch'];
/** Rot, Weiß, Blau: Jede Welle hat ihre eigene Farbe. */
const FAHNE = [0xff4a40, 0xffffff, 0x6a9cff];

/** Sammelt alle Kampfeffekte und übersetzt die Bildnamen aus den Championdaten. */
export class Kampfeffekte {
  readonly gruppe = new THREE.Group();
  readonly funken = new Funken();
  readonly geschosse = new Geschossbilder(this.funken);
  readonly wellen = new Wellenbilder();
  readonly muenzen = new Muenzregen();
  private readonly kegel = new Leitkegel();
  private readonly schrift = new Schriftkreis();
  private readonly flaechen = new Flaechenbilder();
  private readonly sterne: { netz: THREE.Mesh; rest: number; warten: number }[] = [];
  private readonly sternstoff = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
  private readonly gestartet = new Set<string>();
  private zeit = 0;

  constructor() {
    this.gruppe.add(this.funken.netz, this.geschosse.gruppe, this.wellen.gruppe, this.flaechen.gruppe, this.muenzen.netz, this.kegel.netz, this.schrift.gruppe);
    for (let i = 0; i < 26; i++) {
      const netz = new THREE.Mesh(sternform, this.sternstoff);
      netz.visible = false;
      this.gruppe.add(netz);
      this.sterne.push({ netz, rest: 0, warten: 0 });
    }
  }

  leeren(): void {
    this.geschosse.leeren();
    this.flaechen.beginnen();
    this.flaechen.beenden();
    this.kegel.beginnen();
    this.kegel.beenden();
    this.schrift.beginnen();
    this.schrift.beenden();
    this.muenzen.leeren();
    this.gestartet.clear();
    for (const s of this.sterne) s.netz.visible = false;
  }

  /** Lässt Sterne so fallen, dass sie mit der nächsten Welle aufschlagen. */
  private sterneFallen(f: Flaeche, radius: number, takt: number): void {
    const bis = (f.naechsteWelle - takt) / 60;
    const kennung = `${f.id}-${f.naechsteWelle}`;
    if (bis > FALLZEIT || this.gestartet.has(kennung)) return;
    this.gestartet.add(kennung);
    let anzahl = 6;
    for (const s of this.sterne) {
      if (s.netz.visible || !anzahl) continue;
      anzahl--;
      const w = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * radius * 0.9;
      s.rest = bis + Math.random() * 0.06;
      s.netz.position.set(f.x + Math.cos(w) * r, 12, f.z + Math.sin(w) * r);
      s.netz.visible = true;
    }
  }

  /** `meinTeam` bestimmt die Farbe der Flächen. */
  aktualisieren(stand: Spielstand, meinTeam: number, anteil: number, dt: number, ortVon: (id: number) => Punkt): void {
    this.zeit += dt;
    this.flaechen.beginnen();
    this.kegel.beginnen();
    this.schrift.beginnen();
    for (const f of stand.flaechen) {
      const d = flaechenDaten(stand, f);
      const feind = f.team !== meinTeam;
      const farbe = feind ? TEAMFARBEN.feind : TEAMFARBEN.partner;
      const ort = d.mitgehend ? ortVon(f.von) : f;
      const dauer = Math.max(1, f.naechsteWelle - f.beginn);
      // Nur die erste Welle füllt den Kreis, danach bleibt er als Warnung stehen
      const erste = f.wellen === (d.wellen ?? 1);
      const fuellung = erste ? THREE.MathUtils.clamp((stand.takt + anteil - f.beginn) / dauer, 0, 1) : 0;
      this.flaechen.zeigen(`f${f.id}`, d, ort, { x: f.richtungX, z: f.richtungZ }, d.mitgehend || d.bild === 'stau' ? 0 : fuellung, farbe, feind, this.zeit, d.bild === 'stau' ? 0.5 : d.mitgehend ? 0.75 : 1);
      if (d.bild === 'sterne') this.sterneFallen(f, d.form.radius, stand.takt);
      const alter = (stand.takt + anteil - f.beginn) / 60;
      const rest = (f.naechsteWelle - stand.takt - anteil) / 60 + (f.wellen - 1) * (d.abstand ?? 1);
      if (d.bild === 'stau') {
        // Die Kegel stehen versetzt links und rechts der Spur
        const seite = f.id % 2 ? 0.85 : -0.85;
        this.kegel.stellen(f.x - f.richtungZ * seite, f.z + f.richtungX * seite, f.id * 1.7, alter, rest);
        if (Math.random() < dt * 7) {
          this.funken.streuen(f.x, 0.35, f.z, 1, { farbe: 0x8d8790, leuchten: 0, tempo: 0.35, hoch: 0.7, schwere: -0.2, groesse: 1.25, dauer: 1.1, streuung: d.form.radius * 0.7 });
        }
      }
      if (d.bild === 'spanisch') {
        const text = championNach(stand.einheiten.find((e) => e.id === f.von)!.champion).kampf.faehigkeiten[f.taste].name;
        this.schrift.zeigen(f.id, text, f.x, f.z, d.form.radius, Math.min(1, alter / 0.35, Math.max(0, rest + 0.1) / 0.2), -this.zeit * 0.7);
      }
      if (d.bild === 'glut' && Math.random() < dt * 30) this.funken.streuen(f.x, 0.1, f.z, 2, { farbe: 0xff8030, tempo: 0.3, hoch: 2.4, schwere: -1, groesse: 0.3, dauer: 0.5, streuung: d.form.radius * 0.9 });
    }
    for (const e of stand.einheiten) {
      // Kreis zum Wiederbeleben. Wer schon einmal aufgestanden ist, bekommt keinen mehr
      if (!belebbar(e) || stand.kampf.phase !== 'laeuft') continue;
      const mein = e.team === meinTeam;
      this.flaechen.zeigen(`b${e.id}`, { form: { art: 'kreis', radius: BELEBUNG.radius } }, e, { x: 0, z: 1 },
        Math.min(1, e.belebung / (60 * BELEBUNG.dauer)), mein ? 0x8affa0 : 0xc88a9a, false, this.zeit, mein ? 1 : 0.6);
    }
    this.flaechen.beenden();
    this.kegel.beenden();
    this.schrift.beenden();
    this.muenzen.aktualisieren(dt, ortVon);
    for (const s of this.sterne) {
      if (!s.netz.visible) continue;
      s.rest -= dt;
      s.netz.position.y = Math.max(0, s.rest / FALLZEIT) * 11;
      s.netz.rotation.x += dt * 9;
      this.funken.streuen(s.netz.position.x, s.netz.position.y, s.netz.position.z, 1, { farbe: 0xffc860, tempo: 0.3, groesse: 0.5, dauer: 0.25, schwere: 0 });
      if (s.rest <= 0) {
        s.netz.visible = false;
        this.funken.streuen(s.netz.position.x, 0.15, s.netz.position.z, 9, { farbe: 0xffd070, tempo: 4, hoch: 2, groesse: 0.36, dauer: 0.4 });
      }
    }
    this.geschosse.aktualisieren(stand.geschosse, anteil, dt, ortVon);
    this.wellen.aktualisieren(dt);
    this.funken.aktualisieren(dt);
  }

  /** Einschlag einer Fläche. Liefert, wie stark die Kamera wackeln soll. */
  welle(stand: Spielstand, w: { einheit: number; taste: Taste; nr: number; x: number; z: number; richtungX: number; richtungZ: number }, uebrig = 0): number {
    const d = flaechenDaten(stand, { von: w.einheit, taste: w.taste, nr: w.nr });
    const r = d.form.radius;
    switch (d.bild) {
      case 'hieb':
        this.wellen.zeigen(w, r, 0xffc890, 0.26, { hoehe: 1, hiebGrad: d.form.art === 'kegel' ? d.form.grad : 360, richtung: { x: w.richtungX, z: w.richtungZ } });
        return 0;
      case 'wirbel':
        this.wellen.zeigen(w, r, 0xffb070, 0.34, { hoehe: 0.9, hiebGrad: 330 });
        this.funken.streuen(w.x, 0.1, w.z, 6, { farbe: 0xb8a888, leuchten: 0, tempo: 4, groesse: 0.5, dauer: 0.4, streuung: r * 0.7 });
        return 0.05;
      case 'glut':
        this.wellen.zeigen(w, r, 0xff7a24, 0.5);
        this.funken.streuen(w.x, 0.1, w.z, 46, { farbe: 0xff6a18, tempo: 1.6, hoch: 7, schwere: 9, groesse: 0.62, dauer: 0.7, streuung: r * 0.85 });
        return 0.08;
      case 'sterne':
        this.wellen.zeigen(w, r, 0xffc860, 0.5);
        return 0.16;
      case 'erde':
      case 'fels': {
        const gross = d.bild === 'fels';
        this.wellen.zeigen(w, r, gross ? 0xffc890 : 0xe8c090, gross ? 0.6 : 0.45);
        this.funken.streuen(w.x, 0.1, w.z, gross ? 46 : 26, { farbe: 0x8a7a66, leuchten: 0, tempo: gross ? 7 : 5, hoch: gross ? 5 : 3, schwere: 14, groesse: 0.34, dauer: 0.7, streuung: r * 0.6 });
        this.funken.streuen(w.x, 0.1, w.z, gross ? 26 : 14, { farbe: 0xb8a888, leuchten: 0.1, tempo: 5, schwere: 0, groesse: 1.1, dauer: 0.6, streuung: r * 0.6 });
        return gross ? 0.4 : 0.14;
      }
      case 'stau':
        return 0;
      case 'spanisch': {
        const farbe = FAHNE[uebrig % 3];
        if (uebrig) {
          this.wellen.zeigen(w, r, farbe, 0.5);
          this.funken.streuen(w.x, 0.15, w.z, 14, { farbe, tempo: 0.6, hoch: 3.4, schwere: 2, groesse: 0.3, dauer: 0.7, streuung: r * 0.85 });
          return 0.05;
        }
        // Letzte Welle: Lichtblitz in allen drei Farben
        FAHNE.forEach((f, i) => this.wellen.zeigen(w, r * (1.12 - i * 0.22), f, 0.55 + i * 0.12));
        for (const f of FAHNE) this.funken.streuen(w.x, 0.3, w.z, 24, { farbe: f, tempo: 5.5, hoch: 5, schwere: 9, groesse: 0.42, dauer: 0.8, streuung: r * 0.6 });
        return 0.36;
      }
      default:
        throw new Error(`Flächenbild „${d.bild}“ gibt es nicht.`);
    }
  }
}
