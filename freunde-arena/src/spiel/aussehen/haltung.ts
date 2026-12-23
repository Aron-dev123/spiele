import * as THREE from 'three';

/** Selbst gestellte Armbewegungen für Figuren mit einem Schläger in der rechten Hand (Cedi, Julian) und für Robins Pokal in der linken. */

export type Winkel = readonly [number, number, number];
/** Haltung zu einem Zeitpunkt. Arme als Drehung von Ober- und Unterarm, der Gegenstand in der Hand als Drehung gegenüber dem Körper. */
export interface Haltung {
  rechts: readonly [Winkel, Winkel];
  links: readonly [Winkel, Winkel];
  schlaeger: Winkel;
  brust: Winkel;
  kopf: Winkel;
}
/** Schlüsselbilder einer Bewegung. 0 ist der Anfang, 1 der Moment des Treffers. */
export type Ablauf = readonly (readonly [number, Haltung])[];

/** Haltung zwischen zwei Schlüsselbildern. */
export function mischen(a: Haltung, b: Haltung, t: number): Haltung {
  const w = (x: Winkel, y: Winkel): Winkel => [0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as unknown as Winkel;
  const arme = (x: Haltung['rechts'], y: Haltung['rechts']) => [w(x[0], y[0]), w(x[1], y[1])] as const;
  return { rechts: arme(a.rechts, b.rechts), links: arme(a.links, b.links), schlaeger: w(a.schlaeger, b.schlaeger), brust: w(a.brust, b.brust), kopf: w(a.kopf, b.kopf) };
}
export function haltungBei(ablauf: Ablauf, f: number): Haltung {
  let i = 1;
  while (i < ablauf.length - 1 && f > ablauf[i][0]) i++;
  const [[a, von], [b, nach]] = [ablauf[i - 1], ablauf[i]];
  const t = THREE.MathUtils.clamp((f - a) / (b - a), 0, 1);
  // Auf den Treffer zu wird der Arm immer schneller, danach läuft er aus
  return mischen(von, nach, b === 1 ? t ** 1.8 : a === 1 ? 1 - (1 - t) ** 1.8 : t * t * (3 - 2 * t));
}

const DREHUNG = new THREE.Quaternion();
const WINKEL = new THREE.Euler();
/** Drehung eines Arms gegenüber der Grundhaltung. `s` ist 1 für links und −1 für rechts, so gelten für beide Arme dieselben Winkel. */
export const armdrehung = (s: number, [x, y, z]: Winkel): THREE.Quaternion => DREHUNG.setFromEuler(WINKEL.set(x, y * s, z * s, 'YXZ'));

const [HANDLAGE, RUMPFLAGE, SOLL] = [0, 1, 2].map(() => new THREE.Quaternion());
/** Dreht einen Gegenstand in der Hand gegenüber dem Körper, egal wie die Hand steht. */
export function ausrichten(modell: THREE.Object3D, ding: THREE.Object3D, [x, y, z]: Winkel, anteil = 1): void {
  ding.parent!.updateWorldMatrix(true, false);
  ding.parent!.getWorldQuaternion(HANDLAGE);
  modell.getWorldQuaternion(RUMPFLAGE);
  SOLL.copy(HANDLAGE.invert()).multiply(RUMPFLAGE).multiply(DREHUNG.setFromEuler(WINKEL.set(x, y, z, 'YXZ')));
  ding.quaternion.identity().slerp(SOLL, anteil);
}
