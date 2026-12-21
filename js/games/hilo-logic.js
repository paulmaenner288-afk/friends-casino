// Hi-Lo: Ist die nächste Karte höher oder tiefer? Ass ist die niedrigste, König die höchste Karte.
// „Höher oder gleich“ / „Tiefer oder gleich“; jeder Tipp zahlt 99 % ÷ Chance. Karten aus einem vollen Deck.

import { randInt } from '../rng.js';
import { SUITS } from '../cards.js';

export const RTP = 0.99;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const value = (c) => RANKS.indexOf(c.r) + 1; // 1 … 13

let n = 0;
export function draw(rand = randInt) {
  const r = RANKS[rand(13)];
  const s = SUITS[rand(4)];
  return { r, s, id: `${r}${s}h${n++}` };
}

/** Chance für einen Tipp ('hi' = höher oder gleich, 'lo' = tiefer oder gleich). */
export function chance(card, dir) {
  const v = value(card);
  return dir === 'hi' ? (14 - v) / 13 : v / 13;
}

export const factor = (card, dir) => Math.floor((RTP / chance(card, dir)) * 1000) / 1000;

export function correct(card, next, dir) {
  return dir === 'hi' ? value(next) >= value(card) : value(next) <= value(card);
}
