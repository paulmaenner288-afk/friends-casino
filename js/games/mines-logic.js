// Mines: 25 Felder, darunter versteckte Minen. Jedes sichere Feld erhöht den Faktor.
// Faktor nach k sicheren Feldern = 0,97 ÷ P(k sichere Felder) → Quote 97 %, egal wann du aussteigst.

import { shuffle } from '../rng.js';
import { C, floor2 } from './odds.js';

export const TILES = 25;
export const RTP = 0.97;

export function placeMines(n) {
  const idx = shuffle(Array.from({ length: TILES }, (_, i) => i));
  return new Set(idx.slice(0, n));
}

export const survival = (mines, k) => C(TILES - mines, k) / C(TILES, k);

export function multiplier(mines, k) {
  if (k <= 0) return 1;
  return floor2(RTP / survival(mines, k));
}

export const maxSafe = (mines) => TILES - mines;
