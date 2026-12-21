// Baccarat (Punto Banco): Spieler, Bank oder Unentschieden – die Karten folgen festen Regeln.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl } from '../cards.js';
import * as L from './baccarat-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('baccarat');
  const ui = shell(root, {
    key: 'baccarat', title: 'Baccarat', sub: 'Punto Banco · 8 Decks · Bank zahlt 0,95:1',
    rules: [
      'Spieler und Bank bekommen je zwei Karten. Gezählt wird nur die Einerstelle: Bildkarten und Zehnen zählen 0, Ass 1.',
      'Hat eine Seite 8 oder 9 („Natural“), ist Schluss. Sonst zieht der Spieler mit 0–5 eine dritte Karte; die Bank folgt der festen Ziehtabelle.',
      'Spieler zahlt 1:1, Bank 0,95:1 (5 % Kommission, abgerundet), Unentschieden 8:1. Bei Unentschieden gibt es Spieler-/Bank-Einsätze zurück.',
      'Paare (die ersten zwei Karten gleichen Rangs) zahlen 11:1.',
      `Quoten (exakt berechnet, 8 Decks, vor jeder Runde neu gemischt): Bank ${pctText(L.RTP.banker)} · Spieler ${pctText(L.RTP.player)} · Unentschieden ${pctText(L.RTP.tie)} · Paar ${pctText(L.RTP.ppair)}`,
    ],
  });
  const pHand = el('div.hand.bac-hand');
  const bHand = el('div.hand.bac-hand');
  const pVal = el('b.bac-val', '–');
  const bVal = el('b.bac-val', '–');
  const road = historyStrip('Verlauf', 24);
  ui.stage.append(el('div.bac-felt',
    el('div.bac-side.bac-side--player', el('div.bac-label', 'SPIELER ', pVal), pHand),
    el('div.bac-vs', 'VS'),
    el('div.bac-side.bac-side--banker', el('div.bac-label', 'BANK ', bVal), bHand)), road.el);

  const board = betBoard('baccarat', [
    { key: 'ppair', label: 'S-Paar', sub: '11:1', cls: 'bac-pair' },
    { key: 'player', label: 'SPIELER', sub: '1:1', cls: 'bac-player' },
    { key: 'tie', label: 'UNENTSCH.', sub: '8:1', cls: 'bac-tie' },
    { key: 'banker', label: 'BANK', sub: '0,95:1', cls: 'bac-banker' },
    { key: 'bpair', label: 'B-Paar', sub: '11:1', cls: 'bac-pair' },
  ], { cls: 'bboard--bac', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  ui.bar.append(board.el, el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    goBtn.disabled = busy || board.total <= 0;
    board.lock(busy);
    affordHint(ui.hint, 10);
  }

  async function deal() {
    if (busy || board.total <= 0) return;
    const r = L.play();
    const { payout } = L.settle(board.bets, r);
    if (!keep.begin(board.total, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    pHand.replaceChildren();
    bHand.replaceChildren();
    pVal.textContent = '–';
    bVal.textContent = '–';
    paint();
    const fast = calm();
    const put = async (hand, c, valEl, cards) => {
      hand.append(cardEl(c, { deal: !fast }));
      sfx.card();
      valEl.textContent = L.total(cards);
      await sleep(fast ? 60 : 420);
    };
    await put(pHand, r.player[0], pVal, r.player.slice(0, 1));
    await put(bHand, r.banker[0], bVal, r.banker.slice(0, 1));
    await put(pHand, r.player[1], pVal, r.player.slice(0, 2));
    await put(bHand, r.banker[1], bVal, r.banker.slice(0, 2));
    if (r.player[2]) await put(pHand, r.player[2], pVal, r.player);
    if (r.banker[2]) await put(bHand, r.banker[2], bVal, r.banker);
    const win = [r.winner];
    if (L.isPair(r.player)) win.push('ppair');
    if (L.isPair(r.banker)) win.push('bpair');
    board.mark(win);
    ui.stage.querySelector('.bac-side--player').classList.toggle('is-win', r.winner === 'player');
    ui.stage.querySelector('.bac-side--banker').classList.toggle('is-win', r.winner === 'banker');
    road.add(r.winner === 'player' ? 'S' : r.winner === 'banker' ? 'B' : 'U', `is-${r.winner}`);
    const natural = (r.winner === 'player' && r.player.length === 2 && r.p >= 8 && board.bets.player) || (r.winner === 'banker' && r.banker.length === 2 && r.b >= 8 && board.bets.banker);
    const res = keep.end(payout, { bacNatural: natural ? 1 : 0 });
    const head = r.winner === 'tie' ? `Unentschieden ${r.p}:${r.b}` : `${r.winner === 'player' ? 'Spieler' : 'Bank'} gewinnt ${Math.max(r.p, r.b)}:${Math.min(r.p, r.b)}`;
    ui.say([el('b', `${head}. `), payout ? `Du bekommst ${fmt(payout)} Chips.` : 'Deine Wetten verlieren.'], payout > res.stake ? 'win' : payout ? '' : 'lose');
    await present(res, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz auf Spieler, Bank oder Unentschieden!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
