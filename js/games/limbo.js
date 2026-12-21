// Limbo: Ziel-Multiplikator wählen – liegt das Ergebnis darüber, zahlt dein Ziel.

import { el, fmt, sleep, calm } from '../util.js';
import * as L from './limbo-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, historyStrip, askNumber, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.limboTarget';
const PRESETS = [1.5, 2, 3, 5, 10, 100];

export function mount(root) {
  let target = Math.max(L.MIN_TARGET, Math.min(L.MAX_TARGET, Number(localStorage.getItem(PREF)) || 2));
  let alive = true;
  let busy = false;
  const keep = keeper('limbo');
  const ui = shell(root, {
    key: 'limbo', title: 'Limbo', sub: 'Setz dein Ziel – fliegt die Rakete höher, gewinnst du',
    rules: [
      'Ein Zufalls-Multiplikator wird gezogen: Ergebnis = 0,99 ÷ (1 − Zufallszahl), auf 2 Stellen abgerundet, mindestens 1,00×.',
      'Ist das Ergebnis mindestens so hoch wie dein Ziel, bekommst du Einsatz × Ziel.',
      'Die Chance für Ziel Z ist genau 99 % ÷ Z – die Auszahlungsquote beträgt also 99 % für jedes Ziel.',
      'Ziel zwischen 1,01× und 1.000.000×.',
    ],
  });
  const big = el('div.limbo-big', '1,00×');
  const rocket = el('div.limbo-rocket', '🚀');
  const targetLine = el('div.limbo-target');
  const hist = historyStrip('Letzte Ergebnisse');
  ui.stage.append(el('div.limbo-sky', el('div.limbo-stars'), rocket, big, targetLine), hist.el);

  const bet = betBox('limbo', { onChange: () => paint() });
  const tBtn = el('button.btn.btn--ghost.limbo-tbtn', {
    type: 'button',
    onclick: async () => {
      const v = await askNumber({ title: 'Ziel-Multiplikator', value: target, min: L.MIN_TARGET, max: L.MAX_TARGET, hint: 'Zum Beispiel 2,5 oder 1000.' });
      if (v) setTarget(v);
    },
  });
  const presets = el('div.bet-select.limbo-presets', PRESETS.map((p) => el('button.bet-select__btn', { type: 'button', onclick: () => { sfx.click(); setTarget(p); } }, `${String(p).replace('.', ',')}×`)));
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'START');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 300 }), onStop: () => paint() });
  ui.bar.append(bet.el, el('div.control-group', el('span.control-label', 'Ziel'), el('div.limbo-tsel', tBtn, presets)), el('div.gx__actions', goBtn, auto.el));

  function setTarget(v) {
    target = Math.max(L.MIN_TARGET, Math.min(L.MAX_TARGET, Math.round(v * 100) / 100));
    localStorage.setItem(PREF, target);
    paint();
  }

  function paint() {
    tBtn.replaceChildren(el('b', multText(target)), el('small', `Chance ${String((L.winChance(target) * 100).toFixed(target > 99 ? 4 : 2)).replace('.', ',')} % · Gewinn ${fmt(pay(bet.value, target))}`));
    targetLine.textContent = `Ziel ${multText(target)}`;
    goBtn.disabled = busy || auto.running;
    tBtn.disabled = busy || auto.running;
    presets.querySelectorAll('button').forEach((b) => { b.disabled = busy || auto.running; });
    auto.disable(busy);
    bet.lock(busy || auto.running);
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive) return null;
    const b = bet.value;
    const T = target;
    const res = L.result();
    const win = res >= T;
    const payout = win ? pay(b, T) : 0;
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    paint();
    big.className = 'limbo-big is-flying';
    rocket.className = 'limbo-rocket is-flying';
    sfx.spinStart();
    const ms = auto.running || calm() ? 250 : 900;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        const v = 1 + (res - 1) * (1 - Math.pow(1 - k, 3));
        big.textContent = multText(Math.floor(v * 100) / 100);
        if (k < 1 && alive) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    big.textContent = multText(res);
    big.className = `limbo-big ${win ? 'is-win' : 'is-lose'}`;
    rocket.className = `limbo-rocket ${win ? 'is-win' : 'is-lose'}`;
    hist.add(multText(res), win ? 'is-win' : 'is-lose');
    const r = keep.end(payout, { limboHigh: win && T >= 100 ? 1 : 0 });
    ui.say(win ? [el('b', `${multText(res)}! `), `Du gewinnst ${fmt(payout)} Chips.`] : `${multText(res)} – unter deinem Ziel.`, win ? 'win' : 'lose');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: auto.running && !win });
    await sleep(auto.running ? 100 : 0);
    busy = false;
    if (alive) paint();
    return win ? T : 0;
  }

  paint();
  ui.say('Wähle dein Ziel und starte!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
