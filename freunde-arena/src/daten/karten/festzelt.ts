import type { KartenDaten } from '../../regeln/karte';
import type { Punkt } from '../../regeln/geometrie';
import { achteck } from './hilfen';

/** Drei Felder vor den drei Gästen, von links nach rechts. Wer darauf steht, stimmt für diesen Gast. */
export const WAHLFELDER: readonly Punkt[] = [{ x: -7.2, z: -2 }, { x: 0, z: -2.6 }, { x: 7.2, z: -2 }];
export const WAHLRADIUS = 2.6;

/** Hier wird kein Kampf ausgetragen, sondern vor Runde 2 und 8 ein Gaststar gewählt. */
export const festzelt: KartenDaten = {
  id: 'festzelt', stil: 'zelt', name: 'Festzelt',
  beschreibung: 'Alle auf eines der drei Felder, dann wird gezogen.',
  grenze: achteck(12.4, 7.6, 3),
  hindernisse: [], buesche: [], beete: [], knallerbsen: [], portale: [],
  startfelder: [-6.3, -2.1, 2.1, 6.3].map((x) => [{ x: x - 0.8, z: 2.8 }, { x: x + 0.8, z: 2.8 }]),
};
