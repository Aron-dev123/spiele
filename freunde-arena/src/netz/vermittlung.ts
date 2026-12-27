import { kennung } from './protokoll';

/**
 * Bevor zwei Browser direkt miteinander reden, müssen sie einmal austauschen, wie sie zu erreichen
 * sind. Das übernimmt eine Vermittlung. Danach wird sie für diese Verbindung nicht mehr gebraucht.
 */
export type Signal =
  /** Jemand sucht einen offenen Raum, mit `raum` einen ganz bestimmten. */
  | { art: 'anruf'; raum?: string }
  | { art: 'beschreibung'; sdp: RTCSessionDescriptionInit }
  | { art: 'weg'; kandidat: RTCIceCandidateInit };

/** Statt einer bestimmten Adresse: alle, die gerade einen Raum offen haben. */
export const ALLE = '*';

export interface Vermittlung {
  readonly adresse: string;
  senden(an: string, signal: Signal): void;
  beiSignal: (von: string, signal: Signal) => void;
  schliessen(): void;
}

interface Zettel { von: string; an: string; signal: Signal }

/** Vermittelt zwischen Fenstern desselben Browsers, ganz ohne Internet. */
export function fenstervermittlung(): Vermittlung {
  const kanal = new BroadcastChannel('arena-2-fenster');
  const v: Vermittlung = {
    adresse: kennung(),
    beiSignal: () => {},
    senden: (an, signal) => kanal.postMessage({ von: v.adresse, an, signal } satisfies Zettel),
    schliessen: () => kanal.close(),
  };
  kanal.onmessage = ({ data }: MessageEvent<Zettel>) => {
    if (data.an === v.adresse || data.an === ALLE) v.beiSignal(data.von, data.signal);
  };
  return v;
}
