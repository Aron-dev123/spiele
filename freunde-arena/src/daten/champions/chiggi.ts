import type { ChampionDaten } from './typen';

export const chiggi: ChampionDaten = {
  id: 'chiggi',
  name: 'Chiggi',
  status: 'freigegeben',
  titel: 'Der König der Werkstatt',
  geschichte:
    'Chiggi baut Einsatzfahrzeuge aus und trägt dabei Blaumann und Krone. '
    + 'Seine Leute nennt er Fußvolk, und wenn er mit dem Finger zeigt, rennen sie los. '
    + 'Nach eigener Rechnung ist er der reichste Mann im Raum. Nachgezählt hat das noch keiner.',
  sprueche: [
    'Geld spielt keine Rolle. Ich hab ja welches.',
    'Fußvolk, antreten!',
    'Wer hat hier die Krone auf? Eben.',
    'Das macht bei uns der Lehrling.',
    'Stimmt so, der Rest ist Trinkgeld.',
  ],
  ausrufe: {
    start: ['Fußvolk, antreten!', 'Baustelle eröffnet!', 'Der Chef ist da.'],
    kill: ['Feierabend für dich!', 'Rechnung kommt per Post.', 'Sauber abgenommen.'],
    gefallen: ['Wer hält jetzt die Krone?', 'Das zahlt die Versicherung …'],
    belebt: ['Pause vorbei, weiter gehts!', 'Der Chef ist wieder da.'],
    sieg: ['Runde geht aufs Haus!', 'Alles nach Plan. Nach meinem.'],
    q: ['Leiter frei!', 'Ausfahren!', 'Vorsicht, Leiter!'],
    w: ['Geld spielt keine Rolle!', 'Stimmt so!', 'Der Rest ist für euch!'],
    e: ['Hier wird gebaut!', 'Das ist mein Platz!', 'Fahne steht!'],
    r: ['Betreten verboten!', 'Hier ist abgesperrt!'],
    fussvolk: ['Fußvolk, los!', 'Das macht der Lehrling.', 'Hopp, hopp, Leute!'],
  },
  staerke: 'Hält viel aus, lässt Schläge ins Leere gehen und sperrt Gegner bei sich ein. Mit Fahne und Leiter ist er schnell mitten im Kampf.',
  schwaeche: 'Ohne Fahne kommt er kaum hinterher. Wer springen kann, ist schnell wieder aus dem Bauzaun heraus.',
  kampf: {
    klasse: 'tank',
    werte: {
      leben: 1920, mana: 0, manaProSekunde: 0, angriff: 61, macht: 0, angriffeProSekunde: 0.68, reichweite: 2.1,
      ruestung: 34, widerstand: 56, tempo: 4.15,
    },
    lebenJeStufe: 102,
    angriffsbewegungen: ['fahnenhieb', 'scheinklatsche'],
    passive: {
      art: 'gehilfe', name: 'Fußvolk', symbol: 'fussvolk',
      text: 'Nach jeder Fähigkeit kommt ein Mitarbeiter dazu. Sobald ein Gegner in der Nähe ist, rennt er hin und haut einmal zu.',
      radius: 6, dauer: 5, hoechstens: 2, tempo: 9,
      treffer: [{ art: 'schaden', typ: 'koerper', grund: 50, angriff: 0.64 }],
    },
    faehigkeiten: {
      q: {
        symbol: 'drehleiter', bewegung: 'drehleiter',
        name: 'Drehleiter', text: 'Fährt eine lange Leiter aus und trifft damit alle in einer Linie. Erreicht sie seine Einsatzfahne, zieht er sich dorthin und schiebt unterwegs jeden zur Seite.',
        abklingzeit: 11, kosten: 0, reichweite: 7.5, ausholen: 0.25,
        bausteine: [{
          art: 'geschoss', bild: 'leiter', tempo: 22, radius: 0.55, reichweite: 7.5, durchschlag: true,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 180, angriff: 1.05 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.35 },
          ],
          zug: {
            tempo: 16,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 80, angriff: 0.3 },
              { art: 'stoss', richtung: 'seite', weite: 1.8, dauer: 0.5, hoch: 0.9 },
            ],
          },
        }],
        computer: { zweck: 'treffen', weite: 6.8 },
      },
      w: {
        symbol: 'geldregen', bewegung: 'geldregen',
        name: 'Geld spielt keine Rolle', text: 'Wirft mit Scheinen um sich. Wer in der Geldwolke steht, sieht nichts mehr, schlägt daneben und wird langsamer.',
        abklingzeit: 22, kosten: 0, reichweite: 0, ausholen: 0.15,
        bausteine: [{
          art: 'flaeche', ort: 'mitgehend', bild: 'geldregen', form: { art: 'kreis', radius: 3.3 }, verzoegerung: 0, wellen: 4, abstand: 0.5,
          treffer: [
            { art: 'zustand', zustand: 'geblendet', dauer: 0.9 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 0.6, staerke: 0.35 },
          ],
          einmal: [{ art: 'schaden', typ: 'koerper', grund: 125, angriff: 0.58 }],
        }],
        computer: { zweck: 'umsich', weite: 2.9 },
      },
      e: {
        symbol: 'einsatzfahne', bewegung: 'fahnenwurf',
        name: 'Einsatzfahne', text: 'Wirft seine Fahne und trifft damit alle am Einschlag. Sie bleibt acht Sekunden stehen. In ihrer Nähe stecken Chiggi und sein Partner weniger Schaden ein.',
        abklingzeit: 18.5, kosten: 0, reichweite: 7, ausholen: 0.2,
        bausteine: [
          {
            art: 'flaeche', ort: 'ziel', bild: 'fahnenspitze', form: { art: 'kreis', radius: 1.6 }, verzoegerung: 0.35,
            treffer: [{ art: 'schaden', typ: 'koerper', grund: 135, angriff: 0.58 }],
          },
          {
            art: 'flaeche', ort: 'ziel', bild: 'fahne', form: { art: 'kreis', radius: 3.6 }, verzoegerung: 0.35, wellen: 17, abstand: 0.5,
            treffer: [], freunde: [{ art: 'zustand', zustand: 'abwehr', dauer: 0.6, staerke: 0.33 }], anker: true, nurLebend: true,
          },
        ],
        computer: { zweck: 'treffen', weite: 6.5 },
      },
      r: {
        symbol: 'bauzaun', bewegung: 'absperrung',
        name: 'Absperrung', text: 'Springt auf einen Gegner, auch über Mauern. Ringsum geht ein Bauzaun hoch: Gegner kommen drei Sekunden lang zu Fuß weder hinaus noch hinein. Chiggi und sein Partner dürfen durch.',
        abklingzeit: 105, kosten: 0, reichweite: 7, ausholen: 0.25,
        bausteine: [{
          art: 'sprung', weite: 7, tempo: 11, ueberMauern: true, hoch: 3.2,
          landung: {
            bild: 'bauzaun', form: { art: 'kreis', radius: 3.4 }, verzoegerung: 0, zaun: 3,
            treffer: [
              { art: 'schaden', typ: 'koerper', grund: 535, angriff: 2.45 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 1.75, staerke: 0.5 },
            ],
          },
        }],
        computer: { zweck: 'heran', weite: 6.6 },
      },
    },
  },
  figur: {
    grundfigur: 'ritter',
    zubehoer: [],
    farbton: 46,
  },
};
