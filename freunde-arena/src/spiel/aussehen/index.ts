import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ChampionDaten } from '../../daten/champions';
import type { Ausloesetaste } from '../../daten/faehigkeiten';
import type { Modelle } from '../modelle';
import { adiHue } from './adi-hue';
import { aron } from './aron';
import { bastue } from './bastue';
import { cedi } from './cedi';
import { chiggi } from './chiggi';
import { GASTFIGUREN } from './gaeste';
import { heiko } from './heiko';
import { janik } from './janik';
import { janko } from './janko';
import { joel } from './joel';
import { julian } from './julian';
import { kev } from './kev';
import { kusi } from './kusi';
import { robin } from './robin';
import { tim } from './tim';
import { textureUmfaerben, toonStoff } from './stoffe';

/** Was die Figur gerade macht. Daraus ergeben sich Animation und Gegenstände. */
export interface Lage {
  laeuft: boolean;
  tempo: number;
  imBusch: boolean;
  gefallen: boolean;
  wirbelt: boolean;
  betaeubt: boolean;
  /** Ausgerutscht: sitzt mit den Beinen voran auf dem Boden. */
  ausgerutscht: boolean;
  verlangsamt: boolean;
  /** Gönnt sich die passive Pause. */
  pause: boolean;
  /** Sitzt im Kart. */
  faehrt: boolean;
  /** Fährt dabei mit Vollgas. */
  rast: boolean;
  /** Hat einen Gegner auf dem Arm. */
  traegt: boolean;
  /** Liegt bei einem Gegner auf dem Arm und strampelt. */
  getragen: boolean;
  /** Findet gerade die Richtung nicht. */
  verwirrt: boolean;
  /** Fliegt durch die Luft, von 0 (Abwurf) bis 1 (Landung). Sonst null. */
  fliegt: number | null;
  /** Der Kampf ist gewonnen. */
  siegt: boolean;
  /** In der zweiten Form, siehe `verwandelt` in den Kampfdaten. */
  verwandelt: boolean;
  ausgerastet: boolean;
  /** Für Gegner unsichtbar. Dem eigenen Team erscheint die Figur durchscheinend. */
  getarnt: boolean;
  /** Puls von 0 bis 1. */
  puls: number;
  /** Sitzt als Doppelgänger am Laptop. */
  arbeitet: boolean;
  /** Sein Jahresabschluss läuft und rechnet Schaden zusammen. */
  rechnet: boolean;
  /** Die nächste Fähigkeit ist gezinkt, das Ass steckt griffbereit im Ärmel. */
  ass: boolean;
  /** Q ist gerade nicht am Abklingen. */
  qBereit: boolean;
  /** Fliegt gerade durch einen eigenen Sprung durch die Luft. */
  springt: boolean;
  /** Zu welcher Taste der eigene Sprung gehört und wie weit er ist, von 0 (Absprung) bis 1 (Landung). */
  sprungtaste: Ausloesetaste | null;
  sprungzeit: number;
  /** W ist gerade nicht am Abklingen. */
  wBereit: boolean;
  /** Bei Champions mit zwei Seiten: auf welcher er zuletzt war, 1 oder 2. Sonst 0. */
  seite: number;
  /** Der nächste Schlag ist aufgeladen. */
  geladen: boolean;
  /** Zählt bis drei: welche Zahl als Nächstes kommt. Sonst 0. */
  zaehlt: number;
  /** Sein Workshop läuft noch. */
  moderiert: boolean;
  /** Schnarcht gerade im Stehen. */
  schnarcht: boolean;
  /** Hat sich den Umhang über den Kopf gezogen. */
  zugedeckt: boolean;
  /** Ist auf der Palme und schlägt gerade härter zu. */
  wuetend: boolean;
  /** Sitzt noch oben auf der Palme. */
  oben: boolean;
}
export const RUHE: Lage = {
  laeuft: false, tempo: 0, imBusch: false, gefallen: false, wirbelt: false, betaeubt: false, ausgerutscht: false, verlangsamt: false, pause: false, faehrt: false, rast: false, traegt: false,
  getragen: false, verwirrt: false, fliegt: null, siegt: false,
  verwandelt: false, ausgerastet: false, getarnt: false, puls: 0, arbeitet: false, rechnet: false, ass: false, qBereit: true, springt: false, sprungtaste: null, sprungzeit: 0, wBereit: true, seite: 0, geladen: false, zaehlt: 0, moderiert: false, schnarcht: false, zugedeckt: false, wuetend: false, oben: false,
};

/** Fertig zusammengesetzte Figur, bevor Umriss und Silhouette dazukommen. */
export interface Koerper {
  modell: THREE.Object3D;
  /** Alle Stoffe. Sie blitzen bei Treffern gemeinsam auf. */
  stoffe: THREE.MeshToonMaterial[];
  /** Was beim Entfernen der Figur sonst noch freigegeben werden muss. */
  texturen: THREE.Texture[];
  /** Formen, die nur dieser einen Figur gehören, weil sie sich in jedem Bild ändern. */
  formen?: THREE.BufferGeometry[];
  /** Teile, die nur zeitweise zu sehen sind. `getroffen`: Die laufende Bewegung hat ihren Treffer oder Abwurf schon hinter sich. */
  wechselteile?: { teil: THREE.Object3D; zeigen: (l: Lage, handlung: string | null, getroffen: boolean) => boolean }[];
  /** Hier steigt Rauch auf, solange das Teil sichtbar ist. */
  rauch?: THREE.Object3D;
  /** Zusätzliche Bewegung je Bild, etwa rollende Räder. `fortschritt` der Handlung: 0 am Anfang, 1 im Moment des Treffers, danach größer. */
  bewegen?: (dt: number, l: Lage, handlung: string | null, fortschritt: number) => void;
}

/** Eigene Animationen eines Champions. Fehlt etwas, gilt die übliche. */
export interface Animationssatz {
  steht?: string;
  /** Haltung in der verwandelten Form. */
  stehtVerwandelt?: string;
  laeuft?: { clip: string; tempo: number };
  /** Wiederholt sich in der Pause alle paar Sekunden. */
  pause?: string;
  faehrt?: string;
  /** Als Doppelgänger, der so tut, als hätte er zu tun. */
  arbeitet?: string;
  stirbt?: { clip: string; ab: number; tempo: number };
  /** Erst der Übergang, dann die Schleife. */
  siegt?: { beginn: string; dann: string };
}

export interface Aussehen {
  bauen: (modelle: Modelle) => Koerper;
  animationen: Animationssatz;
  /** Höhe und Versatz der Figur beim Fahren, damit sie im Sitz landet. */
  sitz?: { y: number; z: number };
}

/** Was man über eine Figur wissen muss, um sie zu bauen. Gaststars haben keine Kampfdaten. */
export type Vorbild = Pick<ChampionDaten, 'id' | 'figur'> & Partial<Pick<ChampionDaten, 'kampf'>>;

/** Champions und Gaststars mit eigenem Aussehen. Alle anderen sind umgefärbte Grundfiguren. */
const EIGENE: Record<string, Aussehen> = { aron, 'adi-hue': adiHue, robin, meggl: kusi, j: janik, janko, bastue, cedi, julian, tim, chiggi, heiko, joel, kev, ...GASTFIGUREN };

function grundfigur(champion: Vorbild): Aussehen {
  const { grundfigur: name, farbton, zubehoer } = champion.figur;
  return {
    animationen: { steht: champion.kampf?.angriffsbewegungen.includes('hieb') ? '2H_Melee_Idle' : 'Idle' },
    bauen: (modelle) => {
      const modell = SkeletonUtils.clone(modelle.figuren[name].scene);
      const netze: THREE.Mesh[] = [];
      modell.traverse((o) => {
        if (o instanceof THREE.Mesh) netze.push(o);
      });
      const textur = textureUmfaerben((netze[0].material as THREE.MeshStandardMaterial).map!, farbton, name === 'ritter');
      const stoff = toonStoff({ map: textur });
      for (const n of netze) {
        n.material = stoff;
        if (!(n instanceof THREE.SkinnedMesh) && !zubehoer.includes(n.name)) n.removeFromParent();
      }
      return { modell, stoffe: [stoff], texturen: [textur] };
    },
  };
}

export const aussehenVon = (champion: Vorbild): Aussehen => EIGENE[champion.id] ?? grundfigur(champion);
