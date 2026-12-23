// Kopiert das fertige Spiel an die Stelle, von der die Webseite es ausliefert:
// freunde-arena.html im Hauptordner. Hochgeladen wird dabei nichts.
import fs from 'node:fs';
import path from 'node:path';

const wurzel = path.resolve(import.meta.dirname, '..');
fs.copyFileSync(path.join(wurzel, 'dist/Freunde-Arena.html'), path.join(wurzel, '../freunde-arena.html'));
console.log('Kopiert nach freunde-arena.html im Hauptordner.');
