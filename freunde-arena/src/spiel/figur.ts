import * as THREE from 'three';
import type { Bewegung } from '../daten/faehigkeiten';
import { type Animationssatz, type Koerper, type Lage, type Vorbild, aussehenVon } from './aussehen';
import { durchscheinend, sichtSetzen } from './aussehen/stoffe';
import { vereinfacht } from './aussehen/vereinfachen';
import type { Modelle } from './modelle';
import { OHNE_NEBEL } from './welt/nebel';

export { type Lage, RUHE } from './aussehen';

/** Bei diesem Tempo rutschen die Füße in der Laufanimation nicht (nachgemessen). */
const LAUFTEMPO_ANIMATION = 4.5;
const UMRISSFARBE = new THREE.Color(0x1d1424);
const UMRISS_ZIEL = new THREE.Color(0xff5a3c);
/** Lichtblitz bei einem Treffer, je nach Art des Schadens. */
const BLITZ = { koerper: [1, 0.74, 0.52], magie: [0.56, 0.78, 1.15] } as const;
export type Trefferart = keyof typeof BLITZ;

/**
 * Animation je Bewegung. `kontakt` ist der gemessene Moment, in dem Waffe oder
 * Hand vorn ankommt. Bis dahin läuft die Animation so schnell, dass er genau
 * mit dem Treffer zusammenfällt. `ab` überspringt langes Ausholen.
 */
const BEWEGUNGEN: Record<Bewegung, { clip: string; ab: number; kontakt: number }> = {
  schlag: { clip: '1H_Melee_Attack_Slice_Diagonal', ab: 0, kontakt: 0.42 },
  hieb: { clip: '2H_Melee_Attack_Slice', ab: 0, kontakt: 0.4 },
  wuchthieb: { clip: '2H_Melee_Attack_Chop', ab: 0.3, kontakt: 0.83 },
  armbrust: { clip: '2H_Ranged_Shoot', ab: 0, kontakt: 0.25 },
  zauber: { clip: 'Spellcast_Shoot', ab: 0, kontakt: 0.3 },
  heben: { clip: 'Spellcast_Raise', ab: 0, kontakt: 0.3 },
  ritual: { clip: 'Spellcast_Long', ab: 0.85, kontakt: 1.5 },
  wurf: { clip: 'Throw', ab: 0.3, kontakt: 0.74 },
  stampfen: { clip: '1H_Melee_Attack_Chop', ab: 0.1, kontakt: 0.62 },
  block: { clip: 'Block', ab: 0, kontakt: 0.2 },
  rolle: { clip: 'Dodge_Forward', ab: 0, kontakt: 0.05 },
  sprung: { clip: 'Jump_Full_Short', ab: 0.1, kontakt: 0.4 },
  wirbel: { clip: '2H_Melee_Attack_Spinning', ab: 0, kontakt: 0.05 },
  ballwurf: { clip: 'Throw', ab: 0.42, kontakt: 0.74 },
  karte: { clip: 'Throw', ab: 0.42, kontakt: 0.74 },
  griff: { clip: 'Unarmed_Melee_Attack_Punch_A', ab: 0.28, kontakt: 0.49 },
  rede: { clip: 'Cheer', ab: 0, kontakt: 0.28 },
  faustRechts: { clip: 'Unarmed_Melee_Attack_Punch_A', ab: 0.28, kontakt: 0.49 },
  faustLinks: { clip: 'Punch_A_gespiegelt', ab: 0.28, kontakt: 0.49 },
  haken: { clip: 'Unarmed_Melee_Attack_Punch_B', ab: 0.24, kontakt: 0.53 },
  tritt: { clip: 'Unarmed_Melee_Attack_Kick', ab: 0.02, kontakt: 0.36 },
  arme: { clip: 'Spellcast_Raise', ab: 0, kontakt: 0.3 },
  krug: { clip: '1H_Melee_Attack_Chop', ab: 0.1, kontakt: 0.62 },
  vorhalten: { clip: 'Punch_A_gespiegelt', ab: 0.28, kontakt: 0.49 },
  packen: { clip: 'Interact', ab: 0.1, kontakt: 0.5 },
  // Beide Arme gehen hoch, dann klatscht Robin die Hütchen auf den Boden
  huetchenspiel: { clip: 'Spellcast_Raise', ab: 0, kontakt: 0.3 },
  werfen: { clip: '2H_Melee_Attack_Chop', ab: 0.6, kontakt: 0.83 },
  klimmzug: { clip: 'Jump_Full_Short', ab: 0.1, kontakt: 0.4 },
  wischen: { clip: '2H_Melee_Attack_Spinning', ab: 0, kontakt: 0.12 },
  aufklappen: { clip: 'Interact', ab: 0.1, kontakt: 0.4 },
  // Den Rest der Haltung gibt die Figur selbst dazu
  telefonieren: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.5 },
  kopfnuss: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  sprint: { clip: 'Running_B', ab: 0, kontakt: 0.05 },
  verneigen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  startschuss: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  tippen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  selfie: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  filtern: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  schnuppern: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  gruppenbild: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.5 },
  buerowurf: { clip: 'Throw', ab: 0.42, kontakt: 0.74 },
  abwischen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  ueberstunden: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  umbuchen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  abschluss: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.5 },
  // Cedis Schlägerarm führt die Figur selbst
  vorhand: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  rueckhand: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  aufschlag: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.45 },
  flachwitz: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  pasta: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.5 },
  matchball: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.5 },
  // Robins Wurfarm mit dem Pokal
  pokalwurf: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  // Auch Julian führt Schläger und Karten selbst
  squash: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  schmettern: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.45 },
  austeilen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  vortragen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.4 },
  // Tim wirft Kusshände und führt beide Arme selbst
  kusshand: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  kussschwung: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  kofferwurf: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.45 },
  zwinkern: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.35 },
  lastminute: { clip: 'Jump_Full_Short', ab: 0.1, kontakt: 0.4 },
  zaehlen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.35 },
  // Chiggi führt Fahne und Scheine selbst
  fahnenhieb: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  scheinklatsche: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  drehleiter: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.35 },
  geldregen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.35 },
  fahnenwurf: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  absperrung: { clip: 'Jump_Full_Short', ab: 0.1, kontakt: 0.4 },
  // Heiko: Beim Turnen dreht die Figur den ganzen Körper selbst
  turnfaust: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  turnkick: { clip: 'Unarmed_Melee_Attack_Kick', ab: 0.02, kontakt: 0.36 },
  prosit: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  flickflack: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  aufex: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.35 },
  kreuzhang: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  riesenfelge: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.6 },
  kissenhieb: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  kissenwucht: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.45 },
  bauchlandung: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  schnarchen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  zudecken: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  tiefschlaf: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  // Joel führt die Maus und beide Arme selbst
  maushieb: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  mausschwung: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.42 },
  ansage: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  losschicken: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  umsetzen: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
  palme: { clip: 'Unarmed_Idle', ab: 0, kontakt: 0.3 },
};
const TRINKEN_ALLE = 3.4;

/** Gemittelte Normalen je Ort, damit der Umriss an harten Kanten nicht aufreißt. */
function glatteNormalen(g: THREE.BufferGeometry): void {
  if (g.getAttribute('aGlatt')) return;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const summen = new Map<string, THREE.Vector3>();
  const schluessel = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const k = schluessel(i);
    const s = summen.get(k) ?? new THREE.Vector3();
    summen.set(k, s.add(v.fromBufferAttribute(n, i)));
  }
  const werte = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) v.copy(summen.get(schluessel(i))!).normalize().toArray(werte, i * 3);
  g.setAttribute('aGlatt', new THREE.BufferAttribute(werte, 3));
}

/** Legt dasselbe Netz mit anderem Material darüber, samt Skelett. */
function doppel(netz: THREE.Mesh, material: THREE.Material): THREE.Mesh {
  let kopie: THREE.Mesh;
  if (netz instanceof THREE.SkinnedMesh) {
    kopie = new THREE.SkinnedMesh(netz.geometry, material);
    (kopie as THREE.SkinnedMesh).bind(netz.skeleton, netz.bindMatrix);
    kopie.position.copy(netz.position);
    kopie.quaternion.copy(netz.quaternion);
    kopie.scale.copy(netz.scale);
    netz.parent!.add(kopie);
  } else {
    kopie = new THREE.Mesh(netz.geometry, material);
    netz.add(kopie);
  }
  kopie.frustumCulled = false;
  return kopie;
}

/** Höhe der Körpermitte in Metern. */
const MITTE = 1.05;

export class FigurAnsicht {
  /** Position und Blickrichtung. */
  readonly wurzel = new THREE.Group();
  readonly farbe: THREE.Color;
  private readonly koerper = new THREE.Group();
  private readonly mischer: THREE.AnimationMixer;
  private readonly aktionen = new Map<string, THREE.AnimationAction>();
  private aktiv: THREE.AnimationAction | null = null;
  private readonly bau: Koerper;
  private readonly satz: Animationssatz;
  private readonly sitz: { y: number; z: number };
  private readonly umrissMaterial: THREE.MeshBasicMaterial;
  private readonly silhouette: THREE.MeshBasicMaterial;
  private readonly umrissDicke = { value: 0.03 };
  private winkel = 0;
  private neigung = 0;
  private schwanken = 0;
  /** Drehung nach hinten: getragen liegt die Figur auf dem Rücken, im Flug überschlägt sie sich. */
  private kippung = 0;
  /** Sekunden seit dem Ausrutschen. */
  private rutscht = 0;
  private schatten = 1;
  private sicht = 1;
  private stand: string;
  /** Laufende einmalige Bewegung: bis `kontakt` läuft sie im Takt des Ausholens, danach normal aus. */
  private bewegung: { aktion: THREE.AnimationAction; ab: number; kontakt: number; art: string } | null = null;
  private blitz = 0;
  private blitzart: Trefferart = 'koerper';
  /** Der letzte Treffer: Richtung in der Welt, Wucht und Sekunden seither. */
  private readonly schlag = { x: 0, z: 0, kraft: 0, uhr: 1 };
  /** So lange steht die Bewegung noch still. */
  private halt = 0;
  private gemeint = false;
  private lagGerade = false;
  private betaeubtGerade = false;
  private siegtGerade = false;
  private pausenUhr = 0;

  /** `fein` für die große Figur im Menü. Im Kampf reicht die leichtere Fassung. */
  constructor(modelle: Modelle, champion: Vorbild, fein = false) {
    const aussehen = aussehenVon(champion);
    this.satz = aussehen.animationen;
    this.sitz = aussehen.sitz ?? { y: 0, z: 0 };
    this.stand = this.satz.steht ?? 'Idle';
    this.farbe = new THREE.Color().setHSL(champion.figur.farbton / 360, 0.72, 0.58);
    this.bau = aussehen.bauen(modelle);
    this.umrissMaterial = new THREE.MeshBasicMaterial({ color: UMRISSFARBE, side: THREE.BackSide });
    durchscheinend(this.umrissMaterial, (s) => {
      s.uniforms.uDicke = this.umrissDicke;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aGlatt; uniform float uDicke;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + aGlatt * uDicke;');
    });

    // Von Mauern verdeckte Teile erscheinen als gerasterte Fläche in der Championfarbe. Reihenfolge:
    // erst die Welt (0), dann die Silhouette (1), dann die Figur (2). So verdeckt sie sich nie selbst.
    this.silhouette = new THREE.MeshBasicMaterial({ color: this.farbe, depthFunc: THREE.GreaterDepth, depthWrite: false });
    this.silhouette.defines = { ...OHNE_NEBEL };
    this.silhouette.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        'if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard;\n#include <opaque_fragment>');
    };

    const netze: THREE.Mesh[] = [];
    this.bau.modell.traverse((o) => {
      if (o instanceof THREE.Mesh) netze.push(o);
    });
    for (const netz of netze) {
      if (!fein && !this.bau.formen?.includes(netz.geometry)) netz.geometry = vereinfacht(netz.geometry);
      netz.castShadow = netz.receiveShadow = true;
      netz.frustumCulled = false;
      netz.renderOrder = 2;
      // Leuchtende Kleinteile kommen ohne Umriss aus
      if (!(netz.material instanceof THREE.MeshToonMaterial)) continue;
      glatteNormalen(netz.geometry);
      doppel(netz, this.umrissMaterial).renderOrder = 2;
      doppel(netz, this.silhouette).renderOrder = 1;
    }
    this.koerper.add(this.bau.modell);
    this.wurzel.add(this.koerper);
    this.mischer = new THREE.AnimationMixer(this.bau.modell);
    for (const [name, clip] of modelle.animationen) this.aktionen.set(name, this.mischer.clipAction(clip));
    this.mischer.addEventListener('finished', (e) => {
      // Bei wenigen Bildern je Sekunde endet eine alte Bewegung manchmal erst, wenn die nächste schon läuft. Die darf sie nicht verdrängen
      if (e.action !== this.aktiv) return;
      if (e.action === this.bewegung?.aktion) this.bewegung = null;
      if (this.lagGerade) return;
      this.spielen(this.siegtGerade && this.satz.siegt ? this.satz.siegt.dann : this.stand, 0.22);
    });
    this.spielen(this.stand, 0);
  }

  /** Hier steigt Rauch auf, falls die Figur gerade raucht. */
  rauchOrt(ziel: THREE.Vector3): THREE.Vector3 | null {
    const r = this.bau.rauch;
    if (!r || !this.wurzel.visible) return null;
    for (let o: THREE.Object3D | null = r; o; o = o.parent) if (!o.visible) return null;
    return r.getWorldPosition(ziel);
  }

  private spielen(name: string, blende: number, einmal = false): void {
    const a = this.aktionen.get(name);
    if (!a) throw new Error(`Animation „${name}“ ist nicht geladen.`);
    if (a === this.aktiv && !einmal) return;
    const alt = this.aktiv;
    a.reset().setLoop(einmal ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = einmal;
    a.timeScale = 1;
    a.setEffectiveWeight(1).play();
    if (alt && alt !== a) alt.crossFadeTo(a, blende, false);
    this.aktiv = a;
  }

  /** Spielt eine Bewegung so ab, dass sie nach `dauer` Sekunden genau trifft. */
  ausholen(art: Bewegung, dauer: number): void {
    const b = BEWEGUNGEN[art];
    // Sonst käme der nächste Schlag zu spät an
    this.halt = 0;
    this.spielen(b.clip, Math.min(0.08, dauer * 0.4), true);
    this.aktiv!.time = b.ab;
    this.aktiv!.timeScale = dauer > 0 ? (b.kontakt - b.ab) / dauer : 1;
    this.bewegung = { aktion: this.aktiv!, ab: b.ab, kontakt: b.kontakt, art };
  }

  /** Kurzer Jubel, zum Beispiel beim Auswählen im Menü. */
  jubeln(): void {
    this.zwischendurch('Cheer', 'jubel');
  }

  /** Bricht eine Bewegung ab, bevor sie trifft. */
  abbrechen(): void {
    if (!this.bewegung || this.bewegung.aktion.time >= this.bewegung.kontakt) return;
    this.bewegung = null;
    this.spielen(this.stand, 0.12);
  }

  /** Blendet nur den Körper aus, alles an der Figur bleibt stehen. */
  verstecken(an: boolean): void {
    this.koerper.visible = !an;
  }

  /** Kurzes Aufleuchten bei einem Treffer. */
  aufblitzen(staerke = 1, art: Trefferart = 'koerper'): void {
    this.blitz = Math.max(this.blitz, staerke);
    this.blitzart = art;
  }

  /** Ein Schlag aus einer Richtung: Die Figur knickt weg und federt zurück. `kraft` geht von 0 bis 1. */
  einstecken(x: number, z: number, kraft: number): void {
    const s = this.schlag;
    // Ein leichter Treffer kurz nach einem schweren soll den schweren nicht abwürgen
    if (kraft < s.kraft * Math.exp(-s.uhr * 11)) return;
    Object.assign(s, { x, z, kraft, uhr: 0 });
  }

  /** Hält die Bewegung einen Augenblick an, damit ein schwerer Treffer sitzt. */
  anhalten(sekunden: number): void {
    this.halt = Math.max(this.halt, sekunden);
  }

  /** Hebt die Figur als Angriffsziel unter dem Mauszeiger hervor. */
  hervorheben(an: boolean): void {
    this.gemeint = an;
    this.umrissMaterial.color.copy(an ? UMRISS_ZIEL : UMRISSFARBE);
  }

  /** Umrissdicke in Metern; wird an die Entfernung der Kamera angepasst. */
  set umriss(dicke: number) {
    this.umrissDicke.value = this.gemeint ? dicke * 1.55 : dicke;
  }

  /** Dreht sofort, ohne weichen Übergang. */
  blickSetzen(x: number, z: number): void {
    this.winkel = Math.atan2(x, z);
    this.wurzel.rotation.y = this.winkel;
  }

  /** Spielt eine Bewegung ohne Trefferzeitpunkt, die Laufen sofort ablösen darf. */
  private zwischendurch(clip: string, art: string, ab = 0, tempo = 1): void {
    this.spielen(clip, 0.12, true);
    this.aktiv!.time = ab;
    this.aktiv!.timeScale = tempo;
    this.bewegung = { aktion: this.aktiv!, ab, kontakt: 0, art };
  }

  private animationWaehlen(l: Lage, dt: number): void {
    this.stand = (l.verwandelt && this.satz.stehtVerwandelt) || (this.satz.steht ?? 'Idle');
    if (l.gefallen) {
      if (!this.lagGerade) {
        const s = this.satz.stirbt ?? { clip: 'Death_A', ab: 0, tempo: 1 };
        this.spielen(s.clip, 0.1, true);
        this.aktiv!.time = s.ab;
        this.aktiv!.timeScale = s.tempo;
      }
      this.lagGerade = true;
      this.bewegung = null;
      return;
    }
    if (this.lagGerade) {
      this.lagGerade = false;
      this.zwischendurch('Lie_StandUp', 'aufstehen', 1, 1.7);
    }
    if (l.siegt) {
      if (!this.siegtGerade) this.spielen(this.satz.siegt?.beginn ?? 'Cheer', 0.2, true);
      this.siegtGerade = true;
      return;
    }
    this.siegtGerade = false;
    if (l.arbeitet) {
      this.bewegung = null;
      this.spielen(this.satz.arbeitet ?? this.stand, 0.1);
      return;
    }
    if (l.getragen || l.fliegt !== null) {
      // Strampeln
      this.bewegung = null;
      this.spielen('Running_A', 0.08);
      this.aktiv!.timeScale = l.getragen ? 1.5 : 2.2;
      return;
    }
    if (l.wirbelt) {
      this.bewegung = null;
      this.spielen('2H_Melee_Attack_Spinning', 0.08);
      this.aktiv!.timeScale = 1.5;
      return;
    }
    if (l.ausgerutscht) {
      this.bewegung = null;
      this.betaeubtGerade = true;
      this.spielen('Sit_Floor_Idle', 0.09);
      return;
    }
    if (l.betaeubt && !this.betaeubtGerade) this.zwischendurch('Hit_B', 'betaeubt');
    this.betaeubtGerade = l.betaeubt;
    const b = this.bewegung;
    if (b) {
      if (b.aktion.time < b.kontakt) return;
      if (b.kontakt && b.aktion.timeScale !== 1.15) b.aktion.timeScale = 1.15;
      // Nach dem Treffer darf Laufen den Rest der Bewegung sofort ablösen
      if (!l.laeuft && !(l.faehrt && this.satz.faehrt)) return;
      this.bewegung = null;
    }
    if (l.faehrt && this.satz.faehrt) {
      this.spielen(this.satz.faehrt, 0.1);
      return;
    }
    const lauf = this.satz.laeuft ?? { clip: 'Running_A', tempo: LAUFTEMPO_ANIMATION };
    if (l.laeuft) {
      this.spielen(lauf.clip, 0.12);
      this.aktiv!.timeScale = l.tempo / lauf.tempo;
      this.pausenUhr = 0;
      return;
    }
    this.spielen(this.stand, 0.16);
    this.pausenUhr = l.pause ? this.pausenUhr + dt : 0;
    if (this.satz.pause && this.pausenUhr > TRINKEN_ALLE * 0.3) {
      this.zwischendurch(this.satz.pause, 'pause');
      this.pausenUhr = -TRINKEN_ALLE * 0.7;
    }
  }

  aktualisieren(dt: number, blickX: number, blickZ: number, l: Lage): void {
    this.animationWaehlen(l, dt);
    const b = this.bewegung;
    for (const w of this.bau.wechselteile ?? []) w.teil.visible = w.zeigen(l, b?.art ?? null, !!b && b.aktion.time >= b.kontakt);
    let d = Math.atan2(blickX, blickZ) - this.winkel;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    const drehung = d * (1 - Math.exp(-dt * 18));
    this.winkel += drehung;
    this.wurzel.rotation.y = this.winkel;
    // In Kurven leicht hineinlehnen, betäubt schwanken
    const ziel = l.laeuft && dt > 0 ? THREE.MathUtils.clamp((-drehung / dt) * 0.03, -0.22, 0.22) : 0;
    this.neigung += (ziel - this.neigung) * (1 - Math.exp(-dt * 12));
    this.schwanken += dt * (l.verwirrt ? 11 : 9);
    this.koerper.rotation.z = this.neigung + (l.betaeubt || l.verwirrt ? Math.sin(this.schwanken) * (l.verwirrt ? 0.17 : 0.1) : 0);
    this.kippen(l, dt);
    this.federn(l, dt);
    this.schatten += ((l.gefallen ? 0.55 : l.imBusch ? 0.72 : 1) - this.schatten) * (1 - Math.exp(-dt * 10));
    this.blitz = Math.max(0, this.blitz - dt * 7.5);
    const [rot, gruen, blau] = BLITZ[this.blitzart];
    const kalt = l.verlangsamt ? 0.16 : 0;
    for (const m of this.bau.stoffe) {
      m.color.setScalar(this.schatten);
      m.emissive.setRGB(this.blitz * rot * 0.27, this.blitz * gruen * 0.27 + kalt * 0.6, this.blitz * blau * 0.27 + kalt);
    }
    // Getarnt ist sie nur für das eigene Team noch zu sehen, und zwar blass
    this.sicht += ((l.getarnt ? 0.42 : 1) - this.sicht) * (1 - Math.exp(-dt * 14));
    for (const m of [...this.bau.stoffe, this.umrissMaterial]) sichtSetzen(m, this.sicht);
    this.halt = Math.max(0, this.halt - dt);
    const lauf = this.halt > 0 ? dt * 0.05 : dt;
    this.mischer.update(lauf);
    // Beim Fahren sitzt die Figur tiefer und etwas weiter vorn
    const sitzt = l.faehrt && !l.gefallen;
    this.bau.modell.position.set(0, sitzt ? this.sitz.y : 0, sitzt ? this.sitz.z : 0);
    const h = this.bewegung;
    this.bau.bewegen?.(lauf, l, h?.art ?? null, h ? (h.aktion.time - h.ab) / Math.max(0.01, h.kontakt - h.ab) : 0);
  }

  /** Dreht die Figur um ihre Körpermitte. Liegend sinkt die Mitte so weit, dass sie auf dem Boden aufliegt. */
  private kippen(l: Lage, dt: number): void {
    if (l.fliegt !== null) this.kippung = -Math.PI * (0.5 + l.fliegt);
    else if (l.ausgerutscht) {
      // Erst fliegen die Beine nach vorn, dann sitzt sie
      this.rutscht += dt;
      this.kippung = -0.95 * Math.sin(Math.min(1, this.rutscht / 0.36) * Math.PI);
    } else {
      this.rutscht = 0;
      // Nach dem Aufprall rollt sie weiter auf die Füße
      const ziel = l.getragen ? -Math.PI / 2 : this.kippung < -Math.PI ? -Math.PI * 2 : 0;
      this.kippung += (ziel - this.kippung) * (1 - Math.exp(-dt * (l.getragen ? 20 : 7)));
      if (!l.getragen && Math.abs(this.kippung - ziel) < 0.02) this.kippung = 0;
    }
    const [c, s] = [Math.cos(this.kippung), Math.sin(this.kippung)];
    this.koerper.rotation.x = this.kippung;
    this.koerper.position.set(0, MITTE - MITTE * c - (1 - Math.abs(c)) * (MITTE - 0.36), -MITTE * s);
  }

  /** Neigt den Körper vom letzten Schlag weg und staucht ihn kurz. */
  private federn(l: Lage, dt: number): void {
    const s = this.schlag;
    s.uhr += dt;
    const k = l.gefallen || l.getragen || l.fliegt !== null || s.uhr > 0.5 ? 0 : s.kraft * Math.exp(-s.uhr * 11) * Math.cos(s.uhr * 21);
    // Aus der Welt in die Richtung, in die die Figur gerade schaut
    const [sin, cos] = [Math.sin(this.winkel), Math.cos(this.winkel)];
    const quer = s.x * cos - s.z * sin;
    const laengs = s.x * sin + s.z * cos;
    this.koerper.rotation.x += laengs * k * 0.34;
    this.koerper.rotation.z -= quer * k * 0.34;
    this.koerper.position.x += quer * k * 0.16;
    this.koerper.position.z += laengs * k * 0.16;
    this.koerper.scale.set(1 + k * 0.07, 1 - k * 0.11, 1 + k * 0.07);
  }

  entsorgen(): void {
    this.mischer.stopAllAction();
    this.wurzel.removeFromParent();
    // Jedes Skelett hat eine eigene kleine Textur auf der Grafikkarte
    this.wurzel.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    this.bau.texturen.forEach((t) => t.dispose());
    this.bau.formen?.forEach((f) => f.dispose());
    this.bau.stoffe.forEach((m) => m.dispose());
    this.silhouette.dispose();
    this.umrissMaterial.dispose();
  }
}
