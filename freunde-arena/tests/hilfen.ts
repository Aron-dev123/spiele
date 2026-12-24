import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis, Steuerung } from '../src/regeln/typen';

export function einzelspiel(startwert = 1): Simulation {
  return Simulation.neu({
    startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'test-magier', steuerung: 'mensch' }],
  });
}

/**
 * Kampf auf freiem Feld: Die Klassen stehen in Paaren als Team 0 und Team 1.
 * Alle Figuren gehören dem Menschen, tun also nur, was der Test befiehlt.
 */
export const VON_KLASSE = { magier: 'test-magier', kaempfer: 'test-kaempfer', schuetze: 'test-schuetze', tank: 'test-tank' } as const;
const ZWEITE = { magier: 'test-magier-2', kaempfer: 'test-kaempfer-2', schuetze: 'test-schuetze-2', tank: 'test-tank-2' } as const;
export type K = keyof typeof VON_KLASSE;

export function kampf(plaetze: [platz: number, klasse: K, x: number, z: number][], steuerung: Steuerung = 'mensch', startwert = 1): Simulation {
  const benutzt = new Set<string>();
  const s = Simulation.neu({
    startwert, karte: 'herbsthof',
    belegung: plaetze.map(([platz, klasse]) => {
      const champion = benutzt.has(VON_KLASSE[klasse]) ? ZWEITE[klasse] : VON_KLASSE[klasse];
      benutzt.add(champion);
      return { platz, champion, steuerung };
    }),
  });
  plaetze.forEach(([, , x, z], i) => Object.assign(s.einheit(i)!, { x, z }));
  return s;
}

/** Rechnet weiter und sammelt alle Meldungen ein. */
export function weiter(s: Simulation, sekunden: number, erste: Befehl[] = []): Ereignis[] {
  const alle = [...s.schritt(erste)];
  for (let i = 1; i < Math.round(sekunden * 60); i++) alle.push(...s.schritt([]));
  return alle;
}

/** Sucht in den Bausteinen einer Fähigkeit eine Wirkung, auf die `passt` zutrifft. So hängen Tests nicht an Zahlen, die beim Angleichen wandern. */
export function wirkungAus<T extends object>(wo: unknown, passt: (w: Record<string, unknown>) => boolean): T {
  const suchen = (x: unknown): T | null => {
    if (!x || typeof x !== 'object') return null;
    if (passt(x as Record<string, unknown>)) return x as T;
    for (const y of Object.values(x)) {
      const da = suchen(y);
      if (da) return da;
    }
    return null;
  };
  const da = suchen(wo);
  if (!da) throw new Error('Diese Wirkung gibt es dort nicht.');
  return da;
}
export const zustandAus = (wo: unknown, art: string) => wirkungAus<{ dauer: number; staerke: number; macht?: number; jeVorrat?: number }>(wo, (w) => w.art === 'zustand' && w.zustand === art);
