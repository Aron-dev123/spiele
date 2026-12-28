import * as THREE from 'three';
import { CHAMPIONS, championNach } from '../daten/champions';
import { KARTEN, karteNach } from '../daten/karten';
import { festzelt } from '../daten/karten/festzelt';
import type { Ausloesetaste, Zustandsart } from '../daten/faehigkeiten';
import { augmentNach } from '../daten/augments';
import { gastNach, gastflaeche } from '../daten/gaeste';
import { TEAMHERZ, karteFuer } from '../daten/geschenke';
import { istItem, itemNach, paketNach } from '../daten/items';
import { pflanzeNach } from '../daten/pflanzen';
import type { Punkt } from '../regeln/geometrie';
import { FUSSVOLK, JUGEND, aufgedeckt, ohneNebel, aufTaste, bezahlbar, faehigkeit, flaechenDaten, hat, lebt, pulsdaten, verstummt } from '../regeln/kampf';
import type { Gast } from '../netz/gast';
import { Match, type Matchbefehl, type Matchereignis, karteIn, matchBelegung } from '../regeln/match';
import { Simulation } from '../regeln/simulation';
import { ATTRAPPE, type Einheit, type Ereignis, type Koennen, NIEMAND as KEINER, type Pingart, type Platzbelegung, type Spielstand, TAKT } from '../regeln/typen';
import { zielAnDerMaus } from './angriffsklick';
import { FLECK, Klickmarken, Staub, Weglinie, Zielklammern, fussfleck } from './effekte';
import { Eingabe } from './eingabe';
import { AKTIONEN, type Einstellungen, type Grafikstufe, einstellungenSpeichern, zauberreihe } from './einstellungen';
import { FigurAnsicht, RUHE } from './figur';
import { SpielKamera } from './kamera';
import { blickfeld } from './kampf/blickfeld';
import { Attrappen } from './kampf/attrappen';
import { Fussvolk } from './kampf/baustelle';
import { Huetchenspiel } from './kampf/huetchen';
import { Jugendgruppe } from './kampf/jugend';
import { Ausrufe } from './kampf/ausrufe';
import { Darsteller } from './kampf/darsteller';
import { DAUNEN, Kampfeffekte } from './kampf/effekte';
import { Kartenbilder, type Kartenziel } from './kampf/kartenbilder';
import { Pings } from './kampf/pings';
import { PORTALFARBE } from './kampf/portale';
import { Saalbild } from './kampf/saal';
import type { Bilanz } from './oberflaeche/grundwerte';
import type { Seite } from './kampf/farben';
import { Zielanzeige } from './kampf/flaechen';
import { Trefferbild } from './kampf/treffer';
import { Ueberkopf } from './kampf/ueberkopf';
import { Mehrspieler } from './mehrspieler';
import type { Modelle } from './modelle';
import { Oberflaeche } from './oberflaeche/oberflaeche';
import { portraetsMachen } from './portraets';
import { Programmhalter } from './programme';
import { Welt } from './szene';
import { Vollbild } from './vollbild';
import { FLAECHENTON, GESCHOSSTON, type Klangname } from './ton/klaenge';
import { Ton } from './ton/ton';
import { Einfuehrung, type Uebungswahl, uebungAufbauen, uebungVorschlagen } from './uebung';

/** Vor dieser Kulisse stehen die Figuren im Menü. */
const MENUEKARTE = 'herbsthof';
/** Klang, wenn ein Gaststar loslegt. */
const GASTTON: Record<string, Klangname | undefined> = { 'frau-streng': 'pfiff', 'hausmeister-schorsch': 'laubblaeser', 'oma-hilde': 'ernten', 'postbote-paul': 'tuerklingel', 'feuerwerkerin-fina': 'lunte', 'karussell-kalle': 'drehorgel', 'fotograf-flori': 'blitzlicht' };
const VORLAUF = 3;
/** Sekunden zwischen dem letzten Sturz und der Ergebnistafel oder dem Wechsel zum anderen Kampf. */
const ERGEBNIS_NACH = 2.4;
/** Sekunden, die ein Spruch im Menü stehen bleibt. */
const SPRUCHZEIT = 7;
/** Diese Bewegungen bringen ihr eigenes Bild mit und brauchen das allgemeine Zeichen für Verstärkungen nicht. */
const EIGENES_ZEICHEN: ReadonlySet<string> = new Set(['filtern', 'ueberstunden', 'umbuchen', 'pasta', 'zudecken']);
/** Orange, Weiß, Rot und Schokoladenbraun: Adis Verpackung. */
const PAPIER = [0xf07a1c, 0xfdf6ea, 0xf07a1c, 0xd22a2a, 0x6a3a1e];
/** Reißt er sich den Pullover vom Leib, fliegen auch schwarze Fetzen. */
const FETZEN = [0x34323e, 0xf07a1c, 0x34323e, 0xfdf6ea, 0x34323e, 0xd22a2a];
const NIEMAND: ReadonlySet<string | null> = new Set();

/** Du und ein zufälliger Partner gegen zwei Gegner, jede Klasse genau einmal. */
function belegungAuslosen(ich: string, koennen: Koennen): Platzbelegung[] {
  const mischen = <T>(liste: T[]) => liste.map((w) => [Math.random(), w] as const).sort((a, b) => a[0] - b[0]).map(([, w]) => w);
  const klassen = new Set([championNach(ich).kampf.klasse]);
  const andere = mischen([...CHAMPIONS]).filter((c) => !klassen.has(c.kampf.klasse) && klassen.add(c.kampf.klasse)).slice(0, 3);
  return [
    { platz: 0, champion: ich, steuerung: 'mensch' },
    ...andere.map((c, i): Platzbelegung => ({ platz: i + 1, champion: c.id, steuerung: 'computer', koennen })),
  ];
}

export class Spiel {
  /** Id der eigenen Figur: im Match der Platz, im einzelnen Kampf die erste der Liste. Nur im Match mit Freunden ist es nicht immer 0. */
  private ich = 0;
  readonly einstellungen: Einstellungen;
  readonly vollbild = new Vollbild();
  readonly kamera: SpielKamera;
  /** Der gezeigte Kampf. Im Match läuft daneben meist noch ein zweiter. */
  simulation: Simulation | null = null;
  /** Das laufende Match, null im Menü und im einzelnen Kampf. */
  match: Match | null = null;
  /** Im Match mit Freunden: Gerechnet wird beim Host, von hier kommen Stand und Meldungen. `match` ist dann eine Kopie davon. */
  private partie: Gast | null = null;
  private readonly freunde: Mehrspieler;
  private kampfNr: number | null = null;
  /** Aus wessen Sicht der Kampf gezeigt wird. Beim Zuschauen ist es nicht das eigene Team. */
  private blick = { id: 0, team: 0, zuschauen: false };
  pausiert = false;
  readonly messwerte = { bilderProSekunde: 0, rechenzeitMs: 0 };
  private readonly welt: Welt;
  private readonly oberflaeche: Oberflaeche;
  private readonly eingabe: Eingabe;
  private readonly befehle: Matchbefehl[] = [];
  private readonly marken = new Klickmarken();
  private readonly staub = new Staub();
  private readonly weglinie = new Weglinie();
  private readonly klammern = new Zielklammern();
  private readonly mitte = new THREE.Vector3();
  private readonly merk = new THREE.Vector3();
  private readonly darsteller = new Map<number, Darsteller>();
  private readonly attrappen = new Attrappen();
  private readonly fussvolk = new Fussvolk();
  private readonly jugend = new Jugendgruppe();
  private readonly huetchen = new Huetchenspiel();
  private readonly effekte = new Kampfeffekte();
  private readonly kartenbilder: Kartenbilder;
  private readonly saal: Saalbild;
  private readonly zielanzeige = new Zielanzeige();
  private readonly ueberkopf = new Ueberkopf();
  private readonly pings = new Pings(this.ueberkopf.wurzel);
  private readonly ausrufe = new Ausrufe(this.ueberkopf);
  private readonly ton: Ton;
  private readonly treffer: Trefferbild;
  private readonly rauchuhr = new Map<FigurAnsicht, number>();
  private readonly programme: Programmhalter;
  private spruch = { nr: 0, rest: 0 };
  /** Zeigt das Menü die Figur gerade so, wie sie in der Ultimate aussieht? */
  private figurId = '';
  private menueVerwandelt = false;
  private herzuhr = 0;
  /** Läuft durch die Wörter der Ultimate, damit keines doppelt zu sehen ist. */
  private wortNr = 0;
  /** Bis zu welchem Takt jemand noch als verstummt gilt, je Figur. */
  private readonly verstummtBis = new Map<number, number>();
  /** Was Gegner gleich zu einem Witz sagen, `rest` in Sekunden bis dahin. */
  private readonly reaktionen: { d: Darsteller; text: string; rest: number }[] = [];
  /** Große Figur im Menü. */
  private figur!: FigurAnsicht;
  private menuefleck!: THREE.Mesh;
  private flecken = FLECK.ohneSchatten;
  /** Gegner unter dem Mauszeiger. */
  private unterMaus: number | null = null;
  /** Pflanze oder Portal unter dem Mauszeiger. */
  private kartenziel: Kartenziel | null = null;
  private einfuehrung: Einfuehrung | null = null;
  /** Gegner und Partner vom letzten Üben. */
  private letzteUebung: Uebungswahl | null = null;
  /** Karte des letzten einzelnen Kampfs, damit beim nächsten eine andere kommt. */
  private letzteKarte = '';
  /** Stand vor dem Kampf, der gerade läuft. */
  private bilanzVorher: Bilanz = { kills: 0, tode: 0, vorlagen: 0 };
  private klickAufGegner = false;
  private vorbeiSeit = 0;
  private ergebnisOffen = false;
  private rest = 0;
  private letzte = 0;
  private menueZeit = 0;
  private stufe: Grafikstufe | null = null;
  /** Anteil der vollen Auflösung. Sinkt von selbst, wenn die Bildrate nicht reicht. */
  private aufloesung = 1;
  /** Die Auflösung soll sich ändern. Das leert die Zeichenfläche und geschieht deshalb erst kurz vor dem nächsten Zeichnen, sonst blitzt es schwarz. */
  private aufloesungFaellig = false;
  private langsam = 0;
  private readonly bilder = { anzahl: 0, seit: 0, arbeit: 0 };

  constructor(
    private readonly renderer: THREE.WebGLRenderer, private readonly modelle: Modelle, wurzel: HTMLElement,
    einstellungen: Einstellungen, private readonly aufloesungAnpassen: boolean,
  ) {
    // Gezählt wird das ganze Bild, nicht nur der letzte Schritt davon
    renderer.info.autoReset = false;
    this.einstellungen = einstellungen;
    this.ton = new Ton(einstellungen);
    this.programme = new Programmhalter(renderer);
    const portraets = portraetsMachen(renderer, modelle);
    this.welt = new Welt(renderer, modelle, karteNach(MENUEKARTE));
    this.saal = new Saalbild(modelle);
    this.kamera = new SpielKamera({ x: 17, z: 13 });
    this.kartenbilder = new Kartenbilder(modelle, this.effekte.funken, this.effekte.wellen);
    this.welt.szene.add(
      this.marken.gruppe, this.staub.netz, this.weglinie.linie, this.klammern.netz, this.effekte.gruppe, this.attrappen.gruppe, this.fussvolk.gruppe, this.jugend.gruppe, this.huetchen.gruppe, this.kartenbilder.gruppe, this.saal.gruppe, this.zielanzeige.gruppe,
    );
    this.oberflaeche = new Oberflaeche(wurzel, einstellungen, portraets, {
      championWaehlen: (id) => this.championWaehlen(id),
      matchStarten: (mutprobe) => this.matchStarten(undefined, mutprobe),
      starten: () => this.starten(),
      ueben: () => this.ueben(),
      einfuehren: () => this.einfuehren(),
      mitFreunden: () => this.freunde.oeffnen(),
      weiterspielen: () => this.pause(false),
      zurAuswahl: () => this.verlassen(),
      einstellungGeaendert: () => this.einstellungenAnwenden(),
      vollbildWechseln: () => void this.vollbild.umschalten(),
      verwandeln: (an) => {
        if (an === this.menueVerwandelt || !this.figur) return;
        this.menueVerwandelt = an;
        this.effekte.papier.platzen({ x: 0, z: 0.3 }, 1.1, an ? FETZEN : PAPIER, an ? 40 : 16, 0.8);
        this.ton.spielen(an ? 'verwandeln' : 'papier', { hoehe: 1, laut: 0.7 });
      },
      tonProbe: () => this.ton.spielen('stempel'),
      uebung: {
        aufstellen: (wahl) => this.uebungZeigen(wahl),
        schalter: (was, an) => this.befehle.push({ art: 'ueben', einheit: this.ich, was, an }),
        partnerUmwerfen: () => this.befehle.push({ art: 'ueben', einheit: this.ich, was: 'partnerUmwerfen', an: true }),
        ueberspringen: () => {
          if (this.einfuehrung?.weiter()) this.einfuehrungBeenden();
        },
        zurAuswahl: () => this.beenden(),
      },
      match: {
        befehl: (b) => this.befehle.push(b),
        // Wer die Mutprobe gemacht hat, bekommt danach wieder jemand Neues
        neuesMatch: () => this.matchStarten(undefined, this.match?.spieler(this.ich).mutprobe),
        zumRaum: () => this.freunde.zumRaum(),
        hauptmenue: () => this.verlassen(),
        zumEndstand: () => this.zumEndstand(),
      },
    }, this.ueberkopf.wurzel, this.ich);
    this.freunde = new Mehrspieler(portraets, (f) => this.oberflaeche.fensterZeigen(f), {
      wahl: () => this.einstellungen,
      beginnt: (gast) => this.partieBeginnen(gast),
      endet: () => this.beenden(),
      hinweis: (text) => this.oberflaeche.hinweisZeigen(text, 5),
    });
    this.treffer = new Trefferbild(this.effekte, this.kamera, this.ueberkopf, this.oberflaeche.kampf, this.ton);
    this.oberflaeche.match.beiKlang = (was) => this.ton.spielen(was, { hoehe: 1, laut: 0.7 });
    this.oberflaeche.wahl.beiKlang = (was) => this.ton.spielen(was, { hoehe: 1, laut: 0.7 });
    this.saal.beiSprung = () => this.ton.spielen('knopf', { hoehe: 1, laut: 0.9 });
    this.saal.beiEntscheidung = () => {
      const { feld } = this.match!.stand.wahl!.gezogen!;
      const x = [-7.2, 0, 7.2][feld];
      this.ton.spielen('tusch', { hoehe: 1 });
      for (const seite of [-1.4, 1.4]) this.effekte.papier.platzen({ x: x + seite, z: -7.4 }, 2.4, [0xffc23a, 0x2ed3c6, 0xff5fa8, 0xffffff], 34, 1.6);
    };
    this.oberflaeche.match.uebersichtVon = () => this.match;
    this.eingabe = new Eingabe(renderer.domElement, einstellungen, {
      bewegen: (gehalten) => this.klick('bewegen', gehalten),
      angriffsbewegung: () => this.klick('angriffsbewegung', false),
      faehigkeit: (taste) => {
        if (this.imSaal) return;
        const ziel = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
        if (ziel) this.befehle.push({ art: 'faehigkeit', einheit: this.ich, taste, ziel });
        this.oberflaeche.hinweisVerbergen();
      },
      belegt: (taste) => {
        const ich = this.blick.zuschauen ? null : this.simulation?.einheit(this.ich);
        return !!ich && !this.imSaal && !!aufTaste(ich, taste);
      },
      uebersicht: (an) => {
        if (this.match || !an) this.oberflaeche.match.blaettern(an, this.match ?? undefined);
      },
      brauchtZiel: (taste) => {
        const f = faehigkeit(this.simulation!.einheit(this.ich)!, taste);
        return f.reichweite > 0 || f.bausteine.some((b) =>
          b.art === 'geschoss' || b.art === 'versetzen' || b.art === 'sprung' || (b.art === 'flaeche' && b.form.art === 'kegel'));
      },
      stopp: () => {
        if (!this.blick.zuschauen) this.befehle.push({ art: 'stopp', einheit: this.ich });
      },
      ping: (was) => this.pingen(was),
      kameraWechsel: () => this.kameraWechseln(),
      stumm: () => this.tonWechseln(),
      zoomen: (s) => this.kamera.zoomen(s),
      ziehen: (dx, dy) => {
        if (this.einstellungen.kameraFest || this.imSaal) return;
        const mass = (2 * Math.tan((this.kamera.kamera.fov * Math.PI) / 360) * this.kamera.entfernung) / window.innerHeight;
        this.kamera.schieben(-dx * mass, (-dy * mass) / 0.83);
      },
      menue: () => this.escape(),
      mausVerloren: () => {
        // Hat der Browser die Maus freigegeben, wollte man wohl hinaus. Dann ist das Menü da, wo die Maus sie braucht
        if (this.simulation && this.eingabe.aktiv && !this.freunde.offen) this.oberflaeche.einstellungenZeigen(true);
      },
    });
    this.vollbild.beiWechsel = (an) => this.oberflaeche.vollbildZeigen(this.vollbild.moeglich, an);
    this.oberflaeche.vollbildZeigen(this.vollbild.moeglich, this.vollbild.an);
    this.oberflaeche.kampf.beiKlang = (was) => this.ton.spielen(was, { hoehe: 1 });
    window.addEventListener('resize', () => this.groesseAnpassen());
    // Fällt die Grafikkarte aus, soll niemand blind weiterkämpfen
    renderer.domElement.addEventListener('webglcontextlost', () => {
      if ((this.simulation || this.match) && !this.oberflaeche.fensterOffen) this.oberflaeche.einstellungenZeigen(true);
    });
    this.figurWechseln(einstellungen.champion);
    this.einstellungenAnwenden();
    this.groesseAnpassen();
  }

  laufen(): void {
    this.renderer.setAnimationLoop((t) => this.bild(t));
  }

  private groesseAnpassen(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.kamera.kamera.aspect = window.innerWidth / window.innerHeight;
    this.kamera.kamera.updateProjectionMatrix();
  }

  private einstellungenAnwenden(): void {
    this.ton.lautstaerkeSetzen();
    this.kamera.beweglich = this.einstellungen.wackeln;
    if (this.einstellungen.grafik !== this.stufe) {
      this.stufe = this.einstellungen.grafik;
      this.aufloesung = 1;
      this.langsam = 0;
      this.welt.ohneGlanz = false;
      this.welt.grafikSetzen(this.stufe);
      this.welt.aufloesungSetzen(this.stufe, 1);
    }
    const ohneSchatten = !this.renderer.shadowMap.enabled;
    this.menuefleck.visible = ohneSchatten;
    this.flecken = ohneSchatten ? FLECK.ohneSchatten : FLECK.mitSchatten;
    for (const d of this.darsteller.values()) d.fleck.material.opacity = this.flecken;
    this.groesseAnpassen();
  }

  /** Die große Figur im Menü und beim Einkaufen. Bei der Mutprobe ist sie jemand anderes als im Menü gewählt. */
  private figurWechseln(id: string): void {
    if (this.figur && this.figurId === id) return;
    this.figurId = id;
    if (this.figur) this.rauchuhr.delete(this.figur);
    this.figur?.entsorgen();
    this.figur = new FigurAnsicht(this.modelle, championNach(id), true);
    this.menueVerwandelt = false;
    this.menuefleck ??= fussfleck();
    this.figur.wurzel.add(this.menuefleck);
    // Hutkrempen würden im Menü das ganze Gesicht verdunkeln
    this.figur.wurzel.traverse((o) => (o.receiveShadow = false));
    this.welt.szene.add(this.figur.wurzel);
  }

  championWaehlen(id: string): void {
    if (id !== this.einstellungen.champion) {
      this.einstellungen.champion = id;
      einstellungenSpeichern(this.einstellungen);
    }
    this.figurWechseln(id);
    this.oberflaeche.championZeigen(id);
    this.figur.jubeln();
    this.spruch = { nr: this.spruch.nr + 1, rest: SPRUCHZEIT };
  }

  /** Ein einzelner Kampf ohne Einkauf und Runden, jedes Mal auf einer anderen Karte. */
  starten(wunsch?: string): void {
    this.aufraeumen();
    this.match = null;
    const andere = KARTEN.filter((k) => k.id !== this.letzteKarte);
    const karte = wunsch ?? (this.einstellungen.karte || andere[Math.floor(Math.random() * andere.length)].id);
    this.letzteKarte = karte;
    this.kampfZeigen(Simulation.neu({
      startwert: Math.floor(Math.random() * 2 ** 31), karte, vorlauf: VORLAUF, ereignisse: { ring: true, pflanzen: true, portale: true, gast: null },
      belegung: belegungAuslosen(this.einstellungen.champion, this.einstellungen.koennen),
    }));
    const t = this.einstellungen.tasten;
    this.oberflaeche.hinweisZeigen(`Rechtsklick: laufen und angreifen. ${t.q}, ${t.w}, ${t.e}, ${t.r}: Fähigkeiten${this.einstellungen.kameraFest ? '' : `. ${t.zentrieren}: Kamera zu dir`}`, 7);
  }

  /** Übungsmodus mit zwei Puppen. Ohne Angabe gelten die zuletzt gewählten Gegner. */
  ueben(wahl?: Uebungswahl): void {
    const { champion } = this.einstellungen;
    const alt = this.letzteUebung;
    this.uebungZeigen(wahl ?? (alt && ![alt.partner, ...alt.gegner].includes(champion) ? alt : uebungVorschlagen(champion)));
  }

  private uebungZeigen(wahl: Uebungswahl): void {
    const an = this.simulation?.stand.uebung ?? { ohneWarten: false, wehren: false };
    this.aufraeumen();
    this.match = null;
    this.letzteUebung = wahl;
    const { champion, koennen } = this.einstellungen;
    this.kampfZeigen(uebungAufbauen(champion, this.einstellungen.karte || MENUEKARTE, wahl, koennen));
    for (const was of ['ohneWarten', 'wehren'] as const) if (an[was]) this.befehle.push({ art: 'ueben', einheit: this.ich, was, an: true });
    this.oberflaeche.uebung.aufbauen(champion, wahl, an);
  }

  /** Die ersten Schritte, auf derselben Wiese wie im Menü. */
  einfuehren(): void {
    const { champion, koennen } = this.einstellungen;
    this.aufraeumen();
    this.match = null;
    const wahl = uebungVorschlagen(champion);
    this.kampfZeigen(uebungAufbauen(champion, MENUEKARTE, wahl, koennen));
    this.befehle.push({ art: 'ueben', einheit: this.ich, was: 'ohneWarten', an: true });
    this.oberflaeche.uebung.aufbauen(champion, wahl, { ohneWarten: true, wehren: false });
    this.einfuehrung = new Einfuehrung(this.einstellungen, (b) => this.befehle.push(b));
    this.welt.szene.add(this.einfuehrung.marke);
  }

  private einfuehrungBeenden(): void {
    this.einfuehrung?.entsorgen();
    this.einfuehrung = null;
    this.eingefuehrt();
    this.eingabe.loslassen();
    this.oberflaeche.uebung.lehren(null);
    this.oberflaeche.matchErklaeren();
    this.ton.spielen('sieg', { hoehe: 1, laut: 0.7 });
  }

  private eingefuehrt(): void {
    if (this.einstellungen.eingefuehrt) return;
    this.einstellungen.eingefuehrt = true;
    einstellungenSpeichern(this.einstellungen);
  }

  /** Zeichen an den Partner. Ein Gegner unter der Maus zählt vor dem Boden dahinter. */
  private pingen(was: Pingart): void {
    const { simulation: sim } = this;
    if (!sim || this.blick.zuschauen || this.imSaal) return;
    const gegner = was === 'angriff' ? this.gegnerSuchen() : null;
    const ziel = gegner !== null ? this.zielbild(gegner)!.ort : this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (ziel) this.befehle.push({ art: 'ping', einheit: this.ich, was, ziel: { x: ziel.x, z: ziel.z } });
  }

  /** `startwert` nur für Tests, sonst ist jedes Match anders. */
  matchStarten(startwert = Math.floor(Math.random() * 2 ** 31), mutprobe = false): void {
    this.aufraeumen();
    const { champion, partner, koennen } = this.einstellungen;
    this.eingefuehrt();
    this.match = Match.neu({ startwert, belegung: matchBelegung(startwert, mutprobe ? null : champion, partner, koennen) });
    const wer = this.match.spieler(this.ich).champion;
    this.figurWechseln(wer);
    this.oberflaeche.match.aufbauen(this.match);
    this.vorbereitungZeigen();
  }

  /** Ein Match mit Freunden. Der Ablauf im Bild ist derselbe, nur gerechnet wird woanders. */
  private partieBeginnen(gast: Gast): void {
    this.aufraeumen();
    this.eingefuehrt();
    this.partie = gast;
    this.match = gast.match!;
    this.platzNehmen(gast.ich);
    this.oberflaeche.online = this.freunde.istHost ? 'host' : 'gast';
    this.oberflaeche.match.menschen = new Map(gast.leute.map((l) => [l.platz, l.name]));
    this.figurWechseln(this.match.spieler(this.ich).champion);
    this.oberflaeche.match.aufbauen(this.match);
    this.ansichtAufbauen();
  }

  private platzNehmen(platz: number): void {
    this.ich = this.oberflaeche.match.ich = this.oberflaeche.wahl.ich = platz;
  }

  /** Zeigt das Match so, wie es gerade steht, egal was vorher zu sehen war. */
  private ansichtAufbauen(): void {
    const m = this.match!;
    const { phase } = m.stand;
    this.eingabe.loslassen();
    this.oberflaeche.match.schliessen();
    if (phase === 'vorbereitung') this.vorbereitungZeigen();
    else if (phase === 'wahl') this.wahlZeigen();
    else if (phase === 'ende') this.endstandZeigen();
    else {
      this.matchkampfZeigen(m.kampfVon(m.spieler(this.ich).team) ?? 0);
      if (phase === 'ergebnis') this.oberflaeche.match.rundenergebnis(m);
    }
  }

  /** Einkauf zwischen den Kämpfen: Die eigene Figur steht wie im Menü da. */
  private vorbereitungZeigen(): void {
    this.aufraeumen();
    this.oberflaeche.match.schliessen();
    this.welt.karteZeigen(karteNach(karteIn(this.match!.stand, this.match!.stand.runde)));
    this.figur.wurzel.visible = true;
    this.oberflaeche.zeige('vorbereitung');
  }

  /** Alle treffen sich im Festzelt und wählen einen Gaststar. */
  private wahlZeigen(): void {
    this.aufraeumen();
    this.oberflaeche.match.schliessen();
    this.kampfNr = 0;
    this.saal.aufbauen(this.match!.stand.wahl!.kandidaten);
    this.oberflaeche.wahl.aufbauen(this.match!);
    this.kampfZeigen(this.match!.saal!);
  }

  /** Kills, Tode und Vorlagen im ganzen Match samt dem laufenden Kampf. */
  private bilanz(): Bilanz | null {
    if (!this.simulation && !this.match) return null;
    const dabei = !this.blick.zuschauen && !this.imSaal ? this.simulation?.einheit(this.ich)?.statistik : undefined;
    if (!dabei) return this.match?.spieler(this.ich).statistik ?? null;
    const v = this.bilanzVorher;
    return { kills: v.kills + dabei.kills, tode: v.tode + dabei.tode, vorlagen: v.vorlagen + dabei.vorlagen };
  }

  /** Wird gerade ein Gaststar gewählt? Dann lässt sich nur laufen. */
  private get imSaal(): boolean {
    return this.simulation?.stand.kampf.phase === 'frei';
  }

  /** Zeigt einen Kampf des Matchs. Ist das eigene Team nicht dabei, wird zugeschaut. */
  private matchkampfZeigen(nr: number): void {
    const m = this.match!;
    this.aufraeumen();
    this.kampfNr = nr;
    this.kampfZeigen(m.kaempfe[nr]);
    if (this.blick.zuschauen) return;
    const { runde } = m.stand;
    const t = this.einstellungen.tasten;
    const { gast } = m.kaempfe[nr].stand.ereignisse;
    if (gast) this.oberflaeche.kampf.gastZeigen(gastNach(gast), null, 9);
    if (runde === 1) this.oberflaeche.hinweisZeigen(`${t.q}, ${t.w}, ${t.e}: Fähigkeiten. ${zauberreihe(this.einstellungen).map((z) => `${t[z]}: ${AKTIONEN[z]}`).join('. ')}. Die Ultimate auf ${t.r} kommt in Runde 3.`, 8);
    if (runde === 3) this.oberflaeche.hinweisZeigen(`Ab jetzt hast du deine Ultimate auf ${t.r}.`, 5);
  }

  private zumEndstand(): void {
    if (this.partie) {
      this.partie.zumEndstand();
      this.oberflaeche.match.schliessen();
      this.oberflaeche.hinweisZeigen('Zum Endstand geht es, sobald auch deine Mitspieler ausgeschieden sind.', 6);
      return;
    }
    this.oberflaeche.hinweisZeigen('Der Rest wird ausgerechnet …', 9);
    // Erst den Hinweis zeichnen lassen, das Rechnen hält das Bild kurz an
    setTimeout(() => {
      if (!this.match) return;
      this.match.zuEnde();
      this.endstandZeigen();
    }, 60);
  }

  private endstandZeigen(): void {
    this.oberflaeche.hinweisVerbergen();
    this.aufraeumen();
    this.figur.wurzel.visible = true;
    this.oberflaeche.zeige('vorbereitung');
    this.oberflaeche.match.endstand(this.match!);
  }

  private kampfZeigen(sim: Simulation): void {
    this.simulation = sim;
    const dabei = sim.einheit(this.ich);
    const ich = dabei ?? sim.stand.einheiten[0];
    this.blick = { id: ich.id, team: ich.team, zuschauen: !dabei };
    const seite = (e: Einheit): Seite => (e.id === this.ich ? 'ich' : e.team === ich.team ? 'partner' : 'feind');
    for (const e of sim.stand.einheiten) {
      const d = new Darsteller(this.modelle, e.id, e.champion, seite(e));
      d.merken(e);
      d.fleck.material.opacity = this.flecken;
      d.ansicht.blickSetzen(e.blickX, e.blickZ);
      this.darsteller.set(e.id, d);
      this.welt.szene.add(d.ansicht.wurzel);
    }
    this.attrappen.aufbauen(this.modelle, sim.stand.einheiten, seite);
    this.fussvolk.aufbauen(this.modelle, sim.stand.einheiten);
    this.jugend.aufbauen(this.modelle, sim.stand.einheiten);
    this.huetchen.aufbauen(sim.stand.einheiten);
    this.effekte.geschosse.aufschriften.clear();
    for (const u of sim.stand.einheiten) this.effekte.geschosse.aufschriften.set(u.id, championNach(u.champion).ansagen ?? []);
    this.ueberkopf.aufbauen(sim.stand.einheiten, seite);
    const saal = sim.stand.kampf.phase === 'frei';
    this.bilanzVorher = { kills: 0, tode: 0, vorlagen: 0, ...(this.match && { ...this.match.spieler(this.ich).statistik }) };
    this.welt.karteZeigen(saal ? festzelt : karteNach(sim.stand.karte));
    if (!saal) this.kartenbilder.aufbauen(karteNach(sim.stand.karte), sim.stand);
    this.kamera.kamera.clearViewOffset();
    this.kamera.loslassen();
    this.oberflaeche.kampf.aufbauen(sim.stand, ich.id, this.einstellungen, { zuschauen: !dabei, match: !!this.match || !!sim.stand.uebung });
    this.figur.wurzel.visible = false;
    this.einstellungenAnwenden();
    // Schattierer jetzt übersetzen, damit der erste Zauber nicht ruckelt
    this.renderer.compile(this.welt.szene, this.kamera.kamera);
    this.kamera.zentrieren(ich);
    this.oberflaeche.zeige(saal ? 'wahl' : sim.stand.uebung ? 'uebung' : 'spiel', !dabei);
    (document.activeElement as HTMLElement | null)?.blur();
    this.eingabe.aktiv = true;
  }

  /** Entfernt alles, was zum letzten Kampf gehört. */
  private aufraeumen(): void {
    for (const d of this.darsteller.values()) d.entsorgen();
    this.darsteller.clear();
    this.attrappen.leeren();
    this.fussvolk.leeren();
    this.jugend.leeren();
    this.huetchen.leeren();
    this.effekte.leeren();
    this.kartenbilder.leeren();
    this.saal.leeren();
    this.ausrufe.leeren();
    this.pings.leeren();
    this.treffer.leeren();
    this.einfuehrung?.entsorgen();
    this.einfuehrung = null;
    this.oberflaeche.uebung.lehren(null);
    this.reaktionen.length = 0;
    this.verstummtBis.clear();
    this.rauchuhr.clear();
    this.zielanzeige.verbergen();
    this.ueberkopf.leeren();
    this.weglinie.zeichnen(this.mitte, []);
    this.eingabe.aktiv = false;
    this.eingabe.loslassen();
    this.simulation = null;
    blickfeld.setzen(null);
    this.welt.sichtnebel.neu();
    this.welt.sichtnebel.aktualisieren(0, this.welt.karte, null, []);
    this.kampfNr = null;
    this.unterMaus = this.kartenziel = null;
    this.pausiert = this.ergebnisOffen = false;
    this.rest = this.vorbeiSeit = 0;
    this.befehle.length = 0;
  }

  /** Zurück ins Menü, bei einem Match mit Freunden auch aus dem Raum. */
  private verlassen(): void {
    if (this.partie) this.freunde.abmelden();
    this.beenden();
  }

  private beenden(): void {
    this.partie = null;
    this.oberflaeche.online = null;
    this.oberflaeche.match.menschen.clear();
    this.platzNehmen(0);
    this.aufraeumen();
    this.match = null;
    this.oberflaeche.match.schliessen();
    this.kamera.kamera.clearViewOffset();
    this.welt.karteZeigen(karteNach(MENUEKARTE));
    this.figurWechseln(this.einstellungen.champion);
    this.oberflaeche.championZeigen(this.einstellungen.champion);
    this.figur.wurzel.visible = true;
    this.oberflaeche.zeige('menue');
    this.spruch.rest = 0;
  }

  private pause(an: boolean): void {
    this.pausiert = an;
    this.eingabe.loslassen();
    this.eingabe.aktiv = !an && !!this.simulation;
    if (!an) this.oberflaeche.fensterSchliessen();
  }

  private escape(): void {
    if (this.freunde.offen) return this.freunde.escape();
    if (this.partie && this.match?.stand.phase === 'ende' && !this.oberflaeche.fensterOffen) return this.freunde.zumRaum();
    const laeuft = !!this.simulation || !!this.match;
    if (this.ergebnisOffen || (this.match?.stand.phase === 'ende' && !this.oberflaeche.fensterOffen)) this.beenden();
    else if (this.oberflaeche.match.uebersichtOffen) this.oberflaeche.match.blaettern(false);
    else if (this.oberflaeche.fensterOffen) {
      if (laeuft) this.pause(false);
      else this.oberflaeche.fensterSchliessen();
    } else if (laeuft) this.oberflaeche.einstellungenZeigen(true);
  }

  private tonWechseln(): void {
    this.einstellungen.ton = !this.einstellungen.ton;
    einstellungenSpeichern(this.einstellungen);
    this.ton.lautstaerkeSetzen();
    this.oberflaeche.hinweisZeigen(this.einstellungen.ton ? 'Ton an' : 'Ton aus', 1.6);
  }

  private kameraWechseln(): void {
    this.einstellungen.kameraFest = !this.einstellungen.kameraFest;
    einstellungenSpeichern(this.einstellungen);
    this.oberflaeche.hinweisZeigen(this.einstellungen.kameraFest ? 'Kamera folgt deinem Champion' : 'Freie Kamera: Maus an den Bildrand', 2.2);
  }

  /** Pflanze oder Portal unter dem Mauszeiger. */
  private kartenzielSuchen(): Kartenziel | null {
    const p = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (!p || this.blick.zuschauen || this.imSaal) return null;
    const id = this.kartenbilder.pflanzeBei(this.simulation!.stand, p);
    if (id !== null) return { art: 'pflanze', id };
    const nr = this.kartenbilder.portale.bei(p);
    return nr === null ? null : { art: 'portal', id: nr };
  }

  /** Gegner unter dem Mauszeiger: Gemessen wird am Bildschirm, von den Füßen bis zum Kopf. */
  private gegnerSuchen(): number | null {
    if (this.blick.zuschauen || this.imSaal) return null;
    const { x, y } = this.eingabe.maus;
    const k = this.kamera.kamera;
    const ich = this.simulation!.einheit(this.ich)!;
    // Halbe Breite einer Figur in Bildeinheiten
    const breite = 0.75 / (Math.tan((k.fov * Math.PI) / 360) * this.kamera.entfernung);
    let bester = breite;
    let wer: number | null = null;
    const p = new THREE.Vector3();
    const { einheiten, attrappen } = this.simulation!.stand;
    // Ein Doppelgänger lässt sich anklicken wie der echte
    const moeglich = [...einheiten.filter((e) => lebt(e) && this.darsteller.get(e.id)!.sichtbar), ...attrappen.filter((a) => blickfeld.ding(a))];
    for (const e of moeglich) {
      const d = this.zielbild(e.id);
      if (e.team === ich.team || !d) continue;
      for (const h of [0.2, 0.9, 1.6, 2.2]) {
        p.set(d.ort.x, h, d.ort.z).project(k);
        const weite = Math.hypot((p.x - x) * k.aspect, p.y - y);
        if (weite < bester) {
          bester = weite;
          wer = e.id;
        }
      }
    }
    return wer;
  }

  /** Angriffsklick neben einen Gegner: Wer ist gemeint? Null heißt, die Figur läuft los und greift an, wer ihr am nächsten kommt. */
  private angriffszielSuchen(): number | null {
    const maus = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (!maus || this.einstellungen.angriffsziel !== 'maus' || this.imSaal) return null;
    const { einheiten, attrappen } = this.simulation!.stand;
    return zielAnDerMaus(this.simulation!.einheit(this.ich)!, maus, [...einheiten.filter((e) => lebt(e) && this.darsteller.get(e.id)!.sichtbar), ...attrappen.filter((a) => blickfeld.ding(a))]);
  }

  /** Figur oder Doppelgänger zu einer Id. */
  private zielbild(id: number): { ansicht: FigurAnsicht; ort: THREE.Vector3 } | null {
    return id >= ATTRAPPE ? this.attrappen.bild(id) : this.darsteller.get(id) ?? null;
  }

  private klick(art: 'bewegen' | 'angriffsbewegung', gehalten: boolean): void {
    if (!this.simulation || this.blick.zuschauen || (gehalten && this.klickAufGegner)) return;
    const gegner = gehalten ? null : this.gegnerSuchen() ?? (art === 'angriffsbewegung' ? this.angriffszielSuchen() : null);
    this.klickAufGegner = gegner !== null;
    this.oberflaeche.hinweisVerbergen();
    if (gegner !== null) {
      this.befehle.push({ art: 'angreifen', einheit: this.ich, ziel: gegner });
      this.marken.zeigen(this.zielbild(gegner)!.ort, true);
      return;
    }
    const k = gehalten ? null : this.kartenzielSuchen();
    if (k) {
      this.klickAufGegner = true;
      this.befehle.push(k.art === 'pflanze' ? { art: 'pfluecken', einheit: this.ich, pflanze: k.id } : { art: 'portal', einheit: this.ich, portal: k.id });
      const { stand } = this.simulation;
      this.marken.zeigen(k.art === 'pflanze' ? stand.pflanzen.find((p) => p.id === k.id)! : stand.portale[k.id], k.art === 'pflanze');
      return;
    }
    const ziel = this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
    if (!ziel) return;
    this.befehle.push({ art, einheit: this.ich, ziel });
    // Die Marke zeigt, wo die Figur wirklich ankommt, auch bei Klicks in eine Mauer
    if (!gehalten) this.marken.zeigen(this.simulation.navigation.naechsterFreierPunkt(ziel), art === 'angriffsbewegung');
  }

  private bild(zeit: number): void {
    const beginn = performance.now();
    const dt = Math.min(0.1, Math.max(0, (zeit - this.letzte) / 1000));
    this.letzte = zeit;
    // Ein Match mit Freunden hält niemand an, auch nicht mit offenem Menü
    this.pausiert = (!!this.simulation || !!this.match) && this.oberflaeche.fensterOffen && !this.partie;
    if (this.simulation) this.eingabe.aktiv = !this.oberflaeche.fensterOffen && !this.oberflaeche.match.ergebnisOffen;
    // Nur im Kampf: Menü, Shop, Festzelt und jedes Fenster brauchen die normale Maus
    this.eingabe.festhalten(this.vollbild.an && this.einstellungen.mausFesthalten && !!this.simulation && this.eingabe.aktiv && !this.imSaal && !this.ergebnisOffen && !this.freunde.offen);
    const lauf = this.pausiert ? 0 : dt;
    if (this.simulation && lauf > 0) this.eingabe.aktualisieren(zeit);
    this.takten(lauf);
    if (this.simulation) this.spielbild(this.simulation, lauf);
    else this.menuebild(dt);
    this.oberflaeche.bilanz.zeigen(this.bilanz());
    if (this.match?.stand.wahl && this.simulation) this.oberflaeche.wahl.aktualisieren(this.match, this.kamera.kamera, this.saal.entschieden);
    if (this.match) this.oberflaeche.match.aktualisieren(this.match, this.kampfNr, this.blick.zuschauen);
    this.ton.aufraeumen();
    this.musikWaehlen();
    if (this.aufloesungFaellig) {
      this.aufloesungFaellig = false;
      this.welt.aufloesungSetzen(this.einstellungen.grafik, this.aufloesung);
      this.groesseAnpassen();
    }
    this.welt.zeichnen(this.kamera.kamera);
    this.programme.pruefen();
    this.messen(beginn);
  }

  /** Ruhig im Menü, geschwungen beim Einkaufen, treibend im Kampf. Im Ring kommen Instrumente dazu. */
  private musikWaehlen(): void {
    const { musik } = this.ton;
    const stand = this.simulation?.stand;
    if (!stand) musik.spielen(this.match ? 'laden' : 'menue');
    else if (stand.kampf.phase === 'frei') musik.spielen('festzelt');
    else if (stand.uebung && !stand.uebung.wehren) musik.spielen('laden');
    else musik.spielen('kampf', stand.kampf.phase !== 'laeuft' ? 0 : stand.ring ? 2 : 1);
  }

  /** Rechnet Match oder Kampf so viele Takte weiter, wie Zeit vergangen ist. */
  private takten(dt: number): void {
    if (this.partie) return this.partieTakten(this.partie, dt);
    if (!this.simulation && !this.match) return;
    this.rest += dt;
    while (this.rest >= TAKT) {
      this.rest -= TAKT;
      const sim = this.simulation;
      const befehle = this.befehle.splice(0);
      if (sim) for (const e of sim.stand.einheiten) this.darsteller.get(e.id)!.merken(e);
      if (!this.match) {
        if (sim) {
          const ereignisse = sim.schritt(befehle.filter((b) => 'einheit' in b));
          this.einfuehrung?.melden(ereignisse);
          this.ereignisseZeigen(sim, ereignisse);
        }
        continue;
      }
      const m = this.match.schritt(befehle);
      if (sim && this.kampfNr !== null && m.kampf[this.kampfNr]) this.ereignisseZeigen(sim, m.kampf[this.kampfNr]);
      this.matchereignisseZeigen(this.match, m.match);
    }
  }

  /** Schickt die eigenen Befehle los und spielt ab, was der Host gerechnet hat. */
  private partieTakten(partie: Gast, dt: number): void {
    partie.befehlen(this.befehle.splice(0));
    if (partie.gesprungen) {
      partie.gesprungen = false;
      this.ansichtAufbauen();
    }
    this.rest += dt * partie.tempo;
    while (this.rest >= TAKT) {
      if (!partie.bereit) {
        // Nichts da: Alle bleiben stehen, wo sie zuletzt waren, und es geht mit dem nächsten Takt weiter
        this.rest = TAKT * 0.999;
        return;
      }
      this.rest -= TAKT;
      const sim = this.simulation;
      if (sim) for (const e of sim.stand.einheiten) this.darsteller.get(e.id)!.merken(e);
      const m = partie.naechster();
      if (sim && this.kampfNr !== null && m.kampf[this.kampfNr]) this.ereignisseZeigen(sim, m.kampf[this.kampfNr]);
      this.matchereignisseZeigen(this.match!, m.match);
    }
  }

  /** Seitenwechsel und Klänge zum Ablauf des Matchs. */
  private matchereignisseZeigen(m: Match, ereignisse: Matchereignis[]): void {
    const zeige = this.oberflaeche.match;
    // Ein Seitenwechsel räumt Hinweise weg, also kommt er zuerst
    for (const x of [...ereignisse].sort((a, b) => Number(b.art === 'phase') - Number(a.art === 'phase'))) {
      if ('platz' in x && x.platz !== this.ich && x.art !== 'gezogen') continue;
      switch (x.art) {
        case 'phase':
          if (x.phase === 'vorbereitung') this.vorbereitungZeigen();
          else if (x.phase === 'wahl') this.wahlZeigen();
          else if (x.phase === 'kampf') this.matchkampfZeigen(m.kampfVon(m.spieler(this.ich).team) ?? 0);
          else {
            this.oberflaeche.hinweisVerbergen();
            if (x.phase === 'ergebnis') zeige.rundenergebnis(m);
            else zeige.endstand(m);
          }
          if (x.phase !== 'kampf') this.eingabe.loslassen();
          break;
        case 'gezogen':
          this.ton.spielen('wirbel', { hoehe: 1, laut: 0.8 });
          this.eingabe.loslassen();
          break;
        case 'geschenkt':
          this.oberflaeche.hinweisZeigen(`Geschenkt vom Trainer: ${paketNach(x.was).name}`, 3.5);
          break;
        case 'gerettet':
          this.oberflaeche.hinweisZeigen(x.team === m.spieler(this.ich).team ? 'Noch einmal Glück gehabt: Ihr bleibt mit einem Teamleben dabei.' : 'Ein Team bleibt mit einem Teamleben dabei.', 5);
          this.ton.spielen('trotz', { hoehe: 1 });
          break;
        case 'kopfgeld': {
          const d = this.darsteller.get(this.ich);
          if (x.team !== m.spieler(this.ich).team || !d || this.blick.zuschauen) break;
          this.ueberkopf.wort(d.ort.x, 3.6, d.ort.z, `+${x.menge} Gold`, 'wort summe');
          this.ton.spielen('muenzen', { hoehe: 1, laut: 0.8 });
          break;
        }
        case 'gekauft': {
          if (x.zufaellig) {
            // Nicht beim Spieler nachsehen: Im selben Bild kann es schon wieder zurückgenommen sein
            const paket = !istItem(x.was);
            this.oberflaeche.hinweisZeigen(paket ? `Wertepaket: ${paketNach(x.was).name}` : `Du bekommst: ${itemNach(x.was).name}`, 3);
            if (!paket) this.figur.jubeln();
          }
          this.ton.spielen(x.zufaellig ? 'los' : 'kauf', { hoehe: 1 });
          break;
        }
        case 'verkauft':
          this.ton.spielen('muenzen', { hoehe: 1, laut: 0.8 });
          break;
        case 'zurueckgenommen':
          this.oberflaeche.hinweisVerbergen();
          this.ton.spielen('wuerfeln', { hoehe: 1 });
          break;
        case 'gewuerfelt':
          this.ton.spielen('wuerfeln', { hoehe: 1 });
          break;
        case 'augment': {
          const a = augmentNach(x.was);
          if (a.stufe > 1) this.oberflaeche.hinweisZeigen(`${a.name} ist jetzt auf Stufe ${a.stufe}.`, 3);
          this.ton.spielen('augment', { hoehe: 1 });
          this.figur.jubeln();
          break;
        }
        case 'aufgabeErfuellt':
          zeige.geschafft(x.was, x.item);
          this.ton.spielen('augment', { hoehe: 1, verzug: 0.6 });
          break;
        case 'geschenkGenommen': {
          const text = x.was === 'teamherz' ? `Euer Team hat jetzt ${TEAMHERZ} Teamleben mehr.` : x.was === 'krimskrams' ? 'Zwei Wertepakete und drei Extrawürfe für dich.'
            : x.was === 'itempost' ? `Dein Rucksack ist voll, dafür gibt es ${x.gold} Gold.` : x.was === 'feinschliff' ? `Keines deiner Augments kann steigen, dafür gibt es ${x.gold} Gold.` : `${karteFuer(x.was).name}: ${x.gold} Gold für dich.`;
          this.oberflaeche.hinweisZeigen(text, 3.5);
          this.ton.spielen(x.gold ? 'muenzen' : 'los', { hoehe: 1 });
          if (x.gold) this.figur.jubeln();
          break;
        }
        case 'trost':
          if (x.team !== m.spieler(this.ich).team) break;
          this.oberflaeche.hinweisZeigen('Trostpreis: Ihr bekommt beide ein großes Wertepaket.', 4);
          this.ton.spielen('los', { hoehe: 1 });
          break;
        case 'kaufAbgelehnt':
          this.ton.spielen('abgelehnt');
          this.oberflaeche.hinweisZeigen({ gold: 'Dafür reicht dein Gold nicht.', voll: 'Dein Rucksack ist voll.', doppelt: 'Das hast du schon.', schuhe: 'Ein Paar Schuhe reicht. Verkauf zuerst das alte.' }[x.grund], 1.8);
          break;
        case 'gewonnen':
          this.ton.spielen(x.team === m.spieler(this.ich).team ? 'sieg' : 'niederlage', { hoehe: 1 });
          break;
      }
    }
  }

  private spielbild(sim: Simulation, dt: number): void {
    const { stand } = sim;
    const { zuschauen, team } = this.blick;
    const ich = sim.einheit(this.blick.id)!;
    const anteil = this.rest / TAKT;
    const umriss = THREE.MathUtils.clamp(this.kamera.entfernung * 0.00185, 0.018, 0.045);
    const buesche = new Set<string | null>();
    blickfeld.setzen(stand, team, zuschauen);
    for (const e of stand.einheiten) {
      const d = this.darsteller.get(e.id)!;
      const fuhr = d.rast;
      d.sichtbar = blickfeld.figur(e);
      d.aktualisieren(dt, e, anteil, stand);
      d.ansicht.umriss = umriss;
      if ((zuschauen || e.team === team) && lebt(e)) buesche.add(e.busch);
      if (dt > 0) this.vollgasZeigen(d, e, fuhr);
      if (dt > 0 && d.sichtbar && lebt(e)) for (const art of ['verwirrt', 'heimwaerts', 'betoert'] as const) if (hat(e, art)) this.gestammelZeigen(d, stand, e, art, dt);
      if (e.verschiebung?.eigen && !d.rast && d.sichtbar && dt > 0 && this.fliegtTim(e)) {
        // Kondensstreifen hinter beiden Flügeln
        for (const s of [-0.95, 0.95]) this.effekte.funken.streuen(d.ort.x + e.blickZ * s, d.ansicht.wurzel.position.y + 0.75, d.ort.z - e.blickX * s, 2, { farbe: 0xffffff, leuchten: 0.2, tempo: 0.12, schwere: 0, groesse: 0.4, dauer: 0.75, streuung: 0.06 });
      } else if (e.verschiebung?.eigen && !d.rast && d.sichtbar && !hat(e, 'huetchen') && dt > 0) {
        this.effekte.funken.streuen(d.ort.x, d.ansicht.wurzel.position.y + 0.8, d.ort.z, 2, {
          farbe: 0xe8c890, leuchten: 0.6, tempo: 0.4, schwere: 0, groesse: 0.45, dauer: 0.28, streuung: 0.35,
        });
        this.staub.aufwirbeln(d.ort, { x: e.blickX, z: e.blickZ }, 1, 0.8);
      }
      if (d.laeuft && d.sichtbar && (d.schrittUhr += dt) > 0.36) {
        d.schrittUhr = 0;
        this.staub.aufwirbeln(d.ort, { x: e.blickX, z: e.blickZ }, 1, 0.5);
        if (!e.spur) this.ton.spielen('schritt', { ort: d.ort, laut: e.id === this.ich ? 1 : 0.5 });
      }
      if (dt > 0 && d.sichtbar) this.rauchen(d.ansicht, dt);
      if (dt > 0) this.pulsZeigen(d, e, dt);
      if (dt > 0) this.laufenZeigen(d, e, dt);
      // Auf Jankos Duftspur: grüne Wölkchen an den Fersen
      if (dt > 0 && e.faehrte?.dran && d.laeuft && d.sichtbar && Math.random() < dt * 14) {
        this.effekte.funken.streuen(d.ort.x - e.blickX * 0.4, 0.3, d.ort.z - e.blickZ * 0.4, 1, { farbe: 0xb8e04a, leuchten: 0.3, tempo: 0.4, hoch: 0.7, schwere: 0, groesse: 0.5, dauer: 0.5, streuung: 0.15 });
      }
      if (e.spur && d.sichtbar && dt > 0) this.spurZeigen(d, e, dt);
      if (e.verschiebung?.portal && dt > 0) this.portalflugZeigen(d, e, stand.takt);
    }
    this.attrappen.aktualisieren(dt, stand, umriss);
    this.fussvolk.aktualisieren(dt, stand, anteil, umriss, (id) => this.darsteller.get(id)!.ort, (id) => this.darsteller.get(id)!.sichtbar, this.effekte.funken);
    this.jugend.aktualisieren(dt, stand, anteil, umriss, (id) => this.darsteller.get(id)!.ort, (id) => this.darsteller.get(id)!.sichtbar, this.effekte.funken, (o, text) => this.ueberkopf.wort(o.x, 1.9, o.z, text, 'wort quatsch'));
    this.huetchen.aktualisieren(dt, stand, anteil, (id) => this.darsteller.get(id)!.sichtbar, (p) => sim.navigation.istFrei(p), (o) => {
      this.ton.spielen('huetchenschub', { ort: o });
      this.staub.aufwirbeln({ x: o.x, z: o.z }, { x: 0, z: 0 }, 4, 1.2);
    });
    const ichOrt = this.darsteller.get(ich.id)!.ort;
    this.weglinie.zeichnen(ichOrt, this.einstellungen.laufweg && !zuschauen ? ich.weg : []);
    this.kameraFuehren(sim, dt);
    this.ton.hoererSetzen(this.kamera.mitte);
    this.ausrufe.aktualisieren(dt);
    this.treffer.aktualisieren(dt);
    for (let i = this.reaktionen.length - 1; i >= 0; i--) {
      const r = this.reaktionen[i];
      if ((r.rest -= dt) > 0) continue;
      this.reaktionen.splice(i, 1);
      if (r.d.sichtbar && lebt(sim.einheit(r.d.id)!)) this.ueberkopf.spruch(r.d, r.text, false);
    }

    const maus = this.unterMausPruefen(stand.kampf.phase !== 'vorbei');
    const zielt = lebt(ich) && !zuschauen ? this.eingabe.zielt : null;
    if (zielt && maus) {
      const f = faehigkeit(ich, zielt);
      this.zielanzeige.zeigen(f, ichOrt, maus, stand.takt >= ich.bereitAb[zielt] && bezahlbar(ich, f) && !hat(ich, 'ausgerastet') && !verstummt(ich, zielt), sim.navigation);
    } else if (this.eingabe.angriffBereit && lebt(ich) && !zuschauen) this.zielanzeige.angriff(ichOrt, ich.werte.reichweite);
    else this.zielanzeige.verbergen();
    this.klammernZeigen(sim, ich, dt);
    this.effekte.aktualisieren(stand, team, anteil, dt, (id) => this.darsteller.get(id)!.ort);
    this.ueberkopf.aktualisieren(dt, stand.takt, stand.einheiten, this.darsteller, this.kamera.kamera);
    this.ueberkopf.pflanzenZeigen(stand, this.kamera.kamera, this.kartenziel?.art === 'pflanze' ? this.kartenziel.id : null);
    this.pings.aktualisieren(dt, this.kamera.kamera);
    if (stand.uebung) this.uebungsbild(sim, dt);
    this.ueberkopf.attrappenZeigen(stand, (id) => this.attrappen.bild(id), this.kamera.kamera);
    if (this.imSaal) this.saal.aktualisieren(this.match!, dt, (platz) => this.darsteller.get(platz)?.ort);
    else this.kartenbilder.aktualisieren(stand, dt, anteil, zuschauen ? null : ich, this.kartenziel);
    this.oberflaeche.kampf.draussen(!zuschauen && lebt(ich) && stand.kampf.phase === 'laeuft' && Kartenbilder.draussen(stand, ich));
    if (!this.imSaal) this.oberflaeche.kampf.aktualisieren(stand, ich.id, zielt);
    this.marken.aktualisieren(dt);
    this.staub.aktualisieren(dt, this.kamera.kamera);
    const zuSehen = [...[...this.darsteller.values()].filter((d) => d.sichtbar).map((d) => d.ort), ...this.attrappen.orte];
    this.nebelZeigen(stand, dt);
    this.welt.aktualisieren(dt, this.kamera.kamera, this.kamera.mitte, zuSehen, buesche);

    if (stand.kampf.phase !== 'vorbei' || this.ergebnisOffen) return;
    this.vorbeiSeit += dt;
    if (this.vorbeiSeit <= ERGEBNIS_NACH) return;
    if (this.match) {
      // Der andere Kampf läuft noch: hinüberschauen
      const andere = this.match.stand.phase === 'kampf' ? this.match.kaempfe.findIndex((k) => k.stand.kampf.phase !== 'vorbei') : -1;
      if (andere >= 0) {
        this.matchkampfZeigen(andere);
        // Sonst stünden die neuen Figuren ein Bild lang alle in der Kartenmitte
        this.spielbild(this.simulation!, 0);
      }
    } else {
      this.ergebnisOffen = true;
      this.eingabe.loslassen();
      this.oberflaeche.ergebnisZeigen(stand, this.ich);
    }
  }

  /** Dunkelt alles ab, was das eigene Team gerade nicht sehen kann. */
  private nebelZeigen(stand: Spielstand, dt: number): void {
    const { team, zuschauen } = this.blick;
    const orte = (passt: (e: Einheit) => boolean) => stand.einheiten.filter(passt).map((e) => this.darsteller.get(e.id)!.ort);
    const augen = zuschauen || ohneNebel(stand, team) ? null : orte((e) => e.team === team && lebt(e));
    this.welt.sichtnebel.aktualisieren(dt, this.welt.karte, augen, augen ? orte((e) => e.team !== team && aufgedeckt(stand, e)) : []);
  }

  /** Schadensmessung und, solange sie läuft, die Einführung. */
  private uebungsbild(sim: Simulation, dt: number): void {
    const { uebung } = this.oberflaeche;
    uebung.messen(sim.stand, this.ich);
    if (!this.einfuehrung || dt <= 0) return;
    const fertig = this.einfuehrung.aktualisieren(dt, sim, () => this.ton.spielen('bereit', { hoehe: 1, laut: 1.4 }));
    if (fertig) this.einfuehrungBeenden();
    else uebung.lehren(this.einfuehrung);
  }

  /** Kleine Rauchwölkchen, solange eine Figur raucht. */
  private rauchen(f: FigurAnsicht, dt: number): void {
    const ort = f.rauchOrt(this.merk);
    if (!ort) return;
    const uhr = (this.rauchuhr.get(f) ?? 0) + dt;
    this.rauchuhr.set(f, uhr % 0.13);
    if (uhr < 0.13) return;
    this.effekte.funken.streuen(ort.x, ort.y, ort.z, 1, { farbe: 0xe6e2e0, leuchten: 0.1, tempo: 0.14, hoch: 0.75, schwere: -0.25, groesse: 0.3, dauer: 1.5 });
  }

  /** Dampf und Funken beim Ausrasten, Herzklopfen kurz davor, Papier am Ende der Verwandlung. */
  private pulsZeigen(d: Darsteller, e: Einheit, dt: number): void {
    const verwandelt = hat(e, 'verwandelt');
    if (d.verwandelt && !verwandelt && lebt(e) && d.sichtbar) {
      this.effekte.papier.platzen(d.ort, 1, PAPIER, 14, 0.6);
      this.ton.spielen('papier', { ort: d.ort });
    }
    d.verwandelt = verwandelt;
    if (!pulsdaten(e) || !lebt(e)) return;
    if (hat(e, 'ausgerastet')) {
      if (!d.sichtbar || Math.random() > dt * 18) return;
      const quer = Math.random() < 0.5 ? -1 : 1;
      const o = { x: d.ort.x + e.blickZ * quer * 0.62, z: d.ort.z - e.blickX * quer * 0.62 };
      this.effekte.funken.streuen(o.x, 1.6, o.z, 1, { farbe: 0xe8e0dc, leuchten: 0.1, tempo: 0.5, hoch: 2.4, schwere: -0.4, groesse: 0.34, dauer: 0.55 });
      this.effekte.funken.streuen(d.ort.x, 0.5, d.ort.z, 1, { farbe: 0xff5a30, tempo: 0.8, hoch: 2.6, schwere: -0.5, groesse: 0.3, dauer: 0.5, streuung: 0.6 });
      return;
    }
    // Nur du hörst dein Herz, und zwar so schnell, wie die Anzeige sagt
    const hoch = e.mana / e.werte.mana;
    if (e.id !== this.ich || hoch < 0.6) return;
    this.herzuhr -= dt;
    if (this.herzuhr > 0) return;
    this.herzuhr = 60 / (60 + 120 * hoch);
    this.ton.spielen('herzschlag', { laut: 0.35 + (hoch - 0.6) * 1.2, hoehe: 1 });
  }

  /** Flammen, Reifenqualm und Motor bei Vollgas, am Ende eine Staubwolke von der Vollbremsung. */
  private vollgasZeigen(d: Darsteller, e: Einheit, fuhr: boolean): void {
    if (!d.sichtbar) return;
    const { funken } = this.effekte;
    if (!d.rast) {
      if (!fuhr) return;
      this.staub.aufwirbeln(d.ort, { x: -e.blickX, z: -e.blickZ }, 6, 1.5);
      funken.streuen(d.ort.x, 0.3, d.ort.z, 12, { farbe: 0xd8d2cc, leuchten: 0.05, tempo: 2.2, hoch: 0.8, schwere: -0.2, groesse: 1, dauer: 0.6, streuung: 0.6 });
      return;
    }
    this.ton.halten(`rast${e.id}`, 'rennmotor', d.ort, 1, 1.15);
    for (const s of [-1, 1]) {
      const [x, z] = [d.ort.x - e.blickX * 1.25 + e.blickZ * s * 0.3, d.ort.z - e.blickZ * 1.25 - e.blickX * s * 0.3];
      funken.streuen(x, 0.5, z, 1, { farbe: 0xff8a2a, tempo: 0.5, hoch: 0.4, schwere: -0.5, groesse: 0.55, dauer: 0.3, streuung: 0.08 });
      if (Math.random() < 0.6) funken.streuen(x + e.blickZ * s * 0.35, 0.12, z - e.blickX * s * 0.35, 1, { farbe: 0xcfc8c4, leuchten: 0.05, tempo: 0.5, hoch: 0.7, schwere: -0.2, groesse: 0.85, dauer: 0.7, streuung: 0.15 });
    }
  }

  /** Fahrtwind bei Zwischensprint und Schlussrunde, warme Sohlen vor dem starken Schlag. */
  private laufenZeigen(d: Darsteller, e: Einheit, dt: number): void {
    if (!d.sichtbar || !lebt(e)) return;
    const p = championNach(e.champion).kampf.passive;
    if (p.art !== 'laufen') return;
    const { funken } = this.effekte;
    const spurt = !!e.verschiebung?.eigen && !!e.verschiebung.taste && faehigkeit(e, e.verschiebung.taste, e.verschiebung.verwandelt).bewegung === 'sprint';
    const schnell = spurt ? 1 : e.runde && d.laeuft ? 0.35 + e.runde.tempo * 0.5 : 0;
    for (let n = schnell * dt * 70; n > 0; n--) {
      if (Math.random() > n) break;
      const quer = (Math.random() - 0.5) * 1.1;
      const [x, z] = [d.ort.x - e.blickX * 0.4 + e.blickZ * quer, d.ort.z - e.blickZ * 0.4 - e.blickX * quer];
      funken.streuen(x, 0.3 + Math.random() * 1.7, z, 1, { farbe: Math.random() < 0.5 ? 0xd8f23a : 0x7ff0e4, tempo: 0.1, schwere: 0, groesse: 0.26, dauer: 0.32 });
    }
    if (schnell && Math.random() < dt * 14) this.staub.aufwirbeln(d.ort, { x: e.blickX, z: e.blickZ }, 1, 0.9);
    if (e.passiv.zaehler >= p.meter && Math.random() < dt * 12) {
      const s = Math.random() < 0.5 ? 0.2 : -0.2;
      funken.streuen(d.ort.x + e.blickZ * s, 0.12, d.ort.z - e.blickX * s, 1, { farbe: 0xff8a2a, tempo: 0.3, hoch: 1.3, schwere: -0.5, groesse: 0.3, dauer: 0.4, streuung: 0.12 });
    }
  }

  /** Fehlertexte steigen auf, solange jemand auf die Tabelle starrt, Ausreden, solange jemand nach Hause läuft, und Schwärmerei, solange jemand Tim folgt. */
  private gestammelZeigen(d: Darsteller, stand: Spielstand, e: Einheit, art: 'verwirrt' | 'heimwaerts' | 'betoert', dt: number): void {
    if ((d.fehleruhr -= dt) > 0) return;
    d.fehleruhr = art === 'verwirrt' ? 0.5 : 0.85;
    const urheber = championNach(stand.einheiten.find((u) => u.id === e.zustaende.find((z) => z.art === art)!.von)!.champion);
    const texte = (art === 'verwirrt' ? urheber.verwirrtexte : art === 'betoert' ? urheber.betoerttexte : urheber.heimtexte) ?? ['?'];
    const w = this.wortNr * 2.4;
    this.ueberkopf.wort(d.ort.x + Math.cos(w) * 0.95, 2.1 + Math.random() * 0.5, d.ort.z + Math.sin(w) * 0.5, texte[this.wortNr++ % texte.length], `wort ${art === 'verwirrt' ? 'fehler' : 'heim'}`);
  }

  /** Sitzt Tim gerade in seinem Flieger? */
  private fliegtTim(e: Einheit): boolean {
    const v = e.verschiebung;
    return !!v?.eigen && !!v.taste && faehigkeit(e, v.taste, v.verwandelt).bewegung === 'lastminute';
  }

  /** Auspuffwolken und Motor, solange eine Figur eine Spur zieht. */
  private spurZeigen(d: Darsteller, e: Einheit, dt: number): void {
    if (Math.random() < dt * 16) {
      this.effekte.funken.streuen(d.ort.x - e.blickX * 1.15, 0.5, d.ort.z - e.blickZ * 1.15, 1, { farbe: 0x7a747c, leuchten: 0, tempo: 0.5, hoch: 0.9, schwere: -0.3, groesse: 0.75, dauer: 0.8, streuung: 0.15 });
    }
    this.ton.halten(`spur${e.id}`, 'motor', d.ort, 1, d.laeuft ? 1.12 : 0.8);
  }

  /** Feste Kamera folgt der eigenen Figur; liegt sie am Boden, nach kurzer Zeit dem Partner. */
  private kameraFuehren(sim: Simulation, dt: number): void {
    const ich = sim.einheit(this.blick.id)!;
    if (this.imSaal) this.kamera.ueberblick({ x: 0, z: -2.1 }, 25, 40);
    else if (this.einstellungen.kameraFest || this.eingabe.zentrieren) {
      const partner = sim.stand.einheiten.find((e) => e.team === ich.team && e.id !== ich.id);
      const lange = ich.gefallen !== null && sim.stand.takt - ich.gefallen > 80;
      this.kamera.folgen(this.darsteller.get(lange && partner && lebt(partner) ? partner.id : ich.id)!.ort, dt);
    } else if (dt > 0) {
      const r = this.eingabe.kameraRichtung();
      const v = dt * 17 * this.einstellungen.kameraTempo;
      this.kamera.schieben(r.x * v, r.z * v);
    }
    this.kamera.aktualisieren(dt);
  }

  /** Klammern um den Gegner, auf den du gerade losgehst. */
  private klammernZeigen(sim: Simulation, ich: Einheit, dt: number): void {
    const id = !this.blick.zuschauen && lebt(ich) && ich.auftrag === 'angreifen' && sim.stand.kampf.phase === 'laeuft' ? ich.angriffsziel : null;
    const bild = id === null ? null : this.zielbild(id);
    const zu = bild && (id! >= ATTRAPPE || this.darsteller.get(id!)!.sichtbar);
    this.klammern.aktualisieren(dt, zu ? { id: id!, ort: bild.ort, groesse: sim.einheit(id!)?.groesse ?? 1 } : null);
  }

  /** Hebt den Gegner unter der Maus hervor und liefert den Punkt am Boden. */
  private unterMausPruefen(aktiv: boolean): Punkt | null {
    const neu = aktiv && this.eingabe.zeiger ? this.gegnerSuchen() : null;
    if (neu !== this.unterMaus) {
      if (this.unterMaus !== null) this.zielbild(this.unterMaus)?.ansicht.hervorheben(false);
      if (neu !== null) this.zielbild(neu)!.ansicht.hervorheben(true);
      this.unterMaus = neu;
      this.eingabe.gegnerUnterMaus(neu !== null && !this.blick.zuschauen);
    }
    this.kartenziel = aktiv && neu === null && this.eingabe.zeiger ? this.kartenzielSuchen() : null;
    return this.kamera.bodenpunkt(this.eingabe.maus.x, this.eingabe.maus.y);
  }

  private ereignisseZeigen(sim: Simulation, ereignisse: Ereignis[]): void {
    // Wer eben aus dem Gebüsch heraus zugeschlagen hat, ist jetzt zu sehen, nicht erst im nächsten Bild
    blickfeld.setzen(sim.stand, this.blick.team, this.blick.zuschauen);
    for (const e of sim.stand.einheiten) this.darsteller.get(e.id)!.sichtbar = blickfeld.figur(e);
    const { funken, geschosse, wellen } = this.effekte;
    const { stand } = sim;
    for (const x of ereignisse) {
      // Hinter Schaden und Flächen kann auch der Ring oder ein Gaststar stecken, dann gibt es keine Figur dazu
      const e = 'einheit' in x ? sim.einheit(x.einheit) ?? null : null;
      const d = e && this.darsteller.get(e.id)!;
      const ziel = 'ziel' in x && typeof x.ziel === 'number' ? this.darsteller.get(x.ziel)! : null;
      switch (x.art) {
        case 'losgelaufen':
          if (d!.sichtbar && stand.kampf.phase === 'laeuft') this.staub.aufwirbeln(e!, { x: e!.blickX, z: e!.blickZ }, 4, 1);
          break;
        case 'kampfBeginnt':
          this.ton.spielen('gong');
          for (const u of stand.einheiten) this.ausrufe.sagen(this.darsteller.get(u.id)!, u.champion, 'start');
          break;
        case 'angriffBeginnt':
          d!.angreifen(e!, x.dauer, this.simulation!.stand);
          if (e!.werte.reichweite < 3 && d!.sichtbar) this.ton.spielen('schwung', { ort: e!, verzug: x.dauer * 0.5, laut: 0.7 });
          break;
        case 'faehigkeitBeginnt': {
          const f = faehigkeit(e!, x.taste, x.verwandelt);
          if (f.bewegung) d!.ansicht.ausholen(f.bewegung, x.dauer);
          this.turnenBeginnt(d!, e!, f.bewegung);
          if (x.einheit === this.ich) this.oberflaeche.kampf.ausgeloest(x.taste);
          if (x.taste === 'r') this.ausrufe.sagen(d!, e!.champion, 'r');
          if (x.taste === 'r' && d!.sichtbar && x.dauer > 0.2) {
            // Aufladen: Funken sammeln sich um die Füße
            wellen.zeigen(e!, 1.5, d!.ansicht.farbe.getHex(), x.dauer + 0.15);
            funken.streuen(e!.x, 0.1, e!.z, 18, { farbe: d!.ansicht.farbe.getHex(), tempo: 0.5, hoch: 5, schwere: 3, groesse: 0.34, dauer: x.dauer + 0.35, streuung: 0.8 });
          }
          break;
        }
        case 'faehigkeitWirkt':
          if (faehigkeit(e!, x.taste, x.verwandelt).bausteine.some((b) => b.art === 'selbst' && b.wirkungen.some((w) => w.art === 'zustand' && w.zustand === 'getarnt'))) this.verschwinden(d!, e!);
          // Reine Verstärkungen haben weder Geschoss noch Fläche und brauchen ein eigenes Zeichen
          else if (!EIGENES_ZEICHEN.has(faehigkeit(e!, x.taste, x.verwandelt).bewegung ?? '') && faehigkeit(e!, x.taste, x.verwandelt).bausteine.every((b) => b.art === 'selbst' || b.art === 'partner')) {
            wellen.zeigen(e!, 1.8, 0xffe0a0, 0.45);
            funken.streuen(e!.x, 0.2, e!.z, 16, { farbe: 0xffd890, tempo: 0.8, hoch: 4, schwere: 3, groesse: 0.3, dauer: 0.6, streuung: 0.7 });
            if (d!.sichtbar) this.ton.spielen('staerkung', { ort: e! });
          }
          this.ausloesenZeigen(d!, e!, x.taste, x.verwandelt, x.ziel);
          break;
        case 'abgebrochen':
          d!.ansicht.abbrechen();
          break;
        case 'abgelehnt':
          if (x.einheit === this.ich) {
            this.oberflaeche.kampf.abgelehnt(x.taste, x.grund);
            this.ton.spielen('abgelehnt');
          }
          break;
        case 'angriffTrifft': {
          const z = sim.einheit(x.ziel)!;
          if (e!.werte.reichweite < 3) {
            wellen.zeigen(e!, 1.7, 0xffe6c0, 0.2, { hoehe: 1, hiebGrad: 120, richtung: { x: e!.blickX, z: e!.blickZ } });
            funken.streuen(z.x - e!.blickX * 0.3, 1.15, z.z - e!.blickZ * 0.3, 7, { farbe: 0xfff0c8, tempo: 4.5, groesse: 0.24, dauer: 0.22 });
            const p = championNach(e!.champion).kampf.passive;
            const kopfnuss = x.verstaerkt && p.art === 'jederNte' && p.bewegung === 'kopfnuss';
            this.ton.spielen(kopfnuss ? 'kopfnuss' : x.verstaerkt ? 'wucht' : 'treffer', { ort: z, laut: x.verstaerkt ? 0.8 : 0.75 });
            if (kopfnuss) {
              wellen.zeigen(z, 1.5, 0xfff0c0, 0.35, { hoehe: 1.7 });
              funken.streuen(z.x - e!.blickX * 0.3, 1.8, z.z - e!.blickZ * 0.3, 14, { farbe: 0xffe25a, tempo: 5.5, hoch: 1.5, groesse: 0.4, dauer: 0.45 });
              if (x.einheit === this.ich || x.ziel === this.ich) this.kamera.wackeln(0.16);
              this.ausrufe.sagen(d!, e!.champion, 'kopfnuss');
            }
            const { spritzer } = championNach(e!.champion);
            if (spritzer && !hat(e!, 'verwandelt')) {
              const [bei, h, zu] = [{ x: z.x - e!.blickX * 0.3, z: z.z - e!.blickZ * 0.3 }, 1.2, { hoch: 2, groesse: 0.24, dauer: 0.55, schwere: 9 }];
              if (spritzer === 'daunen') {
                this.effekte.papier.platzen(bei, 1.1, DAUNEN, x.verstaerkt ? 9 : 5, 0.7);
                this.ton.spielen('kissenschlag', { ort: z, laut: 0.9 });
              } else if (spritzer === 'knoepfe') {
                // Klick, klick: bunte Funken von der Maus
                for (const farbe of [0xff8a3a, 0x35c4b2, 0xf2cc3a, 0xa66ae8]) funken.streuen(bei.x, h, bei.z, x.verstaerkt ? 4 : 2, { ...zu, farbe, leuchten: 0.5, tempo: 4.2, hoch: 2.6 });
                this.ton.spielen('mausschlag', { ort: z, laut: 0.8 });
              } else if (spritzer === 'schokolade') funken.streuen(bei.x, h, bei.z, 8, { ...zu, farbe: 0x7a4526, leuchten: 0, tempo: 3.6 });
              else {
                funken.streuen(bei.x, h, bei.z, 10, { ...zu, farbe: 0xffb52a, leuchten: 0.3, tempo: 4 });
                funken.streuen(bei.x, h, bei.z, 6, { ...zu, farbe: 0xffffff, leuchten: 0.1, tempo: 2.6, groesse: 0.3 });
                this.ton.spielen('glasschlag', { ort: z, laut: 0.8 });
              }
            }
          }
          if (x.verstaerkt) {
            funken.streuen(z.x, 1.1, z.z, 18, { farbe: 0xffc040, tempo: 6, groesse: 0.36, dauer: 0.4 });
            wellen.zeigen(z, 1.1, 0xffb040, 0.3, { hoehe: 1 });
          }
          break;
        }
        case 'punkt': {
          const p = championNach(e!.champion).kampf.passive;
          if (p.art !== 'ballwechsel' || !ziel!.sichtbar) break;
          const spiel = x.stand === p.punkte.length;
          // Der laufende Stand steht am Lebensbalken, groß wird es erst beim Ass
          if (spiel) this.ueberkopf.wort(ziel!.ort.x, 2.3, ziel!.ort.z, p.punkte[x.stand - 1], 'wort punkt');
          if (spiel) this.ausrufe.sagen(d!, e!.champion, 'ass');
          if (spiel || x.einheit === this.ich) this.ton.spielen(spiel ? 'spielgewonnen' : 'punkt', { ort: ziel!.ort, hoehe: spiel ? 1 : 0.8 + x.stand * 0.13 });
          break;
        }
        case 'kombo': {
          if (x.stand < 2 || !ziel!.sichtbar) break;
          const voll = x.stand >= 5;
          // Die Zahl springt neben dem Getroffenen hoch, damit sie nicht auf den Schadenszahlen liegt
          this.ueberkopf.wort(ziel!.ort.x + (x.stand % 2 ? 1 : -1), 2.4, ziel!.ort.z, voll ? 'KOMBO ×5' : `×${x.stand}`, `wort kombo k${x.stand}`);
          if (voll) wellen.zeigen(ziel!.ort, 1.3, 0xff5ad0, 0.35, { hoehe: 1 });
          this.ton.spielen(voll ? 'kombovoll' : 'kombozahl', { ort: ziel!.ort, hoehe: voll ? 1 : 0.84 + x.stand * 0.14, laut: x.einheit === this.ich ? 1 : 0.5 });
          if (voll) this.ausrufe.sagen(d!, e!.champion, 'kombo');
          break;
        }
        case 'gruppeLos':
          if (d!.sichtbar) this.ausrufe.sagen(d!, e!.champion, 'w');
          this.ton.spielen('getrappel', { ort: d!.ort, laut: 0.9 });
          break;
        case 'rauchGerochen': {
          if (!d!.sichtbar) break;
          // Eine Rauchfahne zieht zu ihm hin, und R lädt schneller
          const von = this.darsteller.get(x.von)!;
          if (von.sichtbar) for (let i = 0; i < 9; i++) {
            const t = i / 9;
            funken.streuen(von.ort.x + (d!.ort.x - von.ort.x) * t, 1.7 + Math.sin(t * 5) * 0.2, von.ort.z + (d!.ort.z - von.ort.z) * t, 2, { farbe: 0xa8a2aa, leuchten: 0.02, tempo: 0.2, hoch: 0.4, schwere: -0.2, groesse: 0.6, dauer: 0.7 + t * 0.4, streuung: 0.12, wind: { x: (d!.ort.x - von.ort.x) * 0.25, z: (d!.ort.z - von.ort.z) * 0.25 } });
          }
          this.ueberkopf.wort(d!.ort.x, 3, d!.ort.z, 'Rauch! R lädt schneller', 'wort duft');
          this.ton.spielen('schnueffeln', { ort: e! });
          this.ausrufe.sagen(d!, e!.champion, 'rauch');
          break;
        }
        case 'gezinkt':
          if (!d!.sichtbar) break;
          this.effekte.asse.werfen(e!, { x: e!.x + 0.01, z: e!.z - 0.4 }, 1);
          wellen.zeigen(e!, 1.6, 0xffd050, 0.45);
          funken.streuen(e!.x, 0.8, e!.z, 24, { farbe: 0xffd04a, tempo: 2.4, hoch: 3.4, schwere: 4, groesse: 0.34, dauer: 0.65, streuung: 0.4 });
          this.ton.spielen('gezinkt', { ort: e!, hoehe: 1 });
          this.ausrufe.sagen(d!, e!.champion, 'gezinkt');
          break;
        case 'assBereit':
          // Dass er das Ass schon im Ärmel hat, hört nur er selbst
          if (x.einheit === this.ich) this.ton.spielen('assbereit', { hoehe: 1, verzug: 0.25 });
          break;
        case 'abgefeuert':
          if (GESCHOSSTON[x.bild] && d!.sichtbar) this.ton.spielen(GESCHOSSTON[x.bild][0], { ort: x, laut: x.taste ? 1 : 0.6 });
          break;
        case 'abgesprungen':
          wellen.zeigen(x, 0.9 + x.mal * 0.25, 0xffe05a, 0.3, { hoehe: 1 });
          funken.streuen(x.x, 1.05, x.z, 8 + x.mal * 5, { farbe: 0xffe05a, leuchten: 0.6, tempo: 2.6, hoch: 1.2, schwere: 5, groesse: 0.24 + x.mal * 0.05, dauer: 0.35, wind: { x: x.normaleX * 4, z: x.normaleZ * 4 } });
          this.staub.aufwirbeln(x, { x: -x.normaleX, z: -x.normaleZ }, 3, 0.9);
          // Mit jedem Abpraller klingt es heller
          this.ton.spielen('squashwand', { ort: x, hoehe: 0.86 + x.mal * 0.16 });
          break;
        case 'alleErwischt':
          this.effekte.papier.platzen(ziel!.ort, 1.3, [0xfffaf0, 0x3a9444, 0xe8a820, 0xc83a24], 14, 0.8);
          if (ziel!.sichtbar) this.ueberkopf.wort(ziel!.ort.x, 2.9, ziel!.ort.z, 'Alle drei!', 'wort summe');
          this.ton.spielen('alledrei', { ort: ziel!.ort, hoehe: 1 });
          break;
        case 'gestempelt':
          if (!d!.sichtbar) break;
          if (ziel!.sichtbar) this.effekte.marken.werfen(ziel!.ort, x.einheit, 1);
          this.ueberkopf.wort(d!.ort.x - 1.5, 1.7, d!.ort.z, `${x.stand}. Stempel`, 'wort stempel');
          wellen.zeigen(e!, 1.3, 0x7aa8ff, 0.4);
          this.ton.spielen('stempeln', { ort: e!, laut: x.einheit === this.ich ? 1 : 0.5, verzug: 0.4, hoehe: 0.94 + x.stand * 0.06 });
          this.ausrufe.sagen(d!, e!.champion, 'stempel');
          break;
        case 'geplatzt':
          this.effekte.aufsteller.zeigen('kofferoffen', x, { x: 0.3, z: 1 }, 1.35);
          break;
        case 'imGebuesch':
          // Wer dem Gegner verborgen ist, darf sich dadurch nicht verraten
          if (ziel!.sichtbar) this.ueberkopf.hinweis(ziel!, 'Auf dem Baum!');
          break;
        case 'erstattet':
          if (!d!.sichtbar) break;
          this.erstattungZeigen(d!, e!, x.menge);
          break;
        case 'gehilfeKommt':
          if (d!.sichtbar) this.ton.spielen('antreten', { ort: e!, laut: x.einheit === this.ich ? 0.9 : 0.5 });
          break;
        case 'gehilfeLos':
          if (d!.sichtbar) this.ausrufe.sagen(d!, e!.champion, 'fussvolk');
          this.ton.spielen('getrappel', { ort: d!.ort, laut: 0.7 });
          break;
        case 'gehilfeGeht':
          break;
        case 'herangezogen':
          this.staub.aufwirbeln(e!, { x: -e!.blickX, z: -e!.blickZ }, 7, 1.5);
          this.ton.spielen('leiterzug', { ort: e! });
          break;
        case 'zaunSteht':
          this.ton.spielen('bauzaun', { ort: x });
          break;
        case 'zaunWeg':
          this.ton.spielen('zaunweg', { ort: x, laut: 0.7 });
          break;
        case 'huepfer':
          this.effekte.matchball.starten(x, x.ab, x.orte);
          break;
        case 'daneben':
          this.ueberkopf.hinweis(ziel!, 'Daneben');
          if (d!.sichtbar) this.ton.spielen('schwung', { ort: e!, laut: 0.6 });
          break;
        case 'trumpfDaneben':
          this.ton.spielen('daneben', { ort: x });
          this.effekte.papier.platzen(x, 0.8, [0xfffaf0, 0xe0282e], 10, 0.5);
          this.ausrufe.sagen(d!, e!.champion, 'daneben');
          break;
        case 'rastetAus':
          if (!d!.sichtbar) break;
          wellen.zeigen(e!, 2.8, 0xff3a24, 0.45);
          funken.streuen(e!.x, 1, e!.z, 34, { farbe: 0xff5030, tempo: 7, hoch: 2, groesse: 0.45, dauer: 0.6 });
          for (const s of [-1, 1]) funken.streuen(e!.x + e!.blickZ * s * 0.6, 1.6, e!.z - e!.blickX * s * 0.6, 5, { farbe: 0xe8e0dc, leuchten: 0.1, tempo: 0.9, hoch: 3, schwere: -0.3, groesse: 0.42, dauer: 0.6 });
          this.kamera.wackeln(x.einheit === this.ich ? 0.35 : 0.15);
          this.ton.spielen('wut', { ort: e! });
          this.ausrufe.sagen(d!, e!.champion, 'rastet');
          break;
        case 'geschossTrifft':
          if (x.bild === 'herzbube') {
            this.kamera.wackeln(0.22);
            wellen.zeigen(x, 1.7, 0xff4048, 0.35, { hoehe: 1 });
            this.ausrufe.sagen(d!, e!.champion, 'trumpf');
          }
          if (x.bild === 'pokal') {
            // Der Schaum schwappt über, und es scheppert
            wellen.zeigen(x, 1.1, 0xffe08a, 0.28, { hoehe: 1.3 });
            funken.streuen(x.x, 1.3, x.z, 12, { farbe: 0xfff6dc, leuchten: 0.2, tempo: 3, hoch: 2.4, schwere: 9, groesse: 0.3, dauer: 0.5 });
            this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.12 : 0.04);
            if (ziel?.sichtbar) this.ueberkopf.wort(ziel.ort.x, 3.6, ziel.ort.z, 'Klonk!', 'wort summe');
          }
          if (x.bild === 'riegel') this.effekte.papier.platzen(x, 1, PAPIER, 12, 0.7);
          geschosse.einschlagen(x.bild, x.x, x.z);
          if (GESCHOSSTON[x.bild]) this.ton.spielen(GESCHOSSTON[x.bild][1], { ort: x, laut: x.bild === 'jonglierball' || x.bild === 'funke' ? 0.7 : 1 });
          if ((x.bild === 'kette' || x.bild === 'seil') && ziel) geschosse.ketteSpannen(x.einheit, x.ziel, 0.35, x.bild);
          if (x.bild === 'klebeband' && ziel) ziel.geklebt = true;
          if (x.bild === 'ramme') this.kamera.wackeln(0.25);
          break;
        case 'welle': {
          const staerke = this.effekte.welle(stand, x, x.uebrig);
          if (x.gast) {
            const { form, bild } = gastflaeche(x.gast).flaeche;
            if (bild === 'laubwind' && form.art === 'kegel') this.kartenbilder.stuermen(x, form.grad);
          }
          if (staerke) this.kamera.wackeln(staerke);
          if (!x.gast && flaechenDaten(stand, { ...x, von: x.einheit }).bild === 'abgang') this.wertung(stand, x);
          this.wellenton(sim, x);
          break;
        }
        case 'schaden':
          this.treffer.sammeln(x, sim.einheit(x.ziel)!);
          if (e) this.belegeSammeln(stand, e, ziel!);
          break;
        case 'heilung':
          if (this.einstellungen.schadenszahlen && x.ziel === this.ich) this.ueberkopf.heilung(ziel!, x.menge);
          break;
        case 'zustand':
          if (x.zustand === 'betaeubt' && hat(sim.einheit(x.ziel)!, 'unverwundbar')) this.ueberkopf.hinweis(ziel!, 'Besetzt!');
          // „Ausgerutscht!“ steht schon da
          else if (x.zustand === 'betaeubt' && this.betaeubungVon(sim, x.ziel) === 'tropfen') break;
          // Im Stuhlkreis verstummt man jede halbe Sekunde neu, das steht nur einmal da
          // An der Einsatzfahne beginnt der Schutz jede halbe Sekunde neu
          else if (x.zustand !== 'stumm' && (x.zustand !== 'abwehr' || this.schutzBeginnt(ziel!))) this.ueberkopf.zustand(ziel!, x.zustand);
          this.betaeubungSpueren(sim, x.ziel, x.zustand);
          if (x.zustand === 'verwandelt' && ziel!.sichtbar) {
            this.effekte.papier.platzen(ziel!.ort, 1.1, FETZEN, 46, 1.2);
            this.ton.spielen('verwandeln', { ort: ziel!.ort, hoehe: 1 });
          }
          if (x.zustand === 'verwurzelt') this.witzAnhoeren(sim, ziel!);
          if (x.zustand === 'betoert' && ziel!.sichtbar) {
            wellen.zeigen(ziel!.ort, 1.4, 0xff6aa0, 0.45, { hoehe: 1 });
            this.ton.spielen('betoert', { ort: ziel!.ort });
          }
          if (x.zustand === 'stumm') this.workshopErtragen(sim, ziel!);
          if (x.zustand === 'geblendet') funken.streuen(ziel!.ort.x, 1.7, ziel!.ort.z, 14, { farbe: 0xffffff, tempo: 2.5, schwere: 0, groesse: 0.4, dauer: 0.4 });
          break;
        case 'gesammelt': {
          const w = championNach(e!.champion).woerter?.gesammelt;
          if (w && ziel!.sichtbar) this.ueberkopf.wort(ziel!.ort.x, 3.5, ziel!.ort.z, w[Math.floor(Math.random() * w.length)], 'wort schein');
          const voll = faehigkeit(e!, 'q').bausteine.some((b) => b.art === 'geschoss' && b.treffer.some((t) => t.art === 'sammeln' && t.hoechstens === x.vorrat));
          this.ausrufe.sagen(d!, e!.champion, voll ? 'voll' : 'q');
          break;
        }
        case 'manaraub':
          this.effekte.muenzen.werfen(ziel!.ort, x.einheit, x.menge >= 1 ? 9 : 1);
          this.ton.spielen(x.menge >= 1 ? 'muenzen' : 'leer', { ort: ziel!.ort, verzug: 0.06 });
          if (x.menge >= 1 && d!.sichtbar) this.ueberkopf.wort(d!.ort.x + 1.3, 1.2, d!.ort.z, `+${Math.round(x.menge)} Mana`, 'mana');
          this.ausrufe.sagen(d!, e!.champion, x.menge >= 1 ? 'w' : 'leer');
          break;
        case 'sprungTrifft':
          if (faehigkeit(e!, x.taste, x.verwandelt).bewegung === 'klimmzug') {
            // Beide Füße landen auf der Brust
            wellen.zeigen(x, 1.6, 0xffe6c0, 0.3, { hoehe: 1 });
            funken.streuen(x.x, 1, x.z, 14, { farbe: 0xfff0c8, tempo: 5.5, hoch: 1.5, groesse: 0.3, dauer: 0.35 });
            this.staub.aufwirbeln(x, { x: -e!.blickX, z: -e!.blickZ }, 6, 1.4);
            this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.18 : 0.06);
            this.ton.spielen('wucht', { ort: x, laut: 0.8 });
          }
          if (faehigkeit(e!, x.taste, x.verwandelt).bewegung === 'losschicken') {
            // Er landet mitten in der Unterhaltung
            wellen.zeigen(x, 1.4, 0xffe0a0, 0.28, { hoehe: 0.8 });
            funken.streuen(x.x, 1, x.z, 12, { farbe: 0xffe0a0, tempo: 5, hoch: 1.6, groesse: 0.3, dauer: 0.35 });
            this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.14 : 0.04);
            this.ton.spielen('wucht', { ort: x, laut: 0.7 });
            break;
          }
          if (faehigkeit(e!, x.taste, x.verwandelt).bewegung === 'flickflack') {
            // Mitten hindurch, die Füße treffen von oben
            wellen.zeigen(x, 1.4, 0xffffff, 0.28, { hoehe: 0.8 });
            funken.streuen(x.x, 1, x.z, 8, { farbe: 0xece8de, leuchten: 0.04, tempo: 3, hoch: 1.5, schwere: 1.5, groesse: 0.65, dauer: 0.45 });
            funken.streuen(x.x, 1, x.z, 8, { farbe: 0xffe0a0, tempo: 5, hoch: 1.6, groesse: 0.3, dauer: 0.35 });
            this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.14 : 0.04);
            this.ton.spielen('wucht', { ort: x, laut: 0.7 });
            break;
          }
          if (faehigkeit(e!, x.taste, x.verwandelt).bewegung === 'drehleiter') {
            // Wer auf dem Weg zur Fahne steht, wird weggerempelt
            wellen.zeigen(x, 1.4, 0xffd890, 0.28, { hoehe: 0.9 });
            funken.streuen(x.x, 0.9, x.z, 12, { farbe: 0xffe0a0, tempo: 5, hoch: 1.6, groesse: 0.3, dauer: 0.35 });
            this.ton.spielen('wucht', { ort: x, laut: 0.7 });
            break;
          }
          if (!faehigkeit(e!, x.taste, x.verwandelt).bausteine.some((b) => b.art === 'sprung' && b.imKart)) break;
          wellen.zeigen(x, 1.5, 0xffe08a, 0.3, { hoehe: 0.8 });
          funken.streuen(x.x, 0.9, x.z, 16, { farbe: 0xffd45a, tempo: 6, hoch: 2, groesse: 0.32, dauer: 0.4 });
          this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.22 : 0.08);
          this.ton.spielen('rempler', { ort: x });
          break;
        case 'wetteVorbei':
          if (x.gewonnen) {
            this.effekte.muenzen.werfen(ziel!.ort, x.einheit, 12);
            funken.streuen(e!.x, 0.4, e!.z, 22, { farbe: 0xffd050, tempo: 2, hoch: 4, schwere: 4, groesse: 0.34, dauer: 0.7, streuung: 0.6 });
          } else if (d!.sichtbar) this.effekte.papier.platzen(e!, 0.7, [0xfffaf0, 0xd8262e], 8, 0.5);
          if (!d!.sichtbar) break;
          this.ueberkopf.hinweis(d!, x.gewonnen ? 'Wette gewonnen!' : 'Wette verloren');
          this.ton.spielen(x.gewonnen ? 'gewonnen' : 'verloren', { ort: e!, laut: x.gewonnen ? 1 : 0.7, hoehe: 1 });
          this.ausrufe.sagen(d!, e!.champion, x.gewonnen ? 'gewonnen' : 'verloren');
          break;
        case 'warmgelaufen':
          if (!d!.sichtbar || stand.kampf.phase !== 'laeuft') break;
          funken.streuen(e!.x, 0.2, e!.z, 14, { farbe: 0xff9a3a, tempo: 1.4, hoch: 2.6, schwere: 1, groesse: 0.34, dauer: 0.5, streuung: 0.45 });
          if (x.einheit === this.ich) this.ton.spielen('warm', { hoehe: 1 });
          break;
        case 'ueberrundet':
          wellen.zeigen(x, 1.3, 0xd8f23a, 0.3, { hoehe: 0.9 });
          funken.streuen(x.x, 1, x.z, 14, { farbe: 0xd8f23a, tempo: 6, hoch: 1, schwere: 3, groesse: 0.32, dauer: 0.35 });
          this.staub.aufwirbeln(x, { x: -e!.blickX, z: -e!.blickZ }, 5, 1.4);
          this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.14 : 0.04);
          this.ton.spielen('ueberrundet', { ort: x });
          if (ziel!.sichtbar) this.ueberkopf.hinweis(ziel!, 'Überrundet!');
          break;
        case 'herz':
          if (!d!.sichtbar || !this.darsteller.get(x.von)!.sichtbar) break;
          this.effekte.herzen.werfen(this.darsteller.get(x.von)!.ort, x.einheit, 1);
          // Mit jedem Herzen klingt es ein wenig höher
          if (x.einheit === this.ich || x.von === this.ich) this.ton.spielen('herzchen', { hoehe: 0.8 + x.herzen * 0.055, verzug: 0.4 });
          break;
        case 'storyVoll':
          for (const id of [x.einheit, x.partner]) {
            const u = this.darsteller.get(id)!;
            if (!u.sichtbar) continue;
            wellen.zeigen(u.ort, 1.9, 0xff8aa4, 0.55);
            funken.streuen(u.ort.x, 0.3, u.ort.z, 20, { farbe: 0xff6a8c, tempo: 1, hoch: 4.6, schwere: 3.4, groesse: 0.38, dauer: 0.9, streuung: 0.7 });
            this.ton.spielen('storyvoll', { ort: u.ort, hoehe: 1 });
          }
          if (d!.sichtbar) this.ueberkopf.wort(d!.ort.x, 3.4, d!.ort.z, '10 ♥', 'wort heim');
          this.ausrufe.sagen(d!, e!.champion, 'story');
          break;
        case 'witterung':
          this.witterungZeigen(sim, x);
          break;
        case 'ueberredet':
          if (!d!.sichtbar) break;
          this.effekte.daumen.werfen(this.darsteller.get(x.von)!.ort, x.einheit, 1);
          if (x.einheit === this.ich) this.ton.spielen('ueberredet', { hoehe: 1, verzug: 0.35 });
          this.ausrufe.sagen(d!, e!.champion, 'ueberredet');
          break;
        case 'bleibtRuhig':
          if (!d!.sichtbar) break;
          // Was ihn treffen sollte, perlt an ihm ab
          wellen.zeigen(e!, 1.5, 0x9fd8ff, 0.4, { hoehe: 1 });
          funken.streuen(e!.x, 1.2, e!.z, 14, { farbe: 0xc8ecff, tempo: 4.2, hoch: 1.4, schwere: 5, groesse: 0.3, dauer: 0.4, streuung: 0.3 });
          this.ueberkopf.hinweis(d!, 'Prallt ab!');
          this.ton.spielen('gleichgueltig', { ort: e! });
          this.ausrufe.sagen(d!, e!.champion, 'ruhig');
          break;
        case 'gewechselt': {
          if (!d!.sichtbar) break;
          // Vom Tresen in die Halle stiebt Magnesia, andersherum schäumt es
          const bier = x.seite === 2;
          wellen.zeigen(e!, 1.6, bier ? 0xffc040 : 0x9fc8ff, 0.42);
          funken.streuen(e!.x, 0.4, e!.z, 16, { farbe: bier ? 0xfff4d8 : 0xece8de, leuchten: bier ? 0.2 : 0.04, tempo: 1.6, hoch: 2.8, schwere: bier ? 4 : 1, groesse: bier ? 0.36 : 0.85, dauer: 0.65, streuung: 0.5 });
          if (x.einheit === this.ich) this.ton.spielen('seitenwechsel', { hoehe: 1 });
          this.ausrufe.sagen(d!, e!.champion, 'extrem');
          break;
        }
        case 'ladungTrifft': {
          if (!ziel!.sichtbar) break;
          // Eine Faust voll Schaum, die Spritzer fliegen hinter dem Gegner weiter
          const z = ziel!.ort;
          const wind = { x: e!.blickX * 5, z: e!.blickZ * 5 };
          wellen.zeigen(z, x.verstaerkt ? 2.1 : 1.7, 0xffd060, 0.36, { hoehe: 1 });
          funken.streuen(z.x, 1.2, z.z, 20, { farbe: 0xfffaf0, leuchten: 0.15, tempo: 2.6, hoch: 2.6, schwere: 8, groesse: 0.4, dauer: 0.6, streuung: 0.2, wind });
          funken.streuen(z.x, 1.2, z.z, 16, { farbe: 0xf5b52e, leuchten: 0.3, tempo: 3.4, hoch: 3, schwere: 10, groesse: 0.26, dauer: 0.6, streuung: 0.2, wind });
          this.kamera.wackeln(x.einheit === this.ich || x.ziel === this.ich ? 0.2 : 0.06);
          this.ton.spielen('prosit', { ort: z });
          this.ausrufe.sagen(d!, e!.champion, 'prosit');
          break;
        }
        case 'mitgemacht':
          if (!d!.sichtbar) break;
          wellen.zeigen(e!, 1.5, 0xffc86a, 0.4);
          funken.streuen(e!.x, 0.3, e!.z, 18, { farbe: 0xffc850, tempo: 1.2, hoch: 4.2, schwere: 3, groesse: 0.32, dauer: 0.7, streuung: 0.5 });
          break;
        case 'ausgerutscht':
          if (!ziel!.sichtbar) break;
          funken.streuen(x.x, 0.2, x.z, 22, { farbe: 0xb4ecff, leuchten: 0.35, tempo: 3, hoch: 4.6, schwere: 12, groesse: 0.26, dauer: 0.65, streuung: 0.4 });
          wellen.zeigen(x, 1.1, 0xbfeeff, 0.35);
          this.ueberkopf.hinweis(ziel!, 'Ausgerutscht!');
          this.ton.spielen('ausrutschen', { ort: x });
          if (x.ziel === this.ich) this.kamera.wackeln(0.2);
          break;
        case 'geopfert':
          if (!d!.sichtbar) break;
          this.ueberkopf.wort(d!.ort.x - 0.7, 1.5, d!.ort.z, `−${Math.round(x.menge)} Leben`, 'wort opfer');
          d!.ansicht.aufblitzen(0.5);
          break;
        case 'umgebucht':
          this.umbuchungZeigen(d!, x);
          break;
        case 'abgeschlossen':
          this.abschlussZeigen(d!, x);
          break;
        case 'zieleinlauf': {
          if (!d!.sichtbar) break;
          // Der Bogen steht quer zur Laufrichtung, aber nie so schräg, dass man ihn nicht lesen kann
          let w = Math.atan2(x.blickX, x.blickZ);
          if (Math.abs(w) > Math.PI / 2) w -= Math.sign(w) * Math.PI;
          w = Math.max(-0.4, Math.min(0.4, w));
          this.effekte.aufsteller.zeigen('zielbogen', { x: x.x, z: x.z - 0.35 }, { x: Math.sin(w), z: Math.cos(w) }, 1.7);
          this.ausrufe.sagen(d!, e!.champion, 'ziel');
          break;
        }
        case 'faellig':
          if (x.zeichen === JUGEND) {
            // Die drei sind da und reden alle gleichzeitig
            wellen.zeigen(ziel!.ort, 1.5, 0xffd070, 0.35, { hoehe: 0.8 });
            this.ton.spielen('gequatsche', { ort: ziel!.ort });
            break;
          }
          if (x.zeichen === FUSSVOLK) {
            // Der Mitarbeiter haut zu
            funken.streuen(ziel!.ort.x, 1.1, ziel!.ort.z, 9, { farbe: 0xffe0a0, tempo: 4, hoch: 1.4, groesse: 0.26, dauer: 0.3 });
            this.ton.spielen('werkzeug', { ort: ziel!.ort, laut: x.einheit === this.ich || x.ziel === this.ich ? 0.9 : 0.6 });
            break;
          }
          // Das Geld springt vom Gast zum Gastgeber
          this.effekte.muenzen.werfen(ziel!.ort, x.einheit, 6);
          funken.streuen(ziel!.ort.x, 1.3, ziel!.ort.z, 14, { farbe: 0xffd050, tempo: 4.5, hoch: 1.5, groesse: 0.3, dauer: 0.4 });
          if (ziel!.sichtbar) this.ton.spielen('kasse', { ort: ziel!.ort });
          this.ausrufe.sagen(d!, e!.champion, 'rechnung');
          break;
        case 'gepackt':
          wellen.zeigen(ziel!.ort, 1.4, 0xfff0c0, 0.3, { hoehe: 0.6 });
          this.staub.aufwirbeln(e!, { x: 0, z: 0 }, 5, 1);
          if (d!.sichtbar) this.ton.spielen('hauruck', { ort: e!, hoehe: 1 });
          if (ziel!.sichtbar) this.ueberkopf.hinweis(ziel!, 'Hochgestemmt');
          this.ausrufe.sagen(d!, e!.champion, 'e');
          break;
        case 'huetchenDrauf':
          for (const u of [d!, ziel!]) {
            if (!u.sichtbar) continue;
            this.staub.aufwirbeln(u.ort, { x: 0, z: 0 }, 8, 1.3);
            wellen.zeigen(u.ort, 1.5, 0xffa050, 0.32);
          }
          if (d!.sichtbar || ziel!.sichtbar) this.ton.spielen('huetchenplopp', { ort: ziel!.ort });
          if (x.ziel === this.ich) this.oberflaeche.kampf.melden('Du steckst unter einem Hütchen. Gleich steht Robin hinter dir', 1.6);
          break;
        case 'huetchenWeg': {
          this.huetchenLueften(d!, ziel!, e!);
          this.ausrufe.sagen(d!, e!.champion, 'gelueftet');
          if (x.einheit === this.ich || x.ziel === this.ich) this.kamera.wackeln(0.22);
          break;
        }
        case 'insLeere':
          if (!d!.sichtbar) break;
          this.ton.spielen('schwung', { ort: e!, laut: 0.8 });
          this.ausrufe.sagen(d!, e!.champion, 'leer');
          break;
        case 'geworfen':
          d!.ansicht.ausholen('werfen', 0.05);
          wellen.zeigen(e!, 1.6, 0xffe6c0, 0.25, { hoehe: 1, hiebGrad: 150, richtung: { x: e!.blickX, z: e!.blickZ } });
          this.ton.spielen('abflug', { ort: e!, hoehe: 1 });
          break;
        case 'attrappeSteht':
          // Der echte Kusi ist weg, aber hier leuchtet ein Bildschirm auf
          wellen.zeigen(x, 1.3, 0x9ad4ff, 0.4);
          funken.streuen(x.x, 0.8, x.z, 16, { farbe: 0xbfe6ff, tempo: 1.6, hoch: 2.2, schwere: 2, groesse: 0.3, dauer: 0.6, streuung: 0.5 });
          break;
        case 'attrappeTrifft':
          this.attrappen.bild(x.attrappe)?.ansicht.aufblitzen(0.8);
          funken.streuen(x.x, 1, x.z, 9, { farbe: 0x9ad4ff, tempo: 4, groesse: 0.26, dauer: 0.3 });
          this.ton.spielen('treffer', { ort: x, laut: 0.6 });
          break;
        case 'attrappeWeg':
          wellen.zeigen(x, 1.4, 0x9ad4ff, 0.35, { hoehe: 0.8 });
          this.effekte.papier.platzen(x, 1, [0xbfe6ff, 0x5a9ae0, 0xffffff], 18, 0.7);
          this.ton.spielen('abgemeldet', { ort: x });
          this.ueberkopf.wort(x.x, 2.2, x.z, x.durch === KEINER ? 'Meeting beendet' : 'War nur zugeschaltet!', 'wort heim');
          if (x.durch !== KEINER) this.ausrufe.sagen(d!, e!.champion, 'enttarnt');
          break;
        case 'gereinigt':
          if (!ziel!.sichtbar) break;
          funken.streuen(ziel!.ort.x, 0.4, ziel!.ort.z, 16, { farbe: 0xffffff, tempo: 0.8, hoch: 3, schwere: 2, groesse: 0.34, dauer: 0.7, streuung: 0.6 });
          this.ueberkopf.hinweis(ziel!, 'Blitzblank!');
          this.ton.spielen('sauber', { ort: ziel!.ort });
          break;
        case 'daheim':
          if (!d!.sichtbar) break;
          this.ueberkopf.hinweis(d!, 'Daheim!');
          funken.streuen(e!.x, 0.6, e!.z, 12, { farbe: 0xffa0c0, tempo: 1.5, hoch: 2, schwere: 2, groesse: 0.3, dauer: 0.6, streuung: 0.4 });
          break;
        case 'pauseBeginnt':
          if (stand.kampf.phase !== 'laeuft' || !d!.sichtbar) break;
          this.ton.spielen('pause', { ort: e!, laut: 0.8 });
          this.ausrufe.sagen(d!, e!.champion, 'pause');
          break;
        case 'gefallen':
          this.staub.aufwirbeln(e!, { x: 0, z: 0 }, 8, 1.6);
          this.kamera.wackeln(x.einheit === this.ich ? 0.4 : 0.12);
          this.treffer.gefallen(d!, this.darsteller.get(x.durch) ?? null, this.blick.zuschauen ? null : this.ich);
          if (x.einheit === this.ich) this.eingabe.loslassen();
          this.ton.spielen('gefallen', { ort: e! });
          this.ausrufe.sagen(d!, e!.champion, 'gefallen');
          for (const u of stand.einheiten) if (u.id === x.durch) this.ausrufe.sagen(this.darsteller.get(u.id)!, u.champion, 'kill');
          break;
        case 'belebt':
          wellen.zeigen(e!, 2.2, 0x9affb0, 0.7);
          funken.streuen(e!.x, 0.1, e!.z, 34, { farbe: 0x8affa8, tempo: 1, hoch: 6, schwere: 5, groesse: 0.4, dauer: 0.9, streuung: 1 });
          this.ton.spielen('belebt', { ort: e! });
          this.ausrufe.sagen(d!, e!.champion, 'belebt');
          break;
        case 'zurueck':
          wellen.zeigen(e!, 1.6, 0xfff0c0, 0.5);
          this.ton.spielen('belebt', { ort: e!, laut: 0.5 });
          break;
        case 'ping': {
          // Zeichen sieht nur das eigene Team
          if (this.blick.zuschauen || e!.team !== this.blick.team) break;
          const gemeint = x.gegner === KEINER ? null : sim.einheit(x.gegner)!;
          this.pings.zeigen(x.was, () => (gemeint && lebt(gemeint) && this.darsteller.get(gemeint.id)?.sichtbar ? this.darsteller.get(gemeint.id)!.ort : x));
          wellen.zeigen(x, 1.6, x.was === 'angriff' ? 0xff8a4a : 0x6ac8ff, 0.6);
          this.ton.spielen(x.was === 'angriff' ? 'pingangriff' : 'pingrueckzug', { hoehe: 1 });
          const partner = stand.einheiten.find((u) => u.team === e!.team && u.id !== e!.id);
          if (partner && partner.steuerung === 'computer' && lebt(partner)) this.reaktionen.push({ d: this.darsteller.get(partner.id)!, text: x.was === 'angriff' ? 'Bin dabei!' : 'Komme zurück!', rest: 0.45 });
          break;
        }
        case 'versetzt':
          this.versetztZeigen(d!, x, blickfeld.figur(e!));
          break;
        case 'ausgeloest':
          if (!d!.sichtbar) break;
          wellen.zeigen(x, x.radius, x.farbe, 0.35);
          funken.streuen(x.x, 0.6, x.z, 10, { farbe: x.farbe, tempo: 2.5, hoch: 2, groesse: 0.28, dauer: 0.4, streuung: Math.min(0.9, x.radius * 0.5) });
          this.ton.spielen('ausgeloest', { ort: x, laut: x.einheit === this.ich ? 0.8 : 0.45 });
          break;
        case 'trotzt':
          wellen.zeigen(e!, 2.4, 0xffd23a, 0.6);
          funken.streuen(e!.x, 0.3, e!.z, 30, { farbe: 0xffd860, tempo: 3, hoch: 5, schwere: 7, groesse: 0.36, dauer: 0.7, streuung: 0.6 });
          this.ueberkopf.hinweis(d!, 'Trotz!');
          this.ton.spielen('trotz', { ort: e! });
          break;
        case 'ringNaht':
          this.oberflaeche.hinweisZeigen('Sperrstunde! Gleich wird der Hof kleiner. Violett tut weh.', 5);
          this.ton.spielen('sperrstunde', { hoehe: 1 });
          break;
        case 'ringBeginnt':
          this.ton.spielen('erde', { hoehe: 0.7, laut: 0.8 });
          break;
        case 'gewachsen': {
          const p = stand.pflanzen.find((q) => q.id === x.pflanze);
          if (p) funken.streuen(p.x, 0.1, p.z, 12, { farbe: pflanzeNach(p.art).farbe, tempo: 1.4, hoch: 2.5, groesse: 0.28, dauer: 0.6, streuung: 0.5 });
          break;
        }
        case 'geerntet': {
          this.kartenbilder.getroffen(x);
          if (x.was === 'knallerbsen') {
            this.kamera.wackeln(0.28);
            this.ton.spielen('knallerbsen', { ort: x });
            break;
          }
          this.ton.spielen('biss', { ort: x });
          if (!d!.sichtbar) break;
          wellen.zeigen(e!, 1.2, 0x8affa0, 0.4);
          funken.streuen(e!.x, 0.3, e!.z, 14, { farbe: 0x9affa8, tempo: 1, hoch: 3.6, schwere: 3, groesse: 0.28, dauer: 0.7, streuung: 0.6 });
          this.ueberkopf.wort(x.x, 3, x.z, x.rest ? 'Mahlzeit!' : 'Alles aufgegessen', 'zustand');
          break;
        }
        case 'portalHinein':
          wellen.zeigen(x, 1.9, PORTALFARBE, 0.5);
          funken.streuen(x.x, 0.3, x.z, 30, { farbe: PORTALFARBE, tempo: 1.4, hoch: 6, schwere: 3, groesse: 0.4, dauer: 0.7, streuung: 1 });
          this.ton.spielen('portal', { ort: x, hoehe: 1 });
          break;
        case 'portalHeraus':
          wellen.zeigen(x, 2.2, PORTALFARBE, 0.5);
          funken.streuen(x.x, 0.6, x.z, 34, { farbe: 0xc8fff4, tempo: 5, hoch: 3, schwere: 7, groesse: 0.36, dauer: 0.6, streuung: 0.5 });
          this.ton.spielen('portalraus', { ort: x, hoehe: 1 });
          break;
        case 'portalWartet':
          if (x.einheit === this.ich) this.oberflaeche.kampf.melden(`Das Portal lässt dich in ${Math.ceil(x.rest)} Sekunden wieder durch`, 1.6);
          break;
        case 'abgeprallt':
          wellen.zeigen(ziel!.ort, 1.5, 0x9fd8ff, 0.35, { hoehe: 1 });
          this.ueberkopf.hinweis(ziel!, 'Abgeprallt');
          this.ton.spielen('trotz', { ort: ziel!.ort, laut: 0.6 });
          break;
        case 'gastTritt': {
          const g = gastNach(x.gast);
          this.kartenbilder.gastTritt(stand);
          this.oberflaeche.kampf.gastZeigen(g, g.sprueche[Math.floor(stand.takt / 60) % g.sprueche.length], 3.2);
          const klang = GASTTON[g.id];
          if (klang) this.ton.spielen(klang, { hoehe: 1, laut: 0.8 });
          // Beim Fotografen leuchtet jeder einmal auf, damit man sieht, wo alle stehen
          if (g.auftritt?.ort === 'alle' && g.auftritt.zustaende.some((z) => z.zustand === 'gewittert')) {
            this.oberflaeche.kampf.blitzen();
            for (const d of this.darsteller.values()) if (d.sichtbar) wellen.zeigen(d.ort, 1.6, 0xfff4d8, 0.6, { hoehe: 0.1 });
          }
          break;
        }
        case 'kampfVorbei':
          if (!this.blick.zuschauen) this.ton.spielen(x.sieger === this.blick.team ? 'sieg' : 'niederlage', { verzug: 0.35, hoehe: 1 });
          for (const u of stand.einheiten) if (u.team === x.sieger && lebt(u)) this.ausrufe.sagen(this.darsteller.get(u.id)!, u.champion, 'sieg');
          this.eingabe.loslassen();
          break;
      }
    }
    this.treffer.zeigen(this.darsteller, this.blick.zuschauen ? null : this.ich, this.einstellungen.schadenszahlen);
  }

  /** Unterwegs zwischen zwei Portalen: ein Lichtball, der im Bogen hinüberfliegt. */
  private portalflugZeigen(d: Darsteller, e: Einheit, takt: number): void {
    const v = e.verschiebung!;
    const t = THREE.MathUtils.clamp((takt - v.beginn) / Math.max(1, v.ende - v.beginn), 0, 1);
    const hoch = 0.8 + Math.sin(t * Math.PI) * 3.2;
    this.effekte.funken.streuen(d.ort.x, hoch, d.ort.z, 2, { farbe: PORTALFARBE, tempo: 0.5, schwere: 0, groesse: 0.75, dauer: 0.45, streuung: 0.12 });
    this.effekte.funken.streuen(d.ort.x, hoch, d.ort.z, 1, { farbe: d.ansicht.farbe.getHex(), tempo: 0.3, schwere: 0, groesse: 0.95, dauer: 0.22 });
  }

  /** Die Hütchen fliegen hoch, das Bier unter dem dritten schwappt zu Robin hinüber. */
  private huetchenLueften(d: Darsteller, ziel: Darsteller, e: Einheit): void {
    if (!d.sichtbar && !ziel.sichtbar) return;
    const { funken, wellen } = this.effekte;
    this.ton.spielen('huetchenauf', { ort: ziel.ort });
    wellen.zeigen(e, 1.7, 0xffb060, 0.35, { hoehe: 1, hiebGrad: 150, richtung: { x: e.blickX, z: e.blickZ } });
    funken.streuen(ziel.ort.x, 1.1, ziel.ort.z, 26, { farbe: 0xffa040, leuchten: 0.4, tempo: 5.5, hoch: 2.6, schwere: 7, groesse: 0.36, dauer: 0.5 });
    const bier = this.huetchen.bierplatz(e.id);
    if (bier) funken.streuen(bier.x, 1.1, bier.z, 14, { farbe: 0xffc040, leuchten: 0.2, tempo: 1.6, hoch: 3, schwere: 8, groesse: 0.26, dauer: 0.6, streuung: 0.2 });
  }

  /** Husch: ein goldener Blitz am alten Ort, eine gezackte Spur und ein zweiter Blitz am neuen. */
  private versetztZeigen(d: Darsteller, x: Extract<Ereignis, { art: 'versetzt' }>, zuSehen: boolean): void {
    const { funken, wellen, huschlicht } = this.effekte;
    const einschlag = (ort: { x: number; z: number }) => {
      huschlicht.einschlagen(ort);
      wellen.zeigen(ort, 1.7, 0xffa000, 0.4);
      funken.streuen(ort.x, 0.7, ort.z, 20, { farbe: 0xffb424, leuchten: 0.25, tempo: 4.2, hoch: 3, schwere: 7, groesse: 0.32, dauer: 0.6, streuung: 0.4 });
    };
    const vorher = { x: x.vonX, z: x.vonZ };
    if (d.sichtbar) {
      einschlag(vorher);
      this.ton.spielen('husch', { ort: vorher });
    }
    // Wer ins Gebüsch huscht, verrät sich nicht durch die Spur
    if (d.sichtbar && zuSehen) {
      huschlicht.verbinden(vorher, x);
      for (let i = 1; i < 8; i++) funken.streuen(vorher.x + ((x.x - vorher.x) * i) / 8, 0.9, vorher.z + ((x.z - vorher.z) * i) / 8, 1, { farbe: 0xffb424, leuchten: 0.25, tempo: 0.7, hoch: 0.6, schwere: 1, groesse: 0.3, dauer: 0.5 });
    }
    if (zuSehen) einschlag(x);
    d.vorher = { x: x.x, z: x.z };
  }

  /** Rauchwolke an der Stelle, an der sich jemand tarnt. Danach verrät nichts mehr, wohin er geht. */
  private verschwinden(d: Darsteller, e: Einheit): void {
    const stand = this.simulation!.stand;
    if (championNach(e.champion).kampf.faehigkeiten.r.bewegung === 'gruppenbild') {
      // Janko und sein Partner: Rahmen, Blitz, und weg sind sie
      if (d.sichtbar) this.ton.spielen('gruppenbild', { ort: e, hoehe: 1 });
      for (const u of stand.einheiten) if (u.team === e.team && hat(u, 'getarnt') && this.darsteller.get(u.id)!.sichtbar) this.ablichten(u);
      return;
    }
    if (!d.sichtbar) return;
    this.ausrufe.sagen(d, e.champion, 'e');
    if (stand.attrappen.some((a) => a.von === e.id)) {
      // Statt Rauch bleibt der Doppelgänger am Laptop zurück
      this.ton.spielen('laptop', { ort: e });
      return;
    }
    this.effekte.funken.streuen(e.x, 0.8, e.z, 14, { farbe: 0xc9c2c4, leuchten: 0.05, tempo: 1.7, hoch: 1.2, schwere: -0.2, groesse: 1.25, dauer: 1.3, streuung: 0.6 });
    this.effekte.funken.streuen(e.x, 0.8, e.z, 12, { farbe: 0xa39da4, leuchten: 0, tempo: 1.9, hoch: 0.9, schwere: -0.2, groesse: 0.9, dauer: 1.1, streuung: 0.7 });
    this.effekte.funken.streuen(e.x, 1.5, e.z, 6, { farbe: 0xff9a40, tempo: 1.2, hoch: 1, groesse: 0.25, dauer: 0.4 });
    this.ton.spielen('feuerzeug', { ort: e });
  }

  /** Wer auf Jankos Gruppenbild ist, steht kurz im Rahmen und ist nach dem Blitz verschwunden. */
  private ablichten(u: Einheit): void {
    const { funken, wellen, papier, aufsteller } = this.effekte;
    aufsteller.zeigen('bilderrahmen', { x: u.x, z: u.z + 1.15 }, { x: 0, z: 1 }, 0.8);
    wellen.zeigen(u, 2.4, 0xfff4d8, 0.5);
    funken.streuen(u.x, 1.4, u.z + 0.4, 1, { farbe: 0xfff6e0, tempo: 0.1, schwere: 0, groesse: 2.3, dauer: 0.24 });
    funken.streuen(u.x, 1, u.z, 16, { farbe: 0xffd0dc, tempo: 1.8, hoch: 2.4, schwere: 2, groesse: 0.34, dauer: 0.8, streuung: 0.6 });
    papier.platzen(u, 1.2, [0xfffdf6, 0xff8aa4, 0x9fd8ff], 16, 0.9);
  }

  /** Die Duftspur auf dem Boden: vom Gegner bis zu Jankos Nase. */
  private witterungZeigen(sim: Simulation, x: Extract<Ereignis, { art: 'witterung' }>): void {
    const e = sim.einheit(x.einheit)!;
    const d = this.darsteller.get(e.id)!;
    const { funken, wellen } = this.effekte;
    for (const id of x.versteckt) {
      const u = sim.einheit(id)!;
      wellen.zeigen(u, 1.8, 0xc4e85a, 0.6);
      this.ueberkopf.wort(u.x, 2.3, u.z, 'Gerochen!', 'wort duft');
    }
    // Hockt er selbst im Gebüsch, führt für die Gegner keine Spur zu ihm
    if (!d.sichtbar) return;
    wellen.zeigen(e, 5, 0xc4e85a, 0.8);
    this.ton.spielen('schnueffeln', { ort: e });
    for (const id of x.ziele) {
      const u = sim.einheit(id)!;
      const weit = Math.hypot(e.x - u.x, e.z - u.z) || 1;
      const zug = { x: ((e.x - u.x) / weit) * 1.6, z: ((e.z - u.z) / weit) * 1.6 };
      for (let i = 0.8; i < weit - 0.6; i += 0.7) {
        const seite = Math.sin(i * 2.2) * 0.3;
        funken.streuen(u.x + (zug.x / 1.6) * i - (zug.z / 1.6) * seite, 0.7 + Math.sin(i * 1.3) * 0.2, u.z + (zug.z / 1.6) * i + (zug.x / 1.6) * seite, 1, { farbe: 0xb8e04a, leuchten: 0.35, tempo: 0.12, schwere: 0, groesse: 0.42, dauer: 1.1, wind: zug });
      }
    }
    this.ausrufe.sagen(d, e.champion, x.versteckt.length ? 'gefunden' : 'e');
  }

  /** Sitzt eine Betäubung oder Fessel, hört und spürt man das: am stärksten, wenn du sie setzt oder abbekommst. */
  private betaeubungSpueren(sim: Simulation, id: number, art: Zustandsart): void {
    const ziel = this.darsteller.get(id)!;
    const e = sim.einheit(id)!;
    if (!ziel.sichtbar || hat(e, 'unverwundbar') || !(art === 'betaeubt' || art === 'verwurzelt' || art === 'verwirrt' || art === 'heimwaerts' || art === 'betoert')) return;
    const vonMir = e.zustaende.some((z) => z.art === art && z.von === this.ich);
    const beteiligt = id === this.ich || vonMir;
    this.kamera.wackeln(id === this.ich ? 0.3 : vonMir ? 0.2 : 0.05);
    this.effekte.wellen.zeigen(ziel.ort, art === 'verwurzelt' ? 1.3 : 1.7, id === this.ich ? 0xff5a40 : 0xffe25a, 0.32, { hoehe: 1.1 });
    if (art === 'betaeubt' || art === 'verwurzelt') this.ton.spielen('betaeubt', { ort: ziel.ort, laut: beteiligt ? 1 : 0.45, hoehe: art === 'verwurzelt' ? 0.75 : 1 });
  }

  /** Welches Zeichen kreist über dem, der gerade betäubt ist? */
  private betaeubungVon(sim: Simulation, id: number): string | undefined {
    const von = sim.einheit(id)!.zustaende.find((z) => z.art === 'betaeubt')?.von;
    const e = von === undefined ? undefined : sim.einheit(von);
    return e && championNach(e.champion).betaeubungszeichen;
  }

  /** Läuft im Team von `e` ein Jahresabschluss, fliegt für den Schaden ein Beleg zu Bastü. */
  private belegeSammeln(stand: Spielstand, e: Einheit, ziel: Darsteller): void {
    for (const u of stand.einheiten) {
      const d = this.darsteller.get(u.id)!;
      if (!u.abschluss || u.team !== e.team || !d.sichtbar || !ziel.sichtbar || d.belegAb > stand.takt) continue;
      d.belegAb = stand.takt + 7;
      this.effekte.belege.werfen(ziel.ort, u.id, 1);
      this.ton.spielen('beleg', { ort: d.ort, verzug: 0.4 });
    }
  }

  /** Schaden, für den jemand anderes geradesteht: Der Beleg fliegt vom Getroffenen dorthin. */
  private umbuchungZeigen(d: Darsteller, x: Extract<Ereignis, { art: 'umgebucht' }>): void {
    const { takt } = this.simulation!.stand;
    if (!d.sichtbar || d.belegAb > takt) return;
    d.belegAb = takt + 9;
    if (x.an === x.einheit) this.effekte.papier.platzen(d.ort, 1.5, [0xfffdf4, 0xffd8d2], 3, 0.4);
    else this.effekte.belege.werfen(d.ort, x.an, 1);
    this.ton.spielen('beleg', { ort: d.ort });
  }

  /** Strich drunter: Summe groß über dem Kopf, der Partner bekommt seinen Anteil. Blatt und Papier malt die Fläche. */
  private abschlussZeigen(d: Darsteller, x: Extract<Ereignis, { art: 'abgeschlossen' }>): void {
    const { funken, wellen, belege } = this.effekte;
    if (d.sichtbar) {
      // Unter dem Strich, dort verdeckt sie weder Balken noch Sprechblase
      this.ueberkopf.wort(x.x, 0.2, x.z + 3.3, `Summe: ${Math.round(x.summe).toLocaleString('de-DE')}`, 'wort summe');
      this.ausrufe.sagen(d, this.simulation!.einheit(x.einheit)!.champion, 'abschluss');
    }
    for (const id of [x.einheit, x.partner]) {
      const u = this.darsteller.get(id);
      if (!u?.sichtbar) continue;
      wellen.zeigen(u.ort, 1.8, 0x9affb0, 0.6);
      funken.streuen(u.ort.x, 0.2, u.ort.z, 22, { farbe: 0x8affa8, tempo: 0.9, hoch: 4.8, schwere: 3.6, groesse: 0.36, dauer: 0.9, streuung: 0.7 });
      if (id !== x.einheit) belege.werfen(d.ort, id, 6);
    }
  }

  /** Bastüs Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private bueroZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined, ziel: Punkt): boolean {
    const { funken, wellen, belege, tropfen } = this.effekte;
    const empfaenger = (art: 'fleissig' | 'umgebucht') => this.simulation!.stand.einheiten.filter((u) => u.zustaende.some((z) => z.art === art && z.von === e.id) && this.darsteller.get(u.id)!.sichtbar);
    switch (bewegung) {
      case 'abwischen':
        tropfen.werfen(e, ziel, 16, 1.4);
        funken.streuen(e.x, 1.7, e.z, 16, { farbe: 0xb4ecff, leuchten: 0.3, tempo: 4.4, hoch: 1.4, schwere: 10, groesse: 0.2, dauer: 0.45, streuung: 0.3 });
        this.ton.spielen('abwischen', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'ueberstunden':
        for (const u of empfaenger('fleissig')) {
          wellen.zeigen(u, 1.7, 0xffc86a, 0.5);
          funken.streuen(u.x, 0.3, u.z, 20, { farbe: 0xffd070, tempo: 1, hoch: 4.4, schwere: 3, groesse: 0.32, dauer: 0.75, streuung: 0.6 });
        }
        this.ton.spielen('tastatur', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'w');
        return true;
      case 'umbuchen':
        for (const u of empfaenger('umgebucht')) {
          wellen.zeigen(u, 1.6, 0xfff2d8, 0.45, { hoehe: 0.6 });
          if (u.id !== e.id) belege.werfen(e, u.id, 5);
          else this.effekte.papier.platzen(u, 1.3, [0xfffdf4, 0xffd8d2, 0xe4ecff], 14, 0.7);
        }
        this.ton.spielen('buchen', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'e');
        return true;
      case 'abschluss':
        this.ton.spielen('rechenmaschine', { ort: e, hoehe: 1 });
        return true;
    }
    return false;
  }

  /** Wen Cedis Witz erwischt, der sagt nach einer Schrecksekunde etwas dazu. */
  private witzAnhoeren(sim: Simulation, d: Darsteller): void {
    const von = sim.einheit(d.id)?.zustaende.find((z) => z.art === 'verwurzelt')?.von;
    const erzaehler = von === undefined ? undefined : sim.einheit(von);
    const texte = erzaehler && championNach(erzaehler.champion).witztexte;
    if (texte) this.reaktionen.push({ d, text: texte[this.wortNr++ % texte.length], rest: 0.5 });
  }

  /** An der Einsatzfahne beginnt der Schutz jede halbe Sekunde neu. Ist er wirklich neu, oder steht jemand schon länger dort? */
  private schutzBeginnt(d: Darsteller): boolean {
    const { takt } = this.simulation!.stand;
    const neu = takt >= d.schutzAb;
    d.schutzAb = takt + 60;
    return neu;
  }

  /** Wer in Julians Stuhlkreis gerät, verstummt und meldet sich nach einer Weile doch zu Wort. */
  private workshopErtragen(sim: Simulation, d: Darsteller): void {
    const { takt } = sim.stand;
    const neu = takt - (this.verstummtBis.get(d.id) ?? -999) > 0;
    this.verstummtBis.set(d.id, takt + 75);
    if (!neu) return;
    this.ueberkopf.zustand(d, 'stumm');
    const von = sim.einheit(d.id)?.zustaende.find((z) => z.art === 'stumm')?.von;
    const leiter = von === undefined ? undefined : sim.einheit(von);
    const texte = leiter && championNach(leiter.champion).stummtexte;
    if (texte) this.reaktionen.push({ d, text: texte[this.wortNr++ % texte.length], rest: 0.9 });
  }

  /** Der Steuerbescheid ist da: Stempel, Papier und Geld, wenn es etwas zu holen gab. */
  private erstattungZeigen(d: Darsteller, e: Einheit, menge: number): void {
    const { funken, wellen, papier, muenzen } = this.effekte;
    wellen.zeigen(e, 1.6, 0x9affb0, 0.45);
    papier.platzen(e, 1.2, [0xfffdf4, 0xe4f2e0], 9, 0.6);
    if (menge >= 1) {
      muenzen.werfen({ x: e.x - e.blickX * 2.4, z: e.z - e.blickZ * 2.4 }, e.id, Math.min(12, 3 + Math.round(menge / 40)));
      funken.streuen(e.x, 0.3, e.z, 18, { farbe: 0x8affa8, tempo: 1, hoch: 4.2, schwere: 3.2, groesse: 0.34, dauer: 0.8, streuung: 0.5 });
      this.ueberkopf.wort(d.ort.x, 3, d.ort.z, 'Erstattet!', 'wort erstattet');
    }
    this.ton.spielen('steuerbescheid', { ort: e, hoehe: 1 });
    this.ausrufe.sagen(d, e.champion, 'e');
  }

  /** Cedis Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private tennisZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined): boolean {
    const { funken, wellen } = this.effekte;
    const vorn = { x: e.x + e.blickX * 0.5, z: e.z + e.blickZ * 0.5 };
    switch (bewegung) {
      case 'aufschlag':
        wellen.zeigen(vorn, 1.3, 0xe4fa6a, 0.25, { hoehe: 1.6, hiebGrad: 130, richtung: { x: e.blickX, z: e.blickZ } });
        this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 4, 1);
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'flachwitz':
        this.ton.spielen('grillen', { ort: e, verzug: 0.95 });
        this.ausrufe.sagen(d, e.champion, 'witz');
        return true;
      case 'pasta':
        wellen.zeigen(e, 1.7, 0x9affb0, 0.5);
        funken.streuen(e.x, 0.3, e.z, 18, { farbe: 0x8affa8, tempo: 0.9, hoch: 4.4, schwere: 3.4, groesse: 0.34, dauer: 0.85, streuung: 0.6 });
        // Dampf über dem Teller und ein paar Spritzer Tomatensoße
        funken.streuen(vorn.x, 1.3, vorn.z, 9, { farbe: 0xf4efe8, leuchten: 0.06, tempo: 0.3, hoch: 1.3, schwere: -0.3, groesse: 0.55, dauer: 1.1, streuung: 0.2 });
        funken.streuen(vorn.x, 1.4, vorn.z, 9, { farbe: 0xe0341e, leuchten: 0.1, tempo: 2.4, hoch: 2.2, schwere: 9, groesse: 0.18, dauer: 0.55 });
        this.ton.spielen('schluerfen', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'e');
        return true;
      case 'matchball':
        wellen.zeigen(e, 1.8, 0xe4fa6a, 0.4);
        funken.streuen(vorn.x, 1.7, vorn.z, 20, { farbe: 0xe4fa6a, tempo: 4, hoch: 6, schwere: 6, groesse: 0.36, dauer: 0.5 });
        this.ton.spielen('matchballhoch', { ort: e, hoehe: 1 });
        return true;
    }
    return false;
  }

  /** Chiggis Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private baustelleZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined): boolean {
    const { funken, wellen } = this.effekte;
    const richtung = { x: e.blickX, z: e.blickZ };
    switch (bewegung) {
      case 'drehleiter':
        wellen.zeigen({ x: e.x + e.blickX * 0.5, z: e.z + e.blickZ * 0.5 }, 1, 0xffc070, 0.22, { hoehe: 1, hiebGrad: 120, richtung });
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'geldregen':
        this.ausrufe.sagen(d, e.champion, 'w');
        return true;
      case 'fahnenwurf':
        this.staub.aufwirbeln(e, richtung, 3, 0.9);
        this.ton.spielen('fahnenwurf', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'e');
        return true;
      case 'absperrung':
        this.staub.aufwirbeln(e, richtung, 8, 1.5);
        funken.streuen(e.x, 0.2, e.z, 14, { farbe: 0xffd860, tempo: 2.2, hoch: 4, schwere: 5, groesse: 0.32, dauer: 0.5, streuung: 0.5 });
        this.ton.spielen('sprung', { ort: e });
        return true;
    }
    return false;
  }

  /** Schon beim Schwungholen steht Heikos Reck da, und das Glas ist am Mund. */
  private turnenBeginnt(d: Darsteller, e: Einheit, bewegung: string | undefined): void {
    if (!d.sichtbar) return;
    if (bewegung === 'riesenfelge') {
      this.effekte.aufsteller.zeigen('reck', { x: e.x + e.blickX * 0.1, z: e.z + e.blickZ * 0.1 }, { x: e.blickX, z: e.blickZ }, 1.25);
      this.ton.spielen('reckschwung', { ort: e, hoehe: 1 });
    } else if (bewegung === 'aufex') this.ton.spielen('aufex', { ort: e });
  }

  /** Heikos Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private turnenZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined): boolean {
    const { funken, wellen, aufsteller } = this.effekte;
    const richtung = { x: e.blickX, z: e.blickZ };
    switch (bewegung) {
      case 'flickflack':
        this.staub.aufwirbeln(e, richtung, 5, 1.2);
        funken.streuen(e.x, 0.5, e.z, 9, { farbe: 0xece8de, leuchten: 0.03, tempo: 1.4, hoch: 1.2, schwere: 0.8, groesse: 0.75, dauer: 0.55, streuung: 0.4 });
        this.ton.spielen('flickflack', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'aufex':
        // Der letzte Schluck: Schaum spritzt, die Farbe steigt ihm in die Arme
        wellen.zeigen(e, 1.7, 0xffc850, 0.45);
        funken.streuen(e.x + richtung.x * 0.4, 1.8, e.z + richtung.z * 0.4, 14, { farbe: 0xfffaf0, leuchten: 0.15, tempo: 1.6, hoch: 2.2, schwere: 7, groesse: 0.32, dauer: 0.6, streuung: 0.15 });
        funken.streuen(e.x, 0.3, e.z, 18, { farbe: 0xffc040, tempo: 0.8, hoch: 4, schwere: 3, groesse: 0.3, dauer: 0.7, streuung: 0.6 });
        this.ausrufe.sagen(d, e.champion, 'w');
        return true;
      case 'kreuzhang':
        // Er hängt zur Kamera gedreht, das Gestell deshalb auch
        aufsteller.zeigen('ringe', e, { x: 0, z: 1 }, 1.06);
        this.staub.aufwirbeln(e, richtung, 4, 0.8);
        this.ton.spielen('ringe', { ort: e, hoehe: 1 });
        this.ausrufe.sagen(d, e.champion, 'e');
        return true;
      case 'riesenfelge':
        funken.streuen(e.x, 2.6, e.z, 12, { farbe: 0xece8de, leuchten: 0.03, tempo: 2.4, hoch: 0.5, schwere: 1, groesse: 0.7, dauer: 0.7, streuung: 0.3 });
        this.ton.spielen('sprung', { ort: e });
        return true;
    }
    return false;
  }

  /** Joels Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private kuecheZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined): boolean {
    const { wellen } = this.effekte;
    const richtung = { x: e.blickX, z: e.blickZ };
    switch (bewegung) {
      case 'ansage':
        wellen.zeigen({ x: e.x + e.blickX * 0.5, z: e.z + e.blickZ * 0.5 }, 1.4, 0xfff0d0, 0.24, { hoehe: 1.5, hiebGrad: 80, richtung });
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'losschicken':
        this.ton.spielen('fingerpfiff', { ort: e });
        return true;
      case 'umsetzen':
        return true;
      case 'palme':
        this.staub.aufwirbeln(e, richtung, 8, 1.5);
        this.ton.spielen('palmeschiesst', { ort: e, hoehe: 1 });
        return true;
    }
    return false;
  }

  /** Kevs Fähigkeiten in dem Moment, in dem sie losgehen. Liefert, ob es eine davon war. */
  private schlafZeigen(d: Darsteller, e: Einheit, bewegung: string | undefined): boolean {
    const { funken, wellen } = this.effekte;
    const richtung = { x: e.blickX, z: e.blickZ };
    switch (bewegung) {
      case 'bauchlandung':
        this.staub.aufwirbeln(e, richtung, 5, 1.2);
        this.ton.spielen('sprung', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'q');
        return true;
      case 'schnarchen':
        this.ausrufe.sagen(d, e.champion, 'w');
        return true;
      case 'zudecken':
        wellen.zeigen(e, 1.6, 0x9fb8ff, 0.4);
        funken.streuen(e.x, 1, e.z, 14, { farbe: 0xdfe8ff, leuchten: 0.15, tempo: 1.8, hoch: 1.4, schwere: 3, groesse: 0.4, dauer: 0.5, streuung: 0.6 });
        this.ton.spielen('zudecken', { ort: e });
        this.ausrufe.sagen(d, e.champion, 'e');
        return true;
      case 'tiefschlaf':
        this.staub.aufwirbeln(e, richtung, 6, 1);
        this.ton.spielen('zudecken', { ort: e });
        return true;
    }
    return false;
  }

  /** Nach dem Abgang vom Reck gibt es eine Note. Je mehr Gegner am Landeplatz stehen, desto besser. */
  private wertung(stand: Spielstand, x: { einheit: number; x: number; z: number }): void {
    const e = stand.einheiten.find((u) => u.id === x.einheit)!;
    if (!this.darsteller.get(e.id)!.sichtbar) return;
    const dabei = stand.einheiten.filter((g) => g.team !== e.team && lebt(g) && this.darsteller.get(g.id)!.sichtbar && Math.hypot(g.x - x.x, g.z - x.z) < 3.6).length;
    this.ueberkopf.wort(x.x, 3.7, x.z, ['7,5', '9,5', '10,0'][Math.min(2, dabei)], 'wort punkt');
  }

  /** Zeichen und Klänge in dem Moment, in dem eine Fähigkeit losgeht. */
  private ausloesenZeigen(d: Darsteller, e: Einheit, taste: Ausloesetaste, verwandelt: boolean, ziel: Punkt): void {
    if (!d.sichtbar) return;
    const { bausteine, bewegung } = faehigkeit(e, taste, verwandelt);
    if (this.bueroZeigen(d, e, bewegung, ziel) || this.tennisZeigen(d, e, bewegung)) return;
    if (bewegung === 'klimmzug') {
      // Die Stange steht dort, wo er im Sprung vorbeikommt
      const v = e.verschiebung;
      const weit = 0.55 + (v ? Math.hypot(v.nach.x - v.von.x, v.nach.z - v.von.z) * 0.24 : 1);
      this.effekte.aufsteller.zeigen('klimmzugstange', { x: e.x + e.blickX * weit, z: e.z + e.blickZ * weit }, { x: e.blickX, z: e.blickZ }, 0.6);
      this.ton.spielen('klimmzug', { ort: e });
      this.ausrufe.sagen(d, e.champion, 'q');
      return;
    }
    if (bewegung === 'lastminute') {
      this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 7, 1.4);
      this.ton.spielen('lastminute', { ort: e, hoehe: 1 });
      this.ausrufe.sagen(d, e.champion, 'e');
      return;
    }
    if (this.kuecheZeigen(d, e, bewegung) || this.baustelleZeigen(d, e, bewegung) || this.turnenZeigen(d, e, bewegung) || this.schlafZeigen(d, e, bewegung)) return;
    if (bewegung === 'kofferwurf') this.ausrufe.sagen(d, e.champion, 'q');
    if (bewegung === 'zwinkern') {
      // Es blitzt kurz am zugekniffenen Auge
      this.effekte.funken.streuen(e.x + e.blickX * 0.5, 1.75, e.z + e.blickZ * 0.5, 5, { farbe: 0xfff0f6, tempo: 1.6, schwere: 0, groesse: 0.42, dauer: 0.3 });
      this.ausrufe.sagen(d, e.champion, 'w');
    }
    if (bewegung === 'sprint') {
      this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 7, 1.5);
      this.ton.spielen('spurt', { ort: e });
      this.ausrufe.sagen(d, e.champion, 'q');
      return;
    }
    if (bewegung === 'selfie') this.ausrufe.sagen(d, e.champion, 'q');
    if (bewegung === 'schmettern') {
      const vorn = { x: e.x + e.blickX * 0.5, z: e.z + e.blickZ * 0.5 };
      this.effekte.wellen.zeigen(vorn, 1.2, 0xffe88a, 0.22, { hoehe: 1.2, hiebGrad: 140, richtung: { x: e.blickX, z: e.blickZ } });
      this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 3, 0.9);
      this.ausrufe.sagen(d, e.champion, 'q');
    }
    if (bewegung === 'austeilen') this.ausrufe.sagen(d, e.champion, 'w');
    if (bewegung === 'filtern') {
      const stand = this.simulation!.stand;
      for (const u of stand.einheiten) {
        if (u.team !== e.team || !u.zustaende.some((z) => z.art === 'schild' && z.von === e.id) || !this.darsteller.get(u.id)!.sichtbar) continue;
        this.effekte.wellen.zeigen(u, 1.7, 0xffa8d8, 0.5);
        for (const farbe of [0xff8ac0, 0xffe07a, 0xb8a0ff, 0x8ae0ff]) this.effekte.funken.streuen(u.x, 0.5, u.z, 6, { farbe, tempo: 1.1, hoch: 3.2, schwere: 2.4, groesse: 0.32, dauer: 0.8, streuung: 0.6 });
        this.ton.spielen('filter', { ort: u });
      }
      this.ausrufe.sagen(d, e.champion, 'w');
    }
    if (bewegung === 'startschuss') {
      this.effekte.funken.streuen(e.x, 2.6, e.z, 12, { farbe: 0xe8e4de, leuchten: 0.1, tempo: 0.9, hoch: 0.8, schwere: -0.2, groesse: 0.6, dauer: 0.7 });
      this.ton.spielen('startschuss', { ort: e, hoehe: 1 });
    }
    if (bausteine.some((b) => b.art === 'geschoss' && b.bild === 'wettkarte')) this.ausrufe.sagen(d, e.champion, 'e');
    if (bewegung === 'wischen' || bewegung === 'verneigen') this.ausrufe.sagen(d, e.champion, 'w');
    if (verwandelt && taste !== 'r') this.ausrufe.sagen(d, e.champion, taste === 'w' ? 'strobo' : 'tanz');
    if (bausteine.some((b) => b.art === 'geschoss' && b.bild === 'riegel')) this.ausrufe.sagen(d, e.champion, 'w');
    if (bausteine.some((b) => b.art === 'geschoss' && b.bild === 'tabelle')) this.ausrufe.sagen(d, e.champion, 'w');
    if (bewegung === 'pokalwurf') this.ausrufe.sagen(d, e.champion, 'q');
    if (bausteine.some((b) => b.art === 'sprung' && b.imKart)) {
      this.ton.spielen('vollgas', { ort: e, hoehe: 1 });
      this.ausrufe.sagen(d, e.champion, 'e');
    } else if (bausteine.some((b) => b.art === 'sprung')) this.ton.spielen('sprung', { ort: e });
    if (bausteine.some((b) => b.art === 'spur')) {
      this.ton.spielen('hupe', { ort: e, hoehe: 1 });
      this.staub.aufwirbeln(e, { x: e.blickX, z: e.blickZ }, 6, 1.3);
      this.ausrufe.sagen(d, e.champion, 'e');
    }
    if (bausteine.some((b) => b.art === 'selbst' && b.wirkungen.some((w) => w.art === 'zustand' && w.zustand === 'unverwundbar'))) this.ton.spielen('tuer', { ort: e });
    if (bausteine.some((b) => b.art === 'flaeche' && b.bild === 'spanisch')) {
      this.ton.spielen('solo', { ort: e, hoehe: 1 });
      this.ton.spielen('gebrabbel', { ort: e, verzug: 1.2, laut: 0.8 });
    }
  }

  private wellenton(sim: Simulation, x: Extract<Ereignis, { art: 'welle' }>): void {
    const d = flaechenDaten(sim.stand, { ...x, von: x.einheit });
    const klang = FLAECHENTON[d.bild];
    const spanisch = d.bild === 'spanisch';
    // Die Pfütze klatscht nur einmal, danach hört man, wer darin ausrutscht
    if (d.bild === 'schweisspfuetze' && x.uebrig < (d.wellen ?? 1) - 1) return;
    if (d.bild === 'anruf') {
      const a = Math.atan2(x.richtungX, x.richtungZ);
      for (const [quer, weit] of [[-0.42, 0.62], [0.42, 0.5], [0, 0.9]]) this.ueberkopf.wort(x.x + Math.sin(a + quer) * d.form.radius * weit, 1.4, x.z + Math.cos(a + quer) * d.form.radius * weit, 'RIIING!', 'wort rot');
    }
    if (d.bild === 'kuechenqualm') {
      // Wer drinsteht, hustet. Höchstens zwei Worte je Welle, sonst liest sie niemand
      const team = sim.einheit(x.einheit)!.team;
      const drin = sim.stand.einheiten.filter((g) => g.team !== team && lebt(g) && this.darsteller.get(g.id)!.sichtbar && Math.hypot(g.x - x.x, g.z - x.z) < d.form.radius + 0.4);
      if (x.uebrig % 2) for (const g of drin.slice(0, 2)) this.ueberkopf.wort(g.x + (x.uebrig % 4 === 1 ? 0.9 : -0.9), 2, g.z, ['Hust, hust!', 'Öhö!', 'Hust!'][(x.uebrig >> 1) % 3], 'wort husten');
      if (drin.length) this.ton.spielen('husten', { ort: drin[0], laut: 0.9 });
    }
    if (d.bild === 'schnarchen' || d.bild === 'tiefschlaf') {
      // Beim Schnarchen fliegt das Wort mit der Welle, im Tiefschlaf steigen die Z aus dem Kissen
      const [vorn, nr] = [d.bild === 'schnarchen', (d.wellen ?? 1) - x.uebrig - 1];
      const a = Math.atan2(x.richtungX, x.richtungZ) + [-0.3, 0.3, 0][nr % 3];
      // Jedes Wort landet weiter draußen als das davor, sonst liegen sie übereinander
      const weit = 1.6 + (nr % 3) * 1.4;
      if (vorn) this.ueberkopf.wort(x.x + Math.sin(a) * weit, 1.7, x.z + Math.cos(a) * weit, ['Chrrr!', 'CHRRR!', 'Püüüh …'][nr % 3], 'wort schlaf laut');
      else for (const i of [0, 1, 2]) this.ueberkopf.wort(x.x + 0.3 + i * 0.42, 1.3 + i * 0.62, x.z - 0.6, i === 2 ? 'Z' : 'z', `wort schlaf s${i}`);
    }
    if (d.bild === 'aufwachen') this.ausrufe.sagen(this.darsteller.get(x.einheit)!, sim.einheit(x.einheit)!.champion, 'aufwachen');
    if (d.bild === 'baum') {
      const nr = Math.min(3, (d.wellen ?? 1) - x.uebrig) - 1;
      const tim = this.darsteller.get(x.einheit);
      if (tim?.sichtbar) this.ueberkopf.wort(tim.ort.x + (nr - 1) * 1.7, 3.7, tim.ort.z, ['Eins!', 'Zwei!', 'DREI!'][nr], `wort zahl z${nr + 1}`);
      this.ton.spielen((['eins', 'zwei', 'drei'] as const)[nr], { ort: x, hoehe: 1 });
      return;
    }
    const stuehleruecken = d.bild === 'stuhlkreis' && x.uebrig === (d.wellen ?? 1) - 1;
    if (klang) this.ton.spielen(stuehleruecken ? 'workshop' : spanisch && !x.uebrig ? 'ole' : klang, { ort: x, laut: spanisch && x.uebrig ? 0.8 : 1, hoehe: d.bild === 'tanzflaeche' ? 1 : undefined });
    if (!spanisch) return;
    // Mit jeder Welle steigen ein paar spanische Wörter auf
    const w = championNach(sim.einheit(x.einheit)!.champion).woerter!.flaeche;
    const anzahl = x.uebrig ? 3 : 4;
    for (let i = 0; i < anzahl; i++) {
      // Goldener Winkel: Aufeinanderfolgende Wörter liegen immer weit auseinander
      const winkel = this.wortNr * 2.4;
      // Am Rand der Fläche, damit Schadenszahlen in der Mitte lesbar bleiben
      const r = d.form.radius * (0.7 + Math.random() * 0.35);
      this.ueberkopf.wort(x.x + Math.cos(winkel) * r, 0.7 + Math.random() * 0.8, x.z + Math.sin(winkel) * r, w[this.wortNr++ % w.length], `wort ${['rot', '', 'blau'][i % 3]}`);
    }
  }

  /** Sprechblase im Menü: beim Auswählen sofort, danach ab und zu. */
  private menuespruchZeigen(dt: number, k: THREE.PerspectiveCamera): void {
    const { sprueche } = championNach(this.einstellungen.champion);
    const blase = this.oberflaeche.menuespruch;
    this.spruch.rest -= dt;
    if (this.spruch.rest < -5) this.spruch = { nr: this.spruch.nr + 1, rest: SPRUCHZEIT };
    blase.hidden = !sprueche.length || this.spruch.rest <= 0;
    if (blase.hidden) return;
    blase.textContent = sprueche[this.spruch.nr % sprueche.length];
    const p = this.merk.set(0.15, 2.66, 0).project(k);
    blase.style.translate = `calc(${(((p.x + 1) / 2) * window.innerWidth).toFixed(1)}px - 50%) calc(${(((1 - p.y) / 2) * window.innerHeight).toFixed(1)}px - 100%)`;
  }

  private menuebild(dt: number): void {
    this.menueZeit += dt;
    const macht = championNach(this.figurId).kampf.passive.art === 'pause';
    this.figur.aktualisieren(dt, -0.12, 1, { ...RUHE, pause: macht, verwandelt: this.menueVerwandelt });
    this.rauchen(this.figur, dt);
    this.effekte.funken.aktualisieren(dt);
    this.effekte.papier.aktualisieren(dt);
    const k = this.kamera.kamera;
    const breit = k.aspect > 1.2;
    const w = Math.sin(this.menueZeit * 0.12) * 0.08;
    if (this.match) {
      // In der Vorbereitung steht die Figur an der freien Stelle neben dem Shop
      const r = this.oberflaeche.match.buehne.getBoundingClientRect();
      const weit = THREE.MathUtils.clamp((3 * window.innerHeight) / Math.max(1, r.height) / (2 * Math.tan((k.fov * Math.PI) / 360)), 8, 21);
      k.setViewOffset(window.innerWidth, window.innerHeight, window.innerWidth / 2 - (r.left + r.width / 2), window.innerHeight / 2 - (r.top + r.height / 2), window.innerWidth, window.innerHeight);
      k.position.set(Math.sin(w) * weit, 1.25 + weit * 0.16, Math.cos(w) * weit);
      k.lookAt(0, 1.25, 0);
    } else {
      // Auf breiten Bildschirmen steht die Figur rechts neben dem Text
      const seite = breit ? -1.55 : 0;
      k.position.set(seite + Math.sin(w) * 8.4, 2.5, Math.cos(w) * 8.4);
      k.lookAt(seite, breit ? 0.95 : 0.4, 0);
    }
    k.updateMatrixWorld();
    if (!this.match) this.menuespruchZeigen(dt, k);
    this.figur.umriss = 0.02;
    this.staub.aktualisieren(dt, k);
    this.marken.aktualisieren(1);
    this.welt.aktualisieren(dt, k, this.mitte.set(0, 0, 0), [this.mitte], NIEMAND);
  }

  /** Bleibt die Bildrate zwei Sekunden unter 52, fällt erst der Glanz weg, dann wird das Bild Schritt für Schritt gröber berechnet. */
  private aufloesungPruefen(rate: number): void {
    if (!this.aufloesungAnpassen || !this.simulation || this.pausiert || document.hidden) {
      this.langsam = 0;
      return;
    }
    this.langsam = rate < 52 ? this.langsam + 1 : 0;
    if (this.langsam < 4 || this.aufloesung <= 0.6) return;
    this.langsam = 0;
    // Zuerst fällt der Glanz weg, erst danach wird das Bild gröber
    if (this.welt.mitNachbild) {
      this.welt.ohneGlanz = true;
      return;
    }
    this.aufloesung = Math.max(0.6, this.aufloesung * 0.87);
    this.aufloesungFaellig = true;
  }

  private messen(beginn: number): void {
    const b = this.bilder;
    const jetzt = performance.now();
    b.anzahl++;
    b.arbeit += jetzt - beginn;
    if (jetzt - b.seit < 500) return;
    this.messwerte.bilderProSekunde = Math.round((b.anzahl * 1000) / (jetzt - b.seit));
    this.messwerte.rechenzeitMs = b.arbeit / b.anzahl;
    this.aufloesungPruefen(this.messwerte.bilderProSekunde);
    const anteil = this.aufloesung < 1 ? `, Auflösung ${Math.round(this.aufloesung * 100)} %` : this.welt.ohneGlanz ? ', ohne Glanz' : '';
    const { laufzeit = null } = this.partie ?? {};
    const leitung = laufzeit === null || this.partie!.nah ? '' : `, Leitung ${Math.round(laufzeit)} ms`;
    this.oberflaeche.bildrateZeigen(`${this.messwerte.bilderProSekunde} Bilder/s${anteil}${leitung}`);
    Object.assign(b, { anzahl: 0, arbeit: 0, seit: jetzt });
  }
}
