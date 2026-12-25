import type { ChampionDaten } from './typen';

export const heiko: ChampionDaten = {
  id: 'heiko',
  name: 'Heiko',
  status: 'freigegeben',
  titel: 'Der Turner am Tresen',
  geschichte:
    'Heiko kennt zwei Gänge: Turnhalle und Tresen. '
    + 'Nachmittags hängt er in den Ringen, abends ist sein Glas leer, bevor die anderen angestoßen haben. '
    + 'Muskelkater hat er nie. Einen anderen schon mal.',
  sprueche: [
    'Erst ans Reck, dann an die Theke.',
    'Haltungsnote zehn. In beidem.',
    'Dehnen ist wichtig. Vor allem den Abend.',
    'Noch ein Satz oder noch ein Bier? Ja.',
    'Mein Glas hat ein Loch. Oben.',
  ],
  ausrufe: {
    start: ['Fertig aufgewärmt!', 'Magnesia sitzt.', 'Erst Sport, dann Bier!'],
    kill: ['Sauberer Abgang!', 'Haltungsnote zehn!', 'Darauf einen!'],
    gefallen: ['Das gibt Punktabzug …', 'Wer trinkt jetzt mein Bier?'],
    belebt: ['Zweiter Durchgang!', 'Kurz gedehnt, weiter gehts!'],
    sieg: ['Gold! Und eine Runde für alle!', 'Siegerehrung ist an der Bar.'],
    q: ['Hopp!', 'Flickflack!', 'Platz da, hier wird geturnt!'],
    w: ['Auf ex!', 'Schon leer.', 'War da was drin?'],
    e: ['Kreuzhang!', 'Und halten …'],
    r: ['Riesenfelge!', 'Achtung, Abgang!'],
    extrem: ['Ausgleichssport!', 'Vom Reck an die Theke!', 'Zwei Extreme, ein Heiko!'],
    prosit: ['Prost!', 'Wohl bekomms!', 'Der saß!'],
  },
  staerke: 'Wirbelt durch Gegner hindurch, steckt nach dem Bier viel ein und lässt sich in den Ringen von nichts stoppen. Wer Sport und Bier abwechselt, trifft härter.',
  schwaeche: 'Zweimal Sport hintereinander bringt keinen Zuschlag. Beim Schwungholen am Reck kann man ihn unterbrechen.',
  kampf: {
    klasse: 'kaempfer',
    werte: {
      leben: 1540, mana: 0, manaProSekunde: 0, angriff: 67, macht: 0, angriffeProSekunde: 0.92, reichweite: 1.8,
      ruestung: 34, widerstand: 46, tempo: 4.4,
    },
    lebenJeStufe: 58,
    angriffsbewegungen: ['turnfaust', 'turnkick'],
    passive: {
      art: 'extreme', name: 'Zwei Extreme', symbol: 'extreme',
      text: 'Q, E und R sind Sport, W ist Bier. Wer innerhalb von acht Sekunden vom einen zum anderen wechselt, dessen Fähigkeit wirkt 30 % stärker.',
      seiten: ['Sport', 'Bier'], zweite: ['w'], dauer: 8, mehr: 0.3,
    },
    faehigkeiten: {
      q: {
        symbol: 'flickflack', bewegung: 'flickflack',
        name: 'Flickflack', text: 'Schlägt Flickflacks geradeaus, mitten durch die Gegner hindurch. Wer im Weg steht, wird getroffen.',
        abklingzeit: 12.5, kosten: 0, reichweite: 5, ausholen: 0.1,
        bausteine: [{
          art: 'sprung', weite: 5, tempo: 11, durch: true, hoch: 0.7,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 19, angriff: 4.7 }],
        }],
        computer: { zweck: 'treffen', weite: 4.6 },
      },
      w: {
        symbol: 'aufex', bewegung: 'aufex',
        name: 'Auf ex', text: 'Trinkt sein Glas in einem Zug leer. Drei Sekunden lang kommt nur die Hälfte vom Schaden an, und der nächste Schlag kommt sofort und sitzt richtig: Er macht mehr Schaden, umso mehr, je mehr Leben der Gegner hat, und bremst ihn.',
        abklingzeit: 17, kosten: 0, reichweite: 0, ausholen: 0.3,
        bausteine: [
          { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'abwehr', dauer: 3, staerke: 0.5 }] },
          {
            art: 'schlag', dauer: 5, bewegung: 'prosit',
            bonus: [
              { art: 'schaden', typ: 'koerper', grund: 10, angriff: 3.1, zielleben: 0.195 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.4 },
            ],
          },
        ],
        computer: { zweck: 'umsich', weite: 2.6 },
      },
      e: {
        symbol: 'kreuzhang', bewegung: 'kreuzhang',
        name: 'Kreuzhang', text: 'Hängt eine Sekunde lang in den Ringen, und nichts bringt ihn aus dem Gleichgewicht. Beim Abgang stößt er alle ringsum weg.',
        abklingzeit: 22.5, kosten: 0, reichweite: 0, ausholen: 0.05,
        bausteine: [
          { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'unaufhaltsam', dauer: 1.05 }] },
          {
            art: 'sprung', weite: 0, tempo: 10, dauer: 1, hoch: 1.5,
            landung: {
              bild: 'ringstoss', form: { art: 'kreis', radius: 3.2 }, verzoegerung: 0,
              treffer: [
                { art: 'schaden', typ: 'koerper', grund: 27, angriff: 5.3 },
                { art: 'stoss', richtung: 'weg', weite: 2.6, dauer: 0.6, hoch: 1.3 },
              ],
            },
          },
        ],
        computer: { zweck: 'umsich', weite: 2.6 },
      },
      r: {
        symbol: 'riesenfelge', bewegung: 'riesenfelge',
        name: 'Riesenfelge', text: 'Schwingt sich am Reck einmal ganz herum, lässt los und fliegt ins Getümmel, auch über Mauern. Wo er landet, sind alle betäubt.',
        abklingzeit: 125, kosten: 0, reichweite: 9, ausholen: 0.75,
        bausteine: [{
          art: 'sprung', weite: 9, tempo: 13, ueberMauern: true, hoch: 3.6,
          landung: {
            bild: 'abgang', form: { art: 'kreis', radius: 3 }, verzoegerung: 0,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 215, angriff: 9.75 },
              { art: 'zustand', zustand: 'betaeubt', dauer: 1.5 },
            ],
          },
        }],
        computer: { zweck: 'heran', weite: 8.5 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 352,
  },
};
