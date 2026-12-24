import type { KampfDaten } from '../faehigkeiten';

export const schuetze: KampfDaten = {
  klasse: 'schuetze',
  werte: {
    leben: 1440, mana: 360, manaProSekunde: 11, angriff: 78, macht: 0, angriffeProSekunde: 0.95, reichweite: 6.2,
    ruestung: 24, widerstand: 28, tempo: 4.2,
  },
  lebenJeStufe: 150,
  angriffsbild: 'bolzen',
  angriffsbewegungen: ['armbrust'],
  passive: {
    art: 'jederNte', name: 'Aller guten Dinge', symbol: 'drei', text: 'Jeder dritte Angriffstreffer sitzt besonders gut und macht mehr Schaden.',
    n: 3, bonus: [{ art: 'schaden', typ: 'koerper', grund: 20, angriff: 0.6 }],
  },
  faehigkeiten: {
    q: {
      symbol: 'durchschlag', bewegung: 'armbrust',
      name: 'Durchschlag', text: 'Ein schneller Bolzen, der durch alle Gegner in einer Linie geht.',
      abklingzeit: 6, kosten: 45, reichweite: 11, ausholen: 0.35,
      bausteine: [{
        art: 'geschoss', bild: 'bolzen-gross', tempo: 20, radius: 0.35, reichweite: 11, durchschlag: true,
        treffer: [{ art: 'schaden', typ: 'koerper', grund: 70, angriff: 0.8 }],
      }],
      computer: { zweck: 'treffen', weite: 9.5 },
    },
    w: {
      symbol: 'faecher', bewegung: 'armbrust',
      name: 'Splitterfächer', text: 'Fünf Splitter fliegen im Fächer und verlangsamen, wen sie treffen.',
      abklingzeit: 9, kosten: 55, reichweite: 6.5, ausholen: 0.25,
      bausteine: [{
        art: 'geschoss', bild: 'splitter', tempo: 15, radius: 0.28, reichweite: 6.5, anzahl: 5, faecher: 48,
        treffer: [
          { art: 'schaden', typ: 'koerper', grund: 55, angriff: 0.4 },
          { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 },
        ],
      }],
      computer: { zweck: 'treffen', weite: 5.8 },
    },
    e: {
      symbol: 'absprung', bewegung: 'rolle',
      name: 'Absprung', text: 'Rollt sich in Zeigerrichtung ab und läuft danach kurz schneller.',
      abklingzeit: 11, kosten: 35, reichweite: 4.2, ausholen: 0,
      bausteine: [
        { art: 'sprung', weite: 4.2, tempo: 13 },
        { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'schneller', dauer: 1.5, staerke: 0.2 }] },
      ],
      computer: { zweck: 'weg', weite: 3 },
    },
    r: {
      symbol: 'ramme', bewegung: 'armbrust',
      name: 'Rammbolzen', text: 'Ein riesiger Bolzen, der alle Gegner auf seinem Weg zurückstößt und kurz betäubt.',
      abklingzeit: 45, kosten: 80, reichweite: 16, ausholen: 0.55,
      bausteine: [{
        art: 'geschoss', bild: 'ramme', tempo: 17, radius: 0.8, reichweite: 16, durchschlag: true,
        treffer: [
          { art: 'schaden', typ: 'koerper', grund: 170, angriff: 1 },
          { art: 'stoss', richtung: 'weg', weite: 2.5, dauer: 0.35 },
          { art: 'zustand', zustand: 'betaeubt', dauer: 0.7 },
        ],
      }],
      computer: { zweck: 'treffen', weite: 11 },
    },
  },
};
