import * as THREE from 'three';
import type { Punkt } from '../../regeln/geometrie';
import { BELEBUNG, abschlussdaten, belebbar, faehigkeit, flaechenDaten, hat, kampfdaten, pulsdaten, rundendaten } from '../../regeln/kampf';
import type { Flaeche, Herkunft, Spielstand } from '../../regeln/typen';
import { Aufsteller } from './aufsteller';
import { Bauzaeune, Drehleiter, Einsatzfahnen, Geldregen } from './baustelle';
import { Kontenblatt, Pfuetzen } from './buero';
import { TEAMFARBEN } from './farben';
import { Flaechenbilder, Wellenbilder } from './flaechen';
import { Funken } from './funken';
import { Geschossbilder } from './geschosse';
import { Huschlicht } from './husch';
import { Kueche } from './kueche';
import { Leitkegel, Muenzregen, Schriftkreis } from './requisiten';
import { Kleiderregen, ZAEHLFARBEN, Zaehlwerk } from './reise';
import { NEON, Papierfetzen, Tanzboden } from './tanzflaeche';
import { Matchball } from './tennis';
import { Stuhlkreis, ZETTEL } from './workshop';
import { blickfeld } from './blickfeld';

const sternform = new THREE.OctahedronGeometry(0.24);
const FALLZEIT = 0.42;
/** Alle Flächenbilder, die `welle` zeichnen kann. */
export const FLAECHENBILDER = ['hantel', 'kuechenqualm', 'palmsprung', 'stuhlkreis', 'hieb', 'wirbel', 'glut', 'sterne', 'erde', 'fels', 'stau', 'spanisch', 'tanzflaeche', 'stroboskop', 'bauchlandung', 'maehen', 'rakete', 'rauswurf', 'knoedel', 'postpaket', 'feuerwerk', 'karussell', 'laubwind', 'halteverbot', 'drop', 'luftstoss', 'nass', 'putzen', 'anruf', 'spiegelglatze', 'zielband', 'blitzlicht', 'schweisspfuetze', 'bilanz', 'flachwitz', 'matchball', 'klamotten', 'baum', 'geldregen', 'fahnenspitze', 'fahne', 'bauzaun', 'ringstoss', 'abgang', 'platscher', 'schnarchen', 'tiefschlaf', 'aufwachen'];
/** Freundliche Farbe für Flächen, in die man hineinlaufen will. */
const GUTE_FLAECHE: Record<string, number> = { knoedel: 0x8affa0, drop: 0xff6ae0, postpaket: 0x7ac8ff };
/** Rot, Weiß, Blau: Jede Welle hat ihre eigene Farbe. */
const FAHNE = [0xff4a40, 0xffffff, 0x6a9cff];
/** Daunen aus Kevs Kissen. */
export const DAUNEN = [0xffffff, 0xfff8ea, 0xe8f0ff];

const PALMBLATT = [0x5aa03c, 0x74b848, 0x4c9040, 0x8ac84a];

/** Sammelt alle Kampfeffekte und übersetzt die Bildnamen aus den Championdaten. */
export class Kampfeffekte {
  readonly gruppe = new THREE.Group();
  readonly funken = new Funken();
  readonly geschosse = new Geschossbilder(this.funken);
  readonly wellen = new Wellenbilder();
  readonly muenzen = new Muenzregen();
  readonly herzen = new Muenzregen('herzchen', true);
  readonly belege = new Muenzregen('beleg', true);
  readonly daumen = new Muenzregen('daumen', true);
  readonly tropfen = new Muenzregen('schweisstropfen', false, 0.36);
  readonly kontenblatt = new Kontenblatt();
  readonly papier = new Papierfetzen();
  readonly huschlicht = new Huschlicht();
  readonly aufsteller = new Aufsteller();
  readonly matchball = new Matchball();
  readonly asse = new Muenzregen('asskarte', true, 0.9);
  readonly marken = new Muenzregen('stempelmarke', true);
  readonly kleider = new Kleiderregen();
  readonly zaehlwerk = new Zaehlwerk();
  readonly geldregen = new Geldregen();
  private readonly drehleiter = new Drehleiter();
  private readonly fahnen = new Einsatzfahnen();
  private readonly bauzaeune = new Bauzaeune();
  private readonly stuhlkreis = new Stuhlkreis();
  private readonly kueche = new Kueche();
  private readonly pfuetzen = new Pfuetzen();
  private readonly tanzboden = new Tanzboden();
  private readonly kegel = new Leitkegel();
  private readonly schrift = new Schriftkreis();
  private readonly flaechen = new Flaechenbilder();
  private readonly sterne: { netz: THREE.Mesh; rest: number; warten: number }[] = [];
  private readonly sternstoff = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
  private readonly gestartet = new Set<string>();
  private zeit = 0;

  constructor() {
    this.gruppe.add(this.kueche.gruppe, this.geldregen.gruppe, this.drehleiter.gruppe, this.fahnen.gruppe, this.bauzaeune.gruppe, this.kleider.gruppe, this.zaehlwerk.gruppe, this.marken.netz, this.stuhlkreis.gruppe, this.asse.netz, this.funken.netz, this.geschosse.gruppe, this.wellen.gruppe, this.flaechen.gruppe, this.muenzen.netz, this.herzen.netz, this.belege.netz, this.daumen.netz, this.tropfen.netz, this.pfuetzen.gruppe, this.kontenblatt.gruppe, this.kegel.netz, this.schrift.gruppe, this.papier.netz, this.tanzboden.gruppe, this.huschlicht.gruppe, this.aufsteller.gruppe, this.matchball.gruppe);
    for (let i = 0; i < 26; i++) {
      const netz = new THREE.Mesh(sternform, this.sternstoff);
      netz.visible = false;
      this.gruppe.add(netz);
      this.sterne.push({ netz, rest: 0, warten: 0 });
    }
  }

  leeren(): void {
    this.funken.leeren();
    this.wellen.leeren();
    this.geschosse.leeren();
    this.flaechen.beginnen();
    this.flaechen.beenden();
    this.kegel.beginnen();
    this.kegel.beenden();
    this.schrift.beginnen();
    this.schrift.beenden();
    this.tanzboden.beginnen();
    this.tanzboden.beenden();
    this.papier.leeren();
    this.muenzen.leeren();
    this.herzen.leeren();
    this.belege.leeren();
    this.daumen.leeren();
    this.tropfen.leeren();
    this.asse.leeren();
    this.marken.leeren();
    this.kleider.leeren();
    this.geldregen.leeren();
    this.drehleiter.leeren();
    this.fahnen.leeren();
    this.bauzaeune.leeren();
    this.zaehlwerk.leeren();
    this.stuhlkreis.beginnen();
    this.stuhlkreis.beenden();
    this.kueche.leeren();
    this.pfuetzen.beginnen();
    this.pfuetzen.beenden();
    this.kontenblatt.leeren();
    this.kontenblatt.beginnen();
    this.kontenblatt.beenden();
    this.huschlicht.leeren();
    this.aufsteller.leeren();
    this.matchball.leeren();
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
    this.tanzboden.beginnen();
    this.pfuetzen.beginnen();
    this.stuhlkreis.beginnen();
    this.kontenblatt.beginnen();
    this.kontenblatt.fertigeZeigen(dt);
    this.fahnen.beginnen(dt);
    for (const f of stand.flaechen) {
      const d = flaechenDaten(stand, f);
      // Gaststars gehören zu keinem Team, bei ihnen zählt nur, ob die Fläche nützt
      const feind = f.gast ? !GUTE_FLAECHE[d.bild] : f.team !== meinTeam;
      // Der Schutz um die Fahne tut niemandem weh, also ohne Warnstreifen
      const gefahr = feind && d.bild !== 'fahne';
      const farbe = GUTE_FLAECHE[d.bild] ?? (feind ? TEAMFARBEN.feind : TEAMFARBEN.partner);
      const ort = d.mitgehend ? ortVon(f.von) : f;
      if (!blickfeld.flaeche(f, ort)) continue;
      const dauer = Math.max(1, f.naechsteWelle - f.beginn);
      // Nur die erste Welle füllt den Kreis, danach bleibt er als Warnung stehen
      const erste = f.wellen === (d.wellen ?? 1);
      // Beim Zählen füllt er sich in einem Zug bis zur Drei
      const bisDrei = d.bild === 'baum' ? dauer + (f.wellen - 1) * (d.abstand ?? 0) * 60 : 0;
      const fuellung = erste || bisDrei ? THREE.MathUtils.clamp((stand.takt + anteil - f.beginn) / (bisDrei || dauer), 0, 1) : 0;
      this.flaechen.zeigen(`f${f.id}`, d, ort, { x: f.richtungX, z: f.richtungZ }, d.mitgehend || d.bild === 'fahne' || d.bild === 'stau' || d.bild === 'tanzflaeche' ? 0 : fuellung, farbe, gefahr, this.zeit, d.bild === 'stau' || d.bild === 'fahne' ? 0.5 : d.bild === 'tanzflaeche' || d.bild === 'schweisspfuetze' ? 0.6 : d.mitgehend ? 0.75 : 1);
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
      if (d.bild === 'schweisspfuetze') {
        const nass = alter - (d.verzoegerung ?? 0) + 0.04;
        this.pfuetzen.zeigen(f.id, f, d.form.radius * 1.04, nass, rest);
        if (nass > 0 && Math.random() < dt * 9) this.funken.streuen(f.x, 0.08, f.z, 1, { farbe: 0xc8f0ff, leuchten: 0.3, tempo: 0.4, hoch: 1.7, schwere: 7, groesse: 0.17, dauer: 0.5, streuung: d.form.radius * 0.7 });
      }
      if (d.bild === 'fahne') this.fahnen.zeigen(f, ortVon(f.von), d.verzoegerung ?? 0.3, alter, rest);
      if (d.bild === 'stuhlkreis') this.stuhlkreis.zeigen(f.id, f, d.form.radius, alter, rest);
      if (d.bild === 'tanzflaeche') this.tanzboden.zeigen(f.id, f, d.form.radius, alter, rest);
      if (d.bild === 'spanisch') {
        const text = faehigkeit(stand.einheiten.find((e) => e.id === f.von)!, f.taste, f.verwandelt).name;
        this.schrift.zeigen(f.id, text, f.x, f.z, d.form.radius, Math.min(1, alter / 0.35, Math.max(0, rest + 0.1) / 0.2), -this.zeit * 0.7);
      }
      if (d.bild === 'glut' && Math.random() < dt * 30) this.funken.streuen(f.x, 0.1, f.z, 2, { farbe: 0xff8030, tempo: 0.3, hoch: 2.4, schwere: -1, groesse: 0.3, dauer: 0.5, streuung: d.form.radius * 0.9 });
    }
    for (const e of stand.einheiten) {
      // Beim Turnen rieselt Magnesia von den Händen
      const v = e.verschiebung;
      if (v?.eigen && v.taste && kampfdaten(e).passive.art === 'extreme' && Math.random() < dt * 34 && blickfeld.figur(e)) {
        const o = ortVon(e.id);
        const um = Math.min(1, (stand.takt + anteil - v.beginn) / Math.max(1, v.ende - v.beginn));
        // In den Ringen hängt er quer zur Kamera, sonst ist er im Bogen unterwegs
        const haengt = v.von.x === v.nach.x && v.von.z === v.nach.z;
        const [seite, hoch] = haengt ? [Math.random() < 0.5 ? -1 : 1, 2.55] : [0, 1 + 4 * um * (1 - um) * v.hoch];
        this.funken.streuen(o.x + seite, hoch, o.z, 1, { farbe: 0xece8de, leuchten: 0.04, tempo: 0.5, hoch: 0.2, schwere: 1.6, groesse: haengt ? 0.32 : 0.55, dauer: 0.55, streuung: haengt ? 0.1 : 0.4 });
      }
      // So weit reichen die Schläge, solange jemand ausgerastet ist
      if (hat(e, 'ausgerastet') && blickfeld.figur(e)) {
        const feind = e.team !== meinTeam;
        this.flaechen.zeigen(`w${e.id}`, { form: { art: 'kreis', radius: pulsdaten(e)!.ausraster.radius } }, ortVon(e.id), { x: 0, z: 1 }, 0, feind ? TEAMFARBEN.feind : TEAMFARBEN.partner, feind, this.zeit, 0.6);
      }
      // So dicht muss jemand in der Schlussrunde vorbeilaufen
      if (e.runde && blickfeld.figur(e)) {
        const feind = e.team !== meinTeam;
        this.flaechen.zeigen(`l${e.id}`, { form: { art: 'kreis', radius: rundendaten(e)!.radius } }, ortVon(e.id), { x: 0, z: 1 }, 0, feind ? TEAMFARBEN.feind : TEAMFARBEN.partner, feind, this.zeit, 0.55);
      }
      // Hier fällt gleich die Abrechnung: Das Blatt füllt sich, bis der Strich darunter kommt
      const abschluss = abschlussdaten(e);
      if (abschluss && blickfeld.figur(e)) {
        const feind = e.team !== meinTeam;
        const um = THREE.MathUtils.clamp((stand.takt + anteil - e.abschluss!.beginn) / (e.abschluss!.bis - e.abschluss!.beginn), 0, 1);
        this.kontenblatt.zeigen(e.id, ortVon(e.id), abschluss.ziel.form.radius, um, 0.8);
        this.flaechen.zeigen(`a${e.id}`, abschluss.ziel, ortVon(e.id), { x: 0, z: 1 }, 0, feind ? TEAMFARBEN.feind : TEAMFARBEN.partner, feind, this.zeit, 0.7);
      }
      // Kreis zum Wiederbeleben. Wer schon einmal aufgestanden ist, bekommt keinen mehr
      if (!belebbar(e) || stand.kampf.phase !== 'laeuft' || !blickfeld.figur(e)) continue;
      const mein = e.team === meinTeam;
      this.flaechen.zeigen(`b${e.id}`, { form: { art: 'kreis', radius: BELEBUNG.radius } }, e, { x: 0, z: 1 },
        Math.min(1, e.belebung / (60 * BELEBUNG.dauer)), mein ? 0x8affa0 : 0xc88a9a, false, this.zeit, mein ? 1 : 0.6);
    }
    this.flaechen.beenden();
    this.kegel.beenden();
    this.schrift.beenden();
    this.tanzboden.beenden();
    this.pfuetzen.beenden();
    this.stuhlkreis.beenden();
    this.kontenblatt.beenden();
    this.fahnen.beenden();
    this.drehleiter.aktualisieren(stand, anteil, dt, ortVon);
    this.bauzaeune.aktualisieren(stand, anteil, dt);
    this.kueche.aktualisieren(stand, anteil, dt, this.funken, (e) => blickfeld.figur(e), ortVon);
    this.geldregen.aktualisieren(dt);
    this.papier.aktualisieren(dt);
    this.muenzen.aktualisieren(dt, ortVon);
    this.herzen.aktualisieren(dt, ortVon);
    this.belege.aktualisieren(dt, ortVon);
    this.daumen.aktualisieren(dt, ortVon);
    this.tropfen.aktualisieren(dt, ortVon);
    this.asse.aktualisieren(dt, ortVon);
    this.marken.aktualisieren(dt, ortVon);
    this.kleider.aktualisieren(dt);
    this.zaehlwerk.aktualisieren(dt);
    this.huschlicht.aktualisieren(dt);
    this.aufsteller.aktualisieren(dt);
    this.matchball.aktualisieren(stand.takt + anteil, dt, this.funken);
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
  welle(stand: Spielstand, w: Herkunft & { einheit: number; gast: string | null; x: number; z: number; richtungX: number; richtungZ: number }, uebrig = 0): number {
    const d = flaechenDaten(stand, { ...w, von: w.einheit });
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
      case 'tanzflaeche': {
        const erste = uebrig === (d.wellen ?? 1) - 1;
        const farbe = NEON[uebrig % NEON.length];
        this.wellen.zeigen(w, r, farbe, erste ? 0.6 : 0.42);
        for (const f of erste ? NEON : [farbe]) this.funken.streuen(w.x, 0.15, w.z, 9, { farbe: f, tempo: erste ? 6 : 0.6, hoch: erste ? 4 : 2.2, schwere: 4, groesse: 0.3, dauer: 0.6, streuung: r * 0.85 });
        return erste ? 0.32 : 0.045;
      }
      case 'stroboskop': {
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        this.wellen.zeigen(w, r, 0xffffff, 0.6, { hoehe: 0.12, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r, 0xbfe0ff, 0.42, { hoehe: 1, lichtGrad: grad * 0.7, richtung });
        for (let i = 2; i < 6; i++) this.funken.streuen(w.x + richtung.x * i * r * 0.18, 1, w.z + richtung.z * i * r * 0.18, 5, { farbe: 0xffffff, tempo: 2, schwere: 0, groesse: 0.3, dauer: 0.4, streuung: i * 0.3 });
        return 0.05;
      }
      case 'bauchlandung':
        this.wellen.zeigen(w, r, 0xffd0a0, 0.55);
        this.wellen.zeigen(w, r * 0.6, 0xfff0c8, 0.35);
        this.funken.streuen(w.x, 0.1, w.z, 40, { farbe: 0xb8a888, leuchten: 0.05, tempo: 6, hoch: 1.5, schwere: 1, groesse: 1, dauer: 0.7, streuung: r * 0.35 });
        this.funken.streuen(w.x, 0.4, w.z, 18, { farbe: 0xffe25a, tempo: 5, hoch: 5, schwere: 11, groesse: 0.4, dauer: 0.7, streuung: r * 0.3 });
        return 0.42;
      case 'maehen':
        this.wellen.zeigen(w, r, 0xb8ff6a, 0.32, { hoehe: 0.5, hiebGrad: 340 });
        this.funken.streuen(w.x, 0.2, w.z, 34, { farbe: 0x6aa83a, leuchten: 0, tempo: 6, hoch: 3, schwere: 9, groesse: 0.26, dauer: 0.6, streuung: r * 0.7 });
        return 0.1;
      case 'rakete':
        this.wellen.zeigen(w, r, 0xffb050, 0.45);
        this.funken.streuen(w.x, 0.3, w.z, 34, { farbe: 0xff7a24, tempo: 7, hoch: 3, schwere: 6, groesse: 0.55, dauer: 0.5, streuung: r * 0.3 });
        this.funken.streuen(w.x, 0.2, w.z, 22, { farbe: 0xcac2be, leuchten: 0.05, tempo: 4.5, hoch: 0.8, schwere: -0.3, groesse: 1.2, dauer: 1, streuung: r * 0.4 });
        return 0.28;
      case 'rauswurf':
        this.wellen.zeigen(w, r, 0xffe0a0, 0.4);
        this.wellen.zeigen(w, r * 0.7, 0xffffff, 0.3, { hoehe: 1 });
        this.funken.streuen(w.x, 0.6, w.z, 30, { farbe: 0xffd890, tempo: 11, hoch: 0.5, schwere: 2, groesse: 0.36, dauer: 0.4, streuung: 0.5 });
        return 0.2;
      case 'knoedel':
        this.wellen.zeigen(w, r, 0x9affb0, 0.5);
        this.funken.streuen(w.x, 0.2, w.z, 22, { farbe: 0x8a4a22, leuchten: 0, tempo: 5, hoch: 4, schwere: 13, groesse: 0.3, dauer: 0.7, streuung: 0.5 });
        this.funken.streuen(w.x, 0.3, w.z, 10, { farbe: 0xcfc6b8, leuchten: 0.02, tempo: 0.8, hoch: 2, schwere: -0.4, groesse: 0.7, dauer: 1, streuung: 0.6 });
        return 0.12;
      case 'postpaket':
        this.wellen.zeigen(w, r, 0x9ad8ff, 0.5);
        this.papier.platzen(w, 0.9, [0xfffdf4, 0xe85a3a, 0xc8955a], 10, 0.5);
        this.funken.streuen(w.x, 0.15, w.z, 12, { farbe: 0xb8a888, leuchten: 0.05, tempo: 3.4, hoch: 0.8, schwere: 0, groesse: 0.9, dauer: 0.6, streuung: 0.5 });
        return 0.12;
      case 'feuerwerk': {
        // Zwei Ringe aus Sternen in zufälliger Farbe, darüber einmal Goldregen
        const [eins, zwei] = [NEON[Math.floor(Math.random() * NEON.length)], NEON[Math.floor(Math.random() * NEON.length)]];
        this.wellen.zeigen(w, r, 0xffe0a0, 0.45);
        this.wellen.zeigen(w, r * 0.7, eins, 0.35, { hoehe: 0.8 });
        this.funken.streuen(w.x, 0.6, w.z, 22, { farbe: eins, tempo: 8, hoch: 4, schwere: 8, groesse: 0.5, dauer: 0.8, streuung: 0.2 });
        this.funken.streuen(w.x, 1, w.z, 16, { farbe: zwei, tempo: 5, hoch: 7, schwere: 9, groesse: 0.42, dauer: 0.95, streuung: 0.2 });
        this.funken.streuen(w.x, 0.4, w.z, 14, { farbe: 0xffe08a, tempo: 2.4, hoch: 6, schwere: 6, groesse: 0.3, dauer: 1.2, streuung: 0.6 });
        this.funken.streuen(w.x, 0.2, w.z, 8, { farbe: 0xcac2be, leuchten: 0.05, tempo: 2.5, hoch: 1, schwere: -0.3, groesse: 1.1, dauer: 0.9, streuung: 0.6 });
        return 0.2;
      }
      case 'karussell':
        NEON.forEach((farbe, i) => this.wellen.zeigen(w, r * (1 - i * 0.16), farbe, 0.4 + i * 0.07));
        this.funken.streuen(w.x, 0.8, w.z, 30, { farbe: 0xffe08a, tempo: 5, hoch: 5, schwere: 9, groesse: 0.36, dauer: 0.8, streuung: 1 });
        return 0.24;
      case 'laubwind':
        // Das Laub selbst malt `Kartenbilder.stuermen`
        return 0.18;
      case 'halteverbot':
        this.wellen.zeigen(w, r, 0xff5a4a, 0.35);
        this.papier.platzen(w, 0.9, [0xfffdf4, 0xf6c21c], 8, 0.5);
        return 0.06;
      case 'drop':
        NEON.forEach((farbe, i) => {
          this.wellen.zeigen(w, r * (1.25 - i * 0.12), farbe, 0.6 + i * 0.08);
          this.funken.streuen(w.x, 0.4, w.z, 16, { farbe, tempo: 6, hoch: 6, schwere: 8, groesse: 0.4, dauer: 0.9, streuung: r * 0.5 });
        });
        return 0.35;
      case 'luftstoss': {
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        this.wellen.zeigen(w, r, 0xdff2ff, 0.4, { hoehe: 0.6, lichtGrad: grad, richtung });
        for (let i = 0; i < 16; i++) {
          const a = Math.atan2(w.richtungX, w.richtungZ) + ((i / 15 - 0.5) * grad * Math.PI) / 180;
          this.funken.streuen(w.x + Math.sin(a) * 0.8, 0.8, w.z + Math.cos(a) * 0.8, 1, { farbe: 0xeef6ff, leuchten: 0.15, tempo: 0.6, schwere: 0, groesse: 0.7, dauer: 0.45, wind: { x: Math.sin(a) * r * 2, z: Math.cos(a) * r * 2 } });
        }
        return 0.08;
      }
      case 'putzen':
        // Nasse Wischspur, Tropfen und Seifenblasen
        this.wellen.zeigen(w, r, 0x9fe4ff, 0.4, { hoehe: 0.35, hiebGrad: 330 });
        this.wellen.zeigen(w, r, 0x6ac4ee, 0.5);
        this.funken.streuen(w.x, 0.25, w.z, 26, { farbe: 0x9adcff, leuchten: 0.3, tempo: 5, hoch: 2.4, schwere: 12, groesse: 0.24, dauer: 0.55, streuung: r * 0.6 });
        this.funken.streuen(w.x, 0.3, w.z, 16, { farbe: 0xf4fcff, leuchten: 0.12, tempo: 0.7, hoch: 1.5, schwere: -0.3, groesse: 0.55, dauer: 1.2, streuung: r * 0.85 });
        return 0.05;
      case 'anruf': {
        // Schallwellen aus dem Handy
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        this.wellen.zeigen(w, r, 0xff3f7a, 0.7, { hoehe: 0.12, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r * 0.72, 0xffb0c8, 0.5, { hoehe: 1, lichtGrad: grad * 0.75, richtung });
        const mitte = Math.atan2(w.richtungX, w.richtungZ);
        for (let i = 0; i < 27; i++) {
          const a = mitte + (((i % 9) / 8 - 0.5) * grad * Math.PI) / 180;
          const weit = 0.7 + Math.floor(i / 9) * 0.75;
          this.funken.streuen(w.x + Math.sin(a) * weit, 1.1, w.z + Math.cos(a) * weit, 1, { farbe: i % 2 ? 0xff5a8a : 0xffe0ea, leuchten: 0.5, tempo: 0.3, schwere: 0, groesse: 0.5, dauer: 0.5, wind: { x: Math.sin(a) * r * 1.5, z: Math.cos(a) * r * 1.5 } });
        }
        return 0.12;
      }
      case 'spiegelglatze': {
        // Ein einzelner Lichtstrahl von der Glatze, mit Staub, der darin glitzert
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        this.wellen.zeigen(w, r, 0xffe27a, 0.85, { hoehe: 0.12, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r, 0xffd860, 0.6, { hoehe: 0.6, lichtGrad: grad * 0.8, richtung });
        this.wellen.zeigen(w, r * 0.96, 0xffffff, 0.5, { hoehe: 1.15, lichtGrad: grad * 0.4, richtung });
        const mitte = Math.atan2(w.richtungX, w.richtungZ);
        this.funken.streuen(w.x + richtung.x * 0.62, 1.55, w.z + richtung.z * 0.62, 2, { farbe: 0xfff2b0, tempo: 0.1, schwere: 0, groesse: 0.8, dauer: 0.3 });
        for (let i = 0; i < 24; i++) {
          const a = mitte + ((Math.random() - 0.5) * grad * Math.PI) / 180;
          const weit = 1 + Math.random() * (r - 1.2);
          this.funken.streuen(w.x + Math.sin(a) * weit, 0.4 + Math.random() * 1.2, w.z + Math.cos(a) * weit, 1, { farbe: i % 3 ? 0xffe68a : 0xffffff, tempo: 0.3, hoch: 0.5, schwere: 0, groesse: 0.34, dauer: 0.5 + Math.random() * 0.4 });
        }
        return 0.05;
      }
      case 'blitzlicht': {
        // Ein einziger heller Blitz aus dem Handy, danach schweben noch ein paar Lichtpunkte im Kegel
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        const mitte = Math.atan2(w.richtungX, w.richtungZ);
        this.wellen.zeigen(w, r, 0xfff4d8, 0.75, { hoehe: 0.12, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r, 0xffffff, 0.5, { hoehe: 1.3, lichtGrad: grad * 0.85, richtung });
        this.wellen.zeigen(w, r * 0.55, 0xcfe6ff, 0.35, { hoehe: 1.5, lichtGrad: grad * 0.6, richtung });
        this.funken.streuen(w.x + richtung.x * 0.7, 1.7, w.z + richtung.z * 0.7, 1, { farbe: 0xffffff, tempo: 0.1, schwere: 0, groesse: 2, dauer: 0.22 });
        for (let i = 0; i < 22; i++) {
          const a = mitte + ((Math.random() - 0.5) * grad * Math.PI) / 180;
          const weit = 1.2 + Math.random() * (r - 1.4);
          this.funken.streuen(w.x + Math.sin(a) * weit, 0.5 + Math.random() * 1.3, w.z + Math.cos(a) * weit, 1, { farbe: [0xffffff, 0xfff0b8, 0xffb8cc][i % 3], tempo: 0.3, hoch: 0.6, schwere: 0, groesse: 0.32, dauer: 0.5 + Math.random() * 0.4 });
        }
        return 0.05;
      }
      case 'zielband':
        this.wellen.zeigen(w, r, 0xd8f23a, 0.5);
        this.wellen.zeigen(w, r * 0.75, 0xffffff, 0.35, { hoehe: 1 });
        this.papier.platzen(w, 1.4, [0x17b3a4, 0xd8f23a, 0xffffff, 0xff5a4a, 0xffc83a], 60, 1.6);
        this.funken.streuen(w.x, 0.3, w.z, 24, { farbe: 0xd8f23a, tempo: 7, hoch: 2, schwere: 5, groesse: 0.36, dauer: 0.5, streuung: r * 0.3 });
        return 0.26;
      case 'schweisspfuetze':
        // Nur beim Aufklatschen spritzt es richtig, danach schwappt es bloß
        if (uebrig < (d.wellen ?? 1) - 1) return 0;
        this.wellen.zeigen(w, r, 0x9fe0f4, 0.45);
        this.funken.streuen(w.x, 0.2, w.z, 34, { farbe: 0xa8e4fa, leuchten: 0.35, tempo: 3.6, hoch: 4.4, schwere: 13, groesse: 0.24, dauer: 0.7, streuung: r * 0.6 });
        return 0.05;
      case 'bilanz':
        this.kontenblatt.schliessen(w, r);
        this.wellen.zeigen(w, r * 1.05, 0xd8a040, 0.5);
        this.papier.platzen(w, 1.3, [0xfffdf4, 0xfffdf4, 0xffe2dc, 0xe4ecff], 60, 1.9);
        this.funken.streuen(w.x, 0.4, w.z, 26, { farbe: 0xffd050, tempo: 7, hoch: 2.4, schwere: 6, groesse: 0.36, dauer: 0.55, streuung: r * 0.25 });
        return 0.34;
      case 'flachwitz': {
        // Der Witz geht raus, dann weht nur noch trockener Staub über den Platz
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        this.wellen.zeigen(w, r, 0xffe2a0, 0.6, { hoehe: 0.12, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r, 0xfff4d8, 0.4, { hoehe: 1.2, hiebGrad: grad, richtung });
        const mitte = Math.atan2(w.richtungX, w.richtungZ);
        for (let i = 0; i < 26; i++) {
          const a = mitte + ((Math.random() - 0.5) * grad * Math.PI) / 180;
          const weit = 1 + Math.random() * (r - 1.2);
          this.funken.streuen(w.x + Math.sin(a) * weit, 0.2, w.z + Math.cos(a) * weit, 1, { farbe: i % 3 ? 0xcdb58c : 0xa88a5c, leuchten: 0.05, tempo: 0.4, hoch: 0.6, schwere: -0.1, groesse: 0.7, dauer: 1.1, wind: { x: richtung.z * 2.2, z: -richtung.x * 2.2 } });
        }
        return 0;
      }
      case 'matchball':
        this.wellen.zeigen(w, r * 1.05, 0xe0f850, 0.55);
        this.wellen.zeigen(w, r * 0.7, 0xffffff, 0.35, { hoehe: 0.3 });
        this.funken.streuen(w.x, 0.1, w.z, 34, { farbe: 0xb8a888, leuchten: 0.05, tempo: 6, hoch: 1.6, schwere: 1, groesse: 0.95, dauer: 0.65, streuung: r * 0.35 });
        this.funken.streuen(w.x, 0.4, w.z, 26, { farbe: 0xd8f23a, leuchten: 0.5, tempo: 5.5, hoch: 5, schwere: 11, groesse: 0.36, dauer: 0.7, streuung: r * 0.3 });
        return 0.32;
      case 'klamotten':
        this.kleider.platzen(w, r, 21);
        this.wellen.zeigen(w, r, 0xffd8a0, 0.42);
        this.funken.streuen(w.x, 0.5, w.z, 22, { farbe: 0xe8dcc8, leuchten: 0.1, tempo: 4.5, hoch: 2, schwere: 5, groesse: 0.5, dauer: 0.5, streuung: r * 0.3 });
        return 0.1;
      case 'geldregen': {
        // Bei jeder Welle fliegen neue Scheine, dazwischen klimpert Kleingeld
        const erste = uebrig === (d.wellen ?? 1) - 1;
        this.geldregen.werfen(w, r, erste ? 40 : 24);
        this.wellen.zeigen(w, r, 0x9ae88a, erste ? 0.5 : 0.4);
        this.funken.streuen(w.x, 1.4, w.z, erste ? 22 : 10, { farbe: 0xffd860, leuchten: 0.5, tempo: 4.5, hoch: 4.5, schwere: 12, groesse: 0.24, dauer: 0.6, streuung: 0.4 });
        return erste ? 0.08 : 0;
      }
      case 'fahnenspitze':
        this.wellen.zeigen(w, r, 0x8ab4ff, 0.42);
        this.wellen.zeigen(w, r * 0.6, 0xffffff, 0.28, { hoehe: 0.5 });
        this.funken.streuen(w.x, 0.1, w.z, 24, { farbe: 0x8a7a66, leuchten: 0, tempo: 4.4, hoch: 3.2, schwere: 13, groesse: 0.3, dauer: 0.6, streuung: r * 0.25 });
        this.funken.streuen(w.x, 0.3, w.z, 12, { farbe: 0x6a9cff, tempo: 4, hoch: 2.4, schwere: 5, groesse: 0.34, dauer: 0.45 });
        return 0.14;
      case 'fahne':
        // Die Fahne steht schon, ihr Kreis zeigt den Rest
        return 0;
      case 'bauzaun': {
        this.wellen.zeigen(w, r, 0xffb070, 0.45);
        this.wellen.zeigen(w, r * 0.6, 0xffe6c0, 0.32, { hoehe: 0.4 });
        this.funken.streuen(w.x, 0.1, w.z, 34, { farbe: 0xb8a888, leuchten: 0.05, tempo: 6, hoch: 1.8, schwere: 1, groesse: 1, dauer: 0.65, streuung: r * 0.3 });
        // Staub, wo die Gitter aus dem Boden kommen
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * r, 0.1, w.z + Math.cos(a) * r, 1, { farbe: 0xc8b898, leuchten: 0.05, tempo: 0.9, hoch: 1.6, schwere: 0.6, groesse: 0.8, dauer: 0.6, streuung: 0.15 });
        }
        return 0.36;
      }
      case 'baum': {
        const zahl = (d.wellen ?? 1) - uebrig;
        const farbe = ZAEHLFARBEN[Math.min(zahl, 3) - 1];
        this.zaehlwerk.rufen(w, r, Math.min(zahl, 3), uebrig ? (d.abstand ?? 0.6) : 0.95);
        this.wellen.zeigen(w, r, farbe, uebrig ? 0.45 : 0.65);
        if (uebrig) {
          this.funken.streuen(w.x, 0.15, w.z, 14, { farbe, tempo: 0.7, hoch: 2.8, schwere: 3, groesse: 0.3, dauer: 0.6, streuung: r * 0.85 });
          return 0.05;
        }
        // Drei! Herzen fliegen bis an den Rand
        this.wellen.zeigen(w, r * 0.7, 0xffffff, 0.4, { hoehe: 0.6 });
        this.herzen.werfen(w, w, 18, r * 0.95);
        this.funken.streuen(w.x, 0.3, w.z, 44, { farbe: 0xff5a8a, tempo: 7.5, hoch: 4, schwere: 7, groesse: 0.42, dauer: 0.7, streuung: r * 0.4 });
        return 0.34;
      }
      case 'stuhlkreis': {
        // Zu Beginn rücken alle ihre Stühle zurecht, danach fliegen in jeder Runde neue Klebezettel
        const erste = uebrig === (d.wellen ?? 1) - 1;
        this.wellen.zeigen(w, r * (erste ? 1 : 0.8), erste ? 0xffb070 : 0x9ab8ff, erste ? 0.5 : 0.4);
        this.papier.platzen({ x: w.x, z: w.z - r * 0.5 }, 1.3, ZETTEL, erste ? 26 : 7, erste ? 1.1 : 0.8);
        if (erste) this.funken.streuen(w.x, 0.1, w.z, 20, { farbe: 0xb8a888, leuchten: 0, tempo: 3, hoch: 1, schwere: 1, groesse: 0.7, dauer: 0.5, streuung: r * 0.8 });
        return erste ? 0.14 : 0;
      }
      case 'ringstoss': {
        // Er lässt sich aus den Ringen fallen: Magnesia stiebt in alle Richtungen
        this.wellen.zeigen(w, r, 0xbfe0ff, 0.45);
        this.wellen.zeigen(w, r * 0.72, 0xffffff, 0.34, { hoehe: 0.9 });
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 0.7, 0.35, w.z + Math.cos(a) * 0.7, 1, { farbe: 0xece8de, leuchten: 0.03, tempo: 0.5, hoch: 0.7, schwere: 0.6, groesse: 0.85, dauer: 0.6, wind: { x: Math.sin(a) * r * 1.7, z: Math.cos(a) * r * 1.7 } });
        }
        this.funken.streuen(w.x, 0.3, w.z, 14, { farbe: 0xffe9a8, tempo: 7, hoch: 2, schwere: 5, groesse: 0.3, dauer: 0.4 });
        return 0.26;
      }
      case 'abgang':
        this.wellen.zeigen(w, r, 0xffd460, 0.6);
        this.wellen.zeigen(w, r * 0.62, 0xffffff, 0.4, { hoehe: 0.5 });
        this.aufsteller.zeigen('matte', w, { x: 0, z: 1 }, 1.5);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 1.25, 0.15, w.z + Math.cos(a) * 0.95, 1, { farbe: 0xe6e0d4, leuchten: 0.02, tempo: 0.8, hoch: 0.9, schwere: 0.8, groesse: 0.9, dauer: 0.6, wind: { x: Math.sin(a) * r * 1.6, z: Math.cos(a) * r * 1.6 } });
        }
        this.funken.streuen(w.x, 0.4, w.z, 26, { farbe: 0xffcf4a, tempo: 6, hoch: 5.5, schwere: 11, groesse: 0.36, dauer: 0.75, streuung: r * 0.25 });
        return 0.42;
      case 'platscher':
        // Voll auf den Bauch: Der Boden staubt, aus dem Kissen fliegen Daunen
        this.wellen.zeigen(w, r, 0xffdcb0, 0.55);
        this.wellen.zeigen(w, r * 0.62, 0xffffff, 0.36, { hoehe: 0.4 });
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 0.8, 0.12, w.z + Math.cos(a) * 0.8, 1, { farbe: 0xc8b898, leuchten: 0.04, tempo: 0.7, hoch: 0.9, schwere: 0.8, groesse: 1, dauer: 0.65, wind: { x: Math.sin(a) * r * 1.7, z: Math.cos(a) * r * 1.7 } });
        }
        this.papier.platzen(w, 0.9, DAUNEN, 16, 1.2);
        return 0.42;
      case 'hantel':
        // Abgelegt, und zwar mit Schwung: Staub zur Seite, Eisen scheppert
        this.wellen.zeigen(w, r, 0xffd8a0, 0.42);
        this.wellen.zeigen(w, r * 0.6, 0xffffff, 0.28, { hoehe: 0.3 });
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 0.5, 0.12, w.z + Math.cos(a) * 0.5, 1, { farbe: 0xb8a888, leuchten: 0.03, tempo: 0.6, hoch: 0.7, schwere: 0.8, groesse: 0.8, dauer: 0.5, wind: { x: Math.sin(a) * r * 2, z: Math.cos(a) * r * 2 } });
        }
        this.funken.streuen(w.x, 0.3, w.z, 16, { farbe: 0xffe0a0, tempo: 5.5, hoch: 3, schwere: 11, groesse: 0.26, dauer: 0.45 });
        return 0.3;
      case 'kuechenqualm':
        // Boden und Schwaden zeichnet `Kueche`, hier drückt nur jede Welle den Rauch nach außen
        if (uebrig === (d.wellen ?? 1) - 1) {
          this.wellen.zeigen(w, r * 0.5, 0xc8a878, 0.4);
          this.funken.streuen(w.x, 0.15, w.z, 26, { farbe: 0x8a6c4a, leuchten: 0, tempo: 5, hoch: 6, schwere: 14, groesse: 0.36, dauer: 0.7, streuung: 0.4 });
          return 0.3;
        }
        return 0.02;
      case 'palmsprung':
        this.wellen.zeigen(w, r, 0xff7a3a, 0.5);
        this.wellen.zeigen(w, r * 0.62, 0xffffff, 0.34, { hoehe: 0.5 });
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 0.7, 0.12, w.z + Math.cos(a) * 0.7, 1, { farbe: 0xc8b898, leuchten: 0.03, tempo: 0.7, hoch: 0.9, schwere: 0.8, groesse: 0.95, dauer: 0.6, wind: { x: Math.sin(a) * r * 1.8, z: Math.cos(a) * r * 1.8 } });
        }
        // Mit ihm kommen Blattfetzen und Kokosnüsse herunter
        this.papier.platzen(w, 1.4, PALMBLATT, 26, 1.6);
        this.funken.streuen(w.x, 1.6, w.z, 7, { farbe: 0x6a4020, leuchten: 0, tempo: 3.6, hoch: 3.4, schwere: 13, groesse: 0.5, dauer: 0.9 });
        return 0.45;
      case 'schnarchen': {
        // Schallwellen rollen den Kegel entlang und nehmen Staub mit
        const grad = d.form.art === 'kegel' ? d.form.grad : 360;
        const richtung = { x: w.richtungX, z: w.richtungZ };
        const mitte = Math.atan2(w.richtungX, w.richtungZ);
        this.wellen.zeigen(w, r, 0x8fb0ff, 0.62, { hoehe: 0.14, lichtGrad: grad, richtung });
        this.wellen.zeigen(w, r, 0xdfe8ff, 0.44, { hoehe: 1.3, hiebGrad: grad, richtung });
        this.wellen.zeigen(w, r * 0.66, 0xffffff, 0.34, { hoehe: 1.3, hiebGrad: grad * 0.9, richtung });
        for (let i = 0; i < 22; i++) {
          const a = mitte + ((i / 21 - 0.5) * grad * Math.PI) / 180;
          const [sx, sz] = [Math.sin(a), Math.cos(a)];
          this.funken.streuen(w.x + sx * 0.9, 0.25, w.z + sz * 0.9, 1, { farbe: i % 3 ? 0xcfc4b0 : 0xe8eeff, leuchten: i % 3 ? 0.03 : 0.3, tempo: 0.4, hoch: 0.5, schwere: 0, groesse: 0.72, dauer: 0.55, wind: { x: sx * r * 1.6, z: sz * r * 1.6 } });
        }
        return 0.09;
      }
      case 'tiefschlaf':
        // Er holt Luft, und alles ringsum kommt mit
        this.wellen.zeigen(w, r, 0x7f8cff, 0.7, { hoehe: 0.12 });
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * Math.PI * 2 + uebrig;
          const weit = r * (0.7 + 0.3 * Math.random());
          this.funken.streuen(w.x + Math.sin(a) * weit, 0.35 + Math.random() * 0.7, w.z + Math.cos(a) * weit, 1, { farbe: i % 3 ? 0xb8c4ff : 0xffffff, leuchten: 0.35, tempo: 0.2, hoch: 0.1, schwere: 0, groesse: 0.5, dauer: 0.62, wind: { x: -Math.sin(a) * weit * 1.5, z: -Math.cos(a) * weit * 1.5 } });
        }
        for (const s of [-1, 1]) this.funken.streuen(w.x + s * 0.95, 0.2, w.z, 6, { farbe: 0x8affa0, leuchten: 0.35, tempo: 0.3, hoch: 2.6, schwere: 0.4, groesse: 0.3, dauer: 0.8, streuung: 0.35 });
        return 0.05;
      case 'aufwachen':
        this.wellen.zeigen(w, r, 0xff6a3a, 0.6);
        this.wellen.zeigen(w, r * 0.72, 0xffd8a0, 0.42, { hoehe: 0.6 });
        this.wellen.zeigen(w, r * 0.45, 0xffffff, 0.3, { hoehe: 1.2 });
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * Math.PI * 2;
          this.funken.streuen(w.x + Math.sin(a) * 0.9, 0.3, w.z + Math.cos(a) * 0.9, 1, { farbe: i % 2 ? 0xc8b898 : 0xff8a4a, leuchten: i % 2 ? 0.04 : 0.5, tempo: 0.8, hoch: 1, schwere: 1, groesse: i % 2 ? 1.05 : 0.6, dauer: 0.65, wind: { x: Math.sin(a) * r * 1.8, z: Math.cos(a) * r * 1.8 } });
        }
        this.papier.platzen(w, 1.2, DAUNEN, 46, 1.9);
        return 0.45;
      case 'nass':
        this.wellen.zeigen(w, r, 0x7ac8ff, 0.45);
        this.funken.streuen(w.x, 0.3, w.z, 30, { farbe: 0x8ad4ff, leuchten: 0.35, tempo: 4.5, hoch: 4, schwere: 13, groesse: 0.26, dauer: 0.7, streuung: r * 0.6 });
        return 0.04;
      default:
        throw new Error(`Flächenbild „${d.bild}“ gibt es nicht.`);
    }
  }
}
