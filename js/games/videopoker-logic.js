// Video-Poker „Jacks or Better“ (9/6): 5 Karten, beliebige halten, einmal nachziehen. Ein Deck pro Runde.

import { newDeck, RANK_NUM } from '../cards.js';
import { evaluate } from './poker-logic.js';

export const PAYTABLE = [
  { key: 'royal', name: 'Royal Flush', mult: 800 },
  { key: 'sflush', name: 'Straight Flush', mult: 50 },
  { key: 'quads', name: 'Vierling', mult: 25 },
  { key: 'full', name: 'Full House', mult: 9 },
  { key: 'flush', name: 'Flush', mult: 6 },
  { key: 'straight', name: 'Straße', mult: 4 },
  { key: 'trips', name: 'Drilling', mult: 3 },
  { key: 'twopair', name: 'Zwei Paare', mult: 2 },
  { key: 'jacks', name: 'Bubenpaar oder besser', mult: 1 },
];
export const PAY = Object.fromEntries(PAYTABLE.map((p) => [p.key, p]));
export const RTP = 0.9954;

/** Gewinnstufe einer 5-Karten-Hand oder null. */
export function rankHand(cards) {
  const e = evaluate(cards, false);
  const n = e.best.map((c) => RANK_NUM[c.r]);
  switch (e.cat) {
    case 8: return n[0] === 14 && n[1] === 13 ? 'royal' : 'sflush';
    case 7: return 'quads';
    case 6: return 'full';
    case 5: return 'flush';
    case 4: return 'straight';
    case 3: return 'trips';
    case 2: return 'twopair';
    case 1: return n[0] >= 11 ? 'jacks' : null;
    default: return null;
  }
}

export function deal() {
  const deck = newDeck(1);
  return { deck, hand: [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()] };
}

/** Nicht gehaltene Karten ersetzen. held: [true/false ×5] */
export function draw(round, held) {
  round.hand = round.hand.map((c, i) => (held[i] ? c : round.deck.pop()));
  return round.hand;
}

/** Einfache Halte-Empfehlung (Tipp-Knopf): behält Gewinnhände, Paare, 4er-Flush/Straße, hohe Karten. */
export function suggest(hand) {
  const r = rankHand(hand);
  const nums = hand.map((c) => RANK_NUM[c.r]);
  const all = [true, true, true, true, true];
  if (r && r !== 'jacks' && r !== 'twopair' && r !== 'trips') return all;
  const counts = {};
  nums.forEach((n) => { counts[n] = (counts[n] || 0) + 1; });
  if (r === 'trips' || r === 'twopair' || r === 'jacks' || Object.values(counts).some((c) => c >= 2)) {
    return nums.map((n) => counts[n] >= 2);
  }
  const suits = {};
  hand.forEach((c) => { suits[c.s] = (suits[c.s] || 0) + 1; });
  const fs = Object.keys(suits).find((s) => suits[s] >= 4);
  if (fs) return hand.map((c) => c.s === fs);
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  for (let lo = 1; lo <= 11; lo++) {
    const want = [lo, lo + 1, lo + 2, lo + 3].map((x) => (x === 1 ? 14 : x));
    if (want.every((x) => sorted.includes(x))) {
      const used = new Set();
      return nums.map((n) => (want.includes(n) && !used.has(n) ? (used.add(n), true) : false));
    }
  }
  const high = nums.map((n) => n >= 11);
  if (high.filter(Boolean).length <= 2) return high;
  // Drei oder mehr hohe Karten: die zwei niedrigsten davon halten (z. B. D-K statt K-A).
  const keep = nums.filter((n) => n >= 11).sort((a, b) => a - b).slice(0, 2);
  return nums.map((n) => { const k = keep.indexOf(n); if (k < 0) return false; keep.splice(k, 1); return true; });
}
