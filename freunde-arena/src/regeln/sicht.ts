import { type Punkt, type Vieleck, abstand, eintritt, streckeTrifft, tiefeAussen } from './geometrie';
import { type KartenDaten, umriss } from './karte';

/** So weit sieht jede Figur, gemessen von Mitte zu Mitte. Weiter als jeder normale Angriff, aber nur knapp ein Drittel der Karte. */
export const SICHTWEITE = 11;
/** Wer aus dem Nebel oder dem Gebüsch heraus trifft, ist so viele Sekunden zu sehen, samt einem kleinen Umkreis. */
export const VERRATEN = { dauer: 2, radius: 2.5 };

const blenden = new Map<string, Vieleck[]>();
/** Alles, was die Sicht verdeckt: Mauern, Säulen und Felsen. Über Wasser und Lava sieht man hinweg. */
export function sichtblenden(karte: KartenDaten): Vieleck[] {
  let b = blenden.get(karte.id);
  if (!b) blenden.set(karte.id, (b = karte.hindernisse.filter((h) => h.art !== 'becken').map(umriss)));
  return b;
}

/** Wer über eine Mauer springt, sieht hinüber und wird von beiden Seiten gesehen. Diese eine Mauer zählt dann nicht. */
const darin = (v: Vieleck, p: Punkt): boolean => p.x > v.minX && p.x < v.maxX && p.z > v.minZ && p.z < v.maxZ && tiefeAussen(v, p) < 0;

export function freierBlick(karte: KartenDaten, von: Punkt, nach: Punkt): boolean {
  return !sichtblenden(karte).some((v) => streckeTrifft(v, von, nach) && !darin(v, von) && !darin(v, nach));
}

/** Sieht jemand, der in `von` steht, die Stelle `p`? */
export const siehtHin = (karte: KartenDaten, von: Punkt, p: Punkt): boolean => abstand(von, p) <= SICHTWEITE && freierBlick(karte, von, p);

/**
 * Wie weit reicht der Blick in jede von `strahlen` Richtungen? Die Mauer, an der
 * er endet, gehört noch dazu, sonst läge ihre Vorderseite im Dunkeln.
 */
export function blickweiten(karte: KartenDaten, von: Punkt, strahlen: number, weiten: Float32Array): void {
  weiten.fill(SICHTWEITE);
  const ganz = 2 * Math.PI;
  for (const v of sichtblenden(karte)) {
    if (darin(v, von) || tiefeAussen(v, von) > SICHTWEITE) continue;
    // Nur die Strahlen, die das Hindernis überhaupt treffen können
    const mitte = Math.atan2((v.minZ + v.maxZ) / 2 - von.z, (v.minX + v.maxX) / 2 - von.x);
    let [links, rechts] = [0, 0];
    for (const p of v.punkte) {
      let w = Math.atan2(p.z - von.z, p.x - von.x) - mitte;
      if (w > Math.PI) w -= ganz;
      else if (w < -Math.PI) w += ganz;
      links = Math.min(links, w);
      rechts = Math.max(rechts, w);
    }
    for (let i = Math.floor(((mitte + links) / ganz) * strahlen); i <= Math.ceil(((mitte + rechts) / ganz) * strahlen); i++) {
      const w = (i / strahlen) * ganz;
      // Weit über das Hindernis hinaus, damit jeder Strahl auf der anderen Seite wieder herauskommt
      const fern = { x: von.x + Math.cos(w) * 60, z: von.z + Math.sin(w) * 60 };
      const hin = eintritt(v, von, fern);
      const heraus = hin && eintritt(v, fern, von);
      if (!hin || !heraus || hin.anteil * 60 > SICHTWEITE) continue;
      const nr = ((i % strahlen) + strahlen) % strahlen;
      weiten[nr] = Math.min(weiten[nr], (1 - heraus.anteil) * 60);
    }
  }
}
