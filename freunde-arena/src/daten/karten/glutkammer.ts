import type { KartenDaten } from '../../regeln/karte';
import { achteck, gedreht, paar, start, wall } from './hilfen';

/** Enge Gänge zwischen Basaltwänden, daneben Lava. Nahkämpfer erwischen hier jeden. */
export const glutkammer: KartenDaten = {
  id: 'glutkammer', stil: 'glut', name: 'Glutkammer',
  beschreibung: 'Enge Gänge zwischen Basaltwänden, links und rechts brodelt es.',
  grenze: achteck(17, 12, 4),
  hindernisse: [
    ...gedreht(wall('gang', -5.6, -4.4, 8, 0)),
    ...gedreht(wall('riegel', -8.4, 3, 4, 90)),
    ...gedreht(wall('zunge', -1.8, 6.4, 4, 0)),
    ...gedreht({ art: 'becken' as const, id: 'lava', x: -5.6, z: -8.6, radiusX: 3.4, radiusZ: 1.5, grad: 0 }),
    ...gedreht({ art: 'saeule' as const, id: 'basalt', x: 12.2, z: -6.4, radius: 0.9 }),
  ],
  buesche: [
    ...gedreht({ id: 'asche', x: -5.6, z: 9.4, radiusX: 2.6, radiusZ: 1.1, grad: 0 }),
    ...gedreht({ id: 'nische', x: -11.2, z: 3.4, radiusX: 1, radiusZ: 1.9, grad: 0 }),
  ],
  beete: [...paar(0, -8.8), ...paar(-12.4, -7.2)],
  knallerbsen: paar(-5.4, 1.4),
  portale: [paar(-10.6, -10), paar(-13.6, 8.2)],
  startfelder: start(14.6),
};
