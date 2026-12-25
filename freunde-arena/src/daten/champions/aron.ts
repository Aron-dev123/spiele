import type { ChampionDaten } from './typen';

export const aron: ChampionDaten = {
  id: 'aron',
  name: 'Aron',
  status: 'freigegeben',
  titel: 'Magier auf Pump',
  geschichte:
    'Aron wollte nie Magier werden. Er wollte eigentlich gar nichts werden, jedenfalls nicht vor Mittag. '
    + 'Dann bekam er seinen ersten Gelbschein, und seitdem reicht er einen nach dem anderen ein. Die freien Tage steckt er in seinen Spanischkurs. '
    + 'Sein Geldbeutel ist weiterhin leer, aber irgendwer in der Arena hat immer Kleingeld.',
  sprueche: [
    'Haste mal ’nen Euro?',
    'Arbeiten? Ich? Heute?',
    'Mañana, mañana.',
    'Ich zahl’s dir zurück. Wirklich.',
    'Letzter? Ich hab halt länger was vom Kart.',
  ],
  ausrufe: {
    start: ['Haste mal ’nen Euro?', 'Müssen wir das heute machen?', '¡Vamos! … glaub ich.'],
    kill: ['Und wer zahlt jetzt?', '¡Hasta luego!', 'Puh. Das war ja fast Arbeit.'],
    gefallen: ['Ich mach kurz Siesta …', 'Weckt mich zum Essen.'],
    belebt: ['Fünf Minuten noch.', 'Wer hat mich geweckt?'],
    sieg: ['Feierabend! Wer gibt einen aus?', '¡Salud!'],
    q: ['Ist abgestempelt!', 'Ich reich das mal ein.', 'Montag? Eher nicht.'],
    w: ['Ich zahl’s dir zurück. Wirklich.', 'Nur geliehen!', 'Haste mal ’nen Euro?'],
    e: ['Überholen verboten!', 'Ich hab halt länger was vom Kart.', 'Schneller geht’s nicht.'],
    r: ['¡Solo español!'],
    pause: ['Mañana, mañana.', 'Erst mal eine drehen.', 'Pause steht mir zu.'],
    leer: ['Du hast ja selber nix.', 'Auch pleite?'],
    voll: ['Die ganze Woche frei!', 'Ich kann jetzt Spanisch. Fast.'],
  },
  woerter: {
    gesammelt: [
      'Krankgeschrieben!', '1 Tag frei', 'Bis Freitag!', 'Folgeschein', 'Mit Stempel!', 'Gute Besserung!', 'Rückwirkend!', 'Verlängert!', 'Durchschlag für dich', 'Bettruhe',
    ],
    flaeche: ['¿Qué?', '¡Vamos!', 'mañana', '¿Cachai?', 'cerveza', '¡Salud!', 'al tiro', 'la cuenta', '¡Oye!', 'dinero', 'trabajo', 'más lento'],
  },
  betaeubungszeichen: 'fragezeichen',
  staerke: 'Kontrolliert große Flächen und bremst jeden aus, der ihm hinterherläuft.',
  schwaeche: 'Langsam und schnell am Boden, wenn jemand bei ihm ankommt.',
  kampf: {
    klasse: 'magier',
    werte: {
      leben: 1280, mana: 420, manaProSekunde: 12, angriff: 80, macht: 85, angriffeProSekunde: 0.72, reichweite: 5.5,
      ruestung: 20, widerstand: 32, tempo: 4.0,
    },
    lebenJeStufe: 211,
    angriffsbild: 'jonglierball',
    angriffsbewegungen: ['ballwurf'],
    passive: {
      art: 'pause', name: 'Erst mal Pause', symbol: 'pause',
      text: 'Wenn du zwei Sekunden lang weder angreifst noch zauberst, jongliert Aron erst einmal, Zigarette im Mundwinkel. Bis zur nächsten Tat füllt sich sein Mana viel schneller, und er bekommt jede Sekunde 5 Prozent seines Lebens zurück.',
      nach: 2, manaProSekunde: 45, leben: 0.05, geraucht: true,
    },
    faehigkeiten: {
      q: {
        symbol: 'gelbschein', bewegung: 'karte',
        name: 'Gelbschein', text: 'Reicht seinen Krankenschein ein: Der gelbe Zettel fliegt auf den ersten Gegner in der Richtung. Jeder Treffer bringt Aron einen freien Tag, an dem er Spanisch lernt. Das verlängert die nächste Ultimate, bis zu fünfmal.',
        abklingzeit: 5.5, kosten: 55, reichweite: 9.5, ausholen: 0.2,
        bausteine: [{
          art: 'geschoss', bild: 'gelbschein', tempo: 15, radius: 0.5, reichweite: 9.5,
          treffer: [{ art: 'schaden', typ: 'magie', grund: 180, macht: 1.32 }, { art: 'sammeln', hoechstens: 5 }],
        }],
        computer: { zweck: 'treffen', weite: 8.5 },
      },
      w: {
        symbol: 'muenzen', bewegung: 'griff',
        name: 'Schnorren', text: 'Greift dem ersten Gegner in die Tasche und klaut ihm Mana und Tempo. Aron wird schneller und bekommt einen Schild.',
        abklingzeit: 12, kosten: 50, reichweite: 5.5, ausholen: 0.18,
        bausteine: [{
          art: 'geschoss', bild: 'hand', tempo: 16, radius: 0.5, reichweite: 5.5,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 140, macht: 1.1 },
            { art: 'manaraub', menge: 80 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 2, staerke: 0.4 },
          ],
          jeTreffer: [
            { art: 'zustand', zustand: 'schild', dauer: 4, staerke: 385 },
            { art: 'zustand', zustand: 'schneller', dauer: 2, staerke: 0.3 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 5 },
      },
      e: {
        symbol: 'kart',
        name: 'Rote Laterne', text: 'Aron steigt für drei Sekunden ins Kart. Er ist damit kein bisschen schneller als zu Fuß, aber hinter ihm entsteht ein Stau, in dem Gegner fast stehen bleiben.',
        abklingzeit: 18, kosten: 60, reichweite: 0, ausholen: 0,
        bausteine: [{
          art: 'spur', dauer: 3, alleMeter: 1.1,
          flaeche: {
            bild: 'stau', form: { art: 'kreis', radius: 1.35 }, verzoegerung: 0.05, wellen: 9, abstand: 0.3,
            treffer: [{ art: 'zustand', zustand: 'verlangsamt', dauer: 0.5, staerke: 0.7 }],
          },
        }],
        computer: { zweck: 'weg', weite: 4 },
      },
      r: {
        symbol: 'spanisch', bewegung: 'rede',
        name: '¡Solo español!', text: 'In einem großen Kreis redet Aron nur noch Spanisch. Gegner verstehen kein Wort und werden langsamer. Am Ende sind sie betäubt, für jeden freien Tag aus den Gelbscheinen etwas länger.',
        abklingzeit: 80, kosten: 90, reichweite: 7.5, ausholen: 0.4, verbrauchtVorrat: true,
        bausteine: [{
          art: 'flaeche', ort: 'ziel', bild: 'spanisch', form: { art: 'kreis', radius: 3.6 }, verzoegerung: 0.6, wellen: 5, abstand: 0.4,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 75, macht: 0.47 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 0.6, staerke: 0.5 },
          ],
          zuletzt: [{ art: 'zustand', zustand: 'betaeubt', dauer: 1.25, jeVorrat: 0.25 }],
        }],
        computer: { zweck: 'treffen', weite: 7.5 },
      },
    },
  },
  figur: {
    grundfigur: 'magier',
    zubehoer: ['Spellbook_open', 'Mage_Cape'],
    farbton: 350,
  },
};
