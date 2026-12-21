// Baccarat (Punto Banco): 8 Decks, vor jeder Runde neu gemischt. Feste Ziehregeln für die dritte Karte.

import { newDeck } from '../cards.js';

export const DECKS = 8;
export const PAYS = { player: 1, banker: 0.95, tie: 8, ppair: 11, bpair: 11 };
export const LABELS = { player: 'Spieler', banker: 'Bank', tie: 'Unentschieden', ppair: 'Spieler-Paar', bpair: 'Bank-Paar' };

export const cardValue = (c) => (['10', 'J', 'Q', 'K'].includes(c.r) ? 0 : c.r === 'A' ? 1 : Number(c.r));
export const total = (cards) => cards.reduce((s, c) => s + cardValue(c), 0) % 10;

/** Zieht die Bank bei Bank-Summe b, wenn der Spieler die dritte Karte p3 (Wert) zog (null = keine)? */
export function bankerDraws(b, p3) {
  if (p3 == null) return b <= 5;
  if (b <= 2) return true;
  if (b === 3) return p3 !== 8;
  if (b === 4) return p3 >= 2 && p3 <= 7;
  if (b === 5) return p3 >= 4 && p3 <= 7;
  if (b === 6) return p3 === 6 || p3 === 7;
  return false;
}

/** Eine Runde aus einer Kartenfolge (oder frisch gemischt). → { player: [], banker: [], p, b, winner } */
export function play(cards = newDeck(DECKS)) {
  const deck = cards.slice();
  const next = () => deck.pop();
  const player = [next()];
  const banker = [next()];
  player.push(next());
  banker.push(next());
  let p = total(player);
  let b = total(banker);
  if (p < 8 && b < 8) {
    let p3 = null;
    if (p <= 5) {
      const c = next();
      player.push(c);
      p3 = cardValue(c);
      p = total(player);
    }
    if (bankerDraws(b, p3)) {
      banker.push(next());
      b = total(banker);
    }
  }
  return { player, banker, p, b, winner: p > b ? 'player' : b > p ? 'banker' : 'tie' };
}

export const isPair = (hand) => hand[0].r === hand[1].r;

/** Auszahlung inkl. Einsatz pro Wette. Bei Unentschieden gibt es Spieler/Bank zurück. */
export function settle(bets, r) {
  const ret = {};
  let payout = 0;
  for (const [k, a] of Object.entries(bets)) {
    if (!a) continue;
    let x = 0;
    if (k === 'player' || k === 'banker') x = r.winner === k ? a + Math.floor(a * PAYS[k] + 1e-7) : r.winner === 'tie' ? a : 0;
    else if (k === 'tie') x = r.winner === 'tie' ? a * 9 : 0;
    else if (k === 'ppair') x = isPair(r.player) ? a * 12 : 0;
    else if (k === 'bpair') x = isPair(r.banker) ? a * 12 : 0;
    if (x) { ret[k] = x; payout += x; }
  }
  return { ret, payout };
}

/** Exakte Wahrscheinlichkeiten (ohne Zurücklegen, 8 Decks) über alle Kartenwerte. */
export function exactOdds() {
  const cnt = [16 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS, 4 * DECKS];
  let N = 52 * DECKS;
  const out = { player: 0, banker: 0, tie: 0 };
  const take = (v) => { const w = cnt[v] / N; cnt[v]--; N--; return w; };
  const back = (v) => { cnt[v]++; N++; };
  for (let a = 0; a < 10; a++) { const wa = take(a);
    for (let b = 0; b < 10; b++) { const wb = take(b);
      for (let c = 0; c < 10; c++) { const wc = take(c);
        for (let d = 0; d < 10; d++) { const wd = take(d);
          const w4 = wa * wb * wc * wd;
          const p = (a + c) % 10;
          const bk = (b + d) % 10;
          if (p >= 8 || bk >= 8) {
            out[p > bk ? 'player' : bk > p ? 'banker' : 'tie'] += w4;
          } else if (p <= 5) {
            for (let e = 0; e < 10; e++) { const we = take(e);
              const p2 = (p + e) % 10;
              if (bankerDraws(bk, e)) {
                for (let f = 0; f < 10; f++) { const wf = cnt[f] / N;
                  const b2 = (bk + f) % 10;
                  out[p2 > b2 ? 'player' : b2 > p2 ? 'banker' : 'tie'] += w4 * we * wf;
                }
              } else out[p2 > bk ? 'player' : bk > p2 ? 'banker' : 'tie'] += w4 * we;
              back(e);
            }
          } else if (bankerDraws(bk, null)) {
            for (let f = 0; f < 10; f++) { const wf = cnt[f] / N;
              const b2 = (bk + f) % 10;
              out[p > b2 ? 'player' : b2 > p ? 'banker' : 'tie'] += w4 * wf;
            }
          } else out[p > bk ? 'player' : bk > p ? 'banker' : 'tie'] += w4;
          back(d);
        } back(c);
      } back(b);
    } back(a);
  }
  const pair = (4 * DECKS - 1) / (52 * DECKS - 1);
  return { ...out, pair };
}

/** Quoten aus exactOdds (vorberechnet, im Test nachgeprüft). */
export const ODDS = { player: 0.446247, banker: 0.458597, tie: 0.095156, pair: 31 / 415 };
export const RTP = {
  player: 2 * ODDS.player + ODDS.tie,
  banker: 1.95 * ODDS.banker + ODDS.tie,
  tie: 9 * ODDS.tie,
  ppair: 12 * ODDS.pair,
  bpair: 12 * ODDS.pair,
};
