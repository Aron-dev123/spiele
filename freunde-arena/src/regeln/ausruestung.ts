import { type AugmentDaten, type Anlass, type Eigenheiten, type ItemDaten, type Wertbonus } from '../daten/ausruestung';
import { augmentNach } from '../daten/augments';
import type { ChampionDaten } from '../daten/champions';
import { FERNKAMPF_AB, type Kampfwerte, type Wirkung } from '../daten/faehigkeiten';
import { itemNach, paketNach } from '../daten/items';
import { abstand } from './geometrie';
import { type Lauf, lebt, wirken } from './kampf';
import { type Ausstattung, type Einheit, inTakten } from './typen';

/** Zuwachs je Stufe. Leben, Rüstung und Magieschutz in Punkten und für alle gleich, der Rest als Anteil der Grundwerte. */
export const STUFE = { leben: 150, angriff: 0.03, macht: 0.045, abwehr: 1.2, faehigkeit: 0.045 };
/** Der Partner bekommt Wirkungen und geteilte Heilung nur in dieser Nähe. */
export const PARTNERNAEHE = 7;

export const GRUNDAUSSTATTUNG: Ausstattung = {
  stufe: 1, items: [], augments: [], pakete: [], ultimateRest: 0, huschBereit: true, ultimateFrei: true,
};

type Traeger = Pick<Einheit, 'items' | 'augments'>;
export const teile = (e: Traeger): (ItemDaten | AugmentDaten)[] => [...e.items.map(itemNach), ...e.augments.map(augmentNach)];

/** Der erste Wert einer Eigenheit unter allen Items und Augments. */
export function eigenheit<K extends keyof Eigenheiten>(e: Traeger, k: K): Eigenheiten[K] | undefined {
  if (!e.items.length && !e.augments.length) return undefined;
  for (const t of teile(e)) if (t.eigen?.[k] !== undefined) return t.eigen[k];
  return undefined;
}

/** Zählt alle Boni aus Items, Augments und Wertepaketen zusammen. */
export function boni(a: Pick<Ausstattung, 'items' | 'augments' | 'pakete'>): Required<Wertbonus> {
  const summe: Required<Wertbonus> = {
    leben: 0, lebenAnteil: 0, mana: 0, manaProSekunde: 0, angriff: 0, macht: 0, ruestung: 0, widerstand: 0, angriffstempo: 0, tempo: 0,
    eile: 0, ultimateEile: 0, krit: 0, lebensraub: 0, sog: 0, durchschlag: 0, zaehigkeit: 0, reichweite: 0, armlaenge: 0,
  };
  for (const w of [...teile(a).map((t) => t.werte), ...a.pakete.map((p) => paketNach(p).werte)]) {
    for (const [k, v] of Object.entries(w ?? {}) as [keyof Wertbonus, number][]) summe[k] += v;
  }
  return summe;
}

/** Werte eines Champions mit Stufe und allem, was er dabeihat. */
export function werteBerechnen(c: ChampionDaten, a: Ausstattung): Kampfwerte {
  const g = c.kampf.werte;
  const b = boni(a);
  const s = a.stufe - 1;
  const manaChampion = g.mana > 0 && c.kampf.passive.art !== 'puls';
  return {
    leben: Math.round((g.leben + STUFE.leben * s + b.leben) * (1 + b.lebenAnteil)),
    mana: g.mana + (manaChampion ? b.mana : 0),
    manaProSekunde: g.manaProSekunde + (manaChampion ? b.manaProSekunde : 0),
    angriff: g.angriff * (1 + STUFE.angriff * s) + b.angriff,
    macht: g.macht * (1 + STUFE.macht * s) + b.macht,
    angriffeProSekunde: Math.min(2.2, g.angriffeProSekunde * (1 + b.angriffstempo)),
    reichweite: g.reichweite + (g.reichweite >= FERNKAMPF_AB ? b.reichweite : b.armlaenge),
    ruestung: g.ruestung + STUFE.abwehr * s + b.ruestung,
    widerstand: g.widerstand + STUFE.abwehr * s + b.widerstand,
    tempo: Math.min(6.2, g.tempo * (1 + b.tempo)),
    eile: b.eile, ultimateEile: b.ultimateEile, krit: Math.min(1, b.krit), lebensraub: b.lebensraub, sog: b.sog,
    durchschlag: Math.min(0.7, b.durchschlag), zaehigkeit: Math.min(0.6, b.zaehigkeit),
  };
}

/** Lässt alle Items und Augments wirken, die auf diesen Anlass warten. `ziel` ist der andere Beteiligte, wenn es einen gibt. */
export function ausloesen(l: Lauf, e: Einheit, wann: Anlass, ziel: Einheit | null = null): void {
  if (!e.items.length && !e.augments.length) return;
  const { takt } = l.stand;
  for (const t of teile(e)) {
    t.ausloeser?.forEach((a, nr) => {
      if (a.wann !== wann || (a.nachZauber && !e.nachZauber)) return;
      const s = (e.ausloeser[`${t.id}-${nr}`] ??= { n: 0, ab: 0 });
      if (takt < s.ab || (a.unter && e.leben > e.werte.leben * a.unter)) return;
      s.n++;
      if (a.jede && s.n % a.jede !== 0) return;
      if (a.pause) s.ab = takt + inTakten(a.pause);
      const um = (mitte: Einheit, ausser: Einheit, f: { radius: number; wirkungen: Wirkung[] }) => {
        for (const g of l.stand.einheiten) {
          if (g.team !== e.team && g.id !== ausser.id && lebt(g) && abstand(g, mitte) <= f.radius) wirken(l, e, g, f.wirkungen, mitte, 0, 'effekt');
        }
      };
      if (a.farbe !== undefined) {
        const ort = ziel && (a.umZiel || a.aufZiel) ? ziel : e;
        l.ereignisse.push({
          art: 'ausgeloest', einheit: e.id, quelle: t.id, farbe: a.farbe, x: ort.x, z: ort.z, radius: a.umZiel?.radius ?? a.umMich?.radius ?? 1.2,
        });
      }
      if (a.aufZiel && ziel) wirken(l, e, ziel, a.aufZiel, e, 0, 'effekt');
      if (a.umZiel && ziel) um(ziel, ziel, a.umZiel);
      if (a.umMich) um(e, e, a.umMich);
      if (a.aufMich) wirken(l, e, e, a.aufMich, e, 0, 'effekt');
      if (a.aufPartner) {
        for (const p of l.stand.einheiten) {
          if (p.team === e.team && p.id !== e.id && lebt(p) && abstand(p, e) <= PARTNERNAEHE) wirken(l, e, p, a.aufPartner, e, 0, 'effekt');
        }
      }
    });
  }
}
