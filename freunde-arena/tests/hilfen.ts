import { Simulation } from '../src/regeln/simulation';

export function einzelspiel(startwert = 1): Simulation {
  return Simulation.neu({
    startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'aron', steuerung: 'mensch' }],
  });
}
