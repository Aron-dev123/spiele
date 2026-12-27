import type { Leitung } from './leitung';
import { ALLE, type Signal, type Vermittlung } from './vermittlung';

/** Solange nur Fenster auf demselben Rechner verbunden werden, braucht es keinen Helfer im Internet. */
const HELFER: RTCConfiguration = { iceServers: [] };
/** So oft fragt ein Gast nach einem offenen Raum, in Millisekunden. */
const ANRUF_ALLE = 1000;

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
  readonly verbindung = new RTCPeerConnection(HELFER);
  private readonly warten: RTCIceCandidateInit[] = [];

  constructor(private readonly v: Vermittlung, private readonly an: string) {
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

/** Öffnet einen Raum. Für jeden, der anruft, kommt eine Leitung. Zurück kommt, wie man ihn wieder schließt. */
export function raumOeffnen(v: Vermittlung, raum: string, beiLeitung: (l: Leitung) => void): () => void {
  const offen = new Map<string, Aufbau>();
  v.beiSignal = (von, s) => {
    if (s.art !== 'anruf') return void offen.get(von)?.annehmen(s).catch(still);
    if (offen.has(von) || (s.raum && s.raum !== raum)) return;
    const a = new Aufbau(v, von);
    offen.set(von, a);
    const kanal = a.verbindung.createDataChannel('arena');
    const leitung = new Direktleitung(a.verbindung, kanal);
    kanal.onopen = () => beiLeitung(leitung);
    a.beschreiben().catch(still);
  };
  return () => v.schliessen();
}

/** Sucht einen offenen Raum, bis einer antwortet, mit `raum` nur diesen einen. Zurück kommt, wie man die Suche abbricht. */
export function raumSuchen(v: Vermittlung, raum: string | null, beiLeitung: (l: Leitung) => void): () => void {
  let host: string | null = null;
  let aufbau: Aufbau | null = null;
  let fertig = false;
  const anrufen = () => {
    if (!host) v.senden(ALLE, { art: 'anruf', ...(raum && { raum }) });
  };
  const uhr = setInterval(anrufen, ANRUF_ALLE);
  const aufhoeren = () => {
    clearInterval(uhr);
    v.schliessen();
  };
  v.beiSignal = (von, s) => {
    if (s.art === 'anruf' || (host && host !== von)) return;
    if (!aufbau) {
      host = von;
      aufbau = new Aufbau(v, von);
      const { verbindung } = aufbau;
      verbindung.ondatachannel = ({ channel }) => {
        const leitung = new Direktleitung(verbindung, channel);
        const los = () => {
          if (fertig) return;
          fertig = true;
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
    fertig = true;
    aufhoeren();
    aufbau?.verbindung.close();
  };
}
