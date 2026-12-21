// Plinko: Kugel fallen lassen – unten entscheidet das Fach über den Faktor.

import { el, fmt, sleep, calm } from '../util.js';
import * as L from './plinko-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, choice, historyStrip, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.plinkoPrefs';

export function mount(root) {
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch { return {}; } })();
  let rows = L.ROWS.includes(prefs.rows) ? prefs.rows : 12;
  let risk = L.RISKS[prefs.risk] ? prefs.risk : 'mid';
  let alive = true;
  let busy = false;
  const keep = keeper('plinko');
  const ui = shell(root, {
    key: 'plinko', title: 'Plinko', sub: 'Kugel fallen lassen – je weiter außen, desto mehr',
    rules: [
      'An jedem Stift springt die Kugel mit genau 50 % nach links oder rechts. Das Fach unten bestimmt den Faktor.',
      'Die Wahrscheinlichkeit für jedes Fach folgt der Binomialverteilung – außen selten, in der Mitte häufig.',
      ...L.ROWS.map((r) => `${r} Reihen: Quote ${Object.keys(L.RISKS).map((k) => `${L.RISKS[k]} ${String((L.rtp(r, k) * 100).toFixed(2)).replace('.', ',')} %`).join(' · ')}.`),
    ],
  });
  const board = el('div.plinko-board');
  const slots = el('div.plinko-slots');
  const ballLayer = el('div.plinko-balls');
  const hist = historyStrip('Letzte Fächer');
  const wrap = el('div.plinko-wrap', board, slots);
  ui.stage.append(wrap, hist.el);

  const save = () => localStorage.setItem(PREF, JSON.stringify({ rows, risk }));
  const bet = betBox('plinko', { onChange: () => paint() });
  const rowSel = choice(Object.fromEntries(L.ROWS.map((r) => [r, String(r)])), rows, (v) => { rows = Number(v); save(); build(); }, 'Reihen');
  const riskSel = choice(L.RISKS, risk, (v) => { risk = v; save(); build(); }, 'Risiko');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'FALLEN LASSEN');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 120 }), onStop: () => paint() });
  ui.bar.append(bet.el, rowSel, riskSel, el('div.gx__actions', goBtn, auto.el));

  const tone = (m) => (m >= 10 ? 'hot' : m >= 2 ? 'warm' : m >= 1 ? 'mid' : 'cold');
  function build() {
    wrap.style.setProperty('--rows', rows);
    board.replaceChildren(ballLayer, ...Array.from({ length: rows }, (_, r) => el('div.prow', { style: { '--r': r, '--n': r + 3 } }, Array.from({ length: r + 3 }, () => el('i.peg')))));
    const tab = L.TABLES[rows][risk];
    slots.style.setProperty('--n', tab.length);
    slots.replaceChildren(...tab.map((m) => el(`div.pslot.is-${tone(m)}`, String(m).replace('.', ','))));
  }

  function paint() {
    goBtn.disabled = busy || auto.running;
    auto.disable(busy);
    bet.lock(busy || auto.running);
    rowSel.lock(busy || auto.running);
    riskSel.lock(busy || auto.running);
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive) return null;
    const b = bet.value;
    const { path, slot } = L.drop(rows);
    const m = L.TABLES[rows][risk][slot];
    const payout = pay(b, m);
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    paint();
    const ball = el('i.pball');
    ballLayer.append(ball);
    const fast = auto.running || calm();
    const stepMs = fast ? 45 : 95;
    // Position: x in Einheiten der Stift-Abstände von der Mitte, y in Reihen
    let x = 0;
    ball.style.setProperty('--x', 0);
    ball.style.setProperty('--y', -0.6);
    ball.style.setProperty('--ms', `${stepMs}ms`);
    await sleep(20);
    for (let r = 0; r < rows; r++) {
      x += path[r] ? 0.5 : -0.5;
      ball.style.setProperty('--x', x);
      ball.style.setProperty('--y', r + 0.5);
      if (!fast || r % 3 === 0) sfx.ballTick();
      await sleep(stepMs);
    }
    ball.style.setProperty('--y', rows + 0.4);
    await sleep(stepMs);
    const sEl = slots.children[slot];
    sEl.classList.remove('is-hit');
    void sEl.offsetWidth;
    sEl.classList.add('is-hit');
    ball.remove();
    hist.add(multText(m, m < 10 ? 1 : 0), `is-${tone(m)}`);
    const edge = slot === 0 || slot === rows;
    const r = keep.end(payout, { plinkoEdge: edge ? 1 : 0 });
    ui.say(m >= 1 ? [el('b', `${multText(m, m < 10 ? 1 : 0)} `), `· ${fmt(payout)} Chips`] : `${multText(m, 1)} · ${fmt(payout)} Chips zurück`, m > 1 ? 'win' : m < 1 ? 'lose' : '');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: fast && m < 10 });
    busy = false;
    if (alive) paint();
    return m;
  }

  build();
  paint();
  ui.say('Lass die Kugel fallen!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
