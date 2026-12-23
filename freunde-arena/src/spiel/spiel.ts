import * as THREE from 'three';
import { championNach } from '../daten/champions';
import { karteNach } from '../daten/karten';
import type { Punkt } from '../regeln/geometrie';
import { Simulation } from '../regeln/simulation';
import { type Befehl, type Ereignis, TAKT } from '../regeln/typen';
import { Klickmarken, Standring, Staub, Weglinie } from './effekte';
import { Eingabe } from './eingabe';
import { type Einstellungen, type Grafikstufe, einstellungenSpeichern } from './einstellungen';
import { FigurAnsicht } from './figur';
import { SpielKamera } from './kamera';
import type { Modelle } from './modelle';
import { Oberflaeche } from './oberflaeche/oberflaeche';
import { portraetsMachen } from './portraets';
import { Welt } from './szene';
import { lichtfleck } from './welt/stimmung';

const KARTE = 'herbsthof';
/** Die eigene Figur ist in dieser Etappe immer Einheit 0. */
const ICH = 0;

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
  private readonly ort = new THREE.Vector3();
  private readonly fleck: THREE.Mesh;
  private figur!: FigurAnsicht;
  private ring!: Standring;
  private vorher: Punkt = { x: 0, z: 0 };
  private rest = 0;
  private letzte = 0;
  private schrittUhr = 0;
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
    this.fleck = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: lichtfleck(), color: 0x000000, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.fleck.position.y = 0.03;
    this.welt.szene.add(this.marken.gruppe, this.staub.netz, this.weglinie.linie);
    this.oberflaeche = new Oberflaeche(wurzel, einstellungen, portraets, {
      championWaehlen: (id) => this.championWaehlen(id),
      starten: () => this.starten(),
      weiterspielen: () => this.pause(false),
      zurAuswahl: () => this.beenden(),
      einstellungGeaendert: () => this.einstellungenAnwenden(),
    });
    this.eingabe = new Eingabe(renderer.domElement, einstellungen, {
      bewegen: (gehalten) => this.klick('bewegen', gehalten),
      angriffsbewegung: () => this.klick('angriffsbewegung', false),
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
    this.fleck.visible = !this.renderer.shadowMap.enabled;
    this.groesseAnpassen();
  }

  private figurWechseln(id: string): void {
    this.figur?.entsorgen();
    const champion = championNach(id);
    this.figur = new FigurAnsicht(this.modelle, champion);
    this.ring = new Standring(this.figur.farbe);
    this.ring.netz.visible = !!this.simulation;
    this.figur.wurzel.add(this.ring.netz, this.fleck);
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
    this.simulation = Simulation.neu({
      startwert: Math.floor(Math.random() * 2 ** 31),
      karte: KARTE,
      belegung: [{ platz: 0, champion: this.einstellungen.champion, steuerung: 'mensch' }],
    });
    const e = this.simulation.einheit(ICH)!;
    this.vorher = { x: e.x, z: e.z };
    this.rest = 0;
    this.befehle.length = 0;
    this.figur.blickSetzen(e.blickX, e.blickZ);
    this.figur.spielen('Idle', 0.1);
    this.ring.netz.visible = true;
    this.kamera.zentrieren(e);
    this.pausiert = false;
    this.oberflaeche.zeige('spiel');
    (document.activeElement as HTMLElement | null)?.blur();
    this.eingabe.aktiv = true;
    this.oberflaeche.hinweisZeigen('Rechtsklick auf den Boden, um zu laufen', 12);
  }

  private beenden(): void {
    this.simulation = null;
    this.eingabe.aktiv = false;
    this.eingabe.loslassen();
    this.ring.netz.visible = false;
    this.pausiert = false;
    this.weglinie.zeichnen(this.ort, []);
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
    if (this.oberflaeche.fensterOffen) {
      if (this.simulation) this.pause(false);
      else this.oberflaeche.fensterSchliessen();
    } else if (this.simulation) this.oberflaeche.einstellungenZeigen(true);
  }

  private kameraWechseln(): void {
    this.einstellungen.kameraFest = !this.einstellungen.kameraFest;
    einstellungenSpeichern(this.einstellungen);
    this.oberflaeche.hinweisZeigen(this.einstellungen.kameraFest ? 'Kamera folgt deinem Champion' : 'Freie Kamera: Maus an den Bildrand', 2.2);
  }

  private klick(art: 'bewegen' | 'angriffsbewegung', gehalten: boolean): void {
    const ziel = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (!ziel || !this.simulation) return;
    this.befehle.push({ art, einheit: ICH, ziel });
    if (gehalten) return;
    // Die Marke zeigt, wo die Figur wirklich ankommt, auch bei Klicks in eine Mauer
    this.marken.zeigen(this.simulation.navigation.naechsterFreierPunkt(ziel), art === 'angriffsbewegung');
    this.oberflaeche.hinweisVerbergen();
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
    const e = sim.einheit(ICH)!;
    if (dt > 0) this.eingabe.aktualisieren(zeit);
    this.rest += dt;
    while (this.rest >= TAKT) {
      this.vorher = { x: e.x, z: e.z };
      this.verarbeiten(sim.schritt(this.befehle.splice(0)));
      this.rest -= TAKT;
    }
    const a = this.rest / TAKT;
    this.ort.set(this.vorher.x + (e.x - this.vorher.x) * a, 0, this.vorher.z + (e.z - this.vorher.z) * a);
    const laeuft = e.weg.length > 0;
    this.figur.wurzel.position.copy(this.ort);
    this.figur.bewegungZeigen(laeuft, e.tempo);
    this.figur.aktualisieren(dt, e.blickX, e.blickZ, laeuft, !!e.busch);
    if (laeuft && (this.schrittUhr += dt) > 0.36) {
      this.schrittUhr = 0;
      this.staub.aufwirbeln(this.ort, { x: e.blickX, z: e.blickZ }, 1, 0.5);
    }
    this.weglinie.zeichnen(this.ort, this.einstellungen.laufweg ? e.weg : []);

    if (this.einstellungen.kameraFest || this.eingabe.zentrieren) this.kamera.zentrieren(this.ort);
    else if (dt > 0) {
      const r = this.eingabe.kameraRichtung();
      const v = dt * 17 * this.einstellungen.kameraTempo;
      this.kamera.schieben(r.x * v, r.z * v);
    }
    this.kamera.aktualisieren(dt);
    this.figur.umriss = THREE.MathUtils.clamp(this.kamera.entfernung * 0.00185, 0.018, 0.045);
    this.marken.aktualisieren(dt);
    this.staub.aktualisieren(dt, this.kamera.kamera);
    this.welt.aktualisieren(dt, this.kamera.kamera, this.kamera.mitte, this.ort, e.busch);
  }

  private verarbeiten(ereignisse: Ereignis[]): void {
    for (const x of ereignisse) {
      const e = this.simulation!.einheit(x.einheit)!;
      if (x.art === 'losgelaufen') this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 4, 1);
    }
  }

  private menuebild(dt: number): void {
    this.menueZeit += dt;
    this.ort.set(0, 0, 0);
    this.figur.wurzel.position.copy(this.ort);
    this.figur.aktualisieren(dt, -0.12, 1, false, false);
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
    this.welt.aktualisieren(dt, k, this.ort, this.ort, null);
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
