// Die Serien-Flamme als kleines Bild (Leiste im Spiel, Rekorde im Profil).

import { el } from './util.js';
import { flameLevel } from './streaks-logic.js';

const FLAME = '<svg viewBox="0 0 32 40" aria-hidden="true"><path class="flame__out" d="M16 1C18 9 28 14 28 25A12 13 0 0 1 4 25C4 19 8 16 9 11C11 13 12 15 12 17C15 13 16 7 16 1Z"/><path class="flame__in" d="M16 17C17 22 22 24 22 29A6 7 0 0 1 10 29C10 25 14 23 16 17Z"/></svg>';

/** Flamme in der passenden Größe und Farbe (n = Länge der Serie). */
export function flameEl(n) {
  return el(`span.flame.flame--${flameLevel(n)}`, { style: { '--n': Math.min(n, 12) }, html: FLAME });
}
