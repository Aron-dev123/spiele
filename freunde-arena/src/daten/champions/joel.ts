import type { ChampionDaten } from './typen';

export const joel: ChampionDaten = {
  id: 'joel',
  name: 'Joel',
  status: 'freigegeben',
  titel: 'Der Kombomeister',
  geschichte:
    'Joel sagt, was er denkt, und zwar sofort. '
    + 'Abends zockt er, danach geht er ins Gym, und irgendwo rennen immer drei Jugendliche herum, die auf ihn hören. '
    + 'Nur beim Rauchen in der Küche hört der Spaß auf. Dann ist er schneller auf der Palme, als jemand „Fenster auf“ sagen kann.',
  sprueche: [
    'Ich sag’s, wie es ist.',
    'Noch eine Runde, dann ist Schluss.',
    'Rauchen? Draußen.',
    'Rücken gerade, Knie beugen, hoch damit.',
    'Nicht labern, machen.',
  ],
  ausrufe: {
    start: ['So, Klartext.', 'Controller ist geladen.', 'Jungs, Handys weg!'],
    kill: ['Und raus.', 'Nächstes Level.', 'Hab ich doch gesagt.'],
    gefallen: ['Verbindung verloren …', 'Das war Lag!'],
    belebt: ['Weiter geht’s, Continue.', 'Zweites Leben.'],
    sieg: ['Highscore!', 'Klare Sache.'],
    q: ['Ich sag’s dir direkt!', 'Klare Ansage!'],
    w: ['Jungs, redet mal mit dem!', 'Los, ihr drei!'],
    e: ['Hopp und um!', 'Schön aus den Beinen!'],
    r: ['WER RAUCHT HIER IN DER KÜCHE?!'],
    kombo: ['KOMBO!', 'Und noch einer!', 'Läuft bei mir.'],
    rauch: ['Riecht das hier nach Rauch?!', 'Raucht hier etwa wer?!'],
  },
  ansagen: ['Nee.', 'Ganz ehrlich?', 'Lass es.', 'Geh duschen!', 'So nicht!', 'Räum auf!'],
  gruppentexte: ['Digga, hör mal!', 'Hast du WLAN?', 'Wann gibt’s Essen?', 'Bruder, was geht?', 'Kennst du den schon?', 'Hast du kurz Zeit?', 'Mir ist langweilig.'],
  spritzer: 'knoepfe',
  staerke: 'Wechselt er seine Treffer ab, macht jeder mehr Schaden als der davor. Er kommt überall hin und ist auf seiner Palme für niemanden zu erreichen.',
  schwaeche: 'Hält wenig aus. Wer ihn zwischen zwei Treffern auf Abstand bringt, lässt die Kombo platzen.',
  kampf: {
    klasse: 'assassine',
    werte: {
      leben: 1830, mana: 0, manaProSekunde: 0, angriff: 71, macht: 0, angriffeProSekunde: 0.92, reichweite: 1.85,
      ruestung: 34, widerstand: 46, tempo: 4.5,
    },
    lebenJeStufe: 186,
    angriffsbewegungen: ['controllerhieb', 'controllerschwung'],
    passive: {
      art: 'kombo', name: 'Kombo', symbol: 'kombo',
      text: 'Trifft Joel innerhalb von drei Sekunden immer wieder mit etwas anderem, Angriff oder Fähigkeit, zählt die Kombo hoch, höchstens bis fünf. Ab dem zweiten Treffer macht jeder mehr Schaden.',
      dauer: 3, hoechstens: 5, mehr: 0.08,
    },
    faehigkeiten: {
      q: {
        symbol: 'ansage', bewegung: 'ansage',
        name: 'Klare Ansage', text: 'Sagt, was er denkt. Die Sprechblase fliegt schnurgerade und durch alle hindurch.',
        abklingzeit: 6.75, kosten: 0, reichweite: 7.5, ausholen: 0.2,
        bausteine: [{
          art: 'geschoss', bild: 'sprechblase', tempo: 14, radius: 0.55, reichweite: 7.5, durchschlag: true,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 125, angriff: 1.45 }],
        }],
        computer: { zweck: 'treffen', weite: 6.5 },
      },
      w: {
        symbol: 'jugendgruppe', bewegung: 'losschicken',
        name: 'Jugendgruppe', text: 'Drei Jugendliche rennen zum nächsten Gegner am Mauszeiger und quatschen ihn voll. Er wird langsamer, und Joel ist mit einem Satz bei ihm.',
        abklingzeit: 14.5, kosten: 0, reichweite: 8, ausholen: 0.15,
        bausteine: [{
          art: 'gruppe', weite: 8, tempo: 13, dauer: 2, daneben: 1.5,
          treffer: [{ art: 'zustand', zustand: 'verlangsamt', dauer: 2, staerke: 0.5 }],
          sprung: { tempo: 17, hoch: 1.3, treffer: [{ art: 'schaden', typ: 'koerper', grund: 105, angriff: 0.98 }] },
        }],
        computer: { zweck: 'heran', weite: 7.5 },
      },
      e: {
        symbol: 'umsetzen', bewegung: 'umsetzen',
        name: 'Umsetzen', text: 'Greift einen Gegner direkt vor sich wie eine Langhantel, reißt ihn hoch und setzt ihn hinter sich ab. Dort ist er über eine Sekunde lang betäubt.',
        abklingzeit: 15.5, kosten: 0, reichweite: 2.2, ausholen: 0.15,
        bausteine: [{
          art: 'packen', weite: 2.2, grad: 130, dauer: 0.55, tempo: 0.4, daneben: 4, hinter: true,
          wurf: {
            weite: 2.4, tempo: 9,
            treffer: [],
            landung: {
              bild: 'hantel', form: { art: 'kreis', radius: 1.5 }, verzoegerung: 0,
              treffer: [
                { art: 'schaden', typ: 'koerper', grund: 165, angriff: 1.25 },
                { art: 'zustand', zustand: 'betaeubt', dauer: 1.25 },
              ],
            },
          },
        }],
        computer: { zweck: 'umsich', weite: 2.2 },
      },
      r: {
        symbol: 'palme', bewegung: 'palme',
        name: 'Wer raucht hier in der Küche?!', text: 'Qualm breitet sich aus, Gegner darin husten und werden langsamer. Joel geht auf die Palme, und die schießt unter ihm hoch. Oben erreicht ihn niemand. Dann springt er zum Mauszeiger herunter und schlägt sechs Sekunden schneller und härter zu. Zündet sich Aron oder Adi in seiner Nähe eine an, ist er früher wieder so weit.',
        abklingzeit: 90, kosten: 0, reichweite: 5, ausholen: 0.25,
        rauchmelder: { radius: 9, anteil: 0.3 },
        bausteine: [
          {
            art: 'flaeche', ort: 'selbst', bild: 'kuechenqualm', form: { art: 'kreis', radius: 4.2 }, verzoegerung: 0, wellen: 6, abstand: 0.5,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 22, angriff: 0.15 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 0.7, staerke: 0.35 },
            ],
          },
          {
            art: 'sprung', weite: 5, tempo: 12, ueberMauern: true, oben: 1.1, hoch: 3.4,
            landung: {
              bild: 'palmsprung', form: { art: 'kreis', radius: 2.2 }, verzoegerung: 0,
              treffer: [{ art: 'schaden', typ: 'koerper', grund: 165, angriff: 1.2 }],
            },
          },
          {
            art: 'selbst', wirkungen: [
              { art: 'zustand', zustand: 'stark', dauer: 7.4, staerke: 0.2 },
              { art: 'zustand', zustand: 'angriffstempo', dauer: 7.4, staerke: 0.4 },
              { art: 'zustand', zustand: 'schneller', dauer: 7.4, staerke: 0.15 },
            ],
          },
        ],
        computer: { zweck: 'umsich', weite: 5 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 18,
  },
};
