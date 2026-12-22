// Keno: bis zu 10 Zahlen aus 40 wählen, 10 werden gezogen.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import { shuffle } from '../rng.js';
import * as L from './keno-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.kenoPicks';

export function mount(root) {
  let picks = (() => { try { return JSON.parse(localStorage.getItem(PREF) || '[]').filter((n) => n >= 1 && n <= L.NUMBERS).slice(0, L.MAX_PICKS); } catch { return []; } })();
  let alive = true;
  let busy = false;
  const keep = keeper('keno');
  const ui = shell(root, {
    key: 'keno', title: 'Keno', sub: 'Wähle bis zu 10 Zahlen – 10 von 40 werden gezogen',
    rules: [
      'Wähle 1 bis 10 Zahlen von 1 bis 40. Dann werden 10 Zahlen gezogen (ohne Zurücklegen).',
      'Der Gewinn hängt davon ab, wie viele deiner Zahlen gezogen wurden. Die Tabelle zeigt den Faktor (Einsatz inklusive).',
      ...Array.from({ length: 10 }, (_, i) => `${i + 1} ${i ? 'Zahlen' : 'Zahl'}: ${Object.entries(L.PAYS[i + 1]).map(([h, m]) => `${h} Treffer ×${String(m).replace('.', ',')}`).join(', ')} · Quote ${String((L.rtp(i + 1) * 100).toFixed(2)).replace('.', ',')} %`),
    ],
  });
  const grid = el('div.keno-grid', Array.from({ length: L.NUMBERS }, (_, i) => el('button.kcell', { type: 'button', 'data-n': i + 1, onclick: () => toggle(i + 1) }, String(i + 1))));
  const cells = [...grid.children];
  const pays = el('div.keno-pays');
  ui.stage.append(el('div.keno-wrap', grid, pays));

  const bet = betBox('keno', { onChange: () => paint() });
  const quickBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (busy) return; const n = picks.length || 5; picks = shuffle(Array.from({ length: L.NUMBERS }, (_, i) => i + 1)).slice(0, n); save(); clearDraw(); paint(); sfx.chips(); } }, '🎲 Zufall');
  const clearBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (busy) return; picks = []; save(); clearDraw(); paint(); } }, '✕ Leeren');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'ZIEHEN');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 700 }), onStop: () => paint() });
  ui.bar.append(bet.el, el('div.gx__tools', quickBtn, clearBtn), el('div.gx__actions', goBtn, auto.el));

  const save = () => localStorage.setItem(PREF, JSON.stringify(picks));
  function toggle(n) {
    if (busy || auto.running) return;
    clearDraw();
    if (picks.includes(n)) picks = picks.filter((x) => x !== n);
    else if (picks.length < L.MAX_PICKS) picks.push(n);
    else { sfx.error(); toast('Höchstens 10 Zahlen.', 'warn'); return; }
    sfx.click();
    save();
    paint();
  }
  function clearDraw() { cells.forEach((c) => c.classList.remove('is-drawn', 'is-hit')); }

  function paint(hitCount = -1) {
    cells.forEach((c) => c.classList.toggle('is-pick', picks.includes(Number(c.dataset.n))));
    const p = picks.length;
    pays.replaceChildren(p
      ? el('div.keno-pays__list', el('small', `${p} ${p === 1 ? 'Zahl' : 'Zahlen'} · Treffer → Faktor`),
        ...Object.entries(L.PAYS[p]).map(([h, m]) => el(`span.keno-pay${Number(h) === hitCount ? '.is-on' : ''}`, el('b', `${h}×`), multText(m, m < 10 ? 1 : 0))))
      : el('p.keno-pays__empty', 'Tippe auf bis zu 10 Zahlen.'));
    goBtn.disabled = busy || auto.running || !p;
    quickBtn.disabled = busy || auto.running;
    clearBtn.disabled = busy || auto.running;
    auto.disable(busy || !p);
    bet.lock(busy || auto.running);
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive || !picks.length) return null;
    const b = bet.value;
    const drawn = L.draw();
    const h = L.hits(picks, drawn);
    const m = L.multFor(picks.length, h);
    const payout = pay(b, m);
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    clearDraw();
    paint();
    const fast = auto.running || calm();
    for (const n of drawn) {
      const c = cells[n - 1];
      c.classList.add('is-drawn');
      if (picks.includes(n)) { c.classList.add('is-hit'); sfx.chip(); } else sfx.tick();
      await sleep(fast ? 40 : 160);
    }
    st.note('keno', 'hit', h);
    const r = keep.end(payout, { kenoBig: m >= 100 ? 1 : 0 });
    paint(h);
    ui.say(m ? [el('b', `${h} Treffer! `), `${multText(m, m < 10 ? 1 : 0)} · ${fmt(payout)} Chips`] : `${h} ${h === 1 ? 'Treffer' : 'Treffer'} – kein Gewinn.`, m > 1 ? 'win' : m ? '' : 'lose');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: fast && m < 10 });
    busy = false;
    if (alive) paint(h);
    return m;
  }

  paint();
  ui.say('Wähle deine Zahlen und ziehe!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
