// Tägliches Glücksrad (500–5.000 Chips) und Rettungs-Chips für Pleitegeier.

import { el, fmt, sleep, calm } from './util.js';
import { randInt } from './rng.js';
import * as st from './state.js';
import { sfx } from './audio.js';
import { modal, chipAmount } from './ui.js';
import { coinRain, confetti, countUp } from './fx.js';

/** Felder des Glücksrads – jedes Feld ist gleich wahrscheinlich. */
export const WHEEL_VALUES = [500, 1000, 750, 1500, 500, 2500, 750, 1000, 5000, 500, 2000, 1000];
const SEG_COLORS = ['#ff2bd6', '#7b1fff', '#2de2e6', '#ff7a18', '#39ff88', '#00b3ff'];

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
const pt = (deg, r) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [150 + r * Math.cos(a), 150 + r * Math.sin(a)];
};

function buildWheel() {
  const root = svg('svg', { viewBox: '0 0 300 300', class: 'dwheel__svg', 'aria-hidden': 'true' });
  const rot = svg('g', { class: 'dwheel__rot' });
  const n = WHEEL_VALUES.length;
  const step = 360 / n;
  WHEEL_VALUES.forEach((v, i) => {
    const [x0, y0] = pt(i * step, 138);
    const [x1, y1] = pt((i + 1) * step, 138);
    const jackpot = v === 5000;
    rot.append(svg('path', {
      d: `M150,150 L${x0},${y0} A138,138 0 0 1 ${x1},${y1} Z`,
      fill: jackpot ? 'url(#g-gold)' : SEG_COLORS[i % SEG_COLORS.length],
      stroke: '#1a0533', 'stroke-width': 2, class: 'dwheel__seg', 'data-i': i,
    }));
    const t = svg('text', {
      x: 150, y: 48, 'text-anchor': 'middle', transform: `rotate(${i * step + step / 2} 150 150)`,
      class: `dwheel__label${jackpot ? ' is-jackpot' : ''}`,
    });
    t.textContent = fmt(v);
    rot.append(t);
  });
  rot.append(svg('circle', { cx: 150, cy: 150, r: 32, fill: '#1a0533', stroke: 'url(#g-gold)', 'stroke-width': 6 }));
  const hub = svg('use', { href: '#chip', x: 124, y: 124, width: 52, height: 52 });
  rot.append(hub);
  root.append(svg('circle', { cx: 150, cy: 150, r: 146, fill: 'none', stroke: 'url(#g-gold)', 'stroke-width': 10 }));
  root.append(rot);
  for (let i = 0; i < 24; i++) {
    const [x, y] = pt(i * 15, 146);
    root.append(svg('circle', { cx: x, cy: y, r: 3.2, class: `bulb ${i % 2 ? 'bulb--b' : 'bulb--a'}` }));
  }
  return { root, rot };
}

export function openDailyWheel(onDone) {
  if (!st.dailyReady()) return;
  const { root, rot } = buildWheel();
  const pointer = el('div.dwheel__pointer');
  const result = el('div.dwheel__result', { 'aria-live': 'polite' }, 'Einmal am Tag gratis drehen!');
  const btn = el('button.btn.btn--gold.btn--xl', { type: 'button' }, 'DREHEN!');
  const body = el('div.dwheel', el('div.dwheel__stage', pointer, root), result, btn);
  let spinning = false;
  let done = false;
  const dlg = modal({ title: 'Tägliches Glücksrad', body, cls: 'modal--wheel', dismissable: true, onClose: () => onDone && onDone() });

  btn.addEventListener('click', async () => {
    if (spinning || done) return;
    spinning = true;
    btn.disabled = true;
    sfx.whoosh();
    const k = randInt(WHEEL_VALUES.length);
    const value = WHEEL_VALUES[k];
    // Gewinn sofort verbuchen (zurückgehalten bis zum Hochzählen) – so kann
    // niemand durch Schließen mitten im Drehen ein zweites Mal drehen.
    if (!st.claimDaily(value)) { result.textContent = 'Heute schon gedreht – bis morgen!'; return; }
    const step = 360 / WHEEL_VALUES.length;
    const jitter = (randInt(1000) / 1000 - 0.5) * step * 0.7;
    const final = 360 * 6 - (k * step + step / 2) + jitter;
    const ms = calm() ? 800 : 5200;
    const t0 = performance.now();
    let lastSeg = 0;
    await new Promise((resolve) => {
      const frame = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        const e = 1 - Math.pow(1 - p, 4);
        const angle = final * e;
        rot.setAttribute('transform', `rotate(${angle} 150 150)`);
        const seg = Math.floor((angle + step / 2) / step);
        if (seg !== lastSeg) {
          lastSeg = seg;
          sfx.tick();
          pointer.classList.remove('is-flap');
          void pointer.offsetWidth;
          pointer.classList.add('is-flap');
        }
        if (p < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    rot.querySelector(`[data-i="${k}"]`)?.classList.add('is-win');
    done = true;
    const num = el('b', '0');
    result.replaceChildren(el('span', 'Du gewinnst '), num, el('span', ' Chips!'));
    result.classList.add('is-win');
    sfx.bigWin();
    coinRain(value >= 2500 ? 120 : 70, 2000);
    confetti(value >= 2500 ? 200 : 120);
    await countUp(num, 0, value, 1400);
    st.release(value);
    btn.disabled = false;
    btn.textContent = 'Super!';
    btn.onclick = () => dlg.close();
    spinning = false;
  });
}

export async function claimRescueFlow(onDone) {
  if (!st.claimRescue()) return;
  const num = el('b', '0');
  const dlg = modal({
    title: 'Rettungs-Chips!',
    cls: 'modal--rescue',
    body: el('div.rescue',
      el('div.rescue__icon', '🛟'),
      el('p', 'Das Casino hilft dir wieder auf die Beine:'),
      el('div.rescue__amount', '+', num),
      el('p.muted', 'Nächste Rettung frühestens in 30 Minuten.')),
    actions: [{ label: 'Weiterspielen', cls: 'btn--gold' }],
    onClose: () => onDone && onDone(),
  });
  sfx.win();
  coinRain(50, 1500);
  await sleep(200);
  await countUp(num, 0, st.RESCUE_CHIPS, 1000);
  st.release(st.RESCUE_CHIPS);
  return dlg;
}

/** Geschenk vom Casino: Dialog mit Nachricht, Chips zählen hoch. → Promise, erfüllt beim Schließen */
export async function giftFlow(g, chips) {
  const num = el('b', '0');
  let done;
  const closed = new Promise((r) => { done = r; });
  let counted = false;
  modal({
    title: 'Ein Geschenk für dich!',
    cls: 'modal--gift',
    body: el('div.gift',
      el('div.gift__box', { 'aria-hidden': 'true' }, '🎁'),
      el('p.gift__from', st.giftFrom(g)),
      el('div.gift__amount', '+', num, el('small', ' Chips')),
      g.message ? el('blockquote.gift__msg', g.message) : null),
    actions: [{ label: 'Danke! 💛', cls: 'btn--gold' }],
    onClose: () => { if (!counted) { counted = true; st.release(chips); } done(); },
  });
  sfx.win();
  confetti(chips >= 10000 ? 220 : 120);
  coinRain(chips >= 10000 ? 120 : 60, 2200);
  await sleep(300);
  await countUp(num, 0, chips, 1800);
  if (!counted) { counted = true; st.release(chips); }
  return closed;
}

/** Hinweis in einem Spiel, wenn der Einsatz nicht mehr reicht. */
export function brokeHint() {
  const till = st.tillChips();
  if (till >= 100) return el('div.broke-hint', el('span', `In der Kasse deines Casinos liegen ${fmt(till)} Chips. `), el('a', { href: '#/meincasino' }, 'Kasse leeren'));
  return el('div.broke-hint',
    el('span', 'Keine Chips mehr? '),
    el('a', { href: '#/' }, st.rescueReady() ? 'Hol dir Rettungs-Chips in der Lobby!' : 'In der Lobby gibt es Nachschub.'));
}

export { chipAmount };
