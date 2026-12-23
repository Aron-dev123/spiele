import * as THREE from 'three';
import { CHAMPIONS, championNach } from '../daten/champions';
import { karteNach } from '../daten/karten';
import type { Punkt } from '../regeln/geometrie';
import { faehigkeit, lebt, sichtbarFuer } from '../regeln/kampf';
import { Simulation } from '../regeln/simulation';
import { type Befehl, type Einheit, type Ereignis, type Platzbelegung, TAKT } from '../regeln/typen';
import { Klickmarken, Staub, Weglinie, fussfleck } from './effekte';
import { Eingabe } from './eingabe';
import { type Einstellungen, type Grafikstufe, einstellungenSpeichern } from './einstellungen';
import { FigurAnsicht, RUHE } from './figur';
import { SpielKamera } from './kamera';
import { Darsteller } from './kampf/darsteller';
import { Kampfeffekte } from './kampf/effekte';
import type { Seite } from './kampf/farben';
import { Zielanzeige } from './kampf/flaechen';
import { Ueberkopf } from './kampf/ueberkopf';
import type { Modelle } from './modelle';
import { Oberflaeche } from './oberflaeche/oberflaeche';
import { portraetsMachen } from './portraets';
import { Welt } from './szene';

const KARTE = 'herbsthof';
/** Die eigene Figur ist immer Einheit 0. */
const ICH = 0;
const VORLAUF = 3;
/** Sekunden zwischen dem letzten Sturz und der Ergebnistafel. */
const ERGEBNIS_NACH = 2.4;
const NIEMAND: ReadonlySet<string | null> = new Set();

/** Du und ein zufälliger Partner gegen zwei Gegner, jede Klasse genau einmal. */
function belegungAuslosen(ich: string): Platzbelegung[] {
  const mischen = <T>(liste: T[]) => liste.map((w) => [Math.random(), w] as const).sort((a, b) => a[0] - b[0]).map(([, w]) => w);
  const klassen = new Set([championNach(ich).kampf.klasse]);
  const andere = mischen([...CHAMPIONS]).filter((c) => !klassen.has(c.kampf.klasse) && klassen.add(c.kampf.klasse)).slice(0, 3);
  return [
    { platz: 0, champion: ich, steuerung: 'mensch' },
    ...andere.map((c, i): Platzbelegung => ({ platz: i + 1, champion: c.id, steuerung: 'computer' })),
  ];
}

export class Spiel {
  readonly einstellungen: Einstellungen;
  readonly kamera: SpielKamera;
  simulation: Simulation | null = null;
  pausiert = false;
  readonly messwerte = { bilderProSekunde: 0, rechenzeitMs: 0 };
  private readonly welt: Welt;
  private readonly oberflaeche: Oberflaeche;
  private readonly eingabe: Eingabe;
  private readonly befehle: Befehl[] = [];
  private readonly marken = new Klickmarken();
  private readonly staub = new Staub();
  private readonly weglinie = new Weglinie();
  private readonly mitte = new THREE.Vector3();
  private readonly darsteller = new Map<number, Darsteller>();
  private readonly effekte = new Kampfeffekte();
  private readonly zielanzeige = new Zielanzeige();
  private readonly ueberkopf = new Ueberkopf();
  /** Große Figur im Menü. */
  private figur!: FigurAnsicht;
  private menuefleck!: THREE.Mesh;
  /** Gegner unter dem Mauszeiger. */
  private unterMaus: number | null = null;
  private klickAufGegner = false;
  private vorbeiSeit = 0;
  private ergebnisOffen = false;
  private rest = 0;
  private letzte = 0;
  private menueZeit = 0;
  private stufe: Grafikstufe | null = null;
  /** Anteil der vollen Auflösung. Sinkt von selbst, wenn die Bildrate nicht reicht. */
  private aufloesung = 1;
  private langsam = 0;
  private readonly bilder = { anzahl: 0, seit: 0, arbeit: 0 };

  constructor(
    private readonly renderer: THREE.WebGLRenderer, private readonly modelle: Modelle, wurzel: HTMLElement,
    einstellungen: Einstellungen, private readonly aufloesungAnpassen: boolean,
  ) {
    this.einstellungen = einstellungen;
    const karte = karteNach(KARTE);
    const portraets = portraetsMachen(renderer, modelle);
    this.welt = new Welt(renderer, modelle, karte);
    this.kamera = new SpielKamera({ x: 17, z: 13 });
    this.welt.szene.add(
      this.marken.gruppe, this.staub.netz, this.weglinie.linie, this.effekte.gruppe, this.zielanzeige.gruppe,
    );
    this.oberflaeche = new Oberflaeche(wurzel, einstellungen, portraets, {
      championWaehlen: (id) => this.championWaehlen(id),
      starten: () => this.starten(),
      weiterspielen: () => this.pause(false),
      zurAuswahl: () => this.beenden(),
      einstellungGeaendert: () => this.einstellungenAnwenden(),
    }, this.ueberkopf.wurzel);
    this.eingabe = new Eingabe(renderer.domElement, einstellungen, {
      bewegen: (gehalten) => this.klick('bewegen', gehalten),
      angriffsbewegung: () => this.klick('angriffsbewegung', false),
      faehigkeit: (taste) => {
        const ziel = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
        if (ziel) this.befehle.push({ art: 'faehigkeit', einheit: ICH, taste, ziel });
        this.oberflaeche.hinweisVerbergen();
      },
      brauchtZiel: (taste) => {
        const f = championNach(this.einstellungen.champion).kampf.faehigkeiten[taste];
        return f.reichweite > 0 || f.bausteine.some((b) =>
          b.art === 'geschoss' || b.art === 'sprung' || (b.art === 'flaeche' && b.form.art === 'kegel'));
      },
      stopp: () => this.befehle.push({ art: 'stopp', einheit: ICH }),
      kameraWechsel: () => this.kameraWechseln(),
      zoomen: (s) => this.kamera.zoomen(s),
      ziehen: (dx, dy) => {
        if (this.einstellungen.kameraFest) return;
        const mass = (2 * Math.tan((this.kamera.kamera.fov * Math.PI) / 360) * this.kamera.entfernung) / window.innerHeight;
        this.kamera.schieben(-dx * mass, (-dy * mass) / 0.83);
      },
      menue: () => this.escape(),
    });
    window.addEventListener('resize', () => this.groesseAnpassen());
    this.figurWechseln(einstellungen.champion);
    this.einstellungenAnwenden();
    this.groesseAnpassen();
  }

  laufen(): void {
    this.renderer.setAnimationLoop((t) => this.bild(t));
  }

  private groesseAnpassen(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.kamera.kamera.aspect = window.innerWidth / window.innerHeight;
    this.kamera.kamera.updateProjectionMatrix();
  }

  private einstellungenAnwenden(): void {
    if (this.einstellungen.grafik !== this.stufe) {
      this.stufe = this.einstellungen.grafik;
      this.aufloesung = 1;
      this.langsam = 0;
      this.welt.grafikSetzen(this.stufe);
      this.welt.aufloesungSetzen(this.stufe, 1);
    }
    const ohneSchatten = !this.renderer.shadowMap.enabled;
    this.menuefleck.visible = ohneSchatten;
    for (const d of this.darsteller.values()) d.fleck.visible = ohneSchatten;
    this.groesseAnpassen();
  }

  private figurWechseln(id: string): void {
    this.figur?.entsorgen();
    this.figur = new FigurAnsicht(this.modelle, championNach(id));
    this.menuefleck ??= fussfleck();
    this.figur.wurzel.add(this.menuefleck);
    // Hutkrempen würden im Menü das ganze Gesicht verdunkeln
    this.figur.wurzel.traverse((o) => (o.receiveShadow = false));
    this.welt.szene.add(this.figur.wurzel);
  }

  championWaehlen(id: string): void {
    if (id !== this.einstellungen.champion) {
      this.einstellungen.champion = id;
      einstellungenSpeichern(this.einstellungen);
      this.figurWechseln(id);
    }
    this.oberflaeche.championZeigen(id);
    this.figur.spielen('Cheer', 0.15, true);
  }

  starten(): void {
    this.aufraeumen();
    const sim = Simulation.neu({
      startwert: Math.floor(Math.random() * 2 ** 31), karte: KARTE, vorlauf: VORLAUF,
      belegung: belegungAuslosen(this.einstellungen.champion),
    });
    this.simulation = sim;
    const ich = sim.einheit(ICH)!;
    const seite = (e: Einheit): Seite => (e.id === ICH ? 'ich' : e.team === ich.team ? 'partner' : 'feind');
    for (const e of sim.stand.einheiten) {
      const d = new Darsteller(this.modelle, e.id, e.champion, seite(e));
      d.merken(e);
      d.ansicht.blickSetzen(e.blickX, e.blickZ);
      this.darsteller.set(e.id, d);
      this.welt.szene.add(d.ansicht.wurzel);
    }
    this.ueberkopf.aufbauen(sim.stand.einheiten, seite);
    this.oberflaeche.kampf.aufbauen(sim.stand, ICH, this.einstellungen);
    this.figur.wurzel.visible = false;
    this.einstellungenAnwenden();
    // Schattierer jetzt übersetzen, damit der erste Zauber nicht ruckelt
    this.renderer.compile(this.welt.szene, this.kamera.kamera);
    this.kamera.zentrieren(ich);
    this.oberflaeche.zeige('spiel');
    (document.activeElement as HTMLElement | null)?.blur();
    this.eingabe.aktiv = true;
    const t = this.einstellungen.tasten;
    this.oberflaeche.hinweisZeigen(`Rechtsklick: laufen und angreifen. ${t.q}, ${t.w}, ${t.e}, ${t.r}: Fähigkeiten`, 7);
  }

  /** Entfernt alles, was zum letzten Kampf gehört. */
  private aufraeumen(): void {
    for (const d of this.darsteller.values()) d.entsorgen();
    this.darsteller.clear();
    this.effekte.leeren();
    this.zielanzeige.verbergen();
    this.ueberkopf.leeren();
    this.weglinie.zeichnen(this.mitte, []);
    this.eingabe.aktiv = false;
    this.eingabe.loslassen();
    this.simulation = null;
    this.unterMaus = null;
    this.pausiert = this.ergebnisOffen = false;
    this.rest = this.vorbeiSeit = 0;
    this.befehle.length = 0;
  }

  private beenden(): void {
    this.aufraeumen();
    this.figur.wurzel.visible = true;
    this.oberflaeche.zeige('menue');
    this.figur.spielen('Idle', 0.1);
  }

  private pause(an: boolean): void {
    this.pausiert = an;
    this.eingabe.loslassen();
    this.eingabe.aktiv = !an && !!this.simulation;
    if (!an) this.oberflaeche.fensterSchliessen();
  }

  private escape(): void {
    if (this.ergebnisOffen) this.beenden();
    else if (this.oberflaeche.fensterOffen) {
      if (this.simulation) this.pause(false);
      else this.oberflaeche.fensterSchliessen();
    } else if (this.simulation) this.oberflaeche.einstellungenZeigen(true);
  }

  private kameraWechseln(): void {
    this.einstellungen.kameraFest = !this.einstellungen.kameraFest;
    einstellungenSpeichern(this.einstellungen);
    this.oberflaeche.hinweisZeigen(this.einstellungen.kameraFest ? 'Kamera folgt deinem Champion' : 'Freie Kamera: Maus an den Bildrand', 2.2);
  }

  /** Gegner unter dem Mauszeiger: Gemessen wird am Bildschirm, von den Füßen bis zum Kopf. */
  private gegnerSuchen(): number | null {
    const { x, y } = this.eingabe.maus;
    const k = this.kamera.kamera;
    const ich = this.simulation!.einheit(ICH)!;
    // Halbe Breite einer Figur in Bildeinheiten
    const breite = 0.75 / (Math.tan((k.fov * Math.PI) / 360) * this.kamera.entfernung);
    let bester = breite;
    let wer: number | null = null;
    const p = new THREE.Vector3();
    for (const e of this.simulation!.stand.einheiten) {
      const d = this.darsteller.get(e.id)!;
      if (e.team === ich.team || !lebt(e) || !d.sichtbar) continue;
      for (const h of [0.2, 0.9, 1.6, 2.2]) {
        p.set(d.ort.x, h, d.ort.z).project(k);
        const weite = Math.hypot((p.x - x) * k.aspect, p.y - y);
        if (weite < bester) {
          bester = weite;
          wer = e.id;
        }
      }
    }
    return wer;
  }

  private klick(art: 'bewegen' | 'angriffsbewegung', gehalten: boolean): void {
    if (!this.simulation || (gehalten && this.klickAufGegner)) return;
    const gegner = gehalten ? null : this.gegnerSuchen();
    this.klickAufGegner = gegner !== null;
    this.oberflaeche.hinweisVerbergen();
    if (gegner !== null) {
      this.befehle.push({ art: 'angreifen', einheit: ICH, ziel: gegner });
      this.marken.zeigen(this.darsteller.get(gegner)!.ort, true);
      return;
    }
    const ziel = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (!ziel) return;
    this.befehle.push({ art, einheit: ICH, ziel });
    // Die Marke zeigt, wo die Figur wirklich ankommt, auch bei Klicks in eine Mauer
    if (!gehalten) this.marken.zeigen(this.simulation.navigation.naechsterFreierPunkt(ziel), art === 'angriffsbewegung');
  }

  private bild(zeit: number): void {
    const beginn = performance.now();
    const dt = Math.min(0.1, Math.max(0, (zeit - this.letzte) / 1000));
    this.letzte = zeit;
    this.pausiert = !!this.simulation && this.oberflaeche.fensterOffen;
    if (this.simulation) this.eingabe.aktiv = !this.pausiert;
    if (this.simulation) this.spielbild(this.simulation, this.pausiert ? 0 : dt, zeit);
    else this.menuebild(dt);
    this.renderer.render(this.welt.szene, this.kamera.kamera);
    this.messen(beginn);
  }

  private spielbild(sim: Simulation, dt: number, zeit: number): void {
    const { stand } = sim;
    const ich = sim.einheit(ICH)!;
    if (dt > 0) this.eingabe.aktualisieren(zeit);
    this.rest += dt;
    while (this.rest >= TAKT) {
      for (const e of stand.einheiten) this.darsteller.get(e.id)!.merken(e);
      this.ereignisseZeigen(sim, sim.schritt(this.befehle.splice(0)));
      this.rest -= TAKT;
    }
    const anteil = this.rest / TAKT;
    const umriss = THREE.MathUtils.clamp(this.kamera.entfernung * 0.00185, 0.018, 0.045);
    const buesche = new Set<string | null>();
    for (const e of stand.einheiten) {
      const d = this.darsteller.get(e.id)!;
      d.sichtbar = sichtbarFuer(stand, ich.team, e);
      d.aktualisieren(dt, e, anteil, stand.takt, stand.kampf.phase === 'laeuft');
      d.ansicht.umriss = umriss;
      if (e.team === ich.team && lebt(e)) buesche.add(e.busch);
      if (e.verschiebung?.eigen && d.sichtbar && dt > 0) {
        this.effekte.funken.streuen(d.ort.x, d.ansicht.wurzel.position.y + 0.8, d.ort.z, 2, {
          farbe: 0xe8c890, leuchten: 0.6, tempo: 0.4, schwere: 0, groesse: 0.45, dauer: 0.28, streuung: 0.35,
        });
        this.staub.aufwirbeln(d.ort, { x: e.blickX, z: e.blickZ }, 1, 0.8);
      }
      if (d.laeuft && d.sichtbar && (d.schrittUhr += dt) > 0.36) {
        d.schrittUhr = 0;
        this.staub.aufwirbeln(d.ort, { x: e.blickX, z: e.blickZ }, 1, 0.5);
      }
    }
    const ichOrt = this.darsteller.get(ICH)!.ort;
    this.weglinie.zeichnen(ichOrt, this.einstellungen.laufweg ? ich.weg : []);
    this.kameraFuehren(sim, dt);

    const maus = this.unterMausPruefen(stand.kampf.phase !== 'vorbei');
    const zielt = lebt(ich) ? this.eingabe.zielt : null;
    if (zielt && maus) {
      const f = faehigkeit(ich, zielt);
      this.zielanzeige.zeigen(f, ichOrt, maus, stand.takt >= ich.bereitAb[zielt] && ich.mana >= f.kosten);
    } else this.zielanzeige.verbergen();
    this.effekte.aktualisieren(stand, ich.team, anteil, dt, (id) => this.darsteller.get(id)!.ort);
    this.ueberkopf.aktualisieren(dt, stand.einheiten, this.darsteller, this.kamera.kamera);
    this.oberflaeche.kampf.aktualisieren(stand, ICH, zielt);
    this.marken.aktualisieren(dt);
    this.staub.aktualisieren(dt, this.kamera.kamera);
    const zuSehen = [...this.darsteller.values()].filter((d) => d.sichtbar).map((d) => d.ort);
    this.welt.aktualisieren(dt, this.kamera.kamera, this.kamera.mitte, zuSehen, buesche);

    if (stand.kampf.phase !== 'vorbei' || this.ergebnisOffen) return;
    this.vorbeiSeit += dt;
    if (this.vorbeiSeit > ERGEBNIS_NACH) {
      this.ergebnisOffen = true;
      this.eingabe.loslassen();
      this.oberflaeche.ergebnisZeigen(stand, ICH);
    }
  }

  /** Feste Kamera folgt der eigenen Figur; liegt sie am Boden, nach kurzer Zeit dem Partner. */
  private kameraFuehren(sim: Simulation, dt: number): void {
    const ich = sim.einheit(ICH)!;
    if (this.einstellungen.kameraFest || this.eingabe.zentrieren) {
      const partner = sim.stand.einheiten.find((e) => e.team === ich.team && e.id !== ICH);
      const lange = ich.gefallen !== null && sim.stand.takt - ich.gefallen > 80;
      this.kamera.zentrieren(this.darsteller.get(lange && partner && lebt(partner) ? partner.id : ICH)!.ort);
    } else if (dt > 0) {
      const r = this.eingabe.kameraRichtung();
      const v = dt * 17 * this.einstellungen.kameraTempo;
      this.kamera.schieben(r.x * v, r.z * v);
    }
    this.kamera.aktualisieren(dt);
  }

  /** Hebt den Gegner unter der Maus hervor und liefert den Punkt am Boden. */
  private unterMausPruefen(aktiv: boolean): Punkt | null {
    const neu = aktiv && this.eingabe.zeiger ? this.gegnerSuchen() : null;
    if (neu !== this.unterMaus) {
      if (this.unterMaus !== null) this.darsteller.get(this.unterMaus)?.ansicht.hervorheben(false);
      if (neu !== null) this.darsteller.get(neu)!.ansicht.hervorheben(true);
      this.unterMaus = neu;
    }
    return this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
  }

  private ereignisseZeigen(sim: Simulation, ereignisse: Ereignis[]): void {
    const { funken, geschosse, wellen } = this.effekte;
    const { stand } = sim;
    for (const x of ereignisse) {
      const e = 'einheit' in x ? sim.einheit(x.einheit)! : null;
      const d = e && this.darsteller.get(e.id)!;
      const ziel = 'ziel' in x && typeof x.ziel === 'number' ? this.darsteller.get(x.ziel)! : null;
      switch (x.art) {
        case 'losgelaufen':
          if (d!.sichtbar && stand.kampf.phase === 'laeuft') this.staub.aufwirbeln(e!, { x: e!.blickX, z: e!.blickZ }, 4, 1);
          break;
        case 'angriffBeginnt':
          d!.angreifen(e!, x.dauer);
          break;
        case 'faehigkeitBeginnt': {
          const f = faehigkeit(e!, x.taste);
          if (f.bewegung) d!.ansicht.ausholen(f.bewegung, x.dauer);
          break;
        }
        case 'faehigkeitWirkt':
          // Reine Verstärkungen haben weder Geschoss noch Fläche und brauchen ein eigenes Zeichen
          if (faehigkeit(e!, x.taste).bausteine.every((b) => b.art === 'selbst' || b.art === 'partner')) {
            wellen.zeigen(e!, 1.8, 0xffe0a0, 0.45);
            funken.streuen(e!.x, 0.2, e!.z, 16, { farbe: 0xffd890, tempo: 0.8, hoch: 4, schwere: 3, groesse: 0.3, dauer: 0.6, streuung: 0.7 });
          }
          break;
        case 'abgebrochen':
          d!.ansicht.abbrechen();
          break;
        case 'abgelehnt':
          if (x.einheit === ICH) this.oberflaeche.kampf.abgelehnt(x.taste, x.grund);
          break;
        case 'angriffTrifft': {
          const z = sim.einheit(x.ziel)!;
          if (e!.werte.reichweite < 3) {
            wellen.zeigen(e!, 1.7, 0xffe6c0, 0.2, { hoehe: 1, hiebGrad: 120, richtung: { x: e!.blickX, z: e!.blickZ } });
            funken.streuen(z.x - e!.blickX * 0.3, 1.15, z.z - e!.blickZ * 0.3, 7, { farbe: 0xfff0c8, tempo: 4.5, groesse: 0.24, dauer: 0.22 });
          }
          if (x.verstaerkt) {
            funken.streuen(z.x, 1.1, z.z, 18, { farbe: 0xffc040, tempo: 6, groesse: 0.36, dauer: 0.4 });
            wellen.zeigen(z, 1.1, 0xffb040, 0.3, { hoehe: 1 });
          }
          break;
        }
        case 'geschossTrifft':
          geschosse.einschlagen(x.bild, x.x, x.z);
          if (x.bild === 'kette') geschosse.ketteSpannen(x.einheit, x.ziel, 0.35);
          if (x.bild === 'ramme') this.kamera.wackeln(0.25);
          break;
        case 'welle': {
          const staerke = this.effekte.welle(stand, x);
          if (staerke) this.kamera.wackeln(staerke);
          break;
        }
        case 'schaden':
          ziel!.ansicht.aufblitzen(Math.min(1, 0.45 + x.menge / 250));
          if (this.einstellungen.schadenszahlen && (x.einheit === ICH || x.ziel === ICH)) {
            this.ueberkopf.schaden(ziel!, x.menge, x.typ, x.ziel === ICH);
          }
          break;
        case 'heilung':
          if (this.einstellungen.schadenszahlen && x.ziel === ICH) this.ueberkopf.heilung(ziel!, x.menge);
          break;
        case 'zustand':
          this.ueberkopf.zustand(ziel!, x.zustand);
          break;
        case 'gefallen':
          this.staub.aufwirbeln(e!, { x: 0, z: 0 }, 8, 1.6);
          this.kamera.wackeln(x.einheit === ICH ? 0.45 : 0.2);
          if (x.einheit === ICH) this.eingabe.loslassen();
          break;
        case 'belebt':
          wellen.zeigen(e!, 2.2, 0x9affb0, 0.7);
          funken.streuen(e!.x, 0.1, e!.z, 34, { farbe: 0x8affa8, tempo: 1, hoch: 6, schwere: 5, groesse: 0.4, dauer: 0.9, streuung: 1 });
          break;
        case 'kampfVorbei':
          for (const u of stand.einheiten) if (lebt(u)) this.darsteller.get(u.id)!.ansicht.spielen('Cheer', 0.2, true);
          this.eingabe.loslassen();
          break;
      }
    }
  }

  private menuebild(dt: number): void {
    this.menueZeit += dt;
    this.figur.aktualisieren(dt, -0.12, 1, RUHE);
    const k = this.kamera.kamera;
    const breit = k.aspect > 1.2;
    const w = Math.sin(this.menueZeit * 0.12) * 0.08;
    // Auf breiten Bildschirmen steht die Figur rechts neben dem Text
    const seite = breit ? -1.55 : 0;
    k.position.set(seite + Math.sin(w) * 8.4, 2.5, Math.cos(w) * 8.4);
    k.lookAt(seite, breit ? 0.95 : 0.4, 0);
    k.updateMatrixWorld();
    this.figur.umriss = 0.02;
    this.staub.aktualisieren(dt, k);
    this.marken.aktualisieren(1);
    this.welt.aktualisieren(dt, k, this.mitte.set(0, 0, 0), [this.mitte], NIEMAND);
  }

  /** Bleibt die Bildrate zwei Sekunden unter 52, wird das Bild etwas gröber berechnet. */
  private aufloesungPruefen(rate: number): void {
    if (!this.aufloesungAnpassen || !this.simulation || this.pausiert || document.hidden) {
      this.langsam = 0;
      return;
    }
    this.langsam = rate < 52 ? this.langsam + 1 : 0;
    if (this.langsam < 4 || this.aufloesung <= 0.6) return;
    this.langsam = 0;
    this.aufloesung = Math.max(0.6, this.aufloesung * 0.87);
    this.welt.aufloesungSetzen(this.einstellungen.grafik, this.aufloesung);
    this.groesseAnpassen();
  }

  private messen(beginn: number): void {
    const b = this.bilder;
    const jetzt = performance.now();
    b.anzahl++;
    b.arbeit += jetzt - beginn;
    if (jetzt - b.seit < 500) return;
    this.messwerte.bilderProSekunde = Math.round((b.anzahl * 1000) / (jetzt - b.seit));
    this.messwerte.rechenzeitMs = b.arbeit / b.anzahl;
    this.aufloesungPruefen(this.messwerte.bilderProSekunde);
    const anteil = this.aufloesung < 1 ? `, Auflösung ${Math.round(this.aufloesung * 100)} %` : '';
    this.oberflaeche.bildrateZeigen(`${this.messwerte.bilderProSekunde} Bilder/s${anteil}`);
    Object.assign(b, { anzahl: 0, arbeit: 0, seit: jetzt });
  }
}
