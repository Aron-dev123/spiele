import type { AugmentDaten } from '../ausruestung';

export const SILBER: AugmentDaten[] = [
  {
    id: 'vorgluehen', name: 'Vorglühen', symbol: 'vorgluehen', seltenheit: 'silber',
    text: 'Die ersten acht Sekunden jedes Kampfes bist du deutlich schneller und machst mehr Schaden.',
    ausloeser: [{ wann: 'kampfbeginn', farbe: 0xffa040, aufMich: [
      { art: 'zustand', zustand: 'schneller', dauer: 8, staerke: 0.25 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 8, staerke: 0.2 }, { art: 'zustand', zustand: 'stark', dauer: 8, staerke: 0.12 },
    ] }],
  },
  {
    id: 'zechpreller', name: 'Zechpreller', symbol: 'zechpreller', seltenheit: 'silber',
    text: 'Nach jeder Fähigkeit rennst du eineinhalb Sekunden lang viel schneller.',
    ausloeser: [{ wann: 'zauber', aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.5, staerke: 0.35 }] }],
  },
  {
    id: 'stehaufmaennchen', name: 'Stehaufmännchen', symbol: 'stehaufmaennchen', seltenheit: 'silber',
    text: 'Wirst du wiederbelebt, stehst du fast mit vollem Leben auf, stößt alle Gegner weg und machst vier Sekunden mehr Schaden.',
    werte: { leben: 90 },
    ausloeser: [{
      wann: 'belebt', farbe: 0x9affb0, aufMich: [{ art: 'heilung', menge: 0, anteil: 0.45 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.2 }],
      umMich: { radius: 4, wirkungen: [{ art: 'stoss', richtung: 'weg', weite: 3.5, dauer: 0.4 }] },
    }],
  },
  {
    id: 'dickkopf', name: 'Dickkopf', symbol: 'dickkopf', seltenheit: 'silber',
    text: 'Festhalten, Verlangsamen und Betäuben wirkt kürzer. Unter der Hälfte deines Lebens hält dich drei Sekunden lang gar nichts mehr auf.',
    werte: { zaehigkeit: 0.25 },
    ausloeser: [{ wann: 'notfall', unter: 0.5, pause: 30, farbe: 0xe0c890, aufMich: [{ art: 'zustand', zustand: 'unaufhaltsam', dauer: 3 }] }],
  },
  {
    id: 'kumpel', name: 'Gute Kumpels', symbol: 'kumpel', seltenheit: 'silber',
    text: 'Bleibt ihr zusammen, heilt ihr euch: Alle zwei Sekunden bekommen du und dein Partner in der Nähe etwas Leben.',
    ausloeser: [{ wann: 'uhr', pause: 2, aufMich: [{ art: 'heilung', menge: 5, anteil: 0.007 }], aufPartner: [{ art: 'heilung', menge: 8, anteil: 0.012 }] }],
  },
  {
    id: 'schnelle-finger', name: 'Schnelle Finger', symbol: 'schnelle-finger', seltenheit: 'silber',
    text: 'Jeder fünfte Angriff bringt dich in Fahrt: Zwei Sekunden lang schlägst du rasend schnell zu.',
    klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'angriff', jede: 5, aufMich: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 2, staerke: 0.65 }] }],
  },
  {
    id: 'ueberraschungsgast', name: 'Überraschungsgast', symbol: 'ueberraschungsgast', seltenheit: 'silber',
    text: 'Nach dem Sprung auf D erschrecken sich alle Gegner bei der Landung: Schaden und kurze Betäubung. Danach machst du drei Sekunden mehr Schaden.',
    ausloeser: [{
      wann: 'husch', farbe: 0xffe070, aufMich: [{ art: 'zustand', zustand: 'stark', dauer: 3, staerke: 0.2 }],
      umMich: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 60, angriff: 0.4, macht: 0.4 }, { art: 'zustand', zustand: 'betaeubt', dauer: 0.6 }] },
    }],
  },
  {
    id: 'sparfuchs', name: 'Sparfuchs', symbol: 'sparfuchs', seltenheit: 'silber',
    text: 'Du bekommst sofort 300 Gold, und im Shop kostet ab jetzt alles ein Zehntel weniger.',
    eigen: { goldSofort: 300, rabatt: 0.1 },
  },
  {
    id: 'stachelschwein', name: 'Stachelschwein', symbol: 'stachelschwein', seltenheit: 'silber',
    text: 'Wer dich trifft, piekst sich. Je mehr Leben du hast, desto mehr tut es weh.',
    klassen: ['tank', 'kaempfer'], werte: { ruestung: 10, widerstand: 10 },
    ausloeser: [{ wann: 'getroffen', pause: 0.3, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 10, leben: 0.01 }] }],
  },
  {
    id: 'unter-strom', name: 'Unter Strom', symbol: 'unter-strom', seltenheit: 'silber',
    text: 'Jeder vierte Treffer mit einer Fähigkeit springt als Blitz auf alle Gegner in der Nähe über.',
    klassen: ['magier', 'unterstuetzer', 'tank', 'assassine'],
    ausloeser: [{
      wann: 'faehigkeit', jede: 4, farbe: 0x8ad8ff, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 55, macht: 0.3, angriff: 0.2 }],
      umZiel: { radius: 4.5, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 55, macht: 0.3, angriff: 0.2 }] },
    }],
  },
];
