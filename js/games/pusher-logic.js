// Münzschieber: Jede Münze schiebt 0 bis viele Münzen über die Kante. Gewichte von 100 Feldern.

import { pickWeighted } from '../rng.js';

export const OUTCOMES = [
  { mult: 0, w: 54, label: 'Nichts fällt' },
  { mult: 1, w: 26, label: 'Einsatz zurück' },
  { mult: 2, w: 12, label: 'Doppelt' },
  { mult: 3, w: 5, label: 'Dreifach' },
  { mult: 5, w: 2, label: 'Münzlawine' },
  { mult: 20, w: 1, label: 'GOLDMÜNZE' },
];

export const drop = () => pickWeighted(OUTCOMES);
export const rtp = () => OUTCOMES.reduce((s, o) => s + o.mult * o.w, 0) / OUTCOMES.reduce((s, o) => s + o.w, 0);
