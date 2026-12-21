// Red Dog: Liegt die dritte Karte zwischen den ersten beiden? Je enger, desto mehr.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl, newDeck } from '../cards.js';
import * as L from './reddog-logic.js';
import { pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { o, third, bet, done }
  const keep = keeper('reddog');
  const ui = shell(root, {
    key: 'reddog', title: 'Red Dog', sub: 'Dazwischen oder nicht? Je enger die Lücke, desto mehr',
    rules: [
      'Zwei Karten werden aufgedeckt (1 Deck, jede Runde frisch, Ass hoch). Die Lücke ist die Anzahl der Werte dazwischen.',
      'Benachbarte Werte (z. B. 7 und 8): unentschieden, du bekommst den Einsatz zurück.',
      'Gleiche Werte: Eine dritte Karte wird gezogen. Ist es ein Drilling, zahlt das 11:1, sonst unentschieden.',
      `Sonst darfst du deinen Einsatz verdoppeln. Liegt die dritte Karte dazwischen, zahlt das: Lücke 1 → 5:1, Lücke 2 → 4:1, Lücke 3 → 2:1, ab 4 → 1:1.`,
      `Quote mit der Empfehlung (verdoppeln ab Lücke ${L.RAISE_FROM}): ${pctText(L.exactRtp())}. Verlässt du das Spiel vor der Entscheidung, wird ohne Erhöhung weitergespielt.`,
    ],
  });
  const a = el('div.rd-spot');
  const t = el('div.rd-spot.rd-spot--third');
  const b = el('div.rd-spot');
  const gap = el('div.rd-gap');
  const scale = el('div.rd-scale', [1, 2, 3, 4].map((s) => el('span', { 'data-s': s }, el('b', s === 4 ? '4+' : String(s)), `${L.spreadPays(s)}:1`)), el('span', { 'data-s': 'trips' }, el('b', 'Drilling'), `${L.TRIPS_PAYS}:1`));
  ui.stage.append(el('div.rd-felt', el('div.rd-cards', a, t, b), gap, scale));
  const bet = betBox('reddog', { onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const raiseBtn = el('button.btn.btn--red.btn--lg', { type: 'button', onclick: () => third(true) }, 'VERDOPPELN');
  const callBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => third(false) }, 'KARTE');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(bet.el, actions);

  function paint() {
    const deciding = round && !round.done && round.o.kind === 'spread';
    actions.replaceChildren(...(deciding ? [raiseBtn, callBtn] : [goBtn]));
    if (deciding) {
      raiseBtn.replaceChildren('VERDOPPELN', el('small', `+${fmt(round.bet)}`));
      raiseBtn.classList.toggle('is-tip', round.o.spread >= L.RAISE_FROM);
      callBtn.classList.toggle('is-tip', round.o.spread < L.RAISE_FROM);
      raiseBtn.disabled = busy;
      callBtn.disabled = busy;
    }
    goBtn.disabled = busy;
    bet.lock(busy || deciding);
    affordHint(ui.hint, bet.value);
  }

  async function deal() {
    if (busy) return;
    const deck = newDeck(1);
    const o = L.open(deck);
    const third0 = deck.pop();
    round = { o, third: third0, bet: bet.value, done: false };
    if (!keep.begin(round.bet, L.payout(o, third0, round.bet))) { round = null; sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    busy = true;
    ui.offer.dismiss();
    t.replaceChildren(cardEl(null, { hidden: true }));
    scale.querySelectorAll('span').forEach((s) => s.classList.remove('is-on'));
    paint();
    a.replaceChildren(cardEl(o.a, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 420);
    b.replaceChildren(cardEl(o.b, { deal: !calm() }));
    sfx.card();
    await sleep(calm() ? 60 : 420);
    busy = false;
    if (o.kind === 'consecutive') { gap.textContent = 'Benachbart'; return finish(round.bet, 'Benachbarte Karten – Einsatz zurück.'); }
    if (o.kind === 'pair') { gap.textContent = 'Paar'; scale.querySelector('[data-s="trips"]').classList.add('is-on'); return third(false); }
    gap.textContent = `Lücke ${o.spread}`;
    scale.querySelector(`[data-s="${Math.min(4, o.spread)}"]`).classList.add('is-on');
    ui.say([el('b', `Lücke ${o.spread} · zahlt ${L.spreadPays(o.spread)}:1. `), o.spread >= L.RAISE_FROM ? 'Tipp: verdoppeln!' : 'Tipp: nicht verdoppeln.']);
    paint();
  }

  async function third(raise) {
    if (busy || !round || round.done) return;
    const stake = raise ? round.bet * 2 : round.bet;
    const pay = L.payout(round.o, round.third, stake);
    if (raise && !keep.add(round.bet, pay)) { sfx.error(); toast('Nicht genug Chips zum Verdoppeln.', 'warn'); return; }
    if (raise) sfx.chips();
    busy = true;
    paint();
    await sleep(calm() ? 30 : 250);
    t.replaceChildren(cardEl(round.third, { deal: !calm() }));
    sfx.flip();
    await sleep(calm() ? 60 : 500);
    busy = false;
    const trips = round.o.kind === 'pair' && L.rank(round.third) === L.rank(round.o.a);
    const text = round.o.kind === 'pair' ? (trips ? 'Drilling! 11:1' : 'Kein Drilling – Einsatz zurück.') : pay ? 'Dazwischen!' : 'Nicht dazwischen.';
    finish(pay, text, trips);
  }

  async function finish(payout, text, trips = false) {
    round.done = true;
    const r = keep.end(payout, { rdTrips: trips ? 1 : 0 });
    ui.say([el('b', `${text} `), payout > r.stake ? `${fmt(payout)} Chips.` : ''], payout > r.stake ? 'win' : payout ? '' : 'lose');
    busy = true;
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  a.replaceChildren(cardEl(null, { hidden: true }));
  t.replaceChildren(cardEl(null, { hidden: true }));
  b.replaceChildren(cardEl(null, { hidden: true }));
  paint();
  ui.say('Setz deinen Einsatz und teil aus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
