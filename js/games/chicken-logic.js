// Hühnerstraße: Das Huhn überquert Spur für Spur die Straße. Auf jeder Spur kann ein Auto kommen.
// Faktor nach k Spuren = 0,97 ÷ P(k Spuren geschafft) → Quote 97 % bei jedem Ausstieg.

import { random } from '../rng.js';
import { floor2 } from './odds.js';

export const LANES = 10;
export const RTP = 0.97;
export const LEVELS = {
  easy: { name: 'Leicht', hit: 1 / 10 },
  medium: { name: 'Mittel', hit: 1 / 5 },
  hard: { name: 'Schwer', hit: 1 / 3 },
  crazy: { name: 'Verrückt', hit: 1 / 2 },
};

export const survive = (lv) => 1 - LEVELS[lv].hit;

export function multiplier(lv, k) {
  if (k <= 0) return 1;
  return floor2(RTP / Math.pow(survive(lv), k));
}

/** Spur (1 … LANES), auf der das Auto kommt, oder 0 = alle Spuren frei. */
export function crashLane(lv, rand = random) {
  for (let i = 1; i <= LANES; i++) if (rand() < LEVELS[lv].hit) return i;
  return 0;
}
