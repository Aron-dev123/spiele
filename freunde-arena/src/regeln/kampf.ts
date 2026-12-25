import { championNach } from '../daten/champions';
import { karteNach } from '../daten/karten';
import type { Ausloesetaste, Baustein, Faehigkeit, FlaechenDaten, Taste, Wirkung, Zustandsart } from '../daten/faehigkeiten';
import { FERNKAMPF_AB, TASTEN } from '../daten/faehigkeiten';
import { BISS, KNALL, PFLANZENZEIT, PORTAL } from '../daten/pflanzen';
import { gastflaeche } from '../daten/gaeste';
import { itemFaehigkeit } from '../daten/items';
import { ZAUBER } from '../daten/zauber';
import { PARTNERNAEHE, STUFE, ausloesen, eigenheit, eigenheitSumme } from './ausruestung';
import { type Punkt, abstand, naechsterPunktAufStrecke } from './geometrie';
import type { Navigation } from './navigation';
import { VERRATEN, siehtHin } from './sicht';
import { ATTRAPPE, type Attrappe, type Einheit, type Ereignis, type Flaeche, type Geschoss, type Herkunft, NIEMAND, type Nachwirkung, type Pflanze, type Spielstand, TAKT, inTakten } from './typen';
import { naechsteZahl } from './zufall';

/** Was die Kampfregeln brauchen: den Spielstand, die Karte und einen Ort für Meldungen. */
export interface Lauf {
  readonly stand: Spielstand;
  readonly navigation: Navigation;
  ereignisse: Ereignis[];
}

/** Trefferfläche einer Figur gegen Geschosse und Flächen. */
export const TREFFER_RADIUS = 0.5;
/** Der Partner steht `dauer` Sekunden im Kreis. Treffer unterbrechen das nicht, dafür geht es nur einmal je Champion und Runde. */
export const BELEBUNG = { radius: 1.7, dauer: 3, leben: 0.45 };
const ANGRIFFSGESCHOSS_TEMPO = 17;
/** Anteil der Zeit zwischen zwei Angriffen, der aufs Ausholen entfällt. */
export const AUSHOLANTEIL = 0.27;

/** Kritische Treffer machen so viel mehr. */
const KRITISCH = 1.6;
/** So viele Sekunden nach dem letzten Treffer zählt ein Sturz durch Ring oder Gaststar noch für den Gegner. */
const VERFOLGT = 8;
/** Bereit wird das in diesem Kampf nicht mehr. */
export const GESPERRT = 1e9;
/** Woher ein Schaden kommt. Umwelt ist der Ring oder ein Gaststar, dagegen hilft keine Rüstung. Bei einer Umbuchung ist schon alles abgezogen. */
type Quelle = 'angriff' | 'faehigkeit' | 'effekt' | 'umwelt' | 'umbuchung';

/** Wer betört ist, läuft etwas langsamer hinterher und bleibt kurz vor dem anderen stehen. */
export const BETOERT = { tempo: 0.8, nah: 1.2 };
/** Wer verwirrt ist, torkelt etwas langsamer. */
const IRRTEMPO = 0.8;
/** Umgebuchter Schaden kommt um diesen Anteil verringert an. */
const RABATT = 0.4;
/** Unter diesem Anteil seines Lebens nimmt niemand mehr fremden Schaden auf sich. */
const KONTO_LEER = 0.2;
/** Nach Hause geht es zügig, aber ohne Begeisterung. */
const HEIMTEMPO = 0.9;

export const lebt = (e: Einheit): boolean => e.gefallen === null;
export const kampfdaten = (e: Einheit) => championNach(e.champion).kampf;
export const hat = (e: Einheit, art: Zustandsart): boolean => e.zustaende.some((z) => z.art === art);
/** Kein Schaden, kein Stoß, kein Griff: nach einem Beinahe-Sturz, zwischen zwei Portalen oder unter einem Hütchen. */
export const unantastbar = (e: Einheit): boolean => hat(e, 'unverwundbar') || hat(e, 'entrueckt');
const istTaste = (t: Ausloesetaste): t is Taste => (TASTEN as readonly string[]).includes(t);
/** Was auf einer Taste liegt, bei leeren oder wirkungslosen Itemplätzen null. Verwandelte Figuren haben auf manchen Tasten eine andere Fähigkeit. */
export function aufTaste(e: Einheit, t: Ausloesetaste, verwandelt = hat(e, 'verwandelt')): Faehigkeit | null {
  if (t === 'd' || t === 'f') return ZAUBER[e.zauber[t]];
  if (!istTaste(t)) return itemFaehigkeit(e.items[Number(t) - 1]);
  const k = kampfdaten(e);
  return (verwandelt && k.verwandelt?.[t]) || k.faehigkeiten[t];
}
export const faehigkeit = (e: Einheit, t: Ausloesetaste, verwandelt?: boolean): Faehigkeit => aufTaste(e, t, verwandelt)!;

/** Wartezeit in Sekunden. Eile verkürzt nur die eigenen Fähigkeiten, nicht Zauber und Items. */
export const wartezeit = (e: Einheit, t: Ausloesetaste, f = faehigkeit(e, t)): number =>
  (istTaste(t) ? f.abklingzeit / (1 + e.werte.eile + (t === 'r' ? e.werte.ultimateEile : 0)) : t === 'f' ? f.abklingzeit / (1 + eigenheitSumme(e, 'zauberEile')) : f.abklingzeit);
const bausteinVon = <A extends Baustein['art']>(e: Einheit, h: { taste: Ausloesetaste | null; nr: number; verwandelt: boolean }) =>
  faehigkeit(e, h.taste!, h.verwandelt).bausteine[h.nr] as Extract<Baustein, { art: A }>;

const AUSSER_GEFECHT: readonly Zustandsart[] = ['betaeubt', 'verwirrt', 'heimwaerts', 'betoert', 'getragen', 'huetchen'];
/** Betäubt, verwirrt, betört, auf dem Heimweg, auf fremdem Arm oder unter einem Hütchen: Die Figur kann weder angreifen noch zaubern. */
export const ausserGefecht = (e: Einheit): boolean => e.zustaende.some((z) => AUSSER_GEFECHT.includes(z.art));

/** Statt Mana ein Puls? Dann kosten Fähigkeiten nichts, sie regen auf. */
export const pulsdaten = (e: Einheit) => {
  const p = kampfdaten(e).passive;
  return p.art === 'puls' ? p : null;
};

/** Kommt als Nächstes die gezinkte Fähigkeit? */
export function assBereit(e: Einheit): boolean {
  const p = kampfdaten(e).passive;
  return p.art === 'gezinkt' && e.passiv.zaehler >= p.n - 1;
}

/** So viel Mana kostet die Fähigkeit gerade. Gezinkte sind umsonst. */
export const kostenJetzt = (e: Einheit, f: Faehigkeit): number => (assBereit(e) ? 0 : f.kosten);

/** Reicht das Mana? Ein Puls reicht immer. */
export const bezahlbar = (e: Einheit, f: Faehigkeit): boolean => !!pulsdaten(e) || e.mana >= kostenJetzt(e, f);

/** Hat es der Figur für diese Taste die Sprache verschlagen? D, F und Items gehen immer. */
export const verstummt = (e: Einheit, t: Ausloesetaste): boolean => istTaste(t) && hat(e, 'stumm');

export function pulsGeben(l: Lauf, e: Einheit, menge: number): void {
  const p = pulsdaten(e);
  if (!p || !menge || !lebt(e) || hat(e, 'ausgerastet')) return;
  e.mana = Math.min(e.werte.mana, Math.max(0, e.mana + menge));
  if (menge > 0) e.passiv.bis = l.stand.takt + inTakten(p.ruheNach);
}

/** Lässt den Puls sinken oder die Figur ausrasten. Verwandelt rastet niemand aus, das kommt erst danach. */
export function pulsSchritt(l: Lauf, e: Einheit): void {
  const p = pulsdaten(e)!;
  const z = e.zustaende.find((x) => x.art === 'ausgerastet');
  if (z) e.mana = (e.werte.mana * (z.bis - l.stand.takt)) / inTakten(p.ausraster.dauer);
  else if (e.mana >= e.werte.mana - 1e-6) {
    if (hat(e, 'verwandelt')) return;
    enttarnen(e);
    zustandGeben(l, e, e, 'ausgerastet', p.ausraster.dauer);
    wirken(l, e, e, p.ausraster.wirkungen, e);
    e.vormerkung = null;
    l.ereignisse.push({ art: 'rastetAus', einheit: e.id });
  } else if (l.stand.takt >= e.passiv.bis) e.mana = Math.max(0, e.mana - p.abProSekunde * TAKT);
}

/** Angriffe und Fähigkeiten verraten eine getarnte Figur. */
export function enttarnen(e: Einheit): void {
  if (hat(e, 'getarnt')) e.zustaende = e.zustaende.filter((z) => z.art !== 'getarnt');
}

/** Liegt die Figur am Boden und darf in dieser Runde noch einmal aufstehen? */
export const belebbar = (e: Einheit): boolean => !lebt(e) && !e.belebt;

/** Stärkster Zustand einer Art. Gleiche Zustände addieren sich nicht. */
export function staerke(e: Einheit, art: Zustandsart): number {
  let s = 0;
  for (const z of e.zustaende) if (z.art === art) s = Math.max(s, z.staerke);
  return s;
}

/** Gönnt sich die Figur gerade ihre passive Pause? */
export const machtPause = (stand: Spielstand, e: Einheit): boolean =>
  kampfdaten(e).passive.art === 'pause' && lebt(e) && !e.handlung && stand.takt >= e.passiv.bis && !ausserGefecht(e);

/** Angriffe und Fähigkeiten beenden die Pause. */
export function pauseBeenden(stand: Spielstand, e: Einheit): void {
  const p = kampfdaten(e).passive;
  if (p.art === 'pause') e.passiv.bis = stand.takt + inTakten(p.nach);
}

export const schild = (e: Einheit): number => e.zustaende.reduce((s, z) => s + (z.art === 'schild' ? z.staerke : 0), 0);
/** Zuschlag aufs Tempo durch gelaufene Meter, Stempel, die Schlussrunde und eine Fährte. */
export function laufzuschlag(e: Einheit): number {
  const p = kampfdaten(e).passive;
  return (p.art === 'laufen' ? (p.tempo * e.passiv.zaehler) / p.meter : p.art === 'stempel' ? p.tempo * e.stempel.length : 0) + (e.runde?.tempo ?? 0) + (e.faehrte?.dran ? e.faehrte.tempo : 0);
}
const tragetempo = (e: Einheit): number => (e.traegt ? bausteinVon<'packen'>(e, e.traegt).tempo : 1);
export const laufTempo = (e: Einheit): number =>
  hat(e, 'verwurzelt') || hat(e, 'betaeubt') || hat(e, 'getragen') || hat(e, 'huetchen') ? 0
    : e.werte.tempo * (1 + staerke(e, 'schneller') + laufzuschlag(e)) * (1 - staerke(e, 'verlangsamt')) * tragetempo(e) * (hat(e, 'verwirrt') ? IRRTEMPO : hat(e, 'heimwaerts') ? HEIMTEMPO : hat(e, 'betoert') ? BETOERT.tempo : 1);
export function angriffsdauer(e: Einheit): number {
  const p = kampfdaten(e).passive;
  return 1 / (e.werte.angriffeProSekunde * (1 + staerke(e, 'angriffstempo') + (p.art === 'stempel' ? p.angriffstempo * e.stempel.length : 0)));
}

/** Im Festzelt, nach dem Kampf und ohne lebende Figur gibt es keinen Nebel. Dann ist alles zu sehen. */
export const ohneNebel = (stand: Spielstand, team: number): boolean =>
  stand.kampf.phase === 'frei' || stand.kampf.phase === 'vorbei' || !stand.einheiten.some((e) => e.team === team && lebt(e));

/** Kennt das Team gerade den Ort dieser Figur, egal wo sie steht? Weil jemand sie gewittert hat oder weil sie eben getroffen hat. */
export const aufgedeckt = (stand: Spielstand, e: Einheit): boolean => lebt(e) && (hat(e, 'gewittert') || (stand.takt < e.verratenBis && !hat(e, 'getarnt')));

/** Liegt diese Stelle im Blick des Teams? Alle sehen, was einer sieht. Der Rest der Karte liegt im Nebel. */
export function ortSichtbar(stand: Spielstand, team: number, p: Punkt): boolean {
  if (ohneNebel(stand, team)) return true;
  const karte = karteNach(stand.karte);
  return stand.einheiten.some((e) => (e.team === team ? lebt(e) && siehtHin(karte, e, p) : aufgedeckt(stand, e) && abstand(e, p) <= VERRATEN.radius));
}

/**
 * Sehen die Figuren eines Teams diese Figur? Sie muss in Sichtweite stehen, ohne Mauer dazwischen. Gebüsch verbirgt, außer man
 * steht mit darin oder direkt daneben. Wer gewittert ist oder eben getroffen hat, ist überall zu sehen.
 */
export function sichtbarFuer(stand: Spielstand, team: number, ziel: Einheit): boolean {
  if (ziel.team === team || aufgedeckt(stand, ziel)) return true;
  if (!lebt(ziel)) return ortSichtbar(stand, team, ziel);
  if (hat(ziel, 'getarnt') || !ortSichtbar(stand, team, ziel)) return false;
  if (!ziel.busch || stand.takt < ziel.enttarntBis || kampfdaten(ziel).ragtHeraus) return true;
  return stand.einheiten.some((e) => e.team === team && lebt(e) && (e.busch === ziel.busch || abstand(e, ziel) < 1.6));
}

/** Eigene Flächen und die der Gaststars sieht man immer, fremde, sobald ein Stück davon im Blick liegt. */
export function flaecheSichtbar(stand: Spielstand, team: number, f: Flaeche, ort: Punkt = f): boolean {
  if (f.team === team || f.gast || ortSichtbar(stand, team, ort)) return true;
  const { radius } = flaechenDaten(stand, f).form;
  for (let i = 0; i < 8; i++) if (ortSichtbar(stand, team, { x: ort.x + Math.cos((i * Math.PI) / 4) * radius, z: ort.z + Math.sin((i * Math.PI) / 4) * radius })) return true;
  return false;
}

/** So viele Treffer zählt die laufende Kombo. */
export const kombostand = (stand: Spielstand, e: Einheit): number => (kampfdaten(e).passive.art === 'kombo' && stand.takt < e.passiv.bis ? e.passiv.zaehler : 0);

/** Zählt einen Treffer mit, wenn er mit etwas anderem kam als der letzte. */
function komboZaehlen(l: Lauf, von: Einheit, ziel: Einheit, womit: Ausloesetaste | 'angriff' | null): void {
  const p = kampfdaten(von).passive;
  if (p.art !== 'kombo' || !lebt(von) || !womit || (womit !== 'angriff' && !istTaste(womit))) return;
  const bisher = kombostand(l.stand, von);
  if (bisher && von.kombo === womit) return;
  von.kombo = womit;
  von.passiv.zaehler = Math.min(p.hoechstens, bisher + 1);
  von.passiv.bis = l.stand.takt + inTakten(p.dauer);
  l.ereignisse.push({ art: 'kombo', einheit: von.id, ziel: ziel.id, stand: von.passiv.zaehler });
}

/** Rüstung 0 lässt alles durch, 100 die Hälfte, 200 ein Drittel. */
export const nachAbwehr = (menge: number, abwehr: number): number => (menge * 100) / (100 + Math.max(0, abwehr));

const GEBREMST: readonly Zustandsart[] = ['betaeubt', 'verwurzelt', 'verlangsamt', 'verwirrt', 'heimwaerts', 'betoert'];
/** Um diesen Faktor macht jemand gerade mehr Schaden als sonst. */
function wucht(stand: Spielstand, von: Einheit, ziel: Einheit): number {
  const p = kampfdaten(von).passive;
  let faktor = (1 + staerke(von, 'stark')) * (p.art === 'kombo' ? 1 + p.mehr * Math.max(0, kombostand(stand, von) - 1) : p.art === 'zurBrust' && zurBrust(stand, von) === ziel ? 1 + p.mehr : 1);
  if (!von.items.length && !von.augments.length) return faktor;
  const henker = eigenheit(von, 'henker');
  const auftakt = eigenheit(von, 'auftakt');
  const schwung = eigenheitSumme(von, 'schwung');
  faktor *= 1 + eigenheitSumme(von, 'mehrSchaden');
  if (henker && ziel.leben < ziel.werte.leben * henker.unter) faktor *= 1 + henker.mehr;
  if (auftakt && ziel.leben > ziel.werte.leben * auftakt.ueber) faktor *= 1 + auftakt.mehr;
  faktor *= 1 + eigenheitSumme(von, 'riesentoeter') * Math.min(1, Math.max(0, (ziel.werte.leben - 1000) / 2500));
  if (GEBREMST.some((z) => hat(ziel, z))) faktor *= 1 + eigenheitSumme(von, 'gegenGebremste');
  if (schwung) faktor *= 1 + Math.min(schwung, Math.max(0, (von.werte.tempo * (1 + staerke(von, 'schneller') + laufzuschlag(von))) / kampfdaten(von).werte.tempo - 1));
  return faktor;
}

export function schadenZufuegen(l: Lauf, von: Einheit | null, ziel: Einheit, roh: number, typ: 'koerper' | 'magie', quelle: Quelle = 'faehigkeit', kritisch = false): void {
  if (!lebt(ziel) || l.stand.kampf.phase === 'vorbei' || unantastbar(ziel)) return;
  let menge = roh;
  if (von && quelle !== 'umbuchung') {
    if (quelle === 'faehigkeit' && von.werte.krit && eigenheit(von, 'kritischeFaehigkeiten') && naechsteZahl(l.stand.zufall) < von.werte.krit) {
      kritisch = true;
      menge *= KRITISCH + von.werte.kritSchaden;
    }
    const abwehr = (typ === 'koerper' ? ziel.werte.ruestung : ziel.werte.widerstand) * (1 - von.werte.durchschlag) * (1 - staerke(ziel, 'zerlegt'));
    menge = nachAbwehr(menge * wucht(l.stand, von, ziel), abwehr) * (1 - staerke(ziel, 'abwehr'));
    ziel.verfolger = { von: von.id, bis: l.stand.takt + inTakten(VERFOLGT) };
    ziel.beteiligt[von.id] = ziel.verfolger.bis;
    von.verratenBis = l.stand.takt + inTakten(VERRATEN.dauer);
    menge = umbuchen(l, von, ziel, menge, typ);
  }
  let rest = menge;
  for (const z of ziel.zustaende) {
    if (z.art !== 'schild') continue;
    const block = Math.min(z.staerke, rest);
    z.staerke -= block;
    rest -= block;
  }
  ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'schild' || z.staerke > 1e-6);
  const verloren = Math.min(rest, ziel.leben);
  ziel.leben -= verloren;
  ziel.letzterSchaden = l.stand.takt;
  belegen(l, ziel, verloren);
  if (von) {
    von.statistik.schaden += menge;
    zusammenrechnen(l, von, menge);
  }
  ziel.statistik.erlitten += verloren;
  pulsGeben(l, ziel, ((pulsdaten(ziel)?.jeLebensprozent ?? 0) * verloren * 100) / ziel.werte.leben);
  l.ereignisse.push({ art: 'schaden', einheit: von?.id ?? NIEMAND, ziel: ziel.id, menge, typ, geblockt: menge - rest, kritisch });
  if (von) {
    const p = kampfdaten(von).passive;
    const angekommen = menge - rest + verloren;
    if (p.art === 'zurBrust') heilen(l, von, von, angekommen * (zurBrust(l.stand, von) === ziel ? p.allein : p.heilung));
    const raub = quelle === 'angriff' ? von.werte.lebensraub : von.werte.sog;
    if (raub) heilen(l, von, von, angekommen * raub);
  }
  if (ziel.leben > 1e-6) ausloesen(l, ziel, 'notfall', von);
  else if (!trotzen(l, ziel)) stuerzen(l, ziel, von);
}

/** Die Erstattung in den Fähigkeiten einer Figur, falls sie eine hat. */
function erstattungsdaten(e: Einheit): Extract<Baustein, { art: 'erstattung' }> | null {
  const { faehigkeiten } = kampfdaten(e);
  for (const t of TASTEN) for (const b of faehigkeiten[t].bausteine) if (b.art === 'erstattung') return b;
  return null;
}

/** Hebt den Beleg für verlorenes Leben auf, solange er sich noch einreichen lässt. */
function belegen(l: Lauf, e: Einheit, menge: number): void {
  const b = menge > 0 ? erstattungsdaten(e) : null;
  if (!b) return;
  const ab = l.stand.takt - inTakten(b.dauer);
  e.belege = [...e.belege.filter((x) => x.takt > ab), { takt: l.stand.takt, menge }];
}

/** So viel Leben bekäme die Figur zurück, wenn sie ihre Belege jetzt einreicht. */
export function erstattbar(stand: Spielstand, e: Einheit): number {
  const b = erstattungsdaten(e);
  if (!b) return 0;
  const ab = stand.takt - inTakten(b.dauer);
  return e.belege.reduce((s, x) => s + (x.takt > ab ? x.menge : 0), 0) * b.anteil;
}

/** Teilt den Schaden auf, wenn jemand für das Ziel geradesteht, und gibt zurück, was beim Ziel bleibt. */
function umbuchen(l: Lauf, von: Einheit, ziel: Einheit, menge: number, typ: 'koerper' | 'magie'): number {
  const z = ziel.zustaende.find((x) => x.art === 'umgebucht');
  if (!z) return menge;
  const konto = l.stand.einheiten.find((u) => u.id === z.von)!;
  const weg = menge * z.staerke;
  // Ohne Partner schreibt er nur ab, was sonst der Rabatt wäre
  if (konto === ziel) {
    l.ereignisse.push({ art: 'umgebucht', einheit: ziel.id, an: ziel.id, menge: weg * RABATT });
    return menge - weg * RABATT;
  }
  const an = weg * (1 - RABATT);
  if (!lebt(konto) || konto.leben - an < konto.werte.leben * KONTO_LEER || unantastbar(konto)) return menge;
  l.ereignisse.push({ art: 'umgebucht', einheit: ziel.id, an: konto.id, menge: an });
  schadenZufuegen(l, von, konto, an, typ, 'umbuchung');
  return menge - weg;
}

/** Schreibt Schaden in die laufenden Jahresabschlüsse des eigenen Teams. */
function zusammenrechnen(l: Lauf, von: Einheit, menge: number): void {
  for (const e of l.stand.einheiten) {
    if (!e.abschluss || e.team !== von.team) continue;
    const grenze = bausteinVon<'abschluss'>(e, e.abschluss).hoechstens * jeStufe(e);
    e.abschluss.summe = Math.min(grenze, e.abschluss.summe + menge);
  }
}

/** Zieht nach Ablauf der Zeit den Strich unter alles, was zusammengekommen ist. */
export function abschlussSchritt(l: Lauf, e: Einheit): void {
  const { abschluss } = e;
  if (!abschluss || l.stand.takt < abschluss.bis) return;
  e.abschluss = null;
  const b = bausteinVon<'abschluss'>(e, abschluss);
  const { summe, kraft } = abschluss;
  const partner = l.stand.einheiten.find((p) => p.team === e.team && p.id !== e.id && lebt(p) && abstand(p, e) <= b.radius);
  l.ereignisse.push({ art: 'abgeschlossen', einheit: e.id, partner: partner?.id ?? NIEMAND, summe, x: e.x, z: e.z });
  for (const u of partner ? [e, partner] : [e]) wirken(l, e, u, b.heilung, e, summe, 'faehigkeit', kraft);
  flaecheLegen(l, e, abschluss, b.ziel, e, { x: e.blickX, z: e.blickZ }, summe, kraft);
}

/** Wer gerade fleißig ist, dessen Wartezeiten laufen schneller ab. */
export function fleissSchritt(l: Lauf, e: Einheit): void {
  const s = staerke(e, 'fleissig');
  if (!s) return;
  const { takt } = l.stand;
  const weniger = Math.floor((takt + 1) * s) - Math.floor(takt * s);
  for (const t of TASTEN) if (e.bereitAb[t] > takt && e.bereitAb[t] < GESPERRT) e.bereitAb[t] = Math.max(takt, e.bereitAb[t] - weniger);
}

/** Wer einmal je Kampf nicht umfällt, steht hier unverwundbar wieder da. */
function trotzen(l: Lauf, e: Einheit): boolean {
  const t = eigenheit(e, 'trotz');
  if (!t || e.trotzVerbraucht) return false;
  e.trotzVerbraucht = true;
  e.leben = e.werte.leben * t.leben;
  e.zustaende = e.zustaende.filter((z) => !KONTROLLE.includes(z.art) || z.art === 'getragen');
  zustandGeben(l, e, e, 'unverwundbar', t.dauer);
  l.ereignisse.push({ art: 'trotzt', einheit: e.id });
  return true;
}

/** Der einzige Gegner in der Nähe, den sich Robin gerade zur Brust nimmt. Stehen dort mehrere oder keiner, ist es niemand. Wen sein Team nicht sieht, der zählt nicht mit. */
export function zurBrust(stand: Spielstand, e: Einheit): Einheit | null {
  const p = kampfdaten(e).passive;
  if (p.art !== 'zurBrust') return null;
  const da = stand.einheiten.filter((g) => g.team !== e.team && lebt(g) && abstand(g, e) <= p.radius && !hat(g, 'entrueckt') && sichtbarFuer(stand, e.team, g));
  return da.length === 1 ? da[0] : null;
}

export function stuerzen(l: Lauf, e: Einheit, von: Einheit | null): void {
  const { verfolger } = e;
  const durch = von ?? l.stand.einheiten.find((u) => u.id === verfolger?.von && l.stand.takt <= verfolger.bis) ?? null;
  loslassen(l, e);
  Object.assign(e, {
    leben: 0, gefallen: l.stand.takt, belebung: 0, weg: [], auftrag: 'nichts', auftragsziel: null, angriffsziel: null,
    handlung: null, vormerkung: null, verschiebung: null, zustaende: [], spur: null, traegt: null, runde: null, faehrte: null, abschluss: null, ladung: null, belege: [],
  });
  if (['laufen', 'mitmachen', 'gehilfe', 'extreme', 'kombo'].includes(kampfdaten(e).passive.art)) e.passiv.zaehler = 0;
  if (pulsdaten(e)) e.mana = 0;
  const attrappe = l.stand.attrappen.find((a) => a.von === e.id);
  if (attrappe) attrappeEntfernen(l, attrappe, NIEMAND);
  e.statistik.tode++;
  const { beteiligt } = e;
  e.beteiligt = {};
  l.ereignisse.push({ art: 'gefallen', einheit: e.id, durch: durch?.id ?? NIEMAND });
  if (!durch) return;
  durch.statistik.kills++;
  for (const u of l.stand.einheiten) {
    if (u.team !== durch.team || u.id === durch.id || (beteiligt[u.id] ?? 0) < l.stand.takt) continue;
    u.statistik.vorlagen++;
    if (lebt(u)) ausloesen(l, u, 'beteiligt', e);
  }
  if (!lebt(durch)) return;
  stempeln(l, durch, e, true);
  ausloesen(l, durch, 'kill', e);
  ausloesen(l, durch, 'beteiligt', e);
}

/** Urheber von Schilden aus überschüssiger Heilung. */
const UEBERHEILT = -2;

/** Was man dem Partner gibt, fällt mit Heilkraft größer aus. */
const zuwendung = (von: Einheit | null, ziel: Einheit): number => (von && von !== ziel && von.team === ziel.team ? 1 + von.werte.heilkraft : 1);

export function heilen(l: Lauf, von: Einheit | null, ziel: Einheit, roh: number, geteilt = false): void {
  if (!lebt(ziel) || roh <= 0) return;
  const menge = roh * zuwendung(von, ziel) * (1 + ziel.werte.heilplus) * (1 - staerke(ziel, 'wund'));
  const mit = geteilt ? 0 : eigenheit(ziel, 'mitheilen');
  if (mit) {
    for (const p of l.stand.einheiten) if (p.team === ziel.team && p.id !== ziel.id && abstand(p, ziel) <= PARTNERNAEHE) heilen(l, ziel, p, menge * mit, true);
  }
  const wirklich = Math.min(menge, ziel.werte.leben - ziel.leben);
  const zuViel = ziel.werte.leben * eigenheitSumme(ziel, 'ueberheilung');
  if (zuViel && menge > wirklich) {
    // Ein eigener Schild je Figur, der sich bis zur Grenze auffüllt
    const da = ziel.zustaende.find((z) => z.art === 'schild' && z.von === UEBERHEILT);
    const bis = l.stand.takt + inTakten(6);
    if (da) Object.assign(da, { bis, staerke: Math.min(zuViel, da.staerke + menge - wirklich) });
    else ziel.zustaende.push({ art: 'schild', bis, staerke: Math.min(zuViel, menge - wirklich), von: UEBERHEILT });
  }
  if (wirklich <= 0) return;
  ziel.leben += wirklich;
  if (von) von.statistik.heilung += wirklich;
  l.ereignisse.push({ art: 'heilung', ziel: ziel.id, menge: wirklich });
}

const KONTROLLE: readonly Zustandsart[] = ['betaeubt', 'verwurzelt', 'verlangsamt', 'verwirrt', 'heimwaerts', 'betoert', 'getragen', 'stumm'];
/** Das wischt ein Großputz weg. */
const SCHMUTZ: readonly Zustandsart[] = ['verlangsamt', 'verwurzelt', 'brennt'];
export const schmutzig = (e: Einheit): boolean => SCHMUTZ.some((z) => hat(e, z));

/** Ist Kev gerade durch nichts aus der Ruhe zu bringen? */
export const inRuhe = (stand: Spielstand, e: Einheit): boolean => kampfdaten(e).passive.art === 'ruhe' && lebt(e) && stand.takt >= e.passiv.bis;

/** Lässt eine Betäubung oder Bremse abprallen. Kommt mit demselben Treffer noch eine zweite, prallt sie mit ab. */
function ruhigBleiben(l: Lauf, von: Einheit | null, ziel: Einheit): boolean {
  const p = kampfdaten(ziel).passive;
  if (p.art !== 'ruhe') return false;
  const pause = inTakten(p.abklingzeit);
  if (l.stand.takt === ziel.passiv.bis - pause) return true;
  if (!inRuhe(l.stand, ziel)) return false;
  ziel.passiv.bis = l.stand.takt + pause;
  l.ereignisse.push({ art: 'bleibtRuhig', einheit: ziel.id, von: von?.id ?? NIEMAND });
  return true;
}

export function zustandGeben(l: Lauf, von: Einheit | null, ziel: Einheit, art: Zustandsart, dauer: number, wert = 1): void {
  if (!lebt(ziel)) return;
  const fremd = KONTROLLE.includes(art) && von !== ziel;
  if (fremd && (hat(ziel, 'unaufhaltsam') || unantastbar(ziel) || ruhigBleiben(l, von, ziel))) return;
  const wer = von?.id ?? NIEMAND;
  const bis = l.stand.takt + inTakten(dauer * (fremd ? 1 - ziel.werte.zaehigkeit : 1));
  const gleich = ziel.zustaende.find((z) => z.art === art && z.von === wer && art !== 'schild' && z.staerke === wert);
  if (gleich) gleich.bis = Math.max(gleich.bis, bis);
  else ziel.zustaende.push({ art, bis, staerke: wert, von: wer });
  if (art === 'heimwaerts' || art === 'betoert') ziel.heimweg = [];
  if (art === 'unaufhaltsam') ziel.zustaende = ziel.zustaende.filter((z) => !KONTROLLE.includes(z.art));
  // In der neuen Form sind die getauschten Fähigkeiten sofort bereit
  if (art === 'verwandelt') for (const t of TASTEN) if (kampfdaten(ziel).verwandelt?.[t]) ziel.bereitAb[t] = l.stand.takt;
  l.ereignisse.push({ art: 'zustand', ziel: ziel.id, zustand: art });
}

/** Weitester freier Punkt in einer Richtung, ohne durch eine Mauer zu gehen. */
export function gleitenBis(nav: Navigation, von: Punkt, richtung: Punkt, weite: number): Punkt {
  const schritt = 0.1;
  let p = { x: von.x, z: von.z };
  for (let d = schritt; d < weite + schritt; d += schritt) {
    const s = Math.min(d, weite);
    const q = { x: von.x + richtung.x * s, z: von.z + richtung.z * s };
    if (!nav.istFrei(q)) break;
    p = q;
  }
  return p;
}

export function richtungNach(a: Punkt, b: Punkt, ersatz: Punkt): Punkt {
  const d = abstand(a, b);
  return d < 1e-6 ? { x: ersatz.x, z: ersatz.z } : { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
}

function stossen(l: Lauf, von: Einheit | null, ziel: Einheit, w: Extract<Wirkung, { art: 'stoss' }>, ursprung: Punkt): void {
  // Wer auf dem Arm liegt, geht mit seinem Träger mit
  if (!lebt(ziel) || hat(ziel, 'unaufhaltsam') || unantastbar(ziel) || hat(ziel, 'getragen')) return;
  const weg = richtungNach(ursprung, ziel, { x: von?.blickX ?? 0, z: von?.blickZ ?? 1 });
  // Ohne Verursacher, also bei einem Gaststar, geht es zur Mitte der Fläche
  const mitte = von ?? ursprung;
  let r = w.richtung === 'her' ? richtungNach(ziel, mitte, weg) : weg;
  if (w.richtung === 'seite' && von) {
    // Quer zur Fahrt nach links oder rechts, je nachdem, wo das Ziel steht, und etwas mit nach vorn
    const seite = von.blickX * weg.z - von.blickZ * weg.x < 0 ? -1 : 1;
    const [x, z] = [-von.blickZ * seite + von.blickX * 0.55, von.blickX * seite + von.blickZ * 0.55];
    const lang = Math.hypot(x, z);
    r = { x: x / lang, z: z / lang };
  }
  if (w.richtung === 'weiter' && ziel.weg.length) r = { x: ziel.blickX, z: ziel.blickZ };
  // Beim Heranziehen bleibt eine Armlänge Abstand
  const weite = w.richtung === 'her' ? Math.min(w.weite, abstand(mitte, ziel) - (von ? 1.3 : 0.7)) : w.weite;
  if (weite <= 0) return;
  const nach = w.richtung === 'her' || w.ueberMauern
    ? l.navigation.naechsterFreierPunkt({ x: ziel.x + r.x * weite, z: ziel.z + r.z * weite })
    : gleitenBis(l.navigation, ziel, r, weite);
  loslassen(l, ziel);
  ziel.handlung = null;
  ziel.verschiebung = {
    eigen: false, von: { x: ziel.x, z: ziel.z }, nach, beginn: l.stand.takt, ende: l.stand.takt + inTakten(w.dauer), taste: null, nr: 0,
    verwandelt: false, getroffen: [], werfer: null, kraft: 1, hoch: w.hoch ?? 0, portal: false,
  };
  if (w.richtung === 'weiter') l.ereignisse.push({ art: 'ausgerutscht', einheit: von?.id ?? NIEMAND, ziel: ziel.id, x: ziel.x, z: ziel.z });
}

/** Setzt ab, wen die Figur gerade trägt, ohne ihn zu werfen. */
export function loslassen(l: Lauf, e: Einheit): void {
  if (!e.traegt) return;
  const ziel = l.stand.einheiten.find((u) => u.id === e.traegt!.ziel)!;
  e.traegt = null;
  if (!lebt(ziel) || !hat(ziel, 'getragen')) return;
  ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'getragen');
  Object.assign(ziel, l.navigation.naechsterFreierPunkt({ x: e.x + e.blickX * 0.9, z: e.z + e.blickZ * 0.9 }));
  l.ereignisse.push({ art: 'losgelassen', einheit: e.id, ziel: ziel.id });
}

/** Wer liegt in Griffweite? Von mehreren der nächste. */
export function inGriffweite(l: Lauf, e: Einheit, b: Extract<Baustein, { art: 'packen' }>, r: Punkt): Einheit | null {
  const cos = Math.cos(((b.grad / 2) * Math.PI) / 180);
  return l.stand.einheiten
    .filter((g) => g.team !== e.team && lebt(g) && !hat(g, 'getragen') && !hat(g, 'unaufhaltsam') && !unantastbar(g) && (g.verschiebung?.werfer ?? null) === null && sichtbarFuer(l.stand, e.team, g))
    .map((g) => ({ g, d: abstand(e, g), w: richtungNach(e, g, r) }))
    .filter(({ d, w }) => d <= b.weite + TREFFER_RADIUS * 0.6 && (d < 0.7 || w.x * r.x + w.z * r.z >= cos))
    .sort((a, c) => a.d - c.d)[0]?.g ?? null;
}

function packen(l: Lauf, e: Einheit, her: Herkunft, b: Extract<Baustein, { art: 'packen' }>, r: Punkt): void {
  const ziel = inGriffweite(l, e, b, r);
  if (!ziel) {
    e.bereitAb[her.taste] = l.stand.takt + inTakten(b.daneben);
    l.ereignisse.push({ art: 'insLeere', einheit: e.id });
    return;
  }
  loslassen(l, ziel);
  const bis = l.stand.takt + inTakten(b.dauer);
  Object.assign(ziel, { handlung: null, vormerkung: null, verschiebung: null, spur: null, zustaende: ziel.zustaende.filter((z) => z.art !== 'getarnt') });
  ziel.zustaende.push({ art: 'getragen', bis: bis + 2, staerke: 1, von: e.id });
  e.traegt = { ...her, ziel: ziel.id, bis };
  l.ereignisse.push({ art: 'gepackt', einheit: e.id, ziel: ziel.id });
}

/** Setzt den Gegner über den Kopf hinweg hinter sich ab, ohne sich umzudrehen. Mauern sind dabei kein Hindernis. */
function absetzen(l: Lauf, e: Einheit, ziel: Einheit): void {
  const { ziel: _, bis: __, ...her } = e.traegt!;
  const { wurf } = bausteinVon<'packen'>(e, her);
  const r = { x: -e.blickX, z: -e.blickZ };
  const weite = wurf.weite;
  const ort = l.navigation.naechsterFreierPunkt({ x: e.x + r.x * weite, z: e.z + r.z * weite });
  e.traegt = null;
  e.angriffAb = l.stand.takt + inTakten(0.35);
  ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'getragen');
  ziel.verschiebung = {
    eigen: false, von: { x: e.x + r.x * 0.6, z: e.z + r.z * 0.6 }, nach: ort, beginn: l.stand.takt, ende: l.stand.takt + inTakten(0.18 + abstand(e, ort) / wurf.tempo),
    ...her, getroffen: [], werfer: e.id, kraft: 1, hoch: 1.3 + weite * 0.16, portal: false,
  };
  l.ereignisse.push({ art: 'geworfen', einheit: e.id, ziel: ziel.id, x: ort.x, z: ort.z });
}

/** Hält den Gegner auf dem Arm fest. Wird der Träger selbst außer Gefecht gesetzt, fällt er herunter. */
export function tragenSchritt(l: Lauf, e: Einheit): void {
  if (!e.traegt) return;
  const ziel = l.stand.einheiten.find((u) => u.id === e.traegt!.ziel)!;
  if (!lebt(ziel) || !hat(ziel, 'getragen')) e.traegt = null;
  else if (ausserGefecht(e)) loslassen(l, e);
  else if (l.stand.takt >= e.traegt.bis) absetzen(l, e, ziel);
  else Object.assign(ziel, { x: e.x, z: e.z, blickX: e.blickX, blickZ: e.blickZ });
}

/** Feste Mengen wachsen mit der Stufe, sonst wären Fähigkeiten am Ende des Matchs wertlos. */
const jeStufe = (e: Einheit): number => 1 + STUFE.faehigkeit * (e.stufe - 1);

/**
 * Wendet eine Liste von Wirkungen an. `ursprung` bestimmt, von wo ein Stoß kommt,
 * `vorrat` ist der von der Fähigkeit verbrauchte Vorrat, `kraft` macht Mengen größer und Zustände länger. Ohne `von` steckt ein Gaststar oder eine Pflanze dahinter.
 */
export function wirken(
  l: Lauf, von: Einheit | null, ziel: Einheit, liste: readonly Wirkung[], ursprung: Punkt, vorrat = 0, quelle: Quelle = von ? 'faehigkeit' : 'umwelt', kraft = 1,
): void {
  const stufe = von ? jeStufe(von) : 1;
  for (const w of liste) {
    if (!lebt(ziel)) return;
    switch (w.art) {
      case 'schaden':
        schadenZufuegen(
          l, von, ziel, (w.grund * stufe + (w.angriff ?? 0) * (von?.werte.angriff ?? 0) + (w.macht ?? 0) * (von?.werte.macht ?? 0)
            + (w.leben ?? 0) * (von?.werte.leben ?? 0) + (w.zielleben ?? 0) * ziel.werte.leben + (w.jeVorrat ?? 0) * vorrat) * kraft, w.typ, quelle,
        );
        break;
      case 'brand': {
        const jeSekunde = w.grund * stufe + (w.angriff ?? 0) * (von?.werte.angriff ?? 0) + (w.macht ?? 0) * (von?.werte.macht ?? 0) + (w.zielleben ?? 0) * ziel.werte.leben;
        const wer = von?.id ?? NIEMAND;
        const bis = l.stand.takt + inTakten(w.dauer);
        const da = ziel.zustaende.find((z) => z.art === 'brennt' && z.von === wer);
        if (da) Object.assign(da, { bis: Math.max(da.bis, bis), staerke: Math.max(da.staerke, jeSekunde) });
        else zustandGeben(l, von, ziel, 'brennt', w.dauer, jeSekunde);
        break;
      }
      case 'zerlegen': {
        const da = ziel.zustaende.find((z) => z.art === 'zerlegt');
        if (da) Object.assign(da, { bis: Math.max(da.bis, l.stand.takt + inTakten(w.dauer)), staerke: Math.max(da.staerke, Math.min(w.hoechstens, da.staerke + w.je)) });
        else zustandGeben(l, von, ziel, 'zerlegt', w.dauer, w.je);
        break;
      }
      case 'heilung':
        heilen(l, von, ziel, (w.menge * stufe + (w.macht ?? 0) * (von?.werte.macht ?? 0) + (w.anteil ?? 0) * ziel.werte.leben + (w.jeVorrat ?? 0) * vorrat) * kraft);
        break;
      case 'opfern': {
        const menge = Math.min(ziel.werte.leben * w.anteil, ziel.leben - 1);
        if (menge <= 0) break;
        ziel.leben -= menge;
        l.ereignisse.push({ art: 'geopfert', einheit: ziel.id, menge });
        break;
      }
      case 'abkuehlen':
        for (const t of w.nur ?? TASTEN) {
          const anteil = t === 'r' ? w.ultimate ?? 0 : w.anteil;
          const rest = ziel.bereitAb[t] - l.stand.takt;
          if (rest > 0 && ziel.bereitAb[t] < GESPERRT) ziel.bereitAb[t] = l.stand.takt + Math.ceil(rest * (1 - anteil));
        }
        break;
      case 'zustand': {
        const wert = w.zustand === 'schild' ? ((w.staerke ?? 0) * stufe + (w.macht ?? 0) * (von?.werte.macht ?? 0) + (w.anteil ?? 0) * ziel.werte.leben) * zuwendung(von, ziel) * kraft : w.staerke;
        zustandGeben(l, von, ziel, w.zustand, (w.dauer + (w.jeVorrat ?? 0) * vorrat) * (w.zustand === 'schild' ? 1 : kraft), wert);
        break;
      }
      case 'sammeln':
        if (!von) break;
        von.vorrat = Math.min(w.hoechstens, von.vorrat + 1);
        l.ereignisse.push({ art: 'gesammelt', einheit: von.id, ziel: ziel.id, vorrat: von.vorrat });
        break;
      case 'manaraub': {
        if (!von) break;
        // Ein Puls lässt sich nicht klauen
        const menge = pulsdaten(ziel) ? 0 : Math.min(w.menge, ziel.mana);
        ziel.mana -= menge;
        von.mana = Math.min(von.werte.mana, von.mana + menge);
        l.ereignisse.push({ art: 'manaraub', einheit: von.id, ziel: ziel.id, menge });
        break;
      }
      case 'puls':
        if (von) pulsGeben(l, von, w.menge);
        break;
      case 'reinigen':
        if (!schmutzig(ziel)) break;
        ziel.zustaende = ziel.zustaende.filter((z) => !SCHMUTZ.includes(z.art));
        l.ereignisse.push({ art: 'gereinigt', einheit: von?.id ?? NIEMAND, ziel: ziel.id });
        break;
      case 'stoss':
        stossen(l, von, ziel, w, ursprung);
        break;
      case 'spaeter':
        if (!von) break;
        l.stand.spaeter.push({
          id: l.stand.naechsteId++, von: von.id, ziel: ziel.id, zeichen: w.zeichen, beginn: l.stand.takt, faellig: l.stand.takt + inTakten(w.nach), wirkungen: w.wirkungen, gewinn: null,
        });
        l.ereignisse.push({ art: 'aufgetischt', einheit: von.id, ziel: ziel.id, zeichen: w.zeichen, dauer: w.nach });
        break;
      case 'wette':
        if (!von) break;
        // Auf denselben Gegner läuft höchstens eine Wette, eine neue ersetzt die alte
        l.stand.spaeter = l.stand.spaeter.filter((s) => !(s.gewinn && s.von === von.id && s.ziel === ziel.id));
        l.stand.spaeter.push({
          id: l.stand.naechsteId++, von: von.id, ziel: ziel.id, zeichen: w.zeichen, beginn: l.stand.takt, faellig: l.stand.takt + inTakten(w.dauer), wirkungen: w.verlust, gewinn: w.gewinn,
        });
        l.ereignisse.push({ art: 'aufgetischt', einheit: von.id, ziel: ziel.id, zeichen: w.zeichen, dauer: w.dauer });
        break;
    }
  }
}

/** Wer brennt, verliert jede halbe Sekunde Leben. */
export function brandSchritt(l: Lauf, e: Einheit): void {
  if ((l.stand.takt + e.id * 7) % 30) return;
  for (const z of e.zustaende.filter((x) => x.art === 'brennt')) {
    schadenZufuegen(l, l.stand.einheiten.find((u) => u.id === z.von) ?? null, e, z.staerke / 2, 'magie', 'effekt');
  }
}

/** Treffer einer Fähigkeit bei einem Gegner, samt passiver Fähigkeit des Angreifers. */
export function faehigkeitTrifft(l: Lauf, von: Einheit, ziel: Einheit, liste: readonly Wirkung[], ursprung: Punkt, taste: Ausloesetaste | null, vorrat = 0, kraft = 1): void {
  if (!lebt(ziel)) return;
  if (hat(ziel, 'abgeschirmt') && !unantastbar(ziel)) {
    ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'abgeschirmt');
    l.ereignisse.push({ art: 'abgeprallt', einheit: von.id, ziel: ziel.id });
    return;
  }
  const immun = hat(ziel, 'unaufhaltsam') || unantastbar(ziel);
  stempeln(l, von, ziel, false);
  if (!unantastbar(ziel)) komboZaehlen(l, von, ziel, taste);
  wirken(l, von, ziel, liste, ursprung, vorrat, 'faehigkeit', kraft);
  if (lebt(von)) ausloesen(l, von, 'faehigkeit', ziel);
  if (lebt(ziel)) ausloesen(l, ziel, 'getroffen', von);
  mitfilmen(l, von, ziel);
  const p = kampfdaten(von).passive;
  if (p.art === 'markieren') zustandGeben(l, von, ziel, 'markiert', p.dauer);
  const kontrolle = liste.some((w) => w.art === 'stoss' || (w.art === 'zustand' && ['betaeubt', 'verwurzelt', 'verwirrt', 'heimwaerts', 'betoert'].includes(w.zustand)));
  if (p.art === 'beiKontrolle' && kontrolle && !immun && lebt(von) && l.stand.takt >= von.passiv.bis) {
    von.passiv.bis = l.stand.takt + inTakten(p.abklingzeit);
    wirken(l, von, von, p.wirkungen, von);
  }
}

/** Stempel in den Reisepass: je Gegner einer für den ersten Treffer und einer fürs Besiegen. */
function stempeln(l: Lauf, von: Einheit, ziel: Einheit, sieg: boolean): void {
  const p = kampfdaten(von).passive;
  if (p.art !== 'stempel' || !lebt(von) || von.stempel.length >= p.hoechstens) return;
  if (von.stempel.filter((id) => id === ziel.id).length >= (sieg ? 2 : 1)) return;
  von.stempel.push(ziel.id);
  l.ereignisse.push({ art: 'gestempelt', einheit: von.id, ziel: ziel.id, stand: von.stempel.length, sieg });
}

/** Ein Treffer von `von` bringt dem filmenden Partner ein Herz. Sind genug beisammen, haben beide etwas davon. */
function mitfilmen(l: Lauf, von: Einheit, ziel: Einheit): void {
  for (const e of l.stand.einheiten) {
    const p = kampfdaten(e).passive;
    if (p.art !== 'mitfilmen' || e.team !== von.team || e.id === von.id || !lebt(e) || l.stand.takt < e.passiv.bis) continue;
    e.passiv.bis = l.stand.takt + inTakten(p.pause);
    e.passiv.zaehler++;
    l.ereignisse.push({ art: 'herz', einheit: e.id, von: von.id, ziel: ziel.id, herzen: e.passiv.zaehler });
    if (e.passiv.zaehler < p.n) continue;
    e.passiv.zaehler = 0;
    l.ereignisse.push({ art: 'storyVoll', einheit: e.id, partner: von.id });
    for (const u of [e, von]) wirken(l, e, u, p.wirkungen, e);
  }
}

/** Zaubert jemand, lässt sich ein leicht zu überredender Partner davon anstecken. */
function anstecken(l: Lauf, von: Einheit): void {
  for (const e of l.stand.einheiten) {
    const p = kampfdaten(e).passive;
    if (p.art !== 'mitmachen' || e.team !== von.team || e.id === von.id || !lebt(e)) continue;
    e.passiv.bis = l.stand.takt + inTakten(p.dauer);
    if (!e.passiv.zaehler) l.ereignisse.push({ art: 'ueberredet', einheit: e.id, von: von.id });
    e.passiv.zaehler = 1;
  }
}

/** Nach jeder eigenen Fähigkeit steht ein Mitarbeiter mehr bereit. */
function gehilfeRufen(l: Lauf, e: Einheit): void {
  const p = kampfdaten(e).passive;
  if (p.art !== 'gehilfe') return;
  e.passiv.zaehler = Math.min(p.hoechstens, e.passiv.zaehler + 1);
  e.passiv.bis = l.stand.takt + inTakten(p.dauer);
  l.ereignisse.push({ art: 'gehilfeKommt', einheit: e.id, da: e.passiv.zaehler });
}

/** Unter diesem Zeichen stehen rennende Mitarbeiter in `stand.spaeter`. */
export const FUSSVOLK = 'fussvolk';
/** So lange dauert es, bis ein Mitarbeiter überhaupt losrennt. Zwei zugleich laufen mit diesem Abstand hintereinander her. */
const ANLAUF = 0.25;

/** Schickt wartende Mitarbeiter los, sobald ein Gegner nah genug ist, oder nach Hause, wenn lange keiner kommt. */
export function gehilfenSchritt(l: Lauf, e: Einheit): void {
  const p = kampfdaten(e).passive;
  if (p.art !== 'gehilfe' || !e.passiv.zaehler) return;
  const { stand } = l;
  if (stand.takt >= e.passiv.bis) {
    e.passiv.zaehler = 0;
    l.ereignisse.push({ art: 'gehilfeGeht', einheit: e.id });
    return;
  }
  if (stand.spaeter.some((s) => s.von === e.id && s.zeichen === FUSSVOLK && stand.takt - s.beginn < inTakten(ANLAUF))) return;
  const ziel = stand.einheiten
    .filter((g) => g.team !== e.team && lebt(g) && !unantastbar(g) && abstand(g, e) <= p.radius && sichtbarFuer(stand, e.team, g))
    .sort((a, b) => abstand(a, e) - abstand(b, e))[0];
  if (!ziel) return;
  const dauer = ANLAUF + abstand(e, ziel) / p.tempo;
  e.passiv.zaehler--;
  stand.spaeter.push({ id: stand.naechsteId++, von: e.id, ziel: ziel.id, zeichen: FUSSVOLK, beginn: stand.takt, faellig: stand.takt + inTakten(dauer), wirkungen: p.treffer, gewinn: null });
  l.ereignisse.push({ art: 'gehilfeLos', einheit: e.id, ziel: ziel.id, dauer, da: e.passiv.zaehler });
}

/** Ist die Figur gerade überredet? Dann wirkt ihre nächste Fähigkeit stärker. */
export const ueberredet = (stand: Spielstand, e: Einheit): boolean => kampfdaten(e).passive.art === 'mitmachen' && e.passiv.zaehler > 0 && stand.takt < e.passiv.bis;

/** Käme diese Taste jetzt von der anderen Seite als die letzte Fähigkeit? Dann wirkt sie stärker. */
export function wechselt(stand: Spielstand, e: Einheit, taste: Ausloesetaste): boolean {
  const p = kampfdaten(e).passive;
  return p.art === 'extreme' && istTaste(taste) && e.passiv.zaehler > 0 && stand.takt < e.passiv.bis && e.passiv.zaehler !== (p.zweite.includes(taste) ? 2 : 1);
}

/** Löst Überredung, Ass oder Seitenwechsel ein und liefert den Faktor für die Fähigkeit, die gerade beginnt. */
function einloesen(l: Lauf, e: Einheit, taste: Ausloesetaste): number {
  const p = kampfdaten(e).passive;
  if (p.art === 'gezinkt' && istTaste(taste)) {
    const ass = assBereit(e);
    e.passiv.zaehler = ass ? 0 : e.passiv.zaehler + 1;
    if (ass) l.ereignisse.push({ art: 'gezinkt', einheit: e.id, taste });
    else if (assBereit(e)) l.ereignisse.push({ art: 'assBereit', einheit: e.id });
    return ass ? 1 + p.mehr : 1;
  }
  if (p.art === 'extreme' && istTaste(taste)) {
    const ja = wechselt(l.stand, e, taste);
    e.passiv.zaehler = p.zweite.includes(taste) ? 2 : 1;
    e.passiv.bis = l.stand.takt + inTakten(p.dauer);
    if (!ja) return 1;
    l.ereignisse.push({ art: 'gewechselt', einheit: e.id, taste, seite: e.passiv.zaehler });
    return 1 + p.mehr;
  }
  if (p.art !== 'mitmachen' || !istTaste(taste)) return 1;
  const ja = ueberredet(l.stand, e);
  e.passiv.zaehler = 0;
  if (!ja) return 1;
  l.ereignisse.push({ art: 'mitgemacht', einheit: e.id, taste });
  return 1 + p.mehr;
}

/** Wie oft hat `von` dieses Ziel im laufenden Ballwechsel schon getroffen? */
export const punktestand = (stand: Spielstand, von: Einheit, ziel: Einheit): number =>
  ziel.zustaende.find((z) => z.art === 'angezaehlt' && z.von === von.id && z.bis > stand.takt)?.staerke ?? 0;

/** Der aufgeladene Schlag, falls gerade einer bereit ist. */
export const ladungsdaten = (stand: Spielstand, e: Einheit) => (e.ladung && stand.takt < e.ladung.bis ? bausteinVon<'schlag'>(e, e.ladung) : null);

export function angriffTrifft(l: Lauf, von: Einheit, ziel: Einheit): void {
  if (!lebt(ziel)) return;
  if (hat(von, 'geblendet')) {
    l.ereignisse.push({ art: 'daneben', einheit: von.id, ziel: ziel.id });
    return;
  }
  const p = kampfdaten(von).passive;
  const zusatz: Wirkung[] = [];
  const kritisch = von.werte.krit > 0 && naechsteZahl(l.stand.zufall) < von.werte.krit;
  let verstaerkt = false;
  if (p.art === 'markieren') {
    const i = ziel.zustaende.findIndex((z) => z.art === 'markiert' && z.von === von.id);
    if (i >= 0) {
      ziel.zustaende.splice(i, 1);
      verstaerkt = true;
    }
  } else if (p.art === 'jederNte') {
    von.passiv.zaehler = (von.passiv.zaehler + 1) % p.n;
    verstaerkt = von.passiv.zaehler === 0;
  } else if (p.art === 'ballwechsel') {
    const bisher = punktestand(l.stand, von, ziel) + 1;
    verstaerkt = bisher >= p.punkte.length;
    ziel.zustaende = ziel.zustaende.filter((z) => z.art !== 'angezaehlt' || z.von !== von.id);
    if (!verstaerkt) ziel.zustaende.push({ art: 'angezaehlt', bis: l.stand.takt + inTakten(p.dauer), staerke: bisher, von: von.id });
    l.ereignisse.push({ art: 'punkt', einheit: von.id, ziel: ziel.id, stand: bisher });
  } else if (p.art === 'laufen') {
    verstaerkt = von.passiv.zaehler >= p.meter;
    if (verstaerkt) von.passiv.zaehler = 0;
  } else if (p.art === 'puls') {
    verstaerkt = von.mana >= p.ab || hat(von, 'ausgerastet');
  } else if (p.art === 'stapeln') {
    if (l.stand.takt >= von.passiv.bis) von.passiv.zaehler = 0;
    von.passiv.zaehler = Math.min(p.hoechstens, von.passiv.zaehler + 1);
    von.passiv.bis = l.stand.takt + inTakten(p.dauer);
    von.zustaende = von.zustaende.filter((z) => z.art !== p.zustand);
    von.zustaende.push({ art: p.zustand, bis: von.passiv.bis, staerke: p.jeStapel * von.passiv.zaehler, von: von.id });
  }
  if (verstaerkt && 'bonus' in p) zusatz.push(...p.bonus);
  l.ereignisse.push({ art: 'angriffTrifft', einheit: von.id, ziel: ziel.id, verstaerkt, kritisch });
  stempeln(l, von, ziel, false);
  if (!unantastbar(ziel)) komboZaehlen(l, von, ziel, 'angriff');
  const geladen = ladungsdaten(l.stand, von);
  const ladung = von.ladung;
  if (geladen) {
    von.ladung = null;
    l.ereignisse.push({ art: 'ladungTrifft', einheit: von.id, ziel: ziel.id, taste: ladung!.taste, verstaerkt: ladung!.kraft > 1 });
  }
  const schlagen = (e: Einheit) => {
    schadenZufuegen(l, von, e, von.werte.angriff * (kritisch ? KRITISCH + von.werte.kritSchaden : 1), 'koerper', 'angriff', kritisch);
    wirken(l, von, e, zusatz, von, 0, 'angriff');
  };
  schlagen(ziel);
  if (geladen) wirken(l, von, ziel, geladen.bonus, von, 0, 'angriff', ladung!.kraft);
  mitfilmen(l, von, ziel);
  if (lebt(von)) ausloesen(l, von, 'angriff', ziel);
  if (lebt(von) && kritisch) ausloesen(l, von, 'krit', ziel);
  von.nachZauber = false;
  if (lebt(ziel)) ausloesen(l, ziel, 'getroffen', von);
  if (p.art !== 'puls' || !hat(von, 'ausgerastet')) return;
  // Wer ausrastet, trifft alle, die in der Nähe stehen
  for (const e of l.stand.einheiten) {
    if (e.team !== von.team && e.id !== ziel.id && lebt(e) && abstand(e, von) <= p.ausraster.radius) schlagen(e);
  }
}

/** Stellt einen Doppelgänger auf. Je Figur steht höchstens einer. */
function attrappeAufstellen(l: Lauf, e: Einheit, b: Extract<Baustein, { art: 'attrappe' }>): void {
  const { stand } = l;
  const alt = stand.attrappen.find((a) => a.von === e.id);
  if (alt) attrappeEntfernen(l, alt, NIEMAND);
  stand.attrappen.push({
    id: ATTRAPPE + e.id, von: e.id, team: e.team, x: e.x, z: e.z, blickX: e.blickX, blickZ: e.blickZ, treffer: b.treffer, leben: e.leben, beginn: stand.takt, bis: stand.takt + inTakten(b.dauer),
  });
  l.ereignisse.push({ art: 'attrappeSteht', einheit: e.id, x: e.x, z: e.z });
}

function attrappeEntfernen(l: Lauf, a: Attrappe, durch: number): void {
  l.stand.attrappen = l.stand.attrappen.filter((x) => x !== a);
  for (const e of l.stand.einheiten) if (e.angriffsziel === a.id) Object.assign(e, { angriffsziel: null, auftrag: e.auftrag === 'angreifen' ? 'nichts' : e.auftrag });
  l.ereignisse.push({ art: 'attrappeWeg', einheit: a.von, durch, x: a.x, z: a.z });
}

export function attrappeTreffen(l: Lauf, a: Attrappe, durch: number): void {
  if (!l.stand.attrappen.includes(a)) return;
  a.treffer--;
  l.ereignisse.push({ art: 'attrappeTrifft', einheit: durch, attrappe: a.id, x: a.x, z: a.z });
  if (a.treffer <= 0) attrappeEntfernen(l, a, durch);
}

export function attrappenSchritt(l: Lauf): void {
  for (const a of l.stand.attrappen.filter((x) => l.stand.takt >= x.bis)) attrappeEntfernen(l, a, NIEMAND);
}

/** So viel schneller fliegt ein Ass. */
const ASS_TEMPO = 1.5;

/** Angriff nach dem Ausholen: Nahkämpfer treffen sofort, Fernkämpfer schicken ein Geschoss los. */
export function angriffAusfuehren(l: Lauf, von: Einheit, ziel: Einheit | Pflanze | Attrappe): void {
  von.enttarntBis = l.stand.takt + inTakten(VERRATEN.dauer);
  const pflanze = 'beet' in ziel ? ziel : null;
  if (von.werte.reichweite < FERNKAMPF_AB) {
    if (pflanze) pflanzeTreffen(l, von, pflanze);
    else if (ziel.id >= ATTRAPPE) attrappeTreffen(l, ziel as Attrappe, von.id);
    else angriffTrifft(l, von, ziel as Einheit);
    return;
  }
  const r = richtungNach(von, ziel, { x: von.blickX, z: von.blickZ });
  const id = l.stand.naechsteId++;
  const p = kampfdaten(von).passive;
  // Am letzten Ball sieht man schon beim Abschlag, dass er ein Ass wird
  const ass = p.art === 'ballwechsel' && 'zustaende' in ziel && punktestand(l.stand, von, ziel) === p.punkte.length - 1;
  const bild = ass ? p.bild : kampfdaten(von).angriffsbild!;
  l.ereignisse.push({ art: 'abgefeuert', einheit: von.id, bild, taste: null, x: von.x, z: von.z });
  l.stand.geschosse.push({
    id, von: von.id, team: von.team, bild, x: von.x + r.x * 0.6, z: von.z + r.z * 0.6,
    richtungX: r.x, richtungZ: r.z, beginn: l.stand.takt, tempo: ANGRIFFSGESCHOSS_TEMPO * (ass ? ASS_TEMPO : 1), radius: 0.2, rest: 60, verfolgt: pflanze ? null : ziel.id, pflanze: pflanze?.id ?? null, taste: null, nr: 0,
    verwandelt: false, trumpf: false, gruppe: id, getroffen: [], gruppentreffer: [], kraft: 1, abpraller: 0,
  });
}

/** Ein Biss vom Brezelstrauch tut gut, Knallerbsen fliegen einem um die Ohren. */
export function pflanzeTreffen(l: Lauf, e: Einheit, p: Pflanze): void {
  const { stand } = l;
  if (!stand.pflanzen.includes(p)) return;
  p.leben--;
  l.ereignisse.push({ art: 'geerntet', einheit: e.id, pflanze: p.id, was: p.art, rest: p.leben, x: p.x, z: p.z });
  if (p.leben <= 0) {
    stand.pflanzen = stand.pflanzen.filter((x) => x !== p);
    stand.beete[p.art][p.beet] = stand.takt + inTakten(PFLANZENZEIT[p.art].nach);
  }
  if (p.art === 'knallerbsen') {
    for (const u of stand.einheiten) {
      if (!lebt(u) || abstand(u, p) > KNALL.radius) continue;
      // Den Partner trifft es genauso. Wer selbst schlägt, fliegt von der Pflanze weg nach hinten
      stossen(l, null, u, { art: 'stoss', richtung: 'weg', weite: KNALL.weite, dauer: KNALL.dauer, hoch: KNALL.hoch, ueberMauern: true }, p);
    }
    return;
  }
  heilen(l, e, e, e.werte.leben * BISS.heilung);
  zustandGeben(l, e, e, 'schild', BISS.schildDauer, e.werte.leben * BISS.schild);
  if (!pulsdaten(e)) e.mana = Math.min(e.werte.mana, e.mana + e.werte.mana * BISS.mana);
  for (const t of TASTEN) {
    if (e.bereitAb[t] < GESPERRT) e.bereitAb[t] = Math.max(stand.takt, e.bereitAb[t] - inTakten(wartezeit(e, t) * BISS.erstattung));
  }
}

/** Schickt eine Figur durchs Portal. Unterwegs ist sie für niemanden zu fassen. */
export function portalBetreten(l: Lauf, e: Einheit, nr: number): void {
  const { stand, navigation } = l;
  const [hier, dort] = [stand.portale[nr], stand.portale[1 - nr]];
  const innen = richtungNach(dort, { x: 0, z: 0 }, { x: 0, z: 1 });
  const nach = navigation.naechsterFreierPunkt({ x: dort.x + innen.x * 1.1, z: dort.z + innen.z * 1.1 });
  e.portalAb = stand.takt + inTakten(PORTAL.abklingzeit);
  e.verschiebung = {
    eigen: true, von: { x: hier.x, z: hier.z }, nach, beginn: stand.takt, ende: stand.takt + inTakten(PORTAL.dauer), taste: null, nr: 0,
    verwandelt: false, getroffen: [], werfer: null, kraft: 1, hoch: 0, portal: true,
  };
  Object.assign(e, { weg: [], auftrag: 'nichts', auftragsziel: null, angriffsziel: null, handlung: null, vormerkung: null, spur: null, blickX: innen.x, blickZ: innen.z });
  e.zustaende.push({ art: 'entrueckt', bis: e.verschiebung.ende + 2, staerke: 1, von: e.id });
  l.ereignisse.push({ art: 'portalHinein', einheit: e.id, x: hier.x, z: hier.z, nachX: nach.x, nachZ: nach.z, dauer: PORTAL.dauer });
}

export function begrenzt(von: Punkt, ziel: Punkt, weite: number, blick: Punkt): Punkt {
  const d = abstand(von, ziel);
  if (d <= weite) return { x: ziel.x, z: ziel.z };
  const r = richtungNach(von, ziel, blick);
  return { x: von.x + r.x * weite, z: von.z + r.z * weite };
}

/** Jemand hat sich eine angezündet. Wer das nicht leiden kann, ist früher wieder auf der Palme. */
export function rauchMelden(l: Lauf, e: Einheit): void {
  const { stand } = l;
  for (const u of stand.einheiten) {
    const m = kampfdaten(u).faehigkeiten.r.rauchmelder;
    const rest = u.bereitAb.r - stand.takt;
    if (!m || u.id === e.id || !lebt(u) || rest <= 0 || u.bereitAb.r >= GESPERRT || abstand(u, e) > m.radius || !sichtbarFuer(stand, u.team, e)) continue;
    u.bereitAb.r = stand.takt + Math.ceil(rest * (1 - m.anteil));
    l.ereignisse.push({ art: 'rauchGerochen', einheit: u.id, von: e.id });
  }
}

/** Unter diesem Zeichen steht die Jugendgruppe in `stand.spaeter`, solange sie unterwegs ist. */
export const JUGEND = 'jugend';

/** Die Jugendgruppe in den Fähigkeiten einer Figur samt Herkunft, falls sie eine hat. */
function gruppendaten(e: Einheit): (Herkunft & { b: Extract<Baustein, { art: 'gruppe' }> }) | null {
  const { faehigkeiten } = kampfdaten(e);
  for (const taste of TASTEN) for (const [nr, b] of faehigkeiten[taste].bausteine.entries()) if (b.art === 'gruppe') return { taste, nr, verwandelt: false, b };
  return null;
}

/** Wen meint die Figur? Den Gegner in Reichweite, der dem Mauszeiger am nächsten steht. */
export function gemeinter(stand: Spielstand, e: Einheit, weite: number, maus: Punkt, geht: (g: Einheit) => boolean = () => true): Einheit | null {
  return stand.einheiten
    .filter((g) => g.team !== e.team && lebt(g) && !unantastbar(g) && geht(g) && abstand(e, g) <= weite && sichtbarFuer(stand, e.team, g))
    .sort((a, b) => abstand(a, maus) - abstand(b, maus))[0] ?? null;
}

/** Die Gruppe ist da und redet auf den Gegner ein. Die Figur springt hinterher, wenn sie gerade kann. */
function gruppeDa(l: Lauf, von: Einheit, ziel: Einheit): void {
  const { b, ...her } = gruppendaten(von)!;
  faehigkeitTrifft(l, von, ziel, b.treffer, von, her.taste);
  if (!lebt(von) || von.verschiebung || von.traegt || ausserGefecht(von) || hat(von, 'verwurzelt') || !lebt(ziel) || unantastbar(ziel)) return;
  const r = richtungNach(von, ziel, { x: von.blickX, z: von.blickZ });
  const nach = l.navigation.naechsterFreierPunkt(ziel);
  // Eine Fähigkeit, zu der er gerade ausholt, kommt gleich nach der Landung
  if (von.handlung?.art === 'angriff') von.handlung = null;
  Object.assign(von, { blickX: r.x, blickZ: r.z, weg: [] });
  von.verschiebung = {
    eigen: true, von: { x: von.x, z: von.z }, nach, beginn: l.stand.takt, ende: l.stand.takt + inTakten(Math.max(0.15, abstand(von, nach) / b.sprung.tempo)), ...her,
    // Unterwegs hält ihn niemand auf: Alle anderen gelten schon als getroffen
    getroffen: l.stand.einheiten.filter((u) => u.id !== ziel.id).map((u) => u.id), werfer: null, kraft: 1, hoch: b.sprung.hoch, portal: false,
  };
}

/** Mit wem lässt sich das Hütchenspiel spielen? Wer unaufhaltsam ist oder schon in fremden Händen, macht nicht mit. */
export const huetchenziel = (stand: Spielstand, e: Einheit, weite: number, maus: Punkt): Einheit | null =>
  gemeinter(stand, e, weite, maus, (g) => !hat(g, 'unaufhaltsam') && !hat(g, 'getragen') && (g.verschiebung?.werfer ?? null) === null);

/** Stülpt beiden ein Hütchen über. Für die Figur ist das ein Weg bis hinter den Gegner, an seinem Ende wird gelüftet. */
function huetchenSpielen(l: Lauf, e: Einheit, her: Herkunft, b: Extract<Baustein, { art: 'huetchen' }>, maus: Punkt, kraft: number): void {
  const { stand, navigation } = l;
  const ziel = huetchenziel(stand, e, b.weite, maus);
  if (!ziel) {
    e.bereitAb[her.taste] = stand.takt + inTakten(b.daneben);
    l.ereignisse.push({ art: 'insLeere', einheit: e.id });
    return;
  }
  loslassen(l, ziel);
  const ende = stand.takt + inTakten(b.dauer);
  for (const u of [e, ziel]) {
    u.zustaende = u.zustaende.filter((z) => z.art !== 'getarnt');
    for (const art of ['entrueckt', 'huetchen'] as const) u.zustaende.push({ art, bis: ende + 2, staerke: 1, von: e.id });
    Object.assign(u, { handlung: null, vormerkung: null, verschiebung: null, spur: null });
  }
  Object.assign(e, { auftrag: 'nichts', auftragsziel: null, angriffsziel: null, weg: [] });
  // War er mitten im Sprung über eine Mauer, steht er dahinter oder davor, nicht darin
  Object.assign(ziel, navigation.naechsterFreierPunkt(ziel));
  // Am liebsten genau dahinter. Steht dort eine Mauer, geht es Stück für Stück zur Seite
  const rundum = [180, 145, -145, 110, -110, 70, -70, 0].map((grad) => {
    const [c, s] = [Math.cos((grad * Math.PI) / 180), Math.sin((grad * Math.PI) / 180)];
    return { x: ziel.x + (ziel.blickX * c + ziel.blickZ * s) * b.abstand, z: ziel.z + (ziel.blickZ * c - ziel.blickX * s) * b.abstand };
  });
  const nach = rundum.find((p) => navigation.istFrei(p)) ?? navigation.naechsterFreierPunkt(rundum[0]);
  const r = richtungNach(nach, ziel, { x: ziel.blickX, z: ziel.blickZ });
  Object.assign(e, { blickX: r.x, blickZ: r.z });
  e.verschiebung = {
    eigen: true, von: { x: e.x, z: e.z }, nach, beginn: stand.takt, ende, ...her, getroffen: [ziel.id], werfer: null, kraft, hoch: 0, portal: false,
  };
  l.ereignisse.push({ art: 'huetchenDrauf', einheit: e.id, ziel: ziel.id, x: nach.x, z: nach.z, dauer: b.dauer });
}

/** Alle drei Hütchen gehen hoch: Die Figur steht hinter dem Gegner und schlägt zu. */
function huetchenLueften(l: Lauf, e: Einheit, taste: Ausloesetaste, b: Extract<Baustein, { art: 'huetchen' }>, kraft: number): void {
  const ziel = l.stand.einheiten.find((u) => u !== e && u.zustaende.some((z) => z.art === 'huetchen' && z.von === e.id));
  for (const u of ziel ? [e, ziel] : [e]) u.zustaende = u.zustaende.filter((z) => z.art !== 'huetchen' && z.art !== 'entrueckt');
  if (!ziel) return;
  l.ereignisse.push({ art: 'huetchenWeg', einheit: e.id, ziel: ziel.id });
  wirken(l, e, e, b.selbst, e, 0, 'faehigkeit', kraft);
  faehigkeitTrifft(l, e, ziel, b.treffer, e, taste, 0, kraft);
  if (!lebt(e) || !lebt(ziel)) return;
  // Gleich weiterschlagen, wenn der Spieler inzwischen nichts anderes befohlen hat
  e.angriffAb = Math.min(e.angriffAb, l.stand.takt);
  if (e.auftrag === 'nichts') Object.assign(e, { auftrag: 'angreifen', angriffsziel: ziel.id, auftragsziel: null, weg: [] });
}

/** Löst alle Bausteine einer Fähigkeit aus. */
export function faehigkeitAusfuehren(l: Lauf, e: Einheit, taste: Ausloesetaste, verwandelt: boolean, zielRoh: Punkt): void {
  const f = faehigkeit(e, taste, verwandelt);
  const blick = { x: e.blickX, z: e.blickZ };
  const ziel = f.reichweite > 0 ? begrenzt(e, zielRoh, f.reichweite, blick) : { x: zielRoh.x, z: zielRoh.z };
  const r = richtungNach(e, zielRoh, blick);
  e.enttarntBis = l.stand.takt + inTakten(VERRATEN.dauer);
  if (f.geraucht) rauchMelden(l, e);
  l.ereignisse.push({ art: 'faehigkeitWirkt', einheit: e.id, taste, verwandelt, ziel });
  const vorrat = f.verbrauchtVorrat ? e.vorrat : 0;
  if (f.verbrauchtVorrat) e.vorrat = 0;
  const kraft = einloesen(l, e, taste);
  f.bausteine.forEach((b, nr) => bausteinAusfuehren(l, e, { taste, nr, verwandelt }, b, ziel, r, vorrat, kraft));
  if (!istTaste(taste)) return;
  anstecken(l, e);
  gehilfeRufen(l, e);
  e.nachZauber = true;
  ausloesen(l, e, 'zauber');
  if (taste === 'r') ausloesen(l, e, 'ultimate');
}

function bausteinAusfuehren(l: Lauf, e: Einheit, her: Herkunft, b: Baustein, ziel: Punkt, r: Punkt, vorrat: number, kraft: number): void {
  const { stand, navigation } = l;
  switch (b.art) {
    case 'geschoss': {
      const anzahl = b.anzahl ?? 1;
      const gruppe = stand.naechsteId;
      const trumpf = !!b.trumpf && ++e.trumpf % b.trumpf.n === 0;
      const bild = trumpf ? b.trumpf!.bild : b.bild;
      l.ereignisse.push({ art: 'abgefeuert', einheit: e.id, bild, taste: her.taste, x: e.x, z: e.z });
      for (let i = 0; i < anzahl; i++) {
        const w = anzahl > 1 ? ((i / (anzahl - 1) - 0.5) * (b.faecher ?? 0) * Math.PI) / 180 : 0;
        const x = r.x * Math.cos(w) - r.z * Math.sin(w);
        const z = r.x * Math.sin(w) + r.z * Math.cos(w);
        // Was abprallt, startet in der Figur. Sonst läge es direkt an einer Mauer schon dahinter
        const vor = b.prallt ? 0 : 0.4;
        stand.geschosse.push({
          id: stand.naechsteId++, von: e.id, team: e.team, bild, x: e.x + x * vor, z: e.z + z * vor, richtungX: x, richtungZ: z,
          beginn: stand.takt, tempo: b.tempo, radius: b.radius, rest: b.reichweite, verfolgt: null, pflanze: null, ...her, trumpf, gruppe, getroffen: [], gruppentreffer: [], kraft, abpraller: 0,
        });
      }
      return;
    }
    case 'flaeche':
      flaecheLegen(l, e, her, b, b.ort === 'ziel' ? ziel : e, r, vorrat, kraft);
      return;
    case 'huepfer': {
      const orte = Array.from({ length: b.spruenge + 1 }, (_, i) => ({
        x: ziel.x + r.x * b.weite * i, z: ziel.z + r.z * b.weite * i, takt: stand.takt + inTakten(b.flaeche.verzoegerung + b.pause * i),
      }));
      for (const [i, ort] of orte.entries()) flaecheLegen(l, e, her, { ...b.flaeche, verzoegerung: b.flaeche.verzoegerung + b.pause * i }, ort, r, vorrat, kraft);
      l.ereignisse.push({ art: 'huepfer', einheit: e.id, bild: b.flaeche.bild, x: e.x, z: e.z, ab: stand.takt, orte });
      return;
    }
    case 'spur':
      e.spur = { ...her, bis: stand.takt + inTakten(b.dauer), letzte: { x: e.x, z: e.z } };
      return;
    case 'packen':
      packen(l, e, her, b, r);
      return;
    case 'gruppe': {
      const wen = gemeinter(stand, e, b.weite, ziel);
      if (!wen) {
        e.bereitAb[her.taste] = stand.takt + inTakten(b.daneben);
        l.ereignisse.push({ art: 'insLeere', einheit: e.id });
        return;
      }
      const dauer = Math.max(0.2, abstand(e, wen) / b.tempo);
      stand.spaeter.push({ id: stand.naechsteId++, von: e.id, ziel: wen.id, zeichen: JUGEND, beginn: stand.takt, faellig: stand.takt + inTakten(dauer), wirkungen: [], gewinn: null });
      l.ereignisse.push({ art: 'gruppeLos', einheit: e.id, ziel: wen.id, dauer, bleiben: b.dauer });
      return;
    }
    case 'huetchen':
      huetchenSpielen(l, e, her, b, ziel, kraft);
      return;
    case 'runde':
      e.runde = { ...her, beginn: stand.takt, bis: stand.takt + inTakten(b.dauer), tempo: b.tempo.von, mal: 0, wieder: {} };
      return;
    case 'versetzen': {
      const nach = navigation.naechsterFreierPunkt(begrenzt(e, ziel, b.weite, r));
      l.ereignisse.push({ art: 'versetzt', einheit: e.id, vonX: e.x, vonZ: e.z, x: nach.x, z: nach.z });
      Object.assign(e, { x: nach.x, z: nach.z, blickX: r.x, blickZ: r.z, weg: [] });
      if (e.auftrag === 'bewegen') Object.assign(e, { auftrag: 'nichts', auftragsziel: null });
      ausloesen(l, e, 'husch');
      return;
    }
    case 'sprung': {
      const weite = b.ueberMauern ? Math.min(b.weite, abstand(e, ziel)) : b.bisZiel ? Math.min(b.weite, Math.max(2.5, abstand(e, ziel))) : b.weite;
      const nach = b.ueberMauern
        ? navigation.naechsterFreierPunkt({ x: e.x + r.x * weite, z: e.z + r.z * weite })
        : gleitenBis(navigation, e, r, weite);
      e.blickX = r.x;
      e.blickZ = r.z;
      e.verschiebung = {
        eigen: true, von: { x: e.x, z: e.z }, nach, beginn: stand.takt,
        // Kurze Sprünge brauchen trotzdem etwas Zeit, sonst wirkt die Landung wie ein Fehler
        ende: stand.takt + inTakten((b.oben ?? 0) + Math.max(b.dauer ?? 0.12, (b.ueberMauern ? 0.25 : 0) + abstand(e, nach) / b.tempo)), ...her, getroffen: [], werfer: null, kraft,
        hoch: b.hoch ?? (b.landung ? 2.9 : b.imKart ? 0 : 0.35), portal: false,
      };
      if (b.oben) e.zustaende.push({ art: 'entrueckt', bis: e.verschiebung.ende + 1, staerke: 1, von: e.id });
      return;
    }
    case 'attrappe':
      attrappeAufstellen(l, e, b);
      return;
    case 'erstattung': {
      const vorher = e.leben;
      heilen(l, e, e, erstattbar(stand, e) * kraft);
      e.belege = [];
      l.ereignisse.push({ art: 'erstattet', einheit: e.id, menge: e.leben - vorher });
      return;
    }
    case 'abschluss':
      e.abschluss = { ...her, beginn: stand.takt, bis: stand.takt + inTakten(b.dauer), summe: 0, kraft };
      return;
    case 'schlag':
      e.ladung = { ...her, bis: stand.takt + inTakten(b.dauer), kraft };
      e.angriffAb = Math.min(e.angriffAb, stand.takt);
      return;
    case 'selbst':
      wirken(l, e, e, b.wirkungen, e, vorrat, 'faehigkeit', kraft);
      return;
    case 'partner': {
      const da = stand.einheiten.filter((p) => p.team === e.team && p.id !== e.id && lebt(p) && abstand(p, e) <= b.radius);
      for (const p of !da.length && b.sonstSelbst ? [e] : da) wirken(l, e, p, b.wirkungen, e, vorrat, 'faehigkeit', kraft);
      return;
    }
    case 'wittern': {
      const ziele = stand.einheiten.filter((g) => g.team !== e.team && lebt(g) && !hat(g, 'entrueckt') && abstand(g, e) <= b.radius);
      const versteckt = ziele.filter((g) => !sichtbarFuer(stand, e.team, g)).map((g) => g.id);
      for (const g of ziele) zustandGeben(l, e, g, 'gewittert', b.dauer);
      if (ziele.length) {
        for (const u of stand.einheiten) if (u.team === e.team && lebt(u)) u.faehrte = { tempo: b.tempo, bis: stand.takt + inTakten(b.dauer), dran: false };
      }
      l.ereignisse.push({ art: 'witterung', einheit: e.id, ziele: ziele.map((g) => g.id), versteckt, dauer: b.dauer });
      return;
    }
  }
}

function flaecheLegen(l: Lauf, e: Einheit, { taste, nr, verwandelt }: Herkunft, d: FlaechenDaten, ort: Punkt, r: Punkt, vorrat = 0, kraft = 1): void {
  const { stand } = l;
  stand.flaechen.push({
    id: stand.naechsteId++, von: e.id, gast: null, team: e.team, taste, nr, verwandelt, x: ort.x, z: ort.z, richtungX: r.x, richtungZ: r.z,
    beginn: stand.takt, naechsteWelle: d.verzoegerung > 0 ? stand.takt + inTakten(d.verzoegerung) : stand.takt, wellen: d.wellen ?? 1, vorrat, kraft, einmal: [],
  });
}

/** Legt hinter einer Figur mit laufender Spur die nächste Fläche, sobald sie weit genug gekommen ist. */
export function spurSchritt(l: Lauf, e: Einheit): void {
  const s = e.spur;
  if (!s) return;
  if (l.stand.takt >= s.bis) {
    e.spur = null;
    return;
  }
  const b = bausteinVon<'spur'>(e, s);
  if (abstand(e, s.letzte) < b.alleMeter) return;
  const r = richtungNach(s.letzte, e, { x: e.blickX, z: e.blickZ });
  flaecheLegen(l, e, s, b.flaeche, s.letzte, r);
  s.letzte = { x: e.x, z: e.z };
}

/** So genau muss die Richtung stimmen: höchstens 60 Grad daneben. */
const FAEHRTENWINKEL = 0.5;

/** Schaut, ob eine Figur mit Witterung gerade auf einen der gewitterten Gegner zuläuft. */
export function faehrtenSchritt(l: Lauf, e: Einheit): void {
  const { faehrte } = e;
  if (!faehrte) return;
  if (l.stand.takt >= faehrte.bis) {
    e.faehrte = null;
    return;
  }
  // Um Mauern herum zählt der nächste Wegpunkt nicht als falsche Richtung, solange der Weg zu ihm führt
  const ende = e.weg.at(-1);
  faehrte.dran = l.stand.einheiten.some((g) => {
    if (g.team === e.team || !lebt(g) || !hat(g, 'gewittert')) return false;
    const r = richtungNach(e, g, { x: e.blickX, z: e.blickZ });
    return r.x * e.blickX + r.z * e.blickZ >= FAEHRTENWINKEL || (!!ende && abstand(ende, g) < 1.5);
  });
}

/** Mehr zählt in einem Takt nicht als gelaufen, sonst wäre ein Husch schon der halbe Marathon. */
const SCHRITTWEITE = 0.5;

/**
 * Zählt gelaufene Meter und schaut, an wem die Figur in ihrer Schlussrunde vorbeikommt. `vorher` ist ihr Ort zu Beginn
 * des Takts. `selbst`: Sie ist selbst gelaufen oder gesprungen und wurde nicht geschoben.
 */
export function laufSchritt(l: Lauf, e: Einheit, vorher: Punkt, selbst: boolean): void {
  if (!lebt(e)) return;
  const { takt } = l.stand;
  const weit = selbst ? Math.min(SCHRITTWEITE, abstand(vorher, e)) : 0;
  const p = kampfdaten(e).passive;
  if (p.art === 'laufen' && weit && e.passiv.zaehler < p.meter) {
    e.passiv.zaehler = Math.min(p.meter, e.passiv.zaehler + weit);
    if (e.passiv.zaehler >= p.meter) l.ereignisse.push({ art: 'warmgelaufen', einheit: e.id });
  }
  const { runde } = e;
  if (!runde) return;
  const b = bausteinVon<'runde'>(e, runde);
  if (takt >= runde.bis) {
    e.runde = null;
    l.ereignisse.push({ art: 'zieleinlauf', einheit: e.id, x: e.x, z: e.z, blickX: e.blickX, blickZ: e.blickZ });
    flaecheLegen(l, e, runde, b.ziel, e, { x: e.blickX, z: e.blickZ });
    return;
  }
  runde.tempo = b.tempo.von + ((b.tempo.bis - b.tempo.von) * (takt - runde.beginn)) / (runde.bis - runde.beginn);
  if (weit < 0.02) return;
  for (const g of [...l.stand.einheiten, ...l.stand.attrappen]) {
    if (g.team === e.team || abstand(g, e) > b.radius || takt < (runde.wieder[g.id] ?? 0)) continue;
    if ('steuerung' in g && (!lebt(g) || unantastbar(g) || hat(g, 'getragen'))) continue;
    runde.wieder[g.id] = takt + inTakten(b.pause);
    runde.mal++;
    if (!('steuerung' in g)) {
      attrappeTreffen(l, g, e.id);
      continue;
    }
    l.ereignisse.push({ art: 'ueberrundet', einheit: e.id, ziel: g.id, mal: runde.mal, x: g.x, z: g.z });
    faehigkeitTrifft(l, e, g, b.treffer, e, runde.taste);
  }
}

/** Der Baustein hinter dem laufenden Jahresabschluss. */
export const abschlussdaten = (e: Einheit) => (e.abschluss ? bausteinVon<'abschluss'>(e, e.abschluss) : null);
/** Der Baustein hinter der laufenden Schlussrunde. */
export const rundendaten = (e: Einheit) => (e.runde ? bausteinVon<'runde'>(e, e.runde) : null);

/** Daten zu einer Fläche im Spielstand. Flächen aus Sprüngen stehen unter `landung`. */
export function flaechenDaten(stand: Spielstand, f: Herkunft & { von: number; gast: string | null }): FlaechenDaten & { mitgehend: boolean } {
  if (f.gast) return { ...gastflaeche(f.gast).flaeche, mitgehend: false };
  const e = stand.einheiten.find((u) => u.id === f.von)!;
  const b = faehigkeit(e, f.taste, f.verwandelt).bausteine[f.nr];
  if (b.art === 'flaeche') return { ...b, mitgehend: b.ort === 'mitgehend' };
  if (b.art === 'spur' || b.art === 'huepfer') return { ...b.flaeche, mitgehend: false };
  if (b.art === 'geschoss' && b.platzt) return { ...b.platzt, mitgehend: false };
  if (b.art === 'sprung' && b.landung) return { ...b.landung, mitgehend: false };
  if (b.art === 'packen') return { ...b.wurf.landung, mitgehend: false };
  if (b.art === 'runde' || b.art === 'abschluss') return { ...b.ziel, mitgehend: false };
  throw new Error('Zu dieser Fläche fehlen die Daten.');
}

export function inForm(d: FlaechenDaten, f: Pick<Flaeche, 'x' | 'z' | 'richtungX' | 'richtungZ'>, p: Punkt, rand = TREFFER_RADIUS * 0.6): boolean {
  const weite = abstand(f, p);
  if (weite > d.form.radius + rand) return false;
  if (d.form.art === 'kreis' || weite < 0.6) return true;
  const cos = ((p.x - f.x) * f.richtungX + (p.z - f.z) * f.richtungZ) / weite;
  return Math.acos(Math.min(1, Math.max(-1, cos))) <= ((d.form.grad / 2) * Math.PI) / 180 + Math.atan2(rand, weite);
}

/** Tut diese Fläche Gegnern gar nichts? */
export const harmlos = (d: FlaechenDaten): boolean => !d.treffer.length && !d.einmal?.length && !d.zuletzt?.length;

/** So weit bleibt die Mitte einer Figur vom Zaun weg. */
const ZAUNABSTAND = 0.45;
/** Wer in einem Takt weiter kommt als so, ist nicht gelaufen. */
const GELAUFEN = 0.5;

/** Räumt abgelaufene Zäune weg und hält Gegner auf ihrer Seite. `vorher` sagt, wo jede Figur zu Beginn des Takts stand. Wer da noch im Sprung war, fehlt darin. */
export function zaeuneSchritt(l: Lauf, vorher: ReadonlyMap<number, Punkt>): void {
  const { stand } = l;
  for (const z of stand.zaeune.filter((x) => stand.takt >= x.bis)) l.ereignisse.push({ art: 'zaunWeg', einheit: z.von, zaun: z.id, x: z.x, z: z.z });
  stand.zaeune = stand.zaeune.filter((x) => stand.takt < x.bis);
  for (const z of stand.zaeune) {
    for (const e of stand.einheiten) {
      if (e.team === z.team || !lebt(e) || e.verschiebung || hat(e, 'getragen')) continue;
      const vor = vorher.get(e.id);
      const alt = vor && abstand(vor, e) < GELAUFEN ? vor : null;
      const innen = abstand(alt ?? e, z) < z.radius;
      const d = abstand(e, z);
      const grenze = z.radius + (innen ? -ZAUNABSTAND : ZAUNABSTAND);
      if (innen ? d <= grenze : d >= grenze) continue;
      const r = richtungNach(z, e, { x: 1, z: 0 });
      const p = { x: z.x + r.x * grenze, z: z.z + r.z * grenze };
      if (l.navigation.istFrei(p)) Object.assign(e, p);
      // In der engen Stelle zwischen Zaun und Mauer geht es nicht näher heran, aber immer weg
      else if (alt && (innen ? d > abstand(alt, z) : d < abstand(alt, z))) Object.assign(e, { x: alt.x, z: alt.z });
    }
  }
}

export function flaechenSchritt(l: Lauf): void {
  const { stand } = l;
  stand.flaechen = stand.flaechen.filter((f) => {
    const von = stand.einheiten.find((e) => e.id === f.von) ?? null;
    const d = flaechenDaten(stand, f);
    if ((d.mitgehend || d.nurLebend) && von && !lebt(von)) return false;
    if (d.mitgehend && von) {
      f.x = von.x;
      f.z = von.z;
    }
    if (stand.takt < f.naechsteWelle) return true;
    f.wellen--;
    f.naechsteWelle += inTakten(d.abstand ?? 1);
    l.ereignisse.push({
      art: 'welle', einheit: f.von, taste: f.taste, nr: f.nr, verwandelt: f.verwandelt, x: f.x, z: f.z, richtungX: f.richtungX, richtungZ: f.richtungZ, uebrig: f.wellen, gast: f.gast,
    });
    if (d.zaun && von) {
      const zaun = { id: stand.naechsteId++, von: von.id, team: von.team, x: f.x, z: f.z, radius: d.form.radius, beginn: stand.takt, bis: stand.takt + inTakten(d.zaun) };
      stand.zaeune.push(zaun);
      l.ereignisse.push({ art: 'zaunSteht', einheit: von.id, zaun: zaun.id, x: f.x, z: f.z, radius: zaun.radius, dauer: d.zaun });
    }
    if (d.freunde && von) for (const u of stand.einheiten) if (u.team === f.team && lebt(u) && inForm(d, f, u)) wirken(l, von, u, d.freunde, f, f.vorrat, 'faehigkeit', f.kraft);
    if (d.selbst && von && lebt(von)) wirken(l, von, von, d.selbst, f, f.vorrat, 'faehigkeit', f.kraft);
    if (harmlos(d)) return f.wellen > 0;
    for (const e of stand.einheiten) {
      if (e.team === f.team || !lebt(e) || !inForm(d, f, e, TREFFER_RADIUS * 0.6 * e.groesse)) continue;
      if (d.gebueschSchuetzt && e.busch) {
        if (f.wellen === 0) l.ereignisse.push({ art: 'imGebuesch', einheit: f.von, ziel: e.id });
        continue;
      }
      if (!von) {
        wirken(l, null, e, d.treffer, f);
        continue;
      }
      const neu = !!d.einmal && !f.einmal.includes(e.id);
      if (neu) f.einmal.push(e.id);
      faehigkeitTrifft(l, von, e, [...d.treffer, ...(neu ? d.einmal! : []), ...(f.wellen === 0 ? d.zuletzt ?? [] : [])], f, f.taste, f.vorrat, f.kraft);
      if (d.jeTreffer) wirken(l, von, von, d.jeTreffer, von);
    }
    for (const a of [...stand.attrappen]) if (a.team !== f.team && inForm(d, f, a)) attrappeTreffen(l, a, f.von);
    return f.wellen > 0;
  });
}

/** Löst ein, was fällig ist. Wer vorher zu Boden geht, muss nicht mehr zahlen. */
export function spaeterSchritt(l: Lauf): void {
  const { stand } = l;
  const nach = (id: number) => stand.einheiten.find((e) => e.id === id)!;
  // Eine Wette ist auch dann entschieden, wenn das Ziel vorher fällt
  const entschieden = (s: Nachwirkung) => !!s.gewinn && !lebt(nach(s.ziel));
  const jetzt = stand.spaeter.filter((s) => stand.takt >= s.faellig || entschieden(s));
  stand.spaeter = stand.spaeter.filter((s) => stand.takt < s.faellig && lebt(nach(s.ziel)) && !(s.gewinn && !lebt(nach(s.von))));
  for (const s of jetzt) {
    const [von, ziel] = [nach(s.von), nach(s.ziel)];
    if (s.gewinn) {
      const gewonnen = !lebt(ziel);
      if (!lebt(von)) continue;
      l.ereignisse.push({ art: 'wetteVorbei', einheit: von.id, ziel: ziel.id, gewonnen });
      wirken(l, von, von, gewonnen ? s.gewinn : s.wirkungen, von);
      continue;
    }
    if (!lebt(ziel) || (s.zeichen === FUSSVOLK && unantastbar(ziel))) continue;
    l.ereignisse.push({ art: 'faellig', einheit: von.id, ziel: ziel.id, zeichen: s.zeichen });
    if (s.zeichen === JUGEND) gruppeDa(l, von, ziel);
    wirken(l, von, ziel, s.wirkungen, von);
  }
}

/** Einfallswinkel gleich Ausfallswinkel. */
function gespiegelt(r: Punkt, normale: Punkt): Punkt {
  const s = 2 * (r.x * normale.x + r.z * normale.z);
  return { x: r.x - normale.x * s, z: r.z - normale.z * s };
}

/** Lässt ein Geschoss von der Mauer abspringen. Liefert false, wenn es oft genug abgesprungen ist. */
function abspringen(l: Lauf, g: Geschoss, p: { mal: number; mehr: number; weite: number }, normale: Punkt): boolean {
  if (g.abpraller >= p.mal) return false;
  const r = gespiegelt({ x: g.richtungX, z: g.richtungZ }, normale);
  Object.assign(g, { richtungX: r.x, richtungZ: r.z, abpraller: g.abpraller + 1, kraft: g.kraft + p.mehr, rest: Math.max(g.rest, p.weite) });
  l.ereignisse.push({ art: 'abgesprungen', einheit: g.von, bild: g.bild, mal: g.abpraller, x: g.x, z: g.z, normaleX: normale.x, normaleZ: normale.z });
  return true;
}

/** Der Weg eines Geschosses samt Abprallern, für die Zielanzeige. Gegner spielen dabei keine Rolle. */
export function flugbahn(navigation: Navigation, von: Punkt, richtung: Punkt, b: Extract<Baustein, { art: 'geschoss' }>): Punkt[] {
  const bahn = [{ x: von.x, z: von.z }];
  let [p, r, rest] = [bahn[0], richtung, b.reichweite];
  for (let mal = 0; ; mal++) {
    const ende = { x: p.x + r.x * rest, z: p.z + r.z * rest };
    const wand = b.prallt ? navigation.aufprall(p, ende, b.radius) : null;
    bahn.push(wand ? { x: wand.x, z: wand.z } : ende);
    if (!wand || mal >= b.prallt!.mal) return bahn;
    rest = Math.max(rest - abstand(p, wand), b.prallt!.weite);
    r = gespiegelt(r, wand.normale);
    p = { x: wand.x, z: wand.z };
  }
}

/** Lässt ein Geschoss platzen. Liefert immer false, es ist danach weg. */
function platzen(l: Lauf, von: Einheit, g: Geschoss, d: FlaechenDaten): false {
  l.ereignisse.push({ art: 'geplatzt', einheit: g.von, bild: g.bild, x: g.x, z: g.z });
  flaecheLegen(l, von, { taste: g.taste!, nr: g.nr, verwandelt: g.verwandelt }, d, g, { x: g.richtungX, z: g.richtungZ }, 0, g.kraft);
  return false;
}

/** So nah muss die Leiter an der Fahne vorbeikommen. */
const GREIFWEITE = 1.1;
/** Steht er schon bei der Fahne, lohnt sich das Heranziehen nicht. */
export const ZUGWEITE = 2;

/** Erreicht die Leiter die eigene Fahne, zieht sich die Figur dorthin. */
function heranziehen(l: Lauf, von: Einheit, g: Geschoss, start: Punkt, zug: { tempo: number }): void {
  if (!lebt(von) || von.verschiebung || von.traegt || ausserGefecht(von) || hat(von, 'verwurzelt')) return;
  const fahne = l.stand.flaechen.find((f) => f.von === von.id && flaechenDaten(l.stand, f).anker && abstand(f, von) >= ZUGWEITE && abstand(naechsterPunktAufStrecke(start, g, f), f) <= g.radius + GREIFWEITE);
  if (!fahne) return;
  const r = richtungNach(von, fahne, { x: von.blickX, z: von.blickZ });
  const weite = Math.max(0, abstand(von, fahne) - 0.8);
  const nach = l.navigation.naechsterFreierPunkt({ x: von.x + r.x * weite, z: von.z + r.z * weite });
  Object.assign(von, { blickX: r.x, blickZ: r.z, handlung: null });
  von.verschiebung = {
    eigen: true, von: { x: von.x, z: von.z }, nach, beginn: l.stand.takt, ende: l.stand.takt + inTakten(Math.max(0.12, abstand(von, nach) / zug.tempo)),
    taste: g.taste, nr: g.nr, verwandelt: g.verwandelt, getroffen: [], werfer: null, kraft: g.kraft, hoch: 0.5, portal: false,
  };
  l.ereignisse.push({ art: 'herangezogen', einheit: von.id, x: nach.x, z: nach.z });
}

export function geschosseSchritt(l: Lauf): void {
  const { stand } = l;
  const nach = (id: number) => stand.einheiten.find((e) => e.id === id)!;
  stand.geschosse = stand.geschosse.filter((g) => {
    const von = nach(g.von);
    const weite = Math.min(g.tempo * TAKT, g.rest);
    const start = { x: g.x, z: g.z };
    if (g.pflanze !== null) {
      const p = stand.pflanzen.find((x) => x.id === g.pflanze);
      if (!p) return false;
      if (abstand(g, p) <= weite + TREFFER_RADIUS) {
        l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: NIEMAND, bild: g.bild, x: p.x, z: p.z });
        if (lebt(von)) pflanzeTreffen(l, von, p);
        return false;
      }
      g.x += g.richtungX * weite;
      g.z += g.richtungZ * weite;
      return true;
    }
    if (g.verfolgt !== null && g.verfolgt >= ATTRAPPE) {
      const a = stand.attrappen.find((x) => x.id === g.verfolgt);
      if (!a) return false;
      if (abstand(g, a) <= weite + TREFFER_RADIUS * 0.6) {
        l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: NIEMAND, bild: g.bild, x: a.x, z: a.z });
        attrappeTreffen(l, a, g.von);
        return false;
      }
      Object.assign(g, { x: g.x + g.richtungX * weite, z: g.z + g.richtungZ * weite });
      return true;
    }
    if (g.verfolgt !== null) {
      const ziel = nach(g.verfolgt);
      if (!lebt(ziel) || hat(ziel, 'entrueckt')) return false;
      const d = abstand(g, ziel);
      if (d <= weite + TREFFER_RADIUS * 0.6) {
        l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: ziel.id, bild: g.bild, x: ziel.x, z: ziel.z });
        angriffTrifft(l, von, ziel);
        return false;
      }
      g.richtungX = (ziel.x - g.x) / d;
      g.richtungZ = (ziel.z - g.z) / d;
    }
    const b = g.verfolgt === null ? bausteinVon<'geschoss'>(von, g) : null;
    const wand = b?.prallt ? l.navigation.aufprall(start, { x: g.x + g.richtungX * weite, z: g.z + g.richtungZ * weite }, g.radius) : null;
    if (wand) Object.assign(g, { x: wand.x, z: wand.z });
    else {
      g.x += g.richtungX * weite;
      g.z += g.richtungZ * weite;
    }
    g.rest -= wand ? abstand(start, wand) : weite;
    if (!b) return g.rest > 0;
    if (b.zug) heranziehen(l, von, g, start, b.zug);

    const treffer = stand.einheiten
      .filter((e) => e.team !== g.team && lebt(e) && !g.getroffen.includes(e.id)
        && abstand(naechsterPunktAufStrecke(start, g, e), e) <= g.radius + TREFFER_RADIUS * e.groesse)
      .sort((a, c) => abstand(start, a) - abstand(start, c));
    // Ein Doppelgänger steht im Weg wie eine echte Figur
    for (const a of stand.attrappen) {
      const d = abstand(naechsterPunktAufStrecke(start, g, a), a);
      if (a.team === g.team || g.getroffen.includes(a.id) || d > g.radius + TREFFER_RADIUS) continue;
      if (!b.durchschlag && treffer.length && abstand(start, treffer[0]) < abstand(start, a)) continue;
      if (b.alleAufEinen) g.getroffen.push(a.id);
      else for (const h of stand.geschosse) if (h.gruppe === g.gruppe) h.getroffen.push(a.id);
      l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: NIEMAND, bild: g.bild, x: a.x, z: a.z });
      if (b.platzt) return platzen(l, von, g, b.platzt);
      attrappeTreffen(l, a, g.von);
      if (!b.durchschlag) return false;
    }
    if (b.platzt && treffer.length) return platzen(l, von, g, b.platzt);
    for (const e of treffer) {
      for (const h of stand.geschosse) {
        if (h.gruppe !== g.gruppe) continue;
        if (b.alleAufEinen) h.gruppentreffer.push(e.id);
        if (!b.alleAufEinen || h === g) h.getroffen.push(e.id);
      }
      const alle = !!b.alleAufEinen && g.gruppentreffer.filter((id) => id === e.id).length === b.anzahl;
      l.ereignisse.push({ art: 'geschossTrifft', einheit: g.von, ziel: e.id, bild: g.bild, x: e.x, z: e.z });
      if (alle) l.ereignisse.push({ art: 'alleErwischt', einheit: g.von, ziel: e.id, bild: g.bild });
      faehigkeitTrifft(l, von, e, g.trumpf ? b.trumpf!.treffer : alle ? [...b.treffer, ...b.alleAufEinen!] : b.treffer, start, g.taste, 0, g.kraft);
      if (b.jeTreffer && lebt(von)) wirken(l, von, von, b.jeTreffer, von);
      if (!b.durchschlag) return false;
    }
    if (wand) return abspringen(l, g, b.prallt!, wand.normale);
    if (g.rest > 1e-6) return true;
    if (b.platzt) return platzen(l, von, g, b.platzt);
    if (g.trumpf && !g.getroffen.length) {
      l.ereignisse.push({ art: 'trumpfDaneben', einheit: von.id, x: g.x, z: g.z });
      wirken(l, von, von, b.trumpf!.daneben, von);
    }
    return false;
  });
}

/** Was unterwegs und bei der Landung passiert. Wer sich an der Leiter zieht, trifft jeden auf dem Weg. */
function sprungdaten(e: Einheit, her: Herkunft): Pick<Extract<Baustein, { art: 'sprung' }>, 'treffer' | 'oben' | 'durch' | 'landung'> {
  const b = faehigkeit(e, her.taste, her.verwandelt).bausteine[her.nr];
  if (b.art === 'gruppe') return { treffer: b.sprung.treffer };
  if (b.art === 'huetchen') return {};
  return b.art === 'geschoss' ? { treffer: b.zug!.treffer, durch: true } : (b as Extract<Baustein, { art: 'sprung' }>);
}

/** Rückt Sprünge und Stöße weiter. Liefert true, solange die Figur unterwegs ist. */
export function verschiebungSchritt(l: Lauf, e: Einheit): boolean {
  const v = e.verschiebung;
  if (!v) return false;
  const { stand } = l;
  const t = Math.min(1, (stand.takt - v.beginn + 1) / Math.max(1, v.ende - v.beginn));
  const b = v.eigen && v.taste ? sprungdaten(e, { taste: v.taste, nr: v.nr, verwandelt: v.verwandelt }) : null;
  // Stöße bremsen ab, eigene Sprünge laufen gleichmäßig. Wer erst noch oben sitzt, springt danach los
  const warten = b?.oben ? inTakten(b.oben) / (v.ende - v.beginn) : 0;
  const s = v.eigen ? Math.max(0, (t - warten) / (1 - warten)) : 1 - (1 - t) * (1 - t);
  e.x = v.von.x + (v.nach.x - v.von.x) * s;
  e.z = v.von.z + (v.nach.z - v.von.z) * s;
  if (b?.treffer && b.durch) {
    for (const g of stand.einheiten) {
      if (g.team === e.team || !lebt(g) || v.getroffen.includes(g.id) || abstand(g, e) >= 1.35) continue;
      v.getroffen.push(g.id);
      l.ereignisse.push({ art: 'sprungTrifft', einheit: e.id, ziel: g.id, taste: v.taste!, verwandelt: v.verwandelt, x: g.x, z: g.z });
      faehigkeitTrifft(l, e, g, b.treffer, e, v.taste, 0, v.kraft);
    }
  } else if (b?.treffer) {
    const gegner = stand.einheiten
      .filter((g) => g.team !== e.team && lebt(g) && !v.getroffen.includes(g.id) && abstand(g, e) < 1.35)
      .sort((a, c) => abstand(e, a) - abstand(e, c))[0];
    if (gegner) {
      e.verschiebung = null;
      l.ereignisse.push({ art: 'sprungTrifft', einheit: e.id, ziel: gegner.id, taste: v.taste!, verwandelt: v.verwandelt, x: gegner.x, z: gegner.z });
      faehigkeitTrifft(l, e, gegner, b.treffer, e, v.taste, 0, v.kraft);
      // Nach dem Aufprall gleich weiterkämpfen
      if (e.auftrag !== 'angreifen' && lebt(gegner)) Object.assign(e, { auftrag: 'angreifen', angriffsziel: gegner.id, weg: [] });
      return false;
    }
  }
  if (t < 1) return true;
  e.verschiebung = null;
  if (v.portal) {
    e.zustaende = e.zustaende.filter((z) => z.art !== 'entrueckt');
    l.ereignisse.push({ art: 'portalHeraus', einheit: e.id, x: e.x, z: e.z });
  }
  if (v.eigen && v.taste) {
    const h = faehigkeit(e, v.taste, v.verwandelt).bausteine[v.nr];
    if (h.art === 'huetchen') huetchenLueften(l, e, v.taste, h, v.kraft);
  }
  if (b?.landung) flaecheLegen(l, e, { ...v, taste: v.taste! }, b.landung, e, { x: e.blickX, z: e.blickZ }, 0, v.kraft);
  const werfer = v.werfer === null ? null : stand.einheiten.find((u) => u.id === v.werfer)!;
  if (werfer) {
    const her = { taste: v.taste!, nr: v.nr, verwandelt: v.verwandelt };
    const { wurf } = bausteinVon<'packen'>(werfer, her);
    flaecheLegen(l, werfer, her, wurf.landung, e, richtungNach(v.von, v.nach, { x: 0, z: 1 }));
    faehigkeitTrifft(l, werfer, e, wurf.treffer, v.von, v.taste);
  }
  return false;
}
