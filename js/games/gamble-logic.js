// Risiko-Spiele für Gewinne: Rot/Schwarz mit Karten und die Risikoleiter.
// Beide sind exakt fair: Die Trefferchance ist genau der Kehrwert der Auszahlung,
// die Auszahlungsquote also 100 % – das Risiko verändert nur die Streuung.

import { randInt } from '../rng.js';
import { SUITS, RANKS } from '../cards.js';

/** Höchstens bis zum 64-Fachen des Gewinns, mit dem man ins Risiko geht. */
export const GAMBLE_CAP = 64;

/** Stufen der Risikoleiter als Vielfache des Start-Gewinns (unten → oben). */
export const LADDER = [1, 2, 4, 8, 16, 32, 64];

let deckNo = 0;
/** Eine Karte aus einem frisch gemischten 52er-Deck (jede Karte 1/52). */
export function drawCard(rand = randInt) {
  const i = rand(52);
  return { r: RANKS[i % 13], s: SUITS[Math.floor(i / 13)], id: `g${deckNo++}` };
}

export const CHOICES = {
  red: { label: 'Rot', mult: 2 },
  black: { label: 'Schwarz', mult: 2 },
  '♥': { label: 'Herz', mult: 4 },
  '♦': { label: 'Karo', mult: 4 },
  '♠': { label: 'Pik', mult: 4 },
  '♣': { label: 'Kreuz', mult: 4 },
};

/** Karten-Risiko: Rot/Schwarz zahlt ×2 (Chance 1/2), die richtige Farbe ×4 (Chance 1/4). */
export function guessCard(choice, rand = randInt) {
  const c = CHOICES[choice];
  if (!c) throw new Error('guessCard: unbekannte Wahl');
  const card = drawCard(rand);
  const red = card.s === '♥' || card.s === '♦';
  const win = choice === 'red' ? red : choice === 'black' ? !red : card.s === choice;
  return { card, win, mult: c.mult };
}

/** Risikoleiter: um steps Stufen klettern (je Stufe ×2) mit Chance 1 / 2^steps, sonst alles weg. */
export function climb(steps, rand = randInt) {
  if (!(steps >= 1 && steps <= 3)) throw new Error('climb: 1 bis 3 Stufen');
  return { win: rand(2 ** steps) === 0 };
}

/** Darf man mit dem aktuellen Wert noch um mult erhöhen, ohne die Obergrenze zu reißen? */
export const canRaise = (value, start, mult) => value * mult <= start * GAMBLE_CAP;
