import type { Busch, Hindernis, KartenDaten } from '../../regeln/karte';
import { gedreht, paar, start } from './hilfen';

/** Der Herbsthof: verfallener Burghof im Herbstwald, ausgewogen mit Mauern, Säulen und Gebüsch. */
const hindernisse: Hindernis[] = [
  // Schräge Mauer vor jeder Startseite
  ...gedreht<Hindernis>({ art: 'mauer', id: 'schraeg', x: -8.6, z: -3.4, laenge: 6, grad: 62, teile: ['rissig', 'auslauf-rechts'] }),
  // Winkel aus zwei Mauern, darin ein Gebüsch
  ...gedreht<Hindernis>({ art: 'mauer', id: 'winkel-lang', x: -3.6, z: 8.2, laenge: 8, grad: 0, teile: ['ganz', 'halb', 'auslauf-rechts'] }),
  ...gedreht<Hindernis>({ art: 'mauer', id: 'winkel-kurz', x: -7.1, z: 6.2, laenge: 4, grad: 90, teile: ['ganz'] }),
  // Säulen am Mosaik
  ...gedreht<Hindernis>({ art: 'saeule', id: 'saeule', x: -3.4, z: -3.2, radius: 0.85 }),
  // Felsen am Rand
  ...gedreht<Hindernis>({ art: 'fels', id: 'fels', x: 13.2, z: 5.2, breite: 4.6, tiefe: 2.6, grad: 35 }),
];

const buesche: Busch[] = [
  ...gedreht<Busch>({ id: 'winkel', x: -4.6, z: 6.3, radiusX: 2.1, radiusZ: 1.2, grad: 0 }),
  ...gedreht<Busch>({ id: 'rand', x: -10.8, z: -10.6, radiusX: 3.2, radiusZ: 1.3, grad: 45 }),
];

const D = 12 / Math.SQRT2;

export const herbsthof: KartenDaten = {
  id: 'herbsthof',
  stil: 'herbst',
  name: 'Herbsthof',
  beschreibung: 'Ein verfallener Burghof mitten im Herbstwald.',
  // Achteck: Kanten von 20, 12 und 12 Metern, passend zu den 4 Meter langen Brüstungen
  grenze: [
    { x: -10, z: -6 - D }, { x: 10, z: -6 - D }, { x: 10 + D, z: -6 }, { x: 10 + D, z: 6 },
    { x: 10, z: 6 + D }, { x: -10, z: 6 + D }, { x: -10 - D, z: 6 }, { x: -10 - D, z: -6 },
  ],
  hindernisse,
  buesche,
  beete: [...paar(4.5, -11.4), ...paar(11.6, -2.6)],
  knallerbsen: paar(9.2, 9.4),
  portale: [paar(-16.4, -6.2), paar(-12.6, 8.4)],
  startfelder: start(16),
};
