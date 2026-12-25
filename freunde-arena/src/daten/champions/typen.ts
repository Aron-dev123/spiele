import { type KampfDaten, kampfPruefen } from '../faehigkeiten';

/** Zubehör, das sich je Grundfigur ein- und ausblenden lässt (Namen aus den KayKit-Dateien). */
export const ZUBEHOER = {
  ritter: ['1H_Sword', '1H_Sword_Offhand', '2H_Sword', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', 'Knight_Helmet', 'Knight_Cape'],
  barbar: ['1H_Axe', '1H_Axe_Offhand', '2H_Axe', 'Barbarian_Round_Shield', 'Mug', 'Barbarian_Hat', 'Barbarian_Cape'],
  magier: ['1H_Wand', '2H_Staff', 'Spellbook', 'Spellbook_open', 'Mage_Hat', 'Mage_Cape'],
  schurke: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
  kapuze: ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Throwable', 'Rogue_Cape'],
} as const;
export type Grundfigur = keyof typeof ZUBEHOER;

/** Anlässe, zu denen eine Figur etwas sagt. */
export const ANLAESSE = {
  start: 'Kampf beginnt', kill: 'Gegner besiegt', gefallen: 'selbst am Boden', belebt: 'wiederbelebt', sieg: 'gewonnen',
  q: 'Q', w: 'W', e: 'E', r: 'Ultimate', pause: 'Pause beginnt', leer: 'nichts zu holen', voll: 'Vorrat voll',
  rastet: 'rastet aus', trumpf: 'Trumpf trifft', daneben: 'Trumpf daneben', strobo: 'W verwandelt', tanz: 'E verwandelt',
  gelueftet: 'lüftet die Hütchen', rechnung: 'Rechnung wird fällig', kopfnuss: 'verstärkter Schlag', enttarnt: 'Doppelgänger geplatzt',
  story: 'Story voll', gefunden: 'Versteckten Gegner gewittert',
  ass: 'vierter Ball trifft', witz: 'erzählt einen Witz', gezinkt: 'gezinkte Fähigkeit',
  ueberredet: 'Partner hat gezaubert', abschluss: 'Endabrechnung',
  gewonnen: 'Wette gewonnen', verloren: 'Wette verloren', ziel: 'Schlussrunde geschafft',
  stempel: 'neuer Stempel im Reisepass',
  fussvolk: 'Mitarbeiter rennt los',
  extrem: 'zwischen zwei Extremen gewechselt', prosit: 'aufgeladener Schlag trifft',
  aufwachen: 'aus dem Tiefschlaf aufgewacht', ruhig: 'Betäubung prallt ab',
  kombo: 'volle Kombo', rauch: 'riecht Rauch',
} as const;
export type Anlass = keyof typeof ANLAESSE;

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
  geschichte: string | null;
  sprueche: string[];
  /** Kurze Sätze über der Figur im Kampf, je Anlass. */
  ausrufe?: Partial<Record<Anlass, string[]>>;
  /** Worte, die Treffer und Flächen aufsteigen lassen: beim Sammeln und in der Ultimate. */
  woerter?: { gesammelt: string[]; flaeche: string[] };
  /** Was verwirrten Gegnern durch den Kopf geht. */
  verwirrtexte?: string[];
  /** Was Gegner sagen, die dieser Champion nach Hause schickt. */
  heimtexte?: string[];
  /** Was Gegner sagen, die diesem Champion hinterherlaufen. */
  betoerttexte?: string[];
  /** Was Gegner sagen, die sich gerade einen Witz anhören mussten. */
  witztexte?: string[];
  /** Was Gegner sagen, die dieser Champion am Zaubern hindert. */
  stummtexte?: string[];
  /** Was in den Sprechblasen steht, die dieser Champion durch die Gegend schickt. */
  ansagen?: string[];
  /** Was die Jugendlichen dieses Champions den Gegnern erzählen. */
  gruppentexte?: string[];
  /** Was über den Köpfen kreist, wenn dieser Champion jemanden betäubt. Sonst Sterne. */
  betaeubungszeichen?: 'fragezeichen' | 'tropfen';
  /** Worin festgehaltene Gegner stecken. Sonst Eis. */
  fesselzeichen?: 'schokolade' | 'strohballen';
  /** Was über dem Kopf schwebt, solange ein Schild dieses Champions hält. */
  schildzeichen?: 'blumenkranz';
  /** Was bei jedem Schlag von der Waffe abfällt. Verwandelt kämpft der Champion ohne sie. */
  spritzer?: 'schokolade' | 'bier' | 'daunen' | 'knoepfe';
  staerke: string | null;
  schwaeche: string | null;
  /** Klasse, Werte und Fähigkeiten. Bei Testfiguren von einer der vier Testklassen geliehen. */
  kampf: KampfDaten;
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
  kampfPruefen(c.kampf).forEach(sagen);
  if (!(c.figur.farbton >= 0 && c.figur.farbton < 360)) sagen('Der Farbton muss zwischen 0 und 359 liegen.');
  const erlaubt: readonly string[] | undefined = ZUBEHOER[c.figur.grundfigur];
  if (!erlaubt) sagen(`Grundfigur ${c.figur.grundfigur} gibt es nicht.`);
  else for (const z of c.figur.zubehoer) if (!erlaubt.includes(z)) sagen(`Zubehör ${z} gehört nicht zu ${c.figur.grundfigur}.`);
  if (c.status !== 'testfigur') {
    for (const feld of ['titel', 'geschichte', 'staerke', 'schwaeche'] as const) {
      if (!c[feld]) sagen(`Das Feld „${feld}“ fehlt.`);
    }
    for (const [anlass, liste] of Object.entries(c.ausrufe ?? {})) {
      if (!liste.length || liste.some((t) => t.length > 48)) sagen(`Die Ausrufe zu „${anlass}“ sind leer oder zu lang.`);
    }
    if (c.sprueche.length < 3) sagen('Es braucht mindestens drei Sprüche.');
  }
  return fehler;
}
