import { flaecheSichtbar, ortSichtbar, sichtbarFuer } from '../../regeln/kampf';
import type { Punkt } from '../../regeln/geometrie';
import type { Einheit, Flaeche, Spielstand } from '../../regeln/typen';

/**
 * Was der Spieler gerade sehen darf. Funken, Wellen, Töne und Schriften fragen
 * hier selbst nach, damit nichts aus dem Nebel verrät, wer dort steht.
 */
class Blickfeld {
  private stand: Spielstand | null = null;
  private team = 0;
  private alles = true;

  /** Beim Zuschauen und im Menü ist `alles` zu sehen. */
  setzen(stand: Spielstand | null, team = 0, alles = true): void {
    Object.assign(this, { stand, team, alles });
  }

  ort(x: number, z: number): boolean {
    return this.alles || !this.stand || ortSichtbar(this.stand, this.team, { x, z });
  }

  figur(e: Einheit): boolean {
    return this.alles || !this.stand || sichtbarFuer(this.stand, this.team, e);
  }

  flaeche(f: Flaeche, ort: Punkt): boolean {
    return this.alles || !this.stand || flaecheSichtbar(this.stand, this.team, f, ort);
  }

  /** Geschosse und Bauten: eigene immer, fremde nur im Blick. */
  ding(d: { team: number; x: number; z: number }): boolean {
    return d.team === this.team || this.ort(d.x, d.z);
  }
}

export const blickfeld = new Blickfeld();
