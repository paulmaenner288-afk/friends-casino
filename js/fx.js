// Gewinn-Effekte: Konfetti, Münzregen, BIG/MEGA WIN-Einblendung, hochzählende Zahlen, Hinweise.

import { el, fmt, calm } from './util.js';
import { sfx } from './audio.js';
import { CHIP_SVG } from './symbols.js';

const NEON = ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#b46bff', '#ff7a18', '#ffffff'];

let canvas = null;
let c2d = null;
let parts = [];
let running = false;

function ensureCanvas() {
  if (canvas) return;
  canvas = el('canvas.fx-canvas', { 'aria-hidden': 'true' });
  document.body.append(canvas);
  c2d = canvas.getContext('2d');
  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener('resize', size);
}

function loop() {
  if (!parts.length) {
    running = false;
    c2d.clearRect(0, 0, innerWidth, innerHeight);
    return;
  }
  running = true;
  c2d.clearRect(0, 0, innerWidth, innerHeight);
  const now = performance.now();
  parts = parts.filter((p) => p.y < innerHeight + 60 && now - p.born < p.life);
  for (const p of parts) {
    p.vy += p.g;
    p.vx *= p.drag;
    p.vy *= p.drag;
    p.x += p.vx + Math.sin((now - p.born) / 300 + p.phase) * p.wobble;
    p.y += p.vy;
    p.rot += p.vr;
    const fade = Math.min(1, (p.life - (now - p.born)) / 400);
    c2d.save();
    c2d.globalAlpha = Math.max(0, fade);
    c2d.translate(p.x, p.y);
    if (p.kind === 'coin') {
      const sx = Math.cos(p.rot);
      c2d.scale(Math.abs(sx) < 0.08 ? 0.08 : sx, 1);
      const r = p.size;
      const grad = c2d.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#fff6c2');
      grad.addColorStop(0.45, '#ffd23f');
      grad.addColorStop(1, '#b8860b');
      c2d.fillStyle = grad;
      c2d.beginPath();
      c2d.arc(0, 0, r, 0, Math.PI * 2);
      c2d.fill();
      c2d.strokeStyle = '#8a6100';
      c2d.lineWidth = r * 0.12;
      c2d.beginPath();
      c2d.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      c2d.stroke();
      c2d.fillStyle = '#8a6100';
      c2d.font = `900 ${r}px system-ui, sans-serif`;
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.fillText('C', 0, r * 0.05);
    } else {
      c2d.rotate(p.rot);
      c2d.fillStyle = p.color;
      if (p.shape === 0) c2d.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      else if (p.shape === 1) { c2d.beginPath(); c2d.arc(0, 0, p.size / 3, 0, Math.PI * 2); c2d.fill(); }
      else { c2d.beginPath(); c2d.moveTo(0, -p.size / 2); c2d.lineTo(p.size / 2, p.size / 2); c2d.lineTo(-p.size / 2, p.size / 2); c2d.fill(); }
    }
    c2d.restore();
  }
  requestAnimationFrame(loop);
}

function start() {
  if (!running) requestAnimationFrame(loop);
}

/** Konfetti-Explosion (x, y: Mittelpunkt, sonst oben Mitte). */
export function confetti(n = 140, x = innerWidth / 2, y = innerHeight * 0.35) {
  if (calm()) n = Math.min(n, 30);
  ensureCanvas();
  const now = performance.now();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 4 + Math.random() * 9;
    parts.push({
      kind: 'confetti', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, g: 0.22, drag: 0.985,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, size: 7 + Math.random() * 7,
      color: NEON[i % NEON.length], shape: i % 3, wobble: 0.6, phase: Math.random() * 6, born: now, life: 4200 + Math.random() * 1500,
    });
  }
  start();
}

/** Münzregen von oben. */
export function coinRain(n = 60, duration = 1800) {
  if (calm()) n = Math.min(n, 15);
  ensureCanvas();
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    parts.push({
      kind: 'coin', x: Math.random() * innerWidth, y: -40 - Math.random() * 300, vx: (Math.random() - 0.5) * 1.5,
      vy: 2 + Math.random() * 3, g: 0.12, drag: 0.995, rot: Math.random() * 6, vr: 0.08 + Math.random() * 0.15,
      size: 10 + Math.random() * 9, wobble: 0.3, phase: Math.random() * 6, born: t0 + Math.random() * duration * 0.3, life: duration + 4000,
    });
  }
  start();
}

/** Zahl in einem Element hochzählen lassen. */
export function countUp(node, from, to, ms = 1200, prefix = '') {
  return new Promise((resolve) => {
    if (calm() || ms <= 0 || from === to) {
      node.textContent = prefix + fmt(to);
      resolve();
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      node.textContent = prefix + fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

const TIERS = {
  big: { title: 'BIG WIN!', cls: 'big', coins: 70, ms: 2200 },
  mega: { title: 'MEGA WIN!', cls: 'mega', coins: 130, ms: 3000 },
  jackpot: { title: 'JACKPOT!', cls: 'jackpot', coins: 220, ms: 4200 },
};

/** Große Gewinn-Einblendung. Gibt ein Promise zurück, das beim Schließen erfüllt wird. */
export function bigWin(tier, amount) {
  const T = TIERS[tier] || TIERS.big;
  return new Promise((resolve) => {
    const num = el('div.bigwin__amount', '0');
    const box = el(`div.bigwin.bigwin--${T.cls}`, { role: 'dialog', 'aria-label': `${T.title} ${fmt(amount)} Chips` },
      el('div.bigwin__rays'),
      el('div.bigwin__inner',
        el('div.bigwin__title', T.title.split('').map((ch, i) => el('span', { style: { animationDelay: `${i * 0.06}s` } }, ch === ' ' ? ' ' : ch))),
        el('div.bigwin__chips', el('span.chip-ico', { html: CHIP_SVG }), num),
        el('div.bigwin__hint', 'Tippen zum Fortfahren'),
      ));
    document.body.append(box);
    if (tier === 'jackpot') sfx.jackpot(); else sfx.bigWin();
    coinRain(T.coins, T.ms);
    confetti(tier === 'big' ? 120 : 220);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      box.classList.add('is-leaving');
      setTimeout(() => { box.remove(); resolve(); }, 350);
    };
    countUp(num, 0, amount, T.ms).then(() => setTimeout(close, 1600));
    box.addEventListener('click', close);
    if (tier !== 'big') setTimeout(() => confetti(160, innerWidth * 0.25, innerHeight * 0.4), 700);
    if (tier !== 'big') setTimeout(() => confetti(160, innerWidth * 0.75, innerHeight * 0.4), 1200);
  });
}

/** Kleine Meldung unten. type: 'info' | 'win' | 'warn' | 'ach' */
export function toast(msg, type = 'info', ms = 2800) {
  let wrap = document.querySelector('.toasts');
  if (!wrap) {
    wrap = el('div.toasts', { 'aria-live': 'polite' });
    document.body.append(wrap);
  }
  const t = el(`div.toast.toast--${type}`, typeof msg === 'string' ? msg : msg);
  wrap.append(t);
  setTimeout(() => {
    t.classList.add('is-leaving');
    setTimeout(() => t.remove(), 400);
  }, ms);
}

/** „+500“ über einem Element aufsteigen lassen. */
export function floatText(anchor, text, cls = 'win') {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const f = el(`div.float-text.float-text--${cls}`, text);
  f.style.left = `${r.left + r.width / 2}px`;
  f.style.top = `${r.top + r.height / 2}px`;
  document.body.append(f);
  setTimeout(() => f.remove(), 1600);
}

/** Gewinn passend feiern: kleine Gewinne mit Konfetti, große mit Einblendung. */
export async function celebrate(amount, stake, opts = {}) {
  const tier = opts.tier || (amount >= stake * 30 ? 'mega' : amount >= stake * 10 ? 'big' : 'win');
  if (tier === 'win') {
    sfx.win();
    if (amount >= stake * 2) confetti(70, opts.x, opts.y);
    return tier;
  }
  await bigWin(tier, amount);
  return tier;
}
