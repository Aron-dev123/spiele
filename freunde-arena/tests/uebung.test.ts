import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from '../src/daten/champions';
import { KARTEN } from '../src/daten/karten';
import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis } from '../src/regeln/typen';
import { UEBUNGSRUNDEN, uebungAufbauen, uebungVorschlagen } from '../src/spiel/uebung';
import { weiter } from './hilfen';

const art = <A extends Ereignis['art']>(e: Ereignis[], a: A) => e.filter((x): x is Extract<Ereignis, { art: A }> => x.art === a);
const neu = (ich = 'aron', karte = 'herbsthof', runde = 3, items = false) => uebungAufbauen(ich, karte, { ...uebungVorschlagen(ich), runde, items }, 'mittel');
const schalten = (was: 'ohneWarten' | 'wehren' | 'partnerUmwerfen', an = true): Befehl => ({ art: 'ueben', einheit: 0, was, an });

describe('Übungsmodus', () => {
  it('stellt für jeden Freund auf jeder Karte vier verschiedene Champions auf freie Plätze', () => {
    for (const c of CHAMPIONS) {
      const w = uebungVorschlagen(c.id);
      expect(new Set([c.id, w.partner, ...w.gegner]).size, c.id).toBe(4);
      for (const k of KARTEN) {
        const s = neu(c.id, k.id);
        for (const e of s.stand.einheiten) expect(s.navigation.istFrei(e), `${k.id} Platz ${e.id}`).toBe(true);
      }
    }
  });

  it('gibt Stufe und Items passend zur Runde, die Ultimate ist immer frei', () => {
    const leben = UEBUNGSRUNDEN.map((r) => neu('robin', 'herbsthof', r).einheit(0)!.werte.leben);
    for (let i = 1; i < leben.length; i++) expect(leben[i]).toBeGreaterThan(leben[i - 1]);
    expect(neu('robin', 'herbsthof', 1).einheit(0)!.bereitAb.r).toBeLessThan(60);
    expect(neu('robin', 'herbsthof', 9).einheit(0)!.items).toHaveLength(0);
    expect(neu('robin', 'herbsthof', 9, true).einheit(0)!.items.length).toBe(5);
  });

  it('Puppen stehen still, schlagen nicht zurück und werden wieder heil', () => {
    const s = neu();
    const m = weiter(s, 5);
    expect(m.some((x) => (x.art === 'angriffBeginnt' || x.art === 'faehigkeitBeginnt') && x.einheit !== 0)).toBe(false);
    const p = s.einheit(2)!;
    const getroffen = weiter(s, 4, [{ art: 'angreifen', einheit: 0, ziel: 2 }]);
    expect(art(getroffen, 'schaden').some((x) => x.ziel === 2)).toBe(true);
    expect(p.leben).toBeLessThan(p.werte.leben);
    weiter(s, 8, [{ art: 'bewegen', einheit: 0, ziel: { x: 0, z: 9 } }]);
    expect(p.leben).toBe(p.werte.leben);
  });

  it('endet nie: Wer fällt, steht nach kurzer Zeit wieder da', () => {
    const s = neu();
    // Ohne frischen Treffer würden sich die Puppen sofort erholen
    for (const id of [2, 3]) Object.assign(s.einheit(id)!, { leben: 1, letzterSchaden: 60 * 20 });
    const m = [...weiter(s, 3, [{ art: 'angreifen', einheit: 0, ziel: 2 }]), ...weiter(s, 8, [{ art: 'angreifen', einheit: 0, ziel: 3 }])];
    expect(art(m, 'gefallen').map((x) => x.einheit)).toEqual(expect.arrayContaining([2, 3]));
    expect(art(m, 'zurueck').map((x) => x.einheit)).toEqual(expect.arrayContaining([2, 3]));
    expect(s.stand.kampf.phase).toBe('laeuft');
    expect(s.einheit(2)!.leben).toBeGreaterThan(0);
  });

  it('auch man selbst steht wieder auf, wenn die Gegner sich wehren', () => {
    const s = neu();
    s.schritt([schalten('wehren')]);
    expect(s.einheit(2)!.steuerung).toBe('computer');
    s.einheit(0)!.leben = 200;
    let gefallen = 0;
    let zurueck = 0;
    for (let i = 0; i < 90; i++) {
      const m = weiter(s, 1);
      gefallen += art(m, 'gefallen').filter((x) => x.einheit === 0).length;
      zurueck += art(m, 'zurueck').filter((x) => x.einheit === 0).length;
    }
    expect(gefallen).toBeGreaterThan(0);
    expect(zurueck).toBeGreaterThan(0);
    s.schritt([schalten('wehren', false)]);
    expect(s.einheit(2)!.steuerung).toBe('puppe');
    expect(art(weiter(s, 3), 'angriffBeginnt').filter((x) => x.einheit !== 0)).toHaveLength(0);
  });

  it('ohne Abklingzeiten lässt sich jede Taste gleich noch einmal drücken', () => {
    const s = neu();
    const q = (): Befehl => ({ art: 'faehigkeit', einheit: 0, taste: 'q', ziel: { x: 3, z: 0 } });
    const wieOft = (m: Ereignis[]) => art(m, 'faehigkeitWirkt').filter((x) => x.einheit === 0 && x.taste === 'q').length;
    const dreimal = () => [1, 2, 3].flatMap(() => weiter(s, 0.7, [q()]));
    expect(wieOft(dreimal())).toBe(1);
    s.schritt([schalten('ohneWarten')]);
    expect(wieOft(dreimal())).toBe(3);
    expect(s.einheit(0)!.mana).toBe(s.einheit(0)!.werte.mana);
  });

  it('lässt das Wiederbeleben beliebig oft üben', () => {
    const s = neu();
    for (let i = 0; i < 2; i++) {
      s.schritt([schalten('partnerUmwerfen')]);
      const p = s.einheit(1)!;
      expect(p.gefallen).not.toBeNull();
      expect(art(weiter(s, 7, [{ art: 'bewegen', einheit: 0, ziel: { x: p.x, z: p.z } }]), 'belebt').map((x) => x.einheit)).toEqual([1]);
    }
  });

  it('hört außerhalb des Übungsmodus auf keinen dieser Befehle', () => {
    const s = Simulation.neu({ startwert: 1, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'aron', steuerung: 'mensch' }, { platz: 1, champion: 'robin', steuerung: 'mensch' }, { platz: 2, champion: 'cedi', steuerung: 'mensch' }] });
    s.schritt([schalten('partnerUmwerfen'), schalten('ohneWarten')]);
    expect(s.stand.uebung).toBeNull();
    expect(s.einheit(1)!.gefallen).toBeNull();
  });
});
