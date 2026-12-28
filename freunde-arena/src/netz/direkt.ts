import type { Leitung } from './leitung';
import type { Signal, Vermittlung } from './vermittlung';

/** So oft klopft ein Gast an, bis der Host antwortet, in Millisekunden. */
const ANRUF_ALLE = 2000;
/** Hat der Host geantwortet, muss die direkte Verbindung in dieser Zeit stehen, in Millisekunden. Meist dauert es zwei Sekunden, auf einem ausgelasteten Rechner auch einmal vierzehn. */
const AUFBAUZEIT = 25_000;

/** Eine direkte Verbindung zwischen zwei Browsern (WebRTC). */
class Direktleitung implements Leitung {
  beiNachricht: (text: string) => void = () => {};
  beiEnde: () => void = () => {};
  private vorbei = false;

  constructor(private readonly verbindung: RTCPeerConnection, private readonly kanal: RTCDataChannel) {
    kanal.onmessage = (e) => {
      if (!this.vorbei) this.beiNachricht(String(e.data));
    };
    kanal.onclose = () => this.weg();
    verbindung.addEventListener('connectionstatechange', () => {
      if (verbindung.connectionState === 'failed') this.weg();
    });
  }

  senden(text: string): void {
    if (this.kanal.readyState === 'open') this.kanal.send(text);
  }

  schliessen(): void {
    if (this.vorbei) return;
    this.vorbei = true;
    // Was noch unterwegs ist, soll ankommen, zum Beispiel „Der Host macht zu“
    this.kanal.close();
    setTimeout(() => this.verbindung.close(), 500);
  }

  private weg(): void {
    if (this.vorbei) return;
    this.vorbei = true;
    this.verbindung.close();
    this.beiEnde();
  }
}

/** Tauscht Adressen aus. Kandidaten dürfen erst dazu, wenn die Gegenseite beschrieben ist. */
class Aufbau {
  readonly verbindung: RTCPeerConnection;
  private readonly warten: RTCIceCandidateInit[] = [];

  constructor(private readonly v: Vermittlung, private readonly an: string, iceServers: RTCIceServer[]) {
    this.verbindung = new RTCPeerConnection({ iceServers });
    this.verbindung.onicecandidate = ({ candidate }) => {
      if (candidate) v.senden(an, { art: 'weg', kandidat: candidate.toJSON() });
    };
  }

  async beschreiben(): Promise<void> {
    await this.verbindung.setLocalDescription();
    const { type, sdp } = this.verbindung.localDescription!;
    this.v.senden(this.an, { art: 'beschreibung', sdp: { type, sdp } });
  }

  async annehmen(s: Signal): Promise<void> {
    if (s.art === 'weg') {
      if (this.verbindung.remoteDescription) await this.verbindung.addIceCandidate(s.kandidat);
      else this.warten.push(s.kandidat);
    }
    if (s.art !== 'beschreibung') return;
    await this.verbindung.setRemoteDescription(s.sdp);
    for (const k of this.warten.splice(0)) await this.verbindung.addIceCandidate(k);
    if (s.sdp.type === 'offer') await this.beschreiben();
  }
}

const still = (e: unknown): void => console.info('Verbindungsaufbau:', e);

/** Nimmt Anrufe an. Für jeden, der in den Raum möchte, kommt eine Leitung. Zurück kommt, wie man ihn wieder schließt. */
export function raumOeffnen(v: Vermittlung, helfer: RTCIceServer[], beiLeitung: (l: Leitung) => void): () => void {
  const offen = new Map<string, Aufbau>();
  v.beiSignal = (von, s) => {
    if (s.art !== 'anruf') return void offen.get(von)?.annehmen(s).catch(still);
    if (offen.has(von)) return;
    const a = new Aufbau(v, von, helfer);
    offen.set(von, a);
    a.verbindung.addEventListener('connectionstatechange', () => {
      if (['failed', 'closed'].includes(a.verbindung.connectionState)) offen.delete(von);
    });
    const kanal = a.verbindung.createDataChannel('arena');
    const leitung = new Direktleitung(a.verbindung, kanal);
    kanal.onopen = () => beiLeitung(leitung);
    a.beschreiben().catch(still);
  };
  return () => v.schliessen();
}

/**
 * Ruft einen Raum an, bis der Host antwortet. `beiScheitern` heißt: Er hat geantwortet, aber eine
 * direkte Verbindung kam nicht zustande. `beiAntwort` meldet, dass es ihn gibt. Zurück kommt, wie man
 * den Anruf abbricht.
 */
export function raumAnrufen(v: Vermittlung, raum: string, helfer: RTCIceServer[], beiLeitung: (l: Leitung) => void, beiScheitern: () => void, beiAntwort: () => void = () => {}): () => void {
  let aufbau: Aufbau | null = null;
  let fertig = false;
  let frist: ReturnType<typeof setTimeout> | undefined;
  const anrufen = () => {
    if (!aufbau) v.senden(raum, { art: 'anruf' });
  };
  const uhr = setInterval(anrufen, ANRUF_ALLE);
  const aufhoeren = () => {
    fertig = true;
    clearInterval(uhr);
    clearTimeout(frist);
    v.schliessen();
  };
  const scheitern = () => {
    if (fertig) return;
    aufhoeren();
    aufbau?.verbindung.close();
    beiScheitern();
  };
  v.beiSignal = (von, s) => {
    if (fertig || von !== raum || s.art === 'anruf') return;
    if (!aufbau) {
      aufbau = new Aufbau(v, raum, helfer);
      const { verbindung } = aufbau;
      frist = setTimeout(scheitern, AUFBAUZEIT);
      beiAntwort();
      verbindung.addEventListener('connectionstatechange', () => {
        if (verbindung.connectionState === 'failed') scheitern();
      });
      verbindung.ondatachannel = ({ channel }) => {
        const leitung = new Direktleitung(verbindung, channel);
        const los = () => {
          if (fertig) return;
          aufhoeren();
          beiLeitung(leitung);
        };
        if (channel.readyState === 'open') los();
        else channel.onopen = los;
      };
    }
    aufbau.annehmen(s).catch(still);
  };
  anrufen();
  return () => {
    if (fertig) return;
    aufhoeren();
    aufbau?.verbindung.close();
  };
}
