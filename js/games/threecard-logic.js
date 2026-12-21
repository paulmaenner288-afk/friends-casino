// Three Card Poker: Ante gegen den Dealer plus Pair-Plus-Wette. Ein Deck pro Runde.
// Dealer qualifiziert sich mit Dame hoch oder besser.

import { newDeck, RANK_NUM } from '../cards.js';

export const CATS = ['Höchste Karte', 'Paar', 'Flush', 'Straße', 'Drilling', 'Straight Flush'];
export const ANTE_BONUS = { 3: 1, 4: 4, 5: 5 };
export const PAIR_PLUS = { 1: 1, 2: 4, 3: 6, 4: 30, 5: 40 };
export const RTP = { ante: 0.9663, pairplus: 0.9768 };

/** 3-Karten-Wertung → { cat, score } */
export function rate3(cards) {
  const n = cards.map((c) => RANK_NUM[c.r]).sort((a, b) => b - a);
  const flush = cards[0].s === cards[1].s && cards[1].s === cards[2].s;
  let straightTop = 0;
  if (n[0] - n[1] === 1 && n[1] - n[2] === 1) straightTop = n[0];
  else if (n[0] === 14 && n[1] === 3 && n[2] === 2) straightTop = 3;
  let cat;
  let k = n;
  if (straightTop && flush) { cat = 5; k = [straightTop, 0, 0]; }
  else if (n[0] === n[2]) cat = 4;
  else if (straightTop) { cat = 3; k = [straightTop, 0, 0]; }
  else if (flush) cat = 2;
  else if (n[0] === n[1] || n[1] === n[2]) {
    cat = 1;
    const p = n[1];
    k = [p, n[0] === p ? n[2] : n[0], 0];
  } else cat = 0;
  return { cat, score: ((cat * 16 + k[0]) * 16 + k[1]) * 16 + k[2], name: CATS[cat] };
}

export const qualifies = (r) => r.cat > 0 || r.score >= ((0 * 16 + 12) * 16) * 16;

/** Mindesthand zum Mitgehen: Dame-6-4. */
export const shouldPlay = (cards) => rate3(cards).score >= ((12 * 16 + 6) * 16 + 4);

export function deal() {
  const deck = newDeck(1);
  return { player: [deck.pop(), deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop(), deck.pop()] };
}

/**
 * Abrechnung inkl. Einsätzen. ante, play (0 = gepasst), pp = Pair Plus.
 * → { payout, parts: { ante, play, bonus, pp }, dealerQual, result: 'win'|'lose'|'push'|'fold' }
 */
export function settle(round, ante, play, pp) {
  const me = rate3(round.player);
  const de = rate3(round.dealer);
  const parts = { ante: 0, play: 0, bonus: 0, pp: 0 };
  const dealerQual = qualifies(de);
  let result = 'fold';
  if (pp) parts.pp = PAIR_PLUS[me.cat] ? pp * (PAIR_PLUS[me.cat] + 1) : 0;
  if (play) {
    if (ANTE_BONUS[me.cat]) parts.bonus = ante * ANTE_BONUS[me.cat];
    if (!dealerQual) { parts.ante = ante * 2; parts.play = play; result = 'noqual'; }
    else if (me.score > de.score) { parts.ante = ante * 2; parts.play = play * 2; result = 'win'; }
    else if (me.score === de.score) { parts.ante = ante; parts.play = play; result = 'push'; }
    else result = 'lose';
  }
  return { payout: parts.ante + parts.play + parts.bonus + parts.pp, parts, me, de, dealerQual, result };
}

/** Exakte Pair-Plus-Quote über alle 22.100 Hände. */
export function pairPlusRtp() {
  const deck = newDeck(1);
  let s = 0;
  let n = 0;
  for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) for (let k = j + 1; k < 52; k++) {
    const c = rate3([deck[i], deck[j], deck[k]]).cat;
    s += PAIR_PLUS[c] ? PAIR_PLUS[c] + 1 : 0;
    n++;
  }
  return s / n;
}
