// Hühnerstraße: Spur für Spur über die Straße – je weiter, desto höher der Faktor.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './chicken-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { confetti } from '../fx.js';

const CARS = ['🚗', '🚕', '🚙', '🚌', '🚚', '🏎️', '🚓'];

export function mount(root) {
  let level = localStorage.getItem('friendsCasino.chickenLevel') || 'easy';
  if (!L.LEVELS[level]) level = 'easy';
  let game = null; // { crash, lane, bet, level, over, busy }
  const keep = keeper('chicken');
  const ui = shell(root, {
    key: 'chicken', title: 'Hühnerstraße', sub: `${L.LANES} Spuren – wie weit traut sich dein Huhn?`,
    rules: [
      `Das Huhn überquert ${L.LANES} Spuren. Auf jeder Spur kann ein Auto kommen – festgelegt, bevor es losgeht.`,
      ...Object.values(L.LEVELS).map((v) => `${v.name}: Auto-Chance ${Math.round(v.hit * 100)} % pro Spur.`),
      'Faktor nach k Spuren = 0,97 ÷ Chance, k Spuren zu schaffen (auf 2 Stellen abgerundet) → Auszahlungsquote 97 % bei jedem Ausstieg.',
      'Verlässt du das Spiel unterwegs, wird automatisch ausgezahlt.',
    ],
  });
  const chicken = el('div.chick', '🐔');
  const road = el('div.road', { style: { '--lanes': L.LANES } });
  ui.stage.append(el('div.road-wrap', el('div.road-side.road-side--start', '🏠'), road, el('div.road-side.road-side--end', '🌽'), chicken));

  const bet = betBox('chicken', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem('friendsCasino.chickenLevel', v); build(); paint(); }, 'Schwierigkeit');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? step() : start()) }, 'LOS');
  const outBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => cashOut() }, 'AUSZAHLEN');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn, outBtn));

  function build() {
    const lv = game ? game.level : level;
    road.replaceChildren(...Array.from({ length: L.LANES }, (_, i) => el('div.lane', { 'data-l': i + 1 },
      el('span.lane__mult', multText(L.multiplier(lv, i + 1))),
      el('span.lane__car'),
      el('i.lane__mark'))));
    placeChicken(0);
  }
  function placeChicken(l) {
    chicken.style.setProperty('--pos', l);
  }

  function paint() {
    const live = game && !game.over;
    road.querySelectorAll('.lane').forEach((n) => {
      const l = Number(n.dataset.l);
      n.classList.toggle('is-done', !!game && l <= game.lane);
      n.classList.toggle('is-next', !!live && l === game.lane + 1);
    });
    const m = game ? L.multiplier(game.level, game.lane) : 1;
    goBtn.replaceChildren(live ? 'WEITER ▸' : 'LOS', live ? el('small', multText(L.multiplier(game.level, game.lane + 1))) : '');
    goBtn.disabled = !!(game && game.busy);
    outBtn.disabled = !live || !game.lane || game.busy;
    outBtn.replaceChildren('AUSZAHLEN', live && game.lane ? el('small', fmt(pay(game.bet, m))) : '');
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { crash: L.crashLane(level), lane: 0, bet: b, level, over: false, busy: false };
    build();
    chicken.className = 'chick';
    chicken.textContent = '🐔';
    sfx.chips();
    ui.say('Los geht’s – tipp auf „Weiter“ für die erste Spur.');
    step();
  }

  async function step() {
    if (!game || game.over || game.busy) return;
    game.busy = true;
    paint();
    const next = game.lane + 1;
    const m = L.multiplier(game.level, next);
    // Das Ergebnis steht schon vor dem Sprung fest: Wer während der Animation geht, bekommt genau das.
    keep.fallback(next === game.crash ? 0 : pay(game.bet, m));
    placeChicken(next);
    chicken.classList.add('is-hop');
    sfx.click();
    await sleep(calm() ? 50 : 320);
    chicken.classList.remove('is-hop');
    if (next === game.crash) {
      const car = road.querySelector(`.lane[data-l="${next}"] .lane__car`);
      car.textContent = CARS[next % CARS.length];
      car.classList.add('is-driving');
      await sleep(calm() ? 50 : 380);
      chicken.textContent = '🍗';
      chicken.classList.add('is-hit');
      game.over = true;
      game.busy = false;
      sfx.lose();
      keep.end(0, {});
      ui.say('🚗 Erwischt! Der Einsatz ist weg.', 'lose');
      paint();
      return;
    }
    game.lane = next;
    st.note('chicken', 'lane');
    game.busy = false;
    road.querySelector(`.lane[data-l="${next}"] .lane__mark`).textContent = '✔';
    sfx.chip();
    ui.say([el('b', `Spur ${game.lane} geschafft! `), multText(m)], 'win');
    if (game.lane >= L.LANES) { await sleep(250); cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.lane || game.busy) return;
    const m = L.multiplier(game.level, game.lane);
    const payout = pay(game.bet, m);
    const all = game.lane >= L.LANES;
    game.over = true;
    chicken.textContent = all ? '🐓' : '🐔';
    const r = keep.end(payout, { chickenAll: all ? 1 : 0 });
    ui.say([el('b', all ? '🌽 Geschafft! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (all) confetti(150);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Wähle die Schwierigkeit und schick das Huhn los!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Hühnerstraße: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
