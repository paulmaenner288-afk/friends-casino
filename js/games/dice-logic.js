// Dice: Zahl von 0,00 bis 99,99 – tippe, ob sie unter oder über deiner Grenze landet.
// Faktor = 99 % ÷ Gewinnchance (auf 4 Stellen abgerundet) → Auszahlungsquote 99 %.

import { randInt } from '../rng.js';

export const RTP = 0.99;
export const MIN_CHANCE = 1;
export const MAX_CHANCE = 95;

/** Wurf in Hundertsteln: 0 … 9999 (= 0,00 … 99,99). */
export const roll = (rand = randInt) => rand(10000);

/** Gewinnchance in Prozent für Grenze t (in Hundertsteln) und Richtung. */
export function chance(mode, t) {
  return mode === 'under' ? t / 100 : (9999 - t) / 100;
}

export function multiplier(mode, t) {
  const c = chance(mode, t);
  return c > 0 ? Math.floor((RTP * 100 / c) * 10000) / 10000 : 0;
}

export const wins = (mode, t, r) => (mode === 'under' ? r < t : r > t);

/** Grenze passend zu einer Wunsch-Chance (in %). */
export function targetFor(mode, pct) {
  const c = Math.max(MIN_CHANCE, Math.min(MAX_CHANCE, pct));
  return mode === 'under' ? Math.round(c * 100) : Math.round(9999 - c * 100);
}
