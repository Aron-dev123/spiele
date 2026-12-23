import type { ChampionDaten } from '../champions';
import type { FlaechenDaten, Wirkung } from '../faehigkeiten';

/**
 * Gaststars greifen in angekündigten Runden mit einer einfachen Regel ein, die für
 * beide Teams gleich gilt. Alle hier sind frei erfunden.
 */
export interface GastDaten {
  id: string;
  name: string;
  titel: string;
  /** Woraus die Figur am Rand gebaut ist, wie bei den Champions. */
  figur: ChampionDaten['figur'];
  /** Die Regel in einem Satz, so steht sie auch im Spiel. */
  regel: string;
  sprueche: string[];
  /** Sekunden bis zum ersten Auftritt und zwischen zwei Auftritten. */
  erst: number;
  alle: number;
  /** Wo die Flächen liegen: unter jeder Figur, verstreut, an einem gemeinsamen Ort oder als Windstoß vom Rand her. */
  ort: 'figuren' | 'verstreut' | 'treffpunkt' | 'wind';
  /** Nur bei `verstreut`: so viele Flächen je Seite. */
  anzahl?: number;
  flaeche: FlaechenDaten;
  /** Nützt oder schadet die Fläche? Danach richten sich Farbe und Computerspieler. */
  gut: boolean;
}

const wellen = (treffer: Wirkung[], form: FlaechenDaten['form'], bild: string, verzoegerung: number): FlaechenDaten => ({ bild, form, verzoegerung, treffer });

export const GAESTE: readonly GastDaten[] = [
  {
    id: 'oma-hilde', name: 'Oma Hilde', titel: 'Du isst ja gar nichts', figur: { grundfigur: 'magier', zubehoer: ['Mage_Cape'], farbton: 330 }, gut: true,
    regel: 'Wo ein Knödel landet, wird man satt: Er heilt jeden im Kreis, macht aber kurz träge.',
    sprueche: ['Iss, Kind!', 'Nachschlag kommt!', 'Du bist ganz dünn geworden!', 'Der Teller wird leer gemacht!'],
    erst: 7, alle: 9, ort: 'verstreut', anzahl: 2,
    flaeche: wellen([{ art: 'heilung', menge: 0, anteil: 0.12 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.2, staerke: 0.3 }], { art: 'kreis', radius: 1.7 }, 'knoedel', 1.6),
  },
  {
    id: 'hausmeister-schorsch', name: 'Hausmeister Schorsch', titel: 'Herr über das Laub', figur: { grundfigur: 'barbar', zubehoer: [], farbton: 90 }, gut: false,
    regel: 'Sein Laubbläser fegt quer über den Hof und bläst jeden weg, der im Streifen steht.',
    sprueche: ['Des Laub muss weg!', 'Runter vom Rasen!', 'Hier wird gefegt!', 'Um zehn ist Ruhe!'],
    erst: 6, alle: 8, ort: 'wind',
    flaeche: wellen([{ art: 'schaden', typ: 'magie', grund: 0, zielleben: 0.05 }, { art: 'stoss', richtung: 'weg', weite: 6.5, dauer: 0.6, hoch: 0.6 }], { art: 'kegel', radius: 34, grad: 15 }, 'laubwind', 1.7),
  },
  {
    id: 'frau-streng', name: 'Frau Streng', titel: 'Ordnung muss sein', figur: { grundfigur: 'schurke', zubehoer: [], farbton: 220 }, gut: false,
    regel: 'Wenn sie pfeift, herrscht Halteverbot: Wer nicht sofort aus seinem Kreis läuft, bekommt einen Strafzettel und bleibt kurz stehen.',
    sprueche: ['Hier ist Halteverbot!', 'Das macht 35 Euro!', 'Ihr Kennzeichen, bitte!', 'Weitergehen!'],
    erst: 8, alle: 9, ort: 'figuren',
    flaeche: wellen([{ art: 'schaden', typ: 'magie', grund: 0, zielleben: 0.09 }, { art: 'zustand', zustand: 'verwurzelt', dauer: 0.8 }], { art: 'kreis', radius: 1.5 }, 'halteverbot', 1.3),
  },
  {
    id: 'dj-bassbert', name: 'DJ Bassbert', titel: 'Gleich kommt der Drop', figur: { grundfigur: 'schurke', zubehoer: ['Rogue_Cape'], farbton: 285 }, gut: true,
    regel: 'Wer beim Drop im bunten Kreis steht, läuft und schlägt sechs Sekunden schneller und macht mehr Schaden.',
    sprueche: ['Hände hoch!', 'Wartet auf den Drop!', 'Lauter geht immer!', 'Und jetzt alle!'],
    erst: 9, alle: 12, ort: 'treffpunkt',
    flaeche: wellen([
      { art: 'zustand', zustand: 'schneller', dauer: 6, staerke: 0.2 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 6, staerke: 0.25 }, { art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.18 },
    ], { art: 'kreis', radius: 3 }, 'drop', 3.2),
  },
];

const nachId = new Map(GAESTE.map((g) => [g.id, g]));
export function gastNach(id: string): GastDaten {
  const g = nachId.get(id);
  if (!g) throw new Error(`Den Gaststar „${id}“ gibt es nicht.`);
  return g;
}

export function alleGaestePruefen(): string[] {
  return GAESTE.flatMap((g) => {
    const fehler: string[] = [];
    if (!g.regel || !g.name) fehler.push(`${g.id}: Name oder Regel fehlt.`);
    if (g.sprueche.length < 3) fehler.push(`${g.id}: Es braucht mindestens drei Sprüche.`);
    // Wer die Ankündigung sieht, muss reagieren können
    if (g.flaeche.verzoegerung < 1.2) fehler.push(`${g.id}: Die Ankündigung ist zu kurz.`);
    if (g.alle <= g.flaeche.verzoegerung) fehler.push(`${g.id}: Die Auftritte überschneiden sich.`);
    return fehler;
  });
}
