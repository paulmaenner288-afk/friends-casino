// Spielautomat: 5 Walzen × 3 Reihen, 10 Gewinnlinien.
// Reine Logik ohne Oberfläche – testbar und nachrechenbar.

import { randInt } from '../rng.js';

export const SYMBOLS = ['cherry', 'lemon', 'bell', 'star', 'diamond', 'seven', 'wild'];

export const SYMBOL_NAMES = {
  cherry: 'Kirsche', lemon: 'Zitrone', bell: 'Glocke', star: 'Stern',
  diamond: 'Diamant', seven: '7er', wild: 'Wild',
};

/** Auszahlung als Vielfaches des Linieneinsatzes für 3 / 4 / 5 gleiche von links. */
export const PAYTABLE = {
  cherry: { 3: 4, 4: 10, 5: 30 },
  lemon: { 3: 4, 4: 12, 5: 40 },
  bell: { 3: 6, 4: 18, 5: 60 },
  star: { 3: 10, 4: 30, 5: 100 },
  diamond: { 3: 20, 4: 70, 5: 250 },
  seven: { 3: 40, 4: 150, 5: 1000 },
  wild: { 3: 60, 4: 300, 5: 2500 },
};
// Exakte Auszahlungsquote mit diesen Werten: 96,1 % (siehe exactRTP und tests/).

/** Häufigkeit der Symbole auf jedem Walzenband (32 Felder). */
export const REEL_COUNTS = { cherry: 7, lemon: 7, bell: 6, star: 5, diamond: 3, seven: 2, wild: 2 };

/** Gewinnlinien: Reihe (0 oben, 1 Mitte, 2 unten) je Walze. */
export const LINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 2, 1, 0, 1],
];

export const LINE_COLORS = ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#ff7a18',
  '#b46bff', '#ff3864', '#00b3ff', '#c6ff00', '#ff9ef5'];

export const BETS = [10, 50, 100, 500, 1000];

// Festes Walzenband pro Walze: die Symbole werden mit einem festen Startwert verteilt,
// damit das Band immer gleich aussieht (wie bei einem echten Automaten).
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function buildStrips() {
  const strips = [];
  for (let reel = 0; reel < 5; reel++) {
    const strip = [];
    for (const sym of SYMBOLS) for (let i = 0; i < REEL_COUNTS[sym]; i++) strip.push(sym);
    const r = seeded(7919 * (reel + 1));
    for (let i = strip.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [strip[i], strip[j]] = [strip[j], strip[i]];
    }
    strips.push(strip);
  }
  return strips;
}

export const STRIPS = buildStrips();

/** Zufällige Stopps (eine Position pro Walze) → 3×5-Raster grid[reihe][walze]. */
export function spinGrid(rand = randInt) {
  const stops = STRIPS.map((s) => rand(s.length));
  return gridFromStops(stops);
}

export function gridFromStops(stops) {
  const grid = [[], [], []];
  stops.forEach((stop, reel) => {
    const strip = STRIPS[reel];
    for (let row = 0; row < 3; row++) grid[row][reel] = strip[(stop + row) % strip.length];
  });
  return grid;
}

/** Bewertung einer Linie (5 Symbole) → { mult, symbol, count } oder null. */
export function lineResult(syms) {
  let best = null;
  let w = 0;
  while (w < 5 && syms[w] === 'wild') w++;
  if (w >= 3) best = { mult: PAYTABLE.wild[w], symbol: 'wild', count: w };
  const target = syms.find((s) => s !== 'wild');
  if (target) {
    let c = 0;
    while (c < 5 && (syms[c] === target || syms[c] === 'wild')) c++;
    if (c >= 3 && (!best || PAYTABLE[target][c] > best.mult)) best = { mult: PAYTABLE[target][c], symbol: target, count: c };
  }
  return best;
}

/** Gesamtauswertung eines Rasters bei Gesamteinsatz bet. */
export function evaluate(grid, bet) {
  const lineBet = bet / LINES.length;
  const wins = [];
  let total = 0;
  let jackpot = false;
  LINES.forEach((rows, li) => {
    const syms = rows.map((row, reel) => grid[row][reel]);
    const r = lineResult(syms);
    if (r) {
      const amount = Math.round(r.mult * lineBet);
      total += amount;
      if (r.symbol === 'seven' && r.count === 5) jackpot = true;
      if (r.symbol === 'wild' && r.count === 5) jackpot = true;
      wins.push({ line: li, ...r, amount, cells: rows.slice(0, r.count).map((row, reel) => [row, reel]) });
    }
  });
  const ratio = total / bet;
  const tier = jackpot ? 'jackpot' : ratio >= 30 ? 'mega' : ratio >= 10 ? 'big' : total > 0 ? 'win' : 'none';
  return { wins, total, tier, jackpot };
}

/**
 * Exakte Auszahlungsquote (RTP): Jede Linie sieht auf jeder Walze ein Symbol mit der
 * Häufigkeit des Walzenbands, die Walzen sind unabhängig. Da alle Linien gleich verteilt
 * sind, ist die Quote = Erwartungswert einer Linie in Linieneinsätzen.
 */
export function exactRTP() {
  const probs = STRIPS.map((strip) => {
    const p = {};
    for (const s of SYMBOLS) p[s] = strip.filter((x) => x === s).length / strip.length;
    return p;
  });
  let ev = 0;
  let hit = 0;
  const syms = [];
  const rec = (reel, prob) => {
    if (reel === 5) {
      const r = lineResult(syms);
      if (r) { ev += prob * r.mult; hit += prob; }
      return;
    }
    for (const s of SYMBOLS) {
      const p = probs[reel][s];
      if (p === 0) continue;
      syms[reel] = s;
      rec(reel + 1, prob * p);
    }
  };
  rec(0, 1);
  return { rtp: ev, lineHit: hit };
}
