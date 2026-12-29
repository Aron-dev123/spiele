// Spielt die fertige Datei dist/Arena-2.0.html im echten Browser durch, wie nach einem Doppelklick.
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

const datei = path.resolve(import.meta.dirname, '../dist/Arena-2.0.html');
if (!fs.existsSync(datei)) throw new Error('Erst „npm run build“ ausführen.');
const bilder = path.resolve(import.meta.dirname, '../testbilder');
fs.mkdirSync(bilder, { recursive: true });

/** Jede Reihe bekommt ihren eigenen Browser. In einem gemeinsamen teilen sich alle Fenster einen Grafikprozess und bremsen sich aus. */
/**
 * Die abgespeckte Fassung ohne Fenster kann unter Linux keine Maus festhalten: Zu jeder Bewegung kommt sofort die Gegenbewegung, dazu tausende leere
 * je Sekunde, bis der Speicher voll ist. `ganz` nimmt dort den vollständigen Chromium von Playwright, der kann es auch ohne Fenster.
 */
const browserStarten = (ganz = false) => playwright.chromium.launch({ ...(ganz && process.platform === 'linux' && { channel: 'chromium' }), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const zaehler = { fehler: 0 };

/** Läuft im Browser: Wo eine Sperrfläche ist, muss etwas stehen, und knapp daneben darf nichts sein. */
const HINDERNISSE_VERGLEICHEN = () => {
  const { welt, simulation, kamera } = window.arena;
  const netze = [];
  welt.szene.traverse((o) => { if (o.isInstancedMesh && /^(wall|pillar|rubble|eis|basalt|palmenfuss|sandstein|steinlaterne)/.test(o.name)) netze.push(o); });
  const strahl = new window.arena.THREE.Raycaster();
  const V = kamera.mitte.constructor;
  const falsch = [];
  let geprueft = 0;
  for (const h of simulation.karte.hindernisse) {
    if (h.art === 'becken') continue;
    const w = (h.grad ?? 0) * Math.PI / 180;
    const [l, t] = h.art === 'mauer' ? [h.laenge, 1] : h.art === 'saeule' ? [h.radius * 1.4, h.radius * 1.4] : [h.breite * 0.75, h.tiefe * 0.6];
    const sichtbar = (u, v) => {
      strahl.set(new V(h.x + u * Math.cos(w) + v * Math.sin(w), 20, h.z - u * Math.sin(w) + v * Math.cos(w)), new V(0, -1, 0));
      const treffer = strahl.intersectObjects(netze, false)[0];
      return treffer ? treffer.point.y : 0;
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
};

const gruppen = [];
/** Welche Gruppen laufen sollen, mehrere mit Komma getrennt. Ohne Angabe alle. */
const auswahl = process.argv[2]?.toLowerCase().split(',');
/** Meldet eine Prüfgruppe an. Laufen tun sie erst ganz unten, immer drei gleichzeitig. */
const gruppe = (titel, pruefungen, grob = true) => {
  if (!auswahl || auswahl.some((a) => titel.toLowerCase().includes(a))) gruppen.push([titel, pruefungen, grob]);
};

/** Öffnet das Spiel in einem eigenen Fenster und führt eine Prüfgruppe aus. */
async function gruppeLaufen(browser, titel, pruefungen, grob) {
  const zeilen = [titel];
  const kontext = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  // Die meisten Prüfungen rechnen mit einer Kamera, die der Figur folgt. Standard im Spiel ist die freie.
  // Nur beim ersten Laden: Wer bei einer lokalen Datei so früh an den Speicher geht, findet ihn später manchmal leer vor, samt Passwort und Tasten
  await kontext.addInitScript(() => {
    if (window.name === 'vorbelegt') return;
    try {
      localStorage['freunde-arena-einstellungen'] ??= '{"fassung":2,"kameraFest":true}';
      window.name = 'vorbelegt';
    } catch { /* leere Seite ohne Speicher */ }
  });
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
    // Erst weiter, wenn der Klick sicher verrechnet ist: Unter Last kann das eine halbe Sekunde dauern
    const takt = await seite.evaluate(() => window.arena.simulation.stand.takt);
    await warte((t) => window.arena.simulation.stand.takt > t, takt);
  };
  const angekommen = () => warte(() => window.arena.simulation.einheit(0).weg.length === 0);
  /** Startet einen Kampf. Mit `allein` stehen die anderen drei untätig in der Ecke und der Countdown entfällt. */
  const starten = async (allein = true, gegnerMitMana = false, karte = 'herbsthof') => {
    // Sonst käme jedes Mal eine andere Karte, und die Prüfungen rechnen mit festen Orten
    await seite.evaluate((k) => (window.arena.einstellungen.karte = k), karte);
    await seite.click('text=Nur ein Kampf');
    await warte(() => window.arena.simulation);
    if (gegnerMitMana) {
      // Außer Aron und Adi hat nur Julian Mana, deshalb steht er fest auf der anderen Seite
      await seite.evaluate((k) => {
        const { arena } = window;
        const Kampf = arena.simulation.constructor;
        const ich = arena.simulation.einheit(0).champion;
        arena.aufraeumen();
        arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: k, belegung: [ich, 'janko', 'julian', 'heiko'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
      }, karte);
    } else {
      // Die anderen drei werden ausgelost. Kusi ist als Gegner auch im Gebüsch zu sehen, an Kev prallt die erste Betäubung ab, Aron heilt sich beim Herumstehen, auch als Partner: Dann wird neu gelost
      await seite.evaluate(() => { const wer = (i) => window.arena.simulation.einheit(i).champion; while ([2, 3].some((i) => ['meggl', 'kev'].includes(wer(i))) || [1, 2, 3].some((i) => wer(i) === 'aron')) window.arena.starten(); });
    }
    if (allein) {
      await seite.evaluate(() => {
        const { stand, navigation } = window.arena.simulation;
        stand.kampf.beginn = stand.takt;
        for (const e of stand.einheiten.slice(1)) {
          Object.assign(e, navigation.naechsterFreierPunkt({ x: 11 + e.id * 1.5, z: -10 }), { steuerung: 'mensch', ruheBis: 1e9, weg: [], auftrag: 'nichts' });
        }
      });
      await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
    }
    await seite.waitForTimeout(400);
  };
  /** Stellt eine Figur um, ohne dass sie von selbst angreift. */
  const stellen = (id, x, z, werte = {}) => seite.evaluate(([i, a, b, w]) => {
    Object.assign(window.arena.simulation.einheit(i), { x: a, z: b, weg: [], auftrag: 'nichts', angriffsziel: null, ruheBis: 1e9, verschiebung: null, ...w });
  }, [id, x, z, werte]).then(() => seite.waitForTimeout(400));

  const adresse = `file://${datei}?grafik=niedrig`;
  await seite.goto(adresse);
  await pruefe('zeigt BETA, fragt nach dem Passwort und weist falsche ab', async () => {
    await seite.fill('#passwort', 'falsch');
    await seite.keyboard.press('Enter');
    return (await seite.isVisible('#laden .beta')) && (await seite.textContent('#laden [role=alert]')) === 'Das Passwort stimmt nicht.' && !(await seite.evaluate(() => window.arena));
  });
  const passwort = process.env.ARENA_PASSWORT;
  if (!passwort) throw new Error('Bitte das Passwort in der Umgebungsvariable ARENA_PASSWORT angeben.');
  await seite.fill('#passwort', passwort);
  await seite.keyboard.press('Enter');
  await warte(() => window.arena || document.querySelector('#laden.fehler'), null, 60000);

  // Reine Bedienprüfungen zeichnen in grober Auflösung, das spart auf Rechnern ohne Grafikkarte viel Zeit
  if (grob) await seite.evaluate(() => window.arena?.renderer.setPixelRatio(0.3));
  try {
    await pruefungen({ seite, pruefe, warte, figur, versetzen, bildpunkt, klick, angekommen, starten, stellen, adresse });
  } catch (e) {
    // Bricht eine Gruppe zwischen zwei Prüfungen ab, laufen die anderen trotzdem weiter
    zaehler.fehler++;
    zeilen.push(`  FEHLER  Gruppe abgebrochen: ${e.message.split('\n')[0]}`);
  }
  await pruefe('keine Fehler oder Warnungen in der Konsole', async () => {
    if (meldungen.length) throw new Error(meldungen.join(' | ').slice(0, 400));
  });
  await kontext.close();
  console.log(zeilen.join('\n'));
}

gruppe('Menü und Laufen', async ({ seite, pruefe, warte, figur, versetzen, klick, angekommen, starten }) => {
  await pruefe('lädt ohne Fehlermeldung', async () => !(await seite.$('#laden.fehler')));
  await pruefe('zeigt alle 14 Champions', async () => (await seite.$$('.riege button')).length === 14);
  await pruefe('wechselt den Champion', async () => {
    await seite.click('.riege button:has-text("Tim München Master")');
    return (await seite.textContent('.vorstellung h2')) === 'Tim München Master';
  });
  await pruefe('auf der Seite „Über …“ hängt das gemalte Bild des Freundes, ohne etwas zu verdecken', async () => {
    const vorher = seite.viewportSize();
    const schlecht = [];
    for (const [width, height] of [[1024, 600], [1280, 585], [1366, 768], [1920, 950]]) {
      await seite.setViewportSize({ width, height });
      schlecht.push(...await seite.evaluate(async () => {
        const l = [];
        const plakat = document.querySelector('.plakat');
        for (const knopf of document.querySelectorAll('.riege button')) {
          knopf.click();
          document.querySelectorAll('.reiter button')[1].click();
          await plakat.decode();
          // Leicht gedreht und beim Aufhängen in Bewegung: gemessen wird die Lage ohne Drehung
          const p = { l: plakat.offsetLeft, r: plakat.offsetLeft + plakat.offsetWidth, o: plakat.offsetTop, u: plakat.offsetTop + plakat.offsetHeight };
          const trifft = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.left < p.r && r.right > p.l && r.top < p.u && r.bottom > p.o; };
          if (!plakat.naturalWidth || plakat.offsetWidth < 150 || p.r > innerWidth || ['.vorstellung', '.riege', '.menue > header'].some(trifft)) l.push(`${innerWidth}x${innerHeight} ${knopf.textContent}`);
        }
        document.querySelector('.reiter button').click();
        if (plakat.offsetWidth) l.push('hängt auch bei den Fähigkeiten');
        return l;
      }));
    }
    await seite.setViewportSize(vorher);
    if (schlecht.length) throw new Error(schlecht.slice(0, 4).join('; '));
  });
  await pruefe('das Menü passt auch auf kleinen Laptops ganz ins Fenster, mit jedem Text', async () => {
    const vorher = seite.viewportSize();
    const knapp = [];
    for (const [width, height] of [[1024, 600], [1280, 585], [1366, 650], [1366, 768], [1536, 730], [1920, 950]]) {
      await seite.setViewportSize({ width, height });
      knapp.push(...await seite.evaluate(() => {
        const l = [];
        const rand = (s) => document.querySelector(s).getBoundingClientRect();
        for (const knopf of document.querySelectorAll('.riege button')) {
          knopf.click();
          const seiten = [...document.querySelectorAll('.faehigkeiten button:not(.umziehen)'), ...(document.querySelector('.reiter').hidden ? [] : [document.querySelectorAll('.reiter button')[1]])];
          for (const k of seiten) {
            k.click();
            if (rand('.riege').bottom > innerHeight + 1 || rand('.vorstellung').bottom > rand('.riege').top + 1 || rand('.vorstellung').top < rand('.menue h1').bottom - 1) l.push(`${innerWidth}x${innerHeight} ${knopf.textContent} ${k.textContent}`);
          }
          document.querySelector('.reiter button').click();
        }
        return l;
      }));
    }
    await seite.setViewportSize(vorher);
    await seite.click('.riege button:has-text("Tim München Master")');
    if (knapp.length) throw new Error(`${knapp.length} zu groß: ${knapp.slice(0, 4).join('; ')}`);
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
  await pruefe('Rechtsklick auf ein Fähigkeitssymbol läuft zum Boden dahinter', async () => {
    await versetzen(0, 0);
    await seite.click('.faehigkeit.ultimate', { button: 'right' });
    await warte(() => window.arena.simulation.einheit(0).weg.length > 0);
    await angekommen();
    const e = await figur();
    return e.z > 3 && `${e.z.toFixed(1)} m gelaufen`;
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
});
gruppe('Kampf bedienen', async ({ seite, pruefe, warte, figur, bildpunkt, klick, starten, stellen }) => {
  await seite.click('.riege button:has-text("Aron")');
  await pruefe('Auswahl erklärt alle fünf Fähigkeiten', async () => {
    await seite.hover('.faehigkeiten button:last-child');
    return (await seite.$$('.faehigkeiten button')).length === 5 && (await seite.textContent('.erklaerung strong')) === '¡Solo español!';
  });
  await starten(false);
  await pruefe('Countdown läuft, vorher zählt keine Fähigkeit', async () => {
    await seite.keyboard.press('q');
    const s = await seite.evaluate(() => ({ phase: window.arena.simulation.stand.kampf.phase, q: window.arena.simulation.einheit(0).bereitAb.q }));
    return s.phase === 'vorbereitung' && s.q === 0 && /^[123]$/.test(await seite.textContent('.ansage'));
  });
  await pruefe('vier Figuren sind dabei, zwei je Team', async () => {
    const l = await seite.$$eval('.karte', (k) => k.map((x) => x.className));
    return l.filter((x) => x.includes('feind')).length === 2 && l.length === 4;
  });
  // Ab hier stehen die anderen still
  await seite.evaluate(() => {
    const { stand } = window.arena.simulation;
    for (const e of stand.einheiten.slice(1)) Object.assign(e, { steuerung: 'mensch', ruheBis: 1e9 });
    stand.kampf.beginn = stand.takt;
  });
  await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
  await stellen(1, -8, -3);
  await stellen(3, 9, 3);
  await stellen(0, -2, 0);
  const vorne = { leben: 3000, werte: { ...(await seite.evaluate(() => window.arena.simulation.einheit(2).werte)), leben: 3000 } };
  await stellen(2, 2, 0, vorne);
  const gegnerleben = () => seite.evaluate(() => window.arena.simulation.einheit(2).leben);

  await pruefe('Rechtsklick auf einen Gegner greift ihn an', async () => {
    const p = await bildpunkt(2, -0.4);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.arena.simulation.einheit(0).angriffsziel === 2);
    await warte(() => window.arena.simulation.einheit(2).leben < 3000);
    await seite.keyboard.press('s');
    return `${Math.round(3000 - (await gegnerleben()))} Schaden`;
  });
  await pruefe('Q halten zeigt die Richtung, Loslassen feuert und trifft', async () => {
    await seite.waitForTimeout(700);
    // Das Q aus dem übersprungenen Countdown kann noch in den Kampfbeginn gerutscht sein
    await seite.evaluate(() => (window.arena.simulation.einheit(0).bereitAb.q = 0));
    const p = await bildpunkt(2, 0);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.down('q');
    await warte(() => window.arena.zielanzeige.form.visible);
    if ((await figur()).bereitAb.q > 0) return false;
    const vorher = await gegnerleben();
    await seite.keyboard.up('q');
    // Erst auf die Fähigkeit warten: Auch ein normaler Schlag kann im selben Moment treffen
    await warte(() => window.arena.simulation.einheit(0).bereitAb.q > 0 && !window.arena.zielanzeige.form.visible);
    await warte((v) => window.arena.simulation.einheit(2).leben < v, vorher);
  });
  await pruefe('gleich noch einmal Q meldet, dass die Fähigkeit nicht bereit ist', async () => {
    await seite.keyboard.press('q');
    await warte(() => document.querySelector('.meldung.offen')?.textContent === 'Noch nicht bereit');
  });
  await pruefe('Rechtsklick und Esc brechen das Zielen ab', async () => {
    for (const abbruch of [() => seite.keyboard.press('Escape'), () => klick(-4, 2)]) {
      await seite.keyboard.down('w');
      await warte(() => window.arena.zielanzeige.form.visible);
      await abbruch();
      await warte(() => !window.arena.zielanzeige.form.visible);
      await seite.keyboard.up('w');
    }
    await seite.waitForTimeout(300);
    return (await figur()).bereitAb.w === 0 && !(await seite.evaluate(() => window.arena.pausiert));
  });
  await pruefe('Auslösen mit Linksklick und sofortiges Auslösen lassen sich einstellen', async () => {
    const art = (a) => seite.evaluate((x) => { window.arena.einstellungen.ausloesen = x; }, a);
    await stellen(0, -2, 0);
    await art('klick');
    await seite.keyboard.press('w');
    await seite.waitForTimeout(400);
    if ((await figur()).bereitAb.w > 0) return false;
    await klick(1, 0, 'left');
    await warte(() => window.arena.simulation.einheit(0).bereitAb.w > 0);
    await seite.waitForTimeout(800);
    await art('schnell');
    await seite.keyboard.down('e');
    await warte(() => window.arena.simulation.einheit(0).bereitAb.e > 0);
    await seite.keyboard.up('e');
    await art('loslassen');
  });
  await pruefe('A mit Linksklick greift unterwegs den nächsten Gegner an', async () => {
    await stellen(0, -6, 0);
    const vorher = await gegnerleben();
    await seite.keyboard.press('a');
    await klick(-1, 1.5, 'left');
    await warte((v) => window.arena.simulation.einheit(2).leben < v, vorher);
    await seite.keyboard.press('s');
  });
  await pruefe('Gegner im Gebüsch verschwindet samt Lebensbalken', async () => {
    await stellen(0, 0, 0);
    // Der zweite Gegner bleibt in Sicht, sonst wäre auch sein Balken weg
    await stellen(3, 4, 0);
    await stellen(2, -4.6, 6.3, { enttarntBis: 0, verratenBis: 0 });
    await warte(() => !window.arena.darsteller.get(2).sichtbar);
    return (await seite.$$('.balkenkopf.feind[hidden]')).length === 1;
  });
  await pruefe('Partner wird im Kreis wiederbelebt', async () => {
    await stellen(0, -7, -3);
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      Object.assign(stand.einheiten[1], { leben: 0, gefallen: stand.takt });
    });
    await warte(() => document.querySelector('.ansage').textContent.includes('Partner liegt am Boden'));
    await warte(() => window.arena.simulation.einheit(1).gefallen === null, null, 20000);
    return (await seite.evaluate(() => window.arena.simulation.einheit(1).leben)) > 0;
  });
  await pruefe('Sieg zeigt das Ergebnis, „Noch ein Kampf“ beginnt neu, Esc führt zur Auswahl', async () => {
    const siegen = () => seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      Object.assign(stand.kampf, { phase: 'laeuft', beginn: stand.takt });
      for (const e of stand.einheiten) if (e.team) Object.assign(e, { leben: 0, gefallen: stand.takt });
    });
    await siegen();
    await warte(() => document.querySelector('.ergebnis h2')?.textContent === 'Sieg');
    await seite.click('text=Noch ein Kampf');
    await warte(() => window.arena.simulation?.stand.kampf.phase === 'vorbereitung' && !document.querySelector('.ergebnis'));
    await siegen();
    await warte(() => document.querySelector('.ergebnis'));
    await seite.keyboard.press('Escape');
    await warte(() => !window.arena.simulation && document.querySelector('.menue.offen'));
    return (await seite.evaluate(() => window.arena.darsteller.size)) === 0;
  });
  await pruefe('wer aus dem Gebüsch heraus zaubert, ist im selben Moment zu sehen', async () => {
    await starten('herbsthof');
    return seite.evaluate(() => {
      const { arena } = window;
      const Kampf = arena.simulation.constructor;
      arena.renderer.setAnimationLoop(null);
      arena.aufraeumen();
      arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: 'herbsthof', belegung: ['robin', 'janko', 'julian', 'cedi'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
      const { simulation: s } = arena;
      let t = performance.now();
      const bilder = (n) => { for (let i = 0; i < n; i++) arena.bild((t += 17)); };
      while (s.stand.kampf.phase !== 'laeuft') bilder(1);
      const [b] = s.karte.buesche;
      s.stand.einheiten.forEach((e, i) => Object.assign(e, i === 3 ? { x: b.x, z: b.z } : s.navigation.naechsterFreierPunkt({ x: b.x + 5 + i, z: b.z - 2 }), { ruheBis: 1e9, weg: [] }));
      bilder(6);
      const d = arena.darsteller.get(3);
      if (d.sichtbar) throw new Error('Cedi ist im Gebüsch zu sehen');
      // Beim Ausholen ist er noch versteckt, sobald der Ball fliegt, muss er zu sehen und zu hören sein
      const gesehen = {};
      const alt = arena.ereignisseZeigen;
      arena.ereignisseZeigen = function (sim, liste) {
        alt.call(this, sim, liste);
        for (const x of liste) if (x.einheit === 3) gesehen[x.art] ??= d.sichtbar;
      };
      arena.befehle.push({ art: 'faehigkeit', einheit: 3, taste: 'q', ziel: { x: 0, z: 0 } });
      bilder(60);
      delete arena.ereignisseZeigen;
      arena.laufen();
      if (gesehen.faehigkeitBeginnt !== false || gesehen.abgefeuert !== true) throw new Error(JSON.stringify(gesehen));
      return 'erst beim Schlag, nicht beim Ausholen';
    });
  });
});
gruppe('Nebel', async ({ seite, pruefe, warte, starten, stellen }) => {
  await starten();
  await stellen(1, -8, 2);
  const boden = (x, z) => seite.evaluate(([a, b]) => {
    const { arena } = window;
    const gl = arena.renderer.getContext();
    const v = arena.kamera.mitte.clone().set(a, 0, b).project(arena.kamera.kamera);
    arena.renderer.render(arena.welt.szene, arena.kamera.kamera);
    const [w, h, n] = [gl.drawingBufferWidth, gl.drawingBufferHeight, 5];
    const bild = new Uint8Array(n * n * 4);
    gl.readPixels(Math.round(((v.x + 1) / 2) * w) - 2, Math.round(((v.y + 1) / 2) * h) - 2, n, n, gl.RGBA, gl.UNSIGNED_BYTE, bild);
    return bild.reduce((s, x, i) => (i % 4 === 3 ? s : s + x), 0) / (n * n * 3);
  }, [x, z]);
  await pruefe('Gegner verschwinden außer Sichtweite und hinter Mauern samt Lebensbalken', async () => {
    const zuSehen = () => seite.evaluate(() => [2, 3].map((i) => window.arena.darsteller.get(i).ansicht.wurzel.visible));
    const balken = async () => (await seite.$$('.balkenkopf.feind:not([hidden])')).length;
    await stellen(0, -5, 0);
    await stellen(2, 3, 0, { verratenBis: 0 });
    await stellen(3, 9, 0, { verratenBis: 0 });
    if (JSON.stringify(await zuSehen()) !== '[true,false]' || (await balken()) !== 1) throw new Error(`8 und 14 m weit weg: ${await zuSehen()}, ${await balken()} Balken`);
    // Dieselbe Entfernung, einmal mit der langen Mauer dazwischen und einmal daneben
    await stellen(0, -4, 5);
    await stellen(2, -4, 11);
    await stellen(3, 3, 8);
    if (JSON.stringify(await zuSehen()) !== '[false,true]' || (await balken()) !== 1) throw new Error(`hinter und neben der Mauer: ${await zuSehen()}, ${await balken()} Balken`);
  });
  await pruefe('der Partner sieht mit', async () => {
    await stellen(0, -14, 0);
    await stellen(1, -14, 2);
    await stellen(2, 4, 0, { verratenBis: 0 });
    if (await seite.evaluate(() => window.arena.darsteller.get(2).sichtbar)) throw new Error('auch ohne den Partner zu sehen');
    await stellen(1, -3, 1);
    return seite.evaluate(() => window.arena.darsteller.get(2).sichtbar);
  });
  await pruefe('oben im Bild bleibt das Leben eines Gegners im Nebel beim zuletzt gesehenen Stand', async () => {
    const balken = () => seite.evaluate(() => Number(/[\d.]+/.exec(document.querySelector('.karte.feind i').style.transform)[0]));
    await stellen(0, -5, 0);
    await stellen(2, 1, 0, { verratenBis: 0 });
    const voll = await balken();
    await stellen(2, 14, 0, { verratenBis: 0, leben: 300 });
    const verborgen = await balken();
    await stellen(2, 1, 0);
    const gesehen = await balken();
    if (!(voll > 0.95 && verborgen === voll && gesehen < 0.4)) throw new Error([voll, verborgen, gesehen].join(', '));
  });
  await pruefe('was niemand sieht, liegt im Dunkeln und wird hell, wenn man hingeht', async () => {
    await stellen(1, -14, 2);
    await stellen(0, -8, 5);
    await stellen(2, 14, -6);
    await seite.evaluate(() => { const k = window.arena.kamera; k.zoomen(40); });
    await seite.waitForTimeout(700);
    const dunkel = await boden(4, 3);
    await stellen(0, -1, 4);
    await seite.waitForTimeout(700);
    const hell = await boden(4, 3);
    if (!(hell > dunkel * 1.4)) throw new Error(`Helligkeit ${dunkel.toFixed(0)} im Nebel, ${hell.toFixed(0)} in Sicht`);
    return `Helligkeit ${dunkel.toFixed(0)} im Nebel, ${hell.toFixed(0)} in Sicht`;
  });
  await pruefe('auch ganz herausgezoomt passt nie die ganze Karte ins Bild', async () => {
    const raus = await seite.evaluate(() => {
      const { arena } = window;
      const { grenze } = arena.simulation.karte;
      return grenze.filter((p) => { const v = arena.kamera.mitte.clone().set(p.x, 0, p.z).project(arena.kamera.kamera); return Math.abs(v.x) > 1 || Math.abs(v.y) > 1; }).length;
    });
    return raus > 0;
  });
  await pruefe('Geschosse, Funken, Schrift und Töne aus dem Nebel verraten nichts', async () => seite.evaluate(() => {
    const { arena } = window;
    const Kampf = arena.simulation.constructor;
    arena.renderer.setAnimationLoop(null);
    arena.aufraeumen();
    arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: 'herbsthof', belegung: ['robin', 'janko', 'julian', 'cedi'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
    const { simulation: s } = arena;
    let t = performance.now();
    const bilder = (n) => { for (let i = 0; i < n; i++) arena.bild((t += 17)); };
    while (s.stand.kampf.phase !== 'laeuft') bilder(1);
    const orte = [[-12, 0], [-12, 2], [10, 5.5], [11, 0]];
    s.stand.einheiten.forEach((e, i) => Object.assign(e, { x: orte[i][0], z: orte[i][1], ruheBis: 1e9, weg: [] }));
    bilder(6);
    const { funken, geschosse } = arena.effekte;
    const lebendig = () => funken.teile.filter((f) => f.alter < 1 && f.x > 2).length;
    funken.leeren();
    const toene = [];
    const altesLager = arena.ton.lage;
    arena.ton.lage = function (ort) { if (ort) toene.push(ort.x); return altesLager.call(this, ort); };
    // Der Aufschlag von Cedi fliegt 14 m weit, aus dem Nebel ins Helle
    arena.befehle.push({ art: 'faehigkeit', einheit: 3, taste: 'q', ziel: { x: -4, z: 0 } }, { art: 'faehigkeit', einheit: 2, taste: 'w', ziel: { x: 8, z: 5.5 } });
    let [dunkel, hell, falsch] = [0, 0, 0];
    for (let i = 0; i < 90; i++) {
      bilder(1);
      for (const g of s.stand.geschosse) {
        const b = geschosse.bilder.get(g.id);
        if (!b) continue;
        const weit = Math.min(...s.stand.einheiten.filter((e) => !e.team).map((e) => Math.hypot(e.x - g.x, e.z - g.z)));
        if (weit > 11.5) { if (b.wurzel.visible) falsch++; else dunkel++; } else if (weit < 10.5 && b.wurzel.visible) hell++;
      }
      falsch += lebendig();
    }
    delete arena.ton.lage;
    const laut = toene.filter((x) => x > 2).length;
    arena.laufen();
    if (falsch || laut || !dunkel || !hell) throw new Error(`falsch ${falsch}, Töne ${laut}, im Dunkeln ${dunkel}, im Hellen ${hell}`);
    return `${dunkel} Bilder lang verborgen, ${hell} lang zu sehen`;
  }));
  await pruefe('nach dem Kampf und im Menü ist kein Nebel mehr da', async () => {
    const hellste = () => seite.evaluate(() => Math.min(...window.arena.welt.sichtnebel.wert));
    if ((await hellste()) > 0.01) throw new Error('im Kampf fehlt der Nebel');
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      for (const e of stand.einheiten) if (e.team) Object.assign(e, { leben: 0, gefallen: stand.takt });
    });
    await warte(() => document.querySelector('.ergebnis'));
    if ((await hellste()) < 0.99) throw new Error('nach dem Kampf ist es noch dunkel');
    await seite.keyboard.press('Escape');
    await warte(() => !window.arena.simulation && document.querySelector('.menue.offen'));
    return (await hellste()) === 1;
  });
});

gruppe('Aron', async ({ seite, pruefe, warte, figur, bildpunkt, klick, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  await seite.click('.riege button:has-text("Aron")');
  await pruefe('Championseite zeigt Titel, Fähigkeiten, Geschichte, Stärke und Schwäche', async () => {
    const titel = await seite.textContent('.vorstellung .titel');
    await seite.click('.reiter button:has-text("Über Aron")');
    const person = await seite.innerText('.person');
    await seite.click('.reiter button:has-text("Fähigkeiten")');
    return titel === 'Magier auf Pump' && /Stärke[\s\S]+Schwäche/.test(person) && (await seite.isVisible('.erklaerung')) && !(await seite.isVisible('.person'));
  });
  await pruefe('alle vierzehn haben eine Championseite mit ihren Fähigkeiten', async () => {
    const fehlt = [];
    for (const k of await seite.$$('.riege button')) {
      await k.click();
      const da = await seite.evaluate(() => document.querySelector('.vorstellung .titel')?.textContent.length > 3 && document.querySelectorAll('.faehigkeiten button').length >= 5);
      if (!da) fehlt.push(await k.innerText());
    }
    const anzahl = (await seite.$$('.riege button')).length;
    await seite.click('.riege button:has-text("Aron")');
    if (fehlt.length) throw new Error(`Ohne Championseite: ${fehlt.join(', ')}`);
    return anzahl === 14;
  });
  await pruefe('im Menü sagt er etwas und raucht', () => warte(() => document.querySelector('.menue .spruch:not([hidden])')?.textContent.length > 5
    && window.arena.figur.rauchOrt(window.arena.kamera.mitte.clone())));
  await pruefe('mehrfaches Wechseln lässt keinen Grafikspeicher liegen', async () => {
    const wechseln = () => seite.evaluate(async () => {
      for (const id of ['joel', 'aron', 'joel', 'aron', 'joel', 'aron']) {
        window.arena.championWaehlen(id);
        await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      }
      const { geometries, textures } = window.arena.renderer.info.memory;
      return [geometries, textures];
    });
    const [a, b] = [await wechseln(), await wechseln()];
    if (b[0] > a[0] || b[1] > a[1]) throw new Error(`vorher ${a}, nachher ${b}`);
    return `${b[0]} Formen, ${b[1]} Texturen`;
  });

  await starten(true, true);
  await pruefe('Ton ist nach dem ersten Klick bereit', () => warte(() => window.arena.ton.bereit));
  await stellen(0, -2, 0);
  await stellen(2, 2, 0, { leben: 3000, mana: 300 });
  await stellen(3, 3.4, 1.6, { leben: 3000 });
  await pruefe('im normalen Angriff wirft er einen Jonglierball, der in seiner Hand kurz fehlt', async () => {
    const leben = () => seite.evaluate(() => window.arena.simulation.einheit(2).leben);
    const vorher = await leben();
    const fehlte = seite.evaluate(async () => {
      for (let i = 0; i < 400; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        if (!window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName('Wurfball').visible) return true;
      }
      return false;
    });
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
    await gespielt('ballwurf');
    await gespielt('ballklaps');
    await seite.keyboard.press('s');
    return (await fehlte) && (await leben()) < vorher;
  });
  await pruefe('Q trifft mit dem Gelbschein, darüber steht ein Stempelwort und Aron hat einen Tag frei', async () => {
    await auf('q', 2, 0);
    await warte(() => window.arena.simulation.einheit(0).vorrat === 1);
    await warte(() => document.querySelector('.ueberkopf .schein')?.textContent.length > 3);
    await warte(() => [...document.querySelectorAll('.faehigkeit > small')].some((x) => !x.hidden && x.textContent === '1'));
    await gespielt('stempel');
  });
  await pruefe('W klaut Mana und gibt einen Schild', async () => {
    await seite.evaluate(() => { window.arena.simulation.einheit(0).mana = 200; });
    const vorher = await seite.evaluate(() => window.arena.simulation.einheit(2).mana);
    await auf('w', 2, 0);
    await warte((v) => window.arena.simulation.einheit(2).mana < v - 40, vorher);
    await gespielt('muenzen');
    return (await figur()).zustaende.some((z) => z.art === 'schild');
  });
  await pruefe('R spricht den Kreis, am Ende kreisen Fragezeichen und der Vorrat ist weg', async () => {
    await seite.waitForTimeout(500);
    await auf('r', 2.4, 0.6);
    await warte(() => document.querySelector('.spruch.laut')?.textContent === '¡Solo español!');
    await warte(() => window.arena.simulation.einheit(2).zustaende.some((z) => z.art === 'betaeubt'));
    await gespielt('ole');
    return (await figur()).vorrat === 0;
  });
  await pruefe('E fährt im Kart und stellt Leitkegel auf', async () => {
    await stellen(0, -2, 0);
    await seite.keyboard.press('e');
    await klick(-6, -2);
    await warte(() => window.arena.simulation.stand.flaechen.filter((f) => f.taste === 'e').length >= 2);
    await gespielt('motor');
    await warte(() => !window.arena.simulation.einheit(0).spur);
  });
  await pruefe('steht er still, macht er Pause und das Symbol leuchtet', async () => {
    await seite.keyboard.press('s');
    await warte(() => document.querySelector('.faehigkeit.passiv.aktiv'));
    await gespielt('pause');
  });
  await pruefe('in der Pause jongliert er, beim Loslaufen hat er die Bälle wieder in der Hand', async () => {
    const zeigt = (jongliert) => warte((ja) => {
      const teil = (n) => window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName(n).visible;
      return teil('Jonglage') === ja && teil('Bälle') === !ja;
    }, jongliert);
    await zeigt(true);
    await klick(2, 1);
    await zeigt(false);
    await seite.keyboard.press('s');
  });
  await pruefe('M schaltet den Ton aus und wieder an', async () => {
    const an = () => seite.evaluate(() => window.arena.einstellungen.ton);
    await seite.keyboard.press('m');
    const aus = await an();
    await seite.keyboard.press('m');
    return aus === false && (await an()) === true;
  });
  await pruefe('Lautstärke lässt sich einstellen und bleibt gespeichert', async () => {
    await seite.keyboard.press('Escape');
    await seite.fill('.zeile:has-text("Lautstärke") input', '0.3');
    await seite.keyboard.press('Escape');
    return seite.evaluate(() => window.arena.einstellungen.lautstaerke === 0.3 && Object.values(localStorage).some((x) => x.includes('"lautstaerke":0.3')));
  });
});
gruppe('Adi Hü', async ({ seite, pruefe, warte, figur, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  /** Setzt Adi zurück: alles bereit, kein Zustand, fester Puls. */
  const frisch = (puls, trumpf = 0) => stellen(0, -2, 0, { mana: puls, trumpf, zustaende: [], bereitAb: { q: 0, w: 0, e: 0, r: 0 } });
  const namen = () => seite.$$eval('.leiste .faehigkeit .tipp strong', (l) => l.map((x) => x.textContent));

  await seite.click('.riege button:has-text("Adi Hü")');
  await pruefe('„Umziehen“ zeigt das zweite Outfit und die beiden getauschten Fähigkeiten', async () => {
    const titel = await seite.textContent('.vorstellung .titel');
    await seite.click('.umziehen');
    const name = await seite.textContent('.erklaerung strong');
    const an = await seite.evaluate(() => window.arena.menueVerwandelt);
    await seite.click('.umziehen');
    return titel === 'Vertreter auf hundertachtzig' && name === 'Stroboskop' && an && !(await seite.evaluate(() => window.arena.menueVerwandelt));
  });
  await pruefe('mehrfaches Wechseln lässt keinen Grafikspeicher liegen', async () => {
    const wechseln = () => seite.evaluate(async () => {
      for (const id of ['joel', 'adi-hue', 'joel', 'adi-hue', 'joel', 'adi-hue']) {
        window.arena.championWaehlen(id);
        await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      }
      const { geometries, textures } = window.arena.renderer.info.memory;
      return [geometries, textures];
    });
    const [a, b] = [await wechseln(), await wechseln()];
    if (b[0] > a[0] || b[1] > a[1]) throw new Error(`vorher ${a}, nachher ${b}`);
    return `${b[0]} Formen, ${b[1]} Texturen`;
  });

  await starten();
  await warte(() => window.arena.ton.bereit);
  const zaeh = { leben: 3000, werte: { ...(await seite.evaluate(() => window.arena.simulation.einheit(2).werte)), leben: 3000 } };
  await stellen(2, 1.5, 0, zaeh);
  await pruefe('statt Mana gibt es einen Puls, und eine Karte treibt ihn hoch', async () => {
    await frisch(0);
    await warte(() => document.querySelector('.balken-gross.puls span').textContent === 'Puls 60');
    await auf('q', 1.5, 0);
    await warte(() => window.arena.simulation.einheit(0).mana > 0);
    await gespielt('kartentreffer');
  });
  await pruefe('vor dem Herzbuben leuchtet ein Herz, und er trifft viel härter', async () => {
    await frisch(0, 2);
    await warte(() => document.querySelector('.faehigkeit > small.herz')?.hidden === false);
    const vorher = await seite.evaluate(() => window.arena.simulation.einheit(2).leben);
    await auf('q', 1.5, 0);
    await gespielt('herztreffer');
    const schaden = vorher - (await seite.evaluate(() => window.arena.simulation.einheit(2).leben));
    return schaden > 100 && `${Math.round(schaden)} Schaden`;
  });
  await pruefe('W klebt den Gegner fest', async () => {
    await frisch(0);
    await auf('w', 1.5, 0);
    await hat(2, 'verwurzelt');
    await gespielt('kleben');
  });
  await pruefe('E tarnt ihn und beruhigt den Puls', async () => {
    await frisch(80);
    await seite.keyboard.press('e');
    await hat(0, 'getarnt');
    await gespielt('feuerzeug');
    return (await figur()).mana < 50;
  });
  await pruefe('geht der Herzbube daneben, rastet er aus und kann nichts mehr zaubern', async () => {
    await frisch(0, 2);
    await auf('q', -2, -5);
    await hat(0, 'ausgerastet');
    await gespielt('wut');
    // Alle vier Fähigkeiten und die Zauber auf D und F
    await warte(() => document.querySelectorAll('.leiste .faehigkeit.gesperrt').length === 6);
    await seite.keyboard.press('w');
    await warte(() => document.querySelector('.meldung.offen')?.textContent === 'Du bist auf hundertachtzig');
  });
  await pruefe('R bringt Tanzfläche, Techno und zwei neue Fähigkeiten', async () => {
    await frisch(20);
    await auf('r', 0, 0);
    await hat(0, 'verwandelt');
    await warte(() => window.arena.simulation.stand.flaechen.some((f) => f.taste === 'r'));
    await gespielt('techno');
    const n = await namen();
    return n.includes('Stroboskop') && n.includes('Tanzschritt') && !n.includes('Kostprobe');
  });
  await pruefe('das Stroboskop blendet, der Tanzschritt geht durch Gegner hindurch', async () => {
    await stellen(0, -0.5, 0);
    await auf('w', 1.5, 0);
    await hat(2, 'geblendet');
    await stellen(0, 0, 0);
    await auf('e', 4, 0);
    await warte(() => window.arena.simulation.einheit(0).x > 2.6);
  });
  await pruefe('danach trägt er wieder den Pullover', async () => {
    await frisch(0);
    await warte(() => [...document.querySelectorAll('.leiste .tipp strong')].some((x) => x.textContent === 'Kostprobe'));
  });
  await pruefe('getarnte Gegner sind samt Lebensbalken weg, Blendung hellt das Bild auf', async () => {
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      const z = (art, von) => ({ art, von, bis: stand.takt + 400, staerke: 0, rest: 0 });
      stand.einheiten[2].zustaende = [z('getarnt', 2)];
      stand.einheiten[0].zustaende = [z('geblendet', 2)];
    });
    await warte(() => !window.arena.darsteller.get(2).sichtbar && Number(document.querySelector('.blendung').style.opacity) > 0.9);
    return (await seite.$$('.balkenkopf.feind[hidden]')).length === 1;
  });
});
gruppe('Robin', async ({ seite, pruefe, warte, figur, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frisch = (x = -1.5) => stellen(0, x, 0, { zustaende: [], bereitAb: { q: 0, w: 0, e: 0, r: 0 } });
  const gegner = () => seite.evaluate(() => window.arena.simulation.einheit(2).leben);
  const angreifen = () => seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
  /** Wartet, bis Robin den Gegenstand bei sich hat, oder eben nicht. */
  const zeigt = (name, soll) => warte(([n, ja]) => window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName(n).visible === ja, [name, soll]);

  await seite.click('.riege button:has-text("Robin")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Assassine auf deine Rechnung'
      && namen.join() === 'Zur Brust genommen,Olympiaday-Pokal,Pivot-Tabelle,Vollgas,Hütchenspiel';
  });
  await pruefe('mehrfaches Wechseln lässt keinen Grafikspeicher liegen', async () => {
    const wechseln = () => seite.evaluate(async () => {
      for (const id of ['joel', 'robin', 'joel', 'robin', 'joel', 'robin']) {
        window.arena.championWaehlen(id);
        await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      }
      const { geometries, textures } = window.arena.renderer.info.memory;
      return [geometries, textures];
    });
    const [a, b] = [await wechseln(), await wechseln()];
    if (b[0] > a[0] || b[1] > a[1]) throw new Error(`vorher ${a}, nachher ${b}`);
    return `${b[0]} Formen, ${b[1]} Texturen`;
  });

  await starten();
  await warte(() => window.arena.ton.bereit);
  const zaeh = { leben: 6000, werte: { ...(await seite.evaluate(() => window.arena.simulation.einheit(2).werte)), leben: 6000 } };
  await stellen(2, 0, 0, zaeh);
  await pruefe('er trägt das Bierglas und schlägt damit zu', async () => {
    await frisch();
    await zeigt('Bierglas', true);
    await angreifen();
    await gespielt('glasschlag');
    await seite.keyboard.press('s');
  });
  await pruefe('seine Treffer heilen ihn, unter vier Augen steht 1:1 an der Passive', async () => {
    await stellen(0, -1.5, 0, { leben: 700 });
    await angreifen();
    await warte(() => window.arena.simulation.einheit(0).leben > 700);
    await seite.keyboard.press('s');
    const steht = (text) => warte((soll) => {
      const p = document.querySelector('.leiste .passiv');
      return p.querySelector('b').textContent === soll && p.classList.contains('aktiv') === !!soll;
    }, text);
    await stellen(3, 0, 2);
    await steht('');
    await stellen(3, 11, 0);
    await steht('1:1');
  });
  await pruefe('Q wirft den Pokal aus der Hand, kurz danach kommt die Rechnung', async () => {
    await frisch(-3);
    await zeigt('Pokal', true);
    const vorher = await gegner();
    await auf('q', 0, 0);
    await gespielt('pokalwurf');
    await zeigt('Pokal', false);
    await warte(() => window.arena.simulation.stand.spaeter.length > 0);
    const gleich = vorher - (await gegner());
    await gespielt('pokaltreffer');
    await warte(() => window.arena.simulation.stand.spaeter.length === 0);
    await gespielt('kasse');
    await seite.evaluate(() => { window.arena.simulation.einheit(0).bereitAb.q = 0; });
    await zeigt('Pokal', true);
    const ganz = vorher - (await gegner());
    return gleich > 0 && ganz > gleich * 2 && `erst ${Math.round(gleich)}, dann ${Math.round(ganz - gleich)} Schaden`;
  });
  await pruefe('W verwirrt den Gegner, und er läuft von selbst los', async () => {
    await stellen(2, 1, 0);
    await frisch();
    await auf('w', 1, 0);
    await hat(2, 'verwirrt');
    await gespielt('fehlerton');
    await warte(() => {
      const e = window.arena.simulation.einheit(2);
      return Math.hypot(e.x - 1, e.z) > 0.5;
    });
    await warte(() => !window.arena.simulation.einheit(2).zustaende.some((z) => z.art === 'verwirrt'));
  });
  await pruefe('E rast ohne Bierglas im Kart durch den Gegner bis zum Mauszeiger', async () => {
    await stellen(2, 0.5, 0.2);
    await frisch(-2.5);
    const vorher = await gegner();
    // Die Fahrt dauert keine halbe Sekunde. Mitschreiben, was dabei zu sehen war
    const sah = seite.evaluate(async () => {
      const teil = (n) => window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName(n);
      for (let i = 0; i < 400; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        if (teil('Kart').visible) return teil('Bierglas').visible ? 'Das Glas ist noch da' : 'gut';
      }
      return 'Kein Kart zu sehen';
    });
    await auf('e', 3.5, 0);
    const ergebnis = await sah;
    if (ergebnis !== 'gut') throw new Error(ergebnis);
    await warte(() => window.arena.simulation.einheit(0).x > 3);
    await gespielt('rempler');
    await zeigt('Kart', false);
    await zeigt('Bierglas', true);
    return (await gegner()) < vorher && Math.abs((await figur()).x - 3.5) < 0.6;
  });
  await pruefe('R stülpt beiden ein Hütchen über, danach steht Robin hinter dem betäubten Gegner', async () => {
    await stellen(2, 0, 0, { blickX: -1, blickZ: 0, zustaende: [] });
    await frisch();
    await seite.evaluate(() => { window.arena.simulation.einheit(0).leben = 900; });
    const vorher = await gegner();
    // Die Hütchen wirbeln keine anderthalb Sekunden. Mitschreiben, was dabei zu sehen war
    const sah = seite.evaluate(async () => {
      const { arena } = window;
      const hut = (n) => arena.welt.szene.getObjectByName(`Hütchen ${n}`);
      const da = { huetchen: 0, figur: 0, bewegt: false, bier: false };
      let start = null;
      for (let i = 0; i < 900; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        const alle = ['gegner', 'robin', 'leer'].map(hut);
        const laeuft = arena.simulation.einheit(2).zustaende.some((z) => z.art === 'huetchen');
        if (laeuft && alle.every((h) => h.visible)) {
          da.huetchen++;
          start ??= alle[0].position.clone();
          const { x, z } = alle[0].position;
          if (Math.hypot(x - start.x, z - start.z) > 1) da.bewegt = true;
          if (da.huetchen > 25 && [0, 2].some((id) => arena.darsteller.get(id).ansicht.wurzel.visible)) da.figur++;
        }
        const bier = arena.welt.szene.getObjectByName('Bier unterm Hütchen');
        if (bier.parent.visible) da.bier = true;
        if (da.huetchen && !laeuft && da.bier && !bier.parent.visible) break;
      }
      return da;
    });
    await auf('r', 0, 0);
    await hat(2, 'huetchen');
    await gespielt('huetchenplopp');
    await gespielt('huetchenschub');
    await hat(2, 'betaeubt');
    await gespielt('huetchenauf');
    const { x, leben } = await seite.evaluate(() => window.arena.simulation.einheit(0));
    const da = await sah;
    if (da.huetchen < 10 || da.figur || !da.bewegt || !da.bier) throw new Error(JSON.stringify(da));
    return x > 0.8 && leben > 900 && (await gegner()) < vorher && `${Math.round(vorher - (await gegner()))} Schaden`;
  });
  await pruefe('endet eine Bewegung im selben Bild, in dem die nächste beginnt, läuft die nächste trotzdem zu Ende', async () => {
    await frisch();
    const haengt = await seite.evaluate(() => {
      const { arena } = window;
      const [d, e] = [arena.darsteller.get(0), arena.simulation.einheit(0)];
      const weiter = (dt) => d.aktualisieren(dt, e, 0, arena.simulation.stand);
      let falsch = 0;
      for (const rest of [0.01, 0.03, 0.05, 0.07, 0.09]) {
        d.ansicht.ausholen('huetchenspiel', 0.2);
        const { aktion } = d.ansicht.bewegung;
        while (aktion.time < aktion.getClip().duration - rest) weiter(0.01);
        d.ansicht.ausholen('pokalwurf', 0.05);
        const zweite = d.ansicht.bewegung.aktion;
        // Zehn Bilder je Sekunde
        weiter(0.1);
        // Solange der Wurf läuft, darf ihn nichts verdrängen
        if (zweite.time < zweite.getClip().duration && d.ansicht.aktiv !== zweite) falsch++;
        for (let i = 0; i < 40; i++) weiter(0.1);
        if (d.ansicht.bewegung || !d.ansicht.wurzel.getObjectByName('Bierglas').visible) falsch++;
      }
      return falsch;
    });
    if (haengt) throw new Error(`${haengt}-mal hängen geblieben`);
  });
});
gruppe('Kusi', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { zustaende: [], bereitAb: { q: 0, w: 0, e: 0, r: 0 }, ...mehr });
  const gegner = () => seite.evaluate(() => window.arena.simulation.einheit(2).leben);
  /** Schreibt mit, ob ein Gegenstand in den nächsten Bildern zu sehen war. */
  const sah = (name) => seite.evaluate(async (n) => {
    for (let i = 0; i < 400; i++) {
      await new Promise((f) => requestAnimationFrame(f));
      if (window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName(n).visible) return true;
    }
    return false;
  }, name);

  await seite.click('.riege button:has-text("Kusi")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der Dickschädel vom Calisthenics-Park'
      && namen.join() === 'Dickschädel,Muscle-up,Großputz,Homeoffice,Leonie ruft an: ab nach Hause!';
  });
  await starten();
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 0, 0, { leben: 6000, werte: { ...(await seite.evaluate(() => window.arena.simulation.einheit(2).werte)), leben: 6000 } });
  await pruefe('jeder vierte Schlag ist eine Kopfnuss und betäubt', async () => {
    await frisch(-1.5, { passiv: { ...(await seite.evaluate(() => window.arena.simulation.einheit(0).passiv)), zaehler: 3 } });
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
    await hat(2, 'betaeubt');
    await gespielt('kopfnuss');
    await seite.keyboard.press('s');
  });
  await pruefe('Q stellt eine Stange auf und bringt ihn mit den Füßen voran zum Gegner', async () => {
    await stellen(2, 1.5, 0);
    await frisch(-3);
    const vorher = await gegner();
    const stange = seite.evaluate(async () => {
      for (let i = 0; i < 400; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        if (window.arena.effekte.aufsteller.gruppe.children.some((n) => n.visible)) return true;
      }
      return false;
    });
    await auf('q', 1.5, 0);
    await hat(2, 'verlangsamt');
    await gespielt('klimmzug');
    return (await stange) && (await gegner()) < vorher && `${Math.round(vorher - (await gegner()))} Schaden`;
  });
  await pruefe('W wischt mit dem Mopp und putzt Bremsen und Feuer von ihm und seinem Partner', async () => {
    await stellen(2, 0, 0);
    const klebt = () => seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      return ['verlangsamt', 'verwurzelt', 'brennt'].map((art) => ({ art, von: 2, bis: stand.takt + 1200, staerke: 0.3, rest: 0 }));
    });
    await stellen(1, -2.5, 1, { zustaende: await klebt() });
    await frisch(-1.5, { zustaende: await klebt() });
    const vorher = await gegner();
    const mopp = sah('Mopp');
    await auf('w', 0, 0);
    await hat(1, 'schneller');
    await gespielt('wischen');
    await gespielt('sauber');
    const rest = await seite.evaluate(() => [0, 1].flatMap((i) => window.arena.simulation.einheit(i).zustaende.map((z) => z.art)).filter((a) => a !== 'schneller'));
    if (rest.length) throw new Error(`Übrig: ${rest}`);
    return (await mopp) && (await gegner()) < vorher;
  });
  await pruefe('E lässt einen Doppelgänger am Laptop zurück, und er selbst ist unsichtbar', async () => {
    await stellen(2, 2.5, 0);
    await frisch(-1.5);
    await auf('e', 0, 0);
    await hat(0, 'getarnt');
    await gespielt('laptop');
    await warte(() => {
      const b = window.arena.attrappen.bild(100);
      return b?.ansicht.wurzel.visible && b.ansicht.wurzel.getObjectByName('Laptop').visible && document.querySelectorAll('.balkenkopf.ich').length === 2;
    });
  });
  await pruefe('der Doppelgänger fängt drei Schläge ab und meldet sich dann ab', async () => {
    const leben = await seite.evaluate(() => window.arena.simulation.einheit(0).leben);
    await stellen(2, -0.4, 0);
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      stand.attrappen[0].bis = stand.takt + 6000;
      window.arena.befehle.push({ art: 'bewegen', einheit: 0, ziel: { x: -4, z: 2 } }, { art: 'angreifen', einheit: 2, ziel: 100 });
    });
    await warte(() => window.arena.simulation.stand.attrappen.length === 0);
    await gespielt('abgemeldet');
    await warte(() => document.querySelectorAll('.balkenkopf.ich').length === 1);
    return (await seite.evaluate(() => window.arena.simulation.einheit(0).leben)) >= leben;
  });
  await pruefe('auch gegnerische Doppelgänger lassen sich anklicken', async () => {
    await stellen(2, 3, -2);
    await frisch(-3);
    await seite.evaluate(() => {
      const { arena } = window;
      const { stand } = arena.simulation;
      arena.attrappen.aufbauen(arena.modelle, [{ id: 2, champion: 'meggl' }], () => 'feind');
      stand.attrappen.push({ id: 102, von: 2, team: stand.einheiten[2].team, x: 0, z: 0, blickX: -1, blickZ: 0, treffer: 3, leben: 900, beginn: stand.takt, bis: stand.takt + 6000 });
    });
    await warte(() => window.arena.attrappen.bild(102)?.ansicht.wurzel.visible);
    const p = await bildpunkt(0, 0);
    await seite.mouse.move(p.x, p.y - 20);
    await warte(() => window.arena.unterMaus === 102);
    await seite.mouse.click(p.x, p.y - 20, { button: 'right' });
    await warte(() => (window.arena.simulation.stand.attrappen[0]?.treffer ?? 0) < 3);
    await seite.keyboard.press('s');
    await seite.evaluate(() => {
      window.arena.simulation.stand.attrappen = [];
    });
  });
  await pruefe('R lässt das Handy klingeln, und der Gegner läuft nach Hause', async () => {
    await stellen(2, 1.5, 0, { zustaende: [] });
    await frisch(-1.5);
    const vorher = await gegner();
    const handy = sah('Handy');
    await auf('r', 1.5, 0);
    await hat(2, 'heimwaerts');
    await gespielt('klingeln');
    await warte(() => window.arena.darsteller.get(2).handy.visible);
    await warte(() => {
      const e = window.arena.simulation.einheit(2);
      return Math.hypot(e.x - 1.5, e.z) > 1.5;
    });
    return (await handy) && (await gegner()) < vorher && `${Math.round(vorher - (await gegner()))} Schaden`;
  });
});
gruppe('Janik', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { zustaende: [], bereitAb: { q: 0, w: 0, e: 0, r: 0 }, ...mehr });
  const gegner = () => seite.evaluate(() => window.arena.simulation.einheit(2).leben);
  const janik = () => seite.evaluate(() => structuredClone(window.arena.simulation.einheit(0)));
  const meter = async (zaehler) => ({ passiv: { ...(await janik()).passiv, zaehler } });
  /** Steht irgendwo in der Anzeige genau dieser Text? */
  const steht = (wo, text) => warte(([w, t]) => [...document.querySelectorAll(w)].some((n) => n.textContent === t), [wo, text]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'j', 'joel', 'j', 'joel', 'j']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'j') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Janik")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Schneller als sein Kartenglück'
      && namen.join() === 'Warmgelaufen,Zwischensprint,Spiegelglatze,Doppelt oder nichts,Schlussrunde';
  });
  await starten();
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3.5, -2, { leben: 6000, werte: { ...(await seite.evaluate(() => window.arena.simulation.einheit(2).werte)), leben: 6000 } });
  await pruefe('die Anzeige zählt Meter, danach sitzt der nächste Schlag', async () => {
    await frisch(-4, await meter(0));
    await seite.evaluate(() => window.arena.befehle.push({ art: 'bewegen', einheit: 0, ziel: { x: -1.5, z: 0 } }));
    await steht('.leiste *', '2 m');
    await stellen(2, 0, 0);
    await frisch(-2.6, await meter(9.7));
    const vorher = await gegner();
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
    await gespielt('warm');
    await gespielt('wucht');
    await seite.keyboard.press('s');
    return `${Math.round(vorher - (await gegner()))} Schaden`;
  });
  await pruefe('Q sprintet durch den Gegner hindurch', async () => {
    await stellen(2, 0, 0);
    await frisch(-1.8);
    const vorher = await gegner();
    await auf('q', 3, 0);
    await gespielt('spurt');
    await warte(() => window.arena.simulation.einheit(0).x > 1.5);
    return (await gegner()) < vorher && `${Math.round(vorher - (await gegner()))} Schaden`;
  });
  await pruefe('W blendet mit der Glatze, und der Schlag des Gegners geht daneben', async () => {
    await stellen(2, 0, 0, { zustaende: [] });
    await frisch(-1.4);
    await auf('w', 0, 0);
    await hat(2, 'geblendet');
    await gespielt('glanz');
    const { leben } = await janik();
    await seite.evaluate(() => {
      window.arena.simulation.einheit(2).zustaende.find((z) => z.art === 'geblendet').bis += 600;
      window.arena.befehle.push({ art: 'angreifen', einheit: 2, ziel: 0 });
    });
    await steht('.ueberkopf *', 'Daneben');
    const danach = (await janik()).leben;
    await stellen(2, 0, 0, { zustaende: [] });
    return danach >= leben;
  });
  await pruefe('E verloren: Karte neben dem Gegner, danach wird Janik langsamer', async () => {
    await stellen(2, 1, 0);
    await frisch(-1.5);
    await auf('e', 1, 0);
    await warte(() => window.arena.darsteller.get(2).wette.visible);
    await gespielt('pokern');
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      stand.spaeter[0].faellig = stand.takt + 20;
    });
    await hat(0, 'verlangsamt');
    await gespielt('verloren');
    await warte(() => !window.arena.darsteller.get(2).wette.visible);
  });
  await pruefe('R macht schneller, überrundet und endet unter dem Zielbogen', async () => {
    await stellen(2, 0, 0.8);
    await frisch(-3, await meter(0));
    const vorher = await gegner();
    const bogen = seite.evaluate(async () => {
      for (let i = 0; i < 1500; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        if (window.arena.effekte.aufsteller.gruppe.children.some((n) => n.visible)) return true;
      }
      return false;
    });
    await auf('r', 0, 0);
    await warte(() => window.arena.simulation.einheit(0).runde);
    await gespielt('startschuss');
    await seite.evaluate(() => window.arena.befehle.push({ art: 'bewegen', einheit: 0, ziel: { x: 3, z: 0 } }));
    await gespielt('ueberrundet');
    const mitte = await gegner();
    await seite.evaluate(() => window.arena.befehle.push({ art: 'bewegen', einheit: 0, ziel: { x: 0.6, z: 0 } }));
    await gespielt('zieleinlauf');
    await hat(2, 'verlangsamt');
    const ende = await gegner();
    return (await bogen) && mitte < vorher && ende < mitte && `${Math.round(vorher - ende)} Schaden`;
  });
  await pruefe('E gewonnen: Fällt der Gegner, sind Q und E sofort wieder bereit', async () => {
    await stellen(2, 1, 0, { leben: 40, zustaende: [] });
    await frisch(-1.5, { bereitAb: { q: 1e6, w: 0, e: 0, r: 0 } });
    await auf('e', 1, 0);
    await gespielt('gewonnen');
    const { bereitAb } = await janik();
    const takt = await seite.evaluate(() => window.arena.simulation.stand.takt);
    return bereitAb.q <= takt && bereitAb.e <= takt;
  });
});

gruppe('Janko', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { ...frei, ...mehr });
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  /** Steht irgendwo in der Anzeige genau dieser Text? */
  const steht = (wo, text) => warte(([w, t]) => [...document.querySelectorAll(w)].some((n) => n.textContent === t), [wo, text]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'janko', 'joel', 'janko', 'joel', 'janko']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'janko') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Janko")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Mit dem Handy immer live dabei'
      && namen.join() === 'Story läuft,Selfie mit Blitz,Filter drauf,Guter Riecher,Gleich wieder weg';
  });
  await pruefe('alle vierzehn stehen in einer Reihe', async () => {
    const reihen = await seite.$$eval('.riege button', (k) => k.map((n) => n.offsetTop));
    return new Set(reihen).size === 1;
  });
  await starten();
  await warte(() => window.arena.ton.bereit);
  await stellen(1, -3, 1.5, frei);
  await stellen(2, 3.5, -2, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('Treffer des Partners bringen Herzen, beim zehnten werden beide geheilt', async () => {
    await stellen(2, 0.6, 1.5, frei);
    await stellen(1, -0.6, 1.5, { ...frei, leben: 500 });
    await frisch(-3, { leben: 600, passiv: { ...(await figur(0)).passiv, zaehler: 8 } });
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 1, ziel: 2 }));
    await steht('.leiste .passiv b', '9');
    await gespielt('herzchen');
    await gespielt('storyvoll');
    await steht('.ueberkopf *', '10 ♥');
    const [ich, partner] = [await figur(0), await figur(1)];
    await seite.evaluate(() => window.arena.befehle.push({ art: 'stopp', einheit: 1 }));
    return ich.leben > 660 && partner.leben > 560 && `Janko +${Math.round(ich.leben - 600)}, Partner +${Math.round(partner.leben - 500)}`;
  });
  await pruefe('Angriff wirft Reaktionen, Q blitzt und blendet im Kegel', async () => {
    await stellen(1, -5, 2, frei);
    await stellen(2, 1.5, 0, frei);
    await frisch(-1.5);
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
    await gespielt('tippen');
    await gespielt('plopp');
    await seite.keyboard.press('s');
    const { leben } = await figur(2);
    await auf('q', 1.5, 0);
    await gespielt('blitzlicht');
    await hat(2, 'geblendet');
    const danach = (await figur(2)).leben;
    return danach < leben && `${Math.round(leben - danach)} Schaden`;
  });
  await pruefe('W gibt dem Partner Schild und Blumenkranz, ist keiner in der Nähe, bekommt sie Janko', async () => {
    await stellen(1, -3, 1.5, frei);
    await frisch();
    await auf('w', 0, 0);
    await hat(1, 'schild');
    await gespielt('filter');
    await warte(() => window.arena.darsteller.get(1).kranz.visible && !window.arena.darsteller.get(0).kranz.visible);
    await stellen(1, -9, 0, frei);
    await frisch(1.5);
    await auf('w', 0, 0);
    await hat(0, 'schild');
    await warte(() => window.arena.darsteller.get(0).kranz.visible);
  });
  await pruefe('E verrät den Gegner im Gebüsch, und Janko läuft schneller auf ihn zu', async () => {
    const busch = await seite.evaluate(() => {
      const { buesche } = window.arena.simulation.karte;
      const b = [...buesche].sort((a, c) => Math.hypot(a.x, a.z) - Math.hypot(c.x, c.z))[0];
      return { x: b.x, z: b.z };
    });
    await stellen(1, -3, 1.5, frei);
    await stellen(2, busch.x, busch.z, frei);
    await frisch(0);
    await warte(() => !window.arena.darsteller.get(2).sichtbar);
    await seite.keyboard.press('e');
    await gespielt('schnueffeln');
    await steht('.ueberkopf *', 'Gerochen!');
    await warte(() => window.arena.darsteller.get(2).sichtbar && window.arena.darsteller.get(2).duft.visible);
    await seite.evaluate((ziel) => window.arena.befehle.push({ art: 'bewegen', einheit: 0, ziel }), busch);
    await warte(() => window.arena.simulation.einheit(0).faehrte?.dran);
    await seite.keyboard.press('s');
  });
  await pruefe('R macht ein Gruppenbild, danach sind beide getarnt und geheilt', async () => {
    await stellen(2, 3.5, -2, frei);
    await stellen(1, -3, 1.5, { ...frei, leben: 500 });
    await frisch(-1.5, { leben: 600 });
    const rahmen = seite.evaluate(async () => {
      let meiste = 0;
      for (let i = 0; i < 900 && meiste < 2; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        meiste = Math.max(meiste, window.arena.effekte.aufsteller.gruppe.children.filter((n) => n.visible).length);
      }
      return meiste;
    });
    await auf('r', 0, 0);
    await hat(0, 'getarnt');
    await hat(1, 'getarnt');
    await gespielt('gruppenbild');
    const [ich, partner] = [await figur(0), await figur(1)];
    return (await rahmen) === 2 && ich.leben > 800 && partner.leben > 700 && `Janko +${Math.round(ich.leben - 600)}, Partner +${Math.round(partner.leben - 500)}`;
  });
});

gruppe('Bastü', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { ...frei, ...mehr });
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  /** Steht irgendwo in der Anzeige ein Text, auf den das Muster passt? */
  const steht = (wo, muster) => warte(([w, m]) => [...document.querySelectorAll(w)].some((n) => new RegExp(m).test(n.textContent)), [wo, muster]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'bastue', 'joel', 'bastue', 'joel', 'bastue']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'bastue') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Bastü")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Die Buchhaltung mit Überstunden'
      && namen.join() === 'Leicht zu überreden,Schweißausbruch,Überstunden,Umbuchen,Jahresabschluss';
  });
  await starten();
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3.5, -2, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('zaubert der Partner, ist Bastü überredet, und seine Fähigkeiten leuchten', async () => {
    await stellen(1, -3, 1.5, frei);
    await frisch();
    await seite.evaluate(() => window.arena.befehle.push({ art: 'faehigkeit', einheit: 1, taste: 'q', ziel: { x: 0, z: 1.5 } }));
    await gespielt('ueberredet');
    await warte(() => document.querySelector('.leiste .passiv').classList.contains('aktiv') && document.querySelectorAll('.leiste .faehigkeit.bereit').length >= 3);
    await seite.keyboard.press('w');
    await hat(1, 'fleissig');
    const rest = await seite.evaluate(() => {
      const { simulation: s } = window.arena;
      return (s.einheit(1).zustaende.find((z) => z.art === 'fleissig').bis - s.stand.takt) / 60;
    });
    await warte(() => !document.querySelector('.leiste .passiv').classList.contains('aktiv'));
    return rest > 4 && `Überstunden noch ${rest.toFixed(1)} von 5,2 s`;
  });
  await pruefe('Angriff wirft Büromaterial', async () => {
    await stellen(1, -5, 2, frei);
    await stellen(2, 1.5, 0, frei);
    await frisch(-1.5);
    const { leben } = await figur(2);
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 }));
    await gespielt('kuli');
    await gespielt('klacken');
    await seite.keyboard.press('s');
    return (await figur(2)).leben < leben;
  });
  await pruefe('Q legt eine Pfütze, der Gegner rutscht aus und sitzt am Boden', async () => {
    await stellen(2, 1.5, 0, frei);
    await frisch(-2.5);
    await auf('q', 1.5, 0);
    await gespielt('abwischen');
    await gespielt('ausrutschen');
    await hat(2, 'betaeubt');
    await steht('.ueberkopf *', '^Ausgerutscht!$');
    await warte(() => window.arena.effekte.pfuetzen.gruppe.children.length === 1);
    await warte(() => !window.arena.simulation.einheit(2).zustaende.some((z) => z.art === 'betaeubt'));
    await hat(2, 'verlangsamt');
    await warte(() => !window.arena.effekte.pfuetzen.gruppe.children.length);
  });
  await pruefe('W kostet Bastü Leben, beim Partner laufen die Abklingzeiten 30 Prozent schneller', async () => {
    await stellen(2, 6, -4, frei);
    await stellen(1, -3, 1.5, frei);
    await frisch();
    const { leben } = await figur(0);
    await seite.keyboard.press('w');
    await gespielt('tastatur');
    await hat(1, 'fleissig');
    await steht('.ueberkopf *', '^−\\d+ Leben$');
    await steht('.dauerzeichen span', '^Überstunden$');
    await warte(() => window.arena.darsteller.get(1).uhr.visible && !window.arena.darsteller.get(0).uhr.visible);
    const danach = (await figur(0)).leben;
    const [takte, gewartet] = await seite.evaluate(async () => {
      const { simulation: s } = window.arena;
      const e = s.einheit(1);
      const von = s.stand.takt;
      e.bereitAb.q = von + 600;
      while (s.stand.takt < von + 40) await new Promise((f) => requestAnimationFrame(f));
      return [s.stand.takt - von, 600 - (e.bereitAb.q - s.stand.takt)];
    });
    return danach < leben && gewartet >= takte * 1.2 && gewartet <= takte * 1.4 && `−${Math.round(leben - danach)} Leben, in ${takte} Takten sind ${Math.round(gewartet)} vergangen`;
  });
  await pruefe('E bucht Schaden am Partner auf Bastü um', async () => {
    await stellen(1, -3, 1.5, frei);
    await frisch(-1.5);
    await stellen(2, -1.6, 1.5, frei);
    await seite.keyboard.press('e');
    await gespielt('buchen');
    await hat(1, 'umgebucht');
    await steht('.dauerzeichen span', '^Umgebucht$');
    const [ich, partner] = [await figur(0), await figur(1)];
    await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 2, ziel: 1 }));
    await gespielt('beleg');
    const [ichNach, partnerNach] = [await figur(0), await figur(1)];
    await seite.evaluate(() => window.arena.befehle.push({ art: 'stopp', einheit: 2 }));
    return ichNach.leben < ich.leben && partnerNach.leben < partner.leben && `Bastü −${Math.round(ich.leben - ichNach.leben)}, Partner −${Math.round(partner.leben - partnerNach.leben)}`;
  });
  await pruefe('R rechnet den Schaden zusammen, heilt beide und trifft ringsum', async () => {
    await stellen(2, 1, 0, frei);
    await stellen(1, -2.5, 1.5, { ...frei, leben: 500 });
    await frisch(-1.5, { leben: 600 });
    await seite.keyboard.press('r');
    await gespielt('rechenmaschine');
    await warte(() => window.arena.simulation.einheit(0).abschluss);
    await seite.evaluate(() => {
      const blatt = window.arena.effekte.kontenblatt;
      const schliessen = blatt.schliessen.bind(blatt);
      window.blaetter = 0;
      blatt.schliessen = (ort, radius) => { window.blaetter++; schliessen(ort, radius); };
      window.arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 });
    });
    await steht('.balkenkopf .summe', '^[1-9]');
    await steht('.leiste .faehigkeit > small.kasse', '^[1-9]');
    await warte(() => window.arena.simulation.einheit(0).abschluss?.summe > 60);
    await seite.keyboard.press('s');
    const vorher = [await figur(0), await figur(1), await figur(2)];
    await gespielt('bilanz');
    await steht('.ueberkopf *', '^Summe: \\d');
    const nachher = [await figur(0), await figur(1), await figur(2)];
    const [ich, partner, gegner] = nachher.map((e, i) => Math.round(e.leben - vorher[i].leben));
    await warte(() => document.querySelector('.leiste .faehigkeit > small.kasse').hidden && [...document.querySelectorAll('.balkenkopf .summe')].every((n) => n.hidden));
    return (await seite.evaluate(() => window.blaetter)) === 1 && ich > 130 && partner > 130 && gegner < -80 && `Bastü +${ich}, Partner +${partner}, Gegner ${gegner}`;
  });
  await pruefe('ohne Partner in der Nähe arbeitet er für sich selbst', async () => {
    await stellen(2, 6, -4, frei);
    await stellen(1, -9, 3, frei);
    await frisch(5);
    await seite.keyboard.press('w');
    await hat(0, 'fleissig');
    await seite.keyboard.press('e');
    await hat(0, 'umgebucht');
  });
});

gruppe('Cedi', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { ...frei, ...mehr });
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  /** Steht irgendwo in der Anzeige ein Text, auf den das Muster passt? */
  const steht = (wo, muster) => warte(([w, m]) => [...document.querySelectorAll(w)].some((n) => !n.hidden && new RegExp(m).test(n.textContent)), [wo, muster]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'cedi', 'joel', 'cedi', 'joel', 'cedi']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'cedi') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Cedi")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der Flachwitz mit Aufschlag'
      && namen.join() === '15, 30, 40, Spiel!,Aufschlag,Flachwitz,Pasta-Pause,Matchball';
  });
  await starten();
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3.5, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('zählt die Bälle mit: 15, 30, 40, dann fliegt ein Ass', async () => {
    await frisch(-1.5);
    await seite.evaluate(() => {
      const { arena } = window;
      window.staende = [];
      const beobachten = () => {
        const n = [...document.querySelectorAll('.balkenkopf .punkte')].find((x) => !x.hidden);
        const text = n?.textContent ?? '';
        if (window.staende.at(-1) !== text) window.staende.push(text);
        window.feld ??= [];
        const p = document.querySelector('.leiste .passiv');
        if (text === '40' && p.classList.contains('aktiv') && p.textContent.includes('40')) window.feld.push(1);
        if (window.staende.length < 12) requestAnimationFrame(beobachten);
      };
      beobachten();
      arena.befehle.push({ art: 'angreifen', einheit: 0, ziel: 2 });
    });
    await gespielt('asstreffer');
    await steht('.ueberkopf > *', '^Spiel!$');
    await seite.keyboard.press('s');
    const [staende, feld, toene] = await seite.evaluate(() => [window.staende.filter(Boolean).slice(0, 3).join(), window.feld.length, window.arena.ton.gespielt]);
    return staende === '15,30,40' && feld > 0 && toene.ballschlag >= 3 && toene.ass >= 1 && toene.punkt >= 3;
  });
  await pruefe('der Punktestand verfällt nach sechs Sekunden', async () => {
    await stellen(2, 3.5, 0, { zustaende: [] });
    await frisch(-1.5);
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      window.arena.simulation.einheit(2).zustaende.push({ art: 'angezaehlt', bis: stand.takt + 70, staerke: 2, von: 0 });
    });
    await steht('.balkenkopf .punkte', '^30$');
    await warte(() => [...document.querySelectorAll('.balkenkopf .punkte')].every((n) => n.hidden));
  });
  await pruefe('Q fliegt weit und durch beide Gegner', async () => {
    await stellen(2, 2, 0, frei);
    await stellen(3, 6, 0, frei);
    await frisch(-3);
    const [a, b] = [await figur(2), await figur(3)];
    await auf('q', 4, 0);
    await gespielt('aufschlagen');
    await warte(([x, y]) => window.arena.simulation.einheit(2).leben < x && window.arena.simulation.einheit(3).leben < y, [a.leben, b.leben]);
    await stellen(3, 14, -10);
  });
  await pruefe('W erzählt einen Witz, der Gegner bleibt stehen, ein Strohballen rollt, dann kommt die Antwort', async () => {
    await stellen(2, 1.5, 0, frei);
    await frisch(-1.5);
    await auf('w', 1.5, 0);
    await gespielt('pointe');
    await steht('.spruch', 'Faxen|Pony|Wanderine|Nuschel|Jäger|Güter');
    await hat(2, 'verwurzelt');
    await warte(() => { const d = window.arena.darsteller.get(2); return d.fessel.visible && d.rollt; });
    await steht('.spruch', '^(Oh nein …|Der war schlecht\\.|Hä\\?|Bitte nicht noch einen\\.|Aua\\.|Ich lach später\\.)$');
    await warte(() => !window.arena.simulation.einheit(2).zustaende.some((z) => z.art === 'verwurzelt'));
    await hat(2, 'verlangsamt');
    await warte(() => !window.arena.darsteller.get(2).fessel.visible);
  });
  await pruefe('E heilt und macht seine Schläge schneller, in der Hand ist solange der Teller', async () => {
    await stellen(2, 6, -4, frei);
    await frisch(-1.5, { leben: 500 });
    const gesehen = seite.evaluate(async () => {
      const f = window.arena.darsteller.get(0).ansicht.wurzel;
      const [teller, schlaeger] = ['Teller', 'Schlaeger'].map((n) => f.getObjectByName(n));
      for (let i = 0; i < 400; i++) {
        if (teller.visible && !schlaeger.visible) return true;
        await new Promise((r) => requestAnimationFrame(r));
      }
      return false;
    });
    await seite.keyboard.press('e');
    await gespielt('schluerfen');
    await hat(0, 'angriffstempo');
    const { leben } = await figur(0);
    await warte(() => { const f = window.arena.darsteller.get(0).ansicht.wurzel; return f.getObjectByName('Schlaeger').visible && !f.getObjectByName('Teller').visible; });
    return (await gesehen) && leben > 640 && `+${Math.round(leben - 500)} Leben`;
  });
  await pruefe('R zeigt beim Zielen drei Kreise, der Ball schlägt dreimal auf und trifft jeden einmal', async () => {
    await stellen(2, 1.5, 0, frei);
    await stellen(3, 6, 0, frei);
    await frisch(-4);
    const p = await bildpunkt(1.5, 0);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.down('r');
    await warte(() => { const z = window.arena.zielanzeige; return z.form.visible && z.weitere.filter((n) => n.visible).length === 2; });
    const vorher = [await figur(2), await figur(3)];
    await seite.evaluate(() => {
      const { effekte } = window.arena;
      const welle = effekte.welle.bind(effekte);
      window.aufprall = [];
      effekte.welle = (stand, w, uebrig) => {
        if (w.taste === 'r' && w.einheit === 0) window.aufprall.push(Number(w.x.toFixed(1)));
        return welle(stand, w, uebrig);
      };
    });
    await seite.keyboard.up('r');
    await gespielt('matchballhoch');
    await warte(() => window.arena.effekte.matchball.gruppe.children.some((n) => n.visible));
    await warte(() => window.aufprall.length === 3);
    await gespielt('matchballfall');
    const nachher = [await figur(2), await figur(3)];
    await warte(() => window.arena.effekte.matchball.gruppe.children.every((n) => !n.visible));
    const orte = await seite.evaluate(() => window.aufprall);
    const verlust = nachher.map((e, i) => Math.round(vorher[i].leben - e.leben));
    await stellen(3, 14, -10);
    return Math.abs(orte[1] - orte[0] - 4.2) < 0.3 && Math.abs(orte[2] - orte[1] - 4.2) < 0.3 && verlust.every((v) => v > 250 && v < 600) && `Aufprall bei x ${orte.join(' | ')}, Schaden ${verlust.join(' und ')}`;
  });
});

gruppe('Julian', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  const passiv = (zaehler) => ({ passiv: { zaehler, bis: 0 } });
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { ...frei, ...passiv(0), ...mehr });
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  const steht = (wo, muster) => warte(([w, m]) => [...document.querySelectorAll(w)].some((n) => !n.hidden && new RegExp(m).test(n.textContent)), [wo, muster]);

  /** Welche seiner Sachen gerade zu sehen sind. */
  const sieht = (id, zeigen, nicht) => warte(([i, a, b]) => {
    const da = (name) => window.arena.darsteller.get(i).ansicht.wurzel.getObjectByName(name).visible;
    return a.every(da) && !b.some(da);
  }, [id, zeigen, nicht]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'julian', 'joel', 'julian', 'joel', 'julian']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'julian') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Julian")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Das Schlitzohr am Kartentisch'
      && namen.join() === 'Ass im Ärmel,Squashball,Falsch gegeben,Steuererstattung,Pflichtworkshop';
  });
  await starten('herbsthof');
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3.5, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('W trifft aus der Nähe mit allen drei Karten und betäubt, danach ist seine Hand leer', async () => {
    await stellen(2, 0.2, 0, frei);
    await frisch(-1.2);
    await sieht(0, ['Karten', 'Schlaeger', 'Brille am Shirt'], ['Brille']);
    await auf('w', 1, 0);
    await gespielt('austeilen');
    await sieht(0, [], ['Karten']);
    await hat(2, 'betaeubt');
    await steht('.ueberkopf > *', '^Alle drei!$');
    await gespielt('alledrei');
  });
  await pruefe('W trifft von weitem nur mit einer Karte und bremst bloß', async () => {
    await stellen(2, 3.5, 0, frei);
    await frisch(-1.5);
    await auf('w', 3.5, 0);
    await hat(2, 'verlangsamt');
    return !(await figur(2)).zustaende.some((z) => z.art === 'betaeubt');
  });
  await pruefe('nach drei Fähigkeiten steckt das Ass im Ärmel, er setzt die Brille auf, die vierte kostet nichts', async () => {
    await stellen(2, 3.5, 0, frei);
    await frisch(-1.5, { ...passiv(2), mana: 300 });
    await steht('.leiste .passiv', '2');
    await auf('q', 3.5, 0);
    await gespielt('assbereit');
    await steht('.leiste .passiv.aktiv', 'Ass');
    await sieht(0, ['Brille', 'Ass'], ['Brille am Shirt']);
    await seite.evaluate(() => { const e = window.arena.simulation.einheit(0); e.mana = 5; e.bereitAb.q = 0; });
    const leer = await seite.evaluate(() => document.querySelectorAll('.leiste .mana-fehlt').length);
    await auf('q', 3.5, 0);
    await gespielt('gezinkt');
    await warte(() => window.arena.simulation.einheit(0).passiv.zaehler === 0);
    return leer === 0 && (await figur(0)).mana < 40;
  });
  await pruefe('E holt einen Teil des frischen Schadens zurück und setzt ihn ab', async () => {
    await stellen(2, 8, -8, frei);
    await frisch(0, { leben: 700, mana: 420 });
    await seite.evaluate(() => { const s = window.arena.simulation; s.einheit(0).belege = [{ takt: s.stand.takt, menge: 400 }]; });
    await auf('e', -3.5, 0);
    await gespielt('steuerbescheid');
    await steht('.ueberkopf > *', '^Erstattet!$');
    await warte(() => window.arena.simulation.einheit(0).x < -2.5);
    const { leben } = await figur(0);
    return leben > 860 && leben < 920 && `+${Math.round(leben - 700)} von 400`;
  });
  await pruefe('R stellt Stühle und Flipchart auf, wer drinsitzt, verstummt und beschwert sich', async () => {
    await stellen(2, 1.5, 0, frei);
    await frisch(-3);
    await auf('r', 1.5, 0);
    await gespielt('workshop');
    await hat(2, 'stumm');
    await warte(() => { const k = window.arena.effekte.stuhlkreis; return k.stuehle.count === 11 && k.tafeln.size === 1; });
    await steht('.ueberkopf *', '^Im Workshop$');
    await steht('.spruch', '^(Dürfen wir gehen\\?|Noch ein Flipchart\\?|Ich hab noch einen Anschlusstermin\\.|Das ist doch Zeitverschwendung\\.|Gibt es Kekse\\?)$');
    await gespielt('filzstift');
    await warte(() => { const k = window.arena.effekte.stuhlkreis; return k.stuehle.count === 0 && k.tafeln.size === 0; });
  });
  await pruefe('wer verstummt ist, kann nicht zaubern, aber laufen', async () => {
    await stellen(2, 8, -8, frei);
    await frisch(0);
    await seite.evaluate(() => { const s = window.arena.simulation; s.einheit(0).zustaende.push({ art: 'stumm', bis: s.stand.takt + 240, staerke: 1, von: 2 }); });
    await warte(() => ['q', 'w', 'e', 'r'].every((t) => window.arena.oberflaeche.kampf.knoepfe.get(t).wurzel.classList.contains('gesperrt')));
    await auf('q', 3, 0);
    await steht('body *', '^Im Stuhlkreis redet nur Julian');
    const p = await bildpunkt(-2, 1);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.arena.simulation.einheit(0).x < -1);
    return (await figur(0)).bereitAb.q === 0;
  });
  await pruefe('Q zeigt beim Zielen den Weg nach der Wand und springt von ihr ab', async () => {
    await stellen(2, 8, -8, frei);
    await stellen(0, -3, 8.5, { ...frei, ...passiv(0) });
    await warte(() => Math.abs(window.arena.kamera.mitte.z - window.arena.simulation.einheit(0).z) < 1);
    // Eine Richtung suchen, in der eine Mauer steht, aber nicht direkt vor der Nase
    const richtung = await seite.evaluate(() => {
      const { navigation } = window.arena.simulation;
      const [x, z] = [-3, 8.5];
      for (let i = 0; i < 48; i++) {
        const w = (i / 48) * Math.PI * 2;
        const wand = navigation.aufprall({ x, z }, { x: x + Math.cos(w) * 5, z: z + Math.sin(w) * 5 }, 0.32);
        if (wand && Math.hypot(wand.x - x, wand.z - z) > 1.5) return [x + Math.cos(w) * 2, z + Math.sin(w) * 2];
      }
      return null;
    });
    if (!richtung) throw new Error('Keine Mauer in der Nähe gefunden');
    const p = await bildpunkt(...richtung);
    await seite.evaluate(() => { window.arena.ton.gespielt.squashwand = 0; });
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.down('q');
    await warte(() => { const z = window.arena.zielanzeige; return z.form.visible && z.weitere[0].visible; });
    await seite.keyboard.up('q');
    await gespielt('squashschlag');
    await gespielt('squashwand');
    await warte(() => !window.arena.zielanzeige.form.visible);
  });
});

gruppe('Tim', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  const frisch = (x = -1.5, mehr = {}) => stellen(0, x, 0, { ...frei, ...mehr });
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  const steht = (wo, muster) => warte(([w, m]) => [...document.querySelectorAll(w)].some((n) => !n.hidden && new RegExp(m).test(n.textContent)), [wo, muster]);
  /** Welche seiner Sachen gerade zu sehen sind. */
  const sieht = (id, zeigen, nicht) => warte(([i, a, b]) => {
    const da = (name) => window.arena.darsteller.get(i).ansicht.wurzel.getObjectByName(name).visible;
    return a.every(da) && !b.some(da);
  }, [id, zeigen, nicht]);
  /** Merkt sich, welche Sachen und Texte irgendwann zu sehen waren. Kurze Momente verpasst man sonst auf langsamen Rechnern. */
  const merken = (namen) => seite.evaluate((liste) => {
    const { wurzel } = window.arena.darsteller.get(0).ansicht;
    const gesehen = new Set();
    window.gesehen = gesehen;
    const schauen = () => {
      for (const n of liste) if (wurzel.getObjectByName(n).visible) gesehen.add(n);
      for (const w of document.querySelectorAll('.ueberkopf > *, .kontrolle')) if (!w.hidden) gesehen.add(w.textContent);
      if (window.gesehen === gesehen) requestAnimationFrame(schauen);
    };
    schauen();
  }, namen);
  const gesehen = (...was) => warte((l) => l.every((n) => window.gesehen.has(n)), was);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'tim', 'joel', 'tim', 'joel', 'tim']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'tim') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Joel")');
  await seite.click('.riege button:has-text("Tim München Master")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten, dazu hebt er den Daumen', async () => {
    await warte(() => window.arena.figur.wurzel.getObjectByName('Daumen').visible);
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der Charmeur mit Fensterplatz'
      && namen.join() === 'Reisepass,Übergepäck,Augenzwinkern,Last Minute,Bei drei auf dem Baum!';
  });
  await starten('herbsthof');
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3.5, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('wirft Kusshände, der erste Treffer gibt einen Stempel in den Reisepass', async () => {
    await frisch(-1);
    await sieht(0, ['Koffer', 'Locken'], ['Helm', 'Daumen']);
    await merken([]);
    const p = await bildpunkt(3.5, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await gespielt('kusswurf');
    await gespielt('kusstreffer');
    await gesehen('1. Stempel');
    await gespielt('stempeln');
    await steht('.leiste .passiv', '1');
    return (await figur(0)).stempel.length === 1;
  });
  await pruefe('Q zeigt beim Zielen, wo der Koffer aufgeht. Er platzt beim ersten Gegner, Kleider fliegen, die Hand ist leer', async () => {
    await stellen(2, 3, 0, frei);
    await frisch(-1.5);
    const p = await bildpunkt(3, 0);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.down('q');
    await warte(() => { const z = window.arena.zielanzeige; return z.form.visible && z.weitere.filter((n) => n.visible).length === 1; });
    const vorher = (await figur(2)).leben;
    await seite.keyboard.up('q');
    await gespielt('kofferwurf');
    await sieht(0, [], ['Koffer']);
    await hat(2, 'verlangsamt');
    await gespielt('kofferplatz');
    await warte(() => window.arena.effekte.kleider.sorten.some((s) => s.netz.count > 3));
    const verlust = vorher - (await figur(2)).leben;
    await warte(() => window.arena.effekte.kleider.sorten.every((s) => s.netz.count === 0));
    await seite.evaluate(() => { window.arena.simulation.einheit(0).bereitAb.q = 0; });
    await sieht(0, ['Koffer'], []);
    return verlust > 90 && verlust < 400 && `${Math.round(verlust)} Schaden`;
  });
  await pruefe('W kneift ein Auge zu, der Getroffene schwärmt und läuft ihm entgegen', async () => {
    await stellen(2, 4.5, 0, frei);
    await frisch(-1.5);
    await merken(['Zwinkern']);
    await auf('w', 4.5, 0);
    await gespielt('zwinkern');
    await hat(2, 'betoert');
    await gespielt('betoert');
    await warte(() => window.arena.darsteller.get(2).sterne.visible);
    await steht('.ueberkopf *', '^Betört$');
    await steht('.ueberkopf > *', '^(Warte auf mich!|Diese Locken …|Nimmst du mich mit\\?|Was für ein Schnauzer!|Ruf mich an!|Ich trag den Koffer!)$');
    await gesehen('Zwinkern');
    await warte(() => window.arena.simulation.einheit(2).x < 3.4);
    return Math.abs((await figur(2)).z) < 0.3;
  });
  await pruefe('wer selbst betört ist, sieht gesperrte Fähigkeiten', async () => {
    await stellen(2, 8, 0, frei);
    await frisch(-2);
    await seite.evaluate(() => { const s = window.arena.simulation; s.einheit(0).zustaende.push({ art: 'betoert', bis: s.stand.takt + 90, staerke: 1, von: 2 }); });
    await warte(() => ['q', 'w', 'e', 'r'].every((t) => window.arena.oberflaeche.kampf.knoepfe.get(t).wurzel.classList.contains('gesperrt')));
    await warte(() => window.arena.simulation.einheit(0).x > -1.4);
    await warte(() => !window.arena.simulation.einheit(0).zustaende.some((z) => z.art === 'betoert'));
  });
  await pruefe('E fliegt mit Helm ein Stück weit und macht seine Angriffe danach schneller', async () => {
    await stellen(2, 8, -8, frei);
    await frisch(-3);
    await merken(['Helm']);
    await auf('e', 1.5, 0);
    await gespielt('lastminute');
    await gesehen('Helm');
    await hat(0, 'angriffstempo');
    await warte(() => { const e = window.arena.simulation.einheit(0); return e.x > 1 && !e.verschiebung; });
    await sieht(0, ['Locken'], ['Helm']);
    return Math.abs((await figur(0)).x - 1.5) < 0.4;
  });
  await pruefe('R zählt laut und mit den Fingern bis drei, dann sitzt der Treffer und der Gegner läuft ihm nach', async () => {
    await stellen(2, 3, 0, frei);
    await frisch(-2);
    const vorher = (await figur(2)).leben;
    await merken(['Finger 1', 'Finger 2', 'Finger 3']);
    await auf('r', 3, 0);
    for (const n of ['eins', 'zwei', 'drei']) await gespielt(n);
    await gesehen('Eins!', 'Zwei!', 'DREI!', 'Finger 1', 'Finger 2', 'Finger 3');
    await hat(2, 'betoert');
    const verlust = vorher - (await figur(2)).leben;
    return verlust > 300 && verlust < 1000 && `${Math.round(verlust)} Schaden`;
  });
  await pruefe('wer im Gebüsch steht, ist auf dem Baum und bekommt von R nichts ab', async () => {
    const [x, z] = await seite.evaluate(() => { const b = window.arena.simulation.karte.buesche[0]; return [b.x, b.z]; });
    await stellen(2, x, z, frei);
    await warte(() => window.arena.simulation.einheit(2).busch);
    await stellen(0, x + (x > 0 ? -4 : 4), z, frei);
    await warte(() => { const [m, e] = [window.arena.kamera.mitte, window.arena.simulation.einheit(0)]; return Math.hypot(m.x - e.x, m.z - e.z) < 2.5; });
    await seite.evaluate(() => { window.arena.ton.gespielt.drei = 0; });
    const vorher = (await figur(2)).leben;
    await auf('r', x, z);
    await gespielt('drei');
    await seite.waitForTimeout(300);
    const e = await figur(2);
    return e.leben >= vorher && !e.zustaende.some((s) => s.art === 'betoert');
  });
  await seite.evaluate(() => { window.gesehen = null; });
});

gruppe('Chiggi', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const stumm = (...namen) => seite.evaluate((l) => { for (const n of l) window.arena.ton.gespielt[n] = 0; }, namen);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  /** Räumt Fahnen, Zäune und Mitarbeiter weg und stellt ihn neu hin. */
  const frisch = async (x = -1.5, z = 0) => {
    await seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      Object.assign(stand, { flaechen: [], zaeune: [], geschosse: [], spaeter: [] });
      stand.einheiten[0].passiv.zaehler = 0;
    });
    await stellen(0, x, z, { ...frei, verschiebung: null, handlung: null });
  };
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  const sieht = (id, zeigen, nicht) => warte(([i, a, b]) => {
    const da = (name) => window.arena.darsteller.get(i).ansicht.wurzel.getObjectByName(name).visible;
    return a.every(da) && !b.some(da);
  }, [id, zeigen, nicht]);
  /** Merkt sich in jedem Bild, was zu sehen war. Kurze Momente verpasst man sonst auf langsamen Rechnern. */
  const merken = () => seite.evaluate(() => {
    const { arena } = window;
    const { effekte } = arena;
    const gesehen = new Set();
    window.gesehen = gesehen;
    const schauen = () => {
      const teile = {
        leiter: effekte.drehleiter.leitern.some((l) => l.gruppe.visible), scheine: effekte.geldregen.sorten.every((s) => s.netz.count > 4),
        fahne: effekte.fahnen.fahnen.some((f) => f.gruppe.visible), zaun: effekte.bauzaeune.gitter.count > 10,
      };
      for (const [name, da] of Object.entries(teile)) if (da) gesehen.add(name);
      for (const m of arena.fussvolk.trupps.get(0)) if (m.ansicht.wurzel.visible) gesehen.add(m.tut);
      const { wurzel } = arena.darsteller.get(0).ansicht;
      for (const n of ['Fahne', 'Scheine']) if (!wurzel.getObjectByName(n).visible) gesehen.add(`ohne ${n}`);
      for (const w of document.querySelectorAll('.ueberkopf > *, .kontrolle')) if (!w.hidden) gesehen.add(w.textContent);
      if (window.gesehen === gesehen) requestAnimationFrame(schauen);
    };
    schauen();
  });
  const gesehen = (...was) => warte((l) => l.every((n) => window.gesehen.has(n)), was);
  const wartende = () => seite.evaluate(() => window.arena.fussvolk.trupps.get(0).filter((m) => m.tut === 'wartet' && m.ansicht.wurzel.visible).length);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'chiggi', 'joel', 'chiggi', 'joel', 'chiggi']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'chiggi') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Joel")');
  await seite.click('.riege button:has-text("Chiggi")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der König der Werkstatt'
      && namen.join() === 'Fußvolk,Drehleiter,Geld spielt keine Rolle,Einsatzfahne,Absperrung';
  });
  await starten('herbsthof');
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('trägt Fahne und Scheine und haut damit abwechselnd zu', async () => {
    await stellen(2, 0.4, 0);
    await frisch();
    await sieht(0, ['Fahne', 'Scheine'], []);
    await seite.evaluate(() => {
      const { ansicht } = window.arena.darsteller.get(0);
      const alt = ansicht.ausholen.bind(ansicht);
      window.schlaege = new Set();
      ansicht.ausholen = (art, dauer) => { window.schlaege.add(art); alt(art, dauer); };
    });
    const vorher = (await figur(2)).leben;
    const p = await bildpunkt(0.4, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.schlaege.has('fahnenhieb') && window.schlaege.has('scheinklatsche'));
    return (await figur(2)).leben < vorher;
  });
  await pruefe('Q fährt die Leiter aus, danach rennt ein Mitarbeiter hin und haut zu', async () => {
    await stellen(2, 3, 0, frei);
    await frisch(-1.5);
    await merken();
    const vorher = (await figur(2)).leben;
    await auf('q', 4, 0);
    await gespielt('leiter');
    await gespielt('leitertreffer');
    await hat(2, 'verlangsamt');
    await gesehen('leiter', 'rennt', 'fertig');
    await gespielt('getrappel');
    await gespielt('werkzeug');
    // Danach ist die Leiter wieder eingefahren und der Mitarbeiter weg
    await warte(() => window.arena.effekte.drehleiter.leitern.every((l) => !l.gruppe.visible) && window.arena.fussvolk.trupps.get(0).every((m) => !m.ansicht.wurzel.visible));
    const verlust = vorher - (await figur(2)).leben;
    return verlust > 100 && verlust < 420 && `${Math.round(verlust)} Schaden`;
  });
  await pruefe('W lässt Scheine regnen, wer darin steht, ist geblendet und schlägt daneben', async () => {
    await stellen(2, 0, 0, frei);
    await frisch(-1.5);
    await merken();
    await auf('w', 0, 0);
    await gespielt('geldregen');
    await hat(2, 'geblendet');
    await gesehen('scheine', 'ohne Scheine', 'Geblendet');
    await seite.evaluate(() => window.arena.simulation.schritt([{ art: 'angreifen', einheit: 2, ziel: 0 }]));
    await gesehen('Daneben');
    await stellen(2, 0, 0);
    await warte(() => window.arena.effekte.geldregen.sorten.every((s) => s.netz.count === 0));
    await sieht(0, ['Scheine'], []);
  });
  await pruefe('E steckt die Fahne in den Boden und schützt ihn und den Partner, das Wort steht nur einmal da', async () => {
    await stellen(2, 8, -8, frei);
    await stellen(1, -1, 2, frei);
    await frisch(-2);
    await merken();
    await stumm('fahnenstich');
    await seite.evaluate(() => {
      window.abwehrworte = 0;
      const u = window.arena.ueberkopf;
      const alt = Object.getPrototypeOf(u).zustand;
      u.zustand = function (d, art) { if (art === 'abwehr' && d.id === 0) window.abwehrworte++; return alt.call(this, d, art); };
    });
    await auf('e', -0.5, 0.5);
    await gespielt('fahnenwurf');
    await gesehen('ohne Fahne', 'fahne');
    await gespielt('fahnenstich');
    await hat(0, 'abwehr');
    await hat(1, 'abwehr');
    await warte(() => window.arena.simulation.stand.flaechen.some((f) => f.wellen < 10));
    if (await seite.evaluate(() => window.abwehrworte) !== 1) throw new Error(`Das Wort stand ${await seite.evaluate(() => window.abwehrworte)}-mal da`);
    // Er hat schon wieder eine in der Hand, die andere steht noch
    await sieht(0, ['Fahne'], []);
    return seite.evaluate(() => window.arena.effekte.fahnen.fahnen.some((f) => f.gruppe.visible));
  });
  await pruefe('trifft die Leiter seine Fahne, zieht er sich hin und nimmt Gegner auf dem Weg mit', async () => {
    await stellen(1, -8, 8, frei);
    await stellen(2, 0.5, 0.2, frei);
    await frisch(-2.5);
    await stumm('leiterzug', 'fahnenstich');
    await auf('e', 3.2, 0);
    await gespielt('fahnenstich');
    await stellen(2, 0.5, 0.2, frei);
    const vorher = (await figur(2)).leben;
    await auf('q', 3.2, 0);
    await gespielt('leiterzug');
    await warte(() => { const e = window.arena.simulation.einheit(0); return e.x > 1.7 && !e.verschiebung; });
    const e = await figur(2);
    if (vorher - e.leben < 100) throw new Error(`nur ${Math.round(vorher - e.leben)} Schaden`);
    return Math.abs(e.z - 0.2) > 0.7 && `${Math.round(vorher - e.leben)} Schaden`;
  });
  await pruefe('wer wartet, steht hinter ihm. Kommt niemand, gehen die Mitarbeiter nach fünf Sekunden wieder', async () => {
    await stellen(2, 8, -8, frei);
    await frisch(-3, 1);
    await auf('w', -3, 1);
    await gespielt('antreten');
    await warte(() => window.arena.fussvolk.trupps.get(0).some((m) => m.tut === 'wartet' && m.ansicht.wurzel.visible));
    await warte(() => document.querySelector('.leiste .passiv').textContent.includes('1') && document.querySelector('.leiste .passiv').classList.contains('aktiv'));
    await seite.evaluate(() => { window.arena.simulation.einheit(0).bereitAb.q = 0; });
    await auf('q', -7, 1);
    await warte(() => window.arena.fussvolk.trupps.get(0).filter((m) => m.tut === 'wartet' && m.ansicht.wurzel.visible).length === 2);
    const nah = await seite.evaluate(() => { const e = window.arena.darsteller.get(0).ort; return window.arena.fussvolk.trupps.get(0).filter((m) => m.tut === 'wartet').every((m) => Math.hypot(m.ort.x - e.x, m.ort.z - e.z) < 2); });
    // Sieht man Chiggi nicht, verraten ihn auch seine Leute nicht
    const verborgen = await seite.evaluate(() => {
      const a = window.arena;
      a.fussvolk.aktualisieren(0.001, a.simulation.stand, 1, 0.02, (id) => a.darsteller.get(id).ort, () => false, a.effekte.funken);
      return a.fussvolk.trupps.get(0).every((m) => m.tut !== 'wartet');
    });
    await warte(() => window.arena.simulation.einheit(0).passiv.zaehler === 0);
    await warte(() => window.arena.fussvolk.trupps.get(0).every((m) => !m.ansicht.wurzel.visible));
    return nah && verborgen && (await wartende()) === 0;
  });
  await pruefe('R springt hin und sperrt ab: Der Gegner kommt nicht hinaus, Chiggi schon', async () => {
    await stellen(2, 2, 0, frei);
    await frisch(-2.5);
    await merken();
    await auf('r', 2, 0);
    await gespielt('bauzaun');
    await gesehen('zaun');
    const zaun = await seite.evaluate(() => { const [z] = window.arena.simulation.stand.zaeune; return z && { x: z.x, z: z.z, radius: z.radius }; });
    await seite.evaluate((z) => {
      const s = window.arena.simulation;
      for (const id of [0, 2]) Object.assign(s.einheit(id), { x: z.x - 0.6, z: z.z + (id ? 0.6 : -0.6), zustaende: [], verschiebung: null, handlung: null });
      s.stand.zaeune[0].bis = s.stand.takt + 200;
      s.schritt([{ art: 'bewegen', einheit: 0, ziel: { x: z.x - 6, z: z.z - 0.6 } }, { art: 'bewegen', einheit: 2, ziel: { x: z.x - 6, z: z.z + 0.6 } }]);
    }, zaun);
    await warte((z) => Math.hypot(window.arena.simulation.einheit(0).x - z.x, window.arena.simulation.einheit(0).z - z.z) > z.radius + 0.6, zaun);
    const innen = await seite.evaluate((z) => { const g = window.arena.simulation.einheit(2); return Math.hypot(g.x - z.x, g.z - z.z) < z.radius; }, zaun);
    await gespielt('zaunweg');
    await warte(() => window.arena.effekte.bauzaeune.gitter.count === 0);
    return innen;
  });
  await seite.evaluate(() => { window.gesehen = null; });
});

gruppe('Heiko', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const stumm = (...namen) => seite.evaluate((l) => { for (const n of l) window.arena.ton.gespielt[n] = 0; }, namen);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  /** Vergisst Sport, Bier und die Faust voll Schaum und stellt ihn neu hin. */
  const frisch = async (x = -1.5, z = 0) => {
    await seite.evaluate(() => {
      const e = window.arena.simulation.einheit(0);
      e.passiv.zaehler = 0;
      e.ladung = null;
    });
    await stellen(0, x, z, { ...frei, verschiebung: null, handlung: null });
  };
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  const sieht = (id, zeigen, nicht) => warte(([i, a, b]) => {
    const da = (name) => window.arena.darsteller.get(i).ansicht.wurzel.getObjectByName(name).visible;
    return a.every(da) && !b.some(da);
  }, [id, zeigen, nicht]);
  /** Merkt sich in jedem Bild, was zu sehen war. Kurze Momente verpasst man sonst auf langsamen Rechnern. */
  const merken = () => seite.evaluate(() => {
    const { arena } = window;
    const gesehen = new Set();
    window.gesehen = gesehen;
    const { aufsteller } = arena.effekte;
    window.zeigenAlt ??= aufsteller.zeigen.bind(aufsteller);
    aufsteller.zeigen = (art, ...rest) => { gesehen.add(art); window.zeigenAlt(art, ...rest); };
    const schauen = () => {
      const { wurzel } = arena.darsteller.get(0).ansicht;
      for (const n of ['Bierglas', 'Schaum an der Faust', 'Brille auf der Nase']) gesehen.add(`${wurzel.getObjectByName(n).visible ? 'mit' : 'ohne'} ${n}`);
      if (wurzel.position.y > 1.3) gesehen.add('oben');
      for (const w of document.querySelectorAll('.ueberkopf > *, .kontrolle')) if (!w.hidden) gesehen.add(w.textContent);
      if (window.gesehen === gesehen) requestAnimationFrame(schauen);
    };
    schauen();
  });
  const gesehen = (...was) => warte((l) => l.every((n) => window.gesehen.has(n)), was);
  const passiv = (wort) => warte((w) => document.querySelector('.leiste .passiv > b').textContent === w, wort);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'heiko', 'joel', 'heiko', 'joel', 'heiko']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'heiko') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Joel")');
  await seite.click('.riege button:has-text("Heiko")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der Turner am Tresen'
      && namen.join() === 'Zwei Extreme,Flickflack,Auf ex,Kreuzhang,Riesenfelge';
  });
  await starten('herbsthof');
  await warte(() => window.arena.ton.bereit);
  await stellen(2, 3, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('hat das Glas in der Hand und schlägt abwechselnd mit Faust und Fuß', async () => {
    await stellen(2, 0.4, 0);
    await frisch();
    await sieht(0, ['Bierglas', 'Brille am Top'], ['Brille auf der Nase', 'Schaum an der Faust']);
    await seite.evaluate(() => {
      const { ansicht } = window.arena.darsteller.get(0);
      const alt = ansicht.ausholen.bind(ansicht);
      window.schlaege = new Set();
      ansicht.ausholen = (art, dauer) => { window.schlaege.add(art); alt(art, dauer); };
    });
    const vorher = (await figur(2)).leben;
    const p = await bildpunkt(0.4, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.schlaege.has('turnfaust') && window.schlaege.has('turnkick'));
    return (await figur(2)).leben < vorher;
  });
  await pruefe('Q turnt mitten durch den Gegner hindurch', async () => {
    await stellen(2, 0.5, 0.1, frei);
    await frisch(-2);
    const vorher = (await figur(2)).leben;
    await auf('q', 3, 0);
    await gespielt('flickflack');
    await warte(() => { const e = window.arena.simulation.einheit(0); return e.x > 2 && !e.verschiebung; });
    await passiv('Sport');
    const verlust = vorher - (await figur(2)).leben;
    return verlust > 100 && verlust < 420 && `${Math.round(verlust)} Schaden`;
  });
  await pruefe('W trinkt das Glas leer, dann trifft ein Schlag mit Schaum. Dazwischen sitzt die Brille auf der Nase', async () => {
    await stellen(2, 0.4, 0, frei);
    await frisch();
    await merken();
    await stumm('aufex', 'prosit');
    await auf('w', 0, 0);
    await gespielt('aufex');
    await hat(0, 'abwehr');
    await passiv('Bier');
    await gesehen('ohne Bierglas', 'mit Schaum an der Faust', 'mit Brille auf der Nase');
    await seite.evaluate(() => { window.schlaege.clear(); window.arena.simulation.einheit(2).zustaende = []; });
    const p = await bildpunkt(0.4, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await gespielt('prosit');
    await hat(2, 'verlangsamt');
    if (!await seite.evaluate(() => window.schlaege.has('prosit'))) throw new Error('Die eigene Schlagbewegung fehlt');
    await sieht(0, [], ['Schaum an der Faust']);
  });
  await pruefe('nach dem Bier leuchten Q, E und R, nach dem Sport W. Der Wechsel macht 30 % mehr Schaden', async () => {
    const leuchtet = (tasten) => warte((l) => ['q', 'w', 'e', 'r'].every((t) => {
      const k = [...document.querySelectorAll('.leiste .faehigkeit')].find((f) => f.querySelector('kbd')?.textContent.toLowerCase() === t);
      return k.classList.contains('bereit') === l.includes(t);
    }), tasten);
    const schaden = async (seitenwahl) => {
      await stellen(2, 0.5, 0.1, frei);
      await frisch(-2);
      await seite.evaluate((s) => {
        const { simulation } = window.arena;
        Object.assign(simulation.einheit(0).passiv, { zaehler: s, bis: simulation.stand.takt + 2000 });
      }, seitenwahl);
      await leuchtet(seitenwahl === 2 ? ['q', 'e', 'r'] : ['w']);
      const vorher = (await figur(2)).leben;
      await auf('q', 3, 0);
      await warte(() => { const e = window.arena.simulation.einheit(0); return e.x > 2 && !e.verschiebung; });
      return vorher - (await figur(2)).leben;
    };
    const ohne = await schaden(1);
    await stumm('seitenwechsel');
    const mit = await schaden(2);
    await gespielt('seitenwechsel');
    return Math.abs(mit / ohne - 1.3) < 0.03 && `${Math.round(ohne)} → ${Math.round(mit)} Schaden`;
  });
  await pruefe('E hängt in den Ringen, bleibt am Platz und stößt danach alle weg', async () => {
    await stellen(2, 0.2, 0.4, frei);
    await frisch(-1);
    await merken();
    await auf('e', 1, 0);
    await gespielt('ringe');
    await hat(0, 'unaufhaltsam');
    await gesehen('ringe', 'oben', 'ohne Bierglas');
    await gespielt('ringstoss');
    await warte(() => { const [a, b] = [0, 2].map((i) => window.arena.simulation.einheit(i)); return Math.hypot(a.x - b.x, a.z - b.z) > 3 && !b.verschiebung; });
    const e = await figur(0);
    await sieht(0, ['Bierglas'], []);
    return Math.hypot(e.x + 1, e.z) < 0.1;
  });
  await pruefe('R schwingt am Reck, fliegt ins Getümmel, betäubt und bekommt eine Note', async () => {
    await stellen(2, 3, 0.3, frei);
    await stellen(3, 8, -8, frei);
    await frisch(-3);
    await merken();
    const vorher = (await figur(2)).leben;
    await auf('r', 3, 0);
    await gespielt('reckschwung');
    await gesehen('reck', 'oben');
    await gespielt('abgang');
    await gesehen('matte', '9,5', 'Betäubt');
    const [e, g] = [await figur(0), await figur(2)];
    return Math.hypot(e.x - 3, e.z) < 1.2 && vorher - g.leben > 130 && `${Math.round(vorher - g.leben)} Schaden`;
  });
  await seite.evaluate(() => { window.gesehen = null; });
});

gruppe('Kev', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const stumm = (...namen) => seite.evaluate((l) => { for (const n of l) window.arena.ton.gespielt[n] = 0; }, namen);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  /** Stellt Kev neu hin, ausgeruht und ohne laufende Fähigkeiten. */
  const frisch = async (x = -1.5, z = 0) => {
    await seite.evaluate(() => { window.arena.simulation.stand.flaechen = []; window.arena.simulation.einheit(0).passiv.bis = 0; });
    await stellen(0, x, z, { ...frei, verschiebung: null, handlung: null });
  };
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  /** Merkt sich in jedem Bild, was zu sehen war. Kurze Momente verpasst man sonst auf langsamen Rechnern. */
  const merken = () => seite.evaluate(() => {
    const gesehen = new Set();
    window.gesehen = gesehen;
    const schauen = () => {
      const { wurzel } = window.arena.darsteller.get(0).ansicht;
      for (const n of ['Augen zu', 'Mund offen', 'Schlafblase', 'Böse Brauen', 'Kissen', 'Kissen unter dem Kopf', 'Schopf']) gesehen.add(`${wurzel.getObjectByName(n).visible ? 'mit' : 'ohne'} ${n}`);
      for (const w of document.querySelectorAll('.ueberkopf > *, .kontrolle')) if (!w.hidden) gesehen.add(w.textContent);
      if (window.gesehen === gesehen) requestAnimationFrame(schauen);
    };
    schauen();
  });
  const gesehen = (...was) => warte((l) => l.every((n) => window.gesehen.has(n)), was);
  /** Höchster Punkt des Umhangs über Kevs Füßen, in Metern. */
  const umhangOben = (mindestens, hoechstens) => warte(([a, b]) => {
    const p = window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName('Umhang').geometry.getAttribute('position');
    let oben = 0;
    for (let i = 0; i < p.count; i++) oben = Math.max(oben, p.getY(i));
    return oben > a && oben < b;
  }, [mindestens, hoechstens]);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['joel', 'kev', 'joel', 'kev', 'joel', 'kev']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'kev') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Joel")');
  await seite.click('.riege button:has-text("Kev")');
  await pruefe('Championseite zeigt Titel und alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return (await seite.textContent('.vorstellung .titel')) === 'Der Langschläfer'
      && namen.join() === 'Die Ruhe selbst,Bauchlandung,Schnarchen,Fünf Minuten noch,Tiefschlaf';
  });
  await starten('herbsthof');
  // Als Gegner steht immer Heiko da, er kann betäuben
  await seite.evaluate(() => {
    const { arena } = window;
    const Kampf = arena.simulation.constructor;
    arena.aufraeumen();
    arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: 'herbsthof', belegung: ['kev', 'aron', 'heiko', 'janko'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
  });
  await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
  await warte(() => window.arena.ton.bereit);
  await stellen(1, -9, 7);
  await stellen(3, 11, -9);
  await stellen(2, 3, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('schlägt mit dem Kissen zu, der Umhang hängt von den Schultern', async () => {
    await stellen(2, 0.2, 0);
    await frisch();
    await merken();
    await umhangOben(1.1, 1.4);
    await seite.evaluate(() => {
      const { ansicht } = window.arena.darsteller.get(0);
      const alt = ansicht.ausholen.bind(ansicht);
      window.schlaege = new Set();
      ansicht.ausholen = (art, dauer) => { window.schlaege.add(art); alt(art, dauer); };
    });
    const vorher = (await figur(2)).leben;
    const p = await bildpunkt(0.2, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.schlaege.has('kissenhieb') && window.schlaege.has('kissenwucht'));
    await gespielt('kissenschlag');
    await gesehen('mit Kissen', 'ohne Augen zu', 'ohne Kissen unter dem Kopf');
    return (await figur(2)).leben < vorher;
  });
  await pruefe('Q landet mit dem Bauch auf dem Gegner und bremst ihn', async () => {
    await stellen(2, 2, 0, frei);
    await frisch(-2);
    await stumm('plumps');
    const vorher = (await figur(2)).leben;
    await auf('q', 2, 0);
    await gespielt('plumps');
    await hat(2, 'verlangsamt');
    const [e, g] = [await figur(0), await figur(2)];
    return e.x > 0.5 && vorher - g.leben > 90 && vorher - g.leben < 380 && `${Math.round(vorher - g.leben)} Schaden`;
  });
  await pruefe('W nickt ein und schnarcht dreimal, die Schallwellen schieben den Gegner weg', async () => {
    await stellen(2, 0.6, 0.2, frei);
    await frisch(-1.5);
    await merken();
    await stumm('schnarcher');
    const vorher = (await figur(2)).leben;
    await auf('w', 2, 0);
    await warte(() => window.arena.ton.gespielt.schnarcher >= 3);
    await gesehen('mit Augen zu', 'mit Mund offen', 'mit Schlafblase', 'Chrrr!', 'CHRRR!');
    await warte(() => window.arena.simulation.einheit(2).x > 2.2);
    const verlust = vorher - (await figur(2)).leben;
    return verlust > 60 && `${Math.round(verlust)} Schaden, ${((await figur(2)).x - 0.6).toFixed(1)} m weg`;
  });
  await pruefe('E zieht den Umhang über den Kopf und lässt weniger als die Hälfte durch', async () => {
    const schlag = async () => {
      const vorher = (await figur(0)).leben;
      await seite.evaluate(() => window.arena.befehle.push({ art: 'angreifen', einheit: 2, ziel: 0 }));
      await warte((l) => window.arena.simulation.einheit(0).leben < l - 5, vorher);
      const nachher = (await figur(0)).leben;
      await seite.evaluate(() => window.arena.befehle.push({ art: 'stopp', einheit: 2 }));
      return vorher - nachher;
    };
    await stellen(2, 0, 0, frei);
    await frisch();
    const ohne = await schlag();
    await stellen(2, 0, 0, frei);
    await frisch();
    await stumm('zudecken');
    await merken();
    await auf('e', 0, 0);
    await gespielt('zudecken');
    await hat(0, 'abwehr');
    await umhangOben(2.3, 2.7);
    await gesehen('ohne Schopf');
    const mit = await schlag();
    if (!(await figur(0)).zustaende.some((z) => z.art === 'abwehr')) throw new Error('Der Schlag kam zu spät');
    await umhangOben(1.1, 1.4);
    return Math.abs(mit / ohne - 0.45) < 0.12 && `${ohne.toFixed(0)} → ${mit.toFixed(0)} Schaden`;
  });
  await pruefe('die erste Betäubung prallt ab, die zweite nicht. Die Wartezeit steht an der Passive', async () => {
    const abgang = async () => {
      await stellen(2, 3, 0, { ...frei, verschiebung: null, handlung: null });
      await seite.evaluate(() => window.arena.befehle.push({ art: 'faehigkeit', einheit: 2, taste: 'r', ziel: { x: -1.5, z: 0 } }));
    };
    await frisch();
    await stumm('gleichgueltig', 'abgang');
    await merken();
    await abgang();
    await gespielt('abgang');
    await gespielt('gleichgueltig');
    await gesehen('Prallt ab!');
    if ((await figur(0)).zustaende.some((z) => z.art === 'betaeubt')) throw new Error('Er ist trotzdem betäubt');
    await warte(() => Number(document.querySelector('.leiste .passiv > b').textContent) > 5);
    await abgang();
    await hat(0, 'betaeubt');
  });
  await pruefe('R schläft drei Sekunden, heilt sich, zieht Gegner heran und wacht dann schlecht gelaunt auf', async () => {
    await stellen(2, 1.8, 0.4, frei);
    await frisch(-1.5);
    await seite.evaluate(() => { const e = window.arena.simulation.einheit(0); e.leben = 600; });
    await stumm('tiefschnarcher', 'aufgeschreckt');
    await merken();
    const vorher = (await figur(2)).leben;
    await auf('r', 0, 0);
    await warte(() => window.arena.ton.gespielt.tiefschnarcher >= 3);
    await gesehen('mit Augen zu', 'mit Schlafblase', 'mit Kissen unter dem Kopf', 'ohne Kissen', 'z', 'Z');
    const [e, g] = [await figur(0), await figur(2)];
    if (e.leben < 850) throw new Error(`Nur ${Math.round(e.leben)} Leben`);
    if (Math.hypot(e.x - g.x, e.z - g.z) > 2.6) throw new Error('Der Gegner wurde nicht herangezogen');
    await gespielt('aufgeschreckt');
    await gesehen('mit Böse Brauen', 'Betäubt');
    await warte(() => window.arena.darsteller.get(0).ansicht.wurzel.getObjectByName('Kissen').visible);
    const verlust = vorher - (await figur(2)).leben;
    return verlust > 130 && `${Math.round(e.leben - 600)} geheilt, ${Math.round(verlust)} Schaden`;
  });
  await seite.evaluate(() => { window.gesehen = null; });
});

gruppe('Joel', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  const gespielt = (name) => warte((n) => window.arena.ton.gespielt[n] > 0, name);
  const stumm = (...namen) => seite.evaluate((l) => { for (const n of l) window.arena.ton.gespielt[n] = 0; }, namen);
  const auf = async (taste, x, z) => {
    const p = await bildpunkt(x, z);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press(taste);
  };
  const hat = (id, art) => warte(([i, a]) => window.arena.simulation.einheit(i).zustaende.some((z) => z.art === a), [id, art]);
  const frei = { zustaende: [], verschiebung: null, handlung: null, bereitAb: { q: 0, w: 0, e: 0, r: 0 } };
  /** Stellt Joel neu hin, ausgeruht und ohne angefangene Kombo. */
  const frisch = async (x = -1.5, z = 0) => {
    await seite.evaluate(() => { Object.assign(window.arena.simulation.stand, { flaechen: [], geschosse: [], spaeter: [] }); });
    await stellen(0, x, z, { ...frei, kombo: null, traegt: null, passiv: { zaehler: 0, bis: 0 } });
  };
  const figur = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  /** Merkt sich in jedem Bild, was zu sehen war. Kurze Momente verpasst man sonst auf langsamen Rechnern. */
  const merken = () => seite.evaluate(() => {
    const gesehen = new Set();
    window.gesehen = gesehen;
    const schauen = () => {
      const { arena } = window;
      const { wurzel } = arena.darsteller.get(0).ansicht;
      for (const n of ['Maus auf dem Pad', 'Maus am Kabel']) if (wurzel.getObjectByName(n).visible) gesehen.add(n);
      if (arena.darsteller.get(2).ansicht.wurzel.getObjectByName('Hantel').visible) gesehen.add(arena.darsteller.get(2).ansicht.wurzel.position.y > 2 ? 'Hantel oben' : 'Hantel');
      const palme = arena.welt.szene.getObjectByName('Joels Palme');
      if (palme && wurzel.position.y > 3) gesehen.add('auf der Palme');
      if (!palme) gesehen.add(gesehen.has('auf der Palme') ? 'Palme wieder weg' : 'keine Palme');
      if (arena.welt.szene.getObjectByName('Küchenboden')) gesehen.add('Küchenboden');
      for (const i of [1, 2, 3]) if (arena.welt.szene.getObjectByName(`Jugend ${i}`).visible) gesehen.add(`Jugend ${i}`);
      for (const w of document.querySelectorAll('.ueberkopf > *')) if (!w.hidden) { gesehen.add(w.textContent); for (const k of w.classList) gesehen.add(`.${k}`); }
      if (window.gesehen === gesehen) requestAnimationFrame(schauen);
    };
    schauen();
  });
  const gesehen = (...was) => warte((l) => l.every((n) => window.gesehen.has(n)), was);

  await pruefe('Aussehen lässt sich oft wechseln, ohne dass Grafikspeicher liegen bleibt', async () => {
    const [vorher, nachher] = await seite.evaluate(async () => {
      const { arena } = window;
      const messen = () => ({ ...arena.renderer.info.memory });
      let anfang = null;
      for (const id of ['aron', 'joel', 'aron', 'joel', 'aron', 'joel']) {
        arena.championWaehlen(id);
        for (let i = 0; i < 3; i++) await new Promise((f) => requestAnimationFrame(f));
        if (id === 'joel') anfang ??= messen();
      }
      return [anfang, messen()];
    });
    if (nachher.geometries > vorher.geometries || nachher.textures > vorher.textures) throw new Error(`Formen ${vorher.geometries} → ${nachher.geometries}, Texturen ${vorher.textures} → ${nachher.textures}`);
  });
  await seite.click('.riege button:has-text("Aron")');
  await seite.click('.riege button:has-text("Joel")');
  await pruefe('Championseite zeigt alle fünf Fähigkeiten', async () => {
    const namen = [];
    for (const k of await seite.$$('.faehigkeiten button')) {
      await k.hover();
      namen.push(await seite.textContent('.erklaerung strong'));
    }
    return namen.join() === 'Kombo,Klare Ansage,Jugendgruppe,Umsetzen,Wer raucht hier in der Küche?!';
  });
  await starten('herbsthof');
  // Aron steht beim Gegner, er raucht und löst damit den Rauchmelder aus
  await seite.evaluate(() => {
    const { arena } = window;
    const Kampf = arena.simulation.constructor;
    arena.aufraeumen();
    arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: 'herbsthof', belegung: ['joel', 'robin', 'heiko', 'aron'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
  });
  await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
  await warte(() => window.arena.ton.bereit);
  await stellen(1, -9, 7);
  await stellen(3, 11, -9);
  await stellen(2, 3, 0, { leben: 6000, werte: { ...(await figur(2)).werte, leben: 6000 } });
  await pruefe('zockt mit Maus und Pad und schlägt mit der Maus am Kabel zu. Zweimal dasselbe ist keine Kombo', async () => {
    await stellen(2, 0.2, 0);
    await frisch();
    await merken();
    await seite.evaluate(() => {
      const { ansicht } = window.arena.darsteller.get(0);
      const alt = ansicht.ausholen.bind(ansicht);
      window.schlaege = new Set();
      ansicht.ausholen = (art, dauer) => { window.schlaege.add(art); alt(art, dauer); };
    });
    const vorher = (await figur(2)).leben;
    const p = await bildpunkt(0.2, 0);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => window.schlaege.has('maushieb') && window.schlaege.has('mausschwung'));
    await gespielt('mausschlag');
    await gesehen('Maus auf dem Pad', 'Maus am Kabel');
    if (await seite.evaluate(() => window.gesehen.has('.kombo'))) throw new Error('Kombo trotz gleicher Treffer');
    await seite.evaluate(() => window.arena.befehle.push({ art: 'stopp', einheit: 0 }));
    return (await figur(2)).leben < vorher;
  });
  await pruefe('Q schickt eine beschriftete Sprechblase durch beide Gegner', async () => {
    await stellen(2, 0.5, 0, frei);
    await stellen(3, 3, 0, frei);
    await frisch(-2);
    await stumm('ansagen', 'ansagetreffer');
    const [a, b] = [(await figur(2)).leben, (await figur(3)).leben];
    await auf('q', 3, 0);
    await gespielt('ansagen');
    await warte((l) => window.arena.simulation.einheit(3).leben < l, b);
    await gespielt('ansagetreffer');
    const verlust = [a - (await figur(2)).leben, b - (await figur(3)).leben].map(Math.round);
    await stellen(3, 11, -9, frei);
    return verlust.every((v) => v > 60) && `${verlust.join(' und ')} Schaden`;
  });
  await pruefe('W schickt drei Jugendliche los, sie reden, der Gegner wird langsamer, Joel springt hin', async () => {
    await stellen(2, 3, 0, frei);
    await frisch(-2.5);
    await stumm('fingerpfiff', 'gequatsche');
    await merken();
    await auf('w', 3, 0);
    await gespielt('fingerpfiff');
    await hat(2, 'verlangsamt');
    await gespielt('gequatsche');
    await gesehen('Jugend 1', 'Jugend 2', 'Jugend 3', '.quatsch');
    await warte(() => window.arena.simulation.einheit(0).x > 1 && !window.arena.simulation.einheit(0).verschiebung);
    // Danach verschwinden sie wieder
    await warte(() => [1, 2, 3].every((i) => !window.arena.welt.szene.getObjectByName(`Jugend ${i}`).visible));
  });
  await pruefe('E stemmt den Gegner wie eine Langhantel und setzt ihn betäubt hinter Joel ab', async () => {
    await stellen(2, 0.4, 0, frei);
    await frisch(-1);
    await stumm('hantelfall');
    await merken();
    const vorher = (await figur(2)).leben;
    await auf('e', 0.4, 0);
    await gesehen('Hantel oben', 'Hochgestemmt');
    await gespielt('hantelfall');
    await hat(2, 'betaeubt');
    if (await seite.evaluate(() => window.gesehen.has('Werfen'))) throw new Error('Werfen steht an der Taste');
    const g = await figur(2);
    return g.x < -2 && vorher - g.leben > 80 && `${(0.4 - g.x).toFixed(1)} m versetzt, ${Math.round(vorher - g.leben)} Schaden`;
  });
  await pruefe('Q, W und E nacheinander zählen als Kombo hoch, die Zahl steht an der Passive', async () => {
    await stellen(2, 1, 0, frei);
    await frisch(-1);
    await merken();
    await stumm('kombozahl');
    await auf('q', 1, 0);
    await warte(() => window.arena.simulation.einheit(0).passiv.zaehler >= 1);
    await auf('w', 1, 0);
    await gesehen('×2');
    await warte(() => document.querySelector('.leiste .passiv > b').textContent === '2×');
    await gespielt('kombozahl');
  });
  await pruefe('R füllt die Küche mit Qualm, Joel ist oben unerreichbar und springt danach wütend herunter', async () => {
    await stellen(2, 1.6, 0.4, frei);
    await frisch(-1);
    await stumm('palmeschiesst', 'palmsprung', 'husten');
    await merken();
    const vorher = (await figur(2)).leben;
    await auf('r', 1.6, 0.4);
    await gespielt('palmeschiesst');
    await gesehen('auf der Palme', 'Küchenboden', '.husten');
    await gespielt('husten');
    await hat(2, 'verlangsamt');
    await gespielt('palmsprung');
    await hat(0, 'stark');
    await gesehen('Palme wieder weg');
    const [e, g] = [await figur(0), await figur(2)];
    return Math.hypot(e.x - 1.6, e.z - 0.4) < 2 && vorher - g.leben > 180 && `${Math.round(vorher - g.leben)} Schaden`;
  });
  await pruefe('raucht Aron in der Nähe, ist R früher bereit', async () => {
    await stellen(2, 11, -9, frei);
    await stellen(3, 2, 0, frei);
    await frisch(-1);
    await stumm('schnueffeln');
    await merken();
    await seite.evaluate(() => {
      const { simulation: s } = window.arena;
      s.einheit(0).bereitAb.r = s.stand.takt + 60 * 40;
      for (const t of ['q', 'w', 'e', 'r']) window.arena.befehle.push({ art: 'faehigkeit', einheit: 3, taste: t, ziel: { x: 0, z: 0 } });
    });
    await gesehen('Rauch! R lädt schneller');
    await gespielt('schnueffeln');
    const rest = await seite.evaluate(() => (window.arena.simulation.einheit(0).bereitAb.r - window.arena.simulation.stand.takt) / 60);
    return rest < 30 && `40 → ${rest.toFixed(1)} s`;
  });
  await seite.evaluate(() => { window.gesehen = null; });
});

gruppe('Ganze Kämpfe', async ({ seite, pruefe }) => {
  await pruefe('vierzehn Kämpfe laufen mit jeder Klasse ohne Fehler bis zum Ergebnis', () => seite.evaluate(async () => {
    const { arena } = window;
    const { renderer } = arena;
    renderer.setAnimationLoop(null);
    const zeichnen = renderer.render;
    let t = performance.now();
    let zeit = 0;
    const siege = [];
    for (const id of ['aron', 'adi-hue', 'robin', 'bastue', 'cedi', 'julian', 'meggl', 'joel', 'kev', 'j', 'heiko', 'chiggi', 'tim', 'janko']) {
      arena.championWaehlen(id);
      arena.starten();
      arena.simulation.steuerungSetzen(0, 'computer');
      let n = 0;
      while (!arena.ergebnisOffen) {
        // Nur jedes 90. Bild wirklich zeichnen, alles andere läuft trotzdem durch
        renderer.render = n % 90 ? () => {} : zeichnen;
        arena.bild((t += 1000 / 30));
        if (++n > 5400) throw new Error(`${id}: nach drei Minuten kein Ergebnis`);
        if (n % 300 === 0) await new Promise((f) => setTimeout(f));
      }
      zeit += n / 30;
      siege.push(document.querySelector('.ergebnis h2').textContent);
      arena.beenden();
    }
    renderer.render = zeichnen;
    arena.laufen();
    return `${siege.filter((s) => s === 'Sieg').length} Siege, im Mittel ${Math.round(zeit / siege.length)} s`;
  }));
});
gruppe('Match bedienen', async ({ seite, pruefe, warte }) => {
  const ich = () => seite.evaluate(() => structuredClone(window.arena.match.spieler(0)));
  await seite.click('.riege button:has-text("Aron")');
  await pruefe('Partner lässt sich aussuchen, alle acht Champions sind verschieden', async () => {
    await seite.selectOption('.partnerwahl select', { label: 'Robin' });
    await seite.click('text=Match starten');
    await warte(() => window.arena.match);
    // Auf einem langsamen Rechner dauern die Prüfungen länger als die Einkaufszeit
    await seite.evaluate(() => (window.arena.match.stand.bis += 3600 * 60));
    const namen = await seite.evaluate(() => window.arena.match.stand.spieler.map((s) => s.champion));
    return namen[0] === 'aron' && namen[1] === 'robin' && new Set(namen).size === 8 && (await seite.$$('.tafel .mannschaft')).length === 4;
  });
  await pruefe('Augmentwahl bleibt auch mit langen Texten in kleinen Fenstern bedienbar', async () => {
    const echt = (await ich()).angebot;
    const kartennamen = () => seite.$$eval('.augmentkarte strong', (n) => n.map((k) => k.textContent).join());
    // Ohne die Karten auf dem Bildschirm gäbe es noch keine Namen zu merken
    await warte(() => document.querySelectorAll('.augmentkarte strong').length === 3);
    const echteNamen = await kartennamen();
    const anbieten = (angebot) => seite.evaluate((x) => (window.arena.match.spieler(0).angebot = x), angebot);
    const falsch = [];
    for (const [width, height] of [[1000, 600], [1366, 625], [1280, 720]]) {
      await seite.setViewportSize({ width, height });
      await anbieten({ art: 'augment', seltenheit: 'prismatisch', ids: ['nachtmensch', 'bienenschwarm', 'kurze-zuendschnur'], gewuerfelt: [false, false, false], gesehen: [] });
      await warte(() => document.querySelector('.augmentkarte strong')?.textContent === 'Nachtmensch');
      await seite.waitForTimeout(200);
      const da = await seite.evaluate(() => [...document.querySelectorAll('.augmentkarte, .augmentwahl .wuerfel')].every((k) => {
        const r = k.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && k.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }));
      if (!da) falsch.push(`${width} × ${height}`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    await anbieten(echt);
    // Auf die echten Namen warten: „Nachtmensch“ kann auch ausgelost worden sein
    await warte((namen) => [...document.querySelectorAll('.augmentkarte strong')].map((k) => k.textContent).join() === namen, echteNamen);
    if (falsch.length) throw new Error(`nicht bei ${falsch.join(', ')}`);
  });
  await pruefe('mit zwei Gaststars und langen Regeln bleibt „Bereit“ in jedem Fenster ganz zu sehen', async () => {
    const falsch = [];
    for (const [width, height] of [[1000, 600], [1093, 526], [1280, 585], [1366, 625], [1366, 657], [1280, 720], [1440, 789], [1536, 730]]) {
      await seite.setViewportSize({ width, height });
      const zuTief = await seite.evaluate(() => {
        const { match, oberflaeche } = window.arena;
        const { stand } = match;
        const s = match.spieler(0);
        const echt = [stand.gaeste, stand.paarungen, s.bereit, s.pakete, s.augments];
        let tief = 0;
        for (const gaeste of [['frau-streng', 'dj-bassbert'], ['hausmeister-schorsch', 'frau-streng'], ['trainer-torsten', 'opa-alfons'], ['feuerwerkerin-fina', 'karussell-kalle'], ['fotograf-flori', 'postbote-paul']]) for (const bereit of [false, true]) {
          Object.assign(stand, { gaeste, paarungen: [[s.team, (s.team + 1) % 4]] });
          Object.assign(s, { bereit, augments: ['dickkopf+2', 'linke-klebe+3', 'strichliste', 'titelkampf+2', 'fels', 'nachschlag', 'erste-hilfe'], pakete: ['angriff', 'macht', 'hektik', 'eile', 'beine', 'durst', 'pflege', 'macht-gross', 'beine-gross'] });
          oberflaeche.match.vorbereitungAuffrischen(match, s, false);
          for (const k of document.querySelectorAll('.vorbereitung aside button')) tief = Math.max(tief, k.getBoundingClientRect().bottom - innerHeight);
        }
        [stand.gaeste, stand.paarungen, s.bereit, s.pakete, s.augments] = echt;
        oberflaeche.match.vorbereitungAuffrischen(match, s, false);
        return Math.ceil(tief);
      });
      if (zuTief > 0) falsch.push(`${width} × ${height} (${zuTief} px)`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    if (falsch.length) throw new Error(`nicht bei ${falsch.join(', ')}`);
  });
  await pruefe('Augment: jede der drei Karten lässt sich genau einmal neu würfeln', async () => {
    if ((await seite.$$('.augmentkarte')).length !== 3) return false;
    const gesehen = new Set((await ich()).angebot.ids);
    for (const i of [0, 1, 2]) {
      const vorher = (await ich()).angebot;
      await seite.click(`.wuerfel >> nth=${i}`);
      await warte((n) => window.arena.match.spieler(0).angebot.gewuerfelt[n] && document.querySelectorAll('.wuerfel')[n].disabled, i);
      const { ids, seltenheit } = (await ich()).angebot;
      if (seltenheit !== vorher.seltenheit || ids.some((id, n) => (n === i ? gesehen.has(id) : id !== vorher.ids[n]))) throw new Error(`Karte ${i + 1} würfelt falsch`);
      gesehen.add(ids[i]);
    }
    const { ids } = (await ich()).angebot;
    await seite.click('.augmentkarte >> nth=1');
    await warte(() => !window.arena.match.spieler(0).angebot);
    return (await ich()).augments[0] === ids[1] && `${gesehen.size} verschiedene gesehen`;
  });
  await pruefe('Shop: kaufen, zurücknehmen, verkaufen', async () => {
    // Augments können Gold bringen oder Preise senken. Hier zählt der Shop allein
    await seite.evaluate(() => Object.assign(window.arena.match.spieler(0), { gold: 1500, augments: [], items: [] }));
    await seite.waitForTimeout(600);
    await seite.click('.kachel:has-text("Taschenlampe")');
    await warte(() => window.arena.match.spieler(0).items.length === 1);
    const gekauft = await ich();
    await seite.click('text=Zurücknehmen');
    await warte(() => window.arena.match.spieler(0).items.length === 0);
    const zurueck = await ich();
    // Vorgeschlagene Kacheln nehmen eine Drittelsekunde lang keinen zweiten Klick an
    await seite.waitForTimeout(450);
    await seite.click('.kachel:has-text("Taschenlampe")');
    await warte(() => window.arena.match.spieler(0).items.length === 1);
    await seite.click('.rucksack button >> nth=0');
    await warte(() => window.arena.match.spieler(0).items.length === 0);
    const verkauft = await ich();
    if (gekauft.gold !== 1000 || zurueck.gold !== 1500 || verkauft.gold !== 1250) throw new Error(`Gold ${gekauft.gold}, ${zurueck.gold}, ${verkauft.gold}`);
    return `Verkauf bringt ${verkauft.gold - 1000} von 500 Gold`;
  });
  await pruefe('Zu Teures bleibt im Regal, das Wertepaket landet beim Champion', async () => {
    await seite.evaluate(() => (window.arena.match.spieler(0).gold = 1300));
    await seite.click('.kachel:has-text("Überraschung")');
    await seite.waitForTimeout(300);
    const s = await ich();
    if (s.gold !== 1300 || s.items.length || s.angebot) return false;
    await seite.click('.kachel:has-text("Wertepaket")');
    await warte(() => window.arena.match.spieler(0).angebot?.art === 'paket' && document.querySelectorAll('.augmentkarte').length === 3);
    if (await seite.$('.wuerfel')) throw new Error('Wertepakete dürfen sich nicht würfeln lassen');
    await seite.click('.augmentkarte >> nth=0');
    await warte(() => window.arena.match.spieler(0).pakete.length === 1 && !window.arena.match.spieler(0).angebot);
    return (await ich()).gold === 550;
  });
  await pruefe('Wertepaket nehmen und noch im selben Bild zurücknehmen: Geld wieder da, das Spiel läuft weiter', async () => {
    await seite.evaluate(() => (window.arena.match.spieler(0).gold = 1000));
    const { pakete } = await ich();
    await seite.click('.kachel:has-text("Wertepaket")');
    await warte(() => window.arena.match.spieler(0).angebot?.art === 'paket' && document.querySelectorAll('.augmentkarte').length === 3);
    await seite.evaluate(() => {
      document.querySelector('.augmentkarte').click();
      [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Zurücknehmen')).click();
    });
    await warte(() => !window.arena.match.spieler(0).angebot && !document.querySelector('.augmentkarte')?.checkVisibility());
    const takt = await seite.evaluate(() => window.arena.match.stand.takt);
    await warte((n) => window.arena.match.stand.takt > n + 20, takt);
    const s = await ich();
    return s.gold === 1000 && s.pakete.length === pakete.length;
  });
  await pruefe('Überraschung: drei prismatische Items zur Wahl, jedes einmal neu zu würfeln', async () => {
    await seite.evaluate(() => (window.arena.match.spieler(0).gold = 4000));
    await seite.click('.kachel:has-text("Überraschung")');
    await warte(() => window.arena.match.spieler(0).angebot?.art === 'item' && document.querySelectorAll('.wuerfel:not(:disabled)').length === 3);
    await seite.click('.wuerfel >> nth=2');
    await warte(() => window.arena.match.spieler(0).angebot.gewuerfelt[2]);
    const { ids } = (await ich()).angebot;
    await seite.click('.augmentkarte >> nth=2');
    await warte(() => window.arena.match.spieler(0).items.length === 1);
    const s = await ich();
    return s.gold === 0 && s.items[0] === ids[2];
  });
  await pruefe('Der Shop hat ein Regal je Klasse, Schuhe stehen nur unter „Schuhe“', async () => {
    const regale = {};
    for (const k of await seite.$$('.warenreiter button')) {
      await k.click();
      regale[await k.textContent()] = await seite.$$eval('.regal .kachel[data-ware]', (l) => l.map((x) => x.dataset.ware));
    }
    await seite.click('.warenreiter button >> nth=0');
    const { Schuhe: schuhe, Alle: alle, ...rest } = regale;
    const namen = ['Empfohlen', 'Kämpfer', 'Schütze', 'Assassine', 'Magier', 'Tank', 'Support'];
    return JSON.stringify(Object.keys(rest)) === JSON.stringify(namen) && schuhe.length === 8 && alle.length >= 75 && Object.values(rest).every((l) => l.length >= 16)
      && ![alle, ...Object.values(rest)].flat().some((id) => schuhe.includes(id)) && Object.entries(regale).map(([n, l]) => `${n} ${l.length}`).join(', ');
  });
  await pruefe('Jede Itembeschreibung im Shop passt ganz in ihr Feld, auch in kleinen Fenstern', async () => {
    const groesse = seite.viewportSize();
    await seite.click('.warenreiter button:text-is("Alle")');
    const zuLang = [];
    for (const [width, height] of [[1000, 600], [1024, 768], [1280, 720], [1366, 625], [1366, 768], [1536, 730], [1920, 1080]]) {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(150);
      zuLang.push(...await seite.evaluate(() => {
        const feld = document.querySelector('.ware');
        return [...document.querySelectorAll('.regal .kachel[data-ware]')].filter((k) => (k.onmouseenter(), feld.scrollHeight > feld.clientHeight + 1)).map((k) => `${k.dataset.ware} bei ${innerWidth} × ${innerHeight}`);
      }));
    }
    await seite.setViewportSize(groesse);
    await seite.click('.warenreiter button >> nth=0');
    if (zuLang.length) throw new Error(`Abgeschnitten: ${zuLang.join(', ')}`);
    return true;
  });
  await pruefe('Schuhe: ein Paar lässt sich kaufen, ein zweites nicht', async () => {
    await seite.evaluate(() => Object.assign(window.arena.match.spieler(0), { gold: 1500, items: [] }));
    await seite.click('.warenreiter button:text-is("Schuhe")');
    await seite.click('.kachel[data-ware="adidas"]');
    await warte(() => window.arena.match.spieler(0).items.includes('adidas'));
    await seite.click('.kachel[data-ware="nike"]');
    await warte(() => document.querySelector('.hinweis.offen')?.textContent.includes('Ein Paar'));
    const s = await ich();
    await seite.click('.warenreiter button >> nth=0');
    return s.items.length === 1 && s.gold === 1000 && (await seite.$$('.gekauft')).length === 0;
  });
  await pruefe('Unter „Empfohlen“ stehen immer drei Vorschläge zum Gold von jetzt', async () => {
    const tipps = () => seite.$$eval('.budget .kachel', (l) => l.map((x) => ({ id: x.dataset.tipp, teuer: x.classList.contains('zu-teuer') })));
    const mit = async (gold, items) => {
      await seite.evaluate(([g, i]) => Object.assign(window.arena.match.spieler(0), { gold: g, items: i }), [gold, items]);
      await warte((g) => document.querySelector('.vorbereitung output.gold b').textContent === String(g), gold);
      await seite.waitForTimeout(400);
      return tipps();
    };
    const erste = await mit(500, []);
    if (erste.length !== 3 || erste[0].id !== 'adidas' || erste.some((t) => t.teuer)) throw new Error(JSON.stringify(erste));
    await seite.click('.budget .kachel >> nth=0');
    await warte(() => window.arena.match.spieler(0).items.includes('adidas'));
    // Danach ist das Gold weg: Jetzt steht dort, worauf es sich zu sparen lohnt
    await warte(() => document.querySelector('.budget h4').textContent.includes('sparen') && document.querySelectorAll('.budget .kachel.zu-teuer').length === 3);
    const reich = await mit(2500, ['adidas']);
    if (reich.length !== 3 || reich.some((t) => t.teuer)) throw new Error(JSON.stringify(reich));
    await mit(1000, ['adidas']);
    return `${erste.map((t) => t.id).join(', ')}, mit 2500 Gold ${reich.map((t) => t.id).join(', ')}`;
  });
  await pruefe('Rundenplan und Hinweis sagen, wann es wieder Gold gibt', async () => {
    const [plan, frage] = [await seite.$$eval('.rundenplan li', (l) => l.map((x) => x.textContent)), await seite.textContent('.vorbereitung')];
    const soll = ['1Augment, 500 Gold', '2Gaststar und Item', '3Augment', '42500 Gold', '5Augment', '62500 Gold'];
    if (JSON.stringify(plan) !== JSON.stringify(soll)) throw new Error(plan.join(' | '));
    // Er darf weder unter den Teams noch hinter dem Shop liegen, auch nicht in niedrigen Fenstern
    for (const [width, height] of [[1000, 600], [1093, 526], [1280, 585], [1366, 657], [1920, 950]]) {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(250);
      const eng = await seite.evaluate(() => {
        const q = document.querySelector('.rundenplan').getBoundingClientRect();
        const stoert = [...document.querySelectorAll('.tafel, .vorbereitung > *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.left < q.right - 1 && r.right > q.left + 1 && r.top < q.bottom - 1 && r.bottom > q.top + 1; });
        return stoert.length || q.bottom > innerHeight ? `${stoert.map((x) => x.className).join(', ')} bei ${innerWidth} × ${innerHeight}, Unterkante ${Math.round(q.bottom)}` : '';
      });
      if (eng) throw new Error(`Rundenplan stößt an: ${eng}`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    return frage.includes('500 Gold reichen') && `${plan.length} Runden im Voraus`;
  });
  await pruefe('nichts in der Vorbereitung verdeckt etwas anderes, und jeder Preis ist zu lesen', async () => {
    const groessen = [[1000, 600], [1093, 526], [1200, 640], [1280, 585], [1366, 657], [1536, 730], [1920, 950]];
    for (const [width, height] of groessen) {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(300);
      const stoert = await seite.evaluate(() => {
        const teile = Object.entries({ Rundenzahl: '.vorbereitung header h2', Hinweis: '.vorbereitung header p', Uhr: '.vorbereitung time', Kills: '.bilanz', Menü: '.menueknopf', Gegner: '.vorbereitung .oben', Zufallskäufe: '.zufall', Werte: '.vorbereitung .unten', Teams: '.tafel', Rundenplan: '.rundenplan' })
          .map(([n, s]) => [n, document.querySelector(s).getBoundingClientRect()]);
        const aus = [];
        teile.forEach(([a, p], i) => teile.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) aus.push(`${a} und ${b}`); }));
        for (const k of document.querySelectorAll('.regal .kachel, .zufall .kachel')) {
          const [r, p] = [k.getBoundingClientRect(), k.querySelector('small').getBoundingClientRect()];
          if (p.bottom > r.bottom + 1 || p.right > r.right + 1) aus.push(`Preis von ${k.textContent}`);
        }
        return aus.join(', ');
      });
      if (stoert) throw new Error(`${width} × ${height}: ${stoert}`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    return `${groessen.length} Fenstergrößen`;
  });
  await pruefe('Übersicht aller Teams öffnet und schließt sich', async () => {
    await seite.click('.vorbereitung button:has-text("Alle Teams")');
    const offen = (await seite.$$('.uebersicht .endtabelle tbody')).length === 4 && (await seite.isVisible('.uebersicht'));
    await seite.click('.uebersicht');
    return offen && !(await seite.isVisible('.uebersicht'));
  });
  await pruefe('Esc hält auch die Einkaufszeit an', async () => {
    await seite.keyboard.press('Escape');
    await warte(() => window.arena.pausiert);
    const a = await seite.evaluate(() => window.arena.match.stand.takt);
    await seite.waitForTimeout(600);
    const b = await seite.evaluate(() => window.arena.match.stand.takt);
    await seite.keyboard.press('Escape');
    await warte((t) => window.arena.match.stand.takt > t, b);
    return a === b;
  });
  await pruefe('Bereit startet den Kampf, sobald alle fertig sind', async () => {
    await seite.evaluate(() => Object.assign(window.arena.match.spieler(0), { items: ['megafon', 'klohaeuschen'] }));
    await seite.click('.vorbereitung .unten .haupt');
    await warte(() => window.arena.match.stand.phase === 'kampf' && window.arena.simulation, null, 30000);
    return seite.evaluate(() => {
      const { match, simulation } = window.arena;
      return match.kaempfe.length === 2 && match.kaempfe.every((k) => k.stand.einheiten.length === 4) && simulation.einheit(0).champion === 'aron';
    });
  });
  // Die anderen drei bleiben stehen, damit nur zählt, was die Tasten tun
  await seite.evaluate(() => {
    const { stand } = window.arena.simulation;
    stand.kampf.beginn = stand.takt;
    for (const e of stand.einheiten) if (e.id !== 0) Object.assign(e, { steuerung: 'mensch', ruheBis: 1e9, weg: [], auftrag: 'nichts' });
  });
  await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
  const figur = () => seite.evaluate(() => structuredClone(window.arena.simulation.einheit(0)));
  await pruefe('R bleibt vor Runde 3 gesperrt', async () => {
    await seite.keyboard.press('r');
    await seite.waitForTimeout(300);
    return !(await figur()).handlung && (await seite.$$('.leiste .zu, .faehigkeit.zu')).length > 0;
  });
  await pruefe('D springt zum Mauszeiger und fehlt danach', async () => {
    const a = await figur();
    // Zur Mitte hin, denn das eigene Team startet mal links, mal rechts
    const zurMitte = a.x < 0 ? 1 : -1;
    await seite.mouse.move(500 + 260 * zurMitte, 240);
    await seite.keyboard.press('d');
    await warte(([x, z]) => Math.hypot(window.arena.simulation.einheit(0).x - x, window.arena.simulation.einheit(0).z - z) > 2.5, [a.x, a.z]);
    const b = await figur();
    await seite.waitForTimeout(400);
    await seite.mouse.move(500 - 260 * zurMitte, 240);
    await seite.keyboard.press('d');
    await seite.waitForTimeout(400);
    const c = await figur();
    return Math.hypot(b.x - c.x, b.z - c.z) < 0.1 && `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m`;
  });
  await pruefe('F macht schneller', async () => {
    await seite.keyboard.press('f');
    await warte(() => window.arena.simulation.einheit(0).zustaende.some((z) => z.art === 'schneller'));
  });
  await pruefe('Die Zahlentasten benutzen die Items im Rucksack', async () => {
    await seite.waitForTimeout(300);
    await seite.keyboard.press('2');
    await warte(() => window.arena.simulation.einheit(0).zustaende.some((z) => z.art === 'unverwundbar'));
    await seite.screenshot({ path: path.join(bilder, 'match-item.png') });
    return (await seite.$$('.gepaeck .faecher > *')).length === 6;
  });
  await pruefe('Tab zeigt die Übersicht, solange die Taste gedrückt ist', async () => {
    await seite.keyboard.down('Tab');
    await warte(() => document.querySelector('.uebersicht .endtabelle')?.offsetParent);
    await seite.keyboard.up('Tab');
    await warte(() => !document.querySelector('.uebersicht .endtabelle')?.offsetParent);
  });
  await pruefe('Aus dem Match geht es zurück zur Auswahl', async () => {
    await seite.keyboard.press('Escape');
    await seite.click('text=Zur Auswahl');
    await warte(() => !window.arena.match && !window.arena.simulation);
    // Das Menü blendet sich ein, das dauert einen Moment
    await seite.waitForSelector('text=Match starten', { state: 'visible', timeout: 12000 });
    return (await seite.$$('.riege button')).length === 14;
  });
});
gruppe('Aufwerten, Werkstatt und Geschenke', async ({ seite, pruefe, warte }) => {
  const ich = () => seite.evaluate(() => structuredClone(window.arena.match.spieler(0)));
  /** Legt Karten vor und wartet, bis sie zu sehen sind. */
  const vorlegen = async (angebot, werte = {}) => {
    await seite.evaluate(([a, w]) => Object.assign(window.arena.match.spieler(0), w, { bereit: false, wartend: [], kaeufe: [], angebot: a && { seltenheit: 'gold', gewuerfelt: a.ids.map(() => false), gesehen: [], ...a } }), [angebot, werte]);
    await warte((art) => (art ? document.querySelector('.augmentwahl')?.dataset.art === art && document.querySelector('.augmentkarte')?.checkVisibility() : !document.querySelector('.augmentkarte')?.checkVisibility()), angebot?.art);
  };
  const karte = (name) => seite.click(`.augmentkarte:has-text("${name}")`);
  const hinweis = (text) => warte((t) => document.querySelector('.hinweis.offen')?.textContent.includes(t), text);
  await seite.click('.riege button:has-text("Aron")');
  await pruefe('Mutprobe: ein zufälliger Freund steht da, zwei Extrawürfe, danach ein Wertepaket', async () => {
    const gezogen = new Set();
    for (let i = 0; i < 5; i++) {
      await seite.click('.mutprobe');
      await warte(() => window.arena.match && document.querySelector('.titelzeile h3')?.checkVisibility());
      const s = await ich();
      gezogen.add(s.champion);
      const [titel, figur] = await seite.evaluate(() => [document.querySelector('.titelzeile h3').textContent, window.arena.figurId]);
      if (figur !== s.champion || !titel.startsWith('Mutprobe: Du spielst ') || s.wuerfe !== 2 || !s.mutprobe) throw new Error(`${titel}, Figur ${figur}, ${s.wuerfe} Würfe`);
      await seite.evaluate(() => (window.arena.match.stand.bis += 3600 * 60));
      if (i === 4) {
        await seite.click('.augmentkarte >> nth=0');
        await warte(() => window.arena.match.spieler(0).angebot?.art === 'paket');
        await seite.click('.augmentkarte >> nth=0');
        await warte(() => window.arena.match.spieler(0).pakete.length === 1);
      }
      await seite.evaluate(() => window.arena.beenden());
      await warte(() => !window.arena.match);
      await seite.waitForSelector('.mutprobe', { state: 'visible' });
      if ((await seite.evaluate(() => [window.arena.figurId, window.arena.einstellungen.champion].join())) !== 'aron,aron') throw new Error('Im Menü steht danach jemand anderes');
    }
    return gezogen.size > 1 && `${gezogen.size} verschiedene in 5 Versuchen`;
  });
  await seite.click('text=Match starten');
  await warte(() => window.arena.match);
  await seite.evaluate(() => { window.arena.match.stand.bis += 3600 * 60; window.arena.match.stand.runde = 7; });
  await pruefe('jede Kartenwahl passt in jedes Fenster, auch der Umbau mit sechs Augments', async () => {
    const viele = ['dickkopf+2', 'linke-klebe', 'strichliste', 'nachschlag', 'abrissbirne', 'nachtmensch+3'];
    const wahlen = [
      { art: 'augment', seltenheit: 'gold', ids: ['titelkampf', 'erste-hilfe', 'linke-klebe+2'] }, { art: 'augment', seltenheit: 'prismatisch', ids: ['fels', 'abrissbirne', 'nachtmensch+3'] },
      { art: 'geschenk', ids: ['itempost', 'feinschliff', 'krimskrams'] }, { art: 'werkstatt', seltenheit: 'prismatisch', ids: ['platz', 'umbau'] }, { art: 'abgeben', ids: viele },
      { art: 'aufwerten', weg: 'strichliste', ids: ['dickkopf+3', 'linke-klebe+3', 'nachschlag+3', 'bienenschwarm+3', 'kurze-zuendschnur+3'] },
    ];
    const falsch = [];
    for (const [width, height] of [[1000, 600], [1093, 526], [1280, 585], [1280, 720], [1366, 768], [1440, 789], [1536, 864], [1920, 950]]) {
      await seite.setViewportSize({ width, height });
      for (const w of wahlen) {
        await vorlegen(w, { augments: viele });
        await warte((n) => document.querySelectorAll('.augmentkarte').length === n, w.ids.length);
        const raus = await seite.evaluate(() => {
          const aus = [];
          for (const k of document.querySelectorAll('.augmentkarte, .augmentwahl .wuerfel, .vorbereitung .unten button')) {
            const r = k.getBoundingClientRect();
            if (r.top < 0 || r.bottom > innerHeight + 0.5) aus.push(`${k.textContent.slice(0, 14)} ${Math.round(r.bottom - innerHeight)} px`);
            // Kein Text darf über den Rand seiner Karte ragen
            if (k.scrollWidth > k.clientWidth + 1 && !k.classList.contains('steigt')) aus.push(`${k.textContent.slice(0, 14)} zu breit`);
          }
          return aus.join(', ');
        });
        if (raus) falsch.push(`${width} × ${height} ${w.art}: ${raus}`);
      }
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    if (falsch.length) throw new Error(falsch.join('; '));
  });
  await pruefe('eine Aufwertungskarte hebt das eigene Augment, die Sterne stehen im Rucksack', async () => {
    await vorlegen({ art: 'augment', ids: ['linke-klebe+2', 'rausschmeisser', 'titelkampf'] }, { augments: ['linke-klebe'] });
    if (!(await seite.$('.augmentkarte.steigt .sterne'))) throw new Error('Die Karte zeigt nicht, dass sie eine Aufwertung ist');
    await karte('Linke Klebe');
    await hinweis('Linke Klebe ist jetzt auf Stufe 2');
    await warte(() => document.querySelector('.vorbereitung .augmentbild .marke')?.textContent === '★★');
    return (await ich()).augments.join() === 'linke-klebe+2';
  });
  await pruefe('Werkstatt: Umbau, zurück an die Werkbank, dann ein Augment gegen Stufe 3', async () => {
    await vorlegen({ art: 'werkstatt', ids: ['platz', 'umbau'] }, { augments: ['linke-klebe', 'dickkopf', 'strichliste'] });
    await karte('Umbau');
    await warte(() => document.querySelector('.augmentwahl').dataset.art === 'abgeben');
    await karte('Strichliste');
    await warte(() => document.querySelector('.augmentwahl').dataset.art === 'aufwerten');
    if (!(await seite.textContent('.titelzeile')).includes('„Strichliste“')) throw new Error('sagt nicht, was weggeht');
    await seite.click('button:text-is("Zurücknehmen")');
    await warte(() => document.querySelector('.augmentwahl').dataset.art === 'werkstatt');
    if ((await ich()).augments.length !== 3) throw new Error('Nach dem Zurücknehmen fehlt etwas');
    await karte('Umbau');
    await warte(() => document.querySelector('.augmentwahl').dataset.art === 'abgeben');
    await karte('Strichliste');
    await warte(() => document.querySelector('.augmentwahl').dataset.art === 'aufwerten');
    await karte('Dickkopf');
    await warte(() => !window.arena.match.spieler(0).angebot);
    return (await ich()).augments.join() === 'linke-klebe,dickkopf+3';
  });
  await pruefe('Werkstatt: „Noch ein Platz“ bringt drei weitere Augments zur Wahl', async () => {
    await vorlegen({ art: 'werkstatt', ids: ['platz', 'umbau'] }, { augments: ['linke-klebe', 'dickkopf'] });
    await karte('Noch ein Platz');
    await warte(() => window.arena.match.spieler(0).angebot?.art === 'augment' && document.querySelectorAll('.augmentkarte').length === 3);
    await seite.click('.augmentkarte >> nth=0');
    await warte(() => !window.arena.match.spieler(0).angebot);
    return (await ich()).augments.length >= 2;
  });
  await pruefe('Geschenke: Geldsack, Herz fürs Team und Krimskrams kommen an', async () => {
    await vorlegen({ art: 'geschenk', ids: ['geldsack', 'teamherz', 'krimskrams'] }, { gold: 100, augments: ['linke-klebe'] });
    await karte('Geldsack');
    await hinweis('1250 Gold');
    if ((await ich()).gold !== 1350) throw new Error(`${(await ich()).gold} Gold statt 1350`);
    await vorlegen({ art: 'geschenk', ids: ['geldsack', 'teamherz', 'krimskrams'] });
    await karte('Herz fürs Team');
    await warte(() => document.querySelector('.tafel .mein b').textContent === '110');
    const [balken, platz] = await seite.evaluate(() => ['i', 'u'].map((x) => document.querySelector(`.tafel .mein ${x}`).getBoundingClientRect().width));
    if (balken > platz + 1) throw new Error('Der Balken ragt über sein Feld hinaus');
    const vorher = await ich();
    await vorlegen({ art: 'geschenk', ids: ['geldsack', 'teamherz', 'krimskrams'] });
    await karte('Krimskrams');
    await warte((n) => window.arena.match.spieler(0).pakete.length === n + 2, vorher.pakete.length);
    return (await ich()).wuerfe === vorher.wuerfe + 3;
  });
  await pruefe('Wartet der Siegergürtel, sagt es die Kopfzeile, und Verkaufen macht Platz', async () => {
    await vorlegen(null, { items: ['adidas', 'gartenzwerg', 'brecheisen', 'boxhandschuhe', 'kreissaege', 'lupe'], nachschub: ['siegerguertel'] });
    await warte(() => document.querySelector('.vorbereitung header p').textContent.startsWith('Siegergürtel wartet'));
    await seite.click('.rucksack button >> nth=1');
    await warte(() => window.arena.match.spieler(0).items.includes('siegerguertel'));
    return (await ich()).items.length === 6 && !(await ich()).nachschub.length;
  });
  await pruefe('Der Rundenplan kündigt Pakete, Geschenke und Werkstatt an', async () => {
    const plan = await seite.$$eval('.rundenplan li', (l) => l.map((x) => x.textContent));
    return plan[0] === '7Augment und Paket' && plan[1] === '8Gaststar, Geschenk und Werkstatt' && plan[3] === '10Augment und Paket';
  });
  await pruefe('Im Kampf zählt die Aufgabe mit, im Rundenergebnis steht, was geschafft ist', async () => {
    await seite.evaluate(() => {
      const m = window.arena.match;
      for (const s of m.stand.spieler) Object.assign(s, { angebot: null, wartend: [], bereit: true });
      Object.assign(m.spieler(0), { items: [], augments: ['strichliste', 'titelkampf', 'dickkopf+2'], stapel: { strichliste: 3, titelkampf: 5 } });
    });
    await warte(() => window.arena.simulation?.stand.kampf.phase === 'laeuft', null, 40000);
    const marken = () => seite.$$eval('.faehigkeit .marke', (l) => l.map((x) => x.textContent).join());
    if ((await marken()) !== '3/5,5/6,★★') throw new Error(await marken());
    await seite.evaluate(() => { const e = window.arena.simulation.einheit(0); e.statistik.kills += 2; });
    await warte(() => document.querySelector('.faehigkeit .marke').textContent === '5/5');
    // Runde schnell beenden: Die Gegner stehen mit einem Hauch Leben da
    await seite.evaluate(() => {
      window.enden = setInterval(() => {
        const { arena } = window;
        for (const k of arena.match?.kaempfe ?? []) for (const e of k.stand.einheiten) e.leben = e.team === k.stand.einheiten[0].team ? Math.max(e.leben, 900) : Math.min(e.leben, 0.01);
      }, 100);
    });
    await seite.waitForSelector('.rundenergebnis .geschafft', { timeout: 90000 });
    await seite.evaluate(() => clearInterval(window.enden));
    const zeilen = await seite.$$eval('.geschafft', (l) => l.map((x) => x.textContent));
    await seite.screenshot({ path: path.join(bilder, 'aufgabe-geschafft.png') });
    const s = await ich();
    if (s.augments.slice(0, 2).join() !== 'strichliste+2,titelkampf+2') throw new Error(s.augments.join());
    return zeilen.length === 2 && zeilen.every((z) => z.includes('Aufgabe geschafft'));
  });
});
gruppe('Ganzes Match', async ({ seite, pruefe }) => {
  await pruefe('läuft von der ersten Runde bis zum Endstand durch alle Ansichten', () => seite.evaluate(async () => {
    const { arena } = window;
    const { renderer } = arena;
    renderer.setAnimationLoop(null);
    const zeichnen = renderer.render;
    let t = performance.now();
    arena.championWaehlen('robin');
    arena.matchStarten(4711);
    arena.match.steuerungSetzen(0, 'computer');
    const gesehen = new Set();
    const karten = new Set();
    let n = 0;
    while (arena.match.stand.phase !== 'ende') {
      renderer.render = n % 120 ? () => {} : zeichnen;
      arena.bild((t += 1000 / 30));
      const { phase } = arena.match.stand;
      const da = (q) => document.querySelector(q)?.offsetParent;
      if (phase === 'vorbereitung' && da('.vorbereitung')) gesehen.add('Vorbereitung');
      if (phase === 'kampf' && da('.leiste, .faehigkeiten, .kampfanzeige')) gesehen.add('Kampf');
      if (phase === 'kampf' && da('.zuschauer')) gesehen.add('Zuschauen');
      if (phase === 'wahl' && da('.gastwahl')) gesehen.add('Festzelt');
      if (phase === 'wahl' && da('.gastergebnis.offen')) gesehen.add('Ziehung');
      if (phase === 'kampf' && arena.simulation) karten.add(arena.simulation.karte.name);
      if (phase === 'ergebnis' && da('.rundenergebnis')) gesehen.add('Rundenergebnis');
      if (da('.gastmeldung')) gesehen.add('Gaststar');
      if (arena.simulation?.stand.ring) gesehen.add('Ring');
      // Auch beim Hinüberschauen zum anderen Kampf stehen alle vom ersten Bild an am richtigen Ort
      for (const e of arena.simulation?.stand.einheiten ?? []) {
        const { x, z } = arena.darsteller.get(e.id).ansicht.wurzel.position;
        if (e.leben > 0 && Math.hypot(x - e.x, z - e.z) > 4.5) throw new Error(`${e.champion} steht in Runde ${arena.match.stand.runde} ein Bild lang am falschen Ort`);
      }
      if (++n > 60000) throw new Error('kein Ende nach 33 Minuten');
      if (n % 300 === 0) await new Promise((f) => setTimeout(f));
    }
    arena.bild((t += 1000 / 30));
    renderer.render = zeichnen;
    arena.laufen();
    const { stand } = arena.match;
    const fehlt = ['Vorbereitung', 'Kampf', 'Zuschauen', 'Rundenergebnis', 'Festzelt', 'Ziehung', 'Gaststar', 'Ring'].filter((x) => !gesehen.has(x));
    if (fehlt.length) throw new Error(`nie zu sehen: ${fehlt.join(', ')}`);
    if (document.querySelectorAll('.endstand .endtabelle tbody tr').length !== 8) throw new Error('Im Endstand stehen nicht acht Champions');
    if (stand.teams.map((x) => x.platzierung).sort().join() !== '1,2,3,4') throw new Error('Platzierungen stimmen nicht');
    if (karten.size !== 5) throw new Error(`nur ${karten.size} Karten: ${[...karten].join(', ')}`);
    return `${stand.runde} Runden, Platz ${stand.teams[0].platzierung}, ${karten.size} Karten`;
  }));
  await pruefe('Endstand als Bild', async () => {
    await seite.waitForTimeout(400);
    await seite.screenshot({ path: path.join(bilder, 'endstand.png') });
  });
  await pruefe('mehrere Matches hintereinander füllen den Grafikspeicher nicht und übersetzen nichts neu', () => seite.evaluate(async () => {
    const { arena } = window;
    const { memory } = arena.renderer.info;
    arena.renderer.setAnimationLoop(null);
    let t = performance.now();
    const stand = [];
    for (let i = 0; i < 4; i++) {
      arena.matchStarten(100);
      arena.match.steuerungSetzen(0, 'computer');
      for (let n = 0; arena.match.stand.phase !== 'kampf' || n % 60; n++) arena.takten(1 / 60 + 1e-9);
      for (let k = 0; k < 4; k++) arena.bild((t += 33));
      arena.beenden();
      arena.bild((t += 33));
      stand.push([memory.geometries, memory.textures, Math.max(...arena.renderer.info.programs.map((p) => p.id))]);
      await new Promise((f) => setTimeout(f));
    }
    arena.laufen();
    const [a, b] = [stand[1], stand[3]];
    if (b[2] > a[2]) throw new Error(`${b[2] - a[2]} Grafikprogramme neu übersetzt, das stockt beim Rundenbeginn`);
    if (b[0] > a[0] || b[1] > a[1]) throw new Error(`Formen ${a[0]} → ${b[0]}, Texturen ${a[1]} → ${b[1]}`);
    return `${b[0]} Formen, ${b[1]} Texturen`;
  }));
  await pruefe('auch der Wechsel durch alle Karten lässt nichts liegen', () => seite.evaluate(async () => {
    const { arena } = window;
    const { memory } = arena.renderer.info;
    arena.renderer.setAnimationLoop(null);
    let t = performance.now();
    const stand = [];
    for (let i = 0; i < 3; i++) {
      for (const k of ['frostlichtung', 'palmenoase', 'glutkammer', 'seerosenteich', 'herbsthof']) {
        arena.championWaehlen('aron');
        arena.starten(k);
        // Immer dieselben vier, sonst zählen die Formen anderer Figuren mit
        for (let n = 0; n < 4; n++) arena.bild((t += 33));
        await new Promise((f) => setTimeout(f));
      }
      arena.beenden();
      arena.bild((t += 33));
      stand.push([memory.geometries, memory.textures]);
    }
    arena.laufen();
    return stand;
  }).then((stand) => {
    const [, a, b] = stand;
    // Figuren werden ausgelost, neue bringen beim ersten Mal ihre Formen mit. Eine liegen gebliebene Karte wären weit über hundert
    if (b[0] > a[0] + 40 || b[1] > a[1] + 12) throw new Error(stand.map((x) => x.join('/')).join(' → '));
    return stand.map((x) => x.join('/')).join(' → ');
  }));
});
gruppe('Festzelt', async ({ seite, pruefe, warte, klick }) => {
  await seite.click('.riege button:has-text("Aron")');
  // Die erste Runde ohne Bilder ausrechnen
  await seite.evaluate(() => {
    const { arena } = window;
    arena.matchStarten(4711);
    const m = arena.match;
    m.steuerungSetzen(0, 'computer');
    while (m.stand.runde < 2) m.schritt([]);
    m.steuerungSetzen(0, 'mensch');
    // Mehr Zeit zum Wählen, damit ein langsamer Rechner nicht zu spät kommt. Die letzte Prüfung kürzt sie wieder
    m.stand.bis += 3600;
    arena.wahlZeigen();
  });
  const feld = () => seite.evaluate(() => window.arena.match.stimme(0));
  await pruefe('vor Runde 2 stehen alle acht im Festzelt, drei Gäste zur Wahl', async () => {
    await warte(() => document.querySelector('.gastwahl')?.offsetParent && window.arena.darsteller.size === 8);
    const karten = await seite.$$eval('.gastkarten article', (l) => l.map((k) => k.textContent));
    return karten.length === 3 && new Set(karten).size === 3 && (await feld()) === null;
  });
  await pruefe('Rechtsklick läuft auf ein Feld, die Karte zeigt „Deine Wahl“', async () => {
    await klick(7.2, -2);
    await warte(() => window.arena.match.stimme(0) === 2);
    await warte(() => document.querySelectorAll('.gastkarten article')[2].classList.contains('gewaehlt'));
  });
  await pruefe('Umziehen geht, Fähigkeiten und Husch sind gesperrt', async () => {
    // Auf einem voll belegten Rechner läuft das Spiel in Zeitlupe, deshalb zählt die Spielzeit
    const takt = () => seite.evaluate(() => window.arena.match.saal.stand.takt);
    const von = await takt();
    await klick(-7.2, -2);
    await warte(() => window.arena.match.stimme(0) === 0, null, 60000);
    const sekunden = (await takt() - von) / 60;
    if (sekunden > 6) throw new Error(`Der Weg dauert ${sekunden.toFixed(1)} s`);
    await seite.keyboard.press('d');
    await seite.keyboard.press('q');
    await seite.waitForTimeout(400);
    return (await seite.evaluate(() => {
      const e = window.arena.match.saal.einheit(0);
      return !e.handlung && window.arena.match.stimme(0) === 0;
    })) && `${sekunden.toFixed(1)} s Weg`;
  });
  await pruefe('Karten, Uhr und Kopfzeile passen auch in kleine Fenster', async () => {
    const falsch = [];
    for (const [width, height] of [[1000, 600], [1366, 625], [1280, 720]]) {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(400);
      const da = await seite.evaluate(() => {
        const l = [...document.querySelectorAll('.gastkarten article, .gastwahl header')].map((k) => k.getBoundingClientRect());
        const drin = l.every((k) => k.left >= 0 && k.right <= innerWidth && k.top >= 0 && k.bottom <= innerHeight && k.width > 100);
        const frei = l.every((a, i) => l.every((b, j) => i === j || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
        return drin && frei;
      });
      if (!da) falsch.push(`${width} × ${height}`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    if (falsch.length) throw new Error(`nicht bei ${falsch.join(', ')}`);
  });
  await pruefe('dann wird jemand gezogen, und dessen Gast kommt mit', async () => {
    await seite.evaluate(() => (window.arena.match.stand.bis = Math.min(window.arena.match.stand.bis, window.arena.match.stand.takt + 60)));
    await warte(() => window.arena.match.stand.wahl?.gezogen, null, 30000);
    await warte(() => document.querySelector('.gastergebnis.offen'), null, 30000);
    await seite.screenshot({ path: path.join(bilder, 'festzelt.png') });
    const text = await seite.textContent('.gastergebnis');
    await warte(() => window.arena.match.stand.phase === 'vorbereitung', null, 30000);
    await warte(() => document.querySelector('.gast.heute')?.offsetParent);
    const { gast, frei } = await seite.evaluate(() => ({ gast: document.querySelector('.gast.heute strong').textContent, frei: window.arena.match.spieler(0).angebot }));
    if (!text.includes(gast)) throw new Error(`${text} passt nicht zu ${gast}`);
    // Mit dem ersten Gast kommt ein prismatisches Item für alle
    return frei?.art === 'item' && frei.seltenheit === 'prismatisch' && gast;
  });
});
gruppe('Karten und Portale', async ({ seite, pruefe, warte, figur, klick, bildpunkt, starten, stellen }) => {
  await seite.click('.riege button:has-text("Aron")');
  /** Springt ohne Bilder vor, damit niemand auf das Nachwachsen warten muss. */
  const vor = (sekunden) => seite.evaluate((s) => {
    for (let i = 0; i < s * 60; i++) window.arena.takten(1 / 60 + 1e-9);
  }, sekunden);
  for (const [id, name] of [['herbsthof', 'Herbsthof'], ['frostlichtung', 'Frostlichtung'], ['palmenoase', 'Palmenoase'], ['glutkammer', 'Glutkammer'], ['seerosenteich', 'Seerosenteich']]) {
    await pruefe(`${name}: sichtbare Hindernisse decken sich mit den Sperrflächen`, async () => {
      await seite.evaluate(() => window.arena.beenden());
      await starten(true, false, id);
      return seite.evaluate(HINDERNISSE_VERGLEICHEN);
    });
    await pruefe(`${name}: das Portal bringt einen auf die andere Seite`, async () => {
      const [a, b] = await seite.evaluate(() => structuredClone(window.arena.simulation.stand.portale));
      const weg = Math.hypot(a.x, a.z);
      await stellen(0, a.x * (1 - 3 / weg), a.z * (1 - 3 / weg));
      await klick(a.x, a.z);
      await warte(() => window.arena.simulation.einheit(0).verschiebung?.portal);
      await warte(() => !window.arena.simulation.einheit(0).verschiebung);
      const e = await figur();
      return Math.hypot(e.x - b.x, e.z - b.z) < 2.5 && `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(0)} m`;
    });
  }
  await pruefe('gleich noch einmal durchs Portal geht nicht, es muss erst wieder aufladen', async () => {
    const vorher = await figur();
    await klick(vorher.x, vorher.z);
    await seite.waitForTimeout(900);
    return !(await figur()).verschiebung;
  });
  await pruefe('Brezelstrauch: drei Schläge, jeder heilt, und über ihm verschwindet jedes Mal ein Leben', async () => {
    await vor(15.5);
    const p = await seite.evaluate(() => structuredClone(window.arena.simulation.stand.pflanzen.find((x) => x.art === 'brezelstrauch')));
    if (p?.leben !== 3) throw new Error('kein Strauch mit drei Brezeln da');
    await stellen(0, p.x * 0.85, p.z * 0.85, { leben: 500 });
    const takt = await seite.evaluate(() => (window.arena.simulation.einheit(0).bereitAb.e = window.arena.simulation.stand.takt + 3600));
    // So viele volle Felder stehen über den Sträuchern, der angegriffene hat als einziger welche verloren
    const felder = (n) => warte((soll) => [...document.querySelectorAll('.pflanzenleben.brezelstrauch:not(.leer)')].some((e) => e.children.length === 3 && e.querySelectorAll('i:not(.weg)').length === soll), n);
    await felder(3);
    await klick(p.x, p.z);
    for (const rest of [2, 1]) {
      await warte(([x, z, n]) => window.arena.simulation.stand.pflanzen.find((q) => q.x === x && q.z === z)?.leben === n, [p.x, p.z, rest]);
      await felder(rest);
    }
    await warte(([x, z]) => !window.arena.simulation.stand.pflanzen.some((q) => q.x === x && q.z === z), [p.x, p.z]);
    const e = await figur();
    const kuerzer = (takt - e.bereitAb.e) / 60;
    return e.leben > 600 && kuerzer > 2 && `+${Math.round(e.leben - 500)} Leben, ${kuerzer.toFixed(1)} s kürzer`;
  });
  await pruefe('Knallerbsen schleudern einen weg', async () => {
    const p = await seite.evaluate(() => structuredClone(window.arena.simulation.stand.pflanzen.find((x) => x.art === 'knallerbsen')));
    const weit = Math.hypot(p.x, p.z);
    await stellen(0, p.x * (1 - 1.6 / weit), p.z * (1 - 1.6 / weit));
    const a = await figur();
    await klick(p.x, p.z);
    await warte(([x, z]) => Math.hypot(window.arena.simulation.einheit(0).x - x, window.arena.simulation.einheit(0).z - z) > 2, [a.x, a.z]);
  });
  await pruefe('der Husch schlägt am Start und am Ziel golden ein', async () => {
    await stellen(0, 0, 3);
    const ziel = await bildpunkt(4, 3);
    await seite.mouse.move(ziel.x, ziel.y);
    const sah = seite.evaluate(async () => {
      for (let i = 0; i < 300; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        const n = window.arena.effekte.huschlicht.gruppe.children.filter((k) => k.visible).length;
        if (n) return n;
      }
      return 0;
    });
    await seite.keyboard.press('d');
    const n = await sah;
    return n === 3 && (await figur()).x > 2.5;
  });
  await pruefe('Grundwerte und Kills stehen immer im Bild, auch in kleinen Fenstern', async () => {
    const falsch = [];
    for (const [width, height] of [[1000, 600], [1366, 625], [1280, 720], [1920, 1080]]) {
      await seite.setViewportSize({ width, height });
      await seite.waitForTimeout(300);
      const da = await seite.evaluate(() => {
        const sichtbar = (q) => {
          const k = document.querySelector(q);
          const b = k?.getBoundingClientRect();
          return !!k?.offsetParent && b.width > 60 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight;
        };
        return sichtbar('.leiste .grundwerte') && sichtbar('.bilanz') && document.querySelectorAll('.leiste .grundwerte dd').length === 12;
      });
      if (!da) falsch.push(`${width} × ${height}`);
    }
    await seite.setViewportSize({ width: 1000, height: 600 });
    if (falsch.length) throw new Error(`nicht bei ${falsch.join(', ')}`);
    return seite.evaluate(() => {
      const [, angriff] = document.querySelectorAll('.leiste .grundwerte dd');
      return angriff.textContent === String(Math.round(window.arena.simulation.einheit(0).werte.angriff));
    });
  });
});
gruppe('Kartenereignisse', async ({ seite, pruefe, warte, starten, stellen }) => {
  await seite.click('.riege button:has-text("Aron")');
  /** Neuer Kampf mit Ring, Pflanzen oder Gaststar. */
  const mitEreignis = async (ereignisse) => {
    await seite.evaluate(() => window.arena.beenden());
    await starten();
    await seite.evaluate((x) => {
      const { arena } = window;
      const { simulation } = arena;
      Object.assign(simulation.stand.ereignisse, x);
      simulation.stand.kampf.beginn = simulation.stand.takt;
      // Neu aufstellen, damit Beete und Gaststar dazukommen
      arena.aufraeumen();
      arena.kampfZeigen(simulation);
    }, ereignisse);
  };
  /** Springt ohne Bilder vor, damit niemand auf den Auftritt warten muss. */
  const vor = (sekunden) => seite.evaluate((s) => {
    const { arena } = window;
    for (let i = 0; i < s * 60; i++) arena.takten(1 / 60 + 1e-9);
  }, sekunden);
  for (const [id, name, erst] of [['oma-hilde', 'Oma Hilde', 7], ['hausmeister-schorsch', 'Hausmeister Schorsch', 6], ['frau-streng', 'Frau Streng', 8], ['dj-bassbert', 'DJ Bassbert', 9]]) {
    await pruefe(`${name} stellt sich vor und legt los`, async () => {
      await mitEreignis({ gast: id });
      // Bis kurz nach dem ersten Auftritt vorspulen. Darauf zu warten dauert auf einem ausgelasteten Rechner zu lange
      await vor(erst + 0.1);
      await warte((n) => document.querySelector('.gastmeldung')?.textContent.includes(n), name);
      if (!(await seite.evaluate(() => window.arena.simulation.stand.flaechen.some((f) => f.gast)))) throw new Error('keine Fläche zu sehen');
      await seite.waitForTimeout(500);
      return seite.evaluate(() => `${window.arena.simulation.stand.flaechen.filter((f) => f.gast).length} Stellen`);
    });
  }
  await pruefe('Der Ring wird enger und kostet draußen Leben', async () => {
    await mitEreignis({ ring: true });
    await stellen(0, -13, 0);
    await stellen(1, 0, 0);
    await vor(30.2);
    await warte(() => document.querySelector('.anzeige').textContent.includes('Sperrstunde'));
    await vor(28);
    await warte(() => document.querySelector('.draussen'));
    await seite.waitForTimeout(700);
    await seite.screenshot({ path: path.join(bilder, 'ring.png') });
    return seite.evaluate(() => {
      const { stand } = window.arena.simulation;
      const [a, b] = stand.einheiten;
      return a.leben < a.werte.leben && b.leben === b.werte.leben && `Radius ${stand.ring.radius.toFixed(1)} m`;
    });
  });
});
gruppe('Kamera', async ({ seite, pruefe, versetzen, starten, warte, adresse }) => {
  await pruefe('von Haus aus ist die Kamera frei: Sie bleibt stehen, wenn die Figur läuft, und die Leertaste holt sie zurück', async () => {
    // Auch wer schon früher gespielt hat, bekommt den neuen Standard
    await seite.evaluate(() => (localStorage['freunde-arena-einstellungen'] = '{"kameraFest":true}'));
    await seite.goto(adresse);
    await warte(() => window.arena, null, 60000);
    await starten();
    await seite.mouse.move(500, 300);
    const vorher = await seite.evaluate(() => ({ ...window.arena.kamera.mitte }));
    await versetzen(6, 2);
    const stehen = await seite.evaluate((v) => Math.hypot(window.arena.kamera.mitte.x - v.x, window.arena.kamera.mitte.z - v.z), vorher);
    await seite.keyboard.down('Space');
    await warte(() => Math.hypot(window.arena.kamera.mitte.x - 6, window.arena.kamera.mitte.z - 2) < 0.3);
    await seite.keyboard.up('Space');
    await seite.evaluate(() => {
      window.arena.beenden();
      window.arena.einstellungen.kameraFest = true;
    });
    return stehen < 0.05;
  });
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
    return fern > 21 && fern <= 22 && nah < 12 && nah >= 11;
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
});
gruppe('Treffergefühl', async ({ seite, pruefe, warte, bildpunkt, starten, stellen }) => {
  await starten();
  // Heiko als Ziel: Er steht still, heilt sich nicht und hat keinen Schild, der den ersten Treffer schluckt
  await seite.evaluate(() => {
    const { arena } = window;
    const Kampf = arena.simulation.constructor;
    arena.aufraeumen();
    arena.kampfZeigen(Kampf.neu({ startwert: 5, karte: 'herbsthof', belegung: ['robin', 'janko', 'heiko', 'julian'].map((champion, platz) => ({ platz, champion, steuerung: 'mensch' })) }));
    arena.simulation.stand.kampf.beginn = arena.simulation.stand.takt;
    // Meldet einen Treffer so, wie es die Regeln tun würden, ohne Leben abzuziehen
    window.treffen = (einheit, ziel, anteil) => {
      const { simulation: sim } = arena;
      arena.treffer.sammeln({ art: 'schaden', einheit, ziel, menge: sim.einheit(ziel).werte.leben * anteil, typ: 'koerper', geblockt: 0, kritisch: false }, sim.einheit(ziel));
      arena.treffer.zeigen(arena.darsteller, 0, true);
    };
  });
  await warte(() => window.arena.simulation.stand.kampf.phase === 'laeuft');
  await stellen(0, 0, 0);
  await stellen(1, -9, -6);
  await stellen(2, 2, 0);
  await stellen(3, 9, -6);
  await pruefe('schwerer Treffer: große Zahl, Figur knickt weg, Bild ruckt in Schlagrichtung', async () => {
    const r = await seite.evaluate(async () => {
      const { arena } = window;
      const bild = () => new Promise((f) => requestAnimationFrame(f));
      window.treffen(0, 2, 0.2);
      const zahl = [...document.querySelectorAll('.ueberkopf > .koerper.gross')].length;
      let ruck = 0, knick = 0;
      for (let i = 0; i < 40; i++) {
        await bild();
        ruck = Math.max(ruck, arena.kamera.ruck.x);
        knick = Math.max(knick, arena.darsteller.get(2).ansicht.schlag.kraft);
      }
      return { zahl, ruck, knick };
    });
    if (r.zahl !== 1 || r.ruck < 0.01 || r.knick < 0.5) throw new Error(JSON.stringify(r));
    return `Ruck ${r.ruck.toFixed(2)} m`;
  });
  await pruefe('viele kleine Treffer zählen in einer Zahl hoch', () => seite.evaluate(async () => {
    const voll = window.arena.simulation.einheit(2).werte.leben;
    await new Promise((f) => setTimeout(f, 1600));
    for (let i = 0; i < 5; i++) window.treffen(0, 2, 0.01);
    const zahlen = [...document.querySelectorAll('.ueberkopf > .koerper')].map((z) => Number(z.textContent));
    if (zahlen.length !== 1 || Math.abs(zahlen[0] - voll * 0.05) > 3) throw new Error(`${zahlen.join(' ')} statt ${Math.round(voll * 0.05)}`);
    return `eine Zahl: ${zahlen[0]}`;
  }));
  await pruefe('ohne „Bild ruckt bei schweren Treffern“ bleibt die Kamera ruhig', async () => {
    const r = await seite.evaluate(async () => {
      const { arena } = window;
      arena.einstellungen.wackeln = false;
      arena.einstellungenAnwenden();
      window.treffen(0, 2, 0.3);
      arena.kamera.wackeln(0.5);
      let ruck = 0;
      for (let i = 0; i < 10; i++) {
        await new Promise((f) => requestAnimationFrame(f));
        ruck = Math.max(ruck, Math.abs(arena.kamera.kamera.position.x - arena.kamera.mitte.x));
      }
      arena.einstellungen.wackeln = true;
      arena.einstellungenAnwenden();
      return ruck;
    });
    if (r > 1e-6) throw new Error(`Bild ist um ${r.toFixed(3)} m verrutscht`);
  });
  await pruefe('Lebensbalken nebeneinander stehender Figuren überdecken sich nicht', async () => {
    await stellen(2, 0.8, 0);
    await seite.waitForTimeout(900);
    const r = await seite.evaluate(() => {
      const k = (id) => window.arena.ueberkopf.balken.get(id).wurzel.getBoundingClientRect();
      const [a, b] = [k(0), k(2)];
      return { frei: a.bottom <= b.top + 1 || b.bottom <= a.top + 1 || a.right <= b.left + 1 || b.right <= a.left + 1, a: [a.top, a.bottom], b: [b.top, b.bottom] };
    });
    if (!r.frei) throw new Error(JSON.stringify(r));
    await stellen(2, 3, 0);
  });
  await pruefe('über einem Gegner wird der Mauszeiger zum Schwert, daneben nicht mehr', async () => {
    const p = await bildpunkt(3, 0);
    await seite.mouse.move(p.x, p.y - 12);
    await warte(() => document.querySelector('#bild').classList.contains('gegner'));
    const daneben = await bildpunkt(-3, 2);
    await seite.mouse.move(daneben.x, daneben.y);
    await warte(() => !document.querySelector('#bild').classList.contains('gegner'));
  });
  await pruefe('A zeigt die Angriffsreichweite, der angegriffene Gegner bekommt Klammern', async () => {
    await stellen(2, 7, 0);
    const p = await bildpunkt(7, 0);
    await seite.mouse.move(p.x, p.y);
    await seite.keyboard.press('a');
    await warte(() => window.arena.zielanzeige.reichweite.visible);
    await seite.mouse.click(p.x, p.y);
    await warte(() => window.arena.klammern.netz.visible && !window.arena.zielanzeige.reichweite.visible);
    await seite.keyboard.press('s');
    await warte(() => !window.arena.klammern.netz.visible);
  });
  await pruefe('Kills stehen groß oben, der zweite kurz danach als Doppelkill', async () => {
    await stellen(2, 3, 0);
    await stellen(3, 3, 3);
    const text = (id) => seite.evaluate((i) => {
      const { arena } = window;
      arena.treffer.gefallen(arena.darsteller.get(i), arena.darsteller.get(0), 0);
      return document.querySelector('.abschuss.offen')?.textContent;
    }, id);
    const texte = [await text(2), await text(3)];
    await seite.waitForTimeout(300);
    await seite.screenshot({ path: path.join(bilder, 'doppelkill.png') });
    if (texte.join('|') !== 'Erledigt!|Doppelkill!') throw new Error(texte.join('|'));
    await warte(() => !document.querySelector('.abschuss.offen'));
  });
  await pruefe('bei wenig Leben pulsiert der Bildrand rot, danach wieder nicht', async () => {
    const leben = (anteil) => seite.evaluate((a) => { const e = window.arena.simulation.einheit(0); e.leben = e.werte.leben * a; }, anteil);
    await leben(0.15);
    await warte(() => document.querySelector('.schmerz.knapp.offen'));
    await seite.screenshot({ path: path.join(bilder, 'wenig-leben.png') });
    await leben(1);
    await warte(() => !document.querySelector('.schmerz.knapp.offen'));
  });
});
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
    await warte(() => window.arena, null, 60000);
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
});
gruppe('Grafikstufen', async ({ seite, pruefe, warte, starten }) => {
  await starten();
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
  await pruefe('Glanz und Farbstimmung nur auf mittel und hoch, und sie verändern das Bild, ohne es zu verfälschen', async () => {
    const r = await seite.evaluate(() => {
      const { arena } = window;
      const { welt, renderer } = arena;
      const gl = renderer.getContext();
      const [b, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const mitte = () => {
        const p = new Uint8Array(4 * 200 * 200);
        welt.zeichnen(arena.kamera.kamera);
        gl.readPixels((b - 200) / 2, (h - 200) / 2, 200, 200, gl.RGBA, gl.UNSIGNED_BYTE, p);
        return p.reduce((s, x, i) => s + (i % 4 < 3 ? x : 0), 0) / (3 * 200 * 200);
      };
      const mit = welt.mitNachbild && mitte();
      welt.ohneGlanz = true;
      const ohne = !welt.mitNachbild && mitte();
      welt.ohneGlanz = false;
      arena.einstellungen.grafik = 'niedrig';
      arena.einstellungenAnwenden();
      const niedrig = welt.mitNachbild;
      arena.einstellungen.grafik = 'hoch';
      arena.einstellungenAnwenden();
      return { mit, ohne, niedrig };
    });
    if (!r.mit || !r.ohne || r.niedrig || r.mit === r.ohne || Math.abs(r.mit - r.ohne) > 30) throw new Error(JSON.stringify(r));
    return `mittlere Helligkeit ${r.ohne.toFixed(0)} ohne, ${r.mit.toFixed(0)} mit`;
  });
  await pruefe('fällt die Grafikkarte kurz aus, pausiert das Spiel, und danach ist der Boden wieder da', async () => {
    /** Mittlere Helligkeit des gemalten Bodens. */
    const boden = () => seite.evaluate(() => {
      const { renderer, welt } = window.arena;
      const punkte = new Uint8Array(4 * 64 * 64);
      renderer.readRenderTargetPixels(welt.bodenbild, 700, 700, 64, 64, punkte);
      return punkte.reduce((s, p, i) => s + (i % 4 < 3 ? p : 0), 0) / (3 * 64 * 64);
    });
    const vorher = await boden();
    await seite.evaluate(() => {
      window.ausfall = window.arena.renderer.getContext().getExtension('WEBGL_lose_context');
      window.ausfall.loseContext();
    });
    await warte(() => window.arena.pausiert && window.arena.renderer.getContext().isContextLost());
    const takt = await seite.evaluate(() => window.arena.simulation.stand.takt);
    await seite.waitForTimeout(500);
    if ((await seite.evaluate(() => window.arena.simulation.stand.takt)) !== takt) throw new Error('Der Kampf läuft ohne Bild weiter');
    await seite.evaluate(() => window.ausfall.restoreContext());
    await warte(() => !window.arena.renderer.getContext().isContextLost());
    await seite.click('text=Weiterspielen');
    await warte((t) => window.arena.simulation.stand.takt > t + 5, takt, 40000);
    const nachher = await boden();
    if (vorher < 20 || Math.abs(nachher - vorher) > 1) throw new Error(`Helligkeit vorher ${vorher.toFixed(0)}, nachher ${nachher.toFixed(0)}`);
    await seite.screenshot({ path: path.join(bilder, 'nach-ausfall.png') });
    return `Helligkeit ${vorher.toFixed(0)} und ${nachher.toFixed(0)}`;
  });
}, false);

gruppe('Übungsmodus', async ({ seite, pruefe, warte, bildpunkt }) => {
  const e = (id) => seite.evaluate((i) => structuredClone(window.arena.simulation.einheit(i)), id);
  const wahl = (nr, wert) => seite.locator('.uebungstafel select').nth(nr).selectOption(wert);
  await pruefe('„Üben“ stellt Puppen auf, Tafel und Zähler sind zu sehen, es gibt keine Uhr zum Ring', async () => {
    await seite.click('.menue nav >> text=Üben');
    await warte(() => window.arena.simulation?.stand.uebung);
    await seite.waitForSelector('.uebungstafel', { state: 'visible' });
    return seite.evaluate(() => window.arena.simulation.stand.einheiten.map((x) => x.steuerung).join() === 'mensch,puppe,puppe,puppe' && !window.arena.simulation.stand.ring && !document.querySelector('.lehrer').offsetParent);
  });
  await pruefe('ein Treffer steht als Schaden auf der Tafel, die Puppe schlägt nicht zurück', async () => {
    const g = await e(2);
    const p = await bildpunkt(g.x, g.z);
    await seite.mouse.click(p.x, p.y, { button: 'right' });
    await warte(() => /\d.*Schaden/.test(document.querySelector('.messung').textContent), null, 30000);
    const ich = await e(0);
    return ich.leben === ich.werte.leben && (await seite.textContent('.messung'));
  });
  await pruefe('Gegner, Partner und Runde lassen sich wechseln, die Schalter bleiben dabei an', async () => {
    await seite.check('.uebungstafel label:has-text("Ohne Abklingzeiten") input');
    await warte(() => window.arena.simulation.stand.uebung.ohneWarten);
    const vorher = (await e(0)).werte.leben;
    await wahl(0, 'chiggi');
    await wahl(2, 'janko');
    await wahl(3, '9');
    await seite.check('.uebungstafel label:has-text("Mit empfohlenen Items") input');
    await warte(() => window.arena.simulation.stand.uebung.ohneWarten && window.arena.simulation.einheit(0).items.length > 3);
    return seite.evaluate((alt) => {
      const { stand } = window.arena.simulation;
      return stand.einheiten[1].champion === 'janko' && stand.einheiten[2].champion === 'chiggi' && stand.einheiten[0].werte.leben > alt * 1.3;
    }, vorher);
  });
  await pruefe('derselbe Champion lässt sich nicht zweimal aufstellen', () => seite.evaluate(() => {
    const gewaehlt = [...document.querySelectorAll('.uebungstafel select')].slice(0, 3).map((s) => s.value);
    return new Set([...gewaehlt, window.arena.einstellungen.champion]).size === 4
      && [...document.querySelectorAll('.uebungstafel select')].slice(0, 3).every((s) => [...s.options].every((o) => o.value === s.value || !o.value || o.disabled || ![...gewaehlt, window.arena.einstellungen.champion].includes(o.value)));
  }));
  await pruefe('„Gegner wehren sich“ schaltet die Computerspieler ein, umgeworfene Partner stehen wieder auf', async () => {
    await seite.click('.uebungstafel >> text=Partner umwerfen');
    await warte(() => window.arena.simulation.einheit(1).gefallen !== null);
    await seite.check('.uebungstafel label:has-text("Gegner wehren sich") input');
    await warte(() => window.arena.simulation.einheit(2).steuerung === 'computer');
    await warte(() => window.arena.simulation.einheit(1).gefallen === null, null, 60000);
    await seite.screenshot({ path: path.join(bilder, 'uebungsmodus.png') });
  });
  await pruefe('nach dem Kampf eines Champions geht es ohne Ergebnisfenster weiter', async () => {
    await seite.evaluate(() => { for (const id of [2, 3]) window.arena.simulation.einheit(id).leben = 1; });
    await seite.waitForTimeout(3000);
    return seite.evaluate(() => window.arena.simulation.stand.kampf.phase === 'laeuft' && !document.querySelector('.ergebnis')?.offsetParent);
  });
  await pruefe('Esc hält an, „Zur Auswahl“ führt zurück, danach beginnt ein normaler Kampf', async () => {
    await seite.keyboard.press('Escape');
    await seite.click('text=Zur Auswahl');
    await seite.waitForSelector('.menue h1', { state: 'visible' });
    await seite.click('text=Nur ein Kampf');
    await warte(() => window.arena.simulation && !window.arena.simulation.stand.uebung);
    return seite.evaluate(() => !document.querySelector('.uebungstafel').offsetParent && window.arena.simulation.stand.einheiten.slice(1).every((x) => x.steuerung === 'computer'));
  });
  for (const [breite, hoehe] of [[1024, 600], [1366, 650]]) {
    await pruefe(`Tafel und Einführung passen in ${breite} × ${hoehe}`, async () => {
      await seite.setViewportSize({ width: breite, height: hoehe });
      const frei = (was) => seite.evaluate((w) => {
        const a = document.querySelector(w).getBoundingClientRect();
        const b = document.querySelector('.fuss, .leiste, .kampfleiste')?.getBoundingClientRect();
        return a.width > 100 && a.bottom <= innerHeight && a.right <= innerWidth && (!b || a.bottom <= b.top || a.right <= b.left);
      }, was);
      await seite.evaluate(() => window.arena.ueben());
      await seite.waitForTimeout(300);
      const tafel = await frei('.uebungstafel');
      await seite.evaluate(() => { window.arena.einfuehren(); for (let i = 0; i < 4; i++) window.arena.einfuehrung.weiter(); });
      await seite.waitForTimeout(600);
      return tafel && (await frei('.lehrer'));
    });
  }
});

gruppe('Einführung', async ({ seite, pruefe, warte, bildpunkt }) => {
  const schritt = (n) => warte((x) => window.arena.einfuehrung?.nr === x, n, 40000);
  const klick = async (x, z) => { const p = await bildpunkt(x, z); await seite.mouse.click(p.x, p.y, { button: 'right' }); };
  await pruefe('fällt Neuen im Menü auf', () => seite.evaluate(() => /Neu hier/.test(document.querySelector('.menue nav .neu')?.textContent ?? '')));
  await seite.click('.menue nav >> text=Einführung');
  await pruefe('Laufen: in den Kreis klicken hakt den ersten Schritt ab', async () => {
    await schritt(0);
    const m = await seite.evaluate(() => { const { x, z } = window.arena.einfuehrung.marke.position; return [x, z]; });
    await klick(...m);
    await schritt(1);
  });
  await pruefe('Angreifen: ein Treffer genügt', async () => {
    const g = await seite.evaluate(() => { const e = window.arena.simulation.einheit(2); return [e.x, e.z]; });
    await klick(...g);
    await schritt(2);
  });
  await pruefe('Fähigkeiten: Q, W und E werden einzeln abgehakt', async () => {
    const maus = await bildpunkt(0, 2);
    await seite.mouse.move(maus.x, maus.y);
    for (const t of ['q', 'w', 'e']) {
      await warte(() => window.arena.simulation.einheit(0).handlung === null && !window.arena.simulation.einheit(0).verschiebung);
      await seite.keyboard.press(t);
      await warte((n) => window.arena.einfuehrung.nr > 2 || window.arena.einfuehrung.erledigt.filter(Boolean).length >= n, ['q', 'w', 'e'].indexOf(t) + 1);
    }
    await schritt(3);
  });
  await pruefe('Husch und Ultimate', async () => {
    await seite.waitForTimeout(400);
    await seite.keyboard.press('d');
    await warte(() => window.arena.einfuehrung.erledigt[0]);
    await seite.waitForTimeout(700);
    await seite.keyboard.press('r');
    await schritt(4);
  });
  await pruefe('Partner wiederbeleben: Er liegt da, drei Sekunden im Kreis holen ihn zurück', async () => {
    await warte(() => window.arena.simulation.einheit(1).gefallen !== null);
    await seite.screenshot({ path: path.join(bilder, 'einfuehrung.png') });
    const p = await seite.evaluate(() => { const e = window.arena.simulation.einheit(1); return [e.x, e.z]; });
    await klick(...p);
    await schritt(5);
  });
  await pruefe('Zeichen geben, danach erklärt ein Fenster das Match', async () => {
    await seite.keyboard.press('g');
    await warte(() => window.arena.einfuehrung.erledigt[0]);
    await seite.waitForTimeout(700);
    await seite.keyboard.press('v');
    await seite.waitForSelector('text=So läuft ein Match', { timeout: 40000 });
    await seite.screenshot({ path: path.join(bilder, 'matcherklaerung.png') });
  });
  await pruefe('von dort geht es direkt ins Match, und das Menü hebt die Einführung nicht mehr hervor', async () => {
    await seite.click('.erklaert >> text=Match starten');
    await warte(() => window.arena.match);
    await seite.evaluate(() => window.arena.beenden());
    return seite.evaluate(() => !document.querySelector('.menue nav .neu') && [...document.querySelectorAll('.menue nav button')].some((k) => k.textContent === 'Einführung') && JSON.parse(Object.values(localStorage).find((x) => x.includes('eingefuehrt'))).eingefuehrt);
  });
  await pruefe('bricht man mittendrin ab, bleibt nichts davon in der Welt zurück', async () => {
    await seite.click('.menue nav >> text=Einführung');
    await warte(() => window.arena.einfuehrung);
    await seite.keyboard.press('Escape');
    await seite.click('text=Zur Auswahl');
    return seite.evaluate(() => !window.arena.einfuehrung && !document.querySelector('.lehrer').offsetParent && !window.arena.simulation);
  });
});

gruppe('Betäubungen', async ({ seite, pruefe, warte, starten, stellen }) => {
  await starten();
  await stellen(0, -1.5, 0);
  await stellen(2, 1.5, 0);
  await stellen(3, 2.5, 2);
  const setzen = (id, art, dauer, von) => seite.evaluate(([i, a, d, v]) => {
    const { stand } = window.arena.simulation;
    stand.einheiten[i].zustaende.push({ art: a, bis: stand.takt + d * 60, staerke: 1, von: v });
  }, [id, art, dauer, von]);
  /** Text und Breite der Balken über den Köpfen. */
  const balken = () => seite.evaluate(() => [...document.querySelectorAll('.balkenkopf:not([hidden]) .kontrolle:not([hidden])')].map((k) => ({
    text: k.textContent, voll: new DOMMatrix(getComputedStyle(k.querySelector('i')).transform).a, ganz: k.classList.contains('ganz'),
  })));
  await pruefe('über Betäubten läuft ein Balken ab und verschwindet mit der Betäubung', async () => {
    await setzen(2, 'betaeubt', 4, 0);
    await warte(() => document.querySelector('.kontrolle:not([hidden])'));
    const [a] = await balken();
    await warte((v) => new DOMMatrix(getComputedStyle(document.querySelector('.kontrolle:not([hidden]) i')).transform).a < v - 0.2, a.voll);
    await warte(() => !document.querySelector('.kontrolle:not([hidden])'));
    return a.text === 'Betäubt' && a.ganz && a.voll > 0.3;
  });
  await pruefe('jeder Zustand hat seinen Namen, bei mehreren zählt der schlimmste', async () => {
    const namen = [];
    for (const art of ['verwurzelt', 'verwirrt', 'heimwaerts', 'betoert', 'geblendet', 'stumm']) {
      await setzen(3, art, 60, 0);
      await seite.waitForFunction(() => document.querySelector('.kontrolle:not([hidden])')?.textContent);
      await seite.waitForTimeout(250);
      namen.push((await balken())[0].text);
      await seite.evaluate(() => { window.arena.simulation.einheit(3).zustaende = []; });
      await warte(() => !document.querySelector('.kontrolle:not([hidden])'));
    }
    await setzen(3, 'geblendet', 60, 0);
    await setzen(3, 'betaeubt', 60, 0);
    await warte(() => document.querySelector('.kontrolle:not([hidden])')?.textContent === 'Betäubt');
    await seite.evaluate(() => { window.arena.simulation.einheit(3).zustaende = []; });
    return namen.join() === 'Festgehalten,Verwirrt,Muss nach Hause,Betört,Geblendet,Im Workshop' && namen.join(', ');
  });
  await pruefe('bist du selbst betäubt, steht es groß da, die Fähigkeiten sind gesperrt und kein Tastendruck kommt durch', async () => {
    await setzen(0, 'betaeubt', 5, 2);
    await warte(() => !document.querySelector('.starre').hidden);
    const vorher = await seite.evaluate(() => {
      const s = document.querySelector('.starre');
      return { text: s.querySelector('b').textContent, zeit: Number(s.querySelector('time').textContent.replace(',', '.')), zu: document.querySelectorAll('.leiste .gesperrt').length };
    });
    for (const k of ['q', 'w', 'e']) await seite.keyboard.press(k);
    await warte((z) => document.querySelector('.starre').hidden || Number(document.querySelector('.starre time').textContent.replace(',', '.')) < z - 1, vorher.zeit);
    const bereit = await seite.evaluate(() => ['q', 'w', 'e'].every((x) => window.arena.simulation.einheit(0).bereitAb[x] === 0));
    await warte(() => document.querySelector('.starre').hidden);
    await warte(() => !document.querySelector('.leiste .gesperrt'));
    return bereit && vorher.text === 'Betäubt' && vorher.zeit > 1 && vorher.zu >= 4;
  });
  await pruefe('die Ansage verdeckt weder die Leiste noch die eigene Figur', async () => {
    await setzen(0, 'verwurzelt', 6, 2);
    await warte(() => !document.querySelector('.starre').hidden);
    await seite.waitForTimeout(400);
    return seite.evaluate(() => {
      const kasten = (x) => document.querySelector(x).getBoundingClientRect();
      const [s, l] = [kasten('.starre'), kasten('.leiste')];
      const kopf = [...document.querySelectorAll('.balkenkopf.ich')][0].getBoundingClientRect();
      return s.bottom <= l.top + 1 && s.top > kopf.bottom + 40 && s.left >= 0;
    });
  });
  await pruefe('der Tooltip nennt den Schaden mit den jetzigen Werten', async () => {
    const lesen = async () => Number((await seite.textContent('.leiste .faehigkeit:not(.passiv) .tipp i')).match(/Schaden (\d+)/)[1]);
    const vorher = await lesen();
    await seite.evaluate(() => { const e = window.arena.simulation.einheit(0); e.werte.angriff += 200; e.werte.macht += 200; });
    await warte((v) => Number(document.querySelector('.leiste .faehigkeit:not(.passiv) .tipp i').textContent.match(/Schaden (\d+)/)[1]) > v, vorher);
    return `${vorher} → ${await lesen()}`;
  });
  await pruefe('sinkt die Auflösung, wird im selben Bild noch gezeichnet, nichts blitzt schwarz', async () => {
    const r = await seite.evaluate(async () => {
      const { arena } = window;
      const { renderer } = arena;
      const folge = [];
      const [groesse, zeichnen, bild] = [renderer.setSize, renderer.render, arena.bild];
      renderer.setSize = function (...a) { folge.push('leer'); return groesse.apply(this, a); };
      renderer.render = function (...a) { folge.push('bild'); return zeichnen.apply(this, a); };
      arena.bild = function (...a) { bild.apply(this, a); folge.push('ende'); };
      Object.assign(arena, { aufloesung: 0.87, aufloesungFaellig: true });
      await new Promise((f) => setTimeout(f, 1500));
      Object.assign(renderer, { setSize: groesse, render: zeichnen });
      delete arena.bild;
      return folge.slice(0, 8);
    });
    // Nach dem Leeren der Zeichenfläche muss noch gezeichnet werden, bevor das Bild auf den Schirm geht
    return r.includes('leer') && !r.join().includes('leer,ende');
  });
});

gruppe('Alle Tasten', async ({ seite, pruefe, warte, bildpunkt, starten, stellen, adresse }) => {
  // Neue Belegung für jede Aktion, auch Umlaute und Tasten ohne Buchstaben
  const NEU = ['j', 'k', 'l', 'ö', 'h', 'u', '7', '8', '9', '0', 'F6', 'F7', 'i', 'o', 'p', 'b', 'n', 't', 'c', 'x'];
  const knoepfe = seite.locator('button.taste');
  // Playwright kennt keine Umlaute, die schickt der Test selbst an die Seite
  const tippe = (k) => (k === 'ö' ? seite.evaluate((key) => {
    for (const art of ['keydown', 'keyup']) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(art, { key, code: 'Semicolon', bubbles: true, cancelable: true }));
  }, k) : seite.keyboard.press(k));
  await pruefe('jede Aktion lässt sich auf eine andere Taste legen', async () => {
    await seite.click('.menue nav >> text=Einstellungen');
    const anzahl = await knoepfe.count();
    for (let i = 0; i < anzahl; i++) {
      await knoepfe.nth(i).click();
      await tippe(NEU[i]);
    }
    const jetzt = await knoepfe.allTextContents();
    return anzahl === NEU.length && jetzt.every((t, i) => t.toLowerCase() === NEU[i].toLowerCase()) && `${anzahl} Tasten`;
  });
  await seite.click('text=Fertig');
  await seite.goto(adresse);
  await warte(() => window.arena, null, 60000);
  await starten();
  await stellen(0, 0, 3);
  await stellen(2, 0, 0);
  await seite.evaluate(() => {
    window.gesendet = [];
    const { befehle, simulation } = window.arena;
    const alt = befehle.push.bind(befehle);
    befehle.push = (...b) => { window.gesendet.push(...b.map((x) => x.taste ?? x.was ?? x.art)); return alt(...b); };
    Object.assign(simulation.einheit(0), { items: ['motorsense', 'megafon', 'regenschirm', 'verbandskasten', 'klebeband', 'klohaeuschen'] });
  });
  const maus = await bildpunkt(0, 0);
  await seite.mouse.move(maus.x, maus.y);
  for (const [i, was] of ['q', 'w', 'e', 'r', 'd', 'f', '1', '2', '3', '4', '5', '6'].entries()) {
    await pruefe(`${was.toUpperCase()} liegt jetzt auf ${NEU[i].toUpperCase()}`, async () => {
      await tippe(NEU[i]);
      await warte((w) => window.gesendet.includes(w), was, 15000);
    });
  }
  await pruefe('Angriffsbewegung, Stopp, Zeichen, Kamera, Ton und Übersicht hören auf die neuen Tasten', async () => {
    // Je nach Sicht gilt der Klick dem Boden oder dem nächsten sichtbaren Gegner. Beides kommt von der neuen Taste
    await stellen(2, 6, -4);
    const boden = await bildpunkt(-3, 4);
    await tippe(NEU[12]);
    await seite.mouse.click(boden.x, boden.y);
    for (const n of [13, 18, 19]) await tippe(NEU[n]);
    await warte(() => ['stopp', 'angriff', 'rueckzug'].every((x) => window.gesendet.includes(x))
      && ['angriffsbewegung', 'angreifen'].some((x) => window.gesendet.includes(x)), null, 15000);
    const vorher = await seite.evaluate(() => { const { kameraFest, ton } = window.arena.einstellungen; return { kameraFest, ton }; });
    await tippe(NEU[15]);
    await tippe(NEU[16]);
    const nachher = await seite.evaluate(() => { const { kameraFest, ton } = window.arena.einstellungen; return { kameraFest, ton }; });
    await seite.keyboard.down(NEU[14]);
    const zentriert = await seite.evaluate(() => window.arena.eingabe.zentrieren);
    await seite.keyboard.up(NEU[14]);
    return vorher.kameraFest !== nachher.kameraFest && vorher.ton !== nachher.ton && zentriert;
  });
  await pruefe('die alten Tasten tun nichts mehr, und die Leiste zeigt die neuen', async () => {
    await seite.evaluate(() => { window.gesendet.length = 0; });
    for (const t of ['q', 'w', 'e', 'r', 'd', 'f', '1', '2', 'a', 's', 'g', 'v']) await seite.keyboard.press(t);
    await seite.waitForTimeout(300);
    const leiste = await seite.evaluate(() => document.querySelector('.leiste').innerText);
    return (await seite.evaluate(() => window.gesendet.length)) === 0 && ['J', 'K', 'L', 'Ö'].every((t) => leiste.includes(t));
  });
  await pruefe('auch die Einführung nennt die neuen Tasten, selbst wenn man sie mittendrin ändert', async () => {
    await seite.evaluate(() => { window.arena.beenden(); window.arena.einfuehren(); for (let i = 0; i < 2; i++) window.arena.einfuehrung.weiter(); });
    await warte(() => /Benutze J/.test(document.querySelector('.lehrer').textContent));
    await seite.keyboard.press('Escape');
    await knoepfe.nth(0).click();
    await seite.keyboard.press('q');
    await seite.click('text=Weiterspielen');
    await warte(() => /Benutze Q/.test(document.querySelector('.lehrer').textContent));
  });
  await pruefe('„Alles auf Standard“ stellt die alte Belegung wieder her', async () => {
    await seite.keyboard.press('Escape');
    await seite.click('text=Alles auf Standard');
    return (await knoepfe.allTextContents()).slice(0, 4).join('') === 'QWER';
  });
});

gruppe('Schwierigkeit, Zeichen und Musik', async ({ seite, pruefe, warte, bildpunkt, starten, stellen, adresse }) => {
  await pruefe('gewählte Schwierigkeit gilt für alle Computerspieler, auch im Match, und bleibt gespeichert', async () => {
    await seite.selectOption('select[aria-label="Schwierigkeit"]', 'schwer');
    await seite.click('text=Nur ein Kampf');
    await warte(() => window.arena.simulation);
    const kampf = await seite.evaluate(() => window.arena.simulation.stand.einheiten.slice(1).every((e) => e.koennen === 'schwer'));
    await seite.evaluate(() => window.arena.beenden());
    await seite.click('text=Match starten');
    await warte(() => window.arena.match);
    const match = await seite.evaluate(() => window.arena.match.stand.spieler.slice(1).every((s) => s.koennen === 'schwer'));
    await seite.goto(adresse);
    await warte(() => window.arena, null, 60000);
    return kampf && match && (await seite.inputValue('select[aria-label="Schwierigkeit"]')) === 'schwer';
  });
  await starten();
  await pruefe('Taste G auf einen Gegner: Zeichen über ihm, der Partner antwortet und greift ihn an', async () => {
    await stellen(0, 0, 4);
    await stellen(2, 1, 0);
    await seite.evaluate(() => {
      const { simulation: s } = window.arena;
      Object.assign(s.einheit(1), { x: -2, z: 5, ruheBis: 0, steuerung: 'computer' });
      window.schlaege = [];
      // Mitschreiben statt hinsehen: Ruft der Partner gleich darauf seine Ultimate aus, ist die Antwort nach einem Augenblick ersetzt
      window.gesagt = [];
      const { ueberkopf } = window.arena;
      const sagen = ueberkopf.spruch.bind(ueberkopf);
      ueberkopf.spruch = (d, text, laut) => { window.gesagt.push([d.id, text]); sagen(d, text, laut); };
      const alt = s.schritt.bind(s);
      s.schritt = (b) => { const x = alt(b); window.schlaege.push(...x.filter((y) => y.art === 'schaden' && y.einheit === 1).map((y) => y.ziel)); return x; };
    });
    const p = await bildpunkt(1, 0);
    await seite.mouse.move(p.x, p.y - 12);
    await seite.waitForTimeout(300);
    await seite.keyboard.press('g');
    await seite.waitForSelector('.ping.angriff');
    await warte(() => window.arena.simulation.einheit(0).ping?.gegner === 2);
    await warte(() => window.gesagt.some(([wer, was]) => wer === 1 && was === 'Bin dabei!'));
    await warte(() => window.schlaege.includes(2), null, 40000);
  });
  await pruefe('Taste V ruft ihn zurück', async () => {
    await stellen(0, -9, 0);
    // Ein Zeichen gilt vier Sekunden. Steckt der Partner gerade in seiner Ultimate, ruft man eben noch einmal
    for (let mal = 1; mal <= 4; mal++) {
      await seite.keyboard.press('v');
      await seite.waitForSelector('.ping.rueckzug');
      await warte(() => { const { ping } = window.arena.simulation.einheit(0); return ping?.was === 'rueckzug' && window.arena.simulation.stand.takt < ping.bis; });
      const da = await warte(() => {
        const [a, b] = [0, 1].map((i) => window.arena.simulation.einheit(i));
        return Math.hypot(a.x - b.x, a.z - b.z) < 4.5 ? 'ja' : window.arena.simulation.stand.takt >= a.ping.bis && 'nein';
      }, null, 40000);
      if ((await da.jsonValue()) === 'ja') return `beim ${mal}. Ruf`;
    }
    return false;
  });
  await pruefe('Zeichen von Gegnern sieht man nicht', async () => {
    await seite.waitForTimeout(6000);
    const n = await seite.evaluate(() => {
      window.arena.befehle.push({ art: 'ping', einheit: 2, was: 'angriff', ziel: { x: 0, z: 0 } });
      return document.querySelectorAll('.ping').length;
    });
    await warte(() => window.arena.simulation.einheit(2).ping);
    await seite.waitForTimeout(300);
    return (await seite.evaluate(() => document.querySelectorAll('.ping').length)) <= n;
  });
  await pruefe('Musik läuft im Kampf und im Menü mit verschiedenen Stücken und hat einen eigenen Regler', async () => {
    const musik = () => seite.evaluate(() => ({ jetzt: window.arena.ton.musik.jetzt, noten: window.arena.ton.musik.gespielt }));
    await warte(() => window.arena.ton.musik.gespielt > 20, null, 30000);
    const kampf = await musik();
    await seite.keyboard.press('Escape');
    const regler = seite.locator('label:has-text("Musik") input');
    await regler.fill('0');
    await seite.click('text=Zur Auswahl');
    await warte(() => window.arena.ton.musik.jetzt === 'menue');
    await seite.waitForTimeout(500);
    const still = await musik();
    await seite.waitForTimeout(1500);
    const immerNoch = await musik();
    await seite.click('.menue nav >> text=Einstellungen');
    await regler.fill('0.4');
    await warte((n) => window.arena.ton.musik.gespielt > n + 5, immerNoch.noten, 30000);
    return kampf.jetzt === 'kampf' && still.noten === immerNoch.noten;
  });
});

gruppe('Mit Freunden', async ({ seite: host, pruefe, adresse: ohne }) => {
  // Zwei Fenster desselben Browsers: links der Host, rechts sein Mitspieler. Die Raumliste läuft dabei ohne Internet
  const adresse = `${ohne}&raeume=fenster`;
  const gast = await host.context().newPage();
  const pannen = [];
  gast.on('pageerror', (e) => pannen.push(e.message));
  gast.on('console', (m) => { if (m.type() === 'error') pannen.push(m.text()); });
  await gast.goto(adresse);
  await host.goto(adresse);
  const beide = [host, gast];
  const warteIn = (s, f, arg, ms = 30000) => s.waitForFunction(f, arg, { timeout: ms, polling: 50 });
  for (const s of beide) {
    await warteIn(s, () => window.arena, null, 60000);
    await s.evaluate(() => window.arena.renderer.setPixelRatio(0.3));
  }
  const takt = (s) => s.evaluate(() => window.arena.match.stand.takt);
  const leute = (s) => s.evaluate(() => [...document.querySelectorAll('.raum .raumteams .sitz')].map((p) => (p.matches('.frei') ? '' : p.querySelector('strong').textContent)).join());
  /** Klickt im Menü des laufenden Matchs. Beginnt gerade die nächste Phase, schließt sich das Menü, dann noch einmal Esc. */
  const imMenue = async (s, knopf) => {
    for (let i = 0; ; i++) {
      if (!(await s.isVisible(knopf))) await s.keyboard.press('Escape');
      try {
        return await s.click(knopf, { timeout: 5000 });
      } catch (e) {
        if (i === 3) throw e;
      }
    }
  };
  const eintrag = (s) => s.evaluate(() => document.querySelector('.raum .raeume')?.textContent ?? '');
  /** Augment nehmen und bereit melden. */
  const bereit = async (s) => {
    await warteIn(s, () => {
      const ich = window.arena.match.spieler(window.arena.ich);
      if (ich.angebot) document.querySelector('.augmentkarte')?.click();
      return !ich.angebot;
    });
    // Nicht nur nach dem Wort suchen, es steht auch in Texten von Items und Augments
    await s.click('.vorbereitung button:text-is("Bereit")');
  };

  await pruefe('ohne Namen geht nichts, danach merkt ihn sich das Spiel', async () => {
    await gast.click('text=Mit Freunden spielen');
    await gast.waitForSelector('text=Gerade ist kein Raum offen');
    await gast.click('text=Raum erstellen');
    const steht = () => gast.isVisible('text=Gib zuerst deinen Namen ein.');
    // Die Bitte muss auch stehen bleiben, wenn genau jetzt eine neue Raumliste eintrifft
    const gefragt = (await steht()) && (await gast.evaluate(() => window.arena.freunde.anzeige.raeumeZeigen([], null)), await steht());
    await gast.fill('#spielername', 'Zweiter');
    if (await steht()) return false;
    await gast.keyboard.press('Escape');
    await gast.click('text=Mit Freunden spielen');
    return gefragt && (await gast.inputValue('#spielername')) === 'Zweiter';
  });
  await pruefe('ein neuer Raum erscheint ohne Neuladen in der offenen Liste', async () => {
    await host.click('text=Mit Freunden spielen');
    await host.fill('#spielername', 'Erster');
    await host.click('text=Raum erstellen');
    await host.waitForSelector('text=Warte, bis jemand dazukommt');
    await gast.waitForSelector('.raeume >> text=Raum von Erster');
    await gast.screenshot({ path: path.join(bilder, 'freunde-liste.png') });
    return (await eintrag(gast)).includes('1 von 8 Plätzen belegt, wartet') && (await host.locator('.raum >> text=Match starten').isDisabled());
  });
  await pruefe('Esc schließt den eigenen Raum nicht aus Versehen', async () => {
    await host.keyboard.press('Escape');
    await host.waitForTimeout(200);
    return host.isVisible('.raum .raumteams');
  });
  await pruefe('nach dem Beitreten sehen sich beide', async () => {
    await gast.click('.raeume >> text=Beitreten');
    for (const s of beide) await warteIn(s, () => document.querySelectorAll('.raum .raumteams .sitz:not(.frei)').length === 2);
    return (await leute(host)) === 'Erster,Zweiter,,,,,,' && (await leute(gast)) === 'Erster,Zweiter,,,,,,';
  });
  await pruefe('Team und Champion lassen sich aussuchen, Vergebenes ist gesperrt', async () => {
    await gast.click('.raum .raumteams fieldset >> nth=1 >> .frei >> nth=0');
    await warteIn(host, () => document.querySelectorAll('.raum fieldset')[1].textContent.includes('Zweiter'));
    await gast.click('.raum .figurenwahl >> text=Robin');
    await warteIn(host, () => document.querySelectorAll('.raum fieldset')[1].textContent.includes('Robin'));
    await host.screenshot({ path: path.join(bilder, 'freunde-raum.png') });
    return host.locator('.raum .figurenwahl button:has-text("Robin")').isDisabled();
  });
  await pruefe('der Raum passt in ein kleines Fenster', async () => host.evaluate(() => {
    const f = document.querySelector('.fenster.raum').getBoundingClientRect();
    if (f.width > innerWidth || document.querySelector('.schleier').scrollWidth > innerWidth) throw new Error(`${f.width} breit`);
    return `${Math.round(f.width)} × ${Math.round(f.height)} in ${innerWidth} × ${innerHeight}`;
  }));
  await pruefe('beide starten im selben Match auf ihren Plätzen', async () => {
    await host.click('.raum >> text=Match starten');
    for (const s of beide) await warteIn(s, () => window.arena.match);
    const [x, y] = await Promise.all(beide.map((s) => s.evaluate(() => ({ ich: window.arena.ich, wer: window.arena.match.stand.spieler.map((q) => q.champion + q.steuerung).join(), fenster: document.querySelector('.schleier').classList.contains('offen'), mensch: window.arena.oberflaeche.match.menschen.get(2) }))));
    return x.ich === 0 && y.ich === 2 && x.wer === y.wer && y.wer.includes('robinmensch') && !x.fenster && !y.fenster && x.mensch === 'Zweiter';
  });
  await pruefe('jeder kauft für sich, der andere bekommt es mit', async () => {
    for (const s of beide) await bereit(s);
    for (const s of beide) await warteIn(s, () => window.arena.match.stand.spieler.every((x) => x.bereit || x.steuerung === 'computer'));
    const [a, b] = await Promise.all(beide.map((s) => s.evaluate(() => JSON.stringify(window.arena.match.stand.spieler.map((x) => x.augments)))));
    return a === b;
  });
  await pruefe('im Kampf steuert jeder seine Figur, der andere sieht sie laufen', async () => {
    for (const s of beide) await warteIn(s, () => window.arena.simulation?.stand.kampf.phase === 'laeuft', null, 60000);
    for (const [s, id] of [[host, 0], [gast, 2]]) {
      await s.evaluate((i) => window.arena.befehle.push({ art: 'bewegen', einheit: i, ziel: { x: 0, z: 0 } }, { art: 'bewegen', einheit: i ? 0 : 2, ziel: { x: 0, z: 0 } }), id);
      const andere = s === host ? gast : host;
      // In der ersten Runde müssen die beiden nicht gegeneinander spielen, dann läuft die Figur im anderen Kampf
      await warteIn(andere, (i) => window.arena.match.kaempfe.some((k) => k.einheit(i)?.auftrag === 'bewegen'), id);
    }
    await gast.screenshot({ path: path.join(bilder, 'freunde-kampf.png') });
    return gast.evaluate(() => window.arena.blick.id === 2 && !window.arena.blick.zuschauen);
  });
  await pruefe('ein offenes Menü hält das Match nicht an', async () => {
    await host.keyboard.press('Escape');
    await host.waitForSelector('text=Match für alle beenden');
    const vorher = await takt(gast);
    await warteIn(gast, (t) => window.arena.match.stand.takt > t + 60, vorher);
    await host.keyboard.press('Escape');
    return !(await host.evaluate(() => window.arena.pausiert));
  });
  await pruefe('zeichnet der Host nicht, läuft es trotzdem weiter, und er steigt an der richtigen Stelle wieder ein', async () => {
    await host.evaluate(() => window.arena.renderer.setAnimationLoop(null));
    const vorher = await takt(gast);
    await warteIn(gast, (t) => window.arena.match.stand.takt > t + 300, vorher);
    await host.evaluate(() => window.arena.laufen());
    await warteIn(host, () => !window.arena.partie.gesprungen && Math.abs(window.arena.match.stand.takt - window.arena.freunde.gastgeber.match.stand.takt) < 30);
    return host.evaluate(() => { const { simulation: s, match: m, darsteller: d } = window.arena; return !s || (m.kaempfe.includes(s) && s.stand.einheiten.every((e) => d.has(e.id))); });
  });
  await pruefe('reißt die Verbindung, geht es nach kurzer Zeit von selbst auf demselben Platz weiter', async () => {
    // Der Mitspieler verschwindet wortlos, wie bei gezogenem Stecker
    await gast.evaluate(() => window.arena.freunde.gast.leitung.verbindung.close());
    await gast.waitForSelector('text=Verbindung verloren', { timeout: 20000 });
    await gast.screenshot({ path: path.join(bilder, 'freunde-abbruch.png') });
    await warteIn(gast, () => window.arena.partie?.bereit !== undefined && !document.querySelector('.schleier').classList.contains('offen'));
    const vorher = await takt(gast);
    await warteIn(gast, (t) => window.arena.match.stand.takt > t + 60, vorher);
    await warteIn(host, () => window.arena.match.spieler(2).steuerung === 'mensch');
    return gast.evaluate(() => window.arena.ich === 2);
  });
  await pruefe('auch nach dem Schließen des Fensters findet man aus dem Menü zurück', async () => {
    await gast.goto(adresse);
    await warteIn(host, () => window.arena.match.spieler(2).steuerung === 'computer');
    await warteIn(gast, () => window.arena, null, 60000);
    await gast.evaluate(() => window.arena.renderer.setPixelRatio(0.3));
    await gast.click('text=Mit Freunden spielen');
    await gast.waitForSelector('.raeume >> text=Match läuft schon');
    await gast.click('.raeume >> text=Zurück ins Match');
    await warteIn(gast, () => window.arena.match && window.arena.partie);
    await warteIn(host, () => window.arena.match.spieler(2).steuerung === 'mensch');
    return gast.evaluate(() => window.arena.ich === 2 && window.arena.match.spieler(2).champion === 'robin');
  });
  await pruefe('geht der Mitspieler, übernimmt der Computer', async () => {
    await imMenue(gast, 'text=Match verlassen');
    await gast.waitForSelector('.menue.offen');
    await warteIn(host, () => window.arena.match.spieler(2).steuerung === 'computer');
    return gast.evaluate(() => window.arena.ich === 0 && !window.arena.match);
  });
  await pruefe('danach spielt man allein wie vorher', async () => {
    await gast.click('.menue .haupt >> text=Match starten');
    await warteIn(gast, () => window.arena.match && !window.arena.partie);
    await gast.keyboard.press('Escape');
    await warteIn(gast, () => window.arena.pausiert);
    const vorher = await takt(gast);
    await gast.waitForTimeout(400);
    const gleich = (await takt(gast)) === vorher;
    await gast.click('text=Zur Auswahl');
    return gleich;
  });
  await pruefe('nach dem Endstand geht es zurück in den Raum und gleich ins nächste Match', async () => {
    await imMenue(host, 'text=Match für alle beenden');
    await gast.click('text=Mit Freunden spielen');
    await gast.waitForSelector('text=Gerade ist kein Raum offen');
    await host.click('text=Mit Freunden spielen');
    await host.click('text=Raum erstellen');
    await gast.click('.raeume >> text=Beitreten');
    await warteIn(host, () => document.querySelectorAll('.raum .raumteams .sitz:not(.frei)').length === 2);
    await host.click('.raum >> text=Match starten');
    for (const s of beide) await warteIn(s, () => window.arena.match);
    // Das Ende herbeiführen: Das eigene Team ist ausgeschieden, und beide wollen den Endstand sehen
    await host.evaluate(() => Object.assign(window.arena.freunde.gastgeber.match.stand.teams[0], { leben: 0, platzierung: 4, ausIn: 1 }));
    for (const s of beide) await s.evaluate(() => window.arena.partie.zumEndstand());
    for (const s of beide) await s.click('.endstand >> text=Zurück in den Raum', { timeout: 60000 });
    for (const s of beide) await warteIn(s, () => document.querySelectorAll('.raum .raumteams .sitz:not(.frei)').length === 2 && !window.arena.match);
    await host.click('.raum >> text=Match starten');
    for (const s of beide) await warteIn(s, () => window.arena.match?.stand.runde === 1 && window.arena.match.stand.phase === 'vorbereitung');
    return gast.evaluate(() => window.arena.ich === 1);
  });
  await pruefe('schließt der Host sein Fenster, bekommen es die anderen gesagt, und der Raum ist weg', async () => {
    await host.goto('about:blank');
    await gast.waitForSelector('text=Der Raum ist zu');
    await gast.screenshot({ path: path.join(bilder, 'freunde-ende.png') });
    await gast.click('text=Verstanden');
    const menue = await gast.evaluate(() => document.querySelector('.menue').classList.contains('offen') && !document.querySelector('.schleier').classList.contains('offen'));
    await gast.click('text=Mit Freunden spielen');
    await gast.waitForSelector('text=Gerade ist kein Raum offen');
    return menue;
  });
  await pruefe('im zweiten Fenster gab es keine Fehler', async () => {
    if (pannen.length) throw new Error(pannen.join(' | ').slice(0, 400));
  });
});

gruppe('Vollbild und Maus', async ({ seite, pruefe, warte, figur, versetzen, bildpunkt, klick, starten, stellen }) => {
  const zustand = () => seite.evaluate(() => {
    const { vollbild, eingabe } = window.arena;
    return { an: vollbild.an, dom: !!document.fullscreenElement, gefangen: eingabe.gefangen, fang: !!document.pointerLockElement };
  });
  const gefangen = (an = true) => warte((a) => window.arena.eingabe.gefangen === a && !!document.pointerLockElement === a, an);
  const vollbild = (an) => warte((a) => window.arena.vollbild.an === a && !!document.fullscreenElement === a, an);
  const beschriftet = (wo, an) => warte(([w, a]) => {
    const k = document.querySelector(`${w} .vollbildknopf`);
    return !!k && k.textContent.trim() === (a ? 'Vollbild beenden' : 'Vollbild') && k.getAttribute('aria-pressed') === String(a);
  }, [wo, an]);
  const zeiger = () => seite.evaluate(() => window.arena.eingabe.zeiger && { ...window.arena.eingabe.zeiger });
  const bildZuSehen = () => seite.evaluate(() => [...document.querySelectorAll('.zeigerbild')].some((b) => b.checkVisibility({ opacityProperty: true, visibilityProperty: true })));
  /**
   * Schiebt den gezeichneten Zeiger an eine Stelle. Bei gefangener Maus zählt nur der Unterschied zur letzten Playwright-Position,
   * deshalb erst an einen festen Punkt, dann um den fehlenden Rest in Schritten weiter.
   */
  let maus = { x: 500, y: 300 };
  /** Bewegt die Maus um so viele Bildpunkte, egal wo sie gerade steht. */
  const schieben = async (dx, dy, steps = 4) => {
    maus = { x: maus.x + dx, y: maus.y + dy };
    await seite.mouse.move(maus.x, maus.y, { steps });
  };
  const hin = async (x, y) => {
    maus = { x: 500, y: 300 };
    await seite.mouse.move(500, 300);
    // So weite Sprünge hält das Spiel kurz zurück, bis klar ist, dass sie echt sind
    await warte(() => !window.arena.eingabe.fang.filter.offen);
    const z = await zeiger() ?? { x: 500, y: 300 };
    await schieben(x - z.x, y - z.y, 6);
    await warte(([a, b]) => { const p = window.arena.eingabe.zeiger; return !!p && Math.hypot(p.x - a, p.y - b) < 2; }, [x, y]);
  };
  /** Klick dort, wo der gezeichnete Zeiger steht. `mouse.click` würde die Maus vorher bewegen. */
  const druecken = async (button = 'left') => {
    await seite.mouse.down({ button });
    await seite.mouse.up({ button });
  };
  const mitte = (auswahl) => seite.evaluate((a) => { const r = document.querySelector(a).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, auswahl);
  const bilderAbwarten = (n = 3) => seite.evaluate((anzahl) => new Promise((fertig) => {
    const naechstes = () => (anzahl-- > 0 ? requestAnimationFrame(naechstes) : fertig());
    naechstes();
  }), n);
  const fortsetzen = async () => {
    await seite.click('.fenster >> text=Weiterspielen');
    await warte(() => !window.arena.pausiert);
  };

  await pruefe('der Browser kann Vollbild', () => seite.evaluate(() => window.arena.vollbild.moeglich));
  await pruefe('Knopf im Hauptmenü schaltet Vollbild an und wieder aus', async () => {
    await beschriftet('.menue nav', false);
    await seite.click('.menue nav .vollbildknopf');
    await vollbild(true);
    await beschriftet('.menue nav', true);
    await seite.screenshot({ path: path.join(bilder, 'vollbild-menue.png') });
    await seite.click('.menue nav .vollbildknopf');
    await vollbild(false);
    await beschriftet('.menue nav', false);
  });
  await pruefe('auch in den Einstellungen, und der Schalter zum Festhalten ist an', async () => {
    await seite.click('.menue nav >> text=Einstellungen');
    await beschriftet('.fenster', false);
    const haken = await seite.isChecked('.fenster label.zeile:has-text("Maus im Vollbild festhalten") input');
    await seite.click('.fenster .vollbildknopf');
    await vollbild(true);
    await beschriftet('.fenster', true);
    await seite.click('.fenster .vollbildknopf');
    await vollbild(false);
    await seite.click('.fenster >> text=Fertig');
    return haken && !(await zustand()).gefangen;
  });

  await seite.click('.menue nav .vollbildknopf');
  await vollbild(true);
  await pruefe('im Menü bleibt die Maus trotz Vollbild frei', async () => {
    await bilderAbwarten();
    return !(await zustand()).gefangen && !(await bildZuSehen());
  });
  await starten();
  await versetzen(0, 0);
  await pruefe('im Kampf wird die Maus gefangen, der gezeichnete Zeiger ist zu sehen', async () => {
    await gefangen();
    await hin(500, 300);
    return (await bildZuSehen()) && seite.evaluate(() => getComputedStyle(document.querySelector('.zeigerbild')).pointerEvents === 'none');
  });
  await pruefe('große Bewegungen: der Zeiger bleibt im Bild und liegt an jedem Rand an', async () => {
    for (const [dx, dy, x, y] of [[-3000, 0, 0, null], [3000, 0, 999, null], [0, -3000, null, 0], [0, 3000, null, 599], [-3000, -3000, 0, 0], [3000, 3000, 999, 599]]) {
      await hin(500, 300);
      await schieben(dx, dy);
      await warte(([a, b]) => { const p = window.arena.eingabe.zeiger; return !!p && (a === null || p.x === a) && (b === null || p.y === b); }, [x, y]);
      await bilderAbwarten();
      const z = await zeiger();
      const r = await seite.evaluate(() => { const q = document.querySelector('.zeigerbild').getBoundingClientRect(); return { x: q.x, y: q.y }; });
      if (Math.abs(r.x - z.x) > 36 || Math.abs(r.y - z.y) > 36) throw new Error(`Bild bei ${Math.round(r.x)}/${Math.round(r.y)}, Zeiger bei ${z.x}/${z.y}`);
    }
  });
  await pruefe('freie Kamera: scrollt an allen vier Rändern und in allen Ecken in die richtige Richtung', async () => {
    await seite.evaluate(() => (window.arena.einstellungen.kameraFest = false));
    try {
      for (const [sx, sz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        await hin(500, 300);
        await seite.evaluate(() => window.arena.kamera.mitte.set(0, 0, 0));
        await schieben(sx * 2000, sz * 2000);
        await warte(([a, b]) => {
          const m = window.arena.kamera.mitte;
          return (a ? m.x * a > 1 : Math.abs(m.x) < 0.05) && (b ? m.z * b > 1 : Math.abs(m.z) < 0.05);
        }, [sx, sz]).catch(async () => {
          throw new Error(`Richtung ${sx}/${sz}: Kamera bei ${await seite.evaluate(() => JSON.stringify(window.arena.kamera.mitte))}`);
        });
      }
      await hin(500, 300);
    } finally {
      await seite.evaluate(() => (window.arena.einstellungen.kameraFest = true));
    }
  });
  await pruefe('Rechtsklick landet am gezeichneten Zeiger', async () => {
    await versetzen(0, 0);
    const p = await bildpunkt(4, 2);
    await hin(p.x, p.y);
    const soll = await seite.evaluate(() => window.arena.kamera.bodenpunkt(window.arena.eingabe.maus.x, window.arena.eingabe.maus.y));
    await druecken('right');
    await warte(() => window.arena.simulation.einheit(0).weg.length > 0);
    const ziel = (await figur()).weg.at(-1);
    const ab = Math.hypot(ziel.x - soll.x, ziel.z - soll.z);
    if (ab > 0.6 || Math.hypot(soll.x - 4, soll.z - 2) > 0.3) throw new Error(`Ziel ${ziel.x.toFixed(1)}/${ziel.z.toFixed(1)}, Zeiger ${soll.x.toFixed(1)}/${soll.z.toFixed(1)}`);
  });
  await pruefe('Überfahren zeigt die Erklärung einer Fähigkeit und den Hinweistext eines Grundwerts', async () => {
    await versetzen(0, 0);
    const f = await mitte('.leiste .reihe .faehigkeit:not(.passiv)');
    await hin(f.x, f.y);
    await warte(() => document.querySelector('.leiste .reihe .faehigkeit:not(.passiv) .tipp').checkVisibility({ opacityProperty: true, visibilityProperty: true }));
    const g = await mitte('.grundwerte [title]');
    await hin(g.x, g.y);
    await warte(() => {
      const t = document.querySelector('.zeigertipp');
      return !!t && t.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && t.textContent.includes(':');
    });
    await hin(500, 250);
    await warte(() => !document.querySelector('.faehigkeit.zeigt') && !document.querySelector('.zeigertipp')?.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  });
  await pruefe('die Zeigerform wechselt bei A und über einem Gegner', async () => {
    // Alles, was das Bild ausmacht, aber nicht seine Lage
    const form = async () => {
      await bilderAbwarten();
      return seite.evaluate(() => {
        const b = document.querySelector('.zeigerbild');
        return [b, ...b.querySelectorAll('*')].map((n) => `${n.getAttribute('src')} ${getComputedStyle(n).backgroundImage} ${getComputedStyle(n).content}`).join() + b.innerHTML;
      });
    };
    await versetzen(0, 0);
    const leer = await bildpunkt(-4, 2);
    await hin(leer.x, leer.y);
    const normal = await form();
    await seite.keyboard.press('a');
    await warte(() => document.querySelector('#bild').classList.contains('zielt'));
    const zielt = await form();
    await seite.keyboard.press('Escape');
    await warte(() => !document.querySelector('#bild').classList.contains('zielt') && !window.arena.pausiert);
    await stellen(2, 3, 0);
    const g = await bildpunkt(3, 0);
    await hin(g.x, g.y - 15);
    await warte(() => document.querySelector('#bild').classList.contains('gegner'));
    const gegner = await form();
    await stellen(2, 11, -10);
    await hin(leer.x, leer.y);
    await warte(() => !document.querySelector('#bild').classList.contains('gegner'));
    return normal !== zielt && normal !== gegner && zielt !== gegner && (await form()) === normal;
  });
  await pruefe('Klick auf den Menüknopf an der gezeichneten Stelle öffnet die Pause genau einmal und gibt die Maus frei', async () => {
    await seite.evaluate(() => {
      window.geoeffnet = 0;
      window.waechter = new MutationObserver((m) => (window.geoeffnet += m.flatMap((x) => [...x.addedNodes]).filter((n) => n.classList?.contains('fenster')).length));
      for (const s of document.querySelectorAll('.schleier')) window.waechter.observe(s, { childList: true });
    });
    const k = await mitte('.menueknopf');
    await hin(k.x, k.y);
    await druecken();
    await warte(() => window.arena.pausiert);
    await gefangen(false);
    await seite.waitForTimeout(500);
    const n = await seite.evaluate(() => { window.waechter.disconnect(); return window.geoeffnet; });
    if (n !== 1) throw new Error(`${n}-mal geöffnet`);
    return !(await bildZuSehen());
  });
  await pruefe('Vollbildknopf in der Pause schaltet aus und an, Weiterspielen fängt wieder', async () => {
    await beschriftet('.fenster', true);
    await seite.click('.fenster .vollbildknopf');
    await vollbild(false);
    await beschriftet('.fenster', false);
    await seite.click('.fenster .vollbildknopf');
    await vollbild(true);
    await beschriftet('.fenster', true);
    await fortsetzen();
    await gefangen();
  });
  await pruefe('Fensterwechsel: Maus frei, keine Taste hängt, danach fängt ein Klick wieder', async () => {
    await seite.evaluate(() => (window.arena.einstellungen.kameraFest = false));
    try {
      await hin(500, 300);
      await seite.keyboard.down('Space');
      await seite.keyboard.down('ArrowRight');
      await seite.mouse.down({ button: 'right' });
      // Headless verliert nie wirklich den Fokus, deshalb nachgestellt
      await seite.evaluate(() => {
        document.hasFocus = () => false;
        window.dispatchEvent(new Event('blur'));
        document.exitPointerLock();
      });
      await warte(() => !document.pointerLockElement && !window.arena.eingabe.gefangen);
      await bilderAbwarten();
      const haengt = await seite.evaluate(() => { const e = window.arena.eingabe; return e.zentrieren || e.rechtsSeit >= 0 || e.pfeile.size > 0; });
      await seite.mouse.up({ button: 'right' });
      await seite.keyboard.up('ArrowRight');
      await seite.keyboard.up('Space');
      await seite.evaluate(() => {
        delete document.hasFocus;
        window.dispatchEvent(new Event('focus'));
      });
      if (haengt) throw new Error('eine Taste hängt');
      if (await seite.evaluate(() => window.arena.pausiert)) throw new Error('der Fensterwechsel hat das Menü geöffnet');
      await seite.mouse.move(500, 250);
      await druecken();
      await gefangen();
    } finally {
      await seite.evaluate(() => (window.arena.einstellungen.kameraFest = true));
    }
  });
  await pruefe('gibt der Browser die Maus von sich aus frei (Esc ohne Tastensperre), geht das Menü auf', async () => {
    await gefangen();
    await seite.evaluate(() => document.exitPointerLock());
    await warte(() => window.arena.pausiert && !!document.querySelector('.schleier.offen .fenster'));
    await fortsetzen();
    await gefangen();
  });
  await pruefe('Vollbild mitten im Kampf verlassen: Maus frei, normal weiterspielbar', async () => {
    await seite.evaluate(() => document.exitFullscreen());
    await vollbild(false);
    await gefangen(false);
    // Beendet der Browser das Vollbild und nicht unser Knopf, geht kurz darauf das Menü auf
    await warte(() => window.arena.pausiert);
    await fortsetzen();
    await versetzen(0, 0);
    await seite.mouse.move(640, 280);
    await warte(() => window.arena.eingabe.zeiger?.x === 640 && window.arena.eingabe.zeiger.y === 280);
    await klick(4, 2);
    await warte(() => window.arena.simulation.einheit(0).weg.length > 0);
    return !(await bildZuSehen()) && !(await zustand()).gefangen;
  });
  await pruefe('Einstellung aus: Vollbild ohne Fang', async () => {
    await seite.keyboard.press('Escape');
    await seite.click('.fenster label.zeile:has-text("Maus im Vollbild festhalten") input');
    await seite.click('.fenster .vollbildknopf');
    await vollbild(true);
    await fortsetzen();
    await bilderAbwarten(5);
    await seite.mouse.click(500, 250);
    await bilderAbwarten(5);
    const z = await zustand();
    const aus = !z.gefangen && !z.fang && !(await bildZuSehen());
    await seite.keyboard.press('Escape');
    await seite.click('.fenster label.zeile:has-text("Maus im Vollbild festhalten") input');
    await fortsetzen();
    await gefangen();
    return aus;
  });
  await pruefe('Match: im Shop ist die Maus frei, im Kampf fängt sie sich von selbst wieder', async () => {
    await seite.evaluate(() => window.arena.beenden());
    await gefangen(false);
    await seite.click('text=Match starten');
    await warte(() => window.arena.match?.stand.phase === 'vorbereitung');
    await seite.evaluate(() => (window.arena.match.stand.bis += 3600 * 60));
    await bilderAbwarten(5);
    if ((await zustand()).gefangen || (await bildZuSehen())) throw new Error('im Shop gefangen');
    await warte(() => document.querySelector('.augmentkarte') || !window.arena.match.spieler(0).angebot);
    if (await seite.$('.augmentkarte')) await seite.click('.augmentkarte >> nth=0');
    await warte(() => !window.arena.match.spieler(0).angebot);
    await seite.click('.vorbereitung .unten .haupt');
    await warte(() => window.arena.match.stand.phase === 'kampf' && window.arena.simulation, null, 30000);
    await gefangen();
    await seite.keyboard.press('Escape');
    await warte(() => window.arena.pausiert);
    await gefangen(false);
    await seite.keyboard.press('Escape');
    await warte(() => !window.arena.pausiert);
    await gefangen();
    await seite.evaluate(() => window.arena.beenden());
    await gefangen(false);
  });
});

gruppe('Angriffsklick', async ({ seite, pruefe, warte, figur, bildpunkt, klick, starten, stellen, adresse }) => {
  /** Zwei Gegner rechts von der eigenen Figur, der erste dichter an ihr, der zweite dichter an der Maus. */
  const aufstellen = async () => {
    await stellen(0, 0, 0);
    await stellen(2, 2.2, 0);
    await stellen(3, 4.4, 0);
  };
  const greiftAn = (id) => warte((i) => window.arena.simulation.einheit(0).angriffsziel === i, id);
  const einstellen = async (text) => {
    await seite.keyboard.press('Escape');
    // „Sofort“ steht auch bei den Fähigkeiten
    await seite.click(`.fenster fieldset:has(input[name^="angriff"]) label:has-text("${text}")`);
    await seite.screenshot({ path: path.join(bilder, 'angriffsklick.png') });
    await seite.click('.fenster >> text=Weiterspielen');
    await warte(() => !window.arena.pausiert);
  };
  await starten();
  await pruefe('A und Linksklick neben die Gegner: Es trifft den nächsten an der Maus', async () => {
    await aufstellen();
    await seite.keyboard.press('a');
    await klick(5.7, 1.2, 'left');
    await greiftAn(3);
    return (await figur()).auftrag === 'angreifen';
  });
  await pruefe('umgestellt trifft es wieder den nächsten an der Figur', async () => {
    await einstellen('Nächster an dir');
    await aufstellen();
    await seite.keyboard.press('a');
    await klick(5.7, 1.2, 'left');
    await greiftAn(2);
    await einstellen('Nächster an der Maus');
  });
  await pruefe('mit „Sofort“ reicht die Taste, ohne Klick', async () => {
    await einstellen('Sofort');
    await aufstellen();
    const p = await bildpunkt(5.7, 1.2);
    await seite.mouse.move(p.x, p.y);
    await seite.waitForTimeout(100);
    await seite.keyboard.press('a');
    await greiftAn(3);
    return !(await seite.evaluate(() => window.arena.eingabe.angriffBereit));
  });
  await pruefe('ohne Gegner in der Nähe läuft die Figur einfach zur Maus', async () => {
    await stellen(0, 0, 0);
    await stellen(2, 11, -10);
    await stellen(3, 12.5, -10);
    const p = await bildpunkt(-4, 2);
    await seite.mouse.move(p.x, p.y);
    await seite.waitForTimeout(100);
    await seite.keyboard.press('a');
    await warte(() => window.arena.simulation.einheit(0).auftrag === 'angriffsbewegung');
  });
  await pruefe('die Wahl bleibt nach dem Neuladen, und die Taste lässt sich ändern', async () => {
    await seite.goto(adresse);
    await warte(() => window.arena, null, 60000);
    const { angriffsziel, angriffAusloesen } = await seite.evaluate(() => window.arena.einstellungen);
    await seite.click('.menue nav >> text=Einstellungen');
    await seite.click('button[aria-label="Angriffsklick: Taste ändern"]');
    await seite.keyboard.press('x');
    await seite.click('.fenster >> text=Fertig');
    await starten();
    await aufstellen();
    const p = await bildpunkt(5.7, 1.2);
    await seite.mouse.move(p.x, p.y);
    await seite.waitForTimeout(100);
    await seite.keyboard.press('x');
    await greiftAn(3);
    return angriffsziel === 'maus' && angriffAusloesen === 'sofort';
  });
});

gruppe('D und F tauschen', async ({ seite, pruefe, warte, bildpunkt, starten, stellen, adresse }) => {
  /** Die beiden Zauber in der Leiste von links nach rechts. */
  const leiste = () => seite.evaluate(() => [...document.querySelectorAll('.leiste .zauberpaar .faehigkeit')].map((k) => ({
    taste: k.querySelector('kbd').textContent, name: k.querySelector('.tipp strong')?.textContent, bild: k.querySelector('.symbol').outerHTML,
    wartet: k.classList.contains('wartet'), zeit: k.querySelector(':scope > b').textContent,
  })));
  const belegung = () => seite.evaluate(() => ({ ...window.arena.einstellungen.tasten }));
  const kurz = (l) => l.map((k) => `${k.taste} ${k.name}`).join(', ');
  const steht = async (soll) => {
    await warte((s) => [...document.querySelectorAll('.leiste .zauberpaar .faehigkeit')].map((k) => `${k.querySelector('kbd').textContent} ${k.querySelector('.tipp strong')?.textContent}`).join(', ') === s, soll)
      .catch(async () => { throw new Error(`Leiste zeigt ${kurz(await leiste())} statt ${soll}`); });
  };
  /** Die Zeile der Tastenhilfe zu den Zaubern, Tasten und Namen in ihrer Reihenfolge. */
  const hilfe = () => seite.evaluate(() => {
    const z = [...document.querySelectorAll('.hilfe > div')].find((d) => d.querySelector('dd').textContent.includes('Husch'));
    return `${z.querySelector('dt').textContent}: ${z.querySelector('dd').textContent}`;
  });
  const hilfeStimmt = (text, d, f) => text === `${d} ${f}: Husch und Fersengeld` || text === `${f} ${d}: Fersengeld und Husch`;
  const tauschen = () => seite.click('.fenster .zaubertausch');
  const pause = async () => {
    await seite.keyboard.press('Escape');
    await warte(() => window.arena.pausiert);
  };
  const weiter = async () => {
    await seite.click('.fenster >> text=Weiterspielen');
    await warte(() => !window.arena.pausiert);
  };
  const mitschreiben = () => seite.evaluate(() => {
    // Nur einmal einhängen, sonst steht jeder Befehl doppelt da
    if (window.gesendet) return;
    window.gesendet = [];
    const { befehle } = window.arena;
    const alt = befehle.push.bind(befehle);
    befehle.push = (...b) => { window.gesendet.push(...b.map((x) => x.taste ?? x.was ?? x.art)); return alt(...b); };
  });
  const gesendet = async (taste, was) => {
    await seite.evaluate(() => (window.gesendet.length = 0));
    await seite.keyboard.press(taste);
    await warte((w) => window.gesendet.includes(w), was);
    return seite.evaluate(() => window.gesendet.join());
  };

  await seite.click('.riege button:has-text("Tim München Master")');
  await pruefe('Einstellungen: tauschen und zurücktauschen', async () => {
    await seite.click('.menue nav >> text=Einstellungen');
    const text = await seite.textContent('.fenster .zaubertausch');
    await tauschen();
    const a = await belegung();
    await tauschen();
    const b = await belegung();
    await seite.click('.fenster >> text=Fertig');
    return /D und F tauschen/.test(text) && a.d === 'F' && a.f === 'D' && b.d === 'D' && b.f === 'F' && seite.evaluate(() => !window.arena.einstellungen.zauberGetauscht);
  });
  await starten();
  await stellen(0, 0, 3);
  const vorher = await leiste();
  await pruefe('vorher liegt Husch auf D links, Fersengeld auf F rechts', async () => {
    await steht('D Husch, F Fersengeld');
    return hilfeStimmt(await hilfe(), 'D', 'F');
  });
  await pruefe('Tausch in der Pause mitten im Kampf: D steht links, F rechts, die Symbole haben die Plätze gewechselt', async () => {
    await pause();
    await tauschen();
    await weiter();
    await steht('D Fersengeld, F Husch');
    const jetzt = await leiste();
    if (jetzt[0].bild !== vorher[1].bild || jetzt[1].bild !== vorher[0].bild) throw new Error('die Symbole passen nicht zu den Namen');
    const t = await hilfe();
    if (!hilfeStimmt(t, 'F', 'D')) throw new Error(`Tastenhilfe: ${t}`);
    await seite.screenshot({ path: path.join(bilder, 'zauber-getauscht.png') });
  });
  await mitschreiben();
  const maus = await bildpunkt(3, 3);
  await seite.mouse.move(maus.x, maus.y);
  await pruefe('D löst Fersengeld aus, die Abklingzeit läuft links', async () => {
    const was = await gesendet('d', 'f');
    await warte(() => document.querySelector('.leiste .zauberpaar .faehigkeit').classList.contains('wartet'));
    const l = await leiste();
    return was === 'f' && l[0].zeit !== '' && !l[1].wartet && l[1].zeit === '';
  });
  await pruefe('F löst Husch aus, die Abklingzeit läuft auch rechts', async () => {
    const was = await gesendet('f', 'd');
    await warte(() => document.querySelectorAll('.leiste .zauberpaar .faehigkeit')[1].classList.contains('wartet'));
    return was === 'd' && seite.evaluate(() => Math.hypot(window.arena.simulation.einheit(0).x, window.arena.simulation.einheit(0).z - 3) > 1);
  });
  await seite.goto(adresse);
  await warte(() => window.arena, null, 60000);
  await pruefe('nach dem Neuladen ist noch getauscht', async () => {
    await starten();
    await steht('D Fersengeld, F Husch');
    const t = await belegung();
    return t.d === 'F' && t.f === 'D' && hilfeStimmt(await hilfe(), 'F', 'D');
  });
  await pruefe('die Einführung nennt die getauschten Tasten', async () => {
    await seite.evaluate(() => { window.arena.beenden(); window.arena.einfuehren(); for (let i = 0; i < 3; i++) window.arena.einfuehrung.weiter(); });
    await warte(() => /Husch auf F/.test(document.querySelector('.lehrer').textContent) && /Benutze F/.test(document.querySelector('.lehrer').textContent));
  });
  await pruefe('zurückgetauscht ist alles wie vorher', async () => {
    await seite.evaluate(() => window.arena.beenden());
    await seite.click('.menue nav >> text=Einstellungen');
    await tauschen();
    await seite.click('.fenster >> text=Fertig');
    await starten();
    await steht('D Husch, F Fersengeld');
    const l = await leiste();
    const t = await belegung();
    await mitschreiben();
    const was = await gesendet('f', 'f');
    return t.d === 'D' && t.f === 'F' && was === 'f' && l.every((k, i) => k.bild === vorher[i].bild) && hilfeStimmt(await hilfe(), 'D', 'F');
  });
  await pruefe('mit eigenen Tasten (X und C) tauscht der Knopf genau diese, sonst bleibt alles', async () => {
    await seite.evaluate(() => window.arena.beenden());
    await seite.click('.menue nav >> text=Einstellungen');
    for (const [name, taste] of [['Husch', 'x'], ['Fersengeld', 'c']]) {
      await seite.click(`button[aria-label="${name}: Taste ändern"]`);
      await seite.keyboard.press(taste);
    }
    await seite.click('.fenster >> text=Fertig');
    const eigene = await belegung();
    await starten();
    await steht('X Husch, C Fersengeld');
    await mitschreiben();
    await pause();
    const text = await seite.textContent('.fenster .zaubertausch');
    if (!/(X und C|C und X) tauschen/.test(text)) throw new Error(`Knopf heißt „${text}“`);
    await tauschen();
    const t = await belegung();
    await weiter();
    await steht('X Fersengeld, C Husch');
    if (t.d !== 'C' || t.f !== 'X' || Object.keys(t).some((a) => a !== 'd' && a !== 'f' && t[a] !== eigene[a])) throw new Error(JSON.stringify(t));
    const was = await gesendet('x', 'f');
    await pause();
    await tauschen();
    const zurueck = await belegung();
    await weiter();
    await steht('X Husch, C Fersengeld');
    return was === 'f' && JSON.stringify(zurueck) === JSON.stringify(eigene);
  });
});

if (!gruppen.length) {
  console.error(`Keine Prüfgruppe passt zu „${process.argv[2]}“.`);
  process.exit(1);
}
const helfer = async () => {
  const browser = await browserStarten();
  for (let g = gruppen.shift(); g; g = gruppen.shift()) {
    // Nur wo die Maus festgehalten wird, der vollständige Chromium braucht mehr Speicher
    const eigener = g[0] === 'Vollbild und Maus' ? await browserStarten(true) : null;
    await gruppeLaufen(eigener ?? browser, ...g);
    await eigener?.close();
  }
  await browser.close();
};
await Promise.all(Array.from({ length: Math.min(3, gruppen.length) }, helfer));
console.log(zaehler.fehler ? `\n${zaehler.fehler} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(zaehler.fehler ? 1 : 0);
