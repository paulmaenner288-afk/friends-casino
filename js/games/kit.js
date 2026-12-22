// Baukasten für die Tisch- und Schnellspiele: Seitenaufbau in Bildschirmhöhe, Einsatz, Auto-Spiel,
// Abrechnung (auch beim Verlassen und nach dem Neuladen) und Wett-Tableau mit Jetons.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { betSelector, chipRack, chipToken, gameHeader, savedBet, chipIcon, modal } from '../ui.js';
import { toast, celebrate, confetti } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerSpot, gambleText } from '../gamble.js';
import { STREAKS } from '../streaks-logic.js';
import { streakPanel } from '../streaks.js';

export const BETS = [10, 50, 100, 500, 1000, 5000];
export const CHIPS = [10, 50, 100, 500, 1000];

/**
 * Spielseite aufbauen. → { stage, bar, msg, say(text, tone), offer, hint, root, streak }
 * streak: Serien-Leiste über dem Spielfeld (nur bei Spielen mit Serie, sonst null).
 * Spielfeld und Aktionsleiste passen zusammen in die Bildschirmhöhe; die Regeln stehen darunter.
 */
export function shell(root, { key, title, sub, rules = [], extra }) {
  root.classList.add('view--fit');
  const stage = el(`div.gx__stage.gx-stage--${key}`);
  const msg = el('div.gx__msg', { 'aria-live': 'polite' });
  const offer = offerSpot(key);
  const hint = el('div.gx__hint');
  const bar = el('div.gx__bar');
  const g = st.GAMES[key];
  const streak = STREAKS[key] ? streakPanel(key) : null;
  root.append(
    gameHeader(title, sub, extra),
    el(`div.gx.gx--${key}`, streak && streak.el, stage, el('div.gx__under', msg, offer.el, hint), bar),
    rules.length ? el('details.paytable.gx__rules', el('summary', `📋 Regeln & Quoten – ${g ? g.name : title}`), el('ul.rules-list', rules.map((r) => el('li', r)))) : null,
  );
  const say = (text, tone = '') => {
    msg.className = `gx__msg${tone ? ` is-${tone}` : ''}`;
    msg.replaceChildren(...(Array.isArray(text) ? text : [text]));
  };
  return { stage, bar, msg, say, offer, hint, root, streak };
}

/** Einsatz-Auswahl mit festen Stufen und eigenem Betrag (bis zum Limit des Spiels). */
export function betBox(key, { values = BETS, label = 'Einsatz', def = 100, onChange } = {}) {
  const storeKey = `friendsCasino.bet.${key}`;
  const max = st.maxBet(key);
  let value = savedBet(storeKey, values, def, max);
  const sel = betSelector(values, value, (v) => {
    value = v;
    localStorage.setItem(storeKey, v);
    if (onChange) onChange(v);
  }, label, { max });
  const node = el('div.control-group.gx__bet', el('span.control-label', label), sel);
  return {
    el: node,
    get value() { return value; },
    set(v) { value = v; sel.set(v); localStorage.setItem(storeKey, v); },
    lock(on) { node.classList.toggle('is-locked', !!on); sel.querySelectorAll('button').forEach((b) => { b.disabled = !!on; }); },
  };
}

/** Kleine Auswahl als Knopfreihe (z. B. Schwierigkeit). */
export function choice(options, value, onChange, label) {
  const wrap = el('div.bet-select.gx__choice', { role: 'radiogroup', 'aria-label': label || 'Auswahl' });
  const render = (v) => {
    wrap.replaceChildren(...Object.entries(options).map(([k, text]) => {
      const b = el(`button.bet-select__btn${String(k) === String(v) ? '.is-active' : ''}`, {
        type: 'button', role: 'radio', 'aria-checked': String(String(k) === String(v)),
        onclick: () => { sfx.click(); value = k; render(k); onChange(k); },
      }, text);
      return b;
    }));
  };
  render(value);
  const node = label ? el('div.control-group', el('span.control-label', label), wrap) : wrap;
  node.set = render;
  node.lock = (on) => wrap.querySelectorAll('button').forEach((b) => { b.disabled = !!on; });
  return node;
}

// ---------------------------------------------------------------- Auto-Spiel

export const AUTO_COUNTS = [10, 25, 50, 100, Infinity];
const AUTO_PREF = 'friendsCasino.autoBig';

/**
 * Auto-Knopf mit Auswahl 10/25/50/100/„bis Stopp“. Läuft das Auto-Spiel, wird er zum Stopp-Knopf.
 * onStart(count) startet die Schleife; next(winMult) zählt herunter und sagt, ob es weitergeht.
 */
export function autoButton({ onStart, onStop, label = 'AUTO', bigAt = 20 } = {}) {
  let left = 0;
  let open = false;
  let bigStop = localStorage.getItem(AUTO_PREF) !== '0';
  const btn = el('button.btn.btn--ghost.btn--sm.auto-btn', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-pressed': 'false' });
  const big = el('input', { type: 'checkbox', checked: bigStop, onchange: (e) => { bigStop = e.target.checked; localStorage.setItem(AUTO_PREF, bigStop ? '1' : '0'); } });
  const menu = el('div.auto-menu', { role: 'menu', hidden: true },
    el('small.auto-menu__title', 'Auto-Spiel'),
    el('div.auto-menu__counts', AUTO_COUNTS.map((n) => el('button.auto-menu__n', {
      type: 'button', role: 'menuitem',
      onclick: (e) => { e.stopPropagation(); close(); start(n); },
    }, n === Infinity ? '∞ bis Stopp' : `${n}×`))),
    el('label.auto-menu__big', big, el('span', `Bei großem Gewinn (ab ${bigAt}×) anhalten`)));
  const wrap = el('div.auto-wrap', btn, menu);
  const paint = () => {
    const on = left > 0;
    btn.classList.toggle('is-running', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.replaceChildren(on ? el('span', '■ STOP') : el('span', `${label} ▾`), on ? el('small', left === Infinity ? '∞' : String(left)) : '');
    btn.setAttribute('aria-label', on ? `Auto-Spiel stoppen (noch ${left === Infinity ? 'unbegrenzt' : left})` : 'Auto-Spiel – Anzahl wählen');
  };
  const onDoc = (e) => { if (!wrap.contains(e.target)) close(); };
  function close() {
    open = false;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onDoc);
  }
  function start(n) {
    sfx.click();
    left = n;
    paint();
    if (onStart) onStart(n);
  }
  function stop(reason) {
    if (!left) return;
    left = 0;
    paint();
    if (reason) toast(reason, 'info', 2600);
    if (onStop) onStop();
  }
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    if (left > 0) { sfx.click(); stop(); return; }
    open = !open;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) setTimeout(() => document.addEventListener('pointerdown', onDoc), 0);
    else close();
  });
  paint();
  return {
    el: wrap,
    btn,
    get running() { return left > 0; },
    get left() { return left; },
    stop,
    close,
    disable(on) { btn.disabled = !!on && left === 0; },
    /** Nach einer Runde: herunterzählen. → true = weiter */
    next(winMult = 0) {
      if (!left) return false;
      if (left !== Infinity) left--;
      if (bigStop && winMult >= bigAt) {
        left = 0;
        paint();
        toast(`Auto-Spiel angehalten: großer Gewinn (${String(Math.round(winMult * 100) / 100).replace('.', ',')}×)!`, 'win', 3000);
        if (onStop) onStop();
        return false;
      }
      paint();
      if (!left && onStop) onStop();
      return left > 0;
    },
  };
}

// ---------------------------------------------------------------- Abrechnung

/**
 * Hält eine laufende Runde fest. begin() bucht den Einsatz ab; fb ist die Auszahlung, falls die
 * Runde abbricht (Verlassen, Neuladen). end() schreibt den Gewinn gut und zählt die Runde.
 */
export function keeper(key) {
  let cur = null;
  const store = () => st.setPend({ g: key, stake: cur.stake, fb: cur.fb, x: cur.fx });
  return {
    get active() { return !!cur; },
    get stake() { return cur ? cur.stake : 0; },
    begin(stake, fb = 0, fx = null) {
      stake = Math.floor(stake);
      if (!(stake > 0) || !st.take(stake)) return false;
      cur = { stake, fb: Math.floor(fb), fx };
      store();
      return true;
    },
    /** Weiterer Einsatz in derselben Runde (Raise, Krieg, Call …). */
    add(n, fb) {
      n = Math.floor(n);
      if (!cur || !(n > 0) || !st.take(n)) return false;
      cur.stake += n;
      if (fb != null) cur.fb = Math.floor(fb);
      store();
      return true;
    },
    /** Einen Teil des Einsatzes zurückgeben (z. B. Let It Ride). */
    refund(n, fb) {
      n = Math.floor(n);
      if (!cur || !(n > 0) || n > cur.stake) return false;
      cur.stake -= n;
      st.give(n);
      if (fb != null) cur.fb = Math.floor(fb);
      store();
      return true;
    },
    fallback(fb, fx) {
      if (!cur) return;
      cur.fb = Math.floor(fb);
      if (fx !== undefined) cur.fx = fx;
      store();
    },
    /** Runde beenden: payout (inkl. Einsatz) gutschreiben. → { stake, payout } */
    end(payout, extra = {}, { hold = true } = {}) {
      if (!cur) return null;
      const r = { stake: cur.stake, payout: Math.max(0, Math.floor(payout)) };
      cur = null;
      st.setPend(null);
      if (r.payout > 0) st.give(r.payout, { hold });
      const x = { ...extra };
      if (r.payout >= r.stake * 30 && r.payout - r.stake >= 1000) x.megaWins = (x.megaWins || 0) + 1;
      else if (r.payout >= r.stake * 10 && r.payout - r.stake >= 500) x.bigWins = (x.bigWins || 0) + 1;
      st.round(key, r.stake, r.payout, x);
      return r;
    },
    /** Beim Verlassen: mit der Ersatz-Auszahlung beenden. */
    flush() {
      if (!cur) return null;
      const fb = cur.fb;
      const fx = cur.fx || {};
      const r = this.end(fb, fx, { hold: false });
      return r;
    },
  };
}

/**
 * Nach dem Ende einer Runde: Anzeige freigeben, feiern, Risiko anbieten.
 * → Promise (wartet bei großen Gewinnen auf die Einblendung)
 */
export async function present(r, { anchor, offer, auto, say, quiet = false } = {}) {
  if (!r) return;
  st.release(r.payout);
  const net = r.payout - r.stake;
  if (r.payout > r.stake) {
    if (!quiet) await celebrate(r.payout, r.stake, anchor ? { x: anchor.x, y: anchor.y } : {});
    if (offer && !(auto && auto.running)) {
      offer.show(r.payout, r.stake, (v) => {
        if (say) say(gambleText(v, r.payout), v > r.payout ? 'win' : v === 0 ? 'lose' : '');
      });
    }
  } else if (r.payout === r.stake && r.stake > 0) {
    if (!quiet) sfx.push();
  } else if (!quiet) sfx.lose();
  return net;
}

/** Hinweis „Keine Chips“ unter dem Spiel. */
export function affordHint(hint, need) {
  hint.replaceChildren(st.chips() < need ? brokeHint() : '');
}

// ---------------------------------------------------------------- Wett-Tableau

/**
 * Felder zum Setzen mit Jetons. fields: [{ key, label, sub, cls }]
 * → { el, rack, bets, total, clear(), rebet(), double(), lock(on), mark(keys, cls), paint() }
 */
export function betBoard(game, fields, { cols, onChange, rackValues = CHIPS, cls = '' } = {}) {
  const max = st.maxBet(game);
  const chipKey = `friendsCasino.chip.${game}`;
  let chip = savedBet(chipKey, rackValues, 100, max);
  let bets = {};
  let last = {};
  let locked = false;
  const history = [];
  const cells = {};
  const total = () => Object.values(bets).reduce((a, b) => a + b, 0);
  const board = el(`div.bboard${cls ? '.' + cls : ''}`, { role: 'group', 'aria-label': 'Wettfelder', style: cols ? { '--cols': cols } : null },
    fields.map((f) => {
      const b = el(`button.bfield${f.cls ? '.' + f.cls : ''}`, {
        type: 'button', 'data-key': f.key, style: f.style || null,
        'aria-label': `${f.label}${f.sub ? ` (${f.sub})` : ''}`,
        onclick: () => place(f.key),
        oncontextmenu: (e) => { e.preventDefault(); remove(f.key); },
      }, el('span.bfield__label', f.node ? f.node() : f.label), f.sub ? el('small.bfield__sub', f.sub) : null, el('span.bfield__chip'));
      cells[f.key] = b;
      return b;
    }));
  const rack = chipRack(chip, (v) => { chip = v; localStorage.setItem(chipKey, v); }, rackValues, { max });
  rack.classList.add('chip-rack--mini');
  const btn = (label, fn, title) => el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: fn, title: title || label }, label);
  const tools = el('div.bboard__tools',
    btn('↶', undo, 'Letzten Jeton zurück'),
    btn('✕', () => clear(true), 'Alle Einsätze löschen'),
    btn('↻', rebet, 'Wie zuletzt'),
    btn('×2', double, 'Einsätze verdoppeln'));
  const totalEl = el('b', '0');
  const sum = el('div.bboard__sum', el('span', 'Einsatz '), chipIcon(), totalEl);

  function paint(silent = false) {
    for (const [k, c] of Object.entries(cells)) {
      const a = bets[k] || 0;
      const slot = c.querySelector('.bfield__chip');
      if (a > 0) slot.replaceChildren(chipToken(a, { small: true }));
      else slot.replaceChildren();
      c.classList.toggle('has-bet', a > 0);
    }
    totalEl.textContent = fmt(total());
    if (onChange && silent !== true) onChange(total());
  }
  function place(k) {
    if (locked) return;
    const field = fields.find((f) => f.key === k);
    if (field && field.disabled && field.disabled()) { sfx.error(); return; }
    if (total() + chip > st.chips()) { sfx.error(); toast('Nicht genug Chips für diesen Jeton.', 'warn'); return; }
    if ((bets[k] || 0) + chip > max) { sfx.error(); toast(`Höchstens ${fmt(max)} Chips pro Feld.`, 'warn'); return; }
    bets[k] = (bets[k] || 0) + chip;
    history.push([k, chip]);
    sfx.chip();
    paint();
  }
  function remove(k) {
    if (locked || !bets[k]) return;
    delete bets[k];
    sfx.click();
    paint();
  }
  function undo() {
    if (locked) return;
    const h = history.pop();
    if (!h) return;
    bets[h[0]] -= h[1];
    if (bets[h[0]] <= 0) delete bets[h[0]];
    sfx.click();
    paint();
  }
  function clear(sound) {
    if (locked) return;
    bets = {};
    history.length = 0;
    if (sound) sfx.click();
    paint();
  }
  function rebet() {
    if (locked) return;
    const t = Object.values(last).reduce((a, b) => a + b, 0);
    if (!t) return;
    if (t > st.chips()) { sfx.error(); toast('Nicht genug Chips für die letzten Einsätze.', 'warn'); return; }
    bets = { ...last };
    sfx.chips();
    paint();
  }
  function double() {
    if (locked) return;
    const t = total();
    if (!t) return;
    if (t * 2 > st.chips() || Object.values(bets).some((v) => v * 2 > max)) { sfx.error(); toast('Verdoppeln geht gerade nicht.', 'warn'); return; }
    for (const k of Object.keys(bets)) bets[k] *= 2;
    sfx.chips();
    paint();
  }
  paint(true);
  return {
    el: board,
    rack,
    tools,
    sum,
    get bets() { return bets; },
    get total() { return total(); },
    set(next) { bets = { ...next }; paint(); },
    /** Einsätze dieser Runde merken (für „Wie zuletzt“). */
    commit() { last = { ...bets }; },
    clear,
    rebet,
    lock(on) {
      locked = !!on;
      board.classList.toggle('is-locked', locked);
      tools.querySelectorAll('button').forEach((b) => { b.disabled = locked; });
      rack.querySelectorAll('button').forEach((b) => { b.disabled = locked; });
    },
    mark(keys, klass = 'is-win') {
      for (const [k, c] of Object.entries(cells)) c.classList.toggle(klass, keys.includes(k));
    },
    unmark() { for (const c of Object.values(cells)) c.classList.remove('is-win', 'is-lose', 'is-push'); },
    cell: (k) => cells[k],
    paint,
  };
}

/** Kleine Verlaufsleiste (neueste vorn). */
export function historyStrip(label, max = 14) {
  const list = el('div.ghist__list');
  const node = el('div.ghist', el('small', label), list);
  const items = [];
  return {
    el: node,
    add(content, cls = '') {
      items.unshift([content, cls]);
      items.length = Math.min(items.length, max);
      list.replaceChildren(...items.map(([c, k], i) => el(`span.ghist__i${k ? '.' + k : ''}${i === 0 ? '.is-new' : ''}`, c)));
    },
  };
}

/** Zahlen kurz hochzählen lassen (für Multiplikatoren). */
export async function tickNumber(node, from, to, ms, format) {
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      node.textContent = format(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** Startet die Auto-Schleife: round() spielt eine Runde und gibt den Gewinn-Faktor zurück (oder null = Abbruch). */
export async function autoLoop(auto, round, { alive, pause = 450 } = {}) {
  while (auto.running && alive()) {
    const mult = await round();
    if (mult === null || !alive()) { auto.stop(); break; }
    if (!auto.next(mult)) break;
    await sleep(pause);
  }
}

/** Kommazahl abfragen (z. B. Ziel-Multiplikator). → Promise mit Zahl oder null */
export function askNumber({ title, value, min = 1.01, max = 1e6, decimals = 2, suffix = '×', hint = '' }) {
  return new Promise((resolve) => {
    let result = null;
    const input = el('input.input.amount-input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: String(value).replace('.', ','), 'aria-label': title });
    const err = el('p.form-error', { role: 'alert' });
    const check = () => {
      const v = Number(String(input.value).replace(/\s/g, '').replace(',', '.'));
      if (!Number.isFinite(v) || v < min || v > max) { err.textContent = `Bitte eine Zahl von ${String(min).replace('.', ',')} bis ${fmt(max)} eingeben.`; return null; }
      return Math.floor(v * 10 ** decimals + 1e-7) / 10 ** decimals;
    };
    const dlg = modal({
      title,
      cls: 'modal--std.modal--amount',
      body: el('form.amount-form', { onsubmit: (e) => { e.preventDefault(); const v = check(); if (v != null) { result = v; dlg.close(); } } },
        el('div.amount-suffix', input, el('span', suffix)), hint ? el('p.muted.amount-hint', hint) : null, err),
      actions: [
        { label: 'Abbrechen' },
        { label: 'Übernehmen', cls: 'btn--gold', keep: true, onClick: (close) => { const v = check(); if (v != null) { result = v; close(); } else sfx.error(); } },
      ],
      onClose: () => resolve(result),
    });
    setTimeout(() => { input.focus(); input.select(); }, 60);
  });
}

export { confetti, sfx, toast };
