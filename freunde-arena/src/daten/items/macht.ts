import type { ItemDaten } from '../ausruestung';

export const MACHT: ItemDaten[] = [
  {
    id: 'taschenlampe', name: 'Taschenlampe', symbol: 'taschenlampe', gruppe: 'macht', preis: 600, text: '',
    werte: { macht: 24 }, klassen: ['magier', 'unterstuetzer'],
  },
  {
    id: 'thermoskanne', name: 'Thermoskanne', symbol: 'thermoskanne', gruppe: 'macht', preis: 650, text: '',
    werte: { macht: 14, mana: 120, manaProSekunde: 5 }, klassen: ['magier', 'unterstuetzer'], nurMana: true,
  },
  {
    id: 'lavalampe', name: 'Lavalampe', symbol: 'lavalampe', gruppe: 'macht', preis: 1300,
    text: 'Deine Fähigkeiten hinterlassen heiße Tropfen. Sie brennen umso stärker, je mehr Leben der Gegner hat.',
    werte: { macht: 48, leben: 150 }, klassen: ['magier'],
    ausloeser: [{ wann: 'faehigkeit', pause: 1.2, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 14, zielleben: 0.024 }] }],
  },
  {
    id: 'nebelmaschine', name: 'Nebelmaschine', symbol: 'nebelmaschine', gruppe: 'macht', preis: 1250,
    text: 'Deine Fähigkeiten machen getroffene Gegner eine Sekunde lang langsamer.',
    werte: { macht: 42, leben: 220 }, klassen: ['magier', 'unterstuetzer'],
    ausloeser: [{ wann: 'faehigkeit', aufZiel: [{ art: 'zustand', zustand: 'verlangsamt', dauer: 1, staerke: 0.25 }] }],
  },
  {
    id: 'verstaerker', name: 'Verstärker', symbol: 'verstaerker', gruppe: 'macht', preis: 1350,
    text: 'Alle acht Sekunden dröhnt eine Fähigkeit so laut, dass sie auch alle neben dem Ziel erwischt.',
    werte: { macht: 52, leben: 100 }, klassen: ['magier'],
    ausloeser: [{
      wann: 'faehigkeit', pause: 8, farbe: 0xb68cff, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 45, macht: 0.3 }],
      umZiel: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 45, macht: 0.3 }] },
    }],
  },
  {
    id: 'laserpointer', name: 'Laserpointer', symbol: 'laserpointer', gruppe: 'macht', preis: 1250, text: '',
    werte: { macht: 42, durchschlag: 0.3, leben: 80 }, klassen: ['magier'],
  },
  {
    id: 'mikrofon', name: 'Karaoke-Mikro', symbol: 'mikrofon', gruppe: 'macht', preis: 1250, text: '',
    werte: { macht: 42, eile: 0.22, leben: 100 }, klassen: ['magier', 'unterstuetzer'],
  },
  {
    id: 'klohaeuschen', name: 'Klohäuschen', symbol: 'klohaeuschen', gruppe: 'macht', preis: 1400,
    text: 'Benutzen: Du sperrst dich zwei Sekunden lang ein. Niemand kann dir etwas tun, du aber auch nichts.',
    werte: { macht: 40, ruestung: 26, leben: 80 }, klassen: ['magier'],
    aktiv: {
      text: 'Zwei Sekunden unverwundbar, aber handlungsunfähig.', abklingzeit: 70, reichweite: 0, ausholen: 0,
      bausteine: [{ art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'unverwundbar', dauer: 2 }, { art: 'zustand', zustand: 'betaeubt', dauer: 2 }] }],
      computer: { zweck: 'notfall', weite: 6 },
    },
  },
  {
    id: 'lupe', name: 'Riesenlupe', symbol: 'lupe', gruppe: 'macht', preis: 1650,
    text: 'Macht alles größer, was du schon hast.',
    werte: { macht: 52, machtAnteil: 0.2 }, klassen: ['magier'],
  },
  {
    id: 'wunderkerze', name: 'Wunderkerze', symbol: 'wunderkerze', gruppe: 'macht', preis: 1300,
    text: 'Deine Fähigkeiten setzen Gegner drei Sekunden lang in Brand.',
    werte: { macht: 40, leben: 160 }, klassen: ['magier'],
    ausloeser: [{ wann: 'faehigkeit', aufZiel: [{ art: 'brand', dauer: 3, grund: 8, macht: 0.04, zielleben: 0.007 }] }],
  },
  {
    id: 'saure-gurken', name: 'Saure Gurken', symbol: 'saure-gurken', gruppe: 'macht', preis: 1150,
    text: 'Deine Fähigkeiten verderben den Appetit: Vier Sekunden lang heilt alles beim Gegner nur noch gut halb so viel.',
    werte: { macht: 36, leben: 200 }, klassen: ['magier', 'unterstuetzer'],
    ausloeser: [{ wann: 'faehigkeit', aufZiel: [{ art: 'zustand', zustand: 'wund', dauer: 4, staerke: 0.4 }] }],
  },
  {
    id: 'taschenrechner', name: 'Taschenrechner', symbol: 'taschenrechner', gruppe: 'macht', preis: 1300,
    text: 'Dein erster Angriff nach jeder Fähigkeit rechnet ab und macht viel magischen Schaden.',
    werte: { macht: 42, tempo: 0.05, eile: 0.05 }, klassen: ['magier'],
    ausloeser: [{ wann: 'angriff', nachZauber: true, pause: 1.5, farbe: 0x8ad0ff, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 30, macht: 0.45 }] }],
  },
  {
    id: 'powerbank', name: 'Powerbank', symbol: 'powerbank', gruppe: 'macht', preis: 1300,
    text: 'Jede Fähigkeit, die trifft, lädt dich weiter auf: bis zu achtmal 6 Zaubermacht, solange du dranbleibst.',
    werte: { macht: 34, leben: 200 }, klassen: ['magier'],
    stapel: { wann: 'faehigkeit', je: { macht: 6 }, hoechstens: 8, dauer: 6 },
  },
  {
    id: 'poesiealbum', name: 'Poesiealbum', symbol: 'poesiealbum', gruppe: 'macht', preis: 1100,
    text: 'Jeder gefallene Gegner, an dem du beteiligt warst, bringt dir bis zum Ende des Matchs 6 Zaubermacht, höchstens zwölfmal.',
    werte: { macht: 26, leben: 120 }, klassen: ['magier'],
    stapel: { wann: 'beteiligt', je: { macht: 6 }, hoechstens: 12, bleibt: true },
  },
  {
    id: 'bibliotheksausweis', name: 'Bibliotheksausweis', symbol: 'bibliotheksausweis', gruppe: 'macht', preis: 1250,
    text: 'Wissen ist Macht: Je größer dein Vorrat an Mana, desto stärker zauberst du.',
    werte: { macht: 26, mana: 320, manaProSekunde: 4, manaZuMacht: 0.05 }, klassen: ['magier'], nurMana: true,
  },
  {
    id: 'brennglas', name: 'Brennglas', symbol: 'brennglas', gruppe: 'macht', preis: 1300,
    text: 'Gegner unter zwei Fünfteln ihres Lebens nehmen von dir 18 Prozent mehr Schaden.',
    werte: { macht: 46, eile: 0.06 }, klassen: ['magier'], eigen: { henker: { unter: 0.4, mehr: 0.18 } },
  },
  {
    id: 'kopfhoerer', name: 'Dicke Kopfhörer', symbol: 'kopfhoerer', gruppe: 'macht', preis: 1350,
    text: 'Alle 22 Sekunden hörst du einfach nicht hin: Die nächste gegnerische Fähigkeit prallt an dir ab.',
    werte: { macht: 42, widerstand: 22, leben: 80 }, klassen: ['magier'],
    ausloeser: [{ wann: 'uhr', pause: 22, aufMich: [{ art: 'zustand', zustand: 'abgeschirmt', dauer: 21 }] }],
  },
  {
    id: 'raeucherstaebchen', name: 'Räucherstäbchen', symbol: 'raeucherstaebchen', gruppe: 'macht', preis: 1350,
    text: 'Je länger du kämpfst, desto wacher wirst du: Jede Fähigkeit, die trifft, heilt mehr als die davor.',
    werte: { macht: 38, leben: 220, sog: 0.05 }, klassen: ['magier'],
    stapel: { wann: 'faehigkeit', je: { sog: 0.02 }, hoechstens: 5, dauer: 7 },
  },
  {
    id: 'luftpumpe', name: 'Luftpumpe', symbol: 'luftpumpe', gruppe: 'macht', preis: 1250,
    text: 'Benutzen: Ein kräftiger Stoß bläst alle Gegner vor dir weg.',
    werte: { macht: 36, leben: 160, eile: 0.05 }, klassen: ['magier', 'unterstuetzer'],
    aktiv: {
      text: 'Bläst alle Gegner vor dir weg.', bewegung: 'zauber', abklingzeit: 24, reichweite: 4.5, ausholen: 0.15,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'luftstoss', form: { art: 'kegel', radius: 4.6, grad: 70 }, verzoegerung: 0,
        treffer: [{ art: 'schaden', typ: 'magie', grund: 50, macht: 0.25 }, { art: 'stoss', richtung: 'weg', weite: 3.6, dauer: 0.35, hoch: 0.5 }],
      }],
      computer: { zweck: 'weg', weite: 3.6 },
    },
  },
  {
    id: 'zauberwuerfel', name: 'Zauberwürfel', symbol: 'zauberwuerfel', gruppe: 'macht', preis: 1300,
    text: 'Nach deiner Ultimate machst du sechs Sekunden lang 15 Prozent mehr Schaden.',
    werte: { macht: 42, ultimateEile: 0.28, leben: 80 }, klassen: ['magier'],
    ausloeser: [{ wann: 'ultimate', farbe: 0xffc94a, aufMich: [{ art: 'zustand', zustand: 'stark', dauer: 6, staerke: 0.15 }] }],
  },
  {
    id: 'stoppuhr', name: 'Stoppuhr', symbol: 'stoppuhr', gruppe: 'macht', preis: 1200, text: '',
    werte: { eile: 0.22, ultimateEile: 0.2, leben: 140 }, klassen: ['magier', 'unterstuetzer', 'assassine'],
  },
];
