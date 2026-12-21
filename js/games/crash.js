// Crash: Der Multiplikator steigt – steig aus, bevor die Rakete abstürzt.

import { el, fmt, calm } from '../util.js';
import * as L from './crash-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, historyStrip, askNumber, sfx, toast } from './kit.js';

const PREF = 'friendsCasino.crashAuto';
const NS = 'http://www.w3.org/2000/svg';

export function mount(root) {
  let autoOut = Number(localStorage.getItem(PREF)) || 0; // 0 = aus
  let alive = true;
  let flying = null; // { point, bet, t0, done }
  const keep = keeper('crash');
  const ui = shell(root, {
    key: 'crash', title: 'Crash', sub: 'Der Multiplikator steigt – steig rechtzeitig aus!',
    rules: [
      'Vor dem Start steht der Absturzpunkt fest: 0,97 ÷ (1 − Zufallszahl), auf 2 Stellen abgerundet. In 3 % der Runden stürzt die Rakete sofort bei 1,00× ab.',
      'Für jede Ausstiegsgrenze m gilt: Chance = 97 % ÷ m. Die Auszahlungsquote ist 97 %, egal wann du aussteigst.',
      'Steigst du aus, bevor der Absturzpunkt erreicht ist, bekommst du Einsatz × aktueller Multiplikator (abgerundet).',
      'Mit „Auto-Ausstieg“ steigst du automatisch bei deinem Wunsch-Multiplikator aus. Verlässt du die Seite im Flug, wird sofort ausgestiegen.',
      'Höchster Absturzpunkt: 10.000×.',
    ],
  });

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 500');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.classList.add('crash-graph');
  const area = document.createElementNS(NS, 'path');
  area.setAttribute('class', 'crash-area');
  const line = document.createElementNS(NS, 'path');
  line.setAttribute('class', 'crash-line');
  svg.append(area, line);
  const rocket = el('div.crash-rocket', '🚀');
  const big = el('div.crash-big', '1,00×');
  const sub = el('div.crash-sub', 'Bereit');
  const hist = historyStrip('Letzte Abstürze');
  ui.stage.append(el('div.crash-sky', el('div.crash-grid'), svg, rocket, el('div.crash-center', big, sub)), hist.el);

  const bet = betBox('crash', { onChange: () => paint() });
  const autoBtn = el('button.btn.btn--ghost.crash-autoout', {
    type: 'button',
    onclick: async () => {
      if (flying) return;
      const v = await askNumber({ title: 'Auto-Ausstieg bei', value: autoOut || 2, min: 1.01, max: L.CAP, hint: 'Leer lassen geht nicht – zum Abschalten den Knopf „Aus“ nutzen.' });
      if (v) { autoOut = v; localStorage.setItem(PREF, v); paint(); }
    },
  });
  const autoOff = el('button.chip-btn', { type: 'button', onclick: () => { if (flying) return; autoOut = 0; localStorage.setItem(PREF, 0); paint(); } }, 'Aus');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (flying ? cashOut() : play()) }, 'START');
  const auto = autoButton({
    onStart: () => {
      if (!autoOut) { autoOut = 2; localStorage.setItem(PREF, 2); toast('Für das Auto-Spiel ist der Auto-Ausstieg jetzt bei 2,00×.', 'info'); }
      autoLoop(auto, play, { alive: () => alive, pause: 900 });
    },
    onStop: () => paint(),
  });
  ui.bar.append(bet.el, el('div.control-group', el('span.control-label', 'Auto-Ausstieg'), el('div.crash-auto', autoBtn, autoOff)), el('div.gx__actions', goBtn, auto.el));

  function paint() {
    autoBtn.replaceChildren(autoOut ? el('b', multText(autoOut)) : el('b', 'aus'), autoOut ? el('small', `Gewinn ${fmt(pay(bet.value, autoOut))}`) : el('small', 'manuell aussteigen'));
    autoBtn.disabled = !!flying || auto.running;
    autoOff.disabled = !!flying || auto.running || !autoOut;
    goBtn.classList.toggle('btn--green', !!flying);
    goBtn.classList.toggle('btn--gold', !flying);
    goBtn.replaceChildren(flying ? 'AUSSTEIGEN' : 'START', flying ? el('small', fmt(pay(flying.bet, L.multAt(performance.now() - flying.t0)))) : '');
    goBtn.disabled = (!flying && auto.running) || (flying && flying.done);
    auto.disable(!!flying);
    bet.lock(!!flying || auto.running);
    affordHint(ui.hint, bet.value);
  }

  function drawCurve(t) {
    // x: Zeit (bis 10 s, danach mitscrollend), y: Multiplikator (logarithmisch)
    const span = Math.max(8000, t * 1.1);
    const mNow = Math.exp(t * L.GROWTH);
    const yMax = Math.max(2, mNow * 1.25);
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const tt = (t * i) / 40;
      const m = Math.exp(tt * L.GROWTH);
      const x = (tt / span) * 1000;
      const y = 500 - ((m - 1) / (yMax - 1)) * 470;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    line.setAttribute('d', `M${pts.join(' L')}`);
    area.setAttribute('d', `M0,500 L${pts.join(' L')} L${((t / span) * 1000).toFixed(1)},500 Z`);
    const last = pts[pts.length - 1].split(',').map(Number);
    rocket.style.left = `${last[0] / 10}%`;
    rocket.style.top = `${last[1] / 5}%`;
  }

  let finish = null;
  function play() {
    if (flying || !alive) return Promise.resolve(null);
    const b = bet.value;
    const point = L.crashPoint();
    const willAuto = autoOut && point >= autoOut;
    if (!keep.begin(b, willAuto ? pay(b, autoOut) : 0)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return Promise.resolve(null); }
    ui.offer.dismiss();
    flying = { point, bet: b, t0: performance.now(), done: false, target: autoOut, lastSave: 0 };
    ui.stage.querySelector('.crash-sky').className = 'crash-sky is-flying';
    sub.textContent = 'Im Flug …';
    big.className = 'crash-big';
    sfx.spinStart();
    paint();
    return new Promise((resolve) => {
      finish = resolve;
      const step = (now) => {
        if (!flying || flying.done) return;
        const t = now - flying.t0;
        const m = L.multAt(t);
        if (m >= flying.point) { crashed(); return; }
        if (flying.target && m >= flying.target) { cashOut(flying.target); return; }
        big.textContent = multText(m);
        drawCurve(t);
        if (now - flying.lastSave > 1000) {
          flying.lastSave = now;
          keep.fallback(pay(flying.bet, flying.target && flying.point >= flying.target ? flying.target : m));
        }
        goBtn.lastChild.textContent = fmt(pay(flying.bet, m));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  async function cashOut(at) {
    if (!flying || flying.done) return;
    const t = performance.now() - flying.t0;
    const m = at || Math.min(L.multAt(t), flying.point);
    if (m >= flying.point && !at) { crashed(); return; }
    const f = flying;
    f.done = true;
    const payout = pay(f.bet, m);
    sfx.coin();
    big.textContent = multText(m);
    big.className = 'crash-big is-win';
    sub.textContent = `Ausgestiegen bei ${multText(m)} · Absturz bei ${multText(f.point)}`;
    ui.stage.querySelector('.crash-sky').className = 'crash-sky is-out';
    hist.add(multText(f.point), f.point >= 2 ? 'is-win' : 'is-lose');
    const r = keep.end(payout, { crashHigh: m >= 10 ? 1 : 0 });
    ui.say([el('b', `${multText(m)}! `), `Du nimmst ${fmt(payout)} Chips mit.`], 'win');
    flying = null;
    paint();
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: auto.running });
    if (finish) { const fn = finish; finish = null; fn(m); }
  }

  async function crashed() {
    const f = flying;
    f.done = true;
    big.textContent = multText(f.point);
    big.className = 'crash-big is-lose';
    sub.textContent = `💥 Abgestürzt bei ${multText(f.point)}`;
    ui.stage.querySelector('.crash-sky').className = 'crash-sky is-crashed';
    sfx.lose();
    hist.add(multText(f.point), 'is-lose');
    const r = keep.end(0, {});
    ui.say(`Abgestürzt bei ${multText(f.point)} – zu spät.`, 'lose');
    flying = null;
    paint();
    await present(r, { quiet: true });
    if (!calm()) drawCurve(L.timeFor(f.point));
    if (finish) { const fn = finish; finish = null; fn(0); }
  }

  drawCurve(0);
  paint();
  ui.say('Starte die Rakete und steig rechtzeitig aus!');
  return {
    guard: () => (flying ? 'Die Rakete fliegt noch. Wenn du gehst, steigst du sofort aus.' : null),
    unmount: () => {
      alive = false;
      auto.stop();
      if (flying && !flying.done) {
        const m = Math.min(L.multAt(performance.now() - flying.t0), flying.point);
        const f = flying;
        f.done = true;
        flying = null;
        if (m < f.point) { const r = keep.end(pay(f.bet, f.target && m >= f.target ? f.target : m), {}, { hold: false }); if (r && r.payout) toast(`Crash: Beim Verlassen ausgestiegen – ${fmt(r.payout)} Chips.`, 'info'); }
        else keep.end(0, {}, { hold: false });
      }
      keep.flush();
      ui.offer.dismiss();
    },
  };
}
