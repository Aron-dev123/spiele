import type { ChampionDaten } from '../champions';
import type { FlaechenDaten, Wirkung, Zustandsart } from '../faehigkeiten';

/** Auftritte im Kampf: In festen Abständen passiert etwas, das für beide Teams gleich gilt. */
export type Auftritt = {
  /** Sekunden bis zum ersten Auftritt und zwischen zwei Auftritten. */
  erst: number;
  alle: number;
} & (
  | {
    /** Wo die Flächen liegen: unter jeder Figur, verstreut, an einem gemeinsamen Ort oder als Windstoß vom Rand her. */
    ort: 'figuren' | 'verstreut' | 'treffpunkt' | 'wind';
    /** Nur bei `verstreut`: so viele Flächen je Seite. */
    anzahl?: number;
    flaeche: FlaechenDaten;
    /** Nützt oder schadet die Fläche? Danach richten sich Farbe und Computerspieler. */
    gut: boolean;
  }
  /** Trifft alle auf einmal, egal wo sie stehen. */
  | { ort: 'alle'; zustaende: { zustand: Zustandsart; dauer: number; staerke?: number }[] }
);

/** Regeln, die ab der Wahl für das ganze Match gelten. */
export interface Matchregel {
  /** Jeder bekommt in dieser Runde ein zusätzliches Augment. */
  augmentDazu?: boolean;
  /** So viele zusätzliche Würfe für Augments bekommt jeder. */
  wuerfe?: number;
  /** Alles im Shop wird um diesen Anteil billiger. */
  rabatt?: number;
  /** Wer zum ersten Mal ausscheiden würde, bleibt mit einem Teamleben dabei. */
  rettung?: boolean;
  /** Vor jeder Runde gibt es ein zufälliges Wertepaket geschenkt. */
  paketGeschenkt?: boolean;
  /** Alle sind größer und haben mehr Leben. */
  riesen?: boolean;
  /** Der Sprung auf D geht im Kampf nach so vielen Sekunden wieder. */
  huschPause?: number;
}

/**
 * Gaststars stehen vor Runde 2 und 8 zur Wahl. Wer gezogen wird, bleibt bis zum Ende des Matchs
 * und bringt eine Regel mit, die für alle gleich gilt. Alle hier sind frei erfunden.
 */
export interface GastDaten {
  id: string;
  name: string;
  titel: string;
  /** Woraus die Figur gebaut ist, wie bei den Champions. */
  figur: ChampionDaten['figur'];
  /** Die Regel in einem Satz, so steht sie auch im Spiel. */
  regel: string;
  /** Dieselbe Regel in wenigen Wörtern, für die Wahl im Festzelt. */
  kurz: string;
  sprueche: string[];
  auftritt?: Auftritt;
  matchregel?: Matchregel;
}

const wellen = (treffer: Wirkung[], form: FlaechenDaten['form'], bild: string, verzoegerung: number): FlaechenDaten => ({ bild, form, verzoegerung, treffer });

export const GAESTE: readonly GastDaten[] = [
  {
    id: 'oma-hilde', name: 'Oma Hilde', titel: 'Du isst ja gar nichts', figur: { grundfigur: 'magier', zubehoer: ['Mage_Cape'], farbton: 330 },
    kurz: 'Knödel vom Himmel heilen',
    regel: 'Wo ein Knödel landet, wird man satt: Er heilt jeden im Kreis, macht aber kurz träge.',
    sprueche: ['Iss, Kind!', 'Nachschlag kommt!', 'Du bist ganz dünn geworden!', 'Der Teller wird leer gemacht!'],
    auftritt: {
      erst: 7, alle: 9, ort: 'verstreut', anzahl: 2, gut: true,
      flaeche: wellen([{ art: 'heilung', menge: 0, anteil: 0.12 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.2, staerke: 0.3 }], { art: 'kreis', radius: 1.7 }, 'knoedel', 1.6),
    },
  },
  {
    id: 'hausmeister-schorsch', name: 'Hausmeister Schorsch', titel: 'Herr über das Laub', figur: { grundfigur: 'barbar', zubehoer: [], farbton: 90 },
    kurz: 'Laubbläser fegt über die Karte',
    regel: 'Sein Laubbläser fegt quer über die Karte und bläst jeden weg, der im Streifen steht.',
    sprueche: ['Des Laub muss weg!', 'Runter vom Rasen!', 'Hier wird gefegt!', 'Um zehn ist Ruhe!'],
    auftritt: {
      erst: 6, alle: 8, ort: 'wind', gut: false,
      flaeche: wellen([{ art: 'schaden', typ: 'magie', grund: 0, zielleben: 0.05 }, { art: 'stoss', richtung: 'weg', weite: 6.5, dauer: 0.6, hoch: 0.6 }], { art: 'kegel', radius: 34, grad: 15 }, 'laubwind', 1.7),
    },
  },
  {
    id: 'frau-streng', name: 'Frau Streng', titel: 'Ordnung muss sein', figur: { grundfigur: 'schurke', zubehoer: [], farbton: 220 },
    kurz: 'Halteverbot unter jedem',
    regel: 'Wenn sie pfeift, herrscht Halteverbot: Wer nicht sofort aus seinem Kreis läuft, bekommt einen Strafzettel und bleibt kurz stehen.',
    sprueche: ['Hier ist Halteverbot!', 'Das macht 35 Euro!', 'Ihr Kennzeichen, bitte!', 'Weitergehen!'],
    auftritt: {
      erst: 8, alle: 9, ort: 'figuren', gut: false,
      flaeche: wellen([{ art: 'schaden', typ: 'magie', grund: 0, zielleben: 0.09 }, { art: 'zustand', zustand: 'verwurzelt', dauer: 0.8 }], { art: 'kreis', radius: 1.5 }, 'halteverbot', 1.3),
    },
  },
  {
    id: 'dj-bassbert', name: 'DJ Bassbert', titel: 'Gleich kommt der Drop', figur: { grundfigur: 'schurke', zubehoer: ['Rogue_Cape'], farbton: 285 },
    kurz: 'Beim Drop im Kreis: stärker',
    regel: 'Wer beim Drop im bunten Kreis steht, läuft und schlägt sechs Sekunden schneller und macht mehr Schaden.',
    sprueche: ['Hände hoch!', 'Wartet auf den Drop!', 'Lauter geht immer!', 'Und jetzt alle!'],
    auftritt: {
      erst: 9, alle: 12, ort: 'treffpunkt', gut: true,
      flaeche: wellen([
        { art: 'zustand', zustand: 'schneller', dauer: 6, staerke: 0.2 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 6, staerke: 0.25 }, { art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.18 },
      ], { art: 'kreis', radius: 3 }, 'drop', 3.2),
    },
  },
  {
    id: 'zauber-zenzi', name: 'Zauber-Zenzi', titel: 'Und weg sind sie', figur: { grundfigur: 'magier', zubehoer: ['Mage_Hat', 'Mage_Cape'], farbton: 265 },
    kurz: 'Alle werden immer wieder unsichtbar',
    regel: 'Alle 20 Sekunden schnippt sie, und jeder ist drei Sekunden unsichtbar. Wer angreift, wird sofort wieder gesehen.',
    sprueche: ['Simsalabim!', 'Jetzt seht ihr sie, jetzt nicht!', 'Nichts im Hut, nichts im Ärmel!', 'Wo sind sie denn?'],
    auftritt: { erst: 10, alle: 20, ort: 'alle', zustaende: [{ zustand: 'getarnt', dauer: 3 }] },
  },
  {
    id: 'tante-trude', name: 'Tante Trude', titel: 'Hat noch was im Keller', figur: { grundfigur: 'magier', zubehoer: [], farbton: 20 },
    kurz: 'Ein Augment extra für jeden',
    regel: 'Sie hat noch was im Keller gefunden: Jeder sucht sich sofort ein zusätzliches Augment aus.',
    sprueche: ['Nimm, das verstaubt sonst nur!', 'Für dich hab ich noch was!', 'Das ist noch gut!'],
    matchregel: { augmentDazu: true },
  },
  {
    id: 'wuerfel-willi', name: 'Würfel-Willi', titel: 'Einer geht noch', figur: { grundfigur: 'ritter', zubehoer: [], farbton: 200 },
    kurz: 'Fünf Würfe extra für jeden',
    regel: 'Jeder bekommt fünf zusätzliche Würfe für Karten, die schon einmal neu gewürfelt sind.',
    sprueche: ['Einer geht noch!', 'Diesmal wird es eine Sechs!', 'Das Glück ist ein Würfel!'],
    matchregel: { wuerfe: 5 },
  },
  {
    id: 'standl-susi', name: 'Standl-Susi', titel: 'Heute alles billiger', figur: { grundfigur: 'kapuze', zubehoer: [], farbton: 45 },
    kurz: 'Alles im Shop 20 % billiger',
    regel: 'Ab sofort kostet alles im Shop 20 Prozent weniger.',
    sprueche: ['Greift zu, Leute!', 'Drei zum Preis von zwei!', 'Frischer wird es nicht!'],
    matchregel: { rabatt: 0.2 },
  },
  {
    id: 'onkel-baldrian', name: 'Onkel Baldrian', titel: 'Nur die Ruhe', figur: { grundfigur: 'barbar', zubehoer: [], farbton: 245 },
    kurz: 'Eine zweite Chance für jedes Team',
    regel: 'Wer zum ersten Mal ausscheiden würde, bleibt mit einem Teamleben im Match.',
    sprueche: ['Nur die Ruhe.', 'Erst mal durchatmen.', 'Das wird schon wieder.'],
    matchregel: { rettung: true },
  },
  {
    id: 'trainer-torsten', name: 'Trainer Torsten', titel: 'Zehn gehen noch', figur: { grundfigur: 'schurke', zubehoer: [], farbton: 0 },
    kurz: 'Jede Runde ein Wertepaket geschenkt',
    regel: 'Vor jeder Runde trainiert er euch: Jeder bekommt ein zufälliges Wertepaket geschenkt.',
    sprueche: ['Zehn gehen noch!', 'Schmerz ist nur ein Wort!', 'Und runter, und hoch!'],
    matchregel: { paketGeschenkt: true },
  },
  {
    id: 'opa-alfons', name: 'Opa Alfons', titel: 'Früher war alles größer', figur: { grundfigur: 'barbar', zubehoer: [], farbton: 35 },
    kurz: 'Alle werden zu Riesen',
    regel: 'Früher war alles größer, und jetzt wieder: Alle wachsen und haben 20 Prozent mehr Leben.',
    sprueche: ['Früher war alles größer!', 'Zu meiner Zeit war das normal!', 'Da schau her, Lauser!'],
    matchregel: { riesen: true },
  },
  {
    id: 'turnlehrerin-tina', name: 'Turnlehrerin Tina', titel: 'Hopp, hopp, hopp', figur: { grundfigur: 'schurke', zubehoer: [], farbton: 160 },
    kurz: 'Husch kommt im Kampf wieder',
    regel: 'Husch ist in jeder Runde bereit und kommt im Kampf alle 15 Sekunden wieder.',
    sprueche: ['Hopp, hopp, hopp!', 'Und eins, und zwei!', 'Wer rastet, der rostet!'],
    matchregel: { huschPause: 15 },
  },
];

const nachId = new Map(GAESTE.map((g) => [g.id, g]));
export function gastNach(id: string): GastDaten {
  const g = nachId.get(id);
  if (!g) throw new Error(`Den Gaststar „${id}“ gibt es nicht.`);
  return g;
}

/** Die Daten zu einer Fläche, die ein Gaststar gelegt hat. */
export function gastflaeche(id: string): { flaeche: FlaechenDaten; gut: boolean } {
  const { auftritt } = gastNach(id);
  if (!auftritt || auftritt.ort === 'alle') throw new Error(`„${id}“ legt keine Flächen.`);
  return auftritt;
}

export function alleGaestePruefen(): string[] {
  return GAESTE.flatMap((g) => {
    const fehler: string[] = [];
    if (!g.regel || !g.name || !g.kurz) fehler.push(`${g.id}: Name oder Regel fehlt.`);
    if (g.kurz.length > 38) fehler.push(`${g.id}: Die Kurzregel ist zu lang.`);
    if (g.sprueche.length < 3) fehler.push(`${g.id}: Es braucht mindestens drei Sprüche.`);
    if (!g.auftritt === !g.matchregel) fehler.push(`${g.id}: Es braucht genau eines, einen Auftritt oder eine Matchregel.`);
    const a = g.auftritt;
    if (a && a.ort !== 'alle') {
      // Wer die Ankündigung sieht, muss reagieren können
      if (a.flaeche.verzoegerung < 1.2) fehler.push(`${g.id}: Die Ankündigung ist zu kurz.`);
      if (a.alle <= a.flaeche.verzoegerung) fehler.push(`${g.id}: Die Auftritte überschneiden sich.`);
    }
    return fehler;
  });
}
