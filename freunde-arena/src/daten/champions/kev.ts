import type { ChampionDaten } from './typen';

export const kev: ChampionDaten = {
  id: 'kev',
  name: 'Kev',
  status: 'freigegeben',
  titel: 'Der Langschläfer',
  geschichte:
    'Kev verschläft alles außer dem Raid am Abend. '
    + 'Sein Umhang mit Sternen und Streifen ist tagsüber Umhang und den Rest der Zeit Decke. '
    + 'Wer ihn aus der Ruhe bringen will, sollte sich hinten anstellen. Dort wird geschnarcht.',
  sprueche: [
    'Ich schlafe nicht. Ich lade.',
    'Fünf Minuten noch.',
    'Weck mich, wenn es ernst wird.',
    'Mein Schnauzer schläft auch.',
    'Schnarchen ist nur lautes Entspannen.',
  ],
  ausrufe: {
    start: ['Ist schon Morgen?', 'Kurz noch strecken …', 'Wer hat das Licht angemacht?'],
    kill: ['Gute Nacht!', 'Schlaf schön.', 'Und Ruhe ist.'],
    gefallen: ['Endlich liegen …', 'Nur kurz die Augen zu …'],
    belebt: ['Na gut, ich steh ja auf.', 'Das war kein ganzer Schlaf.'],
    sieg: ['Fertig? Dann ab ins Bett.', 'Im Schlaf gewonnen!'],
    q: ['Platz da, ich leg mich hin!', 'Bauchlandung!'],
    w: ['Chrrrrr …', 'Chrrr … püüüh …'],
    e: ['Fünf Minuten noch!', 'Decke zu, Welt aus.'],
    r: ['Ich mach mal kurz die Augen zu.', 'Bitte nicht stören.'],
    aufwachen: ['WER WAR DAS?!', 'Ich hatte gerade so schön geträumt!', 'Könnt ihr das nicht leiser?!'],
    ruhig: ['Mir doch egal.', 'War was?', 'Nur die Ruhe.'],
  },
  spritzer: 'daunen',
  staerke: 'Hält viel aus und ist kaum aus der Ruhe zu bringen: Die erste Betäubung prallt einfach ab. Wer neben ihm steht, wenn er aufwacht, bereut es.',
  schwaeche: 'Langsam, und im Tiefschlaf drei Sekunden an einem Fleck. Wer rechtzeitig weggeht, bekommt vom Aufwachen nichts ab.',
  kampf: {
    klasse: 'tank',
    werte: {
      leben: 3050, mana: 0, manaProSekunde: 0, angriff: 77, macht: 0, angriffeProSekunde: 0.64, reichweite: 1.9,
      ruestung: 32, widerstand: 54, tempo: 4.1,
    },
    lebenJeStufe: 186,
    angriffsbewegungen: ['kissenhieb', 'kissenwucht'],
    passive: {
      art: 'ruhe', name: 'Die Ruhe selbst', symbol: 'ruhe',
      text: 'Die erste Betäubung oder Bremse prallt an ihm ab. Nach 16 Sekunden ist er wieder so entspannt.',
      abklingzeit: 16,
    },
    faehigkeiten: {
      q: {
        symbol: 'bauchlandung', bewegung: 'bauchlandung',
        name: 'Bauchlandung', text: 'Lässt sich mit dem ganzen Körper nach vorn fallen. Wer darunter landet, wird langsamer.',
        abklingzeit: 12.5, kosten: 0, reichweite: 5.5, ausholen: 0.15,
        bausteine: [{
          art: 'sprung', weite: 5.5, tempo: 9, bisZiel: true, hoch: 1.5,
          landung: {
            bild: 'platscher', form: { art: 'kreis', radius: 2.3 }, verzoegerung: 0,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 160, angriff: 0.43, leben: 0.05 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.5 },
            ],
          },
        }],
        computer: { zweck: 'heran', weite: 5.6 },
      },
      w: {
        symbol: 'schnarchen', bewegung: 'schnarchen',
        name: 'Schnarchen', text: 'Nickt im Stehen ein und schnarcht dreimal. Die Schallwellen schieben alle vor ihm weg und bremsen sie.',
        abklingzeit: 14.5, kosten: 0, reichweite: 5.5, ausholen: 0.3,
        bausteine: [{
          art: 'flaeche', ort: 'mitgehend', bild: 'schnarchen', form: { art: 'kegel', radius: 5.5, grad: 64 }, verzoegerung: 0, wellen: 3, abstand: 0.4,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 31, angriff: 0.17, leben: 0.015 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.25, staerke: 0.4 },
          ],
          einmal: [{ art: 'stoss', richtung: 'weg', weite: 2.2, dauer: 0.35 }],
        }],
        computer: { zweck: 'treffen', weite: 3.8 },
      },
      e: {
        symbol: 'decke', bewegung: 'zudecken',
        name: 'Fünf Minuten noch', text: 'Zieht sich den Umhang über den Kopf. Zweieinhalb Sekunden lang kommt von jedem Schaden weniger als die Hälfte an.',
        abklingzeit: 18.5, kosten: 0, reichweite: 0, ausholen: 0,
        bausteine: [{ art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'abwehr', dauer: 2.5, staerke: 0.55 }] }],
        computer: { zweck: 'schutz', weite: 5 },
      },
      r: {
        symbol: 'tiefschlaf', bewegung: 'tiefschlaf',
        name: 'Tiefschlaf', text: 'Schläft drei Sekunden lang tief und fest und erholt sich dabei. Sein Schnarchen saugt die Gegner an. Dann wacht er schlecht gelaunt auf und betäubt alle ringsum.',
        abklingzeit: 105, kosten: 0, reichweite: 0, ausholen: 0.15,
        bausteine: [
          { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'unaufhaltsam', dauer: 3.1 }] },
          {
            art: 'sprung', weite: 0, tempo: 10, dauer: 3, hoch: 0,
            landung: {
              bild: 'aufwachen', form: { art: 'kreis', radius: 4 }, verzoegerung: 0,
              treffer: [
                { art: 'schaden', typ: 'koerper', grund: 145, angriff: 0.7, leben: 0.059 },
                { art: 'zustand', zustand: 'betaeubt', dauer: 1.75 },
              ],
            },
          },
          {
            art: 'flaeche', ort: 'mitgehend', bild: 'tiefschlaf', form: { art: 'kreis', radius: 4.6 }, verzoegerung: 0.5, wellen: 3, abstand: 0.9,
            treffer: [
              { art: 'stoss', richtung: 'her', weite: 1.6, dauer: 0.35 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 0.9, staerke: 0.25 },
            ],
            selbst: [{ art: 'heilung', menge: 39, anteil: 0.038 }],
          },
        ],
        computer: { zweck: 'umsich', weite: 3.4 },
      },
    },
  },
  figur: {
    grundfigur: 'ritter',
    zubehoer: [],
    farbton: 224,
  },
};
