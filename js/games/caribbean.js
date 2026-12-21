// Caribbean Stud Poker: fünf Karten gegen den Dealer, eine Dealer-Karte liegt offen.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import { cardEl, flipCard } from '../cards.js';
import * as L from './caribbean-logic.js';
import { pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

const CAT_NAMES = ['Höchste Karte', 'Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush', 'Royal Flush'];

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null;
  const keep = keeper('caribbean');
  const ui = shell(root, {
    key: 'caribbean', title: 'Caribbean Stud', sub: 'Fünf Karten gegen den Dealer · Royal Flush 100:1',
    rules: [
      'Setz das Ante. Du bekommst 5 Karten, der Dealer auch – eine davon offen (1 Deck, jede Runde frisch).',
      'Dann: Mitgehen (Call = 2× Ante) oder Passen (Ante verloren).',
      'Der Dealer qualifiziert sich mit Ass-König oder besser. Sonst zahlt das Ante 1:1 und der Call kommt zurück.',
      'Qualifiziert und geschlagen: Ante 1:1, Call nach Tabelle: ' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => `${CAT_NAMES[c]} ${L.CALL_PAYS[c]}:1`).join(', ') + ', höchste Karte 1:1.',
      `Quote (mitgehen ab Paar oder Ass-König): ${pctText(L.RTP)}. Verlässt du das Spiel vor der Entscheidung, wird gepasst.`,
    ],
  });
  const dHand = el('div.hand.cs-hand');
  const pHand = el('div.hand.cs-hand');
  const dName = el('small.cs-name');
  const pName = el('small.cs-name');
  const pays = el('div.cs-pays', [9, 8, 7, 6, 5, 4, 3, 2, 1].map((c) => el('span', { 'data-c': c }, CAT_NAMES[c], el('b', `${L.CALL_PAYS[c]}:1`))));
  ui.stage.append(el('div.cs-felt',
    el('div.cs-main', el('div.cs-side', el('b', 'DEALER · Ass-König qualifiziert'), dHand, dName), el('div.cs-side.cs-side--me', el('b', 'DU'), pHand, pName)),
    pays));
  const bet = betBox('caribbean', { label: 'Ante', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const callBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => decide(true) }, 'MITGEHEN');
  const foldBtn = el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => decide(false) }, 'PASSEN');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(bet.el, actions);

  const deciding = () => round && !round.done;
  function paint() {
    actions.replaceChildren(...(deciding() ? [callBtn, foldBtn] : [goBtn]));
    if (deciding()) {
      const good = L.shouldCall(round.cards.player);
      callBtn.replaceChildren('MITGEHEN', el('small', `+${fmt(round.ante * 2)}`));
      callBtn.classList.toggle('is-tip', good);
      foldBtn.classList.toggle('is-tip', !good);
      callBtn.disabled = busy;
      foldBtn.disabled = busy;
    }
    goBtn.disabled = busy;
    bet.lock(busy || deciding());
    affordHint(ui.hint, bet.value * 3);
  }

  async function deal() {
    if (busy) return;
    const cards = L.deal();
    const ante = bet.value;
    if (st.chips() < ante * 3) { toast('Tipp: Fürs Mitgehen brauchst du noch einmal das Doppelte des Ante.', 'info', 2600); }
    if (!keep.begin(ante, 0)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    round = { cards, ante, done: false };
    busy = true;
    ui.offer.dismiss();
    pays.querySelectorAll('span').forEach((s) => s.classList.remove('is-on'));
    dName.textContent = '';
    pName.textContent = '';
    pHand.replaceChildren();
    dHand.replaceChildren();
    paint();
    for (let i = 0; i < 5; i++) {
      pHand.append(cardEl(cards.player[i], { deal: !calm() }));
      dHand.append(i === 0 ? cardEl(cards.dealer[0], { deal: !calm() }) : cardEl(null, { hidden: true, deal: !calm() }));
      sfx.card();
      await sleep(calm() ? 20 : 160);
    }
    const me = L.rate(cards.player);
    pName.textContent = CAT_NAMES[me.cat10];
    busy = false;
    ui.say([el('b', `${CAT_NAMES[me.cat10]}. `), L.shouldCall(cards.player) ? 'Tipp: mitgehen.' : 'Tipp: passen.']);
    paint();
  }

  async function decide(call) {
    if (!deciding() || busy) return;
    if (call) {
      const s = L.settle(round.cards, round.ante, round.ante * 2);
      if (!keep.add(round.ante * 2, s.payout)) { sfx.error(); toast('Nicht genug Chips zum Mitgehen.', 'warn'); return; }
      sfx.chips();
    } else sfx.fold();
    round.done = true;
    busy = true;
    paint();
    const s = L.settle(round.cards, round.ante, call ? round.ante * 2 : 0);
    for (let i = 1; i < 5; i++) { flipCard(dHand.children[i], round.cards.dealer[i]); sfx.flip(); await sleep(calm() ? 20 : 180); }
    dName.textContent = `${CAT_NAMES[s.de.cat10]}${L.qualifies(s.de) ? '' : ' – nicht qualifiziert'}`;
    if (s.result === 'win') pays.querySelector(`[data-c="${s.me.cat10}"]`)?.classList.add('is-on');
    const texts = { win: `Du gewinnst mit ${CAT_NAMES[s.me.cat10]}!`, lose: 'Der Dealer gewinnt.', push: 'Unentschieden.', noqual: 'Der Dealer qualifiziert sich nicht – Ante zahlt 1:1.', fold: 'Gepasst.' };
    const r = keep.end(s.payout, { csFlush: s.result === 'win' && s.me.cat >= 5 ? 1 : 0 });
    ui.say([el('b', `${texts[s.result]} `), s.payout ? `${fmt(s.payout)} Chips.` : ''], s.payout > r.stake ? 'win' : s.payout ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz dein Ante und teil aus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
