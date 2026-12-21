// Dragon Tiger: je eine Karte für Drache und Tiger, die höhere gewinnt (Ass niedrig, König hoch).
// 8 Decks, vor jeder Runde neu gemischt. Bei Gleichstand bekommen Drache/Tiger die Hälfte zurück.

import { newDeck } from '../cards.js';

export const DECKS = 8;
export const ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rank = (c) => ORDER.indexOf(c.r) + 1;

export function play(deck = newDeck(DECKS)) {
  const d = deck.slice();
  const dragon = d.pop();
  const tiger = d.pop();
  const a = rank(dragon);
  const b = rank(tiger);
  return { dragon, tiger, winner: a > b ? 'dragon' : b > a ? 'tiger' : 'tie' };
}

export function settle(bets, r) {
  const ret = {};
  let payout = 0;
  for (const [k, a] of Object.entries(bets)) {
    if (!a) continue;
    let x = 0;
    if (k === 'tie') x = r.winner === 'tie' ? a * 12 : 0;
    else x = r.winner === k ? a * 2 : r.winner === 'tie' ? Math.floor(a / 2) : 0;
    if (x) { ret[k] = x; payout += x; }
  }
  return { ret, payout };
}

const N = 52 * DECKS;
export const P_TIE = (13 * (4 * DECKS) * (4 * DECKS - 1)) / (N * (N - 1));
export const RTP = { dragon: (1 - P_TIE) + P_TIE * 0.5, tiger: (1 - P_TIE) + P_TIE * 0.5, tie: 12 * P_TIE };
