import type { KampfDaten } from '../faehigkeiten';

export const tank: KampfDaten = {
  klasse: 'tank',
  werte: {
    leben: 1840, mana: 380, manaProSekunde: 11, angriff: 58, macht: 0, angriffeProSekunde: 0.65, reichweite: 1.9,
    ruestung: 58, widerstand: 44, tempo: 4.15,
  },
  lebenJeStufe: 150,
  angriffsbewegungen: ['schlag'],
  passive: {
    art: 'beiKontrolle', name: 'Fels in der Brandung', symbol: 'fels',
    text: 'Wenn du einen Gegner betäubst oder heranziehst, bekommst du einen Schild.',
    abklingzeit: 6, wirkungen: [{ art: 'zustand', zustand: 'schild', dauer: 3, staerke: 120 }],
  },
  faehigkeiten: {
    q: {
      symbol: 'kette', bewegung: 'wurf',
      name: 'Kettenwurf', text: 'Wirft eine Kette und zieht den ersten getroffenen Gegner zu dir.',
      abklingzeit: 11, kosten: 50, reichweite: 7.5, ausholen: 0.3,
      bausteine: [{
        art: 'geschoss', bild: 'kette', tempo: 15, radius: 0.45, reichweite: 7.5,
        treffer: [
          { art: 'schaden', typ: 'koerper', grund: 80 },
          { art: 'stoss', richtung: 'her', weite: 6, dauer: 0.35 },
          { art: 'zustand', zustand: 'betaeubt', dauer: 0.6 },
        ],
      }],
      computer: { zweck: 'treffen', weite: 6.8 },
    },
    w: {
      symbol: 'schildwall', bewegung: 'block',
      name: 'Schildwall', text: 'Du steckst drei Sekunden lang weniger Schaden ein. Dein Partner bekommt in der Nähe einen Schild.',
      abklingzeit: 13, kosten: 55, reichweite: 0, ausholen: 0,
      bausteine: [
        { art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'abwehr', dauer: 3, staerke: 0.35 }] },
        { art: 'partner', radius: 6.5, wirkungen: [{ art: 'zustand', zustand: 'schild', dauer: 3, staerke: 140 }] },
      ],
      computer: { zweck: 'schutz', weite: 5 },
    },
    e: {
      symbol: 'erdstoss', bewegung: 'stampfen',
      name: 'Erdstoß', text: 'Stampft auf den Boden, verletzt und verlangsamt alle Gegner rundum.',
      abklingzeit: 8, kosten: 45, reichweite: 0, ausholen: 0.3,
      bausteine: [{
        art: 'flaeche', ort: 'selbst', bild: 'erde', form: { art: 'kreis', radius: 2.8 }, verzoegerung: 0,
        treffer: [
          { art: 'schaden', typ: 'koerper', grund: 85, angriff: 0.4 },
          { art: 'zustand', zustand: 'verlangsamt', dauer: 1.6, staerke: 0.45 },
        ],
      }],
      computer: { zweck: 'umsich', weite: 2.5 },
    },
    r: {
      symbol: 'felssturz', bewegung: 'sprung',
      name: 'Felssturz', text: 'Springt in die Luft, auch über Mauern, und betäubt alle Gegner am Landeplatz.',
      abklingzeit: 45, kosten: 80, reichweite: 7.5, ausholen: 0.2,
      bausteine: [{
        art: 'sprung', weite: 7.5, tempo: 10, ueberMauern: true,
        landung: {
          bild: 'fels', form: { art: 'kreis', radius: 3 }, verzoegerung: 0,
          treffer: [
            { art: 'schaden', typ: 'koerper', grund: 140, angriff: 0.6 },
            { art: 'zustand', zustand: 'betaeubt', dauer: 1.1 },
          ],
        },
      }],
      computer: { zweck: 'heran', weite: 7.2 },
    },
  },
};
