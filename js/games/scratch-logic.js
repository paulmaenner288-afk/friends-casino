// Rubbellos: 9 Felder, drei gleiche Symbole gewinnen das Vielfache des Lospreises.
// Der Ausgang steht beim Kauf fest (wie bei einem echten Los) – Rubbeln deckt nur auf.

import { randInt, shuffle } from '../rng.js';

/** Gewinnklassen (Wahrscheinlichkeit pro 1000 Lose). Auszahlungsquote: 90 %. */
export const PRIZES = [
  { sym: 'seven', mult: 100, per1000: 1 },
  { sym: 'diamond', mult: 25, per1000: 4 },
  { sym: 'star', mult: 10, per1000: 15 },
  { sym: 'bell', mult: 5, per1000: 40 },
  { sym: 'lemon', mult: 2, per1000: 100 },
  { sym: 'cherry', mult: 1, per1000: 150 },
];
export const PRICES = [100, 500, 1000];

export const rtp = () => PRIZES.reduce((s, p) => s + (p.mult * p.per1000) / 1000, 0);

export function newTicket() {
  let r = randInt(1000);
  let prize = null;
  for (const p of PRIZES) {
    if (r < p.per1000) { prize = p; break; }
    r -= p.per1000;
  }
  const cells = [];
  const pool = [];
  for (const p of PRIZES) {
    if (prize && p.sym === prize.sym) cells.push(p.sym, p.sym, p.sym);
    else pool.push(p.sym, p.sym); // höchstens zwei – sonst wäre es ein Gewinn
  }
  shuffle(pool);
  while (cells.length < 9) cells.push(pool.pop());
  shuffle(cells);
  return { cells, prize };
}
