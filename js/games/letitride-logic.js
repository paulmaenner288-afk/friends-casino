// Let It Ride: drei gleiche Einsätze, drei eigene Karten und zwei Gemeinschaftskarten.
// Die ersten beiden Einsätze darfst du nacheinander zurücknehmen. Gewinn ab einem Zehnerpaar.

import { newDeck, RANK_NUM } from '../cards.js';
import { evaluate } from './poker-logic.js';

export const PAYS = [
  { cat: 9, name: 'Royal Flush', mult: 1000 },
  { cat: 8, name: 'Straight Flush', mult: 200 },
  { cat: 7, name: 'Vierling', mult: 50 },
  { cat: 6, name: 'Full House', mult: 11 },
  { cat: 5, name: 'Flush', mult: 8 },
  { cat: 4, name: 'Straße', mult: 5 },
  { cat: 3, name: 'Drilling', mult: 3 },
  { cat: 2, name: 'Zwei Paare', mult: 2 },
  { cat: 1, name: 'Paar Zehnen oder besser', mult: 1 },
];
export const RTP = 0.9649;

export function deal() {
  const deck = newDeck(1);
  const t = () => deck.pop();
  return { player: [t(), t(), t()], board: [t(), t()] };
}

/** Gewinn-Kategorie (0 = nichts) für 5 Karten. */
export function payCat(cards) {
  const e = evaluate(cards);
  const top = RANK_NUM[e.best[0].r];
  if (e.cat === 8) return { cat: top === 14 ? 9 : 8, e };
  if (e.cat === 1) return { cat: top >= 10 ? 1 : 0, e };
  return { cat: e.cat, e };
}

export const multFor = (cat) => (PAYS.find((p) => p.cat === cat) || { mult: 0 }).mult;

/** Auszahlung inkl. Einsätzen. riding = Anzahl der liegenden Einsätze (1–3). */
export function settle(round, unit, riding) {
  const r = payCat([...round.player, ...round.board]);
  const m = multFor(r.cat);
  return { payout: m ? unit * riding * (m + 1) : 0, cat: r.cat, name: r.e.name, best: r.e.best };
}
