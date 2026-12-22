// Serien („Wie oft in Folge richtig?“): Regeln, Flammen-Stufen, nächster Rekord und Belohnungen.
// Reine Logik ohne Oberfläche (getestet); die Anzeige steckt in streaks.js, gespeichert wird in state.js.

/** Spiele mit Serie: Zähler für die laufende Serie (cur) und den Rekord (best). */
export const STREAKS = {
  coinflip: { cur: 'flipStreak', best: 'flipBest', what: 'richtige Würfe' },
  hilo: { cur: 'hiloStreak', best: 'hiloTop', what: 'richtige Tipps' },
  roulette: { cur: 'rouStreak', best: 'rouBest', what: 'gewonnene Runden' },
  blackjack: { cur: 'bjStreak', best: 'bjBest', what: 'gewonnene Runden' },
  stocks: { cur: 'stockStreak', best: 'stockBest', what: 'richtige Tipps' },
  dice: { cur: 'diceStreak', best: 'diceBest', what: 'gewonnene Würfe' },
};
export const STREAK_GAMES = Object.keys(STREAKS);
export const STREAK_COUNTERS = Object.values(STREAKS).flatMap((k) => [k.cur, k.best]);
export const STREAK_RECORDS = Object.values(STREAKS).map((k) => k.best);

/** Leichtere Tipps zählen nicht (und beenden die Serie auch nicht). */
export const DICE_MAX_PCT = 50;
export const HILO_MAX_CHANCE = 0.6;
export const diceCounts = (pct) => pct <= DICE_MAX_PCT + 1e-9;
export const hiloCounts = (chance) => chance <= HILO_MAX_CHANCE + 1e-9;

const EVEN_BETS = ['red', 'black', 'even', 'odd', 'low', 'high'];
/** Roulette: Es zählt nur eine Runde mit genau einer 1:1-Wette. → Feld oder null */
export function evenBet(bets) {
  const keys = Object.keys(bets).filter((k) => bets[k] > 0);
  return keys.length === 1 && EVEN_BETS.includes(keys[0]) ? keys[0] : null;
}

/** Größe der Flamme: 0 = aus, 1 = klein (ab 3), 2 = blau (ab 5), 3 = golden (ab 10). */
export const FLAMES = [[10, 3], [5, 2], [3, 1]];
export const flameLevel = (n) => (FLAMES.find(([need]) => n >= need) || [0, 0])[1];

const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Höchster Rekord aus allen Spielen (schaltet die Belohnungen frei). */
export const topStreak = (c) => Math.max(0, ...STREAK_RECORDS.map((k) => num(c && c[k])));

/**
 * Eine Runde werten. c = Zähler, from = Rekord vor der laufenden Serie je Spiel (beide werden geändert).
 * dir: > 0 gewonnen, < 0 verloren, 0 unentschieden (Serie bleibt).
 * → { game, dir, before, now, best, first, record, unlocked }
 *   record: die Serie liegt über dem alten Rekord · first: genau jetzt überholt · unlocked: neue Belohnung
 */
export function applyStep(c, from, game, dir) {
  const k = STREAKS[game];
  const before = num(c[k.cur]);
  const old = num(c[k.best]);
  const oldTop = topStreak(c);
  let now = before;
  if (dir > 0) {
    now = before + 1;
    if (before === 0) from[game] = old;
  } else if (dir < 0) now = 0;
  const mark = Number.isFinite(from[game]) ? from[game] : old;
  c[k.cur] = now;
  c[k.best] = Math.max(old, now);
  const top = topStreak(c);
  return {
    game, dir, before, now, best: c[k.best],
    record: dir > 0 && now > mark,
    first: dir > 0 && now > mark && before <= mark,
    unlocked: REWARDS.filter((r) => oldTop < r.need && top >= r.need).pop() || null,
  };
}

/** Zähler und Merker aus einem (alten oder fremden) Spielstand in Ordnung bringen. */
export function cleanStreaks(c, from) {
  for (const k of Object.values(STREAKS)) {
    c[k.cur] = num(c[k.cur]);
    c[k.best] = Math.max(num(c[k.best]), c[k.cur]);
  }
  const out = {};
  const src = from && typeof from === 'object' && !Array.isArray(from) ? from : {};
  for (const g of STREAK_GAMES) if (Number.isFinite(src[g]) && src[g] >= 0) out[g] = Math.floor(src[g]);
  return out;
}

/**
 * Welcher Rekord kommt als Nächstes? friends: [{ name, c }] mit den öffentlichen Zählern.
 * → { kind: 'friend' | 'own' | 'record' | 'first', need, name, more, r, cur }
 *   friend: der niedrigste Freundes-Rekord, den man noch nicht überboten hat.
 */
export function nextTarget(c, game, friends = []) {
  const k = STREAKS[game];
  const cur = num(c[k.cur]);
  const best = Math.max(num(c[k.best]), cur);
  const ahead = friends
    .map((f) => ({ name: String(f.name || '?'), r: num(f.c && f.c[k.best]) }))
    .filter((f) => f.r > 0 && f.r >= best)
    .sort((a, b) => a.r - b.r || a.name.localeCompare(b.name, 'de'));
  if (ahead.length) {
    const r = ahead[0].r;
    return { kind: 'friend', cur, r, need: r + 1 - cur, name: ahead[0].name, more: ahead.filter((f) => f.r === r).length - 1 };
  }
  if (!best) return { kind: 'first', cur, need: 1 };
  if (cur === best) return { kind: 'record', cur, need: 1 };
  return { kind: 'own', cur, need: best + 1 - cur };
}

/** Text zum Ziel. Ohne laufende Serie (z. B. nach einer Niederlage) steht da nur eine Tatsache, kein Ansporn. */
export function targetText(t) {
  if (!t.cur && t.kind === 'friend') return `Vor dir: ${t.name} mit ${t.r}`;
  if (!t.cur && t.kind === 'own') return 'in Folge richtig';
  if (t.kind === 'friend') return `Noch ${t.need}, dann überholst du ${t.name}${t.more ? ` und ${t.more === 1 ? 'einen weiteren Freund' : `${t.more} weitere Freunde`}` : ''}!`;
  if (t.kind === 'own') return `Noch ${t.need} bis zu deinem neuen Rekord`;
  if (t.kind === 'record') return 'Das ist gerade dein bester Lauf!';
  return 'Hier startet dein erster Rekord';
}

/**
 * Belohnungen: nur Optik, keine Chips. Es zählt der beste Rekord aus allen Serien-Spielen.
 * frame = Rahmen (THEMES in profile-ui.js), title = Titel, coin = Münz-Design für Coin Flip.
 */
export const REWARDS = [
  { need: 5, frame: 'flamme', frameName: 'Flamme', title: 'pilz', titleName: 'Glückspilz', coin: 'flamme', coinName: 'Feuermünze', coinIcon: '🔥' },
  { need: 8, frame: 'blauflamme', frameName: 'Blaue Flamme', title: 'held', titleName: 'Serienheld', coin: 'blauflamme', coinName: 'Saphirmünze', coinIcon: '💎' },
  { need: 12, frame: 'goldflamme', frameName: 'Goldflamme', title: 'legende', titleName: 'Flammenlegende', coin: 'goldflamme', coinName: 'Sonnenmünze', coinIcon: '☀️' },
];
const by = (field, key) => REWARDS.find((r) => r[field] === key) || null;
export const rewardByTitle = (key) => by('title', key);
export const rewardByCoin = (key) => by('coin', key);
export const rewardByFrame = (key) => by('frame', key);
export const unlockedWith = (top, r) => !!r && top >= r.need;

/** Titel für ein fertig gebautes Casino (Nummer 9, damit bei den Serien noch Platz für weitere bleibt). */
export const CASINO_TITLE = { title: 'mogul', titleName: 'Casino-Mogul', no: 9 };

/** Titel als Zahl für das öffentliche Profil (0 = keiner), nur wenn er freigeschaltet ist. */
export const titleNumber = (key, top, mogul = false) => {
  if (key === CASINO_TITLE.title) return mogul ? CASINO_TITLE.no : 0;
  const r = rewardByTitle(key);
  return unlockedWith(top, r) ? REWARDS.indexOf(r) + 1 : 0;
};
/** Titel aus den öffentlichen Zählern eines Spielers. → Text oder null */
export function publicTitle(c) {
  if (c && num(c.title) === CASINO_TITLE.no) return num(c.casino) > 0 ? CASINO_TITLE.titleName : null;
  const r = c && REWARDS[num(c.title) - 1];
  return r && topStreak(c) >= r.need ? r.titleName : null;
}
