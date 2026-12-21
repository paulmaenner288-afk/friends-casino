// Pferderennen: Setz auf ein oder mehrere Pferde – die Quote steht vor dem Start fest.

import { el, fmt, sleep, calm } from '../util.js';
import { random } from '../rng.js';
import * as st from '../state.js';
import * as L from './horses-logic.js';
import { shell, keeper, present, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';

export function mount(root) {
  let busy = false;
  let alive = true;
  const keep = keeper('horses');
  const ui = shell(root, {
    key: 'horses', title: 'Pferderennen', sub: '7 Pferde, feste Quoten – wer läuft zuerst durchs Ziel?',
    rules: [
      'Jedes Pferd gewinnt mit seiner festen Chance; die Quote zahlt so viel, wie auf dem Feld steht (Einsatz inklusive).',
      ...L.HORSES.map((h) => `${h.name}: Chance ${h.w} %, zahlt ×${h.mult} → Quote ${Math.round(L.rtp(h) * 100)} %`),
      'Du kannst auf mehrere Pferde gleichzeitig setzen. Der Sieger steht beim Start fest – das Rennen zeigt ihn nur.',
    ],
  });
  const lanes = L.HORSES.map((h) => {
    const horse = el('span.horse', { style: { '--c': h.color } }, el('span.horse__body', '🏇'), el('b.horse__no', String(h.id + 1)));
    const lane = el('div.hlane', el('span.hlane__name', h.name), el('div.hlane__run', horse), el('span.hlane__place'));
    return { lane, horse };
  });
  const hist = historyStrip('Letzte Sieger');
  ui.stage.append(el('div.track', el('div.track__finish'), lanes.map((l) => l.lane)), hist.el);

  const board = betBoard('horses', L.HORSES.map((h) => ({ key: `h${h.id}`, label: `${h.id + 1} ${h.name}`, node: () => el('span', el('b.hnum', String(h.id + 1)), el('span.hname', ` ${h.name}`)), sub: `×${h.mult}`, style: { '--c': h.color } })), { cls: 'bboard--horses', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => race() }, 'START');
  ui.bar.append(board.el, el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    goBtn.disabled = busy || board.total <= 0 || board.total > st.chips();
    board.lock(busy);
    affordHint(ui.hint, 10);
  }

  async function race() {
    if (busy) return;
    const bets = { ...board.bets };
    const total = board.total;
    const order = L.race();
    const winner = order[0];
    const h = L.HORSES[winner];
    const payout = (bets[`h${winner}`] || 0) * h.mult;
    if (!keep.begin(total, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    paint();
    lanes.forEach((l) => { l.horse.style.setProperty('--p', 0); l.lane.classList.remove('is-win'); l.lane.querySelector('.hlane__place').textContent = ''; });
    // Zielzeiten: Sieger zuerst, die anderen danach
    const dur = calm() ? 800 : 5200;
    const finish = {};
    order.forEach((id, i) => { finish[id] = dur * (1 + i * 0.035 + (i ? random() * 0.02 : 0)); });
    const marks = {};
    for (const hh of L.HORSES) {
      // 6 Zwischenzeiten mit Tempowechseln, streng steigend
      const pts = [0];
      for (let k = 1; k < 6; k++) pts.push(Math.min(0.97, pts[k - 1] + (0.6 + random() * 0.8) / 6));
      pts.push(1);
      marks[hh.id] = pts;
    }
    sfx.whoosh();
    const t0 = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = now - t0;
        let all = true;
        for (const hh of L.HORSES) {
          const k = Math.min(1, t / finish[hh.id]);
          if (k < 1) all = false;
          const pts = marks[hh.id];
          const seg = Math.min(5, Math.floor(k * 6));
          const f = k * 6 - seg;
          const p = seg >= 6 ? 1 : pts[seg] + (pts[seg + 1] - pts[seg]) * f;
          lanes[hh.id].horse.style.setProperty('--p', p);
        }
        if (!all && alive) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    order.forEach((id, i) => { lanes[id].lane.querySelector('.hlane__place').textContent = `${i + 1}.`; });
    lanes[winner].lane.classList.add('is-win');
    board.mark([`h${winner}`]);
    hist.add(String(winner + 1), 'is-win');
    const r = keep.end(payout, { horseLong: payout && h.mult >= 48 ? 1 : 0 });
    ui.say(payout ? [el('b', `${h.name} gewinnt! `), `+${fmt(payout)} Chips`] : `${h.name} gewinnt – diesmal nicht dein Pferd.`, payout ? 'win' : 'lose');
    await present(r, { offer: ui.offer, say: ui.say });
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say('Setz Jetons auf deine Pferde und starte das Rennen!');
  return () => { alive = false; keep.flush(); ui.offer.dismiss(); };
}
