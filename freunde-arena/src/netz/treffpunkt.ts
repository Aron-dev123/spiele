import { type Vermittlung, fenstervermittlung } from './vermittlung';

/** Ein offener Raum, wie er in der Liste steht. */
export interface Raumeintrag {
  /** Zugleich die Adresse, unter der man den Host anruft. */
  id: string;
  /** Name des Hosts. */
  name: string;
  /** Belegte Plätze, höchstens acht. */
  plaetze: number;
  laeuft: boolean;
  /** `PROTOKOLL` des Hosts. */
  fassung: number;
}

/** `gesperrt`: Die Datenbank lässt uns nicht hinein. `offline`: Sie ist nicht zu erreichen. */
export type Stoerung = 'gesperrt' | 'offline';

/** Hier finden sich Host und Mitspieler: Raumliste und Verbindungsaufbau. Vom Match selbst weiß er nichts. */
export interface Treffpunkt {
  /** Stellt einen Raum in die Liste, bis er wieder abgemeldet wird. `beiStoerung` meldet null, sobald er dort steht. */
  anmelden(e: Raumeintrag, beiStoerung: (s: Stoerung | null) => void): { aendern(e: Raumeintrag): void; abmelden(): void };
  /** Meldet die Liste jetzt und bei jeder Änderung. Zurück kommt, wie man damit aufhört. */
  beobachten(liste: (raeume: Raumeintrag[]) => void, beiStoerung: (s: Stoerung) => void): () => void;
  vermittlung(adresse?: string): Vermittlung;
  /** Helfer im Internet, die einem Browser sagen, wie er von außen aussieht. */
  readonly helfer: RTCIceServer[];
}

/** So lange gilt ein Eintrag, ohne dass der Host sich meldet, in Millisekunden. */
const FRISCH = 10_000;

/** Treffpunkt für Fenster desselben Browsers, ganz ohne Internet. Für Prüfungen und zum Ausprobieren. */
export function fenstertreffpunkt(): Treffpunkt {
  type Nachricht = { art: 'da'; e: Raumeintrag } | { art: 'weg'; id: string } | { art: 'frage' };
  const oeffnen = () => new BroadcastChannel('arena-2-raeume');
  return {
    helfer: [],
    vermittlung: fenstervermittlung,
    anmelden(erster) {
      const kanal = oeffnen();
      let e = erster;
      const sagen = () => kanal.postMessage({ art: 'da', e } satisfies Nachricht);
      kanal.onmessage = ({ data }: MessageEvent<Nachricht>) => {
        if (data.art === 'frage') sagen();
      };
      const uhr = setInterval(sagen, 2000);
      sagen();
      return {
        aendern(neu) {
          e = neu;
          sagen();
        },
        abmelden() {
          clearInterval(uhr);
          kanal.postMessage({ art: 'weg', id: e.id } satisfies Nachricht);
          kanal.close();
        },
      };
    },
    beobachten(liste) {
      const kanal = oeffnen();
      const da = new Map<string, { e: Raumeintrag; seit: number }>();
      const zeigen = () => {
        for (const [id, r] of da) if (Date.now() - r.seit > FRISCH) da.delete(id);
        liste([...da.values()].map((r) => r.e));
      };
      kanal.onmessage = ({ data }: MessageEvent<Nachricht>) => {
        if (data.art === 'da') da.set(data.e.id, { e: data.e, seit: Date.now() });
        else if (data.art === 'weg') da.delete(data.id);
        else return;
        zeigen();
      };
      const uhr = setInterval(zeigen, 2000);
      zeigen();
      kanal.postMessage({ art: 'frage' } satisfies Nachricht);
      return () => {
        clearInterval(uhr);
        kanal.close();
      };
    },
  };
}
