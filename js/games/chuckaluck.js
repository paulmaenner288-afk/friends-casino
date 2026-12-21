// Chuck-a-Luck: Die Sanduhr mit drei Würfeln dreht sich – auf welche Zahl setzt du?

import { el, fmt, sleep, calm } from '../util.js';
import * as L from './dice3-logic.js';
import { dieEl, rollDice } from './dicefx.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('chuckaluck');
  const T = L.CHUCK;
  const ui = shell(root, {
    key: 'chuckaluck', title: 'Chuck-a-Luck', sub: 'Drei Würfel im Käfig – wie oft fällt deine Zahl?',
    rules: [
      'Setz auf eine oder mehrere Zahlen von 1 bis 6. Dann dreht sich der Käfig mit drei Würfeln.',
      'Fällt deine Zahl einmal: 1:1, zweimal: 2:1, dreimal: 10:1. Sonst ist der Einsatz weg.',
      `Quote pro Zahl: ${pctText(L.rtp(T.n1), 1)}. „Drilling“ (alle drei Würfel gleich) zahlt 30:1 – Quote ${pctText(L.rtp(T.any3), 1)}.`,
    ],
  });
  const dice = [dieEl(2), dieEl(4), dieEl(6)];
  const cage = el('div.cage', el('div.cage__top'), el('div.cage__body', dice), el('div.cage__bottom'));
  const hist = historyStrip('Letzte Würfe');
  const fields = [
    ...Array.from({ length: 6 }, (_, i) => ({ key: `n${i + 1}`, label: String(i + 1), node: () => dieEl(i + 1, 'die--mini'), sub: '1:1 · 2:1 · 10:1', cls: 'cal-num' })),
    { key: 'any3', label: 'Drilling', sub: '30:1', cls: 'cal-any' },
  ];
  const board = betBoard('chuckaluck', fields, { cls: 'bboard--chuck', onChange: () => paint() });
  ui.stage.append(el('div.cal-table', el('div.cal-stand', cage), board.el), hist.el);
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => roll() }, 'DREHEN');
  ui.bar.append(el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    goBtn.disabled = busy || board.total <= 0;
    board.lock(busy);
    affordHint(ui.hint, 10);
  }

  async function roll() {
    if (busy || board.total <= 0) return;
    const d = L.roll3();
    const { payout, wins } = L.settle(T, board.bets, d);
    if (!keep.begin(board.total, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    paint();
    cage.classList.remove('is-flip');
    void cage.offsetWidth;
    cage.classList.add('is-flip');
    sfx.whoosh();
    await rollDice(dice, d, { ms: calm() ? 100 : 1200 });
    board.mark(Object.keys(T).filter((k) => T[k].ret(d) > 0));
    hist.add(d.join(''), d[0] === d[1] && d[1] === d[2] ? 'is-win' : '');
    const triple = Object.keys(wins).some((k) => k.startsWith('n') && T[k].ret(d) === 11);
    const r = keep.end(payout, { calTriple: triple ? 1 : 0 });
    ui.say(payout ? [el('b', `${fmt(payout)} Chips! `), `Gewürfelt: ${d.join(' · ')}`] : `Gewürfelt: ${d.join(' · ')} – kein Treffer.`, payout > r.stake ? 'win' : payout ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz auf deine Glückszahlen!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
