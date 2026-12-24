import { describe, expect, it } from 'vitest';
import { CHAMPIONS, championNach } from '../src/daten/champions';
import { TASTEN, type Zustandsart } from '../src/daten/faehigkeiten';
import { Kontrolluhr } from '../src/spiel/kampf/kontrolle';
import { wirkungszeile } from '../src/spiel/oberflaeche/wirkungszeile';
import { kampf, weiter } from './hilfen';

const freunde = CHAMPIONS.filter((c) => c.status !== 'testfigur');

/** Alle Zustände, die eine Fähigkeit jemandem gibt. */
function zustaende(x: unknown, da: { zustand: Zustandsart; dauer: number }[] = []): { zustand: Zustandsart; dauer: number }[] {
  if (!x || typeof x !== 'object') return da;
  const w = x as { art?: string; zustand: Zustandsart; dauer: number };
  if (w.art === 'zustand') da.push(w);
  for (const y of Object.values(x)) zustaende(y, da);
  return da;
}

describe('Fähigkeiten sind spürbar', () => {
  it('Betäubungen halten mindestens eine gute Sekunde, höchstens zweieinhalb', () => {
    for (const c of freunde) for (const t of TASTEN) {
      for (const z of zustaende(c.kampf.faehigkeiten[t].bausteine)) {
        if (!['betaeubt', 'verwurzelt', 'verwirrt', 'heimwaerts', 'betoert'].includes(z.zustand)) continue;
        expect(z.dauer, `${c.name} ${t}: ${z.zustand}`).toBeGreaterThanOrEqual(1.25);
        expect(z.dauer, `${c.name} ${t}: ${z.zustand}`).toBeLessThanOrEqual(2.5);
      }
    }
  });

  it('Ultimates sind selten, Grundfähigkeiten brauchen ein paar Sekunden', () => {
    for (const c of freunde) {
      const { q, w, e, r } = c.kampf.faehigkeiten;
      expect(r.abklingzeit, c.name).toBeGreaterThanOrEqual(80);
      for (const f of [q, w, e]) expect(f.abklingzeit, `${c.name}: ${f.name}`).toBeGreaterThanOrEqual(4.5);
      // Was jemanden ganz aus dem Spiel nimmt, kommt nicht alle paar Sekunden
      for (const f of [q, w, e]) if (zustaende(f.bausteine).some((z) => ['betaeubt', 'verwurzelt', 'verwirrt', 'betoert'].includes(z.zustand))) expect(f.abklingzeit, `${c.name}: ${f.name}`).toBeGreaterThanOrEqual(12);
    }
  });
});

describe('Zahlen im Tooltip', () => {
  it('jede Fähigkeit, die etwas austeilt, nennt ihren Schaden', () => {
    for (const c of freunde) for (const t of TASTEN) {
      const f = c.kampf.faehigkeiten[t];
      const zeile = wirkungszeile(f, { ...c.kampf.werte, stufe: 1 });
      expect(zeile.includes('Schaden'), `${c.name} ${t}: ${zeile}`).toBe(JSON.stringify(f.bausteine).includes('"art":"schaden"'));
      expect(zeile).not.toMatch(/NaN|undefined/);
    }
  });

  it('rechnet mit Angriff und Stufe', () => {
    const f = championNach('robin').kampf.faehigkeiten.w;
    const zahl = (angriff: number, stufe: number) => Number(/Schaden (\d+)/.exec(wirkungszeile(f, { angriff, macht: 0, leben: 2000, stufe }))![1]);
    expect(zahl(100, 1)).toBeGreaterThan(zahl(50, 1));
    expect(zahl(100, 10)).toBeGreaterThan(zahl(100, 1));
    expect(wirkungszeile(f, { angriff: 100, macht: 0, leben: 2000, stufe: 1 })).toMatch(/Verwirrt 1,75 s$/);
  });
});

describe('Ablaufende Balken', () => {
  it('beginnt voll, läuft auf null und beginnt bei einer neuen Betäubung von vorn', () => {
    const s = kampf([[0, 'kaempfer', 0, 0], [2, 'kaempfer', 3, 0]]);
    const e = s.stand.einheiten[1];
    const uhr = new Kontrolluhr();
    expect(uhr.ablesen(e, s.stand.takt)).toBe(false);
    expect(uhr.art).toBeNull();
    e.zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 60, staerke: 1, von: 0 });
    expect(uhr.ablesen(e, s.stand.takt)).toBe(true);
    expect(uhr).toMatchObject({ art: 'betaeubt', anteil: 1, ganz: true });
    weiter(s, 0.5);
    expect(uhr.ablesen(e, s.stand.takt)).toBe(false);
    expect(uhr.anteil).toBeCloseTo(0.5, 1);
    e.zustaende.push({ art: 'betaeubt', bis: s.stand.takt + 90, staerke: 1, von: 1 });
    uhr.ablesen(e, s.stand.takt);
    expect(uhr.anteil).toBe(1);
    weiter(s, 1.6);
    uhr.ablesen(e, s.stand.takt);
    expect(uhr.art).toBeNull();
  });

  it('Festhalten nimmt nicht alles, Betäuben schon', () => {
    const s = kampf([[0, 'kaempfer', 0, 0], [2, 'kaempfer', 3, 0]]);
    const e = s.stand.einheiten[1];
    const uhr = new Kontrolluhr();
    e.zustaende.push({ art: 'verwurzelt', bis: s.stand.takt + 60, staerke: 1, von: 0 });
    uhr.ablesen(e, s.stand.takt);
    expect(uhr).toMatchObject({ text: 'Festgehalten', ganz: false });
  });
});
