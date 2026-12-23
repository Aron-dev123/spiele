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
];
