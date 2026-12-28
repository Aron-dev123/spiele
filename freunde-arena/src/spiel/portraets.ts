import * as THREE from 'three';
import { CHAMPIONS } from '../daten/champions';
import { GAESTE } from '../daten/gaeste';
import { FigurAnsicht, RUHE } from './figur';
import type { Modelle } from './modelle';

/** Alle gemalten Bilder nach Dateiname: `robin` ist das ganze Bild, `robin-klein` der Kopf. Gemalt werden sie mit `npm run portraets`. */
const GEMALT = Object.fromEntries(Object.entries(import.meta.glob<string>('../bilder/portraets/*.webp', { eager: true, import: 'default' }))
  .map(([pfad, bild]) => [pfad.split('/').at(-1)!.replace('.webp', ''), bild]));

/** Das ganze gemalte Bild eines Freundes, für das Plakat im Menü. */
export const gemaelde = (id: string): string | undefined => GEMALT[id];

/**
 * Sammelt ein Porträt je Champion und Gaststar. Wer kein gemaltes hat, bekommt ein Foto seiner 3D-Figur.
 * Gezeichnet werden trotzdem alle: Danach liegen Formen und Grafikprogramme bereit. Sonst kostete jede
 * Figur bei ihrem ersten Auftritt rund eine Zehntelsekunde, und der erste Kampf stockte.
 */
export function portraetsMachen(renderer: THREE.WebGLRenderer, modelle: Modelle): Map<string, string> {
  const breite = 240;
  const hoehe = 288;
  const alt = { pixel: renderer.getPixelRatio(), schatten: renderer.shadowMap.enabled };
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
  renderer.setSize(breite, hoehe, false);
  const kamera = new THREE.PerspectiveCamera(24, breite / hoehe, 0.1, 30);
  kamera.position.set(1.5, 2.15, 6.1);
  kamera.lookAt(0.05, 1.42, 0);
  const bilder = new Map<string, string>();
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  const g = c.getContext('2d')!;
  // Erst am Ende wegräumen: Solange eine Figur noch da ist, bleiben die Grafikprogramme erhalten.
  // Sonst übersetzt die Grafikkarte sie für jedes Bild neu, das machte den Start sechsmal so lang.
  const figuren: FigurAnsicht[] = [];
  for (const champion of [...CHAMPIONS, ...GAESTE]) {
    const szene = new THREE.Scene();
    szene.background = new THREE.Color().setHSL(champion.figur.farbton / 360, 0.3, 0.2);
    const sonne = new THREE.DirectionalLight(0xfff0d8, 3.2);
    sonne.position.set(-4, 6, 5);
    const gegen = new THREE.DirectionalLight(0xffa860, 2.2);
    gegen.position.set(5, 3, -4);
    szene.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5a58, 1.7), sonne, gegen);
    const figur = new FigurAnsicht(modelle, champion);
    figur.umriss = 0.022;
    figur.blickSetzen(0.12, 1);
    figur.aktualisieren(0.3, 0.12, 1, RUHE);
    szene.add(figur.wurzel);
    renderer.render(szene, kamera);
    const gemalt = GEMALT[`${champion.id}-klein`];
    if (!gemalt) g.drawImage(renderer.domElement, 0, 0, breite, hoehe);
    bilder.set(champion.id, gemalt ?? c.toDataURL('image/jpeg', 0.9));
    figuren.push(figur);
  }
  for (const figur of figuren) figur.entsorgen();
  renderer.shadowMap.enabled = alt.schatten;
  renderer.setPixelRatio(alt.pixel);
  return bilder;
}
