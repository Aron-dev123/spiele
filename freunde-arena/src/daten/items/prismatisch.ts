import type { ItemDaten } from '../ausruestung';

/** Gibt es nur zufällig: als Überraschungsitem im Shop oder durch die „Schatzkiste“. `preis` zählt beim Verkaufen. */
export const PRISMATISCH: ItemDaten[] = [
  {
    id: 'wanderpokal', name: 'Goldener Wanderpokal', symbol: 'wanderpokal', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder Kill heilt dich kräftig. Danach machst du sechs Sekunden lang ein Viertel mehr Schaden.',
    werte: { angriff: 61, lebensraub: 0.13, leben: 390 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{ wann: 'kill', farbe: 0xffd24a, aufMich: [{ art: 'heilung', menge: 100, anteil: 0.2 }, { art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.25 }] }],
  },
  {
    id: 'discokugel', name: 'Discokugel', symbol: 'discokugel', gruppe: 'prismatisch', preis: 4000,
    text: 'Alle drei Sekunden schießen Lichtstrahlen heraus und treffen alle Gegner um dich herum.',
    werte: { leben: 820, ruestung: 26, widerstand: 26 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    ausloeser: [{ wann: 'uhr', pause: 3, farbe: 0xe48cff, umMich: { radius: 4.2, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, leben: 0.025 }] } }],
  },
  {
    id: 'raketenrucksack', name: 'Raketenrucksack', symbol: 'raketenrucksack', gruppe: 'prismatisch', preis: 4000,
    text: 'Benutzen: Du fliegst über Mauern hinweg zum Mauszeiger und landest mit einem Knall.',
    werte: { tempo: 0.1, angriff: 38, macht: 49, leben: 390 },
    aktiv: {
      text: 'Fliegt über Mauern zum Mauszeiger. Die Landung trifft alle im Umkreis.', bewegung: 'sprung', abklingzeit: 18, reichweite: 7, ausholen: 0,
      bausteine: [{
        art: 'sprung', weite: 7, tempo: 14, ueberMauern: true,
        landung: { bild: 'rakete', form: { art: 'kreis', radius: 2.4 }, verzoegerung: 0, treffer: [{ art: 'schaden', typ: 'magie', grund: 90, angriff: 0.4, macht: 0.35 }] },
      }],
      computer: { zweck: 'heran', weite: 7 },
    },
  },
  {
    id: 'boxhandschuhe', name: 'Boxhandschuhe', symbol: 'boxhandschuhe', gruppe: 'prismatisch', preis: 4000,
    text: 'Links, rechts: Jeder zweite Angriff trifft gleich noch einmal.',
    werte: { angriff: 44, angriffstempo: 0.45 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{ wann: 'angriff', jede: 2, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 10, angriff: 0.55 }] }],
  },
  {
    id: 'wuenschelrute', name: 'Wünschelrute', symbol: 'wuenschelrute', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder Treffer mit einer Fähigkeit springt auf alle Gegner in der Nähe über und verkürzt deine Abklingzeiten.',
    werte: { macht: 102, eile: 0.16 }, klassen: ['magier', 'unterstuetzer'],
    ausloeser: [{
      wann: 'faehigkeit', pause: 1, farbe: 0x7ae0ff, aufMich: [{ art: 'abkuehlen', anteil: 0.1 }],
      umZiel: { radius: 4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 20, macht: 0.35 }] },
    }],
  },
  {
    id: 'karnevalsruestung', name: 'Blechrüstung vom Karneval', symbol: 'karnevalsruestung', gruppe: 'prismatisch', preis: 4000,
    text: 'Einmal je Kampf fällst du nicht um: Du bist zwei Sekunden unverwundbar und kämpfst mit einem Viertel deines Lebens weiter.',
    werte: { ruestung: 42, widerstand: 42, leben: 390 }, eigen: { trotz: { dauer: 2, leben: 0.25 } },
  },
  {
    id: 'fanfahne', name: 'Fanfahne', symbol: 'fanfahne', gruppe: 'prismatisch', preis: 4000,
    text: 'Alle zehn Sekunden bekommen du und dein Partner einen Schild und machen vier Sekunden lang mehr Schaden.',
    werte: { leben: 580, eile: 0.2 }, klassen: ['tank', 'unterstuetzer', 'kaempfer', 'magier'],
    ausloeser: [{
      wann: 'uhr', pause: 10, farbe: 0xff6a5a,
      aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 60, anteil: 0.06 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.15 }],
      aufPartner: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 60, anteil: 0.06 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.15 }],
    }],
  },
  {
    id: 'kuckucksuhr', name: 'Kuckucksuhr', symbol: 'kuckucksuhr', gruppe: 'prismatisch', preis: 4000,
    text: 'Nach deiner Ultimate sind alle anderen Fähigkeiten sofort wieder bereit.',
    werte: { eile: 0.26, ultimateEile: 0.59, leben: 510 },
    ausloeser: [{ wann: 'ultimate', farbe: 0xc8f07a, aufMich: [{ art: 'abkuehlen', anteil: 1 }] }],
  },
  {
    id: 'faschingskrone', name: 'Krone vom Faschingsprinz', symbol: 'faschingskrone', gruppe: 'prismatisch', preis: 4000,
    text: 'Nach jeder gewonnenen Runde funkelt sie mehr: 5 Angriffsschaden, 8 Fähigkeitsstärke und 60 Leben dazu, bis zum Ende des Matchs.',
    werte: { angriff: 30, macht: 40, leben: 440, ruestung: 13, widerstand: 13 },
    stapel: { wann: 'sieg', je: { angriff: 5, macht: 8, leben: 60 }, hoechstens: 12, bleibt: true },
  },
  {
    id: 'goldhammer', name: 'Vergoldeter Zimmermannshammer', symbol: 'goldhammer', gruppe: 'prismatisch', preis: 4000,
    text: 'Dein erster Angriff nach jeder Fähigkeit nimmt dem Gegner ein Zwölftel seines gesamten Lebens und heilt dich.',
    werte: { angriff: 44, leben: 580, eile: 0.13 }, klassen: ['kaempfer', 'assassine', 'tank'], nurNah: true,
    ausloeser: [{
      wann: 'angriff', nachZauber: true, pause: 1.5, farbe: 0xffd04a, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 20, zielleben: 0.08 }],
      aufMich: [{ art: 'heilung', menge: 20, anteil: 0.035 }],
    }],
  },
  {
    id: 'gartenzwerg', name: 'Gartenzwerg aus Granit', symbol: 'gartenzwerg', gruppe: 'prismatisch', preis: 4000,
    text: 'Benutzen: Du wirst hart wie Stein. Vier Sekunden lang schützt dich ein riesiger Schild, und nichts hält dich auf.',
    werte: { ruestung: 42, widerstand: 42, leben: 510 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    aktiv: {
      text: 'Vier Sekunden lang ein riesiger Schild, und nichts hält dich auf.', bewegung: 'block', abklingzeit: 40, reichweite: 0, ausholen: 0,
      bausteine: [{ art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 180, anteil: 0.28 }, { art: 'zustand', zustand: 'unaufhaltsam', dauer: 4 }] }],
      computer: { zweck: 'schutz', weite: 5 },
    },
  },
  {
    id: 'blumenstrauss', name: 'Blumenstrauß', symbol: 'blumenstrauss', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder deiner Angriffe und jede Fähigkeit, die trifft, heilt deinen Partner.',
    werte: { angriffstempo: 0.39, macht: 58, eile: 0.2, leben: 320 }, klassen: ['unterstuetzer', 'magier', 'schuetze', 'tank'],
    ausloeser: [
      { wann: 'angriff', aufPartner: [{ art: 'heilung', menge: 16, anteil: 0.014 }] },
      { wann: 'faehigkeit', pause: 0.8, aufPartner: [{ art: 'heilung', menge: 22, anteil: 0.02 }] },
    ],
  },
  {
    id: 'marionette', name: 'Marionette', symbol: 'marionette', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder fünfte Angriff zieht an den Fäden: Der Gegner stolpert auf dich zu und trifft kurz nichts.',
    werte: { angriff: 40, angriffstempo: 0.36 }, klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'angriff', jede: 5, farbe: 0xff8ad0, aufZiel: [{ art: 'stoss', richtung: 'her', weite: 3.5, dauer: 0.4 }, { art: 'zustand', zustand: 'geblendet', dauer: 1.2 }] }],
  },
  {
    id: 'mausefalle', name: 'Mausefalle XXL', symbol: 'mausefalle', gruppe: 'prismatisch', preis: 4000,
    text: 'Wer festgehalten, betäubt, verwirrt oder auch nur verlangsamt ist, bekommt von dir ein Fünftel mehr Schaden.',
    werte: { angriff: 38, macht: 55, eile: 0.13, leben: 320 }, eigen: { gegenGebremste: 0.2 },
  },
  {
    id: 'rollschuhe', name: 'Rollschuhe', symbol: 'rollschuhe', gruppe: 'prismatisch', preis: 4000,
    text: 'Je schneller du läufst, desto härter triffst du: Jedes Prozent über deinem normalen Tempo ist ein Prozent mehr Schaden, höchstens 30.',
    werte: { tempo: 0.14, angriff: 30, macht: 40, leben: 240 }, eigen: { schwung: 0.3 },
  },
  {
    id: 'sternenprojektor', name: 'Sternenprojektor', symbol: 'sternenprojektor', gruppe: 'prismatisch', preis: 4000,
    text: 'Alle elf Sekunden prallt die nächste gegnerische Fähigkeit an dir ab. Dazu gibt es jedes Mal einen Schild.',
    werte: { macht: 67, widerstand: 31, leben: 440 }, klassen: ['magier', 'unterstuetzer', 'tank'],
    ausloeser: [{ wann: 'uhr', pause: 11, farbe: 0x9ab0ff, aufMich: [{ art: 'zustand', zustand: 'abgeschirmt', dauer: 10.5 }, { art: 'zustand', zustand: 'schild', dauer: 6, staerke: 50, anteil: 0.06 }] }],
  },
  {
    id: 'silvesterrakete', name: 'Silvesterrakete', symbol: 'silvesterrakete', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder kritische Treffer explodiert und erwischt alle Gegner in der Nähe.',
    werte: { angriff: 40, krit: 0.35, kritSchaden: 0.2 }, klassen: ['schuetze', 'assassine', 'kaempfer'],
    ausloeser: [{
      wann: 'krit', pause: 0.4, farbe: 0xff7a5a, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 25, angriff: 0.25 }],
      umZiel: { radius: 3.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 25, angriff: 0.45 }] },
    }],
  },
  {
    id: 'goldzahn', name: 'Goldzahn', symbol: 'goldzahn', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder gefallene Gegner, an dem du beteiligt warst, macht dich bis zum Ende des Matchs stärker: 3 Angriffsschaden, 5 Fähigkeitsstärke und 25 Leben, höchstens 16-mal.',
    werte: { angriff: 34, macht: 44, lebensraub: 0.09, sog: 0.09, leben: 200 },
    stapel: { wann: 'beteiligt', je: { angriff: 3, macht: 5, leben: 25 }, hoechstens: 16, bleibt: true },
  },
  {
    id: 'lebkuchenherz', name: 'Lebkuchenherz', symbol: 'lebkuchenherz', gruppe: 'prismatisch', preis: 4000,
    text: 'Alle zwei Sekunden bekommen du und dein Partner Leben zurück. Was dich heilt, heilt ihn sogar in voller Höhe mit.',
    werte: { leben: 820, heilplus: 0.2 }, klassen: ['tank', 'unterstuetzer', 'kaempfer'], eigen: { mitheilen: 1 },
    ausloeser: [{ wann: 'uhr', pause: 2, aufMich: [{ art: 'heilung', menge: 8, anteil: 0.012 }] }],
  },
  {
    id: 'honigtopf', name: 'Honigtopf', symbol: 'honigtopf', gruppe: 'prismatisch', preis: 4000,
    text: 'Alles, was du triffst, wird klebrig: Der Gegner verliert Treffer um Treffer bis zu zwei Fünftel seiner Abwehr und läuft langsamer.',
    werte: { angriff: 34, macht: 49, leben: 390 },
    ausloeser: [
      { wann: 'angriff', aufZiel: [{ art: 'zerlegen', je: 0.08, hoechstens: 0.4, dauer: 5 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 0.8, staerke: 0.15 }] },
      { wann: 'faehigkeit', aufZiel: [{ art: 'zerlegen', je: 0.1, hoechstens: 0.4, dauer: 5 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 0.8, staerke: 0.15 }] },
    ],
  },
  {
    id: 'alphorn', name: 'Alphorn', symbol: 'alphorn', gruppe: 'prismatisch', preis: 4000,
    text: 'Jede dritte Fähigkeit, die trifft, hallt nach: Das Echo trifft das Ziel und alle daneben noch einmal mit Wucht.',
    werte: { macht: 93, leben: 270 }, klassen: ['magier', 'unterstuetzer'],
    ausloeser: [{
      wann: 'faehigkeit', jede: 3, farbe: 0xe0b070, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 60, macht: 0.45 }],
      umZiel: { radius: 3.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 60, macht: 0.45 }] },
    }],
  },
  {
    id: 'glasauge', name: 'Glasauge', symbol: 'glasauge', gruppe: 'prismatisch', preis: 4000,
    text: 'Du siehst durch jede Rüstung hindurch. Je mehr Leben dein Gegner insgesamt hat, desto mehr Schaden machst du, bis zu 15 Prozent.',
    werte: { macht: 82, durchschlag: 0.4 }, klassen: ['magier'], eigen: { riesentoeter: 0.15 },
  },
  {
    id: 'zerrspiegel', name: 'Zerrspiegel', symbol: 'zerrspiegel', gruppe: 'prismatisch', preis: 4000,
    text: 'Wer dich trifft, trifft sich selbst: Ein guter Teil kommt sofort zurück, je mehr Leben du hast, desto mehr.',
    werte: { ruestung: 39, widerstand: 39, leben: 510 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    ausloeser: [{ wann: 'getroffen', pause: 0.25, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 22, leben: 0.012 }] }],
  },
  {
    id: 'stromkasten', name: 'Stromkasten', symbol: 'stromkasten', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder dritte Angriff steht unter Spannung und springt auf alle Gegner im weiten Umkreis über.',
    werte: { angriffstempo: 0.5, angriff: 23, krit: 0.13 }, klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [{
      wann: 'angriff', jede: 3, farbe: 0x7ae0ff, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 35, angriff: 0.4 }],
      umZiel: { radius: 5, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 35, angriff: 0.4 }] },
    }],
  },
  {
    id: 'wunschbrunnen', name: 'Wunschbrunnen', symbol: 'wunschbrunnen', gruppe: 'prismatisch', preis: 4000,
    text: 'Jede Runde liegen 250 Gold darin, die dir gehören.',
    werte: { angriff: 27, macht: 38, leben: 460, eile: 0.13 }, eigen: { goldJeRunde: 250 },
  },
  {
    id: 'rueckspultaste', name: 'Rückspultaste', symbol: 'rueckspultaste', gruppe: 'prismatisch', preis: 4000,
    text: 'Benutzen: Du spulst zurück und bekommst ein Drittel deines Lebens wieder. Einen Moment lang kann dir niemand etwas tun.',
    werte: { angriff: 30, macht: 40, eile: 0.2, leben: 320 },
    aktiv: {
      text: 'Heilt ein Drittel deines Lebens und macht dich eine knappe Sekunde unverwundbar.', bewegung: 'heben', abklingzeit: 55, reichweite: 0, ausholen: 0,
      bausteine: [{ art: 'selbst', wirkungen: [{ art: 'heilung', menge: 60, anteil: 0.33 }, { art: 'zustand', zustand: 'unverwundbar', dauer: 0.8 }] }],
      computer: { zweck: 'notfall', weite: 6 },
    },
  },
  {
    id: 'spielautomat', name: 'Einarmiger Bandit', symbol: 'spielautomat', gruppe: 'prismatisch', preis: 4000,
    text: 'Jeder dritte kritische Treffer ist ein Jackpot: Münzen prasseln auf das Ziel und alle daneben, und du bekommst Leben zurück.',
    werte: { angriff: 42, krit: 0.4, kritSchaden: 0.2, angriffstempo: 0.15 }, klassen: ['schuetze', 'assassine', 'kaempfer'],
    ausloeser: [{
      wann: 'krit', jede: 3, farbe: 0xffd24a, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 40, angriff: 0.45 }],
      umZiel: { radius: 3, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 40, angriff: 0.45 }] }, aufMich: [{ art: 'heilung', menge: 30, anteil: 0.035 }],
    }],
  },
  {
    id: 'glueckskeks', name: 'Glückskeks', symbol: 'glueckskeks', gruppe: 'prismatisch', preis: 4000,
    text: 'Auf dem Zettel steht: „Heute triffst du richtig.“ Auch deine Fähigkeiten können kritisch treffen.',
    werte: { macht: 80, krit: 0.35, eile: 0.12 }, klassen: ['magier', 'unterstuetzer'], eigen: { kritischeFaehigkeiten: true },
  },
];

/** Gibt es weder im Shop noch durch Zufall, nur für eine erfüllte Aufgabe. */
export const BELOHNUNGEN: ItemDaten[] = [
  {
    id: 'siegerguertel', name: 'Siegergürtel', symbol: 'siegerguertel', gruppe: 'prismatisch', preis: 4000,
    text: 'Von allem etwas. Wer dich angreift, bekommt zu spüren, wer hier den Titel hat: Du machst ein Zehntel mehr Schaden.',
    werte: { leben: 680, angriff: 52, macht: 73, ruestung: 30, widerstand: 30, angriffstempo: 0.2, eile: 0.2, tempo: 0.07 }, eigen: { mehrSchaden: 0.1 },
  },
];
