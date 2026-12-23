// Lässt ganze Matches ohne Grafik laufen und misst Runden, Dauer und Siegquoten.
// Aufruf:  npm run matches                  (60 Matches)
//          npm run matches -- 200
//          npm run matches -- 60 robin      (Robin ist in jedem Match dabei, sonst Aron)
// Rechnet in drei Prozessen gleichzeitig. Das Ergebnis hängt nicht davon ab, wie sie sich die Arbeit teilen.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROZESSE = 3;
const teil = process.argv.indexOf('--teil');
if (teil > 0) {
  const [ab, bis, wer] = process.argv.slice(teil + 1);
  await rechnen(Number(ab), Number(bis), wer);
  process.exit(0);
}

const anzahl = Number(process.argv[2] ?? 60);
const wer = process.argv[3] ?? 'aron';
const matches = (await Promise.all(Array.from({ length: PROZESSE }, (_, i) => new Promise((gut, schlecht) => {
  const grenzen = [i, i + 1].map((n) => String(Math.round((n * anzahl) / PROZESSE)));
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--teil', ...grenzen, wer], { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  p.stdout.on('data', (d) => (text += d));
  p.on('close', (code) => (code ? schlecht(new Error(`Teil ${i + 1} ist abgebrochen.`)) : gut(text.split('\n').filter((z) => z.startsWith('{')).map((z) => JSON.parse(z)))));
})))).flat();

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
tafel('Champions', (s) => (s.fertig ? s.champion : []));
tafel('Gaststars', (s, m) => m.gaeste);
tafel('Augments', (s) => s.augments);
tafel('Items am Ende', (s) => s.items);

async function rechnen(ab, bis, champion) {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false }, appType: 'custom', logLevel: 'error' });
  const { Match, ZEITEN, matchBelegung } = await vite.ssrLoadModule('/src/regeln/match.ts');
  const { championNach } = await vite.ssrLoadModule('/src/daten/champions/index.ts');
  // Wie mit einem Menschen am Tisch: Die Vorbereitung dauert immer bis zum Schluss
  ZEITEN.bereit = 99;
  for (let i = ab; i < bis; i++) {
    const belegung = matchBelegung(i * 7919 + 5, championNach(champion).id, null).map((b) => ({ ...b, steuerung: 'computer' }));
    const m = Match.neu({ startwert: i * 104729 + 3, belegung });
    const zahl = { ringTode: 0, gefallen: 0, gepflueckt: 0, portale: 0 };
    while (m.stand.phase !== 'ende' && m.stand.takt < 60 * 3600) {
      for (const k of m.schritt([]).kampf) for (const e of k) {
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
      runden: stand.runde, minuten: stand.takt / 3600, kaempfe, gaeste: stand.gaeste, ...zahl, gold: stand.spieler.reduce((s, x) => s + x.gold, 0),
      spieler: stand.spieler.map((s) => {
        const c = championNach(s.champion);
        const eigene = kaempfe.filter((k) => k.teams.includes(s.team));
        return {
          champion: s.champion, fertig: c.status !== 'testfigur', klasse: c.kampf.klasse, platz: stand.teams[s.team].platzierung, items: s.items, augments: s.augments,
          kaempfe: eigene.length, gewonnen: eigene.filter((k) => k.sieger === s.team).length, schaden: s.statistik.schaden,
        };
      }),
    }));
  }
  await vite.close();
}
