import { FERNKAMPF_AB, type Faehigkeit, TASTEN, type Taste } from '../daten/faehigkeiten';
import { type Punkt, abstand } from './geometrie';
import type { KartenDaten } from './karte';
import {
  BELEBUNG, type Lauf, ausserGefecht, belebbar, bezahlbar, faehigkeit, flaechenDaten, hat, inForm, inGriffweite, laufTempo, lebt, pulsdaten, richtungNach, sichtbarFuer,
} from './kampf';
import { type Befehl, type Einheit, inTakten } from './typen';
import { ganzeZahl, naechsteZahl } from './zufall';

/**
 * Einfache Computerspieler. Sie schicken dieselben Befehle wie ein Mensch,
 * sehen keine Gegner im Gebüsch und haben keine Bonuswerte. Alle 0,15 bis
 * 0,3 Sekunden treffen sie eine Entscheidung, das ist ihre Reaktionszeit.
 */
const DENKPAUSE = { mindestens: 9, dazu: 9 };
/** So oft nutzt ein Computerspieler je Entscheidung eine passende Fähigkeit oder weicht aus. */
const ENTSCHLOSSENHEIT = 0.45;
const AUSWEICHEN = 0.18;
const ZIELFEHLER = 0.6;
/** Ab diesem Anteil des eigenen Lebens belebt ein Computerspieler den Partner auch unter Beschuss. */
const WAGNIS = 0.4;

export function computerBefehle(l: Lauf & { karte: KartenDaten }): Befehl[] {
  const { stand } = l;
  if (stand.kampf.phase !== 'laeuft') return [];
  const befehle: Befehl[] = [];
  for (const e of stand.einheiten) {
    if (e.steuerung !== 'computer' || !lebt(e) || stand.takt < e.computer.denktAb) continue;
    e.computer.denktAb = stand.takt + DENKPAUSE.mindestens + ganzeZahl(stand.zufall, DENKPAUSE.dazu);
    if (e.verschiebung || e.handlung?.art === 'faehigkeit' || ausserGefecht(e)) continue;
    const b = denken(l, e);
    if (b) befehle.push(b);
  }
  return befehle;
}

function denken(l: Lauf & { karte: KartenDaten }, e: Einheit): Befehl | null {
  const { stand } = l;
  const zufall = () => naechsteZahl(stand.zufall);
  const laufen = (ziel: Punkt): Befehl => ({ art: 'bewegen', einheit: e.id, ziel });
  const weit = (p: Punkt) => abstand(e, p);
  const partner = stand.einheiten.find((u) => u.team === e.team && u.id !== e.id) ?? null;
  const gegner = stand.einheiten.filter((u) => u.team !== e.team && lebt(u) && sichtbarFuer(stand, e.team, u));
  const naechster = gegner.reduce<Einheit | null>((a, b) => (!a || weit(b) < weit(a) ? b : a), null);

  if (e.traegt) return tragen(l, e, gegner);

  // Aus angekündigten Flächen herauslaufen, wenn die Reaktion reicht
  for (const f of stand.flaechen) {
    const d = flaechenDaten(stand, f);
    if (f.team === e.team || d.mitgehend || !inForm(d, f, e) || zufall() > AUSWEICHEN) continue;
    const r = richtungNach(f, e, { x: e.blickX, z: e.blickZ });
    return laufen({ x: f.x + r.x * (d.form.radius + 1.2), z: f.z + r.z * (d.form.radius + 1.2) });
  }

  // Den gefallenen Partner beleben. Unter Beschuss nur, wenn das eigene Leben dafür reicht oder es fast geschafft ist
  let belebt = false;
  if (partner && belebbar(partner)) {
    const gefahr = gegner.some((g) => abstand(g, partner) < 4.2 || weit(g) < 4);
    if (!gefahr || e.leben > e.werte.leben * WAGNIS || partner.belebung > inTakten(BELEBUNG.dauer) * 0.6) {
      if (weit(partner) > BELEBUNG.radius * 0.7) return laufen(partner);
      if (e.weg.length) return { art: 'stopp', einheit: e.id };
      belebt = true;
    }
  }

  if (!naechster) return belebt ? null : suchen(l, e, partner);

  const ziel = zielWaehlen(e, gegner);
  e.computer.ziel = ziel.id;
  e.computer.zuletztGesehen = { x: ziel.x, z: ziel.z };
  const d = weit(ziel);

  // Nicht allein vorlaufen: Beim menschlichen Partner bleiben, bis der Kampf in Reichweite ist
  if (partner && lebt(partner) && partner.steuerung === 'mensch' && d > 9 && weit(partner) > 5) return laufen(partner);

  const puls = pulsdaten(e);
  for (const t of TASTEN) {
    const f = faehigkeit(e, t);
    if (stand.takt < e.bereitAb[t] || hat(e, 'ausgerastet') || hat(e, 'getarnt') || !bezahlbar(e, f)) continue;
    // Mit vollem Puls ausrasten lohnt sich nur, wenn jemand zum Umhauen dasteht
    if (puls && !hat(e, 'verwandelt') && e.mana + f.kosten >= e.werte.mana && d > e.werte.reichweite + 0.6) continue;
    // Beim Beleben nichts benutzen, was aus dem Kreis herausführt
    if (belebt && f.bausteine.some((b) => b.art === 'sprung' || b.art === 'spur')) continue;
    const ort = zielpunkt(l, e, t, f, ziel, naechster, partner, gegner);
    if (ort && zufall() < ENTSCHLOSSENHEIT) return { art: 'faehigkeit', einheit: e.id, taste: t, ziel: ort };
  }

  // Im Kreis stehen bleiben. Wer in Reichweite kommt, wird von selbst angegriffen
  if (belebt) return null;

  // Fernkämpfer gehen zwischen zwei Angriffen einen Schritt zurück. Wer gerade eine Spur zieht, läuft damit davon.
  const fern = e.werte.reichweite >= FERNKAMPF_AB;
  const zurueckweichen = fern && weit(naechster) < e.werte.reichweite * 0.5 && stand.takt < e.angriffAb;
  if ((zurueckweichen || (e.spur && weit(naechster) < 5 && naechster.werte.reichweite < FERNKAMPF_AB && stand.takt < e.angriffAb)) && !e.handlung) {
    const r = richtungNach(naechster, e, { x: e.blickX, z: e.blickZ });
    // Am Kartenrand seitlich ausweichen statt in der Ecke stehen zu bleiben
    const zurueck = { x: e.x + r.x * 2.5, z: e.z + r.z * 2.5 };
    const seite = zufall() < 0.5 ? 1 : -1;
    return laufen(l.navigation.istFrei(zurueck) ? zurueck : { x: e.x - r.z * 3 * seite, z: e.z + r.x * 3 * seite });
  }
  return { art: 'angreifen', einheit: e.id, ziel: ziel.id };
}

/** Mit einem Gegner auf dem Arm: zu den anderen laufen und ihn hineinwerfen. Ist keiner da, wirft er ihn einfach weg. */
function tragen(l: Lauf, e: Einheit, gegner: Einheit[]): Befehl | null {
  const { ziel, taste, bis } = e.traegt!;
  const b = faehigkeit(e, taste).bausteine.find((x) => x.art === 'packen')!;
  const andere = gegner.filter((g) => g.id !== ziel).sort((a, c) => abstand(e, a) - abstand(e, c))[0];
  if (!andere) return { art: 'faehigkeit', einheit: e.id, taste, ziel: { x: e.x + e.blickX * 4, z: e.z + e.blickZ * 4 } };
  const eilig = bis - l.stand.takt < 24;
  if (eilig || abstand(e, andere) < b.wurf.weite * 0.8) return { art: 'faehigkeit', einheit: e.id, taste, ziel: { x: andere.x, z: andere.z } };
  return { art: 'bewegen', einheit: e.id, ziel: { x: andere.x, z: andere.z } };
}

/** Nah und angeschlagen ist gut. Das bisherige Ziel hat einen kleinen Vorteil, damit niemand hin und her springt. */
function zielWaehlen(e: Einheit, gegner: Einheit[]): Einheit {
  const wert = (g: Einheit) => abstand(e, g) + (g.leben / g.werte.leben) * 3 - (g.id === e.computer.ziel ? 1.5 : 0);
  return gegner.reduce((a, b) => (wert(b) < wert(a) ? b : a));
}

/** Lohnt sich die Fähigkeit gerade? Dann kommt der Zielpunkt zurück, sonst null. */
function zielpunkt(
  l: Lauf, e: Einheit, t: Taste, f: Faehigkeit, ziel: Einheit, naechster: Einheit, partner: Einheit | null, gegner: Einheit[],
): Punkt | null {
  const d = abstand(e, ziel);
  const nah = abstand(e, naechster);
  const { zweck, weite } = f.computer;
  if (t === 'r') {
    const lohnt = ziel.leben < ziel.werte.leben * 0.7 || gegner.filter((g) => abstand(g, ziel) < 3).length > 1 || e.leben < e.werte.leben * 0.5;
    if (!lohnt) return null;
  }
  const griff = f.bausteine.find((b) => b.art === 'packen');
  if (griff) {
    const g = inGriffweite(l, e, griff, richtungNach(e, ziel, { x: e.blickX, z: e.blickZ }));
    return g && { x: g.x, z: g.z };
  }
  switch (zweck) {
    case 'treffen':
      return d <= weite ? zielen(l, e, f, ziel) : null;
    case 'umsich':
      return d <= weite ? ziel : null;
    case 'heran':
      return d > e.werte.reichweite + 0.8 && d <= weite && !hat(e, 'verwurzelt') ? zielen(l, e, f, ziel) : null;
    case 'weg': {
      const bedraengt = nah < weite && (naechster.werte.reichweite < FERNKAMPF_AB || e.leben < e.werte.leben * 0.3);
      if (!bedraengt || hat(e, 'verwurzelt')) return null;
      const r = richtungNach(naechster, e, { x: e.blickX, z: e.blickZ });
      return { x: e.x + r.x * 4, z: e.z + r.z * 4 };
    }
    case 'tarnen': {
      // Zum Anschleichen, zum Abhauen oder um den Puls zu senken
      const anschleichen = d > 3 && d <= weite;
      const abhauen = nah < 4 && e.leben < e.werte.leben * 0.3;
      return anschleichen || abhauen || (nah < 6 && e.mana > e.werte.mana * 0.7) ? ziel : null;
    }
    case 'schutz': {
      const inNot = (u: Einheit | null) => !!u && lebt(u) && u.leben < u.werte.leben * 0.8 && l.stand.takt - u.letzterSchaden < 60;
      return nah <= weite && (inNot(e) || inNot(partner)) ? ziel : null;
    }
  }
}

/** Zielt dorthin, wo der Gegner beim Einschlag etwa sein wird, mit etwas Streuung. */
function zielen(l: Lauf, e: Einheit, f: Faehigkeit, ziel: Einheit): Punkt {
  const zufall = () => naechsteZahl(l.stand.zufall);
  const b = f.bausteine.find((x) => x.art !== 'selbst')!;
  const dauer = f.ausholen + (b.art === 'geschoss' || b.art === 'sprung' ? abstand(e, ziel) / b.tempo : b.art === 'flaeche' ? b.verzoegerung : 0);
  const v = ziel.weg.length && !ziel.handlung ? laufTempo(ziel) * dauer * (0.3 + zufall() * 0.7) : 0;
  const w = zufall() * 2 * Math.PI;
  const fehler = Math.sqrt(zufall()) * ZIELFEHLER;
  return { x: ziel.x + ziel.blickX * v + Math.cos(w) * fehler, z: ziel.z + ziel.blickZ * v + Math.sin(w) * fehler };
}

/** Kein Gegner zu sehen: zuletzt gesehenen Ort prüfen, beim Partner bleiben oder die Gebüsche absuchen. */
function suchen(l: Lauf & { karte: KartenDaten }, e: Einheit, partner: Einheit | null): Befehl | null {
  const hin = (ziel: Punkt): Befehl => ({ art: 'angriffsbewegung', einheit: e.id, ziel });
  const gemerkt = e.computer.zuletztGesehen;
  if (partner && lebt(partner) && partner.steuerung === 'mensch') {
    // Neben dem Partner laufen, nicht in ihm
    const seite = e.platz % 2 ? 1 : -1;
    const neben = { x: partner.x - partner.blickX * 1.2 - partner.blickZ * 1.6 * seite, z: partner.z - partner.blickZ * 1.2 + partner.blickX * 1.6 * seite };
    return abstand(e, partner) > 3 ? hin(neben) : null;
  }
  if (gemerkt) {
    if (abstand(e, gemerkt) > 1.5) return hin(gemerkt);
    e.computer.zuletztGesehen = null;
  }
  if (e.weg.length) return null;
  const orte: Punkt[] = [{ x: 0, z: 0 }, ...l.karte.buesche, ...l.karte.startfelder.map((s) => s[0])];
  // Zuerst zur Mitte, dort treffen sich die Teams
  if (l.stand.takt - l.stand.kampf.beginn < 60 * 6) return abstand(e, orte[0]) > 3 ? hin(orte[0]) : null;
  return hin(orte[ganzeZahl(l.stand.zufall, orte.length)]);
}
