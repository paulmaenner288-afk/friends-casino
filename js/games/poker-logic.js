// Texas Hold'em No-Limit: Handbewertung, Tischablauf mit Blinds, Side-Pots und Computer-Gegnern.

import { newDeck, RANK_NUM, SUITS, RANKS } from '../cards.js';
import { random, randInt } from '../rng.js';

// ---------------------------------------------------------------- Handbewertung

export const CAT_NAMES = ['Höchste Karte', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush'];

const ONE = { 1: 'Ass', 2: 'Zwei', 3: 'Drei', 4: 'Vier', 5: 'Fünf', 6: 'Sechs', 7: 'Sieben', 8: 'Acht', 9: 'Neun', 10: 'Zehn', 11: 'Bube', 12: 'Dame', 13: 'König', 14: 'Ass' };
const MANY = { 2: 'Zweien', 3: 'Dreien', 4: 'Vieren', 5: 'Fünfen', 6: 'Sechsen', 7: 'Siebenen', 8: 'Achten', 9: 'Neunen', 10: 'Zehnen', 11: 'Buben', 12: 'Damen', 13: 'Könige', 14: 'Asse' };

function straightIn(list) {
  // list: [{c, n}] absteigend, Ränge eindeutig
  const u = list.slice();
  if (u.length && u[0].n === 14) u.push({ c: u[0].c, n: 1 });
  for (let i = 0; i + 4 < u.length; i++) {
    if (u[i].n - u[i + 4].n === 4) return u.slice(i, i + 5);
  }
  return null;
}

function uniqueDesc(list) {
  const out = [];
  let last = 0;
  for (const x of list) if (x.n !== last) { out.push(x); last = x.n; }
  return out;
}

/**
 * Beste 5-Karten-Hand aus 5–7 Karten.
 * → { score, cat, best: [Karten], name, catName }
 */
export function evaluate(cards, withName = true) {
  const list = cards.map((c) => ({ c, n: RANK_NUM[c.r] })).sort((a, b) => b.n - a.n);
  const suits = { '♠': [], '♥': [], '♦': [], '♣': [] };
  for (const x of list) suits[x.c.s].push(x);
  let flush = null;
  for (const s of SUITS) if (suits[s].length >= 5) flush = suits[s];

  let cat;
  let five;
  if (flush && (five = straightIn(flush))) {
    cat = 8;
  } else {
    const groups = [];
    for (const x of list) {
      const g = groups[groups.length - 1];
      if (g && g[0].n === x.n) g.push(x);
      else groups.push([x]);
    }
    groups.sort((a, b) => b.length - a.length || b[0].n - a[0].n);
    const rest = (used) => list.filter((x) => !used.includes(x));
    if (groups[0].length === 4) {
      cat = 7;
      five = [...groups[0], rest(groups[0])[0]];
    } else if (groups[0].length === 3 && groups[1] && groups[1].length >= 2) {
      cat = 6;
      five = [...groups[0], ...groups[1].slice(0, 2)];
    } else if (flush) {
      cat = 5;
      five = flush.slice(0, 5);
    } else if ((five = straightIn(uniqueDesc(list)))) {
      cat = 4;
    } else if (groups[0].length === 3) {
      cat = 3;
      five = [...groups[0], ...rest(groups[0]).slice(0, 2)];
    } else if (groups[0].length === 2 && groups[1] && groups[1].length === 2) {
      cat = 2;
      const used = [...groups[0], ...groups[1]];
      five = [...used, rest(used)[0]].filter(Boolean);
    } else if (groups[0].length === 2) {
      cat = 1;
      five = [...groups[0], ...rest(groups[0]).slice(0, 3)];
    } else {
      cat = 0;
      five = list.slice(0, 5);
    }
  }
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 16 + (five[i] ? five[i].n : 0);
  const res = { score, cat, best: five.map((x) => x.c) };
  if (withName) {
    const n = five.map((x) => x.n);
    const royal = cat === 8 && n[0] === 14;
    res.catName = royal ? CAT_NAMES[9] : CAT_NAMES[cat];
    res.name = [
      () => `Höchste Karte: ${ONE[n[0]]}`,
      () => `Paar ${MANY[n[0]]}`,
      () => `Zwei Paare: ${MANY[n[0]]} und ${MANY[n[2]]}`,
      () => `Drilling ${MANY[n[0]]}`,
      () => `Straße bis ${ONE[n[0]]}`,
      () => `Flush, ${ONE[n[0]]} hoch`,
      () => `Full House: ${MANY[n[0]]} über ${MANY[n[3]]}`,
      () => `Vierling ${MANY[n[0]]}`,
      () => (royal ? 'Royal Flush' : `Straight Flush bis ${ONE[n[0]]}`),
    ][cat]();
  }
  return res;
}

/** Beschreibung der zwei Startkarten, z. B. „Ass-König, gleiche Farbe“. */
export function describeHole(hole) {
  const [a, b] = [...hole].sort((x, y) => RANK_NUM[y.r] - RANK_NUM[x.r]);
  const na = RANK_NUM[a.r];
  const nb = RANK_NUM[b.r];
  if (na === nb) return `Paar ${MANY[na]}`;
  return `${ONE[na]}-${ONE[nb]}${a.s === b.s ? ', gleiche Farbe' : ''}`;
}

const FULL = [];
for (const s of SUITS) for (const r of RANKS) FULL.push({ r, s, id: `${r}${s}` });
const key = (c) => c.r + c.s;

/** Gewinnchance per Monte-Carlo gegen opponents zufällige Hände. */
export function equity(hole, board, opponents, iters = 300) {
  if (opponents <= 0) return 1;
  const known = new Set([...hole, ...board].map(key));
  const deck = FULL.filter((c) => !known.has(key(c)));
  const need = opponents * 2 + (5 - board.length);
  let wins = 0;
  const full = board.slice();
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(random() * (deck.length - i));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    let k = 0;
    full.length = board.length;
    while (full.length < 5) full.push(deck[k++]);
    const mine = evaluate([...hole, ...full], false).score;
    let best = 0;
    let ties = 0;
    for (let o = 0; o < opponents; o++) {
      const s = evaluate([deck[k++], deck[k++], ...full], false).score;
      if (s > best) { best = s; ties = 0; }
      if (s === best) ties++;
    }
    if (mine > best) wins += 1;
    else if (mine === best) wins += 1 / (ties + 1);
  }
  return wins / iters;
}

// ---------------------------------------------------------------- Tisch

export const STREETS = ['preflop', 'flop', 'turn', 'river'];
export const STREET_NAMES = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River', showdown: 'Showdown' };

export class PokerGame {
  /**
   * seats: [{ name, avatar, human, style, stack }] – Plätze mit stack 0 sitzen aus.
   */
  constructor({ seats, sb, bb }) {
    this.seats = seats.map((s) => ({ ...s, cards: [], folded: true, allIn: false, bet: 0, committed: 0, acted: false, fullActed: false, lastAction: '' }));
    this.sb = sb;
    this.bb = bb;
    this.dealer = -1;
    this.board = [];
    this.phase = 'idle';
    this.handNo = 0;
  }

  inHand(i) { const s = this.seats[i]; return s && !s.folded; }
  canAct(i) { const s = this.seats[i]; return s && !s.folded && !s.allIn; }

  nextIdx(from, pred) {
    const n = this.seats.length;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (pred(i)) return i;
    }
    return -1;
  }

  pot() { return this.seats.reduce((s, x) => s + x.committed, 0); }
  potBeforeStreet() { return this.seats.reduce((s, x) => s + x.committed - x.bet, 0); }

  startHand() {
    const playing = this.seats.map((s, i) => (s.stack > 0 ? i : -1)).filter((i) => i >= 0);
    if (playing.length < 2) throw new Error('Zu wenige Spieler');
    this.handNo++;
    for (const s of this.seats) {
      Object.assign(s, { cards: [], folded: s.stack <= 0, allIn: false, bet: 0, committed: 0, acted: false, fullActed: false, lastAction: '', result: null });
    }
    this.dealer = this.nextIdx(this.dealer < 0 ? randInt(this.seats.length) : this.dealer, (i) => this.inHand(i));
    this.deck = newDeck(1);
    this.board = [];
    this.street = 'preflop';
    this.results = null;
    this.log = [];

    const headsUp = playing.length === 2;
    this.sbIdx = headsUp ? this.dealer : this.nextIdx(this.dealer, (i) => this.inHand(i));
    this.bbIdx = this.nextIdx(this.sbIdx, (i) => this.inHand(i));
    this.post(this.sbIdx, this.sb, 'Small Blind');
    this.post(this.bbIdx, this.bb, 'Big Blind');
    this.currentBet = this.bb;
    this.minRaise = this.bb;

    // Karten austeilen: je eine Runde, links vom Dealer beginnend
    for (let round = 0; round < 2; round++) {
      let i = this.dealer;
      for (let k = 0; k < playing.length; k++) {
        i = this.nextIdx(i, (j) => this.inHand(j));
        this.seats[i].cards.push(this.deck.pop());
      }
    }
    this.phase = 'betting';
    this.toAct = this.nextIdx(this.bbIdx, (i) => this.canAct(i));
    this.checkRoundState();
  }

  post(i, amount, label) {
    const s = this.seats[i];
    const a = Math.min(amount, s.stack);
    s.stack -= a;
    s.bet += a;
    s.committed += a;
    if (s.stack === 0) s.allIn = true;
    s.lastAction = label;
  }

  /** Erlaubte Aktionen für Platz i. */
  legal(i) {
    const s = this.seats[i];
    const toCall = Math.max(0, this.currentBet - s.bet);
    const callAmount = Math.min(toCall, s.stack);
    const maxTo = s.bet + s.stack;
    const minTo = Math.min(maxTo, this.currentBet + this.minRaise);
    const canRaise = !s.fullActed && maxTo > this.currentBet;
    return {
      check: toCall === 0,
      call: toCall > 0,
      callAmount,
      raise: canRaise,
      minRaiseTo: minTo,
      maxRaiseTo: maxTo,
      allIn: s.stack > 0 && (canRaise || toCall >= s.stack),
    };
  }

  /** Aktion ausführen: 'fold' | 'check' | 'call' | 'raise' (amount = Gesamteinsatz dieser Runde) | 'allin'. */
  act(i, type, amount = 0) {
    if (this.phase !== 'betting' || i !== this.toAct) throw new Error('Nicht am Zug');
    const s = this.seats[i];
    const L = this.legal(i);
    if (type === 'allin') {
      const to = s.bet + s.stack;
      type = to > this.currentBet && L.raise ? 'raise' : 'call';
      amount = to;
    }
    if (type === 'check' && !L.check) type = 'call';
    if (type === 'raise' && !L.raise) type = L.check ? 'check' : 'call';

    if (type === 'fold') {
      s.folded = true;
      s.lastAction = 'Fold';
    } else if (type === 'check') {
      s.lastAction = 'Check';
    } else if (type === 'call') {
      const a = L.callAmount;
      s.stack -= a; s.bet += a; s.committed += a;
      if (s.stack === 0) s.allIn = true;
      s.lastAction = s.allIn ? 'All-in' : 'Call';
    } else if (type === 'raise') {
      let to = Math.max(L.minRaiseTo, Math.min(Math.floor(amount), L.maxRaiseTo));
      const add = to - s.bet;
      const prevBet = this.currentBet;
      s.stack -= add; s.bet += add; s.committed += add;
      if (s.stack === 0) s.allIn = true;
      const increment = to - prevBet;
      if (increment >= this.minRaise) {
        this.minRaise = increment;
        for (const o of this.seats) if (o !== s) o.fullActed = false;
      }
      if (to > prevBet) {
        this.currentBet = to;
        for (const o of this.seats) if (o !== s) o.acted = false;
      }
      s.lastAction = s.allIn ? 'All-in' : prevBet === 0 ? 'Bet' : 'Raise';
      this.lastAggressor = i;
    }
    s.acted = true;
    s.fullActed = true;
    this.log.push({ seat: i, action: s.lastAction, bet: s.bet, street: this.street });
    this.checkRoundState(i);
  }

  checkRoundState(from = this.toAct) {
    const live = this.seats.map((_, i) => i).filter((i) => this.inHand(i));
    if (live.length === 1) {
      this.finishFold(live[0]);
      return;
    }
    const actors = live.filter((i) => this.canAct(i));
    const pending = actors.filter((i) => !this.seats[i].acted || this.seats[i].bet < this.currentBet);
    if (pending.length === 0 || (actors.length <= 1 && pending.length === 0)) {
      this.phase = 'street-end';
      return;
    }
    // Spieler, die nur noch allein gegen All-ins stehen und schon passend gesetzt haben, sind fertig
    if (actors.length === 1 && this.seats[actors[0]].bet >= this.currentBet) {
      this.phase = 'street-end';
      return;
    }
    this.toAct = this.nextIdx(from === this.toAct && !this.seats[from]?.acted ? from - 1 : from, (i) => pending.includes(i));
    this.phase = 'betting';
  }

  /** Nächste Straße austeilen oder Showdown. */
  nextStreet() {
    if (this.phase !== 'street-end') return;
    for (const s of this.seats) { s.bet = 0; s.acted = false; s.fullActed = false; if (!s.folded && !s.allIn) s.lastAction = ''; }
    this.currentBet = 0;
    this.minRaise = this.bb;
    const idx = STREETS.indexOf(this.street);
    if (idx === 3) {
      this.showdown();
      return;
    }
    this.street = STREETS[idx + 1];
    this.deck.pop(); // Brennkarte
    const n = this.street === 'flop' ? 3 : 1;
    for (let k = 0; k < n; k++) this.board.push(this.deck.pop());
    const actors = this.seats.map((_, i) => i).filter((i) => this.canAct(i));
    if (actors.length >= 2) {
      this.phase = 'betting';
      this.toAct = this.nextIdx(this.dealer, (i) => this.canAct(i));
    } else {
      this.phase = 'street-end'; // alle (bis auf einen) All-in: Karten werden einfach aufgedeckt
    }
  }

  /** Alle anderen haben gepasst. */
  finishFold(winner) {
    const total = this.pot();
    this.seats[winner].stack += total;
    this.results = {
      showdown: false,
      pots: [{ amount: total, winners: [winner], hand: null }],
      winnings: { [winner]: total },
      shown: [],
    };
    this.phase = 'done';
  }

  /** Pots aus den Einsätzen bilden (Haupt- und Side-Pots). */
  buildPots() {
    const remaining = this.seats.map((s) => s.committed);
    const pots = [];
    while (remaining.some((x) => x > 0)) {
      const live = remaining.map((_, i) => i).filter((i) => this.inHand(i) && remaining[i] > 0);
      if (live.length === 0) {
        const rest = remaining.reduce((a, b) => a + b, 0);
        if (pots.length) pots[pots.length - 1].amount += rest;
        break;
      }
      const lvl = Math.min(...live.map((i) => remaining[i]));
      let amount = 0;
      for (let i = 0; i < remaining.length; i++) {
        const t = Math.min(remaining[i], lvl);
        amount += t;
        remaining[i] -= t;
      }
      const prev = pots[pots.length - 1];
      if (prev && prev.eligible.join() === live.join()) prev.amount += amount;
      else pots.push({ amount, eligible: live });
    }
    return pots;
  }

  showdown() {
    this.street = 'showdown';
    const live = this.seats.map((_, i) => i).filter((i) => this.inHand(i));
    const evals = {};
    for (const i of live) evals[i] = evaluate([...this.seats[i].cards, ...this.board]);
    const pots = this.buildPots();
    const winnings = {};
    const out = [];
    // Reihenfolge für ungerade Chips: links vom Dealer
    const order = [];
    for (let k = 1; k <= this.seats.length; k++) order.push((this.dealer + k) % this.seats.length);
    for (const p of pots) {
      if (p.eligible.length === 1) {
        const w = p.eligible[0];
        winnings[w] = (winnings[w] || 0) + p.amount;
        out.push({ amount: p.amount, winners: [w], hand: evals[w], uncontested: true });
        continue;
      }
      const best = Math.max(...p.eligible.map((i) => evals[i].score));
      const ws = order.filter((i) => p.eligible.includes(i) && evals[i].score === best);
      const share = Math.floor(p.amount / ws.length);
      let odd = p.amount - share * ws.length;
      for (const w of ws) {
        const extra = odd > 0 ? 1 : 0;
        odd -= extra;
        winnings[w] = (winnings[w] || 0) + share + extra;
      }
      out.push({ amount: p.amount, winners: ws, hand: evals[ws[0]] });
    }
    for (const [i, a] of Object.entries(winnings)) this.seats[i].stack += a;
    this.results = { showdown: true, pots: out, winnings, evals, shown: live };
    this.phase = 'done';
  }
}

// ---------------------------------------------------------------- Computer-Gegner

export const BOT_NAMES = [
  ['Bluff-Bernd', '🦊'], ['Chip-Charlotte', '🐱'], ['Zocker-Zoe', '🦄'], ['All-in-Olli', '🦁'],
  ['Pokerface Paula', '🐼'], ['Karten-Kalle', '🐻'], ['Glücks-Günther', '🍀'], ['Ass-Anja', '🦉'],
  ['River-Rudi', '🐸'], ['Flush-Frieda', '🐙'], ['Big-Blind-Bob', '🐷'], ['Tilt-Tilo', '🐯'],
  ['Jetons-Jutta', '🐨'], ['Dealer-Dieter', '🐧'], ['Royal-Renate', '👑'], ['Check-Chris', '🐢'],
  ['Mogel-Moritz', '🦝'], ['Hasardeur-Hanna', '🐝'],
];

export function makeStyle() {
  return { tight: 0.2 + random() * 0.6, aggr: 0.2 + random() * 0.7, bluff: random() * 0.8 };
}

/**
 * Entscheidung eines Computer-Gegners → { type, amount }.
 * Grundlage: geschätzte Gewinnchance, Pot-Odds und die Persönlichkeit des Bots.
 */
export function botDecide(g, i) {
  const s = g.seats[i];
  const L = g.legal(i);
  const opp = g.seats.filter((x, j) => j !== i && !x.folded).length;
  const eq = equity(s.cards, g.board, opp, g.board.length ? 260 : 160);
  const pot = g.pot();
  const call = L.callAmount;
  const odds = call / (pot + call || 1);
  const { tight, aggr, bluff } = s.style || makeStyle();
  const fair = 1 / (opp + 1);
  const rel = eq / fair; // >1: besser als der Durchschnitt
  const noise = (random() - 0.5) * 0.12;
  const pre = g.street === 'preflop';

  const raiseTo = (frac) => {
    const target = g.currentBet + Math.max(g.minRaise, Math.round((pot * frac) / g.sb) * g.sb);
    let to = Math.max(L.minRaiseTo, Math.min(target, L.maxRaiseTo));
    if (to > (s.stack + s.bet) * 0.65) to = L.maxRaiseTo; // dann gleich alles
    return { type: to >= L.maxRaiseTo ? 'allin' : 'raise', amount: to };
  };

  if (pre) {
    const callBB = call / g.bb;
    const share = call / (s.stack + s.bet + 1);
    if (L.check) {
      if (L.raise && rel + noise > 1.6 - aggr * 0.3 && random() < 0.5 + aggr * 0.4) return raiseTo(0.8 + random() * 0.6);
      return { type: 'check' };
    }
    if (share > 0.35) return eq > odds * (1.05 + tight * 0.3) ? { type: 'call' } : { type: 'fold' };
    if (L.raise && rel + noise > 2.0 && random() < 0.4 + aggr * 0.5) return raiseTo(1 + random() * 0.7);
    if (rel + noise > 1.25 + tight * 0.3 && callBB <= 6 + aggr * 8) return { type: 'call' };
    if (rel + noise > 0.95 + tight * 0.3 && callBB <= 1.01 && random() < 0.75 - tight * 0.4) return { type: 'call' };
    if (rel > 1.05 && callBB <= 3 && random() < 0.35) return { type: 'call' };
    return { type: 'fold' };
  }

  if (L.check) {
    if (L.raise && (eq > 0.62 - aggr * 0.08 || rel > 1.9 - aggr * 0.4) && random() < 0.5 + aggr * 0.45) return raiseTo(0.45 + random() * 0.55);
    if (L.raise && random() < bluff * 0.2) return raiseTo(0.35 + random() * 0.3);
    return { type: 'check' };
  }
  const needed = odds * (1 + tight * 0.5) + 0.03;
  if (L.raise && eq > 0.72 + (1 - aggr) * 0.1 && random() < 0.4 + aggr * 0.5) return raiseTo(0.6 + random() * 0.6);
  if (eq + noise > needed) return { type: 'call' };
  if (L.raise && call < pot * 0.4 && random() < bluff * 0.06) return raiseTo(0.9);
  return { type: 'fold' };
}
