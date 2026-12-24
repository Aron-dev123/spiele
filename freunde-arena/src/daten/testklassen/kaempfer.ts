import type { KampfDaten } from '../faehigkeiten';

export const kaempfer: KampfDaten = {
  klasse: 'kaempfer',
  werte: {
    leben: 1570, mana: 0, manaProSekunde: 0, angriff: 74, macht: 0, angriffeProSekunde: 0.85, reichweite: 1.8,
    ruestung: 42, widerstand: 36, tempo: 4.3,
  },
  lebenJeStufe: 150,
  angriffsbewegungen: ['hieb', 'wuchthieb'],
  passive: {
    art: 'stapeln', name: 'In Fahrt', symbol: 'fahrt', zustand: 'angriffstempo',
    text: 'Jeder Treffer mit einem Angriff macht dich schneller im Zuschlagen, bis zu fünfmal.',
    jeStapel: 0.09, hoechstens: 5, dauer: 4,
  },
  faehigkeiten: {
    q: {
      symbol: 'hieb', bewegung: 'hieb',
      name: 'Breiter Hieb', text: 'Schlägt in einem weiten Bogen und heilt dich für jeden getroffenen Gegner.',
      abklingzeit: 5.5, kosten: 0, reichweite: 0, ausholen: 0.28,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'hieb', form: { art: 'kegel', radius: 2.9, grad: 140 }, verzoegerung: 0,
        treffer: [{ art: 'schaden', typ: 'koerper', grund: 60, angriff: 0.8 }],
        jeTreffer: [{ art: 'heilung', menge: 40 }],
      }],
      computer: { zweck: 'umsich', weite: 2.6 },
    },
    w: {
      symbol: 'schaedel',
      name: 'Zähne zusammenbeißen', text: 'Gibt dir einen Schild und für kurze Zeit mehr Tempo.',
      abklingzeit: 13, kosten: 0, reichweite: 0, ausholen: 0,
      bausteine: [{
        art: 'selbst', wirkungen: [
          { art: 'zustand', zustand: 'schild', dauer: 2.5, staerke: 190 },
          { art: 'zustand', zustand: 'schneller', dauer: 2, staerke: 0.25 },
        ],
      }],
      computer: { zweck: 'schutz', weite: 5 },
    },
    e: {
      symbol: 'ansturm', bewegung: 'rolle',
      name: 'Ansturm', text: 'Stürmt nach vorn bis zum ersten Gegner, verletzt und verlangsamt ihn.',
      abklingzeit: 10, kosten: 0, reichweite: 5.5, ausholen: 0,
      bausteine: [{
        art: 'sprung', weite: 5.5, tempo: 15,
        treffer: [
          { art: 'schaden', typ: 'koerper', grund: 60, angriff: 0.5 },
          { art: 'zustand', zustand: 'verlangsamt', dauer: 1.2, staerke: 0.4 },
        ],
      }],
      computer: { zweck: 'heran', weite: 5.5 },
    },
    r: {
      symbol: 'wirbel', bewegung: 'wirbel',
      name: 'Drehwurm', text: 'Dreht sich mit der Waffe im Kreis und lässt sich dabei weder betäuben noch festhalten.',
      abklingzeit: 45, kosten: 0, reichweite: 0, ausholen: 0,
      bausteine: [
        {
          art: 'selbst', wirkungen: [
            { art: 'zustand', zustand: 'unaufhaltsam', dauer: 2.5 },
            { art: 'zustand', zustand: 'schneller', dauer: 2.5, staerke: 0.15 },
          ],
        },
        {
          art: 'flaeche', ort: 'mitgehend', bild: 'wirbel', form: { art: 'kreis', radius: 2.6 }, verzoegerung: 0.15, wellen: 7, abstand: 0.35,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 40, angriff: 0.35 }],
        },
      ],
      computer: { zweck: 'umsich', weite: 2.3 },
    },
  },
};
