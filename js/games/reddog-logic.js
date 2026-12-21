// Red Dog: Zwei Karten werden aufgedeckt. Liegt die dritte dazwischen, gewinnst du – je enger, desto mehr.
// Ein Deck, jede Runde frisch. Ass hoch. Nach den ersten zwei Karten darfst du den Einsatz verdoppeln.

import { newDeck, RANK_NUM } from '../cards.js';

export const SPREAD_PAYS = { 1: 5, 2: 4, 3: 2 }; // ab 4: 1:1
export const TRIPS_PAYS = 11;
export const rank = (c) => RANK_NUM[c.r];
export const spreadPays = (s) => SPREAD_PAYS[s] || 1;

/** Erste Karten: → { a, b, kind: 'pair' | 'consecutive' | 'spread', spread } */
export function open(deck) {
  const a = deck.pop();
  const b = deck.pop();
  const d = Math.abs(rank(a) - rank(b));
  const kind = d === 0 ? 'pair' : d === 1 ? 'consecutive' : 'spread';
  return { a, b, kind, spread: d > 1 ? d - 1 : 0 };
}

/** Auszahlung inkl. Einsatz. stake = Einsatz inkl. Erhöhung. */
export function payout(o, third, stake) {
  if (o.kind === 'consecutive') return stake;
  if (o.kind === 'pair') return rank(third) === rank(o.a) ? stake * (TRIPS_PAYS + 1) : stake;
  const lo = Math.min(rank(o.a), rank(o.b));
  const hi = Math.max(rank(o.a), rank(o.b));
  const t = rank(third);
  return t > lo && t < hi ? stake * (spreadPays(o.spread) + 1) : 0;
}

export const RAISE_FROM = 7;

/** Exakte Quote pro Grundeinsatz, wenn ab Spread 7 erhöht wird. */
export function exactRtp(raiseFrom = RAISE_FROM) {
  const deck = newDeck(1);
  let sum = 0;
  let n = 0;
  for (let i = 0; i < 52; i++) for (let j = 0; j < 52; j++) {
    if (i === j) continue;
    for (let k = 0; k < 52; k++) {
      if (k === i || k === j) continue;
      const a = deck[i]; const b = deck[j];
      const d = Math.abs(rank(a) - rank(b));
      const o = { a, b, kind: d === 0 ? 'pair' : d === 1 ? 'consecutive' : 'spread', spread: d > 1 ? d - 1 : 0 };
      const stake = o.kind === 'spread' && o.spread >= raiseFrom ? 2 : 1;
      sum += payout(o, deck[k], stake) - stake + 1;
      n++;
    }
  }
  return sum / n;
}
