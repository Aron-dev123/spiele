import type { AugmentDaten } from '../ausruestung';

export const GOLD: AugmentDaten[] = [
  {
    id: 'linke-klebe', name: 'Linke Klebe', symbol: 'linke-klebe', seltenheit: 'gold',
    text: 'Der erste Angriff nach jeder Fähigkeit trifft doppelt so hart und heilt dich ein wenig.',
    klassen: ['kaempfer', 'schuetze', 'assassine', 'tank'],
    ausloeser: [{ wann: 'angriff', nachZauber: true, farbe: 0xffb060, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 20, angriff: 0.8 }], aufMich: [{ art: 'heilung', menge: 15, anteil: 0.015 }] }],
  },
  {
    id: 'sprengmeister', name: 'Sprengmeister', symbol: 'sprengmeister', seltenheit: 'gold',
    text: 'Fällt ein Gegner durch dich, explodiert er und reißt alle um sich herum mit. Jeder sechste Treffer mit einem Angriff zündet einen kleinen Böller.',
    klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [
      { wann: 'kill', farbe: 0xff6a30, umZiel: { radius: 4.5, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 160, zielleben: 0.12 }] } },
      { wann: 'angriff', jede: 6, farbe: 0xff8a40, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 60, angriff: 0.4 }], umZiel: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 60, angriff: 0.4 }] } },
    ],
  },
  {
    id: 'blutsbrueder', name: 'Blutsbrüder', symbol: 'blutsbrueder', seltenheit: 'gold',
    text: 'Ein Teil deines Schadens heilt dich, und dein Partner in der Nähe bekommt dieselbe Heilung noch einmal.',
    werte: { lebensraub: 0.09, sog: 0.09 }, eigen: { mitheilen: 1 },
  },
  {
    id: 'xxl', name: 'XXL', symbol: 'xxl', seltenheit: 'gold',
    text: 'Du wirst riesig: viel mehr Leben und längere Arme, dafür etwas langsamer und leichter zu treffen.',
    klassen: ['tank', 'kaempfer', 'unterstuetzer', 'assassine'], werte: { lebenAnteil: 0.22, armlaenge: 0.5, tempo: -0.05 }, eigen: { groesse: 1.32 },
  },
  {
    id: 'xxs', name: 'XXS', symbol: 'xxs', seltenheit: 'gold',
    text: 'Du wirst winzig: deutlich schneller, schwer zu treffen und öfter mit Fähigkeiten dran.',
    klassen: ['magier', 'schuetze', 'assassine', 'unterstuetzer'], werte: { tempo: 0.14, eile: 0.15 }, eigen: { groesse: 0.72 },
  },
  {
    id: 'rausschmeisser', name: 'Rausschmeißer', symbol: 'rausschmeisser', seltenheit: 'gold',
    text: 'Gegen Gegner unter 40 Prozent Leben machst du ein Drittel mehr Schaden.',
    eigen: { henker: { unter: 0.4, mehr: 0.33 } },
  },
  {
    id: 'gluecksspieler', name: 'Glücksspieler', symbol: 'gluecksspieler', seltenheit: 'gold',
    text: 'Auch deine Fähigkeiten können jetzt kritisch treffen.',
    werte: { krit: 0.25 }, eigen: { kritischeFaehigkeiten: true },
  },
  {
    id: 'dauerredner', name: 'Dauerredner', symbol: 'dauerredner', seltenheit: 'gold',
    text: 'Jeder Treffer mit einem Angriff oder einer Fähigkeit verkürzt deine laufenden Wartezeiten.',
    ausloeser: [{ wann: 'faehigkeit', pause: 0.8, aufMich: [{ art: 'abkuehlen', anteil: 0.12, ultimate: 0.03 }] }, { wann: 'angriff', aufMich: [{ art: 'abkuehlen', anteil: 0.07, ultimate: 0.02 }] }],
  },
  {
    id: 'lokalrunde', name: 'Lokalrunde', symbol: 'lokalrunde', seltenheit: 'gold',
    text: 'Ersetzt deinen Tempoboost auf F: Du schmeißt eine Runde und heilst dich und deinen Partner kräftig.',
    eigen: { ersetztF: 'runde' },
  },
  {
    id: 'tuersteher', name: 'Türsteher', symbol: 'tuersteher', seltenheit: 'gold',
    text: 'Ersetzt deinen Tempoboost auf F: Ein lautes „Du kommst hier nicht rein“ stößt alle Gegner um dich herum weit weg.',
    eigen: { ersetztF: 'tuersteher' },
  },
];
