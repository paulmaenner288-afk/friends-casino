// Plinko: Die Kugel fällt durch Reihen von Stiften, an jedem Stift 50:50 nach links oder rechts.
// Das Fach unten bestimmt den Faktor. Quote exakt aus der Binomialverteilung.

import { randInt } from '../rng.js';
import { C } from './odds.js';

const half = (a) => [...a, ...a.slice(0, -1).reverse()];

export const TABLES = {
  8: {
    low: half([5.6, 2.1, 1.1, 1, 0.5]),
    mid: half([13, 3, 1.3, 0.7, 0.4]),
    high: half([29, 4, 1.5, 0.3, 0.2]),
  },
  12: {
    low: half([10, 3, 1.6, 1.4, 1.1, 1, 0.5]),
    mid: half([33, 11, 4, 2, 1.1, 0.6, 0.3]),
    high: half([170, 24, 8.1, 2, 0.7, 0.2, 0.2]),
  },
  16: {
    low: half([16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5]),
    mid: half([110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3]),
    high: half([1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2]),
  },
};
export const ROWS = [8, 12, 16];
export const RISKS = { low: 'Niedrig', mid: 'Mittel', high: 'Hoch' };

/** Weg der Kugel: Liste aus 0 (links) / 1 (rechts); Fach = Anzahl der Rechts-Sprünge. */
export function drop(rows, rand = randInt) {
  const path = Array.from({ length: rows }, () => rand(2));
  return { path, slot: path.reduce((a, b) => a + b, 0) };
}

export const slotChance = (rows, k) => C(rows, k) / 2 ** rows;

export function rtp(rows, risk) {
  return TABLES[rows][risk].reduce((s, m, k) => s + m * slotChance(rows, k), 0);
}
