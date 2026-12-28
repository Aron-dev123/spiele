/** Pflanzen stehen am Weg und lassen sich angreifen. Jeder Treffer mit einem normalen Angriff kostet sie ein Leben. */
export interface PflanzenDaten {
  id: string;
  name: string;
  text: string;
  farbe: number;
  leben: number;
}

export const PFLANZEN = {
  brezelstrauch: {
    id: 'brezelstrauch', name: 'Brezelstrauch', farbe: 0x8ae06a, leben: 3,
    text: 'Drei Brezeln, drei Bissen: Jeder Treffer heilt dich, gibt einen Schild und verkürzt deine Abklingzeiten.',
  },
  knallerbsen: {
    id: 'knallerbsen', name: 'Knallerbsenbusch', farbe: 0xff8a5a, leben: 1,
    text: 'Platzt beim ersten Treffer und schleudert alle in der Nähe davon, auch über Mauern.',
  },
} as const satisfies Record<string, PflanzenDaten>;
export type PflanzenId = keyof typeof PFLANZEN;
export const pflanzeNach = (id: PflanzenId): PflanzenDaten => PFLANZEN[id];

/** Das bringt jeder Biss: Anteile vom eigenen Leben, vom Mana und von der vollen Wartezeit jeder Fähigkeit. */
export const BISS = { heilung: 0.06, schild: 0.075, schildDauer: 6, mana: 0.12, erstattung: 0.2 };
/** Sekunden bis zu den ersten Pflanzen und bis zum Nachwachsen. */
export const PFLANZENZEIT = { brezelstrauch: { erst: 15, nach: 25 }, knallerbsen: { erst: 5, nach: 20 } };
/** Wen die Knallerbsen erwischen und wie weit es ihn trägt. */
export const KNALL = { radius: 2.7, weite: 6.5, dauer: 0.65, hoch: 2.4 };

/** Zwei Portale stehen sich gegenüber. Wer hindurchgeht, ist unterwegs unangreifbar und kommt drüben heraus. */
export const PORTAL = { radius: 1.5, dauer: 1.75, abklingzeit: 12 };
