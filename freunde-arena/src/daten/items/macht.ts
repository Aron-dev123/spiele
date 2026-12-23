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
];
