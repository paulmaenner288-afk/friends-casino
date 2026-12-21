// Craps: Pass Line, Don't Pass, Field und Free Odds. Zwei Würfel.

import { randInt } from '../rng.js';

export const roll2 = (rand = randInt) => [rand(6) + 1, rand(6) + 1];
export const POINTS = [4, 5, 6, 8, 9, 10];
export const ODDS_PAY = { 4: 2, 10: 2, 5: 1.5, 9: 1.5, 6: 1.2, 8: 1.2 };

/**
 * Einen Wurf auswerten. state: { point } (0 = Come-out). bets: { pass, dont, field, odds }.
 * → { point, res: { key: 'win' | 'lose' | 'push' }, payout, ret: { key: Auszahlung } }
 * Entschiedene Wetten verlassen den Tisch; die anderen bleiben liegen.
 */
export function resolve(state, bets, dice) {
  const s = dice[0] + dice[1];
  const p = state.point;
  const res = {};
  let point = p;
  if (p === 0) {
    if (s === 7 || s === 11) { res.pass = 'win'; res.dont = 'lose'; }
    else if (s === 2 || s === 3) { res.pass = 'lose'; res.dont = 'win'; }
    else if (s === 12) { res.pass = 'lose'; res.dont = 'push'; }
    else point = s;
  } else if (s === p) {
    res.pass = 'win'; res.dont = 'lose'; res.odds = 'win'; point = 0;
  } else if (s === 7) {
    res.pass = 'lose'; res.dont = 'win'; res.odds = 'lose'; point = 0;
  }
  if (s === 2) res.field = 'win2';
  else if (s === 12) res.field = 'win3';
  else if ([3, 4, 9, 10, 11].includes(s)) res.field = 'win';
  else res.field = 'lose';

  const ret = {};
  let payout = 0;
  for (const [k, outcome] of Object.entries(res)) {
    const a = bets[k] || 0;
    if (!a) { delete res[k]; continue; }
    let r = 0;
    if (outcome === 'win') r = k === 'odds' ? a + Math.floor(a * ODDS_PAY[p] + 1e-7) : a * 2;
    else if (outcome === 'win2') r = a * 3;
    else if (outcome === 'win3') r = a * 4;
    else if (outcome === 'push') r = a;
    ret[k] = r;
    payout += r;
  }
  return { point, res, ret, payout, sum: s };
}

const P2 = (s) => (6 - Math.abs(7 - s)) / 36;
export const RTP = {
  pass: 2 * (8 / 36 + POINTS.reduce((t, x) => t + P2(x) * (P2(x) / (P2(x) + 6 / 36)), 0)),
  dont: 2 * (3 / 36 + POINTS.reduce((t, x) => t + P2(x) * ((6 / 36) / (P2(x) + 6 / 36)), 0)) + 1 / 36,
  field: (2 * (P2(3) + P2(4) + P2(9) + P2(10) + P2(11)) + 3 * P2(2) + 4 * P2(12)),
  odds: 1,
};
