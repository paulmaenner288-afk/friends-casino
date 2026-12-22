// Börse: Live-Chart mit ausgedachten Aktien. Tipp „steigt“ oder „fällt“, Laufzeit wählen –
// am Ende entscheidet der Schlusskurs gegenüber dem Einstieg.

import { el, fmt } from '../util.js';
import * as L from './stocks-logic.js';
import { pay } from './odds.js';
import { shell, betBox, keeper, present, choice, affordHint, historyStrip, sfx, toast } from './kit.js';
import * as st from '../state.js';

const PREF = 'friendsCasino.stocks';
const KEEP = 600; // so viele Kurse merkt sich der Chart je Aktie
const GREEN = '#39ff88';
const RED = '#ff3864';
const GOLD = '#ffd23f';

const priceText = (p) => p.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctText = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

export function mount(root) {
  const pref = (() => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } })();
  let stockId = L.stockById(pref.stock).id;
  let secs = L.DURATIONS.includes(pref.secs) ? pref.secs : 30;
  let mode = pref.mode === 'line' ? 'line' : 'candles';
  let alive = true;
  let run = null; // laufende Runde
  const keep = keeper('stocks');

  // Je Aktie: Kursverlauf und Markt (nur Optik zwischen den Runden).
  const books = {};
  const book = (id) => {
    if (!books[id]) {
      const s = L.stockById(id);
      const prices = L.history(s, 300);
      books[id] = { s, prices, m: L.market(s, prices[prices.length - 1]), news: null, open: prices[0] };
    }
    return books[id];
  };

  const ui = shell(root, {
    key: 'stocks', title: 'Börse', sub: 'Steigt der Kurs oder fällt er? Tipp abgeben und mitfiebern',
    rules: [
      `Du tippst, ob der Kurs am Ende der Laufzeit über (steigt) oder unter (fällt) deinem Einstiegskurs liegt. Richtig zahlt ${String(L.MULT).replace('.', ',')}× deinen Einsatz.`,
      'Die Richtung wird beim Start fair ausgelost: 50 % steigt, 50 % fällt – egal welche Aktie, Laufzeit oder Richtung du wählst.',
      `Auszahlungsquote: 50 % × ${String(L.MULT).replace('.', ',')} = 97 %.`,
      'Der Kursverlauf mit Trends, Schwankungen und Nachrichten wird danach passend erzeugt und zeigt das Ergebnis nur. Schluss- und Einstiegskurs sind nie gleich.',
      'Alle Firmen sind ausgedacht. Verlässt du die Seite während einer Runde, wird sie sofort mit dem ausgelosten Ergebnis abgerechnet.',
    ],
  });

  // ---------------------------------------------------------------- Bühne
  const tabs = el('div.stx-tabs', { role: 'tablist', 'aria-label': 'Aktie wählen' });
  const canvas = el('canvas.stx-canvas', { 'aria-hidden': 'true' });
  const name = el('div.stx-name');
  const price = el('div.stx-price');
  const change = el('div.stx-change');
  const countdown = el('div.stx-count');
  const news = el('div.stx-news', { 'aria-live': 'polite' });
  const modeBtn = el('button.chip-btn.stx-mode', { type: 'button', onclick: () => { mode = mode === 'line' ? 'candles' : 'line'; savePref(); paint(); draw(); } });
  const fastBtn = el('button.chip-btn.stx-fast', { type: 'button', hidden: true, onclick: () => { if (run) { run.speed = run.speed > 1 ? 1 : 8; fastBtn.classList.toggle('is-on', run.speed > 1); } } }, el('span', '⏩'), el('span.stx-lbl', ' Vorspulen'));
  const chart = el('div.stx-chart', canvas,
    el('div.stx-info', name, el('div.stx-quote', price, change)),
    countdown,
    el('div.stx-tools', fastBtn, modeBtn));
  const hist = historyStrip('Letzte Runden');
  ui.stage.append(tabs, chart, news, hist.el);

  // ---------------------------------------------------------------- Bedienleiste
  const bet = betBox('stocks', { onChange: () => paint() });
  const dur = choice(Object.fromEntries(L.DURATIONS.map((d) => [d, `${d} s`])), secs, (v) => { secs = Number(v); savePref(); paint(); }, 'Laufzeit');
  const upBtn = el('button.btn.btn--green.btn--lg.stx-go.stx-go--up', { type: 'button', onclick: () => play('up') });
  const downBtn = el('button.btn.btn--red.btn--lg.stx-go.stx-go--down', { type: 'button', onclick: () => play('down') });
  ui.bar.append(bet.el, dur, el('div.gx__actions.stx-actions', upBtn, downBtn));

  function savePref() { localStorage.setItem(PREF, JSON.stringify({ stock: stockId, secs, mode })); }

  function paintTabs() {
    tabs.replaceChildren(...L.STOCKS.map((s) => {
      const b = book(s.id);
      const last = b.prices[b.prices.length - 1];
      const ch = L.changePct(b.open, last);
      return el(`button.stx-tab${s.id === stockId ? '.is-on' : ''}`, {
        type: 'button', role: 'tab', 'aria-selected': String(s.id === stockId), disabled: !!run && s.id !== stockId,
        style: { '--c': s.color },
        onclick: () => { if (run || s.id === stockId) return; sfx.click(); stockId = s.id; savePref(); paint(); draw(); },
      }, el('span.stx-tab__icon', s.icon), el('b', s.sym), el(`small.${ch >= 0 ? 'is-up' : 'is-down'}`, pctText(ch)));
    }));
  }

  function paint() {
    const b = book(stockId);
    const last = b.prices[b.prices.length - 1];
    const win = pay(bet.value, L.MULT);
    paintTabs();
    name.replaceChildren(el('span', b.s.icon), ` ${b.s.name} `, el('small', b.s.sym));
    upBtn.replaceChildren('▲ STEIGT', el('small', run ? (run.tip === 'up' ? 'dein Tipp' : '') : `Gewinn ${fmt(win)}`));
    downBtn.replaceChildren('▼ FÄLLT', el('small', run ? (run.tip === 'down' ? 'dein Tipp' : '') : `Gewinn ${fmt(win)}`));
    upBtn.disabled = !!run;
    downBtn.disabled = !!run;
    upBtn.classList.toggle('is-picked', !!run && run.tip === 'up');
    downBtn.classList.toggle('is-picked', !!run && run.tip === 'down');
    dur.lock(!!run);
    bet.lock(!!run);
    modeBtn.replaceChildren(el('span', mode === 'line' ? '🕯️' : '〰️'), el('span.stx-lbl', mode === 'line' ? ' Kerzen' : ' Linie'));
    modeBtn.title = mode === 'line' ? 'Kerzen-Chart' : 'Linien-Chart';
    fastBtn.hidden = !run || run.done;
    if (!run) quote(last);
    affordHint(ui.hint, bet.value);
  }

  function quote(p) {
    const b = book(stockId);
    price.textContent = priceText(p);
    const base = run ? run.res.entry : b.open;
    const ch = L.changePct(base, p);
    change.className = `stx-change ${ch >= 0 ? 'is-up' : 'is-down'}`;
    change.replaceChildren(pctText(ch), run ? el('span.stx-since', ' seit Einstieg') : '');
  }

  function showNews(n) {
    if (!n) return;
    const b = book(stockId);
    b.news = n;
    news.className = `stx-news ${n.up ? 'is-up' : 'is-down'} is-pop`;
    news.replaceChildren(el('b', '📰 EILMELDUNG '), n.text);
  }

  // ---------------------------------------------------------------- Chart zeichnen
  const ctx = canvas.getContext('2d');
  let W = 0; let H = 0; let dpr = 1;
  let yLo = null; let yHi = null;
  const ro = new ResizeObserver(() => { size(); draw(); });
  ro.observe(chart);
  function size() {
    const r = chart.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(10, r.width); H = Math.max(10, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  function draw(partial = null) {
    if (!W) size();
    const b = book(stockId);
    const P = b.prices;
    const narrow = W < 520;
    const low = H < 140; // wenig Höhe (Handy mit Adressleiste): Name weg (steht im Reiter), mehr Platz für die Kurve
    chart.classList.toggle('is-low', low);
    const padR = narrow ? 58 : 72; const padB = 22; const padT = low ? 38 : narrow ? 62 : 58; const padL = 6;
    const cw = W - padR - padL; const ch = H - padT - padB;
    // Sichtfenster in Kursen
    let from; let to; let now = P.length - 1 + (partial ? partial.f : 0);
    if (run) {
      const n = run.res.ticks.length - 1;
      const span = Math.round(n / 0.58);
      to = run.start + n;
      from = Math.max(0, to - span);
    } else {
      to = P.length - 1 + 12;
      from = Math.max(0, to - 192);
    }
    const span = to - from;
    const per = Math.max(2, Math.round(span / 60));
    const X = (i) => padL + ((i - from) / span) * cw;
    // Preisbereich (weich nachgeführt)
    let lo = Infinity; let hi = -Infinity;
    for (let i = Math.max(0, Math.floor(from)); i < P.length; i++) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
    if (partial) { lo = Math.min(lo, partial.p); hi = Math.max(hi, partial.p); }
    if (run) { lo = Math.min(lo, run.res.entry); hi = Math.max(hi, run.res.entry); }
    const minSpan = b.s.price * b.s.vol * 14;
    if (hi - lo < minSpan) { const c = (hi + lo) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
    const pad = (hi - lo) * 0.14; lo -= pad; hi += pad;
    if (!Number.isFinite(yLo) || !Number.isFinite(yHi)) { yLo = null; yHi = null; }
    if (yLo === null || !partial) { yLo = yLo === null ? lo : yLo + (lo - yLo) * 0.5; yHi = yHi === null ? hi : yHi + (hi - yHi) * 0.5; }
    else { yLo += (lo - yLo) * 0.12; yHi += (hi - yHi) * 0.12; }
    if (lo < yLo) yLo = lo;
    if (hi > yHi) yHi = hi;
    const Y = (p) => padT + (1 - (p - yLo) / (yHi - yLo)) * ch;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = `700 ${narrow ? 10 : 11}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';

    // Gewinn-/Verlustzone während der Runde
    if (run) {
      const x0 = X(run.start); const x1 = X(run.start + run.res.ticks.length - 1); const ye = Y(run.res.entry);
      const good = run.tip === 'up' ? [padT, ye] : [ye, padT + ch];
      const bad = run.tip === 'up' ? [ye, padT + ch] : [padT, ye];
      ctx.fillStyle = 'rgba(57, 255, 136, 0.08)'; ctx.fillRect(x0, good[0], x1 - x0, good[1] - good[0]);
      ctx.fillStyle = 'rgba(255, 56, 100, 0.07)'; ctx.fillRect(x0, bad[0], x1 - x0, bad[1] - bad[0]);
    }

    // Raster + Preisachse
    const step = L.niceStep(yHi - yLo, narrow ? 4 : 5);
    ctx.textAlign = 'left';
    for (let v = Math.ceil(yLo / step) * step; v <= yHi; v += step) {
      const y = Y(v);
      if (y < padT - 2 || y > padT + ch + 2) continue;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, Math.round(y) + 0.5); ctx.lineTo(padL + cw, Math.round(y) + 0.5); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillText(priceText(v), padL + cw + 6, y);
    }
    // Zeitachse (Sekunden)
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const zero = run ? run.start : P.length - 1;
    const tStep = span / L.TICKS_PER_SEC > 70 ? 15 : span / L.TICKS_PER_SEC > 30 ? 10 : 5;
    for (let s = Math.ceil((from - zero) / L.TICKS_PER_SEC / tStep) * tStep; zero + s * L.TICKS_PER_SEC <= to; s += tStep) {
      const x = X(zero + s * L.TICKS_PER_SEC);
      if (x < padL + 14 || x > padL + cw - 10) continue;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, padT); ctx.lineTo(Math.round(x) + 0.5, padT + ch); ctx.stroke();
      ctx.fillStyle = s === 0 ? GOLD : 'rgba(255, 255, 255, 0.5)';
      ctx.fillText(s === 0 ? (run ? 'Start' : 'jetzt') : `${s > 0 ? '+' : '−'}${Math.abs(s)} s`, x, H - 6);
    }

    // Kurs
    const lastIdx = P.length - 1;
    const pts = [];
    for (let i = Math.max(0, Math.floor(from)); i <= lastIdx; i++) pts.push([X(i), Y(P[i])]);
    if (partial) pts.push([X(lastIdx + partial.f), Y(partial.p)]);
    const color = b.s.color;
    if (mode === 'line' || pts.length < 2) {
      const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
      grad.addColorStop(0, `${color}55`); grad.addColorStop(1, `${color}00`);
      ctx.beginPath(); ctx.moveTo(pts[0][0], padT + ch);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(pts[pts.length - 1][0], padT + ch); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
      ctx.shadowColor = color; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
    } else {
      const series = partial ? [...P, partial.p] : P;
      const startC = Math.floor(Math.max(0, from) / per) * per;
      const cs = L.candles(series, per, startC);
      const bw = Math.max(2, (cw / span) * per * 0.62);
      for (const c of cs) {
        const x = X(Math.min(c.i + per / 2 - 0.5, series.length - 1));
        const up = c.c >= c.o;
        ctx.strokeStyle = up ? GREEN : RED; ctx.fillStyle = up ? GREEN : RED;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, Y(c.h)); ctx.lineTo(x, Y(c.l)); ctx.stroke();
        const y0 = Y(Math.max(c.o, c.c)); const y1 = Y(Math.min(c.o, c.c));
        ctx.fillRect(x - bw / 2, y0, bw, Math.max(1.5, y1 - y0));
      }
    }

    // Einstieg und Ziellinie
    if (run) {
      const ye = Y(run.res.entry);
      const x0 = X(run.start); const x1 = X(run.start + run.res.ticks.length - 1);
      ctx.setLineDash([6, 5]); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x0, ye); ctx.lineTo(padL + cw, ye); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath(); ctx.moveTo(x1, padT - 6); ctx.lineTo(x1, padT + ch); ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
      if (!low) ctx.fillText('🏁 Ende', Math.min(x1, padL + cw - 24), padT - 10);
      tag(padL + cw, ye, priceText(run.res.entry), GOLD, '#3a1600');
    }
    // Aktueller Kurs: Punkt + Marke an der Achse
    const [lx, ly] = pts[pts.length - 1];
    const cur = partial ? partial.p : P[lastIdx];
    const good = run ? (run.tip === 'up' ? cur > run.res.entry : cur < run.res.entry) : null;
    const dot = run ? (good ? GREEN : RED) : color;
    ctx.fillStyle = dot; ctx.shadowColor = dot; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = `${dot}88`; ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(padL + cw, ly); ctx.stroke(); ctx.setLineDash([]);
    tag(padL + cw, ly, priceText(cur), dot, '#08020f');

    function tag(x, y, text, bg, fg) {
      ctx.font = `800 ${narrow ? 10 : 11}px system-ui, sans-serif`;
      const w = Math.min(padR - 2, ctx.measureText(text).width + 10);
      ctx.fillStyle = bg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + 2, y - 9, w, 18, 5); else ctx.rect(x + 2, y - 9, w, 18);
      ctx.fill();
      ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x + 7, y + 0.5);
    }
  }

  // ---------------------------------------------------------------- Leerlauf: Kurse ticken weiter
  let idleT = 0;
  const idle = setInterval(() => {
    if (!alive || run || document.hidden) return;
    for (const s of L.STOCKS) {
      const b = book(s.id);
      const { p, news: n } = b.m.step();
      b.prices.push(p);
      if (b.prices.length > KEEP) b.prices.splice(0, b.prices.length - KEEP);
      if (n && s.id === stockId) showNews(n);
    }
    idleT++;
    quote(book(stockId).prices.at(-1));
    if (idleT % 4 === 0) paintTabs();
    draw();
  }, L.TICK_MS);

  // ---------------------------------------------------------------- Runde
  async function play(tip) {
    if (run || !alive) return;
    const b = book(stockId);
    const stake = bet.value;
    const res = L.play(b.s, secs, b.prices.at(-1));
    const win = L.wins(tip, res);
    const payout = win ? pay(stake, L.MULT) : 0;
    const extra = win ? { stockWins: 1, ...(secs >= 60 ? { stockLong: 1 } : {}) } : {};
    if (!keep.begin(stake, payout, extra)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    const step = st.streakStep('stocks', win ? 1 : -1);
    ui.offer.dismiss();
    sfx.spinStart();
    b.prices[b.prices.length - 1] = res.entry;
    run = { tip, res, start: b.prices.length - 1, speed: 1, done: false, shown: 0 };
    fastBtn.classList.remove('is-on');
    ui.say([el('b', tip === 'up' ? '▲ Steigt' : '▼ Fällt'), ` – Einstieg bei ${priceText(res.entry)}. Noch ${secs} Sekunden …`]);
    paint();
    const n = res.ticks.length - 1;
    await new Promise((resolve) => {
      let pos = 0; let lastT = performance.now();
      const frame = (t) => {
        if (!alive) { resolve(); return; }
        // rAF-Zeitstempel kann knapp vor performance.now() liegen → nie rückwärts laufen.
        pos = Math.min(n, pos + Math.max(0, (t - lastT) / L.TICK_MS) * run.speed);
        lastT = Math.max(lastT, t);
        const whole = Math.floor(pos);
        while (run.shown < whole) {
          run.shown++;
          b.prices.push(res.ticks[run.shown]);
          const hit = res.news.find((x) => x.i === run.shown);
          if (hit) showNews(hit);
          if (run.shown % 4 === 0 && run.speed === 1) sfx.tick();
        }
        const f = pos - whole;
        const p = whole < n ? res.ticks[whole] + (res.ticks[whole + 1] - res.ticks[whole]) * f : res.ticks[n];
        quote(p);
        const left = Math.max(0, Math.ceil((n - pos) / L.TICKS_PER_SEC));
        countdown.textContent = left > 0 ? `noch ${left} s` : 'Schluss!';
        countdown.className = `stx-count is-on${left <= 3 ? ' is-hot' : ''}`;
        draw(whole < n ? { f, p } : null);
        if (whole >= n) resolve(); else requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    if (!alive) return;
    run.done = true;
    if (b.prices.length > KEEP) { const cut = b.prices.length - KEEP; b.prices.splice(0, cut); run.start -= cut; }
    b.m.p = res.exit;
    const diff = L.changePct(res.entry, res.exit);
    const r = keep.end(payout, extra);
    ui.streak.show(step);
    hist.add(`${res.up ? '▲' : '▼'} ${pctText(diff)}`, win ? 'is-win' : 'is-lose');
    countdown.textContent = win ? 'Richtig!' : 'Daneben';
    countdown.className = `stx-count is-on ${win ? 'is-win' : 'is-lose'}`;
    ui.say(win
      ? [el('b', 'Richtig getippt! '), `Einstieg ${priceText(res.entry)} → Schluss ${priceText(res.exit)} (${pctText(diff)}). Du gewinnst ${fmt(payout)} Chips.`]
      : [el('b', 'Leider daneben. '), `Einstieg ${priceText(res.entry)} → Schluss ${priceText(res.exit)} (${pctText(diff)}).`], win ? 'win' : 'lose');
    draw();
    await present(r, { offer: ui.offer, say: ui.say });
    await new Promise((done) => setTimeout(done, 700));
    if (!alive) return;
    run = null;
    countdown.className = 'stx-count';
    paint();
    draw();
  }

  paint();
  requestAnimationFrame(() => { size(); draw(); });
  ui.say('Aktie wählen, Laufzeit einstellen – dann tippen: steigt oder fällt der Kurs?');
  return () => { alive = false; clearInterval(idle); ro.disconnect(); keep.flush(); ui.offer.dismiss(); ui.streak.destroy(); };
}
