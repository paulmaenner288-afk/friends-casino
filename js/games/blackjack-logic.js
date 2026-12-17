// Blackjack nach klassischen Regeln:
// 6 Decks, Dealer zieht bis 16 und steht ab 17 (auch Soft 17), Blackjack zahlt 3:2,
// Double Down auf die ersten zwei Karten (auch nach Split), Split bis zu 4 Hände,
// geteilte Asse bekommen je eine Karte, 21 nach Split zählt nicht als Blackjack.
// Der Dealer schaut bei Ass oder Zehnerwert nach Blackjack (Peek).

import { newDeck } from '../cards.js';

export const DECKS = 6;
export const RESHUFFLE_AT = 78; // neu mischen, wenn weniger als 25 % übrig sind
export const MAX_HANDS = 4;

export const points = (c) => (c.r === 'A' ? 11 : ['J', 'Q', 'K'].includes(c.r) ? 10 : Number(c.r));

/** Wert einer Hand → { total, soft } (soft = ein Ass zählt als 11). */
export function handValue(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += points(c);
    if (c.r === 'A') aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

export const isBlackjack = (hand) => hand.cards.length === 2 && !hand.fromSplit && handValue(hand.cards).total === 21;

export function newShoe() {
  return newDeck(DECKS);
}

function draw(r) {
  if (r.shoe.length === 0) r.shoe = newShoe();
  return r.shoe.pop();
}

function newHand(bet, cards = [], extra = {}) {
  return { cards, bet, doubled: false, fromSplit: false, splitAces: false, done: false, result: null, payout: 0, ...extra };
}

/** Neue Runde mit Einsatz bet. Der Einsatz ist bereits abgebucht. */
export function newRound(shoe, bet) {
  let reshuffled = false;
  if (!shoe || shoe.length < RESHUFFLE_AT) {
    shoe = newShoe();
    reshuffled = true;
  }
  const r = { shoe, bet, hands: [newHand(bet)], dealer: [], active: 0, phase: 'player', holeHidden: true, reshuffled };
  r.hands[0].cards.push(draw(r));
  r.dealer.push(draw(r));
  r.hands[0].cards.push(draw(r));
  r.dealer.push(draw(r));

  const dealerBJ = handValue(r.dealer).total === 21;
  const playerBJ = isBlackjack(r.hands[0]);
  r.peeked = ['A', '10', 'J', 'Q', 'K'].includes(r.dealer[0].r);
  if (dealerBJ || playerBJ) {
    r.hands[0].done = true;
    r.holeHidden = false;
    settle(r);
  }
  return r;
}

export const activeHand = (r) => r.hands[r.active];

export function canHit(r) {
  const h = activeHand(r);
  return r.phase === 'player' && h && !h.done && handValue(h.cards).total < 21;
}

export function canDouble(r, chips) {
  const h = activeHand(r);
  return r.phase === 'player' && h && !h.done && h.cards.length === 2 && !h.splitAces && chips >= h.bet;
}

export function canSplit(r, chips) {
  const h = activeHand(r);
  return r.phase === 'player' && h && !h.done && h.cards.length === 2 && !h.splitAces
    && points(h.cards[0]) === points(h.cards[1]) && r.hands.length < MAX_HANDS && chips >= h.bet;
}

export function hit(r) {
  if (!canHit(r)) return false;
  const h = activeHand(r);
  h.cards.push(draw(r));
  if (handValue(h.cards).total >= 21) h.done = true;
  advance(r);
  return true;
}

export function stand(r) {
  const h = activeHand(r);
  if (r.phase !== 'player' || !h || h.done) return false;
  h.done = true;
  advance(r);
  return true;
}

/** Verdoppeln: zusätzlicher Einsatz (vom Aufrufer abgebucht), genau eine Karte. */
export function double(r, chips) {
  if (!canDouble(r, chips)) return false;
  const h = activeHand(r);
  h.bet *= 2;
  h.doubled = true;
  h.cards.push(draw(r));
  h.done = true;
  advance(r);
  return true;
}

/** Teilen: zweiter Einsatz (vom Aufrufer abgebucht). */
export function split(r, chips) {
  if (!canSplit(r, chips)) return false;
  const h = activeHand(r);
  const aces = h.cards[0].r === 'A';
  const second = newHand(h.bet, [h.cards.pop()], { fromSplit: true, splitAces: aces });
  h.fromSplit = true;
  h.splitAces = aces;
  r.hands.splice(r.active + 1, 0, second);
  h.cards.push(draw(r));
  second.cards.push(draw(r));
  if (aces) {
    h.done = true;
    second.done = true;
  } else {
    if (handValue(h.cards).total === 21) h.done = true;
    if (handValue(second.cards).total === 21) second.done = true;
  }
  advance(r);
  return true;
}

function advance(r) {
  while (r.active < r.hands.length && r.hands[r.active].done) r.active++;
  if (r.active >= r.hands.length) {
    r.active = r.hands.length - 1;
    r.phase = 'dealer';
  }
}

export function revealHole(r) {
  r.holeHidden = false;
}

/** Muss der Dealer noch ziehen? Nicht, wenn alle Hände des Spielers verloren sind. */
export function dealerShouldDraw(r) {
  if (r.phase !== 'dealer') return false;
  const allBust = r.hands.every((h) => handValue(h.cards).total > 21);
  return !allBust && handValue(r.dealer).total < 17;
}

export function dealerDraw(r) {
  r.dealer.push(draw(r));
}

/** Dealer zu Ende spielen (ohne Animation). */
export function playDealer(r) {
  revealHole(r);
  while (dealerShouldDraw(r)) dealerDraw(r);
  settle(r);
}

/** Ergebnis und Auszahlung (inkl. Einsatz) jeder Hand. */
export function settle(r) {
  const d = handValue(r.dealer).total;
  const dealerBJ = r.dealer.length === 2 && d === 21;
  let total = 0;
  for (const h of r.hands) {
    const v = handValue(h.cards).total;
    const bj = isBlackjack(h);
    if (bj && !dealerBJ) { h.result = 'blackjack'; h.payout = Math.floor(h.bet * 2.5); }
    else if (bj && dealerBJ) { h.result = 'push'; h.payout = h.bet; }
    else if (dealerBJ) { h.result = 'lose'; h.payout = 0; }
    else if (v > 21) { h.result = 'bust'; h.payout = 0; }
    else if (d > 21 || v > d) { h.result = 'win'; h.payout = h.bet * 2; }
    else if (v === d) { h.result = 'push'; h.payout = h.bet; }
    else { h.result = 'lose'; h.payout = 0; }
    total += h.payout;
  }
  r.phase = 'done';
  r.holeHidden = false;
  r.payout = total;
  r.staked = r.hands.reduce((s, h) => s + h.bet, 0);
  return total;
}
