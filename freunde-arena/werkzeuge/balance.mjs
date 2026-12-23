// Lässt Computer gegen Computer kämpfen, ohne Grafik und so schnell wie möglich.
// Aufruf:  npm run balance            (200 Kämpfe je Paarung)
//          npm run balance -- 1000
//          npm run balance -- 400 aron            (Champion spielt anstelle seiner Testklasse)
//          npm run balance -- 400 adi-hue=tank    (Champion spielt anstelle einer anderen Klasse)
import { createServer } from 'vite';

const jePaarung = Number(process.argv[2] ?? 200);
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { Simulation } = await vite.ssrLoadModule('/src/regeln/simulation.ts');
const { championNach } = await vite.ssrLoadModule('/src/daten/champions/index.ts');
const FIGUREN = { magier: 'test-magier', kaempfer: 'test-kaempfer', schuetze: 'test-schuetze', tank: 'test-tank' };
const KLASSEN = Object.keys(FIGUREN);
for (const angabe of process.argv.slice(3)) {
  const [id, klasse = championNach(id).kampf.klasse] = angabe.split('=');
  if (!(klasse in FIGUREN)) throw new Error(`Für ${id} bitte sagen, wen er ersetzt, zum Beispiel ${id}=kaempfer.`);
  FIGUREN[klasse] = id;
}
console.log(`Es kämpfen: ${KLASSEN.map((k) => `${k} ${championNach(FIGUREN[k]).status === 'testfigur' ? '(Testklasse)' : FIGUREN[k]}`).join(', ')}`);

const neu = () => Object.fromEntries(KLASSEN.map((k) => [k, { kaempfe: 0, siege: 0, schaden: 0, erlitten: 0, kills: 0 }]));
const gesamt = neu();
const paarungen = [];
const dauern = [];
let belebt = 0;
let ohneEnde = 0;
let erstesTeam = 0;
for (const [team, gegner] of [
  [['magier', 'kaempfer'], ['schuetze', 'tank']],
  [['magier', 'schuetze'], ['kaempfer', 'tank']],
  [['magier', 'tank'], ['kaempfer', 'schuetze']],
]) {
  let siege = 0;
  for (let i = 0; i < jePaarung; i++) {
    // Seiten und Plätze tauschen, damit keine Reihenfolge bevorzugt wird
    const [a, b] = i % 2 ? [gegner, team] : [team, gegner];
    const klassen = i % 4 < 2 ? [...a, ...b] : [a[1], a[0], b[1], b[0]];
    const s = Simulation.neu({
      startwert: i * 7919 + 13, karte: 'herbsthof',
      belegung: klassen.map((k, platz) => ({ platz, champion: FIGUREN[k], steuerung: 'computer' })),
    });
    while (s.stand.kampf.phase !== 'vorbei' && s.stand.takt < 60 * 240) {
      for (const e of s.schritt([])) if (e.art === 'belebt') belebt++;
    }
    if (s.stand.kampf.phase !== 'vorbei') {
      ohneEnde++;
      continue;
    }
    dauern.push(s.stand.takt / 60);
    if (s.stand.kampf.sieger === 0) erstesTeam++;
    s.stand.einheiten.forEach((e, n) => {
      const g = gesamt[klassen[n]];
      const sieg = e.team === s.stand.kampf.sieger;
      g.kaempfe++;
      if (sieg) g.siege++;
      for (const k of ['schaden', 'erlitten', 'kills']) g[k] += e.statistik[k];
      if (sieg && klassen[n] === 'magier') siege++;
    });
  }
  paarungen.push([`${team.join(' + ')}  gegen  ${gegner.join(' + ')}`, `${Math.round((siege / jePaarung) * 100)} %`]);
}
dauern.sort((x, y) => x - y);
console.log('\nSiege der linken Seite je Paarung');
for (const [n, w] of paarungen) console.log(`  ${n.padEnd(48)} ${w}`);
console.log('\nKlasse      Siege   Schaden  Erlitten  Kills je Kampf');
for (const [k, g] of Object.entries(gesamt)) {
  const m = (x) => Math.round(x / g.kaempfe);
  console.log(`${k.padEnd(10)} ${`${Math.round((g.siege / g.kaempfe) * 100)} %`.padStart(6)} ${String(m(g.schaden)).padStart(9)} ${String(m(g.erlitten)).padStart(9)} ${(g.kills / g.kaempfe).toFixed(2).padStart(8)}`);
}
const q = (p) => dauern[Math.floor(dauern.length * p)].toFixed(0);
console.log(`\nKampfdauer: meist ${q(0.1)} bis ${q(0.9)} s, Mitte ${q(0.5)} s. Wiederbelebungen je Kampf: ${(belebt / dauern.length).toFixed(2)}. Ohne Ende: ${ohneEnde}`);
console.log(`Team auf den ersten Plätzen gewinnt ${((erstesTeam / dauern.length) * 100).toFixed(1)} % (fair wären 50 %)`);
await vite.close();
