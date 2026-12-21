// Keno: Wähle 1 bis 10 aus 40 Zahlen, dann werden 10 Zahlen gezogen. Gewinn nach Treffern.

import { shuffle } from '../rng.js';
import { C } from './odds.js';

export const NUMBERS = 40;
export const DRAWN = 10;
export const MAX_PICKS = 10;

/** Faktor (Auszahlung inkl. Einsatz) je Anzahl Tipps und Treffer. */
export const PAYS = {
  1: { 1: 3.85 },
  2: { 1: 1.8, 2: 4.8 },
  3: { 1: 1, 2: 3, 3: 9.8 },
  4: { 2: 2.9, 3: 7, 4: 31 },
  5: { 2: 1.8, 3: 3.7, 4: 15, 5: 61 },
  6: { 2: 1, 3: 2.6, 4: 9.5, 5: 39, 6: 130 },
  7: { 3: 3.1, 4: 6.1, 5: 18, 6: 92, 7: 385 },
  8: { 3: 2, 4: 4.1, 5: 11, 6: 41, 7: 205, 8: 705 },
  9: { 3: 1, 4: 3.7, 5: 7.9, 6: 23, 7: 110, 8: 465, 9: 1550 },
  10: { 3: 1, 4: 2.1, 5: 5.6, 6: 14, 7: 42, 8: 210, 9: 710, 10: 2800 },
};

export function draw() {
  return shuffle(Array.from({ length: NUMBERS }, (_, i) => i + 1)).slice(0, DRAWN);
}

export function hits(picks, drawn) {
  const d = new Set(drawn);
  return picks.filter((n) => d.has(n)).length;
}

export const multFor = (picks, h) => (PAYS[picks] && PAYS[picks][h]) || 0;

export const hitChance = (p, h) => (C(p, h) * C(NUMBERS - p, DRAWN - h)) / C(NUMBERS, DRAWN);

export function rtp(p) {
  return Object.entries(PAYS[p]).reduce((s, [h, m]) => s + m * hitChance(p, Number(h)), 0);
}
