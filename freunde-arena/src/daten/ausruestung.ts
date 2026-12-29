import type { Faehigkeit, Klasse, Wirkung } from './faehigkeiten';

/**
 * Items und Augments bestehen aus denselben Teilen: Werte, Auslöser („wenn das
 * passiert, dann wirkt jenes“) und wenige Eigenheiten, die eine Regel ändern.
 * Hier stehen nur Daten, gerechnet wird in `src/regeln/ausruestung.ts`.
 */

/** Zuschlag auf die Werte eines Champions. Anteile von 0 bis 1, alles andere in Punkten. */
export interface Wertbonus {
  leben?: number;
  lebenAnteil?: number;
  mana?: number;
  manaProSekunde?: number;
  angriff?: number;
  macht?: number;
  ruestung?: number;
  widerstand?: number;
  /** Anteil auf das eigene Angriffstempo. */
  angriffstempo?: number;
  /** Anteil auf das eigene Lauftempo. */
  tempo?: number;
  /** Fähigkeitstempo, 0,2 sind 20 Punkte. Die Abklingzeit wird durch 1 + Eile geteilt, 100 Punkte halbieren sie also. */
  eile?: number;
  /** Dasselbe nur für die Ultimate, kommt zum Fähigkeitstempo dazu. */
  ultimateEile?: number;
  /** Chance, dass ein Angriff kritisch trifft. */
  krit?: number;
  /** So viel vom Schaden der Angriffe kommt als Leben zurück. */
  lebensraub?: number;
  /** Dasselbe für Fähigkeiten und Effekte. */
  sog?: number;
  /** Dieser Anteil der gegnerischen Rüstung und Magieresistenz zählt nicht. */
  durchschlag?: number;
  /** Festhalten, Verlangsamen und Ähnliches dauert um diesen Anteil kürzer. */
  zaehigkeit?: number;
  /** Mehr Reichweite für Fernkämpfer, in Metern. */
  reichweite?: number;
  /** Mehr Reichweite für Nahkämpfer, in Metern. */
  armlaenge?: number;
  /** Zusätzlicher Schaden kritischer Treffer. */
  kritSchaden?: number;
  /** Jede Heilung, die man bekommt, ist um diesen Anteil größer. */
  heilplus?: number;
  /** Heilung und Schilde, die man dem Partner gibt, sind um diesen Anteil größer. */
  heilkraft?: number;
  /** Zuschlag auf die gesamte Fähigkeitsstärke. */
  machtAnteil?: number;
  /** Dieser Anteil vom Leben oder Mana kommt als Angriffsschaden oder Fähigkeitsstärke dazu. */
  lebenZuAngriff?: number;
  lebenZuMacht?: number;
  manaZuMacht?: number;
}

/**
 * So heißen die Werte im Spiel, mit den Begriffen aus dem Vorbild (Wunsch vom 28.12.2026). `punkte` steht im Code als
 * Anteil und auf dem Bildschirm mal hundert ohne Prozentzeichen: 0,2 Eile sind 20 Fähigkeitstempo.
 */
export const WERTNAMEN: Record<keyof Wertbonus, { name: string; anteil?: boolean; punkte?: boolean; einheit?: string }> = {
  leben: { name: 'Leben' }, lebenAnteil: { name: 'Leben', anteil: true }, mana: { name: 'Mana' }, manaProSekunde: { name: 'Manaregeneration pro Sekunde' },
  angriff: { name: 'Angriffsschaden' }, macht: { name: 'Fähigkeitsstärke' }, ruestung: { name: 'Rüstung' }, widerstand: { name: 'Magieresistenz' },
  angriffstempo: { name: 'Angriffstempo', anteil: true }, tempo: { name: 'Lauftempo', anteil: true }, eile: { name: 'Fähigkeitstempo', punkte: true },
  ultimateEile: { name: 'Fähigkeitstempo für die Ultimate', punkte: true }, krit: { name: 'Chance auf kritische Treffer', anteil: true },
  lebensraub: { name: 'Lebensraub', anteil: true }, sog: { name: 'Heilung durch Fähigkeiten', anteil: true },
  durchschlag: { name: 'Rüstungs- und Magiedurchdringung', anteil: true }, zaehigkeit: { name: 'Zähigkeit', anteil: true },
  kritSchaden: { name: 'kritischer Schaden', anteil: true }, heilplus: { name: 'Heilung, die du bekommst', anteil: true },
  heilkraft: { name: 'Heilung und Schilde für den Partner', anteil: true },
  machtAnteil: { name: 'der gesamten Fähigkeitsstärke', anteil: true }, lebenZuAngriff: { name: 'vom Leben als Angriffsschaden', anteil: true },
  lebenZuMacht: { name: 'vom Leben als Fähigkeitsstärke', anteil: true }, manaZuMacht: { name: 'vom Mana als Fähigkeitsstärke', anteil: true },
  reichweite: { name: 'Reichweite für Fernkämpfer', einheit: ' m' }, armlaenge: { name: 'Reichweite für Nahkämpfer', einheit: ' m' },
};

/** „+16 Angriffsschaden“, „+30 % Angriffstempo“, „+20 Fähigkeitstempo“ */
export function wertzeilen(w: Wertbonus): string[] {
  return (Object.entries(w) as [keyof Wertbonus, number][]).map(([k, v]) => {
    const { name, anteil, punkte, einheit } = WERTNAMEN[k];
    const betrag = String(anteil || punkte ? Math.round(Math.abs(v) * 1000) / 10 : Math.abs(v)).replace('.', ',');
    return `${v < 0 ? '−' : '+'}${betrag}${anteil ? ' %' : einheit ?? ''} ${name}`;
  });
}

export type Anlass =
  /** Eigener Angriff trifft. */
  | 'angriff'
  /** Eigener Angriff trifft kritisch. */
  | 'krit'
  /** Eigene Fähigkeit trifft einen Gegner. */
  | 'faehigkeit'
  /** Eigene Fähigkeit (Q bis R) geht los. */
  | 'zauber'
  | 'ultimate'
  /** Sprung auf D benutzt. */
  | 'husch'
  /** Angriff oder Fähigkeit eines Gegners hat getroffen. */
  | 'getroffen'
  | 'kill'
  /** Ein Gegner fällt, und man war daran beteiligt: Kill oder Vorlage. */
  | 'beteiligt'
  /** Vom Partner wiederbelebt. */
  | 'belebt'
  | 'kampfbeginn'
  /** Runde gewonnen. Nur für Stapel, die bleiben. */
  | 'sieg'
  /** Das eigene Leben ist unter den Anteil `unter` gefallen. */
  | 'notfall'
  /** Alle `pause` Sekunden von selbst. */
  | 'uhr';

export interface Ausloeser {
  wann: Anlass;
  /** Nur jedes n-te Mal. */
  jede?: number;
  /** Mindestens so viele Sekunden bis zum nächsten Mal. */
  pause?: number;
  /** Nur beim ersten Angriff nach einer eigenen Fähigkeit. */
  nachZauber?: boolean;
  /** Anteil des eigenen Lebens für `notfall`. */
  unter?: number;
  /** Wirkung auf das getroffene Ziel, bei `getroffen` auf den Angreifer. */
  aufZiel?: Wirkung[];
  aufMich?: Wirkung[];
  /** Wirkung auf den Partner im Umkreis von 7 Metern. */
  aufPartner?: Wirkung[];
  /** Nur, wenn der Partner im Umkreis von 7 Metern steht. */
  mitPartner?: boolean;
  /** Wirkung auf alle Gegner um die eigene Figur. */
  umMich?: { radius: number; wirkungen: Wirkung[] };
  /** Wirkung auf alle anderen Gegner um das Ziel. */
  umZiel?: { radius: number; wirkungen: Wirkung[] };
  /** Farbe der sichtbaren Welle. Ohne Farbe bleibt der Effekt still. */
  farbe?: number;
}

/** Etwas, das mit der Zeit stärker wird: Bei jedem Anlass kommt ein Stapel mit den Werten `je` dazu. */
export interface Stapel {
  wann: Anlass;
  je: Wertbonus;
  hoechstens: number;
  /** Mindestens so viele Sekunden zwischen zwei Stapeln. */
  pause?: number;
  /** So viele Sekunden nach dem letzten Stapel ist alles wieder weg. */
  dauer?: number;
  /** Bleibt über die Runden bis zum Ende des Matchs. */
  bleibt?: boolean;
}

export interface Eigenheiten {
  /** Größe der Figur, 1 ist normal. */
  groesse?: number;
  /** Einmal je Kampf statt zu fallen: so viele Sekunden unverwundbar, danach mit diesem Anteil Leben weiter. */
  trotz?: { dauer: number; leben: number };
  /** Mehr Schaden gegen Gegner, die unter diesem Anteil ihres Lebens sind. */
  henker?: { unter: number; mehr: number };
  /** Mehr Schaden gegen Gegner, die noch über diesem Anteil ihres Lebens sind. */
  auftakt?: { ueber: number; mehr: number };
  /** Bis zu so viel mehr Schaden, je mehr Leben das Ziel insgesamt hat. Voll zählt es ab 3500. */
  riesentoeter?: number;
  /** Mehr Schaden gegen alle, die festgehalten, verlangsamt oder betäubt sind. */
  gegenGebremste?: number;
  /** Jedes Prozent Lauftempo über dem normalen macht ein Prozent mehr Schaden, höchstens so viel. */
  schwung?: number;
  /** Heilung über das volle Leben hinaus wird zum Schild, höchstens dieser Anteil vom Leben. */
  ueberheilung?: number;
  /** Der Zauber auf F ist um diesen Anteil schneller wieder bereit. */
  zauberEile?: number;
  /** Mehr Schaden, immer. */
  mehrSchaden?: number;
  /** Auch Fähigkeiten können kritisch treffen. */
  kritischeFaehigkeiten?: boolean;
  /** Anteil jeder eigenen Heilung, den der Partner auch bekommt. */
  mitheilen?: number;
  goldJeRunde?: number;
  goldSofort?: number;
  rabatt?: number;
  /** Ersetzt den Zauber auf F. */
  ersetztF?: ZauberId;
  /** Bringt sofort ein zufälliges prismatisches Item. */
  prismatischesItem?: boolean;
}

/** Wer etwas gebrauchen kann. Danach richten sich Angebote, Empfehlungen und Computerspieler. */
export interface Eignung {
  klassen?: Klasse[];
  nurFern?: boolean;
  nurNah?: boolean;
  nurMana?: boolean;
}

interface Teil extends Eignung {
  id: string;
  name: string;
  symbol: string;
  /** Beschreibt die Wirkung, ohne die reinen Werte. */
  text: string;
  werte?: Wertbonus;
  ausloeser?: Ausloeser[];
  stapel?: Stapel;
  eigen?: Eigenheiten;
}

/** Bestimmt die Farbe des Symbols. In welchen Regalen ein Item steht, sagen `klassen`. Nur Schuhe haben ihr eigenes. */
export type Itemgruppe = 'angriff' | 'macht' | 'schutz' | 'support' | 'schuhe' | 'prismatisch';

export interface ItemDaten extends Teil {
  gruppe: Itemgruppe;
  preis: number;
  /** Lässt sich im Kampf mit den Tasten 1 bis 6 benutzen. */
  aktiv?: Omit<Faehigkeit, 'name' | 'symbol' | 'kosten'>;
}

export const SELTENHEITEN = { silber: 'Silber', gold: 'Gold', prismatisch: 'Prismatisch' } as const;
export type Seltenheit = keyof typeof SELTENHEITEN;

/** Was sich durch eine Aufwertung ändert. Was hier fehlt, bleibt wie auf Stufe 1. */
export interface Augmentstufe extends Pick<Teil, 'werte' | 'ausloeser' | 'eigen'> {
  /** Was im Vergleich zu Stufe 1 anders ist, in einem oder zwei kurzen Sätzen. */
  neu: string;
}

/** Was für ein Augment zu tun ist, bevor es wirkt. Gezählt wird über alle Kämpfe hinweg, ausgewertet nach jeder Runde. */
export interface Aufgabe {
  /** `beteiligt` sind Kills und Vorlagen, `siege` gewonnene Runden, der Rest kommt aus der Statistik des Kampfes. */
  zaehlt: 'kills' | 'beteiligt' | 'siege' | 'schaden' | 'erlitten' | 'heilung';
  ziel: number;
  /** Der Auftrag, etwa „Besiege fünf Gegner“. */
  auftrag: string;
  /** Kommt in den Rucksack, sobald die Aufgabe erfüllt ist. */
  item?: string;
}

export interface AugmentDaten extends Teil {
  seltenheit: Seltenheit;
  /** Stufe 2 und 3. Bei einer Aufgabe ist Stufe 2 die Belohnung, höher geht es dann nicht. */
  stufen: readonly [Augmentstufe, Augmentstufe] | readonly [Augmentstufe];
  aufgabe?: Aufgabe;
  /** Setzt `augmentNach`: 1 bis 3, und was diese Stufe ändert. */
  stufe?: number;
  neu?: string;
}

export type ZauberId = 'husch' | 'fersengeld' | 'runde' | 'tuersteher' | 'nachschlag';

/** Prüft ein Item oder Augment und liefert alle Fehler als lesbare Sätze. */
export function teilPruefen(t: ItemDaten | AugmentDaten): string[] {
  const fehler: string[] = [];
  const sagen = (s: string) => fehler.push(`${t.id || '(ohne Id)'}: ${s}`);
  if (!/^[a-z][a-z0-9-]*$/.test(t.id)) sagen('Die Id darf nur Kleinbuchstaben, Ziffern und Bindestriche enthalten.');
  if (!t.name.trim() || !t.symbol) sagen('Name oder Symbol fehlt.');
  const wirkt = !!t.ausloeser?.length || !!t.eigen || !!t.stapel || ('aktiv' in t && !!t.aktiv) || ('aufgabe' in t && !!t.aufgabe);
  if (wirkt && !t.text.trim()) sagen('Der Text zur Wirkung fehlt.');
  if (!wirkt && !t.werte) sagen('Bewirkt nichts.');
  for (const [k, v] of Object.entries(t.werte ?? {})) {
    if (!(k in WERTNAMEN)) sagen(`Den Wert „${k}“ gibt es nicht.`);
    else if ((WERTNAMEN[k as keyof Wertbonus].anteil || WERTNAMEN[k as keyof Wertbonus].punkte) && Math.abs(v) > (('stufe' in t && t.stufe) || 1) * 0.6) sagen(`${k} ist mit ${v} zu hoch. Anteile gehen von 0 bis 0,6, bei Aufwertungen entsprechend höher.`);
  }
  for (const a of t.ausloeser ?? []) {
    if (a.wann === 'uhr' && !a.pause) sagen('Ein Auslöser nach der Uhr braucht eine Pause.');
    if (a.wann === 'notfall' && !(a.unter && a.pause)) sagen('Ein Notfall braucht einen Anteil und eine Pause.');
    if (!a.aufZiel && !a.aufMich && !a.aufPartner && !a.umMich && !a.umZiel) sagen('Ein Auslöser hat keine Wirkung.');
  }
  if ('stufen' in t) for (const x of t.stufen) if (!x.neu.trim() || !(x.werte || x.ausloeser || x.eigen)) sagen('Eine Stufe ändert nichts oder sagt nicht, was sie ändert.');
  const { stapel } = t;
  if (stapel && !(stapel.hoechstens >= 2 && Object.keys(stapel.je).every((k) => k in WERTNAMEN))) sagen('Die Stapel sind falsch beschrieben.');
  if (stapel && !!stapel.dauer === !!stapel.bleibt) sagen('Stapel halten entweder eine Zeit lang oder bis zum Ende des Matchs.');
  if ('preis' in t && !(t.preis >= 300 && t.preis <= 5000)) sagen(`Der Preis ${t.preis} liegt nicht zwischen 300 und 5000.`);
  return fehler;
}
