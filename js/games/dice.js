// Dice: Unter oder über – Gewinnchance frei wählen, Faktor passt sich an.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import { diceCounts } from '../streaks-logic.js';
import * as L from './dice-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, historyStrip, choice, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.dicePrefs';
const num = (h) => (h / 100).toFixed(2).replace('.', ',');

export function mount(root) {
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch { return {}; } })();
  let mode = prefs.mode === 'over' ? 'over' : 'under';
  let pct = Math.max(L.MIN_CHANCE, Math.min(L.MAX_CHANCE, Number(prefs.pct) || 49.5));
  let alive = true;
  let busy = false;
  const keep = keeper('dice');
  const ui = shell(root, {
    key: 'dice', title: 'Dice', sub: 'Unter oder über deiner Grenze – Chance frei wählbar',
    rules: [
      'Es wird eine Zahl von 0,00 bis 99,99 gewürfelt, jede gleich wahrscheinlich (10.000 Möglichkeiten).',
      '„Unter“: gewonnen, wenn die Zahl kleiner als deine Grenze ist. „Über“: wenn sie größer ist.',
      'Faktor = 99 % ÷ Gewinnchance (auf 4 Stellen abgerundet). Auszahlungsquote: 99 % bei jeder Chance.',
      'Gewinne werden auf ganze Chips abgerundet.',
      'Für deine 🔥-Serie zählen nur Würfe mit höchstens 50 % Chance. Leichtere Würfe verändern sie nicht.',
    ],
  });
  const save = () => localStorage.setItem(PREF, JSON.stringify({ mode, pct }));

  const resultEl = el('div.dice-result', '50,00');
  const fill = el('div.dice-track__win');
  const marker = el('div.dice-track__marker', el('span', '–'));
  const track = el('div.dice-track', fill, el('div.dice-track__ticks', [0, 25, 50, 75, 100].map((n) => el('span', String(n)))), marker);
  const infoMult = el('b');
  const infoChance = el('b');
  const infoTarget = el('b');
  const infoWin = el('b');
  const slider = el('input.slider.dice-slider', {
    type: 'range', min: L.MIN_CHANCE, max: L.MAX_CHANCE, step: 0.5, value: pct, 'aria-label': 'Gewinnchance in Prozent',
    oninput: (e) => { pct = Number(e.target.value); save(); paint(); },
  });
  const hist = historyStrip('Letzte Würfe');
  ui.stage.append(
    el('div.dice-box', resultEl, track,
      el('div.dice-info',
        el('div', el('small', 'Grenze'), infoTarget),
        el('div', el('small', 'Chance'), infoChance),
        el('div', el('small', 'Faktor'), infoMult),
        el('div', el('small', 'Gewinn'), infoWin)),
      el('label.dice-slider-wrap', el('span', 'Gewinnchance'), slider)),
    hist.el);

  const bet = betBox('dice', { onChange: () => paint() });
  const modeSel = choice({ under: '▼ Unter', over: '▲ Über' }, mode, (m) => { mode = m; save(); paint(); }, 'Richtung');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'WÜRFELN');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 250 }), onStop: () => paint() });
  ui.bar.append(bet.el, modeSel, el('div.gx__actions', goBtn, auto.el));

  const target = () => L.targetFor(mode, pct);

  function paint() {
    const t = target();
    const m = L.multiplier(mode, t);
    infoTarget.textContent = `${mode === 'under' ? '<' : '>'} ${num(t)}`;
    infoChance.textContent = `${String(L.chance(mode, t).toFixed(2)).replace('.', ',')} %`;
    infoMult.textContent = multText(m, 4);
    infoWin.textContent = fmt(pay(bet.value, m));
    const p = t / 100;
    fill.style.left = mode === 'under' ? '0%' : `${p}%`;
    fill.style.width = mode === 'under' ? `${p}%` : `${100 - p}%`;
    goBtn.disabled = busy || auto.running;
    auto.disable(busy);
    bet.lock(busy || auto.running);
    modeSel.lock(busy || auto.running);
    slider.disabled = busy || auto.running;
    ui.streak.note(diceCounts(L.chance(mode, t)) ? null : 'Zählt nur bis 50 % Chance');
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive) return null;
    const b = bet.value;
    const t = target();
    const m = L.multiplier(mode, t);
    const r = L.roll();
    const win = L.wins(mode, t, r);
    const payout = win ? pay(b, m) : 0;
    if (!keep.begin(b, payout)) {
      sfx.error();
      toast(auto.running ? 'Auto-Spiel gestoppt: zu wenig Chips.' : 'Nicht genug Chips.', 'warn');
      return null;
    }
    const step = diceCounts(L.chance(mode, t)) ? st.streakStep('dice', win ? 1 : -1) : null;
    busy = true;
    ui.offer.dismiss();
    paint();
    sfx.whoosh();
    const fast = auto.running || calm();
    resultEl.className = 'dice-result is-rolling';
    const t0 = performance.now();
    while (performance.now() - t0 < (fast ? 200 : 650)) {
      resultEl.textContent = num(Math.floor(Math.random() * 10000));
      await sleep(40);
    }
    resultEl.textContent = num(r);
    resultEl.className = `dice-result ${win ? 'is-win' : 'is-lose'}`;
    marker.style.left = `${r / 100}%`;
    marker.firstChild.textContent = num(r);
    marker.classList.toggle('is-win', win);
    marker.classList.add('is-on');
    hist.add(num(r), win ? 'is-win' : 'is-lose');
    ui.streak.show(step);
    const res = keep.end(payout, { diceLong: win && L.chance(mode, t) <= 5 ? 1 : 0 });
    ui.say(win ? [el('b', 'Treffer! '), `+${fmt(payout)} Chips (${multText(m, 2)})`] : `${num(r)} – daneben.`, win ? 'win' : 'lose');
    await present(res, { offer: ui.offer, auto, say: ui.say, quiet: fast && !win });
    busy = false;
    if (alive) paint();
    return win ? m : 0;
  }

  paint();
  ui.say('Wähle Richtung und Chance – dann würfeln!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); ui.streak.destroy(); };
}
