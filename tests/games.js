// Tests für die neuen Spiele (v1.4). Wird von tests/logic.js aufgerufen.

import * as dice from '../js/games/dice-logic.js';
import * as limbo from '../js/games/limbo-logic.js';
import * as crash from '../js/games/crash-logic.js';
import * as mines from '../js/games/mines-logic.js';
import * as tower from '../js/games/tower-logic.js';
import * as chicken from '../js/games/chicken-logic.js';
import * as hilo from '../js/games/hilo-logic.js';
import * as pusher from '../js/games/pusher-logic.js';
import * as plinko from '../js/games/plinko-logic.js';
import * as keno from '../js/games/keno-logic.js';
import * as wheel from '../js/games/wheel-logic.js';
import * as horses from '../js/games/horses-logic.js';
import * as lotto from '../js/games/lotto-logic.js';
import * as bingo from '../js/games/bingo-logic.js';
import * as d3 from '../js/games/dice3-logic.js';
import * as craps from '../js/games/craps-logic.js';
import * as bac from '../js/games/baccarat-logic.js';
import * as dt from '../js/games/dragontiger-logic.js';
import * as war from '../js/games/war-logic.js';
import * as rd from '../js/games/reddog-logic.js';
import * as ab from '../js/games/andarbahar-logic.js';
import * as vp from '../js/games/videopoker-logic.js';
import { INFO } from '../js/games/catalog.js';
import { GAMES, CATEGORIES } from '../js/state.js';
import { ACHIEVEMENTS } from '../js/achievements.js';
import * as tcp from '../js/games/threecard-logic.js';
import * as csp from '../js/games/caribbean-logic.js';
import * as lir from '../js/games/letitride-logic.js';
import * as pg from '../js/games/paigow-logic.js';
import { pay, floor2 } from '../js/games/odds.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

export function gameTests(t, C) {
  // ---------- Helfer
  t('Auszahlung rundet ab (0,95 × 15 = 14)', pay(15, 0.95) === 14 && pay(100, 1.01) === 101 && floor2(1.0104) === 1.01);

  // ---------- Dice
  t('Dice: unter 50,00 = Chance 50 %, Faktor 1,98', dice.chance('under', 5000) === 50 && dice.multiplier('under', 5000) === 1.98);
  t('Dice: über 49,99 = Chance 50 %', dice.chance('over', 4999) === 50 && dice.wins('over', 4999, 5000) && !dice.wins('over', 4999, 4999));
  let dOk = true;
  for (const pct of [1, 2, 7, 33, 50, 66, 95]) for (const mode of ['under', 'over']) {
    const tt = dice.targetFor(mode, pct);
    const r = (dice.chance(mode, tt) / 100) * dice.multiplier(mode, tt);
    if (!(r <= 0.99 + 1e-9 && r > 0.9895)) dOk = false;
  }
  t('Dice: Quote 99 % für jede Chance', dOk);

  // ---------- Limbo & Crash
  t('Limbo: u=0 → 1,00×; u=0,5 → 1,98×', limbo.result(0) === 1 && limbo.result(0.5) === 1.98);
  let lOk = true;
  for (const T of [1.01, 2, 3.33, 10, 100]) {
    // P(result ≥ T) = P(u ≥ 1 − 0,99/T)
    const u = 1 - 0.99 / T;
    if (limbo.result(u + 1e-12) < T || limbo.result(u - 1e-6) >= T) lOk = false;
  }
  t('Limbo: Grenze genau bei 0,99 ÷ Ziel', lOk);
  t('Crash: 3 % Sofort-Absturz', crash.crashPoint(0.0299) === 1 && crash.crashPoint(0.031) === 1 && crash.crashPoint(0.5) === 1.94);
  t('Crash: Multiplikator wächst', crash.multAt(0) === 1 && crash.multAt(10000) > 2.5 && Math.abs(crash.timeFor(2) - Math.log(2) / crash.GROWTH) < 1e-6);
  const cpts = Array.from({ length: 40000 }, () => crash.crashPoint());
  const cr2 = cpts.filter((x) => x >= 2).length / cpts.length;
  t('Crash: P(≥ 2×) ≈ 48,5 %', Math.abs(cr2 - 0.485) < 0.012, (cr2 * 100).toFixed(1));

  // ---------- Mines / Tower / Hühnerstraße
  t('Mines: 3 Minen, 1 Feld = 1,10×', mines.multiplier(3, 1) === 1.1, mines.multiplier(3, 1));
  let mOk = true;
  for (const n of [1, 3, 5, 10, 24]) for (let k = 1; k <= 25 - n; k++) {
    const r = mines.survival(n, k) * mines.multiplier(n, k);
    if (r > 0.97 + 1e-9 || r < 0.95) mOk = false;
  }
  t('Mines: Quote ≤ 97 % bei jedem Ausstieg', mOk);
  t('Mines: Minen zufällig gesetzt', mines.placeMines(5).size === 5);
  let twOk = true;
  for (const lv of Object.keys(tower.LEVELS)) for (let k = 1; k <= tower.FLOORS; k++) {
    const r = Math.pow(tower.safeChance(lv), k) * tower.multiplier(lv, k);
    if (r > 0.97 + 1e-9 || r < 0.96) twOk = false;
  }
  t('Tower: Quote ≤ 97 % auf jeder Etage', twOk);
  const tb = tower.build('expert');
  t('Tower: Experte hat 2 Fallen pro Etage', tb.length === tower.FLOORS && tb.every((s) => s.size === 2));
  let chOk = true;
  for (const lv of Object.keys(chicken.LEVELS)) for (let k = 1; k <= chicken.LANES; k++) {
    const r = Math.pow(chicken.survive(lv), k) * chicken.multiplier(lv, k);
    if (r > 0.97 + 1e-9 || r < 0.96) chOk = false;
  }
  t('Hühnerstraße: Quote ≤ 97 % auf jeder Spur', chOk);
  t('Hühnerstraße: Auto auf Spur 3', chicken.crashLane('easy', ((q) => () => q.shift())([0.5, 0.5, 0.05])) === 3);

  // ---------- Hi-Lo
  const seven = { r: '7', s: '♠' };
  t('Hi-Lo: 7 → höher-oder-gleich 7/13', near(hilo.chance(seven, 'hi'), 7 / 13) && near(hilo.chance(seven, 'lo'), 7 / 13));
  t('Hi-Lo: Gleich zählt als richtig', hilo.correct(seven, { r: '7', s: '♥' }, 'hi') && hilo.correct(seven, { r: '7', s: '♥' }, 'lo'));
  t('Hi-Lo: Ass niedrig, König hoch', hilo.correct({ r: 'A' }, { r: 'K' }, 'hi') && !hilo.correct({ r: 'K' }, { r: 'A' }, 'hi'));
  let hOk = true;
  for (const r of hilo.RANKS) for (const dir of ['hi', 'lo']) {
    const q = hilo.chance({ r }, dir) * hilo.factor({ r }, dir);
    if (q > 0.99 + 1e-9 || q < 0.985) hOk = false;
  }
  t('Hi-Lo: jeder Tipp 99 %', hOk);

  // ---------- Münzschieber, Plinko, Keno, Glücksrad, Pferde
  t('Münzschieber: Quote 95 %', near(pusher.rtp(), 0.95));
  let pOk = true;
  for (const rows of plinko.ROWS) for (const risk of Object.keys(plinko.RISKS)) {
    const tab = plinko.TABLES[rows][risk];
    const r = plinko.rtp(rows, risk);
    if (tab.length !== rows + 1 || r < 0.985 || r > 0.995) pOk = false;
  }
  t('Plinko: alle 9 Tabellen ≈ 99 %', pOk, plinko.rtp(16, 'high').toFixed(4));
  const pd = plinko.drop(12);
  t('Plinko: Fach = Rechts-Sprünge', pd.path.length === 12 && pd.slot === pd.path.filter(Boolean).length);
  let kOk = true;
  for (let p = 1; p <= 10; p++) {
    const r = keno.rtp(p);
    let total = 0;
    for (let h = 0; h <= p; h++) total += keno.hitChance(p, h);
    if (r < 0.95 || r > 0.975 || !near(total, 1)) kOk = false;
  }
  t('Keno: 1–10 Tipps, Quote 95–97,5 %', kOk, keno.rtp(1).toFixed(4));
  const kd = keno.draw();
  t('Keno: 10 verschiedene Zahlen', kd.length === 10 && new Set(kd).size === 10 && kd.every((n) => n >= 1 && n <= 40));
  t('Keno: Treffer zählen', keno.hits([1, 2, 3], [3, 9, 1, 20]) === 2);
  const wc = {};
  wheel.WHEEL.forEach((k) => { wc[k] = (wc[k] || 0) + 1; });
  t('Glücksrad: 50 Felder mit richtiger Anzahl', wheel.WHEEL.length === 50 && wheel.KINDS.every((k) => wc[k.key] === k.count));
  t('Glücksrad: jede Zahl 96 %', wheel.KINDS.filter((k) => k.mult).every((k) => near(wheel.rtp(k.key), 0.96)));
  t('Pferde: Chancen 100 %, je 96 %', horses.HORSES.reduce((s, h) => s + h.w, 0) === 100 && horses.HORSES.every((h) => near(horses.rtp(h), 0.96)));
  const rc = horses.race();
  t('Pferde: Zieleinlauf mit allen 7', rc.length === 7 && new Set(rc).size === 7);

  // ---------- Lotto & Bingo
  t('Lotto: 6 Richtige 1 : 13.983.816', near(1 / lotto.chance(6), 13983816, 1e-3));
  t('Lotto: Quote ≈ 94 %', near(lotto.rtp(), 0.9397, 5e-4), lotto.rtp().toFixed(4));
  t('Lotto: Richtige zählen', lotto.matches([1, 2, 3, 4, 5, 6], [6, 5, 40, 41, 42, 43]) === 2);
  const bc = bingo.card();
  t('Bingo: Karte mit freiem Mittelfeld und B-I-N-G-O-Spalten', bc[12] === 0 && bc.every((n, i) => n === 0 || (n > (i % 5) * 15 && n <= (i % 5) * 15 + 15)) && new Set(bc).size === 25);
  const bsc = bingo.score(bc, bc.slice(0, 5));
  t('Bingo: erste Reihe voll = 1 Reihe', bsc.count === 1 && bingo.multFor(bsc.count) === 2);
  const dist = bingo.lineDistribution();
  t('Bingo: Verteilung summiert sich auf 1', near(dist.reduce((a, b) => a + b, 0), 1, 1e-9));
  t('Bingo: Quote ≈ 95,8 %', bingo.rtp() > 0.95 && bingo.rtp() < 0.965, bingo.rtp().toFixed(4));

  // ---------- Würfel: Sic Bo, Chuck-a-Luck, Craps
  t('Sic Bo: Klein 97,2 %', near(d3.rtp(d3.SICBO.small), 210 / 216));
  t('Sic Bo: Drilling verliert Klein/Groß', d3.SICBO.small.ret([2, 2, 2]) === 0 && d3.SICBO.big.ret([5, 5, 5]) === 0);
  t('Sic Bo: Zahl zweimal zahlt 2:1', d3.SICBO.n4.ret([4, 4, 1]) === 3);
  t('Sic Bo: Summen-Wetten zusammen 216 Würfe', [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].reduce((s, x) => s + d3.ALL_ROLLS.filter((d) => d[0] + d[1] + d[2] === x).length, 0) === 214);
  t('Chuck-a-Luck: Zahl 95,4 %', near(d3.rtp(d3.CHUCK.n3), 206 / 216));
  t('Würfel: Abrechnung mehrerer Wetten', d3.settle(d3.SICBO, { small: 10, n1: 5 }, [1, 1, 3]).payout === 20 + 15);
  t('Craps: 7 beim Come-out gewinnt Pass', craps.resolve({ point: 0 }, { pass: 10, dont: 10 }, [3, 4]).ret.pass === 20 && !craps.resolve({ point: 0 }, { pass: 10, dont: 10 }, [3, 4]).ret.dont);
  t('Craps: 12 → Don\'t Pass unentschieden', craps.resolve({ point: 0 }, { dont: 10 }, [6, 6]).ret.dont === 10);
  const cp = craps.resolve({ point: 0 }, { pass: 10 }, [2, 4]);
  t('Craps: 6 wird Punkt', cp.point === 6 && cp.payout === 0);
  const cw = craps.resolve({ point: 6 }, { pass: 10, odds: 10 }, [3, 3]);
  t('Craps: Punkt getroffen, Odds 6:5', cw.point === 0 && cw.ret.pass === 20 && cw.ret.odds === 22);
  t('Craps: Field 12 zahlt 3:1', craps.resolve({ point: 0 }, { field: 10 }, [6, 6]).ret.field === 40);
  t('Craps: Pass 98,59 %, Don\'t 98,64 %, Field 97,2 %', near(craps.RTP.pass, 0.98586, 1e-5) && near(craps.RTP.dont, 0.98636, 1e-5) && near(craps.RTP.field, 35 / 36));

  // ---------- Baccarat & Co.
  const cards = (s) => C(s);
  t('Baccarat: Kartenwerte', bac.total(cards('K♠ 9♥')) === 9 && bac.total(cards('7♠ 8♥')) === 5 && bac.total(cards('A♠ 10♥')) === 1);
  t('Baccarat: Bank zieht nicht bei 6 gegen Spieler-8', !bac.bankerDraws(6, 8) && bac.bankerDraws(6, 6) && bac.bankerDraws(3, 9) && !bac.bankerDraws(3, 8));
  // deck.pop() zieht von hinten: Spieler, Bank, Spieler, Bank, …
  const bd = cards('5♠ 3♦ K♣ 4♥ 2♥').reverse();
  const br = bac.play(bd);
  t('Baccarat: Spieler 5 zieht, Bank 7 steht', br.player.length === 3 && br.banker.length === 2 && br.p === 7 && br.b === 7 && br.winner === 'tie', `${br.p}:${br.b}`);
  t('Baccarat: Bank zahlt 0,95:1', bac.settle({ banker: 100 }, { winner: 'banker', player: cards('2♠ 3♠'), banker: cards('4♠ 5♠') }).payout === 195);
  const ex = bac.exactOdds();
  t('Baccarat: exakte Quoten (8 Decks)', near(ex.player, bac.ODDS.player, 2e-6) && near(ex.banker, bac.ODDS.banker, 2e-6) && near(ex.tie, bac.ODDS.tie, 2e-6), `${ex.player.toFixed(6)} / ${ex.banker.toFixed(6)} / ${ex.tie.toFixed(6)}`);
  t('Baccarat: Bank 98,94 %, Spieler 98,76 %', near(bac.RTP.banker, 0.98942, 5e-5) && near(bac.RTP.player, 0.98765, 5e-5));
  t('Dragon Tiger: Gleichstand gibt Hälfte zurück', dt.settle({ dragon: 100, tie: 10 }, { winner: 'tie' }).payout === 50 + 120);
  t('Dragon Tiger: Quote Drache ≈ 96,3 %', dt.RTP.dragon > 0.96 && dt.RTP.dragon < 0.965);
  t('Casino War: Krieg gewonnen = 3× Einsatz', war.payout(100, 'tie', 'war', 'win') === 300 && war.payout(100, 'tie', 'surrender') === 50);
  const wr = war.exactRtp();
  t('Casino War: Quote ≈ 97,7 %', wr.rtp > 0.975 && wr.rtp < 0.978, wr.rtp.toFixed(4));
  t('Red Dog: Spread 1 zahlt 5:1', rd.payout({ a: { r: '5' }, b: { r: '7' }, kind: 'spread', spread: 1 }, { r: '6' }, 10) === 60);
  t('Red Dog: Drilling 11:1, Nachbarn unentschieden', rd.payout({ a: { r: 'Q' }, b: { r: 'Q' }, kind: 'pair' }, { r: 'Q' }, 10) === 120 && rd.payout({ a: { r: '8' }, b: { r: '9' }, kind: 'consecutive' }, { r: '2' }, 10) === 10);
  const rdr = rd.exactRtp();
  t('Red Dog: Quote ≈ 96,8 %', rdr > 0.966 && rdr < 0.971, rdr.toFixed(4));
  t('Andar Bahar: Andar ≈ 51,5 %', ab.P_ANDAR > 0.51 && ab.P_ANDAR < 0.52 && ab.RTP.andar > 0.97 && ab.RTP.bahar > 0.96, `${ab.P_ANDAR.toFixed(4)}`);
  const abr = ab.play();
  t('Andar Bahar: Runde endet mit passender Karte', (abr.winner === 'andar' ? abr.andar : abr.bahar).slice(-1)[0].r === abr.joker.r);

  // ---------- Poker-Varianten
  t('Video-Poker: Bubenpaar zahlt, Zehnerpaar nicht', vp.rankHand(cards('J♠ J♥ 3♣ 7♦ 9♠')) === 'jacks' && vp.rankHand(cards('10♠ 10♥ 3♣ 7♦ 9♠')) === null);
  t('Video-Poker: Royal Flush', vp.rankHand(cards('A♥ K♥ Q♥ J♥ 10♥')) === 'royal' && vp.rankHand(cards('9♥ K♥ Q♥ J♥ 10♥')) === 'sflush');
  t('Video-Poker: Tipp hält ein Paar', vp.suggest(cards('J♠ J♥ 3♣ 7♦ 9♠')).join() === 'true,true,false,false,false');
  t('Video-Poker: Tipp hält bei K-D-A die zwei niedrigsten hohen Karten', vp.suggest(cards('K♠ Q♥ 3♣ 7♦ A♠')).join() === 'true,true,false,false,false');
  t('Video-Poker: Tipp hält 4er-Flush', vp.suggest(cards('2♥ 7♥ 9♥ K♥ 4♠')).join() === 'true,true,true,true,false');
  t('Three Card: Straße schlägt Flush', tcp.rate3(cards('4♠ 5♥ 6♣')).cat === 3 && tcp.rate3(cards('2♥ 9♥ K♥')).cat === 2);
  t('Three Card: A-2-3 ist eine Straße', tcp.rate3(cards('A♠ 2♥ 3♣')).cat === 3);
  t('Three Card: Dealer braucht Dame hoch', tcp.qualifies(tcp.rate3(cards('Q♠ 4♥ 2♣'))) && !tcp.qualifies(tcp.rate3(cards('J♠ 9♥ 2♣'))));
  t('Three Card: Pair Plus 97,7 % (alle 22.100 Hände)', near(tcp.pairPlusRtp(), 0.9768, 2e-4), tcp.pairPlusRtp().toFixed(4));
  const ts = tcp.settle({ player: cards('K♠ K♥ 2♣'), dealer: cards('J♠ 9♥ 3♣') }, 10, 10, 5);
  t('Three Card: Dealer ohne Qualifikation', ts.result === 'noqual' && ts.payout === 20 + 10 + 10);
  t('Caribbean: Dealer qualifiziert ab A-K', csp.qualifies(csp.rate(cards('A♠ K♥ 7♣ 4♦ 2♠'))) && !csp.qualifies(csp.rate(cards('A♠ Q♥ 7♣ 4♦ 2♠'))));
  const cs = csp.settle({ player: cards('9♠ 9♥ 9♣ 4♦ 2♠'), dealer: cards('A♠ K♥ 7♣ 4♥ 3♠') }, 10, 20);
  t('Caribbean: Drilling zahlt 3:1 auf den Call', cs.result === 'win' && cs.payout === 20 + 20 + 60);
  t('Let It Ride: Zehnerpaar zahlt, Neunerpaar nicht', lir.settle({ player: cards('10♠ 10♥ 3♣'), board: cards('7♦ 2♠') }, 10, 3).payout === 60 && lir.settle({ player: cards('9♠ 9♥ 3♣'), board: cards('7♦ 2♠') }, 10, 3).payout === 0);
  const J = pg.JOKER;
  t('Pai Gow: Joker vervollständigt Straße', pg.rate5([...cards('5♠ 6♥ 7♣ 8♦'), J]).cat === 4);
  t('Pai Gow: Joker sonst als Ass', pg.rate5([...cards('A♠ 2♥ 7♣ 9♦'), J]).cat === 1);
  t('Pai Gow: 2er-Hand darf nicht stärker sein', !pg.validSplit(cards('A♠ K♥ 7♣ 9♦ 2♠'), cards('5♦ 5♣')) && pg.validSplit(cards('8♠ 8♥ 7♣ 9♦ 2♠'), cards('5♦ 5♣')));
  const hw = pg.houseWay(cards('K♠ K♥ 5♣ 5♦ A♠ 9♥ 3♦'));
  t('Pai Gow: Hausweg teilt zwei Paare', hw && pg.rate2(hw.low).pair && pg.rate5(hw.high).cat === 1, hw && hw.low.map((c) => c.id).join(' '));
  const hw2 = pg.houseWay(cards('8♠ 8♥ A♣ K♦ 9♠ 5♥ 3♦'));
  t('Pai Gow: Hausweg behält ein Paar hinten', hw2 && pg.rate5(hw2.high).cat === 1 && hw2.low.map((c) => c.r).sort().join() === 'A,K');
  let pgSum = 0;
  let pgOk = true;
  const N = 3000;
  for (let i = 0; i < N; i++) {
    const d = pg.deal();
    const p = pg.houseWay(d.player);
    const q = pg.houseWay(d.dealer);
    if (!p || !q) { pgOk = false; break; }
    pgSum += pg.settle(p, q, 100).payout;
  }
  t('Pai Gow: Hausweg findet immer eine gültige Aufteilung', pgOk, `Quote (Stichprobe) ${(pgSum / N).toFixed(1)} %`);

  // Katalog, Lobby und Abzeichen
  const newGames = Object.keys(GAMES).filter((k) => !['slots', 'blackjack', 'poker', 'roulette', 'scratch', 'coinflip'].includes(k));
  t('Katalog: jedes neue Spiel hat Kurzinfo und Quote', newGames.every((k) => INFO[k] && INFO[k].tag && INFO[k].rtp && INFO[k].rule) && Object.keys(INFO).every((k) => GAMES[k]), `${newGames.length} Spiele`);
  t('Katalog: jedes Spiel hat eine gültige Kategorie und ein Limit', Object.values(GAMES).every((g) => CATEGORIES[g.cat] && (g.max === undefined || g.max >= 10000)));
  t('Abzeichen: eindeutige IDs', new Set(ACHIEVEMENTS.map((a) => a.id)).size === ACHIEVEMENTS.length, `${ACHIEVEMENTS.length} Abzeichen`);
}
