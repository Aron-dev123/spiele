import type { ItemDaten } from '../ausruestung';

export const ANGRIFF: ItemDaten[] = [
  {
    id: 'flaschenoeffner', name: 'Flaschenöffner', symbol: 'flaschenoeffner', gruppe: 'angriff', preis: 600, text: '',
    werte: { angriff: 14 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
  },
  {
    id: 'kronkorken', name: 'Kronkorkenkette', symbol: 'kronkorken', gruppe: 'angriff', preis: 650, text: '',
    werte: { krit: 0.12, angriffstempo: 0.12 }, klassen: ['schuetze', 'assassine'],
  },
  {
    id: 'grillzange', name: 'Grillzange', symbol: 'grillzange', gruppe: 'angriff', preis: 1250,
    text: 'Jeder vierte Angriff ist glühend heiß und trifft auch alle direkt neben dem Ziel.',
    werte: { angriff: 24, leben: 120 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{
      wann: 'angriff', jede: 4, farbe: 0xff7a2a, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 40, angriff: 0.35 }],
      umZiel: { radius: 2.4, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, angriff: 0.35 }] },
    }],
  },
  {
    id: 'akkuschrauber', name: 'Akkuschrauber', symbol: 'akkuschrauber', gruppe: 'angriff', preis: 1300,
    text: 'Jeder Angriff bohrt zusätzlich ein kleines Loch ins Leben des Gegners. Je mehr Leben er hat, desto tiefer.',
    werte: { angriffstempo: 0.32, angriff: 8 }, klassen: ['schuetze', 'assassine'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'schaden', typ: 'magie', grund: 10, zielleben: 0.011 }] }],
  },
  {
    id: 'doenermesser', name: 'Dönermesser', symbol: 'doenermesser', gruppe: 'angriff', preis: 1350, text: '',
    werte: { angriff: 26, lebensraub: 0.12 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
  },
  {
    id: 'brecheisen', name: 'Brecheisen', symbol: 'brecheisen', gruppe: 'angriff', preis: 1250, text: '',
    werte: { angriff: 22, durchschlag: 0.28 }, klassen: ['schuetze', 'assassine'],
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
    werte: { angriff: 16, leben: 240 }, klassen: ['kaempfer', 'assassine'], nurNah: true,
    ausloeser: [{ wann: 'angriff', nachZauber: true, pause: 1.5, farbe: 0xffc070, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 25, angriff: 0.6 }] }],
  },
  {
    id: 'motorsense', name: 'Motorsense', symbol: 'motorsense', gruppe: 'angriff', preis: 1350,
    text: 'Benutzen: Du drehst dich einmal im Kreis und mähst alle Gegner um dich herum. Für jeden Getroffenen heilst du dich.',
    werte: { angriff: 20, leben: 180 }, klassen: ['kaempfer', 'assassine'], nurNah: true,
    aktiv: {
      text: 'Trifft alle Gegner im Umkreis und heilt dich für jeden davon.', bewegung: 'wirbel', abklingzeit: 14, reichweite: 0, ausholen: 0,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'maehen', form: { art: 'kreis', radius: 2.8 }, verzoegerung: 0,
        treffer: [{ art: 'schaden', typ: 'koerper', grund: 40, angriff: 0.75 }], jeTreffer: [{ art: 'heilung', menge: 40, anteil: 0.03 }],
      }],
      computer: { zweck: 'umsich', weite: 2.4 },
    },
  },
  {
    id: 'vorschlaghammer', name: 'Vorschlaghammer', symbol: 'vorschlaghammer', gruppe: 'angriff', preis: 1350,
    text: 'Je mehr Leben dein Gegner insgesamt hat, desto härter triffst du ihn, bis zu 18 Prozent.',
    werte: { angriff: 22, durchschlag: 0.12 }, klassen: ['kaempfer', 'schuetze'], eigen: { riesentoeter: 0.18 },
  },
  {
    id: 'kreissaege', name: 'Kreissäge', symbol: 'kreissaege', gruppe: 'angriff', preis: 1450,
    text: 'Kritische Treffer reißen noch tiefere Löcher als sonst.',
    werte: { angriff: 18, krit: 0.22, kritSchaden: 0.35 }, klassen: ['schuetze', 'assassine'],
  },
  {
    id: 'fleischklopfer', name: 'Fleischklopfer', symbol: 'fleischklopfer', gruppe: 'angriff', preis: 1300,
    text: 'Jeder Angriff klopft die Abwehr deines Gegners weicher, bis ein Viertel davon weg ist. Davon hat auch dein Partner etwas.',
    werte: { angriff: 18, leben: 180, eile: 0.06 }, klassen: ['kaempfer', 'tank'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'zerlegen', je: 0.05, hoechstens: 0.25, dauer: 5 }] }],
  },
  {
    id: 'starthilfekabel', name: 'Starthilfekabel', symbol: 'starthilfekabel', gruppe: 'angriff', preis: 1300,
    text: 'Alle vier Sekunden springt bei einem Angriff ein Funke über und trifft auch alle Gegner in der Nähe.',
    werte: { angriffstempo: 0.24, krit: 0.14, tempo: 0.03 }, klassen: ['schuetze', 'assassine'],
    ausloeser: [{
      wann: 'angriff', pause: 4, farbe: 0xffe45a, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 45, angriff: 0.35 }],
      umZiel: { radius: 4.2, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 45, angriff: 0.35 }] },
    }],
  },
  {
    id: 'nagelpistole', name: 'Nagelpistole', symbol: 'nagelpistole', gruppe: 'angriff', preis: 1300,
    text: 'Jeder Treffer macht dich für gut drei Sekunden schneller, bis zu sechsmal übereinander.',
    werte: { angriff: 12, angriffstempo: 0.16 }, klassen: ['schuetze'],
    stapel: { wann: 'angriff', je: { angriffstempo: 0.06 }, hoechstens: 6, dauer: 3.5 },
  },
  {
    id: 'rostiger-nagel', name: 'Rostiger Nagel', symbol: 'rostiger-nagel', gruppe: 'angriff', preis: 1150,
    text: 'Dein Angriff reißt eine hässliche Wunde: Vier Sekunden lang heilt alles beim Gegner nur noch gut halb so viel.',
    werte: { angriff: 20, angriffstempo: 0.1 }, klassen: ['kaempfer', 'schuetze', 'assassine'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'zustand', zustand: 'wund', dauer: 4, staerke: 0.4 }] }],
  },
  {
    id: 'kaesereibe', name: 'Käsereibe', symbol: 'kaesereibe', gruppe: 'angriff', preis: 1250,
    text: 'Deine Angriffe hinterlassen Schrammen, die drei Sekunden lang weiter brennen.',
    werte: { angriff: 22, eile: 0.1 }, klassen: ['kaempfer', 'assassine'],
    ausloeser: [{ wann: 'angriff', aufZiel: [{ art: 'brand', dauer: 3, grund: 8, angriff: 0.14 }] }],
  },
  {
    id: 'bolzenschneider', name: 'Bolzenschneider', symbol: 'bolzenschneider', gruppe: 'angriff', preis: 1300,
    text: 'Wer noch mehr als drei Fünftel seines Lebens hat, bekommt von dir 16 Prozent mehr ab.',
    werte: { angriff: 25, tempo: 0.04 }, klassen: ['assassine', 'schuetze'], eigen: { auftakt: { ueber: 0.6, mehr: 0.16 } },
  },
  {
    id: 'staubsauger', name: 'Staubsauger', symbol: 'staubsauger', gruppe: 'angriff', preis: 1400,
    text: 'Saugst du mehr Leben ein, als in dich hineinpasst, wird der Rest zum Schild.',
    werte: { angriff: 20, lebensraub: 0.13 }, klassen: ['kaempfer', 'schuetze'], eigen: { ueberheilung: 0.15 },
  },
  {
    id: 'hantelbank', name: 'Hantelbank', symbol: 'hantelbank', gruppe: 'angriff', preis: 1150,
    text: 'Jeder gefallene Gegner, an dem du beteiligt warst, macht dich bis zum Ende des Matchs um 3 Angriff stärker, höchstens zwölfmal.',
    werte: { angriff: 14, leben: 140 }, klassen: ['kaempfer', 'assassine'],
    stapel: { wann: 'beteiligt', je: { angriff: 3 }, hoechstens: 12, bleibt: true },
  },
  {
    id: 'presslufthammer', name: 'Presslufthammer', symbol: 'presslufthammer', gruppe: 'angriff', preis: 1350,
    text: 'Jeder Angriff erschüttert den Boden und trifft auch alle direkt neben dem Ziel. Mehr Leben heißt mehr Wucht.',
    werte: { angriff: 16, leben: 260 }, klassen: ['kaempfer', 'tank'], nurNah: true,
    ausloeser: [{
      wann: 'angriff', aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 4, leben: 0.008 }],
      umZiel: { radius: 2.4, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 10, angriff: 0.25, leben: 0.01 }] },
    }],
  },
  {
    id: 'fernglas', name: 'Fernglas', symbol: 'fernglas', gruppe: 'angriff', preis: 1300,
    text: 'Du triffst weiter. Eigene Fähigkeiten machen dich außerdem kurz schneller, damit du auf Abstand bleibst.',
    werte: { angriff: 18, krit: 0.1, reichweite: 0.9 }, klassen: ['schuetze'], nurFern: true,
    ausloeser: [{ wann: 'zauber', pause: 3, aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.5, staerke: 0.18 }] }],
  },
  {
    id: 'schluesselbund', name: 'Klimpernder Schlüsselbund', symbol: 'schluesselbund', gruppe: 'angriff', preis: 1100,
    text: 'Nach Husch hast du vier Sekunden lang einen Schild und machst ein Fünftel mehr Schaden.',
    werte: { angriff: 12, macht: 20, leben: 120, tempo: 0.04 }, klassen: ['assassine', 'schuetze', 'magier'],
    ausloeser: [{ wann: 'husch', farbe: 0xffd860, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 80, anteil: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.2 }] }],
  },
  {
    id: 'sprungfeder', name: 'Sprungfeder', symbol: 'sprungfeder', gruppe: 'angriff', preis: 1200,
    text: 'Benutzen: Ein kurzer Satz in Richtung Mauszeiger.',
    werte: { angriff: 12, macht: 20, leben: 100, tempo: 0.03 }, klassen: ['assassine', 'schuetze', 'magier'],
    aktiv: {
      text: 'Ein kurzer Satz in Richtung Mauszeiger.', bewegung: 'rolle', abklingzeit: 20, reichweite: 3.6, ausholen: 0,
      bausteine: [{ art: 'sprung', weite: 3.6, tempo: 15 }],
      computer: { zweck: 'sprung', weite: 3.6 },
    },
  },
];
