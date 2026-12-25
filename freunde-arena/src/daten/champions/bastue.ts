import type { ChampionDaten } from './typen';

export const bastue: ChampionDaten = {
  id: 'bastue',
  name: 'Bastü',
  status: 'freigegeben',
  titel: 'Die Buchhaltung mit Überstunden',
  geschichte:
    'Bastü wollte nur kurz im Büro vorbeischauen. Das war im März. Seitdem hat er jeden Beleg gefunden, zwei Taschenrechner verschlissen und das Schweißband zur Dienstkleidung erklärt. '
    + 'Nein sagen kann er nicht: Fragt ihn jemand, ob er mitmacht, ist er schon dabei. '
    + 'In der Arena stimmt am Ende trotzdem jede Zahl, vor allem die der Gegner am Boden.',
  sprueche: [
    'Ich mach nur noch schnell den Monat fertig.',
    'Überredet. Aber wirklich nur eine Runde!',
    'Ist das hier so warm oder bin das ich?',
    'Hast du dafür einen Beleg?',
    'Am Ende muss es aufgehen. Und es geht auf.',
  ],
  ausrufe: {
    start: ['Eigentlich hab ich noch Belege …', 'Na gut, ich bin dabei.', 'Mir ist jetzt schon warm.'],
    kill: ['Ausgebucht!', 'Konto geschlossen!', 'Den schreiben wir ab.'],
    gefallen: ['Ich mach morgen weiter …', 'Feierabend …'],
    belebt: ['Zurück am Schreibtisch!', 'Pause war lang genug.'],
    sieg: ['Unterm Strich: gewonnen!', 'Die Bilanz stimmt!'],
    q: ['Puh, ist das warm hier!', 'Achtung, nass!', 'Tschuldigung, das war ich.'],
    w: ['Eine Stunde geht noch!', 'Schlafen kann ich im Urlaub.', 'Ich bleib heut länger.'],
    e: ['Das geht auf mich!', 'Ich buch das kurz um.'],
    r: ['JAHRESABSCHLUSS! Alle Belege zu mir!'],
    ueberredet: ['Überredet!', 'Na gut, ich mach mit.', 'Okay, okay, ich auch.', 'Wenn du meinst!'],
    abschluss: ['Und Strich drunter!', 'Bilanz steht!', 'Geht auf!'],
  },
  staerke: 'Treibt seinen Partner an, trägt dessen Schaden mit und macht aus einem langen Kampf eine satte Endabrechnung.',
  schwaeche: 'Alles geht auf seine Kosten. Wer zuerst Bastü angreift, lässt ihm kaum etwas zum Verteilen.',
  kampf: {
    klasse: 'unterstuetzer',
    werte: {
      leben: 3230, mana: 0, manaProSekunde: 0, angriff: 63, macht: 60, angriffeProSekunde: 0.78, reichweite: 5,
      ruestung: 56, widerstand: 22, tempo: 4.25,
    },
    lebenJeStufe: 111,
    angriffsbewegungen: ['buerowurf'],
    angriffsbild: 'buero',
    passive: {
      art: 'mitmachen', name: 'Leicht zu überreden', symbol: 'ueberreden',
      text: 'Sobald sein Partner eine Fähigkeit einsetzt, ist Bastü überredet und macht mit: Seine nächste Fähigkeit in den folgenden sechs Sekunden wirkt 30 Prozent stärker oder hält so viel länger.',
      dauer: 6, mehr: 0.3,
    },
    faehigkeiten: {
      q: {
        symbol: 'schweiss', bewegung: 'abwischen',
        name: 'Schweißausbruch', text: 'Wischt sich die Stirn ab und schleudert den Schweiß von sich. Wo er landet, bleibt eine Pfütze. Jeder Gegner rutscht darin einmal aus und sitzt einen Moment am Boden, danach watet er nur noch langsam hindurch.',
        abklingzeit: 19.5, kosten: 0, reichweite: 7, ausholen: 0.3,
        bausteine: [{
          art: 'flaeche', ort: 'ziel', bild: 'schweisspfuetze', form: { art: 'kreis', radius: 2.2 }, verzoegerung: 0.35, wellen: 8, abstand: 0.5,
          treffer: [
            { art: 'schaden', typ: 'magie', grund: 18, macht: 0.16 },
            { art: 'zustand', zustand: 'verlangsamt', dauer: 0.6, staerke: 0.4 },
          ],
          einmal: [
            { art: 'schaden', typ: 'magie', grund: 90, macht: 0.78 },
            { art: 'zustand', zustand: 'betaeubt', dauer: 1.25 },
            { art: 'stoss', richtung: 'weiter', weite: 1.3, dauer: 0.3 },
          ],
        }],
        computer: { zweck: 'treffen', weite: 7 },
      },
      w: {
        symbol: 'ueberstunden', bewegung: 'ueberstunden',
        name: 'Überstunden', text: 'Hängt noch eine Schicht dran. Das kostet ihn 6 Prozent seines Lebens, aber die Abklingzeiten seines Partners laufen fünf Sekunden lang 30 Prozent schneller. Ist der Partner nicht in der Nähe, arbeitet Bastü für sich selbst.',
        abklingzeit: 20.5, kosten: 0, reichweite: 0, ausholen: 0,
        bausteine: [
          { art: 'selbst', wirkungen: [{ art: 'opfern', anteil: 0.06 }] },
          {
            art: 'partner', radius: 10, sonstSelbst: true, wirkungen: [
              { art: 'zustand', zustand: 'fleissig', dauer: 5, staerke: 0.3 },
            ],
          },
        ],
        computer: { zweck: 'antreiben', weite: 9 },
      },
      e: {
        symbol: 'umbuchen', bewegung: 'umbuchen',
        name: 'Umbuchen', text: 'Fünf Sekunden lang geht ein Viertel des Schadens am Partner auf Bastüs Konto, und der handelt noch zwei Fünftel davon herunter. Mit weniger als einem Fünftel Leben ist sein Konto leer. Ist der Partner nicht in der Nähe, schreibt er einen Teil des eigenen Schadens ab.',
        abklingzeit: 21.5, kosten: 0, reichweite: 0, ausholen: 0,
        bausteine: [{
          art: 'partner', radius: 10, sonstSelbst: true, wirkungen: [
            { art: 'zustand', zustand: 'umgebucht', dauer: 5, staerke: 0.25 },
          ],
        }],
        computer: { zweck: 'schutz', weite: 8 },
      },
      r: {
        symbol: 'jahresabschluss', bewegung: 'abschluss',
        name: 'Jahresabschluss', text: 'Fünf Sekunden lang schreibt Bastü mit, was er und sein Partner an Schaden austeilen. Dann zieht er den Strich: Beide heilen sich, und wer um ihn herumsteht, bekommt die Rechnung. Je mehr zusammengekommen ist, desto mehr wird es.',
        abklingzeit: 130, kosten: 0, reichweite: 0, ausholen: 0.25,
        bausteine: [{
          art: 'abschluss', dauer: 5, hoechstens: 1600, radius: 12,
          heilung: [{ art: 'heilung', menge: 145, macht: 0.86, jeVorrat: 0.07 }],
          ziel: {
            bild: 'bilanz', form: { art: 'kreis', radius: 5 }, verzoegerung: 0,
            treffer: [
              { art: 'schaden', typ: 'magie', grund: 145, macht: 0.64, jeVorrat: 0.07 },
              { art: 'zustand', zustand: 'verlangsamt', dauer: 2, staerke: 0.5 },
            ],
          },
        }],
        computer: { zweck: 'umsich', weite: 5.5 },
      },
    },
  },
  betaeubungszeichen: 'tropfen',
  figur: {
    grundfigur: 'barbar',
    zubehoer: [],
    farbton: 24,
  },
};
