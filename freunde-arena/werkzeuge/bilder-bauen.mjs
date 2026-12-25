// Berechnet die Bilder aller Items, Augments, Wertepakete und Fähigkeiten aus den kleinen Modellen in werkzeuge/bilder/.
// Aufruf:  npm run bilder                          (alle, schreibt src/bilder/)
//          npm run bilder -- probe.png lupe,kaktus  (nur ein Probebogen mit diesen Bildern)
//          npm run bilder -- probe.png angriff      (Probebogen mit einer ganzen Datei)
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'vite';

const WURZEL = path.resolve(import.meta.dirname, '..');
const DATEIEN = ['angriff', 'macht', 'schutz', 'support', 'prismatisch', 'schuhe', 'werte', 'zauber', 'wertbilder', 'augments', 'geschenke', 'skills-a', 'skills-b', 'skills-c'].filter((d) => fs.existsSync(`${import.meta.dirname}/bilder/${d}.js`));
// Was groß auf den Karten steht, bekommt mehr Punkte als das Regal
const SEITE = { items: 176, grossbilder: 256, skills: 176 };
const GROSS = ['prismatisch', 'wertbilder', 'augments', 'geschenke'];
/** Auf welche Tafel eine Datei gehört */
const tafelVon = (d) => (GROSS.includes(d) ? 'grossbilder' : d.startsWith('skills') ? 'skills' : 'items');
/** Fertige Bilder bleiben liegen, bis sich ihr Modell oder das Studio ändert. */
const LAGER = `${WURZEL}/node_modules/.bilder`;
const [probe, wer] = process.argv.slice(2);
const holen = createRequire(import.meta.url);
let playwright;
try {
  playwright = holen('playwright');
} catch {
  playwright = holen(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}

const eingang = '\0bilder-eingang';
const { output } = await build({
  root: WURZEL, configFile: false, logLevel: 'error',
  plugins: [{
    name: 'eingang', resolveId: (id) => (id === 'bilder-eingang' ? eingang : null),
    load: (id) => (id === eingang ? `import { foto, verkleinern } from '/werkzeuge/bilder/studio.js';
      ${DATEIEN.map((d, i) => `import d${i} from '/werkzeuge/bilder/${d}.js';`).join('\n')}
      window.dateien = { ${DATEIEN.map((d, i) => `'${d}': d${i}`).join(', ')} };
      const alle = Object.assign({}, ...Object.values(window.dateien));
      window.quelle = (name) => alle[name].toString();
      window.machen = (name, seite) => verkleinern(foto(alle[name]()), seite).toDataURL('image/png');` : null),
  }],
  build: { write: false, minify: false, target: 'es2023', rolldownOptions: { input: 'bilder-eingang', output: { format: 'iife', entryFileNames: 'bilder.js' } } },
});
const programm = output[0].code;
const lesen = (...dateien) => dateien.map((d) => fs.readFileSync(`${import.meta.dirname}/bilder/${d}.js`)).join('');
const stand = lesen('formen', 'studio');
const standSkills = lesen('formen', 'studio', 'leute');
/** Eine Seite mit eigenem Studio: je größer das Foto, desto glatter das verkleinerte Bild. */
async function studio(foto) {
  // Eigener Browser je Studio: Alle Seiten eines Browsers rechnen auf nur einem Kern
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const s = await browser.newPage();
  s.on('pageerror', (e) => console.log('Fehler:', e.message));
  s.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await s.setContent('<!doctype html><body></body>');
  await s.evaluate((x) => (window.STUDIO = x), { schnell: !!probe, GROSS: foto });
  await s.addScriptTag({ content: programm });
  return s;
}
const blatt = await studio(64);
const namen = await blatt.evaluate(() => Object.fromEntries(Object.entries(window.dateien).map(([d, x]) => [d, Object.keys(x)])));

/** Rechnet alle Bilder, verteilt auf drei Browser. */
async function rechnen(liste, seite, grund = stand) {
  const bilder = new Map();
  const offen = [];
  for (const n of liste) {
    const quelle = await blatt.evaluate((x) => window.quelle(x), n);
    const datei = `${LAGER}/${n}-${createHash('sha1').update(`${quelle}${grund}${seite}`).digest('hex').slice(0, 12)}.png`;
    if (!probe && fs.existsSync(datei)) bilder.set(n, `data:image/png;base64,${fs.readFileSync(datei, 'base64')}`);
    else offen.push([n, datei]);
  }
  if (!offen.length) return bilder;
  await Promise.all(Array.from({ length: Math.min(3, offen.length) }, async () => {
    const s = await studio(probe ? 384 : seite * 3);
    for (let x = offen.shift(); x; x = offen.shift()) {
      const [n, datei] = x;
      try {
        const url = await s.evaluate(([a, b]) => window.machen(a, b), [n, seite]);
        bilder.set(n, url);
        if (!probe) fs.writeFileSync(datei, Buffer.from(url.split(',')[1], 'base64'));
      } catch (e) {
        console.log(`${n}: ${e.message.split('\n')[0]}`);
      }
    }
    await s.context().browser().close();
  }));
  return bilder;
}

if (probe) {
  const liste = wer.split(',').flatMap((w) => namen[w] ?? [w]);
  const bilder = await rechnen(liste, SEITE.items);
  await blatt.setViewportSize({ width: 1500, height: 100 });
  await blatt.setContent(`<body style="margin:0;padding:10px;background:#231a2c;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(8,1fr);gap:10px">${liste.map((n) => `<div style="text-align:center"><div style="background:radial-gradient(circle at 50% 35%,#6b5480,#3a2b48);border-radius:14px;position:relative"><img src="${bilder.get(n)}" width="150"><img src="${bilder.get(n)}" width="40" style="position:absolute;right:2px;bottom:2px;background:#4a3a5a;border-radius:6px"></div>${n}</div>`).join('')}</body>`);
  await blatt.waitForTimeout(200);
  await blatt.screenshot({ path: probe, fullPage: true });
} else {
  const ziel = `${WURZEL}/src/bilder`;
  for (const o of [ziel, LAGER]) fs.mkdirSync(o, { recursive: true });
  const tafeln = Object.fromEntries(Object.keys(SEITE).map((t) => [t, DATEIEN.filter((d) => tafelVon(d) === t).flatMap((d) => namen[d])]));
  for (const [name, liste] of Object.entries(tafeln)) {
    const seite = SEITE[name];
    const bilder = await rechnen(liste, seite, name === 'skills' ? standSkills : stand);
    if (bilder.size !== liste.length) throw new Error('Es fehlen Bilder.');
    const spalten = Math.ceil(Math.sqrt(liste.length));
    const url = await blatt.evaluate(async ([alle, seite, spalten]) => {
      const c = Object.assign(document.createElement('canvas'), { width: spalten * seite, height: Math.ceil(alle.length / spalten) * seite });
      const g = c.getContext('2d');
      for (const [i, u] of alle.entries()) {
        const b = new Image();
        b.src = u;
        await b.decode();
        g.drawImage(b, (i % spalten) * seite, Math.floor(i / spalten) * seite);
      }
      return c.toDataURL('image/webp', 0.8);
    }, [liste.map((n) => bilder.get(n)), seite, spalten]);
    fs.writeFileSync(`${ziel}/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`${name}: ${liste.length} Bilder, ${(fs.statSync(`${ziel}/${name}.webp`).size / 1024).toFixed(0)} KB`);
  }
  fs.writeFileSync(`${ziel}/tafeln.json`, `${JSON.stringify(tafeln)}\n`);
}
await blatt.context().browser().close();
