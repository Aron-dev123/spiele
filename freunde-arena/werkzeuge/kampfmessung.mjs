// Misst Kämpfe 2 gegen 2 unter gleichen Bedingungen: zufällige Teams aus allen Freunden, echte Ausrüstung aus jeder Runde,
// getauschte Seiten. Anders als in ganzen Matches scheidet niemand aus, gute Teams zählen also nicht öfter als schwache.
// Aufruf:  npm run messen                         (120 Durchgänge mit je 14 Runden zu 2 Kämpfen, alle auf Stufe Schwer)
//          npm run messen -- 400 mittel
//          npm run messen -- 200 schwer,mittel    (Teams beider Stufen gegeneinander)
//          npm run messen -- 200 schwer robin.werte.leben*1.1 cedi.faehigkeiten.q.abklingzeit=7
//          npm run messen -- 200 schwer --ab 5000 (andere Startwerte)
//          npm run messen -- 200 schwer --rein    (jedes Team besteht aus zwei Champions derselben Klasse, zeigt die direkten Konter)
//          npm run messen -- 200 schwer --duell   (1 gegen 1 statt 2 gegen 2, mit derselben Ausrüstung)
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { regelnPacken, verstellen } from './regeln.mjs';

const RUNDEN = 14;
const KONTER = {
  assassine: ['magier', 'schuetze'], kaempfer: ['tank', 'unterstuetzer'], magier: ['kaempfer', 'unterstuetzer'],
  schuetze: ['kaempfer', 'tank'], tank: ['assassine', 'magier'], unterstuetzer: ['assassine', 'schuetze'],
};

if (process.argv[2] === '--teil') {
  const [datei, ab, bis, stufen, art, ...stellen] = process.argv.slice(3);
  await rechnen(datei, Number(ab), Number(bis), stufen.split(','), art, stellen);
  // Erst gehen, wenn alles übergeben ist
  await new Promise((fertig) => process.stdout.write('', fertig));
  process.exit(0);
}

const angaben = process.argv.slice(2);
const bei = angaben.indexOf('--ab');
const start = bei < 0 ? 0 : Number(angaben.splice(bei, 2)[1]);
const schalter = (name) => angaben.includes(name) && !!angaben.splice(angaben.indexOf(name), 1);
const art = schalter('--rein') ? 'rein' : schalter('--duell') ? 'duell' : 'gemischt';
const anzahl = /^\d+$/.test(angaben[0] ?? '') ? Number(angaben.shift()) : 120;
const stufen = angaben[0] && !angaben[0].includes('.') ? angaben.shift().split(',') : ['schwer'];
// Für Messreihen, bei denen nebenher weitergebaut wird: eine schon gepackte Fassung der Regeln
const paket = process.env.ARENA_REGELN ? { datei: process.env.ARENA_REGELN, weg: () => {} } : await regelnPacken();
// Ein Kern bleibt frei, damit der Rechner nebenher noch reagiert
const PROZESSE = Math.max(1, availableParallelism() - 1);
let kaempfe;
try {
  kaempfe = (await Promise.all(Array.from({ length: PROZESSE }, (_, i) => new Promise((gut, schlecht) => {
    const grenzen = [i, i + 1].map((n) => String(start + Math.round((n * anzahl) / PROZESSE)));
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--teil', paket.datei, ...grenzen, stufen.join(','), art, ...angaben], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d) => (text += d));
    p.on('close', (code) => (code ? schlecht(new Error(`Teil ${i + 1} ist abgebrochen.`)) : gut(text.split('\n').filter(Boolean).flatMap((z) => JSON.parse(z)))));
  })))).flat();
} finally {
  await paket.weg();
}

const quote = (l) => (l.length ? (100 * l.reduce((s, x) => s + x, 0)) / l.length : NaN);
const prozent = (l) => (l.length ? `${Math.round(quote(l))} %` : '–').padStart(5);
if (stufen.length > 1) {
  const [a, b] = stufen;
  const gemischt = kaempfe.filter((k) => k.teams[0].stufe !== k.teams[1].stufe);
  const siege = (l) => l.map((k) => Number(k.teams[k.sieger].stufe === a));
  console.log(`„${a}“ gewinnt ${quote(siege(gemischt)).toFixed(1)} % von ${gemischt.length} Kämpfen gegen „${b}“`);
  for (const [name, von, bis] of [['Runde 1 bis 3', 1, 3], ['Runde 4 bis 8', 4, 8], ['ab Runde 9', 9, 99]]) console.log(`  ${name.padEnd(14)} ${prozent(siege(gemischt.filter((k) => k.runde >= von && k.runde <= bis)))}`);
  const jeStufe = (s, w) => kaempfe.flatMap((k) => k.teams.filter((t) => t.stufe === s).map((t) => t[w]));
  for (const w of ['schaden', 'heilung', 'belebt', 'gepflueckt']) console.log(`  ${w.padEnd(11)} je Team: ${stufen.map((s) => `${s} ${(quote(jeStufe(s, w)) / 100).toFixed(w === 'schaden' || w === 'heilung' ? 0 : 2)}`).join(', ')}`);
} else {
  const wer = {};
  const paare = {};
  for (const k of kaempfe) {
    k.teams.forEach((t, i) => {
      const sieg = Number(k.sieger === i);
      for (const c of t.wer) (wer[c.id] ??= { klasse: c.klasse, alle: [], teile: [[], [], []], schaden: [], erlitten: [] }).alle.push(sieg), wer[c.id].teile[k.runde <= 3 ? 0 : k.runde <= 8 ? 1 : 2].push(sieg), wer[c.id].schaden.push(c.schaden), wer[c.id].erlitten.push(c.erlitten);
      const andere = k.teams[1 - i];
      for (const c of t.wer) for (const g of andere.wer) (paare[`${c.klasse}-${g.klasse}`] ??= []).push(sieg);
    });
  }
  console.log(`${kaempfe.length} Kämpfe auf Stufe „${stufen[0]}“${angaben.length ? `, verstellt: ${angaben.join(' ')}` : ''}`);
  console.log('\nChampion      Klasse          Siege  Rd 1–3  Rd 4–8  ab 9   Schaden  Erlitten  Kämpfe');
  for (const [id, w] of Object.entries(wer).sort((x, y) => quote(y[1].alle) - quote(x[1].alle))) {
    const m = (l) => String(Math.round(l.reduce((s, x) => s + x, 0) / l.length)).padStart(8);
    console.log(`${id.padEnd(13)} ${w.klasse.padEnd(14)} ${quote(w.alle).toFixed(1).padStart(5)} %  ${w.teile.map(prozent).join('   ')}  ${m(w.schaden)}  ${m(w.erlitten)}  ${String(w.alle.length).padStart(6)}`);
  }
  const klassen = Object.keys(KONTER);
  console.log('\nSiege der Zeile, wenn im anderen Team die Klasse der Spalte steht. * heißt: Die Zeile soll im Vorteil sein');
  console.log(' '.repeat(14) + klassen.map((k) => k.slice(0, 9).padStart(11)).join(''));
  for (const z of klassen) {
    console.log(z.padEnd(14) + klassen.map((s) => `${KONTER[z].includes(s) ? '*' : ''}${prozent(paare[`${z}-${s}`] ?? []).trim()}`.padStart(11)).join('') + `   zusammen ${prozent(Object.values(wer).filter((w) => w.klasse === z).flatMap((w) => w.alle)).trim()}`);
  }
  const konter = klassen.flatMap((z) => KONTER[z].map((s) => quote(paare[`${z}-${s}`] ?? [])));
  console.log(`Vorteil im Konter: ${Math.min(...konter).toFixed(0)} bis ${Math.max(...konter).toFixed(0)} %, im Schnitt ${(konter.reduce((s, x) => s + x, 0) / konter.length).toFixed(1)} %`);
}
const dauer = kaempfe.map((k) => k.dauer).sort((x, y) => x - y);
const q = (p) => dauer[Math.floor(dauer.length * p)].toFixed(0);
console.log(`\nKampfdauer: meist ${q(0.1)} bis ${q(0.9)} s, Mitte ${q(0.5)} s. Linke Seite gewinnt ${quote(kaempfe.map((k) => Number(k.sieger === 0))).toFixed(1)} %`);

/** Vier verschiedene Klassen, jedes Team zwei Champions daraus. Der Startwert entscheidet, welche. */
function reineKlassen(champions, belegung, lauf) {
  let z = lauf * 48271 + 11;
  const wurf = (n) => Math.floor(((z = (z * 16807) % 2147483647) / 2147483647) * n);
  const klassen = Object.keys(KONTER);
  for (let team = 0; team < 4; team++) {
    const [klasse] = klassen.splice(wurf(klassen.length), 1);
    const wahl = champions.filter((c) => c.kampf.klasse === klasse);
    for (const b of belegung.filter((x) => x.platz >> 1 === team)) [b.champion] = wahl.splice(wurf(wahl.length), 1).map((c) => c.id);
  }
}

/** Vier Kämpfe 1 gegen 1 zwischen den acht Spielern eines Matchs, mit dem, was sie in dieser Runde bei sich haben. */
function duelle(Simulation, m, lauf) {
  const { runde, spieler } = m.stand;
  const gegen = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]][(runde + lauf) % 3];
  return gegen.flatMap(([a, b]) => [0, 1].map((i) => {
    const wer = [spieler[a * 2 + i], spieler[b * 2 + ((i + (runde >> 1)) % 2)]];
    const k = Simulation.neu({
      startwert: lauf * 6151 + runde * 97 + a * 13 + i, karte: m.kaempfe[0].stand.karte, vorlauf: 1, ereignisse: { ring: true, pflanzen: true, portale: true },
      belegung: wer.map((s, nr) => ({ platz: nr * 2, champion: s.champion, steuerung: 'computer', koennen: s.koennen, ausstattung: m.ausstattung(s) })),
    });
    while (k.stand.kampf.phase !== 'vorbei') k.schritt([]);
    return k;
  }));
}

async function rechnen(datei, ab, bis, stufen, art, stellen) {
  const regeln = await import(datei);
  verstellen(regeln, stellen);
  const { Match, Simulation, TEAMLEBEN, championNach, matchBelegung, CHAMPIONS } = regeln;
  for (let i = ab; i < bis; i++) {
    const ich = CHAMPIONS[i % CHAMPIONS.length].id;
    // Bei zwei Stufen wechselt von Durchgang zu Durchgang, welche Teams welche haben. Gleiche Teams spielen so auch mit vertauschten Stufen
    const lauf = stufen.length > 1 ? i >> 1 : i;
    const stufe = (team) => stufen[(team + (i & 1)) % stufen.length];
    const belegung = matchBelegung(lauf * 7919 + 5, stufen.length > 1 ? CHAMPIONS[lauf % CHAMPIONS.length].id : ich, null)
      .map((b) => ({ ...b, steuerung: 'computer', koennen: stufe(b.platz >> 1) }));
    if (art === 'rein') reineKlassen(CHAMPIONS, belegung, lauf);
    const m = Match.neu({ startwert: lauf * 104729 + 3, belegung });
    const liste = [];
    while (m.stand.runde <= RUNDEN) {
      const gepflueckt = {};
      const belebt = {};
      while (m.stand.phase !== 'ergebnis') {
        m.schritt([]).kampf.forEach((k, nr) => {
          for (const e of k) {
            if (e.art !== 'geerntet' && e.art !== 'belebt') continue;
            const team = m.kaempfe[nr].einheit(e.einheit)?.team;
            const topf = e.art === 'geerntet' ? gepflueckt : belebt;
            topf[team] = (topf[team] ?? 0) + 1;
          }
        });
        // Niemand scheidet aus
        for (const t of m.stand.teams) t.leben = TEAMLEBEN;
      }
      (art === 'duell' ? duelle(Simulation, m, lauf) : m.kaempfe).forEach((k) => {
        const teams = [...new Set(k.stand.einheiten.map((e) => e.team))].map((nr) => {
          const wer = k.stand.einheiten.filter((e) => e.team === nr);
          return {
            nr, stufe: stufe(nr), gepflueckt: gepflueckt[nr] ?? 0, belebt: belebt[nr] ?? 0, schaden: wer.reduce((s, e) => s + e.statistik.schaden, 0), heilung: wer.reduce((s, e) => s + e.statistik.heilung, 0),
            wer: wer.map((e) => ({ id: e.champion, klasse: championNach(e.champion).kampf.klasse, schaden: e.statistik.schaden, erlitten: e.statistik.erlitten })),
          };
        });
        liste.push({ runde: m.stand.runde, dauer: (k.stand.kampf.seit - k.stand.kampf.beginn) / 60, teams, sieger: teams.findIndex((t) => t.nr === k.stand.kampf.sieger) });
      });
      while (m.stand.phase === 'ergebnis') m.schritt([]);
    }
    console.log(JSON.stringify(liste));
  }
}
