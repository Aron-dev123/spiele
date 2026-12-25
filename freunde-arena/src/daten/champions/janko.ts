import type { ChampionDaten } from './typen';

export const janko: ChampionDaten = {
  id: 'janko',
  name: 'Janko',
  status: 'freigegeben',
  titel: 'Mit dem Handy immer live dabei',
  geschichte:
    'Janko hat das Handy zuletzt aus der Hand gelegt, als der Akku leer war. Seitdem hat er zwei Ladekabel dabei. '
    + 'Vom Frühstück bis zum Endkampf landet alles in seiner Story, meistens mit Filter. '
    + 'Seine Nase riecht Gegner durch jedes Gebüsch, und wenn es brenzlig wird, ist er wie seine Bilder: gleich wieder weg.',
  sprueche: [
    'Moment, das muss ich kurz aufnehmen.',
    'Wer nicht in der Story ist, war nicht dabei.',
    'Ich riech dich, auch wenn ich dich nicht seh.',
    'Noch eins. Ich hatte die Augen zu.',
    'Idemo! Und alle mal lächeln!',
  ],
  ausrufe: {
    start: ['Läuft die Kamera?', 'Idemo!', 'Guten Morgen, ihr Lieben!'],
    kill: ['Das kommt in die Story!', 'Hab ich auf Video!', 'Und Schnitt!'],
    gefallen: ['Das bitte nicht posten …', 'Akku leer …'],
    belebt: ['Wieder online!', 'Zweiter Versuch, Kamera läuft!'],
    sieg: ['Folge eins ist im Kasten!', 'Idemo! Alle mal lächeln!'],
    q: ['Achtung, Blitz!', 'Bitte lächeln!', 'Alle in die Kamera!'],
    w: ['Filter drauf, schon besser!', 'Steht dir!', 'Moment, ich mach dich hübsch.'],
    e: ['Da riecht doch was …', 'Meine Nase täuscht sich nie.'],
    r: ['GRUPPENBILD! Und weg.'],
    story: ['Zehn Herzen! Danke, Leute!', 'Die Story geht durch die Decke!'],
    gefunden: ['Hab dich gerochen!', 'Da hockt doch wer!'],
  },
  staerke: 'Hält seinen Partner am Leben, findet jeden im Gebüsch und lässt beide verschwinden, wenn es eng wird.',
  schwaeche: 'Allein richtet er wenig aus. Ohne Partner gibt es keine Herzen.',
  kampf: {
    klasse: 'unterstuetzer',
    werte: {
      leben: 1780, mana: 0, manaProSekunde: 0, angriff: 59, macht: 60, angriffeProSekunde: 0.8, reichweite: 5.5,
      ruestung: 54, widerstand: 22, tempo: 4.3,
    },
    lebenJeStufe: 242,
    angriffsbewegungen: ['tippen'],
    angriffsbild: 'reaktion',
    passive: {
      art: 'mitfilmen', name: 'Story läuft', symbol: 'story',
      text: 'Janko filmt seinen Partner. Jeder Treffer des Partners bringt ein Herz, und bei zehn Herzen werden beide geheilt. Danach zählt er wieder von vorn.',
      n: 10, pause: 0.35,
      wirkungen: [{ art: 'heilung', menge: 80, macht: 0.55, anteil: 0.042 }],
    },
    faehigkeiten: {
      q: {
        symbol: 'selfie', bewegung: 'selfie',
        name: 'Selfie mit Blitz', text: 'Hält das Handy hoch und drückt ab. Wer vor ihm steht, bekommt den Blitz ins Gesicht: Zwei Sekunden lang gehen seine Angriffe daneben.',
        abklingzeit: 11.5, kosten: 0, reichweite: 0, ausholen: 0.25,
        bausteine: [{
          art: 'flaeche', ort: 'selbst', bild: 'blitzlicht', form: { art: 'kegel', radius: 5.5, grad: 60 }, verzoegerung: 0,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 145, macht: 1.1 },
            { art: 'zustand', zustand: 'geblendet', dauer: 2 },
          ],
        }],
        computer: { zweck: 'umsich', weite: 4.8 },
      },
      w: {
        symbol: 'filter', bewegung: 'filtern',
        name: 'Filter drauf', text: 'Legt einen Filter über seinen Partner. Der sieht sofort besser aus, bekommt einen Schild und läuft schneller. Ist der Partner nicht in der Nähe, nimmt Janko den Filter selbst.',
        abklingzeit: 12.5, kosten: 0, reichweite: 0, ausholen: 0,
        bausteine: [{
          art: 'partner', radius: 9, sonstSelbst: true, wirkungen: [
            { art: 'zustand', zustand: 'schild', dauer: 3, staerke: 275, macht: 1.5 },
            { art: 'zustand', zustand: 'schneller', dauer: 2.5, staerke: 0.25 },
          ],
        }],
        computer: { zweck: 'schutz', weite: 7 },
      },
      e: {
        symbol: 'riecher', bewegung: 'schnuppern',
        name: 'Guter Riecher', text: 'Hält die Nase in den Wind. Gegner in weitem Umkreis sind für sein Team dreieinhalb Sekunden lang sichtbar, auch im Gebüsch und wenn sie sich getarnt haben. Janko und sein Partner laufen so lange schneller auf sie zu.',
        abklingzeit: 17.5, kosten: 0, reichweite: 0, ausholen: 0,
        bausteine: [{ art: 'wittern', radius: 14, dauer: 3.5, tempo: 0.35 }],
        computer: { zweck: 'wittern', weite: 12 },
      },
      r: {
        symbol: 'gruppenbild', bewegung: 'gruppenbild',
        name: 'Gleich wieder weg', text: 'Macht ein Gruppenbild, und wie das Bild sind beide gleich wieder weg: Janko und sein Partner heilen sich, werden drei Sekunden lang unsichtbar und laufen schneller. Wer angreift oder etwas einsetzt, taucht wieder auf.',
        abklingzeit: 105, kosten: 0, reichweite: 0, ausholen: 0.3,
        bausteine: [
          {
            art: 'selbst', wirkungen: [
              { art: 'heilung', menge: 220, macht: 1.05, anteil: 0.083 },
              { art: 'zustand', zustand: 'getarnt', dauer: 3 }, { art: 'zustand', zustand: 'schneller', dauer: 3, staerke: 0.2 },
            ],
          },
          {
            art: 'partner', radius: 9, wirkungen: [
              { art: 'heilung', menge: 220, macht: 1.05, anteil: 0.083 },
              { art: 'zustand', zustand: 'getarnt', dauer: 3 }, { art: 'zustand', zustand: 'schneller', dauer: 3, staerke: 0.2 },
            ],
          },
        ],
        computer: { zweck: 'retten', weite: 8.5 },
      },
    },
  },
  schildzeichen: 'blumenkranz',
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 214,
  },
};
