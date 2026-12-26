import type { Einheit, Ereignis } from '../../regeln/typen';
import type { SpielKamera } from '../kamera';
import type { Kampfanzeige } from '../oberflaeche/kampfanzeige';
import type { Ton } from '../ton/ton';
import type { Darsteller } from './darsteller';
import { TEAMFARBEN } from './farben';
import type { Kampfeffekte } from './effekte';
import type { Ueberkopf } from './ueberkopf';

type Schaden = Extract<Ereignis, { art: 'schaden' }>;
/** Alles, was eine Figur in einem Takt von derselben Seite abbekommt. */
interface Treffer { von: number; ziel: Einheit; menge: number; groesster: number; typ: Schaden['typ']; kritisch: boolean }

/** Ab diesem Anteil am vollen Leben ist ein Treffer mehr als ein Nadelstich, und so viel später ist er so wuchtig, wie es geht. */
const WUCHT = { ab: 0.018, spanne: 0.105 };
/** So viele Sekunden dürfen zwischen zwei Kills liegen, damit es ein Doppelkill ist. */
const DOPPELT = 10;
const FUNKEN = { koerper: 0xffd49a, magie: 0xa8d4ff } as const;

/** Wie schwer ein Treffer wiegt, von 0 (Verbrennung, Ring) bis 1. */
export const wucht = (menge: number, leben: number): number => Math.min(1, Math.max(0, (menge / leben - WUCHT.ab) / WUCHT.spanne));

/**
 * Lässt Treffer spüren: Figur knickt weg, Funken in Schlagrichtung, ein kurzer
 * Ruck im Bild und die Schadenszahl. Alles nur Darstellung, die Regeln wissen nichts davon.
 */
export class Trefferbild {
  private offen: Treffer[] = [];
  private zeit = 0;
  /** Wann wer zuletzt jemanden ausgeschaltet hat. */
  private readonly kills = new Map<number, number>();

  constructor(
    private readonly effekte: Kampfeffekte, private readonly kamera: SpielKamera, private readonly ueberkopf: Ueberkopf,
    private readonly anzeige: Kampfanzeige, private readonly ton: Ton,
  ) {}

  leeren(): void {
    this.offen = [];
    this.kills.clear();
  }

  aktualisieren(dt: number): void {
    this.zeit += dt;
  }

  /** Merkt sich einen Treffer. Mehrere vom selben Gegner im selben Takt werden zu einem. */
  sammeln(x: Schaden, ziel: Einheit): void {
    const t = this.offen.find((o) => o.von === x.einheit && o.ziel === ziel);
    if (!t) {
      this.offen.push({ von: x.einheit, ziel, menge: x.menge, groesster: x.menge, typ: x.typ, kritisch: x.kritisch });
      return;
    }
    t.menge += x.menge;
    t.kritisch ||= x.kritisch;
    if (x.menge > t.groesster) Object.assign(t, { groesster: x.menge, typ: x.typ });
  }

  /** `ich` ist die eigene Figur, beim Zuschauen null. */
  zeigen(darsteller: ReadonlyMap<number, Darsteller>, ich: number | null, mitZahlen: boolean): void {
    for (const t of this.offen) this.einzeln(t, darsteller, ich, mitZahlen);
    this.offen.length = 0;
  }

  private einzeln(t: Treffer, darsteller: ReadonlyMap<number, Darsteller>, ich: number | null, mitZahlen: boolean): void {
    const ziel = darsteller.get(t.ziel.id)!;
    const von = darsteller.get(t.von);
    const kraft = wucht(t.menge, t.ziel.werte.leben);
    let [x, z] = von ? [ziel.ort.x - von.ort.x, ziel.ort.z - von.ort.z] : [0, 0];
    const l = Math.hypot(x, z);
    [x, z] = l > 0.05 ? [x / l, z / l] : [0, 0];
    const meiner = ich !== null && t.von === ich && t.ziel.id !== ich;
    const anMir = ich !== null && t.ziel.id === ich;

    ziel.ansicht.aufblitzen(0.3 + 0.7 * kraft, t.typ);
    if (kraft > 0) ziel.ansicht.einstecken(x, z, 0.35 + 0.65 * kraft);
    if (mitZahlen && (ich === null || meiner || anMir)) this.ueberkopf.schaden(ziel, t.menge, t.typ, anMir, t.kritisch, kraft);
    if (kraft > 0.12 && ziel.sichtbar) this.spritzen(ziel, x, z, t.typ, kraft, t.kritisch);
    if (meiner) {
      if (kraft > 0) this.ueberkopf.getroffen(ziel.id, kraft);
      if (kraft > 0.5 || t.kritisch) {
        // Beide halten einen Wimpernschlag inne, dadurch wirkt der Schlag schwer
        const halt = 0.045 + 0.05 * kraft;
        ziel.ansicht.anhalten(halt);
        von?.ansicht.anhalten(halt);
        this.kamera.stossen(x, z, 0.05 + 0.1 * kraft);
        this.ton.spielen('volltreffer', { ort: ziel.ort, laut: 0.45 + 0.55 * kraft, hoehe: 1.12 - 0.2 * kraft });
      }
    } else if (anMir && kraft > 0.15) {
      this.kamera.stossen(x, z, 0.06 + 0.2 * kraft);
      this.anzeige.getroffen(kraft);
    }
  }

  /** Funken fliegen in Schlagrichtung weiter, bei schweren Treffern blitzt ein Stern auf. */
  private spritzen({ ort, ansicht }: Darsteller, x: number, z: number, typ: Schaden['typ'], kraft: number, kritisch: boolean): void {
    const { funken } = this.effekte;
    const farbe = kritisch ? 0xffd84a : FUNKEN[typ];
    const hoehe = 1.15 * ansicht.wurzel.scale.y + ansicht.wurzel.position.y;
    funken.streuen(ort.x - x * 0.25, hoehe, ort.z - z * 0.25, 3 + Math.round(8 * kraft), {
      farbe, form: 'strich', tempo: 4 + 4 * kraft, hoch: 0.8, schwere: 7, groesse: 0.17 + 0.11 * kraft, dauer: 0.24 + 0.12 * kraft, wind: { x: x * (3 + 5 * kraft), z: z * (3 + 5 * kraft) },
    });
    if (kraft > 0.45 || kritisch) funken.streuen(ort.x - x * 0.35, hoehe + 0.1, ort.z - z * 0.35, 1, { farbe, form: 'stern', tempo: 0, schwere: 0, groesse: 1.5 + 1.5 * kraft, dauer: 0.2 });
  }

  /** Jemand geht zu Boden. `taeter` fehlt, wenn es der Ring oder ein Gaststar war. */
  gefallen(opfer: Darsteller, taeter: Darsteller | null, ich: number | null): void {
    const { funken, wellen } = this.effekte;
    const { x, z } = opfer.ort;
    const gut = opfer.seite === 'feind';
    const farbe = TEAMFARBEN[taeter?.seite ?? (gut ? 'partner' : 'feind')];
    const [rx, rz] = taeter ? [x - taeter.ort.x, z - taeter.ort.z] : [0, 1];
    // Im Nebel verrät kein Funke, wo jemand liegt. Die Zeile oben und der Ton kommen trotzdem
    if (opfer.sichtbar) {
      wellen.zeigen(opfer.ort, 3, farbe, 0.6);
      wellen.zeigen(opfer.ort, 1.7, 0xffffff, 0.28, { hoehe: 1 });
      funken.streuen(x, 1.1, z, 1, { farbe, form: 'stern', tempo: 0, schwere: 0, groesse: 5, dauer: 0.34 });
      funken.streuen(x, 1.1, z, 26, { farbe, form: 'strich', tempo: 9, hoch: 3, schwere: 8, groesse: 0.32, dauer: 0.5 });
      // Lichter steigen auf, dort, wo die Figur liegen bleibt
      funken.streuen(x, 0.2, z, 22, { farbe, tempo: 0.4, hoch: 4.5, schwere: 1.5, groesse: 0.3, dauer: 1, streuung: 0.8 });
      this.kamera.stossen(rx, rz, ich !== null && (opfer.id === ich || taeter?.id === ich) ? 0.34 : 0.16);
      taeter?.ansicht.anhalten(0.11);
    }
    if (taeter) {
      const doppelt = this.zeit - (this.kills.get(taeter.id) ?? -99) < DOPPELT;
      this.kills.set(taeter.id, this.zeit);
      if (ich !== null && taeter.seite !== 'feind') this.ton.spielen(doppelt ? 'doppelkill' : 'erledigt', { hoehe: 1, laut: taeter.id === ich ? 1 : 0.6 });
      this.anzeige.erledigt(taeter.id, opfer.id, doppelt);
    }
  }
}
