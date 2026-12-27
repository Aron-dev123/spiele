import { aufTaste, ausserGefecht, hat, laufTempo, lebt, sichtbarFuer } from '../regeln/kampf';
import { type Punkt, abstand } from '../regeln/geometrie';
import type { Simulation } from '../regeln/simulation';
import { type Befehl, type Einheit, TAKT, inTakten } from '../regeln/typen';

/** Ein Befehl, den der Host noch nicht bestätigt hat. `ab` ist der Takt, in dem er dort voraussichtlich ankommt. */
export interface Offen {
  nr: number;
  ab: number;
  befehl: Befehl;
}

/** Diese Felder der eigenen Figur zeigt das Bild vorausberechnet. */
export type Vorschau = Pick<Einheit, 'x' | 'z' | 'blickX' | 'blickZ' | 'weg' | 'handlung'>;

/**
 * Wo steht die eigene Figur, wenn alles angekommen ist, was unterwegs ist? Rechnet nur das Laufen
 * nach, dafür mit denselben Wegen und demselben Tempo wie der Host. Treffer, Sprünge und Betäubungen
 * entscheidet allein er, dann kommt null zurück und das Bild richtet sich ganz nach ihm.
 */
export function vorhersagen(sim: Simulation, e: Einheit, offen: readonly Offen[], jetzt: number, takte: number): Vorschau | null {
  const { stand, navigation } = sim;
  const { phase } = stand.kampf;
  const tempo = laufTempo(e) * TAKT;
  if ((phase !== 'laeuft' && phase !== 'frei') || !lebt(e) || e.verschiebung || ausserGefecht(e) || tempo <= 0) return null;
  const v: Vorschau = { x: e.x, z: e.z, blickX: e.blickX, blickZ: e.blickZ, weg: e.weg.map((p) => ({ ...p })), handlung: e.handlung };
  const reichweite = e.werte.reichweite;
  const gegner = stand.einheiten.filter((u) => u.team !== e.team && lebt(u) && !hat(u, 'entrueckt') && sichtbarFuer(stand, e.team, u));
  const wer = (id: number | null): Punkt | undefined => stand.einheiten.find((u) => u.id === id) ?? stand.attrappen.find((a) => a.id === id);
  /** Hier hält sie an, sobald sie nah genug ist. */
  let halt: Punkt | undefined = e.auftrag === 'angreifen' || e.auftrag === 'angriffsbewegung' ? wer(e.angriffsziel) : e.auftrag === 'pfluecken' ? stand.pflanzen.find((p) => p.id === e.auftragsnummer) : undefined;
  let sucht = e.auftrag === 'angriffsbewegung';
  let steht = e.handlung?.art === 'faehigkeit' ? e.handlung.wirkt - stand.takt : 0;

  const hinsehen = (p: Punkt): number => {
    const d = abstand(v, p);
    if (d > 1e-9) Object.assign(v, { blickX: (p.x - v.x) / d, blickZ: (p.z - v.z) / d });
    return d;
  };
  const losgehen = (ziel: Punkt | undefined, bis?: Punkt) => {
    if (v.handlung?.art === 'angriff') v.handlung = null;
    halt = bis;
    sucht = false;
    v.weg = ziel ? navigation.findeWeg(v, ziel) : [];
  };
  const anwenden = (b: Befehl, takt: number) => {
    switch (b.art) {
      case 'bewegen':
        return losgehen(b.ziel);
      case 'angriffsbewegung':
        // Wer schon ausholt, schlägt erst zu
        if (v.handlung?.art === 'angriff') return;
        losgehen(b.ziel);
        sucht = phase === 'laeuft';
        return;
      case 'stopp':
        return losgehen(undefined);
      case 'angreifen': {
        const ziel = wer(b.ziel);
        if (!ziel || (e.auftrag === 'angreifen' && e.angriffsziel === b.ziel)) return;
        return losgehen(abstand(v, ziel) > reichweite ? ziel : undefined, ziel);
      }
      case 'pfluecken': {
        const p = stand.pflanzen.find((x) => x.id === b.pflanze);
        if (p) losgehen(abstand(v, p) > reichweite ? p : undefined, p);
        return;
      }
      case 'portal':
        return losgehen(stand.portale[b.portal]);
      case 'faehigkeit': {
        const f = phase === 'laeuft' ? aufTaste(e, b.taste) : null;
        if (!f || e.bereitAb[b.taste] > takt || f.ausholen <= 0) return;
        if (v.handlung?.art === 'angriff') v.handlung = null;
        hinsehen(b.ziel);
        steht = inTakten(f.ausholen);
      }
    }
  };

  const rest = [...offen];
  for (let k = 1; k <= takte; k++) {
    while (rest.length && rest[0].ab <= jetzt + k) anwenden(rest.shift()!.befehl, stand.takt + k);
    if (steht > 0) {
      steht--;
      continue;
    }
    if (v.handlung?.art === 'angriff' || !v.weg.length) continue;
    if ((halt && abstand(v, halt) <= reichweite) || (sucht && gegner.some((g) => abstand(v, g) <= reichweite))) {
      v.weg = [];
      continue;
    }
    let weit = tempo;
    while (weit > 0 && v.weg.length) {
      const d = hinsehen(v.weg[0]);
      if (d <= weit) {
        Object.assign(v, v.weg.shift()!);
        weit -= d;
      } else {
        v.x += v.blickX * weit;
        v.z += v.blickZ * weit;
        weit = 0;
      }
    }
  }
  return v;
}
