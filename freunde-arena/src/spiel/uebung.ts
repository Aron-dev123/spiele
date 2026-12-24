import * as THREE from 'three';
import { CHAMPIONS, championNach } from '../daten/champions';
import { empfehlungen, schuhtipp } from '../daten/items';
import type { Punkt } from '../regeln/geometrie';
import { ULTIMATE_AB } from '../regeln/match';
import { Simulation } from '../regeln/simulation';
import type { Ausstattung, Befehl, Ereignis, Koennen, Platzbelegung } from '../regeln/typen';
import type { Einstellungen } from './einstellungen';

/** Was man im Übungsmodus einstellen kann. */
export interface Uebungswahl {
  gegner: [string, string];
  /** Leer heißt: allein üben. */
  partner: string;
  /** So stark wie in dieser Runde eines Matchs. */
  runde: number;
  /** Mit den empfohlenen Items, die man sich bis dahin leisten könnte. */
  items: boolean;
}

const ORTE: Record<number, Punkt> = { 0: { x: -1.5, z: 5.5 }, 1: { x: 3, z: 6.5 }, 2: { x: -2.2, z: 0.6 }, 3: { x: 2.2, z: 0.2 } };

/** Zum Anfang ein Tank und ein Magier, damit man an beiden sieht, was Rüstung ausmacht. */
export function uebungVorschlagen(ich: string): Uebungswahl {
  const suchen = (klasse: string, ...nicht: string[]) => CHAMPIONS.find((c) => c.kampf.klasse === klasse && ![ich, ...nicht].includes(c.id))!.id;
  const gegner: [string, string] = [suchen('tank'), suchen('magier')];
  return { gegner, partner: suchen('unterstuetzer', ...gegner), runde: ULTIMATE_AB, items: false };
}

function ausstattung(champion: string, wahl: Uebungswahl): Partial<Ausstattung> {
  const c = championNach(champion);
  const anzahl = Math.min(5, Math.floor(wahl.runde / 2));
  return { stufe: wahl.runde, items: wahl.items ? [schuhtipp(c), ...empfehlungen(c).slice(0, anzahl)] : [], ultimateFrei: true };
}

/** Zwei Puppen, auf Wunsch ein Partner, kein Ring und kein Ende. */
export function uebungAufbauen(ich: string, karte: string, wahl: Uebungswahl, koennen: Koennen): Simulation {
  const plaetze = [ich, wahl.partner, ...wahl.gegner];
  const belegung = plaetze.flatMap((champion, platz): Platzbelegung[] => (champion
    ? [{ platz, champion, steuerung: platz === 0 ? 'mensch' : 'puppe', koennen, ausstattung: ausstattung(champion, wahl), ort: ORTE[platz] }] : []));
  return Simulation.neu({ startwert: Math.floor(Math.random() * 2 ** 31), karte, belegung, idNachPlatz: true, uebung: true, ereignisse: { ring: false, pflanzen: true, portale: true, gast: null } });
}

/** Alle Runden, deren Stärke man ausprobieren kann. */
export const UEBUNGSRUNDEN: readonly number[] = Array.from({ length: 13 }, (_, i) => i + 1);

const ICH = 0;
const PARTNER = 1;
/** Hierhin soll man im ersten Schritt laufen. */
const KREIS = { x: -5.2, z: 1.6, radius: 1.1 };

interface Schritt {
  titel: string;
  text: string;
  /** Was in diesem Schritt alles zu tun ist. Ein Eintrag reicht, wenn es nur eine Sache ist. */
  aufgaben: string[];
  beginn?: Befehl;
  /** Welche Aufgabe mit diesem Ereignis erledigt ist, sonst -1. */
  ereignis?(x: Ereignis): number;
  /** Wird in jedem Bild gefragt. */
  erreicht?(sim: Simulation): boolean;
}

/** Führt in sechs kurzen Schritten durch Laufen, Angreifen, Fähigkeiten, Wiederbeleben und Zeichen. */
export class Einfuehrung {
  readonly marke: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  nr = 0;
  erledigt: boolean[] = [];
  private schritte: Schritt[] = [];
  /** Nach diesen Einstellungen sind die Texte geschrieben. Ändert jemand mittendrin eine Taste, stimmen sie sonst nicht mehr. */
  private stand = '';
  /** Kurz stehen lassen, damit man das Häkchen sieht. */
  private fertigSeit = -1;
  private uhr = 0;
  private gefragt = -9;

  constructor(private readonly einstellungen: Einstellungen, private readonly befehl: (b: Befehl) => void) {
    this.schreiben();
    this.marke = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uT;
        void main() {
          float r = length(vP), welle = fract(uT * .7);
          float a = 1. - smoothstep(.05, .08, abs(r - .88));
          a = max(a, (1. - smoothstep(.03, .07, abs(r - welle * .85))) * (1. - welle) * .8);
          a = max(a, (1. - smoothstep(0., .9, r)) * .28);
          gl_FragColor = vec4(1., .85, .35, a * step(r, 1.));
        }`,
      transparent: true, depthWrite: false,
    }));
    this.marke.renderOrder = 3;
    this.marke.scale.setScalar(KREIS.radius * 2.3);
    this.marke.position.set(KREIS.x, 0.06, KREIS.z);
    this.erledigt = this.schritte[0].aufgaben.map(() => false);
  }

  private schreiben(): void {
    const { tasten: t, ausloesen } = this.einstellungen;
    const stand = JSON.stringify([t, ausloesen]);
    if (stand === this.stand) return;
    this.stand = stand;
    const zielen = { loslassen: 'Halte die Taste, ziel mit der Maus und lass los.', schnell: 'Ziel mit der Maus und drück die Taste.', klick: 'Drück die Taste, ziel mit der Maus und klick links.' }[ausloesen];
    const taste = (liste: readonly string[]) => (x: Ereignis) => (x.art === 'faehigkeitBeginnt' && x.einheit === ICH ? liste.indexOf(x.taste) : -1);
    this.schritte = [
      { titel: 'Laufen', text: 'Klick mit der rechten Maustaste auf den Boden. Dein Champion läuft dorthin.', aufgaben: ['Lauf in den leuchtenden Kreis'],
        erreicht: (sim) => { const e = sim.einheit(ICH)!; return Math.hypot(e.x - KREIS.x, e.z - KREIS.z) < KREIS.radius; } },
      { titel: 'Angreifen', text: 'Mit einem Rechtsklick auf einen Gegner läufst du hin und schlägst zu, bis du etwas anderes sagst.', aufgaben: ['Triff eine der beiden Puppen'],
        ereignis: (x) => (x.art === 'schaden' && x.einheit === ICH ? 0 : -1) },
      { titel: 'Fähigkeiten', text: `${zielen} Was jede Fähigkeit macht, steht da, wenn du unten auf ihr Bild zeigst.`, aufgaben: [`Benutze ${t.q}`, `Benutze ${t.w}`, `Benutze ${t.e}`],
        ereignis: taste(['q', 'w', 'e']) },
      { titel: 'Husch und Ultimate', text: `Husch auf ${t.d} ist ein Sprung zum Mauszeiger, gut zum Ausweichen. Er geht nur einmal je Kampf. Die Ultimate auf ${t.r} ist deine stärkste Fähigkeit, im Match gibt es sie ab Runde ${ULTIMATE_AB}.`,
        aufgaben: [`Benutze ${t.d}`, `Benutze ${t.r}`], ereignis: taste(['d', 'r']) },
      { titel: 'Partner wiederbeleben', text: 'Dein Partner liegt am Boden. Bleib drei Sekunden in seinem Kreis. Das geht bei jedem einmal je Runde, auch wenn du dabei getroffen wirst.', aufgaben: ['Hol deinen Partner zurück'],
        beginn: { art: 'ueben', einheit: ICH, was: 'partnerUmwerfen', an: true },
        ereignis: (x) => (x.art === 'belebt' && x.einheit === PARTNER ? 0 : -1) },
      { titel: 'Zeichen geben', text: `Zeig mit der Maus auf einen Gegner und drück ${t.pingAngriff}, dann greift dein Partner ihn an. Mit ${t.pingRueckzug} rufst du ihn zurück.`, aufgaben: [`Benutze ${t.pingAngriff}`, `Benutze ${t.pingRueckzug}`],
        ereignis: (x) => (x.art === 'ping' && x.einheit === ICH ? ['angriff', 'rueckzug'].indexOf(x.was) : -1) },
    ];
  }

  get anzahl(): number {
    return this.schritte.length;
  }

  get schritt(): Schritt {
    return this.schritte[this.nr];
  }

  melden(ereignisse: readonly Ereignis[]): void {
    for (const x of ereignisse) {
      const i = this.schritt.ereignis?.(x) ?? -1;
      if (i >= 0) this.erledigt[i] = true;
    }
  }

  /** Wahr, sobald alle Schritte geschafft sind. `geschafft` wird bei jedem Häkchen gerufen. */
  aktualisieren(dt: number, sim: Simulation, geschafft: () => void): boolean {
    this.uhr += dt;
    this.schreiben();
    this.marke.visible = this.nr === 0;
    this.marke.material.uniforms.uT.value = this.uhr;
    if (this.schritt.erreicht?.(sim)) this.erledigt[0] = true;
    if (!this.erledigt.every(Boolean)) {
      // Der Partner steht nach einer Weile von selbst auf. Dann liegt er gleich noch einmal da
      if (this.schritt.beginn && sim.einheit(PARTNER)!.gefallen === null && this.uhr - this.gefragt > 1) {
        this.gefragt = this.uhr;
        this.befehl(this.schritt.beginn);
      }
      return false;
    }
    if (this.fertigSeit < 0) {
      this.fertigSeit = this.uhr;
      geschafft();
    }
    if (this.uhr - this.fertigSeit < 1.1) return false;
    return this.weiter();
  }

  /** Zum nächsten Schritt, auch wenn dieser noch nicht geschafft ist. */
  weiter(): boolean {
    this.fertigSeit = -1;
    if (this.nr === this.schritte.length - 1) return true;
    this.nr++;
    this.erledigt = this.schritt.aufgaben.map(() => false);
    return false;
  }

  entsorgen(): void {
    this.marke.removeFromParent();
    this.marke.geometry.dispose();
    this.marke.material.dispose();
  }
}
