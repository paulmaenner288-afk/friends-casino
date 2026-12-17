// Spielautomat „Friends Fortune“: drehende Walzen, Gewinnlinien, Auto-Spin.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt } from '../rng.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { symSvg } from '../symbols.js';
import { betSelector, gameHeader, chipIcon } from '../ui.js';
import { countUp, bigWin, confetti, toast } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { SYMBOLS, SYMBOL_NAMES, PAYTABLE, LINES, LINE_COLORS, BETS, spinGrid, evaluate } from './slots-logic.js';

const BET_KEY = 'friendsCasino.slotsBet';
const randomSym = () => SYMBOLS[randInt(SYMBOLS.length)];

export function mount(root) {
  let bet = Number(localStorage.getItem(BET_KEY)) || 100;
  if (!BETS.includes(bet)) bet = 100;
  let grid = spinGrid();
  let spinning = false;
  let pending = null;
  let auto = 0;
  let cycleTimer = null;
  let alive = true;

  // ---------- Aufbau
  const reels = [];
  const reelBox = el('div.reels');
  for (let r = 0; r < 5; r++) {
    const strip = el('div.strip');
    const reel = el('div.reel', strip);
    reels.push({ reel, strip });
    reelBox.append(reel);
  }
  const paylines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  paylines.setAttribute('class', 'paylines');
  paylines.setAttribute('viewBox', '0 0 500 300');
  paylines.setAttribute('preserveAspectRatio', 'none');

  const tagCol = (side) => el(`div.line-tags.line-tags--${side}`, LINES.map((rows, i) => {
    const row = side === 'l' ? rows[0] : rows[4];
    const sameRow = LINES.map((r, j) => [r, j]).filter(([r]) => (side === 'l' ? r[0] : r[4]) === row).map(([, j]) => j);
    const k = sameRow.indexOf(i);
    const top = ((row + (k + 1) / (sameRow.length + 1)) / 3) * 100;
    return el('button.line-tag', {
      type: 'button', style: { top: `${top}%`, '--lc': LINE_COLORS[i] }, 'aria-label': `Linie ${i + 1} zeigen`,
      onmouseenter: () => !spinning && showLines([i], true), onfocus: () => !spinning && showLines([i], true),
      onmouseleave: () => !spinning && clearLines(), onblur: () => !spinning && clearLines(),
      onclick: () => !spinning && showLines([i], true),
    }, String(i + 1));
  }));

  const winNum = el('span.lcd__num', '0');
  const msg = el('div.machine__msg', { 'aria-live': 'polite' }, 'Viel Glück!');
  const spinBtn = el('button.spin-btn', { type: 'button', 'aria-label': 'Drehen' }, el('span', 'SPIN'));
  const autoBtn = el('button.btn.btn--ghost.btn--sm.auto-btn', { type: 'button', 'aria-pressed': 'false' }, 'AUTO ×10');
  const betSel = betSelector(BETS, bet, (v) => { bet = v; localStorage.setItem(BET_KEY, v); paintPaytable(); paintAfford(); }, 'Einsatz');
  const lineBetInfo = el('small.muted');
  const hint = el('div');
  const payBody = el('div.paytable__grid');

  const machine = el('div.machine',
    el('div.machine__top',
      el('div.bulbs', Array.from({ length: 22 }, (_, i) => el('i', { style: { animationDelay: `${(i % 2) * 0.35}s` } }))),
      el('div.machine__title', el('span', 'FRIENDS'), el('b', 'FORTUNE')),
      el('div.machine__jackpot', '★ JACKPOT: 5× ', el('span.inline-sym', { html: symSvg('seven') }), ' ★')),
    el('div.machine__window', tagCol('l'), el('div.reels-wrap', reelBox, paylines), tagCol('r')),
    el('div.machine__display',
      el('div.lcd', el('small', 'GEWINN'), winNum),
      msg),
    el('div.machine__controls',
      el('div.control-group', el('span.control-label', 'Einsatz'), betSel, lineBetInfo),
      el('div.control-group.control-group--spin', spinBtn, autoBtn)),
    hint);

  const paytable = el('details.paytable',
    el('summary', '📋 Gewinntabelle & Linien'),
    el('p.muted', 'Gewinne zählen auf den 10 Linien von links nach rechts (ab 3 gleichen). Das Wild ersetzt jedes Symbol. Pro Linie zählt der höchste Gewinn. Auszahlungsquote: 96,1 %.'),
    payBody,
    el('div.lines-mini', LINES.map((rows, i) => el('div.line-mini', { style: { '--lc': LINE_COLORS[i] } },
      el('b', String(i + 1)),
      el('div.line-mini__grid', [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((reel) => el(`i${rows[reel] === row ? '.on' : ''}`))))))));

  root.append(gameHeader('Slots', 'Friends Fortune · 5 Walzen · 10 Linien'), machine, paytable);

  function paintPaytable() {
    const lb = bet / LINES.length;
    lineBetInfo.textContent = `${fmt(lb)} pro Linie`;
    payBody.replaceChildren(...[...SYMBOLS].reverse().map((s) => el('div.pay-row',
      el('span.pay-row__sym', { html: symSvg(s) }),
      el('span.pay-row__name', SYMBOL_NAMES[s]),
      ...[5, 4, 3].map((n) => el('span.pay-row__val', el('small', `${n}×`), fmt(PAYTABLE[s][n] * lb))))));
  }

  function paintAfford() {
    const ok = st.chips() >= bet;
    spinBtn.disabled = spinning || !ok;
    hint.replaceChildren(ok ? '' : brokeHint());
  }

  function renderGrid() {
    reels.forEach(({ strip }, r) => {
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.replaceChildren(...[0, 1, 2].map((row) => cell(grid[row][r])));
    });
  }

  const cell = (s) => el('div.cell', { html: symSvg(s) });

  // ---------- Linien zeigen
  function clearLines() {
    paylines.replaceChildren();
    reelBox.querySelectorAll('.cell.is-win').forEach((c) => c.classList.remove('is-win'));
    reelBox.classList.remove('has-win');
  }

  function showLines(idxs, preview = false, wins = []) {
    clearLines();
    const NS = 'http://www.w3.org/2000/svg';
    for (const i of idxs) {
      const pts = LINES[i].map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('points', pts);
      pl.setAttribute('class', `payline${preview ? ' payline--preview' : ''}`);
      pl.style.setProperty('--lc', LINE_COLORS[i]);
      paylines.append(pl);
    }
    for (const w of wins) {
      for (const [row, reel] of w.cells) reels[reel].strip.children[row]?.classList.add('is-win');
    }
    if (wins.length) reelBox.classList.add('has-win');
  }

  function cycleWins(res) {
    clearInterval(cycleTimer);
    if (!res.wins.length) return;
    showLines(res.wins.map((w) => w.line), false, res.wins);
    let k = -1;
    cycleTimer = setInterval(() => {
      if (spinning || !alive) return;
      k = (k + 1) % res.wins.length;
      const w = res.wins[k];
      showLines([w.line], false, [w]);
      msg.replaceChildren(`Linie ${w.line + 1}: ${w.count}× `, el('span.inline-sym', { html: symSvg(w.symbol) }), ` = ${fmt(w.amount)}`);
    }, 1600);
  }

  // ---------- Drehen
  async function spin() {
    if (spinning) return;
    if (!st.take(bet)) {
      sfx.error();
      toast('Nicht genug Chips für diesen Einsatz.', 'warn');
      stopAuto();
      paintAfford();
      return;
    }
    spinning = true;
    paintAfford();
    clearInterval(cycleTimer);
    clearLines();
    machine.classList.remove('is-winning', 'is-jackpot');
    winNum.textContent = '0';
    msg.textContent = auto ? `Auto-Spin … noch ${auto - 1}` : 'Die Walzen drehen …';
    sfx.spinStart();

    const next = spinGrid();
    const res = evaluate(next, bet);
    if (res.total > 0) st.give(res.total, { hold: true });
    pending = { res, bet };

    // Spannung: liegen auf den ersten drei Walzen schon 7er/Wild in Reihe?
    const tease = LINES.some((rows) => [0, 1, 2].every((reel) => ['seven', 'wild'].includes(next[rows[reel]][reel])));
    const fast = calm();
    const ticker = setInterval(() => sfx.reelTick(), 70);
    const stops = reels.map(({ reel, strip }, r) => new Promise((resolve) => {
      const K = fast ? 4 : 14 + r * 5 + (tease && r >= 3 ? 10 * (r - 2) : 0);
      const cur = [0, 1, 2].map((row) => grid[row][r]);
      const fin = [0, 1, 2].map((row) => next[row][r]);
      const syms = [randomSym(), ...fin, ...Array.from({ length: K }, randomSym), ...cur];
      const N = syms.length;
      strip.style.transition = 'none';
      strip.replaceChildren(...syms.map(cell));
      strip.style.transform = `translateY(-${((N - 3) / N) * 100}%)`;
      void strip.offsetHeight;
      const dur = fast ? 300 : 850 + r * 260 + (tease && r >= 3 ? 700 * (r - 2) : 0);
      if (tease && r >= 3) reel.classList.add('is-tease');
      strip.classList.add('is-spinning');
      strip.style.transition = `transform ${dur}ms cubic-bezier(.12,.62,.28,1.06)`;
      strip.style.transform = `translateY(-${(1 / N) * 100}%)`;
      setTimeout(() => strip.classList.remove('is-spinning'), dur * 0.8);
      setTimeout(() => {
        sfx.reelStop(r);
        reel.classList.remove('is-tease');
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        strip.replaceChildren(...fin.map(cell));
        resolve();
      }, dur + 30);
    }));
    await Promise.all(stops);
    clearInterval(ticker);
    grid = next;
    await present(res);
    spinning = false;
    paintAfford();
    if (auto > 0 && alive) {
      auto--;
      autoBtn.textContent = auto > 0 ? `STOP (${auto})` : 'AUTO ×10';
      autoBtn.setAttribute('aria-pressed', String(auto > 0));
      if (auto > 0 && res.tier !== 'jackpot' && res.tier !== 'mega') {
        await sleep(res.total ? 900 : 350);
        if (alive && auto > 0) spin();
      } else stopAuto();
    }
  }

  async function present(res) {
    if (!alive) return;
    if (res.total > 0) {
      machine.classList.add('is-winning');
      if (res.jackpot) machine.classList.add('is-jackpot');
      cycleWins(res);
      msg.textContent = res.wins.length === 1 ? '1 Gewinnlinie!' : `${res.wins.length} Gewinnlinien!`;
      if (res.tier === 'big' || res.tier === 'mega' || res.tier === 'jackpot') {
        countUp(winNum, 0, res.total, 1500);
        await bigWin(res.tier, res.total);
      } else {
        sfx.win();
        if (res.total >= bet * 3) confetti(60, innerWidth / 2, innerHeight * 0.45);
        await countUp(winNum, 0, res.total, Math.min(1200, 300 + res.total));
      }
    } else {
      msg.textContent = ['Knapp daneben!', 'Nächstes Mal!', 'Weiter geht’s!', 'Noch mal?'][randInt(4)];
    }
    finalize();
  }

  function finalize() {
    if (!pending) return;
    const { res, bet: b } = pending;
    pending = null;
    if (res.total) st.release(res.total);
    st.round('slots', b, res.total, {
      jackpots: res.jackpot ? 1 : 0,
      bigWins: res.tier === 'big' ? 1 : 0,
      megaWins: res.tier === 'mega' || res.tier === 'jackpot' ? 1 : 0,
    });
  }

  function stopAuto() {
    auto = 0;
    autoBtn.textContent = 'AUTO ×10';
    autoBtn.setAttribute('aria-pressed', 'false');
  }

  spinBtn.addEventListener('click', () => spin());
  autoBtn.addEventListener('click', () => {
    sfx.click();
    if (auto > 0) { stopAuto(); return; }
    auto = 10;
    autoBtn.textContent = 'STOP (10)';
    autoBtn.setAttribute('aria-pressed', 'true');
    if (!spinning) spin();
  });
  const onKey = (e) => {
    if (e.code === 'Space' && !e.target.closest('input, textarea, button')) {
      e.preventDefault();
      spin();
    }
  };
  document.addEventListener('keydown', onKey);
  const offChips = st.on('chips', () => !spinning && paintAfford());

  renderGrid();
  paintPaytable();
  paintAfford();

  return () => {
    alive = false;
    clearInterval(cycleTimer);
    document.removeEventListener('keydown', onKey);
    offChips();
    finalize();
  };
}

export { chipIcon };
