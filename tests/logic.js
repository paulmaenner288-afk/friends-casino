// Logik-Tests für alle Spiele. Läuft im Browser (tests/index.html) und im Terminal (jsc -m).
// Verändert keinen Spielstand.

import * as slots from '../js/games/slots-logic.js';
import * as bj from '../js/games/blackjack-logic.js';
import * as pk from '../js/games/poker-logic.js';
import * as rl from '../js/games/roulette-logic.js';
import * as sc from '../js/games/scratch-logic.js';
import * as gm from '../js/games/gamble-logic.js';
import { randInt } from '../js/rng.js';
import { gameTests } from './games.js';
import { mpTests } from './mp.js';
import { v15Tests } from './v15.js';
import { v151Tests } from './v151.js';
import { v160Tests } from './v160.js';
import { v161Tests } from './v161.js';
import { v180Tests } from './v180.js';
import { v200Tests } from './v200.js';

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
  const { MACHINES: M } = slots;
  const fo = M.fortune;
  t('Slots: Wild ersetzt', slots.lineResult(fo, ['wild', 'bell', 'bell', 'lemon', 'bell']).symbol === 'bell');
  t('Slots: 5 Wild = Höchstgewinn', slots.lineResult(fo, ['wild', 'wild', 'wild', 'wild', 'wild']).mult === fo.pays.wild[5]);
  t('Slots: Wild-Reihe schlägt kleineres Symbol', slots.lineResult(fo, ['wild', 'wild', 'wild', 'cherry', 'lemon']).symbol === 'wild');
  t('Slots: Kein Gewinn bei 2 gleichen', slots.lineResult(fo, ['star', 'star', 'bell', 'star', 'star']) === null);
  t('Slots: Wild ersetzt keinen Scatter', slots.lineResult(fo, ['clover', 'wild', 'clover', 'bell', 'bell']) === null);
  const grid = [
    ['seven', 'seven', 'seven', 'seven', 'seven'],
    ['cherry', 'lemon', 'bell', 'star', 'diamond'],
    ['lemon', 'bell', 'cherry', 'diamond', 'star'],
  ];
  const ev = slots.evaluate(fo, grid, 100);
  t('Slots: 5×7 auf Linie 2 = JACKPOT', ev.jackpot && ev.tier === 'jackpot' && ev.wins.some((w) => w.line === 1 && w.amount === fo.pays.seven[5] * 10), ev.total);
  const sg = [
    ['clover', 'lemon', 'bell', 'star', 'clover'],
    ['cherry', 'clover', 'diamond', 'star', 'lemon'],
    ['lemon', 'bell', 'cherry', 'diamond', 'star'],
  ];
  const se = slots.evaluate(fo, sg, 100);
  t('Slots: 3 Scatter = Freispiele + 2× Einsatz', se.trigger === 3 && se.scatter.amount === 200, `${se.trigger} / ${se.scatter.amount}`);
  const cg = [
    ['seven', 'seven', 'seven', 'clover', 'lemon'],
    ['cherry', 'clover', 'bell', 'star', 'lemon'],
    ['lemon', 'bell', 'cherry', 'diamond', 'star'],
  ];
  const ce = slots.evaluate(fo, cg, 100, 'free', { mult: 3 });
  t('Freispiele (Fortune): Klee erhöht Multiplikator', ce.multAdd === 2 && ce.mult === 5 && ce.total === fo.pays.seven[3] * 10 * 5 && !ce.scatter.amount, `×${ce.mult} = ${ce.total}`);
  const pi = M.pirates;
  const pg = [
    ['rq', 'anchor', 'rq', 'skull', 'rq'],
    ['r10', 'rk', 'compass', 'rj', 'ra'],
    ['rj', 'ra', 'r10', 'rk', 'compass'],
  ];
  const pe = slots.evaluate(pi, pg, 100, 'free', { special: 'rq', mult: 1 });
  t('Freispiele (Piraten): Spezialsymbol breitet sich aus', pe.expanded && pe.expanded.count === 3 && pe.expanded.amount === 10 * pi.pays.rq[3] * 10, pe.expanded && pe.expanded.amount);
  const pe2 = slots.evaluate(pi, pg, 100, 'free', { special: 'skull', mult: 1 });
  t('Freispiele (Piraten): unter 3 Walzen kein Ausbreiten', pe2.expanded === null);
  t('Piraten: Schatzkarte ist Wild', slots.lineResult(pi, ['map', 'chest', 'chest', 'r10', 'rj']).symbol === 'chest');
  const ge = M.gems;
  const gg = [
    ['ruby', 'ruby', 'ruby', 'topaz', 'sapphire'],
    ['topaz', 'ruby', 'emerald', 'amethyst', 'goldbar'],
    ['amethyst', 'sapphire', 'goldbar', 'emerald', 'topaz'],
  ];
  const gw = slots.evaluate(ge, gg, 100).wins.find((w) => w.symbol === 'ruby');
  t('243 Wege: 3 Walzen × 2 Wege', gw && gw.ways === 2 && gw.count === 3 && gw.amount === ge.pays.ruby[3] * 2 * 10, gw && `${gw.ways} Wege = ${gw.amount}`);
  const gg2 = [
    ['ruby', 'crown2', 'crown3', 'topaz', 'sapphire'],
    ['topaz', 'emerald', 'emerald', 'amethyst', 'goldbar'],
    ['amethyst', 'sapphire', 'goldbar', 'emerald', 'topaz'],
  ];
  const gw2 = slots.evaluate(ge, gg2, 100, 'free', { mult: 1 }).wins.find((w) => w.symbol === 'ruby');
  t('Freispiele (Juwelen): Kronen ×2 und ×3 multiplizieren', gw2 && gw2.ways === 6 && gw2.amount === ge.pays.ruby[3] * 6 * 10, gw2 && `${gw2.ways} = ${gw2.amount}`);
  const ne = M.neon;
  const ng = [['coin5', 'bell', 'coin1'], ['seven', 'seven', 'seven'], ['lemon', 'coin2', 'cherry']];
  const nr = slots.evaluate(ne, ng, 100, 'free', { mult: 1 });
  t('Freispiele (Neon): Münzen + Linien ×2', nr.coinTotal === 800 && nr.lineTotal === ne.pays.seven[3] * 20 * 2, `${nr.coinTotal} + ${nr.lineTotal}`);
  t('Neon: erst 3 gleiche zahlen (2 Kirschen nicht)', slots.lineResult(ne, ['cherry', 'cherry', 'bell']) === null && slots.lineResult(ne, ['cherry', 'cherry', 'cherry']).mult === ne.pays.cherry[3]);
  // Schnelle Bewertung = Auswertung mit Details (Grundlage der exakten Quote)
  let same = true;
  for (const id of slots.MACHINE_ORDER) {
    const m = M[id];
    for (const mode of ['base', 'free']) {
      for (let i = 0; i < 1500; i++) {
        const g = slots.spin(m, mode);
        const fs = { mult: 1, special: m.specials ? m.specials[i % m.specials.length] : null };
        // Mystery: Auswertung über alle möglichen Verwandlungen gemittelt (wie die Quote).
        const full = slots.hasMystery(m, g)
          ? { total: m.mysteryPool[mode].reduce((a, p) => a + slots.evaluate(m, g.map((row) => row.map((x) => (x === m.mystery ? p : x))), 1000, mode, fs).total, 0) / m.mysteryPool[mode].length }
          : slots.evaluate(m, g, 1000, mode, fs);
        const s = slots.score(m, g, mode);
        const exp = m.specials && mode === 'free' ? slots.expandCore(m, g, fs.special) / m.lines.length : 0;
        if (Math.abs(full.total / 1000 - s.w - exp) > 1e-9 && !(m.feature.type === 'collect' && mode === 'free')) same = false;
        if (m.feature.type === 'collect' && mode === 'free' && Math.abs(full.total / 1000 - s.w * (1 + s.c)) > 1e-9) same = false;
      }
    }
  }
t('Slots: schnelle Bewertung = Auswertung (alle Automaten)', same);

  // ---------- Neue Systeme
  const sp = M.space;
  const g5 = [['ufo', 'planet1', 'ufo', 'planet2', 'comet'], ['planet3', 'ufo', 'planet1', 'rocket', 'ufo'], ['planet2', 'comet', 'ufo', 'planet3', 'rocket']];
  const rsp = slots.evaluate(sp, g5, 100);
  const uw = rsp.wins.find((w) => w.symbol === 'ufo');
  t('Überall-Gewinne: 5 UFOs irgendwo zahlen', uw && uw.count === 5 && uw.amount === sp.pays.ufo[5] * 10, uw && String(uw.amount));
  const g4 = g5.map((row) => row.map((x, i) => (x === 'ufo' && i === 4 ? 'comet' : x)));
  const u4 = slots.evaluate(sp, g4, 100).wins.find((w) => w.symbol === 'ufo');
  t('Überall-Gewinne: 4 UFOs zahlen schon', u4 && u4.count === 4 && u4.amount === sp.pays.ufo[4] * 10, u4 && String(u4.amount));
  const gc4 = g4.map((row) => row.slice());
  gc4[0][1] = 'comet';
  t('Überall-Gewinne: 4 Kometen zahlen nichts', !slots.evaluate(sp, gc4, 100).wins.some((w) => w.symbol === 'comet'));
  t('Überall-Gewinne: über der höchsten Stufe zählt die höchste', slots.anywherePay(sp, 'ufo', 9) === sp.pays.ufo[5] && slots.anywherePay(sp, 'planet1', 13) === sp.pays.planet1[10]);
  const gm7 = g5.map((row) => row.slice());
  gm7[0][1] = 'sm2'; gm7[2][3] = 'sm5';
  const rm = slots.evaluate(sp, gm7, 100, 'free', { mult: 1 });
  t('Freispiele (Sterne): Sterne zählen zusammen ×2 + ×5 = ×7', rm.mult === 7 && rm.lineTotal === sp.pays.ufo[5] * 10 * 7, `×${rm.mult} = ${rm.lineTotal}`);
  const we = M.west;
  const gwr = [['rj', 'rq', 'rk', 'ra', 'r10'], ['ra', 'rq', 'cactus', 'cactus', 'cactus'], ['rk', 'rj', 'r10', 'rq', 'rk']];
  const rw = slots.evaluate(we, gwr, 100);
  const rtl = rw.wins.find((w) => w.rtl);
  t('Beide Richtungen: Gewinn von rechts zählt', rtl && rtl.symbol === 'cactus' && rtl.count === 3 && rtl.cells[0][1] === 4, rtl && `${rtl.count}× ${rtl.symbol}`);
  const gfull = [['rj', 'rq', 'rk', 'ra', 'r10'], ['hat', 'hat', 'hat', 'hat', 'hat'], ['rk', 'rj', 'r10', 'rq', 'rk']];
  const hatWins = slots.evaluate(we, gfull, 100).wins.filter((w) => w.symbol === 'hat' && w.line === 0);
  t('Beide Richtungen: volle Linie zählt nur einmal', hatWins.length === 1 && hatWins[0].count === 5);
  const gx = [['rj', 'rq', 'wild', 'ra', 'r10'], ['nugget', 'nugget', 'rk', 'r10', 'rk'], ['rk', 'rj', 'r10', 'rq', 'rq']];
  const rx = slots.evaluate(we, gx, 100, 'free', { mult: 1 });
  const nug = rx.wins.find((w) => w.symbol === 'nugget' && w.line === 0);
  t('Freispiele (Sheriff): Wild wächst über die ganze Walze', rx.wildReels.join() === '2' && rx.grid[1][2] === 'wild' && nug && nug.count === 3, nug && `${nug.count}× nugget`);
  const oc = M.ocean;
  const go = [['rj', 'mystery', 'rk', 'ra', 'rq'], ['fish', 'mystery', 'mystery', 'rk', 'rj'], ['rq', 'ra', 'rj', 'mystery', 'rk']];
  const rv = slots.reveal(oc, go, 'base', () => oc.mysteryPool.base.indexOf('pearl'));
  t('Mystery: alle Muscheln werden dasselbe Symbol', rv.mystery.cells.length === 4 && rv.grid.flat().filter((x) => x === 'pearl').length === 4 && !rv.grid.flat().includes('mystery'));
  t('Mystery: Freispiele nur Top-Symbole oder Wild', oc.mysteryPool.free.every((x) => ['fish', 'seahorse', 'octopus', 'pearl', 'wild'].includes(x)));
  t('Slots: Upgrade-Rad 2/4/8 von 8 Feldern', [3, 4, 5].map((k) => slots.upgradeWheel(fo, k).filter((x) => x === 20).length).join() === '2,4,8');
  const ufs = slots.startFeature(fo, 3, 100);
  const idx20 = slots.upgradeWheel(fo, 3).indexOf(20);
  slots.rollUpgrade(fo, ufs, () => idx20);
  t('Slots: Upgrade bringt 20 Freispiele', ufs.total === 20 && ufs.upgraded);
  t('Slots: erwartete Spins ohne Nachschlag', Math.abs(slots.expectedSpins([[10, 0.75], [20, 0.25]], 0, 10) - 12.5) < 1e-9);
  let maxSc = 0;
  for (const id of slots.MACHINE_ORDER) for (const mode of ['base', 'free']) for (const s of slots.strips(M[id], mode)) {
    for (let i = 0; i < s.length; i++) { let n = 0; for (let r = 0; r < M[id].rows; r++) if (s[(i + r) % s.length] === M[id].scatter) n++; maxSc = Math.max(maxSc, n); }
  }
  t('Slots: höchstens ein Scatter pro Walzenfenster', maxSc === 1);
  const nx = slots.exactStats(ne);
  t('Neon 777: eingetragene Quote = exakte Quote', Math.abs(nx.rtp - ne.rtp) < 0.00005, (nx.rtp * 100).toFixed(3) + ' %');
  let trig = 0;
  const TN = 60000;
  for (let i = 0; i < TN; i++) if (slots.evaluate(fo, slots.spin(fo), 100).trigger) trig++;
  t('Fortune: Freispiel-Chance wie berechnet', Math.abs(trig / TN - slots.triggerChance(fo)) < 0.0025, `${(trig / TN * 100).toFixed(2)} % / ${(slots.triggerChance(fo) * 100).toFixed(2)} %`);

  // ---------- Risiko
  let red = 0; let suit = 0; let up1 = 0; let up2 = 0;
  const GN = 40000;
  for (let i = 0; i < GN; i++) {
    if (gm.guessCard('red').win) red++;
    if (gm.guessCard('♣').win) suit++;
    if (gm.climb(1).win) up1++;
    if (gm.climb(2).win) up2++;
  }
  t('Risiko: Rot trifft in 50 %', Math.abs(red / GN - 0.5) < 0.012, (red / GN * 100).toFixed(1) + ' %');
  t('Risiko: Farbe trifft in 25 %', Math.abs(suit / GN - 0.25) < 0.012, (suit / GN * 100).toFixed(1) + ' %');
  t('Risiko: Leiter 1 Stufe 50 %, 2 Stufen 25 %', Math.abs(up1 / GN - 0.5) < 0.012 && Math.abs(up2 / GN - 0.25) < 0.012, `${(up1 / GN * 100).toFixed(1)} / ${(up2 / GN * 100).toFixed(1)} %`);
  const allCards = new Set();
  for (let i = 0; i < 5000; i++) { const c = gm.drawCard(); allCards.add(c.r + c.s); }
  t('Risiko: alle 52 Karten kommen vor', allCards.size === 52, String(allCards.size));
  t('Risiko: Obergrenze 64×', gm.canRaise(3200, 100, 2) && !gm.canRaise(6400, 100, 2) && !gm.canRaise(3200, 100, 4));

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

  gameTests(t, C);
  mpTests(t);
  v15Tests(t);
  v151Tests(t);
  v160Tests(t);
  v161Tests(t);
  v180Tests(t);
  v200Tests(t);

  return { pass, fail };
}
