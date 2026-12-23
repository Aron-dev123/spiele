import * as THREE from 'three';

/**
 * Hält übersetzte Grafikprogramme im Speicher.
 *
 * Three.js wirft ein Programm weg, sobald das letzte Material damit entsorgt ist, und übersetzt es beim
 * nächsten Mal neu. Bei uns kommt das dauernd vor: Figuren werden jede Runde neu aufgestellt, und mit dem
 * letzten Geschoss verschwindet auch das Programm für seinen Lichtschein. Jedes Übersetzen stockt kurz.
 * Es gibt nur ein paar Dutzend verschiedene Programme, sie dürfen also bleiben.
 */
export class Programmhalter {
  private readonly behalten = new Set<THREE.WebGLProgram>();
  private anzahl = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const { properties } = renderer;
    const entsorgen = THREE.Material.prototype.dispose;
    // Eigene Schattierer erkennt Three.js an einer Kennung, die mit dem letzten Material verfällt.
    // Deshalb bleibt von jeder Sorte das erste Material stehen, das wirklich benutzt wurde.
    const sorten = new Map<string, THREE.ShaderMaterial>();
    THREE.ShaderMaterial.prototype.dispose = function (this: THREE.ShaderMaterial): void {
      const sorte = this.vertexShader + this.fragmentShader;
      if (!sorten.has(sorte) && properties.has(this)) sorten.set(sorte, this);
      if (sorten.get(sorte) !== this) entsorgen.call(this);
    };
  }

  /** Nach jedem Bild aufrufen: Neue Programme zählen einmal zusätzlich als benutzt. */
  pruefen(): void {
    const programme = this.renderer.info.programs ?? [];
    if (programme.length === this.anzahl) return;
    this.anzahl = programme.length;
    for (const p of programme) {
      if (this.behalten.has(p)) continue;
      this.behalten.add(p);
      p.usedTimes++;
    }
  }
}
