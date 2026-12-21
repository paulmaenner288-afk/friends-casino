// Bingo (75 Kugeln): Karte 5×5 mit freiem Mittelfeld, 35 Kugeln werden gezogen.
// Gewinn nach vollständigen Reihen (waagrecht, senkrecht, diagonal). Quote exakt berechnet.

import { shuffle } from '../rng.js';
import { C } from './odds.js';

export const BALLS = 75;
export const DRAWN = 35;
export const LETTERS = ['B', 'I', 'N', 'G', 'O'];
/** Faktor nach Anzahl der Reihen (5 und mehr zählen als 5). */
export const PAYS = { 1: 2, 2: 8, 3: 25, 4: 80, 5: 400 };

export const LINES = (() => {
  const out = [];
  for (let r = 0; r < 5; r++) out.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) out.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  out.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  return out;
})();

/** Karte: 25 Felder (Index r*5+c), Spalte c hat Zahlen 15c+1 … 15c+15; Feld 12 = frei (0). */
export function card() {
  const cols = LETTERS.map((_, c) => shuffle(Array.from({ length: 15 }, (_, i) => c * 15 + i + 1)).slice(0, 5));
  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) cells.push(r === 2 && c === 2 ? 0 : cols[c][r]);
  return cells;
}

export const draw = () => shuffle(Array.from({ length: BALLS }, (_, i) => i + 1)).slice(0, DRAWN);

export function score(cells, drawn) {
  const d = new Set(drawn);
  const marked = cells.map((n) => n === 0 || d.has(n));
  const lines = LINES.filter((l) => l.every((i) => marked[i]));
  return { marked, lines, count: lines.length };
}

export const multFor = (count) => PAYS[Math.min(5, count)] || 0;

let cache = null;
/** Exakte Verteilung der Reihenzahl: über alle 2^24 Markierungsmuster. */
export function lineDistribution() {
  if (cache) return cache;
  const masks = LINES.map((l) => l.reduce((m, i) => m | (1 << i), 0));
  const cnt = Array.from({ length: 25 }, () => new Float64Array(13));
  for (let s = 0; s < 1 << 24; s++) {
    const m = (s & 0xfff) | ((s >>> 12) << 13) | (1 << 12);
    let L = 0;
    for (let i = 0; i < 12; i++) if ((m & masks[i]) === masks[i]) L++;
    let x = s - ((s >>> 1) & 0x55555555);
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    const j = (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
    cnt[j][L]++;
  }
  const P = new Float64Array(13);
  for (let j = 0; j <= 24; j++) {
    const pj = (C(24, j) * C(BALLS - 24, DRAWN - j)) / C(BALLS, DRAWN);
    const tot = C(24, j);
    for (let L = 0; L <= 12; L++) P[L] += (pj * cnt[j][L]) / tot;
  }
  cache = Array.from(P);
  return cache;
}

export function rtp() {
  return lineDistribution().reduce((s, p, L) => s + p * multFor(L), 0);
}
