import * as THREE from 'three';
import { einmal } from './teile';
import { type Stift, leinwand, textur } from './zeichnen';

/** Gezeichnete Stoffe für Kev: der Umhang mit Sternen und Streifen, die karierte Schlafanzughose und der Kissenbezug. */

const [ROT, WEISS, BLAU] = ['#c8283a', '#fbf7f0', '#2b3f86'];

function stern(g: Stift, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const [w, d] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.42 : r];
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(w) * d, y + Math.sin(w) * d);
  }
  g.fill();
}

/** Dreizehn Streifen, fünfzig Sterne. Oben ist der Kragen, links ist von hinten gesehen links. */
const flaggenBild = einmal(() => leinwand(1024, 832, (g) => {
  const hoch = 832 / 13;
  for (let i = 0; i < 13; i++) {
    g.fillStyle = i % 2 ? WEISS : ROT;
    g.fillRect(0, i * hoch, 1024, hoch + 1);
  }
  const [b, h] = [470, hoch * 7];
  g.fillStyle = BLAU;
  g.fillRect(0, 0, b, h);
  g.fillStyle = '#ffffff';
  for (let reihe = 0; reihe < 9; reihe++) {
    const breit = reihe % 2 ? 5 : 6;
    for (let i = 0; i < breit; i++) stern(g, (b / 12) * (i * 2 + (reihe % 2 ? 2 : 1)), (h / 10) * (reihe + 1), 19);
  }
  // Umgenähter Saum
  g.strokeStyle = 'rgba(40,20,50,.28)';
  g.lineWidth = 10;
  g.strokeRect(0, 0, 1024, 832);
}));

/** Kachel mit Karos in Dunkelblau, Hellblau und Rot. */
const karoBild = einmal(() => leinwand(256, 256, (g) => {
  g.fillStyle = '#34508f';
  g.fillRect(0, 0, 256, 256);
  const kreuz = (ort: number, breit: number, farbe: string) => {
    g.fillStyle = farbe;
    g.fillRect(ort, 0, breit, 256);
    g.fillRect(0, ort, 256, breit);
  };
  kreuz(0, 78, 'rgba(24,34,84,.55)');
  kreuz(128, 78, 'rgba(24,34,84,.55)');
  for (const o of [96, 224]) kreuz(o, 14, 'rgba(214,226,255,.85)');
  for (const o of [32, 160]) kreuz(o, 12, 'rgba(226,64,70,.9)');
}));

export const flagge = (): THREE.CanvasTexture => textur(flaggenBild(0));
export const karohose = (): THREE.CanvasTexture => {
  const t = textur(karoBild(0));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
