import type { KampfDaten } from '../faehigkeiten';

export const magier: KampfDaten = {
  klasse: 'magier',
  werte: {
    leben: 1420, mana: 420, manaProSekunde: 14, angriff: 52, macht: 90, angriffeProSekunde: 0.7, reichweite: 5.5,
    ruestung: 24, widerstand: 32, tempo: 4.1,
  },
  lebenJeStufe: 150,
  angriffsbild: 'funke',
  angriffsbewegungen: ['zauber'],
  passive: {
    art: 'markieren', name: 'Nachglut', symbol: 'glut',
    text: 'Fähigkeiten lassen Gegner glimmen. Dein nächster Angriff entzündet die Glut für zusätzlichen Magieschaden.',
    dauer: 4, bonus: [{ art: 'schaden', typ: 'magie', grund: 40, macht: 0.45 }],
  },
  faehigkeiten: {
    q: {
      symbol: 'feuerball', bewegung: 'zauber',
      name: 'Funkenbolzen', text: 'Schießt einen Bolzen geradeaus, der den ersten Gegner trifft.',
      abklingzeit: 4.5, kosten: 45, reichweite: 9.5, ausholen: 0.22,
      bausteine: [{
        art: 'geschoss', bild: 'feuerball', tempo: 14, radius: 0.35, reichweite: 9.5,
        treffer: [{ art: 'schaden', typ: 'magie', grund: 95, macht: 0.7 }],
      }],
      computer: { zweck: 'treffen', weite: 8.5 },
    },
    w: {
      symbol: 'glutkreis', bewegung: 'heben',
      name: 'Glutkreis', text: 'Der Boden glüht auf und bricht nach kurzer Zeit aus. Getroffene Gegner werden langsamer.',
      abklingzeit: 8, kosten: 65, reichweite: 8, ausholen: 0.2,
      bausteine: [{
        art: 'flaeche', ort: 'ziel', bild: 'glut', form: { art: 'kreis', radius: 1.9 }, verzoegerung: 0.75,
        treffer: [
          { art: 'schaden', typ: 'magie', grund: 140, macht: 0.8 },
          { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 },
        ],
      }],
      computer: { zweck: 'treffen', weite: 8 },
    },
    e: {
      symbol: 'frost', bewegung: 'zauber',
      name: 'Frostfessel', text: 'Eine langsame Kugel, die den ersten Gegner am Boden festhält.',
      abklingzeit: 12, kosten: 60, reichweite: 8, ausholen: 0.25,
      bausteine: [{
        art: 'geschoss', bild: 'frost', tempo: 10, radius: 0.45, reichweite: 8,
        treffer: [
          { art: 'schaden', typ: 'magie', grund: 75, macht: 0.4 },
          { art: 'zustand', zustand: 'verwurzelt', dauer: 1.5 },
        ],
      }],
      computer: { zweck: 'treffen', weite: 7 },
    },
    r: {
      symbol: 'sterne', bewegung: 'ritual',
      name: 'Sternenregen', text: 'Vier Wellen fallen auf eine große Fläche. Die letzte betäubt.',
      abklingzeit: 45, kosten: 90, reichweite: 9, ausholen: 0.45,
      bausteine: [{
        art: 'flaeche', ort: 'ziel', bild: 'sterne', form: { art: 'kreis', radius: 3.4 }, verzoegerung: 0.9, wellen: 4, abstand: 0.4,
        treffer: [
          { art: 'schaden', typ: 'magie', grund: 75, macht: 0.4 },
          { art: 'zustand', zustand: 'verlangsamt', dauer: 0.6, staerke: 0.3 },
        ],
        zuletzt: [{ art: 'zustand', zustand: 'betaeubt', dauer: 1 }],
      }],
      computer: { zweck: 'treffen', weite: 8.5 },
    },
  },
};
