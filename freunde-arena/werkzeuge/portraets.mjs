// Malt die Porträts der Freunde: 3D-Figur aus dem Spiel fotografieren, farbiges Licht dahinter setzen,
// von einem Bildmodell auf dem eigenen Rechner übermalen lassen. Fotos werden nicht benutzt, nichts verlässt den Rechner.
//
// Aufruf:  npm run portraets -- kev,janko            (malt diese beiden neu, je nach Rechner Sekunden bis Minuten)
//          npm run portraets -- alle
//          npm run portraets -- kev --vorlage        (nur die Vorlage nach testbilder/, ohne Bildmodell)
//          npm run portraets -- packen <ordner>      (macht aus fertigen PNG-Bildern die Dateien fürs Spiel)
//
// Gebraucht wird die lokale Bildmaschine von Open Generative AI (stable-diffusion.cpp) mit dem Modell Z-Image Turbo.
//   SD_CLI     Pfad zum Programm sd-cli
//   SD_MODELLE Ordner mit z_image_turbo-Q8_0.gguf (leejet/Z-Image-Turbo-GGUF), qwen3-4b.gguf
//              (unsloth/Qwen3-4B-Instruct-2507-GGUF, Q4_K_M) und ae.safetensors (Comfy-Org/Z-Image-Turbo)
// Was gemalt wird, steht je Freund in portraets/beschreibungen.json. Andere `startwert` geben andere Bilder,
// `staerke` sagt, wie weit sich das Modell von der Vorlage lösen darf (0,5 nah dran, 0,7 frei), `kopf` und `ganz`
// verschieben den Ausschnitt für das kleine und das große Bild (links, oben, Breite in Bildpunkten).
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createServer } from 'vite';

const BREITE = 512;
const HOEHE = 608;
/** Kopfausschnitt im gemalten Bild: links, oben, Breite. Wer anders sitzt, bekommt `kopf` in den Beschreibungen. */
const KOPF = [76, 78, 360];
/** Ausschnitt fürs ganze Bild, ebenso. Unten und an den Seiten fällt etwas weg, dort malt das Modell gern erfundene Signaturen hin. */
const GANZ = [16, 0, 480];
const wurzel = path.resolve(import.meta.dirname, '..');
const ziel = path.join(wurzel, 'src/bilder/portraets');
const zwischen = path.join(wurzel, 'testbilder/portraets');
const { stil, freunde } = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'portraets/beschreibungen.json'), 'utf8'));
const [wer = '', ...rest] = process.argv.slice(2);
const ids = wer === 'alle' ? Object.keys(freunde) : wer.split(',');

const holen = createRequire(import.meta.url);
let playwright;
try {
  playwright = holen('playwright');
} catch {
  playwright = holen(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}
fs.mkdirSync(ziel, { recursive: true });
fs.mkdirSync(zwischen, { recursive: true });
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  if (wer === 'packen') {
    for (const datei of fs.readdirSync(rest[0]).filter((d) => d.endsWith('.png'))) await packen(path.join(rest[0], datei), path.basename(datei, '.png'));
  } else {
    const fremd = ids.filter((id) => !freunde[id]);
    if (!wer || fremd.length) throw new Error(`Wen soll ich malen? Es gibt: ${Object.keys(freunde).join(', ')}`);
    await vorlagen(ids);
    if (!rest.includes('--vorlage')) for (const id of ids) await packen(malen(id), id);
  }
} finally {
  await browser.close();
}
process.exit(0);

/** Fotografiert die Figuren freigestellt und setzt sie vor dunklen Rauch mit farbigem Licht. */
async function vorlagen(liste) {
  const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5199, strictPort: true } });
  await server.listen();
  try {
    const seite = await browser.newPage();
    await seite.goto('http://localhost:5199/?grafik=niedrig');
    await seite.waitForSelector('.riege button', { timeout: 120000 });
    const bilder = await seite.evaluate(async ([liste, licht, B, H]) => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const { championNach } = await import('/src/daten/champions/index.ts');
      const { FigurAnsicht, RUHE } = await import('/src/spiel/figur.ts');
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(B * 2, H * 2, false);
      const kamera = new THREE.PerspectiveCamera(23.5, B / H, 0.1, 30);
      kamera.position.set(1.5, 2.15, 6.1);
      kamera.lookAt(0.03, 1.47, 0);
      const aus = {};
      for (const id of liste) {
        const szene = new THREE.Scene();
        const sonne = new THREE.DirectionalLight(0xfff0d8, 3.2);
        sonne.position.set(-4, 6, 5);
        const gegen = new THREE.DirectionalLight(0xffa860, 2.2);
        gegen.position.set(5, 3, -4);
        szene.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5a58, 1.7), sonne, gegen);
        const figur = new FigurAnsicht(window.arena.modelle, championNach(id), true);
        figur.umriss = 0.012;
        figur.blickSetzen(0.12, 1);
        figur.aktualisieren(0.3, 0.12, 1, RUHE);
        szene.add(figur.wurzel);
        renderer.render(szene, kamera);

        const c = Object.assign(document.createElement('canvas'), { width: B, height: H });
        const g = c.getContext('2d');
        const farbe = (m, plus = 0) => `rgb(${licht[id].map((x) => Math.min(255, x * m + plus)).join(' ')})`;
        // Immer dieselben Wolken und Funken, sonst käme bei jedem Aufruf ein anderes Bild heraus
        let z = [...id].reduce((a, b) => (a * 31 + b.charCodeAt(0)) % 2147483647, 7);
        const zufall = (von, bis) => von + ((z = (z * 48271) % 2147483647) / 2147483647) * (bis - von);
        const ellipse = (x, y, rx, ry, f) => {
          g.fillStyle = f;
          g.beginPath();
          g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
          g.fill();
        };
        g.fillStyle = farbe(0.13);
        g.fillRect(0, 0, B, H);
        g.filter = 'blur(26px)';
        for (const [r, m] of [[330, 0.28], [250, 0.45], [170, 0.7]]) ellipse(B / 2, H * 0.42, r, r, farbe(m));
        for (let i = 0; i < 26; i++) {
          const r = zufall(18, 70);
          ellipse(zufall(0, B), zufall(0, H), r, r * 0.6, farbe([0.1, 0.2, 0.5, 0.8][Math.floor(zufall(0, 4))]));
        }
        g.filter = 'blur(1px)';
        for (let i = 0; i < 30; i++) {
          const r = zufall(1.5, 5);
          ellipse(zufall(0, B), zufall(0, H), r, r, farbe(1.1, 60));
        }
        g.filter = `drop-shadow(0 0 14px ${farbe(1, 40)})`;
        g.drawImage(renderer.domElement, 0, 0, B, H);
        aus[id] = c.toDataURL('image/png');
        figur.entsorgen();
      }
      return aus;
    }, [liste, Object.fromEntries(liste.map((id) => [id, freunde[id].licht])), BREITE, HOEHE]);
    for (const [id, bild] of Object.entries(bilder)) fs.writeFileSync(path.join(zwischen, `${id}-vorlage.png`), Buffer.from(bild.split(',')[1], 'base64'));
  } finally {
    await server.close();
  }
}

/** Lässt das Bildmodell die Vorlage übermalen und nennt das fertige Bild. */
function malen(id) {
  const { SD_CLI, SD_MODELLE } = process.env;
  if (!SD_CLI || !SD_MODELLE) throw new Error('Mir fehlen SD_CLI und SD_MODELLE. Was hineingehört, steht oben in werkzeuge/portraets.mjs.');
  const f = freunde[id];
  const bild = path.join(zwischen, `${id}.png`);
  const beginn = Date.now();
  const { status } = spawnSync(SD_CLI, [
    '--diffusion-model', path.join(SD_MODELLE, 'z_image_turbo-Q8_0.gguf'), '--llm', path.join(SD_MODELLE, 'qwen3-4b.gguf'), '--vae', path.join(SD_MODELLE, 'ae.safetensors'), '--diffusion-fa',
    '-i', path.join(zwischen, `${id}-vorlage.png`), '-o', bild, '--strength', String(f.staerke), '--seed', String(f.startwert), '-W', String(BREITE), '-H', String(HOEHE), '--steps', '8', '--cfg-scale', '1',
    '-p', stil.replace('{figur}', f.figur).replace('{hintergrund}', f.hintergrund),
  ], { stdio: 'ignore' });
  if (status) throw new Error(`${id}: Die Bildmaschine ist mit Fehler ${status} ausgestiegen.`);
  console.log(`${id} gemalt (${Math.round((Date.now() - beginn) / 1000)} s)`);
  return bild;
}

/** Legt das ganze Bild und den Kopfausschnitt für die kleinen Felder als WebP ab. */
async function packen(bild, id) {
  const { kopf = KOPF, ganz = GANZ } = freunde[id];
  const seite = await browser.newPage();
  const urls = await seite.evaluate(async ([quelle, ...ausschnitte]) => {
    const b = new Image();
    b.src = quelle;
    await b.decode();
    return ausschnitte.map(([x, y, breite, w, h]) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(b, x, y, breite, breite * h / w, 0, 0, w, h);
      return c.toDataURL('image/webp', 0.84);
    });
  }, [`data:image/png;base64,${fs.readFileSync(bild, 'base64')}`, [...ganz, 400, 475], [...kopf, 200, 220]]);
  await seite.close();
  [`${id}.webp`, `${id}-klein.webp`].forEach((datei, i) => {
    const inhalt = Buffer.from(urls[i].split(',')[1], 'base64');
    fs.writeFileSync(path.join(ziel, datei), inhalt);
    console.log(`${datei}, ${Math.round(inhalt.length / 1024)} KB`);
  });
}
