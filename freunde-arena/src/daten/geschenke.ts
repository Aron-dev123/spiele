/** Karten, hinter denen weder ein Item noch ein Augment steckt: Geschenke zum zweiten Gaststar und die Werkstatt. */
export interface KartenDaten {
  id: string;
  name: string;
  symbol: string;
  text: string;
}

/** Vor Runde 8 liegen drei davon für alle auf dem Tisch. `ERSATZGOLD` gibt es, wenn jemand mit seinem Geschenk nichts anfangen kann. */
export const ERSATZGOLD = 1250;
export const GESCHENKE: readonly KartenDaten[] = [
  { id: 'geldsack', name: 'Geldsack', symbol: 'geldsack', text: `${ERSATZGOLD} Gold, sofort zum Ausgeben.` },
  { id: 'paketpost', name: 'Großes Wertepaket', symbol: 'paketpost', text: 'Drei große Zuschläge auf deine Werte liegen bereit, einen nimmst du.' },
  { id: 'itempost', name: 'Großes Item', symbol: 'itempost', text: `Drei große Items aus dem Shop zur Wahl. Ist dein Rucksack voll, gibt es ${ERSATZGOLD} Gold.` },
  { id: 'feinschliff', name: 'Feinschliff', symbol: 'feinschliff', text: `Eines deiner Augments steigt eine Stufe, du suchst aus, welches. Geht das bei keinem, gibt es ${ERSATZGOLD} Gold.` },
  { id: 'teamherz', name: 'Herz fürs Team', symbol: 'teamherz', text: 'Euer Team bekommt zehn Teamleben dazu.' },
  { id: 'krimskrams', name: 'Krimskrams', symbol: 'krimskrams', text: 'Zwei zufällige Wertepakete und drei Extrawürfe.' },
];
export const TEAMHERZ = 10;

/** Werkstatt vor Runde 8: ein Augment mehr oder eines gegen eine Aufwertung tauschen. */
export const WERKSTATT: readonly KartenDaten[] = [
  { id: 'platz', name: 'Noch ein Platz', symbol: 'werkstatt-platz', text: 'Du bekommst einen Platz mehr und suchst dir gleich ein weiteres Augment aus.' },
  { id: 'umbau', name: 'Umbau', symbol: 'werkstatt-umbau', text: 'Du gibst eines deiner Augments her. Dafür steigt ein anderes sofort auf die höchste Stufe.' },
];

const nachId = new Map([...GESCHENKE, ...WERKSTATT].map((k) => [k.id, k]));
export function karteFuer(id: string): KartenDaten {
  const k = nachId.get(id);
  if (!k) throw new Error(`Die Karte „${id}“ gibt es nicht.`);
  return k;
}
