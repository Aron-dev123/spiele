import type { AugmentDaten } from '../ausruestung';

export const PRISMA: AugmentDaten[] = [
  {
    id: 'unkaputtbar', name: 'Unkaputtbar', symbol: 'unkaputtbar', seltenheit: 'prismatisch',
    text: 'Einmal je Kampf fällst du nicht um: Du bist drei Sekunden unverwundbar und kämpfst mit einem Drittel deines Lebens weiter.',
    eigen: { trotz: { dauer: 3, leben: 0.34 } },
  },
  {
    id: 'glaskanone', name: 'Glaskanone', symbol: 'glaskanone', seltenheit: 'prismatisch',
    text: 'Du machst zwei Fünftel mehr Schaden, hast aber ein Fünftel weniger Leben.',
    klassen: ['magier', 'schuetze', 'assassine'], werte: { lebenAnteil: -0.2 }, eigen: { mehrSchaden: 0.4 },
  },
  {
    id: 'doppelt', name: 'Doppelt hält besser', symbol: 'doppelt', seltenheit: 'prismatisch',
    text: 'Jeder deiner Angriffe schlägt gleich noch einmal halb so stark zu.',
    klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 0, angriff: 0.5 }] }],
  },
  {
    id: 'kurze-zuendschnur', name: 'Kurze Zündschnur', symbol: 'kurze-zuendschnur', seltenheit: 'prismatisch',
    text: 'Deine Ultimate ist viel öfter bereit. Nach dem Auslösen machst du sechs Sekunden lang ein Viertel mehr Schaden.',
    werte: { ultimateEile: 0.6 },
    ausloeser: [{ wann: 'ultimate', farbe: 0xff5040, aufMich: [{ art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.25 }] }],
  },
  {
    id: 'bienenschwarm', name: 'Bienenschwarm', symbol: 'bienenschwarm', seltenheit: 'prismatisch',
    text: 'Um dich herum summt es: Jede Sekunde sticht der Schwarm alle Gegner in deiner Nähe und macht sie etwas langsamer.',
    klassen: ['tank', 'kaempfer', 'assassine', 'unterstuetzer'], werte: { leben: 150 },
    ausloeser: [{ wann: 'uhr', pause: 1, farbe: 0xffd040, umMich: { radius: 3.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 14, leben: 0.012 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.1, staerke: 0.12 }] } }],
  },
  {
    id: 'schatzkiste', name: 'Schatzkiste', symbol: 'schatzkiste', seltenheit: 'prismatisch',
    text: 'Du bekommst sofort ein zufälliges prismatisches Item geschenkt.',
    eigen: { prismatischesItem: true },
  },
  {
    id: 'goldesel', name: 'Goldesel', symbol: 'goldesel', seltenheit: 'prismatisch',
    text: 'Du bekommst sofort 600 Gold und in jeder weiteren Runde 350 Gold extra.',
    eigen: { goldSofort: 600, goldJeRunde: 350 },
  },
  {
    id: 'nachtmensch', name: 'Nachtmensch', symbol: 'nachtmensch', seltenheit: 'prismatisch',
    text: 'Du saugst dir mit jedem Treffer viel Leben zurück. Unter 40 Prozent Leben schlägst du außerdem fünf Sekunden lang schneller zu und läufst schneller.',
    werte: { lebensraub: 0.16, sog: 0.16 },
    ausloeser: [{ wann: 'notfall', unter: 0.4, pause: 25, farbe: 0xd03050, aufMich: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 5, staerke: 0.45 }, { art: 'zustand', zustand: 'schneller', dauer: 5, staerke: 0.3 }] }],
  },
  {
    id: 'kettenreaktion', name: 'Kettenreaktion', symbol: 'kettenreaktion', seltenheit: 'prismatisch',
    text: 'Jede Fähigkeit, die trifft, explodiert am Ziel und verletzt alle Gegner in der Nähe noch einmal.',
    klassen: ['magier', 'unterstuetzer', 'schuetze', 'tank'],
    ausloeser: [{
      wann: 'faehigkeit', pause: 0.5, farbe: 0xffa0f0, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 25, macht: 0.22, angriff: 0.2 }],
      umZiel: { radius: 3.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 25, macht: 0.22, angriff: 0.2 }] },
    }],
  },
  {
    id: 'nachschlag', name: 'Nachschlag', symbol: 'nachschlag', seltenheit: 'prismatisch',
    text: 'Ersetzt deinen Tempoboost auf F: Q, W und E sind sofort wieder bereit, und du machst drei Sekunden lang mehr Schaden.',
    eigen: { ersetztF: 'nachschlag' },
  },
];
