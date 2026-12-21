// Spielautomaten-Logik für alle Automaten aus slot-machines.js: Walzenbänder, Auswertung,
// Scatter, Freispiele mit ihren Spezialfunktionen. Reine Logik ohne Oberfläche –
// testbar und exakt nachrechenbar (exactStats zählt jede Walzenstellung durch).

import { randInt } from '../rng.js';
import { MACHINES, MAX_FREE_SPINS, UPGRADE_SEGMENTS, LINES_10 } from './slot-machines.js';

export * from './slot-machines.js';

export const machine = (id) => MACHINES[id] || null;

// ---------------------------------------------------------------- Walzenbänder

// Festes Band pro Walze: die Symbole werden mit festem Startwert verteilt, damit das Band
// immer gleich aussieht (wie bei einem echten Automaten). Gezogen wird nur der Stopp.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function buildStrip(m, counts, seed) {
  const strip = [];
  for (const [sym, n] of Object.entries(counts)) for (let i = 0; i < n; i++) strip.push(sym);
  const r = seeded(seed);
  for (let i = strip.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [strip[i], strip[j]] = [strip[j], strip[i]];
  }
  // Scatter nie zweimal im selben Fenster: pro Walze ist höchstens einer zu sehen.
  const L = strip.length;
  for (let guard = 0; guard < 500; guard++) {
    const pos = [];
    strip.forEach((s, i) => { if (s === m.scatter) pos.push(i); });
    let bad = -1;
    for (const i of pos) for (const j of pos) if (i !== j && (j - i + L) % L < m.rows) bad = j;
    if (bad < 0) break;
    let k;
    do k = Math.floor(r() * L); while (strip[k] === m.scatter);
    [strip[bad], strip[k]] = [strip[k], strip[bad]];
  }
  return strip;
}

const stripCache = new Map();
/** Walzenbänder eines Automaten. mode: 'base' (Grundspiel) | 'free' (Freispiele). */
export function strips(m, mode = 'base') {
  const key = `${m.id}:${mode}`;
  if (!stripCache.has(key)) {
    stripCache.set(key, m[mode].map((counts, reel) => buildStrip(m, counts, m.seed * (reel + 1) + (mode === 'free' ? 7777 : 0))));
  }
  return stripCache.get(key);
}

/** Zufällige Stopps (eine Position pro Walze) → Raster grid[reihe][walze]. */
export function spin(m, mode = 'base', rand = randInt) {
  return gridFromStops(m, mode, strips(m, mode).map((s) => rand(s.length)));
}

export function gridFromStops(m, mode, stops) {
  const S = strips(m, mode);
  const grid = Array.from({ length: m.rows }, () => []);
  stops.forEach((stop, reel) => {
    const strip = S[reel];
    for (let row = 0; row < m.rows; row++) grid[row][reel] = strip[(stop + row) % strip.length];
  });
  return grid;
}

/** Alle Symbole, die auf den Walzen eines Modus vorkommen. */
export function symbolsOf(m, mode = 'base') {
  const set = new Set();
  for (const c of m[mode]) for (const s of Object.keys(c)) set.add(s);
  return [...set];
}

export const isWild = (m, s) => m.wilds[s] !== undefined;

// ---------------------------------------------------------------- Bausteine der Auswertung

const LR = { mult: 0, symbol: null, count: 0 };

/**
 * Eine Gewinnlinie: gleiche Symbole von links, Wild ersetzt alles außer Scatter.
 * Liefert das Vielfache des Linieneinsatzes (0 = kein Gewinn) und füllt LR.
 */
function lineCore(m, grid, rows) {
  const n = rows.length;
  let w = 0;
  while (w < n && m.wilds[grid[rows[w]][w]] !== undefined) w++;
  let mult = 0;
  let symbol = null;
  let count = 0;
  if (w > 0) {
    const wk = grid[rows[0]][0];
    const p = m.pays[wk] && m.pays[wk][w];
    if (p) { mult = p; symbol = wk; count = w; }
  }
  if (w < n) {
    const target = grid[rows[w]][w];
    const tp = m.pays[target];
    if (tp) {
      let c = w + 1;
      while (c < n) {
        const s = grid[rows[c]][c];
        if (s === target || m.wilds[s] !== undefined) c++; else break;
      }
      const p = tp[c];
      if (p && p > mult) { mult = p; symbol = target; count = c; }
    }
  }
  LR.mult = mult;
  LR.symbol = symbol;
  LR.count = count;
  return mult;
}

/** Linienauswertung für eine Folge von Symbolen (für Tests und Erklärungen). */
export function lineResult(m, syms) {
  const grid = [syms];
  const mult = lineCore(m, grid, syms.map(() => 0));
  return mult ? { mult, symbol: LR.symbol, count: LR.count } : null;
}

const WR = { count: 0, ways: 0 };
/**
 * 243 Wege: Symbol auf aufeinanderfolgenden Walzen ab Walze 1, egal in welcher Reihe.
 * Jede Fundstelle zählt als ein Weg, ein Wild mit Multiplikator als so viele Wege.
 * Liefert den Gewinn in Münzen (0 = kein Gewinn) und füllt WR.
 */
function waysCore(m, grid, sym) {
  let ways = 1;
  let n = 0;
  for (let r = 0; r < m.reels; r++) {
    let k = 0;
    for (let row = 0; row < m.rows; row++) {
      const s = grid[row][r];
      if (s === sym) k += 1;
      else {
        const wm = m.wilds[s];
        if (wm !== undefined) k += wm;
      }
    }
    if (k === 0) break;
    ways *= k;
    n++;
  }
  const p = m.pays[sym][n];
  WR.count = n;
  WR.ways = ways;
  return p ? p * ways : 0;
}

function scatterCount(m, grid) {
  let c = 0;
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) if (grid[row][r] === m.scatter) c++;
  return c;
}

function coinSum(m, grid) {
  if (!m.coinValues) return 0;
  let v = 0;
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) v += m.coinValues[grid[row][r]] || 0;
  return v;
}

const minCache = new Map();
function minCount(m, sym) {
  const k = m.id + ':' + sym;
  let v = minCache.get(k);
  if (v === undefined) { v = Math.max(m.expandMin || 0, Math.min(...Object.keys(m.pays[sym]).map(Number))); minCache.set(k, v); }
  return v;
}

/** Spezialsymbol (Piratenschatz): auf wie vielen Walzen liegt es, und was zahlt es ausgebreitet? */
const EX = { reels: 0 };
function expandCore(m, grid, sym) {
  let n = 0;
  for (let r = 0; r < m.reels; r++) {
    for (let row = 0; row < m.rows; row++) if (grid[row][r] === sym) { n++; break; }
  }
  EX.reels = n;
  const p = n >= minCount(m, sym) ? m.pays[sym][n] : 0;
  return p ? p * m.lines.length : 0; // in Linieneinsätzen
}

// ---------------------------------------------------------------- Neue Systeme

/** Überall-Gewinne: Gewinn nach Anzahl gleicher Symbole irgendwo im Fenster (höchste Stufe ≤ Anzahl). */
const payCache = new Map();
function anywherePays(m) {
  let t = payCache.get(m.id);
  if (!t) {
    t = {};
    const cells = m.reels * m.rows;
    for (const sym of Object.keys(m.pays)) {
      const arr = new Array(cells + 1).fill(0);
      let cur = 0;
      for (let n = 0; n <= cells; n++) { if (m.pays[sym][n]) cur = m.pays[sym][n]; arr[n] = cur; }
      t[sym] = arr;
    }
    payCache.set(m.id, t);
  }
  return t;
}
const CNT = new Map();
function anywhereTotal(m, grid) {
  const t = anywherePays(m);
  CNT.clear();
  for (let row = 0; row < m.rows; row++) {
    for (let r = 0; r < m.reels; r++) { const s = grid[row][r]; CNT.set(s, (CNT.get(s) || 0) + 1); }
  }
  let w = 0;
  for (const [s, n] of CNT) { const a = t[s]; if (a) w += a[n]; }
  return w;
}
export const anywherePay = (m, sym, n) => anywherePays(m)[sym][Math.min(n, m.reels * m.rows)];

/** Summe der Multiplikator-Sterne im Fenster (0 = keiner). */
function multSum(m, grid) {
  if (!m.multValues) return 0;
  let v = 0;
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) v += m.multValues[grid[row][r]] || 0;
  return v;
}

/** Wachsende Wilds: jede Walze mit einem Wild wird ganz zum Wild. → Raster (Puffer) + Walzen */
const bufs = new Map();
function buffer(m, key) {
  const k = m.id + key;
  let b = bufs.get(k);
  if (!b) { b = Array.from({ length: m.rows }, () => new Array(m.reels)); bufs.set(k, b); }
  return b;
}
const XW = { reels: [] };
function expandWilds(m, grid) {
  const g = buffer(m, ':xw');
  XW.reels = [];
  for (let r = 0; r < m.reels; r++) {
    let wild = null;
    for (let row = 0; row < m.rows; row++) if (m.wilds[grid[row][r]] !== undefined) { wild = grid[row][r]; break; }
    if (wild) XW.reels.push(r);
    for (let row = 0; row < m.rows; row++) g[row][r] = wild || grid[row][r];
  }
  return g;
}

/** Spiegelbild (Walzen von rechts nach links) für Gewinne in beide Richtungen. */
function mirror(m, grid) {
  const g = buffer(m, ':mir');
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) g[row][r] = grid[row][m.reels - 1 - r];
  return g;
}
const revCache = new Map();
const revLines = (m) => { let v = revCache.get(m.id); if (!v) { v = m.lines.map((l) => [...l].reverse()); revCache.set(m.id, v); } return v; };

/** Linien eines Rasters zusammenzählen (in Linieneinsätzen), bei bothWays auch von rechts. */
function linesTotal(m, grid) {
  let w = 0;
  const L = m.lines;
  if (!m.bothWays) { for (let li = 0; li < L.length; li++) w += lineCore(m, grid, L[li]); return w; }
  const mg = mirror(m, grid);
  const RL = revLines(m);
  for (let li = 0; li < L.length; li++) {
    w += lineCore(m, grid, L[li]);
    if (LR.count === m.reels) continue;
    w += lineCore(m, mg, RL[li]);
  }
  return w;
}

/** Mystery-Symbole: alle verwandeln sich in dasselbe Symbol. */
export function hasMystery(m, grid) {
  if (!m.mystery) return false;
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) if (grid[row][r] === m.mystery) return true;
  return false;
}
function revealWith(m, grid, sym, out) {
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) { const s = grid[row][r]; out[row][r] = s === m.mystery ? sym : s; }
  return out;
}
/** Mystery aufdecken: zufälliges Symbol aus dem Pool des Modus. → { grid, mystery: { symbol, cells } | null } */
export function reveal(m, grid, mode = 'base', rand = randInt) {
  if (!hasMystery(m, grid)) return { grid, mystery: null };
  const pool = m.mysteryPool[mode];
  const symbol = pool[rand(pool.length)];
  const cells = [];
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) if (grid[row][r] === m.mystery) cells.push([row, r]);
  return { grid: revealWith(m, grid, symbol, Array.from({ length: m.rows }, () => new Array(m.reels))), mystery: { symbol, cells } };
}

const linesOrCoins = (m) => (m.ways || m.anywhere ? m.coins : m.lines.length);

/**
 * Schnelle Bewertung in Vielfachen des Gesamteinsatzes, ohne Details.
 * out.w = Gewinn (bei „collect“ ohne Multiplikator), out.c = Anzahl Scatter.
 */
function scoreInto(m, grid, mode, out) {
  if (m.mystery && hasMystery(m, grid)) {
    const pool = m.mysteryPool[mode];
    const g = buffer(m, ':my');
    let w = 0;
    for (const p of pool) { scoreCore(m, revealWith(m, grid, p, g), mode, out); w += out.w; }
    out.w = w / pool.length;
    return out;
  }
  return scoreCore(m, grid, mode, out);
}

function scoreCore(m, grid, mode, out) {
  const F = m.feature;
  const free = mode === 'free';
  const unit = linesOrCoins(m);
  const c = scatterCount(m, grid);
  const g = free && F.type === 'expandwild' ? expandWilds(m, grid) : grid;
  let w = 0;
  if (m.ways) {
    for (const sym in m.pays) w += waysCore(m, g, sym);
  } else if (m.anywhere) {
    w = anywhereTotal(m, g);
  } else {
    w = linesTotal(m, g);
  }
  w /= unit;
  if (free && F.lineMult) w *= F.lineMult;
  if (free && F.type === 'multsum' && w > 0) { const k = multSum(m, g); if (k) w *= k; }
  if (!(free && F.type === 'collect') && m.scatterPays[c]) w += m.scatterPays[c];
  if (free && F.type === 'coins') w += coinSum(m, g);
  out.w = w;
  out.c = c;
  return out;
}

// ---------------------------------------------------------------- Glücksmuster (Freispiele)

/** Mögliche Glücksmuster: die Gewinnlinien des Automaten (Automaten ohne Linien nutzen die 10 Standardlinien). */
export const patterns = (m) => m.lines || LINES_10;

/**
 * Wie viele gleiche Symbole liegen von links auf dem Muster? Wild zählt mit, Scatter und
 * Sondersymbole (Münzen, Sterne) nie. Ab 3 gilt das Muster als getroffen, sonst 0.
 */
export function patternCount(m, grid, rows) {
  let target = null;
  let n = 0;
  for (let r = 0; r < rows.length; r++) {
    const s = grid[rows[r]][r];
    if (m.wilds[s] === undefined) {
      if (!m.pays[s] || (target !== null && s !== target)) break;
      target = s;
    }
    n++;
  }
  return n >= 3 ? n : 0;
}

/** Multiplikator beim nächsten Treffer: erster Treffer ×2, dann ×3, ×4 … */
export const luckyNext = (fs) => (fs && fs.hits ? fs.hits : 0) + 2;

// ---------------------------------------------------------------- Auswertung mit Details

/**
 * Gesamtauswertung eines Rasters bei Gesamteinsatz bet.
 * mode 'free' wertet einen Freispiel-Spin aus; fs ist dann der Freispiel-Zustand.
 */
export function evaluate(m, raw, bet, mode = 'base', fs = null) {
  const F = m.feature;
  const free = mode === 'free';
  let grid = raw;
  let wildReels = [];
  if (free && F.type === 'expandwild') {
    const g = expandWilds(m, raw);
    wildReels = XW.reels.slice();
    grid = g.map((row) => row.slice());
  }
  const wins = [];
  const scatterCells = [];
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) if (raw[row][r] === m.scatter) scatterCells.push([row, r]);
  const sc = scatterCells.length;

  let mult = 1;
  let multAdd = 0;
  if (free && F.type === 'collect') {
    multAdd = sc;
    mult = (fs ? fs.mult : 1) + multAdd;
  }
  if (free && F.lineMult) mult = F.lineMult;
  const multCells = [];
  let multTotal = 0;
  if (free && F.type === 'multsum') {
    for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) {
      const v = m.multValues[grid[row][r]];
      if (v) { multCells.push({ cell: [row, r], value: v }); multTotal += v; }
    }
    if (multTotal) mult = multTotal;
  }

  let lineTotal = 0;
  if (m.ways) {
    const coin = bet / m.coins;
    for (const sym of Object.keys(m.pays)) {
      const v = waysCore(m, grid, sym);
      if (!v) continue;
      const cells = [];
      for (let r = 0; r < WR.count; r++) {
        for (let row = 0; row < m.rows; row++) {
          const s = grid[row][r];
          if (s === sym || isWild(m, s)) cells.push([row, r]);
        }
      }
      const amount = Math.round(v * coin * mult);
      lineTotal += amount;
      wins.push({ symbol: sym, count: WR.count, ways: WR.ways, amount, cells });
    }
} else if (m.anywhere) {
  const coin = bet / m.coins;
  const counts = {};
  for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) (counts[grid[row][r]] ||= []).push([row, r]);
  for (const sym of Object.keys(m.pays)) {
    const cells = counts[sym] || [];
    const v = cells.length ? anywherePay(m, sym, cells.length) : 0;
    if (!v) continue;
    const amount = Math.round(v * coin * mult);
    lineTotal += amount;
    wins.push({ symbol: sym, count: cells.length, anywhere: true, amount, cells });
  }
} else {
  const lineBet = bet / m.lines.length;
  const mg = m.bothWays ? mirror(m, grid) : null;
  const RL = m.bothWays ? revLines(m) : null;
  m.lines.forEach((rows, li) => {
    const x = lineCore(m, grid, rows);
    const full = LR.count === m.reels;
    if (x) {
      const amount = Math.round(x * lineBet * mult);
      lineTotal += amount;
      wins.push({ line: li, symbol: LR.symbol, count: LR.count, mult: x, amount, cells: rows.slice(0, LR.count).map((row, reel) => [row, reel]) });
    }
    if (!m.bothWays || full) return;
    const y = lineCore(m, mg, RL[li]);
    if (!y) return;
    const amount = Math.round(y * lineBet * mult);
    lineTotal += amount;
    const n = LR.count;
    wins.push({ line: li, rtl: true, symbol: LR.symbol, count: n, mult: y, amount, cells: Array.from({ length: n }, (_, i) => [rows[m.reels - 1 - i], m.reels - 1 - i]) });
  });
}

  const scatterPay = !(free && F.type === 'collect') && m.scatterPays[sc] ? m.scatterPays[sc] * bet : 0;

  const coins = [];
  let coinTotal = 0;
  if (free && F.type === 'coins') {
    for (let row = 0; row < m.rows; row++) {
      for (let r = 0; r < m.reels; r++) {
        const v = m.coinValues[grid[row][r]];
        if (v) { coins.push({ cell: [row, r], value: v, amount: v * bet }); coinTotal += v * bet; }
      }
    }
  }

  let expanded = null;
  if (free && F.type === 'expand' && fs && fs.special) {
    const value = expandCore(m, grid, fs.special);
    if (value) {
      const reels = [];
      for (let r = 0; r < m.reels; r++) if ([...Array(m.rows).keys()].some((row) => grid[row][r] === fs.special)) reels.push(r);
      expanded = { symbol: fs.special, reels, count: reels.length, amount: Math.round((value * bet) / m.lines.length) };
    }
  }

  const base = lineTotal + scatterPay + coinTotal + (expanded ? expanded.amount : 0);
  // Glücksmuster: liegt es in den Freispielen, zählt der ganze Dreh mehrfach.
  let lucky = null;
  if (free && fs && fs.pattern !== null && fs.pattern !== undefined) {
    const rows = patterns(m)[fs.pattern];
    const n = rows ? patternCount(m, grid, rows) : 0;
    if (n) lucky = { pattern: fs.pattern, count: n, mult: luckyNext(fs), base, cells: rows.slice(0, n).map((row, reel) => [row, reel]) };
  }
  const total = lucky ? base * lucky.mult : base;
  const jackpot = m.jackpot.some(([s, n]) => wins.some((w) => w.symbol === s && w.count >= n) || (expanded && expanded.symbol === s && expanded.count >= n));
  const ratio = total / bet;
  const tier = jackpot ? 'jackpot' : ratio >= 30 ? 'mega' : ratio >= 10 ? 'big' : total > 0 ? 'win' : 'none';
  const trigger = !free && sc >= 3 ? sc : 0;
  const retrigger = free && F.retrigger && sc >= 3 ? F.retrigger : 0;
  return {
    wins, lineTotal, mult, multAdd, coins, coinTotal, expanded, base, lucky, total, tier, jackpot, trigger, retrigger, grid, wildReels, multCells, multTotal,
    scatter: { count: sc, cells: scatterCells, amount: scatterPay },
  };
}

// ---------------------------------------------------------------- Freispiele

/** Felder (von 8) auf dem Upgrade-Rad, die 20 statt 10 Freispiele bringen. */
export function upgradeSegments(m, scatters) {
  const keys = Object.keys(m.feature.upgrade).map(Number).filter((k) => k <= scatters);
  return keys.length ? m.feature.upgrade[Math.max(...keys)] : 0;
}

/** Beschriftung des Upgrade-Rads: 8 Felder, die 20er gleichmäßig verteilt. */
export function upgradeWheel(m, scatters) {
  const n = upgradeSegments(m, scatters);
  const big = m.feature.spins * 2;
  const segs = Array(UPGRADE_SEGMENTS).fill(m.feature.spins);
  for (let i = 0; i < n; i++) segs[Math.floor((i * UPGRADE_SEGMENTS) / n)] = big;
  return segs;
}

export function startFeature(m, scatters, bet) {
  return {
    machine: m.id, bet, scatters, total: m.feature.spins, played: 0, mult: 1,
    special: null, won: 0, upgraded: false, upgradeDone: false, retriggers: 0,
    pattern: null, hits: 0, best: 0,
  };
}

/** Upgrade-Rad drehen: gleichverteilt eines der 8 Felder. → Index des Feldes */
export function rollUpgrade(m, fs, rand = randInt) {
  const wheel = upgradeWheel(m, fs.scatters);
  const idx = rand(wheel.length);
  fs.total = Math.min(MAX_FREE_SPINS, wheel[idx]);
  fs.upgraded = wheel[idx] > m.feature.spins;
  fs.upgradeDone = true;
  return idx;
}

/** Spezialsymbol für die Freispiele ziehen (nur „expand“). */
export function pickSpecial(m, fs, rand = randInt) {
  fs.special = m.specials[rand(m.specials.length)];
  return fs.special;
}

/** Glücksmuster für die Freispiele ziehen: eines der vorhandenen Muster, jedes gleich wahrscheinlich. */
export function pickPattern(m, fs, rand = randInt) {
  fs.pattern = rand(patterns(m).length);
  fs.hits = 0;
  return fs.pattern;
}

/** Einen Freispiel-Spin ausführen und den Zustand fortschreiben. */
export function playFreeSpin(m, fs, rand = randInt) {
  const raw = spin(m, 'free', rand);
  const { grid, mystery } = reveal(m, raw, 'free', rand);
  const res = evaluate(m, grid, fs.bet, 'free', fs);
  fs.played++;
  if (m.feature.type === 'collect') fs.mult += res.multAdd;
  if (res.lucky) fs.hits = (fs.hits || 0) + 1;
  fs.best = Math.max(fs.best || 0, res.total);
  if (res.retrigger) {
    const before = fs.total;
    fs.total = Math.min(MAX_FREE_SPINS, fs.total + res.retrigger);
    if (fs.total > before) fs.retriggers++;
  }
  fs.won += res.total;
  return { grid, raw, mystery, res };
}

export const featureLeft = (fs) => Math.max(0, fs.total - fs.played);

/** Exakte Chance auf Freispiele (3+ Scatter) pro Spin im Grundspiel. */
export function triggerChance(m) {
  let dist = [1];
  for (const s of strips(m, 'base')) {
    const L = s.length;
    let n = 0;
    for (let i = 0; i < L; i++) {
      for (let r = 0; r < m.rows; r++) if (s[(i + r) % L] === m.scatter) { n++; break; }
    }
    const p = n / L;
    const nd = Array(dist.length + 1).fill(0);
    dist.forEach((q, i) => { nd[i] += q * (1 - p); nd[i + 1] += q * p; });
    dist = nd;
  }
  return dist.slice(3).reduce((a, b) => a + b, 0);
}

// ---------------------------------------------------------------- Exakte Auszahlungsquote

/** Erwartete Zahl gespielter Freispiele mit Nachschlag (jeder Spin: Chance q auf +add), gedeckelt. */
export function expectedSpins(start, q, add, cap = MAX_FREE_SPINS) {
  let dist = new Map();
  for (const [n, p] of start) dist.set(Math.min(cap, n), (dist.get(Math.min(cap, n)) || 0) + p);
  let e = 0;
  for (let k = 1; k <= cap; k++) {
    const next = new Map();
    for (const [a, p] of dist) {
      if (a < k) continue;
      e += p;
      const up = Math.min(cap, a + add);
      next.set(up, (next.get(up) || 0) + p * q);
      next.set(a, (next.get(a) || 0) + p * (1 - q));
    }
    dist = next;
  }
  return e;
}

/**
 * Wie expectedSpins, zusätzlich mit dem Glücksmuster: je Spin Chance h auf einen Treffer,
 * rh = Chance auf Treffer und Nachschlag im selben Spin. → { EN, EQ } mit
 * EN = erwartete Spins, EQ = Summe über alle Spins k von E[Treffer vor Spin k · Spin k wird gespielt].
 */
export function luckySpins(start, q, add, h, rh, cap = MAX_FREE_SPINS) {
  let P = new Map();
  let Q = new Map();
  for (const [n, p] of start) { const a = Math.min(cap, n); P.set(a, (P.get(a) || 0) + p); Q.set(a, 0); }
  const outs = [[q > 0 ? rh : 0, true, true], [q > 0 ? q - rh : 0, true, false], [q > 0 ? h - rh : h, false, true], [q > 0 ? 1 - q - h + rh : 1 - h, false, false]];
  let EN = 0;
  let EQ = 0;
  for (let k = 1; k <= cap; k++) {
    const nP = new Map();
    const nQ = new Map();
    for (const [a, p] of P) {
      if (a < k) continue;
      const qa = Q.get(a) || 0;
      EN += p;
      EQ += qa;
      for (const [pr, re, hit] of outs) {
        if (pr <= 0) continue;
        const b = re ? Math.min(cap, a + add) : a;
        nP.set(b, (nP.get(b) || 0) + p * pr);
        nQ.set(b, (nQ.get(b) || 0) + qa * pr + (hit ? p * pr : 0));
      }
    }
    P = nP;
    Q = nQ;
  }
  return { EN, EQ };
}

function enumerate(m, mode, visit) {
  const S = strips(m, mode);
  const grid = Array.from({ length: m.rows }, () => new Array(m.reels));
  const rec = (r) => {
    if (r === m.reels) { visit(grid); return; }
    const strip = S[r];
    const L = strip.length;
    for (let stop = 0; stop < L; stop++) {
      for (let row = 0; row < m.rows; row++) grid[row][r] = strip[(stop + row) % L];
      rec(r + 1);
    }
  };
  rec(0);
  return S.reduce((a, s) => a * s.length, 1);
}

/**
 * Exakte Auszahlungsquote: jede Stopp-Kombination der Walzen ist gleich wahrscheinlich und
 * wird einmal ausgewertet – im Grundspiel und in den Freispielen. Der Wert der Freispiele
 * ergibt sich daraus exakt (Spins sind unabhängig; Multiplikator und Nachschlag werden
 * eingerechnet). Dauert je nach Automat einige Sekunden.
 */
export function exactStats(m) {
  const F = m.feature;
  const out = { w: 0, c: 0 };
  let baseW = 0;
  let hits = 0;
  const trig = {};
  const nBase = enumerate(m, 'base', (g) => {
    scoreInto(m, g, 'base', out);
    baseW += out.w;
    if (out.w > 0) hits++;
    if (out.c >= 3) trig[out.c] = (trig[out.c] || 0) + 1;
  });

  let fw = 0; let fc = 0; let fwc = 0; let fre = 0;
  const fexp = {};
  if (F.type === 'expand') for (const s of m.specials) fexp[s] = 0;
  // Glücksmuster: je Muster Trefferchance und gemeinsame Werte mit Gewinn, Scatter und Nachschlag.
  const P = patterns(m);
  const np = P.length;
  const A = { h: new Float64Array(np), wh: new Float64Array(np), ch: new Float64Array(np), wch: new Float64Array(np), rh: new Float64Array(np), xh: new Float64Array(np) };
  const visit = (g, wt) => {
    scoreCore(m, g, 'free', out);
    const { w, c } = out;
    fw += wt * w;
    fc += wt * c;
    fwc += wt * w * c;
    if (c >= 3) fre += wt;
    let xs = 0;
    if (F.type === 'expand') {
      for (const s of m.specials) { const x = expandCore(m, g, s) / m.lines.length; fexp[s] += wt * x; xs += x; }
      xs /= m.specials.length;
    }
    const ge = F.type === 'expandwild' ? expandWilds(m, g) : g;
    for (let p = 0; p < np; p++) {
      if (!patternCount(m, ge, P[p])) continue;
      A.h[p] += wt;
      A.wh[p] += wt * w;
      A.ch[p] += wt * c;
      A.wch[p] += wt * w * c;
      if (c >= 3) A.rh[p] += wt;
      A.xh[p] += wt * xs;
    }
  };
  const myBuf = Array.from({ length: m.rows }, () => new Array(m.reels));
  const nFree = enumerate(m, 'free', (g) => {
    if (m.mystery && hasMystery(m, g)) {
      const pool = m.mysteryPool.free;
      for (const sym of pool) visit(revealWith(m, g, sym, myBuf), 1 / pool.length);
    } else visit(g, 1);
  });

  const Ew = fw / nFree;
  const Ec = fc / nFree;
  const Ewc = fwc / nFree;
  const q = fre / nFree;
  const Eexp = F.type === 'expand' ? m.specials.reduce((a, s) => a + fexp[s] / nFree, 0) / m.specials.length : 0;
  const lucky = [];
  for (let p = 0; p < np; p++) lucky.push({ h: A.h[p] / nFree, wh: A.wh[p] / nFree, ch: A.ch[p] / nFree, wch: A.wch[p] / nFree, rh: A.rh[p] / nFree, xh: A.xh[p] / nFree });

  const feature = {};
  let featureRtp = 0;
  let pTrigger = 0;
  let plainRtp = 0;
  for (const [k, n] of Object.entries(trig)) {
    const p = n / nBase;
    const u = upgradeSegments(m, Number(k)) / UPGRADE_SEGMENTS;
    const N1 = F.spins;
    const N2 = Math.min(MAX_FREE_SPINS, F.spins * 2);
    let ev = 0;
    let plain;
    if (F.type === 'collect') {
      if (F.retrigger) throw new Error('collect mit Nachschlag wird nicht berechnet');
      const byN = (N, L) => {
        const T1 = (N * (N - 1)) / 2;
        const T2 = (N * (N - 1) * (N - 2)) / 3;
        const a = Ew + Ewc;
        const b = L.wh + L.wch;
        return N * (a + b) + T1 * (Ec * Ew + Ec * L.wh + L.h * b + L.wh * L.ch) + T2 * L.wh * Ec * L.h;
      };
      for (const L of lucky) ev += ((1 - u) * byN(N1, L) + u * byN(N2, L)) / np;
      const none = { h: 0, wh: 0, ch: 0, wch: 0 };
      plain = (1 - u) * byN(N1, none) + u * byN(N2, none);
    } else {
      const start = [[N1, 1 - u], [N2, u]];
      const qq = F.retrigger ? q : 0;
      for (const L of lucky) {
        const { EN, EQ } = luckySpins(start, qq, F.retrigger || 0, L.h, F.retrigger ? L.rh : 0);
        ev += (EN * (Ew + Eexp + L.wh + L.xh) + (L.wh + L.xh) * EQ) / np;
      }
      plain = expectedSpins(start, qq, F.retrigger || 0) * (Ew + Eexp);
    }
    feature[k] = ev;
    featureRtp += p * ev;
    plainRtp += p * plain;
    pTrigger += p;
  }
  return {
    rtp: baseW / nBase + featureRtp,
    baseRtp: baseW / nBase,
    featureRtp,
    hitRate: hits / nBase,
    pTrigger,
    triggerEvery: pTrigger ? 1 / pTrigger : Infinity,
    featureValue: feature,
    freeSpin: { Ew, Ec, Ewc, q, Eexp },
    lucky: { hit: lucky.reduce((x, L) => x + L.h, 0) / np, gain: featureRtp - plainRtp },
    combos: { base: nBase, free: nFree },
  };
}

/** Für Tests: schnelle Bewertung (Vielfache des Einsatzes) eines Rasters. */
export function score(m, grid, mode = 'base') {
  return { ...scoreInto(m, grid, mode, { w: 0, c: 0 }) };
}
export { expandCore };
