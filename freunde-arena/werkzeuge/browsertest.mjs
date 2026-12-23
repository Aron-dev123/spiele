// Spielt die fertige Datei dist/Freunde-Arena.html im echten Browser durch, wie nach einem Doppelklick.
//
// Aufruf:  npm run browsertest            (vorher: npm run build)
//          npm run browsertest -- kamera  (nur eine Prüfgruppe)
// Das Passwort des Spiels muss in der Umgebungsvariable ARENA_PASSWORT stehen.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const holen = createRequire(import.meta.url);
let playwright;
try {
  playwright = holen('playwright');
} catch {
  playwright = holen(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
}

const datei = path.resolve(import.meta.dirname, '../dist/Freunde-Arena.html');
if (!fs.existsSync(datei)) throw new Error('Erst „npm run build“ ausführen.');
const bilder = path.resolve(import.meta.dirname, '../testbilder');
fs.mkdirSync(bilder, { recursive: true });

const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const zaehler = { fehler: 0 };

/** Öffnet das Spiel in einem eigenen Fenster und führt eine Prüfgruppe aus. */
async function gruppe(titel, pruefungen, grob = true) {
  if (process.argv[2] && !titel.toLowerCase().includes(process.argv[2].toLowerCase())) return;
  const zeilen = [titel];
  const kontext = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  const seite = await kontext.newPage();
  const meldungen = [];
  seite.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) meldungen.push(m.text());
  });
  seite.on('pageerror', (e) => meldungen.push(`Absturz: ${e.message}`));

  async function pruefe(name, f) {
    try {
      const r = await f();
      if (r === false) throw new Error('Bedingung nicht erfüllt');
      zeilen.push(`  ok      ${name}${typeof r === 'string' ? ` (${r})` : ''}`);
    } catch (e) {
      zaehler.fehler++;
      zeilen.push(`  FEHLER  ${name}: ${e.message.split('\n')[0]}`);
    }
  }
  const warte = (f, arg, ms = 12000) => seite.waitForFunction(f, arg, { timeout: ms, polling: 50 });
  const figur = () => seite.evaluate(() => structuredClone(window.arena.simulation.einheit(0)));
  const versetzen = (x, z) => seite.evaluate(([a, b]) => {
    Object.assign(window.arena.simulation.einheit(0), { x: a, z: b, weg: [], auftrag: 'nichts' });
  }, [x, z]).then(() => seite.waitForTimeout(400));
  /** Bildpunkt zu einem Ort auf dem Boden. */
  const bildpunkt = (x, z) => seite.evaluate(([a, b]) => {
    const k = window.arena.kamera.kamera;
    const v = k.position.clone().set(a, 0, b).project(k);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }, [x, z]);
  const klick = async (x, z, button = 'right') => {
    const p = await bildpunkt(x, z);
    await seite.mouse.click(p.x, p.y, { button });
  };
  const angekommen = () => warte(() => window.arena.simulation.einheit(0).weg.length === 0);
  const starten = async () => {
    await seite.click('text=Herbsthof betreten');
    await warte(() => window.arena.simulation);
    await seite.waitForTimeout(400);
  };

  const adresse = `file://${datei}?grafik=niedrig`;
  await seite.goto(adresse);
  await pruefe('fragt nach dem Passwort und weist falsche ab', async () => {
    await seite.fill('#passwort', 'falsch');
    await seite.keyboard.press('Enter');
    return (await seite.textContent('#laden [role=alert]')) === 'Das Passwort stimmt nicht.' && !(await seite.evaluate(() => window.arena));
  });
  const passwort = process.env.ARENA_PASSWORT;
  if (!passwort) throw new Error('Bitte das Passwort in der Umgebungsvariable ARENA_PASSWORT angeben.');
  await seite.fill('#passwort', passwort);
  await seite.keyboard.press('Enter');
  await warte(() => window.arena || document.querySelector('#laden.fehler'), null, 40000);

  // Reine Bedienprüfungen zeichnen in grober Auflösung, das spart auf Rechnern ohne Grafikkarte viel Zeit
  if (grob) await seite.evaluate(() => window.arena?.renderer.setPixelRatio(0.3));
  await pruefungen({ seite, pruefe, warte, figur, versetzen, klick, angekommen, starten, adresse });
  await pruefe('keine Fehler oder Warnungen in der Konsole', async () => {
    if (meldungen.length) throw new Error(meldungen.join(' | ').slice(0, 400));
  });
  await kontext.close();
  console.log(zeilen.join('\n'));
}

await Promise.all([
  gruppe('Menü und Laufen', async ({ seite, pruefe, warte, figur, versetzen, klick, angekommen, starten }) => {
    await pruefe('lädt ohne Fehlermeldung', async () => !(await seite.$('#laden.fehler')));
    await pruefe('zeigt alle 13 Champions', async () => (await seite.$$('.riege button')).length === 13);
    await pruefe('wechselt den Champion', async () => {
      await seite.click('.riege button:has-text("Tim München Master")');
      return (await seite.textContent('.vorstellung h2')) === 'Tim München Master';
    });

    await starten();
    await pruefe('Rechtsklick läuft genau zum angeklickten Punkt', async () => {
      await versetzen(0, 0);
      await klick(3, -2);
      await warte(() => window.arena.simulation.einheit(0).weg.length > 0);
      await angekommen();
      const e = await figur();
      const d = Math.hypot(e.x - 3, e.z + 2);
      return d < 0.05 && `${(d * 100).toFixed(1)} cm daneben`;
    });
    await pruefe('Klick auf eine Mauer führt an ihren Rand', async () => {
      await versetzen(-3.6, 3);
      await klick(-3.6, 8.2);
      await angekommen();
      const e = await figur();
      return Math.abs(Math.abs(e.z - 8.2) - 1.06) < 0.03;
    });
    await pruefe('gehaltene rechte Maustaste zieht die Figur hinterher', async () => {
      await versetzen(0, 0);
      await seite.mouse.move(500, 120);
      await seite.mouse.down({ button: 'right' });
      await seite.waitForTimeout(900);
      await seite.mouse.move(850, 300);
      await seite.waitForTimeout(1200);
      const e = await figur();
      await seite.mouse.up({ button: 'right' });
      return e.blickX > 0.8 && e.weg.length > 0;
    });
    await pruefe('S hält sofort an', async () => {
      await seite.keyboard.press('s');
      await seite.waitForTimeout(300);
      const a = await figur();
      await seite.waitForTimeout(400);
      const b = await figur();
      return a.weg.length === 0 && a.x === b.x;
    });
    await pruefe('A mit Linksklick löst Angriffsbewegung aus, Linksklick allein nichts', async () => {
      await versetzen(0, 0);
      await klick(2, 3, 'left');
      await seite.waitForTimeout(300);
      if ((await figur()).weg.length) return false;
      await seite.keyboard.press('a');
      await klick(4, -2, 'left');
      await warte(() => window.arena.simulation.einheit(0).auftrag === 'angriffsbewegung');
    });
    await pruefe('Browsermenü bei Rechtsklick ist aus', () => seite.evaluate(() => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      document.querySelector('#bild').dispatchEvent(e);
      return e.defaultPrevented;
    }));
    await pruefe('Figur läuft nach dem Betreten eines Gebüschs verdeckt', async () => {
      await versetzen(-1, 5);
      await klick(-4.6, 6.3);
      await angekommen();
      return (await figur()).busch === 'winkel-a';
    });
  }),
  gruppe('Kamera', async ({ seite, pruefe, versetzen, starten }) => {
    await starten();
    await pruefe('feste Kamera folgt der Figur', async () => {
      await versetzen(8, 0);
      return seite.evaluate(() => Math.abs(window.arena.kamera.mitte.x - 8) < 0.1);
    });
    await pruefe('Mausrad zoomt innerhalb der Grenzen', async () => {
      await seite.mouse.move(500, 300);
      for (let i = 0; i < 30; i++) await seite.mouse.wheel(0, 200);
      await seite.waitForTimeout(1500);
      const fern = await seite.evaluate(() => window.arena.kamera.entfernung);
      for (let i = 0; i < 40; i++) await seite.mouse.wheel(0, -200);
      await seite.waitForTimeout(1500);
      const nah = await seite.evaluate(() => window.arena.kamera.entfernung);
      for (let i = 0; i < 4; i++) await seite.mouse.wheel(0, 200);
      return fern > 25 && fern <= 26 && nah < 12 && nah >= 11;
    });
    await pruefe('freie Kamera wandert am Bildrand, Leertaste holt sie zurück', async () => {
      await seite.keyboard.press('y');
      await seite.mouse.move(3, 300);
      await seite.waitForTimeout(700);
      const x = await seite.evaluate(() => window.arena.kamera.mitte.x);
      await seite.mouse.move(500, 300);
      await seite.keyboard.down('Space');
      await seite.waitForTimeout(400);
      const zurueck = await seite.evaluate(() => window.arena.kamera.mitte.x);
      await seite.keyboard.up('Space');
      await seite.keyboard.press('y');
      return x < 6 && Math.abs(zurueck - 8) < 0.1;
    });
  }),
  gruppe('Pause und Einstellungen', async ({ seite, pruefe, warte, figur, versetzen, klick, starten, adresse }) => {
    await seite.click('.riege button:has-text("Tim München Master")');
    await starten();
    await pruefe('Esc hält das Spiel an, noch einmal Esc setzt es fort', async () => {
      const takt = () => seite.evaluate(() => window.arena.simulation.stand.takt);
      // Auf gezeichnete Bilder warten statt auf Zeit: Unter Last dauert ein Bild auch mal eine halbe Sekunde
      const bilderAbwarten = (n) => seite.evaluate((anzahl) => new Promise((fertig) => {
        const naechstes = () => (anzahl-- > 0 ? requestAnimationFrame(naechstes) : fertig());
        naechstes();
      }), n);
      await seite.keyboard.press('Escape');
      await warte(() => window.arena.pausiert);
      const a = await takt();
      await bilderAbwarten(5);
      await seite.waitForTimeout(500);
      const b = await takt();
      await seite.keyboard.press('Escape');
      await warte((vorher) => window.arena.simulation.stand.takt > vorher, b);
      return a === b;
    });
    await pruefe('Taste ändern: Stopp liegt danach auf X und bleibt gespeichert', async () => {
      await seite.keyboard.press('Escape');
      await seite.click('button[aria-label="Stehen bleiben: Taste ändern"]');
      await seite.keyboard.press('x');
      await seite.screenshot({ path: path.join(bilder, 'einstellungen.png') });
      await seite.click('text=Zur Auswahl');
      await seite.goto(adresse);
      await warte(() => window.arena, null, 40000);
      await starten();
      await versetzen(0, 0);
      await klick(5, 0);
      await warte(() => window.arena.simulation.einheit(0).weg.length > 0);
      await seite.keyboard.press('s');
      await seite.waitForTimeout(300);
      const mitS = (await figur()).weg.length;
      await seite.keyboard.press('x');
      await seite.waitForTimeout(300);
      return mitS > 0 && (await figur()).weg.length === 0 && (await figur()).champion === 'tim';
    });
  }),
  gruppe('Karte und Grafik', async ({ seite, pruefe, starten }) => {
    await starten();
    await pruefe('sichtbare Mauern decken sich mit den Sperrflächen', () => seite.evaluate(() => {
      const { welt, simulation, kamera } = window.arena;
      const netze = [];
      welt.szene.traverse((o) => { if (o.isInstancedMesh && /^(wall|pillar|rubble)/.test(o.name)) netze.push(o); });
      const strahl = new window.arena.THREE.Raycaster();
      const V = kamera.mitte.constructor;
      const falsch = [];
      let geprueft = 0;
      for (const h of simulation.karte.hindernisse) {
        const w = (h.grad ?? 0) * Math.PI / 180;
        const [l, t] = h.art === 'mauer' ? [h.laenge, 1] : h.art === 'saeule' ? [h.radius * 1.4, h.radius * 1.4] : [h.breite * 0.75, h.tiefe * 0.6];
        const sichtbar = (u, v) => {
          strahl.set(new V(h.x + u * Math.cos(w) + v * Math.sin(w), 20, h.z - u * Math.sin(w) + v * Math.cos(w)), new V(0, -1, 0));
          const t = strahl.intersectObjects(netze, false)[0];
          return t ? t.point.y : 0;
        };
        // Innen muss etwas stehen (mindestens Sockelhöhe), knapp außerhalb darf nichts mehr sein
        const muss = (ort, y) => { geprueft++; if (y < 0.1) falsch.push(`${h.id} ${ort}: nichts zu sehen`); };
        const darfNicht = (ort, y) => { geprueft++; if (y > 0.1) falsch.push(`${h.id} ${ort}: ${y.toFixed(2)} m hoch, aber begehbar`); };
        for (let i = 0; i <= 10; i++) {
          const a = i / 10 - 0.5;
          muss(`längs ${i}`, sichtbar(a * (l - 0.4), 0));
          if (h.art !== 'fels') muss(`quer ${i}`, sichtbar(0, a * (t - 0.3)));
          if (h.art === 'mauer' && !h.id.startsWith('winkel')) {
            darfNicht(`daneben ${i}`, sichtbar(a * l, 0.95));
            darfNicht('am Ende', sichtbar(l / 2 + 0.3, 0));
          }
        }
      }
      if (falsch.length) throw new Error(`${falsch.length} von ${geprueft}: ${falsch.slice(0, 6).join('; ')}`);
      return `${geprueft} Stellen`;
    }));
    for (const stufe of ['mittel', 'hoch']) {
      await pruefe(`Grafikstufe ${stufe} läuft`, async () => {
        await seite.evaluate((s) => {
          window.arena.einstellungen.grafik = s;
          window.arena.einstellungenAnwenden();
        }, stufe);
        await seite.waitForTimeout(1200);
        await seite.screenshot({ path: path.join(bilder, `spiel-${stufe}.png`) });
        return seite.evaluate(() => {
          const i = window.arena.renderer.info.render;
          return `${i.calls} Zeichenaufrufe, ${Math.round(i.triangles / 1000)} Tausend Dreiecke`;
        });
      });
    }
  }, false),
]);
await browser.close();
console.log(zaehler.fehler ? `\n${zaehler.fehler} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(zaehler.fehler ? 1 : 0);
