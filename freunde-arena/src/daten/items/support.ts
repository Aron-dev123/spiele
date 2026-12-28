import type { ItemDaten } from '../ausruestung';

/** Alles, wovon vor allem der Partner etwas hat. */
export const SUPPORT: ItemDaten[] = [
  {
    id: 'megafon', name: 'Megafon', symbol: 'megafon', gruppe: 'support', preis: 2500,
    text: 'Benutzen: Du feuerst dich und deinen Partner an. Ihr lauft und schlagt vier Sekunden lang schneller.',
    werte: { leben: 460, eile: 0.21, tempo: 0.07 }, klassen: ['unterstuetzer', 'tank'],
    aktiv: {
      text: 'Du und dein Partner lauft und schlagt vier Sekunden lang schneller.', abklingzeit: 24, reichweite: 0, ausholen: 0,
      bausteine: [
        { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.28 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 4, staerke: 0.25 }] },
        { art: 'partner', radius: 9, wirkungen: [{ art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.28 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 4, staerke: 0.25 }] },
      ],
      computer: { zweck: 'umsich', weite: 7 },
    },
  },
  {
    id: 'kuehlbox', name: 'Kühlbox', symbol: 'kuehlbox', gruppe: 'support', preis: 2500,
    text: 'Was dich heilt, heilt zur Hälfte auch deinen Partner, wenn er in der Nähe ist.',
    werte: { leben: 560, sog: 0.12, lebensraub: 0.1 }, klassen: ['unterstuetzer', 'kaempfer'],
    eigen: { mitheilen: 0.5 },
  },
  {
    id: 'verbandskasten', name: 'Verbandskasten', symbol: 'verbandskasten', gruppe: 'support', preis: 2500,
    text: 'Benutzen: Du verarztest dich und deinen Partner.',
    werte: { leben: 480, eile: 0.16 }, klassen: ['unterstuetzer', 'tank'],
    aktiv: {
      text: 'Heilt dich und deinen Partner in der Nähe.', bewegung: 'heben', abklingzeit: 30, reichweite: 0, ausholen: 0,
      bausteine: [
        { art: 'selbst', wirkungen: [{ art: 'heilung', menge: 90, anteil: 0.08 }] },
        { art: 'partner', radius: 8, wirkungen: [{ art: 'heilung', menge: 90, anteil: 0.08 }] },
      ],
      computer: { zweck: 'hilfe', weite: 8 },
    },
  },
  {
    id: 'klebeband', name: 'Klebeband', symbol: 'klebeband', gruppe: 'support', preis: 2500,
    text: 'Benutzen: Die Rolle klebt den ersten Gegner, den sie trifft, eine gute Sekunde lang am Boden fest.',
    werte: { eile: 0.25, macht: 47, angriff: 32 }, klassen: ['unterstuetzer', 'magier', 'schuetze'],
    aktiv: {
      text: 'Hält den ersten Gegner in der Flugbahn fest.', bewegung: 'wurf', abklingzeit: 24, reichweite: 9, ausholen: 0.2,
      bausteine: [{
        art: 'geschoss', bild: 'klebeband', tempo: 15, radius: 0.4, reichweite: 9,
        treffer: [{ art: 'schaden', typ: 'magie', grund: 40, macht: 0.2 }, { art: 'zustand', zustand: 'verwurzelt', dauer: 1.1 }],
      }],
      computer: { zweck: 'treffen', weite: 8 },
    },
  },
  {
    id: 'regenschirm', name: 'Regenschirm', symbol: 'regenschirm', gruppe: 'support', preis: 2500,
    text: 'Benutzen: Du spannst einen Schild über dich und deinen Partner.',
    werte: { leben: 500, ruestung: 23, widerstand: 23 }, klassen: ['unterstuetzer', 'tank'],
    aktiv: {
      text: 'Gibt dir und deinem Partner vier Sekunden lang einen Schild.', bewegung: 'heben', abklingzeit: 26, reichweite: 0, ausholen: 0,
      bausteine: [
        { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 110, anteil: 0.07 }] },
        { art: 'partner', radius: 8, wirkungen: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 110, anteil: 0.07 }] },
      ],
      computer: { zweck: 'umsich', weite: 6 },
    },
  },
  {
    id: 'trillerpfeife', name: 'Trillerpfeife', symbol: 'trillerpfeife', gruppe: 'support', preis: 2500,
    text: 'Triffst du mit einer Fähigkeit, weiß dein Partner Bescheid: Er macht vier Sekunden lang mehr Schaden und läuft schneller.',
    werte: { macht: 45, leben: 450, eile: 0.2 }, klassen: ['unterstuetzer'],
    ausloeser: [{ wann: 'faehigkeit', pause: 6, farbe: 0xffe07a, aufPartner: [{ art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.13 }, { art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.12 }] }],
  },
  {
    id: 'bratwurst', name: 'Bratwurst in der Semmel', symbol: 'bratwurst', gruppe: 'support', preis: 2500,
    text: 'Triffst du mit einer Fähigkeit, beißt ihr beide einmal ab: Du und dein Partner werdet etwas geheilt.',
    werte: { leben: 570, macht: 39, eile: 0.17 }, klassen: ['unterstuetzer', 'tank'],
    ausloeser: [{ wann: 'faehigkeit', pause: 3, aufMich: [{ art: 'heilung', menge: 14, anteil: 0.012 }], aufPartner: [{ art: 'heilung', menge: 18, anteil: 0.018 }] }],
  },
  {
    id: 'tandem', name: 'Tandem', symbol: 'tandem', gruppe: 'support', preis: 2500,
    text: 'Solange dein Partner in der Nähe ist, lauft ihr beide schneller und macht mehr Schaden.',
    werte: { leben: 520, eile: 0.14 }, klassen: ['unterstuetzer', 'kaempfer'],
    ausloeser: [{
      wann: 'uhr', pause: 1, mitPartner: true,
      aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 1.2, staerke: 0.07 }],
      aufPartner: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 1.2, staerke: 0.07 }],
    }],
  },
  {
    id: 'fernbedienung', name: 'Fernbedienung', symbol: 'fernbedienung', gruppe: 'support', preis: 2500,
    text: 'Fersengeld oder der Zauber, der es ersetzt, ist viel schneller wieder bereit.',
    werte: { eile: 0.33, leben: 400 }, klassen: ['unterstuetzer', 'tank'], eigen: { zauberEile: 0.6 },
  },
  {
    id: 'walkie-talkie', name: 'Walkie-Talkie', symbol: 'walkie-talkie', gruppe: 'support', preis: 2500,
    text: 'Du gibst deine Züge durch: Setzt du eine Fähigkeit ein, bekommt dein Partner in der Nähe einen Schild. Das klappt alle fünf Sekunden.',
    werte: { macht: 41, leben: 400, eile: 0.17 }, klassen: ['unterstuetzer', 'magier'],
    ausloeser: [{ wann: 'zauber', pause: 5, farbe: 0x7fd8ff, aufPartner: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 60, anteil: 0.05 }] }],
  },
  {
    id: 'picknickdecke', name: 'Picknickdecke', symbol: 'picknickdecke', gruppe: 'support', preis: 2500,
    text: 'Solange ihr nah beieinander seid, bekommt ihr alle zwei Sekunden etwas Leben zurück, dein Partner mehr als du.',
    werte: { leben: 680, widerstand: 21 }, klassen: ['unterstuetzer', 'tank'],
    ausloeser: [{ wann: 'uhr', pause: 2, mitPartner: true, aufMich: [{ art: 'heilung', menge: 4, anteil: 0.005 }], aufPartner: [{ art: 'heilung', menge: 8, anteil: 0.01 }] }],
  },
  {
    id: 'freundschaftsband', name: 'Freundschaftsband', symbol: 'freundschaftsband', gruppe: 'support', preis: 2500,
    text: 'Zu Beginn jedes Kampfes bekommt ihr beide zehn Sekunden lang einen Schild.',
    werte: { leben: 520, eile: 0.21, heilkraft: 0.21 }, klassen: ['unterstuetzer'],
    ausloeser: [{
      wann: 'kampfbeginn', aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 10, staerke: 50, anteil: 0.05 }],
      aufPartner: [{ art: 'zustand', zustand: 'schild', dauer: 10, staerke: 80, anteil: 0.08 }],
    }],
  },
  {
    id: 'kofferradio', name: 'Kofferradio', symbol: 'kofferradio', gruppe: 'support', preis: 2500,
    text: 'Mit der richtigen Musik geht alles leichter: Solange ihr nah beieinander seid, schlägt dein Partner ein Fünftel schneller zu und ihr lauft beide etwas schneller.',
    werte: { macht: 45, leben: 450 }, klassen: ['unterstuetzer'],
    ausloeser: [{
      wann: 'uhr', pause: 1, mitPartner: true, aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.05 }],
      aufPartner: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.05 }, { art: 'zustand', zustand: 'angriffstempo', dauer: 1.2, staerke: 0.2 }],
    }],
  },
  {
    id: 'taktiktafel', name: 'Taktiktafel', symbol: 'taktiktafel', gruppe: 'support', preis: 2500,
    text: 'Jede Fähigkeit, die trifft, zeigt eine Lücke in der Abwehr des Gegners, bis ein Viertel davon weg ist. Davon hat auch dein Partner etwas.',
    werte: { macht: 48, leben: 340, eile: 0.13 }, klassen: ['unterstuetzer', 'magier'],
    ausloeser: [{ wann: 'faehigkeit', pause: 0.5, aufZiel: [{ art: 'zerlegen', je: 0.08, hoechstens: 0.25, dauer: 5 }] }],
  },
];
