import { kaempfer } from './kaempfer';
import { magier } from './magier';
import { schuetze } from './schuetze';
import { tank } from './tank';

/** Vier Klassen zum Ausprobieren, bis die Freunde eigene Fähigkeiten haben. */
export const TESTKLASSEN = { magier, kaempfer, schuetze, tank } as const;
export type Testklasse = keyof typeof TESTKLASSEN;
