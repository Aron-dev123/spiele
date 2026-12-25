// Sucht Fehler in den Regeln: spielt viele Matches mit allen Freunden unter wilden Eingaben und prüft dabei ständig,
// ob etwas nicht stimmt. Speichert und lädt mitten im Match und vergleicht, ob beide Fassungen gleich weiterlaufen.
// Aufruf:  npm run fehlersuche          (45 Matches)
//          npm run fehlersuche -- 300
//          npm run fehlersuche -- 300 1000   (ab Startwert 1000, also andere Matches)
// Nach jedem Match folgen zwei Minuten im Übungsmodus, ebenfalls unter wilden Eingaben.
// Rechnet in drei Prozessen gleichzeitig.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROZESSE = 3;
const teil = process.argv.indexOf('--teil');
if (teil > 0) {
  const [ab, bis] = process.argv.slice(teil + 1).map(Number);
  await suchen(ab, bis);
  // Erst gehen, wenn alles übergeben ist
  await new Promise((fertig) => process.stdout.write('', fertig));
  process.exit(0);
}

const anzahl = Number(process.argv[2] ?? 45);
const erster = Number(process.argv[3] ?? 0);
const zeilen = (await Promise.all(Array.from({ length: PROZESSE }, (_, i) => new Promise((gut, schlecht) => {
  const grenzen = [i, i + 1].map((n) => String(erster + Math.round((n * anzahl) / PROZESSE)));
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--teil', ...grenzen], { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  p.stdout.on('data', (d) => (text += d));
  p.on('close', (code) => (code ? schlecht(new Error(`Teil ${i + 1} ist abgebrochen.`)) : gut(text.split('\n').filter((z) => z.startsWith('{')).map((z) => JSON.parse(z)))));
})))).flat();

const topf = new Map();
for (const m of zeilen) for (const [was, wo] of Object.entries(m.fehler)) {
  const t = topf.get(was) ?? { n: 0, wo };
  t.n++;
  topf.set(was, t);
}
const summe = (k) => zeilen.reduce((s, m) => s + m[k], 0);
console.log(`${zeilen.length} Matches, ${summe('runden')} Runden, ${(summe('takte') / 3600).toFixed(0)} Spielminuten, ${summe('faehigkeiten')} Fähigkeiten, ${summe('geladen')}-mal mitten im Match gespeichert und geladen.`);
console.log(`Fähigkeiten, Items, Wirkungen, Augments, Zauber, Gaststars und Karten: ${new Set(zeilen.flatMap((m) => m.alles)).size}, davon nie benutzt: ${nieBenutzt() || 'nichts'}`);
if (!topf.size) console.log('Keine Auffälligkeiten.');
for (const [was, { n, wo }] of [...topf].sort((a, b) => b[1].n - a[1].n)) console.log(`${String(n).padStart(4)}×  ${was}   (zuerst: ${wo})`);
process.exit(topf.size ? 1 : 0);

function nieBenutzt() {
  const alle = new Set(zeilen.flatMap((m) => m.alles));
  for (const m of zeilen) for (const n of m.benutzt) alle.delete(n);
  return [...alle].join(', ');
}

async function suchen(ab, bis) {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
  const { Match, matchBelegung } = await vite.ssrLoadModule('/src/regeln/match.ts');
  const { Simulation } = await vite.ssrLoadModule('/src/regeln/simulation.ts');
  const { UEBUNGSRUNDEN, uebungAufbauen } = await vite.ssrLoadModule('/src/spiel/uebung.ts');
  const { CHAMPIONS } = await vite.ssrLoadModule('/src/daten/champions/index.ts');
  const { ITEMS } = await vite.ssrLoadModule('/src/daten/items/index.ts');
  const { AUGMENTS } = await vite.ssrLoadModule('/src/daten/augments/index.ts');
  const { ZAUBER } = await vite.ssrLoadModule('/src/daten/zauber.ts');
  const { GAESTE } = await vite.ssrLoadModule('/src/daten/gaeste/index.ts');
  const { KARTEN } = await vite.ssrLoadModule('/src/daten/karten/index.ts');
  const { naechsteZahl, zufallAusStartwert } = await vite.ssrLoadModule('/src/regeln/zufall.ts');
  const { hat, GESPERRT, lebt, sichtbarFuer } = await vite.ssrLoadModule('/src/regeln/kampf.ts');
  const { abstand } = await vite.ssrLoadModule('/src/regeln/geometrie.ts');
  const TASTEN = ['q', 'w', 'e', 'r', 'd', 'f', '1', '2', '3', '4', '5', '6'];
  const FREUNDE = CHAMPIONS.filter((c) => c.status === 'freigegeben').map((c) => c.id);
  const ALLES = [
    ...FREUNDE.flatMap((c) => ['q', 'w', 'e', 'r'].map((t) => `${c} ${t}`)), ...ITEMS.map((i) => `Item ${i.id}`), ...AUGMENTS.flatMap((a) => [`Augment ${a.id}`, ...a.stufen.map((_, i) => `Augment ${a.id}+${i + 2}`)]),
    ...[...ITEMS, ...AUGMENTS].flatMap((x) => [...[x, ...(x.stufen ?? [])].flatMap((y) => (y.ausloeser ?? []).map((_, i) => `Wirkung ${x.id}-${i}`)), ...(x.stapel ? [`Stapel ${x.id}`] : []), ...(x.aktiv ? [`Aktiv ${x.id}`] : [])]),
    ...Object.keys(ZAUBER).map((z) => `Zauber ${z}`), ...GAESTE.map((g) => `Gast ${g.id}`), ...KARTEN.map((k) => `Karte ${k.id}`),
    ...['augment', 'paket', 'item', 'geschenk', 'werkstatt', 'abgeben', 'aufwerten'].map((a) => `Angebot ${a}`),
  ];

  /** Zahlen, die keine mehr sind, und Felder ohne Wert. Beides ginge beim Speichern verloren. */
  const kaputt = (o, pfad) => {
    if (typeof o === 'number') return Number.isFinite(o) ? [] : [pfad];
    if (o === undefined) return [pfad];
    return o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => kaputt(v, `${pfad}.${/^\d+$/.test(k) ? '#' : k}`)) : [];
  };

  /** Zwei Minuten Übungsmodus: Puppen, Schalter, umgeworfene Partner, alles ohne Abklingzeiten. */
  function ueben(nr, w, aus, fehler) {
    const wer = [...FREUNDE].sort(() => w() - 0.5);
    let s = uebungAufbauen(FREUNDE[nr % FREUNDE.length], aus(KARTEN).id, {
      gegner: wer.filter((c) => c !== FREUNDE[nr % FREUNDE.length]).slice(0, 2), partner: nr % 4 ? wer.filter((c) => c !== FREUNDE[nr % FREUNDE.length])[2] : '', runde: aus(UEBUNGSRUNDEN), items: w() < 0.5,
    }, aus(['leicht', 'mittel', 'schwer']));
    const melden = (was, dazu = '') => { fehler[`Übungsmodus: ${was}`] ??= `Match ${nr}, Takt ${s.stand.takt}${dazu}`; };
    const liegt = new Map();
    try {
      for (let n = 0; n < 60 * 120; n++) {
        const g = aus(s.stand.einheiten);
        const ziel = w() < 0.75 ? { x: g.x + w() * 2 - 1, z: g.z + w() * 2 - 1 } : { x: w() * 44 - 22, z: w() * 36 - 18 };
        const befehle = w() > 0.15 ? [] : [aus([
          ...Array.from({ length: 8 }, () => ({ art: 'faehigkeit', einheit: 0, taste: aus(TASTEN), ziel })), { art: 'angreifen', einheit: 0, ziel: g.id }, { art: 'bewegen', einheit: 0, ziel }, { art: 'angriffsbewegung', einheit: 0, ziel },
          { art: 'ping', einheit: 0, was: aus(['angriff', 'rueckzug']), ziel }, ...(w() < 0.2 ? [{ art: 'ueben', einheit: 0, was: aus(['ohneWarten', 'wehren', 'partnerUmwerfen']), an: w() < 0.6 }] : []),
        ])];
        s.schritt(befehle);
        if (n % 1500 === 700) {
          const text = s.speichern();
          s = Simulation.laden(text);
          if (s.speichern() !== text) melden('Nach dem Laden steht etwas anderes im Spielstand');
        }
        if (n % 30 === 0) for (const p of kaputt(s.stand, 'kampf')) melden(`Keine Zahl oder ohne Wert: ${p}`);
        if (s.stand.kampf.phase === 'vorbei') melden('Der Kampf ist zu Ende gegangen');
        for (const e of s.stand.einheiten) {
          const c = e.champion;
          if (!(e.leben >= 0 && e.leben <= e.werte.leben + 0.01)) melden(`${c}: Leben ${e.leben}`);
          if ((e.leben <= 0) !== (e.gefallen !== null)) melden(`${c}: Leben und Sturz passen nicht zusammen`);
          if (e.gefallen !== null && (e.verschiebung?.eigen || e.traegt || e.handlung)) melden(`${c} liegt am Boden und macht weiter`);
          if (e.gefallen !== null && s.stand.takt - e.gefallen > 60 * 20) melden(`${c} steht nach 20 Sekunden nicht wieder auf`);
          if (Math.abs(e.x) > 40 || Math.abs(e.z) > 40) melden(`${c} ist außerhalb der Karte`);
          if (n % 12 === 0 && e.leben > 0 && !e.verschiebung && !hat(e, 'getragen') && abstand(e, s.navigation.naechsterFreierPunkt(e, 0)) > 0.12) melden(`${c} steckt in einer Mauer (${s.stand.karte})`);
          for (const z of e.zustaende) if (z.bis <= s.stand.takt - 2) melden(`${c}: abgelaufener Zustand ${z.art} liegt noch da`);
          if (e.verschiebung && e.verschiebung.ende - s.stand.takt > 300) melden(`${c}: Sprung dauert über 5 Sekunden`);
          // Außer der eigenen Figur hängt niemand fest
          const fest = e.verschiebung || e.traegt || hat(e, 'getragen');
          liegt.set(e.id, fest ? (liegt.get(e.id) ?? 0) + 1 : 0);
          if (liegt.get(e.id) > 60 * 12) melden(`${c} hängt über zwölf Sekunden in einem Sprung oder Griff fest`);
        }
        if (s.stand.geschosse.length > 150 || s.stand.flaechen.length > 150 || s.stand.spaeter.length > 150 || s.stand.zaeune.length > 60) melden(`Zu viel auf einmal: ${s.stand.geschosse.length} Geschosse, ${s.stand.flaechen.length} Flächen, ${s.stand.spaeter.length} Nachwirkungen, ${s.stand.zaeune.length} Zäune`);
      }
    } catch (e) {
      melden(`Absturz: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 4).map((z) => z.trim().replace(/\(.*\/src/, '(src')).join(' < ')}`);
    }
  }

  for (let nr = ab; nr < bis; nr++) {
    const zufall = zufallAusStartwert(nr * 7919 + 101);
    const w = () => naechsteZahl(zufall);
    const aus = (l) => l[Math.floor(w() * l.length)];
    const fehler = {};
    const benutzt = new Set();
    // Ein Drittel der Matches spielen nur Computer, der Rest ist gemischt oder ganz wild
    const wild = nr % 3;
    const belegung = matchBelegung(nr * 31 + 7, nr % 5 === 4 ? null : FREUNDE[nr % FREUNDE.length], FREUNDE[(nr * 5 + 3) % FREUNDE.length] === FREUNDE[nr % FREUNDE.length] ? null : FREUNDE[(nr * 5 + 3) % FREUNDE.length])
      .map((b) => ({ ...b, steuerung: wild === 0 || (wild === 1 && b.platz % 2) ? 'computer' : 'mensch', koennen: aus(['leicht', 'mittel', 'schwer']) }));
    let m = Match.neu({ startwert: nr * 104729 + 13, belegung });
    /** Zweite Fassung nach dem Laden. Beide müssen bei gleichen Befehlen gleich bleiben. */
    let zwilling = null;
    let zwillingBis = 0;
    let geladen = 0;
    let faehigkeiten = 0;
    const ruhig = new Map();
    const melden = (was, dazu = '') => { fehler[was] ??= `Match ${nr}, Runde ${m.stand.runde}, Takt ${m.stand.takt}${dazu}`; };
    const pruefe = (gut, was, dazu) => { if (!gut) melden(typeof was === 'function' ? was() : was, dazu?.()); };
    let n = 0;
    try {
      for (; n < 60 * 60 * 60 && m.stand.phase !== 'ende'; n++) {
        const { phase } = m.stand;
        const befehle = [];
        for (const s of m.stand.spieler) {
          const { platz } = s;
          if (s.steuerung === 'computer' || w() > (phase === 'vorbereitung' ? 0.03 : 0.08)) continue;
          const k = (m.saal ? [m.saal] : m.kaempfe).find((x) => x.einheit(platz));
          const andere = k && aus(k.stand.einheiten);
          const ziel = andere && w() < 0.75 ? { x: andere.x + w() * 2 - 1, z: andere.z + w() * 2 - 1 } : { x: w() * 44 - 22, z: w() * 36 - 18 };
          befehle.push(aus([
            ...Array.from({ length: 5 }, () => ({ art: 'faehigkeit', einheit: platz, taste: aus(TASTEN), ziel })),
            { art: 'angreifen', einheit: platz, ziel: aus([andere?.id ?? 0, 100 + Math.floor(w() * 8), 55]) },
            { art: 'angreifen', einheit: platz, ziel: andere?.id ?? 0 },
            { art: 'bewegen', einheit: platz, ziel }, { art: 'bewegen', einheit: platz, ziel }, { art: 'angriffsbewegung', einheit: platz, ziel }, { art: 'stopp', einheit: platz },
            { art: 'pfluecken', einheit: platz, pflanze: Math.floor(w() * 40) }, { art: 'portal', einheit: platz, portal: Math.floor(w() * 3) },
            { art: 'kaufen', platz, item: aus(ITEMS).id }, { art: 'kaufen', platz, item: aus(ITEMS).id }, { art: 'verkaufen', platz, fach: Math.floor(w() * 7) }, { art: 'zuruecknehmen', platz },
            { art: 'nehmen', platz, wahl: Math.floor(w() * 4) }, { art: 'nehmen', platz, wahl: Math.floor(w() * 3) }, { art: 'neuWuerfeln', platz, karte: Math.floor(w() * 4) },
            { art: 'ping', einheit: platz, was: aus(['angriff', 'rueckzug']), ziel }, { art: 'ueben', einheit: platz, was: aus(['ohneWarten', 'wehren', 'partnerUmwerfen']), an: true },
            { art: 'tuete', platz }, { art: 'paket', platz }, { art: 'ueberraschung', platz }, ...(w() < 0.2 ? [{ art: 'bereit', platz }] : []),
          ]));
        }
        // Mitten im Match übernimmt mal ein Computer, mal ein Mensch
        const wechsel = w() < 0.0004 ? [Math.floor(w() * 8), aus(['mensch', 'computer'])] : null;
        if (wechsel && wild) for (const x of [m, zwilling]) x?.steuerungSetzen(...wechsel);
        if (!zwilling && w() < 0.0006) {
          const text = m.speichern();
          zwilling = Match.laden(text);
          pruefe(zwilling.speichern() === text, 'Nach dem Laden steht etwas anderes im Spielstand');
          zwillingBis = n + 900;
          geladen++;
        }
        const vorher = new Map(m.kaempfe.flatMap((k) => k.stand.einheiten.map((e) => [e.id, { x: e.x, z: e.z, gefallen: e.gefallen, fliegt: !!e.verschiebung, leer: !!e.traegt && !hat(k.einheit(e.traegt.ziel), 'getragen'), dabei: JSON.stringify([e.zustaende.map((z) => z.art), e.handlung?.art, e.auftrag, e.traegt]) }])));
        const { kampf } = m.schritt(befehle);
        if (zwilling) {
          zwilling.schritt(befehle);
          if (n >= zwillingBis || m.stand.phase === 'ende') {
            if (zwilling.speichern() !== m.speichern()) melden(`Geladenes Match läuft anders weiter: ${unterschied(m.stand, zwilling.stand, '') ?? '?'}`);
            zwilling = null;
          }
        }
        for (const s of m.stand.spieler) {
          pruefe(s.gold >= 0 && Number.isFinite(s.gold), `Gold unter null`);
          pruefe(s.items.length <= 6, 'Mehr als sechs Items');
          pruefe(new Set(s.augments.map((a) => a.split('+')[0])).size === s.augments.length, 'Ein Augment doppelt');
          pruefe(s.angebot === null || (s.angebot.ids.length > 0 && s.angebot.ids.every(Boolean) && new Set(s.angebot.ids).size === s.angebot.ids.length), 'Ein Angebot ist leer oder zeigt etwas doppelt');
          if (s.angebot) benutzt.add(`Angebot ${s.angebot.art}`);
          if (n % 200 === 0) { for (const i of s.items) benutzt.add(`Item ${i}`); for (const a of s.augments) benutzt.add(`Augment ${a}`); }
        }
        if (n % 200 === 0) for (const g of m.stand.gaeste) benutzt.add(`Gast ${g}`);
        if (n % 600 === 0) for (const p of kaputt(m.stand, 'match')) melden(`Keine Zahl oder ohne Wert: ${p}`);
        const bereich = m.saal ? [m.saal] : m.kaempfe;
        for (const [nrK, k] of bereich.entries()) {
          const st = k.stand;
          const { takt } = st;
          benutzt.add(`Karte ${st.karte}`);
          for (const x of kampf[nrK] ?? []) {
            for (const feld of ['einheit', 'ziel']) {
              const id = x[feld];
              if (typeof id === 'number' && !(id >= 100 || id < 0) && !k.einheit(id)) melden(`Meldung „${x.art}“ nennt bei ${feld} eine Figur, die es in diesem Kampf nicht gibt (${id})`);
            }
            if (x.art === 'faehigkeitWirkt') {
              const u = k.einheit(x.einheit);
              faehigkeiten++;
              benutzt.add(x.taste === 'd' || x.taste === 'f' ? `Zauber ${u.zauber[x.taste]}` : Number(x.taste) ? `Aktiv ${u.items[x.taste - 1]}` : `${u.champion} ${x.taste}`);
            }
          }
          if (st.kampf.phase === 'laeuft') pruefe(takt - st.kampf.beginn < 60 * 150, 'Ein Kampf dauert länger als 150 Sekunden');
          pruefe(st.geschosse.length < 150, 'Über 150 Geschosse gleichzeitig');
          pruefe(st.flaechen.length < 120, 'Über 120 Flächen gleichzeitig');
          pruefe(st.spaeter.length < 60, 'Über 60 Nachwirkungen gleichzeitig');
          for (const x of st.spaeter) pruefe(x.faellig >= takt - 1, 'Eine Nachwirkung ist längst fällig und liegt noch da');
          for (const e of st.einheiten) {
            const c = e.champion;
            const v = vorher.get(e.id);
            if (n % 60 === 0) {
              for (const [id, a] of Object.entries(e.ausloeser)) if (a.n) benutzt.add(`Wirkung ${id}`);
              for (const [id, a] of Object.entries(e.stapel)) if (a.n) benutzt.add(`Stapel ${id}`);
            }
            if (n % 30 === 0) for (const p of kaputt(e, 'figur')) melden(`${c}: keine Zahl oder ohne Wert: ${p}`);
            pruefe(e.leben >= 0 && e.leben <= e.werte.leben + 0.01, () => `${c}: Leben ${e.leben.toFixed(0)} von ${e.werte.leben.toFixed(0)}`);
            pruefe(e.mana >= -0.01 && e.mana <= Math.max(e.werte.mana, 100) + 0.01, () => `${c}: Mana ${e.mana.toFixed(0)} von ${e.werte.mana}`);
            pruefe(Math.abs(Math.hypot(e.blickX, e.blickZ) - 1) < 0.01, () => `${c}: Blickrichtung hat Länge ${Math.hypot(e.blickX, e.blickZ).toFixed(2)}`);
            pruefe((e.leben <= 0) === (e.gefallen !== null), `${c}: Leben und Sturz passen nicht zusammen`);
            pruefe(!hat(e, 'getragen') || st.einheiten.some((t) => t.traegt?.ziel === e.id), `${c} wird von niemandem getragen`);
            // Reißt sich der Getragene los, räumt das der nächste Takt auf
            const leer = !!e.traegt && !hat(k.einheit(e.traegt.ziel), 'getragen');
            pruefe(!leer || !v?.leer, `${c} trägt jemanden, der nicht getragen wird`, () => ` ${JSON.stringify(e.traegt)} ${JSON.stringify(k.einheit(e.traegt.ziel).zustaende)} takt ${takt} ${(kampf[nrK] ?? []).map((x) => `${x.art}:${x.einheit ?? ''}>${x.ziel ?? ''}`).join(' ')}`);
            pruefe(e.gefallen === null || (!e.verschiebung?.eigen && !e.traegt && !e.handlung), () => `${c} liegt am Boden und macht weiter (${e.verschiebung?.eigen ? 'Sprung' : e.traegt ? 'Tragen' : 'Handlung'})`, () => ` ${JSON.stringify([e.handlung, e.gefallen, takt])} ${(kampf[nrK] ?? []).map((x) => `${x.art}:${x.einheit ?? ''}>${x.ziel ?? ''}`).join(' ')}`);
            pruefe(!e.verschiebung || e.verschiebung.ende - takt < 60 * 5, () => `${c}: Sprung dauert über 5 Sekunden (${e.verschiebung?.taste})`);
            for (const z of e.zustaende) {
              pruefe(z.bis > takt - 2, `${c}: abgelaufener Zustand ${z.art} liegt noch da`);
              if (['betaeubt', 'verwurzelt', 'getragen', 'betoert', 'verwirrt', 'heimwaerts', 'stumm'].includes(z.art)) pruefe(z.bis - takt < 60 * 6, () => `${c}: ${z.art} für ${((z.bis - takt) / 60).toFixed(1)} s`);
            }
            for (const t of TASTEN) pruefe(e.bereitAb[t] >= GESPERRT || e.bereitAb[t] - takt < 60 * 200, `${c}: ${t} wartet über 200 Sekunden`);
            pruefe(Math.abs(e.x) < 40 && Math.abs(e.z) < 40, `${c} ist außerhalb der Karte (${st.karte})`);
            // Wer nicht springt und nicht geschoben wird, kommt in einem Takt nur ein kleines Stück weit
            const weg = v ? Math.hypot(e.x - v.x, e.z - v.z) : 0;
            if (v && !v.fliegt && !e.verschiebung && !hat(e, 'getragen') && v.gefallen === null && e.gefallen === null && st.kampf.phase === 'laeuft') pruefe(weg < 1.2 || ['d', 'f'].some((t) => (kampf[nrK] ?? []).some((x) => x.einheit === e.id)) || (kampf[nrK] ?? []).some((x) => x.einheit === e.id || x.ziel === e.id), () => `${c} springt ohne Grund über einen Meter weit`, () => ` ${v.x.toFixed(1)},${v.z.toFixed(1)} nach ${e.x.toFixed(1)},${e.z.toFixed(1)} ${v.dabei} danach ${JSON.stringify([e.zustaende.map((z) => z.art), e.handlung?.art, e.auftrag])} Meldungen ${(kampf[nrK] ?? []).map((x) => `${x.art}:${x.einheit ?? ''}>${x.ziel ?? ''}`).join(' ')} ich ${e.id}`);
            if (n % 12 === 0 && e.leben > 0 && !e.verschiebung && !hat(e, 'getragen')) pruefe(abstand(e, k.navigation.naechsterFreierPunkt(e, 0)) < 0.12, `${c} steckt in einer Mauer (${st.karte})`);
            // Computer, die lange gar nichts tun, hängen fest. Neben einem Menschen, der selbst stillsteht, darf er warten, solange niemand zu sehen ist
            const wartet = () => st.einheiten.some((u) => u.team === e.team && u.id !== e.id && u.steuerung === 'mensch' && lebt(u) && abstand(u, e) < 3.5)
              && !st.einheiten.some((u) => u.team !== e.team && lebt(u) && sichtbarFuer(st, e.team, u));
            if (e.steuerung !== 'computer') ruhig.delete(e.id);
            else if (st.kampf.phase === 'laeuft') {
              const r = ruhig.get(e.id);
              if (!r || weg > 0.004 || e.leben <= 0 || e.handlung || e.verschiebung || e.zustaende.some((z) => ['betaeubt', 'getragen', 'verwurzelt'].includes(z.art)) || r.st !== st || (takt - r.seit > 60 * 8 && wartet())) ruhig.set(e.id, { st, seit: takt });
              else pruefe(takt - r.seit < 60 * 9, () => `${c} (Computer) steht neun Sekunden untätig herum`, () => ` ${st.karte} ${JSON.stringify([e.x, e.z, e.auftrag, e.zustaende.map((z) => z.art)])} andere ${JSON.stringify(st.einheiten.map((u) => [u.champion, u.team, Math.round(u.x), Math.round(u.z), Math.round(u.leben), u.busch, u.zustaende.map((z) => z.art).join()]))} Ring ${JSON.stringify(st.ring)}`);
            }
          }
        }
      }
      pruefe(m.stand.phase === 'ende', () => `Das Match endet nicht (Phase ${m.stand.phase})`);
      const plaetze = m.stand.teams.map((t) => t.platzierung).sort().join();
      if (m.stand.phase === 'ende') pruefe(plaetze === '1,2,3,4', `Platzierungen am Ende: ${plaetze}`);
      const st = m.stand.spieler.map((s) => s.statistik);
      pruefe(st.reduce((a, s) => a + s.kills, 0) <= st.reduce((a, s) => a + s.tode, 0), 'Mehr Kills als Tode');
    } catch (e) {
      melden(`Absturz: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 4).map((z) => z.trim().replace(/\(.*\/src/, '(src')).join(' < ')}`);
    }
    ueben(nr, w, aus, fehler);
    console.log(JSON.stringify({ fehler, runden: m.stand.runde, takte: n, geladen, faehigkeiten, benutzt: [...benutzt], alles: nr === ab ? ALLES : [] }));
  }
  await vite.close();
}

/** Wo unterscheiden sich zwei Stände zuerst? */
function unterschied(a, b, pfad) {
  if (Object.is(a, b)) return null;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return `${pfad} ${JSON.stringify(a)?.slice(0, 60)} / ${JSON.stringify(b)?.slice(0, 60)}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const u = unterschied(a[k], b[k], `${pfad}.${k}`);
    if (u) return u;
  }
  return null;
}
