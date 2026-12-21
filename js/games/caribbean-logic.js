// Caribbean Stud Poker: 5 Karten gegen den Dealer. Ante setzen, dann mitgehen (Call = 2× Ante) oder passen.
// Der Dealer qualifiziert sich mit Ass-König oder besser. Ein Deck pro Runde.

import { newDeck, RANK_NUM } from '../cards.js';
import { evaluate } from './poker-logic.js';

export const CALL_PAYS = [1, 1, 2, 3, 4, 5, 7, 20, 50, 100]; // nach Kategorie, 9 = Royal Flush
export const RTP = 0.9478;

export function deal() {
  const deck = newDeck(1);
  const take = () => deck.pop();
  return { player: [take(), take(), take(), take(), take()], dealer: [take(), take(), take(), take(), take()] };
}

export function rate(cards) {
  const e = evaluate(cards);
  const royal = e.cat === 8 && RANK_NUM[e.best[0].r] === 14;
  return { ...e, cat10: royal ? 9 : e.cat };
}

export function qualifies(r) {
  if (r.cat > 0) return true;
  const n = r.best.map((c) => RANK_NUM[c.r]);
  return n[0] === 14 && n[1] === 13;
}

/** Empfehlung: mitgehen ab Paar oder mit Ass-König. */
export function shouldCall(cards) {
  const r = rate(cards);
  if (r.cat > 0) return true;
  const n = r.best.map((c) => RANK_NUM[c.r]);
  return n[0] === 14 && n[1] === 13;
}

/** → { payout (inkl. Einsätzen), result, me, de } ; call = 0 heißt gepasst. */
export function settle(round, ante, call) {
  const me = rate(round.player);
  const de = rate(round.dealer);
  if (!call) return { payout: 0, result: 'fold', me, de };
  if (!qualifies(de)) return { payout: ante * 2 + call, result: 'noqual', me, de };
  if (me.score > de.score) return { payout: ante * 2 + call + call * CALL_PAYS[me.cat10], result: 'win', me, de };
  if (me.score === de.score) return { payout: ante + call, result: 'push', me, de };
  return { payout: 0, result: 'lose', me, de };
}
