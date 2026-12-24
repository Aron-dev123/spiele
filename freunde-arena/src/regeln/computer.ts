import { ALLE_TASTEN, type Ausloesetaste, FERNKAMPF_AB, type Faehigkeit, TASTEN } from '../daten/faehigkeiten';
import { gastflaeche } from '../daten/gaeste';
import { KNALL } from '../daten/pflanzen';
import { type Punkt, abstand } from './geometrie';
import type { KartenDaten } from './karte';
import {
  BELEBUNG, TREFFER_RADIUS, ZUGWEITE, type Lauf, schild, aufTaste, ausserGefecht, belebbar, bezahlbar, faehigkeit, flaechenDaten, harmlos, hat, inForm, inGriffweite, ortSichtbar, kampfdaten, laufTempo, lebt, pulsdaten, richtungNach, schmutzig, sichtbarFuer, verstummt, wechselt,
} from './kampf';
import { type Befehl, type Einheit, type Geschoss, type Koennen, inTakten } from './typen';
import { ganzeZahl, naechsteZahl } from './zufall';

/**
 * Computerspieler in drei Stufen. Sie schicken dieselben Befehle wie ein Mensch, sehen keine Gegner im Gebüsch
 * und haben keine Bonuswerte. Die Stufen unterscheiden sich nur darin, wie schnell und wie klug sie entscheiden.
 */
export interface Stufendaten {
  /** Takte zwischen zwei Entscheidungen, dazu kommt ein zufälliger Teil. */
  denkpause: { mindestens: number; dazu: number };
  /** So viele Takte dauert es, bis er auf ein Geschoss oder eine Fläche reagiert. */
  reaktion: number;
  /** So oft nutzt er je Entscheidung eine passende Fähigkeit. */
  entschlossen: number;
  /** So oft weicht er einer Gefahr aus, die er bemerkt hat. Einmal entschieden, bleibt es dabei. */
  ausweichen: { flaeche: number; geschoss: number };
  /** So weit zielt er höchstens daneben, in Metern. */
  zielfehler: number;
  /** Wie weit er vorhält: 1 heißt, er zielt genau dorthin, wo der Gegner beim Einschlag wäre. */
  vorhalten: { von: number; bis: number };
  /** Benutzt die Ultimate, wenn sie sich lohnt. Sonst drückt er sie einfach, sobald jemand in der Nähe ist. */
  ultimateMitPlan: boolean;
  /** Schießt nicht gegen Mauern und verschwendet nichts an Unverwundbare. */
  sieht: boolean;
  /** Nutzt es aus, wenn der Gegner festsitzt oder betäubt ist. */
  kombiniert: boolean;
  /** Wählt das Ziel, das am schnellsten fällt, und stimmt sich dabei mit dem Partner ab. */
  zieltKlug: boolean;
  /** Wie stark dabei zählt, wie zäh der Gegner ist, wie weit der Weg zu ihm wäre und wen der Partner angreift. */
  zielwert: { zaeh: number; weg: number; partner: number };
  /** Unter diesem Anteil seines Lebens zieht er sich zurück, solange der Partner noch steht. */
  rueckzug: number;
  /** Fernkämpfer halten Abstand: So oft weichen sie zwischen zwei Schüssen aus, ab diesem Anteil ihrer Reichweite. */
  abstandhalten: { wie: number; ab: number };
  /** Läuft nicht allein in zwei Gegner. */
  wartet: boolean;
  /** Ab so viel fehlendem Leben geht er an eine Brezel. */
  brezel: number;
  /** So viel Platz lässt er bis zum Rand des Rings, in Metern. */
  ringrand: number;
}

export const STUFEN: Record<Koennen, Stufendaten> = {
  leicht: {
    denkpause: { mindestens: 24, dazu: 22 }, reaktion: 40, entschlossen: 0.4, ausweichen: { flaeche: 0.2, geschoss: 0 }, zielfehler: 1.5, vorhalten: { von: 0, bis: 0.2 },
    ultimateMitPlan: false, sieht: false, kombiniert: false, zieltKlug: false, zielwert: { zaeh: 3, weg: 1, partner: 0.5 }, rueckzug: 0, abstandhalten: { wie: 0.15, ab: 0.35 }, wartet: false, brezel: 0.55, ringrand: 0.6,
  },
  mittel: {
    denkpause: { mindestens: 15, dazu: 14 }, reaktion: 28, entschlossen: 0.5, ausweichen: { flaeche: 0.45, geschoss: 0.12 }, zielfehler: 0.75, vorhalten: { von: 0.2, bis: 1 },
    ultimateMitPlan: true, sieht: true, kombiniert: true, zieltKlug: true, zielwert: { zaeh: 3.5, weg: 1, partner: 0.5 }, rueckzug: 0.2, abstandhalten: { wie: 0.7, ab: 0.5 }, wartet: false, brezel: 0.3, ringrand: 1.2,
  },
  schwer: {
    denkpause: { mindestens: 6, dazu: 5 }, reaktion: 13, entschlossen: 0.85, ausweichen: { flaeche: 0.9, geschoss: 0.6 }, zielfehler: 0.25, vorhalten: { von: 0.85, bis: 1 },
    ultimateMitPlan: true, sieht: true, kombiniert: true, zieltKlug: true, zielwert: { zaeh: 5.5, weg: 0.9, partner: 1 }, rueckzug: 0.12, abstandhalten: { wie: 1, ab: 0.75 }, wartet: true, brezel: 0.25, ringrand: 1.8,
  },
};
const stufeVon = (e: Einheit): Stufendaten => STUFEN[e.koennen];

/** Zählt jemand laut bis drei, merkt es jeder schneller. */
const GEZAEHLT = 0.5;
/** Ab diesem Anteil des eigenen Lebens belebt ein Computerspieler den Partner auch unter Beschuss. */
const WAGNIS = 0.4;
/** Unter diesem Anteil seines Lebens nutzt ein Computerspieler eine Tarnung zum Weglaufen. */
const TARNFLUCHT = 0.5;
/** Festgehalten oder außer Gefecht: Jetzt trifft fast alles. */
const sitztFest = (e: Einheit): boolean => hat(e, 'betaeubt') || hat(e, 'verwurzelt') || hat(e, 'getragen');

export function computerBefehle(l: Lauf & { karte: KartenDaten }): Befehl[] {
  const { stand } = l;
  if (stand.kampf.phase !== 'laeuft') return [];
  const befehle: Befehl[] = [];
  for (const e of stand.einheiten) {
    if (e.steuerung !== 'computer' || !lebt(e) || stand.takt < e.computer.denktAb) continue;
    const { mindestens, dazu } = stufeVon(e).denkpause;
    e.computer.denktAb = stand.takt + mindestens + ganzeZahl(stand.zufall, dazu);
    if (e.verschiebung || e.handlung?.art === 'faehigkeit' || ausserGefecht(e)) continue;
    const b = denken(l, e);
    if (b) befehle.push(b);
  }
  return befehle;
}

function denken(l: Lauf & { karte: KartenDaten }, e: Einheit): Befehl | null {
  const { stand } = l;
  const s = stufeVon(e);
  const zufall = () => naechsteZahl(stand.zufall);
  const laufen = (ziel: Punkt): Befehl => ({ art: 'bewegen', einheit: e.id, ziel });
  const weit = (p: Punkt) => abstand(e, p);
  const partner = stand.einheiten.find((u) => u.team === e.team && u.id !== e.id) ?? null;
  const gegner = stand.einheiten.filter((u) => u.team !== e.team && lebt(u) && !hat(u, 'entrueckt') && sichtbarFuer(stand, e.team, u));
  // Auf einen Doppelgänger fällt er herein, solange er das Original nicht sieht
  for (const a of stand.attrappen) {
    if (a.team === e.team || gegner.some((g) => g.id === a.von) || !ortSichtbar(stand, e.team, a)) continue;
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
    if (stand.takt - f.beginn < s.reaktion * (d.gebueschSchuetzt ? GEZAEHLT : 1) || !weichtAus(l, e, f.id, d.gebueschSchuetzt ? 1 - (1 - s.ausweichen.flaeche) * GEZAEHLT : s.ausweichen.flaeche)) continue;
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

  const schuss = gefaehrlicherSchuss(l, e, s);
  if (schuss) return laufen(schuss);

  // Vor dem Ring nach innen ausweichen
  const { ring } = stand;
  if (ring && abstand(e, ring) > ring.radius - Math.min(0.2, s.ringrand - 0.8)) {
    const naeher = Math.max(0, ring.radius - s.ringrand * 1.5) / Math.max(0.1, abstand(e, ring));
    return laufen(l.navigation.naechsterFreierPunkt({ x: ring.x + (e.x - ring.x) * naeher, z: ring.z + (e.z - ring.z) * naeher }));
  }

  // Ein Zeichen vom Partner geht vor, wenn es von einem Menschen kommt
  const ping = partner?.steuerung === 'mensch' && partner.ping && stand.takt < partner.ping.bis && stand.takt - partner.ping.seit >= s.reaktion ? partner.ping : null;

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

  if (!naechster) {
    if (belebt) return null;
    // Auf ein Zeichen hin dort nachsehen oder zum Partner zurückkommen
    if (ping?.was === 'angriff' && weit(ping) > 2) return { art: 'angriffsbewegung', einheit: e.id, ziel: { x: ping.x, z: ping.z } };
    if (ping && lebt(partner!)) return weit(partner!) > 2.5 ? laufen(partner!) : null;
    return suchen(l, e, partner);
  }

  const ziel = gegner.find((g) => ping?.was === 'angriff' && g.id === ping.gegner) ?? zielWaehlen(e, gegner, partner);
  e.computer.ziel = ziel.id;
  e.computer.zuletztGesehen = { x: ziel.x, z: ziel.z };
  const d = weit(ziel);

  // Nicht allein vorlaufen: Beim menschlichen Partner bleiben, bis der Kampf in Reichweite ist
  if (partner && lebt(partner) && partner.steuerung === 'mensch' && !ping && d > 9 && weit(partner) > 5) return laufen(partner);
  const zurueck = ping?.was === 'rueckzug' || willZurueck(l, e, s, ziel, naechster, partner, gegner);

  const puls = pulsdaten(e);
  // Wer zwischen zwei Seiten wechselt, nimmt zuerst, was gerade stärker wirkt
  const tasten = kampfdaten(e).passive.art === 'extreme' ? [...ALLE_TASTEN].sort((a, b) => Number(wechselt(stand, e, b)) - Number(wechselt(stand, e, a))) : ALLE_TASTEN;
  const fest = s.kombiniert && sitztFest(ziel);
  for (const t of tasten) {
    const f = aufTaste(e, t);
    if (!f || stand.takt < e.bereitAb[t] || hat(e, 'ausgerastet') || hat(e, 'getarnt') || verstummt(e, t) || !bezahlbar(e, f)) continue;
    // Mit vollem Puls ausrasten lohnt sich nur, wenn jemand zum Umhauen dasteht
    if (puls && !hat(e, 'verwandelt') && e.mana + f.kosten >= e.werte.mana && d > e.werte.reichweite + 0.6) continue;
    // Beim Beleben nichts benutzen, was aus dem Kreis herausführt
    if (belebt && f.bausteine.some((b) => b.art === 'sprung' || b.art === 'spur' || b.art === 'versetzen' || b.art === 'gruppe')) continue;
    // Auf der Flucht nur, was dabei hilft
    if (zurueck && f.ausholen > 0.1 && (f.computer.zweck === 'treffen' || f.computer.zweck === 'umsich') && (ping || weit(naechster) < 3)) continue;
    if (zurueck && f.computer.zweck === 'heran') continue;
    const ort = zielpunkt(l, e, t, f, ziel, naechster, partner, gegner);
    if (ort && zufall() < (fest ? Math.max(0.9, s.entschlossen) : s.entschlossen)) return { art: 'faehigkeit', einheit: e.id, taste: t, ziel: ort };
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
  if (ping?.was === 'rueckzug' && partner && lebt(partner) && weit(partner) > 2.5) {
    // Auf dem kürzesten Weg zurück. Nur wenn ein Gegner im Weg steht, erst um ihn herum
    const [vx, vz] = [(partner.x - e.x) / weit(partner), (partner.z - e.z) / weit(partner)];
    const imWeg = gegner.some((g) => {
      const vor = (g.x - e.x) * vx + (g.z - e.z) * vz;
      return vor > 0.3 && vor < Math.min(6, weit(partner)) && Math.abs((g.x - e.x) * vz - (g.z - e.z) * vx) < 2;
    });
    if (!imWeg) return laufen(partner);
  }
  if (zurueck || (hat(e, 'getarnt') && e.leben < e.werte.leben * TARNFLUCHT)) return laufen(fluchtpunkt(l, e, s, gegner, partner, 5));

  // Nicht allein in zwei Gegner laufen, der Partner ist gleich da
  if (s.wartet && partner && lebt(partner) && !ping && d > e.werte.reichweite + 1) {
    const dabei = gegner.filter((g) => abstand(g, ziel) < 6).length;
    const hinten = abstand(partner, ziel) - d;
    if (dabei > 1 && hinten > 4) return d < 8 ? laufen(fluchtpunkt(l, e, s, gegner, partner, 3)) : laufen(partner);
  }

  // Fernkämpfer gehen zwischen zwei Angriffen einen Schritt zurück. Wer gerade eine Spur zieht, läuft damit davon.
  const wartet = stand.takt < e.angriffAb - 4 && !e.handlung;
  if (wartet && e.werte.reichweite >= FERNKAMPF_AB) {
    // Vor Nahkämpfern hält er Abstand, bei Fernkämpfern lohnt sich das nur aus nächster Nähe
    const grenze = e.werte.reichweite * (naechster.werte.reichweite < FERNKAMPF_AB ? s.abstandhalten.ab : Math.min(0.5, s.abstandhalten.ab));
    if (weit(naechster) < grenze && zufall() < s.abstandhalten.wie) return laufen(fluchtpunkt(l, e, s, gegner, null, 2.5));
  }
  if (wartet && e.spur && weit(naechster) < 5 && naechster.werte.reichweite < FERNKAMPF_AB) return laufen(fluchtpunkt(l, e, s, gegner, null, 2.5));
  return { art: 'angreifen', einheit: e.id, ziel: ziel.id };
}

/** Entscheidet bei jeder Gefahr genau einmal, ob er ausweicht. Sonst würde jeder Moment des Nachdenkens die Chance erhöhen. */
function weichtAus(l: Lauf, e: Einheit, gefahr: number, chance: number): boolean {
  const { gewarnt } = e.computer;
  let w = gewarnt.find((x) => x.id === gefahr);
  if (!w) {
    gewarnt.push((w = { id: gefahr, ja: naechsteZahl(l.stand.zufall) < chance }));
    if (gewarnt.length > 12) gewarnt.shift();
  }
  return w.ja;
}

/** Fliegt etwas auf ihn zu, dem er noch zur Seite ausweichen kann? Dann kommt der Punkt neben der Flugbahn zurück. */
function gefaehrlicherSchuss(l: Lauf, e: Einheit, s: Stufendaten): Punkt | null {
  const { stand } = l;
  if (!s.ausweichen.geschoss || hat(e, 'verwurzelt')) return null;
  const tempo = laufTempo(e);
  for (const g of stand.geschosse) {
    if (g.team === e.team || g.verfolgt !== null || g.pflanze !== null || stand.takt - g.beginn < s.reaktion || g.getroffen.includes(e.id) || !ortSichtbar(stand, e.team, g)) continue;
    const p = nebenDieBahn(l, e, g, tempo);
    if (p && weichtAus(l, e, g.id, s.ausweichen.geschoss)) return p;
  }
  return null;
}

function nebenDieBahn(l: Lauf, e: Einheit, g: Pick<Geschoss, 'x' | 'z' | 'richtungX' | 'richtungZ' | 'tempo' | 'radius' | 'rest'>, tempo: number): Punkt | null {
  const [dx, dz] = [e.x - g.x, e.z - g.z];
  const vorn = dx * g.richtungX + dz * g.richtungZ;
  if (vorn < 0 || vorn > g.rest + 1) return null;
  const quer = dx * g.richtungZ - dz * g.richtungX;
  const fehlt = g.radius + TREFFER_RADIUS + 0.15 - Math.abs(quer);
  if (fehlt <= 0 || fehlt / tempo > vorn / g.tempo) return null;
  const seite = quer < 0 ? -1 : 1;
  for (const v of [seite, -seite]) {
    const p = { x: e.x + g.richtungZ * v * (fehlt + 0.6), z: e.z - g.richtungX * v * (fehlt + 0.6) };
    if (l.navigation.istFrei(p)) return p;
  }
  return null;
}

/** Angeschlagen und jemand auf den Fersen: erst einmal Abstand gewinnen, solange der Partner noch steht. */
function willZurueck(l: Lauf, e: Einheit, s: Stufendaten, ziel: Einheit, naechster: Einheit, partner: Einheit | null, gegner: Einheit[]): boolean {
  if (!s.rueckzug || e.leben > e.werte.leben * s.rueckzug || !partner || !lebt(partner)) return false;
  // Vor Pfeilen und Zaubern läuft niemand weit genug davon, dann lieber kämpfen
  const verfolger = gegner.filter((g) => abstand(g, e) < 5 && g.werte.reichweite < FERNKAMPF_AB);
  if (!verfolger.length || laufTempo(e) < laufTempo(naechster) * 0.9) return false;
  // Ein Treffer reicht noch? Dann zu Ende bringen
  return ziel.leben / ziel.werte.leben > e.leben / e.werte.leben && ziel.leben > ziel.werte.leben * 0.12 && !(s.zieltKlug && gegner.length === 1 && l.stand.takt < e.angriffAb - 90);
}

/** Der beste Punkt in der Nähe, um von den Gegnern wegzukommen: frei, im Ring, nicht in einer gegnerischen Fläche, möglichst in Richtung Partner. */
function fluchtpunkt(l: Lauf, e: Einheit, s: Stufendaten, gegner: Einheit[], partner: Einheit | null, weite: number): Punkt {
  const { ring, flaechen } = l.stand;
  const gefahr = flaechen.filter((f) => f.team !== e.team && !f.gast).map((f) => ({ f, r: flaechenDaten(l.stand, f).form.radius }));
  // Hat der Partner zurückgerufen, zählt vor allem der Weg zu ihm
  const zug = partner?.steuerung === 'mensch' && partner.ping?.was === 'rueckzug' && l.stand.takt < partner.ping.bis ? 0.8 : 0.15;
  let bester: Punkt = { x: e.x, z: e.z };
  let wert = -Infinity;
  for (let i = 0; i < 12; i++) {
    const w = (i * Math.PI) / 6;
    const p = { x: e.x + Math.cos(w) * weite, z: e.z + Math.sin(w) * weite };
    if (!l.navigation.istFrei(p)) continue;
    let v = gegner.reduce((m, g) => Math.min(m, abstand(p, g) + (g.werte.reichweite >= FERNKAMPF_AB ? 2.5 : 0)), 12);
    if (!l.navigation.freieSicht(e, p)) v -= 1.5;
    if (ring) v -= Math.max(0, abstand(p, ring) - ring.radius + s.ringrand) * 3;
    if (partner && lebt(partner)) v -= abstand(p, partner) * zug;
    for (const { f, r } of gefahr) if (abstand(f, p) < r + 0.4) v -= 3;
    if (v > wert) {
      wert = v;
      bester = p;
    }
  }
  return bester;
}

/** Mitten durch den Gegner und ein Stück weiter. Wer gerade an ihm vorbei ist, läuft noch kurz aus und wendet dann. */
function durchlaufen(l: Lauf, e: Einheit, ziel: Einheit): Punkt {
  const { ring } = l.stand;
  const r = richtungNach(e, ziel, { x: e.blickX, z: e.blickZ });
  const vorbei = r.x * e.blickX + r.z * e.blickZ < 0.2 && abstand(e, ziel) < 2.2;
  const p = vorbei ? { x: e.x + e.blickX * 1.6, z: e.z + e.blickZ * 1.6 } : { x: ziel.x + r.x * 2.6, z: ziel.z + r.z * 2.6 };
  if (!l.navigation.istFrei(p) || (ring && abstand(p, ring) > ring.radius - stufeVon(e).ringrand)) return { x: ziel.x - r.z * 1.2, z: ziel.z + r.x * 1.2 };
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
    const noetig = fehlt > (dabei ? 0.12 : stufeVon(e).brezel) || (wartet >= 2 && gefahr > 5 && stufeVon(e).kombiniert);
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

/**
 * Nah und angeschlagen ist gut. Das bisherige Ziel hat einen kleinen Vorteil, damit niemand hin und her springt.
 * Kluge Spieler rechnen aus, wer am schnellsten fällt, gehen auf dasselbe Ziel wie ihr Partner und helfen ihm, wenn ihm jemand zusetzt.
 */
function zielWaehlen(e: Einheit, gegner: Einheit[], partner: Einheit | null): Einheit {
  const s = stufeVon(e);
  const partnerziel = partner && lebt(partner) ? (partner.steuerung === 'computer' ? partner.computer.ziel : partner.angriffsziel) : null;
  // Was ein Mensch angreift, zählt mehr als die Wahl eines Computers
  const mitPartner = partner?.steuerung === 'mensch' ? Math.max(2, s.zielwert.partner) : s.zielwert.partner;
  const magisch = e.werte.macht > e.werte.angriff;
  const wert = (g: Einheit) => {
    const bisher = g.id === e.computer.ziel ? 1.5 : 0;
    if (!s.zieltKlug) return abstand(e, g) * s.zielwert.weg + (g.leben / g.werte.leben) * s.zielwert.zaeh - bisher - (g.id === partnerziel ? mitPartner : 0);
    if (hat(g, 'unverwundbar')) return 50 + abstand(e, g);
    const zaeh = (g.leben + schild(g)) * (1 + (magisch ? g.werte.widerstand : g.werte.ruestung) * (1 - e.werte.durchschlag) / 100);
    const hinlaufen = Math.max(0, abstand(e, g) - e.werte.reichweite);
    const bedraengtPartner = partner && lebt(partner) && partner.leben < partner.werte.leben * 0.5 && g.angriffsziel === partner.id;
    return (zaeh / ZAEH) * s.zielwert.zaeh + hinlaufen * s.zielwert.weg - bisher - (g.id === partnerziel ? mitPartner : 0) - (sitztFest(g) ? 1 : 0) - (bedraengtPartner ? 1 : 0);
  };
  return gegner.reduce((a, b) => (wert(b) < wert(a) ? b : a));
}
/** Leben samt Abwehr eines gewöhnlichen Gegners, als Maßstab. */
const ZAEH = 3500;

/** Lohnt sich die Fähigkeit gerade? Dann kommt der Zielpunkt zurück, sonst null. */
function zielpunkt(
  l: Lauf, e: Einheit, t: Ausloesetaste, f: Faehigkeit, ziel: Einheit, naechster: Einheit, partner: Einheit | null, gegner: Einheit[],
): Punkt | null {
  const d = abstand(e, ziel);
  const nah = abstand(e, naechster);
  const { zweck, weite } = f.computer;
  const s = stufeVon(e);
  if (t === 'r' && zweck !== 'retten' && s.ultimateMitPlan) {
    const lohnt = ziel.leben < ziel.werte.leben * 0.7 || gegner.filter((g) => abstand(g, ziel) < 3).length > 1 || e.leben < e.werte.leben * 0.5;
    if (!lohnt) return null;
  }
  // An Unverwundbaren verpufft alles, und durch Mauern fliegt nichts
  if (s.sieht && (zweck === 'treffen' || zweck === 'heran') && hat(ziel, 'unverwundbar')) return null;
  const schuss = s.sieht && zweck === 'treffen' ? f.bausteine.find((b) => b.art === 'geschoss') : undefined;
  if (schuss?.art === 'geschoss' && !schuss.prallt && l.navigation.aufprall(e, ziel, schuss.radius)) return null;
  const griff = f.bausteine.find((b) => b.art === 'packen');
  if (griff) {
    const g = inGriffweite(l, e, griff, richtungNach(e, ziel, { x: e.blickX, z: e.blickZ }));
    return g && { x: g.x, z: g.z };
  }
  switch (zweck) {
    case 'treffen': {
      if (d > weite) return null;
      // Mit der Leiter zieht er sich zur eigenen Fahne, wenn sie beim Gegner steht. Ist die Fahne gleich bereit, wirft er die zuerst
      const zug = f.bausteine.some((b) => b.art === 'geschoss' && b.zug);
      if (zug && s.kombiniert) {
        const fahne = l.stand.flaechen.find((x) => x.von === e.id && flaechenDaten(l.stand, x).anker);
        if (fahne && abstand(fahne, ziel) < 3 && abstand(fahne, e) >= ZUGWEITE) return { x: fahne.x, z: fahne.z };
        const setzt = (x: Ausloesetaste) => aufTaste(e, x)?.bausteine.some((b) => b.art === 'flaeche' && b.anker);
        if (!fahne && d > ZUGWEITE && TASTEN.some((x) => x !== t && setzt(x) && e.bereitAb[x] - l.stand.takt < 45)) return null;
      }
      return zielen(l, e, f, ziel);
    }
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
      return !l.stand.ring || abstand(hin, l.stand.ring) < l.stand.ring.radius - s.ringrand ? hin : null;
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

/** Zielt dorthin, wo der Gegner beim Einschlag etwa sein wird, wenn er so weiterläuft wie gerade. Dazu kommt etwas Streuung. */
function zielen(l: Lauf, e: Einheit, f: Faehigkeit, ziel: Einheit): Punkt {
  const zufall = () => naechsteZahl(l.stand.zufall);
  const { vorhalten, zielfehler } = stufeVon(e);
  const b = f.bausteine.find((x) => x.art !== 'selbst')!;
  const dauer = f.ausholen + (b.art === 'geschoss' || b.art === 'sprung' ? abstand(e, ziel) / b.tempo : b.art === 'flaeche' ? b.verzoegerung : b.art === 'huepfer' ? b.flaeche.verzoegerung : 0);
  const v = ziel.weg.length && !ziel.handlung ? laufTempo(ziel) * dauer * (vorhalten.von + zufall() * (vorhalten.bis - vorhalten.von)) : 0;
  const w = zufall() * 2 * Math.PI;
  const fehler = Math.sqrt(zufall()) * zielfehler;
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
      if (f.computer.zweck === 'wittern' && l.stand.takt >= e.bereitAb[t] && bezahlbar(e, f) && !hat(e, 'getarnt') && !hat(e, 'stumm') && naechsteZahl(l.stand.zufall) < stufeVon(e).entschlossen) {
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
  const orte: Punkt[] = [{ x: 0, z: 0 }, ...l.karte.buesche, ...l.karte.startfelder.map((s) => s[0])].filter((o) => !ring || abstand(o, ring) < ring.radius - stufeVon(e).ringrand);
  if (!orte.length) return null;
  // Zuerst zur Mitte, dort treffen sich die Teams
  if (l.stand.takt - l.stand.kampf.beginn < 60 * 6) return abstand(e, orte[0]) > 3 ? hin(orte[0]) : null;
  return hin(orte[ganzeZahl(l.stand.zufall, orte.length)]);
}
