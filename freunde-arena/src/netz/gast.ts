import { type Matchbefehl, type Matchereignis, Match } from '../regeln/match';
import { laufTempo } from '../regeln/kampf';
import { Simulation } from '../regeln/simulation';
import { type Einheit, type Ereignis, type Koennen, TAKT, TAKTE_PRO_SEKUNDE } from '../regeln/typen';
import type { Leitung } from './leitung';
import { type Absage, type Mitspieler, PROTOKOLL, type Quittung, type Taktbericht, type VomGast, type VomHost } from './protokoll';
import { eintragen } from './unterschied';
import { type Offen, type Vorschau, vorhersagen } from './vorhersage';

/** Kommen so viele Takte zusammen, war das Fenster im Hintergrund oder die Leitung weg. Dann wird gesprungen statt vorgespult. */
const SPRUNG = TAKTE_PRO_SEKUNDE * 1.5;
/** So viele Takte Vorrat gleichen aus, dass Pakete unregelmäßig ankommen. Reißt er ab, wächst er. */
const VORRAT = { nah: { anfangs: 1, hoechstens: 2 }, fern: { anfangs: 2, hoechstens: 15 } };
/** Nach so vielen Takten ohne Lücke darf der Vorrat wieder etwas kleiner werden. */
const RUHIG = TAKTE_PRO_SEKUNDE * 8;
/** Kommt so viele Sekunden gar nichts, ist die Verbindung weg, auch wenn der Browser es noch nicht gemerkt hat. */
const STILLE = 6;
/** Weiter als so viele Takte schaut niemand voraus, sonst liegt das Bild zu oft falsch. */
const VORAUS = 30;

export type Gastende = Absage | 'schluss' | 'verbindung';

/**
 * Ein Mitspieler: schickt Befehle und zeigt, was der Host gerechnet hat. Sein `match` ist eine Kopie
 * zum Anschauen. Vorausberechnet wird nur, wohin die eigene Figur gerade läuft, damit sie sofort
 * reagiert. Auch der Host selbst spielt über einen Gast mit.
 */
export class Gast {
  match: Match | null = null;
  ich = 0;
  leute: Mitspieler[] = [];
  raum = '';
  schluessel = '';
  /** So gut spielen die Computer. */
  koennen: Koennen = 'mittel';
  /** Hat sich so viel auf einmal geändert, dass die Ansicht neu aufgebaut werden muss? */
  gesprungen = false;
  /** Hin und zurück in Millisekunden, null solange nichts gemessen ist. */
  laufzeit: number | null = null;
  private readonly schlange: Taktbericht[] = [];
  private readonly grenzen: { anfangs: number; hoechstens: number };
  private vorrat: number;
  private ruhig = 0;
  private wartet = true;
  private vorbei = false;
  private still = 0;
  private geschaut: number | null = null;

  private nr = 0;
  private offen: (Offen & { bei: number })[] = [];
  private quittungen: Quittung[] = [];
  /** So viele Takte liegt das Bild hinter dem Moment, in dem ein neuer Befehl beim Host ankommt. */
  private rueckstand = 0;
  private voraus = 0;
  /** Um so viel steht die eigene Figur im Bild weiter als im letzten Takt des Hosts. */
  private versatz = { x: 0, z: 0 };
  /** Was der Host wirklich gemeldet hat, solange im Stand die Vorschau steht. */
  private echt: { e: Einheit; werte: Vorschau } | null = null;

  beiRaum: () => void = () => {};
  beiStart: () => void = () => {};
  beiAbschied: (name: string) => void = () => {};
  beiRueckkehr: (name: string) => void = () => {};
  /** Hier geht es nicht weiter. Kommt höchstens einmal, nicht nach eigenem `verlassen`. */
  beiEnde: (grund: Gastende) => void = () => {};

  /** `nah`: Der Host sitzt im selben Fenster, da kommt nichts unregelmäßig an. */
  constructor(private readonly leitung: Leitung, readonly nah = false) {
    this.grenzen = nah ? VORRAT.nah : VORRAT.fern;
    this.vorrat = this.grenzen.anfangs;
    leitung.beiNachricht = (text) => this.empfangen(JSON.parse(text) as VomHost);
    leitung.beiEnde = () => this.beenden('verbindung');
  }

  /** `champion` ist ein Wunsch. Ist er vergeben, gibt es einen anderen. */
  vorstellen(name: string, champion: string): void {
    this.senden({ art: 'hallo', protokoll: PROTOKOLL, name, champion });
  }

  wuenschen(wunsch: { platz?: number; champion?: string }): void {
    this.senden({ art: 'wunsch', ...wunsch });
  }

  /** Nach einem Abbruch auf den alten Platz. */
  zurueckkehren(schluessel: string): void {
    this.senden({ art: 'zurueck', protokoll: PROTOKOLL, schluessel });
  }

  befehlen(befehle: Matchbefehl[]): void {
    if (!befehle.length || this.vorbei) return;
    this.senden({ art: 'befehle', nr: ++this.nr, befehle });
    if (!this.match) return;
    const bei = this.match.stand.takt;
    for (const befehl of befehle) if ('einheit' in befehl) this.offen.push({ nr: this.nr, bei, ab: bei + this.voraus, befehl });
  }

  zumEndstand(): void {
    this.senden({ art: 'zumEndstand' });
  }

  verlassen(): void {
    this.vorbei = true;
    this.leitung.schliessen();
  }

  /** Etwa einmal je Sekunde aufrufen: schickt ein Lebenszeichen und merkt, wenn vom Host nichts mehr kommt. */
  lauschen(jetzt: number): void {
    if (this.vorbei) return;
    // War dieser Rechner selbst im Ruhezustand, zählt die Zeit nicht als Stille
    this.still += Math.min(1.5, Math.max(0, (jetzt - (this.geschaut ?? jetzt)) / 1000));
    this.geschaut = jetzt;
    if (this.still > STILLE) this.beenden('verbindung');
    else this.senden({ art: 'puls', zeit: jetzt });
  }

  private senden(n: VomGast): void {
    if (!this.vorbei) this.leitung.senden(JSON.stringify(n));
  }

  private beenden(grund: Gastende): void {
    if (this.vorbei) return;
    this.vorbei = true;
    this.leitung.schliessen();
    this.beiEnde(grund);
  }

  private empfangen(n: VomHost): void {
    if (this.vorbei) return;
    this.still = 0;
    switch (n.art) {
      case 'raum':
        Object.assign(this, { ich: n.ich, leute: n.leute, raum: n.raum, schluessel: n.schluessel, koennen: n.koennen });
        this.beiRaum();
        break;
      case 'start':
        this.ich = n.ich;
        this.match = Match.laden(JSON.stringify(n.stand));
        this.schlange.length = 0;
        this.gesprungen = false;
        this.wartet = true;
        this.vorrat = this.grenzen.anfangs;
        this.echt = null;
        this.vergessen();
        this.beiStart();
        break;
      case 'takte':
        this.schlange.push(...n.takte);
        if (n.quittungen) this.quittungen.push(...n.quittungen);
        // Im Hintergrund zeichnet der Browser nicht. Damit sich nichts staut, zählt dann nur noch der Stand
        if (this.schlange.length > SPRUNG) {
          for (const t of this.schlange.splice(0, this.schlange.length - this.vorrat)) this.anwenden(t);
          this.gesprungen = true;
          this.vergessen();
        }
        break;
      case 'puls':
        if (this.geschaut !== null) {
          const neu = Math.max(0, this.uhr() - n.zeit);
          this.laufzeit = this.laufzeit === null ? neu : this.laufzeit + (neu - this.laufzeit) * 0.3;
        }
        break;
      case 'weg':
        this.beiAbschied(n.name);
        break;
      case 'wiederDa':
        this.beiRueckkehr(n.name);
        break;
      case 'absage':
        this.beenden(n.grund);
        break;
      case 'schluss':
        this.beenden('schluss');
    }
  }

  /** Dieselbe Uhr, die auch `lauschen` bekommt. */
  uhr: () => number = () => performance.now();

  /** Nach einem Sprung oder Neuanfang stimmt von der Vorschau nichts mehr. */
  private vergessen(): void {
    this.offen = [];
    this.quittungen = [];
    this.versatz = { x: 0, z: 0 };
  }

  /** Liegt ein Takt bereit? Nach einer Lücke erst wieder, wenn genug Vorrat da ist. */
  get bereit(): boolean {
    // Nach dem letzten Takt kommt nichts mehr, auf Vorrat zu warten wäre zwecklos
    const letzter = this.schlange.at(-1)?.[1].some((x) => x.art === 'phase' && x.phase === 'ende');
    if (this.wartet && this.schlange.length < this.vorrat && !letzter) return false;
    this.wartet = false;
    if (this.schlange.length) return true;
    this.wartet = true;
    this.ruhig = 0;
    this.vorrat = Math.min(this.grenzen.hoechstens, this.vorrat + 1);
    return false;
  }

  /** So schnell soll abgespielt werden: etwas flotter, wenn sich etwas angesammelt hat. */
  get tempo(): number {
    const zuViel = this.schlange.length - this.vorrat - 2;
    return zuViel <= 0 ? 1 : Math.min(3, 1 + zuViel * 0.06);
  }

  /** Trägt den nächsten Takt ein. Vorher `bereit` fragen. */
  naechster(): { match: Matchereignis[]; kampf: Ereignis[][] } {
    const t = this.schlange.shift()!;
    this.anwenden(t);
    if (++this.ruhig > RUHIG) {
      this.ruhig = 0;
      this.vorrat = Math.max(1, this.vorrat - 1);
    }
    this.vorausschauen();
    return { match: t[1], kampf: t[2] };
  }

  private anwenden([aenderung]: Taktbericht): void {
    const m = this.match;
    // Die Unterschiede beziehen sich auf den Stand des Hosts, nicht auf die Vorschau
    if (this.echt) Object.assign(this.echt.e, this.echt.werte);
    this.echt = null;
    if (!m || !aenderung) return;
    eintragen(m.stand, aenderung);
    // Neue Kämpfe und das Festzelt kommen als ganze Stände an und brauchen wieder ihre Karte dazu
    const { kaempfe, saal } = m.stand;
    if (m.kaempfe.length !== kaempfe.length || m.kaempfe.some((k, i) => k.stand !== kaempfe[i])) m.kaempfe = kaempfe.map((k) => Simulation.ausStand(k));
    if ((m.saal?.stand ?? null) !== saal) m.saal = saal && Simulation.ausStand(saal);
  }

  /** Rückt die eigene Figur im Bild dorthin, wo sie ist, sobald alle Befehle beim Host angekommen sind. */
  private vorausschauen(): void {
    const m = this.match!;
    const { takt, wahl } = m.stand;
    while (this.quittungen.length && this.quittungen[0][1] <= takt) {
      const [nr, wann] = this.quittungen.shift()!;
      const b = this.offen.find((o) => o.nr === nr);
      if (b) this.rueckstand += (wann - b.bei - this.rueckstand) * (this.rueckstand ? 0.25 : 1);
      this.offen = this.offen.filter((o) => o.nr > nr);
    }
    // Vor dem ersten Befehl hilft die gemessene Laufzeit
    const geschaetzt = this.rueckstand || (this.laufzeit ?? 0) * 0.06 + this.schlange.length + 1;
    if (Math.abs(geschaetzt - this.voraus) > 0.8) this.voraus = Math.min(VORAUS, Math.round(geschaetzt));

    const sim = m.kaempfe.find((k) => k.einheit(this.ich)) ?? m.saal;
    const e = sim?.einheit(this.ich);
    if (!sim || !e) {
      this.versatz = { x: 0, z: 0 };
      return;
    }
    const v = wahl?.gezogen ? null : vorhersagen(sim, e, this.offen, takt, this.voraus);
    // Beim Laufen wächst und schrumpft der Vorsprung im Schritttempo. Alles andere ist eine Korrektur und wird verteilt
    const [dx, dz] = [(v ? v.x - e.x : 0) - this.versatz.x, (v ? v.z - e.z : 0) - this.versatz.z];
    const d = Math.hypot(dx, dz);
    const frei = laufTempo(e) * TAKT * 2.2 + 0.01;
    const anteil = d <= frei ? 1 : Math.max(frei / d, 0.25);
    this.versatz.x += dx * anteil;
    this.versatz.z += dz * anteil;
    if (!v && Math.hypot(this.versatz.x, this.versatz.z) < 0.005) return;
    const { x, z, blickX, blickZ, weg, handlung } = e;
    this.echt = { e, werte: { x, z, blickX, blickZ, weg, handlung } };
    if (v) Object.assign(e, v);
    e.x = x + this.versatz.x;
    e.z = z + this.versatz.z;
  }
}
