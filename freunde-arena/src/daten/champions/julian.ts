import type { ChampionDaten } from './typen';

export const julian: ChampionDaten = {
  id: 'julian',
  name: 'Julian',
  status: 'vorschlag',
  titel: 'Das Schlitzohr am Kartentisch',
  geschichte:
    'Wenn Julian mischt, hebt der ganze Tisch sofort ab, und trotzdem hat er am Ende die besten Karten. '
    + 'Er kennt jeden Trick, auf dem Squash-Court genauso wie in der Steuererklärung. '
    + 'Wer ihm dabei auf die Finger schauen will, sitzt fünf Minuten später in einem seiner Workshops.',
  sprueche: [
    'Ich hab nicht gemischt, ich hab sortiert.',
    'Das steht so in Zeile 47.',
    'Schau mir ruhig auf die Finger. Auf die andere Hand!',
    'Stellt euch alle mal kurz vor. Mit Lieblingsfarbe.',
    'Bei Zwanzig ab verliert immer der, der gibt. Also gib du.',
  ],
  ausrufe: {
    start: ['Wer gibt?', 'Ich misch nur kurz.', 'Heute alles ehrlich. Fast.'],
    kill: ['Und raus bist du!', 'Kann ich das absetzen?', 'Stich!'],
    gefallen: ['Wer hat da gemischt?', 'Ich lege Einspruch ein!'],
    belebt: ['Einspruch stattgegeben!', 'Neue Runde, neue Karten.'],
    sieg: ['Reine Glückssache. Wirklich.', 'Alles sauber abgerechnet!'],
    q: ['Über die Bande!', 'Der kommt zurück!', 'Achtung, Rückwand!'],
    w: ['Hoppla, falsch gegeben.', 'Ich geb schon mal.', 'Drei für dich.'],
    e: ['Das hol ich mir zurück.', 'Belege hab ich alle.', 'Zeile 47!'],
    r: ['Pflichttermin! Alle in den Stuhlkreis!'],
    gezinkt: ['Ass im Ärmel!', 'Oh, was haben wir denn da?', 'Reiner Zufall.'],
  },
  stummtexte: ['Dürfen wir gehen?', 'Noch ein Flipchart?', 'Ich hab noch einen Anschlusstermin.', 'Das ist doch Zeitverschwendung.', 'Gibt es Kekse?'],
  staerke: 'Zwischen Mauern ist sein Ball überall. Wer ihm zu nahe kommt, hat plötzlich alle drei Karten.',
  schwaeche: 'Auf freiem Feld springt nichts ab. Ist die Erstattung verbraucht, kommt er kaum weg.',
  kampf: {
    klasse: 'magier',
    werte: {
      leben: 1480, mana: 420, manaProSekunde: 12, angriff: 52, macht: 90, angriffeProSekunde: 0.72, reichweite: 5.3,
      ruestung: 24, widerstand: 32, tempo: 4.1,
    },
    angriffsbild: 'squashball',
    angriffsbewegungen: ['squash'],
    passive: {
      art: 'gezinkt', name: 'Ass im Ärmel', symbol: 'aermel-ass',
      text: 'Jede vierte Fähigkeit ist gezinkt. Sie kostet kein Mana und wirkt deutlich stärker.',
      n: 4, mehr: 0.5,
    },
    faehigkeiten: {
      q: {
        symbol: 'squashball', bewegung: 'schmettern',
        name: 'Squashball', text: 'Schlägt den Ball geradeaus auf den ersten Gegner. Von Mauern springt er bis zu dreimal ab, fliegt weiter und macht jedes Mal mehr Schaden.',
        abklingzeit: 4, kosten: 45, reichweite: 9, ausholen: 0.22,
        bausteine: [{
          art: 'geschoss', bild: 'bandenball', tempo: 15, radius: 0.32, reichweite: 9,
          prallt: { mal: 3, mehr: 0.35, weite: 7 },
          treffer: [{ art: 'schaden', typ: 'magie', grund: 145, macht: 0.8 }],
        }],
        computer: { zweck: 'treffen', weite: 8 },
      },
      w: {
        symbol: 'drei-karten', bewegung: 'austeilen',
        name: 'Falsch gegeben', text: 'Teilt drei Karten im Fächer aus. Jede bremst, wen sie trifft. Bekommt ein Gegner alle drei ab, ist er betäubt.',
        abklingzeit: 9, kosten: 55, reichweite: 6.5, ausholen: 0.2,
        bausteine: [{
          art: 'geschoss', bild: 'spielkarte-20ab', tempo: 15, radius: 0.32, reichweite: 6.5, anzahl: 3, faecher: 26,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 70, macht: 0.35 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.3 },
          ],
          alleAufEinen: [{ art: 'zustand', zustand: 'betaeubt', dauer: 1.1 }],
        }],
        computer: { zweck: 'treffen', weite: 4 },
      },
      e: {
        symbol: 'steuerbescheid',
        name: 'Steuererstattung', text: 'Reicht alle Belege ein: Julian bekommt einen Teil des Lebens zurück, das er in den letzten vier Sekunden verloren hat, und setzt sich ein Stück ab.',
        abklingzeit: 13, kosten: 50, reichweite: 4, ausholen: 0,
        bausteine: [
          { art: 'erstattung', dauer: 4, anteil: 0.45 },
          { art: 'sprung', weite: 4, tempo: 13, bisZiel: true },
        ],
        computer: { zweck: 'weg', weite: 4 },
      },
      r: {
        symbol: 'stuhlkreis', bewegung: 'vortragen',
        name: 'Pflichtworkshop', text: 'Stellt einen Stuhlkreis auf und fängt an zu moderieren. Gegner darin kommen nur langsam voran und können Q, W, E und R nicht benutzen, solange sie drinsitzen.',
        abklingzeit: 48, kosten: 90, reichweite: 8, ausholen: 0.4,
        bausteine: [{
          art: 'flaeche', ort: 'ziel', bild: 'stuhlkreis', form: { art: 'kreis', radius: 3.3 }, verzoegerung: 0.65, wellen: 7, abstand: 0.5,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 50, macht: 0.3 },
            { art: 'zustand', zustand: 'stumm', dauer: 0.7 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 0.7, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 7.5 },
      },
    },
  },
  figur: {
    grundfigur: 'magier',
    zubehoer: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'],
    farbton: 101,
  },
};
