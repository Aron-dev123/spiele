import * as THREE from 'three';
import type { Faehigkeit, FlaechenDaten, Form } from '../../daten/faehigkeiten';
import type { Punkt } from '../../regeln/geometrie';
import { begrenzt, flugbahn } from '../../regeln/kampf';
import type { Navigation } from '../../regeln/navigation';
import { TEAMFARBEN } from './farben';
import { blickfeld } from './blickfeld';

const ebene = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const VERTEX = 'varying vec2 vP; void main() { vP = vec2(uv.x * 2. - 1., 1. - uv.y * 2.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/** Bodenzeichen: Kreis, Kegel oder Linie. In der Ebene zeigt +y in Blickrichtung (Kegel und Linie). */
function zeichen(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(ebene, new THREE.ShaderMaterial({
    uniforms: {
      uFarbe: { value: new THREE.Color() }, uForm: { value: 0 }, uHalb: { value: 1 }, uRadius: { value: 1 }, uFeind: { value: 0 },
      uFuellung: { value: 0 }, uFlaeche: { value: 0.16 }, uAlpha: { value: 1 }, uZeit: { value: 0 }, uLang: { value: 1 },
    },
    vertexShader: VERTEX,
    fragmentShader: `varying vec2 vP; uniform vec3 uFarbe;
      uniform float uForm, uHalb, uRadius, uFeind, uFuellung, uFlaeche, uAlpha, uZeit, uLang;
      void main() {
        float px = uRadius, r = length(vP), innen, rand;
        if (uForm < 1.5) {
          float d = (1. - r) * px;                       // Abstand zum Kreisrand in Metern
          if (uForm > .5) {
            float w = abs(atan(vP.x, vP.y));
            d = min(d, (uHalb - w) * r * px);
          }
          innen = smoothstep(0., .04, d); rand = innen * (1. - smoothstep(.07, .13, d));
        } else {
          // Linie: vP.y läuft von -1 (Figur) bis 1 (Ende), Spitze wie ein Pfeil
          float laengs = (1. - vP.y) * .5 * uLang, quer = (1. - abs(vP.x)) * px;
          float d = min(quer, laengs - abs(vP.x) * px * .8);
          innen = smoothstep(0., .04, d) * smoothstep(0., .9, (vP.y + 1.) * .5 * uLang);
          rand = innen * (1. - smoothstep(.06, .12, d)); r = (vP.y + 1.) * .5;
        }
        float voll = uFuellung > 0. ? step(r, uFuellung) * .3 + (1. - smoothstep(0., .05, abs(r - uFuellung))) * .5 : 0.;
        float streifen = uFeind * step(.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 22. - uZeit * .6)) * .14;
        float a = innen * (uFlaeche + voll + streifen) + rand * .95;
        gl_FragColor = vec4(uFarbe, min(1., a) * uAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  m.renderOrder = 2;
  m.visible = false;
  return m;
}

function formen(netz: ReturnType<typeof zeichen>, form: Form, ort: Punkt, r: Punkt, hoehe: number): void {
  const u = netz.material.uniforms;
  u.uForm.value = form.art === 'kegel' ? 1 : 0;
  u.uHalb.value = form.art === 'kegel' ? ((form.grad / 2) * Math.PI) / 180 : 4;
  u.uRadius.value = form.radius;
  netz.position.set(ort.x, hoehe, ort.z);
  netz.scale.set(form.radius * 2, 1, form.radius * 2);
  netz.rotation.y = Math.atan2(r.x, r.z);
}

/** Pfeil am Boden von einem Punkt zum anderen, `halb` ist die halbe Breite. */
function strecke(netz: ReturnType<typeof zeichen>, a: Punkt, b: Punkt, halb: number): void {
  const lang = Math.hypot(b.x - a.x, b.z - a.z);
  const u = netz.material.uniforms;
  u.uForm.value = 2;
  u.uRadius.value = halb;
  u.uLang.value = lang;
  netz.visible = true;
  netz.position.set((a.x + b.x) / 2, 0.06, (a.z + b.z) / 2);
  netz.scale.set(halb * 2, 1, lang);
  netz.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
}

/** Zeigt angekündigte und wirkende Flächen. Die Füllung erreicht den Rand im Moment des Treffers. */
export class Flaechenbilder {
  readonly gruppe = new THREE.Group();
  private readonly frei: ReturnType<typeof zeichen>[] = [];
  private readonly benutzt = new Map<string, ReturnType<typeof zeichen>>();
  private readonly gesehen = new Set<string>();

  beginnen(): void {
    this.gesehen.clear();
  }

  zeigen(
    id: string, d: Pick<FlaechenDaten, 'form'>, ort: Punkt, richtung: Punkt, fuellung: number, farbe: number, feind: boolean, zeit: number, alpha = 1,
  ): void {
    let n = this.benutzt.get(id);
    if (!n) {
      n = this.frei.pop() ?? zeichen();
      this.gruppe.add(n);
      this.benutzt.set(id, n);
    }
    this.gesehen.add(id);
    n.visible = true;
    formen(n, d.form, ort, richtung, feind ? 0.055 : 0.05);
    const u = n.material.uniforms;
    u.uFarbe.value.set(farbe);
    u.uFeind.value = feind ? 1 : 0;
    u.uFuellung.value = fuellung;
    u.uZeit.value = zeit;
    u.uAlpha.value = alpha;
  }

  beenden(): void {
    for (const [id, n] of this.benutzt) {
      if (this.gesehen.has(id)) continue;
      n.visible = false;
      this.benutzt.delete(id);
      this.frei.push(n);
    }
  }
}

/** Zeigt vor dem Auslösen, wohin eine Fähigkeit geht. */
export class Zielanzeige {
  readonly gruppe = new THREE.Group();
  private readonly reichweite = zeichen();
  private readonly form = zeichen();
  /** Weitere Stellen, an denen etwas aufprallt, oder der Weg nach einem Abpraller. */
  private readonly weitere = [zeichen(), zeichen(), zeichen()];

  constructor() {
    this.gruppe.add(this.reichweite, this.form, ...this.weitere);
    for (const n of [this.reichweite, this.form]) {
      n.material.uniforms.uFarbe.value.set(TEAMFARBEN.ich);
    }
    this.reichweite.material.uniforms.uFlaeche.value = 0.03;
    this.reichweite.material.uniforms.uAlpha.value = 0.55;
  }

  verbergen(): void {
    this.reichweite.visible = this.form.visible = false;
    for (const n of this.weitere) n.visible = false;
  }

  /** Wie weit ein normaler Angriff reicht, solange A gedrückt ist. */
  angriff(von: Punkt, reichweite: number): void {
    this.verbergen();
    this.reichweite.visible = true;
    formen(this.reichweite, { art: 'kreis', radius: reichweite }, von, { x: 0, z: 1 }, 0.04);
  }

  zeigen(f: Faehigkeit, von: Punkt, maus: Punkt, bereit: boolean, navigation: Navigation): void {
    this.verbergen();
    const b = f.bausteine.find((x) => x.art !== 'selbst' && x.art !== 'partner' && x.art !== 'erstattung');
    // Ohne Ziel zählt nur, wie weit es reicht: bis zum Partner, bei Janko bis zum letzten Gegner, den er noch riecht
    const umkreis = b ? (b.art === 'wittern' || b.art === 'abschluss' ? b.radius : 0) : Math.max(0, ...f.bausteine.map((x) => (x.art === 'partner' ? x.radius : 0)));
    if (umkreis) {
      this.reichweite.visible = true;
      formen(this.reichweite, { art: 'kreis', radius: umkreis }, von, { x: 0, z: 1 }, 0.04);
    }
    if (!b) return;
    const d = Math.hypot(maus.x - von.x, maus.z - von.z) || 1;
    const r = { x: (maus.x - von.x) / d, z: (maus.z - von.z) / d };
    const farbe = bereit ? TEAMFARBEN.ich : 0xa8a0a8;
    this.form.material.uniforms.uFarbe.value.set(farbe);
    this.form.visible = true;
    const flaeche = b.art === 'flaeche' ? b : b.art === 'sprung' ? b.landung : b.art === 'abschluss' ? b.ziel : undefined;
    if (b.art === 'packen') formen(this.form, { art: 'kegel', radius: b.weite, grad: b.grad }, von, r, 0.06);
    else if (b.art === 'gruppe' || b.art === 'huetchen') {
      // Es trifft den Gegner, der dem Mauszeiger am nächsten ist. Der kleine Kreis sagt, wo gesucht wird
      formen(this.form, { art: 'kreis', radius: 0.8 }, begrenzt(von, maus, b.weite, r), r, 0.06);
      this.reichweite.visible = true;
      formen(this.reichweite, { art: 'kreis', radius: b.weite }, von, r, 0.04);
    } else if (flaeche) {
      const amZiel = f.reichweite > 0;
      formen(this.form, flaeche.form, amZiel ? begrenzt(von, maus, f.reichweite, r) : von, r, 0.06);
      if (amZiel) {
        this.reichweite.visible = true;
        formen(this.reichweite, { art: 'kreis', radius: f.reichweite }, von, r, 0.04);
      }
    } else if (b.art === 'huepfer') {
      const erster = begrenzt(von, maus, f.reichweite, r);
      formen(this.form, b.flaeche.form, erster, r, 0.06);
      for (const [i, n] of this.weitere.slice(0, b.spruenge).entries()) {
        n.material.uniforms.uFarbe.value.set(farbe);
        n.material.uniforms.uAlpha.value = 0.75 - i * 0.2;
        n.visible = true;
        formen(n, b.flaeche.form, { x: erster.x + r.x * b.weite * (i + 1), z: erster.z + r.z * b.weite * (i + 1) }, r, 0.055);
      }
      this.reichweite.visible = true;
      formen(this.reichweite, { art: 'kreis', radius: f.reichweite }, von, r, 0.04);
    } else if (b.art === 'versetzen') {
      formen(this.form, { art: 'kreis', radius: 0.6 }, begrenzt(von, maus, b.weite, r), r, 0.06);
      this.reichweite.visible = true;
      formen(this.reichweite, { art: 'kreis', radius: b.weite }, von, r, 0.04);
    } else if (b.art === 'geschoss' && b.faecher) {
      formen(this.form, { art: 'kegel', radius: b.reichweite, grad: b.faecher + 6 }, von, r, 0.06);
    } else if (b.art === 'geschoss' && b.prallt) {
      // Der Weg samt Abprallern. Jedes Stück ist etwas blasser als das davor
      const bahn = flugbahn(navigation, von, r, b);
      for (const [i, n] of [this.form, ...this.weitere].entries()) {
        if (i + 1 >= bahn.length) break;
        n.material.uniforms.uFarbe.value.set(farbe);
        n.material.uniforms.uAlpha.value = i ? 0.85 - i * 0.17 : 1;
        strecke(n, bahn[i], bahn[i + 1], b.radius + 0.25);
      }
    } else if (b.art === 'geschoss' || b.art === 'sprung') {
      const lang = b.art === 'geschoss' ? b.reichweite : b.bisZiel ? Math.min(b.weite, Math.max(1.5, d)) : b.weite;
      const halb = b.art === 'geschoss' ? b.radius + 0.25 : b.imKart ? 0.85 : 0.5;
      const ende = { x: von.x + r.x * lang, z: von.z + r.z * lang };
      strecke(this.form, von, ende, halb);
      if (b.art === 'geschoss' && b.platzt) {
        // Hier geht der Koffer spätestens auf
        const n = this.weitere[0];
        n.material.uniforms.uFarbe.value.set(farbe);
        n.material.uniforms.uAlpha.value = 0.75;
        n.visible = true;
        formen(n, b.platzt.form, ende, r, 0.055);
      }
    } else this.form.visible = false;
  }
}

/** Kurzlebige Effekte am Boden: Druckwelle und Schweif eines Hiebs. */
export class Wellenbilder {
  readonly gruppe = new THREE.Group();
  private readonly teile: { netz: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; alter: number; dauer: number }[] = [];
  private naechstes = 0;

  constructor() {
    for (let i = 0; i < 14; i++) {
      const netz = new THREE.Mesh(ebene, new THREE.ShaderMaterial({
        uniforms: { uFarbe: { value: new THREE.Color() }, uT: { value: 0 }, uHieb: { value: 0 }, uHalb: { value: 1 }, uSchweif: { value: 1.5 } },
        vertexShader: VERTEX,
        fragmentShader: `varying vec2 vP; uniform vec3 uFarbe; uniform float uT, uHieb, uHalb, uSchweif;
          void main() {
            float r = length(vP), aus = 1. - uT, a;
            if (r > 1.) discard;
            if (uHieb > 1.5) {
              // Lichtkegel: einmal hell, dann weich aus
              float w = atan(vP.x, vP.y);
              a = smoothstep(0., .1, (uHalb - abs(w)) * r) * (.78 + .22 * sin(w * 34.)) * aus * aus * (1.15 - .75 * r) * smoothstep(0., .04, 1. - r) * smoothstep(0., .06, uT);
            } else if (uHieb > .5) {
              float w = atan(vP.x, vP.y), kopf = mix(-uHalb, uHalb + .5, 1. - pow(1. - uT, 2.2));
              float hinten = (kopf - w) / uSchweif;                 // 0 an der Klinge, 1 am Ende des Schweifs
              a = step(0., hinten) * pow(max(0., 1. - hinten), 1.6) * step(abs(w), uHalb);
              a *= smoothstep(.42, .88, r) * (1. - smoothstep(.93, 1., r)) * smoothstep(0., .25, aus);
            } else {
              float rad = 1. - pow(1. - uT, 2.6);
              a = (1. - smoothstep(0., .16, abs(r - rad * .93))) * aus + (1. - smoothstep(0., rad, r)) * aus * aus * .55;
            }
            gl_FragColor = vec4(uFarbe, 1.);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a * .85, a * .3);
          }`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      }));
      netz.renderOrder = 5;
      netz.visible = false;
      this.gruppe.add(netz);
      this.teile.push({ netz, alter: 1, dauer: 1 });
    }
  }

  leeren(): void {
    for (const t of this.teile) t.netz.visible = false;
  }

  zeigen(ort: Punkt, radius: number, farbe: number, dauer: number, o: { hoehe?: number; hiebGrad?: number; lichtGrad?: number; richtung?: Punkt } = {}): void {
    if (!blickfeld.ort(ort.x, ort.z)) return;
    const t = this.teile[this.naechstes++ % this.teile.length];
    t.alter = 0;
    t.dauer = dauer;
    const u = t.netz.material.uniforms;
    u.uFarbe.value.set(farbe);
    u.uHieb.value = o.lichtGrad ? 2 : o.hiebGrad ? 1 : 0;
    u.uHalb.value = (((o.lichtGrad ?? o.hiebGrad ?? 360) / 2) * Math.PI) / 180;
    // Ein ganzer Wirbel zieht einen langen Schweif hinter sich her
    u.uSchweif.value = (o.hiebGrad ?? 0) > 300 ? 4.6 : 1.5;
    u.uT.value = 0;
    t.netz.position.set(ort.x, o.hoehe ?? 0.08, ort.z);
    t.netz.scale.set(radius * 2, 1, radius * 2);
    t.netz.rotation.y = o.richtung ? Math.atan2(o.richtung.x, o.richtung.z) : Math.random() * 6;
    t.netz.visible = true;
  }

  aktualisieren(dt: number): void {
    for (const t of this.teile) {
      if (!t.netz.visible) continue;
      t.alter += dt / t.dauer;
      t.netz.material.uniforms.uT.value = Math.min(1, t.alter);
      if (t.alter >= 1) t.netz.visible = false;
    }
  }
}
