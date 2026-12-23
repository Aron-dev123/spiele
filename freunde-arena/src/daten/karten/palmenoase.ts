import type { KartenDaten } from '../../regeln/karte';
import { achteck, gedreht, paar, start } from './hilfen';

/** Weite Sandfläche mit wenig Deckung. Fernkämpfer haben freie Bahn, dafür sieht man jeden kommen. */
export const palmenoase: KartenDaten = {
  id: 'palmenoase', stil: 'oase', name: 'Palmenoase',
  beschreibung: 'Viel Sand, wenig Deckung und ein Wasserloch auf jeder Seite.',
  grenze: achteck(18, 13.6, 6),
  hindernisse: [
    ...gedreht({ art: 'becken' as const, id: 'wasserloch', x: 1.4, z: -8.6, radiusX: 3.8, radiusZ: 2.2, grad: 8 }),
    ...gedreht({ art: 'saeule' as const, id: 'palme', x: -7, z: -5.4, radius: 0.7 }),
    ...gedreht({ art: 'fels' as const, id: 'sandstein', x: -9.6, z: 6, breite: 3.4, tiefe: 2.2, grad: 25 }),
  ],
  buesche: [
    ...gedreht({ id: 'schilf', x: 6.8, z: -9.4, radiusX: 1.4, radiusZ: 1.8, grad: 0 }),
    ...gedreht({ id: 'rand', x: -13.4, z: 9, radiusX: 2.6, radiusZ: 1.1, grad: -40 }),
  ],
  beete: [...paar(-4, -11.4), ...paar(12.4, -4.4)],
  knallerbsen: paar(-2.6, -5),
  portale: [paar(-12.4, -9.6), paar(-16.4, 5.8)],
  startfelder: start(16),
};
