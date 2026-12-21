// Glücksrad (Money Wheel): 50 Felder – setz auf die Zahl, die das Rad anzeigt.

import { el, fmt, sleep, calm } from '../util.js';
import * as L from './wheel-logic.js';
import { pctText } from './odds.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

const NS = 'http://www.w3.org/2000/svg';
const label = (k) => (k === 'bust' ? '✕' : `${L.KIND[k].mult}`);

export function mount(root) {
  let busy = false;
  let alive = true;
  let angle = 0;
  const keep = keeper('wheel');
  const ui = shell(root, {
    key: 'wheel', title: 'Glücksrad', sub: '50 Felder – die Zahl zeigt, wie viel sie zahlt',
    rules: [
      'Das Rad hat 50 gleich große Felder. Setz auf eine Zahl: Bleibt der Zeiger darauf stehen, bekommst du Einsatz × Zahl.',
      ...L.KINDS.filter((k) => k.mult).map((k) => `×${k.mult}: ${k.count} Felder → Chance ${pctText(k.count / 50, 0)}, Quote ${pctText(L.rtp(k.key), 0)}`),
      'Auf den 2 Pech-Feldern (✕) verlieren alle Wetten.',
    ],
  });
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-110 -110 220 220');
  svg.classList.add('mwheel');
  const rot = document.createElementNS(NS, 'g');
  rot.classList.add('mwheel__rot');
  const seg = 360 / L.SEGMENTS;
  L.WHEEL.forEach((k, i) => {
    const a0 = ((i * seg - 90 - seg / 2) * Math.PI) / 180;
    const a1 = (((i + 1) * seg - 90 - seg / 2) * Math.PI) / 180;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', `M0,0 L${100 * Math.cos(a0)},${100 * Math.sin(a0)} A100,100 0 0,1 ${100 * Math.cos(a1)},${100 * Math.sin(a1)} Z`);
    p.setAttribute('fill', L.KIND[k].color);
    p.setAttribute('class', `mwheel__seg mwheel__seg--${k}`);
    rot.append(p);
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('transform', `rotate(${i * seg}) translate(0,-82) rotate(0)`);
    t.setAttribute('class', `mwheel__txt${k === 'bust' ? ' is-bust' : ''}`);
    t.textContent = label(k);
    rot.append(t);
  });
  const hub = document.createElementNS(NS, 'circle');
  hub.setAttribute('r', '22');
  hub.setAttribute('class', 'mwheel__hub');
  svg.append(rot, hub);
  const hist = historyStrip('Letzte Felder');
  ui.stage.append(el('div.mwheel-wrap', el('div.mwheel-pointer'), svg, el('div.mwheel-lights')), hist.el);

  const board = betBoard('wheel', L.KINDS.filter((k) => k.mult).map((k) => ({ key: k.key, label: `×${k.mult}`, sub: `${k.count} Felder`, style: { '--c': k.color }, cls: 'mw-field' })), { cls: 'bboard--wheel', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => spin() }, 'DREHEN');
  ui.bar.append(board.el, el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    goBtn.disabled = busy || board.total <= 0;
    board.lock(busy);
    affordHint(ui.hint, 10);
  }

  async function spin() {
    if (busy || board.total <= 0) return;
    const i = L.spin();
    const k = L.WHEEL[i];
    const payout = (board.bets[k] || 0) * L.KIND[k].mult;
    if (!keep.begin(board.total, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    paint();
    const target = -i * seg;
    const turns = calm() ? 1 : 5;
    const cur = ((angle % 360) + 360) % 360;
    const delta = ((((target - cur) % 360) + 360) % 360) + 360 * turns + (Math.random() - 0.5) * seg * 0.7;
    angle += delta;
    rot.style.transition = `transform ${calm() ? 0.4 : 4.2}s cubic-bezier(0.15, 0.85, 0.2, 1)`;
    rot.style.transform = `rotate(${angle}deg)`;
    sfx.spinStart();
    const t0 = performance.now();
    const ticks = setInterval(() => { if (performance.now() - t0 < 3800) sfx.tick(); }, 140);
    await sleep(calm() ? 450 : 4300);
    clearInterval(ticks);
    board.mark([k]);
    hist.add(label(k), k === 'bust' ? 'is-lose' : L.KIND[k].mult >= 16 ? 'is-win' : '');
    const r = keep.end(payout, { wheelTop: payout && k === 'x48' ? 1 : 0 });
    ui.say(k === 'bust' ? 'Pech-Feld ✕ – alle Wetten verlieren.' : payout ? [el('b', `×${L.KIND[k].mult}! `), `${fmt(payout)} Chips`] : `Das Rad zeigt ×${L.KIND[k].mult}.`, payout ? 'win' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz auf eine Zahl und dreh das Rad!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
