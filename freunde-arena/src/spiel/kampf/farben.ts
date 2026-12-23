/**
 * Farben für Freund und Feind. Blau und Orange lassen sich auch bei
 * Rot-Grün-Schwäche unterscheiden, gegnerische Flächen sind zusätzlich gestreift.
 */
export const TEAMFARBEN = { ich: 0xd9f26a, partner: 0x5ab4ff, feind: 0xff5a36 } as const;
export type Seite = keyof typeof TEAMFARBEN;
