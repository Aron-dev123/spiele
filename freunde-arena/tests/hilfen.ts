import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis, Steuerung } from '../src/regeln/typen';

export function einzelspiel(startwert = 1): Simulation {
  return Simulation.neu({
    startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'julian', steuerung: 'mensch' }],
  });
}

/**
 * Kampf auf freiem Feld: Die Klassen stehen in Paaren als Team 0 und Team 1.
 * Alle Figuren gehören dem Menschen, tun also nur, was der Test befiehlt.
 */
export const VON_KLASSE = { magier: 'julian', kaempfer: 'heiko', schuetze: 'joel', tank: 'tim' } as const;
const ZWEITE = { magier: 'j', kaempfer: 'meggl', schuetze: 'bastue', tank: 'kev' } as const;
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
