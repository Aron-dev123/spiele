import type { ZauberId } from '../daten/ausruestung';
import type { Ausloesetaste, Kampfwerte, Taste, Wirkung, Zustandsart } from '../daten/faehigkeiten';
import type { PflanzenId } from '../daten/pflanzen';
import type { Punkt } from './geometrie';
import type { ZufallsZustand } from './zufall';

/** Feste Zeitschritte: 60 Rechenschritte („Takte“) pro Sekunde. */
export const TAKTE_PRO_SEKUNDE = 60;
export const TAKT = 1 / TAKTE_PRO_SEKUNDE;
export const inTakten = (sekunden: number): number => Math.max(1, Math.round(sekunden * TAKTE_PRO_SEKUNDE));

/**
 * Der einzige Weg, das Spiel zu beeinflussen. Mensch, Computer und später
 * Mitspieler im Netz schicken dieselben Befehle.
 */
export type Befehl =
  | { art: 'bewegen'; einheit: number; ziel: Punkt }
  | { art: 'angreifen'; einheit: number; ziel: number }
  | { art: 'angriffsbewegung'; einheit: number; ziel: Punkt }
  /** Fähigkeit, Zauber auf D oder F oder ein Item auf 1 bis 6. */
  | { art: 'faehigkeit'; einheit: number; taste: Ausloesetaste; ziel: Punkt }
  /** Hingehen und auf eine Pflanze einschlagen. */
  | { art: 'pfluecken'; einheit: number; pflanze: number }
  /** Zum Portal laufen und hindurchgehen. */
  | { art: 'portal'; einheit: number; portal: number }
  /** Zeichen an den Partner: „hier angreifen“ oder „zurück“. Geht auch vom Boden aus. */
  | { art: 'ping'; einheit: number; was: Pingart; ziel: Punkt }
  | { art: 'stopp'; einheit: number }
  /** Nur im Übungsmodus: Schalter umlegen oder den Partner umfallen lassen, um das Wiederbeleben zu üben. */
  | { art: 'ueben'; einheit: number; was: Uebungsschalter | 'partnerUmwerfen'; an: boolean };

export type Pingart = 'angriff' | 'rueckzug';

/** Eine Puppe steht nur da. Es gibt sie im Übungsmodus. */
export type Steuerung = 'mensch' | 'computer' | 'puppe';

/** `ohneWarten` lässt Fähigkeiten sofort wieder bereit sein, mit `wehren` kämpfen die Gegner. */
export type Uebungsschalter = 'ohneWarten' | 'wehren';

/** Wie gut ein Computerspieler spielt. Was die Stufen unterscheidet, steht in `computer.ts`. */
export const KOENNEN = ['leicht', 'mittel', 'schwer'] as const;
export type Koennen = (typeof KOENNEN)[number];

export interface Zustand {
  art: Zustandsart;
  /** Takt, ab dem der Zustand endet. */
  bis: number;
  staerke: number;
  /** Wer ihn ausgelöst hat. */
  von: number;
}

/** Welcher Baustein welcher Fähigkeit etwas ausgelöst hat. `verwandelt` merkt sich die Form, in der das war. */
export interface Herkunft {
  taste: Ausloesetaste;
  nr: number;
  verwandelt: boolean;
}

/** Sprung aus eigener Kraft oder Stoß durch einen Gegner. */
export interface Verschiebung {
  eigen: boolean;
  von: Punkt;
  nach: Punkt;
  beginn: number;
  ende: number;
  /** Woher Treffer und Landung stammen, nur bei eigenen Sprüngen. */
  taste: Ausloesetaste | null;
  nr: number;
  verwandelt: boolean;
  /** Wer auf dem Weg schon getroffen wurde. */
  getroffen: number[];
  /** Wurde die Figur geworfen? Dann steht hier, von wem, und `taste` und `nr` sagen, was bei der Landung passiert. */
  werfer: number | null;
  /** Zuschlag durch die Passive, gilt für Treffer unterwegs und bei der Landung. */
  kraft: number;
  /** Scheitelhöhe des Flugs in Metern, nur fürs Bild. */
  hoch: number;
  /** Unterwegs zwischen zwei Portalen? */
  portal: boolean;
}

/** Etwas, das erst später wirkt, zum Beispiel eine Rechnung. */
export interface Nachwirkung {
  id: number;
  von: number;
  ziel: number;
  zeichen: string;
  beginn: number;
  /** Takt, in dem es wirkt. */
  faellig: number;
  wirkungen: Wirkung[];
  /** Nur bei einer Wette: Das bekommt `von`, wenn das Ziel vorher fällt. Auch `wirkungen` treffen dann `von`. */
  gewinn: Wirkung[] | null;
}

/** Was die Figur gerade tut und wann es wirkt. */
export type Handlung =
  /** `pflanze`: Der Schlag gilt einer Pflanze, `ziel` ist dann `NIEMAND`. */
  | { art: 'angriff'; ziel: number; pflanze: number | null; beginn: number; wirkt: number }
  | { art: 'faehigkeit'; taste: Ausloesetaste; verwandelt: boolean; ziel: Punkt; beginn: number; wirkt: number };

export interface Statistik {
  schaden: number;
  erlitten: number;
  heilung: number;
  kills: number;
  /** Wie oft die Figur selbst zu Boden ging. */
  tode: number;
  /** Wie oft sie einem Partner beim Kill geholfen hat. */
  vorlagen: number;
}

/** Was eine Figur aus dem Match in den Kampf mitbringt. */
export interface Ausstattung {
  stufe: number;
  items: string[];
  augments: string[];
  /** Ids der gekauften Wertepakete. */
  pakete: string[];
  /** So viele Takte dauert es noch, bis die Ultimate bereit ist. */
  ultimateRest: number;
  /** Ist der Sprung auf D in dieser Runde erlaubt? */
  huschBereit: boolean;
  /** Gesammelte Stapel je Item oder Augment, die über die Runden bleiben. */
  stapel: Record<string, number>;
  /** Ab Runde 3 erlaubt. */
  ultimateFrei: boolean;
  /** Nur mit dem passenden Gaststar: Nach so vielen Sekunden geht der Sprung auf D im selben Kampf wieder. Sonst null. */
  huschPause: number | null;
  /** Nur mit dem passenden Gaststar: Alle sind größer und halten mehr aus. */
  riese: boolean;
  /** Nur mit dem passenden Gaststar: Wiederbeleben geht zweimal in derselben Runde. */
  zweiteHilfe: boolean;
}

export interface Einheit {
  /** Im Match dieselbe Zahl wie der Platz, in einzelnen Kämpfen einfach durchgezählt. */
  id: number;
  /** Platz 0 bis 7 im Match. */
  platz: number;
  team: number;
  champion: string;
  steuerung: Steuerung;
  /** Gilt, solange der Computer diesen Platz steuert. */
  koennen: Koennen;
  x: number;
  z: number;
  /** Blickrichtung als Vektor der Länge 1. */
  blickX: number;
  blickZ: number;
  auftrag: 'nichts' | 'bewegen' | 'angriffsbewegung' | 'angreifen' | 'pfluecken' | 'portal';
  /** Nummer der Pflanze oder des Portals, um das es bei diesem Auftrag geht. */
  auftragsnummer: number;
  /** Takt, ab dem die Figur wieder durch ein Portal darf. */
  portalAb: number;
  weg: Punkt[];
  /** Startplatz in diesem Kampf und der Weg dorthin, solange die Figur nach Hause geschickt ist. */
  heimat: Punkt;
  heimweg: Punkt[];
  /** Ziel der Angriffsbewegung, damit es nach einem Kampf unterwegs weitergeht. */
  auftragsziel: Punkt | null;
  stufe: number;
  items: string[];
  augments: string[];
  zauber: { d: ZauberId; f: ZauberId };
  /** Größe durch Augments, 1 ist normal. */
  groesse: number;
  /** Grundwerte samt Stufe, Items, Augments und Wertepaketen. */
  werte: Kampfwerte;
  /** Je Auslöser aus Items und Augments: wie oft er gezählt hat und ab welchem Takt er wieder darf. */
  ausloeser: Record<string, { n: number; ab: number }>;
  /** Seit der letzten eigenen Fähigkeit noch nicht wieder angegriffen. */
  nachZauber: boolean;
  /** Hat die Figur sich in diesem Kampf schon einmal geweigert umzufallen? */
  trotzVerbraucht: boolean;
  /** Welcher Gegner zuletzt getroffen hat und bis wann ihm ein Sturz durch Ring oder Gaststar angerechnet wird. */
  verfolger: { von: number; bis: number } | null;
  /** Wer in letzter Zeit Schaden gemacht hat: Id und Takt, bis zu dem das als Vorlage zählt. */
  beteiligt: Record<string, number>;
  /** Siehe `Ausstattung`. */
  huschPause: number | null;
  pakete: string[];
  riese: boolean;
  /** Stapel je Item oder Augment: Anzahl, Takt für den nächsten und Takt, zu dem alle verfallen. */
  stapel: Record<string, { n: number; ab: number; bis: number }>;
  leben: number;
  /** Mana oder Puls, je nach Champion. */
  mana: number;
  zustaende: Zustand[];
  handlung: Handlung | null;
  verschiebung: Verschiebung | null;
  /** Takt, ab dem der nächste Angriff möglich ist. */
  angriffAb: number;
  angriffsziel: number | null;
  /** Nach „Stopp“ greift die Figur kurz nicht von selbst an. */
  ruheBis: number;
  /** Takt, ab dem jede Fähigkeit wieder bereit ist. */
  bereitAb: Record<Ausloesetaste, number>;
  /** Kurz vor Ablauf gedrückte Fähigkeit: Sie startet, sobald es geht. */
  vormerkung: { taste: Ausloesetaste; ziel: Punkt; bis: number } | null;
  /** Zähler der passiven Fähigkeit und Takt, bis zu dem er gilt. */
  passiv: { zaehler: number; bis: number };
  /** Womit der letzte Treffer der laufenden Kombo kam. */
  kombo: Taste | 'angriff' | null;
  /** Gesammelte Stücke, die eine Fähigkeit später verbraucht. */
  vorrat: number;
  /** Zählt Geschosse, von denen jedes n-te ein Trumpf ist. */
  trumpf: number;
  /** Laufende Spur: Woher sie stammt, wann sie endet und wo die letzte Fläche liegt. */
  spur: (Herkunft & { bis: number; letzte: Punkt }) | null;
  /** Laufende Schlussrunde: `tempo` ist der Zuschlag in diesem Moment, `mal` zählt die Überrundungen, `wieder` ist der Takt je Gegner, ab dem er noch einmal drankommt. */
  runde: (Herkunft & { beginn: number; bis: number; tempo: number; mal: number; wieder: Record<string, number> }) | null;
  /** Auf der Fährte eines gewitterten Gegners: `tempo` ist der Zuschlag, `dran` heißt, dass es gerade auf ihn zugeht. */
  faehrte: { tempo: number; bis: number; dran: boolean } | null;
  /** Laufender Jahresabschluss: `summe` ist der bisher gesammelte Schaden, `kraft` der Zuschlag durch die Passive. */
  abschluss: (Herkunft & { beginn: number; bis: number; summe: number; kraft: number }) | null;
  /** Der nächste Angriffstreffer bis zum Takt `bis` ist aufgeladen. `kraft` ist der Zuschlag durch die Passive. */
  ladung: (Herkunft & { bis: number; kraft: number }) | null;
  /** Von wem die Figur in diesem Kampf schon Stempel hat, je Stempel ein Eintrag. */
  stempel: number[];
  /** Was die Figur zuletzt an Leben verloren hat. Nur bei Champions, die sich davon etwas zurückholen. */
  belege: { takt: number; menge: number }[];
  /** Wen die Figur gerade auf dem Arm hat und bis wann höchstens. */
  traegt: (Herkunft & { ziel: number; bis: number }) | null;
  /** Id des Gebüschs, in dem die Figur steht. */
  busch: string | null;
  /** Nach einem Angriff aus dem Gebüsch kurz für alle sichtbar, die in seine Richtung sehen können. */
  enttarntBis: number;
  /** Nach einem Treffer kurz zu sehen, auch aus dem Nebel heraus. */
  verratenBis: number;
  letzterSchaden: number;
  /** Takt des Sturzes, null solange die Figur steht. */
  gefallen: number | null;
  /** Fortschritt der Wiederbelebung in Takten. */
  belebung: number;
  /** In dieser Runde schon wiederbelebt? Das geht nur einmal, mit `zweiteHilfe` zweimal. */
  belebt: boolean;
  zweiteHilfe: boolean;
  statistik: Statistik;
  /** Letztes Zeichen an den Partner. `gegner` ist, wer dort zu sehen war, `bis` der Takt, bis zu dem es gilt. */
  ping: { was: Pingart; x: number; z: number; gegner: number | null; seit: number; bis: number } | null;
  /** Gedächtnis des Computerspielers. `gewarnt`: Bei welchen Geschossen und Flächen er schon entschieden hat, ob er ausweicht. */
  computer: { denktAb: number; ziel: number | null; zuletztGesehen: Punkt | null; gewarnt: { id: number; ja: boolean }[] };
}

/** Ein fliegendes Geschoss. Angriffe verfolgen ihr Ziel, Fähigkeiten fliegen geradeaus. */
export interface Geschoss {
  id: number;
  von: number;
  team: number;
  bild: string;
  x: number;
  z: number;
  richtungX: number;
  richtungZ: number;
  /** Takt des Abschusses. */
  beginn: number;
  tempo: number;
  radius: number;
  /** Restliche Flugstrecke in Metern. */
  rest: number;
  /** Ziel eines Angriffs, null bei Fähigkeiten. */
  verfolgt: number | null;
  /** Fliegt der Angriff auf eine Pflanze? Dann steht hier ihre Id. */
  pflanze: number | null;
  taste: Ausloesetaste | null;
  nr: number;
  verwandelt: boolean;
  trumpf: boolean;
  /** Geschosse eines Fächers gehören zusammen und treffen jeden Gegner nur einmal. */
  gruppe: number;
  getroffen: number[];
  /** Wen die Geschosse der Gruppe bisher getroffen haben, mit jedem Treffer ein Eintrag mehr. Nur für `alleAufEinen`. */
  gruppentreffer: number[];
  /** Zuschlag durch die Passive und durch Abpraller, 1 ist normal. */
  kraft: number;
  /** Wie oft das Geschoss schon abgesprungen ist. */
  abpraller: number;
}

/** Steht bei Schaden und Flächen anstelle einer Figur, wenn der Ring oder ein Gaststar dahintersteckt. */
export const NIEMAND = -1;

/** Eine wirkende oder angekündigte Fläche am Boden. */
export interface Flaeche extends Herkunft {
  id: number;
  /** Id der Figur oder `NIEMAND`. */
  von: number;
  /** Id des Gaststars, von dem die Fläche stammt. Sie gilt dann für beide Teams. */
  gast: string | null;
  team: number;
  x: number;
  z: number;
  richtungX: number;
  richtungZ: number;
  beginn: number;
  naechsteWelle: number;
  wellen: number;
  /** Vorrat, den die Fähigkeit beim Auslösen verbraucht hat. */
  vorrat: number;
  /** Um diesen Faktor wirkt sie stärker, sonst 1. */
  kraft: number;
  /** Wer das, was nur einmal wirkt, schon abbekommen hat. */
  einmal: number[];
}

export interface Kampf {
  /** Im Festzelt ist die Phase `frei`: Alle dürfen laufen, sonst nichts. */
  phase: 'vorbereitung' | 'laeuft' | 'vorbei' | 'frei';
  /** Takt, in dem die Phase begonnen hat. */
  seit: number;
  /** Takt, in dem der Kampf beginnt. */
  beginn: number;
  sieger: number | null;
}

/** Der Ring, der gegen Kampfende enger wird. Außerhalb verliert jeder Leben. */
export interface Ring {
  x: number;
  z: number;
  radius: number;
}

export interface Pflanze {
  id: number;
  /** Bei Brezelsträuchern die Seite (0 oder 1), bei Knallerbsen die Nummer in den Kartendaten. */
  beet: number;
  art: PflanzenId;
  leben: number;
  x: number;
  z: number;
}

/** Ein Doppelgänger steht für seinen Besitzer da. Gegner können ihn angreifen wie eine Figur. */
export interface Attrappe {
  /** `ATTRAPPE` plus Id des Besitzers, damit sie nie mit einer Figur verwechselt wird. */
  id: number;
  von: number;
  team: number;
  x: number;
  z: number;
  blickX: number;
  blickZ: number;
  /** So viele Treffer hält sie noch aus. */
  treffer: number;
  /** Angezeigtes Leben: das des Besitzers in dem Moment, als er sie aufgestellt hat. */
  leben: number;
  beginn: number;
  bis: number;
}
export const ATTRAPPE = 100;

/** Ein kreisrunder Bauzaun. Wer nicht zu `team` gehört, kommt zu Fuß nicht hinüber, Sprünge und Stöße schon. */
export interface Zaun {
  id: number;
  von: number;
  team: number;
  x: number;
  z: number;
  radius: number;
  beginn: number;
  bis: number;
}

/** Vollständiger Spielstand: nur einfache Daten, lässt sich als JSON speichern und übertragen. */
export interface Spielstand {
  version: 19;
  takt: number;
  karte: string;
  zufall: ZufallsZustand;
  naechsteId: number;
  kampf: Kampf;
  einheiten: Einheit[];
  geschosse: Geschoss[];
  flaechen: Flaeche[];
  spaeter: Nachwirkung[];
  /** Null, solange noch Platz auf der ganzen Karte ist oder der Kampf ohne Ring läuft. */
  ring: Ring | null;
  /** Mit Ring, Pflanzen und Gaststar? Tests und Messungen können ohne. */
  ereignisse: { ring: boolean; pflanzen: boolean; portale: boolean; gast: string | null };
  pflanzen: Pflanze[];
  attrappen: Attrappe[];
  zaeune: Zaun[];
  /** Takte, in denen das Nächste wächst: Brezelsträucher je Seite, Knallerbsen je Ort. */
  beete: { brezelstrauch: number[]; knallerbsen: number[] };
  /** Die zwei Portale dieses Kampfes, ohne Portale leer. */
  portale: Punkt[];
  /** Takt, in dem der Gaststar das nächste Mal eingreift. */
  gastAb: number;
  /** Im Übungsmodus endet der Kampf nie, und wer umfällt, steht von selbst wieder auf. Sonst null. */
  uebung: Record<Uebungsschalter, boolean> | null;
}

export type Ablehnung = 'abklingzeit' | 'mana' | 'verwurzelt' | 'ausgerastet' | 'verwirrt' | 'heimwaerts' | 'haendeVoll' | 'gesperrt' | 'stumm' | 'betoert';

/** Meldungen eines Takts an Grafik und Ton. */
export type Ereignis =
  | { art: 'losgelaufen'; einheit: number }
  | { art: 'angekommen'; einheit: number }
  | { art: 'buschBetreten'; einheit: number; busch: string }
  | { art: 'buschVerlassen'; einheit: number; busch: string }
  | { art: 'kampfBeginnt' }
  | { art: 'kampfVorbei'; sieger: number }
  /** `dauer` in Sekunden bis zum Treffer. */
  | { art: 'angriffBeginnt'; einheit: number; ziel: number; dauer: number }
  /** Der `stand`-te Punkt im Ballwechsel gegen `ziel`, von 1 an. */
  | { art: 'punkt'; einheit: number; ziel: number; stand: number }
  /** Etwas Großes fällt vom Himmel und springt weiter. `ab` ist der Takt des Abschlags, `orte` nennt jeden Aufprall mit seinem Takt. */
  | { art: 'huepfer'; einheit: number; bild: string; x: number; z: number; ab: number; orte: { x: number; z: number; takt: number }[] }
  | { art: 'angriffTrifft'; einheit: number; ziel: number; verstaerkt: boolean; kritisch: boolean }
  /** Der Angreifer ist geblendet und trifft nicht. */
  | { art: 'daneben'; einheit: number; ziel: number }
  | { art: 'faehigkeitBeginnt'; einheit: number; taste: Ausloesetaste; verwandelt: boolean; dauer: number }
  | { art: 'faehigkeitWirkt'; einheit: number; taste: Ausloesetaste; verwandelt: boolean; ziel: Punkt }
  | { art: 'abgebrochen'; einheit: number }
  | { art: 'abgelehnt'; einheit: number; taste: Ausloesetaste; grund: Ablehnung }
  | ({ art: 'welle'; einheit: number; x: number; z: number; richtungX: number; richtungZ: number; uebrig: number; gast: string | null } & Herkunft)
  | { art: 'geschossTrifft'; einheit: number; ziel: number; bild: string; x: number; z: number }
  /** Ein Trumpf ist ausgeflogen, ohne jemanden zu treffen. */
  | { art: 'trumpfDaneben'; einheit: number; x: number; z: number }
  /** `einheit` ist `NIEMAND`, wenn der Schaden vom Ring oder von einem Gaststar kommt. */
  | { art: 'schaden'; einheit: number; ziel: number; menge: number; typ: 'koerper' | 'magie'; geblockt: number; kritisch: boolean }
  | { art: 'heilung'; ziel: number; menge: number }
  | { art: 'manaraub'; einheit: number; ziel: number; menge: number }
  | { art: 'gesammelt'; einheit: number; ziel: number; vorrat: number }
  | { art: 'pauseBeginnt'; einheit: number }
  | { art: 'rastetAus'; einheit: number }
  | { art: 'zustand'; ziel: number; zustand: Zustandsart }
  /** Ein Gegner wurde auf dem Weg eines Sprungs oder einer Fahrt erwischt. */
  | { art: 'sprungTrifft'; einheit: number; ziel: number; taste: Ausloesetaste; verwandelt: boolean; x: number; z: number }
  /** Etwas wirkt erst in `dauer` Sekunden. */
  | { art: 'aufgetischt'; einheit: number; ziel: number; zeichen: string; dauer: number }
  | { art: 'faellig'; einheit: number; ziel: number; zeichen: string }
  | { art: 'wetteVorbei'; einheit: number; ziel: number; gewonnen: boolean }
  /** Genug gelaufen: Der nächste Angriff sitzt. */
  | { art: 'warmgelaufen'; einheit: number }
  /** In der Schlussrunde an einem Gegner vorbei. `mal` zählt, wie oft schon insgesamt. */
  | { art: 'ueberrundet'; einheit: number; ziel: number; mal: number; x: number; z: number }
  /** Die Schlussrunde ist gelaufen. */
  | { art: 'zieleinlauf'; einheit: number; x: number; z: number; blickX: number; blickZ: number }
  /** `einheit` hat einen Treffer ihres Partners `von` gefilmt. `herzen` ist der Stand danach. */
  | { art: 'herz'; einheit: number; von: number; ziel: number; herzen: number }
  /** Genug Herzen: Beide bekommen etwas davon. */
  | { art: 'storyVoll'; einheit: number; partner: number }
  /** `einheit` nimmt Witterung auf. `versteckt` sind die Gegner, die ihr Team bis eben nicht gesehen hat. */
  | { art: 'witterung'; einheit: number; ziele: number[]; versteckt: number[]; dauer: number }
  /** Der Partner `von` hat gezaubert, die nächste Fähigkeit von `einheit` wird stärker. */
  | { art: 'ueberredet'; einheit: number; von: number }
  /** Diese Fähigkeit wirkt gerade stärker. */
  | { art: 'mitgemacht'; einheit: number; taste: Ausloesetaste }
  /** Diese Fähigkeit war gezinkt. */
  | { art: 'gezinkt'; einheit: number; taste: Ausloesetaste }
  /** Seite gewechselt, diese Fähigkeit wirkt gerade stärker. `seite` ist die neue, 1 oder 2. */
  | { art: 'gewechselt'; einheit: number; taste: Ausloesetaste; seite: number }
  /** Ein aufgeladener Schlag hat getroffen. */
  | { art: 'ladungTrifft'; einheit: number; ziel: number; taste: Ausloesetaste; verstaerkt: boolean }
  /** Die nächste Fähigkeit ist gezinkt. */
  | { art: 'assBereit'; einheit: number }
  /** Etwas fliegt los, ein Fächer meldet sich nur einmal. Trifft es sofort, sieht man das Geschoss selbst nie. */
  | { art: 'abgefeuert'; einheit: number; bild: string; taste: Ausloesetaste | null; x: number; z: number }
  /** Ein Geschoss ist zum `mal`-ten Mal abgesprungen. `normaleX` und `normaleZ` zeigen von der Mauer weg. */
  | { art: 'abgesprungen'; einheit: number; bild: string; mal: number; x: number; z: number; normaleX: number; normaleZ: number }
  /** Alle Geschosse eines Fächers haben dieselbe Figur erwischt. */
  | { art: 'alleErwischt'; einheit: number; ziel: number; bild: string }
  /** `einheit` hat verlorenes Leben zurückbekommen. `menge` ist 0, wenn es nichts zu holen gab. */
  | { art: 'erstattet'; einheit: number; menge: number }
  /** Ein neuer Stempel von `ziel`. `stand` zählt alle, `sieg` heißt, dass es ihn fürs Besiegen gab. */
  | { art: 'gestempelt'; einheit: number; ziel: number; stand: number; sieg: boolean }
  /** Ein Geschoss ist geplatzt. */
  | { art: 'geplatzt'; einheit: number; bild: string; x: number; z: number }
  /** `ziel` steht im Gebüsch, die letzte Welle der Fläche von `einheit` geht an ihm vorbei. */
  | { art: 'imGebuesch'; einheit: number; ziel: number }
  /** `ziel` ist ausgerutscht. */
  | { art: 'ausgerutscht'; einheit: number; ziel: number; x: number; z: number }
  /** Eigenes Leben hergegeben. */
  | { art: 'geopfert'; einheit: number; menge: number }
  /** Schaden an `einheit` ging an `an`, `menge` kam dort an. Beide gleich: Er wurde abgeschrieben. */
  | { art: 'umgebucht'; einheit: number; an: number; menge: number }
  /** Jahresabschluss: `partner` ist `NIEMAND`, wenn niemand in der Nähe war. */
  | { art: 'abgeschlossen'; einheit: number; partner: number; summe: number; x: number; z: number }
  | { art: 'gepackt'; einheit: number; ziel: number }
  | { art: 'insLeere'; einheit: number }
  | { art: 'geworfen'; einheit: number; ziel: number; x: number; z: number }
  /** Die Hütchen gehen über beide Figuren und wirbeln los. `x` und `z`: Hier steht die Figur, wenn sie gelüftet werden. */
  | { art: 'huetchenDrauf'; einheit: number; ziel: number; x: number; z: number; dauer: number }
  | { art: 'huetchenWeg'; einheit: number; ziel: number }
  | { art: 'losgelassen'; einheit: number; ziel: number }
  | { art: 'gefallen'; einheit: number; durch: number }
  | { art: 'belebt'; einheit: number; durch: number }
  /** Übungsmodus: steht von selbst wieder am Startplatz. */
  | { art: 'zurueck'; einheit: number }
  /** Die Figur war sofort woanders. */
  | { art: 'versetzt'; einheit: number; vonX: number; vonZ: number; x: number; z: number }
  /** Ein Item oder Augment hat gewirkt. */
  | { art: 'ausgeloest'; einheit: number; quelle: string; farbe: number; x: number; z: number; radius: number }
  /** Statt zu fallen, steht die Figur unverwundbar da. */
  | { art: 'trotzt'; einheit: number }
  /** In fünf Sekunden wird der Ring enger. */
  | { art: 'ringNaht' }
  | { art: 'ringBeginnt' }
  | { art: 'gewachsen'; pflanze: number }
  /** Eine Betäubung oder Bremse von `von` ist an der Ruhe von `einheit` abgeprallt. */
  | { art: 'bleibtRuhig'; einheit: number; von: number }
  /** Ein neuer Treffer in der Kombo von `einheit`, `stand` zählt alle. */
  | { art: 'kombo'; einheit: number; ziel: number; stand: number }
  /** Drei Jugendliche rennen zu `ziel`, sind nach `dauer` Sekunden da und bleiben `bleiben` Sekunden. */
  | { art: 'gruppeLos'; einheit: number; ziel: number; dauer: number; bleiben: number }
  /** `von` hat sich in der Nähe von `einheit` eine angezündet. */
  | { art: 'rauchGerochen'; einheit: number; von: number }
  /** Eine gegnerische Fähigkeit ist an einem Schutz abgeprallt. */
  | { art: 'abgeprallt'; einheit: number; ziel: number }
  /** Eine Pflanze wurde getroffen, `rest` sind ihre übrigen Leben. */
  | { art: 'geerntet'; einheit: number; pflanze: number; was: PflanzenId; rest: number; x: number; z: number }
  /** Eine Figur verschwindet in einem Portal und kommt nach `dauer` Sekunden beim anderen heraus. */
  | { art: 'portalHinein'; einheit: number; x: number; z: number; nachX: number; nachZ: number; dauer: number }
  | { art: 'portalHeraus'; einheit: number; x: number; z: number }
  /** Das Portal lässt diese Figur erst in `rest` Sekunden wieder durch. */
  | { art: 'portalWartet'; einheit: number; rest: number }
  | { art: 'gastTritt'; gast: string }
  /** Ein Doppelgänger steht jetzt da, hat einen Treffer abbekommen oder ist weg. */
  | { art: 'attrappeSteht'; einheit: number; x: number; z: number }
  | { art: 'attrappeTrifft'; einheit: number; attrappe: number; x: number; z: number }
  | { art: 'attrappeWeg'; einheit: number; durch: number; x: number; z: number }
  /** Ein Mitarbeiter ist dazugekommen, `da` warten jetzt. */
  | { art: 'gehilfeKommt'; einheit: number; da: number }
  /** Ein Mitarbeiter rennt zu `ziel` und trifft nach `dauer` Sekunden. */
  | { art: 'gehilfeLos'; einheit: number; ziel: number; dauer: number; da: number }
  /** Niemand zum Zuschlagen da: Die Wartenden gehen wieder. */
  | { art: 'gehilfeGeht'; einheit: number }
  /** Die Leiter hat die Fahne erreicht, `einheit` zieht sich zu diesem Punkt. */
  | { art: 'herangezogen'; einheit: number; x: number; z: number }
  | { art: 'zaunSteht'; einheit: number; zaun: number; x: number; z: number; radius: number; dauer: number }
  | { art: 'zaunWeg'; einheit: number; zaun: number; x: number; z: number }
  /** Bremsen und Feuer sind weggewischt. */
  | { art: 'gereinigt'; einheit: number; ziel: number }
  /** Wer nach Hause geschickt wurde, ist dort angekommen. */
  | { art: 'daheim'; einheit: number }
  /** Ein Zeichen, das nur der Partner sieht. `gegner` ist `NIEMAND`, wenn es keinem Bestimmten gilt. */
  | { art: 'ping'; einheit: number; was: Pingart; x: number; z: number; gegner: number };

export interface Platzbelegung {
  platz: number;
  champion: string;
  steuerung: Steuerung;
  /** Ohne Angabe spielt der Computer auf Mittel. */
  koennen?: Koennen;
  ausstattung?: Partial<Ausstattung>;
  /** Der Champion wurde ausgelost, siehe `MUTPROBE`. */
  mutprobe?: boolean;
  /** Eigener Startplatz, etwa für Puppen im Übungsmodus. Sonst gilt die Startseite der Karte. */
  ort?: Punkt;
}
