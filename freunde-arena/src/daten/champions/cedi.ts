import type { ChampionDaten } from './typen';

export const cedi: ChampionDaten = {
  id: 'cedi',
  name: 'Cedi',
  status: 'freigegeben',
  titel: 'Der Flachwitz mit Aufschlag',
  geschichte:
    'Cedi hat drei Leidenschaften: Tennis, Pasta und Witze, bei denen der ganze Raum still wird. '
    + 'Sein Schal ist grün-weiß, sein Aufschlag ist weit, und seine Pointen sind noch länger unterwegs. '
    + 'Wer über seinen ersten Witz lacht, bekommt sofort den zweiten. Wer nicht lacht, auch.',
  sprueche: [
    'Wer verliert, zahlt die Pizza.',
    'Kennst du den schon? Egal, ich erzähl ihn.',
    'Der war drin! Ganz klar drin!',
    'Carbonara mit Sahne? Mit dir rede ich nicht mehr.',
    'Einer geht noch: Treffen sich zwei Bälle. Beide rund.',
  ],
  ausrufe: {
    start: ['Ich schlag auf!', 'Wer verliert, zahlt die Pizza.', 'Kennt ihr den schon?'],
    kill: ['Spiel, Satz und Sieg!', 'Der war drin!', 'Und tschüss vom Platz!'],
    gefallen: ['Der war doch im Aus!', 'Netzroller … Pech.'],
    belebt: ['Zweiter Satz!', 'Seitenwechsel, weiter gehts!'],
    sieg: ['Spiel, Satz und Sieg!', 'Pasta für alle!'],
    q: ['Aufschlag!', 'Der kommt weit!', 'Kopf runter!'],
    witz: [
      'Was macht ein Clown im Büro? Faxen.',
      'Geht ein Cowboy zum Friseur. Pony weg!',
      'Was ist orange und wandert? Eine Wanderine.',
      'Was liegt am Strand und nuschelt? Eine Nuschel.',
      'Treffen sich zwei Jäger. Beide tot.',
      'Egal wie gut du fährst, Züge fahren Güter.',
    ],
    e: ['Kurz was Warmes.', 'Erst Pasta, dann Punkte.', 'Al dente!'],
    r: ['MATCHBALL!'],
    ass: ['Ass!', 'Nicht mal gesehen, oder?', 'Und Punkt!'],
  },
  witztexte: ['Oh nein …', 'Der war schlecht.', 'Hä?', 'Bitte nicht noch einen.', 'Aua.', 'Ich lach später.'],
  staerke: 'Wer sich auf einen Ballwechsel mit ihm einlässt, kassiert jeden vierten Ball als Ass. Trifft von weit weg und auch mehrere hintereinander.',
  schwaeche: 'Hat keinen Sprung. Ist der Witz erzählt, kommt man gut an ihn heran.',
  kampf: {
    klasse: 'schuetze',
    werte: {
      leben: 1350, mana: 0, manaProSekunde: 0, angriff: 80, macht: 0, angriffeProSekunde: 0.95, reichweite: 6.1,
      ruestung: 22, widerstand: 30, tempo: 4.2,
    },
    lebenJeStufe: 137,
    angriffsbewegungen: ['vorhand', 'rueckhand'],
    angriffsbild: 'tennisball',
    passive: {
      art: 'ballwechsel', name: '15, 30, 40, Spiel!', symbol: 'ballwechsel',
      text: 'Trifft Cedi denselben Gegner mehrmals, zählt er mit: 15, 30, 40. Der vierte Ball ist ein Ass, fliegt schneller und macht viel mehr Schaden, am meisten bei Gegnern mit viel Leben. Danach beginnt das nächste Spiel. Sechs Sekunden ohne Treffer, und der Punktestand verfällt.',
      punkte: ['15', '30', '40', 'Spiel!'], dauer: 6, bild: 'ass',
      bonus: [{ art: 'schaden', typ: 'koerper', grund: 36, angriff: 1.1, zielleben: 0.041 }],
    },
    faehigkeiten: {
      q: {
        symbol: 'aufschlag', bewegung: 'aufschlag',
        name: 'Aufschlag', text: 'Wirft den Ball hoch und schlägt ihn quer über den Platz. Er fliegt sehr weit und durch alle Gegner hindurch.',
        abklingzeit: 9, kosten: 0, reichweite: 14, ausholen: 0.45,
        bausteine: [{
          art: 'geschoss', bild: 'aufschlag', tempo: 24, radius: 0.36, reichweite: 14, durchschlag: true,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 125, angriff: 1.75 }],
        }],
        computer: { zweck: 'treffen', weite: 11 },
      },
      w: {
        symbol: 'flachwitz', bewegung: 'flachwitz',
        name: 'Flachwitz', text: 'Erzählt einen Witz. Wer vor ihm steht und ihn hören muss, bleibt fast zwei Sekunden fassungslos stehen und kommt danach nur langsam wieder in Gang.',
        abklingzeit: 15, kosten: 0, reichweite: 6, ausholen: 0.25,
        bausteine: [{
          art: 'flaeche', ort: 'selbst', bild: 'flachwitz', form: { art: 'kegel', radius: 6, grad: 70 }, verzoegerung: 0.1,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 90, angriff: 0.82 },
            { art: 'zustand', zustand: 'verwurzelt', dauer: 1.75 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 2.75, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'umsich', weite: 5 },
      },
      e: {
        symbol: 'pasta', bewegung: 'pasta',
        name: 'Pasta-Pause', text: 'Isst im Stehen einen Teller Spaghetti. Das heilt ihn sofort, und vier Sekunden lang schlägt er deutlich schneller.',
        abklingzeit: 18, kosten: 0, reichweite: 0, ausholen: 0.5,
        bausteine: [{
          art: 'selbst', wirkungen: [
            { art: 'heilung', menge: 155, anteil: 0.115 },
            { art: 'zustand', zustand: 'angriffstempo', dauer: 4, staerke: 0.5 },
          ],
        }],
        computer: { zweck: 'staerken', weite: 8 },
      },
      r: {
        symbol: 'matchball', bewegung: 'matchball',
        name: 'Matchball', text: 'Drischt einen riesigen Tennisball in die Luft. Er kracht auf die gewählte Stelle und springt von dort noch zweimal weiter. Jeder Aufprall trifft alle ringsum und bremst sie.',
        abklingzeit: 90, kosten: 0, reichweite: 10, ausholen: 0.5,
        bausteine: [{
          art: 'huepfer', spruenge: 2, weite: 4.2, pause: 0.6,
          flaeche: {
            bild: 'matchball', form: { art: 'kreis', radius: 2.4 }, verzoegerung: 0.85,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 375, angriff: 2.9 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1, staerke: 0.4 },
              { art: 'stoss', richtung: 'weg', weite: 0.8, dauer: 0.6, hoch: 1.6 },
            ],
          },
        }],
        computer: { zweck: 'treffen', weite: 9.5 },
      },
    },
  },
  fesselzeichen: 'strohballen',
  figur: {
    grundfigur: 'ritter',
    zubehoer: [],
    farbton: 142,
  },
};
