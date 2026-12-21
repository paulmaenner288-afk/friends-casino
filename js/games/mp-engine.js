// Poker gegen Freunde: Spielablauf am Server-Tisch (Texas Hold'em No-Limit, 2–6 Spieler).
// Reine Funktionen auf einem JSON-Zustand ohne Abhängigkeiten. Derselbe Code steht in server/worker.js
// (zwischen den ENGINE-Markierungen, übertragen mit server/sync-engine.py) und wird hier getestet.
// ==== ENGINE START ====
const MP_TURN_MS = 30000;
const MP_STREET_MS = 2200;
const MP_RESULT_MS = 9000;
const MP_SHOWDOWN_MS = 12000;
const MP_MISS_AWAY = 2;
const MP_LOG_MAX = 40;
const MP_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const MP_SUITS = ['♠', '♥', '♦', '♣'];
const MP_STREETS = ['preflop', 'flop', 'turn', 'river'];
const mpRankNum = (c) => MP_RANKS.indexOf(c.slice(0, -1)) + 2;
const mpFmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Blinds aus dem Buy-in: 100 Big Blinds, mindestens 2/1. */
export function mpBlinds(buyIn) {
  const bb = Math.max(2, Math.round(buyIn / 100));
  return { bb, sb: Math.max(1, Math.floor(bb / 2)) };
}

/** Gemischtes Deck (Fisher-Yates mit fairer Zufallszahl randInt(n) → 0 … n-1). */
export function mpDeck(randInt) {
  const d = [];
  for (const s of MP_SUITS) for (const r of MP_RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const x = d[i]; d[i] = d[j]; d[j] = x;
  }
  return d;
}

function mpStraight(list) {
  const u = list.slice();
  if (u.length && u[0].n === 14) u.push({ s: u[0].s, n: 1 });
  for (let i = 0; i + 4 < u.length; i++) if (u[i].n - u[i + 4].n === 4) return u.slice(i, i + 5);
  return null;
}

/** Wert der besten 5-Karten-Hand aus 5–7 Karten (größer = besser). */
export function mpScore(cards) {
  const list = cards.map((c) => ({ s: c.slice(-1), n: mpRankNum(c) })).sort((a, b) => b.n - a.n);
  const bySuit = {};
  for (const x of list) (bySuit[x.s] = bySuit[x.s] || []).push(x);
  let flush = null;
  for (const s of MP_SUITS) if (bySuit[s] && bySuit[s].length >= 5) flush = bySuit[s];
  let cat;
  let five;
  if (flush && (five = mpStraight(flush))) cat = 8;
  else {
    const groups = [];
    for (const x of list) {
      const g = groups[groups.length - 1];
      if (g && g[0].n === x.n) g.push(x);
      else groups.push([x]);
    }
    groups.sort((a, b) => b.length - a.length || b[0].n - a[0].n);
    const rest = (used) => list.filter((x) => !used.includes(x));
    const uniq = [];
    for (const x of list) if (!uniq.length || uniq[uniq.length - 1].n !== x.n) uniq.push(x);
    if (groups[0].length === 4) { cat = 7; five = [...groups[0], rest(groups[0])[0]]; }
    else if (groups[0].length === 3 && groups[1] && groups[1].length >= 2) { cat = 6; five = [...groups[0], ...groups[1].slice(0, 2)]; }
    else if (flush) { cat = 5; five = flush.slice(0, 5); }
    else if ((five = mpStraight(uniq))) cat = 4;
    else if (groups[0].length === 3) { cat = 3; five = [...groups[0], ...rest(groups[0]).slice(0, 2)]; }
    else if (groups[0].length === 2 && groups[1] && groups[1].length === 2) {
      cat = 2;
      const used = [...groups[0], ...groups[1]];
      five = [...used, rest(used)[0]].filter(Boolean);
    } else if (groups[0].length === 2) { cat = 1; five = [...groups[0], ...rest(groups[0]).slice(0, 3)]; }
    else { cat = 0; five = list.slice(0, 5); }
  }
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 16 + (five[i] ? five[i].n : 0);
  return score;
}

const mpFresh = () => ({ cards: [], inHand: false, folded: true, allIn: false, bet: 0, committed: 0, acted: false, fullActed: false, last: '' });

/** Neuer Tisch. players[0] ist der Gastgeber (sitzt schon), die anderen sind eingeladen. */
export function mpCreate({ id, buyIn, now, players }) {
  const { sb, bb } = mpBlinds(buyIn);
  return {
    id, buyIn, sb, bb, created: now, updated: now, started: false, closed: false, handNo: 0, dealer: -1,
    host: players[0].id,
    seats: players.map((p, i) => ({
      id: p.id, name: p.name, color: p.color || '#b46bff', st: i === 0 ? 'seated' : 'invited',
      stack: i === 0 ? buyIn : 0, paid: i === 0 ? buyIn : 0, cashout: 0, away: false, miss: 0, ...mpFresh(),
    })),
    hand: null,
    log: [],
  };
}

function mpLog(t, text) {
  t.log.push({ n: t.handNo, x: text });
  if (t.log.length > MP_LOG_MAX) t.log.splice(0, t.log.length - MP_LOG_MAX);
}

function mpNext(t, from, pred) {
  const n = t.seats.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + k) % n) + n) % n;
    if (pred(i)) return i;
  }
  return -1;
}

const mpLive = (t, i) => t.seats[i].inHand && !t.seats[i].folded;
const mpCanAct = (t, i) => mpLive(t, i) && !t.seats[i].allIn;
export const mpPot = (t) => t.seats.reduce((a, s) => a + s.committed, 0);
/** Wer in der nächsten Hand mitspielt. */
export const mpEligible = (t) => t.seats.map((s, i) => (s.st === 'seated' && s.stack > 0 && !s.away ? i : -1)).filter((i) => i >= 0);

function mpPost(t, i, amount, label) {
  const s = t.seats[i];
  const a = Math.min(amount, s.stack);
  s.stack -= a; s.bet += a; s.committed += a;
  if (s.stack === 0) s.allIn = true;
  s.last = label;
}

/** Neue Hand austeilen. → false, wenn weniger als zwei Spieler bereit sind. */
export function mpStartHand(t, now, randInt) {
  const playing = mpEligible(t);
  if (playing.length < 2) return false;
  t.handNo++;
  t.seats.forEach((s, i) => Object.assign(s, mpFresh(), { inHand: playing.includes(i), folded: !playing.includes(i) }));
  t.dealer = mpNext(t, t.dealer < 0 ? randInt(t.seats.length) : t.dealer, (i) => t.seats[i].inHand);
  const h = { no: t.handNo, deck: mpDeck(randInt), board: [], street: 'preflop', phase: 'betting', results: null, toAct: -1, deadline: 0, waitUntil: 0, nextAt: 0 };
  t.hand = h;
  const headsUp = playing.length === 2;
  h.sbIdx = headsUp ? t.dealer : mpNext(t, t.dealer, (i) => t.seats[i].inHand);
  h.bbIdx = mpNext(t, h.sbIdx, (i) => t.seats[i].inHand);
  mpPost(t, h.sbIdx, t.sb, 'Small Blind');
  mpPost(t, h.bbIdx, t.bb, 'Big Blind');
  h.currentBet = t.bb;
  h.minRaise = t.bb;
  for (let round = 0; round < 2; round++) {
    let i = t.dealer;
    for (let k = 0; k < playing.length; k++) {
      i = mpNext(t, i, (j) => t.seats[j].inHand);
      t.seats[i].cards.push(h.deck.pop());
    }
  }
  mpLog(t, `— Hand #${t.handNo} · Dealer: ${t.seats[t.dealer].name} · Blinds ${mpFmt(t.sb)}/${mpFmt(t.bb)} —`);
  h.toAct = mpNext(t, h.bbIdx, (i) => mpCanAct(t, i));
  mpCheckRound(t, now, h.toAct);
  return true;
}

/** Erlaubte Aktionen für Platz i. */
export function mpLegal(t, i) {
  const h = t.hand;
  const s = t.seats[i];
  const toCall = Math.max(0, h.currentBet - s.bet);
  const callAmount = Math.min(toCall, s.stack);
  const maxTo = s.bet + s.stack;
  const minTo = Math.min(maxTo, h.currentBet + h.minRaise);
  const canRaise = !s.fullActed && maxTo > h.currentBet;
  return { check: toCall === 0, call: toCall > 0, callAmount, raise: canRaise, minRaiseTo: minTo, maxRaiseTo: maxTo, allIn: s.stack > 0 && (canRaise || toCall >= s.stack) };
}

/** Aktion: 'fold' | 'check' | 'call' | 'raise' (amount = Gesamteinsatz dieser Straße) | 'allin'. → false, wenn nicht erlaubt. */
export function mpAct(t, i, type, amount, now, auto = false) {
  const h = t.hand;
  if (!h || h.phase !== 'betting' || h.toAct !== i) return false;
  const s = t.seats[i];
  const L = mpLegal(t, i);
  if (type === 'allin') {
    const to = s.bet + s.stack;
    type = to > h.currentBet && L.raise ? 'raise' : 'call';
    amount = to;
  }
  if (type === 'check' && !L.check) type = 'call';
  if (type === 'call' && L.check) type = 'check';
  if (type === 'raise' && !L.raise) type = L.check ? 'check' : 'call';
  if (!['fold', 'check', 'call', 'raise'].includes(type)) return false;
  const before = s.bet;
  if (type === 'fold') { s.folded = true; s.last = 'Fold'; }
  else if (type === 'check') s.last = 'Check';
  else if (type === 'call') {
    const a = L.callAmount;
    s.stack -= a; s.bet += a; s.committed += a;
    if (s.stack === 0) s.allIn = true;
    s.last = s.allIn ? 'All-in' : 'Call';
  } else {
    const to = Math.max(L.minRaiseTo, Math.min(Math.floor(Number(amount) || 0), L.maxRaiseTo));
    const add = to - s.bet;
    const prev = h.currentBet;
    s.stack -= add; s.bet += add; s.committed += add;
    if (s.stack === 0) s.allIn = true;
    if (to - prev >= h.minRaise) {
      h.minRaise = to - prev;
      for (const o of t.seats) if (o !== s) o.fullActed = false;
    }
    if (to > prev) {
      h.currentBet = to;
      for (const o of t.seats) if (o !== s) o.acted = false;
    }
    s.last = s.allIn ? 'All-in' : prev === 0 ? 'Bet' : 'Raise';
  }
  s.acted = true;
  s.fullActed = true;
  if (!auto) { s.miss = 0; s.away = false; }
  mpLog(t, `${s.name}: ${s.last}${s.bet > before && s.last !== 'Check' ? ` (${mpFmt(s.bet)})` : ''}${auto ? ' · Zeit abgelaufen' : ''}`);
  mpCheckRound(t, now, i);
  return true;
}

function mpCheckRound(t, now, from) {
  const h = t.hand;
  const live = t.seats.map((_, i) => i).filter((i) => mpLive(t, i));
  if (live.length === 1) { mpFinishFold(t, now, live[0]); return; }
  const actors = live.filter((i) => mpCanAct(t, i));
  const pending = actors.filter((i) => !t.seats[i].acted || t.seats[i].bet < h.currentBet);
  if (pending.length === 0 || (actors.length === 1 && t.seats[actors[0]].bet >= h.currentBet)) {
    h.phase = 'street-end';
    h.waitUntil = now + MP_STREET_MS;
    return;
  }
  h.toAct = mpNext(t, from === h.toAct && !t.seats[from].acted ? from - 1 : from, (i) => pending.includes(i));
  h.phase = 'betting';
  h.deadline = now + MP_TURN_MS;
}

/** Nächste Straße austeilen oder Showdown. */
export function mpNextStreet(t, now) {
  const h = t.hand;
  if (!h || h.phase !== 'street-end') return;
  for (const s of t.seats) { s.bet = 0; s.acted = false; s.fullActed = false; if (s.inHand && !s.folded && !s.allIn) s.last = ''; }
  h.currentBet = 0;
  h.minRaise = t.bb;
  const idx = MP_STREETS.indexOf(h.street);
  if (idx === 3) { mpShowdown(t, now); return; }
  h.street = MP_STREETS[idx + 1];
  h.deck.pop(); // Brennkarte
  const n = h.street === 'flop' ? 3 : 1;
  for (let k = 0; k < n; k++) h.board.push(h.deck.pop());
  mpLog(t, `${{ flop: 'Flop', turn: 'Turn', river: 'River' }[h.street]}: ${h.board.slice(-n).join(' ')}`);
  const actors = t.seats.map((_, i) => i).filter((i) => mpCanAct(t, i));
  if (actors.length >= 2) {
    h.phase = 'betting';
    h.toAct = mpNext(t, t.dealer, (i) => mpCanAct(t, i));
    h.deadline = now + MP_TURN_MS;
  } else {
    h.phase = 'street-end';
    h.waitUntil = now + MP_STREET_MS;
  }
}

function mpEndHand(t, now, results, wait) {
  const h = t.hand;
  for (const [i, a] of Object.entries(results.winnings)) t.seats[i].stack += a;
  h.results = results;
  h.phase = 'done';
  h.toAct = -1;
  h.nextAt = now + wait;
}

function mpFinishFold(t, now, w) {
  const total = mpPot(t);
  mpEndHand(t, now, { showdown: false, pots: [{ amount: total, winners: [w] }], winnings: { [w]: total }, shown: [] }, MP_RESULT_MS);
  mpLog(t, `${t.seats[w].name} gewinnt ${mpFmt(total)} – alle anderen haben gepasst.`);
}

/** Haupt- und Side-Pots aus den Einsätzen. */
export function mpPots(t) {
  const remaining = t.seats.map((s) => s.committed);
  const pots = [];
  while (remaining.some((x) => x > 0)) {
    const live = remaining.map((_, i) => i).filter((i) => mpLive(t, i) && remaining[i] > 0);
    if (!live.length) {
      const rest = remaining.reduce((a, b) => a + b, 0);
      if (pots.length) pots[pots.length - 1].amount += rest;
      break;
    }
    const lvl = Math.min(...live.map((i) => remaining[i]));
    let amount = 0;
    for (let i = 0; i < remaining.length; i++) {
      const x = Math.min(remaining[i], lvl);
      amount += x;
      remaining[i] -= x;
    }
    const prev = pots[pots.length - 1];
    if (prev && prev.eligible.join() === live.join()) prev.amount += amount;
    else pots.push({ amount, eligible: live });
  }
  return pots;
}

function mpShowdown(t, now) {
  const h = t.hand;
  h.street = 'showdown';
  const live = t.seats.map((_, i) => i).filter((i) => mpLive(t, i));
  const score = {};
  for (const i of live) score[i] = mpScore([...t.seats[i].cards, ...h.board]);
  const order = [];
  for (let k = 1; k <= t.seats.length; k++) order.push((t.dealer + k) % t.seats.length);
  const winnings = {};
  const pots = [];
  for (const p of mpPots(t)) {
    if (p.eligible.length === 1) {
      const w = p.eligible[0];
      winnings[w] = (winnings[w] || 0) + p.amount;
      pots.push({ amount: p.amount, winners: [w], uncontested: true });
      continue;
    }
    const best = Math.max(...p.eligible.map((i) => score[i]));
    const ws = order.filter((i) => p.eligible.includes(i) && score[i] === best);
    const share = Math.floor(p.amount / ws.length);
    let odd = p.amount - share * ws.length;
    for (const w of ws) {
      const extra = odd > 0 ? 1 : 0;
      odd -= extra;
      winnings[w] = (winnings[w] || 0) + share + extra;
    }
    pots.push({ amount: p.amount, winners: ws });
  }
  mpEndHand(t, now, { showdown: true, pots, winnings, shown: live }, MP_SHOWDOWN_MS);
  mpLog(t, `Showdown: ${live.map((i) => `${t.seats[i].name} ${t.seats[i].cards.join(' ')}`).join(' · ')}`);
  for (const p of pots) if (!p.uncontested) mpLog(t, `${p.winners.map((w) => t.seats[w].name).join(' & ')} ${p.winners.length > 1 ? 'teilen sich' : 'gewinnt'} ${mpFmt(p.amount)}.`);
}

/** Spieler i verlässt die Hand (Aufstehen): passt, auch wenn er nicht am Zug ist. */
function mpFoldOut(t, i, now) {
  const h = t.hand;
  if (!h || h.phase === 'done' || !mpLive(t, i)) return;
  if (h.phase === 'betting' && h.toAct === i) { mpAct(t, i, 'fold', 0, now); return; }
  const s = t.seats[i];
  s.folded = true;
  s.last = 'Fold';
  mpLog(t, `${s.name}: Fold`);
  const live = t.seats.map((_, k) => k).filter((k) => mpLive(t, k));
  if (live.length === 1) mpFinishFold(t, now, live[0]);
  else if (h.phase === 'betting') mpCheckRound(t, now, h.toAct);
}

// Befehl eines Spielers. cmd: 'start' | 'back' | 'rebuy' | 'leave' | 'join' | 'decline' | Poker-Aktion.
// → { ok, error?, cashout? }
export function mpCommand(t, i, cmd, amount, now) {
  const s = t.seats[i];
  if (!s) return { ok: false, error: 'seat' };
  if (t.closed) return { ok: false, error: 'closed' };
  if (cmd === 'join') {
    if (s.st !== 'invited') return { ok: false, error: 'state' };
    Object.assign(s, mpFresh(), { st: 'seated', stack: t.buyIn, paid: t.buyIn, away: false, miss: 0 });
    mpLog(t, `${s.name} setzt sich an den Tisch.`);
    return { ok: true };
  }
  if (cmd === 'decline') {
    if (s.st !== 'invited') return { ok: false, error: 'state' };
    s.st = 'declined';
    mpLog(t, `${s.name} hat abgesagt.`);
    if (!t.seats.some((x) => x.st === 'invited') && !t.started && t.seats.filter((x) => x.st === 'seated').length < 2) mpLog(t, 'Niemand mehr eingeladen – lade neue Freunde an einen neuen Tisch ein.');
    return { ok: true };
  }
  if (s.st !== 'seated') return { ok: false, error: 'state' };
  if (cmd === 'leave') {
    mpFoldOut(t, i, now);
    const out = s.stack;
    s.cashout += out;
    s.stack = 0;
    s.st = 'left';
    s.away = false;
    mpLog(t, `${s.name} steht auf (${mpFmt(out)} Chips).`);
    if (!t.seats.some((x) => x.st === 'seated')) t.closed = true;
    return { ok: true, cashout: out };
  }
  if (cmd === 'start') {
    if (t.started) return { ok: true };
    if (t.seats.filter((x) => x.st === 'seated' && x.stack > 0).length < 2) return { ok: false, error: 'players' };
    t.started = true;
    mpLog(t, `${s.name} startet das Spiel.`);
    return { ok: true };
  }
  if (cmd === 'back') { s.away = false; s.miss = 0; return { ok: true }; }
  if (cmd === 'rebuy') {
    if (s.stack > 0 || mpLive(t, i) && t.hand && t.hand.phase !== 'done') return { ok: false, error: 'state' };
    s.stack = t.buyIn;
    s.paid += t.buyIn;
    mpLog(t, `${s.name} kauft für ${mpFmt(t.buyIn)} nach.`);
    return { ok: true };
  }
  return mpAct(t, i, cmd, amount, now) ? { ok: true } : { ok: false, error: 'turn' };
}

/** Zeit-abhängige Schritte: Zug-Timer, nächste Straße, nächste Hand. → true, wenn sich etwas geändert hat. */
export function mpAdvance(t, now, randInt) {
  let changed = false;
  for (let guard = 0; guard < 60 && t.started && !t.closed; guard++) {
    const h = t.hand;
    if (!h || h.phase === 'done') {
      if (h && now < h.nextAt) break;
      if (!mpStartHand(t, now, randInt)) break;
      changed = true;
      continue;
    }
    if (h.phase === 'street-end') {
      if (now < h.waitUntil) break;
      mpNextStreet(t, now);
      changed = true;
      continue;
    }
    const s = t.seats[h.toAct];
    if (!(s.away || s.st !== 'seated' || now >= h.deadline)) break;
    if (!s.away && s.st === 'seated' && ++s.miss >= MP_MISS_AWAY) {
      s.away = true;
      mpLog(t, `${s.name} ist abwesend und setzt aus.`);
    }
    mpAct(t, h.toAct, mpLegal(t, h.toAct).check ? 'check' : 'fold', 0, now, true);
    changed = true;
  }
  if (changed) t.updated = now;
  return changed;
}

/** Sicht eines Spielers: fremde Karten nur beim Showdown, kein Deck. */
export function mpView(t, me, now) {
  const h = t.hand;
  const shown = h && h.phase === 'done' && h.results ? h.results.shown : [];
  return {
    id: t.id, buyIn: t.buyIn, sb: t.sb, bb: t.bb, host: t.host, started: t.started, closed: t.closed, handNo: t.handNo, dealer: t.dealer, me, now,
    seats: t.seats.map((s, i) => ({
      id: s.id, name: s.name, color: s.color, st: s.st, stack: s.stack, away: s.away, inHand: s.inHand, folded: s.folded, allIn: s.allIn,
      bet: s.bet, committed: s.committed, last: s.last,
      cards: i === me || shown.includes(i) ? s.cards : s.cards.map(() => null),
      ...(i === me ? { cashout: s.cashout, paid: s.paid } : {}),
    })),
    hand: h ? {
      no: h.no, street: h.street, board: h.board, phase: h.phase, toAct: h.toAct, deadline: h.deadline, nextAt: h.nextAt,
      currentBet: h.currentBet, sbIdx: h.sbIdx, bbIdx: h.bbIdx, results: h.results, pot: mpPot(t),
      legal: h.phase === 'betting' && h.toAct === me ? mpLegal(t, me) : null,
    } : null,
    log: t.log.slice(-25),
  };
}
// ==== ENGINE END ====
