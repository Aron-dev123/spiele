import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Mitte des Kopfes in der Grundhaltung, alle Köpfe sind gleich gebaut. */
export const KOPFMITTE = new THREE.Vector3(0, 1.66, 0);
export const RAD = Math.PI / 180;

/** Abstand der Oberfläche von der Kopfmitte je Richtung. `seite`: 0 vorn, 90 links am Kopf, `hoch`: 90 ganz oben. */
export type Kopfform = (seite: number, hoch: number) => number;

const richtung = (seite: number, hoch: number): THREE.Vector3 =>
  new THREE.Vector3(Math.sin(seite * RAD) * Math.cos(hoch * RAD), Math.sin(hoch * RAD), Math.cos(seite * RAD) * Math.cos(hoch * RAD));

/**
 * Tastet einen Kopf ab: Strahlen von der Mitte nach außen, gemerkt wird der
 * äußerste Treffer. Darauf lassen sich Bärte und Mützen passgenau aufsetzen.
 */
export function kopfAbtasten(g: THREE.BufferGeometry, nimmt: (mitte: THREE.Vector3) => boolean): Kopfform {
  const S = 72;
  const H = 37;
  const werte = new Float32Array(S * H);
  const p = g.getAttribute('position');
  const ix = g.index!;
  const [a, b, c, m] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const strahl = new THREE.Ray(KOPFMITTE.clone());
  const treffer = new THREE.Vector3();
  const dreiecke: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i));
    b.fromBufferAttribute(p, ix.getX(i + 1));
    c.fromBufferAttribute(p, ix.getX(i + 2));
    if (nimmt(m.copy(a).add(b).add(c).divideScalar(3))) dreiecke.push([a.clone(), b.clone(), c.clone()]);
  }
  for (let h = 0; h < H; h++) {
    for (let s = 0; s < S; s++) {
      strahl.direction.copy(richtung(s * 5, h * 5 - 90));
      let weit = 0;
      for (const [x, y, z] of dreiecke) {
        if (strahl.intersectTriangle(x, y, z, false, treffer)) weit = Math.max(weit, treffer.distanceTo(KOPFMITTE));
      }
      werte[h * S + s] = weit || 0.5;
    }
  }
  return (seite, hoch) => {
    const x = (((seite % 360) + 360) % 360) / 5;
    const y = THREE.MathUtils.clamp((hoch + 90) / 5, 0, H - 1.001);
    const [s0, h0] = [Math.floor(x), Math.floor(y)];
    const w = (h: number, s: number) => werte[h * S + (s % S)];
    const u = x - s0;
    const v = y - h0;
    return (w(h0, s0) * (1 - u) + w(h0, s0 + 1) * u) * (1 - v) + (w(h0 + 1, s0) * (1 - u) + w(h0 + 1, s0 + 1) * u) * v;
  };
}

/** Ein Punkt der Schale: Richtung, Abstand über der Haut und Farbe. */
export interface Schalenpunkt {
  seite: number;
  hoch: number;
  dicke: number;
  farbe: THREE.Color;
}

/** Gitter aus `nu` mal `nv` Feldern. Felder, die ganz unter der Haut liegen, fallen weg. */
export function gitter(nu: number, nv: number, punkt: (u: number, v: number) => { ort: THREE.Vector3; farbe: THREE.Color; weg?: boolean }): THREE.BufferGeometry {
  const orte: number[] = [];
  const farben: number[] = [];
  const uv: number[] = [];
  const weg: boolean[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const p = punkt(i / nu, j / nv);
      orte.push(p.ort.x, p.ort.y, p.ort.z);
      farben.push(p.farbe.r, p.farbe.g, p.farbe.b);
      uv.push(i / nu, j / nv);
      weg.push(!!p.weg);
    }
  }
  const ix: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const [b, c, d] = [a + 1, a + nu + 1, a + nu + 2];
      if (weg[a] && weg[b] && weg[c] && weg[d]) continue;
      ix.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(orte, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** Rohr um eine Achse herum: Am Übergang vom letzten zum ersten Feld ist danach keine Kante mehr zu sehen. */
export function rundum(nu: number, nv: number, punkt: Parameters<typeof gitter>[2]): THREE.BufferGeometry {
  const g = gitter(nu, nv, punkt);
  const n = g.getAttribute('normal');
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let j = 0; j <= nv; j++) {
    const [p, q] = [j * (nu + 1), j * (nu + 1) + nu];
    a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize();
    n.setXYZ(p, a.x, a.y, a.z);
    n.setXYZ(q, a.x, a.y, a.z);
  }
  return g;
}

/** Schale über dem Kopf, zum Beispiel ein Bart. */
export function schale(form: Kopfform, nu: number, nv: number, punkt: (u: number, v: number) => Schalenpunkt): THREE.BufferGeometry {
  return gitter(nu, nv, (u, v) => {
    const p = punkt(u, v);
    return {
      ort: richtung(p.seite, p.hoch).multiplyScalar(form(p.seite, p.hoch) + p.dicke).add(KOPFMITTE), farbe: p.farbe, weg: p.dicke < -0.012,
    };
  });
}

export const aufKopf = (form: Kopfform, seite: number, hoch: number, dicke = 0): THREE.Vector3 =>
  richtung(seite, hoch).multiplyScalar(form(seite, hoch) + dicke).add(KOPFMITTE);

/** Gibt einer Form eine Farbe, unten etwas dunkler als oben, wie bei den gekauften Teilen. */
export function gefaerbt(g: THREE.BufferGeometry, farbe: THREE.ColorRepresentation, unten = 0.72): THREE.BufferGeometry {
  const teil = g.index ? g : g.clone();
  if (!teil.index) teil.setIndex([...Array(teil.getAttribute('position').count).keys()]);
  teil.computeBoundingBox();
  const { min, max } = teil.boundingBox!;
  const p = teil.getAttribute('position');
  const oben = new THREE.Color(farbe);
  const c = new THREE.Color();
  const werte = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = max.y - min.y > 1e-6 ? (p.getY(i) - min.y) / (max.y - min.y) : 1;
    c.copy(oben).multiplyScalar(unten + (1 - unten) * t).toArray(werte, i * 3);
  }
  teil.setAttribute('color', new THREE.BufferAttribute(werte, 3));
  teil.deleteAttribute('uv');
  return teil;
}

/** Fasst gefärbte Formen zu einem Netz zusammen. */
export function buendeln(teile: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(teile.map((t) => {
    for (const n of Object.keys(t.attributes)) if (!['position', 'normal', 'color'].includes(n)) t.deleteAttribute(n);
    return t;
  }));
  if (!g) throw new Error('Die Formen lassen sich nicht zusammenfassen.');
  return g;
}

/** Spitz zulaufende Haarsträhne von `von` in Richtung `nach`, in der Mitte gebogen. */
export function straehne(von: THREE.Vector3, nach: THREE.Vector3, breit: number, farbe: THREE.ColorRepresentation, bauch = new THREE.Vector3()): THREE.BufferGeometry {
  const mitte = von.clone().add(nach).multiplyScalar(0.5).add(bauch);
  const bogen = new THREE.QuadraticBezierCurve3(von, mitte, nach);
  const g = new THREE.TubeGeometry(bogen, 5, breit, 5);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 6) / 5;
    const m = bogen.getPoint(t);
    v.fromBufferAttribute(p, i).sub(m).multiplyScalar(t < 0.35 ? 1 : Math.max(0.04, 1 - ((t - 0.35) / 0.65) ** 1.4)).add(m);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return gefaerbt(g, farbe, 0.8);
}

/** Haarsträhne entlang mehrerer Punkte auf dem Kopf, zum Ende hin spitz. Kurze Strähnen kommen mit weniger Feldern aus. */
export function strang(orte: THREE.Vector3[], breit: number, farbe: number, [N, R]: [laengs: number, rund: number] = [16, 6]): THREE.BufferGeometry {
  const kurve = new THREE.CatmullRomCurve3(orte);
  const g = new THREE.TubeGeometry(kurve, N, breit, R);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (R + 1)) / N;
    const m = kurve.getPointAt(t);
    const dick = Math.min(1, 0.45 + t * 3) * Math.max(0.05, 1 - Math.max(0, (t - 0.45) / 0.55) ** 1.7);
    v.fromBufferAttribute(p, i).sub(m).multiplyScalar(dick).add(m);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return gefaerbt(g, farbe, 0.78);
}
