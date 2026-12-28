import type { AugmentDaten, Ausloeser } from '../ausruestung';

const loslegen = (dauer: number): Ausloeser[] => [{ wann: 'kampfbeginn', farbe: 0xffa040, aufMich: [
  { art: 'zustand', zustand: 'schneller', dauer, staerke: 0.25 }, { art: 'zustand', zustand: 'angriffstempo', dauer, staerke: 0.2 }, { art: 'zustand', zustand: 'stark', dauer, staerke: 0.12 },
] }];
const aufstehen = (stark: number, dauer: number, sicher = 0): Ausloeser[] => [{
  wann: 'belebt', farbe: 0x9affb0,
  aufMich: [
    { art: 'heilung', menge: 0, anteil: 0.45 }, { art: 'zustand', zustand: 'stark', dauer, staerke: stark },
    ...(sicher ? [{ art: 'zustand', zustand: 'unverwundbar', dauer: sicher } as const] : []),
  ],
  umMich: { radius: 4, wirkungen: [{ art: 'stoss', richtung: 'weg', weite: 3.5, dauer: 0.4 }] },
}];
const stur = (dauer: number): Ausloeser[] => [{ wann: 'notfall', unter: 0.5, pause: 30, farbe: 0xe0c890, aufMich: [{ art: 'zustand', zustand: 'unaufhaltsam', dauer }] }];
const zusammen = (mal: number): Ausloeser[] => [{
  wann: 'uhr', pause: 2, aufMich: [{ art: 'heilung', menge: 5 * mal, anteil: 0.007 * mal }], aufPartner: [{ art: 'heilung', menge: 8 * mal, anteil: 0.012 * mal }],
}];
const inFahrt = (jede: number, staerke: number): Ausloeser[] => [{ wann: 'angriff', jede, aufMich: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 2, staerke }] }];
const erschrecken = (grund: number, anteil: number, starr: number, stark: number): Ausloeser[] => [{
  wann: 'husch', farbe: 0xffe070, aufMich: [{ art: 'zustand', zustand: 'stark', dauer: 3, staerke: stark }],
  umMich: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund, angriff: anteil, macht: anteil }, { art: 'zustand', zustand: 'betaeubt', dauer: starr }] },
}];
const stacheln = (grund: number, leben: number): Ausloeser[] => [{ wann: 'getroffen', pause: 0.3, aufZiel: [{ art: 'schaden', typ: 'koerper', grund, leben }] }];
const blitzen = (jede: number, grund: number, macht: number, angriff: number): Ausloeser[] => [{
  wann: 'faehigkeit', jede, farbe: 0x8ad8ff, aufZiel: [{ art: 'schaden', typ: 'magie', grund, macht, angriff }], umZiel: { radius: 4.5, wirkungen: [{ art: 'schaden', typ: 'magie', grund, macht, angriff }] },
}];

export const SILBER: AugmentDaten[] = [
  {
    id: 'vorgluehen', name: 'Vorglühen', symbol: 'vorgluehen', seltenheit: 'silber',
    text: 'Die ersten acht Sekunden jedes Kampfes bist du deutlich schneller und machst mehr Schaden.',
    ausloeser: loslegen(8), stufen: [{ neu: 'Hält 15 Sekunden.', ausloeser: loslegen(15) }, { neu: 'Hält den ganzen Kampf.', ausloeser: loslegen(120) }],
  },
  {
    id: 'zechpreller', name: 'Zechpreller', symbol: 'zechpreller', seltenheit: 'silber',
    text: 'Nach jeder Fähigkeit rennst du eineinhalb Sekunden lang viel schneller.',
    ausloeser: [{ wann: 'zauber', aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.5, staerke: 0.35 }] }],
    stufen: [
      { neu: 'Hält zweieinhalb Sekunden, und du bist noch schneller.', ausloeser: [{ wann: 'zauber', aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 2.5, staerke: 0.45 }] }] },
      {
        neu: 'Hält zweieinhalb Sekunden, du bist noch schneller und machst dabei mehr Schaden.',
        ausloeser: [{ wann: 'zauber', aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 2.5, staerke: 0.5 }, { art: 'zustand', zustand: 'stark', dauer: 2.5, staerke: 0.15 }] }],
      },
    ],
  },
  {
    id: 'stehaufmaennchen', name: 'Stehaufmännchen', symbol: 'stehaufmaennchen', seltenheit: 'silber',
    text: 'Wirst du wiederbelebt, stehst du fast mit vollem Leben auf, stößt alle Gegner weg und machst vier Sekunden mehr Schaden.',
    werte: { leben: 90 }, ausloeser: aufstehen(0.2, 4),
    stufen: [
      { neu: 'Mehr Schaden, und das acht Sekunden lang.', werte: { leben: 180 }, ausloeser: aufstehen(0.3, 8) },
      { neu: 'Noch mehr Schaden für zehn Sekunden, und die ersten zwei Sekunden bist du unverwundbar.', werte: { leben: 270 }, ausloeser: aufstehen(0.35, 10, 2) },
    ],
  },
  {
    id: 'dickkopf', name: 'Dickkopf', symbol: 'dickkopf', seltenheit: 'silber',
    text: 'Festhalten, Verlangsamen und Betäuben wirkt kürzer. Unter der Hälfte deines Lebens hält dich drei Sekunden lang gar nichts mehr auf.',
    werte: { zaehigkeit: 0.25 }, ausloeser: stur(3),
    stufen: [
      { neu: 'Fünf Sekunden hält dich nichts mehr auf.', werte: { zaehigkeit: 0.33, leben: 120 }, ausloeser: stur(5) },
      { neu: 'Acht Sekunden hält dich nichts mehr auf.', werte: { zaehigkeit: 0.42, leben: 250 }, ausloeser: stur(8) },
    ],
  },
  {
    id: 'kumpel', name: 'Gute Kumpels', symbol: 'kumpel', seltenheit: 'silber',
    text: 'Bleibt ihr zusammen, heilt ihr euch: Alle zwei Sekunden bekommen du und dein Partner in der Nähe etwas Leben.',
    ausloeser: zusammen(1), stufen: [{ neu: 'Heilt zwei Drittel mehr.', ausloeser: zusammen(1.67) }, { neu: 'Heilt zweieinhalbmal so viel.', ausloeser: zusammen(2.5) }],
  },
  {
    id: 'schnelle-finger', name: 'Schnelle Finger', symbol: 'schnelle-finger', seltenheit: 'silber',
    text: 'Jeder fünfte Angriff bringt dich in Fahrt: Zwei Sekunden lang schlägst du rasend schnell zu.',
    klassen: ['schuetze', 'kaempfer', 'assassine'], ausloeser: inFahrt(5, 0.65),
    stufen: [{ neu: 'Schon jeder vierte Angriff, und noch schneller.', ausloeser: inFahrt(4, 0.8) }, { neu: 'Schon jeder dritte Angriff, und noch schneller.', ausloeser: inFahrt(3, 0.95) }],
  },
  {
    id: 'ueberraschungsgast', name: 'Überraschungsgast', symbol: 'ueberraschungsgast', seltenheit: 'silber',
    text: 'Nach dem Sprung auf D erschrecken sich alle Gegner bei der Landung: Schaden und kurze Betäubung. Danach machst du drei Sekunden mehr Schaden.',
    ausloeser: erschrecken(60, 0.4, 0.6, 0.2),
    stufen: [
      { neu: 'Der Schreck sitzt tiefer: fast doppelter Schaden und längere Betäubung.', ausloeser: erschrecken(110, 0.7, 0.9, 0.3) },
      { neu: 'Fast dreifacher Schaden und mehr als eine Sekunde Betäubung.', ausloeser: erschrecken(170, 1, 1.2, 0.4) },
    ],
  },
  {
    id: 'sparfuchs', name: 'Sparfuchs', symbol: 'sparfuchs', seltenheit: 'silber',
    text: 'Du bekommst sofort 300 Gold, und im Shop kostet ab jetzt alles ein Zehntel weniger.',
    eigen: { goldSofort: 300, rabatt: 0.1 },
    stufen: [{ neu: 'Sofort noch 500 Gold, und alles kostet 15 Prozent weniger.', eigen: { goldSofort: 500, rabatt: 0.15 } }, { neu: 'Sofort noch 800 Gold, und alles kostet ein Fünftel weniger.', eigen: { goldSofort: 800, rabatt: 0.2 } }],
  },
  {
    id: 'stachelschwein', name: 'Stachelschwein', symbol: 'stachelschwein', seltenheit: 'silber',
    text: 'Wer dich trifft, piekst sich. Je mehr Leben du hast, desto mehr tut es weh.',
    klassen: ['tank', 'kaempfer'], werte: { ruestung: 10, widerstand: 10 }, ausloeser: stacheln(10, 0.01),
    stufen: [
      { neu: 'Die Stacheln sind um die Hälfte länger.', werte: { ruestung: 18, widerstand: 18 }, ausloeser: stacheln(15, 0.015) },
      { neu: 'Die Stacheln sind mehr als doppelt so lang.', werte: { ruestung: 28, widerstand: 28 }, ausloeser: stacheln(22, 0.022) },
    ],
  },
  {
    id: 'unter-strom', name: 'Unter Strom', symbol: 'unter-strom', seltenheit: 'silber',
    text: 'Jeder vierte Treffer mit einer Fähigkeit springt als Blitz auf alle Gegner in der Nähe über.',
    klassen: ['magier', 'unterstuetzer', 'tank', 'assassine'], ausloeser: blitzen(4, 55, 0.3, 0.2),
    stufen: [{ neu: 'Schon jeder dritte Treffer, und der Blitz ist stärker.', ausloeser: blitzen(3, 65, 0.36, 0.24) }, { neu: 'Schon jeder zweite Treffer, und der Blitz ist stärker.', ausloeser: blitzen(2, 65, 0.36, 0.24) }],
  },
  {
    id: 'strichliste', name: 'Strichliste', symbol: 'strichliste', seltenheit: 'silber',
    text: 'Jeder Kill und jede Vorlage ist ein Strich auf dem Deckel.',
    aufgabe: { zaehlt: 'beteiligt', ziel: 5, auftrag: 'Sei an fünf Kills beteiligt.' }, werte: { tempo: 0.04 },
    stufen: [{ neu: 'Ein Sechstel mehr Schaden, für immer.', werte: { tempo: 0.08 }, eigen: { mehrSchaden: 0.16 } }],
  },
  {
    id: 'stammplatz', name: 'Stammplatz', symbol: 'stammplatz', seltenheit: 'silber',
    text: 'Wer oft genug gewinnt, bekommt einen festen Platz in der Mannschaft.',
    aufgabe: { zaehlt: 'siege', ziel: 3, auftrag: 'Gewinnt drei Runden.' }, werte: { leben: 80 },
    stufen: [{ neu: 'Viel mehr Leben, Schutz und Fähigkeitstempo.', werte: { leben: 380, ruestung: 24, widerstand: 24, eile: 0.2 } }],
  },
];
