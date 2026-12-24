// Bedient die fertige Datei dist/Freunde-Arena.html völlig wahllos: alle Tasten, Klicks in die Welt und auf jeden sichtbaren Knopf,
// Fenster auf und zu, andere Fenstergrößen, ruckelnde Bildrate. Prüft dabei ständig, ob Bild und Oberfläche noch stimmen.
// Aufruf:  npm run klicktest                    (alle Freunde, je ein Match bis Runde 5, ein Einzelkampf, Übungsmodus und Einführung)
//          npm run klicktest -- joel,kev 7 12   (nur diese, Startwert 7, bis Runde 12)
// Von jedem Fund entsteht ein Bild in testbilder/. Das Passwort des Spiels muss in der Umgebungsvariable ARENA_PASSWORT stehen. Rechnet mit drei Browsern gleichzeitig.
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
const passwort = process.env.ARENA_PASSWORT;
if (!passwort) throw new Error('Bitte das Passwort in der Umgebungsvariable ARENA_PASSWORT angeben.');
const ALLE = ['aron', 'robin', 'meggl', 'adi-hue', 'bastue', 'cedi', 'julian', 'heiko', 'joel', 'kev', 'chiggi', 'j', 'tim', 'janko'];
const wer = process.argv[2] && process.argv[2] !== 'alle' ? process.argv[2].split(',') : ALLE;
const startwert = Number(process.argv[3] ?? 1);
const runden = Number(process.argv[4] ?? 5);
const datei = path.resolve(import.meta.dirname, '../dist/Freunde-Arena.html');
const bilder = path.resolve(import.meta.dirname, '../testbilder');
fs.mkdirSync(bilder, { recursive: true });
const FENSTER = [[1024, 600], [1280, 585], [1366, 768], [1920, 950], [1000, 600]];

/** Läuft im Browser: ein Stück weit spielen. Gibt zurück, was aufgefallen ist und ob es weitergeht. */
const SPIELEN = async ({ bilder }) => {
  const { arena, affe } = window;
  const { renderer } = arena;
  const { w, aus } = affe;
  const flaeche = renderer.domElement;
  let neu = false;
  const melden = (was) => { neu ||= !(was in affe.funde); affe.funde[was] ??= affe.wo(); };
  const taste = (name, art) => window.dispatchEvent(new KeyboardEvent(art, { code: name.length === 1 ? (/\d/.test(name) ? `Digit${name}` : `Key${name.toUpperCase()}`) : name, key: name === 'Space' ? ' ' : name, bubbles: true, cancelable: true }));
  const sichtbar = (e) => {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const oben = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!oben && (oben === e || e.contains(oben));
  };
  for (let i = 0; i < bilder; i++) {
    const { phase } = arena.match?.stand ?? { phase: 'einzel' };
    affe.takte++;
    // Klicks in die Welt
    const ort = () => {
      const s = arena.simulation;
      const g = s && w() < 0.6 ? aus(s.stand.einheiten) : null;
      if (!g) return { clientX: w() * innerWidth, clientY: w() * innerHeight };
      const k = arena.kamera.kamera;
      const v = k.position.clone().set(g.x + w() - 0.5, 0.8, g.z + w() - 0.5).project(k);
      return { clientX: ((v.x + 1) / 2) * innerWidth, clientY: ((1 - v.y) / 2) * innerHeight };
    };
    if (w() < 0.12) window.dispatchEvent(new PointerEvent('pointermove', { ...ort(), bubbles: true }));
    if (w() < 0.06) {
      const p = { ...ort(), button: aus([2, 2, 2, 0, 0, 1]), bubbles: true };
      flaeche.dispatchEvent(new PointerEvent('pointerdown', p));
      if (w() < 0.8) flaeche.dispatchEvent(new PointerEvent('pointerup', p));
    }
    if (w() < 0.12) {
      const t = aus(['q', 'w', 'e', 'r', 'q', 'w', 'e', 'r', 'd', 'f', '1', '2', '3', '4', '5', '6', 'a', 's', 'y', 'm', 'z', 'g', 'v', 'Space', 'Tab', 'ArrowLeft', 'ArrowUp']);
      taste(t, 'keydown');
      if (w() < 0.85) taste(t, 'keyup');
    }
    if (w() < 0.01) flaeche.dispatchEvent(new WheelEvent('wheel', { deltaY: w() * 400 - 200, bubbles: true, cancelable: true }));
    if (w() < 0.002) window.dispatchEvent(new Event('blur'));
    if (w() < 0.003) taste('Escape', 'keydown');
    // Knöpfe der Oberfläche. Wer das Match verlässt, kommt nicht weit, deshalb nur selten
    if (w() < (phase === 'vorbereitung' ? 0.12 : arena.oberflaeche.fensterOffen ? 0.2 : 0.03)) {
      const knoepfe = [...document.querySelectorAll('button, select, input, [role=button]')].filter((e) => !e.disabled && sichtbar(e) && (!/menü|auswahl|beenden/i.test(e.textContent) || w() < 0.03));
      if (knoepfe.length) {
        const k = aus(knoepfe);
        affe.zuletzt = (k.textContent || k.name || k.className).trim().slice(0, 40);
        affe.knoepfe.add(k.className || k.textContent.trim().slice(0, 20));
        if (k.tagName === 'SELECT') { k.selectedIndex = Math.floor(w() * k.options.length); k.dispatchEvent(new Event('change', { bubbles: true })); }
        else if (k.type === 'range') { k.value = String(w() * 100); k.dispatchEvent(new Event('input', { bubbles: true })); k.dispatchEvent(new Event('change', { bubbles: true })); }
        else k.click();
      }
    }
    // Wer im Menü landet, fängt neu an
    if (!arena.match && !arena.simulation) {
      affe.neustarts++;
      if (affe.neustarts > 6) return { fertig: true };
      arena.championWaehlen(affe.ich);
      if (affe.ueben) { if (w() < 0.5) arena.ueben(); else arena.einfuehren(); } else if (affe.einzeln || w() < 0.3) arena.starten(); else arena.matchStarten(Math.floor(w() * 1e9));
    }
    const vorherPause = arena.oberflaeche.fensterOffen;
    const vorherTakt = (arena.match ?? arena.simulation)?.stand.takt;
    const zeichnen = affe.takte % 45 === 0;
    renderer.render = zeichnen ? affe.zeichnen : () => {};
    // Die Bildrate schwankt zwischen flüssig und stark ruckelnd
    if (w() < 0.02) affe.dt = aus([8, 16, 33, 33, 60, 100]);
    try {
      arena.bild((affe.t += affe.dt));
    } catch (e) {
      melden(`Absturz: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 5).map((z) => z.trim().split(' ')[1]).join(' < ')}`);
      renderer.render = affe.zeichnen;
      return { fertig: true };
    }
    const m = arena.match;
    const s = arena.simulation;
    if (vorherPause && arena.oberflaeche.fensterOffen && (m ?? s)?.stand.takt !== vorherTakt) melden('Das Spiel läuft weiter, obwohl ein Fenster offen ist');
    if (affe.takte % 20 === 0) {
      const text = document.querySelector('#oberflaeche').innerText;
      const falsch = /.{0,30}(undefined|NaN|\bnull\b|\[object|Infinity|-\d+ Gold).{0,30}/.exec(text);
      if (falsch) melden(`Kaputter Text: „${falsch[0]}“`);
      // Knöpfe, die über den Rand des Fensters hinausragen
      for (const k of document.querySelectorAll('#oberflaeche button')) {
        const r = k.getBoundingClientRect();
        if (!r.width || !k.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        let rollt = false;
        for (let p = k.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY)) rollt = true;
        if (!rollt && (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2)) melden(`Knopf ragt aus dem Fenster (${innerWidth}×${innerHeight}): ${k.className} „${k.textContent.trim().slice(0, 30)}“`);
      }
    }
    if (s) {
      if (arena.darsteller.size !== s.stand.einheiten.length) melden(`${arena.darsteller.size} Figuren gezeichnet, ${s.stand.einheiten.length} im Kampf`);
      for (const e of s.stand.einheiten) {
        const d = arena.darsteller.get(e.id);
        if (!d) continue;
        const { x, y, z } = d.ansicht.wurzel.position;
        if (![x, y, z].every(Number.isFinite)) melden(`${e.champion}: Figur hat keinen gültigen Ort`);
        else if (y < -1.5 || y > 14) melden(`${e.champion}: Figur ist ${y.toFixed(1)} m hoch`);
        else if (Math.hypot(x - e.x, z - e.z) > 4.5 && e.leben > 0) melden(`${e.champion}: gezeichnet ${Math.hypot(x - e.x, z - e.z).toFixed(0)} m neben dem Ort in den Regeln`);
      }
      // Die Ansage bei Betäubung steht genau dann da, wenn die Regeln es sagen
      if (!arena.pausiert) {
        const hart = (e) => e.leben > 0 && ['betaeubt', 'getragen', 'heimwaerts', 'betoert', 'verwirrt', 'verwurzelt', 'stumm', 'geblendet'].some((art) => e.zustaende.some((z) => z.art === art && z.bis > s.stand.takt));
        const ansage = document.querySelector('.starre');
        const ich = arena.blick.zuschauen ? null : s.stand.einheiten.find((e) => e.platz === 0);
        if (ansage && ansage.hidden === !!(ich && hart(ich))) melden(`Ansage bei Betäubung ${ansage.hidden ? 'fehlt' : `bleibt stehen: ${ansage.textContent}`}`);
        const balken = [...document.querySelectorAll('.kontrolle')].filter((k) => k.checkVisibility()).length;
        const betroffen = s.stand.einheiten.filter(hart).length;
        if (balken > betroffen) melden(`${balken} Balken für Betäubungen, aber nur ${betroffen} betroffen`);
      }
      const teile = document.querySelectorAll('#oberflaeche *').length;
      affe.meisteTeile = Math.max(affe.meisteTeile, teile);
      if (teile > 4000) melden('Über 4000 Teile in der Oberfläche');
      if (zeichnen) {
        let dinge = 0;
        arena.welt.szene.traverse((o) => { dinge++; if (o.matrixWorld.elements.some((v) => !Number.isFinite(v))) melden(`Ungültige Lage in der Szene: ${o.name || o.type} in ${o.parent?.name || o.parent?.type}`); });
        affe.meisteDinge = Math.max(affe.meisteDinge, dinge);
      }
    }
    // Einmal am Tag auch den Platz abgeben und wiederbekommen
    if (m && w() < 0.0008) m.steuerungSetzen(0, m.spieler(0).steuerung === 'mensch' ? 'computer' : 'mensch');
    if (m?.stand.phase === 'ende') { affe.enden++; return { fertig: true }; }
    if (m && m.stand.runde > affe.runden && !affe.einzeln) return { fertig: true };
    if (affe.einzeln && !m && s?.stand.kampf.phase === 'vorbei' && ++affe.nachlauf > 200) return { fertig: true };
    if (affe.ueben && affe.takte > affe.ueben) return { fertig: true };
    // Bei einem neuen Fund anhalten, damit draußen ein Bild davon entsteht
    if (neu) return { fertig: false, neu };
    if (i % 60 === 0) await new Promise((f) => setTimeout(f));
  }
  return { fertig: false };
};

const ergebnisse = [];
async function spielen(browser, ich, nr) {
  const kontext = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  const seite = await kontext.newPage();
  const funde = {};
  const zahl = { fotos: 0, bilder: 0, runden: 0, neustarts: 0, enden: 0, meisteDinge: 0, meisteTeile: 0, knoepfe: new Set() };
  const wo = () => seite.evaluate(() => window.affe?.wo() ?? 'Start').catch(() => '?');
  seite.on('console', async (m) => {
    if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) funde[`Konsole: ${m.text().slice(0, 300)}`] ??= await wo();
  });
  seite.on('pageerror', async (e) => { funde[`Fehler: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 4).map((z) => z.trim().split(' ')[1]).join(' < ')}`] ??= await wo(); });
  await seite.goto(`file://${datei}?grafik=niedrig`);
  await seite.fill('#passwort', passwort);
  await seite.keyboard.press('Enter');
  await seite.waitForFunction(() => window.arena, null, { timeout: 60000 });
  await seite.evaluate(([champion, start, bis]) => {
    let a = start >>> 0;
    const w = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // Auch das Spiel selbst würfelt damit, so lässt sich ein Fund wiederholen
    Math.random = w;
    const { arena } = window;
    arena.renderer.setPixelRatio(0.3);
    arena.renderer.setAnimationLoop(null);
    window.affe = {
      w, aus: (l) => l[Math.floor(w() * l.length)], ich: champion, runden: bis, t: performance.now(), dt: 33, takte: 0, neustarts: 0, enden: 0, nachlauf: 0, einzeln: false, ueben: 0, funde: {}, knoepfe: new Set(), zuletzt: '',
      meisteDinge: 0, meisteTeile: 0, zeichnen: arena.renderer.render,
      wo: () => `${champion}, ${arena.match ? `Runde ${arena.match.stand.runde} ${arena.match.stand.phase}` : 'Einzelkampf'}, ${arena.simulation?.stand.karte ?? '-'}, Bild ${window.affe.takte}, ${innerWidth}×${innerHeight}, zuletzt „${window.affe.zuletzt}“`,
    };
    arena.championWaehlen(champion);
    arena.matchStarten(start * 31 + 5);
  }, [ich, nr * 7919 + startwert * 104729, runden]);
  let groesse = 0;
  const beginn = Date.now();
  for (const was of ['match', 'einzeln', 'ueben']) {
    if (was === 'einzeln') await seite.evaluate(() => { const { affe, arena } = window; affe.einzeln = true; affe.runden = 99; arena.beenden(); arena.championWaehlen(affe.ich); arena.starten(); });
    if (was === 'ueben') await seite.evaluate(() => { const { affe, arena } = window; Object.assign(affe, { einzeln: false, ueben: affe.takte + 3000, neustarts: 0 }); arena.beenden(); arena.championWaehlen(affe.ich); arena.ueben(); });
    for (let i = 0; i < 400; i++) {
      const { fertig, neu } = await seite.evaluate(SPIELEN, { bilder: 600 });
      if (neu) await seite.screenshot({ path: path.join(bilder, `fund-${ich}-${++zahl.fotos}.png`) });
      if (i % 3 === 2) {
        const [width, height] = FENSTER[++groesse % FENSTER.length];
        await seite.setViewportSize({ width, height });
      }
      if (fertig) break;
    }
  }
  const r = await seite.evaluate(() => { const { affe, arena } = window; return { funde: affe.funde, bilder: affe.takte, neustarts: affe.neustarts, enden: affe.enden, meisteDinge: affe.meisteDinge, meisteTeile: affe.meisteTeile, knoepfe: [...affe.knoepfe], runde: arena.match?.stand.runde }; });
  Object.assign(funde, r.funde);
  await kontext.close();
  ergebnisse.push({ ich, funde, ...zahl, ...r });
  console.log(`${ich}: ${r.bilder} Bilder in ${((Date.now() - beginn) / 1000).toFixed(0)} s, ${r.neustarts} Neustarts, höchstens ${r.meisteDinge} Dinge in der Szene und ${r.meisteTeile} Teile in der Oberfläche, ${Object.keys(funde).length} Funde`);
}

// „joel:4“ spielt genau das Match, das Joel an fünfter Stelle der Liste hätte
const offen = wer.map((w, i) => (w.includes(':') ? [w.split(':')[0], Number(w.split(':')[1])] : [w, i]));
await Promise.all(Array.from({ length: Math.min(3, offen.length) }, async () => {
  const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (let x = offen.shift(); x; x = offen.shift()) {
    try {
      await spielen(browser, ...x);
    } catch (e) {
      ergebnisse.push({ ich: x[0], funde: { [`Test abgebrochen: ${e.message.split('\n')[0]}`]: x[0] }, knoepfe: [] });
    }
  }
  await browser.close();
}));

const topf = new Map();
for (const { funde } of ergebnisse) for (const [was, wo] of Object.entries(funde)) topf.set(was, { n: (topf.get(was)?.n ?? 0) + 1, wo: topf.get(was)?.wo ?? wo });
console.log(`Benutzte Knöpfe: ${[...new Set(ergebnisse.flatMap((e) => e.knoepfe))].length} verschiedene`);
if (!topf.size) console.log('Keine Auffälligkeiten.');
for (const [was, { n, wo }] of [...topf].sort((a, b) => b[1].n - a[1].n)) console.log(`${String(n).padStart(3)}×  ${was}   (${wo})`);
process.exit(topf.size ? 1 : 0);
