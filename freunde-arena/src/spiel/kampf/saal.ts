import * as THREE from 'three';
import { gastNach } from '../../daten/gaeste';
import { WAHLFELDER, WAHLRADIUS } from '../../daten/karten/festzelt';
import type { Punkt } from '../../regeln/geometrie';
import { type Match, ZEITEN } from '../../regeln/match';
import { inTakten } from '../../regeln/typen';
import { fussfleck } from '../effekte';
import { FigurAnsicht, RUHE } from '../figur';
import type { Modelle } from '../modelle';
import { GASTREIHE } from '../welt/kulisse';

/** Links Türkis, Mitte Gold, rechts Pink. Dieselben Farben haben die Karten darüber. */
export const FELDFARBEN = [0x2ed3c6, 0xffc23a, 0xff5fa8];
const PODEST = 0.9;
/** So viele Sekunden wandert der Scheinwerfer, bevor er stehen bleibt. */
export const SUCHZEIT = 4.3;
const scheibe = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const kegelform = new THREE.CylinderGeometry(0.22, 1, 1, 36, 1, true).translate(0, 0.5, 0);
const VERTEX = 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

const feldstoff = (farbe: number) => new THREE.ShaderMaterial({
  uniforms: { uFarbe: { value: new THREE.Color(farbe) }, uZeit: { value: 0 }, uVoll: { value: 0 }, uAus: { value: 0 } },
  vertexShader: VERTEX,
  fragmentShader: `varying vec2 vP; uniform vec3 uFarbe; uniform float uZeit, uVoll, uAus;
    void main() {
      float r = length(vP), w = atan(vP.y, vP.x), px = ${WAHLRADIUS.toFixed(1)};
      if (r > 1.) discard;
      float rand = 1. - smoothstep(.05, .11, abs((r - .955) * px));
      float strich = (1. - smoothstep(.03, .07, abs((r - .8) * px))) * step(.4, fract(w * 3.8197 + uZeit * .16));
      float welle = smoothstep(.12, 0., abs(r - fract(uZeit * .35))) * (1. - r) * .5;
      float a = .3 + uVoll * .28 + welle * (.4 + uVoll);
      vec3 c = mix(uFarbe * .72, uFarbe, a);
      c = mix(c, vec3(1.), max(rand * .75, strich * .55));
      gl_FragColor = vec4(mix(c, vec3(.2), uAus * .75), max(a, max(rand, strich * .85)) * (1. - uAus * .5));
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false,
});
const lichtstoff = (kegel: boolean) => new THREE.ShaderMaterial({
  uniforms: { uHell: { value: 0 } },
  vertexShader: VERTEX,
  fragmentShader: `varying vec2 vP; uniform float uHell;
    void main() {
      float a = ${kegel ? '(.5 - vP.y * .5) * .3 + .05' : '(1. - smoothstep(.55, 1., length(vP))) * .75'};
      gl_FragColor = vec4(vec3(1., .94, .78) * a * uHell, 1.);
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

/** Die Wahl im Festzelt: drei Gäste auf Podesten, drei Felder davor und ein Scheinwerfer, der jemanden auslost. */
export class Saalbild {
  readonly gruppe = new THREE.Group();
  private readonly felder = WAHLFELDER.map((f, i) => {
    const netz = new THREE.Mesh(scheibe, feldstoff(FELDFARBEN[i]));
    netz.position.set(f.x, 0.05, f.z);
    netz.scale.set(WAHLRADIUS * 2, 1, WAHLRADIUS * 2);
    netz.renderOrder = 1.5;
    return netz;
  });
  private readonly kegel = new THREE.Mesh(kegelform, lichtstoff(true));
  private readonly fleck = new THREE.Mesh(scheibe, lichtstoff(false));
  private gaeste: { figur: FigurAnsicht; fleck: THREE.Mesh }[] = [];
  private readonly licht = new THREE.Vector2();
  private zeit = 0;
  private sprung = -1;
  private fertig = false;
  /** Der Scheinwerfer ist beim nächsten Los. */
  beiSprung: () => void = () => {};
  /** Der Scheinwerfer bleibt stehen, der Gast steht fest. */
  beiEntscheidung: () => void = () => {};

  constructor(private readonly modelle: Modelle) {
    this.kegel.scale.set(1.5, 11, 1.5);
    this.fleck.scale.set(3.4, 1, 3.4);
    for (const m of [this.kegel, this.fleck]) m.renderOrder = 5;
    this.gruppe.add(...this.felder, this.kegel, this.fleck);
    this.gruppe.visible = false;
  }

  aufbauen(kandidaten: readonly string[]): void {
    this.leeren();
    this.gruppe.visible = true;
    this.gaeste = kandidaten.map((id, i) => {
      const figur = new FigurAnsicht(this.modelle, gastNach(id));
      figur.umriss = 0.035;
      figur.wurzel.position.set(WAHLFELDER[i].x, PODEST, GASTREIHE);
      figur.wurzel.scale.setScalar(1.25);
      const fleck = fussfleck();
      fleck.position.set(WAHLFELDER[i].x, PODEST + 0.02, GASTREIHE);
      this.gruppe.add(figur.wurzel, fleck);
      return { figur, fleck };
    });
  }

  leeren(): void {
    this.gruppe.visible = false;
    for (const g of this.gaeste) {
      g.figur.entsorgen();
      g.fleck.removeFromParent();
    }
    this.gaeste = [];
    this.sprung = -1;
    this.fertig = false;
    this.licht.set(0, 5);
  }

  /** Ist der Scheinwerfer stehen geblieben? */
  get entschieden(): boolean {
    return this.fertig;
  }

  aktualisieren(m: Match, dt: number, ortVon: (platz: number) => Punkt | undefined): void {
    const { stand } = m;
    const { wahl } = stand;
    if (!wahl || !m.saal) return;
    this.zeit += dt;
    const lose = m.saal.stand.einheiten.map((e) => ({ platz: e.platz, feld: m.stimme(e.platz) })).filter((l) => l.feld !== null);
    let hell = 0;
    if (wahl.gezogen) {
      const seit = (stand.takt - (stand.bis! - inTakten(ZEITEN.ziehung))) / 60;
      const { platz, feld } = wahl.gezogen;
      const ziele = lose.length ? lose.map((l) => ortVon(l.platz) ?? WAHLFELDER[l.feld!]) : WAHLFELDER;
      const sieger = lose.length ? lose.findIndex((l) => l.platz === platz) : feld;
      // Der Scheinwerfer springt erst schnell, dann immer langsamer und endet beim gezogenen Los
      const spruenge = ziele.length * Math.max(2, Math.ceil(16 / ziele.length));
      const nr = Math.floor(spruenge * (1 - (1 - Math.min(1, seit / SUCHZEIT)) ** 2.3));
      if (nr !== this.sprung && nr < spruenge) this.beiSprung();
      this.sprung = nr;
      const ziel = ziele[(sieger + nr) % ziele.length];
      const w = 1 - Math.exp(-dt * 16);
      this.licht.set(this.licht.x + (ziel.x - this.licht.x) * w, this.licht.y + (ziel.z - this.licht.y) * w);
      hell = 1;
      if (seit >= SUCHZEIT && !this.fertig) {
        this.fertig = true;
        this.gaeste[feld].figur.jubeln();
        this.beiEntscheidung();
      }
    }
    this.kegel.position.set(this.licht.x, 0.05, this.licht.y);
    this.fleck.position.set(this.licht.x, 0.08, this.licht.y);
    for (const n of [this.kegel, this.fleck]) {
      const u = n.material.uniforms.uHell;
      u.value += (hell - u.value) * (1 - Math.exp(-dt * 8));
    }
    this.felder.forEach((f, i) => {
      const u = f.material.uniforms;
      u.uZeit.value = this.zeit;
      const voll = lose.some((l) => l.feld === i) ? 1 : 0;
      u.uVoll.value += (voll - u.uVoll.value) * (1 - Math.exp(-dt * 8));
      const aus = this.fertig && wahl.gezogen!.feld !== i ? 1 : 0;
      u.uAus.value += (aus - u.uAus.value) * (1 - Math.exp(-dt * 5));
    });
    this.gaeste.forEach((g, i) => g.figur.aktualisieren(dt, 0, 1, { ...RUHE, siegt: this.fertig && wahl.gezogen!.feld === i }));
  }
}
