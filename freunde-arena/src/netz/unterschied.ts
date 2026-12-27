/**
 * Vergleicht zwei Spielstände und beschreibt nur, was sich geändert hat. So muss der Host nicht in
 * jedem Takt den ganzen Stand verschicken.
 *
 * Ein Unterschied ist eine Liste mit einem Eintrag (neuer Wert), die Zahl 0 (Feld ist weg) oder ein
 * Objekt mit den Unterschieden der einzelnen Felder. Listen gleicher Länge werden Feld für Feld
 * verglichen, sonst ganz ersetzt.
 */
export type Unterschied = [unknown] | 0 | { [feld: string]: Unterschied };

/** Geht niemanden etwas an: Mit dem Zufall ließe sich vorhersagen, was kommt, und der Computer behält seine Pläne für sich. */
const GEHEIM: ReadonlySet<string> = new Set(['zufall', 'computer']);

type Felder = Record<string, unknown>;
const istObjekt = (x: unknown): x is Felder => typeof x === 'object' && x !== null;

/** Kopie zum Verschicken: ohne Geheimes, Orte und Werte auf Tausendstel gerundet. „+ 0“ macht aus −0 eine 0, so wie der Versand. */
export function abschrift<T>(x: T): T {
  if (typeof x === 'number') return ((Number.isInteger(x) ? x : Math.round(x * 1000) / 1000) + 0) as T;
  if (Array.isArray(x)) return x.map(abschrift) as T;
  if (!istObjekt(x)) return x;
  const neu: Felder = {};
  for (const k in x) if (x[k] !== undefined && !GEHEIM.has(k)) neu[k] = abschrift(x[k]);
  return neu as T;
}

/** Was hat sich von `alt` zu `neu` geändert? Zieht `alt` dabei nach. `alt` muss eine `abschrift` sein. */
export function vergleichen(alt: Felder | unknown[], neu: object): { [feld: string]: Unterschied } | null {
  const a = alt as Felder;
  const n = neu as Felder;
  let u: { [feld: string]: Unterschied } | null = null;
  for (const k in n) {
    if (GEHEIM.has(k) || n[k] === undefined) continue;
    const [vorher, jetzt] = [a[k], n[k]];
    let d: Unterschied | null = null;
    if (istObjekt(jetzt) && istObjekt(vorher) && Array.isArray(jetzt) === Array.isArray(vorher) && (!Array.isArray(jetzt) || jetzt.length === (vorher as unknown as unknown[]).length)) {
      d = vergleichen(vorher, jetzt);
    } else {
      const kopie = abschrift(jetzt);
      if (kopie !== vorher) {
        a[k] = kopie;
        d = [kopie];
      }
    }
    if (d) (u ??= {})[k] = d;
  }
  for (const k in a) {
    if (n[k] !== undefined) continue;
    delete a[k];
    (u ??= {})[k] = 0;
  }
  return u;
}

/** Trägt einen Unterschied in einen Stand ein. Objekte, die es weiter gibt, bleiben dieselben. */
export function eintragen(stand: object, u: { [feld: string]: Unterschied }): void {
  const s = stand as Felder;
  for (const k in u) {
    // Der Stand kommt aus dem Netz. Dieser Name würde nicht den Stand ändern, sondern alle Objekte
    if (k === '__proto__') continue;
    const d = u[k];
    if (d === 0) delete s[k];
    else if (Array.isArray(d)) s[k] = d[0];
    else if (istObjekt(s[k])) eintragen(s[k], d);
  }
}
