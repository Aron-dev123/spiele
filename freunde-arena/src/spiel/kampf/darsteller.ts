import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { championNach } from '../../daten/champions';
import type { Ausloesetaste, Zustandsart } from '../../daten/faehigkeiten';
import type { Punkt } from '../../regeln/geometrie';
import { FALLEN } from './huetchen';
import { assBereit, faehigkeit, hat, kampfdaten, ladungsdaten, laufTempo, lebt, machtPause, pulsdaten, schild } from '../../regeln/kampf';
import { type Einheit, NIEMAND, type Spielstand } from '../../regeln/typen';
import { Standring, fussfleck } from '../effekte';
import { FigurAnsicht } from '../figur';
import type { Modelle } from '../modelle';
import { type Seite, TEAMFARBEN } from './farben';
import { aufDerPalme } from './kueche';
import { VOR_FIGUREN, herzform, requisit, requisitenstoff, tropfenform } from './requisiten';

const stern = new THREE.OctahedronGeometry(0.13);
/** Fragezeichen für alle, die gerade kein Wort verstehen. */
const fragezeichen = (() => {
  const bogen = new THREE.CatmullRomCurve3([[-0.13, 0.13], [-0.09, 0.24], [0.03, 0.28], [0.13, 0.2], [0.1, 0.08], [0.01, 0], [0, -0.09]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return mergeGeometries([new THREE.TubeGeometry(bogen, 18, 0.042, 7), new THREE.SphereGeometry(0.055, 8, 7).translate(0, -0.21, 0)]).scale(1.25, 1.25, 1.25);
})();
/** Schweißtropfen statt Sternen, für alle, die ausgerutscht sind. */
const tropfen = mergeGeometries(tropfenform().slice(0, 2)).scale(1.15, 1.15, 1.15);
/** Herzen statt Sternen, für alle, die Tim hinterherlaufen. */
const herz = new THREE.ExtrudeGeometry(herzform(0.36), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.025);
const blase = new THREE.SphereGeometry(1, 24, 16);
/** Kranz aus Eiszacken um die Füße, solange eine Figur festgehalten wird. */
const eiskranz = mergeGeometries(Array.from({ length: 9 }, (_, i) => {
  const w = (i / 9) * Math.PI * 2;
  const h = 0.55 + (i % 3) * 0.22;
  return new THREE.ConeGeometry(0.15, h, 5).translate(0, h / 2, 0).rotateZ(-0.35).rotateY(-w).translate(Math.cos(w) * 0.62, 0, Math.sin(w) * 0.62);
}));
const eisstoff = new THREE.MeshLambertMaterial({ color: 0xa8e6ff, emissive: 0x2a7aa8, flatShading: true });
/** Geschmolzene Schokolade: flache Pfütze mit dicken Tropfen, die an den Beinen hochkleben. */
const schokopfuetze = mergeGeometries([
  new THREE.SphereGeometry(0.72, 24, 10).scale(1, 0.17, 1),
  ...Array.from({ length: 8 }, (_, i) => {
    const w = (i / 8) * Math.PI * 2 + 0.3;
    const r = 0.17 + (i % 3) * 0.055;
    return new THREE.SphereGeometry(r, 12, 9).scale(1, 0.62, 1).translate(Math.cos(w) * (0.62 + (i % 2) * 0.16), 0.04, Math.sin(w) * (0.62 + (i % 2) * 0.16));
  }),
  ...[-0.2, 0.2].map((x) => new THREE.SphereGeometry(0.25, 14, 10).scale(1, 1.15, 1.1).translate(x, 0.1, 0.02)),
]);
const schokostoff = new THREE.MeshPhongMaterial({ color: 0x5c2f16, specular: 0xffd9b0, shininess: 55, emissive: 0x1c0c04 });

/** Drei Duftlinien, die von einer gewitterten Figur aufsteigen. */
const duftlinie = (() => {
  const linie = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.25) * 0.085, i * 0.085, 0)));
  return new THREE.TubeGeometry(linie, 26, 0.03, 6);
})();

type Fesselart = 'eis' | 'schokolade' | 'klebeband' | 'parkkralle' | 'strohballen';
const FESSELN: Record<Fesselart, () => [THREE.BufferGeometry, THREE.Material]> = {
  eis: () => [eiskranz, eisstoff], schokolade: () => [schokopfuetze, schokostoff],
  klebeband: () => [requisit('klebestreifen'), requisitenstoff], parkkralle: () => [requisit('parkkralle'), requisitenstoff],
  strohballen: () => [requisit('strohballen'), requisitenstoff],
};

/** So hoch und so weit vorn liegt, wer auf den Arm genommen wurde. */
const ARM = { hoch: 0.92, vorn: 0.66 };
/** So hoch hält Joel jemanden über den Kopf, bevor er ihn hinter sich absetzt. */
const UEBERKOPF = 2.32;
/** Von der Seite sähe man von Stange und Getragenem nur das Ende. Beide drehen sich dafür halb zur Kamera. */
function stemmblick(e: Einheit): Punkt {
  const z = e.blickZ + (e.blickZ < -0.3 ? -0.9 : 0.9) * Math.abs(e.blickX);
  const l = Math.hypot(e.blickX, z) || 1;
  return { x: e.blickX / l, z: z / l };
}

/** Eine Figur im Kampf mit allem, was an ihr hängt: Ring, Schatten, Schildblase, Sterne. */
export class Darsteller {
  readonly ansicht: FigurAnsicht;
  /** Gezeichneter Ort zwischen zwei Takten. */
  readonly ort = new THREE.Vector3();
  readonly fleck = fussfleck();
  sichtbar = true;
  laeuft = false;
  vorher: Punkt = { x: 0, z: 0 };
  schrittUhr = 0;
  /** Im letzten Bild verwandelt? Damit fällt das Ende der Verwandlung auf. */
  verwandelt = false;
  /** Fährt gerade mit Vollgas. Damit fällt das Ende der Fahrt auf. */
  rast = false;
  /** Klebt gerade an einem Streifen Klebeband fest. */
  geklebt = false;
  /** Steckt in einem Witz fest: Ein Strohballen rollt vorbei. */
  private rollt = false;
  /** Zählt bis zum nächsten Beleg, der bei Schaden herumfliegt. Sonst wäre die Luft voll Papier. */
  belegAb = 0;
  /** Bis zu diesem Takt gilt der Schutz an der Einsatzfahne als derselbe, danach steht das Wort wieder da. */
  schutzAb = 0;
  /** Zählt bis zum nächsten Fehlertext, solange die Figur verwirrt ist. */
  fehleruhr = 0;
  /** Zuletzt gezeichneter Abstand vom eigenen Ort, solange die Figur getragen wird. */
  private aufArm = 0;
  private angriffe = 0;
  private hoehe = 0;
  private zeit = 0;
  private schildMenge = 0;
  private filter = 0;
  private readonly ring: Standring;
  private readonly sterne = new THREE.Group();
  private readonly gelb = new THREE.MeshBasicMaterial({ color: 0xffe25a });
  private readonly blasenstoff = new THREE.ShaderMaterial({
    uniforms: { uFarbe: { value: new THREE.Color() }, uAlpha: { value: 0 } },
    vertexShader: 'varying vec3 vN, vB; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vB = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vB; uniform vec3 uFarbe; uniform float uAlpha;
      void main() { float f = pow(1. - abs(dot(normalize(vN), normalize(vB))), 1.9); gl_FragColor = vec4(uFarbe, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= (f * .8 + .07) * uAlpha;
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  /** Woran eine Figur gerade festhängt, siehe `FESSELN`. */
  private readonly fessel = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(eiskranz, eisstoff);
  private readonly huelle = new THREE.Mesh(blase, this.blasenstoff);
  /** Dreht sich gegen die Figur, damit Zettel immer zur Kamera zeigen. */
  private readonly aufrecht = new THREE.Group();
  private readonly bon = new THREE.Mesh(requisit('rechnung'), requisitenstoff);
  /** Hängt über dem Kopf, solange Janik darauf wettet, dass die Figur fällt. */
  private readonly wette = new THREE.Mesh(requisit('wettkarte'), requisitenstoff);
  /** Klingelt neben dem Kopf, solange jemand nach Hause muss. */
  private readonly handy = new THREE.Mesh(requisit('handy'), requisitenstoff);
  /** Jankos Filter, solange dessen Schild hält. Hängt am Kopf und macht jede Bewegung mit. */
  private readonly kranz = new THREE.Mesh(requisit('blumenkranz'), requisitenstoff);
  private readonly duft = new THREE.Group();
  /** Uhr mit rasenden Zeigern, solange jemand Überstunden für die Figur macht. */
  private readonly uhr = new THREE.Group();
  private readonly zeiger = [new THREE.Mesh(requisit('minutenzeiger'), requisitenstoff), new THREE.Mesh(requisit('stundenzeiger'), requisitenstoff)];
  /** Hat den Stempel für den Jahresabschluss schon gehoben. */
  private stempelt = false;
  private readonly duftstoff = new THREE.MeshBasicMaterial({ color: 0xc4e85a, transparent: true, depthWrite: false });
  private readonly tabelle = new THREE.Mesh(requisit('tabelle'), requisitenstoff);
  private readonly klo = new THREE.Mesh(requisit('klohaeuschen'), requisitenstoff);
  private kloSeit = 0;
  /** Scheiben an beiden Enden, solange Joel die Figur stemmt. */
  private readonly hantel = new THREE.Mesh(requisit('hantel'), requisitenstoff);
  private gehoben: number | null = null;
  /** So lange steckt sie schon unter einem von Robins Hütchen. */
  private unterHut = 0;
  /** Unter dem Hütchen verschwindet alles, was sie verraten könnte, auch die Lebensleiste. */
  get versteckt(): boolean {
    return this.unterHut >= FALLEN * 0.7;
  }
  /** Aus dieser Höhe beginnt der Flug, wenn sie geworfen wird. */
  private wurfhoehe = ARM.hoch;

  constructor(modelle: Modelle, readonly id: number, champion: string, readonly seite: Seite) {
    this.ansicht = new FigurAnsicht(modelle, championNach(champion));
    this.ring = new Standring(new THREE.Color(TEAMFARBEN[seite]));
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(stern, this.gelb);
      s.position.set(Math.cos((i * Math.PI) / 2) * 0.55, 0, Math.sin((i * Math.PI) / 2) * 0.55);
      s.renderOrder = VOR_FIGUREN;
      this.sterne.add(s);
    }
    this.sterne.position.y = 2.65;
    this.sterne.visible = false;
    this.huelle.scale.set(1.05, 1.35, 1.05);
    this.huelle.position.y = 1.15;
    this.huelle.renderOrder = 5;
    this.huelle.visible = false;
    this.ansicht.wurzel.add(this.ring.netz, this.fleck, this.sterne, this.huelle, this.fessel, this.aufrecht, this.tabelle, this.klo, this.hantel);
    this.hantel.position.y = 0.42;
    // Der Getragene liegt entlang der Stange
    this.hantel.rotation.y = Math.PI / 2;
    this.hantel.renderOrder = VOR_FIGUREN;
    this.hantel.castShadow = true;
    this.hantel.visible = false;
    this.hantel.name = 'Hantel';
    this.klo.castShadow = true;
    this.aufrecht.add(this.bon, this.handy, this.wette, this.duft, this.uhr);
    this.uhr.add(new THREE.Mesh(requisit('uhr'), requisitenstoff), ...this.zeiger);
    this.uhr.children.forEach((n, i) => {
      n.position.z = [0, 0.085, 0.07][i];
      n.renderOrder = VOR_FIGUREN;
    });
    this.uhr.visible = false;
    for (const x of [-0.42, 0, 0.42]) {
      const n = new THREE.Mesh(duftlinie, this.duftstoff);
      n.position.x = x;
      n.renderOrder = VOR_FIGUREN;
      this.duft.add(n);
    }
    this.duft.visible = false;
    this.ansicht.wurzel.getObjectByName('head')!.add(this.kranz);
    // Klebt ihm vor der Nase, die Zahlen zeigen zu ihm und nach außen
    this.tabelle.position.set(0, 1.7, 0.74);
    this.tabelle.scale.setScalar(1.25);
    for (const m of [this.bon, this.handy, this.wette, this.tabelle, this.klo, this.kranz]) {
      m.renderOrder = VOR_FIGUREN;
      m.visible = false;
    }
    this.fessel.scale.setScalar(0.01);
    this.fessel.renderOrder = VOR_FIGUREN;
  }

  merken(e: Einheit): void {
    this.vorher = { x: e.x, z: e.z };
  }

  /** Nächste Angriffsbewegung im Wechsel. */
  angreifen(e: Einheit, dauer: number, stand: Spielstand): void {
    const { kampf } = championNach(e.champion);
    const b = (hat(e, 'verwandelt') && kampf.angriffsbewegungenVerwandelt) || kampf.angriffsbewegungen;
    const p = kampf.passive;
    // Der besondere Schlag, etwa Kusis Kopfnuss
    const geladen = ladungsdaten(stand, e)?.bewegung;
    if (geladen) this.ansicht.ausholen(geladen, dauer);
    else if (p.art === 'jederNte' && p.bewegung && (e.passiv.zaehler + 1) % p.n === 0) this.ansicht.ausholen(p.bewegung, dauer);
    else this.ansicht.ausholen(b[this.angriffe++ % b.length], dauer);
  }

  aktualisieren(dt: number, e: Einheit, anteil: number, stand: Spielstand): void {
    const { takt } = stand;
    // Vor und nach dem Kampf stehen alle still
    const kaempft = stand.kampf.phase === 'laeuft' || stand.kampf.phase === 'frei';
    this.zeit += dt;
    this.ort.set(this.vorher.x + (e.x - this.vorher.x) * anteil, 0, this.vorher.z + (e.z - this.vorher.z) * anteil);
    const v = e.verschiebung;
    const t = v ? THREE.MathUtils.clamp((takt - v.beginn + anteil) / Math.max(1, v.ende - v.beginn), 0, 1) : 0;
    const getragen = hat(e, 'getragen');
    const geworfen = !!v && v.werfer !== null;
    // Joel reißt hoch wie eine Langhantel: vom Boden vor ihm bis über den Kopf
    const heber = getragen ? stand.einheiten.find((u) => u.traegt?.ziel === e.id) : undefined;
    const hub = heber ? THREE.MathUtils.smoothstep(this.zeit - (this.gehoben ??= this.zeit), 0.03, 0.26) : 0;
    if (!heber) this.gehoben = null;
    this.aufArm = getragen ? this.aufArm + (1 - this.aufArm) * (1 - Math.exp(-dt * 20)) : 0;
    // Wer über seinem Platz bleibt, hängt dort still, statt einen Bogen zu fliegen
    const haengt = !!v?.eigen && !!v.taste && faehigkeit(e, v.taste, v.verwandelt).bausteine.some((b) => b.art === 'sprung' && b.weite === 0);
    // Ein Wurf beginnt auf Armhöhe
    const oben = aufDerPalme(e, takt + anteil);
    if (oben) this.hoehe = oben.hoch;
    else if (v && haengt) this.hoehe = v.hoch * THREE.MathUtils.smoothstep(t, 0, 0.17) * (1 - THREE.MathUtils.smoothstep(t, 0.87, 1));
    else if (v) this.hoehe = 4 * t * (1 - t) * v.hoch + (geworfen ? this.wurfhoehe * (1 - t) : 0);
    else if (heber) this.hoehe = 0.35 * this.aufArm + (UEBERKOPF - 0.35) * hub;
    else this.hoehe = getragen ? ARM.hoch * this.aufArm : Math.max(0, this.hoehe - dt * 12);
    if (getragen) this.wurfhoehe = this.hoehe;
    const vorn = (heber ? 1.05 * (1 - hub) : ARM.vorn) * this.aufArm;
    this.ansicht.wurzel.position.set(this.ort.x + e.blickX * vorn, this.hoehe, this.ort.z + e.blickZ * vorn);
    this.hantel.visible = !!heber && this.sichtbar;
    // Sobald das Hütchen über ihr steht, ist von der Figur nichts mehr zu sehen, auch nicht der Ring am Boden
    this.unterHut = hat(e, 'huetchen') && lebt(e) ? this.unterHut + dt : 0;
    this.ansicht.wurzel.visible = this.sichtbar && !this.versteckt;
    for (const m of [this.ring.netz, this.fleck]) m.position.y = 0.033 - this.hoehe;
    // Im Portal ist nur ein Lichtball unterwegs, den malt `Spiel`
    const imPortal = !!v?.portal;
    this.ring.netz.visible = lebt(e) && !getragen && !imPortal;
    this.fleck.visible = !getragen && !imPortal;
    const betaeubt = hat(e, 'betaeubt');
    const verwirrt = hat(e, 'verwirrt');
    const heim = hat(e, 'heimwaerts');
    const betoert = hat(e, 'betoert');
    this.laeuft = kaempft && lebt(e) && (e.weg.length > 0 || verwirrt || heim || betoert) && !e.handlung && !v && laufTempo(e) > 0;
    const imKart = (taste: Ausloesetaste, verwandelt: boolean) => faehigkeit(e, taste, verwandelt).bausteine.some((b) => b.art === 'sprung' && b.imKart);
    this.rast = !!v?.eigen && !!v.taste && imKart(v.taste, v.verwandelt);
    // Schon beim Ausholen sitzt sie drin
    const steigtEin = e.handlung?.art === 'faehigkeit' && imKart(e.handlung.taste, e.handlung.verwandelt);
    // Gaststars stehen nicht in der Liste der Einheiten
    const urheber = (art: Zustandsart) => {
      const von = stand.einheiten.find((u) => u.id === e.zustaende.find((z) => z.art === art)!.von);
      return von ? championNach(von.champion) : null;
    };
    const betaeubung = betaeubt ? urheber('betaeubt')?.betaeubungszeichen : undefined;
    // Kurz vor Schluss geht der Stempel hoch, damit er genau mit dem Strich aufsetzt
    const gleich = !!e.abschluss && e.abschluss.bis - takt <= 17;
    if (gleich && !this.stempelt && !e.handlung && lebt(e)) this.ansicht.ausholen('abschluss', 0.28);
    this.stempelt = gleich;
    const zaehlt = stand.flaechen.find((f) => f.von === e.id && faehigkeit(e, f.taste, f.verwandelt).bewegung === 'zaehlen');
    // Getragen liegt sie quer vor dem anderen
    const seitenwechsel = kampfdaten(e).passive.art === 'extreme' && takt < e.passiv.bis;
    // Im Kreuzhang dreht er sich zur Kamera
    const blick = haengt ? { x: 0, z: 1 } : heber || e.traegt ? stemmblick(e) : { x: e.blickX, z: e.blickZ };
    this.ansicht.aktualisieren(dt, getragen ? blick.z : blick.x, getragen ? -blick.x : blick.z, {
      laeuft: this.laeuft, tempo: laufTempo(e), imBusch: !!e.busch, gefallen: !lebt(e), betaeubt, ausgerutscht: betaeubung === 'tropfen' && !getragen,
      wirbelt: hat(e, 'unaufhaltsam') && !v, verlangsamt: hat(e, 'verlangsamt'),
      pause: kaempft && machtPause(stand, e), faehrt: e.spur !== null || this.rast || steigtEin, rast: this.rast,
      traegt: e.traegt !== null, getragen, verwirrt, fliegt: geworfen && lebt(e) ? t : null, siegt: stand.kampf.phase === 'vorbei' && stand.kampf.sieger === e.team,
      verwandelt: hat(e, 'verwandelt'), ausgerastet: hat(e, 'ausgerastet'), getarnt: hat(e, 'getarnt'), puls: pulsdaten(e) ? e.mana / e.werte.mana : 0, arbeitet: false, rechnet: !!e.abschluss, ass: assBereit(e),
      qBereit: takt >= e.bereitAb.q, wBereit: takt >= e.bereitAb.w, springt: !!v?.eigen, sprungtaste: v?.eigen ? v.taste : null, sprungzeit: t, oben: !!oben?.sitzt,
      seite: seitenwechsel ? e.passiv.zaehler : 0, geladen: !!ladungsdaten(stand, e), zaehlt: zaehlt ? 4 - zaehlt.wellen : 0,
      moderiert: stand.flaechen.some((f) => f.von === e.id && faehigkeit(e, f.taste, f.verwandelt).bewegung === 'vortragen'),
      schnarcht: stand.flaechen.some((f) => f.von === e.id && faehigkeit(e, f.taste, f.verwandelt).bewegung === 'schnarchen'),
      zugedeckt: e.zustaende.some((z) => z.art === 'abwehr' && z.von === e.id), wuetend: hat(e, 'stark'),
    });
    const geblendet = hat(e, 'geblendet');
    // Im Klohäuschen kann niemand etwas tun, ihm aber auch niemand etwas
    const imKlo = betaeubt && hat(e, 'unverwundbar') && lebt(e);
    this.kloSeit = imKlo ? this.kloSeit + dt : 0;
    this.klo.visible = imKlo;
    this.ansicht.verstecken(this.kloSeit > 0.12 || imPortal);
    if (imKlo) {
      const gross = Math.min(1, this.kloSeit / 0.14);
      this.klo.scale.set(1, gross * (1 + 0.12 * Math.max(0, Math.sin(this.kloSeit * 18)) * Math.exp(-this.kloSeit * 9)), 1);
      // Die Tür zeigt immer schräg zur Kamera
      this.klo.rotation.y = 0.3 - this.ansicht.wurzel.rotation.y;
      this.klo.rotation.z = Math.sin(this.kloSeit * 21) * 0.05 * Math.exp(-((this.kloSeit % 0.9) * 6));
    }
    this.sterne.visible = (betaeubt || geblendet || betoert) && lebt(e) && !imKlo;
    if (this.sterne.visible) {
      const form = betaeubung === 'fragezeichen' ? fragezeichen : betaeubung === 'tropfen' ? tropfen : betoert && !betaeubt ? herz : stern;
      this.gelb.color.set(form === tropfen ? 0x9fe2ff : form === herz ? 0xff4f86 : betaeubt && form === stern ? 0xffe25a : 0xffffff);
      for (const s of this.sterne.children as THREE.Mesh[]) {
        s.geometry = form;
        // Fragezeichen und Herzen drehen sich mit, damit sie immer lesbar nach vorn zeigen
        s.rotation.y = form !== fragezeichen && form !== herz ? 0 : -this.sterne.rotation.y - this.ansicht.wurzel.rotation.y;
      }
    }
    this.sterne.rotation.y = this.zeit * (betaeubt ? 4 : 5);
    // Eiszacken schießen schnell aus dem Boden und schrumpfen langsam weg, Schokolade ebenso
    const fest = hat(e, 'verwurzelt');
    if (fest) {
      const von = urheber('verwurzelt');
      const art: Fesselart = this.geklebt ? 'klebeband' : !von ? 'parkkralle' : von.fesselzeichen ?? 'eis';
      [this.fessel.geometry, this.fessel.material] = FESSELN[art]();
      this.rollt = art === 'strohballen';
    } else this.geklebt = false;
    const gross = this.fessel.scale.y + ((fest ? 1 : 0) - this.fessel.scale.y) * (1 - Math.exp(-dt * (fest ? 22 : 7)));
    this.fessel.scale.setScalar(Math.max(0.01, gross));
    this.fessel.visible = gross > 0.03;
    // Der Strohballen rollt um die Füße, alles andere steht fest
    const [weit, um] = this.rollt ? [0.85, this.zeit * 3.2] : [0, 0];
    this.fessel.position.set(Math.sin(um) * weit, this.rollt ? 0.3 + Math.abs(Math.sin(this.zeit * 7)) * 0.12 : 0, Math.cos(um) * weit);
    this.fessel.rotation.set(this.rollt ? this.zeit * 9 : 0, this.rollt ? um + Math.PI / 2 : 0, 0, 'YXZ');
    this.tabelle.visible = verwirrt && lebt(e);
    this.tabelle.rotation.set(-0.12, Math.PI + Math.sin(this.zeit * 9) * 0.16, Math.sin(this.zeit * 7) * 0.08);
    // Der Bon wird länger und länger, bis er fällig ist
    const offen = stand.spaeter.filter((s) => s.ziel === e.id && s.zeichen === 'rechnung');
    this.bon.visible = offen.length > 0 && lebt(e);
    this.aufrecht.rotation.y = -this.ansicht.wurzel.rotation.y;
    const gewettet = stand.spaeter.find((s) => s.ziel === e.id && s.zeichen === 'wette');
    this.wette.visible = !!gewettet && lebt(e);
    if (gewettet) {
      // Zittert immer schneller und schrumpft, bis die Zeit um ist
      const reif = THREE.MathUtils.clamp((takt + anteil - gewettet.beginn) / (gewettet.faellig - gewettet.beginn), 0, 1);
      const rein = Math.min(1, (takt + anteil - gewettet.beginn) / 9);
      this.wette.position.set(-0.98, 2.2 + Math.sin(this.zeit * 4) * 0.05, 0.3);
      this.wette.rotation.set(Math.PI / 2 - 0.45, 0, Math.sin(this.zeit * (5 + reif * 20)) * (0.08 + reif * 0.14));
      this.wette.scale.setScalar(rein * (1.15 - 0.45 * reif));
    }
    const fleissig = e.zustaende.find((z) => z.art === 'fleissig');
    this.uhr.visible = !!fleissig && lebt(e);
    if (fleissig) {
      this.uhr.position.set(0.95, 2.3 + Math.sin(this.zeit * 5) * 0.04, 0.3);
      this.uhr.rotation.set(-0.5, 0, Math.sin(this.zeit * 38) * 0.05);
      // In den letzten Zehntelsekunden schrumpft sie weg
      this.uhr.scale.setScalar(1.1 * Math.min(1, Math.max(0.05, (fleissig.bis - takt) / 12)));
      this.zeiger[0].rotation.z = -this.zeit * 15;
      this.zeiger[1].rotation.z = -this.zeit * 1.25;
    }
    this.handy.visible = heim && lebt(e);
    if (this.handy.visible) {
      // Klingelt in Stößen und zappelt dabei
      const stoss = Math.max(0, Math.sin(this.zeit * 9));
      this.handy.position.set(-0.85, 2.35 + stoss * 0.07, 0.3);
      this.handy.rotation.set(-0.25, 0.25, 0.16 + Math.sin(this.zeit * 62) * 0.16 * stoss);
      this.handy.scale.setScalar(1.25 + stoss * 0.1);
    }
    if (this.bon.visible) {
      const s = offen[0];
      const reif = THREE.MathUtils.clamp((takt + anteil - s.beginn) / (s.faellig - s.beginn), 0, 1);
      this.bon.position.set(0.86, 2.55, 0.25);
      this.bon.scale.set(1.15, 0.25 + 1.05 * reif, 1);
      this.bon.rotation.set(-0.35, 0, Math.sin(this.zeit * (6 + reif * 16)) * (0.04 + reif * 0.07));
    }
    const gefiltert = lebt(e) && e.zustaende.some((z) => {
      const von = z.art === 'schild' && z.staerke > 0 && stand.einheiten.find((u) => u.id === z.von);
      return von && championNach(von.champion).schildzeichen === 'blumenkranz';
    });
    this.filter += (Number(gefiltert) - this.filter) * (1 - Math.exp(-dt * 14));
    this.kranz.visible = this.filter > 0.03;
    if (this.kranz.visible) {
      this.kranz.position.set(0, 1.12 + Math.sin(this.zeit * 3.4) * 0.025 + (1 - this.filter) * 0.4, 0);
      this.kranz.rotation.set(0.1, this.zeit * 0.9, Math.sin(this.zeit * 2.3) * 0.06);
      this.kranz.scale.setScalar(this.filter * 1.3);
    }
    // Nur wenn ein Champion sie gewittert hat, beim Fotografen riecht niemand etwas
    this.duft.visible = lebt(e) && e.zustaende.some((z) => z.art === 'gewittert' && z.von !== NIEMAND);
    if (this.duft.visible) {
      this.duft.children.forEach((n, i) => {
        // Jede Linie steigt für sich auf und fängt dann unten wieder an
        const lauf = (this.zeit * 0.75 + i * 0.37) % 1;
        n.position.y = 2.15 + lauf * 0.55;
        n.scale.set(1, 0.55 + 0.45 * Math.sin(lauf * Math.PI), 1);
        n.visible = lauf < 0.92;
      });
      this.duftstoff.opacity = 0.9;
    }
    const abwehr = hat(e, 'abwehr');
    const trotzt = hat(e, 'unverwundbar') && !imKlo;
    const soll = schild(e) > 0 || trotzt ? 1 : abwehr ? 0.8 : 0;
    this.schildMenge += (soll - this.schildMenge) * (1 - Math.exp(-dt * 12));
    this.huelle.visible = this.schildMenge > 0.02;
    this.blasenstoff.uniforms.uAlpha.value = this.schildMenge * (0.85 + Math.sin(this.zeit * 6) * 0.12);
    this.blasenstoff.uniforms.uFarbe.value.set(trotzt ? 0xffd23a : gefiltert ? 0xffa8d8 : schild(e) > 0 ? 0xbfe4ff : 0xffc860);
    // Manche Augments machen größer oder kleiner
    const s = this.ansicht.wurzel.scale;
    s.setScalar(s.x + (e.groesse - s.x) * (1 - Math.exp(-dt * 10)));
  }

  entsorgen(): void {
    this.blasenstoff.dispose();
    this.gelb.dispose();
    this.duftstoff.dispose();
    this.ansicht.entsorgen();
  }
}
