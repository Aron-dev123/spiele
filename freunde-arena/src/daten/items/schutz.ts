import type { ItemDaten } from '../ausruestung';

export const SCHUTZ: ItemDaten[] = [
  {
    id: 'isomatte', name: 'Isomatte', symbol: 'isomatte', gruppe: 'schutz', preis: 600, text: '',
    werte: { leben: 210 },
  },
  {
    id: 'warnweste', name: 'Warnweste', symbol: 'warnweste', gruppe: 'schutz', preis: 1200,
    text: 'Wer dich mit einem Angriff oder einer Fähigkeit trifft, bekommt einen Teil zurück.',
    werte: { ruestung: 30, leben: 200 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'getroffen', pause: 0.4, aufZiel: [{ art: 'schaden', typ: 'magie', grund: 12, leben: 0.008 }] }],
  },
  {
    id: 'regenmantel', name: 'Regenmantel', symbol: 'regenmantel', gruppe: 'schutz', preis: 1200,
    text: 'Alle zwölf Sekunden bildet sich ein Schild, an dem alles abperlt.',
    werte: { widerstand: 30, leben: 180 }, klassen: ['tank', 'kaempfer', 'unterstuetzer'],
    ausloeser: [{ wann: 'uhr', pause: 12, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 6, staerke: 60, anteil: 0.06 }] }],
  },
  {
    id: 'bollerwagen', name: 'Bollerwagen', symbol: 'bollerwagen', gruppe: 'schutz', preis: 1400,
    text: 'Fällst du unter ein Drittel deines Lebens, schützt dich einmal je Kampf ein dicker Schild.',
    werte: { leben: 400 }, klassen: ['tank', 'kaempfer', 'assassine', 'magier', 'schuetze', 'unterstuetzer'],
    ausloeser: [{ wann: 'notfall', unter: 0.34, pause: 200, farbe: 0xd8e4f4, aufMich: [{ art: 'zustand', zustand: 'schild', dauer: 5, staerke: 80, anteil: 0.16 }] }],
  },
  {
    id: 'kettenhemd', name: 'Kettenhemd vom Flohmarkt', symbol: 'kettenhemd', gruppe: 'schutz', preis: 1250, text: '',
    werte: { ruestung: 44, zaehigkeit: 0.2, leben: 100 }, klassen: ['tank', 'kaempfer'],
  },
  {
    id: 'suppentopf', name: 'Suppentopf', symbol: 'suppentopf', gruppe: 'schutz', preis: 1250,
    text: 'Ein Teller geht immer: Alle zwei Sekunden bekommst du etwas Leben zurück.',
    werte: { leben: 280, widerstand: 12 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{ wann: 'uhr', pause: 2, aufMich: [{ art: 'heilung', menge: 6, anteil: 0.009 }] }],
  },
  {
    id: 'campingstuhl', name: 'Campingstuhl', symbol: 'campingstuhl', gruppe: 'schutz', preis: 1300,
    text: 'Nach jedem achten Treffer, den du einsteckst, klappt er auf: Gegner um dich herum nehmen Schaden und werden langsamer.',
    werte: { ruestung: 22, widerstand: 22, leben: 160 }, klassen: ['tank', 'kaempfer'],
    ausloeser: [{
      wann: 'getroffen', jede: 8, farbe: 0x7fd0a0,
      umMich: { radius: 3.2, wirkungen: [{ art: 'schaden', typ: 'magie', grund: 40, leben: 0.03 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 }] },
    }],
  },
];
