import { describe, expect, it } from 'vitest';
import { GAESTE, alleGaestePruefen, gastNach } from '../src/daten/gaeste';
import { karteNach, KARTEN } from '../src/daten/karten';
import { PFLANZENZEIT } from '../src/daten/pflanzen';
import { abstand } from '../src/regeln/geometrie';
import { hat, staerke } from '../src/regeln/kampf';
import { RING, ringRadius } from '../src/regeln/kartenereignisse';
import { Simulation, navigationFuer } from '../src/regeln/simulation';
import type { Spielstand } from '../src/regeln/typen';
import { weiter } from './hilfen';

/** Heiko (0) gegen Tim (1), beide weit auseinander und ohne eigenen Willen. */
function duell(ereignisse: Partial<Spielstand['ereignisse']>, startwert = 1): Simulation {
  const s = Simulation.neu({
    startwert, karte: 'herbsthof', ereignisse,
    belegung: [{ platz: 0, champion: 'heiko', steuerung: 'mensch' }, { platz: 2, champion: 'tim', steuerung: 'mensch' }],
  });
  for (const e of s.stand.einheiten) e.ruheBis = 1e9;
  return s;
}

describe('Ring', () => {
  it('bleibt erst groß, wird dann gleichmäßig enger und verschwindet am Ende ganz', () => {
    expect(ringRadius(0)).toBe(RING.start);
    expect(ringRadius(RING.beginn)).toBe(RING.start);
    expect(ringRadius(RING.ende)).toBeCloseTo(RING.rest);
    expect(ringRadius(RING.ganzZu)).toBeCloseTo(0);
    for (const k of KARTEN) for (const p of k.grenze) expect(Math.hypot(p.x, p.z), k.name).toBeLessThan(RING.start);
  });

  it('kündigt sich fünf Sekunden vorher an und schadet nur außerhalb', () => {
    const s = duell({ ring: true });
    Object.assign(s.einheit(0)!, { x: 0, z: 0 });
    Object.assign(s.einheit(1)!, { x: 16, z: 0 });
    const m = weiter(s, 34.9);
    expect(m.some((e) => e.art === 'ringNaht')).toBe(true);
    expect(s.stand.ring).toBeNull();
    const n = weiter(s, 25);
    expect(n.some((e) => e.art === 'ringBeginnt')).toBe(true);
    expect(s.einheit(0)!.leben).toBe(s.einheit(0)!.werte.leben);
    expect(s.einheit(1)!.leben).toBeLessThan(s.einheit(1)!.werte.leben);
    expect(n.filter((e) => e.art === 'schaden').every((e) => e.art === 'schaden' && e.einheit === -1 && e.ziel === 1)).toBe(true);
  });

  it('beendet jeden Kampf, auch wenn niemand kämpft', () => {
    const s = duell({ ring: true });
    weiter(s, 150);
    expect(s.stand.kampf.phase).toBe('vorbei');
  });

  it('rechnet den Sturz dem Gegner an, der zuletzt getroffen hat', () => {
    const s = duell({ ring: true });
    s.stand.takt = 60 * 60;
    Object.assign(s.einheit(1)!, { x: 16, z: 0, leben: 5, verfolger: { von: 0, bis: 60 * 66 } });
    Object.assign(s.einheit(0)!, { x: 0, z: 0 });
    weiter(s, 1);
    expect(s.einheit(0)!.statistik.kills).toBe(1);
  });
});

describe('Pflanzen', () => {
  it('haben freie, gegenüberliegende Beete', () => {
    for (const k of KARTEN) {
      expect(k.beete.length % 2).toBe(0);
      k.beete.forEach((b, i) => {
        expect(navigationFuer(k).istFrei(b), `${k.name} ${i}`).toBe(true);
        if (i % 2) expect([b.x + k.beete[i - 1].x, b.z + k.beete[i - 1].z]).toEqual([0, 0]);
      });
    }
  });

  it('wachsen paarweise gleich, werden im Vorbeigehen geerntet und wachsen nach', () => {
    const s = duell({ pflanzen: true });
    weiter(s, PFLANZENZEIT.erst + 0.1);
    const { pflanzen } = s.stand;
    expect(pflanzen).toHaveLength(karteNach('herbsthof').beete.length);
    expect(pflanzen[0].art).toBe(pflanzen[1].art);
    expect(pflanzen[2].art).toBe(pflanzen[3].art);
    const p = { ...pflanzen[0], art: 'brezelstrauch' as const };
    pflanzen[0] = p;
    const e = s.einheit(0)!;
    Object.assign(e, { x: p.x, z: p.z, leben: 300 });
    expect(weiter(s, 0.1).some((x) => x.art === 'geerntet' && x.einheit === 0)).toBe(true);
    expect(e.leben).toBeCloseTo(300 + 40 + e.werte.leben * 0.11, 0);
    expect(s.stand.pflanzen).toHaveLength(3);
    e.x = 0;
    weiter(s, PFLANZENZEIT.nach + 0.1);
    expect(s.stand.pflanzen).toHaveLength(4);
  });

  it('Kaffeekraut halbiert die Wartezeiten', () => {
    const s = duell({ pflanzen: true });
    const e = s.einheit(0)!;
    Object.assign(e, { x: 5, z: 0 });
    e.bereitAb.q = 600;
    s.stand.pflanzen.push({ id: 99, beet: 0, art: 'kaffeekraut', x: 5, z: 0 });
    s.stand.beete = [1e6, 1e6, 1e6, 1e6];
    weiter(s, 0.05);
    expect(e.bereitAb.q).toBeGreaterThan(290);
    expect(e.bereitAb.q).toBeLessThan(310);
  });
});

describe('Gaststars', () => {
  it('haben fehlerfreie Daten', () => expect(alleGaestePruefen()).toEqual([]));

  it.each(GAESTE.map((g) => [g.id]))('%s kündigt sich an und behandelt beide Teams gleich', (id) => {
    const g = gastNach(id);
    for (let startwert = 1; startwert < 12; startwert++) {
      const s = duell({ gast: id }, startwert);
      const m = weiter(s, g.erst + 0.1);
      expect(m.filter((e) => e.art === 'gastTritt')).toHaveLength(1);
      expect(s.stand.flaechen.length).toBeGreaterThan(0);
      const f = s.stand.flaechen[0];
      const [a, b] = s.stand.einheiten;
      const mitte = g.ort === 'wind' ? 17 : 0;
      for (const e of [a, b]) Object.assign(e, { x: f.x + f.richtungX * mitte, z: f.z + f.richtungZ * mitte, leben: 700, zustaende: [], verschiebung: null });
      weiter(s, g.flaeche.verzoegerung + 0.05);
      for (const e of [a, b]) {
        if (g.gut) expect(e.leben).toBeGreaterThanOrEqual(700);
        else expect(e.leben).toBeLessThan(700);
      }
      if (id === 'dj-bassbert') expect(staerke(b, 'stark')).toBeGreaterThan(0);
      if (id === 'frau-streng') expect(hat(a, 'verwurzelt') && hat(b, 'verwurzelt')).toBe(true);
      if (id === 'hausmeister-schorsch') expect(a.verschiebung).not.toBeNull();
    }
  });

  it('legen ihre Kreise nie weit außerhalb des Rings ab', () => {
    const s = duell({ gast: 'oma-hilde', ring: true });
    for (const e of s.stand.einheiten) e.werte.leben = e.leben = 1e7;
    for (let i = 0; i < 60 * 90; i++) {
      s.schritt([]);
      const r = s.stand.ring;
      if (r) for (const f of s.stand.flaechen) if (f.beginn === s.stand.takt - 1) expect(abstand(f, r)).toBeLessThan(Math.max(4.5, r.radius));
    }
  });
});
