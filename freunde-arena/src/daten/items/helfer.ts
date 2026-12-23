import type { ItemDaten } from '../ausruestung';

export const HELFER: ItemDaten[] = [
  {
    id: 'turnschuhe', name: 'Ausgelatschte Turnschuhe', symbol: 'turnschuhe', gruppe: 'helfer', preis: 650, text: '',
    werte: { tempo: 0.09, eile: 0.06 },
  },
  {
    id: 'stoppuhr', name: 'Stoppuhr', symbol: 'stoppuhr', gruppe: 'helfer', preis: 1200, text: '',
    werte: { eile: 0.22, ultimateEile: 0.2, leben: 140 },
  },
  {
    id: 'megafon', name: 'Megafon', symbol: 'megafon', gruppe: 'helfer', preis: 1200,
    text: 'Benutzen: Du feuerst dich und deinen Partner an. Ihr lauft und schlagt vier Sekunden lang schneller.',
    werte: { leben: 180, eile: 0.12, tempo: 0.04 }, klassen: ['tank', 'unterstuetzer', 'kaempfer', 'schuetze'],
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
    id: 'kuehlbox', name: 'Kühlbox', symbol: 'kuehlbox', gruppe: 'helfer', preis: 1250,
    text: 'Was dich heilt, heilt zur Hälfte auch deinen Partner, wenn er in der Nähe ist.',
    werte: { leben: 220, sog: 0.1, lebensraub: 0.06 }, klassen: ['kaempfer', 'unterstuetzer', 'magier'],
    eigen: { mitheilen: 0.5 },
  },
  {
    id: 'verbandskasten', name: 'Verbandskasten', symbol: 'verbandskasten', gruppe: 'helfer', preis: 1300,
    text: 'Benutzen: Du verarztest dich und deinen Partner.',
    werte: { leben: 200, eile: 0.1 }, klassen: ['tank', 'unterstuetzer', 'magier', 'schuetze'],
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
    id: 'abschleppseil', name: 'Abschleppseil', symbol: 'abschleppseil', gruppe: 'helfer', preis: 1250,
    text: 'Benutzen: Du wirfst das Seil und ziehst den ersten Gegner zu dir.',
    werte: { leben: 280, ruestung: 12 }, klassen: ['tank', 'kaempfer', 'assassine'], nurNah: true,
    aktiv: {
      text: 'Zieht den ersten Gegner in der Flugbahn zu dir.', bewegung: 'wurf', abklingzeit: 22, reichweite: 8, ausholen: 0.25,
      bausteine: [{
        art: 'geschoss', bild: 'seil', tempo: 19, radius: 0.4, reichweite: 8,
        treffer: [{ art: 'schaden', typ: 'magie', grund: 45, leben: 0.02 }, { art: 'stoss', richtung: 'her', weite: 8, dauer: 0.38 }],
      }],
      computer: { zweck: 'heran', weite: 7.2 },
    },
  },
  {
    id: 'klebeband', name: 'Klebeband', symbol: 'klebeband', gruppe: 'helfer', preis: 1250,
    text: 'Benutzen: Die Rolle klebt den ersten Gegner, den sie trifft, eine gute Sekunde lang am Boden fest.',
    werte: { eile: 0.15, macht: 18, angriff: 10 }, klassen: ['magier', 'schuetze', 'unterstuetzer'],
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
    id: 'badelatschen', name: 'Badelatschen', symbol: 'badelatschen', gruppe: 'helfer', preis: 700, text: '',
    werte: { tempo: 0.08, angriffstempo: 0.14 }, klassen: ['schuetze', 'kaempfer', 'assassine'],
  },
  {
    id: 'gummistiefel', name: 'Gummistiefel', symbol: 'gummistiefel', gruppe: 'helfer', preis: 700, text: '',
    werte: { tempo: 0.08, ruestung: 16 },
  },
  {
    id: 'wanderstiefel', name: 'Wanderstiefel', symbol: 'wanderstiefel', gruppe: 'helfer', preis: 700, text: '',
    werte: { tempo: 0.08, widerstand: 12, zaehigkeit: 0.16 },
  },
  {
    id: 'regenschirm', name: 'Regenschirm', symbol: 'regenschirm', gruppe: 'helfer', preis: 1250,
    text: 'Benutzen: Du spannst einen Schild über dich und deinen Partner.',
    werte: { leben: 200, ruestung: 14, widerstand: 14 }, klassen: ['tank', 'unterstuetzer'],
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
    id: 'trillerpfeife', name: 'Trillerpfeife', symbol: 'trillerpfeife', gruppe: 'helfer', preis: 1250,
    text: 'Triffst du mit einer Fähigkeit, weiß dein Partner Bescheid: Er macht vier Sekunden lang mehr Schaden und läuft schneller.',
    werte: { macht: 24, leben: 180, eile: 0.12 }, klassen: ['tank', 'unterstuetzer', 'magier'],
    ausloeser: [{ wann: 'faehigkeit', pause: 6, farbe: 0xffe07a, aufPartner: [{ art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.13 }, { art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.12 }] }],
  },
  {
    id: 'bratwurst', name: 'Bratwurst in der Semmel', symbol: 'bratwurst', gruppe: 'helfer', preis: 1200,
    text: 'Triffst du mit einer Fähigkeit, beißt ihr beide einmal ab: Du und dein Partner werdet etwas geheilt.',
    werte: { leben: 220, macht: 20, eile: 0.1 }, klassen: ['tank', 'unterstuetzer', 'magier', 'kaempfer'],
    ausloeser: [{ wann: 'faehigkeit', pause: 3, aufMich: [{ art: 'heilung', menge: 14, anteil: 0.012 }], aufPartner: [{ art: 'heilung', menge: 18, anteil: 0.018 }] }],
  },
  {
    id: 'tandem', name: 'Tandem', symbol: 'tandem', gruppe: 'helfer', preis: 1200,
    text: 'Solange dein Partner in der Nähe ist, lauft ihr beide schneller und macht mehr Schaden.',
    werte: { leben: 200, eile: 0.08 },
    ausloeser: [{
      wann: 'uhr', pause: 1, mitPartner: true,
      aufMich: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 1.2, staerke: 0.07 }],
      aufPartner: [{ art: 'zustand', zustand: 'schneller', dauer: 1.2, staerke: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 1.2, staerke: 0.07 }],
    }],
  },
  {
    id: 'fernbedienung', name: 'Fernbedienung', symbol: 'fernbedienung', gruppe: 'helfer', preis: 1150,
    text: 'Dein Zauber auf F ist viel schneller wieder bereit.',
    werte: { eile: 0.18, leben: 150 }, eigen: { zauberEile: 0.6 },
  },
  {
    id: 'schluesselbund', name: 'Klimpernder Schlüsselbund', symbol: 'schluesselbund', gruppe: 'helfer', preis: 1100,
    text: 'Nach Husch hast du vier Sekunden lang einen Schild und machst ein Fünftel mehr Schaden.',
    werte: { angriff: 12, macht: 20, leben: 120, tempo: 0.04 },
    ausloeser: [{ wann: 'husch', farbe: 0xffd860, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 4, staerke: 80, anteil: 0.08 }, { art: 'zustand', zustand: 'stark', dauer: 4, staerke: 0.2 }] }],
  },
  {
    id: 'stinkesocken', name: 'Stinkesocken', symbol: 'stinkesocken', gruppe: 'helfer', preis: 1100,
    text: 'In deiner Nähe vergeht allen der Appetit: Gegner um dich herum heilen sich nur noch gut halb so viel.',
    werte: { leben: 240, eile: 0.1, widerstand: 10 }, klassen: ['tank', 'unterstuetzer', 'kaempfer'],
    ausloeser: [{ wann: 'uhr', pause: 1, umMich: { radius: 4.5, wirkungen: [{ art: 'zustand', zustand: 'wund', dauer: 1.2, staerke: 0.4 }] } }],
  },
  {
    id: 'sprungfeder', name: 'Sprungfeder', symbol: 'sprungfeder', gruppe: 'helfer', preis: 1200,
    text: 'Benutzen: Ein kurzer Satz in Richtung Mauszeiger.',
    werte: { angriff: 12, macht: 20, leben: 100, tempo: 0.03 }, klassen: ['assassine', 'schuetze', 'magier', 'kaempfer'],
    aktiv: {
      text: 'Ein kurzer Satz in Richtung Mauszeiger.', bewegung: 'rolle', abklingzeit: 20, reichweite: 3.6, ausholen: 0,
      bausteine: [{ art: 'sprung', weite: 3.6, tempo: 15 }],
      computer: { zweck: 'sprung', weite: 3.6 },
    },
  },
];
