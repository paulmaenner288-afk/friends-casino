// Tower: Klettere Stockwerk für Stockwerk – auf jeder Etage ist hinter einigen Türen eine Falle.
// Faktor nach k Etagen = 0,97 ÷ P(k Etagen überlebt) → Quote 97 % bei jedem Ausstieg.

import { randInt, shuffle } from '../rng.js';
import { floor2 } from './odds.js';

export const FLOORS = 8;
export const RTP = 0.97;
export const LEVELS = {
  easy: { name: 'Leicht', doors: 4, traps: 1 },
  medium: { name: 'Mittel', doors: 3, traps: 1 },
  hard: { name: 'Schwer', doors: 2, traps: 1 },
  expert: { name: 'Experte', doors: 3, traps: 2 },
};

export const safeChance = (lv) => (LEVELS[lv].doors - LEVELS[lv].traps) / LEVELS[lv].doors;

export function multiplier(lv, k) {
  if (k <= 0) return 1;
  return floor2(RTP / Math.pow(safeChance(lv), k));
}

/** Fallen pro Etage: Liste von Sets mit Tür-Indizes. */
export function build(lv, rand = randInt) {
  const { doors, traps } = LEVELS[lv];
  return Array.from({ length: FLOORS }, () => {
    const d = shuffle(Array.from({ length: doors }, (_, i) => i));
    return new Set(d.slice(0, traps));
  });
}
