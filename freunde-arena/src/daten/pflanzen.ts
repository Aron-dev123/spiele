import type { Wirkung } from './faehigkeiten';

/** Pflanzen am Wegrand. Wer darüberläuft, erntet sie, nach einer Weile wachsen neue. */
export interface PflanzenDaten {
  id: string;
  name: string;
  text: string;
  farbe: number;
  wirkungen: Wirkung[];
}

export const PFLANZEN = {
  brezelstrauch: {
    id: 'brezelstrauch', name: 'Brezelstrauch', text: 'Heilt dich.', farbe: 0x8ae06a,
    wirkungen: [{ art: 'heilung', menge: 40, anteil: 0.11 }],
  },
  kaffeekraut: {
    id: 'kaffeekraut', name: 'Kaffeekraut', text: 'Verkürzt deine Wartezeiten und macht kurz schneller.', farbe: 0xffb050,
    wirkungen: [{ art: 'abkuehlen', anteil: 0.5, ultimate: 0.12 }, { art: 'zustand', zustand: 'schneller', dauer: 2, staerke: 0.2 }],
  },
} as const satisfies Record<string, PflanzenDaten>;
export type PflanzenId = keyof typeof PFLANZEN;
export const pflanzeNach = (id: PflanzenId): PflanzenDaten => PFLANZEN[id];

/** Sekunden bis zur ersten Pflanze und bis zum Nachwachsen. */
export const PFLANZENZEIT = { erst: 6, nach: 18, radius: 1.1 };
