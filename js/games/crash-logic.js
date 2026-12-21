// Crash: Der Multiplikator steigt, bis er abstürzt. Steig vorher aus!
// Absturzpunkt: P(Punkt ≥ m) = 0,97 ÷ m (3 % Absturz sofort bei 1,00×) → Quote 97 % für jede Ausstiegsgrenze.

import { random } from '../rng.js';
import { floor2 } from './odds.js';

export const RTP = 0.97;
export const CAP = 10000;
export const GROWTH = 0.00011; // pro Millisekunde

export function crashPoint(u = random()) {
  const x = floor2(RTP / (1 - u));
  return Math.min(CAP, x < 1 ? 1 : x);
}

/** Multiplikator nach t Millisekunden Flug. */
export const multAt = (t) => floor2(Math.exp(Math.max(0, t) * GROWTH));

/** Zeit (ms), zu der der Multiplikator m erreicht. */
export const timeFor = (m) => Math.log(Math.max(1, m)) / GROWTH;

/** Ausstieg bei m: gewonnen, wenn der Absturz nicht vorher kam. */
export const survives = (m, point) => m <= point;
