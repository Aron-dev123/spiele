import * as THREE from 'three';
import { einmal } from './teile';
import { leinwand, textur } from './zeichnen';

/** Gezeichnete Stoffe für Bastü: cremefarbenes Hemd mit schwarzen Streifen, dazu das Frottee des Schweißbands. */

/** Vier Streifen nebeneinander, jeder ein wenig anders. So sieht der Stoff gewebt aus. */
const streifenBild = einmal(() => leinwand(256, 256, (g) => {
  g.fillStyle = '#f3ecdc';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    const x = 32 + i * 64;
    g.fillStyle = 'rgba(214,202,176,.55)';
    g.fillRect(x + 20, 0, 12, 256);
    g.fillStyle = '#23222c';
    for (let y = 0; y < 256; y += 8) g.fillRect(x - 8 + Math.sin((y / 256) * Math.PI * 4 + i * 2) * 1.2, y, 15, 9);
  }
}));
export const streifen = (): THREE.CanvasTexture => {
  const t = textur(streifenBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
