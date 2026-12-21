// Dragon Tiger: eine Karte für den Drachen, eine für den Tiger – die höhere gewinnt.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl } from '../cards.js';
import * as L from './dragontiger-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('dragontiger');
  const ui = shell(root, {
    key: 'dragontiger', title: 'Dragon Tiger', sub: 'Eine Karte, ein Duell – Drache oder Tiger?',
    rules: [
      'Drache und Tiger bekommen je eine offene Karte. Die höhere gewinnt: Ass ist die niedrigste, König die höchste Karte. Farben zählen nicht.',
      'Drache und Tiger zahlen 1:1. Bei Gleichstand bekommst du die Hälfte dieser Einsätze zurück.',
      'Unentschieden zahlt 11:1.',
      `Quoten (8 Decks, jede Runde neu gemischt): Drache/Tiger ${pctText(L.RTP.dragon)} · Unentschieden ${pctText(L.RTP.tie)}`,
    ],
  });
  const dSpot = el('div.dt-spot');
  const tSpot = el('div.dt-spot');
  const road = historyStrip('Verlauf', 24);
  ui.stage.append(el('div.dt-felt',
    el('div.dt-side.dt-side--dragon', el('div.dt-emblem', '🐉'), el('b', 'DRACHE'), dSpot),
    el('div.dt-mid', 'VS'),
    el('div.dt-side.dt-side--tiger', el('div.dt-emblem', '🐯'), el('b', 'TIGER'), tSpot)), road.el);
  const board = betBoard('dragontiger', [
    { key: 'dragon', label: '🐉 DRACHE', sub: '1:1', cls: 'dt-b-dragon' },
    { key: 'tie', label: 'UNENTSCH.', sub: '11:1', cls: 'dt-b-tie' },
    { key: 'tiger', label: '🐯 TIGER', sub: '1:1', cls: 'dt-b-tiger' },
  ], { cls: 'bboard--dt', onChange: () => paint() });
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
    ui.stage.querySelectorAll('.dt-side').forEach((s) => s.classList.remove('is-win'));
    paint();
    const fast = calm();
    dSpot.replaceChildren(cardEl(r.dragon, { deal: !fast }));
    sfx.card();
    await sleep(fast ? 80 : 500);
    tSpot.replaceChildren(cardEl(r.tiger, { deal: !fast }));
    sfx.card();
    await sleep(fast ? 80 : 500);
    board.mark([r.winner]);
    if (r.winner !== 'tie') ui.stage.querySelector(`.dt-side--${r.winner}`).classList.add('is-win');
    road.add(r.winner === 'dragon' ? 'D' : r.winner === 'tiger' ? 'T' : '=', `is-${r.winner}`);
    const res = keep.end(payout, { dtTie: r.winner === 'tie' && board.bets.tie ? 1 : 0 });
    ui.say([el('b', r.winner === 'tie' ? 'Unentschieden! ' : `${r.winner === 'dragon' ? 'Drache' : 'Tiger'} gewinnt! `), payout ? `${fmt(payout)} Chips für dich.` : 'Deine Wetten verlieren.'], payout > res.stake ? 'win' : payout ? '' : 'lose');
    await present(res, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Drache, Tiger oder Unentschieden?');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
