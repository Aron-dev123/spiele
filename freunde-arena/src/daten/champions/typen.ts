export const KLASSEN = ['assassine', 'kaempfer', 'magier', 'schuetze', 'tank', 'unterstuetzer'] as const;
export type Klasse = (typeof KLASSEN)[number];

/** Zubehör, das sich je Grundfigur ein- und ausblenden lässt (Namen aus den KayKit-Dateien). */
export const ZUBEHOER = {
  ritter: ['1H_Sword', '1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', 'Knight_Helmet', 'Knight_Cape'],
  barbar: ['1H_Axe', '1H_Axe_Offhand', '2H_Axe', 'Barbarian_Round_Shield', 'Mug', 'Barbarian_Hat', 'Barbarian_Cape'],
  magier: ['1H_Wand', '2H_Staff', 'Spellbook', 'Spellbook_open', 'Mage_Hat', 'Mage_Cape'],
  schurke: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
  kapuze: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
} as const;
export type Grundfigur = keyof typeof ZUBEHOER;

export interface ChampionDaten {
  id: string;
  /** Spitzname oder Championname, niemals ein voller Nachname. */
  name: string;
  /**
   * testfigur: Platzhalter ohne Angaben zur Person.
   * vorschlag: ausgearbeitet, wartet auf Freigabe.
   * freigegeben: darf so ins Spiel.
   */
  status: 'testfigur' | 'vorschlag' | 'freigegeben';
  titel: string | null;
  klasse: Klasse | null;
  geschichte: string | null;
  sprueche: string[];
  staerke: string | null;
  schwaeche: string | null;
  werte: {
    /** Laufgeschwindigkeit in Metern pro Sekunde. */
    tempo: number;
  };
  figur: {
    grundfigur: Grundfigur;
    zubehoer: string[];
    /** Farbton der Kleidung in Grad auf dem Farbkreis (0 bis 359). */
    farbton: number;
  };
}

/** Prüft eine Championdatei und liefert alle Fehler als lesbare Sätze. */
export function championPruefen(c: ChampionDaten): string[] {
  const fehler: string[] = [];
  const sagen = (t: string) => fehler.push(`${c.id || '(ohne Id)'}: ${t}`);
  if (!/^[a-z][a-z0-9-]*$/.test(c.id)) sagen('Die Id darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten.');
  if (!c.name.trim()) sagen('Der Name fehlt.');
  if (c.klasse !== null && !KLASSEN.includes(c.klasse)) sagen(`Klasse ${c.klasse} gibt es nicht.`);
  if (!(c.werte.tempo >= 2 && c.werte.tempo <= 7)) sagen('Das Tempo muss zwischen 2 und 7 liegen.');
  if (!(c.figur.farbton >= 0 && c.figur.farbton < 360)) sagen('Der Farbton muss zwischen 0 und 359 liegen.');
  const erlaubt: readonly string[] | undefined = ZUBEHOER[c.figur.grundfigur];
  if (!erlaubt) sagen(`Grundfigur ${c.figur.grundfigur} gibt es nicht.`);
  else for (const z of c.figur.zubehoer) if (!erlaubt.includes(z)) sagen(`Zubehör ${z} gehört nicht zu ${c.figur.grundfigur}.`);
  if (c.status !== 'testfigur') {
    for (const feld of ['titel', 'klasse', 'geschichte', 'staerke', 'schwaeche'] as const) {
      if (!c[feld]) sagen(`Das Feld „${feld}“ fehlt.`);
    }
    if (c.sprueche.length < 3) sagen('Es braucht mindestens drei Sprüche.');
  }
  return fehler;
}
