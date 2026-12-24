import type { ChampionDaten } from './typen';

/** Heißt im Spiel Janik. Die Id stammt aus der ersten Liste und bleibt, damit gespeicherte Einstellungen weiter passen. */
export const j: ChampionDaten = {
  id: 'j',
  name: 'Janik',
  status: 'freigegeben',
  titel: 'Schneller als sein Kartenglück',
  geschichte:
    'Janik läuft morgens, mittags und zum Kartenspielen. Dort verliert er meistens, und dann läuft er wieder nach Hause. '
    + 'Seine Glatze poliert der Fahrtwind, bei Sonne sieht man ihn bis ins Nachbardorf. '
    + 'Auf eine Wette lässt er sich trotzdem immer ein. Wer dagegenhält, sollte besser nicht neben der Laufstrecke stehen.',
  sprueche: [
    'Nur noch eine kleine Runde.',
    'Die nächste Hand gewinn ich. Bestimmt.',
    'Bei mir ist alles aerodynamisch.',
    'Ich lauf mich nur kurz warm.',
    'Doppelt oder nichts!',
  ],
  ausrufe: {
    start: ['Kurz einlaufen!', 'Auf die Plätze …', 'Wer hält dagegen?'],
    kill: ['Neue Bestzeit!', 'Überholt!', 'Abgehängt!'],
    gefallen: ['Seitenstechen …', 'Kurz dehnen …'],
    belebt: ['Zweite Luft!', 'Weiter geht’s, noch zehn Kilometer!'],
    sieg: ['Und jetzt auslaufen!', 'Persönliche Bestzeit!'],
    q: ['Zwischenspurt!', 'Links überholen!', 'Darf ich mal durch?'],
    w: ['Frisch poliert!', 'Sonnenbrille vergessen?', 'Bitte recht freundlich!'],
    e: ['Doppelt oder nichts!', 'Ich halt dagegen!', 'Diesmal klappt’s!'],
    r: ['LETZTE RUNDE!'],
    gewonnen: ['Gewonnen? ICH?!', 'Endlich mal ein gutes Blatt!', 'Her mit dem Einsatz!'],
    verloren: ['Schon wieder verloren …', 'Revanche!', 'Die Karten waren gezinkt!'],
    ziel: ['ZIEL!', 'Wo gibt’s die Medaille?', 'Geschafft!'],
  },
  staerke: 'Niemand läuft ihm davon. Er kommt durch jede Lücke und auch wieder heraus.',
  schwaeche: 'Hält wenig aus, und wenn er beim Wetten verliert, ist er eine Weile langsam.',
  kampf: {
    klasse: 'assassine',
    werte: {
      leben: 1470, mana: 0, manaProSekunde: 0, angriff: 80, macht: 0, angriffeProSekunde: 0.95, reichweite: 1.75,
      ruestung: 40, widerstand: 48, tempo: 4.6,
    },
    lebenJeStufe: 172,
    angriffsbewegungen: ['tritt', 'faustRechts', 'faustLinks'],
    passive: {
      art: 'laufen', name: 'Warmgelaufen', symbol: 'warmgelaufen',
      text: 'Jeder gelaufene Meter macht Janik ein bisschen schneller. Nach zehn Metern ist er warm, und sein nächster Schlag macht deutlich mehr Schaden. Danach zählt er wieder von vorn.',
      meter: 10, tempo: 0.15,
      bonus: [{ art: 'schaden', typ: 'koerper', grund: 50, angriff: 1.95 }],
    },
    faehigkeiten: {
      q: {
        symbol: 'zwischensprint', bewegung: 'sprint',
        name: 'Zwischensprint', text: 'Sprintet ein Stück nach vorn, mitten durch alle Gegner hindurch, und verletzt sie dabei. Die Meter zählen fürs Warmlaufen.',
        abklingzeit: 9, kosten: 0, reichweite: 4.8, ausholen: 0,
        bausteine: [{
          art: 'sprung', weite: 4.8, tempo: 15, durch: true, hoch: 0,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 80, angriff: 2.85 }],
        }],
        computer: { zweck: 'treffen', weite: 4.2 },
      },
      w: {
        symbol: 'spiegelglatze', bewegung: 'verneigen',
        name: 'Spiegelglatze', text: 'Senkt den Kopf und wirft das Licht mit der Glatze zurück. Wer im Strahl steht, sieht nichts mehr: Zwei Sekunden lang gehen seine Angriffe daneben.',
        abklingzeit: 13.5, kosten: 0, reichweite: 0, ausholen: 0.22,
        bausteine: [{
          art: 'flaeche', ort: 'selbst', bild: 'spiegelglatze', form: { art: 'kegel', radius: 5.5, grad: 55 }, verzoegerung: 0,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 115, angriff: 1.1 },
            { art: 'zustand', zustand: 'geblendet', dauer: 2 },
          ],
        }],
        computer: { zweck: 'umsich', weite: 4 },
      },
      e: {
        symbol: 'wette', bewegung: 'karte',
        name: 'Doppelt oder nichts', text: 'Wirft einem Gegner eine Karte hin und wettet, dass er innerhalb von vier Sekunden fällt. Gewinnt Janik, sind Q und E sofort wieder bereit. Verliert er, wird er für anderthalb Sekunden langsamer. Meistens verliert er.',
        abklingzeit: 13.5, kosten: 0, reichweite: 6.5, ausholen: 0.16,
        bausteine: [{
          art: 'geschoss', bild: 'wettkarte', tempo: 18, radius: 0.4, reichweite: 6.5,
          treffer: [
            // Erst wetten, dann treffen: So zählt es auch, wenn schon die Karte reicht
            {
              art: 'wette', zeichen: 'wette', dauer: 4,
              gewinn: [{ art: 'abkuehlen', anteil: 1, nur: ['q', 'e'] }],
              verlust: [{ art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.3 }],
            },
            { art: 'schaden', typ: 'koerper', grund: 95, angriff: 1.9 },
          ],
        }],
        computer: { zweck: 'wetten', weite: 5.8 },
      },
      r: {
        symbol: 'schlussrunde', bewegung: 'startschuss',
        name: 'Schlussrunde', text: 'Die letzte Runde läuft! Fünf Sekunden lang wird Janik immer schneller. Jeder Gegner, an dem er dicht vorbeiläuft, wird überrundet und verletzt, auch mehrmals. Am Ende reißt er das Zielband und trifft alle um sich herum.',
        abklingzeit: 90, kosten: 0, reichweite: 0, ausholen: 0.2,
        bausteine: [{
          art: 'runde', dauer: 5, tempo: { von: 0.3, bis: 0.9 }, radius: 1.7, pause: 0.8,
          treffer: [{ art: 'schaden', typ: 'koerper', grund: 70, angriff: 1.1 }],
          ziel: {
            bild: 'zielband', form: { art: 'kreis', radius: 2.8 }, verzoegerung: 0,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 200, angriff: 1.75 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.5 },
            ],
          },
        }],
        computer: { zweck: 'umsich', weite: 6.5 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 168,
  },
};
