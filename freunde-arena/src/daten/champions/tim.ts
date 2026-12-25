import type { ChampionDaten } from './typen';

export const tim: ChampionDaten = {
  id: 'tim',
  name: 'Tim München Master',
  status: 'freigegeben',
  titel: 'Der Charmeur mit Fensterplatz',
  geschichte:
    'Tims Reisepass hat mehr Stempel als ein Postamt, und sein Koffer wiegt immer zwei Kilo zu viel. '
    + 'Er kommt mit Locken, Schnauzer und Freundschaftsbändern, zwinkert einmal in die Runde und ist schon wieder am Flughafen, bevor jemand nach seiner Nummer fragt. '
    + 'Wer bei drei nicht auf dem Baum ist, läuft ihm hinterher.',
  sprueche: [
    'Ich bin nur auf der Durchreise.',
    'Eins, zwei … na, wer steht da noch?',
    'Der Koffer ist Handgepäck. Ehrlich.',
    'Schick mir eine Postkarte!',
    'Die Locken sind echt, der Schnauzer auch.',
  ],
  ausrufe: {
    start: ['Boarding ist offen!', 'Neuer Ort, neues Glück.', 'Na, wen haben wir denn da?'],
    kill: ['Ich ruf dich an. Vielleicht.', 'Schöne Grüße aus dem Urlaub!', 'Und weiter zum nächsten Ziel.'],
    gefallen: ['Anschlussflug verpasst …', 'Nicht die Locken!'],
    belebt: ['Umgebucht. Weiter gehts!', 'Zweiter Aufruf für Tim!'],
    sieg: ['Souvenir gefällig?', 'Tschüss, ihr Lieben!'],
    q: ['Das sind höchstens 23 Kilo!', 'Fang mal kurz.', 'Vorsicht, Gepäck!'],
    w: ['Na, du?', 'Zwinker.', 'Kommst du mit?'],
    e: ['Last Minute!', 'Letzter Aufruf!', 'Fensterplatz, bitte.'],
    r: ['Bei drei auf dem Baum!'],
    stempel: ['Noch ein Stempel!', 'Da war ich auch schon.', 'Schöne Gegend hier.'],
  },
  betoerttexte: ['Warte auf mich!', 'Diese Locken …', 'Nimmst du mich mit?', 'Was für ein Schnauzer!', 'Ruf mich an!', 'Ich trag den Koffer!'],
  staerke: 'Wird mit jedem Stempel im Reisepass schneller und kann Gegner zu sich zwinkern. Kommt über jede Mauer weg.',
  schwaeche: 'Braucht ein paar Treffer, bis er in Fahrt ist. Wer schnell genug im Gebüsch steht, lacht über seine Ultimate.',
  kampf: {
    klasse: 'schuetze',
    werte: {
      leben: 1830, mana: 0, manaProSekunde: 0, angriff: 94, macht: 0, angriffeProSekunde: 0.95, reichweite: 5.9,
      ruestung: 22, widerstand: 30, tempo: 4.2,
    },
    lebenJeStufe: 104,
    angriffsbewegungen: ['kusshand', 'kussschwung'],
    angriffsbild: 'kussmund',
    passive: {
      art: 'stempel', name: 'Reisepass', symbol: 'reisepass',
      text: 'Für jeden Gegner, den Tim in einem Kampf zum ersten Mal trifft, bekommt er einen Stempel, fürs Besiegen noch einen. Jeder Stempel macht ihn bis zum Ende des Kampfes schneller, beim Laufen und beim Angreifen. Höchstens vier Stempel.',
      tempo: 0.03, angriffstempo: 0.025, hoechstens: 4,
    },
    faehigkeiten: {
      q: {
        symbol: 'uebergepaeck', bewegung: 'kofferwurf',
        name: 'Übergepäck', text: 'Wirft seinen viel zu vollen Koffer. Beim ersten Gegner oder am Ende des Flugs platzt er auf. Alle ringsum bekommen Hemden, Socken und Schaden ab, Gegner mit viel Leben etwas mehr, und werden kurz langsamer.',
        abklingzeit: 11.5, kosten: 0, reichweite: 8.5, ausholen: 0.3,
        bausteine: [{
          art: 'geschoss', bild: 'koffer', tempo: 15, radius: 0.45, reichweite: 8.5, treffer: [],
          platzt: {
            bild: 'klamotten', form: { art: 'kreis', radius: 2.3 }, verzoegerung: 0,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 235, angriff: 0.37, zielleben: 0.01 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.4 },
            ],
          },
        }],
        computer: { zweck: 'treffen', weite: 8.5 },
      },
      w: {
        symbol: 'augenzwinkern', bewegung: 'zwinkern',
        name: 'Augenzwinkern', text: 'Zwinkert in eine Richtung. Wen es zuerst trifft, der läuft ihm gut anderthalb Sekunden lang entgegen und kann sonst nichts tun.',
        abklingzeit: 18, kosten: 0, reichweite: 7.5, ausholen: 0.25,
        bausteine: [{
          art: 'geschoss', bild: 'zwinkerherz', tempo: 15, radius: 0.4, reichweite: 7.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 135, angriff: 0.33 },
            { art: 'zustand', zustand: 'betoert', dauer: 1.7 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 7 },
      },
      e: {
        symbol: 'lastminute', bewegung: 'lastminute',
        name: 'Last Minute', text: 'Bucht spontan einen kurzen Flug, auch über Mauern. Nach der Landung greift er einige Sekunden schneller an.',
        abklingzeit: 20.5, kosten: 0, reichweite: 5, ausholen: 0,
        bausteine: [
          { art: 'sprung', weite: 5, tempo: 11, ueberMauern: true, bisZiel: true, hoch: 1.7 },
          { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'angriffstempo', dauer: 4, staerke: 0.3 }] },
        ],
        computer: { zweck: 'weg', weite: 3 },
      },
      r: {
        symbol: 'baum', bewegung: 'zaehlen',
        name: 'Bei drei auf dem Baum!', text: 'Zeigt auf eine Stelle und zählt laut bis drei. Bei eins und zwei wird langsamer, wer im Kreis steht. Wer bei drei noch da ist, wird schwer getroffen und läuft ihm nach. Im Gebüsch ist man davor sicher.',
        abklingzeit: 110, kosten: 0, reichweite: 7.5, ausholen: 0.3,
        bausteine: [{
          art: 'flaeche', ort: 'ziel', bild: 'baum', form: { art: 'kreis', radius: 4.2 }, verzoegerung: 0.6, wellen: 3, abstand: 0.6,
          gebueschSchuetzt: true, nurLebend: true,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 70, angriff: 0.17 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 0.7, staerke: 0.35 },
          ],
          zuletzt: [
            { art: 'schaden', typ: 'koerper', grund: 365, angriff: 0.56 },
            { art: 'zustand', zustand: 'betoert', dauer: 2 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 8 },
      },
    },
  },
  figur: {
    grundfigur: 'ritter',
    zubehoer: [],
    farbton: 328,
  },
};
