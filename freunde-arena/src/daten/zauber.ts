import type { ZauberId } from './ausruestung';
import type { Faehigkeit } from './faehigkeiten';

/**
 * Beschwörerzauber auf D und F. „Husch“ und „Fersengeld“ hat jeder, die anderen
 * kommen durch Augments und ersetzen dann das F.
 */
export const ZAUBER: Record<ZauberId, Faehigkeit> = {
  husch: {
    name: 'Husch', symbol: 'husch', kosten: 0, reichweite: 4.5, ausholen: 0, abklingzeit: 150,
    text: 'Du bist sofort dort, wo dein Mauszeiger ist, auch hinter einer Mauer. Danach fehlt dir der Sprung eine ganze Runde lang.',
    bausteine: [{ art: 'versetzen', weite: 4.5 }], computer: { zweck: 'sprung', weite: 5 },
  },
  fersengeld: {
    name: 'Fersengeld', symbol: 'fersengeld', kosten: 0, reichweite: 0, ausholen: 0, abklingzeit: 40,
    text: 'Nimm die Beine in die Hand: Vier Sekunden lang läufst du viel schneller.',
    bausteine: [{ art: 'selbst', wirkungen: [{ art: 'zustand', zustand: 'schneller', dauer: 4, staerke: 0.4 }] }], computer: { zweck: 'tempo', weite: 9 },
  },
  runde: {
    name: 'Lokalrunde', symbol: 'lokalrunde', kosten: 0, reichweite: 0, ausholen: 0, abklingzeit: 35, bewegung: 'heben',
    text: 'Eine Runde auf dich: Du und dein Partner bekommt ein Fünftel eures Lebens zurück.',
    bausteine: [
      { art: 'selbst', wirkungen: [{ art: 'heilung', menge: 60, anteil: 0.16 }] }, { art: 'partner', radius: 9, wirkungen: [{ art: 'heilung', menge: 60, anteil: 0.16 }] },
    ],
    computer: { zweck: 'hilfe', weite: 9 },
  },
  tuersteher: {
    name: 'Türsteher', symbol: 'tuersteher', kosten: 0, reichweite: 0, ausholen: 0.15, abklingzeit: 28, bewegung: 'stampfen',
    text: '„Du kommst hier nicht rein.“ Alle Gegner um dich herum fliegen weg und sind danach langsamer.',
    bausteine: [{
      art: 'flaeche', ort: 'selbst', bild: 'rauswurf', form: { art: 'kreis', radius: 4.2 }, verzoegerung: 0,
      treffer: [{ art: 'schaden', typ: 'magie', grund: 50, leben: 0.03 }, { art: 'stoss', richtung: 'weg', weite: 5, dauer: 0.45 }, { art: 'zustand', zustand: 'verlangsamt', dauer: 1.5, staerke: 0.4 }],
    }],
    computer: { zweck: 'umsich', weite: 3 },
  },
  nachschlag: {
    name: 'Nachschlag', symbol: 'nachschlag', kosten: 0, reichweite: 0, ausholen: 0, abklingzeit: 40,
    text: 'Q, W und E sind sofort wieder bereit. Drei Sekunden lang machst du mehr Schaden.',
    bausteine: [{ art: 'selbst', wirkungen: [{ art: 'abkuehlen', anteil: 1 }, { art: 'zustand', zustand: 'stark', dauer: 3, staerke: 0.2 }] }],
    computer: { zweck: 'nachladen', weite: 7 },
  },
};
