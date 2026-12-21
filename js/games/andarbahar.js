// Andar Bahar: Wo landet zuerst eine Karte mit dem Wert des Jokers?

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl } from '../cards.js';
import * as L from './andarbahar-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('andarbahar');
  const ui = shell(root, {
    key: 'andarbahar', title: 'Andar Bahar', sub: 'Joker-Karte – fällt der Treffer links oder rechts?',
    rules: [
      'Aus einem gemischten Deck wird die Joker-Karte aufgedeckt. Dann werden abwechselnd Karten auf Andar (zuerst) und Bahar gelegt.',
      'Gewonnen hat die Seite, auf der zuerst eine Karte mit demselben Wert wie der Joker landet.',
      `Weil Andar die erste Karte bekommt, gewinnt Andar etwas öfter (${pctText(L.P_ANDAR)}) und zahlt 0,9:1 (abgerundet), Bahar zahlt 1:1.`,
      `Quoten: Andar ${pctText(L.RTP.andar)} · Bahar ${pctText(L.RTP.bahar)}`,
    ],
  });
  const jokerSpot = el('div.ab-joker');
  const andar = el('div.ab-row');
  const bahar = el('div.ab-row');
  const counter = el('small.ab-count');
  const hist = historyStrip('Verlauf', 20);
  ui.stage.append(el('div.ab-felt',
    el('div.ab-lane.ab-lane--andar', el('b', 'ANDAR'), andar),
    el('div.ab-center', el('small', 'JOKER'), jokerSpot, counter),
    el('div.ab-lane.ab-lane--bahar', el('b', 'BAHAR'), bahar)), hist.el);
  const board = betBoard('andarbahar', [
    { key: 'andar', label: 'ANDAR', sub: '0,9:1', cls: 'ab-b-andar' },
    { key: 'bahar', label: 'BAHAR', sub: '1:1', cls: 'ab-b-bahar' },
  ], { cls: 'bboard--ab', onChange: () => paint() });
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
    andar.replaceChildren();
    bahar.replaceChildren();
    ui.stage.querySelectorAll('.ab-lane').forEach((x) => x.classList.remove('is-win'));
    paint();
    jokerSpot.replaceChildren(cardEl(r.joker, { deal: !calm() }));
    sfx.flip();
    await sleep(calm() ? 50 : 600);
    const total = r.andar.length + r.bahar.length;
    const step = calm() ? 10 : Math.max(60, Math.min(260, 3200 / total));
    for (let i = 0; i < total; i++) {
      const side = i % 2 === 0 ? andar : bahar;
      const c = (i % 2 === 0 ? r.andar : r.bahar)[Math.floor(i / 2)];
      const node = cardEl(c, { deal: !calm(), small: true });
      if (c.r === r.joker.r) node.classList.add('is-best');
      side.append(node);
      while (side.children.length > 9) side.firstChild.remove();
      counter.textContent = `${i + 1}. Karte`;
      sfx.card();
      await sleep(step);
    }
    board.mark([r.winner]);
    ui.stage.querySelector(`.ab-lane--${r.winner}`).classList.add('is-win');
    hist.add(r.winner === 'andar' ? 'A' : 'B', `is-${r.winner}`);
    const res = keep.end(payout, { abFirst: r.dealt <= 2 && payout ? 1 : 0 });
    ui.say([el('b', `${r.winner === 'andar' ? 'Andar' : 'Bahar'} gewinnt nach ${r.dealt} Karten! `), payout ? `${fmt(payout)} Chips.` : 'Deine Wette verliert.'], payout ? 'win' : 'lose');
    await present(res, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Andar oder Bahar?');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
