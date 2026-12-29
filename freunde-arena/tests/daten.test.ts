import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUGMENTS, alleAugmentsPruefen } from '../src/daten/augments';
import { CHAMPIONS, alleChampionsPruefen, championNach } from '../src/daten/champions';
import { championPruefen } from '../src/daten/champions/typen';
import type { Baustein } from '../src/daten/faehigkeiten';
import { GAESTE, alleGaestePruefen } from '../src/daten/gaeste';
import { ITEMS, alleItemsPruefen } from '../src/daten/items';
import { ZAUBER } from '../src/daten/zauber';
import { GASTFIGUREN } from '../src/spiel/aussehen/gaeste';
import { FLAECHENTON, GESCHOSSTON } from '../src/spiel/ton/klaenge';
import { FLAECHENBILDER } from '../src/spiel/kampf/effekte';
import { GESCHENKE, WERKSTATT } from '../src/daten/geschenke';
import { STILE } from '../src/spiel/kampf/geschosse';
import { SYMBOLNAMEN } from '../src/spiel/oberflaeche/symbole';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';

describe('Championdateien', () => {
  it('enthalten alle 14 Freunde in der gewünschten Reihenfolge', () => {
    expect(CHAMPIONS.map((c) => c.name)).toEqual([
      'Aron', 'Robin', 'Kusi', 'Adi Hü', 'Bastü', 'Cedi', 'Julian', 'Heiko', 'Joel', 'Kev', 'Chiggi', 'Janik',
      'Tim München Master', 'Janko',
    ]);
  });

  it('sind fehlerfrei', () => expect(alleChampionsPruefen()).toEqual([]));

  it('haben je ein gemaltes Porträt samt Beschreibung zum Nachmalen', () => {
    const wurzel = path.resolve(import.meta.dirname, '..');
    const ids = CHAMPIONS.map((c) => c.id).sort();
    const { stil, freunde } = JSON.parse(fs.readFileSync(path.join(wurzel, 'werkzeuge/portraets/beschreibungen.json'), 'utf8'));
    expect(Object.keys(freunde).sort()).toEqual(ids);
    expect(stil).toContain('{figur}');
    expect(stil).toContain('{hintergrund}');
    const ordner = path.join(wurzel, 'src/bilder/portraets');
    expect(fs.readdirSync(ordner).sort()).toEqual(ids.flatMap((id) => [`${id}.webp`, `${id}-klein.webp`]).sort());
    // Alle stecken in der einen Spieldatei, deshalb dürfen sie nicht groß werden
    for (const id of ids) expect(fs.statSync(path.join(ordner, `${id}.webp`)).size, id).toBeLessThan(60_000);
  });

  it('melden Fehler verständlich', () => {
    const c = structuredClone(championNach('aron'));
    Object.assign(c, { titel: null, sprueche: [] });
    c.figur.zubehoer.push('Knight_Cape');
    c.kampf.faehigkeiten.r.kosten = 5000;
    const text = championPruefen(c).join('\n');
    expect(text).toContain('Knight_Cape');
    expect(text).toContain('kostet mehr Mana');
    expect(text).toContain('titel');
    expect(text).toContain('drei Sprüche');
  });
});

/** Hat jeder Baustein der Fähigkeit sein Bild und seinen Klang? */
function bausteineGezeichnet(woher: string, bausteine: readonly Baustein[]): void {
  const flaecheDa = (bild: string) => {
    expect(FLAECHENBILDER, woher).toContain(bild);
    expect(Object.keys(FLAECHENTON), woher).toContain(bild);
  };
  for (const b of bausteine) {
    if (b.art === 'geschoss') for (const bild of [b.bild, ...(b.trumpf ? [b.trumpf.bild] : [])]) for (const o of [STILE, GESCHOSSTON]) expect(Object.keys(o), woher).toContain(bild);
    const flaeche = b.art === 'flaeche' ? b : b.art === 'sprung' ? b.landung : b.art === 'spur' || b.art === 'huepfer' ? b.flaeche : b.art === 'packen' ? b.wurf.landung : b.art === 'runde' || b.art === 'abschluss' ? b.ziel : undefined;
    if (flaeche) flaecheDa(flaeche.bild);
  }
}

describe('Items, Augments und Gaststars', () => {
  it('sind fehlerfrei', () => expect([...alleItemsPruefen(), ...alleAugmentsPruefen(), ...alleGaestePruefen()]).toEqual([]));

  it('haben Symbole, Bilder und Klänge', () => {
    for (const t of [...ITEMS, ...AUGMENTS, ...GESCHENKE, ...WERKSTATT]) expect(SYMBOLNAMEN, t.name).toContain(t.symbol);
    for (const i of ITEMS) if (i.aktiv) bausteineGezeichnet(i.name, i.aktiv.bausteine);
    for (const z of Object.values(ZAUBER)) {
      expect(SYMBOLNAMEN, z.name).toContain(z.symbol);
      bausteineGezeichnet(z.name, z.bausteine);
    }
    for (const g of GAESTE) {
      expect(Object.keys(GASTFIGUREN), g.name).toContain(g.id);
      if (!g.auftritt || g.auftritt.ort === 'alle') continue;
      expect(FLAECHENBILDER, g.name).toContain(g.auftritt.flaeche.bild);
      expect(Object.keys(FLAECHENTON), g.name).toContain(g.auftritt.flaeche.bild);
    }
  });
});

describe('Bilder zu den Fähigkeiten', () => {
  it('gibt es für jedes Symbol, jedes Geschoss und jede Fläche', () => {
    for (const { name, kampf } of CHAMPIONS) {
      expect(SYMBOLNAMEN, name).toContain(kampf.passive.symbol);
      if (kampf.angriffsbild) expect(Object.keys(STILE), name).toContain(kampf.angriffsbild);
      for (const [t, f] of [...Object.entries(kampf.faehigkeiten), ...Object.entries(kampf.verwandelt ?? {})]) {
        expect(SYMBOLNAMEN, `${name} ${t}`).toContain(f.symbol);
        bausteineGezeichnet(`${name} ${t}`, f.bausteine);
      }
    }
  });
});

describe('Passive', () => {
  it('hat jeder Freund, und jeder eine andere', () => {
    const passive = CHAMPIONS.map(({ kampf }) => kampf.passive);
    expect(CHAMPIONS).toHaveLength(14);
    for (const { name, kampf } of CHAMPIONS) {
      expect(kampf.passive.name.length, name).toBeGreaterThan(3);
      expect(kampf.passive.text.length, name).toBeGreaterThan(40);
    }
    for (const was of ['art', 'name', 'symbol'] as const) expect(new Set(passive.map((p) => p[was])).size, was).toBe(CHAMPIONS.length);
  });
});

describe('Trennung von Regeln und Darstellung', () => {
  it('lädt in Regeln und Daten weder Grafik noch Browser und nutzt keinen fremden Zufall', () => {
    const dateien = ['src/regeln', 'src/daten'].flatMap((o) =>
      (fs.readdirSync(o, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => path.join(o, f)),
    );
    expect(dateien.length).toBeGreaterThan(10);
    for (const f of dateien) {
      const text = fs.readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/from '(three|.*\/spiel\/)/);
      expect(text, f).not.toMatch(/Math\.random|Date\.now|performance\.|window\.|document\./);
    }
  });
});

describe('Zufall', () => {
  it('ist wiederholbar und gleichmäßig verteilt', () => {
    const a = zufallAusStartwert(123);
    const b = zufallAusStartwert(123);
    let summe = 0;
    for (let i = 0; i < 20000; i++) {
      const x = naechsteZahl(a);
      expect(x).toBe(naechsteZahl(b));
      summe += x;
    }
    expect(summe / 20000).toBeCloseTo(0.5, 1);
  });
});
