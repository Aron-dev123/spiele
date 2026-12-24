// Legt das fertige Spiel als eine Datei „Freunde-Arena.html“ in dist/ ab und
// hängt die Lizenztexte der eingebauten Schriften und Bibliotheken an.
import fs from 'node:fs';
import path from 'node:path';

const wurzel = path.resolve(import.meta.dirname, '..');
const ziel = path.join(wurzel, 'dist/Freunde-Arena.html');
// meshoptimizer kommt als Beigabe von Three.js ins Spiel
const lizenzen = [['three', 'LICENSE'], ['meshoptimizer', 'LICENSE.md'], ['@fontsource-variable/grenze-gotisch', 'LICENSE'], ['@fontsource/alegreya-sans', 'LICENSE']]
  .map(([p, datei]) => `${p}\n\n${fs.readFileSync(path.join(wurzel, 'node_modules', p, datei), 'utf8').trim()}`)
  .join('\n\n\n');
// Zwei Bindestriche hintereinander sind in HTML-Kommentaren nicht erlaubt
const kommentar = `\n<!-- Modelle und Animationen: KayKit von Kay Lousberg, CC0 1.0\n\n${lizenzen.replace(/-{2,}/g, '')}\n-->\n`;
fs.writeFileSync(ziel, fs.readFileSync(path.join(wurzel, 'dist/index.html'), 'utf8') + kommentar);
fs.rmSync(path.join(wurzel, 'dist/index.html'));
console.log(`\nFertig: dist/Freunde-Arena.html (${(fs.statSync(ziel).size / 1024 / 1024).toFixed(1)} MB). Per Doppelklick starten.`);
