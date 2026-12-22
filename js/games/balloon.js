// Ballon: weiter aufpumpen oder auszahlen, bevor er platzt.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './balloon-logic.js';
import { pay, multText, pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';
import { ladder } from './mini-kit.js';
import { confetti } from '../fx.js';

const SKIN = ['#ff2bd6', '#2de2e6', '#ffd23f', '#39ff88', '#b46bff', '#ff7a18'];
const FACE = [
  '<circle cx="84" cy="98" r="6"/><circle cx="116" cy="98" r="6"/><path d="M82 116c10 12 26 12 36 0" fill="none" stroke-width="5"/>',
  '<circle cx="84" cy="98" r="7"/><circle cx="116" cy="98" r="7"/><path d="M86 120h28" fill="none" stroke-width="5"/>',
  '<circle cx="84" cy="98" r="9"/><circle cx="116" cy="98" r="9"/><ellipse cx="100" cy="122" rx="8" ry="6"/>',
  '<circle cx="84" cy="96" r="12" fill="#fff" stroke-width="3"/><circle cx="84" cy="96" r="4"/><circle cx="116" cy="96" r="12" fill="#fff" stroke-width="3"/><circle cx="116" cy="96" r="4"/><ellipse cx="100" cy="126" rx="11" ry="10"/>',
];
const PUMP = `<svg viewBox="0 0 120 130" aria-hidden="true"><g class="pump__rod"><rect x="56" y="16" width="8" height="58" fill="#cfd6f7"/><rect x="28" y="8" width="64" height="13" rx="6.5" fill="#ffd23f"/></g><rect x="42" y="52" width="36" height="60" rx="6" fill="#ff2bd6"/><rect x="47" y="58" width="8" height="48" rx="4" fill="rgba(255,255,255,.4)"/><rect x="26" y="110" width="68" height="12" rx="6" fill="#7b1fff"/><path d="M78 100c22 0 26-10 40-10" fill="none" stroke="#1b1030" stroke-width="8" stroke-linecap="round"/></svg>`;

export function mount(root) {
  let game = null; // { pop, k, bet, over, busy }
  let skin = 0;
  let alive = true;
  const keep = keeper('balloon');
  const ui = shell(root, {
    key: 'balloon', title: 'Ballon', sub: `Bis ${multText(L.STEPS[L.TOP - 1], 0)} – aber irgendwann macht es peng`,
    rules: [
      `Jeder Pumpstoß erhöht den Faktor: ${L.STEPS.slice(0, 6).map((m) => multText(m)).join(', ')} … bis ${multText(L.STEPS[L.TOP - 1], 0)} nach ${L.TOP} Pumpstößen.`,
      'Wann der Ballon platzt, ist ausgelost, bevor du das erste Mal pumpst. Wie schnell du pumpst, ist egal.',
      'Die Chance, einen Faktor zu erreichen, ist genau 96 % ÷ Faktor → Auszahlungsquote 96 % bei jedem Ausstieg. Das Risiko des nächsten Pumpstoßes steht immer dabei.',
      'Verlässt du das Spiel unterwegs, wird automatisch ausgezahlt.',
    ],
  });
  const steps = ladder('Faktor nach jedem Pumpstoß');
  const num = el('div.ball__num', '1,00×');
  const face = el('div.ball__face');
  const balloon = el('button.ball', { type: 'button', 'aria-label': 'Ballon aufpumpen', onclick: () => pump(1) }, face, num);
  const pumpEl = el('button.pump', { type: 'button', 'aria-label': 'Pumpen', html: PUMP, onclick: () => pump(1) });
  const riskEl = el('div.ball__risk');
  const sky = el('div.ball-sky', el('i.ball-cloud'), el('i.ball-cloud.ball-cloud--b'), balloon, pumpEl, riskEl);
  ui.stage.append(steps.el, sky);

  const bet = betBox('balloon', { onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? pump(1) : start()) }, 'AUFBLASEN');
  const triple = el('button.btn.btn--cyan.btn--lg', { type: 'button', onclick: () => pump(3) }, '3× PUMPEN');
  const outBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => cashOut() }, 'AUSZAHLEN');
  ui.bar.append(bet.el, el('div.gx__actions', goBtn, triple, outBtn));

  function drawBalloon() {
    const k = game ? game.k : 0;
    const mood = k < 8 ? 0 : k < 15 ? 1 : k < 23 ? 2 : 3;
    face.innerHTML = `<svg viewBox="0 0 200 250" aria-hidden="true"><path d="M100 214c-3 12 7 18 1 34" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="3"/><path d="M90 214h20l-6-12h-8z" fill="${SKIN[skin]}"/><path d="M100 8c50 0 84 38 84 88 0 56-46 110-84 110S16 152 16 96C16 46 50 8 100 8z" fill="${SKIN[skin]}"/><path d="M100 8c50 0 84 38 84 88 0 56-46 110-84 110 34-30 52-66 52-108 0-46-20-78-52-90z" fill="rgba(0,0,0,.16)"/><path d="M44 74c4-22 18-36 36-42" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" opacity=".75"/><g fill="#1b1030" stroke="#1b1030" stroke-linecap="round" stroke-width="0">${FACE[mood]}</g></svg>`;
    balloon.style.setProperty('--grow', (0.42 + 0.58 * Math.pow(k / L.TOP, 0.72)).toFixed(3));
    balloon.classList.toggle('is-nervous', !!game && !game.over && k >= 15);
    num.textContent = multText(L.multiplier(k));
  }

  function paint() {
    const live = game && !game.over;
    steps.set(L.STEPS.map((m) => multText(m, m >= 10 ? 0 : 2)), game ? game.k : 0, live);
    const m = game ? L.multiplier(game.k) : 1;
    goBtn.replaceChildren(live ? 'PUMPEN' : 'AUFBLASEN', live && game.k < L.TOP ? el('small', `→ ${multText(L.multiplier(game.k + 1))}`) : '');
    goBtn.disabled = !!(game && game.busy);
    triple.disabled = !live || game.busy;
    outBtn.disabled = !live || !game.k || game.busy;
    outBtn.replaceChildren('AUSZAHLEN', live && game.k ? el('small', fmt(pay(game.bet, m))) : '');
    balloon.disabled = pumpEl.disabled = !live || game.busy;
    riskEl.replaceChildren(live && game.k < L.TOP ? el('span', 'Platz-Risiko beim nächsten Pumpstoß: ', el('b', pctText(L.risk(game.k), 0))) : '');
    bet.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    skin = (skin + 1) % SKIN.length;
    game = { pop: L.popAt(), k: 0, bet: b, over: false, busy: false };
    sky.classList.remove('is-pop', 'is-away');
    drawBalloon();
    sfx.chips();
    ui.say('Tipp auf den Ballon oder die Pumpe!');
    paint();
  }

  /** n Pumpstöße hintereinander (hält an, wenn es knallt oder die Spitze erreicht ist). */
  async function pump(n) {
    if (!game || game.over || game.busy) return;
    const g = game;
    g.busy = true;
    const goal = Math.min(L.TOP, g.k + n);
    const bang = g.pop > 0 && g.pop <= goal;
    // Alle Pumpstöße dieses Tippens stehen schon fest, bevor sich etwas bewegt.
    keep.fallback(bang ? 0 : pay(g.bet, L.multiplier(goal)));
    paint();
    while (g.k < goal) {
      const next = g.k + 1;
      pumpEl.classList.remove('is-push');
      void pumpEl.offsetWidth;
      pumpEl.classList.add('is-push');
      sfx.pump(next);
      await sleep(calm() ? 30 : n > 1 ? 210 : 170);
      if (next === g.pop) {
        g.over = true;
        g.busy = false;
        num.textContent = 'PENG!';
        const bits = el('span.ball-bits', { 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) => el('i', { style: { '--a': `${i * 25.7}deg`, '--d': `${22 + (i % 4) * 7}cqh`, '--c': SKIN[i % 3 ? skin : (skin + i) % SKIN.length] } })));
        sky.append(bits);
        setTimeout(() => bits.remove(), 900);
        sky.classList.add('is-pop');
        sfx.pop();
        keep.end(0, {});
        ui.say([el('b', 'Peng! '), g.k ? `Bei ${multText(L.multiplier(next))} war Schluss, der Einsatz ist weg.` : 'Gleich beim ersten Pumpstoß – der Einsatz ist weg.'], 'lose');
        if (alive) paint();
        return;
      }
      g.k = next;
      st.note('balloon', 'pump');
      drawBalloon();
      if (n > 1) steps.set(L.STEPS.map((m) => multText(m, m >= 10 ? 0 : 2)), g.k, true);
    }
    g.busy = false;
    ui.say([el('b', multText(L.multiplier(g.k))), ` – weiter oder auszahlen?`], 'win');
    if (g.k >= L.TOP) { cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.k || game.busy) return;
    const m = L.multiplier(game.k);
    const payout = pay(game.bet, m);
    game.over = true;
    const r = keep.end(payout, { balloonBig: m >= 10 ? 1 : 0 });
    ui.say([el('b', game.k >= L.TOP ? '🎈 Riesenballon! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (game.k >= L.TOP) confetti(180);
    sky.classList.add('is-away');
    sfx.whoosh();
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  drawBalloon();
  paint();
  ui.say('Wie groß wird dein Ballon?');
  return () => {
    alive = false;
    const r = keep.flush();
    if (r && r.payout) toast(`Ballon: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
