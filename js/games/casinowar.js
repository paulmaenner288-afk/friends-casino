// Casino War: deine Karte gegen die des Dealers. Bei Gleichstand: aufgeben oder in den Krieg ziehen.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl } from '../cards.js';
import * as L from './war-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { shoe, f, bet, tie }
  const keep = keeper('war');
  const rtp = L.exactRtp();
  const ui = shell(root, {
    key: 'war', title: 'Casino War', sub: 'Höhere Karte gewinnt – bei Gleichstand gibt’s Krieg',
    rules: [
      'Du und der Dealer bekommt je eine Karte (6 Decks, jede Runde frisch gemischt). Ass ist die höchste Karte. Die höhere Karte gewinnt 1:1.',
      'Gleichstand: Aufgeben (die Hälfte des Einsatzes zurück) oder Krieg – du setzt noch einmal denselben Betrag, 3 Karten werden verbrannt, dann je eine neue Karte.',
      'Krieg gewonnen: Die Erhöhung zahlt 1:1, der erste Einsatz kommt zurück. Erneuter Gleichstand: zusätzlich 1:1 Bonus. Krieg verloren: beide Einsätze weg.',
      `Gleichstand-Wette: zahlt ${L.TIE_PAYS}:1, wenn die ersten Karten gleich hoch sind.`,
      `Quoten (exakt): Hauptwette mit Krieg ${pctText(rtp.rtp)} · Gleichstand-Wette ${pctText(rtp.tieRtp)}`,
      'Verlässt du das Spiel bei einem Gleichstand, wird automatisch aufgegeben.',
    ],
  });
  const dSpot = el('div.war-spot');
  const pSpot = el('div.war-spot');
  const dWar = el('div.war-spot.war-spot--war');
  const pWar = el('div.war-spot.war-spot--war');
  ui.stage.append(el('div.war-felt',
    el('div.war-row', el('b.war-label', 'DEALER'), dSpot, dWar),
    el('div.war-mid', '⚔'),
    el('div.war-row', el('b.war-label', 'DU'), pSpot, pWar)));
  const board = betBoard('war', [
    { key: 'main', label: 'EINSATZ', sub: '1:1', cls: 'war-b-main' },
    { key: 'tie', label: 'GLEICHSTAND', sub: `${L.TIE_PAYS}:1`, cls: 'war-b-tie' },
  ], { cls: 'bboard--war', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const warBtn = el('button.btn.btn--red.btn--lg', { type: 'button', onclick: () => goWar() }, 'KRIEG ⚔');
  const surBtn = el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => surrender() }, 'AUFGEBEN');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(board.el, el('div.gx__chips', board.rack, board.tools, board.sum), actions);

  function paint() {
    const deciding = round && round.f.result === 'tie' && !round.done;
    actions.replaceChildren(...(deciding ? [warBtn, surBtn] : [goBtn]));
    if (deciding) {
      warBtn.replaceChildren('KRIEG ⚔', el('small', `+${fmt(round.bet)}`));
      warBtn.disabled = busy;
      surBtn.replaceChildren('AUFGEBEN', el('small', `${fmt(Math.floor(round.bet / 2))} zurück`));
      surBtn.disabled = busy;
    }
    goBtn.disabled = busy || !(board.bets.main > 0);
    board.lock(busy || deciding);
    affordHint(ui.hint, 10);
  }

  const tieWin = () => (round.tie && round.f.result === 'tie' ? round.tie * (L.TIE_PAYS + 1) : 0);

  async function deal() {
    if (busy || !(board.bets.main > 0)) return;
    const bet = board.bets.main;
    const tie = board.bets.tie || 0;
    const shoe = L.newShoe();
    const f = L.first(shoe);
    round = { shoe, f, bet, tie, done: false };
    const fb = L.payout(bet, f.result, 'surrender') + tieWin();
    if (!keep.begin(bet + tie, fb)) { round = null; sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    dWar.replaceChildren();
    pWar.replaceChildren();
    ui.stage.querySelectorAll('.war-row').forEach((r) => r.classList.remove('is-win'));
    paint();
    pSpot.replaceChildren(cardEl(f.player, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 450);
    dSpot.replaceChildren(cardEl(f.dealer, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 450);
    busy = false;
    if (f.result === 'tie') {
      board.mark(tie ? ['tie'] : []);
      ui.say([el('b', 'Gleichstand! '), tie ? `Deine Gleichstand-Wette zahlt ${fmt(tie * (L.TIE_PAYS + 1))}. ` : '', 'Krieg oder aufgeben?'], 'win');
      sfx.check();
      paint();
      return;
    }
    finish(L.payout(bet, f.result) + tieWin(), f.result === 'win', `${f.result === 'win' ? 'Du gewinnst' : 'Der Dealer gewinnt'} mit ${f.result === 'win' ? cardName(f.player) : cardName(f.dealer)}.`);
  }

  const cardName = (c) => `${{ J: 'Bube', Q: 'Dame', K: 'König', A: 'Ass' }[c.r] || c.r}${c.s}`;

  async function goWar() {
    if (busy || !round || round.done) return;
    const w = L.war(round.shoe);
    const pay = L.payout(round.bet, 'tie', 'war', w.result) + tieWin();
    if (!keep.add(round.bet, pay)) { sfx.error(); toast('Nicht genug Chips für den Krieg.', 'warn'); return; }
    busy = true;
    paint();
    sfx.chips();
    for (let i = 0; i < 3; i++) { dWar.append(cardEl(null, { small: true, deal: !calm() })); pWar.append(cardEl(null, { small: true, deal: !calm() })); sfx.card(); await sleep(calm() ? 30 : 180); }
    pWar.append(cardEl(w.player, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 500);
    dWar.append(cardEl(w.dealer, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 450);
    busy = false;
    finish(pay, w.result !== 'lose', w.result === 'tie' ? 'Wieder Gleichstand – Kriegs-Bonus!' : w.result === 'win' ? 'Du gewinnst den Krieg!' : 'Der Dealer gewinnt den Krieg.', w.result);
  }

  function surrender() {
    if (busy || !round || round.done) return;
    finish(L.payout(round.bet, 'tie', 'surrender') + tieWin(), false, 'Aufgegeben – die Hälfte des Einsatzes kommt zurück.');
  }

  async function finish(payout, won, text, warResult) {
    round.done = true;
    if (won) ui.stage.querySelectorAll('.war-row')[1].classList.add('is-win');
    else if (!/Aufgegeben/.test(text)) ui.stage.querySelectorAll('.war-row')[0].classList.add('is-win');
    if (won) board.mark(['main', ...(round.tie && round.f.result === 'tie' ? ['tie'] : [])]);
    const r = keep.end(payout, { warWins: warResult === 'win' || warResult === 'tie' ? 1 : 0 });
    ui.say([el('b', text + ' '), payout ? `${fmt(payout)} Chips.` : ''], payout > r.stake ? 'win' : payout ? '' : 'lose');
    busy = true;
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz deinen Einsatz und teil aus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
