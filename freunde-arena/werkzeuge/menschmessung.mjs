// Misst, wie ein durchschnittlicher Mensch gegen die Computer abschneidet. Platz 0 überlegt langsamer als sie, zielt
// ungenau, weicht nicht aus, klickt jedes vierte Mal daneben und kauft, was unter „Empfohlen“ steht.
// Aufruf:  npm run mensch                       (240 Matches auf Mittel, etwa 40 Sekunden)
//          npm run mensch -- 400 leicht
//          npm run mensch -- 400 mittel --ab 5000 mittel.zoegern=0.2 robin.werte.leben*1.1
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { regelnPacken, verstellen } from './regeln.mjs';

const ABSCHNITTE = [['Runde 1 bis 3', 3], ['Runde 4 bis 8', 8], ['ab Runde 9', 99]];
if (process.argv[2] === '--teil') {
  const [datei, ab, bis, stufe, ...stellen] = process.argv.slice(3);
  await spielen(datei, Number(ab), Number(bis), stufe, stellen);
  await new Promise((fertig) => process.stdout.write('', fertig));
  process.exit(0);
}

const angaben = process.argv.slice(2);
const bei = angaben.indexOf('--ab');
const start = bei < 0 ? 0 : Number(angaben.splice(bei, 2)[1]);
const anzahl = /^\d+$/.test(angaben[0] ?? '') ? Number(angaben.shift()) : 240;
const stufe = angaben[0] && !angaben[0].includes('.') ? angaben.shift() : 'mittel';
const paket = process.env.ARENA_REGELN ? { datei: process.env.ARENA_REGELN, weg: () => {} } : await regelnPacken();
const PROZESSE = Math.max(1, availableParallelism() - 1);
let matches;
try {
  matches = (await Promise.all(Array.from({ length: PROZESSE }, (_, i) => new Promise((gut, schlecht) => {
    const grenzen = [i, i + 1].map((n) => String(start + Math.round((n * anzahl) / PROZESSE)));
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--teil', paket.datei, ...grenzen, stufe, ...angaben], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d) => (text += d));
    p.on('close', (code) => (code ? schlecht(new Error(`Teil ${i + 1} ist abgebrochen.`)) : gut(text.split('\n').filter(Boolean).map((z) => JSON.parse(z)))));
  })))).flat();
} finally {
  await paket.weg();
}

const mittel = (l) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length);
const kaempfe = matches.flatMap((m) => m.kaempfe.map((k) => ({ ...k, freund: m.freund })));
const quote = (l) => `${(100 * mittel(l.map((k) => Number(k.sieg)))).toFixed(0)} %`;
console.log(`Auf „${stufe}“ gewinnt der simulierte Mensch ${quote(kaempfe)} von ${kaempfe.length} Kämpfen. Platz 1 bis 4: ${[1, 2, 3, 4].map((n) => matches.filter((m) => m.platz === n).length).join(', ')}`);
ABSCHNITTE.forEach(([name, bis], i) => {
  const l = kaempfe.filter((k) => k.runde <= bis && k.runde > (ABSCHNITTE[i - 1]?.[1] ?? 0));
  if (l.length) console.log(`  ${name.padEnd(14)} ${quote(l).padStart(5)}  Kampf ${mittel(l.map((k) => k.dauer)).toFixed(0)} s, sein Schaden ${mittel(l.map((k) => k.schaden)).toFixed(0)}, Leben der Gegner ${mittel(l.map((k) => k.gegnerleben)).toFixed(0)}, vom ersten Treffer bis zum Tod ${mittel(l.flatMap((k) => k.haltbar)).toFixed(1)} s`);
});
const freunde = [...new Set(kaempfe.map((k) => k.freund))].map((f) => kaempfe.filter((k) => k.freund === f)).sort((a, b) => mittel(b.map((k) => Number(k.sieg))) - mittel(a.map((k) => Number(k.sieg))));
console.log(`  je Freund: ${freunde.map((l) => `${l[0].freund} ${quote(l)}`).join(', ')}`);

async function spielen(datei, ab, bis, stufe, stellen) {
  const regeln = await import(datei);
  verstellen(regeln, stellen);
  const { Match, ZEITEN, RUCKSACK, CHAMPIONS, championNach, empfehlungen, itemNach, matchBelegung, sichtbarFuer } = regeln;
  ZEITEN.bereit = 99;
  for (let i = ab; i < bis; i++) {
    let z = i * 7 + 13;
    const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
    const daneben = (weit) => (zufall() + zufall() - 1) * weit;
    const freund = CHAMPIONS[i % CHAMPIONS.length].id;
    const { faehigkeiten } = championNach(freund).kampf;
    const m = Match.neu({ startwert: i * 104729 + 3, belegung: matchBelegung(i * 7919 + 5, freund, null, stufe) });
    const kaempfe = [];
    let [denktAb, zuletzt, getroffen, haltbar] = [0, { x: 0, z: 0 }, {}, []];

    const einkaufen = (s) => {
      if (s.angebot) return { art: 'nehmen', platz: 0, wahl: Math.floor(zufall() * s.angebot.ids.length) };
      if (m.stand.phase !== 'vorbereitung' || m.stand.takt % 30) return null;
      const item = empfehlungen(championNach(freund)).find((id) => !s.items.includes(id) && itemNach(id).preis <= s.gold);
      return item && s.items.length < RUCKSACK ? { art: 'kaufen', platz: 0, item } : { art: 'bereit', platz: 0 };
    };
    const kaempfen = (k) => {
      const e = k?.einheit(0);
      if (!e || e.gefallen !== null || k.stand.kampf.phase !== 'laeuft' || m.stand.takt < denktAb) return null;
      denktAb = m.stand.takt + 18 + Math.floor(zufall() * 18);
      const weit = (g) => Math.hypot(g.x - e.x, g.z - e.z);
      const g = k.stand.einheiten.filter((u) => u.team !== e.team && u.gefallen === null && sichtbarFuer(k.stand, e.team, u)).sort((a, b) => weit(a) - weit(b))[0];
      const partner = k.stand.einheiten.find((u) => u.team === e.team && u.platz !== 0);
      if (partner && partner.gefallen !== null && !partner.belebt && (!g || weit(g) > 5)) return { art: 'bewegen', einheit: 0, ziel: { x: partner.x, z: partner.z } };
      if (!g) return { art: 'angriffsbewegung', einheit: 0, ziel: zuletzt };
      zuletzt = { x: g.x, z: g.z };
      const taste = ['r', 'q', 'w', 'e'].find((t) => k.stand.takt >= e.bereitAb[t] && e.mana >= faehigkeiten[t].kosten && weit(g) < faehigkeiten[t].computer.weite + 0.5);
      if (taste && zufall() < 0.5) return { art: 'faehigkeit', einheit: 0, taste, ziel: { x: g.x + daneben(1.1), z: g.z + daneben(1.1) } };
      if (zufall() < 0.25) return { art: 'bewegen', einheit: 0, ziel: { x: g.x + daneben(2.2), z: g.z + daneben(2.2) } };
      return { art: 'angreifen', einheit: 0, ziel: g.id };
    };

    while (m.stand.phase !== 'ende' && m.stand.takt < 60 * 3600 && m.stand.teams[0].platzierung === null) {
      const meiner = m.stand.phase === 'kampf' ? m.kaempfe.find((k) => k.stand.einheiten.some((e) => e.platz === 0)) : undefined;
      const befehl = m.stand.phase === 'kampf' ? kaempfen(meiner) : einkaufen(m.stand.spieler[0]);
      m.schritt(befehl ? [befehl] : []);
      if (!meiner) continue;
      for (const e of meiner.stand.einheiten) {
        if (getroffen[e.id] === undefined && e.gefallen === null && e.leben < e.werte.leben * 0.97) getroffen[e.id] = meiner.stand.takt;
        if (e.gefallen !== null && getroffen[e.id] > 0) {
          haltbar.push((e.gefallen - getroffen[e.id]) / 60);
          getroffen[e.id] = -1;
        }
      }
      if (m.stand.phase === 'kampf') continue;
      const { einheiten, kampf } = meiner.stand;
      const gegner = einheiten.filter((e) => e.team !== 0);
      kaempfe.push({ runde: m.stand.runde, sieg: kampf.sieger === 0, dauer: (kampf.seit - kampf.beginn) / 60, schaden: meiner.einheit(0).statistik.schaden, gegnerleben: gegner.reduce((s, e) => s + e.werte.leben, 0) / gegner.length, haltbar });
      [getroffen, haltbar] = [{}, []];
    }
    console.log(JSON.stringify({ freund, platz: m.stand.teams[0].platzierung ?? 1, kaempfe }));
  }
}
