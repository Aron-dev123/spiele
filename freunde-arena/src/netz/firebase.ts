import { initializeApp } from 'firebase/app';
import { type Database, type DatabaseReference, getDatabase, goOffline, goOnline, onChildAdded, onDisconnect, onValue, push, ref, remove, serverTimestamp, set } from 'firebase/database';
import { kennung } from './protokoll';
import type { Raumeintrag, Stoerung, Treffpunkt } from './treffpunkt';
import type { Signal, Vermittlung } from './vermittlung';

/**
 * In derselben Datenbank liegen die echten Spielstände von 20 Ab. Hier wird deshalb nur unter
 * `arena2` gelesen und geschrieben, nie darüber. Was dort erlaubt ist, steht in FORTSCHRITT.md.
 */
const DATENBANK = 'https://schaefer-games-default-rtdb.europe-west1.firebasedatabase.app/';
const BEREICH = 'arena2';
/** So oft sagt ein Host, dass es ihn noch gibt, und so lange gilt das, in Millisekunden. */
const LEBENSZEICHEN = 30_000;
const FRISCH = 90_000;
/** Kommt so lange keine Verbindung zustande, erfährt es der Spieler. */
const GEDULD = 8000;

let db: Database | null = null;
let nutzer = 0;

/** Verbunden ist die Datenbank nur, solange jemand sie braucht. Der kostenlose Tarif erlaubt 100 Verbindungen auf einmal, zusammen mit 20 Ab. */
function benutzen(): { db: Database; fertig: () => void } {
  if (!db) db = getDatabase(initializeApp({ databaseURL: DATENBANK }, 'arena2'));
  if (nutzer++ === 0) goOnline(db);
  let offen = true;
  return {
    db,
    fertig() {
      if (!offen) return;
      offen = false;
      // Was gerade noch gelöscht wird, soll vorher ankommen
      setTimeout(() => {
        if (--nutzer === 0) goOffline(db!);
      }, 1500);
    },
  };
}

const istGesperrt = (e: unknown): boolean => /permission[_ ]denied/i.test(String((e as Error)?.message ?? e));

/** Ruft `beiVerbindung` bei jeder neuen Verbindung auf und meldet, wenn keine zustande kommt. */
function verbindungBeobachten(d: Database, beiVerbindung: () => void, beiStoerung: (s: Stoerung) => void): () => void {
  let uhr: ReturnType<typeof setTimeout> | undefined;
  const warten = () => {
    clearTimeout(uhr);
    uhr = setTimeout(() => beiStoerung('offline'), GEDULD);
  };
  warten();
  const ab = onValue(ref(d, '.info/connected'), (s) => {
    if (s.val() !== true) return warten();
    clearTimeout(uhr);
    beiVerbindung();
  });
  return () => {
    clearTimeout(uhr);
    ab();
  };
}

/** Was in der Datenbank steht, kann jeder hineingeschrieben haben. */
function lesen(id: string, x: unknown): (Raumeintrag & { zeit: number }) | null {
  const r = x as Partial<Raumeintrag & { zeit: number }> | null;
  if (!r || typeof r.name !== 'string' || typeof r.plaetze !== 'number' || typeof r.zeit !== 'number' || typeof r.fassung !== 'number') return null;
  return { id, name: r.name.slice(0, 20), plaetze: Math.min(8, Math.max(1, Math.round(r.plaetze))), laeuft: r.laeuft === true, fassung: r.fassung, zeit: r.zeit };
}

function vermittlung(adresse = kennung()): Vermittlung {
  const { db: d, fertig } = benutzen();
  const kasten = ref(d, `${BEREICH}/post/${adresse}`);
  /** Eigene Zettel in fremden Kästen. Holt sie niemand ab, etwa nach einem Absturz des Hosts, verschwinden sie mit uns. */
  const verschickt: DatabaseReference[] = [];
  const v: Vermittlung = {
    adresse,
    beiSignal: () => {},
    senden(an, signal) {
      const zettel = push(ref(d, `${BEREICH}/post/${an}`));
      verschickt.push(zettel);
      onDisconnect(zettel).remove().catch(() => {});
      set(zettel, { von: adresse, text: JSON.stringify(signal), zeit: serverTimestamp() }).catch((e: unknown) => console.info('Vermittlung:', e));
    },
    schliessen() {
      ab();
      abInfo();
      for (const ort of [kasten, ...verschickt]) remove(ort).catch(() => {});
      fertig();
    },
  };
  // Bleibt nach einem Absturz nichts liegen
  const abInfo = onValue(ref(d, '.info/connected'), (s) => {
    if (s.val() === true) onDisconnect(kasten).remove().catch(() => {});
  });
  const ab = onChildAdded(kasten, (s) => {
    const { von, text } = (s.val() ?? {}) as { von?: unknown; text?: unknown };
    remove(s.ref).catch(() => {});
    if (typeof von !== 'string' || typeof text !== 'string') return;
    try {
      v.beiSignal(von, JSON.parse(text) as Signal);
    } catch (e) {
      console.info('Vermittlung:', e);
    }
  }, (e) => console.info('Vermittlung:', e.message));
  return v;
}

export const firebasetreffpunkt: Treffpunkt = {
  helfer: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }],
  vermittlung,

  anmelden(erster, beiStoerung) {
    const { db: d, fertig } = benutzen();
    let e = erster;
    const ort: DatabaseReference = ref(d, `${BEREICH}/raeume/${e.id}`);
    const schreiben = () => {
      const { name, plaetze, laeuft, fassung } = e;
      set(ort, { name, plaetze, laeuft, fassung, zeit: serverTimestamp() }).then(() => beiStoerung(null), (x: unknown) => beiStoerung(istGesperrt(x) ? 'gesperrt' : 'offline'));
    };
    // Bricht die Verbindung des Hosts ab, löscht die Datenbank den Raum von selbst
    const ab = verbindungBeobachten(d, () => {
      onDisconnect(ort).remove().catch(() => {});
      schreiben();
    }, beiStoerung);
    const uhr = setInterval(schreiben, LEBENSZEICHEN);
    return {
      aendern(neu) {
        e = neu;
        schreiben();
      },
      abmelden() {
        clearInterval(uhr);
        ab();
        remove(ort).catch(() => {});
        fertig();
      },
    };
  },

  beobachten(liste, beiStoerung) {
    const { db: d, fertig } = benutzen();
    let raeume: (Raumeintrag & { zeit: number })[] | null = null;
    let versatz = 0;
    const zeigen = () => {
      if (raeume) liste(raeume.filter((r) => Date.now() + versatz - r.zeit < FRISCH).map(({ zeit: _, ...r }) => r));
    };
    const abVersatz = onValue(ref(d, '.info/serverTimeOffset'), (s) => {
      versatz = Number(s.val()) || 0;
    });
    const abVerbindung = verbindungBeobachten(d, zeigen, beiStoerung);
    const ab = onValue(ref(d, `${BEREICH}/raeume`), (s) => {
      raeume = [];
      s.forEach((k) => {
        const r = lesen(k.key!, k.val());
        if (r) raeume!.push(r);
      });
      zeigen();
    }, (e) => beiStoerung(istGesperrt(e) ? 'gesperrt' : 'offline'));
    const uhr = setInterval(zeigen, 10_000);
    return () => {
      clearInterval(uhr);
      ab();
      abVersatz();
      abVerbindung();
      fertig();
    };
  },
};
