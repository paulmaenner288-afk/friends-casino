// Logik-Tests für alle Spiele. Läuft im Browser (tests/index.html) und im Terminal (jsc -m).
// Verändert keinen Spielstand.

import * as slots from '../js/games/slots-logic.js';
import * as bj from '../js/games/blackjack-logic.js';
import * as pk from '../js/games/poker-logic.js';
import * as rl from '../js/games/roulette-logic.js';
import * as sc from '../js/games/scratch-logic.js';
import { randInt } from '../js/rng.js';

export function runTests(report) {
  let pass = 0;
  let fail = 0;
  const t = (name, cond, detail = '') => {
    if (cond) pass++; else fail++;
    report(cond, name, detail);
  };
  const C = (str) => str.split(' ').map((x) => ({ r: x.slice(0, -1), s: x.slice(-1), id: x }));

  // ---------- Zufall
  const counts = [0, 0, 0];
  for (let i = 0; i < 30000; i++) counts[randInt(3)]++;
  t('Zufall gleichverteilt (3 Werte)', counts.every((c) => Math.abs(c - 10000) < 400), counts.join(' / '));

  // ---------- Slots
  const ex = slots.exactRTP();
  t('Slots: Auszahlungsquote exakt 96,1 %', Math.abs(ex.rtp - 0.961) < 0.001, (ex.rtp * 100).toFixed(2) + ' %');
  t('Slots: Wild ersetzt', slots.lineResult(['wild', 'bell', 'bell', 'lemon', 'bell']).symbol === 'bell');
  t('Slots: 5 Wild = Höchstgewinn', slots.lineResult(['wild', 'wild', 'wild', 'wild', 'wild']).mult === 2500);
  t('Slots: Wild-Reihe schlägt kleineres Symbol', slots.lineResult(['wild', 'wild', 'wild', 'cherry', 'lemon']).symbol === 'wild');
  t('Slots: Kein Gewinn bei 2 gleichen', slots.lineResult(['star', 'star', 'bell', 'star', 'star']) === null);
  const grid = [
    ['seven', 'seven', 'seven', 'seven', 'seven'],
    ['cherry', 'lemon', 'bell', 'star', 'diamond'],
    ['lemon', 'bell', 'cherry', 'diamond', 'star'],
  ];
  const ev = slots.evaluate(grid, 100);
  t('Slots: 5×7 auf Linie 2 = JACKPOT', ev.jackpot && ev.tier === 'jackpot' && ev.wins.some((w) => w.line === 1 && w.amount === 10000), ev.total);
  let paid = 0;
  const N = 40000;
  for (let i = 0; i < N; i++) paid += slots.evaluate(slots.spinGrid(), 100).total;
  t('Slots: Simulation nahe 96 %', Math.abs(paid / (N * 100) - 0.961) < 0.06, ((paid / (N * 100)) * 100).toFixed(1) + ' %');

  // ---------- Blackjack
  t('BJ: A+K = 21 soft', bj.handValue(C('A♠ K♥')).total === 21);
  t('BJ: A+A+9 = 21', bj.handValue(C('A♠ A♥ 9♦')).total === 21);
  t('BJ: A+6 ist Soft 17', bj.handValue(C('A♠ 6♥')).total === 17 && bj.handValue(C('A♠ 6♥')).soft);
  t('BJ: K+Q+5 = 25', bj.handValue(C('K♠ Q♥ 5♦')).total === 25);
  // Dealer steht auf Soft 17
  const r1 = { shoe: C('5♣ 5♣ 5♣'), hands: [{ cards: C('10♠ 8♥'), bet: 100, done: true }], dealer: C('A♠ 6♥'), phase: 'dealer', active: 0 };
  bj.playDealer(r1);
  t('BJ: Dealer steht auf Soft 17', r1.dealer.length === 2 && r1.hands[0].result === 'win' && r1.hands[0].payout === 200);
  const r2 = { shoe: C('5♣ 2♦'), hands: [{ cards: C('10♠ 8♥'), bet: 100, done: true }], dealer: C('10♠ 6♥'), phase: 'dealer', active: 0 };
  bj.playDealer(r2);
  t('BJ: Dealer zieht auf 16', r2.dealer.length === 3, bj.handValue(r2.dealer).total);
  const r3 = { shoe: [], hands: [{ cards: C('A♠ K♥'), bet: 100, fromSplit: false }], dealer: C('10♠ 7♥'), phase: 'player', active: 0 };
  bj.settle(r3);
  t('BJ: Blackjack zahlt 3:2', r3.hands[0].payout === 250);
  const r4 = { shoe: [], hands: [{ cards: C('A♠ K♥'), bet: 100, fromSplit: true }], dealer: C('10♠ 7♥'), phase: 'player', active: 0 };
  bj.settle(r4);
  t('BJ: 21 nach Split zahlt 1:1', r4.hands[0].payout === 200);
  const r5 = { shoe: [], hands: [{ cards: C('10♠ 9♥'), bet: 100 }], dealer: C('A♠ K♥'), phase: 'player', active: 0 };
  bj.settle(r5);
  t('BJ: Dealer-Blackjack schlägt 19', r5.hands[0].payout === 0);
  // Simulation mit einfacher Strategie
  let shoe = null;
  let staked = 0;
  let back = 0;
  let ok = true;
  for (let i = 0; i < 20000; i++) {
    const r = bj.newRound(shoe, 100);
    shoe = r.shoe;
    let budget = 1e9;
    while (r.phase === 'player') {
      const h = bj.activeHand(r);
      const v = bj.handValue(h.cards).total;
      if (bj.canSplit(r, budget) && ['A', '8'].includes(h.cards[0].r)) bj.split(r, budget);
      else if (bj.canDouble(r, budget) && (v === 10 || v === 11) && !bj.handValue(h.cards).soft) bj.double(r, budget);
      else if (v < 17 && !(v >= 12 && bj.points(r.dealer[0]) <= 6)) bj.hit(r);
      else bj.stand(r);
    }
    if (r.phase === 'dealer') bj.playDealer(r);
    if (r.phase !== 'done' || r.hands.some((h) => !h.result)) ok = false;
    staked += r.staked;
    back += r.payout;
  }
  t('BJ: 20.000 Runden ohne Fehler', ok);
  t('BJ: Quote bei einfacher Strategie realistisch (95–101 %)', back / staked > 0.95 && back / staked < 1.01, ((back / staked) * 100).toFixed(1) + ' %');

  // ---------- Poker
  const E = (s) => pk.evaluate(C(s));
  t('Poker: Royal Flush', E('A♠ K♠ Q♠ J♠ 10♠ 2♥ 3♦').name === 'Royal Flush');
  t('Poker: Straight Flush', E('9♥ 8♥ 7♥ 6♥ 5♥ A♣ A♦').cat === 8);
  t('Poker: Vierling', E('7♠ 7♥ 7♦ 7♣ K♠ 2♥ 3♦').name === 'Vierling Siebenen');
  t('Poker: Full House aus zwei Drillingen', E('K♠ K♥ K♦ 5♣ 5♠ 5♥ 2♦').name === 'Full House: Könige über Fünfen');
  t('Poker: Flush schlägt Straße', E('2♠ 7♠ 9♠ J♠ K♠ 3♥ 4♦').score > E('9♠ 10♥ J♦ Q♣ K♠ 2♥ 3♦').score);
  t('Poker: Wheel (A–5) ist Straße bis Fünf', E('A♠ 2♥ 3♦ 4♣ 5♠ 9♥ K♦').name === 'Straße bis Fünf');
  t('Poker: 6-hoch-Straße schlägt Wheel', E('2♥ 3♦ 4♣ 5♠ 6♥ K♦ 9♣').score > E('A♠ 2♥ 3♦ 4♣ 5♠ 9♥ K♦').score);
  t('Poker: Kicker entscheidet', E('A♠ A♥ K♦ 7♣ 5♠ 3♥ 2♦').score > E('A♣ A♦ Q♦ 7♥ 5♣ 3♠ 2♣').score);
  t('Poker: Zwei Paare nehmen die höchsten', E('A♠ A♥ 8♦ 8♣ 5♠ 5♥ K♦').name === 'Zwei Paare: Asse und Achten');
  t('Poker: Zwei Paare, Kicker vom dritten Paar', E('A♠ A♥ 8♦ 8♣ 5♠ 5♥ 2♦').best.length === 5);
  t('Poker: Split bei gleicher Hand (Board spielt)', E('2♠ 3♥ A♦ K♦ Q♦ J♦ 10♣').score === E('4♠ 5♥ A♦ K♦ Q♦ J♦ 10♣').score);
  t('Poker: Startkarten-Beschreibung', pk.describeHole(C('K♠ A♠')) === 'Ass-König, gleiche Farbe');
  const eqAA = pk.equity(C('A♠ A♥'), [], 1, 2000);
  t('Poker: AA gegen eine Hand ≈ 85 %', eqAA > 0.8 && eqAA < 0.9, (eqAA * 100).toFixed(1) + ' %');

  // Side-Pot: A all-in 100, B und C je 300
  const g = new pk.PokerGame({ seats: [{ name: 'A', stack: 1000 }, { name: 'B', stack: 1000 }, { name: 'C', stack: 1000 }], sb: 10, bb: 20 });
  g.seats[0].committed = 100; g.seats[1].committed = 300; g.seats[2].committed = 300;
  g.seats.forEach((s) => { s.folded = false; });
  const pots = g.buildPots();
  t('Poker: Haupt- und Side-Pot', pots.length === 2 && pots[0].amount === 300 && pots[1].amount === 400 && pots[1].eligible.join() === '1,2', JSON.stringify(pots));
  g.seats[2].folded = true;
  g.seats[1].committed = 500; g.seats[2].committed = 200;
  const pots2 = g.buildPots();
  t('Poker: Gefoldete zahlen ein, Überschuss geht zurück', pots2.reduce((s, p) => s + p.amount, 0) === 800 && pots2[pots2.length - 1].eligible.join() === '1', JSON.stringify(pots2));

  // Viele Bot-Hände: Chips bleiben erhalten, keine Endlosschleifen
  const table = new pk.PokerGame({
    seats: pk.BOT_NAMES.slice(0, 6).map(([name]) => ({ name, stack: 2000, style: pk.makeStyle() })),
    sb: 10, bb: 20,
  });
  let conserved = true;
  let hands = 0;
  let showdowns = 0;
  let steps = 0;
  let stuck = false;
  for (let h = 0; h < 400; h++) {
    for (const s of table.seats) if (s.stack === 0) s.stack = 2000; // Nachkauf
    const before = table.seats.reduce((a, s) => a + s.stack, 0);
    table.startHand();
    let guard = 0;
    while (table.phase !== 'done') {
      if (++guard > 500) { stuck = true; break; }
      if (table.phase === 'betting') {
        const d = pk.botDecide(table, table.toAct);
        table.act(table.toAct, d.type, d.amount);
        steps++;
      } else if (table.phase === 'street-end') table.nextStreet();
    }
    if (stuck) break;
    const after = table.seats.reduce((a, s) => a + s.stack, 0);
    if (after !== before) conserved = false;
    hands++;
    if (table.results.showdown) showdowns++;
  }
  t('Poker: 400 Bot-Hände ohne Hänger', !stuck && hands === 400, `${steps} Aktionen, ${showdowns} Showdowns`);
  t('Poker: Chips bleiben erhalten', conserved);

  // ---------- Roulette
  t('Roulette: 37 Fächer, jede Zahl einmal', rl.WHEEL.length === 37 && new Set(rl.WHEEL).size === 37);
  t('Roulette: Null verliert Rot', rl.settle({ red: 100 }, 0).total === 0);
  t('Roulette: Zahl zahlt 35:1', rl.settle({ n17: 10 }, 17).total === 360);
  t('Roulette: Dutzend zahlt 2:1', rl.settle({ d2: 100 }, 24).total === 300 && rl.settle({ d2: 100 }, 25).total === 0);
  t('Roulette: Kolonnen', rl.covers('c1', 34) && rl.covers('c3', 36) && rl.covers('c2', 2));
  let rtpAll = true;
  for (const key of ['red', 'black', 'even', 'odd', 'low', 'high', 'd1', 'd3', 'c2', 'n0', 'n36']) {
    let back2 = 0;
    for (let n = 0; n <= 36; n++) back2 += rl.settle({ [key]: 1 }, n).total;
    if (back2 !== 36) rtpAll = false;
  }
  t('Roulette: jede Wette hat 97,3 % Quote (36/37)', rtpAll);

  // ---------- Rubbellos
  t('Rubbellos: Quote 90 %', Math.abs(sc.rtp() - 0.9) < 1e-9);
  let clean = true;
  for (let i = 0; i < 5000; i++) {
    const tk = sc.newTicket();
    const cnt = {};
    tk.cells.forEach((c) => { cnt[c] = (cnt[c] || 0) + 1; });
    const triples = Object.entries(cnt).filter(([, n]) => n >= 3).map(([k]) => k);
    if (tk.cells.length !== 9) clean = false;
    if (tk.prize ? triples.length !== 1 || triples[0] !== tk.prize.sym : triples.length !== 0) clean = false;
  }
  t('Rubbellos: Feld zeigt genau den gezogenen Gewinn', clean);

  return { pass, fail };
}
