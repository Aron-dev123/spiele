import { kennung } from './protokoll';

/**
 * Bevor zwei Browser direkt miteinander reden, müssen sie einmal austauschen, wie sie zu erreichen
 * sind. Das übernimmt eine Vermittlung. Danach wird sie für diese Verbindung nicht mehr gebraucht.
 */
export type Signal =
  /** Jemand möchte in den Raum, dem diese Adresse gehört. */
  | { art: 'anruf' }
  | { art: 'beschreibung'; sdp: RTCSessionDescriptionInit }
  | { art: 'weg'; kandidat: RTCIceCandidateInit };

export interface Vermittlung {
  readonly adresse: string;
  senden(an: string, signal: Signal): void;
  beiSignal: (von: string, signal: Signal) => void;
  schliessen(): void;
}

interface Zettel { von: string; an: string; signal: Signal }

/** Vermittelt zwischen Fenstern desselben Browsers, ganz ohne Internet. */
export function fenstervermittlung(adresse = kennung()): Vermittlung {
  const kanal = new BroadcastChannel('arena-2-fenster');
  const v: Vermittlung = {
    adresse,
    beiSignal: () => {},
    senden: (an, signal) => kanal.postMessage({ von: adresse, an, signal } satisfies Zettel),
    schliessen: () => kanal.close(),
  };
  kanal.onmessage = ({ data }: MessageEvent<Zettel>) => {
    if (data.an === adresse) v.beiSignal(data.von, data.signal);
  };
  return v;
}
