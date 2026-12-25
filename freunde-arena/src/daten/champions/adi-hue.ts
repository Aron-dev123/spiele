import type { ChampionDaten } from './typen';

export const adiHue: ChampionDaten = {
  id: 'adi-hue',
  name: 'Adi Hü',
  status: 'freigegeben',
  titel: 'Vertreter auf hundertachtzig',
  geschichte:
    'Unter der Woche verkauft Adi Schokolade, und wer nicht kauft, bekommt den Riegel zu spüren. Am Freitagabend fliegt der Rollkragen weg, '
    + 'und darunter kommt einer zum Vorschein, der nur noch auf den Bass hört. '
    + 'Dazwischen spielt er 20 ab. Wer ihm dabei den Herzbuben zuschiebt, sollte schnell laufen können.',
  sprueche: [
    'Ich bin ganz ruhig. GANZ RUHIG!',
    'Probieren kostet nix.',
    'Eine rauch ich noch, dann geht’s los.',
    'Heute nur kurz feiern.',
    'Wer hat den Herzbuben?',
  ],
  ausrufe: {
    start: ['Darf’s was Süßes sein?', 'Ich bin ganz ruhig.', 'Wer gibt?'],
    kill: ['Zwanzig ab!', 'Nächster Kunde!', 'Der ist raus.'],
    gefallen: ['Das lag am Herzbuben!', 'Ich reg mich nicht auf …'],
    belebt: ['Noch eine Runde!', 'Wer hat gegeben?'],
    sieg: ['Schau dir den Bizeps an!', 'Und jetzt tanzen!'],
    w: ['Probieren kostet nix.', 'Greif zu!', 'Bleibt ein bisschen kleben.'],
    e: ['Kurz eine rauchen.', 'Bin gleich wieder da.'],
    r: ['FREITAGABEND!'],
    rastet: ['JETZT REICHT’S!', 'WER HAT DEN GELEGT?!', 'ICH BIN GANZ RUHIG!'],
    trumpf: ['Herz sticht!', 'Bube!', 'Da hast ihn!'],
    daneben: ['Nicht der Herzbube!', 'Ausgerechnet Herz!'],
    strobo: ['Augen zu!', 'Licht an!'],
    tanz: ['Mach Platz!', 'Der Bass!'],
  },
  fesselzeichen: 'schokolade',
  spritzer: 'schokolade',
  staerke: 'Taucht aus dem Rauch auf und ist auf der Tanzfläche kaum zu halten.',
  schwaeche: 'Regt sich schnell auf. Rastet er im falschen Moment aus, steht er ohne Fähigkeiten da.',
  kampf: {
    klasse: 'assassine',
    werte: {
      leben: 1645, mana: 100, manaProSekunde: 0, angriff: 81, macht: 0, angriffeProSekunde: 0.95, reichweite: 1.75,
      ruestung: 34, widerstand: 46, tempo: 4.5,
    },
    lebenJeStufe: 194,
    angriffsbewegungen: ['schlag', 'stampfen'],
    angriffsbewegungenVerwandelt: ['faustRechts', 'faustLinks', 'haken', 'faustLinks', 'tritt'],
    passive: {
      art: 'puls', name: 'Auf hundertachtzig', symbol: 'puls',
      text: 'Statt Mana hat Adi einen Puls. Fähigkeiten und eingesteckte Treffer treiben ihn hoch, und ab der Hälfte schlägt Adi härter zu. Bei 180 rastet er aus: Ein paar Sekunden lang haut er schneller zu und trifft alle um sich herum, kann aber keine Fähigkeiten benutzen.',
      jeLebensprozent: 1, ruheNach: 2.5, abProSekunde: 8, ab: 50,
      bonus: [{ art: 'schaden', typ: 'koerper', grund: 16, angriff: 0.2, zielleben: 0.025 }],
      ausraster: {
        dauer: 4, radius: 2.4,
        wirkungen: [
          { art: 'zustand', zustand: 'angriffstempo', dauer: 4, staerke: 0.6 },
          { art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.15 },
        ],
      },
    },
    faehigkeiten: {
      q: {
        symbol: 'herzbube', bewegung: 'karte',
        name: '20 ab', text: 'Wirft eine Spielkarte auf den ersten Gegner in der Richtung. Jede dritte ist der Herzbube und macht viel mehr Schaden. Geht der daneben, rastet Adi sofort aus.',
        abklingzeit: 4.5, kosten: 20, reichweite: 7, ausholen: 0.16,
        bausteine: [{
          art: 'geschoss', bild: 'spielkarte', tempo: 17, radius: 0.35, reichweite: 7,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 125, angriff: 1.65 }],
          trumpf: {
            n: 3, bild: 'herzbube',
            treffer: [{ art: 'schaden', typ: 'koerper', grund: 285, angriff: 2.45 }],
            daneben: [{ art: 'puls', menge: 100 }],
          },
        }],
        computer: { zweck: 'treffen', weite: 6 },
      },
      w: {
        symbol: 'riegel', bewegung: 'wurf',
        name: 'Kostprobe', text: 'Wirft den Schokoriegel aus der Hand. Der erste Gegner, den er trifft, klebt zwei Sekunden lang am Boden fest.',
        abklingzeit: 12, kosten: 24, reichweite: 7.5, ausholen: 0.24,
        bausteine: [{
          art: 'geschoss', bild: 'riegel', tempo: 14, radius: 0.4, reichweite: 7.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 120, angriff: 0.92 },
            { art: 'zustand', zustand: 'verwurzelt', dauer: 2 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 6.5 },
      },
      e: {
        symbol: 'raucherpause',
        name: 'Raucherpause', text: 'Adi zündet sich eine an und verschwindet im Rauch. Zwei Sekunden lang sehen ihn die Gegner nicht, er läuft schneller, und sein Puls sinkt deutlich. Angriffe und Fähigkeiten verraten ihn.',
        abklingzeit: 14.5, kosten: -45, reichweite: 0, ausholen: 0, geraucht: true,
        bausteine: [{
          art: 'selbst', wirkungen: [
            { art: 'zustand', zustand: 'getarnt', dauer: 2 },
            { art: 'zustand', zustand: 'schneller', dauer: 2, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'tarnen', weite: 9 },
      },
      r: {
        symbol: 'tanzflaeche', bewegung: 'sprung',
        name: 'Freitagabend', text: 'Adi springt los, der Rollkragen fliegt weg, und wo er landet, ist acht Sekunden lang Tanzfläche. Ihr Bass verletzt Gegner. So lange rastet er nicht aus, W wird zum Stroboskop, das Gegner danebenschlagen lässt, und E zum Tanzschritt mitten durch sie hindurch.',
        abklingzeit: 80, kosten: 0, reichweite: 6, ausholen: 0.2,
        bausteine: [
          {
            art: 'selbst', wirkungen: [
              { art: 'zustand', zustand: 'verwandelt', dauer: 8.5 },
              { art: 'zustand', zustand: 'angriffstempo', dauer: 8.5, staerke: 0.35 },
            ],
          },
          {
            art: 'sprung', weite: 6, tempo: 11, ueberMauern: true,
            landung: {
              bild: 'tanzflaeche', form: { art: 'kreis', radius: 3.4 }, verzoegerung: 0, wellen: 9, abstand: 0.96, nurLebend: true,
              treffer: [
                { art: 'schaden', typ: 'magie', grund: 32, angriff: 0.34 },
                { art: 'zustand', zustand: 'verlangsamt', dauer: 0.5, staerke: 0.25 },
              ],
            },
          },
        ],
        computer: { zweck: 'treffen', weite: 6 },
      },
    },
    verwandelt: {
      w: {
        symbol: 'stroboskop', bewegung: 'arme',
        name: 'Stroboskop', text: 'Ein Lichtkegel blendet alle Gegner darin. Zwei Sekunden lang gehen ihre Angriffe daneben.',
        abklingzeit: 6.75, kosten: 10, reichweite: 0, ausholen: 0.15,
        bausteine: [{
          art: 'flaeche', ort: 'selbst', bild: 'stroboskop', form: { art: 'kegel', radius: 5.5, grad: 70 }, verzoegerung: 0,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 100, angriff: 0.86 },
            { art: 'zustand', zustand: 'geblendet', dauer: 2 },
          ],
        }],
        computer: { zweck: 'umsich', weite: 4.5 },
      },
      e: {
        symbol: 'tanzschritt', bewegung: 'wirbel',
        name: 'Tanzschritt', text: 'Adi tanzt ein Stück nach vorn, mitten durch alle Gegner hindurch, und verletzt sie dabei.',
        abklingzeit: 2.5, kosten: 6, reichweite: 4.2, ausholen: 0,
        bausteine: [{
          art: 'sprung', weite: 4.2, tempo: 13, durch: true,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 100, angriff: 0.92 }],
        }],
        computer: { zweck: 'treffen', weite: 3.6 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 24,
  },
};
