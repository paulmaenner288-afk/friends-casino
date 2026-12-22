// Europäisches Roulette: animierter Kessel mit rollender Kugel und Wett-Tableau.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt } from '../rng.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { chipRack, chipToken, gameHeader } from '../ui.js';
import { countUp, bigWin, confetti, toast, floatText } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerSpot, gambleText } from '../gamble.js';
import { streakPanel } from '../streaks.js';
import { evenBet } from '../streaks-logic.js';
import { WHEEL, colorOf, settle, spinNumber, betLabel, payOf } from './roulette-logic.js';

const HIST_KEY = 'friendsCasino.rouletteHist';
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};
const STEP = 360 / 37;
const P = (deg, r) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};

function buildWheel() {
  const svg = S('svg', { viewBox: '0 0 400 400', class: 'rwheel', 'aria-hidden': 'true' });
  const defs = S('defs');
  defs.innerHTML = `
    <radialGradient id="rw-wood" cx=".5" cy=".5" r=".5"><stop offset=".82" stop-color="#5a2a0c"/><stop offset=".9" stop-color="#8b4a1c"/><stop offset="1" stop-color="#3a1806"/></radialGradient>
    <radialGradient id="rw-track" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#2b1440"/><stop offset="1" stop-color="#4a2a63"/></radialGradient>
    <radialGradient id="rw-cone" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#c9952b"/><stop offset="1" stop-color="#5e3d06"/></radialGradient>
    <radialGradient id="rw-ball" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#e6e6f0"/><stop offset="1" stop-color="#8d8da0"/></radialGradient>`;
  svg.append(defs);
  svg.append(S('circle', { cx: 200, cy: 200, r: 198, fill: 'url(#rw-wood)' }));
  svg.append(S('circle', { cx: 200, cy: 200, r: 186, fill: 'url(#rw-track)', stroke: '#ffd23f', 'stroke-width': 2 }));
  const rot = S('g', { class: 'rwheel__rot' });
  WHEEL.forEach((n, i) => {
    const a0 = (i - 0.5) * STEP;
    const a1 = (i + 0.5) * STEP;
    const [x0, y0] = P(a0, 168);
    const [x1, y1] = P(a1, 168);
    const [x2, y2] = P(a1, 122);
    const [x3, y3] = P(a0, 122);
    const c = colorOf(n);
    rot.append(S('path', {
      d: `M${x0},${y0} A168,168 0 0 1 ${x1},${y1} L${x2},${y2} A122,122 0 0 0 ${x3},${y3} Z`,
      fill: c === 'red' ? '#d7142f' : c === 'black' ? '#141420' : '#0f9d4a', stroke: '#ffd23f', 'stroke-width': 1.2,
      class: 'rwheel__pocket', 'data-n': n,
    }));
    const [tx, ty] = P(i * STEP, 153);
    const t = S('text', { x: tx, y: ty, transform: `rotate(${i * STEP} ${tx} ${ty})`, class: 'rwheel__num', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    t.textContent = n;
    rot.append(t);
  });
  rot.append(S('circle', { cx: 200, cy: 200, r: 122, fill: 'none', stroke: '#ffd23f', 'stroke-width': 2 }));
  rot.append(S('circle', { cx: 200, cy: 200, r: 112, fill: 'url(#rw-cone)' }));
  for (let k = 0; k < 8; k++) {
    const [x, y] = P(k * 45, 92);
    rot.append(S('circle', { cx: x, cy: y, r: 4, fill: '#fff6c2' }));
  }
  // Drehkreuz
  const cross = S('g', { class: 'rwheel__turret' });
  for (let k = 0; k < 4; k++) {
    const [x, y] = P(k * 90, 46);
    cross.append(S('line', { x1: 200, y1: 200, x2: x, y2: y, stroke: '#ffe9a8', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    cross.append(S('circle', { cx: x, cy: y, r: 7, fill: '#ffd23f', stroke: '#8a6100', 'stroke-width': 2 }));
  }
  cross.append(S('circle', { cx: 200, cy: 200, r: 16, fill: '#ffd23f', stroke: '#8a6100', 'stroke-width': 3 }));
  rot.append(cross);
  svg.append(rot);
  const ball = S('circle', { cx: 200, cy: 22, r: 7, fill: 'url(#rw-ball)', class: 'rwheel__ball' });
  svg.append(ball);
  return { svg, rot, ball };
}

/** Wett-Tableau als Liste: [key, label, color, horizontal [row, col, rowspan, colspan], vertical [...]] */
function boardCells() {
  const cells = [];
  cells.push(['n0', '0', 'green', [1, 1, 3, 1], [1, 3, 1, 3]]);
  for (let n = 1; n <= 36; n++) {
    const col = 2 + Math.floor((n - 1) / 3);
    const row = 3 - ((n - 1) % 3);
    const vrow = 2 + Math.floor((n - 1) / 3);
    const vcol = 3 + ((n - 1) % 3);
    cells.push([`n${n}`, String(n), colorOf(n), [row, col, 1, 1], [vrow, vcol, 1, 1]]);
  }
  cells.push(['c3', '2:1', 'out', [1, 14, 1, 1], [14, 5, 1, 1]]);
  cells.push(['c2', '2:1', 'out', [2, 14, 1, 1], [14, 4, 1, 1]]);
  cells.push(['c1', '2:1', 'out', [3, 14, 1, 1], [14, 3, 1, 1]]);
  cells.push(['d1', '1. 12', 'out', [4, 2, 1, 4], [2, 2, 4, 1]]);
  cells.push(['d2', '2. 12', 'out', [4, 6, 1, 4], [6, 2, 4, 1]]);
  cells.push(['d3', '3. 12', 'out', [4, 10, 1, 4], [10, 2, 4, 1]]);
  const outs = [['low', '1–18'], ['even', 'Gerade'], ['red', '◆'], ['black', '◆'], ['odd', 'Ungerade'], ['high', '19–36']];
  outs.forEach(([k, l], i) => cells.push([k, l, k === 'red' ? 'red' : k === 'black' ? 'black' : 'out', [5, 2 + i * 2, 1, 2], [2 + i * 2, 1, 2, 1]]));
  return cells;
}

export function mount(root) {
  let bets = {};
  let history = [];
  let lastBets = null;
  let chipVal = 100;
  const MAX = st.maxBet('roulette');
  let spinning = false;
  let alive = true;
  let pending = null;
  let wheelAngle = 0;
  let recent = (() => { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch { return []; } })();

  const { svg, rot, ball } = buildWheel();
  const resultEl = el('div.rresult', { 'aria-live': 'polite' });
  const recentEl = el('div.recent');
  const totalEl = el('b', '0');
  const msg = el('div.roulette-msg');
  const board = el('div.rboard', { role: 'group', 'aria-label': 'Wett-Tableau' });
  const cellMap = {};
  for (const [key, label, color, h, v] of boardCells()) {
    const b = el(`button.rcell.rcell--${color}`, {
      type: 'button', 'data-key': key, 'aria-label': `${betLabel(key)} (zahlt ${payOf(key)}:1)`,
      style: { '--r': `${h[0]} / span ${h[2]}`, '--c': `${h[1]} / span ${h[3]}`, '--vr': `${v[0]} / span ${v[2]}`, '--vc': `${v[1]} / span ${v[3]}` },
      onclick: () => place(key),
      oncontextmenu: (e) => { e.preventDefault(); removeBet(key); },
    }, el('span.rcell__label', label), el('span.rcell__chip'));
    cellMap[key] = b;
    board.append(b);
  }

  const spinBtn = el('button.btn.btn--gold.btn--xl', { type: 'button', onclick: spin }, 'DREHEN');
  const rack = chipRack(chipVal, (v) => { chipVal = v; }, [10, 50, 100, 500, 1000, 10000, 100000], { max: MAX });
  const hint = el('div');
  const offer = offerSpot('roulette');
  const streak = streakPanel('roulette');
  const btns = el('div.btn-row',
    el('button.btn.btn--ghost', { type: 'button', onclick: undo }, '↶ Zurück'),
    el('button.btn.btn--ghost', { type: 'button', onclick: clearBets }, 'Löschen'),
    el('button.btn.btn--ghost', { type: 'button', onclick: rebet }, '↻ Wie zuletzt'),
    el('button.btn.btn--ghost', { type: 'button', onclick: doubleBets }, '×2'),
    spinBtn);

  const wheelBox = el('div.roulette__wheel', el('div.rwheel-wrap', svg, el('div.rwheel-glow')), resultEl, recentEl, streak.el);
  root.append(gameHeader('Roulette', 'Europäisch · eine Null · Zahl zahlt 35:1'),
    el('div.roulette',
      wheelBox,
      el('div.roulette__table',
        el('div.felt.felt--roulette', board),
        el('div.roulette__bar', el('span', 'Gesamteinsatz: '), totalEl, msg),
        offer.el, rack, btns, hint)),
    el('details.paytable', el('summary', '📋 Wetten & Auszahlungen'), el('ul.rules-list',
      el('li', 'Einzelne Zahl (0–36): 35:1'),
      el('li', 'Dutzend (1–12, 13–24, 25–36) und Kolonne (2:1-Felder): 2:1'),
      el('li', 'Rot/Schwarz, Gerade/Ungerade, 1–18/19–36: 1:1'),
      el('li', 'Bei der 0 verlieren alle Wetten außer der Wette auf die 0.'),
      el('li', 'Für deine 🔥-Serie zählt eine Runde mit genau einer Wette auf Rot/Schwarz, Gerade/Ungerade oder 1–18/19–36. Andere Runden verändern sie nicht.'),
      el('li', 'Tippen setzt einen Jeton, Rechtsklick entfernt die Wette auf dem Feld.'))));

  function paintRecent() {
    recentEl.replaceChildren(el('small', 'Letzte Zahlen'), el('div.recent__list', recent.slice(0, 14).map((n, i) => el(`span.recent__n.is-${colorOf(n)}${i === 0 ? '.is-new' : ''}`, String(n)))));
  }

  function paintBets() {
    let total = 0;
    for (const [key, cell] of Object.entries(cellMap)) {
      const a = bets[key] || 0;
      total += a;
      const slot = cell.querySelector('.rcell__chip');
      if (a > 0) slot.replaceChildren(chipToken(a, { small: true }));
      else slot.replaceChildren();
      cell.classList.toggle('has-bet', a > 0);
    }
    totalEl.textContent = fmt(total);
    spinBtn.disabled = spinning || total === 0 || total > st.chips();
    hint.replaceChildren(st.chips() < 10 && total === 0 ? brokeHint() : '');
    if (!spinning) streak.note(total === 0 || evenBet(bets) ? null : 'Zählt nur mit genau einer 1:1-Wette (z. B. Rot)');
    return total;
  }

  const totalBet = () => Object.values(bets).reduce((a, b) => a + b, 0);

  function place(key) {
    if (spinning) return;
    clearResult();
    if (totalBet() + chipVal > st.chips()) { sfx.error(); toast('Nicht genug Chips für diesen Jeton.', 'warn'); return; }
    if (totalBet() + chipVal > MAX) { sfx.error(); toast(`Höchsteinsatz: ${fmt(MAX)} Chips pro Drehung.`, 'warn'); return; }
    bets[key] = (bets[key] || 0) + chipVal;
    history.push([key, chipVal]);
    sfx.chip();
    paintBets();
  }
  function removeBet(key) {
    if (spinning || !bets[key]) return;
    delete bets[key];
    history = history.filter(([k]) => k !== key);
    sfx.click();
    paintBets();
  }
  function undo() {
    if (spinning) return;
    const last = history.pop();
    if (!last) return;
    bets[last[0]] -= last[1];
    if (bets[last[0]] <= 0) delete bets[last[0]];
    sfx.click();
    paintBets();
  }
  function clearBets() {
    if (spinning) return;
    bets = {};
    history = [];
    clearResult();
    paintBets();
  }
  function rebet() {
    if (spinning || !lastBets) return;
    const total = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (total > st.chips()) { sfx.error(); toast('Dafür reichen deine Chips nicht.', 'warn'); return; }
    if (total > MAX) { sfx.error(); toast(`Höchsteinsatz: ${fmt(MAX)} Chips pro Drehung.`, 'warn'); return; }
    clearResult();
    bets = { ...lastBets };
    history = Object.entries(bets);
    sfx.chips();
    paintBets();
  }
  function doubleBets() {
    if (spinning || !totalBet()) return;
    if (totalBet() * 2 > st.chips()) { sfx.error(); toast('Dafür reichen deine Chips nicht.', 'warn'); return; }
    if (totalBet() * 2 > MAX) { sfx.error(); toast(`Höchsteinsatz: ${fmt(MAX)} Chips pro Drehung.`, 'warn'); return; }
    for (const k of Object.keys(bets)) { history.push([k, bets[k]]); bets[k] *= 2; }
    sfx.chips();
    paintBets();
  }
  function clearResult() {
    board.querySelectorAll('.is-hit, .is-winbet, .is-lostbet').forEach((c) => c.classList.remove('is-hit', 'is-winbet', 'is-lostbet'));
    rot.querySelectorAll('.is-hit').forEach((p) => p.classList.remove('is-hit'));
  }

  function placeBall(angle, r) {
    const [x, y] = P(angle, r);
    ball.setAttribute('cx', x);
    ball.setAttribute('cy', y);
  }

  async function spin() {
    if (spinning) return;
    const total = totalBet();
    if (!total || !st.take(total)) { sfx.error(); return; }
    spinning = true;
    offer.dismiss();
    clearResult();
    lastBets = { ...bets };
    paintBets();
    msg.textContent = 'Rien ne va plus!';
    // Am Handy liegt der Kessel über dem Tableau: zum Drehen nach oben scrollen.
    const wr = wheelBox.getBoundingClientRect();
    if (wr.top < 60 || wr.bottom > innerHeight) wheelBox.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' });
    resultEl.className = 'rresult';
    resultEl.textContent = '';
    sfx.whoosh();

    const n = spinNumber();
    const res = settle(bets, n);
    if (res.total) st.give(res.total, { hold: true });
    const step = evenBet(bets) ? st.streakStep('roulette', res.total > 0 ? 1 : -1) : null;
    pending = { total, res, n, step, fields: Object.keys(bets).length };

    const k = WHEEL.indexOf(n);
    const pocket = k * STEP;
    const dur = calm() ? 1000 : 6500;
    const W0 = wheelAngle;
    const Wend = W0 + 360 * 2 + randInt(360);
    const B0 = randInt(360);
    const target = (((B0 - (Wend + pocket)) % 360) + 360) % 360;
    const D = 360 * 4 + target;
    const Bend = B0 - D;
    const nTurns = Math.round((Bend - (Wend + pocket)) / 360);
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const t0 = performance.now();
    let nextTick = 0.55;
    await new Promise((resolve) => {
      const frame = (now) => {
        if (!alive) { resolve(); return; }
        const t = Math.min(1, (now - t0) / dur);
        const W = W0 + (Wend - W0) * ease(t);
        rot.setAttribute('transform', `rotate(${W} 200 200)`);
        const free = B0 - D * (1 - Math.pow(1 - t, 2.2));
        const locked = W + pocket + 360 * nTurns;
        const w = t < 0.78 ? 0 : Math.min(1, (t - 0.78) / 0.2);
        const sm = w * w * (3 - 2 * w);
        const angle = free * (1 - sm) + locked * sm;
        let r = 176;
        if (t > 0.55) {
          const d = Math.min(1, (t - 0.55) / 0.3);
          r = 176 - (176 - 145) * d + Math.abs(Math.sin(d * Math.PI * 4)) * 10 * (1 - d);
          if (t > nextTick && t < 0.86) { sfx.ballTick(); nextTick = t + 0.04 + Math.random() * 0.05; }
        }
        placeBall(angle, r);
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    wheelAngle = Wend % 360;
    rot.setAttribute('transform', `rotate(${wheelAngle} 200 200)`);
    placeBall(wheelAngle + pocket, 145);
    if (!alive) return;
    sfx.ballDrop();
    await sleep(250);
    finalize(true);
  }

  async function finalize(animate) {
    if (!pending) return;
    const { total, res, n, step, fields } = pending;
    pending = null;
    recent.unshift(n);
    recent = recent.slice(0, 20);
    localStorage.setItem(HIST_KEY, JSON.stringify(recent));
    st.round('roulette', total, res.total, {
      straightUp: res.winners.some((w) => w.key.startsWith('n')) ? 1 : 0,
      bigWins: res.total - total >= total * 10 ? 1 : 0,
    });
    if (res.winners.some((w) => w.key === 'red' || w.key === 'black')) st.note('roulette', 'color');
    if (fields >= 3) st.note('roulette', 'fields');
    if (!animate) { st.release(res.total); return; }
    streak.show(step);

    const color = colorOf(n);
    rot.querySelector(`[data-n="${n}"]`)?.classList.add('is-hit');
    cellMap[`n${n}`].classList.add('is-hit');
    for (const key of Object.keys(lastBets)) cellMap[key].classList.add(res.winners.some((w) => w.key === key) ? 'is-winbet' : 'is-lostbet');
    resultEl.className = `rresult is-on is-${color}`;
    resultEl.replaceChildren(el('b', String(n)), el('span', color === 'green' ? 'Null' : color === 'red' ? 'Rot' : 'Schwarz'));
    paintRecent();
    const net = res.total - total;
    if (res.total > 0) {
      const num = el('b', '0');
      msg.replaceChildren(el('span', 'Gewinn: '), num);
      if (net >= total * 10) {
        countUp(num, 0, res.total, 1500);
        await bigWin(net >= total * 30 ? 'mega' : 'big', res.total);
      } else {
        sfx.win();
        confetti(net > 0 ? 90 : 30, innerWidth / 2, innerHeight * 0.4);
        await countUp(num, 0, res.total, 900);
      }
      floatText(resultEl, `+${fmt(res.total)}`);
    } else {
      sfx.lose();
      msg.textContent = 'Leider nichts – nächste Runde!';
    }
    st.release(res.total);
    spinning = false;
    bets = {};
    history = [];
    paintBets();
    if (alive && res.total > 0) offer.show(res.total, total, (v) => { if (alive) msg.textContent = gambleText(v, res.total); });
  }

  placeBall(0, 176);
  paintRecent();
  paintBets();
  const offChips = st.on('chips', () => !spinning && paintBets());

  return () => {
    alive = false;
    offer.dismiss();
    streak.destroy();
    offChips();
    finalize(false);
  };
}
