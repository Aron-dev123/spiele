import type { AugmentDaten, Ausloeser } from '../ausruestung';

const klebe = (angriff: number, heilung: number): Ausloeser[] => [{
  wann: 'angriff', nachZauber: true, farbe: 0xffb060, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 20, angriff }], aufMich: [{ art: 'heilung', menge: heilung, anteil: heilung / 1000 }],
}];
const boeller = (jede: number, grund: number, angriff: number, kill: number, zielleben: number): Ausloeser[] => [
  { wann: 'kill', farbe: 0xff6a30, umZiel: { radius: 4.5, wirkungen: [{ art: 'schaden', typ: 'magie', grund: kill, zielleben }] } },
  { wann: 'angriff', jede, farbe: 0xff8a40, aufZiel: [{ art: 'schaden', typ: 'magie', grund, angriff }], umZiel: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund, angriff }] } },
];
const reden = (faehigkeit: number, angriff: number): Ausloeser[] => [
  { wann: 'faehigkeit', pause: 0.8, aufMich: [{ art: 'abkuehlen', anteil: faehigkeit, ultimate: faehigkeit / 4 }] },
  { wann: 'angriff', aufMich: [{ art: 'abkuehlen', anteil: angriff, ultimate: angriff / 3.5 }] },
];

export const GOLD: AugmentDaten[] = [
  {
    id: 'linke-klebe', name: 'Linke Klebe', symbol: 'linke-klebe', seltenheit: 'gold',
    text: 'Der erste Angriff nach jeder Fähigkeit trifft doppelt so hart und heilt dich ein wenig.',
    klassen: ['kaempfer', 'schuetze', 'assassine', 'tank'], ausloeser: klebe(0.8, 15),
    stufen: [{ neu: 'Der Angriff trifft um die Hälfte härter als bisher und heilt mehr.', ausloeser: klebe(1.3, 24) }, { neu: 'Der Angriff trifft fast dreimal so hart wie ein normaler und heilt viel mehr.', ausloeser: klebe(1.8, 34) }],
  },
  {
    id: 'sprengmeister', name: 'Sprengmeister', symbol: 'sprengmeister', seltenheit: 'gold',
    text: 'Fällt ein Gegner durch dich, explodiert er und reißt alle um sich herum mit. Jeder sechste Treffer mit einem Angriff zündet einen kleinen Böller.',
    klassen: ['schuetze', 'kaempfer', 'assassine'], ausloeser: boeller(6, 60, 0.4, 160, 0.12),
    stufen: [
      { neu: 'Schon jeder fünfte Treffer zündet, und alles knallt stärker.', ausloeser: boeller(5, 80, 0.55, 220, 0.16) },
      { neu: 'Schon jeder vierte Treffer zündet, und alles knallt viel stärker.', ausloeser: boeller(4, 95, 0.65, 300, 0.2) },
    ],
  },
  {
    id: 'blutsbrueder', name: 'Blutsbrüder', symbol: 'blutsbrueder', seltenheit: 'gold',
    text: 'Ein Teil deines Schadens heilt dich, und dein Partner in der Nähe bekommt dieselbe Heilung noch einmal.',
    werte: { lebensraub: 0.09, sog: 0.09 }, eigen: { mitheilen: 1 },
    stufen: [{ neu: 'Heilt um die Hälfte mehr.', werte: { lebensraub: 0.14, sog: 0.14 } }, { neu: 'Heilt mehr als doppelt so viel.', werte: { lebensraub: 0.2, sog: 0.2 } }],
  },
  {
    id: 'xxl', name: 'XXL', symbol: 'xxl', seltenheit: 'gold',
    text: 'Du wirst riesig: viel mehr Leben und längere Arme, dafür etwas langsamer und leichter zu treffen.',
    klassen: ['tank', 'kaempfer', 'unterstuetzer', 'assassine'], werte: { lebenAnteil: 0.22, armlaenge: 0.5, tempo: -0.05 }, eigen: { groesse: 1.32 },
    stufen: [
      { neu: 'Noch größer, noch mehr Leben.', werte: { lebenAnteil: 0.34, armlaenge: 0.7, tempo: -0.05 }, eigen: { groesse: 1.42 } },
      { neu: 'So groß, dass keine Tür mehr passt, und nicht mehr langsamer als sonst.', werte: { lebenAnteil: 0.46, armlaenge: 0.9 }, eigen: { groesse: 1.52 } },
    ],
  },
  {
    id: 'xxs', name: 'XXS', symbol: 'xxs', seltenheit: 'gold',
    text: 'Du wirst winzig: deutlich schneller, schwer zu treffen und öfter mit Fähigkeiten dran.',
    klassen: ['magier', 'schuetze', 'assassine', 'unterstuetzer'], werte: { tempo: 0.14, eile: 0.15 }, eigen: { groesse: 0.72 },
    stufen: [
      { neu: 'Noch kleiner und schneller.', werte: { tempo: 0.2, eile: 0.28 }, eigen: { groesse: 0.66 } }, { neu: 'So klein, dass man dich suchen muss.', werte: { tempo: 0.26, eile: 0.42 }, eigen: { groesse: 0.6 } },
    ],
  },
  {
    id: 'rausschmeisser', name: 'Rausschmeißer', symbol: 'rausschmeisser', seltenheit: 'gold',
    text: 'Gegen Gegner unter 40 Prozent Leben machst du ein Drittel mehr Schaden.',
    eigen: { henker: { unter: 0.4, mehr: 0.33 } },
    stufen: [
      { neu: 'Gilt schon ab der Hälfte ihres Lebens, und es sind 40 Prozent mehr.', eigen: { henker: { unter: 0.5, mehr: 0.4 } } },
      { neu: 'Gilt schon ab 60 Prozent ihres Lebens, und es ist die Hälfte mehr.', eigen: { henker: { unter: 0.6, mehr: 0.5 } } },
    ],
  },
  {
    id: 'gluecksspieler', name: 'Glücksspieler', symbol: 'gluecksspieler', seltenheit: 'gold',
    text: 'Auch deine Fähigkeiten können jetzt kritisch treffen.',
    werte: { krit: 0.25 }, eigen: { kritischeFaehigkeiten: true },
    stufen: [{ neu: 'Du triffst noch öfter kritisch und härter.', werte: { krit: 0.4, kritSchaden: 0.1 } }, { neu: 'Mehr als die Hälfte deiner Treffer ist kritisch.', werte: { krit: 0.55, kritSchaden: 0.25 } }],
  },
  {
    id: 'dauerredner', name: 'Dauerredner', symbol: 'dauerredner', seltenheit: 'gold',
    text: 'Jeder Treffer mit einem Angriff oder einer Fähigkeit verkürzt deine laufenden Abklingzeiten.',
    ausloeser: reden(0.12, 0.07), stufen: [{ neu: 'Verkürzt sie um die Hälfte mehr.', ausloeser: reden(0.18, 0.105) }, { neu: 'Verkürzt sie doppelt so stark.', ausloeser: reden(0.24, 0.14) }],
  },
  {
    id: 'lokalrunde', name: 'Lokalrunde', symbol: 'lokalrunde', seltenheit: 'gold',
    text: 'Ersetzt deinen Tempoboost auf F: Du schmeißt eine Runde und heilst dich und deinen Partner kräftig.',
    eigen: { ersetztF: 'runde' },
    stufen: [
      { neu: 'Schneller wieder bereit, und jede Heilung ist stärker.', werte: { heilplus: 0.12, heilkraft: 0.12 }, eigen: { ersetztF: 'runde', zauberEile: 0.4 } },
      { neu: 'Fast doppelt so oft bereit, und jede Heilung ist viel stärker.', werte: { heilplus: 0.25, heilkraft: 0.25 }, eigen: { ersetztF: 'runde', zauberEile: 0.9 } },
    ],
  },
  {
    id: 'tuersteher', name: 'Türsteher', symbol: 'tuersteher', seltenheit: 'gold',
    text: 'Ersetzt deinen Tempoboost auf F: Ein lautes „Du kommst hier nicht rein“ stößt alle Gegner um dich herum weit weg.',
    eigen: { ersetztF: 'tuersteher' },
    stufen: [
      { neu: 'Schneller wieder bereit, und du hältst mehr aus.', werte: { leben: 150, ruestung: 10, widerstand: 10 }, eigen: { ersetztF: 'tuersteher', zauberEile: 0.4 } },
      { neu: 'Fast doppelt so oft bereit, und du hältst viel mehr aus.', werte: { leben: 300, ruestung: 22, widerstand: 22 }, eigen: { ersetztF: 'tuersteher', zauberEile: 0.9 } },
    ],
  },
  {
    id: 'titelkampf', name: 'Titelkampf', symbol: 'titelkampf', seltenheit: 'gold',
    text: 'Dafür bekommst du den Siegergürtel, ein Item, das es sonst nirgends gibt.',
    aufgabe: { zaehlt: 'beteiligt', ziel: 6, auftrag: 'Sei an sechs Kills beteiligt.', item: 'siegerguertel' }, werte: { leben: 60, tempo: 0.03 },
    stufen: [{ neu: 'Der Siegergürtel gehört dir.', werte: { leben: 150, tempo: 0.05 } }],
  },
  {
    id: 'erste-hilfe', name: 'Erste-Hilfe-Kurs', symbol: 'erste-hilfe', seltenheit: 'gold',
    text: 'Eigene Heilung zählt genauso wie die für deinen Partner.',
    aufgabe: { zaehlt: 'heilung', ziel: 3000, auftrag: 'Heile zusammen 3000 Leben.' }, werte: { heilplus: 0.06, heilkraft: 0.06 },
    stufen: [{
      neu: 'Jede Heilung ist viel stärker, und jede Fähigkeit heilt euch beide.', werte: { heilplus: 0.2, heilkraft: 0.25, eile: 0.12 },
      ausloeser: [{ wann: 'zauber', farbe: 0x8affa0, aufMich: [{ art: 'heilung', menge: 15, anteil: 0.02 }], aufPartner: [{ art: 'heilung', menge: 25, anteil: 0.03 }] }],
    }],
  },
];
