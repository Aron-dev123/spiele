import { describe, expect, it } from 'vitest';
import { GAESTE, alleGaestePruefen } from '../src/daten/gaeste';
import { karteNach, KARTEN } from '../src/daten/karten';
import { BISS, KNALL, PFLANZENZEIT, PORTAL } from '../src/daten/pflanzen';
import { abstand } from '../src/regeln/geometrie';
import { hat, sichtbarFuer, staerke, wartezeit } from '../src/regeln/kampf';
import { RING, ringRadius } from '../src/regeln/kartenereignisse';
import { Simulation, navigationFuer } from '../src/regeln/simulation';
import type { Spielstand } from '../src/regeln/typen';
import { weiter } from './hilfen';

/** Kämpfer (0) gegen Tank (1), beide weit auseinander und ohne eigenen Willen. */
function duell(ereignisse: Partial<Spielstand['ereignisse']>, startwert = 1): Simulation {
  const s = Simulation.neu({
    startwert, karte: 'herbsthof', ereignisse,
    belegung: [{ platz: 0, champion: 'test-kaempfer', steuerung: 'mensch' }, { platz: 2, champion: 'test-tank', steuerung: 'mensch' }],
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

describe('Karten', () => {
  it.each(KARTEN.map((k) => [k.id]))('%s ist auf beiden Seiten gleich und überall erreichbar', (id) => {
    const k = karteNach(id);
    const n = navigationFuer(k);
    const orte = [...k.beete, ...k.knallerbsen, ...k.portale.flat(), ...k.startfelder.flat()];
    for (const o of orte) {
      expect(n.istFrei(o), JSON.stringify(o)).toBe(true);
      const weg = n.findeWeg(k.startfelder[0][0], o);
      expect(weg.length ? weg.at(-1) : k.startfelder[0][0]).toMatchObject({ x: expect.closeTo(o.x, 3), z: expect.closeTo(o.z, 3) });
    }
    for (const liste of [k.beete, k.knallerbsen, ...k.portale]) {
      expect(liste.length % 2).toBe(0);
      liste.forEach((b, i) => i % 2 && expect([b.x + liste[i - 1].x, b.z + liste[i - 1].z]).toEqual([0, 0]));
    }
    // Jeder Ort, an dem man laufen kann, ist gedreht auch frei. So hat keine Seite einen Vorteil
    for (let x = -18; x <= 18; x += 0.75) for (let z = -14; z <= 14; z += 0.75) expect(n.istFrei({ x, z }), `${x} ${z}`).toBe(n.istFrei({ x: -x, z: -z }));
    expect(k.portale.length).toBeGreaterThanOrEqual(2);
    expect(k.beete.length).toBeGreaterThanOrEqual(4);
    // Nichts steht sich im Weg
    orte.forEach((a, i) => orte.slice(i + 1).forEach((b) => expect(abstand(a, b), JSON.stringify([a, b])).toBeGreaterThan(1.7)));
  });

  it('versperren mit Wasser nur den Weg, nicht den Schuss', () => {
    const s = Simulation.neu({
      startwert: 1, karte: 'frostlichtung', belegung: [{ platz: 0, champion: 'test-kaempfer', steuerung: 'mensch' }, { platz: 2, champion: 'test-tank', steuerung: 'mensch' }],
    });
    for (const e of s.stand.einheiten) e.ruheBis = 1e9;
    const [a, b] = s.stand.einheiten;
    Object.assign(a, { x: -5.6, z: 2.6 });
    Object.assign(b, { x: -5.6, z: 8.8 });
    a.werte.reichweite = 7;
    expect(s.navigation.findeWeg(a, b).length).toBeGreaterThan(1);
    s.schritt([{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    weiter(s, 1.5);
    expect(abstand(a, { x: -5.6, z: 2.6 })).toBeLessThan(0.01);
    expect(b.leben).toBeLessThan(b.werte.leben);
  });
});

describe('Pflanzen', () => {
  const amStrauch = (champion: string) => {
    const s = Simulation.neu({
      startwert: 1, karte: 'herbsthof', ereignisse: { pflanzen: true },
      belegung: [{ platz: 0, champion, steuerung: 'mensch' }, { platz: 2, champion: 'test-tank', steuerung: 'mensch' }],
    });
    for (const e of s.stand.einheiten) e.ruheBis = 1e9;
    weiter(s, PFLANZENZEIT.brezelstrauch.erst + 0.1);
    const p = s.stand.pflanzen.find((x) => x.art === 'brezelstrauch')!;
    return { s, p, e: s.einheit(0)! };
  };

  it('wachsen auf beiden Seiten gegenüber und erst nach 25 Sekunden nach', () => {
    const { s, p, e } = amStrauch('test-kaempfer');
    const [a, b] = s.stand.pflanzen.filter((x) => x.art === 'brezelstrauch');
    expect([a.x + b.x, a.z + b.z]).toEqual([0, 0]);
    expect(s.stand.pflanzen.filter((x) => x.art === 'knallerbsen')).toHaveLength(2);
    Object.assign(e, { x: p.x, z: p.z });
    weiter(s, 1);
    // Vorbeilaufen allein bringt nichts
    expect(p.leben).toBe(3);
    s.schritt([{ art: 'pfluecken', einheit: 0, pflanze: p.id }]);
    weiter(s, 6);
    expect(s.stand.pflanzen).not.toContain(p);
    expect(s.stand.pflanzen.filter((x) => x.art === 'brezelstrauch')).toHaveLength(1);
    weiter(s, PFLANZENZEIT.brezelstrauch.nach);
    expect(s.stand.pflanzen.filter((x) => x.art === 'brezelstrauch')).toHaveLength(2);
  });

  it.each(['test-kaempfer', 'test-schuetze'])('halten drei Angriffe aus, heilen, schützen und verkürzen die Wartezeiten (%s)', (champion) => {
    const { s, p, e } = amStrauch(champion);
    Object.assign(e, { x: p.x + 3, z: p.z, leben: 200, mana: 0 });
    const jetzt = s.stand.takt;
    e.bereitAb.q = jetzt + 60 * 60;
    s.schritt([{ art: 'pfluecken', einheit: 0, pflanze: p.id }]);
    const m = weiter(s, 8);
    const bisse = m.filter((x) => x.art === 'geerntet');
    expect(bisse.map((x) => x.art === 'geerntet' && x.rest)).toEqual([2, 1, 0]);
    expect(e.leben).toBeCloseTo(200 + 3 * e.werte.leben * BISS.heilung, 0);
    expect(m.filter((x) => x.art === 'heilung')).toHaveLength(3);
    if (e.werte.mana) expect(e.mana).toBeGreaterThan(0);
    // Ein Fünftel der vollen Wartezeit je Biss, nicht nur des Rests
    expect(e.bereitAb.q).toBeCloseTo(jetzt + 60 * 60 - 3 * Math.round(wartezeit(e, 'q') * BISS.erstattung * 60), -1);
    expect(e.auftrag).toBe('nichts');
  });

  it('geben einen Schild, der Schaden abfängt', () => {
    const { s, p, e } = amStrauch('test-kaempfer');
    Object.assign(e, { x: p.x + 1, z: p.z });
    s.schritt([{ art: 'pfluecken', einheit: 0, pflanze: p.id }]);
    while (p.leben === 3) s.schritt([]);
    expect(staerke(e, 'schild')).toBeCloseTo(e.werte.leben * BISS.schild, 0);
  });

  it('Knallerbsen schleudern beide Seiten davon, auch über Mauern', () => {
    const { s, e } = amStrauch('test-kaempfer');
    const p = s.stand.pflanzen.find((x) => x.art === 'knallerbsen')!;
    const gegner = s.einheit(1)!;
    Object.assign(e, { x: p.x - 1, z: p.z });
    Object.assign(gegner, { x: p.x, z: p.z - 1.5 });
    s.schritt([{ art: 'pfluecken', einheit: 0, pflanze: p.id }]);
    weiter(s, 1.8);
    for (const u of [e, gegner]) {
      expect(abstand(u, p)).toBeGreaterThan(KNALL.radius + 1);
      expect(s.navigation.istFrei(u)).toBe(true);
      expect(u.leben).toBe(u.werte.leben);
    }
  });

  it('lassen sich für einen Gegner in Ruhe stehen lassen', () => {
    const { s, p, e } = amStrauch('test-kaempfer');
    Object.assign(e, { x: p.x + 1, z: p.z });
    // Weit genug weg, um noch zu laufen, aber in Sichtweite
    Object.assign(s.einheit(1)!, { x: p.x > 0 ? p.x - 9 : p.x + 10, z: p.z });
    s.schritt([{ art: 'pfluecken', einheit: 0, pflanze: p.id }]);
    weiter(s, 0.1);
    s.schritt([{ art: 'angreifen', einheit: 0, ziel: 1 }]);
    weiter(s, 1.5);
    expect(p.leben).toBe(3);
    expect(e.auftrag).toBe('angreifen');
  });
});

describe('Portale', () => {
  const mitPortal = (startwert = 1) => {
    const s = duell({ portale: true }, startwert);
    return { s, e: s.einheit(0)!, g: s.einheit(1)!, p: s.stand.portale };
  };

  it('stehen sich gegenüber und wechseln von Kampf zu Kampf', () => {
    const orte = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const { p } = mitPortal(i);
      expect(p).toHaveLength(2);
      expect([p[0].x + p[1].x, p[0].z + p[1].z]).toEqual([0, 0]);
      orte.add(JSON.stringify(p[0]));
    }
    expect(orte.size).toBe(karteNach('herbsthof').portale.length);
    expect(duell({}).stand.portale).toEqual([]);
  });

  it('bringen einen hinüber, unterwegs trifft einen nichts, danach ist Pause', () => {
    const { s, e, g, p } = mitPortal();
    Object.assign(e, { x: p[0].x * 0.8, z: p[0].z * 0.8 });
    s.schritt([{ art: 'portal', einheit: 0, portal: 0 }]);
    let m = weiter(s, 1.2);
    expect(m.some((x) => x.art === 'portalHinein' && x.einheit === 0)).toBe(true);
    expect(hat(e, 'entrueckt')).toBe(true);
    // Mitten im Flug: weder angreifbar noch von Befehlen zu erreichen
    Object.assign(g, { x: e.x, z: e.z });
    s.schritt([{ art: 'angreifen', einheit: 1, ziel: 0 }, { art: 'bewegen', einheit: 0, ziel: { x: 0, z: 0 } }]);
    m = weiter(s, 0.3);
    expect(e.leben).toBe(e.werte.leben);
    m = weiter(s, 1.5);
    expect(m.some((x) => x.art === 'portalHeraus')).toBe(true);
    expect(hat(e, 'entrueckt')).toBe(false);
    const raus = m.find((x) => x.art === 'portalHeraus')!;
    expect(raus.art === 'portalHeraus' && abstand(raus, p[1])).toBeLessThan(PORTAL.radius);
    Object.assign(e, { x: raus.art === 'portalHeraus' && raus.x, z: raus.art === 'portalHeraus' && raus.z });
    m = s.schritt([{ art: 'portal', einheit: 0, portal: 1 }]);
    m = [...m, ...weiter(s, 0.2)];
    const wartet = m.find((x) => x.art === 'portalWartet');
    expect(wartet?.art === 'portalWartet' && wartet.rest).toBeGreaterThan(5);
    weiter(s, PORTAL.abklingzeit);
    expect(s.schritt([{ art: 'portal', einheit: 0, portal: 1 }]).some((x) => x.art === 'portalHinein')).toBe(true);
  });
});

describe('Gaststars', () => {
  it('haben fehlerfreie Daten', () => expect(alleGaestePruefen()).toEqual([]));

  const mitFlaeche = GAESTE.flatMap((g) => (g.auftritt && g.auftritt.ort !== 'alle' ? [{ id: g.id, g: g.auftritt }] : []));
  it.each(mitFlaeche)('$id kündigt sich an und behandelt beide Teams gleich', ({ id, g }) => {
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

  it('Zauber-Zenzi macht alle auf einmal unsichtbar, wer zuschlägt, ist wieder zu sehen', () => {
    const s = duell({ gast: 'zauber-zenzi' });
    weiter(s, 10.1);
    for (const e of s.stand.einheiten) expect(hat(e, 'getarnt')).toBe(true);
    expect(sichtbarFuer(s.stand, 0, s.einheit(1)!)).toBe(false);
    weiter(s, 3.1);
    for (const e of s.stand.einheiten) expect(hat(e, 'getarnt')).toBe(false);
  });

  it('greifen mit reinen Matchregeln nicht in den Kampf ein', () => {
    for (const g of GAESTE.filter((x) => x.matchregel)) {
      const s = duell({ gast: g.id });
      expect(weiter(s, 25).filter((e) => e.art === 'gastTritt'), g.id).toEqual([]);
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
