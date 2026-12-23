import type { ItemDaten } from '../ausruestung';

/** Gibt es nur zufällig: als Überraschungsitem im Shop oder durch die „Schatzkiste“. `preis` zählt beim Verkaufen. */
export const PRISMATISCH: ItemDaten[] = [
  {
    id: 'wanderpokal', name: 'Goldener Wanderpokal', symbol: 'wanderpokal', gruppe: 'prismatisch', preis: 2400,
    text: 'Jeder Kill heilt dich kräftig. Danach machst du sechs Sekunden lang ein Viertel mehr Schaden.',
    werte: { angriff: 36, lebensraub: 0.1, leben: 200 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{ wann: 'kill', farbe: 0xffd24a, aufMich: [{ art: 'heilung', menge: 100, anteil: 0.2 }, { art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.25 }] }],
  },
  {
    id: 'discokugel', name: 'Discokugel', symbol: 'discokugel', gruppe: 'prismatisch', preis: 2400,
    text: 'Alle drei Sekunden schießen Lichtstrahlen heraus und treffen alle Gegner um dich herum.',
    werte: { leben: 420, ruestung: 20, widerstand: 20 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    ausloeser: [{ wann: 'uhr', pause: 3, farbe: 0xe48cff, umMich: { radius: 4.2, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, leben: 0.025 }] } }],
  },
  {
    id: 'raketenrucksack', name: 'Raketenrucksack', symbol: 'raketenrucksack', gruppe: 'prismatisch', preis: 2400,
    text: 'Benutzen: Du fliegst über Mauern hinweg zum Mauszeiger und landest mit einem Knall.',
    werte: { tempo: 0.08, angriff: 22, macht: 34, leben: 200 },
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
    id: 'boxhandschuhe', name: 'Boxhandschuhe', symbol: 'boxhandschuhe', gruppe: 'prismatisch', preis: 2400,
    text: 'Links, rechts: Jeder zweite Angriff trifft gleich noch einmal.',
    werte: { angriff: 26, angriffstempo: 0.35 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{ wann: 'angriff', jede: 2, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 10, angriff: 0.55 }] }],
  },
  {
    id: 'wuenschelrute', name: 'Wünschelrute', symbol: 'wuenschelrute', gruppe: 'prismatisch', preis: 2400,
    text: 'Jeder Treffer mit einer Fähigkeit springt auf alle Gegner in der Nähe über und verkürzt deine Wartezeiten.',
    werte: { macht: 70, eile: 0.12 }, klassen: ['magier', 'unterstuetzer'],
    ausloeser: [{
      wann: 'faehigkeit', pause: 1, farbe: 0x7ae0ff, aufMich: [{ art: 'abkuehlen', anteil: 0.1 }],
      umZiel: { radius: 4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 20, macht: 0.35 }] },
    }],
  },
  {
    id: 'karnevalsruestung', name: 'Blechrüstung vom Karneval', symbol: 'karnevalsruestung', gruppe: 'prismatisch', preis: 2400,
    text: 'Einmal je Kampf fällst du nicht um: Du bist zwei Sekunden unverwundbar und kämpfst mit einem Viertel deines Lebens weiter.',
    werte: { ruestung: 32, widerstand: 32, leben: 200 }, eigen: { trotz: { dauer: 2, leben: 0.25 } },
  },
  {
    id: 'fanfahne', name: 'Fanfahne', symbol: 'fanfahne', gruppe: 'prismatisch', preis: 2400,
    text: 'Alle zehn Sekunden bekommen du und dein Partner einen Schild und machen vier Sekunden lang mehr Schaden.',
    werte: { leben: 300, eile: 0.15 }, klassen: ['tank', 'unterstuetzer', 'kaempfer', 'magier'],
    ausloeser: [{
      wann: 'uhr', pause: 10, farbe: 0xff6a5a,
      aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 60, anteil: 0.06 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.15 }],
      aufPartner: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 60, anteil: 0.06 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.15 }],
    }],
  },
  {
    id: 'kuckucksuhr', name: 'Kuckucksuhr', symbol: 'kuckucksuhr', gruppe: 'prismatisch', preis: 2400,
    text: 'Nach deiner Ultimate sind alle anderen Fähigkeiten sofort wieder bereit.',
    werte: { eile: 0.2, ultimateEile: 0.45, leben: 260 },
    ausloeser: [{ wann: 'ultimate', farbe: 0xc8f07a, aufMich: [{ art: 'abkuehlen', anteil: 1 }] }],
  },
];
