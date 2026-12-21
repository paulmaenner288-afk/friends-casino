// Glücksrad (Money Wheel): 50 Felder. Setze auf eine Zahl – sie zahlt so viel, wie draufsteht.
// Jede Zahl hat genau so viele Felder, dass die Quote 96 % beträgt; auf 2 Pech-Feldern verliert jede Wette.

import { randInt } from '../rng.js';

export const SEGMENTS = 50;
export const KINDS = [
  { key: 'x2', mult: 2, count: 24, color: '#2de2e6' },
  { key: 'x4', mult: 4, count: 12, color: '#39ff88' },
  { key: 'x8', mult: 8, count: 6, color: '#ffd23f' },
  { key: 'x16', mult: 16, count: 3, color: '#ff7a18' },
  { key: 'x24', mult: 24, count: 2, color: '#ff2bd6' },
  { key: 'x48', mult: 48, count: 1, color: '#b46bff' },
  { key: 'bust', mult: 0, count: 2, color: '#1c1c28' },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.key, k]));

/** Feste Reihenfolge der Felder: seltene Felder gleichmäßig verteilt. */
export const WHEEL = (() => {
  const out = new Array(SEGMENTS).fill(null);
  const order = [...KINDS].sort((a, b) => a.count - b.count);
  let shift = 0;
  for (const k of order) {
    for (let i = 0; i < k.count; i++) {
      let pos = Math.round(((i + 0.5) * SEGMENTS) / k.count + shift) % SEGMENTS;
      while (out[pos]) pos = (pos + 1) % SEGMENTS;
      out[pos] = k.key;
    }
    shift += 3.3;
  }
  return out;
})();

export const spin = (rand = randInt) => rand(SEGMENTS);
export const rtp = (key) => (KIND[key].mult * KIND[key].count) / SEGMENTS;
