// Lässt ganze Matches ohne Grafik laufen und misst Runden, Dauer und Siegquoten.
// Aufruf:  npm run matches            (60 Matches)
//          npm run matches -- 200
import { createServer } from 'vite';

const anzahl = Number(process.argv[2] ?? 60);
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { Match, ZEITEN, matchBelegung } = await vite.ssrLoadModule('/src/regeln/match.ts');
const { championNach } = await vite.ssrLoadModule('/src/daten/champions/index.ts');

// Wie mit einem Menschen am Tisch: Die Vorbereitung dauert immer bis zum Schluss
ZEITEN.bereit = 99;

const runden = [];
const minuten = [];
const kampfdauer = [];
const jeRunde = [];
const klassen = {};
const champions = {};
const augments = {};
const items = {};
let ringTode = 0;
let gefallen = 0;
let gold = 0;
const zaehlen = (topf, was, platz) => {
  const t = (topf[was] ??= { n: 0, summe: 0, siege: 0 });
  t.n++;
  t.summe += platz;
  if (platz === 1) t.siege++;
};
for (let i = 0; i < anzahl; i++) {
  const belegung = matchBelegung(i * 7919 + 5, championNach('aron').id, null).map((b) => ({ ...b, steuerung: 'computer' }));
  const m = Match.neu({ startwert: i * 104729 + 3, karte: 'herbsthof', belegung });
  while (m.stand.phase !== 'ende' && m.stand.takt < 60 * 3600) {
    for (const k of m.schritt([]).kampf) for (const e of k) if (e.art === 'gefallen') {
      gefallen++;
      if (e.durch < 0) ringTode++;
    }
  }
  runden.push(m.stand.runde);
  minuten.push(m.stand.takt / 3600);
  for (const v of m.stand.verlauf) for (const k of v.kaempfe) {
    kampfdauer.push(k.dauer);
    (jeRunde[v.runde] ??= []).push(k.dauer);
  }
  for (const s of m.stand.spieler) {
    const platz = m.stand.teams[s.team].platzierung;
    zaehlen(klassen, championNach(s.champion).kampf.klasse, platz);
    if (championNach(s.champion).status !== 'testfigur') zaehlen(champions, s.champion, platz);
    for (const a of s.augments) zaehlen(augments, a, platz);
    for (const x of s.items) zaehlen(items, x, platz);
    gold += s.gold;
  }
}
const sortiert = (l) => [...l].sort((a, b) => a - b);
const q = (l, p) => sortiert(l)[Math.floor(l.length * p)];
console.log(`${anzahl} Matches. Runden: meist ${q(runden, 0.1)} bis ${q(runden, 0.9)}, Mitte ${q(runden, 0.5)}. Dauer mit voller Vorbereitungszeit: meist ${q(minuten, 0.1).toFixed(1)} bis ${q(minuten, 0.9).toFixed(1)} Minuten, Mitte ${q(minuten, 0.5).toFixed(1)}`);
console.log(`Kampfdauer: meist ${q(kampfdauer, 0.1).toFixed(0)} bis ${q(kampfdauer, 0.9).toFixed(0)} s, Mitte ${q(kampfdauer, 0.5).toFixed(0)} s. Je Runde: ${jeRunde.map((l, r) => (l ? `${r}: ${q(l, 0.5).toFixed(0)}` : '')).filter(Boolean).join(', ')}`);
console.log(`Stürze durch Ring oder Gaststar allein: ${((ringTode / gefallen) * 100).toFixed(1)} %. Übriges Gold je Spieler: ${Math.round(gold / anzahl / 8)}`);
const tafel = (titel, topf) => {
  console.log(`\n${titel}`);
  for (const [k, t] of Object.entries(topf).sort((a, b) => a[1].summe / a[1].n - b[1].summe / b[1].n)) {
    console.log(`  ${k.padEnd(22)} ${String(t.n).padStart(5)}-mal, Platz im Schnitt ${(t.summe / t.n).toFixed(2)}, gewonnen ${Math.round((t.siege / t.n) * 100)} %`);
  }
};
tafel('Klassen', klassen);
tafel('Champions', champions);
tafel('Augments', augments);
tafel('Items am Ende', items);
await vite.close();
