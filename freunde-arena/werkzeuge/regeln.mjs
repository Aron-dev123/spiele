// Packt die Spielregeln samt Daten in eine Datei, damit Messungen ohne Browser und ohne Umwege rechnen.
// Etwa doppelt so schnell wie über den Entwicklungsserver, und alle Prozesse teilen sich das Ergebnis.
import { rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const WURZEL = fileURLToPath(new URL('..', import.meta.url));

/** Baut die Regeln und nennt den Ort der Datei. `alles` aufräumen, wenn die Messung fertig ist. */
export async function regelnPacken() {
  const ordner = `${WURZEL}node_modules/.messung/${process.pid}`;
  const eingang = '\0regeln-eingang';
  await build({
    root: WURZEL, configFile: false, logLevel: 'error',
    plugins: [{
      name: 'eingang',
      resolveId: (id) => (id === 'regeln-eingang' ? eingang : null),
      load: (id) => (id === eingang ? ['regeln/match', 'regeln/simulation', 'regeln/ausruestung', 'regeln/computer', 'regeln/kampf', 'daten/champions/index', 'daten/items/index', 'daten/augments/index', 'daten/karten/index', 'daten/ausruestung', 'daten/zauber']
        .map((d) => `export * from '/src/${d}.ts';`).join('\n') : null),
    }],
    build: { ssr: true, outDir: ordner, emptyOutDir: true, minify: false, target: 'es2023', rolldownOptions: { input: 'regeln-eingang', output: { entryFileNames: 'regeln.mjs' } } },
  });
  return { datei: pathToFileURL(`${ordner}/regeln.mjs`).href, weg: () => rm(ordner, { recursive: true, force: true }) };
}

/** Ändert Zahlen in den Daten, ohne Dateien anzufassen: `robin.werte.leben=1900`, `robin.faehigkeiten.q.abklingzeit*0.9` oder für Computerspieler `schwer.rueckzug=0`. */
export function verstellen(regeln, angaben) {
  for (const angabe of angaben) {
    const [, wer, pfad, art, wert] = /^([\w-]+)\.([\w.-]+?)([=*+])(-?[\d.]+)$/.exec(angabe) ?? [];
    if (!wer) throw new Error(`Das verstehe ich nicht: ${angabe}`);
    const teile = pfad.split('.');
    const letztes = teile.pop();
    let ziel = regeln.STUFEN[wer] ?? regeln.championNach(wer).kampf;
    for (const t of teile) ziel = ziel[t];
    if (typeof ziel?.[letztes] === 'boolean') {
      ziel[letztes] = wert === '1';
      continue;
    }
    // Anteile an der Stärke eines Treffers dürfen neu dazukommen, alles andere wäre ein Tippfehler
    const neu = art === '=' && ['angriff', 'macht', 'leben', 'zielleben'].includes(letztes) && typeof ziel?.grund === 'number';
    if (!neu && typeof ziel?.[letztes] !== 'number') throw new Error(`${angabe}: Da steht keine Zahl.`);
    ziel[letztes] = art === '=' ? Number(wert) : art === '*' ? ziel[letztes] * Number(wert) : ziel[letztes] + Number(wert);
  }
}
