import type { ItemDaten } from '../ausruestung';

export const ANGRIFF: ItemDaten[] = [
  {
    id: 'flaschenoeffner', name: 'Flaschenöffner', symbol: 'flaschenoeffner', gruppe: 'angriff', preis: 600, text: '',
    werte: { angriff: 14 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
  },
  {
    id: 'kronkorken', name: 'Kronkorkenkette', symbol: 'kronkorken', gruppe: 'angriff', preis: 650, text: '',
    werte: { krit: 0.12, angriffstempo: 0.12 }, klassen: ['schuetze', 'assassine', 'kaempfer'],
  },
  {
    id: 'grillzange', name: 'Grillzange', symbol: 'grillzange', gruppe: 'angriff', preis: 1250,
    text: 'Jeder vierte Angriff ist glühend heiß und trifft auch alle direkt neben dem Ziel.',
    werte: { angriff: 24, leben: 120 }, klassen: ['kaempfer', 'schuetze', 'assassine', 'tank'],
    ausloeser: [{
      wann: 'angriff', jede: 4, farbe: 0xff7a2a, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 40, angriff: 0.35 }],
      umZiel: { radius: 2.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, angriff: 0.35 }] },
    }],
  },
  {
    id: 'akkuschrauber', name: 'Akkuschrauber', symbol: 'akkuschrauber', gruppe: 'angriff', preis: 1300,
    text: 'Jeder Angriff bohrt zusätzlich ein kleines Loch ins Leben des Gegners. Je mehr Leben er hat, desto tiefer.',
    werte: { angriffstempo: 0.32, angriff: 8 }, klassen: ['schuetze', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'schaden', typ: 'magie', grund: 10, zielleben: 0.011 }] }],
  },
  {
    id: 'doenermesser', name: 'Dönermesser', symbol: 'doenermesser', gruppe: 'angriff', preis: 1350, text: '',
    werte: { angriff: 26, lebensraub: 0.12 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
  },
  {
    id: 'brecheisen', name: 'Brecheisen', symbol: 'brecheisen', gruppe: 'angriff', preis: 1250, text: '',
    werte: { angriff: 22, durchschlag: 0.28 }, klassen: ['schuetze', 'assassine', 'kaempfer'],
  },
  {
    id: 'dartpfeile', name: 'Dartpfeile', symbol: 'dartpfeile', gruppe: 'angriff', preis: 1300,
    text: 'Nach einem Kill schlägst du fünf Sekunden lang viel schneller zu.',
    werte: { krit: 0.2, angriffstempo: 0.15, reichweite: 0.5 }, klassen: ['schuetze'], nurFern: true,
    ausloeser: [{ wann: 'kill', aufMich: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 5, staerke: 0.4 }] }],
  },
  {
    id: 'bierbankbein', name: 'Bierbankbein', symbol: 'bierbankbein', gruppe: 'angriff', preis: 1300,
    text: 'Dein erster Angriff nach jeder Fähigkeit ist ein richtiger Hammer.',
    werte: { angriff: 16, leben: 240 }, klassen: ['kaempfer', 'assassine', 'tank'], nurNah: true,
    ausloeser: [{ wann: 'angriff', nachZauber: true, pause: 1.5, farbe: 0xffc070, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 25, angriff: 0.6 }] }],
  },
  {
    id: 'motorsense', name: 'Motorsense', symbol: 'motorsense', gruppe: 'angriff', preis: 1350,
    text: 'Benutzen: Du drehst dich einmal im Kreis und mähst alle Gegner um dich herum. Für jeden Getroffenen heilst du dich.',
    werte: { angriff: 20, leben: 180 }, klassen: ['kaempfer', 'assassine', 'tank'], nurNah: true,
    aktiv: {
      text: 'Trifft alle Gegner im Umkreis und heilt dich für jeden davon.', bewegung: 'wirbel', abklingzeit: 14, reichweite: 0, ausholen: 0,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'maehen', form: { art: 'kreis', radius: 2.8 }, verzoegerung: 0,
        treffer: [{ art: 'schaden', typ: 'koerper', grund: 40, angriff: 0.75 }], jeTreffer: [{ art: 'heilung', menge: 40, anteil: 0.03 }],
      }],
      computer: { zweck: 'umsich', weite: 2.4 },
    },
  },
];
