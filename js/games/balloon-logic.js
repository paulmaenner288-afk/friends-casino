// Ballon: Mit jedem Pumpstoß wächst der Faktor – irgendwann platzt der Ballon. Wann, steht vor dem ersten
// Pumpstoß fest. Die Chance, Stufe k zu erreichen, ist genau 0,96 ÷ Faktor → Quote 96 % bei jedem Ausstieg.

import { random } from '../rng.js';

export const RTP = 0.96;
/** Faktor nach jedem Pumpstoß. */
export const STEPS = [1.1, 1.2, 1.3, 1.45, 1.6, 1.8, 2, 2.25, 2.5, 2.8, 3.2, 3.6, 4, 4.5, 5, 5.75, 6.5, 7.5, 8.5, 10, 12, 14, 17, 20, 25, 30, 40, 50, 75, 100];
export const TOP = STEPS.length;

export const multiplier = (k) => (k <= 0 ? 1 : STEPS[k - 1]);
/** Chance, dass der Ballon k Pumpstöße übersteht. */
export const survive = (k) => (k <= 0 ? 1 : RTP / STEPS[k - 1]);
/** Risiko des nächsten Pumpstoßes, wenn schon k geschafft sind. */
export const risk = (k) => 1 - survive(k + 1) / survive(k);

/** Der Pumpstoß (1 … TOP), bei dem es knallt, oder 0 = der Ballon hält bis zum Schluss. */
export function popAt(rand = random) {
  const u = rand();
  for (let k = 1; k <= TOP; k++) if (u >= survive(k)) return k;
  return 0;
}
