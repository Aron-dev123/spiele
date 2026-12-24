import type { Zustandsart } from '../../daten/faehigkeiten';
import { ausserGefecht } from '../../regeln/kampf';
import type { Einheit } from '../../regeln/typen';

/** Was jemandem die Kontrolle über seine Figur nimmt, das Schlimmste zuerst. */
export const KONTROLLTEXT: readonly [Zustandsart, string][] = [
  ['betaeubt', 'Betäubt'], ['getragen', 'Hochgehoben'], ['heimwaerts', 'Muss nach Hause'], ['betoert', 'Betört'], ['verwirrt', 'Verwirrt'],
  ['verwurzelt', 'Festgehalten'], ['stumm', 'Im Workshop'], ['geblendet', 'Geblendet'],
];

/** Merkt sich, wie lang ein Zustand insgesamt dauert, damit ein Balken ablaufen kann. In den Regeln steht nur das Ende. */
export class Kontrolluhr {
  art: Zustandsart | null = null;
  text = '';
  /** 1 am Anfang, 0 am Ende. */
  anteil = 0;
  sekunden = 0;
  /** Kann die Figur gerade überhaupt nichts tun? */
  ganz = false;
  private bis = 0;
  private takte = 1;

  /** Liefert, ob gerade etwas Neues begonnen hat. */
  ablesen(e: Einheit, takt: number): boolean {
    this.ganz = ausserGefecht(e);
    for (const [art, text] of KONTROLLTEXT) {
      let bis = 0;
      for (const z of e.zustaende) if (z.art === art) bis = Math.max(bis, z.bis);
      if (bis <= takt) continue;
      const neu = art !== this.art;
      // Kommt derselbe Zustand noch einmal, läuft der Balken von vorn
      if (neu || bis > this.bis) this.takte = bis - takt;
      Object.assign(this, { art, text, bis, anteil: Math.min(1, (bis - takt) / this.takte), sekunden: (bis - takt) / 60 });
      return neu;
    }
    this.art = null;
    return false;
  }
}
