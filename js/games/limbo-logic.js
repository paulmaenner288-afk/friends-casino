// Limbo: Ein Zufalls-Multiplikator wird gezogen. Ist er mindestens so hoch wie dein Ziel,
// zahlt dein Ziel. P(Ergebnis ≥ Z) = 0,99 ÷ Z → Auszahlungsquote 99 % für jedes Ziel.

import { random } from '../rng.js';
import { floor2 } from './odds.js';

export const RTP = 0.99;
export const MIN_TARGET = 1.01;
export const MAX_TARGET = 1000000;

export function result(u = random()) {
  const x = floor2(RTP / (1 - u));
  return Math.min(MAX_TARGET, Math.max(1, x));
}

export const winChance = (target) => RTP / target;
