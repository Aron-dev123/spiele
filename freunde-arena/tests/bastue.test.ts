import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import type { Punkt } from '../src/regeln/geometrie';
import { hat, schadenZufuegen, ueberredet } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Befehl, Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter, zustandAus } from './hilfen';

const daten = championNach('bastue').kampf;
const baustein = <A extends Baustein['art']>(t: Taste, art: A) => daten.faehigkeiten[t].bausteine.find((b) => b.art === art) as Extract<Baustein, { art: A }>;
const passive = daten.passive as Extract<typeof daten.passive, { art: 'mitmachen' }>;
const pfuetze = baustein('q', 'flaeche');
const bilanz = baustein('r', 'abschluss');
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Bastü (0) steht in der Mitte, daneben sein Partner (1), dann die Gegner. Alle tun nur, was der Test befiehlt. */
function mitBastue(partner: [string, number, number] | null, gegner: [string, number, number][], steuerung: Steuerung = 'mensch'): Simulation {
  const s = Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'bastue', steuerung }] });
  Object.assign(s.einheit(0)!, { x: 0, z: 0, ruheBis: 1e9 });
  for (const [team, liste] of [[0, partner ? [partner] : []], [1, gegner]] as const) {
    liste.forEach(([champion, x, z], i) => s.stand.einheiten.push({
      ...figur(champion), id: s.stand.einheiten.length, platz: team ? 2 + i : 1, team, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
    }));
  }
  return s;
}
const nutze = (wer: number, taste: Taste, ziel: Punkt): Befehl => ({ art: 'faehigkeit', einheit: wer, taste, ziel });
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [nutze(0, taste, ziel)]);
const schlage = (wer: number, ziel: number): Befehl => ({ art: 'angreifen', einheit: wer, ziel });
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const VORN = { x: 0, z: 4 };

describe('Bastü: Leicht zu überreden', () => {
  it('macht mit, sobald der Partner zaubert, aber nicht bei eigenen Fähigkeiten', () => {
    const s = mitBastue(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6]]);
    wirke(s, 'e', VORN, 0.2);
    expect(ueberredet(s.stand, s.einheit(0)!)).toBe(false);
    const m = weiter(s, 0.8, [nutze(1, 'q', { x: 3, z: 1.6 })]);
    expect(art(m, 'ueberredet')).toEqual([{ art: 'ueberredet', einheit: 0, von: 1 }]);
    expect(ueberredet(s.stand, s.einheit(0)!)).toBe(true);
    weiter(s, passive.dauer);
    expect(ueberredet(s.stand, s.einheit(0)!)).toBe(false);
  });

  it('macht die nächste Fähigkeit stärker und danach nicht noch eine', () => {
    const schaden = (vorher: boolean): [number, Ereignis[], Simulation] => {
      const s = mitBastue(['test-kaempfer', -6, 0], [['test-tank', 0, 4]]);
      if (vorher) Object.assign(s.einheit(0)!.passiv, { zaehler: 1, bis: 1e6 });
      const m = wirke(s, 'q', VORN, 0.75);
      return [art(m, 'schaden').filter((e) => e.ziel === 2).reduce((a, e) => a + e.menge, 0), m, s];
    };
    const [normal, ohne] = schaden(false);
    const [mehr, mit, s] = schaden(true);
    expect(mehr / normal).toBeCloseTo(1 + passive.mehr, 5);
    expect(art(ohne, 'mitgemacht')).toHaveLength(0);
    expect(art(mit, 'mitgemacht')).toEqual([{ art: 'mitgemacht', einheit: 0, taste: 'q' }]);
    expect(s.einheit(0)!.passiv.zaehler).toBe(0);
  });

  it('verlängert Zustände', () => {
    const rest = (vorher: boolean) => {
      const s = mitBastue(['test-kaempfer', 3, 0], []);
      if (vorher) Object.assign(s.einheit(0)!.passiv, { zaehler: 1, bis: 1e6 });
      wirke(s, 'w', VORN, 1 / 60);
      return s.einheit(1)!.zustaende.find((z) => z.art === 'fleissig')!.bis;
    };
    expect(rest(true) / rest(false)).toBeCloseTo(1.3, 2);
  });
});

describe('Bastü: Schweißausbruch (Q)', () => {
  it('lässt jeden Gegner in der Pfütze genau einmal ausrutschen', () => {
    const s = mitBastue(['test-kaempfer', 0.6, 4], [['test-tank', 0, 4], ['test-magier', 6, 4]]);
    const m = wirke(s, 'q', VORN, 0.72);
    expect(art(m, 'ausgerutscht').map((e) => e.ziel)).toEqual([2]);
    expect(hat(s.einheit(2)!, 'betaeubt')).toBe(true);
    expect(hat(s.einheit(1)!, 'betaeubt')).toBe(false);
    const spaeter = weiter(s, 3);
    expect(art(spaeter, 'ausgerutscht')).toHaveLength(0);
    expect(hat(s.einheit(2)!, 'betaeubt')).toBe(false);
  });

  it('wer hineinläuft, rutscht in seine Laufrichtung weiter', () => {
    const s = mitBastue(null, [['test-tank', 0, 8]]);
    wirke(s, 'q', VORN, 0.8);
    const g = s.einheit(1)!;
    const m = weiter(s, 1.4, [{ art: 'bewegen', einheit: 1, ziel: { x: 0, z: 0.5 } }]);
    const [r] = art(m, 'ausgerutscht');
    expect(r).toBeTruthy();
    expect(g.z).toBeLessThan(r.z - 0.9);
  });

  it('trocknet nach vier Sekunden', () => {
    const s = mitBastue(null, [['test-tank', 0, 9]]);
    wirke(s, 'q', VORN, 0.3 + pfuetze.verzoegerung + (pfuetze.wellen! - 1) * pfuetze.abstand! + 0.1);
    expect(s.stand.flaechen).toHaveLength(0);
  });
});

describe('Bastü: Überstunden (W)', () => {
  it('kostet eigenes Leben und lässt die Wartezeiten des Partners anderthalbmal so schnell laufen', () => {
    const s = mitBastue(['test-kaempfer', 3, 0], []);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    er.bereitAb = { ...er.bereitAb, q: 1200, r: 3000 };
    const { dauer, staerke } = zustandAus(daten.faehigkeiten.w, 'fleissig');
    const mehr = dauer * 60 * staerke;
    const m = wirke(s, 'w', VORN, dauer + 0.2);
    expect(art(m, 'geopfert')[0].menge).toBeCloseTo(ich.werte.leben * 0.06, 5);
    expect(ich.leben).toBeCloseTo(ich.werte.leben * 0.94, 3);
    expect(er.bereitAb.q).toBeGreaterThanOrEqual(1200 - mehr - 1);
    expect(er.bereitAb.q).toBeLessThanOrEqual(1200 - mehr + 2);
    expect(er.bereitAb.r).toBe(er.bereitAb.q + 1800);
  });

  it('bringt ihn nie um', () => {
    const s = mitBastue(['test-kaempfer', 3, 0], []);
    s.einheit(0)!.leben = 20;
    wirke(s, 'w', VORN, 0.1);
    expect(s.einheit(0)!.gefallen).toBeNull();
    expect(s.einheit(0)!.leben).toBe(1);
  });

  it('gilt ihm selbst, wenn der Partner weit weg ist', () => {
    const s = mitBastue(['test-kaempfer', 14, 0], []);
    wirke(s, 'w', VORN, 0.1);
    expect(hat(s.einheit(0)!, 'fleissig')).toBe(true);
    expect(hat(s.einheit(1)!, 'fleissig')).toBe(false);
  });
});

describe('Bastü: Umbuchen (E)', () => {
  const TEIL = zustandAus(daten.faehigkeiten.e, 'umgebucht').staerke;
  it('nimmt dem Partner einen Teil ab und zahlt selbst weniger, als der spart', () => {
    const s = mitBastue(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6]]);
    const [ich, er, gegner] = [0, 1, 2].map((i) => s.einheit(i)!);
    const hieb = () => {
      const vorher = [ich.leben, er.leben];
      schadenZufuegen(s, gegner, er, 300, 'koerper');
      return [vorher[0] - ich.leben, vorher[1] - er.leben];
    };
    const [, ganz] = hieb();
    wirke(s, 'e', VORN, 0.1);
    const [meiner, seiner] = hieb();
    expect(seiner).toBeCloseTo(ganz * (1 - TEIL), 3);
    expect(meiner).toBeCloseTo(ganz * TEIL * 0.6, 3);
  });

  it('hört auf, bevor es Bastü umbringt', () => {
    const s = mitBastue(['test-kaempfer', 3, 0], [['test-tank', 3, 1.6]]);
    wirke(s, 'e', VORN, 0.1);
    const ich = s.einheit(0)!;
    ich.leben = ich.werte.leben * 0.21;
    schadenZufuegen(s, s.einheit(2)!, s.einheit(1)!, 600, 'koerper');
    expect(ich.leben).toBeCloseTo(ich.werte.leben * 0.21, 3);
  });

  it('schreibt ohne Partner einen Teil des eigenen Schadens ab', () => {
    const s = mitBastue(null, [['test-tank', 3, 1.6]]);
    const ich = s.einheit(0)!;
    const hieb = () => {
      const vorher = ich.leben;
      schadenZufuegen(s, s.einheit(1)!, ich, 200, 'magie');
      return vorher - ich.leben;
    };
    const ganz = hieb();
    wirke(s, 'e', VORN, 0.1);
    expect(hieb()).toBeCloseTo(ganz * (1 - TEIL * 0.4), 3);
  });
});

describe('Bastü: Jahresabschluss (R)', () => {
  it('zählt den Schaden beider zusammen, heilt beide und trifft ringsum', () => {
    const s = mitBastue(['test-kaempfer', 2, 0], [['test-tank', 2, 1.6], ['test-magier', 9, 0]]);
    const [ich, er] = [s.einheit(0)!, s.einheit(1)!];
    ich.leben = er.leben = 500;
    const m = weiter(s, 0.3 + bilanz.dauer + 0.1, [nutze(0, 'r', VORN), schlage(1, 2)]);
    const bis = m.findIndex((e) => e.art === 'abgeschlossen');
    const verteilt = art(m.slice(0, bis), 'schaden').reduce((a, e) => a + e.menge, 0);
    const [ende] = art(m, 'abgeschlossen');
    expect(ende).toMatchObject({ einheit: 0, partner: 1 });
    expect(ende.summe).toBeGreaterThan(200);
    expect(ende.summe).toBeLessThanOrEqual(verteilt + 1e-6);
    const [h] = bilanz.heilung as { menge: number; macht: number; jeVorrat: number }[];
    const soll = h.menge + h.macht * ich.werte.macht + h.jeVorrat * ende.summe;
    expect(ich.leben).toBeCloseTo(500 + soll, 3);
    expect(art(m, 'heilung').some((e) => e.ziel === 1 && Math.abs(e.menge - soll) < 1)).toBe(true);
    const rechnung = art(m.slice(bis), 'schaden').filter((e) => e.einheit === 0);
    expect(rechnung.map((e) => e.ziel)).toEqual([2]);
    expect(rechnung[0].menge).toBeGreaterThan(100);
  });

  it('verfällt, wenn Bastü vorher fällt', () => {
    const s = mitBastue(['test-kaempfer', 2, 0], [['test-tank', 2, 1.6]]);
    wirke(s, 'r', VORN, 1);
    expect(s.einheit(0)!.abschluss).not.toBeNull();
    s.einheit(0)!.leben = 1;
    schadenZufuegen(s, s.einheit(2)!, s.einheit(0)!, 500, 'koerper');
    expect(s.einheit(0)!.abschluss).toBeNull();
    expect(art(weiter(s, 6), 'abgeschlossen')).toHaveLength(0);
  });

  it('übersteht Speichern und Laden', () => {
    const s = mitBastue(['test-kaempfer', 2, 0], [['test-tank', 2, 1.6]]);
    weiter(s, 2, [nutze(0, 'r', VORN), schlage(1, 2)]);
    const t = Simulation.laden(s.speichern());
    weiter(s, 4);
    weiter(t, 4);
    expect(t.speichern()).toBe(s.speichern());
  });
});

describe('Bastü als Computerspieler', () => {
  it('benutzt im Kampf alle vier Fähigkeiten', () => {
    const s = mitBastue(['test-kaempfer', 1.5, 0], [['test-tank', 4, 0], ['test-magier', 6, 2]], 'computer');
    for (const id of [1, 2, 3]) s.einheit(id)!.steuerung = 'computer';
    for (const e of s.stand.einheiten) Object.assign(e, { leben: 6000, werte: { ...e.werte, leben: 6000 }, ruheBis: 0 });
    const m = weiter(s, 45);
    expect([...new Set(art(m, 'faehigkeitBeginnt').filter((e) => e.einheit === 0 && 'qwer'.includes(e.taste)).map((e) => e.taste))].sort()).toEqual(['e', 'q', 'r', 'w']);
  });
});
