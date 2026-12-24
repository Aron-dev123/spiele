import { ALLE_TASTEN, type Ausloesetaste, FERNKAMPF_AB, type Faehigkeit, TASTEN } from '../daten/faehigkeiten';
import { gastflaeche } from '../daten/gaeste';
import { KNALL } from '../daten/pflanzen';
import { type Punkt, abstand } from './geometrie';
import type { KartenDaten } from './karte';
import {
  BELEBUNG, type Lauf, aufTaste, ausserGefecht, belebbar, bezahlbar, faehigkeit, flaechenDaten, harmlos, hat, inForm, inGriffweite, kampfdaten, laufTempo, lebt, pulsdaten, richtungNach, schmutzig, sichtbarFuer, verstummt, wechselt,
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
/** Zählt jemand laut bis drei, merkt er es eher. */
const AUSWEICHEN_GEZAEHLT = 0.3;
const ZIELFEHLER = 0.6;
/** Ab diesem Anteil des eigenen Lebens belebt ein Computerspieler den Partner auch unter Beschuss. */
const WAGNIS = 0.4;
/** Unter diesem Anteil seines Lebens nutzt ein Computerspieler eine Tarnung zum Weglaufen. */
const RUECKZUG = 0.5;
/** So viel Platz lässt ein Computerspieler bis zum Rand des Rings. */
const RINGRAND = 1.2;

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
  const gegner = stand.einheiten.filter((u) => u.team !== e.team && lebt(u) && !hat(u, 'entrueckt') && sichtbarFuer(stand, e.team, u));
  // Auf einen Doppelgänger fällt er herein, solange er das Original nicht sieht
  for (const a of stand.attrappen) {
    if (a.team === e.team || gegner.some((g) => g.id === a.von)) continue;
    const original = stand.einheiten.find((u) => u.id === a.von)!;
    gegner.push({ ...original, id: a.id, x: a.x, z: a.z, blickX: a.blickX, blickZ: a.blickZ, leben: a.leben, weg: [], heimweg: [], zustaende: [], handlung: null, verschiebung: null, traegt: null, spur: null, runde: null, faehrte: null, abschluss: null, ladung: null, belege: [] });
  }
  const naechster = gegner.reduce<Einheit | null>((a, b) => (!a || weit(b) < weit(a) ? b : a), null);

  if (e.traegt) return tragen(l, e, gegner);

  // Aus angekündigten Flächen herauslaufen, wenn die Reaktion reicht, und zu guten hingehen
  for (const f of stand.flaechen) {
    const d = flaechenDaten(stand, f);
    if (f.gast && gastflaeche(f.gast).gut) {
      const lohnt = f.gast !== 'oma-hilde' || e.leben < e.werte.leben * 0.88;
      const weite = weit(f);
      if (lohnt && weite < Math.min(9, laufTempo(e) * ((f.naechsteWelle - stand.takt) / 60) + d.form.radius) && weite > d.form.radius * 0.7) return laufen(f);
      continue;
    }
    // Im Gebüsch kann ihm diese Fläche nichts anhaben. Also dort bleiben, bis sie vorbei ist
    if (d.gebueschSchuetzt && e.busch && f.team !== e.team && inForm(d, f, e)) return e.weg.length ? { art: 'stopp', einheit: e.id } : null;
    // Wird laut gezählt, bleibt er auch knapp außerhalb, statt gleich wieder hineinzulaufen
    if (f.team === e.team || d.mitgehend || harmlos(d) || !inForm(d, f, e, d.gebueschSchuetzt ? 1.4 : undefined)) continue;
    // Wer vor dem Zählen schon wegläuft, bleibt dabei und überlegt es sich nicht jedes Mal neu
    const unterwegs = d.gebueschSchuetzt && e.auftrag === 'bewegen' && e.weg.length;
    if (!unterwegs && zufall() > (d.gebueschSchuetzt ? AUSWEICHEN_GEZAEHLT : AUSWEICHEN)) continue;
    if (d.gebueschSchuetzt) {
      const busch = l.karte.buesche.reduce<Punkt | null>((a, b) => (!a || weit(b) < weit(a) ? b : a), null);
      if (busch && weit(busch) < d.form.radius + 1.2 - weit(f)) return laufen(busch);
    }
    const r = richtungNach(f, e, { x: e.blickX, z: e.blickZ });
    if (f.gast && d.form.art === 'kegel') {
      // Aus einem Streifen geht es nur zur Seite hinaus
      const seite = (e.x - f.x) * f.richtungZ - (e.z - f.z) * f.richtungX < 0 ? -1 : 1;
      return laufen({ x: e.x + f.richtungZ * seite * 4, z: e.z - f.richtungX * seite * 4 });
    }
    return laufen({ x: f.x + r.x * (d.form.radius + 1.2), z: f.z + r.z * (d.form.radius + 1.2) });
  }

  // Vor dem Ring nach innen ausweichen
  const { ring } = stand;
  const amRand = !!ring && abstand(e, ring) > ring.radius - RINGRAND;
  if (ring && abstand(e, ring) > ring.radius - 0.2) {
    const s = Math.max(0, ring.radius - RINGRAND * 1.5) / Math.max(0.1, abstand(e, ring));
    return laufen(l.navigation.naechsterFreierPunkt({ x: ring.x + (e.x - ring.x) * s, z: ring.z + (e.z - ring.z) * s }));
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

  // Schon auf dem Weg durchs Portal oder an der Pflanze: dabei bleiben, solange es sinnvoll ist
  if (e.auftrag === 'portal' && !belebt) return null;
  const pflanze = belebt ? null : pflanzeWaehlen(l, e, naechster, partner);
  if (pflanze !== null) return { art: 'pfluecken', einheit: e.id, pflanze };
  const portal = belebt ? null : portalWaehlen(l, e, gegner, partner);
  if (portal !== null) return { art: 'portal', einheit: e.id, portal };

  if (!naechster) return belebt ? null : suchen(l, e, partner);

  const ziel = zielWaehlen(e, gegner);
  e.computer.ziel = ziel.id;
  e.computer.zuletztGesehen = { x: ziel.x, z: ziel.z };
  const d = weit(ziel);

  // Nicht allein vorlaufen: Beim menschlichen Partner bleiben, bis der Kampf in Reichweite ist
  if (partner && lebt(partner) && partner.steuerung === 'mensch' && d > 9 && weit(partner) > 5) return laufen(partner);

  const puls = pulsdaten(e);
  // Wer zwischen zwei Seiten wechselt, nimmt zuerst, was gerade stärker wirkt
  const tasten = kampfdaten(e).passive.art === 'extreme' ? [...ALLE_TASTEN].sort((a, b) => Number(wechselt(stand, e, b)) - Number(wechselt(stand, e, a))) : ALLE_TASTEN;
  for (const t of tasten) {
    const f = aufTaste(e, t);
    if (!f || stand.takt < e.bereitAb[t] || hat(e, 'ausgerastet') || hat(e, 'getarnt') || verstummt(e, t) || !bezahlbar(e, f)) continue;
    // Mit vollem Puls ausrasten lohnt sich nur, wenn jemand zum Umhauen dasteht
    if (puls && !hat(e, 'verwandelt') && e.mana + f.kosten >= e.werte.mana && d > e.werte.reichweite + 0.6) continue;
    // Beim Beleben nichts benutzen, was aus dem Kreis herausführt
    if (belebt && f.bausteine.some((b) => b.art === 'sprung' || b.art === 'spur' || b.art === 'versetzen' || b.art === 'gruppe')) continue;
    const ort = zielpunkt(l, e, t, f, ziel, naechster, partner, gegner);
    if (ort && zufall() < ENTSCHLOSSENHEIT) return { art: 'faehigkeit', einheit: e.id, taste: t, ziel: ort };
  }

  // Im Kreis stehen bleiben. Wer in Reichweite kommt, wird von selbst angegriffen
  if (belebt) return null;

  // In der Schlussrunde nicht stehen bleiben, außer für den einen starken Schlag
  if (e.runde) {
    const p = kampfdaten(e).passive;
    const schlagen = p.art === 'laufen' && e.passiv.zaehler >= p.meter && d <= e.werte.reichweite + 0.3 && stand.takt >= e.angriffAb;
    if (e.handlung) return null;
    if (!schlagen) return laufen(durchlaufen(l, e, ziel));
  }

  // Unsichtbar und angeschlagen: erst einmal weg hier, statt sich mit einem Angriff zu verraten
  if (hat(e, 'getarnt') && e.leben < e.werte.leben * RUECKZUG) {
    const r = richtungNach(naechster, e, { x: e.blickX, z: e.blickZ });
    const weg = { x: e.x + r.x * 5, z: e.z + r.z * 5 };
    const raus = !l.navigation.istFrei(weg) || (ring && abstand(weg, ring) > ring.radius - RINGRAND);
    return laufen(raus ? l.navigation.naechsterFreierPunkt({ x: e.x - r.z * 4, z: e.z + r.x * 4 }) : weg);
  }

  // Fernkämpfer gehen zwischen zwei Angriffen einen Schritt zurück. Wer gerade eine Spur zieht, läuft damit davon.
  const fern = e.werte.reichweite >= FERNKAMPF_AB;
  const zurueckweichen = fern && weit(naechster) < e.werte.reichweite * 0.5 && stand.takt < e.angriffAb;
  if ((zurueckweichen || (e.spur && weit(naechster) < 5 && naechster.werte.reichweite < FERNKAMPF_AB && stand.takt < e.angriffAb)) && !e.handlung) {
    const r = richtungNach(naechster, e, { x: e.blickX, z: e.blickZ });
    // Am Kartenrand seitlich ausweichen statt in der Ecke stehen zu bleiben
    const zurueck = { x: e.x + r.x * 2.5, z: e.z + r.z * 2.5 };
    const seite = zufall() < 0.5 ? 1 : -1;
    return laufen(l.navigation.istFrei(zurueck) && !(amRand || (ring && abstand(zurueck, ring) > ring.radius - RINGRAND)) ? zurueck : { x: e.x - r.z * 3 * seite, z: e.z + r.x * 3 * seite });
  }
  return { art: 'angreifen', einheit: e.id, ziel: ziel.id };
}

/** Mitten durch den Gegner und ein Stück weiter. Wer gerade an ihm vorbei ist, läuft noch kurz aus und wendet dann. */
function durchlaufen(l: Lauf, e: Einheit, ziel: Einheit): Punkt {
  const { ring } = l.stand;
  const r = richtungNach(e, ziel, { x: e.blickX, z: e.blickZ });
  const vorbei = r.x * e.blickX + r.z * e.blickZ < 0.2 && abstand(e, ziel) < 2.2;
  const p = vorbei ? { x: e.x + e.blickX * 1.6, z: e.z + e.blickZ * 1.6 } : { x: ziel.x + r.x * 2.6, z: ziel.z + r.z * 2.6 };
  if (!l.navigation.istFrei(p) || (ring && abstand(p, ring) > ring.radius - RINGRAND)) return { x: ziel.x - r.z * 1.2, z: ziel.z + r.x * 1.2 };
  return p;
}

/** Lohnt sich gerade eine Pflanze? Brezeln, wenn Leben oder Fähigkeiten fehlen, Knallerbsen zum Loswerden eines Verfolgers. */
function pflanzeWaehlen(l: Lauf, e: Einheit, naechster: Einheit | null, partner: Einheit | null): number | null {
  const { ring, pflanzen, takt } = l.stand;
  const gefahr = naechster ? abstand(e, naechster) : 99;
  const fehlt = 1 - e.leben / e.werte.leben;
  const wartet = (['q', 'w', 'e'] as const).filter((t) => e.bereitAb[t] > takt + 120).length;
  for (const p of pflanzen) {
    const d = abstand(e, p);
    if (ring && abstand(p, ring) > ring.radius - 0.6) continue;
    if (p.art === 'knallerbsen') {
      // Nur schlagen, wenn der Gegner mit im Kreis steht und man selbst angeschlagen ist, aber nicht der Partner
      const erwischt = naechster && abstand(naechster, p) < KNALL.radius * 0.85;
      if (erwischt && fehlt > 0.6 && d < e.werte.reichweite + 0.6 && !(partner && lebt(partner) && abstand(partner, p) < KNALL.radius)) return p.id;
      continue;
    }
    // Wer schon daran nagt, isst auf, außer ihm steht jemand auf den Füßen
    const dabei = e.auftrag === 'pfluecken' && e.auftragsnummer === p.id;
    const noetig = fehlt > (dabei ? 0.12 : 0.3) || (wartet >= 2 && gefahr > 5);
    if (noetig && d - e.werte.reichweite < Math.min(8, gefahr + (dabei ? 2 : -0.5))) return p.id;
  }
  return null;
}

/** Durchs Portal geht es zum Abhauen oder wenn der Weg zum Partner oder zum Gegner dadurch viel kürzer wird. */
function portalWaehlen(l: Lauf, e: Einheit, gegner: Einheit[], partner: Einheit | null): number | null {
  const { portale, ring, takt } = l.stand;
  if (!portale.length || takt < e.portalAb || e.traegt || hat(e, 'verwurzelt')) return null;
  const nah = gegner.reduce((m, g) => Math.min(m, abstand(e, g)), 99);
  for (const nr of [0, 1]) {
    const [hier, dort] = [portale[nr], portale[1 - nr]];
    if (ring && abstand(dort, ring) > ring.radius - 0.5) continue;
    const hin = abstand(e, hier);
    const drueben = gegner.some((g) => abstand(g, dort) < 6);
    if (e.leben < e.werte.leben * 0.25 && nah < 6 && hin < 5.5 && !drueben) return nr;
    const hilfe = partner && lebt(partner) && gegner.some((g) => abstand(g, partner) < 5) ? partner : null;
    if (hilfe && nah > 7 && abstand(e, hilfe) > 14 && hin + abstand(dort, hilfe) < abstand(e, hilfe) * 0.55) return nr;
  }
  return null;
}

/** Mit einem Gegner auf dem Arm: zu den anderen laufen und ihn hineinwerfen. Ist keiner da, wirft er ihn einfach weg. */
function tragen(l: Lauf, e: Einheit, gegner: Einheit[]): Befehl | null {
  const { ziel, taste, bis } = e.traegt!;
  const b = faehigkeit(e, taste).bausteine.find((x) => x.art === 'packen')!;
  if (b.hinter) return null;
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
  l: Lauf, e: Einheit, t: Ausloesetaste, f: Faehigkeit, ziel: Einheit, naechster: Einheit, partner: Einheit | null, gegner: Einheit[],
): Punkt | null {
  const d = abstand(e, ziel);
  const nah = abstand(e, naechster);
  const { zweck, weite } = f.computer;
  if (t === 'r' && zweck !== 'retten') {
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
    case 'wetten':
      return d <= weite && ziel.leben < ziel.werte.leben * 0.6 ? zielen(l, e, f, ziel) : null;
    case 'putzen': {
      const b = f.bausteine.find((x) => x.art === 'partner');
      const partnerDreckig = !!partner && !!b && lebt(partner) && abstand(partner, e) <= b.radius && schmutzig(partner);
      return d <= weite || schmutzig(e) || partnerDreckig ? ziel : null;
    }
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
      const auchPartner = f.bausteine.some((b) => b.art === 'partner' || (b.art === 'flaeche' && b.freunde));
      return nah <= weite && (inNot(e) || (auchPartner && inNot(partner))) ? ziel : null;
    }
    case 'hilfe': {
      const braucht = (u: Einheit | null) => !!u && lebt(u) && abstand(u, e) <= weite && u.leben < u.werte.leben * 0.62;
      return braucht(e) || braucht(partner) ? ziel : null;
    }
    case 'retten': {
      const eng = (u: Einheit | null) => !!u && lebt(u) && abstand(u, e) <= weite && u.leben < u.werte.leben * 0.42 && l.stand.takt - u.letzterSchaden < 60;
      return eng(e) || eng(partner) ? ziel : null;
    }
    case 'wittern':
      return d <= weite && d > 4.5 ? ziel : null;
    case 'antreiben': {
      const wem = partner && lebt(partner) && abstand(partner, e) <= weite ? partner : e;
      const wartet = TASTEN.filter((x) => wem.bereitAb[x] - l.stand.takt > 120 && (wem !== e || x !== t)).length;
      const imKampf = gegner.some((g) => abstand(g, wem) < 9);
      return imKampf && wartet >= 2 && e.leben > e.werte.leben * 0.4 ? ziel : null;
    }
    case 'staerken':
      return d <= weite && e.leben < e.werte.leben * 0.72 ? ziel : null;
    case 'notfall':
      return nah <= weite && e.leben < e.werte.leben * 0.28 && l.stand.takt - e.letzterSchaden < 40 ? ziel : null;
    case 'sprung': {
      if (hat(e, 'verwurzelt')) return null;
      const fangbar = ziel.leben < ziel.werte.leben * 0.16 && d > e.werte.reichweite + 1 && d < e.werte.reichweite + weite - 0.8;
      if (fangbar) return { x: ziel.x, z: ziel.z };
      if (nah > 3.5 || e.leben > e.werte.leben * 0.2) return null;
      const r = richtungNach(naechster, e, { x: e.blickX, z: e.blickZ });
      const hin = { x: e.x + r.x * weite, z: e.z + r.z * weite };
      return !l.stand.ring || abstand(hin, l.stand.ring) < l.stand.ring.radius - RINGRAND ? hin : null;
    }
    case 'tempo': {
      const hinterher = ziel.leben < ziel.werte.leben * 0.4 && d > e.werte.reichweite + 2;
      const davon = e.leben < e.werte.leben * 0.3 && nah < 4;
      return d <= weite && (hinterher || davon) ? ziel : null;
    }
    case 'nachladen': {
      const wartet = (['q', 'w', 'e'] as const).filter((x) => e.bereitAb[x] - l.stand.takt > 150).length;
      return d <= weite && wartet >= 2 ? ziel : null;
    }
  }
}

/** Zielt dorthin, wo der Gegner beim Einschlag etwa sein wird, mit etwas Streuung. */
function zielen(l: Lauf, e: Einheit, f: Faehigkeit, ziel: Einheit): Punkt {
  const zufall = () => naechsteZahl(l.stand.zufall);
  const b = f.bausteine.find((x) => x.art !== 'selbst')!;
  const dauer = f.ausholen + (b.art === 'geschoss' || b.art === 'sprung' ? abstand(e, ziel) / b.tempo : b.art === 'flaeche' ? b.verzoegerung : b.art === 'huepfer' ? b.flaeche.verzoegerung : 0);
  const v = ziel.weg.length && !ziel.handlung ? laufTempo(ziel) * dauer * (0.3 + zufall() * 0.7) : 0;
  const w = zufall() * 2 * Math.PI;
  const fehler = Math.sqrt(zufall()) * ZIELFEHLER;
  return { x: ziel.x + ziel.blickX * v + Math.cos(w) * fehler, z: ziel.z + ziel.blickZ * v + Math.sin(w) * fehler };
}

/** Kein Gegner zu sehen: zuletzt gesehenen Ort prüfen, beim Partner bleiben oder die Gebüsche absuchen. */
function suchen(l: Lauf & { karte: KartenDaten }, e: Einheit, partner: Einheit | null): Befehl | null {
  const hin = (ziel: Punkt): Befehl => ({ art: 'angriffsbewegung', einheit: e.id, ziel });
  const gemerkt = e.computer.zuletztGesehen;
  // Niemand zu sehen? Dann hilft ein guter Riecher
  if (l.stand.takt - l.stand.kampf.beginn > 60 * 5) {
    for (const t of TASTEN) {
      const f = faehigkeit(e, t);
      if (f.computer.zweck === 'wittern' && l.stand.takt >= e.bereitAb[t] && bezahlbar(e, f) && !hat(e, 'getarnt') && !hat(e, 'stumm') && naechsteZahl(l.stand.zufall) < ENTSCHLOSSENHEIT) {
        return { art: 'faehigkeit', einheit: e.id, taste: t, ziel: { x: e.x + e.blickX, z: e.z + e.blickZ } };
      }
    }
  }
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
  const { ring } = l.stand;
  const orte: Punkt[] = [{ x: 0, z: 0 }, ...l.karte.buesche, ...l.karte.startfelder.map((s) => s[0])].filter((o) => !ring || abstand(o, ring) < ring.radius - RINGRAND);
  if (!orte.length) return null;
  // Zuerst zur Mitte, dort treffen sich die Teams
  if (l.stand.takt - l.stand.kampf.beginn < 60 * 6) return abstand(e, orte[0]) > 3 ? hin(orte[0]) : null;
  return hin(orte[ganzeZahl(l.stand.zufall, orte.length)]);
}
