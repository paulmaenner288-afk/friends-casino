// Pai Gow Poker: 52 Karten + Joker. 7 Karten in eine Hand aus 5 und eine aus 2 aufteilen;
// die 5er-Hand muss stärker sein. Beide Hände gewinnen → 1:1 abzüglich 5 % Kommission,
// eine gewinnt → unentschieden, Gleichstand einer Hand („Copy“) gewinnt die Bank.
// Joker: zählt als Ass oder vervollständigt eine Straße / einen Flush.

import { newDeck, SUITS, RANKS, RANK_NUM } from '../cards.js';
import { randInt } from '../rng.js';
import { evaluate } from './poker-logic.js';

export const JOKER = { r: 'JK', s: '★', id: 'JOKER' };
export const isJoker = (c) => c.r === 'JK';
export const COMMISSION = 0.05;
export const RTP = 0.975;

export function newPaigowDeck() {
  const d = newDeck(1);
  d.splice(randInt(d.length + 1), 0, { ...JOKER });
  return d;
}

export function deal() {
  const deck = newPaigowDeck();
  const seven = () => Array.from({ length: 7 }, () => deck.pop());
  return { player: seven(), dealer: seven() };
}

const FULL = [];
for (const s of SUITS) for (const r of RANKS) FULL.push({ r, s, id: `${r}${s}x` });

/** 5-Karten-Wertung mit Joker. → { score, cat, name } */
export function rate5(cards) {
  const j = cards.findIndex(isJoker);
  if (j < 0) return evaluate(cards);
  const rest = cards.filter((_, i) => i !== j);
  let best = null;
  for (const s of SUITS) {
    const e = evaluate([...rest, { r: 'A', s, id: `A${s}j` }]);
    if (!best || e.score > best.score) best = e;
  }
  for (const c of FULL) {
    const e = evaluate([...rest, c]);
    if ((e.cat === 4 || e.cat === 5 || e.cat === 8) && e.score > best.score) best = e;
  }
  return best;
}

/** 2-Karten-Wertung (Joker = Ass). Paar schlägt jede höchste Karte. */
export function rate2(cards) {
  const n = cards.map((c) => (isJoker(c) ? 14 : RANK_NUM[c.r])).sort((a, b) => b - a);
  const pair = n[0] === n[1];
  return { pair, score: pair ? 1000 + n[0] : n[0] * 15 + n[1], name: pair ? 'Paar' : 'Höchste Karte' };
}

/** Ist die 5er-Hand stärker als die 2er-Hand? */
export function validSplit(high, low) {
  const h = rate5(high);
  const l = rate2(low);
  if (l.pair) {
    if (h.cat >= 2) return true;
    if (h.cat === 1) return Math.floor(h.score / 16 ** 4) % 16 > l.score - 1000;
    return false;
  }
  if (h.cat >= 1) return true;
  const top = Math.floor(h.score / 16 ** 4) % 16;
  const second = Math.floor(h.score / 16 ** 3) % 16;
  const ln = [Math.floor(l.score / 15), l.score % 15];
  return top > ln[0] || (top === ln[0] && second >= ln[1]);
}

const WEIGHT = [0, 2, 2.6, 3.5, 4.5, 5, 4, 7.5, 9];

function splitValue(high, low) {
  const h = rate5(high);
  const l = rate2(low);
  const top = Math.floor(h.score / 16 ** 4) % 16;
  const hv = WEIGHT[h.cat] + top / 100;
  const ln = l.pair ? [l.score - 1000, l.score - 1000] : [Math.floor(l.score / 15), l.score % 15];
  const lv = l.pair ? 1.6 + ln[0] / 30 : (ln[0] - 2) / 12 + ln[1] / 200;
  return hv + lv;
}

/** Alle gültigen Aufteilungen: [{ high, low }] */
export function splits(seven) {
  const out = [];
  for (let i = 0; i < 7; i++) for (let k = i + 1; k < 7; k++) {
    const low = [seven[i], seven[k]];
    const high = seven.filter((_, x) => x !== i && x !== k);
    if (validSplit(high, low)) out.push({ high, low });
  }
  return out;
}

/** Hausweg: die gültige Aufteilung mit dem besten Gesamtwert. */
export function houseWay(seven) {
  let best = null;
  let bv = -1;
  for (const s of splits(seven)) {
    const v = splitValue(s.high, s.low);
    if (v > bv) { bv = v; best = s; }
  }
  return best;
}

/** Vergleich: → { high: 'win'|'lose', low: 'win'|'lose', result: 'win'|'push'|'lose', payout } */
export function settle(player, dealer, bet) {
  const hp = rate5(player.high).score;
  const hd = rate5(dealer.high).score;
  const lp = rate2(player.low).score;
  const ld = rate2(dealer.low).score;
  const high = hp > hd ? 'win' : 'lose';
  const low = lp > ld ? 'win' : 'lose';
  const result = high === 'win' && low === 'win' ? 'win' : high === 'lose' && low === 'lose' ? 'lose' : 'push';
  const payout = result === 'win' ? bet + Math.floor(bet * (1 - COMMISSION) + 1e-7) : result === 'push' ? bet : 0;
  return { high, low, result, payout };
}
