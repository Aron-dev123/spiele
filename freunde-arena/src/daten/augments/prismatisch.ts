import type { AugmentDaten, Ausloeser } from '../ausruestung';

const nochmal = (angriff: number): Ausloeser[] => [{ wann: 'angriff', aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 0, angriff }] }];
const wueten = (staerke: number): Ausloeser[] => [{ wann: 'ultimate', farbe: 0xff5040, aufMich: [{ art: 'zustand', zustand: 'stark', dauer: 6, staerke }] }];
const summen = (radius: number, grund: number, leben: number, bremse: number): Ausloeser[] => [{
  wann: 'uhr', pause: 1, farbe: 0xffd040, umMich: { radius, wirkungen: [{ art: 'schaden', typ: 'magie', grund, leben }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.1, staerke: bremse }] },
}];
const nachts = (unter: number, pause: number, schlag: number, tempo: number): Ausloeser[] => [{
  wann: 'notfall', unter, pause, farbe: 0xd03050, aufMich: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 5, staerke: schlag }, { art: 'zustand', zustand: 'schneller', dauer: 5, staerke: tempo }],
}];
const kette = (grund: number, macht: number, angriff: number): Ausloeser[] => [{
  wann: 'faehigkeit', pause: 0.5, farbe: 0xffa0f0, aufZiel: [{ art: 'schaden', typ: 'magie', grund, macht, angriff }], umZiel: { radius: 3.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund, macht, angriff }] },
}];

export const PRISMA: AugmentDaten[] = [
  {
    id: 'unkaputtbar', name: 'Unkaputtbar', symbol: 'unkaputtbar', seltenheit: 'prismatisch',
    text: 'Einmal je Kampf fällst du nicht um: Du bist drei Sekunden unverwundbar und kämpfst mit einem Drittel deines Lebens weiter.',
    eigen: { trotz: { dauer: 3, leben: 0.34 } },
    stufen: [{ neu: 'Du kämpfst mit zwei Dritteln deines Lebens weiter.', eigen: { trotz: { dauer: 3, leben: 0.67 } } }, { neu: 'Du bist vier Sekunden unverwundbar und hast danach wieder volles Leben.', eigen: { trotz: { dauer: 4, leben: 1 } } }],
  },
  {
    id: 'glaskanone', name: 'Glaskanone', symbol: 'glaskanone', seltenheit: 'prismatisch',
    text: 'Du machst zwei Fünftel mehr Schaden, hast aber ein Fünftel weniger Leben.',
    klassen: ['magier', 'schuetze', 'assassine'], werte: { lebenAnteil: -0.2 }, eigen: { mehrSchaden: 0.4 },
    stufen: [
      { neu: 'Die Hälfte mehr Schaden, und nur noch 15 Prozent weniger Leben.', werte: { lebenAnteil: -0.15 }, eigen: { mehrSchaden: 0.5 } },
      { neu: 'Drei Fünftel mehr Schaden, und nur noch ein Zehntel weniger Leben.', werte: { lebenAnteil: -0.1 }, eigen: { mehrSchaden: 0.6 } },
    ],
  },
  {
    id: 'doppelt', name: 'Doppelt hält besser', symbol: 'doppelt', seltenheit: 'prismatisch',
    text: 'Jeder deiner Angriffe schlägt gleich noch einmal halb so stark zu.',
    klassen: ['schuetze', 'kaempfer', 'assassine'], ausloeser: nochmal(0.5),
    stufen: [{ neu: 'Der zweite Schlag hat drei Viertel der Kraft.', ausloeser: nochmal(0.75) }, { neu: 'Der zweite Schlag ist genauso stark wie der erste.', ausloeser: nochmal(1) }],
  },
  {
    id: 'kurze-zuendschnur', name: 'Kurze Zündschnur', symbol: 'kurze-zuendschnur', seltenheit: 'prismatisch',
    text: 'Deine Ultimate ist viel öfter bereit. Nach dem Auslösen machst du sechs Sekunden lang ein Viertel mehr Schaden.',
    werte: { ultimateEile: 0.6 }, ausloeser: wueten(0.25),
    stufen: [
      { neu: 'Noch öfter bereit, und danach machst du ein Drittel mehr Schaden.', werte: { ultimateEile: 0.9 }, ausloeser: wueten(0.33) },
      { neu: 'Mehr als doppelt so oft bereit wie normal, und danach machst du 40 Prozent mehr Schaden.', werte: { ultimateEile: 1.2 }, ausloeser: wueten(0.4) },
    ],
  },
  {
    id: 'bienenschwarm', name: 'Bienenschwarm', symbol: 'bienenschwarm', seltenheit: 'prismatisch',
    text: 'Um dich herum summt es: Jede Sekunde sticht der Schwarm alle Gegner in deiner Nähe und macht sie etwas langsamer.',
    klassen: ['tank', 'kaempfer', 'assassine', 'unterstuetzer'], werte: { leben: 150 }, ausloeser: summen(3.4, 14, 0.012, 0.12),
    stufen: [
      { neu: 'Mehr Bienen: größerer Kreis und stärkere Stiche.', werte: { leben: 250 }, ausloeser: summen(3.8, 19, 0.017, 0.16) },
      { neu: 'Ein ganzes Volk: noch größerer Kreis und fast doppelt so starke Stiche.', werte: { leben: 350 }, ausloeser: summen(4.2, 25, 0.023, 0.2) },
    ],
  },
  {
    id: 'schatzkiste', name: 'Schatzkiste', symbol: 'schatzkiste', seltenheit: 'prismatisch',
    text: 'Du bekommst sofort ein zufälliges prismatisches Item geschenkt.',
    eigen: { prismatischesItem: true }, stufen: [{ neu: 'Sofort noch ein prismatisches Item.', eigen: { prismatischesItem: true } }, { neu: 'Sofort noch ein prismatisches Item.', eigen: { prismatischesItem: true } }],
  },
  {
    id: 'goldesel', name: 'Goldesel', symbol: 'goldesel', seltenheit: 'prismatisch',
    text: 'Du bekommst sofort 600 Gold und in jeder weiteren Runde 350 Gold extra.',
    eigen: { goldSofort: 600, goldJeRunde: 350 },
    stufen: [{ neu: 'Sofort noch 1500 Gold und 500 Gold je Runde.', eigen: { goldSofort: 1500, goldJeRunde: 500 } }, { neu: 'Sofort noch 2500 Gold und 700 Gold je Runde.', eigen: { goldSofort: 2500, goldJeRunde: 700 } }],
  },
  {
    id: 'nachtmensch', name: 'Nachtmensch', symbol: 'nachtmensch', seltenheit: 'prismatisch',
    text: 'Du saugst dir mit jedem Treffer viel Leben zurück. Unter 40 Prozent Leben schlägst du außerdem fünf Sekunden lang schneller zu und läufst schneller.',
    werte: { lebensraub: 0.16, sog: 0.16 }, ausloeser: nachts(0.4, 25, 0.45, 0.3),
    stufen: [
      { neu: 'Mehr Leben zurück, und wach wirst du schon unter der Hälfte.', werte: { lebensraub: 0.22, sog: 0.22 }, ausloeser: nachts(0.5, 20, 0.55, 0.35) },
      { neu: 'Viel mehr Leben zurück, und unter der Hälfte bist du kaum noch zu halten.', werte: { lebensraub: 0.29, sog: 0.29 }, ausloeser: nachts(0.5, 14, 0.7, 0.4) },
    ],
  },
  {
    id: 'kettenreaktion', name: 'Kettenreaktion', symbol: 'kettenreaktion', seltenheit: 'prismatisch',
    text: 'Jede Fähigkeit, die trifft, explodiert am Ziel und verletzt alle Gegner in der Nähe noch einmal.',
    klassen: ['magier', 'unterstuetzer', 'schuetze', 'tank'], ausloeser: kette(25, 0.22, 0.2),
    stufen: [{ neu: 'Die Explosion ist fast um die Hälfte stärker.', ausloeser: kette(36, 0.32, 0.29) }, { neu: 'Die Explosion ist fast doppelt so stark.', ausloeser: kette(48, 0.42, 0.38) }],
  },
  {
    id: 'nachschlag', name: 'Nachschlag', symbol: 'nachschlag', seltenheit: 'prismatisch',
    text: 'Ersetzt deinen Tempoboost auf F: Q, W und E sind sofort wieder bereit, und du machst drei Sekunden lang mehr Schaden.',
    eigen: { ersetztF: 'nachschlag' },
    stufen: [
      { neu: 'Schneller wieder bereit, dazu mehr Fähigkeitstempo.', werte: { eile: 0.12 }, eigen: { ersetztF: 'nachschlag', zauberEile: 0.35 } },
      { neu: 'Fast doppelt so oft bereit, dazu noch mehr Fähigkeitstempo.', werte: { eile: 0.25 }, eigen: { ersetztF: 'nachschlag', zauberEile: 0.8 } },
    ],
  },
  {
    id: 'abrissbirne', name: 'Abrissbirne', symbol: 'abrissbirne', seltenheit: 'prismatisch',
    text: 'Erst musst du zeigen, dass du etwas kaputt bekommst.',
    aufgabe: { zaehlt: 'schaden', ziel: 14000, auftrag: 'Mache zusammen 14.000 Schaden.' }, werte: { angriff: 8, macht: 14 },
    stufen: [{
      neu: 'Ein Viertel mehr Schaden. Alle vier Sekunden kracht dein Treffer mit einer Abrissbirne ins Ziel und alles darum herum.', werte: { angriff: 16, macht: 28 }, eigen: { mehrSchaden: 0.25 },
      ausloeser: (['angriff', 'faehigkeit'] as const).map((wann): Ausloeser => ({
        wann, pause: 4, farbe: 0xffa030, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 60, angriff: 0.5, macht: 0.4 }], umZiel: { radius: 3.2, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 60, angriff: 0.5, macht: 0.4 }] },
      })),
    }],
  },
  {
    id: 'fels', name: 'Fels in der Brandung', symbol: 'fels', seltenheit: 'prismatisch',
    text: 'Wer viel einsteckt, wird mit der Zeit zu Stein.',
    klassen: ['tank', 'kaempfer', 'unterstuetzer'], aufgabe: { zaehlt: 'erlitten', ziel: 18000, auftrag: 'Stecke zusammen 18.000 Schaden ein.' }, werte: { leben: 120 },
    stufen: [{
      neu: 'Viel mehr Leben und Schutz. Unter der Hälfte deines Lebens bekommst du einen dicken Schild, und Kontrolle wirkt kürzer.',
      werte: { leben: 200, lebenAnteil: 0.25, ruestung: 30, widerstand: 30, zaehigkeit: 0.2 },
      ausloeser: [{ wann: 'notfall', unter: 0.5, pause: 20, farbe: 0xa8b4c8, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 6, staerke: 120, anteil: 0.22 }] }],
    }],
  },
];
