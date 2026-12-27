// Legt das fertige Spiel als eine Datei „Arena-2.0.html“ in dist/ ab und
// hängt die Lizenztexte der eingebauten Schriften und Bibliotheken an.
import fs from 'node:fs';
import path from 'node:path';

const wurzel = path.resolve(import.meta.dirname, '..');
const ziel = path.join(wurzel, 'dist/Arena-2.0.html');
// meshoptimizer kommt als Beigabe von Three.js ins Spiel, idb als Beigabe von Firebase. Firebase liegt sein
// Lizenztext (Apache 2.0) nicht bei, TypeScript hat genau denselben dabei
const lizenzen = [['three', 'LICENSE'], ['meshoptimizer', 'LICENSE.md'], ['@fontsource-variable/grenze-gotisch', 'LICENSE'], ['@fontsource/alegreya-sans', 'LICENSE'], ['idb', 'LICENSE'], ['typescript', 'LICENSE', 'firebase, Copyright Google LLC']]
  .map(([p, datei, name = p]) => `${name}\n\n${fs.readFileSync(path.join(wurzel, 'node_modules', p, datei), 'utf8').trim()}`)
  .join('\n\n\n');
// Zwei Bindestriche hintereinander sind in HTML-Kommentaren nicht erlaubt
const kommentar = `\n<!-- Modelle und Animationen: KayKit von Kay Lousberg, CC0 1.0\n\n${lizenzen.replace(/-{2,}/g, '')}\n-->\n`;
fs.writeFileSync(ziel, fs.readFileSync(path.join(wurzel, 'dist/index.html'), 'utf8') + kommentar);
fs.rmSync(path.join(wurzel, 'dist/index.html'));
console.log(`\nFertig: dist/Arena-2.0.html (${(fs.statSync(ziel).size / 1024 / 1024).toFixed(1)} MB). Per Doppelklick starten.`);
