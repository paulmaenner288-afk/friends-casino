// Rubbellos: Silberschicht freirubbeln (Finger oder Maus), drei gleiche gewinnen.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { symSvg } from '../symbols.js';
import { betSelector, gameHeader } from '../ui.js';
import { countUp, bigWin, confetti, toast } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerSpot, gambleText } from '../gamble.js';
import { PRIZES, PRICES, newTicket } from './scratch-logic.js';
import { SYMBOL_NAMES } from './slots-logic.js';

export function mount(root) {
  let price = Number(localStorage.getItem('friendsCasino.scratchPrice')) || 100;
  if (!PRICES.includes(price)) price = 100;
  let ticket = null;
  let pending = null;
  let revealed = true;
  let alive = true;

  const cells = el('div.ticket__cells', Array.from({ length: 9 }, () => el('div.ticket__cell')));
  const canvas = el('canvas.ticket__foil', { 'aria-label': 'Rubbelfeld – mit Finger oder Maus freirubbeln' });
  const legend = el('div.ticket__legend');
  const msg = el('div.ticket__msg', { 'aria-live': 'polite' }, 'Kauf dir ein Los!');
  const priceSel = betSelector(PRICES, price, (v) => { price = v; localStorage.setItem('friendsCasino.scratchPrice', v); paintLegend(); paintAfford(); }, 'Lospreis');
  const buyBtn = el('button.btn.btn--gold.btn--xl', { type: 'button', onclick: buy }, 'Los kaufen');
  const revealBtn = el('button.btn.btn--ghost', { type: 'button', onclick: () => revealAll(), disabled: true }, 'Alles aufdecken');
  const hint = el('div');
  const offer = offerSpot('scratch');
  const ticketEl = el('div.ticket',
    el('div.ticket__head', el('span', '★ GLÜCKS-LOS ★'), el('b.js-price')),
    el('div.ticket__play', cells, canvas),
    el('p.ticket__rule', 'Finde 3 gleiche Symbole und gewinne!'),
    legend);

  root.append(gameHeader('Rubbellos', 'Drei gleiche Symbole gewinnen – bis zu 100×'),
    el('div.scratch', ticketEl,
      el('div.scratch__side',
        el('div.control-group', el('span.control-label', 'Lospreis'), priceSel),
        buyBtn, revealBtn, msg, offer.el, hint,
        el('p.muted', 'Auszahlungsquote 90 %. Ob ein Los gewinnt, steht schon beim Kauf fest – wie bei einem echten Rubbellos.'))));

  function paintLegend() {
    ticketEl.querySelector('.js-price').textContent = `${fmt(price)} Chips`;
    legend.replaceChildren(...PRIZES.map((p) => el('div.legend-item', el('span', { html: symSvg(p.sym) }), el('small', `3× = ${fmt(p.mult * price)}`))));
  }
  function paintAfford() {
    buyBtn.disabled = !revealed || st.chips() < price;
    hint.replaceChildren(st.chips() < price && revealed ? brokeHint() : '');
  }

  // ---------- Rubbelschicht
  const ctx = canvas.getContext('2d');
  let moves = 0;
  let last = null;
  let lastSound = 0;

  function drawFoil() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, r.width, r.height);
    g.addColorStop(0, '#b9b9c9');
    g.addColorStop(0.3, '#f4f4fb');
    g.addColorStop(0.55, '#9d9db3');
    g.addColorStop(0.8, '#e6e6f2');
    g.addColorStop(1, '#a3a3b8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.fillStyle = 'rgba(90,60,140,.35)';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let y = 18; y < r.height; y += 30) {
      for (let x = ((y / 30) % 2) * 45 + 10; x < r.width + 40; x += 90) ctx.fillText('★ RUBBELN', x, y);
    }
    ctx.globalCompositeOperation = 'destination-out';
    canvas.style.opacity = '1';
    canvas.style.pointerEvents = 'auto';
  }

  function scratchAt(x, y) {
    ctx.lineWidth = 44;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (last) { ctx.moveTo(last[0], last[1]); ctx.lineTo(x, y); ctx.stroke(); }
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    last = [x, y];
    const now = performance.now();
    if (now - lastSound > 70) { sfx.scratch(); lastSound = now; }
    if (++moves % 12 === 0 && cleared() > 0.55) revealAll();
  }

  function cleared() {
    const { width: w, height: h } = canvas;
    const data = ctx.getImageData(0, 0, w, h).data;
    let clear = 0;
    let total = 0;
    const step = Math.max(4, Math.floor(w / 40));
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        total++;
        if (data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] < 40) clear++;
      }
    }
    return clear / total;
  }

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (revealed || !ticket) return;
    canvas.setPointerCapture(e.pointerId);
    last = null;
    scratchAt(...pos(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (revealed || !ticket || !(e.buttons & 1) && e.pointerType === 'mouse') return;
    if (e.pointerType !== 'mouse' && !canvas.hasPointerCapture(e.pointerId)) return;
    scratchAt(...pos(e));
  });
  canvas.addEventListener('pointerup', () => { last = null; });

  // ---------- Ablauf
  function buy() {
    if (!revealed) return;
    if (!st.take(price)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    sfx.chips();
    offer.dismiss();
    ticket = newTicket();
    const win = ticket.prize ? ticket.prize.mult * price : 0;
    if (win) st.give(win, { hold: true });
    pending = { price, win, prize: ticket.prize };
    revealed = false;
    cells.querySelectorAll('.ticket__cell').forEach((c, i) => {
      c.className = 'ticket__cell';
      c.innerHTML = symSvg(ticket.cells[i]);
      c.title = SYMBOL_NAMES[ticket.cells[i]];
    });
    ticketEl.classList.remove('is-win', 'is-lose');
    ticketEl.classList.add('is-new');
    setTimeout(() => ticketEl.classList.remove('is-new'), 600);
    drawFoil();
    moves = 0;
    msg.textContent = 'Jetzt rubbeln! ✨';
    revealBtn.disabled = false;
    paintAfford();
  }

  async function revealAll() {
    if (revealed || !ticket) return;
    revealed = true;
    revealBtn.disabled = true;
    canvas.style.transition = 'opacity .5s';
    canvas.style.opacity = '0';
    canvas.style.pointerEvents = 'none';
    await sleep(450);
    canvas.style.transition = '';
    await finalize(true);
  }

  async function finalize(animate) {
    if (!pending) return;
    const { price: p, win, prize } = pending;
    pending = null;
    st.round('scratch', p, win, {
      scratchTop: prize && prize.mult >= 100 ? 1 : 0,
      bigWins: prize && prize.mult >= 10 && prize.mult < 30 ? 1 : 0,
      megaWins: prize && prize.mult >= 30 ? 1 : 0,
    });
    if (!animate) { st.release(win); return; }
    if (prize) {
      cells.querySelectorAll('.ticket__cell').forEach((c, i) => c.classList.toggle('is-match', ticket.cells[i] === prize.sym));
      ticketEl.classList.add('is-win');
      const num = el('b', '0');
      msg.replaceChildren(el('span', `3× ${SYMBOL_NAMES[prize.sym]}! Gewinn: `), num);
      if (prize.mult >= 10) {
        countUp(num, 0, win, 1500);
        await bigWin(prize.mult >= 100 ? 'jackpot' : prize.mult >= 25 ? 'mega' : 'big', win);
      } else {
        sfx.win();
        if (prize.mult >= 2) confetti(80, innerWidth / 2, innerHeight * 0.4);
        await countUp(num, 0, win, 800);
      }
    } else {
      ticketEl.classList.add('is-lose');
      sfx.lose();
      msg.textContent = 'Leider eine Niete. Nächstes Los?';
    }
    st.release(win);
    if (alive) paintAfford();
    if (alive && win > 0) offer.show(win, p, (v) => { if (!alive) return; msg.textContent = gambleText(v, win); paintAfford(); });
  }

  // Startbild: aufgedecktes Beispiel-Los
  cells.querySelectorAll('.ticket__cell').forEach((c, i) => { c.innerHTML = symSvg(['seven', 'star', 'cherry', 'bell', 'seven', 'diamond', 'lemon', 'star', 'seven'][i]); });
  canvas.style.opacity = '0';
  canvas.style.pointerEvents = 'none';
  paintLegend();
  paintAfford();
  const offChips = st.on('chips', () => paintAfford());
  const onResize = () => { if (!revealed) { /* Rubbelfeld behalten */ } };
  addEventListener('resize', onResize);

  return () => {
    alive = false;
    offer.dismiss();
    offChips();
    removeEventListener('resize', onResize);
    finalize(false);
  };
}
