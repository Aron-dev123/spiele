/**
 * Bausteine für Champions: Eine Fähigkeit ist eine Liste aus Geschoss, Fläche,
 * Sprung, Spur und Wirkungen auf sich selbst oder den Partner. Hier stehen nur Daten,
 * gerechnet wird in `src/regeln/kampf.ts`.
 *
 * Maße in Metern, Zeiten in Sekunden, Anteile von 0 bis 1.
 */
export const KLASSEN = {
  assassine: 'Assassine', kaempfer: 'Kämpfer', magier: 'Magier', schuetze: 'Schütze', tank: 'Tank',
  unterstuetzer: 'Support',
} as const;
export type Klasse = keyof typeof KLASSEN;

export const TASTEN = ['q', 'w', 'e', 'r'] as const;
export type Taste = (typeof TASTEN)[number];
/** D und F: kurzer Sprung und Tempo, bei allen Champions gleich. */
export const ZAUBERTASTEN = ['d', 'f'] as const;
/** Items mit eigener Taste, der Reihe nach wie im Inventar. */
export const ITEMTASTEN = ['1', '2', '3', '4', '5', '6'] as const;
/** Alles, was sich im Kampf auslösen lässt. */
export const ALLE_TASTEN = [...TASTEN, ...ZAUBERTASTEN, ...ITEMTASTEN] as const;
export type Ausloesetaste = (typeof ALLE_TASTEN)[number];

export type Schadensart = 'koerper' | 'magie';

/**
 * Zustände einer Figur. `staerke` ist ein Anteil, beim Schild die Menge in
 * Lebenspunkten, bei betaeubt, verwurzelt und unaufhaltsam ohne Bedeutung.
 *
 * geblendet: Angriffe gehen daneben. getarnt: für Gegner unsichtbar, bis zum nächsten Angriff
 * oder zur nächsten Fähigkeit. ausgerastet: Angriffe treffen alle ringsum, Fähigkeiten sind gesperrt.
 * verwandelt: Es gelten die Fähigkeiten aus `verwandelt` in den Kampfdaten.
 * verwirrt: läuft genau entgegengesetzt zum eigenen Ziel, kann weder angreifen noch zaubern.
 * getragen: Ein Gegner hält die Figur auf dem Arm, sie kann nichts tun.
 * huetchen: steckt unter einem Verkehrshütchen und kann nichts tun. Kommt immer zusammen mit entrueckt.
 * stark: macht mehr Schaden. unverwundbar: nimmt keinen Schaden. entrueckt: zwischen zwei Portalen oder unter einem Hütchen, nichts und niemand erreicht die Figur.
 * wund: Heilung wirkt schwächer. brennt: verliert ständig Leben. zerlegt: Rüstung und Magieschutz zählen weniger.
 * abgeschirmt: Die nächste gegnerische Fähigkeit prallt ab.
 * heimwaerts: läuft zum eigenen Startplatz und kann weder angreifen noch zaubern. Endet, sobald die Figur dort ist.
 * gewittert: Gegner sehen die Figur, auch im Gebüsch und wenn sie getarnt ist.
 * fleissig: Alle Wartezeiten laufen um diesen Anteil schneller ab, bei 1 doppelt so schnell.
 * angezaehlt: So viele Bälle hat die Figur von dem kassiert, der den Zustand gegeben hat.
 * umgebucht: Dieser Anteil des Schadens geht an den, der den Zustand gegeben hat.
 * stumm: kann Q, W, E und R nicht benutzen. Laufen, Angreifen, D, F und Items gehen weiter.
 * betoert: läuft dem hinterher, der den Zustand gegeben hat, und kann weder angreifen noch zaubern. Endet, wenn der fällt.
 */
export const ZUSTAENDE = [
  'betaeubt', 'verwurzelt', 'verlangsamt', 'schneller', 'schild', 'abwehr', 'unaufhaltsam', 'angriffstempo', 'markiert',
  'geblendet', 'getarnt', 'ausgerastet', 'verwandelt', 'verwirrt', 'getragen', 'stark', 'unverwundbar', 'entrueckt',
  'wund', 'brennt', 'zerlegt', 'abgeschirmt', 'heimwaerts', 'gewittert',
  'fleissig', 'umgebucht', 'angezaehlt', 'stumm', 'betoert', 'huetchen',
] as const;
export type Zustandsart = (typeof ZUSTAENDE)[number];

export type Wirkung =
  | {
    art: 'schaden'; typ: Schadensart; grund: number;
    /** Zusätzlicher Schaden je Punkt Angriffskraft und Zauberkraft. */
    angriff?: number; macht?: number;
    /** Zusätzlicher Schaden als Anteil am eigenen Leben und am Leben des Ziels. */
    leben?: number; zielleben?: number;
    /** Zusätzlicher Schaden je Stück aus dem Vorrat, beim Jahresabschluss je gesammeltem Schadenspunkt. */
    jeVorrat?: number;
  }
  | {
    art: 'zustand'; zustand: Zustandsart; dauer: number; staerke?: number;
    /** Nur beim Schild: zusätzlich dieser Anteil vom Leben des Beschützten. */
    anteil?: number;
    /** Nur beim Schild: zusätzlich je Punkt Zauberkraft. */
    macht?: number;
    /** Zusätzliche Sekunden je Stück aus dem Vorrat, den die Fähigkeit verbraucht hat. */
    jeVorrat?: number;
  }
  /** Setzt das Ziel in Brand. Die Mengen gelten je Sekunde. */
  | { art: 'brand'; dauer: number; grund: number; angriff?: number; macht?: number; zielleben?: number }
  /** Jeder Treffer nimmt dem Ziel für `dauer` Sekunden einen Anteil `je` seiner Rüstung und seines Magieschutzes. */
  | { art: 'zerlegen'; je: number; hoechstens: number; dauer: number }
  /** Legt der eigenen Figur ein Stück in den Vorrat. */
  | { art: 'sammeln'; hoechstens: number }
  /** Nimmt dem Ziel Mana weg und gibt es der eigenen Figur. */
  | { art: 'manaraub'; menge: number }
  /** `anteil` kommt vom Leben des Geheilten dazu, `macht` je Punkt Zauberkraft. */
  | { art: 'heilung'; menge: number; anteil?: number; macht?: number; /** Wie beim Schaden. */ jeVorrat?: number }
  /** Kostet das Ziel diesen Anteil seines vollen Lebens, aber nie das letzte bisschen. Kein Schaden: Schilde und Abwehr zählen nicht. */
  | { art: 'opfern'; anteil: number }
  /** Kürzt die laufenden Wartezeiten von Q, W und E um diesen Anteil, die der Ultimate um `ultimate`. `nur` schränkt das auf einzelne Tasten ein. */
  | { art: 'abkuehlen'; anteil: number; ultimate?: number; nur?: Taste[] }
  /** Wischt weg, was bremst oder brennt. */
  | { art: 'reinigen' }
  /** Lässt den Puls der eigenen Figur steigen oder sinken. */
  | { art: 'puls'; menge: number }
  /** `seite` stößt quer zur Blickrichtung zur Seite, `weiter` lässt das Ziel in seiner Laufrichtung weiterrutschen. `hoch`: So viele Meter fliegt das Ziel dabei in die Luft, nur fürs Bild. */
  | { art: 'stoss'; richtung: 'weg' | 'her' | 'seite' | 'weiter'; weite: number; dauer: number; hoch?: number; ueberMauern?: boolean }
  /** Wirkt erst nach `nach` Sekunden. Bis dahin schwebt `zeichen` über dem Ziel. */
  | { art: 'spaeter'; zeichen: string; nach: number; wirkungen: Wirkung[] }
  /**
   * Wette darauf, dass das Ziel innerhalb von `dauer` Sekunden fällt, egal durch wen. Beide Listen wirken auf die
   * eigene Figur. So lange schwebt `zeichen` über dem Ziel.
   */
  | { art: 'wette'; zeichen: string; dauer: number; gewinn: Wirkung[]; verlust: Wirkung[] };

export type Form = { art: 'kreis'; radius: number } | { art: 'kegel'; radius: number; grad: number };

export interface FlaechenDaten {
  /** Name des Effekts in der Darstellung. */
  bild: string;
  form: Form;
  /** Zeit zwischen Ankündigung am Boden und erstem Treffer. */
  verzoegerung: number;
  wellen?: number;
  /** Zeit zwischen zwei Wellen. */
  abstand?: number;
  treffer: Wirkung[];
  /** Trifft jeden Gegner nur einmal je Fläche, bei seinem ersten Treffer. */
  einmal?: Wirkung[];
  /** Kommt nur bei der letzten Welle dazu. */
  zuletzt?: Wirkung[];
  /** Wirkung auf die eigene Figur für jeden getroffenen Gegner. */
  jeTreffer?: Wirkung[];
  /** Wirkt mit jeder Welle auf die eigene Figur, egal ob jemand getroffen wird. */
  selbst?: Wirkung[];
  /** Verschwindet, sobald die eigene Figur fällt. */
  nurLebend?: boolean;
  /** Wer im Gebüsch steht, bekommt nichts ab. */
  gebueschSchuetzt?: boolean;
  /** Wirkt mit jeder Welle auf die eigene Figur und ihren Partner, wenn sie darin stehen. */
  freunde?: Wirkung[];
  /** Trifft hier ein eigenes Geschoss mit `zug`, zieht sich die Figur hierher. */
  anker?: boolean;
  /** Mit der ersten Welle geht am Rand für so viele Sekunden ein Zaun hoch. Gegner kommen zu Fuß nicht hinüber, das eigene Team schon. */
  zaun?: number;
}

export type Baustein =
  | {
    art: 'geschoss'; bild: string; tempo: number; radius: number; reichweite: number; treffer: Wirkung[];
    /** Fliegt durch Gegner hindurch. */
    durchschlag?: boolean;
    anzahl?: number;
    /** Öffnungswinkel bei mehreren Geschossen. Jeder Gegner wird nur einmal getroffen. */
    faecher?: number;
    /** Wirkung auf die eigene Figur für jeden getroffenen Gegner. */
    jeTreffer?: Wirkung[];
    /** Jedes Geschoss trifft für sich. Erwischen alle aus dem Fächer dieselbe Figur, wirkt beim letzten zusätzlich diese Liste. */
    alleAufEinen?: Wirkung[];
    /**
     * Springt von Mauern und vom Kartenrand ab, höchstens `mal` Mal. Jeder Abpraller macht das Geschoss um den Anteil `mehr`
     * stärker, und es fliegt danach noch mindestens `weite` Meter.
     */
    prallt?: { mal: number; mehr: number; weite: number };
    /** Jedes n-te Geschoss dieser Fähigkeit ist ein Trumpf. `daneben` wirkt auf die eigene Figur, wenn er niemanden trifft. */
    trumpf?: { n: number; bild: string; treffer: Wirkung[]; daneben: Wirkung[] };
    /** Platzt beim ersten Gegner oder am Ende des Flugs. Dann wirkt nur diese Fläche, `treffer` bleibt leer. */
    platzt?: FlaechenDaten;
    /** Trifft das Geschoss eine eigene Fläche mit `anker`, zieht sich die Figur dorthin und trifft jeden, an dem sie vorbeikommt. */
    zug?: { tempo: number; treffer: Wirkung[] };
  }
  | ({ art: 'flaeche'; ort: 'ziel' | 'selbst' | 'mitgehend' } & FlaechenDaten)
  | {
    art: 'sprung'; weite: number; tempo: number;
    ueberMauern?: boolean;
    /** Endet beim ersten Gegner und trifft ihn. */
    treffer?: Wirkung[];
    /** Endet nicht beim ersten Gegner, sondern trifft alle auf dem Weg. */
    durch?: boolean;
    /** Endet am Zielpunkt statt immer erst nach der vollen Weite. */
    bisZiel?: boolean;
    /** Die Figur sitzt dabei im Kart. */
    imKart?: boolean;
    /** So viele Sekunden dauert er mindestens. Mit `weite: 0` bleibt die Figur so lange über ihrem Platz. */
    dauer?: number;
    /** So viele Sekunden sitzt sie erst über ihrem Platz und springt dann los. Die ganze Zeit erreicht sie niemand. */
    oben?: number;
    /** Scheitelhöhe in Metern, nur fürs Bild. Ohne Angabe flach, mit Landung hoch. */
    hoch?: number;
    landung?: FlaechenDaten;
  }
  /**
   * Reißt den nächsten Gegner in Blickrichtung hoch, hält ihn `dauer` Sekunden und setzt ihn dann hinter sich ab.
   */
  | {
    art: 'packen'; weite: number; grad: number; dauer: number;
    /** Laufgeschwindigkeit beim Tragen, 1 ist die übliche. */
    tempo: number;
    /** Greift die Figur ins Leere, dauert die Abklingzeit nur so viele Sekunden. */
    daneben: number;
    /** `treffer` gilt nur für den Abgesetzten, `landung` für alle, die dort stehen. */
    wurf: { weite: number; tempo: number; treffer: Wirkung[]; landung: FlaechenDaten };
  }
  /**
   * Hütchenspiel mit dem Gegner in Reichweite, der dem Mauszeiger am nächsten ist: Er und die Figur verschwinden für `dauer` Sekunden
   * unter Verkehrshütchen, solange erreicht sie niemand. Danach steht die Figur `abstand` Meter hinter ihm, ihn trifft `treffer`, sie
   * selbst bekommt `selbst`. Ist niemand in Reichweite, dauert die Abklingzeit nur `daneben` Sekunden.
   */
  | { art: 'huetchen'; weite: number; dauer: number; abstand: number; daneben: number; treffer: Wirkung[]; selbst: Wirkung[] }
  /**
   * Schickt drei Jugendliche los, zu dem Gegner in Reichweite, der dem Mauszeiger am nächsten ist. Sie rennen mit `tempo` Metern je
   * Sekunde hin und reden `dauer` Sekunden auf ihn ein, dabei wirkt `treffer`. Sobald sie da sind, springt die Figur hinterher, auch über
   * Mauern, und trifft ihn mit `sprung.treffer`. Ist niemand in Reichweite, dauert die Abklingzeit nur `daneben` Sekunden.
   */
  | { art: 'gruppe'; weite: number; tempo: number; dauer: number; daneben: number; treffer: Wirkung[]; sprung: { tempo: number; hoch: number; treffer: Wirkung[] } }
  /** Die Figur zieht eine Zeit lang Flächen hinter sich her, je `alleMeter` gelaufene Meter eine. */
  | { art: 'spur'; dauer: number; alleMeter: number; flaeche: FlaechenDaten }
  /**
   * Die Figur wird `dauer` Sekunden lang immer schneller. Wer im Umkreis steht, während sie vorbeiläuft, bekommt `treffer` ab,
   * jeder höchstens alle `pause` Sekunden. Am Ende wirkt `ziel` um sie herum.
   */
  | {
    art: 'runde'; dauer: number;
    /** Zuschlag aufs Lauftempo am Anfang und am Ende, 0,5 ist die Hälfte dazu. */
    tempo: { von: number; bis: number };
    radius: number; pause: number; treffer: Wirkung[]; ziel: FlaechenDaten;
  }
  /**
   * Lässt am eigenen Platz einen Doppelgänger zurück. Gegner können ihn angreifen, er hält `treffer` Schläge aus
   * und fängt Geschosse ab, die sonst weitergeflogen wären.
   */
  | { art: 'attrappe'; dauer: number; treffer: number }
  /** Setzt die Figur sofort an den Zielpunkt, auch über Mauern hinweg. */
  | { art: 'versetzen'; weite: number }
  | { art: 'selbst'; wirkungen: Wirkung[] }
  /** `sonstSelbst`: Steht der Partner nicht in der Nähe, wirkt es auf die eigene Figur. */
  | { art: 'partner'; radius: number; wirkungen: Wirkung[]; sonstSelbst?: boolean }
  /**
   * Zeigt dem eigenen Team `dauer` Sekunden lang alle Gegner im Umkreis, auch versteckte und getarnte.
   * So lange laufen die Figur und ihr Partner um `tempo` schneller, wenn es auf einen dieser Gegner zugeht.
   */
  | { art: 'wittern'; radius: number; dauer: number; tempo: number }
  /**
   * Zählt `dauer` Sekunden lang zusammen, was die Figur und ihr Partner an Schaden austeilen, höchstens `hoechstens` je Stufe
   * wie bei Fähigkeiten. Dann wirken `heilung` auf beide und `ziel` ringsum, jeweils mit der Summe als Vorrat.
   */
  | { art: 'abschluss'; dauer: number; hoechstens: number; radius: number; heilung: Wirkung[]; ziel: FlaechenDaten }
  /**
   * Der nächste Angriff ist sofort bereit. Trifft er innerhalb von `dauer` Sekunden, wirkt zusätzlich `bonus`.
   * `bewegung` ersetzt dabei die übliche Schlagbewegung.
   */
  | { art: 'schlag'; dauer: number; bonus: Wirkung[]; bewegung?: Bewegung }
  /** Holt `anteil` von dem Leben zurück, das die Figur in den letzten `dauer` Sekunden verloren hat. Jeder Verlust zählt nur einmal. */
  | { art: 'erstattung'; dauer: number; anteil: number }
  /**
   * Etwas Großes fällt vom Himmel und springt danach `spruenge` Mal weiter, immer `weite` Meter in Blickrichtung und nach `pause`
   * Sekunden. Jeder Aufprall ist eine eigene `flaeche`, alle sind von Anfang an am Boden zu sehen.
   */
  | { art: 'huepfer'; spruenge: number; weite: number; pause: number; flaeche: FlaechenDaten };

/** Körperbewegung beim Auslösen. Welche Animation dahintersteckt, weiß nur die Darstellung. */
export type Bewegung =
  | 'schlag' | 'hieb' | 'wuchthieb' | 'armbrust' | 'zauber' | 'heben' | 'ritual' | 'wurf' | 'stampfen' | 'block' | 'rolle' | 'sprung' | 'wirbel'
  | 'karte' | 'ballwurf' | 'griff' | 'rede' | 'faustRechts' | 'faustLinks' | 'haken' | 'tritt' | 'arme'
  | 'pokalwurf' | 'vorhalten' | 'huetchenspiel' | 'packen' | 'werfen' | 'krug' | 'klimmzug' | 'wischen' | 'aufklappen' | 'telefonieren' | 'kopfnuss'
  | 'sprint' | 'verneigen' | 'startschuss' | 'tippen' | 'selfie' | 'filtern' | 'schnuppern' | 'gruppenbild'
  | 'buerowurf' | 'abwischen' | 'ueberstunden' | 'umbuchen' | 'abschluss'
  | 'vorhand' | 'rueckhand' | 'aufschlag' | 'flachwitz' | 'pasta' | 'matchball'
  | 'squash' | 'schmettern' | 'austeilen' | 'vortragen'
  | 'kusshand' | 'kussschwung' | 'kofferwurf' | 'zwinkern' | 'lastminute' | 'zaehlen'
  | 'fahnenhieb' | 'scheinklatsche' | 'drehleiter' | 'geldregen' | 'fahnenwurf' | 'absperrung'
  | 'turnfaust' | 'turnkick' | 'prosit' | 'flickflack' | 'aufex' | 'kreuzhang' | 'riesenfelge'
  | 'kissenhieb' | 'kissenwucht' | 'bauchlandung' | 'schnarchen' | 'zudecken' | 'tiefschlaf'
  | 'controllerhieb' | 'controllerschwung' | 'ansage' | 'losschicken' | 'umsetzen' | 'palme';

/**
 * hilfe: heilt dich oder den Partner. notfall: rettet das eigene Leben. sprung: heran, wenn es für einen Kill reicht, sonst zur Flucht.
 * retten: wenn es für dich oder den Partner eng wird. wittern: um Versteckte zu finden oder jemanden einzuholen.
 * wetten: auf einen angeschlagenen Gegner. tempo: hinterher oder davon. nachladen: wenn Q, W und E gerade verbraucht sind. putzen: wie umsich, dazu immer, wenn du oder der Partner gebremst seid oder brennt.
 * staerken: wenn etwas Leben fehlt und ein Gegner zum Zuschlagen da ist.
 * antreiben: wenn der Partner mitten im Kampf auf seine Fähigkeiten wartet und das eigene Leben reicht.
 */
export type Zweck = 'treffen' | 'umsich' | 'heran' | 'weg' | 'schutz' | 'tarnen' | 'hilfe' | 'notfall' | 'sprung' | 'tempo' | 'nachladen' | 'putzen' | 'wetten' | 'retten' | 'wittern' | 'antreiben' | 'staerken';

export interface Faehigkeit {
  name: string;
  /** Name des gezeichneten Symbols. */
  symbol: string;
  /** Fehlt bei Fähigkeiten, die im Laufen wirken und keine eigene Bewegung brauchen. */
  bewegung?: Bewegung;
  text: string;
  abklingzeit: number;
  /** Mana. Bei Champions mit Puls: So viel steigt er, negative Werte senken ihn. */
  kosten: number;
  /** So weit entfernt darf das Ziel höchstens liegen. 0: wirkt um die eigene Figur. */
  reichweite: number;
  /** So lange steht die Figur beim Auslösen still. 0: sofort, auch im Laufen. */
  ausholen: number;
  bausteine: Baustein[];
  /** Setzt den gesammelten Vorrat ein und leert ihn. */
  verbrauchtVorrat?: boolean;
  /** Dabei zündet sich die Figur eine an. */
  geraucht?: boolean;
  /** Zündet sich jemand im Umkreis sichtbar eine an, fällt dieser Anteil der restlichen Wartezeit weg. Nur bei der Ultimate. */
  rauchmelder?: { radius: number; anteil: number };
  /** Hinweis für Computerspieler, wozu und auf welche Entfernung sie die Fähigkeit benutzen. */
  computer: { zweck: Zweck; weite: number };
}

export type Passive = { name: string; symbol: string; text: string } & (
  /** Fähigkeiten markieren Gegner, der nächste eigene Angriff löst die Markierung ein. */
  | { art: 'markieren'; dauer: number; bonus: Wirkung[] }
  /** Jeder Angriffstreffer stapelt einen Zustand auf die eigene Figur. */
  | { art: 'stapeln'; zustand: 'angriffstempo'; jeStapel: number; hoechstens: number; dauer: number }
  /** Jeder n-te Angriffstreffer ist stärker. */
  | { art: 'jederNte'; n: number; bonus: Wirkung[]; /** Eigene Bewegung für den besonderen Schlag. */ bewegung?: Bewegung }
  /**
   * Zählt je Gegner mit, wie oft ihn die eigenen Angriffe treffen. Der letzte Punkt der Liste ist ein Ass mit `bonus`, dann geht es von vorn los.
   * Nach `dauer` Sekunden ohne Treffer verfällt der Stand. `bild` ist das Geschoss, das zum Ass wird.
   */
  | { art: 'ballwechsel'; punkte: string[]; dauer: number; bild: string; bonus: Wirkung[] }
  /** Jeder gelaufene Meter macht schneller, bis zu `tempo` nach `meter` Metern. Dann ist der nächste Angriff stärker, und es geht von vorn los. */
  | { art: 'laufen'; meter: number; tempo: number; bonus: Wirkung[] }
  /**
   * Filmt den Partner: Jeder seiner Treffer bringt ein Herz, höchstens eines je `pause` Sekunden.
   * Bei `n` Herzen wirken `wirkungen` auf beide, und es geht von vorn los.
   */
  | { art: 'mitfilmen'; n: number; pause: number; wirkungen: Wirkung[] }
  /**
   * Lässt sich leicht überreden: Zaubert der Partner, wirkt die nächste eigene Fähigkeit innerhalb von `dauer` Sekunden
   * um den Anteil `mehr` stärker. Mengen werden größer, Zustände halten länger.
   */
  | { art: 'mitmachen'; dauer: number; mehr: number }
  /** Jede n-te Fähigkeit ist gezinkt: Sie kostet kein Mana und wirkt um den Anteil `mehr` stärker, wie bei `mitmachen`. */
  | { art: 'gezinkt'; n: number; mehr: number }
  /**
   * Je Gegner gibt es in einem Kampf höchstens zwei Stempel: einen für den ersten Treffer, einen fürs Besiegen.
   * Jeder Stempel macht bis zum Ende des Kampfes um `tempo` schneller und erhöht das Angriffstempo um `angriffstempo`.
   */
  | { art: 'stempel'; tempo: number; angriffstempo: number; hoechstens: number }
  /**
   * Nach jeder eigenen Fähigkeit kommt ein Mitarbeiter dazu und wartet bis zu `dauer` Sekunden, höchstens `hoechstens` zugleich.
   * Sobald ein sichtbarer Gegner im Umkreis `radius` steht, rennt einer mit `tempo` Metern je Sekunde hin und trifft einmal.
   */
  | { art: 'gehilfe'; radius: number; dauer: number; hoechstens: number; tempo: number; treffer: Wirkung[] }
  /**
   * Jede Taste gehört zu einer von zwei `seiten`, `zweite` zählt die Tasten der zweiten auf. Wer innerhalb von `dauer` Sekunden die Seite
   * wechselt, dessen Fähigkeit wirkt um den Anteil `mehr` stärker, wie bei `mitmachen`.
   */
  | { art: 'extreme'; seiten: [string, string]; zweite: Taste[]; dauer: number; mehr: number }
  /** Die nächste Betäubung oder Bremse prallt ab, danach erst wieder nach `abklingzeit` Sekunden. Schaden, Stöße und Griffe kommen trotzdem an. */
  | { art: 'ruhe'; abklingzeit: number }
  /**
   * Treffer mit immer wieder anderen Mitteln (Angriff, Q, W, E, R) zählen hoch, bis `hoechstens`. Derselbe noch einmal zählt nicht.
   * Nach `dauer` Sekunden ohne neuen Treffer ist Schluss. Ab dem zweiten macht jeder um den Anteil `mehr` mehr Schaden.
   */
  | { art: 'kombo'; dauer: number; hoechstens: number; mehr: number }
  /** Wer einen Gegner betäubt, festhält oder zieht, bekommt eine Wirkung. */
  | { art: 'beiKontrolle'; abklingzeit: number; wirkungen: Wirkung[] }
  /** Jeder Treffer heilt um den Anteil `heilung` des Schadens. Steht im Umkreis nur ein Gegner, heilt es an ihm um `allein` und trifft ihn um `mehr` härter. */
  | { art: 'zurBrust'; radius: number; heilung: number; allein: number; mehr: number }
  /** Wer `nach` Sekunden weder angreift noch zaubert, füllt sein Mana schneller auf und bekommt je Sekunde den Anteil `leben` seines Lebens zurück. */
  | { art: 'pause'; nach: number; manaProSekunde: number; leben: number; /** Dabei wird geraucht. */ geraucht?: boolean }
  /**
   * Statt Mana gibt es einen Puls von 0 bis `werte.mana`. Fähigkeiten und eingesteckte
   * Treffer treiben ihn hoch. Ab `ab` sind Angriffe stärker, voll rastet die Figur aus.
   */
  | {
    art: 'puls';
    /** So viel Puls bringt ein Prozent verlorenes Leben. */
    jeLebensprozent: number;
    /** Nach so vielen Sekunden ohne Aufregung sinkt der Puls. */
    ruheNach: number;
    abProSekunde: number;
    ab: number;
    bonus: Wirkung[];
    /** In dieser Zeit fällt der Puls auf null, und Angriffe treffen alle im Umkreis. */
    ausraster: { dauer: number; radius: number; wirkungen: Wirkung[] };
  }
);

/** Werte im Kampf: Grundwerte des Champions samt Stufe, Items und Augments. */
export interface Kampfwerte extends Werte {
  eile: number;
  ultimateEile: number;
  krit: number;
  lebensraub: number;
  sog: number;
  durchschlag: number;
  zaehigkeit: number;
  /** So viel mehr als üblich machen kritische Treffer. */
  kritSchaden: number;
  /** So viel mehr bringt jede Heilung, die man bekommt. */
  heilplus: number;
  /** Zuschlag auf Heilung und Schilde für den Partner. */
  heilkraft: number;
}

export interface Werte {
  leben: number;
  /** 0: kommt ohne Mana aus. */
  mana: number;
  manaProSekunde: number;
  angriff: number;
  /** Zauberkraft. */
  macht: number;
  angriffeProSekunde: number;
  /** Von Figurmitte zu Figurmitte. Ab 3 Metern fliegt ein Geschoss. */
  reichweite: number;
  /** Rüstung gegen Körperschaden: 100 halbiert den Schaden. */
  ruestung: number;
  /** Widerstand gegen Magieschaden, rechnet genauso. */
  widerstand: number;
  /** Laufgeschwindigkeit in Metern pro Sekunde. */
  tempo: number;
}

/** Alles, was ein Champion im Kampf kann. */
export interface KampfDaten {
  klasse: Klasse;
  /** Werte auf Stufe 1. */
  werte: Werte;
  /** So viel Leben kommt je Stufe dazu. Entscheidet mit, ob jemand früh oder spät im Match stark ist. */
  lebenJeStufe: number;
  /** Bewegungen beim normalen Angriff, im Wechsel. */
  angriffsbewegungen: Bewegung[];
  /** Effekt des Angriffsgeschosses. Entfällt bei Nahkämpfern. */
  angriffsbild?: string;
  passive: Passive;
  faehigkeiten: Record<Taste, Faehigkeit>;
  /** Diese Fähigkeiten gelten, solange die Figur verwandelt ist. */
  verwandelt?: Partial<Record<Taste, Faehigkeit>>;
  /** Schaut aus jedem Gebüsch heraus: Dort kann sich die Figur nicht verstecken. */
  ragtHeraus?: boolean;
  /** Angriffsbewegungen in der verwandelten Form. Fehlen sie, bleiben es dieselben. */
  angriffsbewegungenVerwandelt?: Bewegung[];
}

export const FERNKAMPF_AB = 3;

/** Prüft Kampfdaten und liefert alle Fehler als lesbare Sätze. */
export function kampfPruefen(k: KampfDaten): string[] {
  const fehler: string[] = [];
  const zwischen = (name: string, wert: number, von: number, bis: number) => {
    if (!(wert >= von && wert <= bis)) fehler.push(`${name} muss zwischen ${von} und ${bis} liegen, ist aber ${wert}.`);
  };
  if (!(k.klasse in KLASSEN)) fehler.push(`Klasse ${k.klasse} gibt es nicht.`);
  zwischen('Leben', k.werte.leben, 400, 4000);
  zwischen('Leben je Stufe', k.lebenJeStufe, 50, 300);
  zwischen('Mana', k.werte.mana, 0, 1000);
  zwischen('Angriffskraft', k.werte.angriff, 20, 200);
  zwischen('Angriffe pro Sekunde', k.werte.angriffeProSekunde, 0.4, 2);
  zwischen('Angriffsreichweite', k.werte.reichweite, 1.3, 8);
  zwischen('Tempo', k.werte.tempo, 3, 6);
  if (k.werte.reichweite >= FERNKAMPF_AB && !k.angriffsbild) fehler.push('Fernkämpfer brauchen ein Angriffsbild.');
  const wirkungen = (ort: string, liste: Wirkung[]) => {
    for (const w of liste) {
      if (w.art === 'zustand') {
        zwischen(`${ort}: Dauer von ${w.zustand}`, w.dauer, 0.1, 10);
        if (w.zustand === 'schild') zwischen(`${ort}: Schild`, w.staerke ?? 0, 1, 2000);
        else if (w.zustand === 'fleissig') zwischen(`${ort}: Stärke von fleissig`, w.staerke ?? 0, 0.1, 3);
        else if (['verlangsamt', 'schneller', 'abwehr', 'angriffstempo', 'umgebucht'].includes(w.zustand)) {
          zwischen(`${ort}: Stärke von ${w.zustand}`, w.staerke ?? 0, 0.01, 0.99);
        }
      } else if (w.art === 'stoss') zwischen(`${ort}: Dauer des Stoßes`, w.dauer, 0.1, 1.5);
      else if (w.art === 'opfern') zwischen(`${ort}: geopfertes Leben`, w.anteil, 0.01, 0.3);
      else if (w.art === 'spaeter') {
        zwischen(`${ort}: Verzögerung von ${w.zeichen}`, w.nach, 0.2, 5);
        wirkungen(ort, w.wirkungen);
      } else if (w.art === 'wette') {
        zwischen(`${ort}: Dauer der Wette`, w.dauer, 1, 10);
        wirkungen(ort, [...w.gewinn, ...w.verlust]);
      }
    }
  };
  const alle = [k.faehigkeiten, k.verwandelt ?? {}].flatMap((s) => TASTEN.flatMap((t) => (s[t] ? [[t, s[t]] as const] : [])));
  if (k.passive.art === 'puls') wirkungen('Ausraster', [...k.passive.bonus, ...k.passive.ausraster.wirkungen]);
  if (k.passive.art === 'jederNte' || k.passive.art === 'laufen' || k.passive.art === 'ballwechsel') wirkungen(k.passive.name, k.passive.bonus);
  if (k.passive.art === 'laufen') {
    zwischen(`${k.passive.name}: Meter`, k.passive.meter, 4, 60);
    zwischen(`${k.passive.name}: Tempo`, k.passive.tempo, 0, 0.5);
  }
  if (k.passive.art === 'ballwechsel') {
    zwischen(`${k.passive.name}: Punkte`, k.passive.punkte.length, 2, 10);
    zwischen(`${k.passive.name}: Dauer`, k.passive.dauer, 1, 20);
  }
  if (k.passive.art === 'mitfilmen') {
    wirkungen(k.passive.name, k.passive.wirkungen);
    zwischen(`${k.passive.name}: Herzen`, k.passive.n, 2, 50);
    zwischen(`${k.passive.name}: Pause`, k.passive.pause, 0, 5);
  }
  if (k.passive.art === 'mitmachen') {
    zwischen(`${k.passive.name}: Dauer`, k.passive.dauer, 1, 20);
    zwischen(`${k.passive.name}: Zuschlag`, k.passive.mehr, 0.05, 1);
  }
  if (k.passive.art === 'gezinkt') {
    zwischen(`${k.passive.name}: jede wievielte Fähigkeit`, k.passive.n, 2, 8);
    zwischen(`${k.passive.name}: Zuschlag`, k.passive.mehr, 0.05, 1);
  }
  if (k.passive.art === 'extreme') {
    zwischen(`${k.passive.name}: Dauer`, k.passive.dauer, 1, 20);
    zwischen(`${k.passive.name}: Zuschlag`, k.passive.mehr, 0.05, 1);
    zwischen(`${k.passive.name}: Tasten auf der zweiten Seite`, k.passive.zweite.length, 1, 3);
  }
  if (k.passive.art === 'kombo') {
    zwischen(`${k.passive.name}: Dauer`, k.passive.dauer, 1, 10);
    zwischen(`${k.passive.name}: Treffer`, k.passive.hoechstens, 2, 10);
    zwischen(`${k.passive.name}: Zuschlag je Treffer`, k.passive.mehr, 0.01, 0.3);
  }
  if (k.passive.art === 'zurBrust') {
    zwischen(`${k.passive.name}: Umkreis`, k.passive.radius, 2, 12);
    zwischen(`${k.passive.name}: Heilung`, k.passive.heilung, 0, 0.5);
    zwischen(`${k.passive.name}: Heilung bei nur einem Gegner`, k.passive.allein, k.passive.heilung, 0.6);
    zwischen(`${k.passive.name}: Zuschlag bei nur einem Gegner`, k.passive.mehr, 0, 0.3);
  }
  if (k.passive.art === 'pause') {
    zwischen(`${k.passive.name}: Wartezeit`, k.passive.nach, 1, 6);
    zwischen(`${k.passive.name}: Leben je Sekunde`, k.passive.leben, 0, 0.1);
  }
  if (k.passive.art === 'ruhe') zwischen(`${k.passive.name}: Abklingzeit`, k.passive.abklingzeit, 3, 60);
  if (k.passive.art === 'stempel') {
    zwischen(`${k.passive.name}: Tempo je Stempel`, k.passive.tempo, 0, 0.15);
    zwischen(`${k.passive.name}: Angriffstempo je Stempel`, k.passive.angriffstempo, 0, 0.3);
    zwischen(`${k.passive.name}: Stempel`, k.passive.hoechstens, 1, 12);
  }
  if (k.passive.art === 'gehilfe') {
    wirkungen(k.passive.name, k.passive.treffer);
    zwischen(`${k.passive.name}: Umkreis`, k.passive.radius, 2, 12);
    zwischen(`${k.passive.name}: Wartezeit`, k.passive.dauer, 1, 20);
    zwischen(`${k.passive.name}: Mitarbeiter`, k.passive.hoechstens, 1, 4);
    zwischen(`${k.passive.name}: Tempo`, k.passive.tempo, 3, 20);
  }
  for (const [t, f] of alle) {
    const ort = `${t.toUpperCase()} „${f.name}“`;
    if (!f.name || !f.text) fehler.push(`${ort}: Name oder Text fehlt.`);
    zwischen(`${ort}: Abklingzeit`, f.abklingzeit, 1, 200);
    zwischen(`${ort}: Ausholen`, f.ausholen, 0, 1.5);
    if (f.kosten > k.werte.mana) fehler.push(`${ort}: kostet mehr Mana, als die Figur hat.`);
    if (!f.bausteine.length) fehler.push(`${ort}: hat keine Bausteine.`);
    for (const b of f.bausteine) {
      if (b.art === 'geschoss' || b.art === 'flaeche') wirkungen(ort, [...b.treffer, ...(b.jeTreffer ?? []), ...(b.art === 'geschoss' ? b.trumpf?.treffer ?? [] : b.einmal ?? [])]);
      if (b.art === 'geschoss') {
        wirkungen(ort, b.alleAufEinen ?? []);
        if (b.platzt) {
          wirkungen(ort, b.platzt.treffer);
          if (b.treffer.length || b.durchschlag || b.prallt || b.trumpf || b.alleAufEinen) fehler.push(`${ort}: „platzt“ verträgt sich nicht mit eigenen Treffern, Durchschlag, Abprallern oder Trümpfen.`);
        }
        if (b.zug) {
          wirkungen(ort, b.zug.treffer);
          zwischen(`${ort}: Tempo beim Heranziehen`, b.zug.tempo, 5, 40);
          if (!alle.some(([, g]) => g.bausteine.some((x) => x.art === 'flaeche' && x.anker))) fehler.push(`${ort}: Für „zug“ fehlt eine Fläche mit „anker“.`);
        }
        if (b.alleAufEinen && (b.anzahl ?? 1) < 2) fehler.push(`${ort}: „alleAufEinen“ braucht mehrere Geschosse.`);
        if (b.prallt) {
          zwischen(`${ort}: Abpraller`, b.prallt.mal, 1, 6);
          zwischen(`${ort}: Zuschlag je Abpraller`, b.prallt.mehr, 0, 1);
          zwischen(`${ort}: Flug nach dem Abprall`, b.prallt.weite, 1, 15);
        }
      }
      if (b.art === 'erstattung') {
        zwischen(`${ort}: Rückblick`, b.dauer, 1, 10);
        zwischen(`${ort}: erstatteter Anteil`, b.anteil, 0.05, 1);
      }
      if (b.art === 'schlag') {
        wirkungen(ort, b.bonus);
        zwischen(`${ort}: Zeit für den Schlag`, b.dauer, 1, 10);
      }
      if (b.art === 'sprung' && b.dauer !== undefined) zwischen(`${ort}: Dauer des Sprungs`, b.dauer, 0.12, 4);
      if (b.art === 'spur') {
        wirkungen(ort, b.flaeche.treffer);
        zwischen(`${ort}: Dauer der Spur`, b.dauer, 0.5, 8);
        zwischen(`${ort}: Meter je Fläche`, b.alleMeter, 0.4, 4);
      }
      if (b.art === 'selbst' || b.art === 'partner') wirkungen(ort, b.wirkungen);
      if (b.art === 'sprung' && b.oben !== undefined) zwischen(`${ort}: Zeit oben`, b.oben, 0.2, 3);
      if (b.art === 'sprung') wirkungen(ort, [...(b.treffer ?? []), ...(b.landung?.treffer ?? [])]);
      if (b.art === 'flaeche') wirkungen(ort, [...(b.freunde ?? []), ...(b.selbst ?? [])]);
      const zaun = b.art === 'flaeche' ? b.zaun : b.art === 'sprung' ? b.landung?.zaun : undefined;
      if (zaun !== undefined) zwischen(`${ort}: Dauer des Zauns`, zaun, 0.5, 8);
      if (b.art === 'runde') {
        wirkungen(ort, [...b.treffer, ...b.ziel.treffer]);
        zwischen(`${ort}: Dauer der Runde`, b.dauer, 1, 8);
        zwischen(`${ort}: Tempo am Ende`, b.tempo.bis, b.tempo.von, 1.5);
        zwischen(`${ort}: Pause zwischen zwei Treffern`, b.pause, 0.3, 5);
      }
      if (b.art === 'wittern') {
        zwischen(`${ort}: Umkreis`, b.radius, 3, 40);
        zwischen(`${ort}: Dauer der Witterung`, b.dauer, 0.5, 10);
        zwischen(`${ort}: Tempo auf der Fährte`, b.tempo, 0, 1);
      }
      if (b.art === 'abschluss') {
        wirkungen(ort, [...b.heilung, ...b.ziel.treffer]);
        zwischen(`${ort}: Dauer bis zum Abschluss`, b.dauer, 1, 10);
        zwischen(`${ort}: Höchstsumme`, b.hoechstens, 100, 20000);
      }
      if (b.art === 'huepfer') {
        wirkungen(ort, b.flaeche.treffer);
        zwischen(`${ort}: Sprünge`, b.spruenge, 1, 6);
        zwischen(`${ort}: Sprungweite`, b.weite, 1, 8);
        zwischen(`${ort}: Pause zwischen zwei Sprüngen`, b.pause, 0.2, 2);
      }
      if (b.art === 'attrappe') {
        zwischen(`${ort}: Dauer des Doppelgängers`, b.dauer, 0.5, 8);
        zwischen(`${ort}: Treffer des Doppelgängers`, b.treffer, 1, 6);
      }
      if (b.art === 'packen') {
        wirkungen(ort, [...b.wurf.treffer, ...b.wurf.landung.treffer]);
        zwischen(`${ort}: Tragen`, b.dauer, 0.5, 4);
        zwischen(`${ort}: Wurfweite`, b.wurf.weite, 1, 10);
      }
      if (b.art === 'huetchen') {
        wirkungen(ort, [...b.treffer, ...b.selbst]);
        zwischen(`${ort}: Reichweite`, b.weite, 2, 12);
        zwischen(`${ort}: Dauer unter den Hütchen`, b.dauer, 0.6, 3);
        zwischen(`${ort}: Abstand danach`, b.abstand, 0.9, 2);
      }
      if (b.art === 'gruppe') {
        wirkungen(ort, [...b.treffer, ...b.sprung.treffer]);
        zwischen(`${ort}: Reichweite der Gruppe`, b.weite, 3, 12);
        zwischen(`${ort}: Tempo der Gruppe`, b.tempo, 5, 25);
        zwischen(`${ort}: Dauer des Gesprächs`, b.dauer, 0.5, 4);
      }
      if (b.art === 'flaeche' && (b.wellen ?? 1) > 1 && !b.abstand) fehler.push(`${ort}: Mehrere Wellen brauchen einen Abstand.`);
    }
  }
  return fehler;
}
