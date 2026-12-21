// Tests für Poker gegen Freunde (Server-Engine js/games/mp-engine.js).

import * as mp from '../js/games/mp-engine.js';
import { evaluate } from '../js/games/poker-logic.js';
import { randInt } from '../js/rng.js';

const P = (n) => Array.from({ length: n }, (_, i) => ({ id: `spieler${i}xx`, name: `S${i}`, color: '#ff2bd6' }));

/** Tisch mit n sitzenden Spielern, gestartet. */
function table(n, buyIn = 1000, now = 1000) {
  const t = mp.mpCreate({ id: 'tisch0001', buyIn, now, players: P(n) });
  for (let i = 1; i < n; i++) mp.mpCommand(t, i, 'join', 0, now);
  mp.mpCommand(t, 0, 'start', 0, now);
  return t;
}

const chipsInPlay = (t) => t.seats.reduce((a, s) => a + s.stack + s.cashout, 0) + (t.hand && t.hand.phase !== 'done' ? mp.mpPot(t) : 0);
const paidIn = (t) => t.seats.reduce((a, s) => a + s.paid, 0);

export function mpTests(t) {
  // ---------- Handbewertung wie beim Computer-Poker
  const deck = mp.mpDeck(randInt);
  t('Freundes-Poker: Deck hat 52 verschiedene Karten', deck.length === 52 && new Set(deck).size === 52);
  let same = true;
  for (let k = 0; k < 1500 && same; k++) {
    const d = mp.mpDeck(randInt).slice(0, 7);
    const a = mp.mpScore(d);
    const b = evaluate(d.map((c) => ({ r: c.slice(0, -1), s: c.slice(-1), id: c })), false).score;
    if (a !== b) same = false;
  }
  t('Freundes-Poker: Handbewertung = Computer-Poker (1.500 Zufallshände)', same);
  t('Freundes-Poker: Wheel-Straße A-5 schlägt Drilling', mp.mpScore(['A♠', '2♥', '3♦', '4♣', '5♠', 'K♥', 'K♦']) > mp.mpScore(['K♠', 'K♥', 'K♦', '4♣', '5♠', '9♥', '2♦']));

  // ---------- Blinds
  const b1 = mp.mpBlinds(1000);
  const b2 = mp.mpBlinds(150);
  t('Freundes-Poker: Blinds = 1/100 des Buy-ins (1.000 → 5/10, 150 → 1/2)', b1.sb === 5 && b1.bb === 10 && b2.sb === 1 && b2.bb === 2);

  // ---------- Heads-up: Dealer setzt Small Blind und spricht preflop zuerst
  const hu = table(2);
  mp.mpAdvance(hu, 1000, randInt);
  const h = hu.hand;
  t('Freundes-Poker: Heads-up – Dealer ist Small Blind und zuerst dran', h && h.sbIdx === hu.dealer && h.toAct === hu.dealer && hu.seats[h.bbIdx].bet === 10);

  // ---------- Alle passen → Pot an den letzten
  const ff = table(3);
  mp.mpAdvance(ff, 1000, randInt);
  const first = ff.hand.toAct;
  mp.mpCommand(ff, first, 'fold', 0, 1100);
  mp.mpCommand(ff, ff.hand.toAct, 'fold', 0, 1200);
  const w = Number(Object.keys(ff.hand.results.winnings)[0]);
  t('Freundes-Poker: Alle passen → Big Blind gewinnt 15 ohne Showdown', ff.hand.phase === 'done' && !ff.hand.results.showdown && w === ff.hand.bbIdx && ff.seats[w].stack === 1005);

  // ---------- Side-Pot
  const sp = table(3, 1000);
  sp.seats[0].stack = 100; sp.seats[1].stack = 300; sp.seats[2].stack = 300;
  sp.seats.forEach((s) => { s.paid = s.stack; });
  mp.mpAdvance(sp, 1000, randInt);
  for (let k = 0; k < 6 && sp.hand.phase === 'betting'; k++) mp.mpCommand(sp, sp.hand.toAct, 'allin', 0, 1100 + k);
  for (let k = 0; k < 6; k++) mp.mpAdvance(sp, 5000 + k * 3000, randInt);
  const pots = sp.hand.results ? sp.hand.results.pots.map((p) => p.amount) : [];
  t('Freundes-Poker: Side-Pot (100 / 300 / 300 all-in → 300 + 400)', pots.join('+') === '300+400' && sp.hand.results.showdown, pots.join('+'));
  t('Freundes-Poker: Nach dem Side-Pot sind alle Chips verteilt', sp.seats.reduce((a, s) => a + s.stack, 0) === 700);

  // ---------- Zug-Timer
  const tm = table(3);
  mp.mpAdvance(tm, 1000, randInt);
  const late = tm.hand.toAct;
  const deadline = tm.hand.deadline;
  t('Freundes-Poker: Vor Ablauf des Timers passiert nichts', !mp.mpAdvance(tm, deadline - 1, randInt) && tm.hand.toAct === late);
  mp.mpAdvance(tm, deadline, randInt);
  t('Freundes-Poker: Timer abgelaufen → automatisch Fold (Call wäre nötig)', tm.seats[late].folded && tm.seats[late].miss === 1);
  // zweite verpasste Runde → abwesend
  let guard = 0;
  let clock = deadline;
  while (guard++ < 80 && !(tm.hand.phase === 'betting' && tm.hand.toAct === late)) {
    const hd = tm.hand;
    if (hd.phase === 'betting') mp.mpCommand(tm, hd.toAct, mp.mpLegal(tm, hd.toAct).check ? 'check' : 'call', 0, clock);
    else { clock = Math.max(clock, hd.phase === 'done' ? hd.nextAt : hd.waitUntil); mp.mpAdvance(tm, clock, randInt); }
  }
  if (tm.hand.toAct === late) mp.mpAdvance(tm, tm.hand.deadline, randInt);
  t('Freundes-Poker: Zweimal Zeit verpasst → setzt aus', tm.seats[late].away === true);
  mp.mpCommand(tm, late, 'back', 0, 9e9);
  t('Freundes-Poker: „Ich bin zurück“ hebt Aussetzen auf', !tm.seats[late].away && tm.seats[late].miss === 0);

  // ---------- Sicht: fremde Karten und Deck bleiben geheim
  const vw = table(3);
  mp.mpAdvance(vw, 1000, randInt);
  const v = mp.mpView(vw, 1, 1000);
  t('Freundes-Poker: Sicht zeigt nur eigene Karten', v.seats[1].cards.length === 2 && v.seats[1].cards.every(Boolean) && v.seats[0].cards.every((c) => c === null) && !('deck' in v.hand) && !JSON.stringify(v).includes(vw.seats[0].cards[0] + '"'));
  t('Freundes-Poker: Erlaubte Aktionen nur für den, der dran ist', (v.hand.toAct === 1) === !!v.hand.legal);

  // ---------- Aufstehen mitten in der Hand
  const lv = table(3);
  mp.mpAdvance(lv, 1000, randInt);
  const who = lv.hand.bbIdx;
  const r = mp.mpCommand(lv, who, 'leave', 0, 1100);
  t('Freundes-Poker: Aufstehen in der Hand = Fold, Rest wird ausgezahlt', r.ok && r.cashout === 990 && lv.seats[who].st === 'left' && lv.seats[who].folded);
  t('Freundes-Poker: Nach dem Aufstehen stimmt die Chip-Summe', chipsInPlay(lv) === paidIn(lv));
  mp.mpCommand(lv, (who + 1) % 3, 'leave', 0, 1200);
  mp.mpCommand(lv, (who + 2) % 3, 'leave', 0, 1300);
  t('Freundes-Poker: Alle aufgestanden → Tisch geschlossen, alles ausgezahlt', lv.closed && lv.seats.reduce((a, s) => a + s.cashout, 0) === 3000);

  // ---------- Viele zufällige Hände: keine Chips entstehen oder verschwinden
  let conserved = true;
  let hands = 0;
  let showdowns = 0;
  for (let game = 0; game < 25 && conserved; game++) {
    const n = 2 + randInt(5);
    const g = table(n, 200 + randInt(5) * 300);
    let now = 1000;
    for (let step = 0; step < 900 && !g.closed; step++) {
      now += 500;
      mp.mpAdvance(g, now, randInt);
      const hd = g.hand;
      if (hd && hd.phase === 'betting') {
        const i = hd.toAct;
        const L = mp.mpLegal(g, i);
        const roll = randInt(10);
        const type = roll < 2 ? 'fold' : roll < 6 ? (L.check ? 'check' : 'call') : roll < 9 ? 'raise' : 'allin';
        mp.mpCommand(g, i, type, L.minRaiseTo + randInt(Math.max(1, L.maxRaiseTo - L.minRaiseTo)), now);
      } else if (hd && hd.phase !== 'betting') now = Math.max(now, (hd.phase === 'done' ? hd.nextAt : hd.waitUntil));
      if (hd && hd.phase === 'done' && hd.results && hd.results.showdown) showdowns++;
      if (randInt(200) === 0) {
        const k = randInt(n);
        if (g.seats[k].st === 'seated') mp.mpCommand(g, k, g.seats[k].stack === 0 && randInt(2) ? 'rebuy' : 'leave', 0, now);
      }
      if (chipsInPlay(g) !== paidIn(g)) { conserved = false; break; }
      if (g.seats.some((s) => s.stack < 0 || s.bet < 0)) { conserved = false; break; }
    }
    hands += g.handNo;
  }
  t('Freundes-Poker: Zufallspartien – Chip-Summe bleibt immer gleich', conserved && hands > 100, `${hands} Hände`);
}
