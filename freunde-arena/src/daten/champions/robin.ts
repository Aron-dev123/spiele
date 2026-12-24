import type { ChampionDaten } from './typen';

export const robin: ChampionDaten = {
  id: 'robin',
  name: 'Robin',
  status: 'freigegeben',
  titel: 'Kämpfer auf deine Rechnung',
  geschichte:
    'Den Olympiaday-Pokal gibt Robin nicht mehr aus der Hand. Höchstens wirft er ihn, und wer ihn abbekommt, zahlt die nächste Füllung. '
    + 'Im Kart hat er Aron schon überrundet, bevor der den Sitz eingestellt hat. '
    + 'Und wer glaubt, ihn durchschaut zu haben, bekommt eine Tabelle mit vierzig Spalten gezeigt.',
  sprueche: [
    'Den Pokal geb ich nicht mehr her!',
    'Schau einfach mal in Spalte AK.',
    'Einer geht noch.',
    'War doch nur Spaß!',
    'Aron? Den hab ich dreimal überrundet.',
  ],
  ausrufe: {
    start: ['Wer trinkt mit?', 'Je mehr Leute, desto besser!', 'Startaufstellung? Ich steh schon vorn.'],
    kill: ['Zusammen oder getrennt?', 'Nächster Gast, bitte!', 'Danke für die Runde!'],
    gefallen: ['Schreibt’s auf meinen Deckel …', 'Boxenstopp …'],
    belebt: ['Einer geht noch!', 'Reifen neu, Tank voll.'],
    sieg: ['Die Siegerrunde geht auf euch!', 'Podium! Wie immer.'],
    q: ['Olympiaday!', 'Fang den Pokal!', 'Einmal vollmachen, bitte!'],
    w: ['Schau mal in Spalte AK.', 'Ist doch ganz einfach!', 'Steht alles in der Tabelle.'],
    e: ['Vollgas!', 'Aus dem Weg!', 'Bremse? Welche Bremse?'],
    r: ['Komm mal auf den Arm!'],
    wurf: ['War doch nur Spaß!', 'Und Abflug!', 'Fangt ihn auf!'],
    leer: ['Bleib doch mal stehen!'],
    rechnung: ['Die Runde geht auf dich!', 'Stimmt so!', 'Trinkgeld nicht vergessen.'],
  },
  verwirrtexte: ['#WERT!', '#BEZUG!', '#DIV/0!', 'Spalte AK?', '#NAME?', 'WENN DANN WAS?', 'Zeile 4096?', 'Wer hat hier gefiltert?', '#NV'],
  spritzer: 'bier',
  staerke: 'Heilt sich im Gedränge und bringt die Aufstellung der Gegner durcheinander.',
  schwaeche: 'Auf Abstand hat er nur den Pokal, und allein gegen einen heilt er sich kaum.',
  kampf: {
    klasse: 'kaempfer',
    werte: {
      leben: 1870, mana: 0, manaProSekunde: 0, angriff: 77, macht: 0, angriffeProSekunde: 0.85, reichweite: 1.8,
      ruestung: 34, widerstand: 46, tempo: 4.4,
    },
    lebenJeStufe: 106,
    angriffsbewegungen: ['krug', 'schlag'],
    passive: {
      art: 'gesellschaft', name: 'In Gesellschaft', symbol: 'gesellschaft',
      text: 'Jeder Treffer heilt Robin um einen Teil des Schadens. Je mehr Leute um ihn herumstehen, Freunde wie Gegner, desto mehr.',
      radius: 4.2, jePerson: 0.065, hoechstens: 7,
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
            { art: 'spaeter', zeichen: 'rechnung', nach: 1.4, wirkungen: [{ art: 'schaden', typ: 'koerper', grund: 125, angriff: 1.5 }] },
          ],
        }],
        computer: { zweck: 'treffen', weite: 5.5 },
      },
      w: {
        symbol: 'tabelle', bewegung: 'vorhalten',
        name: 'Pivot-Tabelle', text: 'Hält dem ersten Gegner in der Richtung eine Tabelle vor die Nase. Er blickt nicht mehr durch, läuft in die falsche Richtung und kann solange weder angreifen noch zaubern.',
        abklingzeit: 17.5, kosten: 0, reichweite: 4.5, ausholen: 0.18,
        bausteine: [{
          art: 'geschoss', bild: 'tabelle', tempo: 13, radius: 0.45, reichweite: 4.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 100, angriff: 0.68 },
            { art: 'zustand', zustand: 'verwirrt', dauer: 1.75 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 4 },
      },
      e: {
        symbol: 'vollgas',
        name: 'Vollgas', text: 'Springt ins Kart und rast quer durch die Arena bis zum Mauszeiger. Wer im Weg steht, wird zur Seite geschleudert und kommt danach nur langsam wieder in Fahrt.',
        abklingzeit: 16.5, kosten: 0, reichweite: 10, ausholen: 0.15,
        bausteine: [{
          art: 'sprung', weite: 10, tempo: 14, durch: true, bisZiel: true, imKart: true,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 125, angriff: 1 },
            { art: 'stoss', richtung: 'seite', weite: 1.3, dauer: 0.6, hoch: 1.3 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'heran', weite: 9 },
      },
      r: {
        symbol: 'aufdenarm', bewegung: 'packen',
        name: 'Auf den Arm genommen', text: 'Hebt einen Gegner direkt vor sich hoch und trägt ihn bis zu zweieinhalb Sekunden durch die Gegend. Noch einmal drücken wirft ihn zum Mauszeiger. Wo er landet, sind alle betäubt.',
        abklingzeit: 90, kosten: 0, reichweite: 2.4, ausholen: 0.2,
        bausteine: [{
          art: 'packen', weite: 2.4, grad: 130, dauer: 2.5, tempo: 0.95, daneben: 5,
          wurf: {
            weite: 7, tempo: 13,
            treffer: [{ art: 'schaden', typ: 'koerper', grund: 170, angriff: 0.78 }],
            landung: {
              bild: 'bauchlandung', form: { art: 'kreis', radius: 2.4 }, verzoegerung: 0,
              treffer: [
                { art: 'schaden', typ: 'koerper', grund: 195, angriff: 1.05 },
                { art: 'zustand', zustand: 'betaeubt', dauer: 1.5 },
              ],
            },
          },
        }],
        computer: { zweck: 'umsich', weite: 2.4 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: ['Mug'],
    farbton: 128,
  },
};
