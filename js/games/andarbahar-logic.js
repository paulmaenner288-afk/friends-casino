// Andar Bahar: Eine Joker-Karte wird aufgedeckt, dann abwechselnd Karten auf Andar und Bahar gelegt
// (Andar zuerst). Wo zuerst eine Karte mit demselben Wert landet, gewinnt. Andar zahlt 0,9:1, Bahar 1:1.

import { newDeck } from '../cards.js';
import { C } from './odds.js';

export const PAYS = { andar: 0.9, bahar: 1 };

export function play(deck = newDeck(1)) {
  const d = deck.slice();
  const joker = d.pop();
  const andar = [];
  const bahar = [];
  for (let i = 0; d.length; i++) {
    const c = d.pop();
    (i % 2 === 0 ? andar : bahar).push(c);
    if (c.r === joker.r) return { joker, andar, bahar, winner: i % 2 === 0 ? 'andar' : 'bahar', dealt: i + 1 };
  }
  throw new Error('unmöglich');
}

export function settle(bets, r) {
  const ret = {};
  let payout = 0;
  for (const [k, a] of Object.entries(bets)) {
    if (!a || r.winner !== k) continue;
    ret[k] = a + Math.floor(a * PAYS[k] + 1e-7);
    payout += ret[k];
  }
  return { ret, payout };
}

/** P(Andar gewinnt): erste von 3 passenden Karten unter 51 an ungerader Stelle. */
export const P_ANDAR = (() => {
  let p = 0;
  for (let k = 1; k <= 49; k += 2) p += C(51 - k, 2) / C(51, 3);
  return p;
})();
export const RTP = { andar: P_ANDAR * (1 + PAYS.andar), bahar: (1 - P_ANDAR) * (1 + PAYS.bahar) };
