// Let It Ride: drei Einsätze, drei eigene Karten, zwei Gemeinschaftskarten – zwei Einsätze darfst du zurücknehmen.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl, flipCard } from '../cards.js';
import * as L from './letitride-logic.js';
import { pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { cards, unit, step: 1|2|3, riding: [true,true,true] }
  const keep = keeper('letitride');
  const ui = shell(root, {
    key: 'letitride', title: 'Let It Ride', sub: 'Drei Einsätze – lass sie laufen oder nimm sie zurück',
    rules: [
      'Du setzt drei gleiche Einsätze. Du bekommst 3 Karten, 2 Gemeinschaftskarten liegen verdeckt (1 Deck, jede Runde frisch).',
      'Nach deinen Karten darfst du Einsatz 1 zurücknehmen, nach der ersten Gemeinschaftskarte Einsatz 2. Einsatz 3 bleibt immer liegen.',
      'Gewertet wird die 5-Karten-Hand. Jeder liegende Einsatz zahlt: ' + L.PAYS.map((p) => `${p.name} ${fmt(p.mult)}:1`).join(', ') + '.',
      `Quote bei guter Spielweise: ${pctText(L.RTP)} (bezogen auf einen Einsatz). Verlässt du das Spiel vorher, werden die zurücknehmbaren Einsätze zurückgenommen.`,
    ],
  });
  const pHand = el('div.hand.lir-hand');
  const bHand = el('div.hand.lir-hand.lir-board');
  const name = el('small.lir-name');
  const spots = [1, 2, 3].map((n) => el('div.lir-spot', el('b', n === 3 ? '$' : String(n)), el('span.lir-spot__chip')));
  const pays = el('div.lir-pays', L.PAYS.map((p) => el('span', { 'data-c': p.cat }, p.name, el('b', `${fmt(p.mult)}:1`))));
  ui.stage.append(el('div.lir-felt',
    el('div.lir-main', el('div.lir-cards', el('div', el('small', 'DEINE KARTEN'), pHand), el('div', el('small', 'GEMEINSCHAFT'), bHand)), name, el('div.lir-spots', spots)),
    pays));
  const bet = betBox('letitride', { label: 'Einsatz (×3)', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const rideBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => decide(true) }, 'LAUFEN LASSEN');
  const pullBtn = el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => decide(false) }, 'ZURÜCKNEHMEN');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(bet.el, actions);

  const deciding = () => round && round.step < 3;
  /** Empfehlung: mit 3 Karten ab Zehnerpaar, Drilling, 3 zum Royal/Straight Flush; mit 4 Karten ab Paar ≥10, 4er-Flush, offene 4er-Straße mit hoher Karte. */
  function goodRide() {
    const cards = round.step === 1 ? round.cards.player : [...round.cards.player, round.cards.board[0]];
    const ranks = cards.map((c) => ({ J: 11, Q: 12, K: 13, A: 14 }[c.r] || Number(c.r)));
    const counts = {};
    ranks.forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
    if (Object.entries(counts).some(([r, n]) => n >= 2 && Number(r) >= 10) || Object.values(counts).some((n) => n >= 3)) return true;
    const suits = {};
    cards.forEach((c) => { suits[c.s] = (suits[c.s] || 0) + 1; });
    const flush = Object.values(suits).some((n) => n === cards.length);
    const u = [...new Set(ranks)].sort((a, b) => a - b);
    const span = u.length === cards.length ? u[u.length - 1] - u[0] : 99;
    if (round.step === 1) return flush && span <= 4 && u[0] >= 3;
    if (flush) return true;
    return u.length === 4 && span === 3 && u[0] >= 10;
  }

  function paintSpots() {
    spots.forEach((s, i) => {
      const on = round ? round.riding[i] : false;
      s.classList.toggle('has-bet', !!on);
      s.querySelector('.lir-spot__chip').textContent = on ? fmt(round.unit) : '';
    });
  }

  function paint() {
    actions.replaceChildren(...(deciding() ? [rideBtn, pullBtn] : [goBtn]));
    if (deciding()) {
      const good = goodRide();
      rideBtn.classList.toggle('is-tip', good);
      pullBtn.classList.toggle('is-tip', !good);
      pullBtn.replaceChildren(`EINSATZ ${round.step} ZURÜCK`, el('small', `+${fmt(round.unit)}`));
      rideBtn.disabled = busy;
      pullBtn.disabled = busy;
    }
    goBtn.disabled = busy;
    bet.lock(busy || deciding());
    affordHint(ui.hint, bet.value * 3);
    paintSpots();
  }

  const fbNow = () => {
    // Fallback: noch zurücknehmbare Einsätze zurück, Rest wird gewertet
    const riding = round.riding.map((v, i) => (i < 2 && i >= round.step - 1 ? false : v));
    const n = riding.filter(Boolean).length;
    const back = round.riding.filter(Boolean).length - n;
    return back * round.unit + L.settle(round.cards, round.unit, n).payout;
  };

  async function deal() {
    if (busy) return;
    const cards = L.deal();
    const unit = bet.value;
    round = { cards, unit, step: 1, riding: [true, true, true] };
    if (!keep.begin(unit * 3, fbNow())) { round = null; sfx.error(); toast('Nicht genug Chips (3× Einsatz).', 'warn'); return; }
    busy = true;
    ui.offer.dismiss();
    pays.querySelectorAll('span').forEach((s) => s.classList.remove('is-on'));
    name.textContent = '';
    pHand.replaceChildren();
    bHand.replaceChildren(cardEl(null, { hidden: true }), cardEl(null, { hidden: true }));
    paint();
    sfx.chips();
    for (let i = 0; i < 3; i++) { pHand.append(cardEl(cards.player[i], { deal: !calm() })); sfx.card(); await sleep(calm() ? 30 : 180); }
    busy = false;
    ui.say([el('b', 'Einsatz 1: '), goodRide() ? 'Tipp – laufen lassen.' : 'Tipp – zurücknehmen.']);
    paint();
  }

  async function decide(ride) {
    if (!deciding() || busy) return;
    const i = round.step - 1;
    busy = true;
    if (!ride) {
      round.riding[i] = false;
      round.step++;
      keep.refund(round.unit, fbNow());
      sfx.click();
    } else {
      round.step++;
      keep.fallback(fbNow());
      sfx.chip();
    }
    paint();
    flipCard(bHand.children[i], round.cards.board[i]);
    sfx.flip();
    await sleep(calm() ? 60 : 450);
    busy = false;
    if (round.step < 3) {
      ui.say([el('b', 'Einsatz 2: '), goodRide() ? 'Tipp – laufen lassen.' : 'Tipp – zurücknehmen.']);
      paint();
      return;
    }
    const n = round.riding.filter(Boolean).length;
    const s = L.settle(round.cards, round.unit, n);
    name.textContent = s.cat ? L.PAYS.find((p) => p.cat === s.cat).name : s.name;
    if (s.cat) pays.querySelector(`[data-c="${s.cat}"]`).classList.add('is-on');
    const r = keep.end(s.payout, { lirFull: s.cat >= 6 ? 1 : 0 });
    ui.say(s.cat ? [el('b', `${L.PAYS.find((p) => p.cat === s.cat).name}! `), `${n} ${n === 1 ? 'Einsatz zahlt' : 'Einsätze zahlen'} – ${fmt(s.payout)} Chips.`] : 'Keine Gewinnhand.', s.payout > r.stake ? 'win' : s.payout ? '' : 'lose');
    busy = true;
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    round = { ...round, step: 3 };
    if (alive) paint();
  }

  bHand.replaceChildren(cardEl(null, { hidden: true }), cardEl(null, { hidden: true }));
  paint();
  ui.say('Setz deinen Einsatz (er wird dreimal gesetzt) und teil aus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
