import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHAMPIONS, alleChampionsPruefen, championNach } from '../src/daten/champions';
import { championPruefen } from '../src/daten/champions/typen';
import { naechsteZahl, zufallAusStartwert } from '../src/regeln/zufall';

describe('Championdateien', () => {
  it('enthalten alle 13 Freunde in der gewünschten Reihenfolge', () => {
    expect(CHAMPIONS.map((c) => c.name)).toEqual([
      'Aron', 'Robin', 'Meggl', 'Adi Hü', 'Bastü', 'Cedi', 'Julian', 'Heiko', 'Joel', 'Kev', 'Chiggi', 'J',
      'Tim München Master',
    ]);
  });

  it('sind fehlerfrei', () => expect(alleChampionsPruefen()).toEqual([]));

  it('melden Fehler verständlich', () => {
    const c = structuredClone(championNach('aron'));
    c.status = 'freigegeben';
    c.figur.zubehoer.push('Knight_Cape');
    c.kampf.faehigkeiten.r.kosten = 5000;
    const text = championPruefen(c).join('\n');
    expect(text).toContain('Knight_Cape');
    expect(text).toContain('kostet mehr Mana');
    expect(text).toContain('titel');
    expect(text).toContain('drei Sprüche');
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
