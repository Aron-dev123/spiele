import type { ItemDaten } from '../ausruestung';

export const SCHUTZ: ItemDaten[] = [
  {
    id: 'isomatte', name: 'Isomatte', symbol: 'isomatte', gruppe: 'schutz', preis: 500, text: '',
    werte: { leben: 290 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
  },
  {
    id: 'warnweste', name: 'Warnweste', symbol: 'warnweste', gruppe: 'schutz', preis: 2500,
    text: 'Wer dich mit einem Angriff oder einer Fähigkeit trifft, bekommt einen Teil zurück.',
    werte: { ruestung: 52, leben: 460 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'getroffen', pause: 0.4, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 9, leben: 0.006 }] }],
  },
  {
    id: 'regenmantel', name: 'Regenmantel', symbol: 'regenmantel', gruppe: 'schutz', preis: 2500,
    text: 'Alle zwölf Sekunden bildet sich ein Schild, an dem alles abperlt.',
    werte: { widerstand: 52, leben: 460 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    ausloeser: [{ wann: 'uhr', pause: 12, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 6, staerke: 60, anteil: 0.06 }] }],
  },
  {
    id: 'bollerwagen', name: 'Bollerwagen', symbol: 'bollerwagen', gruppe: 'schutz', preis: 2500,
    text: 'Fällst du unter ein Drittel deines Lebens, schützt dich einmal je Kampf ein dicker Schild.',
    werte: { leben: 880 }, klassen: ['tank', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'notfall', unter: 0.34, pause: 200, farbe: 0xd8e4f4, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 5, staerke: 80, anteil: 0.16 }] }],
  },
  {
    id: 'kettenhemd', name: 'Kettenhemd vom Flohmarkt', symbol: 'kettenhemd', gruppe: 'schutz', preis: 2500, text: '',
    werte: { ruestung: 73, zaehigkeit: 0.33, leben: 260 }, klassen: ['tank', 'kaempfer'],
  },
  {
    id: 'suppentopf', name: 'Suppentopf', symbol: 'suppentopf', gruppe: 'schutz', preis: 2500,
    text: 'Ein Teller geht immer: Alle zwei Sekunden bekommst du etwas Leben zurück.',
    werte: { leben: 700, widerstand: 20 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'uhr', pause: 2, aufMich: [{ art: 'heilung', menge: 6, anteil: 0.009 }] }],
  },
  {
    id: 'campingstuhl', name: 'Campingstuhl', symbol: 'campingstuhl', gruppe: 'schutz', preis: 2500,
    text: 'Nach jedem achten Treffer, den du einsteckst, klappt er auf: Gegner um dich herum nehmen Schaden und werden langsamer.',
    werte: { ruestung: 35, widerstand: 35, leben: 390 }, klassen: ['tank'],
    ausloeser: [{
      wann: 'getroffen', jede: 8, farbe: 0x7fd0a0,
      umMich: { radius: 3.2, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, leben: 0.03 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 }] },
    }],
  },
  {
    id: 'mastgans', name: 'Mastgans', symbol: 'mastgans', gruppe: 'schutz', preis: 2500,
    text: 'Alle acht Sekunden trifft dein Angriff mit vollem Gewicht. Jedes Mal legst du bis zum Ende des Matchs 14 Leben zu.',
    werte: { leben: 740 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'angriff', pause: 8, farbe: 0xffd9a0, aufZiel: [{ art: 'schaden', typ: 'koerper', grund: 30, leben: 0.035 }] }],
    stapel: { wann: 'angriff', pause: 8, je: { leben: 14 }, hoechstens: 40, bleibt: true },
  },
  {
    id: 'gusspfanne', name: 'Glühende Gusspfanne', symbol: 'gusspfanne', gruppe: 'schutz', preis: 2500,
    text: 'Um dich herum wird es ungemütlich heiß: Jede Sekunde nehmen nahe Gegner Schaden.',
    werte: { ruestung: 35, leben: 510 }, klassen: ['tank'],
    ausloeser: [{ wann: 'uhr', pause: 1, umMich: { radius: 2.8, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 7, leben: 0.007 }] } }],
  },
  {
    id: 'schneeanzug', name: 'Schneeanzug', symbol: 'schneeanzug', gruppe: 'schutz', preis: 2500,
    text: 'Wer dich trifft, bekommt kalte Finger und läuft eine Sekunde lang ein Viertel langsamer.',
    werte: { ruestung: 66, leben: 340 }, klassen: ['tank'],
    ausloeser: [{ wann: 'getroffen', pause: 1, aufZiel: [{ art: 'zustand', zustand: 'verlangsamt', dauer: 1, staerke: 0.25 }] }],
  },
  {
    id: 'blitzableiter', name: 'Blitzableiter', symbol: 'blitzableiter', gruppe: 'schutz', preis: 2500,
    text: 'Alle 20 Sekunden prallt die nächste gegnerische Fähigkeit an dir ab.',
    werte: { widerstand: 51, leben: 520 }, klassen: ['tank', 'assassine'],
    ausloeser: [{ wann: 'uhr', pause: 20, aufMich: [{ art: 'zustand', zustand: 'abgeschirmt', dauer: 19 }] }],
  },
  {
    id: 'waermflasche', name: 'Wärmflasche', symbol: 'waermflasche', gruppe: 'schutz', preis: 2500,
    text: 'Jede Heilung tut dir doppelt gut, egal von wem sie kommt: Sie bringt ein Viertel mehr.',
    werte: { widerstand: 50, leben: 920, heilplus: 0.25 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
  },
  {
    id: 'schienbeinschoner', name: 'Schienbeinschoner', symbol: 'schienbeinschoner', gruppe: 'schutz', preis: 2500,
    text: 'Zu Beginn jedes Kampfes schützt dich zehn Sekunden lang ein Schild.',
    werte: { ruestung: 31, widerstand: 31, zaehigkeit: 0.35, tempo: 0.07 }, klassen: ['tank', 'kaempfer', 'assassine'],
    ausloeser: [{ wann: 'kampfbeginn', aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 10, staerke: 70, anteil: 0.08 }] }],
  },
  {
    id: 'kaktus', name: 'Kaktus im Topf', symbol: 'kaktus', gruppe: 'schutz', preis: 2500,
    text: 'Wer dich trifft, sticht sich und hat vier Sekunden lang Klaffende Wunden: Bei ihm heilt alles 40 Prozent weniger.',
    werte: { ruestung: 58, leben: 420 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'getroffen', pause: 0.5, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 14 }, { art: 'zustand', zustand: 'wund', dauer: 4, staerke: 0.4 }] }],
  },
  {
    id: 'bauhelm', name: 'Bauhelm', symbol: 'bauhelm', gruppe: 'schutz', preis: 2500,
    text: 'Jeder Treffer härtet dich ab: bis zu zehnmal 3 Rüstung und 3 Magieresistenz, solange der Kampf andauert.',
    werte: { leben: 600, ruestung: 18, widerstand: 18 }, klassen: ['tank'],
    stapel: { wann: 'getroffen', je: { ruestung: 3, widerstand: 3 }, hoechstens: 10, dauer: 6 },
  },
  {
    id: 'schubkarre', name: 'Schubkarre', symbol: 'schubkarre', gruppe: 'schutz', preis: 2500,
    text: 'Masse schiebt: Ein Teil deines Lebens kommt als Angriffsschaden dazu.',
    werte: { leben: 740, lebenZuAngriff: 0.012 }, klassen: ['tank', 'kaempfer'],
  },
  {
    id: 'gartenschlauch', name: 'Gartenschlauch', symbol: 'gartenschlauch', gruppe: 'schutz', preis: 2500,
    text: 'Benutzen: Du spritzt alle um dich herum nass. Zwei Sekunden lang kommen sie kaum voran.',
    werte: { ruestung: 50, leben: 500 }, klassen: ['tank', 'unterstuetzer'],
    aktiv: {
      text: 'Alle Gegner um dich herum laufen zwei Sekunden lang halb so schnell.', bewegung: 'wirbel', abklingzeit: 22, reichweite: 0, ausholen: 0,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'nass', form: { art: 'kreis', radius: 4 }, verzoegerung: 0,
        treffer: [{ art: 'schaden', typ: 'magie', grund: 30, leben: 0.015 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 2, staerke: 0.5 }],
      }],
      computer: { zweck: 'umsich', weite: 3.4 },
    },
  },
  {
    id: 'abschleppseil', name: 'Abschleppseil', symbol: 'abschleppseil', gruppe: 'schutz', preis: 2500,
    text: 'Benutzen: Du wirfst das Seil und ziehst den ersten Gegner zu dir.',
    werte: { leben: 700, ruestung: 20 }, klassen: ['tank', 'kaempfer'], nurNah: true,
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
    id: 'stinkesocken', name: 'Stinkesocken', symbol: 'stinkesocken', gruppe: 'schutz', preis: 2500,
    text: 'In deiner Nähe vergeht allen der Appetit: Gegner um dich herum haben Klaffende Wunden und heilen sich 40 Prozent weniger.',
    werte: { leben: 680, eile: 0.19, widerstand: 19 }, klassen: ['tank', 'unterstuetzer'],
    ausloeser: [{ wann: 'uhr', pause: 1, umMich: { radius: 4.5, wirkungen: [{ art: 'zustand', zustand: 'wund', dauer: 1.2, staerke: 0.4 }] } }],
  },
];
