import '@fontsource-variable/grenze-gotisch/wght.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-800.css';
import './stil.css';
import * as THREE from 'three';
import { alleAugmentsPruefen } from './daten/augments';
import { alleChampionsPruefen } from './daten/champions';
import { alleGaestePruefen } from './daten/gaeste';
import { alleItemsPruefen } from './daten/items';
import { GRAFIKSTUFEN, type Grafikstufe, einstellungenLaden } from './spiel/einstellungen';
import { vereinfacherBereit } from './spiel/aussehen/vereinfachen';
import { modelleLaden } from './spiel/modelle';
import { Spiel } from './spiel/spiel';
import { zugangAbwarten } from './spiel/zugang';

const laden = document.querySelector<HTMLElement>('#laden')!;

async function los(): Promise<void> {
  await zugangAbwarten(laden);
  const fehler = [...alleChampionsPruefen(), ...alleItemsPruefen(), ...alleAugmentsPruefen(), ...alleGaestePruefen()];
  if (fehler.length) throw new Error(fehler.join('\n'));
  const einstellungen = einstellungenLaden();
  // ?grafik=niedrig in der Adresse erzwingt eine Stufe, falls das Bild gar nicht erst läuft
  const stufe = new URLSearchParams(location.search).get('grafik');
  if (stufe && stufe in GRAFIKSTUFEN) einstellungen.grafik = stufe as Grafikstufe;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: document.querySelector<HTMLCanvasElement>('#bild')!, antialias: true, powerPreference: 'high-performance',
    });
  } catch {
    throw new Error('Dein Browser kann gerade keine 3D-Grafik anzeigen. Schalte in den Browser-Einstellungen die Hardwarebeschleunigung ein und starte ihn neu.');
  }
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const balken = laden.querySelector<HTMLElement>('i')!;
  const modelle = await modelleLaden((a) => (balken.style.transform = `scaleX(${a * 0.85})`));
  await document.fonts.ready;
  await vereinfacherBereit;
  // Dem Browser Zeit geben, den Balken zu zeichnen, bevor der Aufbau rechnet
  await new Promise((r) => setTimeout(r, 30));
  const spiel = new Spiel(renderer, modelle, document.querySelector<HTMLElement>('#oberflaeche')!, einstellungen, !stufe);
  spiel.laufen();
  laden.classList.add('fertig');
  // Für Browsertests und Fehlersuche
  Object.assign(window, { arena: Object.assign(spiel, { THREE: { Raycaster: THREE.Raycaster } }) });
}

los().catch((e: unknown) => {
  console.error(e);
  laden.classList.add('fehler');
  laden.querySelector('p')!.textContent = e instanceof Error ? e.message : String(e);
});
