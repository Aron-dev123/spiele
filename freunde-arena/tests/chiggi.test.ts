import { describe, expect, it } from 'vitest';
import { championNach } from '../src/daten/champions';
import { KARTEN, karteNach } from '../src/daten/karten';
import type { Baustein, Taste } from '../src/daten/faehigkeiten';
import { type Punkt, abstand } from '../src/regeln/geometrie';
import { FUSSVOLK, hat, schadenZufuegen, staerke, zustandGeben } from '../src/regeln/kampf';
import { Simulation } from '../src/regeln/simulation';
import type { Ereignis, Steuerung } from '../src/regeln/typen';
import { weiter } from './hilfen';

const daten = championNach('chiggi').kampf;
const volk = daten.passive as Extract<typeof daten.passive, { art: 'gehilfe' }>;
const leiter = daten.faehigkeiten.q.bausteine[0] as Extract<Baustein, { art: 'geschoss' }>;
const wolke = daten.faehigkeiten.w.bausteine[0] as Extract<Baustein, { art: 'flaeche' }>;
const fahne = daten.faehigkeiten.e.bausteine[1] as Extract<Baustein, { art: 'flaeche' }>;
const zaun = (daten.faehigkeiten.r.bausteine[0] as Extract<Baustein, { art: 'sprung' }>).landung!;
const figur = (champion: string) => Simulation.neu({ startwert: 3, karte: 'herbsthof', belegung: [{ platz: 0, champion, steuerung: 'mensch' }] }).einheit(0)!;

/** Chiggi (0) steht an `ort`, ihm gegenüber die Gegner. Alle tun nur, was der Test befiehlt. */
function mitChiggi(gegner: [string, number, number][], ort: Punkt = { x: 0, z: 0 }, steuerung: Steuerung = 'mensch', startwert = 3): Simulation {
  const s = Simulation.neu({ startwert, karte: 'herbsthof', belegung: [{ platz: 0, champion: 'chiggi', steuerung }] });
  Object.assign(s.einheit(0)!, { ...ort, ruheBis: 1e9 });
  gegner.forEach(([champion, x, z], i) => s.stand.einheiten.push({
    ...figur(champion), id: 1 + i, platz: 2 + i, team: 1, x, z, ruheBis: 1e9, heimat: { x: 0, z: 12 }, steuerung: 'mensch',
  }));
  return s;
}
function partner(s: Simulation, x: number, z: number) {
  s.stand.einheiten.push({ ...figur('test-kaempfer'), id: 9, platz: 1, team: 0, x, z, ruheBis: 1e9, steuerung: 'mensch' });
  return s.einheit(9)!;
}
const wirke = (s: Simulation, taste: Taste, ziel: Punkt, sekunden: number) => weiter(s, sekunden, [{ art: 'faehigkeit', einheit: 0, taste, ziel }]);
const art = <A extends Ereignis['art']>(m: Ereignis[], a: A) => m.filter((e): e is Extract<Ereignis, { art: A }> => e.art === a);
const summe = (m: Ereignis[], ziel: number) => art(m, 'schaden').filter((e) => e.ziel === ziel).reduce((x, e) => x + e.menge, 0);
const GEGNER = 'test-schuetze';

describe('Fußvolk', () => {
  it('schickt nach jeder Fähigkeit einen Mitarbeiter los, der genau einmal trifft', () => {
    const s = mitChiggi([[GEGNER, 0, 4.5]]);
    const m = wirke(s, 'w', { x: 0, z: 4 }, 3);
    expect(art(m, 'gehilfeKommt')).toEqual([{ art: 'gehilfeKommt', einheit: 0, da: 1 }]);
    const los = art(m, 'gehilfeLos');
    expect(los).toHaveLength(1);
    expect(los[0].ziel).toBe(1);
    // Die Geldwolke reicht nicht so weit, der Schaden kommt also nur vom Mitarbeiter
    expect(art(m, 'schaden').filter((e) => e.ziel === 1)).toHaveLength(1);
    expect(summe(m, 1)).toBeGreaterThan(20);
    expect(art(m, 'faellig')).toHaveLength(1);
  });

  it('lässt ihn warten, bis ein Gegner nah genug ist, und schickt ihn sonst nach Hause', () => {
    const s = mitChiggi([[GEGNER, 0, 9]]);
    expect(art(wirke(s, 'w', { x: 0, z: 4 }, 2), 'gehilfeLos')).toHaveLength(0);
    expect(s.einheit(0)!.passiv.zaehler).toBe(1);
    s.einheit(1)!.z = 5;
    expect(art(weiter(s, 1), 'gehilfeLos')).toHaveLength(1);
    const t = mitChiggi([[GEGNER, 0, 9]]);
    const m = wirke(t, 'w', { x: 0, z: 4 }, volk.dauer + 0.5);
    expect(art(m, 'gehilfeGeht')).toHaveLength(1);
    expect(t.einheit(0)!.passiv.zaehler).toBe(0);
  });

  it('sammelt höchstens zwei Wartende und lässt sie nacheinander laufen', () => {
    const s = mitChiggi([[GEGNER, 0, 12]]);
    for (const [t, x] of [['w', 6], ['e', 6], ['q', -6]] as const) wirke(s, t, { x, z: 0 }, 0.7);
    expect(s.einheit(0)!.passiv.zaehler).toBe(volk.hoechstens);
    s.einheit(1)!.z = 5;
    const m = weiter(s, 0.1);
    expect(art(m, 'gehilfeLos')).toHaveLength(1);
    expect(art(weiter(s, 1.2), 'gehilfeLos')).toHaveLength(1);
  });

  it('findet niemanden im Gebüsch und trifft keine Unverwundbaren', () => {
    const { buesche } = karteNach('herbsthof');
    const s = mitChiggi([[GEGNER, buesche[0].x, buesche[0].z]], { x: buesche[0].x + 4.5, z: buesche[0].z });
    s.schritt([]);
    expect(s.einheit(1)!.busch).not.toBeNull();
    expect(art(wirke(s, 'w', { x: 0, z: 0 }, 1.5), 'gehilfeLos')).toHaveLength(0);
    const t = mitChiggi([[GEGNER, 0, 5]]);
    wirke(t, 'w', { x: 0, z: 4 }, 0.3);
    zustandGeben(t, t.einheit(1)!, t.einheit(1)!, 'unverwundbar', 3);
    expect(t.stand.spaeter.some((x) => x.zeichen === FUSSVOLK)).toBe(true);
    expect(art(weiter(t, 2), 'faellig')).toHaveLength(0);
  });
});

describe('Drehleiter', () => {
  it('trifft alle in einer Linie und bremst sie', () => {
    const s = mitChiggi([[GEGNER, 3, 0], ['test-magier', 6.5, 0.4], ['test-kaempfer', 3, 3]]);
    const m = wirke(s, 'q', { x: 5, z: 0 }, 0.7);
    expect(art(m, 'geschossTrifft').map((e) => e.ziel)).toEqual([1, 2]);
    expect(hat(s.einheit(1)!, 'verlangsamt')).toBe(true);
    expect(art(m, 'herangezogen')).toHaveLength(0);
    expect(s.einheit(0)!.x).toBeCloseTo(0);
  });

  it('zieht ihn zur Fahne und schiebt unterwegs jeden zur Seite', () => {
    const s = mitChiggi([[GEGNER, 3, 0.3]]);
    wirke(s, 'e', { x: 6, z: 0 }, 0.7);
    const m = wirke(s, 'q', { x: 6, z: 0 }, 1);
    expect(art(m, 'herangezogen')).toHaveLength(1);
    expect(s.einheit(0)!.x).toBeGreaterThan(4.8);
    expect(art(m, 'sprungTrifft').map((e) => e.ziel)).toEqual([1]);
    expect(Math.abs(s.einheit(1)!.z)).toBeGreaterThan(1);
  });

  it('fährt an der Fahne vorbei, wenn er schon danebensteht, sie verfehlt oder festgehalten wird', () => {
    const nah = mitChiggi([[GEGNER, 5, 0]]);
    wirke(nah, 'e', { x: 1.2, z: 0 }, 0.7);
    const m = wirke(nah, 'q', { x: 6, z: 0 }, 0.8);
    expect(art(m, 'herangezogen')).toHaveLength(0);
    expect(art(m, 'geschossTrifft').map((e) => e.ziel)).toEqual([1]);
    const vorbei = mitChiggi([]);
    wirke(vorbei, 'e', { x: 6, z: 0 }, 0.7);
    expect(art(wirke(vorbei, 'q', { x: 0, z: 6 }, 0.8), 'herangezogen')).toHaveLength(0);
    const fest = mitChiggi([[GEGNER, 9, 9]]);
    wirke(fest, 'e', { x: 6, z: 0 }, 0.7);
    zustandGeben(fest, fest.einheit(1)!, fest.einheit(0)!, 'verwurzelt', 2);
    expect(art(wirke(fest, 'q', { x: 6, z: 0 }, 0.8), 'herangezogen')).toHaveLength(0);
  });
});

describe('Geld spielt keine Rolle', () => {
  it('lässt Angriffe daneben gehen, trifft jeden einmal und läuft mit ihm mit', () => {
    const s = mitChiggi([['test-kaempfer', 1.5, 0]]);
    const m = wirke(s, 'w', { x: 1, z: 0 }, 0.5);
    expect(hat(s.einheit(1)!, 'geblendet')).toBe(true);
    const n = weiter(s, 1.2, [{ art: 'angreifen', einheit: 1, ziel: 0 }]);
    expect(art(n, 'daneben').length).toBeGreaterThan(0);
    expect(summe([...m, ...n], 0)).toBe(0);
    const t = mitChiggi([['test-kaempfer', 6, 0]]);
    wirke(t, 'w', { x: 1, z: 0 }, 0.4);
    expect(hat(t.einheit(1)!, 'geblendet')).toBe(false);
    Object.assign(t.einheit(0)!, { x: 4 });
    weiter(t, 0.6);
    expect(hat(t.einheit(1)!, 'geblendet')).toBe(true);
  });

  it('hört nach der letzten Welle wieder auf', () => {
    const s = mitChiggi([['test-kaempfer', 1.5, 0]]);
    wirke(s, 'w', { x: 1, z: 0 }, wolke.wellen! * wolke.abstand! + 1.2);
    expect(hat(s.einheit(1)!, 'geblendet')).toBe(false);
    expect(s.stand.flaechen).toHaveLength(0);
  });
});

describe('Einsatzfahne', () => {
  it('trifft beim Einschlag und schützt danach ihn und den Partner in der Nähe', () => {
    const s = mitChiggi([[GEGNER, 3, 0]]);
    const p = partner(s, 2, 1);
    const m = wirke(s, 'e', { x: 3, z: 0 }, 1);
    const vomEinschlag = art(m, 'schaden').filter((e) => e.ziel === 1);
    // Einschlag und Mitarbeiter
    expect(vomEinschlag.length).toBeGreaterThanOrEqual(1);
    const schutz = (fahne.freunde![0] as { staerke: number }).staerke;
    for (const e of [s.einheit(0)!, p]) expect(staerke(e, 'abwehr')).toBeCloseTo(schutz);
    expect(hat(s.einheit(1)!, 'abwehr')).toBe(false);
    p.x = 9;
    weiter(s, 1);
    expect(hat(p, 'abwehr')).toBe(false);
  });

  it('steht acht Sekunden, tut Gegnern dann nichts mehr und fällt mit ihm', () => {
    const s = mitChiggi([[GEGNER, 9, 0]]);
    wirke(s, 'e', { x: 3, z: 0 }, 6);
    s.einheit(1)!.x = 3.4;
    expect(summe(weiter(s, 1.5), 1)).toBe(0);
    expect(s.stand.flaechen).toHaveLength(1);
    weiter(s, 1.5);
    expect(s.stand.flaechen).toHaveLength(0);
    const t = mitChiggi([[GEGNER, 9, 0]]);
    partner(t, -5, 0);
    wirke(t, 'e', { x: 3, z: 0 }, 1);
    schadenZufuegen(t, t.einheit(1)!, t.einheit(0)!, 1e5, 'koerper', 'faehigkeit');
    t.schritt([]);
    expect(t.stand.flaechen).toHaveLength(0);
  });
});

describe('Absperrung', () => {
  const springen = (s: Simulation) => wirke(s, 'r', { x: 4, z: 0 }, 1.1);

  it('springt auf den Gegner und stellt ringsum einen Zaun auf', () => {
    const s = mitChiggi([[GEGNER, 4, 0]]);
    const m = springen(s);
    expect(summe(m, 1)).toBeGreaterThan(100);
    expect(s.stand.zaeune).toHaveLength(1);
    expect(s.stand.zaeune[0].radius).toBe(zaun.form.radius);
    expect(art(weiter(s, zaun.zaun!), 'zaunWeg')).toHaveLength(1);
    expect(s.stand.zaeune).toHaveLength(0);
  });

  it('hält Gegner innen fest und außen draußen, solange sie laufen', () => {
    const s = mitChiggi([[GEGNER, 4, 0], ['test-kaempfer', 4, 7]]);
    springen(s);
    const mitte = s.stand.zaeune[0];
    let [innen, aussen] = [0, 99];
    s.schritt([{ art: 'bewegen', einheit: 1, ziel: { x: 4, z: 8 } }, { art: 'bewegen', einheit: 2, ziel: { x: 4, z: 0 } }]);
    for (let i = 0; i < 100; i++) {
      s.schritt([]);
      innen = Math.max(innen, abstand(s.einheit(1)!, mitte));
      aussen = Math.min(aussen, abstand(s.einheit(2)!, mitte));
    }
    expect(innen).toBeLessThan(zaun.form.radius);
    expect(innen).toBeGreaterThan(zaun.form.radius - 0.7);
    expect(aussen).toBeGreaterThan(zaun.form.radius);
    weiter(s, 2.5);
    expect(abstand(s.einheit(1)!, mitte)).toBeGreaterThan(zaun.form.radius + 0.5);
  });

  it('lässt Chiggi, den Partner und Sprünge durch', () => {
    const s = mitChiggi([[GEGNER, 4, 0]]);
    const p = partner(s, 4, 6.5);
    springen(s);
    const mitte = { x: s.stand.zaeune[0].x, z: s.stand.zaeune[0].z };
    weiter(s, 1.7, [{ art: 'bewegen', einheit: 9, ziel: { x: 4, z: 1.5 } }, { art: 'bewegen', einheit: 0, ziel: { x: 9, z: 1 } }]);
    expect(abstand(p, mitte)).toBeLessThan(zaun.form.radius);
    expect(abstand(s.einheit(0)!, mitte)).toBeGreaterThan(zaun.form.radius);
    expect(s.stand.zaeune).toHaveLength(1);
    // Husch setzt sofort um, das ist kein Laufen
    s.einheit(1)!.bereitAb.d = 0;
    weiter(s, 0.3, [{ art: 'faehigkeit', einheit: 1, taste: 'd', ziel: { x: 4, z: -9 } }]);
    expect(abstand(s.einheit(1)!, mitte)).toBeGreaterThan(zaun.form.radius);
  });

  /** Stellen, an denen jemand dicht am Zaun steht und auf der anderen Seite gleich eine Mauer kommt. `raus` = weg vom Zaun. */
  function engeStellen(s: Simulation, innen: boolean): { ort: Punkt; mitte: Punkt; raus: Punkt }[] {
    const stellen: { ort: Punkt; mitte: Punkt; raus: Punkt }[] = [];
    const weite = zaun.form.radius + (innen ? -0.1 : 0.1);
    for (let x = -14; x <= 14; x += 0.7) for (let z = -14; z <= 14; z += 0.7) for (let i = 0; i < 16; i++) {
      const [rx, rz] = [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)];
      const [ort, mitte] = [{ x, z }, { x: x - rx * weite, z: z - rz * weite }];
      // Der Platz mit genügend Abstand zum Zaun liegt in einer Mauer, seitlich daran vorbei geht es aber weiter
      const vor = innen ? -1 : 1;
      if (!s.navigation.istFrei(ort) || s.navigation.istFrei({ x: x + rx * 0.35 * vor, z: z + rz * 0.35 * vor })) continue;
      const raus = [0.9, -0.9].map((w) => ({ x: x + (rx * Math.cos(w) - rz * Math.sin(w)) * 2 * vor, z: z + (rz * Math.cos(w) + rx * Math.sin(w)) * 2 * vor }))
        .find((q) => s.navigation.istFrei(q) && s.navigation.freieSicht(ort, q));
      if (raus) stellen.push({ ort, mitte, raus });
    }
    return stellen;
  }
  const zaunBei = (s: Simulation, mitte: Punkt) => (s.stand.zaeune = [{ id: 900, von: 0, team: 0, ...mitte, radius: zaun.form.radius, beginn: s.stand.takt, bis: s.stand.takt + 180 }]);

  it.each([['außen', false], ['innen', true]])('lässt %s zwischen Zaun und Mauer wieder weglaufen', (_, innen) => {
    let geprueft = 0;
    for (const { id: karte } of KARTEN) {
      const s = Simulation.neu({ startwert: 3, karte, belegung: [{ platz: 0, champion: 'chiggi', steuerung: 'mensch' }, { platz: 2, champion: GEGNER, steuerung: 'mensch' }] });
      const e = s.stand.einheiten[1];
      s.stand.kampf.phase = 'laeuft';
      for (const { ort, mitte, raus } of engeStellen(s, innen).filter((_, i) => i % 5 === 0)) {
        Object.assign(e, { ...ort, weg: [], auftrag: 'nichts', ruheBis: 1e9, leben: e.werte.leben, zustaende: [] });
        zaunBei(s, mitte);
        weiter(s, 0.6, [{ art: 'bewegen', einheit: e.id, ziel: raus }]);
        expect(abstand(e, ort), `${karte} ${JSON.stringify([ort, mitte])}`).toBeGreaterThan(0.8);
        expect(abstand(e, mitte) < zaun.form.radius).toBe(innen);
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThan(20);
  });

  it('setzt niemanden, der über eine Mauer an den Zaun springt, in die Mauer zurück', () => {
    let geprueft = 0;
    for (const { id: karte } of KARTEN) {
      const s = Simulation.neu({ startwert: 3, karte, belegung: [{ platz: 0, champion: 'chiggi', steuerung: 'mensch' }, { platz: 2, champion: GEGNER, steuerung: 'mensch' }] });
      const e = s.stand.einheiten[1];
      s.stand.kampf.phase = 'laeuft';
      for (const { ort, mitte } of engeStellen(s, false).filter((_, i) => i % 5 === 0)) {
        const r = { x: (ort.x - mitte.x) / abstand(ort, mitte), z: (ort.z - mitte.z) / abstand(ort, mitte) };
        const von = { x: ort.x + r.x * 3, z: ort.z + r.z * 3 };
        Object.assign(e, { ...von, weg: [], auftrag: 'nichts', ruheBis: 1e9, leben: e.werte.leben, zustaende: [], verschiebung: {
          eigen: true, von, nach: ort, beginn: s.stand.takt, ende: s.stand.takt + 20, taste: null, nr: 0, verwandelt: false, getroffen: [], werfer: null, kraft: 1, hoch: 1, portal: false,
        } });
        zaunBei(s, mitte);
        weiter(s, 0.5);
        expect(e.verschiebung).toBeNull();
        expect(abstand(e, ort), `${karte} ${JSON.stringify([ort, mitte])}`).toBeLessThan(0.01);
        geprueft++;
      }
    }
    expect(geprueft).toBeGreaterThan(20);
  });

  it('klemmt auf keiner Karte jemanden in einer Mauer ein', () => {
    for (const { id: karte } of KARTEN) {
      let zaeune = 0;
      // Manchmal fällt er, bevor er dazu kommt. Dann zählt der nächste Kampf
      for (let startwert = 11; startwert < 16 && !zaeune; startwert++) {
        const s = Simulation.neu({
          startwert, karte, belegung: [
            { platz: 0, champion: 'chiggi', steuerung: 'computer' }, { platz: 1, champion: 'test-magier', steuerung: 'computer' },
            { platz: 2, champion: 'test-kaempfer', steuerung: 'computer' }, { platz: 3, champion: 'test-schuetze', steuerung: 'computer' },
          ],
        });
        for (let i = 0; i < 60 * 45 && s.stand.kampf.phase !== 'vorbei'; i++) {
          s.einheit(0)!.bereitAb.r = Math.min(s.einheit(0)!.bereitAb.r, s.stand.takt + 120);
          zaeune += art(s.schritt([]), 'zaunSteht').length;
          if (s.stand.zaeune.length) for (const e of s.stand.einheiten) if (e.gefallen === null && !e.verschiebung) expect(s.navigation.istFrei(e, -0.02)).toBe(true);
        }
      }
      expect(zaeune, karte).toBeGreaterThan(0);
    }
  });
});

describe('Chiggi als Computer', () => {
  it('benutzt alle vier Fähigkeiten und zieht sich öfter zur Fahne', () => {
    const benutzt: Record<string, number> = {};
    let gezogen = 0;
    for (let startwert = 1; startwert <= 10; startwert++) {
      const s = mitChiggi([['test-kaempfer', 6, 0], [GEGNER, 7, 3]], { x: -3, z: 0 }, 'computer', startwert);
      for (const id of [0, 1, 2]) Object.assign(s.einheit(id)!, { steuerung: 'computer', ruheBis: 0, koennen: 'schwer' });
      const m = weiter(s, 25);
      for (const e of art(m, 'faehigkeitWirkt')) if (e.einheit === 0) benutzt[e.taste] = (benutzt[e.taste] ?? 0) + 1;
      gezogen += art(m, 'herangezogen').length;
    }
    for (const t of ['q', 'w', 'e', 'r']) expect(benutzt[t] ?? 0, t).toBeGreaterThan(2);
    expect(gezogen).toBeGreaterThan(2);
  });
});

describe('Spielstand', () => {
  it('lässt sich mitten im Bauzaun speichern und läuft danach gleich weiter', () => {
    const s = mitChiggi([[GEGNER, 4, 0]]);
    wirke(s, 'e', { x: 4, z: 0 }, 0.3);
    wirke(s, 'r', { x: 4, z: 0 }, 1.2);
    expect(s.stand.zaeune).toHaveLength(1);
    const kopie = Simulation.laden(s.speichern());
    weiter(s, 3);
    weiter(kopie, 3);
    expect(kopie.speichern()).toBe(s.speichern());
  });
});

describe('Neue Bausteine', () => {
  it('verraten Fehler in den Daten', async () => {
    const { kampfPruefen } = await import('../src/daten/faehigkeiten');
    expect(kampfPruefen(daten)).toEqual([]);
    const ohneFahne = structuredClone(daten);
    ohneFahne.faehigkeiten.e.bausteine.pop();
    expect(kampfPruefen(ohneFahne).join()).toContain('anker');
    expect(leiter.zug).toBeDefined();
  });
});
