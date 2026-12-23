import type { KartenDaten } from '../../regeln/karte';
import { achteck, gedreht, paar, start } from './hilfen';

/** Eine Insel in der Mitte, rundherum Wasser. Hinüber geht es nur über vier Stege oder durch ein Portal. */
export const seerosenteich: KartenDaten = {
  id: 'seerosenteich', stil: 'teich', name: 'Seerosenteich',
  beschreibung: 'Eine Insel mitten im Teich, vier Stege führen hinüber.',
  grenze: achteck(18, 13.6, 6.6),
  hindernisse: [
    ...gedreht({ art: 'becken' as const, id: 'teich-lang', x: -6.6, z: -4.9, radiusX: 4.6, radiusZ: 1.9, grad: 32 }),
    ...gedreht({ art: 'becken' as const, id: 'teich-kurz', x: 6.6, z: -4.9, radiusX: 4.6, radiusZ: 1.9, grad: -32 }),
    ...gedreht({ art: 'saeule' as const, id: 'laterne', x: 0, z: -9.8, radius: 0.6 }),
  ],
  buesche: [
    ...gedreht({ id: 'insel', x: -3.2, z: 2, radiusX: 1.2, radiusZ: 1.2, grad: 0 }),
    ...gedreht({ id: 'ufer', x: -9.8, z: -9.2, radiusX: 2.4, radiusZ: 1.1, grad: 35 }),
    ...gedreht({ id: 'bucht', x: 10.8, z: -8.2, radiusX: 1.9, radiusZ: 1.1, grad: -35 }),
  ],
  beete: [...paar(4.2, -11.2), ...paar(-13, 4)],
  knallerbsen: paar(3, 9.4),
  portale: [paar(-5, -11.4), paar(-15.2, -5.6)],
  startfelder: start(15.4),
};
