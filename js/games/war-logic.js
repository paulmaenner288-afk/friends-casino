// Casino War: deine Karte gegen die des Dealers, die höhere gewinnt (Ass hoch). 6 Decks, jede Runde frisch.
// Gleichstand: Aufgeben (halber Einsatz zurück) oder Krieg (Einsatz verdoppeln, je eine neue Karte nach 3 Brennkarten).
// Krieg gewonnen oder gleich: Erhöhung zahlt 1:1, Grundeinsatz zurück; bei erneutem Gleichstand zusätzlich 1:1 Bonus.

import { newDeck, RANK_NUM } from '../cards.js';

export const DECKS = 6;
export const TIE_PAYS = 10;
export const rank = (c) => RANK_NUM[c.r];

export const newShoe = () => newDeck(DECKS);

export function first(shoe) {
  const player = shoe.pop();
  const dealer = shoe.pop();
  const a = rank(player);
  const b = rank(dealer);
  return { player, dealer, result: a > b ? 'win' : b > a ? 'lose' : 'tie' };
}

export function war(shoe) {
  shoe.pop(); shoe.pop(); shoe.pop();
  const player = shoe.pop();
  const dealer = shoe.pop();
  const a = rank(player);
  const b = rank(dealer);
  return { player, dealer, result: a > b ? 'win' : b > a ? 'lose' : 'tie' };
}

/** Auszahlung inkl. Einsatz. bet = Grundeinsatz. */
export function payout(bet, firstResult, choice, warResult) {
  if (firstResult === 'win') return bet * 2;
  if (firstResult === 'lose') return 0;
  if (choice === 'surrender') return Math.floor(bet / 2);
  if (warResult === 'win') return bet * 3;
  if (warResult === 'tie') return bet * 4;
  return 0;
}

/** Exakte Quote (immer Krieg), bezogen auf den Grundeinsatz: 1 + erwarteter Nettogewinn. */
export function exactRtp() {
  const n = 52 * DECKS;
  const per = 4 * DECKS;
  const pTie = (13 * per * (per - 1)) / (n * (n - 1));
  const pWin = (1 - pTie) / 2;
  // nach einem Gleichstand: 2 Karten derselben Sorte fehlen
  const m = n - 2;
  const pTie2 = ((per - 2) * (per - 3) + 12 * per * (per - 1)) / (m * (m - 1));
  const pWin2 = (1 - pTie2) / 2;
  const netWar = pWin2 * 1 + pTie2 * 2 - pWin2 * 2;
  return { rtp: 1 + pTie * netWar, pTie, pWin, tieRtp: pTie * (TIE_PAYS + 1) };
}
