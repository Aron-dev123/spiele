/** Rechnen auf der Bodenebene: x zeigt nach rechts, z nach unten (zur Kamera). */
export interface Punkt {
  x: number;
  z: number;
}

/** Konvexes Vieleck mit vorberechneten Kanten. Die Normalen zeigen nach außen. */
export interface Vieleck {
  punkte: Punkt[];
  normalen: Punkt[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function abstand(a: Punkt, b: Punkt): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export function vieleck(punkte: Punkt[]): Vieleck {
  if (punkte.length < 3) throw new Error('Ein Vieleck braucht mindestens drei Punkte.');
  let flaeche = 0;
  for (let i = 0; i < punkte.length; i++) {
    const a = punkte[i];
    const b = punkte[(i + 1) % punkte.length];
    flaeche += a.x * b.z - b.x * a.z;
  }
  const p = (flaeche < 0 ? [...punkte].reverse() : punkte).map((q) => ({ x: q.x, z: q.z }));
  const normalen = p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    const l = abstand(a, b);
    if (l < 1e-9) throw new Error('Vieleck mit doppeltem Punkt.');
    return { x: (b.z - a.z) / l, z: -(b.x - a.x) / l };
  });
  for (let i = 0; i < p.length; i++) {
    const n = normalen[i];
    const m = normalen[(i + 1) % p.length];
    if (n.x * m.z - n.z * m.x < -1e-9) throw new Error('Das Vieleck ist nicht konvex.');
  }
  return {
    punkte: p,
    normalen,
    minX: Math.min(...p.map((q) => q.x)),
    maxX: Math.max(...p.map((q) => q.x)),
    minZ: Math.min(...p.map((q) => q.z)),
    maxZ: Math.max(...p.map((q) => q.z)),
  };
}

/** Rechteck mit Mittelpunkt, Seitenlängen und Drehung in Grad (gegen den Uhrzeigersinn von oben gesehen). */
export function rechteck(x: number, z: number, breite: number, tiefe: number, grad: number): Punkt[] {
  const w = (grad * Math.PI) / 180;
  const c = Math.cos(w);
  const s = Math.sin(w);
  return [
    [-breite / 2, -tiefe / 2],
    [breite / 2, -tiefe / 2],
    [breite / 2, tiefe / 2],
    [-breite / 2, tiefe / 2],
  ].map(([a, b]) => ({ x: x + a * c + b * s, z: z - a * s + b * c }));
}

export function regelmaessigesVieleck(x: number, z: number, radius: number, ecken: number): Punkt[] {
  return Array.from({ length: ecken }, (_, i) => {
    const w = ((i + 0.5) * 2 * Math.PI) / ecken;
    return { x: x + Math.cos(w) * radius, z: z + Math.sin(w) * radius };
  });
}

/**
 * Wie weit liegt der Punkt außerhalb? Positiv: außen (Abstand zur nächsten
 * Kantengeraden), negativ: innen.
 */
export function tiefeAussen(v: Vieleck, p: Punkt): number {
  let d = -Infinity;
  for (let i = 0; i < v.punkte.length; i++) {
    const n = v.normalen[i];
    const q = v.punkte[i];
    d = Math.max(d, n.x * (p.x - q.x) + n.z * (p.z - q.z));
  }
  return d;
}

/** Wo trifft die Strecke a–b ein Vieleck? `anteil` liegt zwischen 0 (bei a) und 1 (bei b), die Normale zeigt von der getroffenen Kante weg. */
export interface Aufprall {
  anteil: number;
  normale: Punkt;
}

const AN_DER_KANTE = 1e-9;

/** Trifft die Strecke a–b von außen auf das Vieleck? Wer schon darin ist oder nur daran entlangstreift, trifft nichts. */
export function eintritt(v: Vieleck, a: Punkt, b: Punkt): Aufprall | null {
  let [hinein, hinaus, kante] = [-1, Infinity, -1];
  for (let i = 0; i < v.punkte.length; i++) {
    const [n, q] = [v.normalen[i], v.punkte[i]];
    const da = n.x * (a.x - q.x) + n.z * (a.z - q.z);
    const db = n.x * (b.x - q.x) + n.z * (b.z - q.z);
    if (da > -AN_DER_KANTE) {
      if (db > -AN_DER_KANTE) return null;
      const t = Math.max(0, da) / (Math.max(0, da) - db);
      if (t > hinein) [hinein, kante] = [t, i];
    } else if (db > 0) hinaus = Math.min(hinaus, da / (da - db));
  }
  return kante >= 0 && hinein < hinaus ? { anteil: hinein, normale: v.normalen[kante] } : null;
}

/** Verlässt die Strecke a–b das Vieleck, in dem sie beginnt? Die Normale zeigt dann nach innen. */
export function austritt(v: Vieleck, a: Punkt, b: Punkt): Aufprall | null {
  let bester: Aufprall | null = null;
  for (let i = 0; i < v.punkte.length; i++) {
    const [n, q] = [v.normalen[i], v.punkte[i]];
    const da = n.x * (a.x - q.x) + n.z * (a.z - q.z);
    const db = n.x * (b.x - q.x) + n.z * (b.z - q.z);
    if (db <= AN_DER_KANTE || db <= da) continue;
    const anteil = Math.max(0, -da / (db - da));
    if (!bester || anteil < bester.anteil) bester = { anteil, normale: { x: -n.x, z: -n.z } };
  }
  return bester;
}

/**
 * Vergrößert ein Vieleck um `rand`. Ecken werden in Stücke von höchstens 45°
 * geteilt, damit Figuren eng und trotzdem rund um die Ecke laufen.
 */
export function aufblasen(v: Vieleck, rand: number): Vieleck {
  const neu: Punkt[] = [];
  const n = v.punkte.length;
  for (let i = 0; i < n; i++) {
    const a = v.normalen[(i + n - 1) % n];
    const b = v.normalen[i];
    const von = Math.atan2(a.z, a.x);
    let drehung = Math.atan2(b.z, b.x) - von;
    if (drehung < 0) drehung += 2 * Math.PI;
    if (drehung < 1e-6) continue;
    const stuecke = Math.max(1, Math.ceil(drehung / (Math.PI / 4) - 1e-6));
    const schritt = drehung / stuecke;
    const r = rand / Math.cos(schritt / 2);
    for (let k = 0; k < stuecke; k++) {
      const w = von + schritt * (k + 0.5);
      neu.push({ x: v.punkte[i].x + Math.cos(w) * r, z: v.punkte[i].z + Math.sin(w) * r });
    }
  }
  return vieleck(neu);
}

/** Verkleinert ein konvexes Vieleck um `rand` (für die Außengrenze der Karte). */
export function schrumpfen(v: Vieleck, rand: number): Vieleck {
  const n = v.punkte.length;
  const neu: Punkt[] = [];
  for (let i = 0; i < n; i++) {
    const a = v.normalen[(i + n - 1) % n];
    const b = v.normalen[i];
    const p = v.punkte[i];
    // Schnittpunkt der beiden nach innen verschobenen Kantengeraden
    const f = rand / (1 + a.x * b.x + a.z * b.z);
    neu.push({ x: p.x - (a.x + b.x) * f, z: p.z - (a.z + b.z) * f });
  }
  return vieleck(neu);
}

/** Läuft die Strecke a–b durch das Innere des Vielecks? Entlangstreifen zählt nicht. */
export function streckeTrifft(v: Vieleck, a: Punkt, b: Punkt): boolean {
  if (Math.max(a.x, b.x) <= v.minX || Math.min(a.x, b.x) >= v.maxX) return false;
  if (Math.max(a.z, b.z) <= v.minZ || Math.min(a.z, b.z) >= v.maxZ) return false;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let von = 0;
  let bis = 1;
  for (let i = 0; i < v.punkte.length; i++) {
    const n = v.normalen[i];
    const q = v.punkte[i];
    const zaehler = n.x * (q.x - a.x) + n.z * (q.z - a.z);
    const nenner = n.x * dx + n.z * dz;
    if (Math.abs(nenner) < 1e-12) {
      if (zaehler <= 1e-9) return false;
    } else if (nenner > 0) {
      bis = Math.min(bis, zaehler / nenner);
    } else {
      von = Math.max(von, zaehler / nenner);
    }
    if (von >= bis) return false;
  }
  return (bis - von) * Math.sqrt(dx * dx + dz * dz) > 1e-6;
}

export function naechsterPunktAufStrecke(a: Punkt, b: Punkt, p: Punkt): Punkt {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 < 1e-12 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return { x: a.x + dx * t, z: a.z + dz * t };
}

/** Schnittpunkt zweier Strecken oder null. */
export function streckenSchnitt(a: Punkt, b: Punkt, c: Punkt, d: Punkt): Punkt | null {
  const rx = b.x - a.x;
  const rz = b.z - a.z;
  const sx = d.x - c.x;
  const sz = d.z - c.z;
  const k = rx * sz - rz * sx;
  if (Math.abs(k) < 1e-12) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / k;
  const u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / k;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: a.x + rx * t, z: a.z + rz * t };
}
