// Mines: Felder aufdecken, Minen meiden, jederzeit auszahlen lassen.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import { randInt } from '../rng.js';
import * as L from './mines-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { confetti } from '../fx.js';

const COUNTS = { 1: '1', 3: '3', 5: '5', 10: '10', 24: '24' };

export function mount(root) {
  let mines = Number(localStorage.getItem('friendsCasino.mines')) || 3;
  if (!COUNTS[mines]) mines = 3;
  let alive = true;
  let game = null; // { set, open: Set, bet, over }
  const keep = keeper('mines');
  const ui = shell(root, {
    key: 'mines', title: 'Mines', sub: 'Diamanten finden, Minen meiden – jederzeit auszahlen',
    rules: [
      '25 Felder, darunter so viele Minen, wie du wählst (zufällig verteilt, bevor du klickst).',
      'Jedes sichere Feld erhöht den Faktor. Faktor nach k sicheren Feldern = 0,97 ÷ Wahrscheinlichkeit, k sichere Felder zu treffen (auf 2 Stellen abgerundet).',
      'Damit ist die Auszahlungsquote 97 %, egal wann du aussteigst. Triffst du eine Mine, ist der Einsatz weg.',
      'Verlässt du die Seite mitten im Spiel, wird automatisch ausgezahlt (ohne aufgedecktes Feld: Einsatz zurück).',
    ],
  });
  const grid = el('div.mines-grid', Array.from({ length: L.TILES }, (_, i) => el('button.mtile', { type: 'button', 'data-i': i, 'aria-label': `Feld ${i + 1}`, onclick: () => reveal(i) }, el('span.mtile__in'))));
  const tiles = [...grid.children];
  const multEl = el('b', '1,00×');
  const nextEl = el('b', '–');
  const winEl = el('b', '0');
  ui.stage.append(el('div.mines-wrap', grid, el('div.mines-side',
    el('div.mstat', el('small', 'Faktor'), multEl),
    el('div.mstat', el('small', 'Nächstes Feld'), nextEl),
    el('div.mstat', el('small', 'Auszahlung'), winEl))));

  const bet = betBox('mines', { onChange: () => paint() });
  const countSel = choice(COUNTS, mines, (v) => { mines = Number(v); localStorage.setItem('friendsCasino.mines', v); paint(); }, 'Minen');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'START');
  const rndBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (!game || game.over) return; const free = tiles.map((_, i) => i).filter((i) => !game.open.has(i)); reveal(free[randInt(free.length)]); } }, '🎲 Zufall');
  ui.bar.append(bet.el, countSel, el('div.gx__actions', goBtn, rndBtn));

  const k = () => (game ? game.open.size : 0);
  function paint() {
    const live = game && !game.over;
    const m = L.multiplier(mines, k());
    multEl.textContent = multText(live || (game && game.won) ? L.multiplier(game.mines, k()) : 1);
    const nm = game ? game.mines : mines;
    nextEl.textContent = k() < L.maxSafe(nm) ? multText(L.multiplier(nm, k() + 1)) : '–';
    winEl.textContent = live ? fmt(k() ? pay(game.bet, L.multiplier(game.mines, k())) : 0) : game && game.won ? fmt(game.won) : '0';
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'START', live && k() ? el('small', fmt(pay(game.bet, m))) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && k() === 0;
    rndBtn.disabled = !live;
    bet.lock(!!live);
    countSel.lock(!!live);
    tiles.forEach((t) => { t.disabled = !live || game.open.has(Number(t.dataset.i)); });
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { set: L.placeMines(mines), open: new Set(), bet: b, mines, over: false };
    tiles.forEach((t) => { t.className = 'mtile'; t.querySelector('.mtile__in').textContent = ''; });
    sfx.chips();
    ui.say(`${mines} ${mines === 1 ? 'Mine' : 'Minen'} versteckt – deck ein Feld auf!`);
    paint();
  }

  async function reveal(i) {
    if (!game || game.over || game.open.has(i)) return;
    const t = tiles[i];
    if (game.set.has(i)) {
      game.over = true;
      t.className = 'mtile is-bomb is-hit';
      t.querySelector('.mtile__in').textContent = '💣';
      sfx.lose();
      showAll();
      keep.end(0, {});
      ui.say('💥 Mine! Der Einsatz ist weg.', 'lose');
      paint();
      return;
    }
    game.open.add(i);
    st.note('mines', 'gem');
    t.className = 'mtile is-gem';
    t.querySelector('.mtile__in').textContent = '💎';
    sfx.chip();
    const m = L.multiplier(game.mines, k());
    keep.fallback(pay(game.bet, m));
    ui.say([el('b', multText(m)), ` · ${k()} ${k() === 1 ? 'Diamant' : 'Diamanten'} gefunden`], 'win');
    if (k() >= L.maxSafe(game.mines)) { await sleep(300); cashOut(); return; }
    paint();
  }

  function showAll() {
    tiles.forEach((t, i) => {
      if (game.open.has(i) || t.classList.contains('is-hit')) return;
      t.className = `mtile is-shown ${game.set.has(i) ? 'is-bomb' : 'is-gem'}`;
      t.querySelector('.mtile__in').textContent = game.set.has(i) ? '💣' : '💎';
    });
  }

  async function cashOut() {
    if (!game || game.over || !k()) return;
    const m = L.multiplier(game.mines, k());
    const payout = pay(game.bet, m);
    game.over = true;
    game.won = payout;
    if (k() >= 2) st.note('mines', 'cash');
    showAll();
    const r = keep.end(payout, { minesDeep: k() >= 10 ? 1 : 0 });
    ui.say([el('b', `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    paint();
    if (m >= 5) confetti(90);
    await present(r, { offer: ui.offer, say: ui.say });
  }

  paint();
  ui.say('Wähle die Anzahl der Minen und starte!');
  return {
    guard: () => null,
    unmount: () => {
      alive = false;
      const r = keep.flush();
      if (r && r.payout) toast(`Mines: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
      ui.offer.dismiss();
    },
  };
}
