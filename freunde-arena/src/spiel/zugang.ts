/**
 * Passwortabfrage für die Entwicklungszeit. Sie hält zufällige Besucher der
 * Webseite fern, mehr nicht: Der Quelltext ist öffentlich, und wer sich
 * auskennt, kommt daran vorbei.
 *
 * Neues Passwort: `npm run passwort -- neuespasswort` und den Wert hier
 * eintragen. `null` schaltet die Abfrage ganz ab.
 */
const PRUEFWERT: string | null = 'y8bh2zylxe';
const SPEICHERORT = 'freunde-arena-zugang';

/** Einfacher Prüfwert (Verfahren: cyrb53), damit das Passwort nicht im Klartext dasteht. */
export function pruefwert(passwort: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const z of `freunde-arena:${passwort.trim()}`) {
    const c = z.codePointAt(0)!;
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Wartet, bis das richtige Passwort eingegeben ist. Danach fragt derselbe Browser nicht noch einmal. */
export async function zugangAbwarten(ort: HTMLElement): Promise<void> {
  if (!PRUEFWERT || import.meta.env.DEV) return;
  try {
    if (localStorage.getItem(SPEICHERORT) === PRUEFWERT) return;
  } catch {
    // Ohne Speicher wird bei jedem Start gefragt
  }
  const formular = ort.querySelector<HTMLFormElement>('form')!;
  const feld = formular.querySelector('input')!;
  const meldung = formular.querySelector<HTMLElement>('[role=alert]')!;
  ort.classList.add('gesperrt');
  feld.focus();
  await new Promise<void>((weiter) => {
    formular.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pruefwert(feld.value) !== PRUEFWERT) {
        meldung.textContent = 'Das Passwort stimmt nicht.';
        feld.select();
        return;
      }
      try {
        localStorage.setItem(SPEICHERORT, PRUEFWERT);
      } catch {
        // siehe oben
      }
      ort.classList.remove('gesperrt');
      weiter();
    });
  });
}
