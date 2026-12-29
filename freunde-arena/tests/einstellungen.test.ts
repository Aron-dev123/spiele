import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type Einstellungen, STANDARD, einstellungenLaden, einstellungenSpeichern, tasteBelegen, zauberTauschen, zauberreihe,
} from '../src/spiel/einstellungen';

const neu = (): Einstellungen => structuredClone(STANDARD);
/** Husch-Taste, Fersengeld-Taste und die Plätze in der Leiste von links nach rechts. */
const zauber = (e: Einstellungen) => [e.tasten.d, e.tasten.f, zauberreihe(e).join('')];

const speicher = new Map<string, string>();
const gespeichert = (roh: unknown) => speicher.set('freunde-arena-einstellungen', JSON.stringify(roh));

beforeEach(() => {
  speicher.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w) });
});
afterEach(() => vi.unstubAllGlobals());

describe('D und F tauschen', () => {
  it('lässt ohne Tausch alles wie bisher', () => {
    expect(zauber(neu())).toEqual(['D', 'F', 'df']);
    expect(zauber(einstellungenLaden())).toEqual(['D', 'F', 'df']);
  });

  it('tauscht Taste und Platz und wieder zurück, ohne andere Tasten anzufassen', () => {
    const e = neu();
    zauberTauschen(e);
    expect(zauber(e)).toEqual(['F', 'D', 'fd']);
    expect({ ...e.tasten, d: 'D', f: 'F' }).toEqual(STANDARD.tasten);
    zauberTauschen(e);
    expect(e).toEqual(STANDARD);
  });

  it('tauscht auch eigene Tasten', () => {
    const e = neu();
    tasteBelegen(e, 'd', 'T');
    tasteBelegen(e, 'f', 'G');
    zauberTauschen(e);
    expect(zauber(e)).toEqual(['G', 'T', 'fd']);
    zauberTauschen(e);
    expect(zauber(e)).toEqual(['T', 'G', 'df']);
  });

  it('kommt damit zurecht, dass D für etwas anderes vergeben ist', () => {
    const e = neu();
    tasteBelegen(e, 'q', 'D');
    zauberTauschen(e);
    expect([...zauber(e), e.tasten.q]).toEqual(['F', 'Q', 'fd', 'D']);
    zauberTauschen(e);
    expect([...zauber(e), e.tasten.q]).toEqual(['Q', 'F', 'df', 'D']);
  });

  it('zieht die Leiste mit, wenn jemand D und F in der Tastenliste tauscht', () => {
    const e = neu();
    tasteBelegen(e, 'd', 'F');
    expect(zauber(e)).toEqual(['F', 'D', 'fd']);
    tasteBelegen(e, 'f', 'F');
    expect(zauber(e)).toEqual(['D', 'F', 'df']);
  });

  it('bleibt gespeichert, mit Standardtasten wie mit eigenen', () => {
    for (const [d, f] of [['D', 'F'], ['T', 'G']]) {
      const e = neu();
      tasteBelegen(e, 'd', d);
      tasteBelegen(e, 'f', f);
      zauberTauschen(e);
      einstellungenSpeichern(e);
      expect(einstellungenLaden()).toEqual(e);
      zauberTauschen(e);
      einstellungenSpeichern(e);
      expect(einstellungenLaden()).toEqual(e);
    }
  });

  it('liest alte Einstellungen ohne den Tausch', () => {
    gespeichert({ tasten: { d: 'T', f: 'G' } });
    expect(zauber(einstellungenLaden())).toEqual(['T', 'G', 'df']);
    gespeichert({ tasten: { d: 'F', f: 'D' } });
    expect(zauber(einstellungenLaden())).toEqual(['F', 'D', 'fd']);
    // Beim Laden liegen die Tasten kurz so, als wären sie getauscht
    gespeichert({ tasten: { d: 'F', f: 'G' } });
    expect(zauber(einstellungenLaden())).toEqual(['F', 'G', 'df']);
  });

  it('die Kamera ist frei, auch für alle, bei denen noch der alte Standard gespeichert ist. Eine eigene Wahl bleibt', () => {
    expect(STANDARD.kameraFest).toBe(false);
    gespeichert({ kameraFest: true });
    expect(einstellungenLaden().kameraFest).toBe(false);
    gespeichert({ fassung: 2, kameraFest: true });
    expect(einstellungenLaden().kameraFest).toBe(true);
  });
});
