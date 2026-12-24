import type { ChampionDaten } from './typen';

/** Heißt im Spiel Kusi. Die Id stammt aus der ersten Liste und bleibt, damit gespeicherte Einstellungen weiter passen. */
export const meggl: ChampionDaten = {
  id: 'meggl',
  name: 'Kusi',
  status: 'freigegeben',
  titel: 'Der Dickschädel vom Calisthenics-Park',
  geschichte:
    'Kusi macht mehr Klimmzüge vor dem Frühstück als andere im ganzen Jahr. Sein Kopf passt durch keine normale Tür, dafür durch jede Mauer. '
    + 'Er arbeitet im Homeoffice, das sieht jeder, denn sein Laptop ist ja an. '
    + 'Die Wohnung blitzt, die Sonnenbrille sitzt, und nur eine Person in der Arena hat mehr zu sagen als er. Die ruft gleich an.',
  sprueche: [
    'Mit dem Kopf durch die Wand? Welche Wand?',
    'Einer geht noch. Klimmzug, meine ich.',
    'Ich bin im Homeoffice, siehst du doch.',
    'Schuhe aus, ich hab gerade gewischt!',
    'Moment, Leonie ruft an.',
  ],
  ausrufe: {
    start: ['Erst aufwärmen, dann aufwischen.', 'Der Kopf ist warm!', 'Schuhe aus!'],
    kill: ['Sauber!', 'Und die nächste Wiederholung!', 'Blitzblank.'],
    gefallen: ['Nur kurz die Augen zu …', 'Netz weg …'],
    belebt: ['Bin wieder online!', 'Satz zwei!'],
    sieg: ['Feierabend!', 'So, und wer putzt das jetzt?'],
    q: ['Und hoch!', 'Letzte Wiederholung!', 'Beine zusammen!'],
    w: ['Schuhe aus!', 'Hier wird jetzt geputzt!', 'Da war noch ein Fleck.'],
    e: ['Bin im Meeting!', 'Ich mach das vom Homeoffice aus.', 'Kamera bleibt aus.'],
    r: ['Leonie ruft an: ab nach Hause!'],
    kopfnuss: ['Dickschädel!', 'Kopfsache.'],
    enttarnt: ['Falscher Kusi!', 'Der war nur zugeschaltet.'],
  },
  heimtexte: ['Bin unterwegs …', 'Ja, Schatz!', 'Komme ja schon!', 'Nur noch die Runde …', 'Müll? Mach ich!', 'Fünf Minuten!', 'Hab’s nicht vergessen!'],
  staerke: 'Kommt an jeden heran, wischt Bremsen und Feuer weg und schickt ganze Teams nach Hause.',
  schwaeche: 'Sein Kopf schaut aus jedem Gebüsch, verstecken kann er sich dort nicht.',
  kampf: {
    klasse: 'kaempfer',
    ragtHeraus: true,
    werte: {
      leben: 1840, mana: 0, manaProSekunde: 0, angriff: 87, macht: 0, angriffeProSekunde: 0.92, reichweite: 1.8,
      ruestung: 34, widerstand: 46, tempo: 4.4,
    },
    lebenJeStufe: 144,
    angriffsbewegungen: ['faustRechts', 'faustLinks'],
    passive: {
      art: 'jederNte', name: 'Dickschädel', symbol: 'dickschaedel',
      text: 'Jeder vierte Schlag ist eine Kopfnuss, die kurz betäubt und mehr Schaden macht, umso mehr, je mehr Leben der Gegner insgesamt hat. Der große Kopf hat einen Haken: Er schaut aus jedem Gebüsch heraus, und Gegner sehen Kusi dort.',
      n: 4, bewegung: 'kopfnuss',
      bonus: [{ art: 'schaden', typ: 'koerper', grund: 24, angriff: 1.25, zielleben: 0.052 }, { art: 'zustand', zustand: 'betaeubt', dauer: 0.9 }],
    },
    faehigkeiten: {
      q: {
        symbol: 'muscleup', bewegung: 'klimmzug',
        name: 'Muscle-up', text: 'Zieht sich an einer Stange nach vorn und landet mit beiden Füßen auf dem ersten Gegner im Weg. Der kommt danach nur langsam wieder in Schwung.',
        abklingzeit: 11, kosten: 0, reichweite: 5.6, ausholen: 0.2,
        bausteine: [{
          art: 'sprung', weite: 5.6, tempo: 13.5, hoch: 1.5,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 155, angriff: 2.45 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.4 },
          ],
        }],
        computer: { zweck: 'heran', weite: 5.4 },
      },
      w: {
        symbol: 'grossputz', bewegung: 'wischen',
        name: 'Großputz', text: 'Wischt mit dem Mopp einmal rundherum. Gegner bekommen den nassen Lappen ab. Kusi und sein Partner sind danach wie neu: Was sie bremst, festhält oder verbrennt, ist weg, und beide laufen kurz schneller.',
        abklingzeit: 12, kosten: 0, reichweite: 0, ausholen: 0.15,
        bausteine: [
          {
            art: 'flaeche', ort: 'mitgehend', bild: 'putzen', form: { art: 'kreis', radius: 2.7 }, verzoegerung: 0,
            treffer: [{ art: 'schaden', typ: 'koerper', grund: 120, angriff: 1.6 }],
          },
          { art: 'selbst', wirkungen: [{ art: 'reinigen' }, { art: 'zustand', zustand: 'schneller', dauer: 1.6, staerke: 0.22 }] },
          { art: 'partner', radius: 5, wirkungen: [{ art: 'reinigen' }, { art: 'zustand', zustand: 'schneller', dauer: 1.6, staerke: 0.22 }] },
        ],
        computer: { zweck: 'putzen', weite: 2.5 },
      },
      e: {
        symbol: 'homeoffice', bewegung: 'aufklappen',
        name: 'Homeoffice', text: 'Klappt den Laptop auf und ist angeblich im Meeting. Ein Doppelgänger bleibt sitzen und fängt Treffer ab, der echte Kusi ist derweil unsichtbar unterwegs, bis er zuschlägt oder etwas einsetzt.',
        abklingzeit: 20.5, kosten: 0, reichweite: 0, ausholen: 0.1,
        bausteine: [
          { art: 'attrappe', dauer: 3.5, treffer: 3 },
          { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'getarnt', dauer: 2.2 }, { art: 'zustand', zustand: 'schneller', dauer: 2.2, staerke: 0.2 }] },
        ],
        computer: { zweck: 'tarnen', weite: 9 },
      },
      r: {
        symbol: 'anruf', bewegung: 'telefonieren',
        name: 'Leonie ruft an: ab nach Hause!', text: 'Das Handy klingelt, Kusi hält es allen vor sich hin. Wen der Anruf erwischt, der läuft zwei Sekunden lang brav nach Hause zu seinem Startplatz und kann solange weder angreifen noch zaubern.',
        abklingzeit: 105, kosten: 0, reichweite: 0, ausholen: 0.5,
        bausteine: [{
          art: 'flaeche', ort: 'selbst', bild: 'anruf', form: { art: 'kegel', radius: 6.2, grad: 80 }, verzoegerung: 0,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 605, angriff: 4.35 },
            { art: 'zustand', zustand: 'heimwaerts', dauer: 2 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 5.2 },
      },
    },
  },
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 72,
  },
};
