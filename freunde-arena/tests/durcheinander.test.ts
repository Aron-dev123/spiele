import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from '../src/daten/champions';
import type { Ausloesetaste } from '../src/daten/faehigkeiten';
import { ITEMS } from '../src/daten/items';
import { abstand } from '../src/regeln/geometrie';
import { hat } from '../src/regeln/kampf';
import { Match, type Matchbefehl, matchBelegung } from '../src/regeln/match';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';

const TASTEN: Ausloesetaste[] = ['q', 'w', 'e', 'r', 'd', 'f', '1', '2', '3', '4', '5', '6'];
const FERTIG = CHAMPIONS.filter((c) => c.status === 'freigegeben').map((c) => c.id);

/** Findet Zahlen, die keine mehr sind, und Felder ohne Wert. Beides ginge beim Speichern als JSON verloren. */
function kaputt(o: unknown, pfad: string): string[] {
  if (typeof o === 'number') return Number.isFinite(o) ? [] : [pfad];
  if (o === undefined) return [pfad];
  return o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => kaputt(v, `${pfad}.${k}`)) : [];
}

describe('Wildes Durcheinander', () => {
  // Jeder fertige Champion ist einmal dabei und bekommt von allen acht Plätzen ständig zufällige Befehle
  it.each(FERTIG)('%s: ganze Matches mit zufälligen Befehlen bleiben in den Regeln', (ich) => {
    const nr = FERTIG.indexOf(ich);
    const zufall = zufallAusStartwert(nr * 7919 + 11);
    const w = () => naechsteZahl(zufall);
    const aus = <T>(l: readonly T[]): T => l[Math.floor(w() * l.length)];
    const belegung = matchBelegung(nr * 31 + 7, ich, FERTIG[(nr + 3) % FERTIG.length]).map((b) => ({ ...b, steuerung: b.platz % 2 ? 'computer' as const : 'mensch' as const }));
    const m = Match.neu({ startwert: nr * 104729 + 3, belegung });
    const fehler = new Set<string>();
    const pruefe = (gut: boolean, was: string) => { if (!gut) fehler.add(was); };
    let kampftakte = 0;
    for (let n = 0; n < 60 * 60 * 9 && m.stand.phase !== 'ende'; n++) {
      const { phase } = m.stand;
      const befehle: Matchbefehl[] = [];
      for (const platz of [0, 2, 4, 6]) {
        if (w() > 0.09) continue;
        const k = m.kaempfe.find((x) => x.einheit(platz));
        const andere = k && aus(k.stand.einheiten);
        const ziel = andere && w() < 0.7 ? { x: andere.x + w() * 2 - 1, z: andere.z + w() * 2 - 1 } : { x: w() * 44 - 22, z: w() * 36 - 18 };
        befehle.push(aus<Matchbefehl>([
          { art: 'faehigkeit', einheit: platz, taste: aus(TASTEN), ziel },
          { art: 'faehigkeit', einheit: platz, taste: aus(TASTEN), ziel },
          { art: 'angreifen', einheit: platz, ziel: andere?.id ?? 104 },
          { art: 'bewegen', einheit: platz, ziel },
          { art: 'angriffsbewegung', einheit: platz, ziel },
          { art: 'pfluecken', einheit: platz, pflanze: Math.floor(w() * 8) },
          { art: 'portal', einheit: platz, portal: Math.floor(w() * 6) },
          { art: 'kaufen', platz, item: aus(ITEMS).id },
          { art: 'verkaufen', platz, fach: Math.floor(w() * 7) },
          { art: 'zuruecknehmen', platz },
          { art: 'nehmen', platz, wahl: Math.floor(w() * 4) },
          { art: 'neuWuerfeln', platz, karte: Math.floor(w() * 4) },
          { art: 'tuete', platz },
          { art: 'bereit', platz },
        ]));
      }
      m.schritt(befehle);
      if (phase !== 'kampf') continue;
      kampftakte++;
      for (const k of m.kaempfe) {
        if (kampftakte % 60 === 0) for (const p of kaputt(k.stand, 'stand')) fehler.add(p);
        for (const e of k.stand.einheiten) {
          pruefe(e.leben <= e.werte.leben + 0.01, `${e.champion} hat zu viel Leben`);
          pruefe(!hat(e, 'getragen') || k.stand.einheiten.some((t) => t.traegt?.ziel === e.id), `${e.champion} wird von niemandem getragen`);
          if (kampftakte % 10 === 0 && e.leben > 0 && !e.verschiebung && !hat(e, 'getragen')) {
            pruefe(abstand(e, k.navigation.naechsterFreierPunkt(e, 0)) < 0.12, `${e.champion} steckt in einer Mauer (${k.karte.id})`);
          }
        }
      }
      for (const s of m.stand.spieler) pruefe(s.gold >= 0 && s.items.length <= 6, `${s.champion}: Gold ${s.gold}, ${s.items.length} Items`);
    }
    expect([...fehler]).toEqual([]);
    expect(kampftakte).toBeGreaterThan(60 * 60);
  });
});
