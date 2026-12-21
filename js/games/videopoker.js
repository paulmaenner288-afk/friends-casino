// Video-Poker „Jacks or Better“: 5 Karten, beliebige halten, einmal nachziehen.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl, flipCard } from '../cards.js';
import * as L from './videopoker-logic.js';
import { pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { deck, hand, held, phase: 'hold' | 'done', bet }
  const keep = keeper('videopoker');
  const ui = shell(root, {
    key: 'videopoker', title: 'Video-Poker', sub: 'Jacks or Better · 9/6 · 5 Karten, einmal tauschen',
    rules: [
      'Du bekommst 5 Karten aus einem frisch gemischten Deck. Tippe die Karten an, die du halten willst, dann „Ziehen“ – die anderen werden ersetzt.',
      'Gewertet wird die Endhand nach der Tabelle (Faktor = Auszahlung inkl. Einsatz pro Chip Einsatz). Ab einem Paar Buben gibt es Geld zurück.',
      `Quote bei optimaler Spielweise: ${pctText(L.RTP)}. Der Tipp-Knopf schlägt eine einfache, gute Strategie vor.`,
      'Verlässt du das Spiel vor dem Ziehen, wird die aktuelle Hand gewertet.',
    ],
  });
  const table = el('div.vp-table', L.PAYTABLE.map((p) => el('div.vp-row', { 'data-k': p.key }, el('span', p.name), el('b', `${fmt(p.mult)}×`))));
  const slots = Array.from({ length: 5 }, (_, i) => el('button.vp-slot', { type: 'button', 'aria-label': `Karte ${i + 1} halten`, onclick: () => toggle(i) }, cardEl(null, { hidden: true }), el('span.vp-held', 'GEHALTEN')));
  const handName = el('div.vp-name');
  ui.stage.append(el('div.vp-machine', table, el('div.vp-screen', handName, el('div.vp-cards', slots))));
  const bet = betBox('videopoker', { onChange: () => paint() });
  const tipBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => tip() }, '💡 Tipp');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (round && round.phase === 'hold' ? drawCards() : deal()) }, 'GEBEN');
  ui.bar.append(bet.el, el('div.gx__tools', tipBtn), el('div.gx__actions', goBtn));

  const holding = () => round && round.phase === 'hold';
  const payFor = (hand, b) => { const k = L.rankHand(hand); return { k, payout: k ? b * L.PAY[k].mult : 0 }; };

  function paint() {
    slots.forEach((s, i) => {
      s.classList.toggle('is-held', !!(holding() && round.held[i]));
      s.disabled = !holding() || busy;
    });
    goBtn.textContent = holding() ? 'ZIEHEN' : 'GEBEN';
    goBtn.disabled = busy;
    tipBtn.disabled = !holding() || busy;
    bet.lock(busy || holding());
    affordHint(ui.hint, bet.value);
  }

  function markRow(k) {
    table.querySelectorAll('.vp-row').forEach((r) => r.classList.toggle('is-on', r.dataset.k === k));
  }

  async function deal() {
    if (busy) return;
    const r = L.deal();
    const b = bet.value;
    if (!keep.begin(b, payFor(r.hand, b).payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    round = { ...r, held: [false, false, false, false, false], phase: 'hold', bet: b };
    busy = true;
    ui.offer.dismiss();
    markRow(null);
    handName.textContent = '';
    paint();
    for (let i = 0; i < 5; i++) {
      slots[i].firstChild.replaceWith(cardEl(round.hand[i], { deal: !calm(), delay: 0 }));
      sfx.card();
      await sleep(calm() ? 20 : 110);
    }
    const k = L.rankHand(round.hand);
    handName.textContent = k ? L.PAY[k].name : '';
    markRow(k);
    busy = false;
    ui.say('Tippe die Karten an, die du halten willst.');
    paint();
  }

  function toggle(i) {
    if (!holding() || busy) return;
    round.held[i] = !round.held[i];
    sfx.click();
    paint();
  }

  function tip() {
    if (!holding()) return;
    round.held = L.suggest(round.hand);
    sfx.click();
    paint();
  }

  async function drawCards() {
    if (!holding() || busy) return;
    busy = true;
    paint();
    const old = round.hand.slice();
    L.draw(round, round.held);
    for (let i = 0; i < 5; i++) {
      if (round.hand[i] === old[i]) continue;
      const back = cardEl(null, { hidden: true });
      slots[i].firstChild.replaceWith(back);
      await sleep(calm() ? 10 : 90);
      flipCard(back, round.hand[i]);
      sfx.flip();
    }
    await sleep(calm() ? 30 : 250);
    round.phase = 'done';
    const { k, payout } = payFor(round.hand, round.bet);
    handName.textContent = k ? L.PAY[k].name : 'Keine Gewinnhand';
    markRow(k);
    const r = keep.end(payout, { vpQuads: k === 'quads' || k === 'sflush' || k === 'royal' ? 1 : 0, vpRoyal: k === 'royal' ? 1 : 0 });
    ui.say(k ? [el('b', `${L.PAY[k].name}! `), `${fmt(payout)} Chips`] : 'Leider keine Gewinnhand.', payout > r.stake ? 'win' : payout ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Wähle deinen Einsatz und gib Karten!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
