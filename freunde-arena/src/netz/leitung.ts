/**
 * Eine Verbindung zwischen zwei Teilnehmern. Was darunter liegt, ist dem Spiel egal: eine direkte
 * Verbindung zwischen zwei Browsern, der kurze Weg im selben Fenster oder später ein Server.
 * Nachrichten kommen vollständig und in der richtigen Reihenfolge an.
 */
export interface Leitung {
  senden(text: string): void;
  schliessen(): void;
  beiNachricht: (text: string) => void;
  /** Die Verbindung ist weg, von welcher Seite auch immer. Kommt höchstens einmal, nie nach eigenem `schliessen`. */
  beiEnde: () => void;
}

class KurzerWeg implements Leitung {
  gegenueber: KurzerWeg | null = null;
  beiNachricht: (text: string) => void = () => {};
  beiEnde: () => void = () => {};

  senden(text: string): void {
    this.gegenueber?.beiNachricht(text);
  }

  schliessen(): void {
    const g = this.gegenueber;
    if (!g) return;
    this.gegenueber = g.gegenueber = null;
    g.beiEnde();
  }
}

/** Zwei verbundene Enden im selben Fenster. So spielt der Host in seinem eigenen Match mit wie jeder andere. */
export function kurzerWeg(): [Leitung, Leitung] {
  const [a, b] = [new KurzerWeg(), new KurzerWeg()];
  a.gegenueber = b;
  b.gegenueber = a;
  return [a, b];
}

/**
 * Macht eine Leitung künstlich langsam, zum Ausprobieren auf einem Rechner. `laufzeit` sind die
 * Millisekunden für hin und zurück, jede Nachricht braucht mal etwas mehr und mal etwas weniger.
 */
export function langsam(l: Leitung, laufzeit: number): Leitung {
  const tragen = (beiAnkunft: (text: string) => void) => {
    let letzte = 0;
    return (text: string) => {
      const jetzt = performance.now();
      letzte = Math.max(letzte, jetzt + (laufzeit / 2) * (0.85 + Math.random() * 0.3));
      setTimeout(() => beiAnkunft(text), letzte - jetzt);
    };
  };
  const hin = tragen((t) => l.senden(t));
  const neu: Leitung = { senden: hin, schliessen: () => l.schliessen(), beiNachricht: () => {}, beiEnde: () => {} };
  l.beiNachricht = tragen((t) => neu.beiNachricht(t));
  l.beiEnde = () => neu.beiEnde();
  return neu;
}
