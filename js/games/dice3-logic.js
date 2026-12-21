// Würfelspiele mit drei Würfeln: Sic Bo und Chuck-a-Luck. Quoten exakt über alle 216 Würfe.

import { randInt } from '../rng.js';

export const roll3 = (rand = randInt) => [rand(6) + 1, rand(6) + 1, rand(6) + 1];
const sum = (d) => d[0] + d[1] + d[2];
const isTriple = (d) => d[0] === d[1] && d[1] === d[2];
const countOf = (d, n) => d.filter((x) => x === n).length;

export const TOTAL_PAYS = { 4: 60, 5: 30, 6: 17, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 17, 16: 30, 17: 60 };

/** Sic-Bo-Wetten: Schlüssel → { label, odds (Text), ret(d) = Auszahlung inkl. Einsatz pro 1 Chip } */
export const SICBO = {};
SICBO.small = { label: 'Klein 4–10', odds: '1:1', ret: (d) => (!isTriple(d) && sum(d) <= 10 ? 2 : 0) };
SICBO.big = { label: 'Groß 11–17', odds: '1:1', ret: (d) => (!isTriple(d) && sum(d) >= 11 ? 2 : 0) };
SICBO.odd = { label: 'Ungerade', odds: '1:1', ret: (d) => (!isTriple(d) && sum(d) % 2 === 1 ? 2 : 0) };
SICBO.even = { label: 'Gerade', odds: '1:1', ret: (d) => (!isTriple(d) && sum(d) % 2 === 0 ? 2 : 0) };
SICBO.any3 = { label: 'Jeder Drilling', odds: '30:1', ret: (d) => (isTriple(d) ? 31 : 0) };
for (let t = 4; t <= 17; t++) SICBO[`t${t}`] = { label: `Summe ${t}`, odds: `${TOTAL_PAYS[t]}:1`, ret: (d) => (sum(d) === t ? TOTAL_PAYS[t] + 1 : 0) };
for (let n = 1; n <= 6; n++) {
  SICBO[`n${n}`] = { label: `Zahl ${n}`, odds: '1:1 · 2:1 · 3:1', ret: (d) => { const c = countOf(d, n); return c ? c + 1 : 0; } };
  SICBO[`d${n}`] = { label: `Pasch ${n}-${n}`, odds: '10:1', ret: (d) => (countOf(d, n) >= 2 ? 11 : 0) };
  SICBO[`tr${n}`] = { label: `Drilling ${n}`, odds: '180:1', ret: (d) => (countOf(d, n) === 3 ? 181 : 0) };
}

/** Chuck-a-Luck: auf eine Zahl setzen – 1× 1:1, 2× 2:1, 3× 10:1; dazu „Jeder Drilling“ 30:1. */
export const CHUCK = {};
for (let n = 1; n <= 6; n++) CHUCK[`n${n}`] = { label: String(n), odds: '1:1 · 2:1 · 10:1', ret: (d) => [0, 2, 3, 11][countOf(d, n)] };
CHUCK.any3 = { label: 'Drilling', odds: '30:1', ret: (d) => (isTriple(d) ? 31 : 0) };

export const ALL_ROLLS = (() => {
  const out = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) out.push([a, b, c]);
  return out;
})();

export const rtp = (bet) => ALL_ROLLS.reduce((s, d) => s + bet.ret(d), 0) / 216;

/** Wetten auswerten: bets { key: Einsatz } → { payout, wins: { key: Auszahlung } } */
export function settle(table, bets, dice) {
  let payout = 0;
  const wins = {};
  for (const [k, amount] of Object.entries(bets)) {
    const r = table[k] ? table[k].ret(dice) : 0;
    if (r > 0) { wins[k] = amount * r; payout += amount * r; }
  }
  return { payout, wins };
}
