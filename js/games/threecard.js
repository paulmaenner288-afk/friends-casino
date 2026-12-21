// Three Card Poker: Ante gegen den Dealer, Pair Plus auf die eigene Hand.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl, flipCard } from '../cards.js';
import * as L from './threecard-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { cards, ante, pp, done }
  const keep = keeper('threecard');
  const ui = shell(root, {
    key: 'threecard', title: 'Three Card Poker', sub: 'Drei Karten gegen den Dealer · Pair Plus',
    rules: [
      'Setz Ante und/oder Pair Plus. Du und der Dealer bekommt je 3 Karten (1 Deck, jede Runde frisch).',
      'Rangfolge: Straight Flush > Drilling > Straße > Flush > Paar > höchste Karte.',
      'Nach dem Blick auf deine Karten: Mitgehen (Play = noch einmal das Ante) oder Passen (Ante verloren).',
      'Der Dealer qualifiziert sich mit Dame hoch oder besser. Sonst zahlt das Ante 1:1 und Play kommt zurück. Qualifiziert und geschlagen: beide 1:1.',
      'Ante-Bonus (unabhängig vom Dealer, wenn du mitgehst): Straße 1:1, Drilling 4:1, Straight Flush 5:1.',
      'Pair Plus: Paar 1:1, Flush 4:1, Straße 6:1, Drilling 30:1, Straight Flush 40:1 – egal, was der Dealer hat.',
      `Quoten: Ante (mitgehen ab Dame-6-4) ${pctText(L.RTP.ante)} · Pair Plus ${pctText(L.RTP.pairplus)}. Wer das Spiel mitten in der Runde verlässt, passt automatisch.`,
    ],
  });
  const dHand = el('div.hand.tcp-hand');
  const pHand = el('div.hand.tcp-hand');
  const dName = el('small.tcp-name');
  const pName = el('small.tcp-name');
  ui.stage.append(el('div.tcp-felt',
    el('div.tcp-side', el('b', 'DEALER · Dame hoch qualifiziert'), dHand, dName),
    el('div.tcp-side.tcp-side--me', el('b', 'DU'), pHand, pName)));
  const board = betBoard('threecard', [
    { key: 'pp', label: 'PAIR PLUS', sub: 'bis 40:1', cls: 'tcp-b-pp' },
    { key: 'ante', label: 'ANTE', sub: '1:1 + Bonus', cls: 'tcp-b-ante' },
  ], { cls: 'bboard--tcp', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const playBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => decide(true) }, 'MITGEHEN');
  const foldBtn = el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => decide(false) }, 'PASSEN');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(board.el, el('div.gx__chips', board.rack, board.tools, board.sum), actions);

  const deciding = () => round && !round.done && round.ante > 0;
  function paint() {
    actions.replaceChildren(...(deciding() ? [playBtn, foldBtn] : [goBtn]));
    if (deciding()) {
      const good = L.shouldPlay(round.cards.player);
      playBtn.replaceChildren('MITGEHEN', el('small', `+${fmt(round.ante)}`));
      playBtn.classList.toggle('is-tip', good);
      foldBtn.classList.toggle('is-tip', !good);
      playBtn.disabled = busy;
      foldBtn.disabled = busy;
    }
    goBtn.disabled = busy || board.total <= 0;
    board.lock(busy || deciding());
    affordHint(ui.hint, 10);
  }

  async function deal() {
    if (busy || board.total <= 0) return;
    const cards = L.deal();
    const ante = board.bets.ante || 0;
    const pp = board.bets.pp || 0;
    round = { cards, ante, pp, done: false };
    if (!keep.begin(ante + pp, L.settle(cards, ante, 0, pp).payout)) { round = null; sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    dName.textContent = '';
    pName.textContent = '';
    pHand.replaceChildren();
    dHand.replaceChildren();
    paint();
    for (let i = 0; i < 3; i++) {
      pHand.append(cardEl(cards.player[i], { deal: !calm() }));
      dHand.append(cardEl(null, { hidden: true, deal: !calm() }));
      sfx.card();
      await sleep(calm() ? 30 : 200);
    }
    pName.textContent = L.rate3(cards.player).name;
    busy = false;
    if (!ante) return showdown(0);
    ui.say([el('b', `${L.rate3(cards.player).name}. `), L.shouldPlay(cards.player) ? 'Tipp: mitgehen.' : 'Tipp: passen (unter Dame-6-4).']);
    paint();
  }

  async function decide(play) {
    if (!deciding() || busy) return;
    if (play) {
      const s = L.settle(round.cards, round.ante, round.ante, round.pp);
      if (!keep.add(round.ante, s.payout)) { sfx.error(); toast('Nicht genug Chips zum Mitgehen.', 'warn'); return; }
      sfx.chips();
    } else sfx.fold();
    showdown(play ? round.ante : 0);
  }

  async function showdown(play) {
    round.done = true;
    busy = true;
    paint();
    const s = L.settle(round.cards, round.ante, play, round.pp);
    if (play || !round.ante) {
      for (let i = 0; i < 3; i++) { flipCard(dHand.children[i], round.cards.dealer[i]); sfx.flip(); await sleep(calm() ? 30 : 220); }
      dName.textContent = `${s.de.name}${s.dealerQual ? '' : ' – nicht qualifiziert'}`;
    }
    const win = [];
    if (s.parts.pp) win.push('pp');
    if (s.parts.ante > round.ante || s.parts.bonus) win.push('ante');
    board.mark(win);
    const texts = { win: 'Du schlägst den Dealer!', lose: 'Der Dealer gewinnt.', push: 'Unentschieden.', noqual: 'Der Dealer qualifiziert sich nicht – Ante zahlt 1:1.', fold: round.ante ? 'Gepasst.' : '' };
    const r = keep.end(s.payout, { tcpStraight: s.me.cat >= 3 ? 1 : 0 });
    ui.say([el('b', `${texts[s.result]} `), s.parts.pp ? `Pair Plus: ${fmt(s.parts.pp)}. ` : '', s.parts.bonus ? `Ante-Bonus: ${fmt(s.parts.bonus)}. ` : '', s.payout ? `Gesamt ${fmt(s.payout)} Chips.` : ''], s.payout > r.stake ? 'win' : s.payout ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz Ante und/oder Pair Plus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
