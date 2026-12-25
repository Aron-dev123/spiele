// Lässt ganze Matches ohne Grafik laufen und misst Runden, Dauer und Siegquoten.
// Aufruf:  npm run matches                        (60 Matches, alle Freunde gleich oft, die Hälfte auf Mittel, die Hälfte auf Schwer)
//          npm run matches -- 1000
//          npm run matches -- 60 robin            (Robin ist in jedem Match dabei)
//          npm run matches -- 200 --stufe schwer  (nur eine Stufe)
//          npm run matches -- 200 --ab 5000 robin.werte.leben*1.1   (andere Startwerte, Zahlen zum Ausprobieren verstellt)
// Rechnet in drei Prozessen gleichzeitig. Das Ergebnis hängt nicht davon ab, wie sie sich die Arbeit teilen.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { regelnPacken, verstellen } from './regeln.mjs';

const PROZESSE = 3;
if (process.argv[2] === '--teil') {
  const [datei, ab, bis, wer, stufen, ...stellen] = process.argv.slice(3);
  await rechnen(datei, Number(ab), Number(bis), wer, stufen.split(','), stellen);
  // Erst gehen, wenn alles übergeben ist, sonst fehlen am Ende Matches
  await new Promise((fertig) => process.stdout.write('', fertig));
  process.exit(0);
}

const angaben = process.argv.slice(2);
const wert = (name, sonst) => {
  const i = angaben.indexOf(name);
  return i < 0 ? sonst : angaben.splice(i, 2)[1];
};
const start = Number(wert('--ab', 0));
const stufen = wert('--stufe', 'mittel,schwer');
const anzahl = /^\d+$/.test(angaben[0] ?? '') ? Number(angaben.shift()) : 60;
const wer = angaben[0] && !angaben[0].includes('.') ? angaben.shift() : 'alle';
// Für Messreihen, bei denen nebenher weitergebaut wird: eine schon gepackte Fassung der Regeln
const paket = process.env.ARENA_REGELN ? { datei: process.env.ARENA_REGELN, weg: () => {} } : await regelnPacken();
let matches;
try {
  matches = (await Promise.all(Array.from({ length: PROZESSE }, (_, i) => new Promise((gut, schlecht) => {
    const grenzen = [i, i + 1].map((n) => String(start + Math.round((n * anzahl) / PROZESSE)));
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--teil', paket.datei, ...grenzen, wer, stufen, ...angaben], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d) => (text += d));
    p.on('close', (code) => (code ? schlecht(new Error(`Teil ${i + 1} ist abgebrochen.`)) : gut(text.split('\n').filter((z) => z.startsWith('{')).map((z) => JSON.parse(z)))));
  })))).flat();
} finally {
  await paket.weg();
}

const q = (l, p) => [...l].sort((a, b) => a - b)[Math.floor(l.length * p)];
const [runden, minuten] = [matches.map((m) => m.runden), matches.map((m) => m.minuten)];
const dauern = matches.flatMap((m) => m.kaempfe.map((k) => k.dauer));
const jeRunde = [];
for (const m of matches) for (const k of m.kaempfe) (jeRunde[k.runde] ??= []).push(k.dauer);
console.log(`${matches.length} Matches. Runden: meist ${q(runden, 0.1)} bis ${q(runden, 0.9)}, Mitte ${q(runden, 0.5)}. Dauer mit voller Vorbereitungszeit: meist ${q(minuten, 0.1).toFixed(1)} bis ${q(minuten, 0.9).toFixed(1)} Minuten, Mitte ${q(minuten, 0.5).toFixed(1)}`);
console.log(`Kampfdauer: meist ${q(dauern, 0.1).toFixed(0)} bis ${q(dauern, 0.9).toFixed(0)} s, Mitte ${q(dauern, 0.5).toFixed(0)} s. Je Runde: ${jeRunde.map((l, r) => (l ? `${r}: ${q(l, 0.5).toFixed(0)}` : '')).filter(Boolean).join(', ')}`);
const summe = (k) => matches.reduce((s, m) => s + m[k], 0);
console.log(`Stürze durch Ring oder Gaststar allein: ${((summe('ringTode') / summe('gefallen')) * 100).toFixed(1)} %. Übriges Gold je Spieler: ${Math.round(summe('gold') / matches.length / 8)}`);
console.log(`Je Match: ${(summe('gepflueckt') / matches.length).toFixed(0)}-mal gepflückt, ${(summe('portale') / matches.length).toFixed(0)}-mal durchs Portal`);
const tafel = (titel, namen) => {
  const topf = {};
  for (const m of matches) for (const s of m.spieler) for (const n of [namen(s, m)].flat()) {
    const t = (topf[n] ??= { n: 0, platz: 0, siege: 0, kaempfe: 0, gewonnen: 0, schaden: 0 });
    t.n++;
    t.platz += s.platz;
    if (s.platz === 1) t.siege++;
    for (const k of ['kaempfe', 'gewonnen', 'schaden']) t[k] += s[k];
  }
  console.log(`\n${titel}`);
  for (const [k, t] of Object.entries(topf).sort((a, b) => a[1].platz / a[1].n - b[1].platz / b[1].n)) {
    console.log(`  ${k.padEnd(24)} ${String(t.n).padStart(5)}-mal, Platz im Schnitt ${(t.platz / t.n).toFixed(2)}, Match gewonnen ${String(Math.round((t.siege / t.n) * 100)).padStart(3)} %, Kämpfe ${String(Math.round((t.gewonnen / t.kaempfe) * 100)).padStart(3)} %, Schaden je Kampf ${Math.round(t.schaden / t.kaempfe)}`);
  }
};
tafel('Klassen', (s) => s.klasse);
tafel('Champions', (s) => s.champion);
{
  // Gewonnene Kämpfe je Stufe und Abschnitt des Matchs
  const topf = {};
  const dazu = (l, k) => ((l[0] += k.sieg), l[1]++);
  for (const m of matches) for (const s of m.spieler) {
    const t = (topf[s.champion] ??= { alle: [0, 0], mittel: [0, 0], schwer: [0, 0], leicht: [0, 0], teile: [[0, 0], [0, 0], [0, 0]] });
    for (const k of m.kaempfe) {
      if (!k.teams.includes(s.team)) continue;
      const x = { sieg: Number(k.sieger === s.team) };
      dazu(t.alle, x), dazu(t[m.stufe], x), dazu(t.teile[k.runde <= 3 ? 0 : k.runde <= 8 ? 1 : 2], x);
    }
  }
  const p = ([a, n]) => (n ? ((100 * a) / n).toFixed(1) : '–').padStart(6);
  console.log(`\nGewonnene Kämpfe in Prozent\n  ${''.padEnd(12)}  alle  ${stufen.split(',').map((s) => s.padStart(6)).join(' ')}  Rd 1–3  Rd 4–8   ab 9`);
  for (const [c, t] of Object.entries(topf).sort((a, b) => b[1].alle[0] / b[1].alle[1] - a[1].alle[0] / a[1].alle[1])) console.log(`  ${c.padEnd(12)}${p(t.alle)}  ${stufen.split(',').map((s) => p(t[s])).join(' ')}  ${t.teile.map(p).join('  ')}`);
}
tafel('Gaststars', (s, m) => m.gaeste);
tafel('Augments', (s) => s.augments.map((id) => id.split('+')[0]));
tafel('Augments nach Stufe am Ende', (s) => s.augments.map((id) => `Stufe ${id.split('+')[1] ?? 1}`));
{
  const topf = {};
  for (const m of matches) for (const a of m.aufgaben) {
    const t = (topf[a.id] ??= { n: 0, lang: [] });
    t.n++;
    if (a.bis) t.lang.push(a.bis - a.ab + 1);
  }
  console.log('\nAufgaben');
  for (const [id, t] of Object.entries(topf)) console.log(`  ${id.padEnd(14)} ${String(t.n).padStart(5)}-mal genommen, ${Math.round((t.lang.length / t.n) * 100)} % geschafft, dafür meist ${t.lang.length ? `${q(t.lang, 0.1)} bis ${q(t.lang, 0.9)}, Mitte ${q(t.lang, 0.5)}` : '–'} Runden`);
  const wahl = {};
  for (const m of matches) for (const x of m.gewaehlt) wahl[x] = (wahl[x] ?? 0) + 1;
  console.log(`\nGewählt: ${Object.entries(wahl).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}`);
}
tafel('Items am Ende', (s) => s.items);

async function rechnen(datei, ab, bis, wer, stufen, stellen) {
  const regeln = await import(datei);
  verstellen(regeln, stellen);
  const { Match, ZEITEN, matchBelegung, championNach, augmentNach, CHAMPIONS } = regeln;
  // Wie mit einem Menschen am Tisch: Die Vorbereitung dauert immer bis zum Schluss
  ZEITEN.bereit = 99;
  for (let i = ab; i < bis; i++) {
    const stufe = stufen[i % stufen.length];
    const ich = wer === 'alle' ? CHAMPIONS[(i + Math.floor(i / CHAMPIONS.length)) % CHAMPIONS.length].id : championNach(wer).id;
    const belegung = matchBelegung(i * 7919 + 5, ich, null, stufe).map((b) => ({ ...b, steuerung: 'computer' }));
    const m = Match.neu({ startwert: i * 104729 + 3, belegung });
    const [aufgaben, gewaehlt] = [[], []];
    const angebote = {};
    const zahl = { ringTode: 0, gefallen: 0, gepflueckt: 0, portale: 0 };
    while (m.stand.phase !== 'ende' && m.stand.takt < 60 * 3600) {
      // Welche Karte ein Computer in Werkstatt und Geschenken nimmt, steht nur kurz im Angebot
      for (const s of m.stand.spieler) if (s.angebot) angebote[s.platz] = s.angebot;
      const { match, kampf } = m.schritt([]);
      for (const s of m.stand.spieler) {
        const a = angebote[s.platz];
        if (a && a !== s.angebot && a.art === 'werkstatt') gewaehlt.push(s.angebot?.art === 'abgeben' ? 'Werkstatt Umbau' : 'Werkstatt Platz');
        delete angebote[s.platz];
      }
      for (const x of match) {
        if (x.art === 'augment' && augmentNach(x.was).aufgabe) aufgaben.push({ id: x.was, platz: x.platz, ab: m.stand.runde, bis: 0 });
        else if (x.art === 'aufgabeErfuellt') aufgaben.find((a) => a.platz === x.platz && x.was.startsWith(a.id)).bis = m.stand.runde;
        else if (x.art === 'geschenkGenommen') gewaehlt.push(`Geschenk ${x.was}`);
      }
      for (const k of kampf) for (const e of k) {
        if (e.art === 'gefallen') {
          zahl.gefallen++;
          if (e.durch < 0) zahl.ringTode++;
        } else if (e.art === 'geerntet') zahl.gepflueckt++;
        else if (e.art === 'portalHinein') zahl.portale++;
      }
    }
    const { stand } = m;
    const kaempfe = stand.verlauf.flatMap((v) => v.kaempfe.map((k) => ({ runde: v.runde, dauer: k.dauer, teams: k.teams, sieger: k.sieger })));
    console.log(JSON.stringify({
      stufe, runden: stand.runde, minuten: stand.takt / 3600, kaempfe, gaeste: stand.gaeste, aufgaben, gewaehlt, ...zahl, gold: stand.spieler.reduce((s, x) => s + x.gold, 0),
      spieler: stand.spieler.map((s) => {
        const c = championNach(s.champion);
        const eigene = kaempfe.filter((k) => k.teams.includes(s.team));
        return {
          champion: s.champion, team: s.team, klasse: c.kampf.klasse, platz: stand.teams[s.team].platzierung, items: s.items, augments: s.augments,
          kaempfe: eigene.length, gewonnen: eigene.filter((k) => k.sieger === s.team).length, schaden: s.statistik.schaden,
        };
      }),
    }));
  }
}
