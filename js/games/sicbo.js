// Sic Bo: drei Würfel unter der Glocke, viele Wettfelder.

import { el, fmt, sleep } from '../util.js';
import * as L from './dice3-logic.js';
import { dieEl, rollDice } from './dicefx.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('sicbo');
  const T = L.SICBO;
  const keys = Object.keys(T);
  const ui = shell(root, {
    key: 'sicbo', title: 'Sic Bo', sub: 'Drei Würfel – Klein, Groß, Summen und Drillinge',
    rules: [
      'Drei faire Würfel. Klein (4–10), Groß (11–17), Gerade und Ungerade zahlen 1:1 – verlieren aber bei jedem Drilling.',
      'Zahl: zahlt 1:1, 2:1 oder 3:1, je nachdem, wie oft die Zahl fällt. Pasch: mindestens zweimal die Zahl, 10:1. Drilling: 180:1, jeder Drilling 30:1.',
      'Summen: ' + [4, 5, 6, 7, 8, 9, 10].map((t) => `${t}/${21 - t} ${L.TOTAL_PAYS[t]}:1`).join(', ') + '.',
      'Quoten (exakt über alle 216 Würfe): ' + ['small', 'odd', 'n1', 'd1', 'tr1', 'any3', 't4', 't7', 't10'].map((k) => `${T[k].label} ${pctText(L.rtp(T[k]), 1)}`).join(' · '),
    ],
  });
  const dice = [dieEl(1), dieEl(3), dieEl(6)];
  const dome = el('div.sicbo-dome', el('div.sicbo-dome__glass'), el('div.sicbo-dice', dice));
  const sumEl = el('div.sicbo-sum', '–');
  const hist = historyStrip('Letzte Würfe');
  const fields = [
    ...['small', 'odd', 'any3', 'even', 'big'].map((k) => ({ key: k, label: T[k].label, sub: T[k].odds, cls: `sb-main.sb-${k}` })),
    ...Array.from({ length: 14 }, (_, i) => ({ key: `t${i + 4}`, label: String(i + 4), sub: `${L.TOTAL_PAYS[i + 4]}:1`, cls: 'sb-total' })),
    ...Array.from({ length: 6 }, (_, i) => ({ key: `n${i + 1}`, label: String(i + 1), node: () => dieEl(i + 1, 'die--mini'), sub: '1–3:1', cls: 'sb-single' })),
    ...Array.from({ length: 6 }, (_, i) => ({ key: `d${i + 1}`, label: `${i + 1}${i + 1}`, sub: '10:1', cls: 'sb-double' })),
    ...Array.from({ length: 6 }, (_, i) => ({ key: `tr${i + 1}`, label: `${i + 1}${i + 1}${i + 1}`, sub: '180:1', cls: 'sb-triple' })),
  ];
  const board = betBoard('sicbo', fields, { cls: 'bboard--sicbo', onChange: () => paint() });
  ui.stage.append(el('div.sicbo-table', el('div.sicbo-top', dome, sumEl), board.el), hist.el);
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => roll() }, 'WÜRFELN');
  ui.bar.append(el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    goBtn.disabled = busy || board.total <= 0;
    board.lock(busy);
    affordHint(ui.hint, 10);
  }

  async function roll() {
    if (busy || board.total <= 0) return;
    const bets = { ...board.bets };
    const d = L.roll3();
    const { payout, wins } = L.settle(T, bets, d);
    if (!keep.begin(board.total, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    paint();
    dome.classList.add('is-shaking');
    sfx.whoosh();
    await rollDice(dice, d, { ms: 1100, onTick: () => sfx.ballTick() });
    dome.classList.remove('is-shaking');
    const s = d[0] + d[1] + d[2];
    const triple = d[0] === d[1] && d[1] === d[2];
    sumEl.textContent = triple ? `Drilling ${d[0]}!` : `Summe ${s}`;
    board.mark(keys.filter((k) => T[k].ret(d) > 0));
    hist.add(`${d.join('')}`, triple ? 'is-win' : s >= 11 ? 'is-hi' : 'is-lo');
    const r = keep.end(payout, { sicboTriple: wins.any3 || Object.keys(wins).some((k) => k.startsWith('tr')) ? 1 : 0 });
    ui.say(payout ? [el('b', `${fmt(payout)} Chips! `), `${Object.keys(wins).length} ${Object.keys(wins).length === 1 ? 'Wette' : 'Wetten'} gewonnen`] : 'Kein Treffer – neue Runde!', payout > r.stake ? 'win' : payout ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz Jetons und würfle!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
