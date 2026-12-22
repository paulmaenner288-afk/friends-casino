// Lotto 6 aus 49: Tippschein ausfüllen, Ziehung ansehen.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './lotto-logic.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.lottoTip';

export function mount(root) {
  let tip = (() => { try { const t = JSON.parse(localStorage.getItem(PREF) || '[]'); return Array.isArray(t) ? t.filter((n) => n >= 1 && n <= 49).slice(0, 6) : []; } catch { return []; } })();
  let alive = true;
  let busy = false;
  const keep = keeper('lotto');
  const ui = shell(root, {
    key: 'lotto', title: 'Lotto 6 aus 49', sub: '6 Zahlen tippen – 6 Kugeln rollen',
    rules: [
      'Kreuze 6 von 49 Zahlen an (oder nimm einen Quicktipp). Gezogen werden 6 Zahlen ohne Zurücklegen.',
      ...Object.entries(L.PAYS).map(([k, m]) => `${k} Richtige: ×${fmt(m)} (Chance 1 : ${fmt(Math.round(1 / L.chance(Number(k))))})`),
      `Auszahlungsquote: ${String((L.rtp() * 100).toFixed(2)).replace('.', ',')} %. Höchster Einsatz pro Tippschein: ${fmt(10000)} Chips.`,
    ],
  });
  const grid = el('div.lotto-grid', Array.from({ length: 49 }, (_, i) => el('button.lcell', { type: 'button', onclick: () => toggle(i + 1) }, String(i + 1))));
  const cells = [...grid.children];
  const balls = el('div.lotto-balls', Array.from({ length: 6 }, () => el('span.lball')));
  const pays = el('div.lotto-pays', Object.entries(L.PAYS).map(([k, m]) => el('span.lotto-pay', { 'data-k': k }, el('b', `${k} Richtige`), `×${fmt(m)}`)));
  ui.stage.append(el('div.lotto-wrap', el('div.lotto-ticket', el('div.lotto-ticket__head', 'LOTTO ', el('b', '6 aus 49')), grid), el('div.lotto-draw', el('div.lotto-drum', el('i'), el('i'), el('i'), el('i'), el('i')), balls, pays)));

  const bet = betBox('lotto', { values: [10, 50, 100, 500, 1000], label: 'Einsatz', onChange: () => paint() });
  const quickBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (busy) return; tip = L.quick(); save(); reset(); paint(); sfx.chips(); } }, '🎲 Quicktipp');
  const clearBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (busy) return; tip = []; save(); reset(); paint(); } }, '✕ Leeren');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'ZIEHUNG');
  const auto = autoButton({ label: 'AUTO', onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 900 }), onStop: () => paint() });
  ui.bar.append(bet.el, el('div.gx__tools', quickBtn, clearBtn), el('div.gx__actions', goBtn, auto.el));

  const save = () => localStorage.setItem(PREF, JSON.stringify(tip));
  function toggle(n) {
    if (busy || auto.running) return;
    reset();
    if (tip.includes(n)) tip = tip.filter((x) => x !== n);
    else if (tip.length < 6) tip.push(n);
    else { sfx.error(); toast('Genau 6 Zahlen – nimm erst eine weg.', 'warn'); return; }
    sfx.click();
    save();
    paint();
  }
  function reset() {
    cells.forEach((c) => c.classList.remove('is-drawn', 'is-hit'));
    [...balls.children].forEach((b) => { b.textContent = ''; b.className = 'lball'; });
    pays.querySelectorAll('.lotto-pay').forEach((p) => p.classList.remove('is-on'));
  }

  function paint() {
    cells.forEach((c, i) => c.classList.toggle('is-pick', tip.includes(i + 1)));
    goBtn.disabled = busy || auto.running || tip.length !== 6;
    goBtn.replaceChildren('ZIEHUNG', tip.length !== 6 ? el('small', `noch ${6 - tip.length} Zahl${6 - tip.length === 1 ? '' : 'en'}`) : '');
    quickBtn.disabled = busy || auto.running;
    clearBtn.disabled = busy || auto.running;
    auto.disable(busy || tip.length !== 6);
    bet.lock(busy || auto.running);
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive || tip.length !== 6) return null;
    const b = bet.value;
    const drawn = L.draw();
    const k = L.matches(tip, drawn);
    const m = L.PAYS[k] || 0;
    const payout = b * m;
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    reset();
    paint();
    const fast = auto.running || calm();
    ui.stage.querySelector('.lotto-drum').classList.add('is-spinning');
    const order = drawn;
    for (let i = 0; i < 6; i++) {
      await sleep(fast ? 120 : 550);
      const n = order[i];
      const ball = balls.children[i];
      ball.textContent = String(n);
      ball.className = `lball is-on${tip.includes(n) ? ' is-hit' : ''}`;
      cells[n - 1].classList.add('is-drawn');
      if (tip.includes(n)) { cells[n - 1].classList.add('is-hit'); sfx.chip(); } else sfx.ballDrop();
    }
    ui.stage.querySelector('.lotto-drum').classList.remove('is-spinning');
    const p = pays.querySelector(`.lotto-pay[data-k="${k}"]`);
    if (p) p.classList.add('is-on');
    st.note('lotto', 'hit', k);
    const r = keep.end(payout, { lottoFour: k >= 4 ? 1 : 0 });
    ui.say(m ? [el('b', `${k} Richtige! `), `${fmt(payout)} Chips`] : `${k} Richtige – leider kein Gewinn.`, m > 1 ? 'win' : m ? '' : 'lose');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: fast && m < 10 });
    busy = false;
    if (alive) paint();
    return m;
  }

  paint();
  ui.say(tip.length === 6 ? 'Dein Tipp steht – viel Glück!' : 'Kreuze 6 Zahlen an oder nimm einen Quicktipp.');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
