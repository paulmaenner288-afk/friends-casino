// Spielstand des Spielers: Chips, Statistiken, Erfolge. Gespeichert in localStorage,
// abgeglichen mit dem Ranglisten-Server (siehe sync.js).

import { randomId } from './rng.js';
import { localDay } from './util.js';
import { STREAK_COUNTERS, STREAK_RECORDS, applyStep, cleanStreaks, titleNumber, topStreak } from './streaks-logic.js';
import { cleanTour, cleanTours, itemsToMask } from './tour-logic.js';
import { cleanCasino, encode as encodeCasino, till as casinoTill, value as casinoValue } from './casino/logic.js';

const KEY = 'friendsCasino.v1';

export const START_CHIPS = 10000;
export const RESCUE_CHIPS = 5000;
export const RESCUE_EVERY = 30 * 60 * 1000;
export const BROKE_BELOW = 100;

/** Alle Spiele. cat: Lobby-Kategorie, max: höchster Einsatz pro Runde bzw. Feld. */
export const GAMES = {
  slots: { name: 'Slots', icon: '🎰', path: 'slots', cat: 'slots', max: 100000 },
  blackjack: { name: 'Blackjack', icon: '🃏', path: 'blackjack', cat: 'cards', max: 1000000 },
  poker: { name: 'Poker', icon: '♠️', path: 'poker', cat: 'cards' },
  roulette: { name: 'Roulette', icon: '🎡', path: 'roulette', cat: 'table', max: 1000000 },
  scratch: { name: 'Rubbellos', icon: '🎟️', path: 'rubbellos', cat: 'lottery' },
  coinflip: { name: 'Coin Flip', icon: '🪙', path: 'coinflip', cat: 'quick', max: 1000000 },
  baccarat: { name: 'Baccarat', icon: '🎴', path: 'baccarat', cat: 'cards', max: 1000000 },
  videopoker: { name: 'Video-Poker', icon: '📺', path: 'videopoker', cat: 'cards', max: 100000 },
  threecard: { name: 'Three Card Poker', icon: '♦️', path: 'threecard', cat: 'cards', max: 1000000 },
  caribbean: { name: 'Caribbean Stud', icon: '🏝️', path: 'caribbean', cat: 'cards', max: 1000000 },
  letitride: { name: 'Let It Ride', icon: '🎢', path: 'letitride', cat: 'cards', max: 300000 },
  paigow: { name: 'Pai Gow Poker', icon: '🀄', path: 'paigow', cat: 'cards', max: 1000000 },
  hilo: { name: 'Hi-Lo', icon: '↕️', path: 'hilo', cat: 'cards', max: 1000000 },
  war: { name: 'Casino War', icon: '⚔️', path: 'casinowar', cat: 'cards', max: 1000000 },
  dragontiger: { name: 'Dragon Tiger', icon: '🐉', path: 'dragontiger', cat: 'cards', max: 1000000 },
  reddog: { name: 'Red Dog', icon: '🐕', path: 'reddog', cat: 'cards', max: 1000000 },
  andarbahar: { name: 'Andar Bahar', icon: '🪷', path: 'andarbahar', cat: 'cards', max: 1000000 },
  craps: { name: 'Craps', icon: '🎲', path: 'craps', cat: 'table', max: 1000000 },
  sicbo: { name: 'Sic Bo', icon: '🏮', path: 'sicbo', cat: 'table', max: 1000000 },
  chuckaluck: { name: 'Chuck-a-Luck', icon: '🎪', path: 'chuckaluck', cat: 'table', max: 1000000 },
  wheel: { name: 'Glücksrad', icon: '🎯', path: 'gluecksrad', cat: 'table', max: 1000000 },
  dice: { name: 'Dice', icon: '🎲', path: 'dice', cat: 'quick', max: 1000000 },
  limbo: { name: 'Limbo', icon: '🚀', path: 'limbo', cat: 'quick', max: 1000000 },
  crash: { name: 'Crash', icon: '📈', path: 'crash', cat: 'quick', max: 1000000 },
  mines: { name: 'Mines', icon: '💣', path: 'mines', cat: 'quick', max: 1000000 },
  tower: { name: 'Tower', icon: '🗼', path: 'tower', cat: 'quick', max: 1000000 },
  plinko: { name: 'Plinko', icon: '🔻', path: 'plinko', cat: 'quick', max: 100000 },
  stocks: { name: 'Börse', icon: '💹', path: 'boerse', cat: 'quick', max: 1000000 },
  horses: { name: 'Pferderennen', icon: '🏇', path: 'pferderennen', cat: 'quick', max: 1000000 },
  pusher: { name: 'Münzschieber', icon: '🪙', path: 'muenzschieber', cat: 'quick', max: 100000 },
  keno: { name: 'Keno', icon: '🔢', path: 'keno', cat: 'lottery', max: 100000 },
  lotto: { name: 'Lotto 6 aus 49', icon: '🎱', path: 'lotto', cat: 'lottery', max: 10000 },
  bingo: { name: 'Bingo', icon: '🅱️', path: 'bingo', cat: 'lottery', max: 100000 },
  chicken: { name: 'Hühnerstraße', icon: '🐔', path: 'huehnerstrasse', cat: 'mini', max: 1000000 },
  penalty: { name: 'Elfmeter', icon: '⚽', path: 'elfmeter', cat: 'mini', max: 1000000 },
  safe: { name: 'Tresorknacker', icon: '🔐', path: 'tresor', cat: 'mini', max: 1000000 },
  balloon: { name: 'Ballon', icon: '🎈', path: 'ballon', cat: 'mini', max: 1000000 },
  diver: { name: 'Schatztaucher', icon: '🤿', path: 'schatztaucher', cat: 'mini', max: 1000000 },
  wires: { name: 'Drähte', icon: '✂️', path: 'draehte', cat: 'mini', max: 1000000 },
  fishing: { name: 'Angeln', icon: '🎣', path: 'angeln', cat: 'mini', max: 100000 },
};

export const CATEGORIES = {
  slots: { name: 'Slots', icon: '🎰' },
  mini: { name: 'Minigames', icon: '🕹️' },
  cards: { name: 'Karten', icon: '🃏' },
  table: { name: 'Tisch', icon: '🎲' },
  quick: { name: 'Schnelle Spiele', icon: '⚡' },
  lottery: { name: 'Lotterie', icon: '🎱' },
};

export const maxBet = (game) => (GAMES[game] && GAMES[game].max) || 1000000;

export const COLORS = ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#ff7a18', '#b46bff', '#ff3864', '#00b3ff'];

const COUNTERS = ['blackjacks', 'jackpots', 'bigWins', 'megaWins', 'splitBoth', 'doubleWins', 'pokerPots', 'allinWins',
  'foldWins', 'monster', 'straightUp', 'scratchTop', 'rescues', 'highBets',
  'freeSpins', 'fsUpgrades', 'fsBest', 'gambles', 'gambleWins', 'ladderTop', 'cardStreak', 'cardBest',
  'duelsPlayed', 'duelsWon', 'duelsLost',
  'bacNatural', 'crapsPoint', 'sicboTriple', 'kenoBig', 'plinkoEdge', 'crashHigh', 'minesDeep', 'hiloBest',
  'diceLong', 'limboHigh', 'vpQuads', 'vpRoyal', 'wheelTop', 'warWins', 'dtTie', 'rdTrips', 'tcpStraight',
  'towerTop', 'horseLong', 'lottoFour', 'bingoTriple', 'csFlush', 'pgWins', 'lirFull', 'abFirst',
  'calTriple', 'pushGold', 'chickenAll', 'mpHands', 'mpPots', 'mpTables', 'stockWins', 'stockLong',
  'penaltyAll', 'safeAll', 'balloonBig', 'diverAll', 'wiresAll', 'fishTop', 'casinoVisits',
  ...STREAK_COUNTERS];

export const ID_RE = /^[a-z0-9]{8,40}$/;
const NEWS_MAX = 8;

function blankStats() {
  const rounds = {};
  const wins = {};
  for (const g of Object.keys(GAMES)) { rounds[g] = 0; wins[g] = 0; }
  const c = {};
  for (const k of COUNTERS) c[k] = 0;
  return { rounds, wins, wagered: 0, won: 0, biggest: { amount: 0, game: null, at: 0 }, peak: START_CHIPS, c, machines: {} };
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
  s.streakFrom = cleanStreaks(s.stats.c, s.streakFrom);
  s.stats.biggest = { ...base.biggest, ...(s.stats.biggest || {}) };
  s.stats.machines = { ...(s.stats.machines || {}) };
  s.friends = [...new Set((Array.isArray(s.friends) ? s.friends : []).filter((x) => typeof x === 'string' && ID_RE.test(x)))].slice(0, 200);
  s.friendsSynced = s.friendsSynced === true;
  s.news = Array.isArray(s.news) ? s.news.slice(0, NEWS_MAX) : [];
  s.duelsSeen = Array.isArray(s.duelsSeen) ? s.duelsSeen.slice(-200) : [];
  s.gifts = Array.isArray(s.gifts) ? s.gifts.filter((x) => typeof x === 'string').slice(-50) : [];
  if (!s.day || typeof s.day.d !== 'string') s.day = { d: localDay(), start: s.chips + s.table };
  if (s.gamble && !(s.gamble.v >= 0)) s.gamble = null;
  if (s.fs && !(s.fs.total > 0)) s.fs = null;
  if (s.pend && !(s.pend.stake > 0 && typeof s.pend.g === 'string')) s.pend = null;
  if (s.mp && typeof s.mp.t !== 'string') s.mp = null;
  if (s.mp) s.mp = { t: s.mp.t, buyIn: Math.floor(s.mp.buyIn || 0), stack: Math.max(0, Math.floor(s.mp.stack || 0)), h: Math.floor(s.mp.h || 0) };
  s.ach ||= {};
  s.dailyCount ||= 0;
  s.lastRescue ||= 0;
  s.created ||= Date.now();
  s.rev = Number.isFinite(s.rev) && s.rev > 0 ? Math.floor(s.rev) : 0;
  s.tour = cleanTour(s.tour);
  s.tours = cleanTours(s.tours);
  s.casino = cleanCasino(s.casino);
  s.catch = cleanCatch(s.catch);
  s.profile = cleanProfile(s.profile);
  return s;
}

/** Fangbuch vom Angeln: { Fischart: Anzahl }. */
function cleanCatch(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o).slice(0, 60)) if (/^[a-z]{2,12}$/.test(k) && v > 0 && Number.isFinite(v)) out[k] = Math.min(1e9, Math.floor(v));
  return out;
}
/** Fang ins Fangbuch eintragen (wird mit der Runde zusammen gespeichert). → true, wenn die Art neu ist */
export function noteCatch(id) {
  const fresh = !S.catch[id];
  S.catch[id] = (S.catch[id] || 0) + 1;
  return fresh;
}

// ---------------------------------------------------------------- Profil (Bild, Rahmen, Status, Abzeichen)

const KEY_RE = /^[a-z]{2,12}$/;
const ACH_RE = /^[a-z0-9]{2,20}$/;
export const BIO_MAX = 60;
/** Status-Text: ohne Steuerzeichen und spitze Klammern, höchstens 60 Zeichen. */
export const cleanBio = (t) => (typeof t === 'string' ? [...t.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, BIO_MAX).join('') : '');
function cleanProfile(p) {
  const o = p && typeof p === 'object' ? p : {};
  return {
    avatar: KEY_RE.test(o.avatar || '') ? o.avatar : null,
    theme: KEY_RE.test(o.theme || '') ? o.theme : null,
    badge: ACH_RE.test(o.badge || '') ? o.badge : null,
    bio: cleanBio(o.bio),
    title: KEY_RE.test(o.title || '') ? o.title : null,
    coin: KEY_RE.test(o.coin || '') ? o.coin : null,
  };
}
export const profile = () => (S ? S.profile : cleanProfile(null));
/** Profil ändern: { avatar, theme, badge, bio, title, coin } (nur die genannten Felder). */
export function setProfile(patch) {
  S.profile = cleanProfile({ ...S.profile, ...patch });
  save();
  emit('name', S.name);
}

/** Zähler, die Freunde im Profil sehen (Poker, Blackjack, Jackpots …). */
const PUBLIC_COUNTERS = ['pokerPots', 'foldWins', 'allinWins', 'monster', 'mpHands', 'mpPots', 'blackjacks', 'jackpots', 'bigWins', 'freeSpins',
  ...STREAK_RECORDS];

let loadRev = 0;
let loadSaved = 0;
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    S = raw && raw.id && raw.token && raw.name ? normalize(raw) : null;
  } catch {
    S = null;
  }
  loadRev = S ? S.rev : 0;
  loadSaved = S && Number.isFinite(S.saved) ? S.saved : 0;
  return S;
}
/** Stand-Nummer beim Laden (für den Abgleich mit anderen Geräten). */
export const loadedRev = () => loadRev;
/** Speicherzeitpunkt beim Laden (für ältere Server-Stände ohne Stand-Nummer). */
export const loadedSaved = () => loadSaved;

/** Spielstand auf diesem Gerät vergessen (Konto wurde entfernt). */
export function forget() {
  S = null;
  try { localStorage.removeItem(KEY); } catch { /* egal */ }
}

export function save() {
  if (!S) return;
  ensureDay();
  // Nie rückwärts (falls ein anderes Gerät eine vorgehende Uhr hatte und wir dessen Stand übernommen haben).
  S.saved = Math.max(Date.now(), (Number.isFinite(S.saved) ? S.saved : 0) + 1);
  S.rev = (S.rev || 0) + 1;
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
export const total = () => (S ? S.chips + S.table + (S.gamble ? S.gamble.v : 0) + (S.mp ? S.mp.stack : 0) : 0);

/** Tagesbilanz: Stand zu Beginn des Tages merken. */
function ensureDay() {
  const d = localDay();
  if (S.day.d !== d) S.day = { d, start: total() };
}
export const todayNet = () => (S ? total() - S.day.start : 0);

export function canAfford(n) { return S && n > 0 && S.chips >= n; }

/** Einsatz abbuchen. */
export function take(n) {
  n = Math.floor(n);
  if (!canAfford(n)) return false;
  ensureDay();
  S.chips -= n;
  save();
  emit('chips', shownChips());
  return true;
}

/** Gutschrift. hold: Anzeige erst mit release() erhöhen (Gewinn ist trotzdem sofort gespeichert). */
export function give(n, { hold = false } = {}) {
  n = Math.floor(n);
  if (!(n > 0)) return 0;
  ensureDay();
  S.chips += n;
  if (hold) held += n;
  bumpPeak();
  save();
  if (!hold) emit('chips', shownChips());
  return n;
}

/**
 * Geschenk vom Casino gutschreiben (genau einmal je Geschenk-ID, auch über Geräte hinweg).
 * Anzeige bleibt zurückgehalten, bis der Dialog sie mit release() hochzählt. → gutgeschriebene Chips
 */
export function receiveGift(g) {
  if (!S || !g || typeof g.id !== 'string' || !(g.amount > 0)) return 0;
  if (S.gifts.includes(g.id)) return 0;
  S.gifts = [...S.gifts, g.id].slice(-50);
  return give(Math.min(10000000, Math.floor(g.amount)), { hold: true });
}

/** Absender im Geschenk-Dialog: von einem Spieler gesendet (ID „p-…“) oder vom Casino. */
export const giftFrom = (g) => (g && typeof g.id === 'string' && g.id.startsWith('p-') && g.sender ? `Von ${g.sender}` : 'Vom Friends Casino');

/**
 * Chips zwischen Guthaben und „Mein Casino“ verschieben (delta < 0: bauen, > 0: Kasse leeren) und speichern.
 * Zählt nicht als Gewinn oder Verlust des Tages – sonst sähe jeder, der baut, wie ein Verlierer aus.
 */
export function casinoMoney(delta, { hold = false } = {}) {
  delta = Math.trunc(delta);
  ensureDay();
  S.chips = Math.max(0, S.chips + delta);
  S.day.start += delta;
  if (hold && delta > 0) held += delta;
  bumpPeak();
  save();
  if (!hold) emit('chips', shownChips());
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
  const t = total();
  if (t > S.stats.peak) S.stats.peak = t;
}

// ---------------------------------------------------------------- Statistik

/**
 * Eine gespielte Runde verbuchen. stake = Gesamteinsatz, payout = Auszahlung inkl. Einsatz.
 * extra: Zähler, die erhöht werden sollen, z. B. { blackjacks: 1 }.
 */
export function round(game, stake, payout, extra = {}, meta = {}) {
  const st = S.stats;
  st.rounds[game] = (st.rounds[game] || 0) + 1;
  st.wagered += stake;
  st.won += payout;
  const net = payout - stake;
  if (net > 0) st.wins[game] = (st.wins[game] || 0) + 1;
  if (net > st.biggest.amount) st.biggest = { amount: net, game, at: Date.now() };
  if (stake >= 1000) st.c.highBets++;
  for (const [k, v] of Object.entries(extra)) st.c[k] = (st.c[k] || 0) + v;
  if (meta.machine) st.machines[meta.machine] = (st.machines[meta.machine] || 0) + 1;
  const where = meta.machine || game;
  if (extra.jackpots) addNews('jackpot', where, payout);
  else if (net >= 1000 && net >= stake * 10) addNews(net >= stake * 30 ? 'mega' : 'big', where, net);
  bumpPeak();
  save();
  emit('stats', S);
  emit('play', { game, stake, payout });
}

/** Etwas ist in einer Runde passiert (Diamant gefunden, Etage geschafft …) – zählt für die Casino-Tour. */
export function note(game, what, n = 1) {
  emit('note', { game, what, n });
}

/**
 * Serie werten: dir > 0 gewonnen, < 0 verloren, 0 unentschieden (Serie bleibt).
 * Wird gespeichert, sobald das Ergebnis feststeht – wer mitten in der Animation geht oder neu lädt,
 * kann eine Niederlage nicht umgehen. Angezeigt wird das Ergebnis erst danach (streaks.js).
 */
export function streakStep(game, dir) {
  const r = applyStep(S.stats.c, S.streakFrom, game, dir);
  if (dir) save();
  return r;
}

export function bump(counter, by = 1) {
  S.stats.c[counter] = (S.stats.c[counter] || 0) + by;
  save();
  emit('stats', S);
}

/** Gewinn ohne eigenen Einsatz (Freispiele): zählt als Gewinn, nicht als Runde. */
export function bonusWin(game, amount, stake, meta = {}) {
  const st = S.stats;
  st.won += amount;
  const net = amount - (stake || 0);
  if (net > st.biggest.amount) st.biggest = { amount: net, game, at: Date.now() };
  if (meta.kind) addNews(meta.kind, meta.machine || game, amount);
  bumpPeak();
  save();
  emit('stats', S);
}

/** Highlights für die Freundesliste (neueste zuerst). */
export function addNews(kind, game, amount) {
  S.news.unshift({ t: Date.now(), k: kind, g: game, a: Math.max(0, Math.floor(amount || 0)) });
  S.news = S.news.slice(0, NEWS_MAX);
}

export function favoriteMachine(s = S) {
  let best = null;
  let n = 0;
  for (const [g, r] of Object.entries(s.stats.machines || {})) if (r > n) { best = g; n = r; }
  return best;
}

/** Zähler auf das Maximum setzen (Bestwerte). */
export function maxCounter(counter, value) {
  if (!(value > (S.stats.c[counter] || 0))) return;
  S.stats.c[counter] = Math.floor(value);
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

/** Chips, die in der Kasse des eigenen Casinos liegen. */
export const tillChips = () => (S && S.casino ? casinoTill(S.casino).chips : 0);
/** Pleite: weder im Guthaben noch in der eigenen Casino-Kasse liegen genug Chips. */
export const isBroke = () => S && total() + tillChips() < BROKE_BELOW && !S.fs;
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

// ---------------------------------------------------------------- Freispiele & Risiko

/** Offene Freispiele merken (überleben ein Neuladen). null = keine. */
export function setFeature(fs) {
  S.fs = fs ? { ...fs } : null;
  save();
}
export const feature = () => (S && S.fs) || null;

/** Gewinn ins Risiko nehmen: wird vom Guthaben abgezogen, bis man ihn nimmt oder verliert. */
export function beginGamble(value, game, stake) {
  value = Math.floor(value);
  if (S.gamble || !(value > 0) || S.chips < value) return false;
  S.chips -= value;
  S.gamble = { v: value, start: value, game, stake: Math.floor(stake || 0), steps: 0 };
  save();
  emit('chips', shownChips());
  return true;
}
export const gamble = () => (S && S.gamble) || null;
export function setGamble(value) {
  S.gamble.v = Math.max(0, Math.floor(value));
  S.gamble.steps++;
  save();
}
/** Risiko beenden: aktueller Wert geht aufs Guthaben. → { v, start, game, stake } */
export function endGamble() {
  const g = S.gamble;
  if (!g) return null;
  S.gamble = null;
  const c = S.stats.c;
  if (g.steps > 0) {
    c.gambles++;
    if (g.v > g.start) c.gambleWins++;
    const net = g.v - g.stake;
    if (g.v > g.start && net > S.stats.biggest.amount) S.stats.biggest = { amount: net, game: g.game, at: Date.now() };
  }
  if (g.v > 0) give(g.v);
  else save();
  emit('chips', shownChips());
  emit('stats', S);
  return g;
}

// ---------------------------------------------------------------- Offene Runden

/**
 * Laufende Runde merken (Einsatz ist schon abgebucht). fb = Auszahlung, falls die Runde
 * jetzt abbricht (Seite verlassen, Neuladen). null = keine offene Runde.
 */
export function setPend(p) {
  S.pend = p ? { g: p.g, stake: Math.floor(p.stake), fb: Math.max(0, Math.floor(p.fb || 0)), x: p.x || null } : null;
  save();
}
export const pend = () => (S && S.pend) || null;

/** Offene Runde nach dem Neuladen abrechnen. → Betrag oder null */
export function settlePend() {
  const p = pend();
  if (!p) return null;
  S.pend = null;
  if (p.fb > 0) give(p.fb);
  else save();
  round(p.g, p.stake, p.fb, p.x || {});
  return p;
}

// ---------------------------------------------------------------- Poker gegen Freunde

/**
 * Sitzplatz an einem Freundes-Tisch merken: { t: Tisch-Id, buyIn, stack, h }.
 * stack = zuletzt gesehener Stack (zählt für die Rangliste mit), h = zuletzt verbuchte Hand.
 */
export function setMp(mp) {
  S.mp = mp ? { t: mp.t, buyIn: Math.floor(mp.buyIn || 0), stack: Math.max(0, Math.floor(mp.stack || 0)), h: Math.floor(mp.h || 0) } : null;
  bumpPeak();
  save();
  emit('chips', shownChips());
}
/** Stack am Freundes-Tisch aktualisieren (nur speichern, wenn er sich geändert hat). */
export function setMpStack(n) {
  if (!S.mp || S.mp.stack === n) return;
  S.mp.stack = Math.max(0, Math.floor(n));
  bumpPeak();
  save();
}
export const mp = () => (S && S.mp) || null;

// ---------------------------------------------------------------- Freunde

export const friends = () => (S ? S.friends : []);
export function addFriend(id) {
  if (!ID_RE.test(id) || id === S.id || S.friends.includes(id)) return false;
  S.friends.push(id);
  save();
  emit('friends', S.friends);
  emit('stats', S);
  return true;
}
export function removeFriend(id) {
  S.friends = S.friends.filter((x) => x !== id);
  save();
  emit('friends', S.friends);
}
/** Freundesliste vom Server übernehmen (dort liegen die Freundschaften seit v1.4). */
export function setFriends(ids) {
  const list = [...new Set(ids.filter((x) => typeof x === 'string' && ID_RE.test(x) && x !== S.id))].slice(0, 200);
  const same = list.length === S.friends.length && list.every((x) => S.friends.includes(x));
  if (same) return;
  S.friends = list;
  save();
  emit('friends', S.friends);
  emit('stats', S);
}
/** Alte, nur lokal gespeicherte Freunde schon an den Server übergeben? */
export const friendsSynced = () => !!(S && S.friendsSynced);
export function markFriendsSynced() {
  S.friendsSynced = true;
  save();
}

/** Abgeschlossenes Duell einmalig in der Statistik verbuchen. result: 'won' | 'lost' | 'draw' */
export function noteDuel(id, result, opponent) {
  if (S.duelsSeen.includes(id)) return false;
  S.duelsSeen.push(id);
  S.duelsSeen = S.duelsSeen.slice(-200);
  S.stats.c.duelsPlayed++;
  if (result === 'won') { S.stats.c.duelsWon++; addNews('duel', 'slots', 0); }
  if (result === 'lost') S.stats.c.duelsLost++;
  save();
  emit('stats', S);
  return true;
}

/** Teil 1 von „Mein Casino“ einmal fertig gebaut? (schaltet den Titel frei, auch wenn sich Preise später ändern) */
export const casinoFinished = (s = S) => !!(s && s.casino && s.casino.p >= 1);

/** Kurzfassung für Rangliste und Freundesliste. */
export function summary() {
  return {
    color: S.color,
    biggest: S.stats.biggest.amount,
    biggestGame: S.stats.biggest.game,
    fav: favoriteGame(),
    rounds: totalRounds(),
    ach: Object.keys(S.ach).length,
    peak: S.stats.peak,
    today: todayNet(),
    news: S.news.slice(0, 5),
    games: { ...S.stats.rounds },
    machine: favoriteMachine(),
    bonus: S.stats.c.freeSpins,
    duelW: S.stats.c.duelsWon,
    duelL: S.stats.c.duelsLost,
    avatar: S.profile.avatar,
    theme: S.profile.theme,
    badge: S.profile.badge && S.ach[S.profile.badge] ? S.profile.badge : null,
    bio: S.profile.bio,
    achs: Object.keys(S.ach).slice(0, 120),
    // Der Server übernimmt hier beliebige Zähler (höchstens 24, Namen nur aus Buchstaben).
    c: {
      ...Object.fromEntries(PUBLIC_COUNTERS.map((k) => [k, S.stats.c[k] || 0])),
      title: titleNumber(S.profile.title, topStreak(S.stats.c), casinoFinished()),
      tours: S.tours.n,
      souv: itemsToMask(S.tours.items),
      casino: casinoValue(S.casino),
    },
    // Name und Aufbau für Besuche (der Server prüft Länge und Zeichen).
    casino: S.casino ? { n: S.casino.n, d: encodeCasino(S.casino) } : null,
    wagered: S.stats.wagered,
    won: S.stats.won,
    since: S.created,
  };
}

/** Vollständiger Spielstand ohne Geheimnis (für Geräte-Wechsel). */
export function exportSave() {
  const { token, ...rest } = S;
  return rest;
}
