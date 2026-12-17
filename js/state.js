// Spielstand des Spielers: Chips, Statistiken, Erfolge. Gespeichert in localStorage,
// abgeglichen mit dem Ranglisten-Server (siehe sync.js).

import { randomId } from './rng.js';
import { localDay } from './util.js';

const KEY = 'friendsCasino.v1';

export const START_CHIPS = 10000;
export const RESCUE_CHIPS = 1000;
export const RESCUE_EVERY = 60 * 60 * 1000;
export const BROKE_BELOW = 100;

export const GAMES = {
  slots: { name: 'Slots', icon: '🎰', path: 'slots' },
  blackjack: { name: 'Blackjack', icon: '🃏', path: 'blackjack' },
  poker: { name: 'Poker', icon: '♠️', path: 'poker' },
  roulette: { name: 'Roulette', icon: '🎡', path: 'roulette' },
  scratch: { name: 'Rubbellos', icon: '🎟️', path: 'rubbellos' },
  coinflip: { name: 'Coin Flip', icon: '🪙', path: 'coinflip' },
};

export const COLORS = ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#ff7a18', '#b46bff', '#ff3864', '#00b3ff'];

const COUNTERS = ['blackjacks', 'jackpots', 'bigWins', 'megaWins', 'splitBoth', 'doubleWins', 'pokerPots', 'allinWins',
  'foldWins', 'monster', 'straightUp', 'scratchTop', 'flipStreak', 'flipBest', 'rescues', 'highBets'];

function blankStats() {
  const rounds = {};
  const wins = {};
  for (const g of Object.keys(GAMES)) { rounds[g] = 0; wins[g] = 0; }
  const c = {};
  for (const k of COUNTERS) c[k] = 0;
  return { rounds, wins, wagered: 0, won: 0, biggest: { amount: 0, game: null, at: 0 }, peak: START_CHIPS, c };
}

let S = null;
let held = 0;
const listeners = {};

export function on(evt, fn) {
  (listeners[evt] ||= new Set()).add(fn);
  return () => listeners[evt].delete(fn);
}
export function emit(evt, data) {
  for (const fn of listeners[evt] || []) {
    try { fn(data); } catch (e) { console.error(e); }
  }
}

/** Fehlende Felder ergänzen (ältere oder importierte Spielstände). */
export function normalize(raw) {
  const base = blankStats();
  const s = { ...raw };
  s.v = 1;
  s.chips = Math.max(0, Math.floor(Number(s.chips) || 0));
  s.table = Math.max(0, Math.floor(Number(s.table) || 0));
  s.color = COLORS.includes(s.color) ? s.color : COLORS[0];
  s.stats = { ...base, ...(s.stats || {}) };
  s.stats.rounds = { ...base.rounds, ...(s.stats.rounds || {}) };
  s.stats.wins = { ...base.wins, ...(s.stats.wins || {}) };
  s.stats.c = { ...base.c, ...(s.stats.c || {}) };
  s.stats.biggest = { ...base.biggest, ...(s.stats.biggest || {}) };
  s.ach ||= {};
  s.dailyCount ||= 0;
  s.lastRescue ||= 0;
  s.created ||= Date.now();
  return s;
}

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    S = raw && raw.id && raw.token && raw.name ? normalize(raw) : null;
  } catch {
    S = null;
  }
  return S;
}

export function save() {
  if (!S) return;
  S.saved = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* voll */ }
  emit('save', S);
}

export const player = () => S;
export const registered = () => !!S;

export function register(name, color) {
  S = normalize({ id: randomId(16), token: randomId(32), name, color, chips: START_CHIPS, created: Date.now() });
  save();
  emit('chips', S.chips);
  return S;
}

/** Spielstand von einem anderen Gerät übernehmen. */
export function adopt(save_, id, token) {
  S = normalize({ ...save_, id, token });
  held = 0;
  save();
  emit('chips', S.chips);
  emit('stats', S);
}

export function rename(name) { S.name = name; save(); emit('name', name); }
export function setColor(c) { S.color = c; save(); emit('name', S.name); }

// ---------------------------------------------------------------- Chips

export const chips = () => (S ? S.chips : 0);
/** Für die Anzeige: Gewinne, deren Animation noch läuft, zählen erst danach hoch. */
export const shownChips = () => Math.max(0, chips() - held);
export const total = () => (S ? S.chips + S.table : 0);

export function canAfford(n) { return S && n > 0 && S.chips >= n; }

/** Einsatz abbuchen. */
export function take(n) {
  n = Math.floor(n);
  if (!canAfford(n)) return false;
  S.chips -= n;
  save();
  emit('chips', shownChips());
  return true;
}

/** Gutschrift. hold: Anzeige erst mit release() erhöhen (Gewinn ist trotzdem sofort gespeichert). */
export function give(n, { hold = false } = {}) {
  n = Math.floor(n);
  if (!(n > 0)) return 0;
  S.chips += n;
  if (hold) held += n;
  bumpPeak();
  save();
  if (!hold) emit('chips', shownChips());
  return n;
}

export function release(n) {
  held = Math.max(0, held - n);
  emit('chips', shownChips());
}
export function releaseAll() { release(held); }

/** Poker: Chips, die gerade am Tisch liegen (zählen für die Rangliste mit). */
export function setTable(n) {
  S.table = Math.max(0, Math.floor(n));
  bumpPeak();
  save();
}

function bumpPeak() {
  const t = S.chips + S.table;
  if (t > S.stats.peak) S.stats.peak = t;
}

// ---------------------------------------------------------------- Statistik

/**
 * Eine gespielte Runde verbuchen. stake = Gesamteinsatz, payout = Auszahlung inkl. Einsatz.
 * extra: Zähler, die erhöht werden sollen, z. B. { blackjacks: 1 }.
 */
export function round(game, stake, payout, extra = {}) {
  const st = S.stats;
  st.rounds[game] = (st.rounds[game] || 0) + 1;
  st.wagered += stake;
  st.won += payout;
  const net = payout - stake;
  if (net > 0) st.wins[game] = (st.wins[game] || 0) + 1;
  if (net > st.biggest.amount) st.biggest = { amount: net, game, at: Date.now() };
  if (stake >= 1000) st.c.highBets++;
  for (const [k, v] of Object.entries(extra)) {
    if (k === 'flipStreak') { st.c.flipStreak = v; st.c.flipBest = Math.max(st.c.flipBest, v); } else st.c[k] = (st.c[k] || 0) + v;
  }
  bumpPeak();
  save();
  emit('stats', S);
}

export function bump(counter, by = 1) {
  S.stats.c[counter] = (S.stats.c[counter] || 0) + by;
  save();
  emit('stats', S);
}

export const totalRounds = (s = S) => Object.values(s.stats.rounds).reduce((a, b) => a + b, 0);

export function favoriteGame(s = S) {
  let best = null;
  let n = 0;
  for (const [g, r] of Object.entries(s.stats.rounds)) if (r > n) { best = g; n = r; }
  return best;
}

// ---------------------------------------------------------------- Boni

export const dailyReady = () => S && S.lastDaily !== localDay();

export function msToMidnight() {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return next - d;
}

export function claimDaily(amount) {
  if (!dailyReady()) return false;
  S.lastDaily = localDay();
  S.dailyCount++;
  give(amount, { hold: true });
  emit('stats', S);
  return true;
}

export const isBroke = () => S && S.chips + S.table < BROKE_BELOW;
export const rescueIn = () => (S ? Math.max(0, S.lastRescue + RESCUE_EVERY - Date.now()) : 0);
export const rescueReady = () => isBroke() && rescueIn() === 0;

export function claimRescue() {
  if (!rescueReady()) return false;
  S.lastRescue = Date.now();
  S.stats.c.rescues++;
  give(RESCUE_CHIPS, { hold: true });
  emit('stats', S);
  return true;
}

// ---------------------------------------------------------------- Erfolge

export function unlock(id) {
  if (S.ach[id]) return false;
  S.ach[id] = Date.now();
  save();
  return true;
}

/** Kurzfassung für die Rangliste. */
export function summary() {
  return {
    color: S.color,
    biggest: S.stats.biggest.amount,
    biggestGame: S.stats.biggest.game,
    fav: favoriteGame(),
    rounds: totalRounds(),
    ach: Object.keys(S.ach).length,
    peak: S.stats.peak,
  };
}

/** Vollständiger Spielstand ohne Geheimnis (für Geräte-Wechsel). */
export function exportSave() {
  const { token, ...rest } = S;
  return rest;
}
