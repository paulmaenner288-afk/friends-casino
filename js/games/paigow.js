// Pai Gow Poker: sieben Karten in eine 5er- und eine 2er-Hand teilen und beide gegen die Bank stellen.

import { el, fmt, sleep, calm } from '../util.js';
import { cardEl } from '../cards.js';
import * as L from './paigow-logic.js';
import { pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

const jokerEl = (c, opts) => {
  const n = cardEl(L.isJoker(c) ? { r: '★', s: '★', id: 'JOKER' } : c, opts);
  if (L.isJoker(c)) n.classList.add('card--joker');
  return n;
};

export function mount(root) {
  let busy = false;
  let alive = true;
  let round = null; // { player, dealer, bet, low: Set(index), done }
  const keep = keeper('paigow');
  const ui = shell(root, {
    key: 'paigow', title: 'Pai Gow Poker', sub: 'Sieben Karten · zwei Hände · ein Joker',
    rules: [
      '52 Karten + 1 Joker, jede Runde frisch gemischt. Du und die Bank bekommt je 7 Karten.',
      'Teile deine Karten in eine 5er-Hand (hoch) und eine 2er-Hand (niedrig). Die 5er-Hand muss stärker sein als die 2er-Hand. In der 2er-Hand zählen nur Paare und hohe Karten.',
      'Der Joker zählt als Ass oder vervollständigt eine Straße oder einen Flush.',
      'Gewinnen beide Hände: 1:1 abzüglich 5 % Kommission (abgerundet). Gewinnt eine: unentschieden. Gleich hohe Hände gewinnt die Bank.',
      `Die Bank teilt nach festem Hausweg. Quote mit dem Hausweg-Knopf: etwa ${pctText(L.RTP, 1)} (Simulation über 60.000 Hände). Verlässt du das Spiel, wird nach Hausweg geteilt.`,
    ],
  });
  const dHigh = el('div.hand.pg-hand');
  const dLow = el('div.hand.pg-hand.pg-hand--low');
  const pHigh = el('div.hand.pg-hand');
  const pLow = el('div.hand.pg-hand.pg-hand--low');
  const dName = el('small.pg-name');
  const pName = el('small.pg-name');
  ui.stage.append(el('div.pg-felt',
    el('div.pg-side', el('b', 'BANK'), el('div.pg-row', el('div.pg-col', el('small', '5er-Hand'), dHigh), el('div.pg-col', el('small', '2er-Hand'), dLow)), dName),
    el('div.pg-side.pg-side--me', el('b', 'DU · tippe 2 Karten für die 2er-Hand'), el('div.pg-row', el('div.pg-col', el('small', '5er-Hand'), pHigh), el('div.pg-col', el('small', '2er-Hand'), pLow)), pName)));
  const bet = betBox('paigow', { onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => deal() }, 'AUSTEILEN');
  const houseBtn = el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => houseSplit() }, 'HAUSWEG');
  const showBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => reveal() }, 'AUFDECKEN');
  const actions = el('div.gx__actions', goBtn);
  ui.bar.append(bet.el, actions);

  const splitting = () => round && !round.done;
  const current = () => {
    const low = [...round.low].map((i) => round.player[i]);
    const high = round.player.filter((_, i) => !round.low.has(i));
    return { high, low };
  };

  function renderPlayer() {
    const mk = (i) => {
      const n = jokerEl(round.player[i]);
      const b = el('button.pg-card', { type: 'button', 'aria-label': 'Karte wechseln', onclick: () => toggle(i) }, n);
      b.disabled = !splitting() || busy;
      return b;
    };
    pHigh.replaceChildren(...round.player.map((_, i) => i).filter((i) => !round.low.has(i)).map(mk));
    pLow.replaceChildren(...[...round.low].map(mk));
    if (round.low.size === 2) {
      const { high, low } = current();
      const ok = L.validSplit(high, low);
      pName.textContent = ok ? `${L.rate5(high).name} · ${L.rate2(low).name}` : '⚠ Die 5er-Hand muss stärker sein als die 2er-Hand.';
      pName.classList.toggle('is-bad', !ok);
    } else {
      pName.textContent = `Noch ${2 - round.low.size} Karte${round.low.size === 1 ? '' : 'n'} für die 2er-Hand wählen.`;
      pName.classList.remove('is-bad');
    }
  }

  function paint() {
    actions.replaceChildren(...(splitting() ? [houseBtn, showBtn] : [goBtn]));
    if (splitting()) {
      const { high, low } = current();
      showBtn.disabled = busy || round.low.size !== 2 || !L.validSplit(high, low);
      houseBtn.disabled = busy;
    }
    goBtn.disabled = busy;
    bet.lock(busy || splitting());
    affordHint(ui.hint, bet.value);
  }

  function fallbackFor() {
    return L.settle(L.houseWay(round.player), L.houseWay(round.dealer), round.bet).payout;
  }

  async function deal() {
    if (busy) return;
    const cards = L.deal();
    round = { ...cards, bet: bet.value, low: new Set(), done: false };
    if (!keep.begin(round.bet, fallbackFor())) { round = null; sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    busy = true;
    ui.offer.dismiss();
    dName.textContent = '';
    dHigh.replaceChildren(...Array.from({ length: 5 }, () => cardEl(null, { hidden: true })));
    dLow.replaceChildren(cardEl(null, { hidden: true }), cardEl(null, { hidden: true }));
    ui.stage.querySelectorAll('.pg-side').forEach((s) => s.classList.remove('is-win'));
    paint();
    renderPlayer();
    sfx.chips();
    await sleep(calm() ? 30 : 300);
    busy = false;
    renderPlayer();
    ui.say('Teile deine Karten – oder nimm den Hausweg.');
    paint();
  }

  function toggle(i) {
    if (!splitting() || busy) return;
    if (round.low.has(i)) round.low.delete(i);
    else if (round.low.size < 2) round.low.add(i);
    else { const first = [...round.low][0]; round.low.delete(first); round.low.add(i); }
    sfx.card();
    renderPlayer();
    paint();
  }

  function houseSplit() {
    if (!splitting() || busy) return;
    const s = L.houseWay(round.player);
    round.low = new Set(s.low.map((c) => round.player.indexOf(c)));
    sfx.chips();
    renderPlayer();
    paint();
  }

  async function reveal() {
    if (!splitting() || busy) return;
    const mine = current();
    if (round.low.size !== 2 || !L.validSplit(mine.high, mine.low)) { sfx.error(); return; }
    round.done = true;
    busy = true;
    renderPlayer();
    paint();
    const house = L.houseWay(round.dealer);
    dHigh.replaceChildren(...house.high.map((c) => jokerEl(c, { deal: !calm() })));
    dLow.replaceChildren(...house.low.map((c) => jokerEl(c, { deal: !calm() })));
    sfx.flip();
    dName.textContent = `${L.rate5(house.high).name} · ${L.rate2(house.low).name}`;
    await sleep(calm() ? 60 : 600);
    const s = L.settle(mine, house, round.bet);
    if (s.result === 'win') ui.stage.querySelector('.pg-side--me').classList.add('is-win');
    if (s.result === 'lose') ui.stage.querySelector('.pg-side').classList.add('is-win');
    const r = keep.end(s.payout, { pgWins: s.result === 'win' ? 1 : 0 });
    const t = { win: 'Beide Hände gewinnen!', push: 'Eine Hand gewinnt – unentschieden.', lose: 'Die Bank gewinnt beide Hände.' }[s.result];
    ui.say([el('b', `${t} `), s.result === 'win' ? `${fmt(s.payout)} Chips (nach 5 % Kommission).` : s.result === 'push' ? 'Einsatz zurück.' : ''], s.result === 'win' ? 'win' : s.result === 'push' ? '' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  dHigh.replaceChildren(...Array.from({ length: 5 }, () => cardEl(null, { hidden: true })));
  dLow.replaceChildren(cardEl(null, { hidden: true }), cardEl(null, { hidden: true }));
  pHigh.replaceChildren(...Array.from({ length: 5 }, () => cardEl(null, { hidden: true })));
  pLow.replaceChildren(cardEl(null, { hidden: true }), cardEl(null, { hidden: true }));
  paint();
  ui.say('Setz deinen Einsatz und teil aus!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
