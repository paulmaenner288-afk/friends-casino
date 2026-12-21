// Lotto 6 aus 49: 6 Zahlen tippen, 6 werden gezogen. Gewinn nach Richtigen.

import { shuffle } from '../rng.js';
import { C } from './odds.js';

export const NUMBERS = 49;
export const PICKS = 6;
export const PAYS = { 2: 1, 3: 20, 4: 300, 5: 5000, 6: 1000000 };

export const draw = () => shuffle(Array.from({ length: NUMBERS }, (_, i) => i + 1)).slice(0, PICKS).sort((a, b) => a - b);
export const quick = () => draw();

export function matches(tip, drawn) {
  const d = new Set(drawn);
  return tip.filter((n) => d.has(n)).length;
}

export const chance = (k) => (C(PICKS, k) * C(NUMBERS - PICKS, PICKS - k)) / C(NUMBERS, PICKS);
export const rtp = () => Object.entries(PAYS).reduce((s, [k, m]) => s + m * chance(Number(k)), 0);
