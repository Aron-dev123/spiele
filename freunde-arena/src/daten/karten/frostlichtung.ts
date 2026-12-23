import type { KartenDaten } from '../../regeln/karte';
import { achteck, gedreht, paar, start, wall } from './hilfen';

/** Verschneite Lichtung mit viel Gebüsch und zwei offenen Eislöchern. Wer schleicht, ist hier im Vorteil. */
export const frostlichtung: KartenDaten = {
  id: 'frostlichtung', stil: 'frost', name: 'Frostlichtung',
  beschreibung: 'Tiefer Schnee, zwei Eislöcher und überall Gebüsch zum Verstecken.',
  grenze: achteck(17.5, 13, 6),
  hindernisse: [
    ...gedreht({ art: 'becken' as const, id: 'eisloch', x: -5.6, z: 5.6, radiusX: 4, radiusZ: 2, grad: -28 }),
    ...gedreht(wall('eiswand', -7.4, -4.6, 4, 58)),
    ...gedreht({ art: 'saeule' as const, id: 'eiszapfen', x: 3.6, z: 3, radius: 0.9 }),
    ...gedreht({ art: 'fels' as const, id: 'eisblock', x: 13.4, z: -6.6, breite: 3.6, tiefe: 2.4, grad: -40 }),
  ],
  buesche: [
    ...gedreht({ id: 'mitte', x: -3.6, z: -1.4, radiusX: 1.1, radiusZ: 2, grad: 20 }),
    ...gedreht({ id: 'nord', x: -1.6, z: -9.6, radiusX: 3.4, radiusZ: 1.3, grad: 0 }),
    ...gedreht({ id: 'ufer', x: -10.6, z: 3.2, radiusX: 1.2, radiusZ: 2.3, grad: 0 }),
    ...gedreht({ id: 'ecke', x: -11.4, z: -8.2, radiusX: 2.4, radiusZ: 1.1, grad: 45 }),
  ],
  beete: [...paar(2.6, -10.8), ...paar(9.2, 0.4)],
  knallerbsen: paar(-5.4, 9),
  portale: [paar(-9.8, 9.6), paar(-3.6, -11.4)],
  startfelder: start(15),
};
