import type { ChampionDaten } from './typen';

export const robin: ChampionDaten = {
  id: 'robin',
  name: 'Robin',
  status: 'freigegeben',
  titel: 'Assassine auf deine Rechnung',
  geschichte:
    'Den Olympiaday-Pokal gibt Robin nicht mehr aus der Hand. Höchstens wirft er ihn, und wer ihn abbekommt, zahlt die nächste Füllung. '
    + 'Im Kart hat er Aron schon überrundet, bevor der den Sitz eingestellt hat. '
    + 'Die Hütchen von der Kartbahn hat er behalten. Wer glaubt, ihn durchschaut zu haben, darf gern raten, unter welchem er steckt.',
  sprueche: [
    'Den Pokal geb ich nicht mehr her!',
    'Schau einfach mal in Spalte AK.',
    'Einer geht noch.',
    'War doch nur Spaß!',
    'Aron? Den hab ich dreimal überrundet.',
  ],
  ausrufe: {
    start: ['Wer trinkt mit?', 'Dich nehm ich mir zur Brust!', 'Startaufstellung? Ich steh schon vorn.'],
    kill: ['Zusammen oder getrennt?', 'Nächster Gast, bitte!', 'Danke für die Runde!'],
    gefallen: ['Schreibt’s auf meinen Deckel …', 'Boxenstopp …'],
    belebt: ['Einer geht noch!', 'Reifen neu, Tank voll.'],
    sieg: ['Die Siegerrunde geht auf euch!', 'Podium! Wie immer.'],
    q: ['Olympiaday!', 'Fang den Pokal!', 'Einmal vollmachen, bitte!'],
    w: ['Schau mal in Spalte AK.', 'Ist doch ganz einfach!', 'Steht alles in der Tabelle.'],
    e: ['Vollgas!', 'Aus dem Weg!', 'Bremse? Welche Bremse?'],
    r: ['Wo ist der Robin?', 'Gut aufpassen, ja?', 'Links, rechts oder Mitte?'],
    gelueftet: ['Falsches Hütchen!', 'War doch nur Spaß!', 'Hinter dir!'],
    leer: ['Keiner da zum Spielen?'],
    rechnung: ['Die Runde geht auf dich!', 'Stimmt so!', 'Trinkgeld nicht vergessen.'],
  },
  verwirrtexte: ['#WERT!', '#BEZUG!', '#DIV/0!', 'Spalte AK?', '#NAME?', 'WENN DANN WAS?', 'Zeile 4096?', 'Wer hat hier gefiltert?', '#NV'],
  spritzer: 'bier',
  staerke: 'Eins gegen eins: Steht nur ein Gegner bei ihm, heilt sich Robin mit jedem Treffer und schlägt härter zu.',
  schwaeche: 'Auf Abstand hat er nur den Pokal. Bleiben zwei Gegner dicht zusammen, heilt er sich kaum.',
  kampf: {
    klasse: 'assassine',
    werte: {
      leben: 1840, mana: 0, manaProSekunde: 0, angriff: 77, macht: 0, angriffeProSekunde: 0.85, reichweite: 1.8,
      ruestung: 34, widerstand: 46, tempo: 4.4,
    },
    lebenJeStufe: 138,
    angriffsbewegungen: ['krug', 'schlag'],
    passive: {
      art: 'zurBrust', name: 'Zur Brust genommen', symbol: 'zurbrust',
      text: 'Jeder Treffer heilt Robin um einen Teil des Schadens. Steht nur ein einziger Gegner in seiner Nähe, nimmt er sich den zur Brust: Dann heilt er sich deutlich mehr und schlägt härter zu.',
      radius: 5, heilung: 0.06, allein: 0.2, mehr: 0.12,
    },
    faehigkeiten: {
      q: {
        symbol: 'pokal', bewegung: 'pokalwurf',
        name: 'Olympiaday-Pokal', text: 'Wirft den Olympiaday-Pokal. Wen er trifft, der wird kurz langsamer und muss ihn füllen lassen: Einen Moment später kommt die Rechnung, und die tut richtig weh.',
        abklingzeit: 8.5, kosten: 0, reichweite: 6.5, ausholen: 0.24,
        bausteine: [{
          art: 'geschoss', bild: 'pokal', tempo: 16, radius: 0.42, reichweite: 6.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 80, angriff: 0.8 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 },
            { art: 'spaeter', zeichen: 'rechnung', nach: 1.4, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 120, angriff: 1.5 }] },
          ],
        }],
        computer: { zweck: 'treffen', weite: 5.5 },
      },
      w: {
        symbol: 'tabelle', bewegung: 'vorhalten',
        name: 'Pivot-Tabelle', text: 'Hält dem ersten Gegner in der Richtung eine Tabelle vor die Nase. Er blickt nicht mehr durch, schleicht in die falsche Richtung und kann solange weder angreifen noch zaubern. Robin ist dann schneller und holt ihn leicht ein.',
        abklingzeit: 17.5, kosten: 0, reichweite: 4.5, ausholen: 0.18,
        bausteine: [{
          art: 'geschoss', bild: 'tabelle', tempo: 13, radius: 0.45, reichweite: 4.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 140, angriff: 0.9 },
            { art: 'zustand', zustand: 'verwirrt', dauer: 1.75 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.5 },
          ],
          jeTreffer: [{ art: 'zustand', zustand: 'schneller', dauer: 1.75, staerke: 0.3 }],
        }],
        computer: { zweck: 'treffen', weite: 4 },
      },
      e: {
        symbol: 'vollgas',
        name: 'Vollgas', text: 'Springt ins Kart und rast quer durch die Arena bis zum Mauszeiger. Wer im Weg steht, wird zur Seite geschleudert und kommt danach nur langsam wieder in Fahrt.',
        abklingzeit: 14, kosten: 0, reichweite: 10, ausholen: 0.15,
        bausteine: [{
          art: 'sprung', weite: 10, tempo: 14, durch: true, bisZiel: true, imKart: true,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 160, angriff: 1.2 },
            { art: 'stoss', richtung: 'seite', weite: 1.3, dauer: 0.6, hoch: 1.3 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'heran', weite: 9 },
      },
      r: {
        symbol: 'huetchen', bewegung: 'huetchenspiel',
        name: 'Hütchenspiel', text: 'Stülpt einem Gegner ein Verkehrshütchen über und verschwindet selbst unter dem zweiten. Während sie durcheinanderwirbeln, kommt an beide niemand heran. Dann steht Robin genau hinter ihm, schlägt zu und betäubt ihn. Unter dem dritten Hütchen steht ein Bier, das ihn heilt.',
        abklingzeit: 90, kosten: 0, reichweite: 6, ausholen: 0.2,
        bausteine: [{
          art: 'huetchen', weite: 6, dauer: 1.4, abstand: 1.25, daneben: 5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 380, angriff: 1.95 },
            { art: 'zustand', zustand: 'betaeubt', dauer: 1.5 },
          ],
          selbst: [{ art: 'heilung', menge: 0, anteil: 0.1 }],
        }],
        computer: { zweck: 'umsich', weite: 5.5 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: ['Mug'],
    farbton: 128,
  },
};
