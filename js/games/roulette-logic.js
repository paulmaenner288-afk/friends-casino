// Europäisches Roulette (eine Null). Auf die Null verlieren alle Außenwetten.

import { randInt } from '../rng.js';

/** Reihenfolge der Fächer auf dem Kessel, im Uhrzeigersinn ab der Null. */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');

/** Gewinnfaktor (zusätzlich zum Einsatz) je Wettart. */
export const PAYS = { n: 35, red: 1, black: 1, even: 1, odd: 1, low: 1, high: 1, d1: 2, d2: 2, d3: 2, c1: 2, c2: 2, c3: 2 };

export const LABELS = {
  red: 'Rot', black: 'Schwarz', even: 'Gerade', odd: 'Ungerade', low: '1–18', high: '19–36',
  d1: '1. Dutzend', d2: '2. Dutzend', d3: '3. Dutzend', c1: '1. Kolonne', c2: '2. Kolonne', c3: '3. Kolonne',
};

export const betLabel = (key) => (key.startsWith('n') ? `Zahl ${key.slice(1)}` : LABELS[key]);
export const payOf = (key) => (key.startsWith('n') ? PAYS.n : PAYS[key]);

/** Gewinnt die Wette key bei Zahl n? */
export function covers(key, n) {
  if (key.startsWith('n')) return Number(key.slice(1)) === n;
  if (n === 0) return false;
  switch (key) {
    case 'red': return RED.has(n);
    case 'black': return !RED.has(n);
    case 'even': return n % 2 === 0;
    case 'odd': return n % 2 === 1;
    case 'low': return n <= 18;
    case 'high': return n >= 19;
    case 'd1': return n <= 12;
    case 'd2': return n >= 13 && n <= 24;
    case 'd3': return n >= 25;
    case 'c1': return n % 3 === 1;
    case 'c2': return n % 3 === 2;
    case 'c3': return n % 3 === 0;
    default: return false;
  }
}

/** Auszahlung (inkl. Einsätze der gewinnenden Wetten) für bets = { key: betrag }. */
export function settle(bets, n) {
  let total = 0;
  const winners = [];
  for (const [key, amount] of Object.entries(bets)) {
    if (amount > 0 && covers(key, n)) {
      const back = amount * (payOf(key) + 1);
      total += back;
      winners.push({ key, amount, back });
    }
  }
  return { total, winners };
}

/** Gezogene Zahl: jedes der 37 Fächer gleich wahrscheinlich. */
export const spinNumber = () => randInt(37);
