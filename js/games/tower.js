// Tower: Stockwerk für Stockwerk nach oben – hinter manchen Türen lauert eine Falle.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import * as L from './tower-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { confetti } from '../fx.js';

export function mount(root) {
  let level = localStorage.getItem('friendsCasino.towerLevel') || 'medium';
  if (!L.LEVELS[level]) level = 'medium';
  let game = null; // { traps, floor, bet, level, over, picks: [] }
  const keep = keeper('tower');
  const ui = shell(root, {
    key: 'tower', title: 'Tower', sub: `${L.FLOORS} Etagen – wähle die richtige Tür`,
    rules: [
      `Der Turm hat ${L.FLOORS} Etagen. Auf jeder Etage sind hinter einigen Türen Fallen – verteilt, bevor du startest.`,
      ...Object.values(L.LEVELS).map((v) => `${v.name}: ${v.doors} Türen, davon ${v.traps} ${v.traps === 1 ? 'Falle' : 'Fallen'}.`),
      'Faktor nach k Etagen = 0,97 ÷ Überlebenschance (auf 2 Stellen abgerundet) → Auszahlungsquote 97 % bei jedem Ausstieg.',
      'Verlässt du den Turm mitten im Spiel, wird automatisch ausgezahlt.',
    ],
  });
  const tower = el('div.tower');
  ui.stage.append(el('div.tower-wrap', el('div.tower-top', '🏆'), tower));

  const bet = betBox('tower', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem('friendsCasino.towerLevel', v); build(); paint(); }, 'Schwierigkeit');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'START');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn));

  function build() {
    const lv = game ? game.level : level;
    const { doors } = L.LEVELS[lv];
    tower.replaceChildren(...Array.from({ length: L.FLOORS }, (_, f) => {
      const floor = L.FLOORS - 1 - f;
      return el('div.tfloor', { 'data-f': floor },
        el('span.tfloor__mult', multText(L.multiplier(lv, floor + 1))),
        el('div.tfloor__doors', { style: { '--doors': doors } }, Array.from({ length: doors }, (_, d) => el('button.tdoor', {
          type: 'button', 'aria-label': `Etage ${floor + 1}, Tür ${d + 1}`, onclick: () => pick(floor, d),
        }, el('span', '🚪')))));
    }));
  }

  function floorEl(f) { return tower.querySelector(`.tfloor[data-f="${f}"]`); }

  function paint() {
    const live = game && !game.over;
    tower.querySelectorAll('.tfloor').forEach((n) => {
      const f = Number(n.dataset.f);
      n.classList.toggle('is-current', !!live && f === game.floor);
      n.classList.toggle('is-done', !!game && f < game.floor);
      n.querySelectorAll('.tdoor').forEach((b) => { b.disabled = !live || f !== game.floor; });
    });
    const m = game ? L.multiplier(game.level, game.floor) : 1;
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'START', live && game.floor ? el('small', `${fmt(pay(game.bet, m))} · ${multText(m)}`) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && game.floor === 0;
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { traps: L.build(level), floor: 0, bet: b, level, over: false };
    build();
    sfx.chips();
    ui.say('Wähle auf der untersten Etage eine Tür!');
    paint();
  }

  function reveal(f, chosen) {
    const n = floorEl(f);
    n.querySelectorAll('.tdoor').forEach((b, d) => {
      const trap = game.traps[f].has(d);
      b.classList.add(trap ? 'is-trap' : 'is-safe');
      if (d === chosen) b.classList.add('is-picked');
      b.firstChild.textContent = trap ? '💀' : '⭐';
    });
  }

  async function pick(f, d) {
    if (!game || game.over || f !== game.floor) return;
    reveal(f, d);
    if (game.traps[f].has(d)) {
      game.over = true;
      sfx.lose();
      for (let x = f + 1; x < L.FLOORS; x++) reveal(x, -1);
      keep.end(0, {});
      ui.say('💀 Falle! Der Einsatz ist weg.', 'lose');
      paint();
      return;
    }
    sfx.chip();
    game.floor++;
    st.note('tower', 'floor');
    const m = L.multiplier(game.level, game.floor);
    keep.fallback(pay(game.bet, m));
    ui.say([el('b', `Etage ${game.floor} geschafft! `), multText(m)], 'win');
    if (game.floor >= L.FLOORS) { await sleep(300); cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.floor) return;
    const m = L.multiplier(game.level, game.floor);
    const payout = pay(game.bet, m);
    const top = game.floor >= L.FLOORS;
    game.over = true;
    for (let x = game.floor; x < L.FLOORS; x++) reveal(x, -1);
    const r = keep.end(payout, { towerTop: top ? 1 : 0 });
    ui.say([el('b', top ? '🏆 Turmspitze! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (top) confetti(160);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Wähle die Schwierigkeit und starte!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Tower: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
