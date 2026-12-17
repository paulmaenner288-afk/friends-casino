// Spielkarten: Deck, Werte und Darstellung als DOM-Element.

import { shuffle } from './rng.js';

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const RANK_NUM = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, J: 11, Q: 12, K: 13, A: 14 };

/** n gemischte 52er-Decks als ein Stapel. */
export function newDeck(decks = 1) {
  const cards = [];
  for (let d = 0; d < decks; d++) {
    for (const s of SUITS) for (const r of RANKS) cards.push({ r, s, id: `${r}${s}${d}` });
  }
  return shuffle(cards);
}

export const isRed = (c) => c.s === '♥' || c.s === '♦';

const FACE = { J: 'B', Q: 'D', K: 'K', A: 'A' }; // deutsche Bildkarten-Kürzel
export const rankLabel = (r) => FACE[r] || r;

/**
 * Karte als Element mit Vorder- und Rückseite (für Umdreh-Animation).
 * opts.hidden: Rückseite zeigen · opts.deal: Austeil-Animation · opts.delay: ms
 */
export function cardEl(card, opts = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  if (opts.small) el.classList.add('card--small');
  if (card) {
    el.dataset.id = card.id;
    if (isRed(card)) el.classList.add('card--red');
  }
  const front = document.createElement('div');
  front.className = 'card__face card__front';
  if (card) {
    const lbl = rankLabel(card.r);
    const center = ['J', 'Q', 'K'].includes(card.r)
      ? `<div class="card__royal"><span>${lbl}</span><i>${card.s}</i></div>`
      : `<div class="card__pip">${card.s}</div>`;
    front.innerHTML = `<div class="card__corner"><b>${lbl}</b><i>${card.s}</i></div>${center}<div class="card__corner card__corner--br"><b>${lbl}</b><i>${card.s}</i></div>`;
  }
  const back = document.createElement('div');
  back.className = 'card__face card__back';
  back.innerHTML = '<div class="card__backlogo">FC</div>';
  el.append(front, back);
  if (opts.hidden || !card) el.classList.add('is-hidden');
  if (opts.deal) {
    el.classList.add('is-dealing');
    el.style.animationDelay = `${opts.delay || 0}ms`;
    el.addEventListener('animationend', () => el.classList.remove('is-dealing'), { once: true });
  }
  return el;
}

/** Verdeckte Karte umdrehen (mit Animation). */
export function flipCard(el, card) {
  if (card && !el.dataset.id) {
    const fresh = cardEl(card);
    el.replaceChildren(...fresh.childNodes);
    el.dataset.id = card.id;
    el.classList.toggle('card--red', isRed(card));
  }
  el.classList.remove('is-hidden');
}
