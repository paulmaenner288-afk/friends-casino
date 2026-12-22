// Wiederverwendbare Bausteine: Dialoge, Jetons, Einsatz-Auswahl.

import { el, fmt } from './util.js';
import { sfx } from './audio.js';
import { CHIP_SVG } from './symbols.js';
import * as st from './state.js';

export const CHIP_VALUES = [10, 50, 100, 500, 1000];

const openModals = new Set();

/** Schließt beim Seitenwechsel alle Dialoge, die man wegklicken darf. */
export function closeModals() {
  [...openModals].forEach((m) => m());
}

/** Überschrift mit Symbol davor: Das Symbol behält seine Farben (der Goldverlauf gilt nur für die Schrift). */
export function withIcon(title) {
  const m = typeof title === 'string' && title.match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\u200d\ufe0f]*)\s+(.+)$/u);
  return m ? [el('span.t-ico', { 'aria-hidden': 'true' }, m[1]), ` ${m[2]}`] : title;
}

/** Dialog mit goldenem Rahmen. actions: [{ label, cls, onClick(close), keep }] */
export function modal({ title, body, actions = [], cls = '', dismissable = true, onClose } = {}) {
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    openModals.delete(close);
    root.classList.add('is-leaving');
    setTimeout(() => root.remove(), 250);
    document.removeEventListener('keydown', onKey);
    onClose && onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(); };
  const foot = actions.length ? el('div.modal__actions', actions.map((a) => el(`button.btn.${a.cls || 'btn--ghost'}`, {
    type: 'button',
    onclick: () => { sfx.click(); a.onClick && a.onClick(close); if (!a.keep) close(); },
  }, a.label))) : null;
  const box = el(`div.modal.${cls || 'modal--std'}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Dialog' },
    dismissable ? el('button.modal__x', { type: 'button', 'aria-label': 'Schließen', onclick: close }, '×') : null,
    title ? el('h2.modal__title', withIcon(title)) : null,
    el('div.modal__body', body),
    foot);
  const root = el('div.modal-backdrop', { onclick: (e) => { if (e.target === root && dismissable) close(); } }, box);
  document.body.append(root);
  if (dismissable) openModals.add(close);
  document.addEventListener('keydown', onKey);
  const first = box.querySelector('input, button.btn');
  if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
  return { close, root, box };
}

export function confirmDialog(text, { ok = 'Ja', cancel = 'Abbrechen', title = 'Bist du sicher?' } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    modal({
      title,
      body: el('p', text),
      actions: [
        { label: cancel, cls: 'btn--ghost' },
        { label: ok, cls: 'btn--pink', onClick: () => { answer = true; } },
      ],
      onClose: () => resolve(answer),
    });
  });
}

/** Kurzform für Jetons: 2.500 → „2,5K“, 1.000.000 → „1M“. */
export function fmtChip(v) {
  const f = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  if (v >= 1e6) return `${f(v / 1e6)}M`;
  if (v >= 1e3) return `${f(v / 1e3)}K`;
  return fmt(v);
}

const DENOMS = [1e6, 1e5, 1e4, 1000, 500, 100, 50, 10];

/** Ein Jeton mit Wert (Farbe nach Wert). */
export function chipToken(value, { small = false, tag = 'span' } = {}) {
  const denom = DENOMS.find((d) => value >= d) || 10;
  return el(`${tag}.token.token--${denom}${small ? '.token--small' : ''}`, el('span.token__val', value >= 1000 ? fmtChip(value) : fmt(value)));
}

/** „50k“, „1,5 Mio“, „2.500“ → Zahl (oder NaN). */
export function parseAmount(text) {
  let t = String(text || '').trim().toLowerCase().replace(/\s+/g, '');
  let mult = 1;
  const m = /(k|tsd\.?|m|mio\.?)$/.exec(t);
  if (m) { mult = m[1].startsWith('k') || m[1].startsWith('t') ? 1e3 : 1e6; t = t.slice(0, -m[1].length); }
  if (mult > 1) t = t.replace(',', '.');
  else t = t.replace(/[.,]/g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Math.floor(Number(t) * mult);
}

/**
 * Eigenen Betrag eingeben. max = Tischlimit; mehr als das eigene Guthaben geht nie.
 * → Promise mit dem Betrag oder null (abgebrochen).
 */
export function askAmount({ title = 'Eigener Einsatz', value = 0, max = 1e6, min = 1, wallet = true } = {}) {
  return new Promise((resolve) => {
    const cap = () => Math.max(0, Math.floor(wallet ? Math.min(max, st.chips()) : max));
    let result = null;
    const input = el('input.input.amount-input', {
      type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', value: value ? fmt(value) : '',
      'aria-label': 'Betrag', placeholder: 'z. B. 2.500 oder 50k',
    });
    const err = el('p.form-error', { role: 'alert' });
    const quick = el('div.amount-quick', [
      ['½', () => Math.floor((parseAmount(input.value) || value || 0) / 2)],
      ['×2', () => (parseAmount(input.value) || value || 0) * 2],
      ['Max', () => cap()],
    ].map(([label, f]) => el('button.chip-btn', { type: 'button', onclick: () => { input.value = fmt(Math.max(min, Math.min(cap(), f()))); sfx.click(); input.focus(); } }, label)));
    const check = () => {
      const v = parseAmount(input.value);
      if (!(v >= min)) { err.textContent = `Bitte eine Zahl ab ${fmt(min)} eingeben.`; return null; }
      if (v > max) { err.textContent = `Höchstens ${fmt(max)} Chips an diesem Tisch.`; return null; }
      if (wallet && v > st.chips()) { err.textContent = `So viele Chips hast du nicht (${fmt(st.chips())}).`; return null; }
      return v;
    };
    const dlg = modal({
      title,
      cls: 'modal--std.modal--amount',
      body: el('form.amount-form', { onsubmit: (e) => { e.preventDefault(); const v = check(); if (v != null) { result = v; dlg.close(); } } },
        input, quick,
        el('p.muted.amount-hint', `Höchstens ${fmt(max)} Chips${wallet ? ` · dein Guthaben: ${fmt(st.chips())}` : ''}`),
        err),
      actions: [
        { label: 'Abbrechen' },
        { label: 'Übernehmen', cls: 'btn--gold', keep: true, onClick: (close) => { const v = check(); if (v != null) { result = v; close(); } else sfx.error(); } },
      ],
      onClose: () => resolve(result),
    });
    setTimeout(() => { input.focus(); input.select(); }, 60);
  });
}

/** Leiste mit Jetons zum Auswählen. opts.max: eigener Jeton-Wert bis zu diesem Limit. */
export function chipRack(current, onPick, values = CHIP_VALUES, opts = {}) {
  const wrap = el('div.chip-rack', { role: 'radiogroup', 'aria-label': 'Jeton-Wert' });
  let custom = values.includes(current) ? 0 : current;
  const render = (v) => {
    if (!values.includes(v)) custom = v;
    const btns = values.map((val) => {
      const b = el('button.chip-rack__btn', {
        type: 'button', role: 'radio', 'aria-checked': String(val === v), 'aria-label': `${fmt(val)} Chips`,
        onclick: () => { sfx.chip(); render(val); onPick(val); },
      }, chipToken(val));
      if (val === v) b.classList.add('is-active');
      return b;
    });
    if (opts.max) {
      const on = !values.includes(v);
      btns.push(el(`button.chip-rack__btn.chip-rack__custom${on ? '.is-active' : ''}`, {
        type: 'button', role: 'radio', 'aria-checked': String(on), 'aria-label': 'Eigenen Jeton-Wert eingeben',
        onclick: async () => {
          sfx.click();
          const n = await askAmount({ title: 'Eigener Jeton', value: custom || v, max: typeof opts.max === 'function' ? opts.max() : opts.max });
          if (n) { render(n); onPick(n); }
        },
      }, custom ? chipToken(custom) : el('span.token.token--custom', el('span.token__val', '✎'))));
    }
    wrap.replaceChildren(...btns);
  };
  render(current);
  wrap.set = render;
  return wrap;
}

/**
 * Auswahl eines festen Einsatzes (Slots, Coin Flip …).
 * opts.max: zusätzlicher Knopf „✎“ für einen eigenen Einsatz bis zu diesem Limit (Zahl oder Funktion).
 */
export function betSelector(values, value, onChange, label = 'Einsatz', opts = {}) {
  const wrap = el('div.bet-select', { role: 'radiogroup', 'aria-label': label });
  const render = (v) => {
    const btns = values.map((val) => {
      const b = el('button.bet-select__btn', {
        type: 'button', role: 'radio', 'aria-checked': String(val === v),
        onclick: () => { sfx.chip(); render(val); onChange(val); },
      }, fmt(val));
      if (val === v) b.classList.add('is-active');
      return b;
    });
    if (opts.max) {
      const on = !values.includes(v);
      btns.push(el(`button.bet-select__btn.bet-select__custom${on ? '.is-active' : ''}`, {
        type: 'button', role: 'radio', 'aria-checked': String(on), 'aria-label': on ? `Eigener Einsatz ${fmt(v)} – ändern` : 'Eigenen Einsatz eingeben',
        onclick: async () => {
          sfx.click();
          const n = await askAmount({ title: `Eigener ${label}`, value: v, max: typeof opts.max === 'function' ? opts.max() : opts.max });
          if (n) { render(n); onChange(n); }
        },
      }, on ? `✎ ${fmtChip(v)}` : '✎'));
    }
    wrap.replaceChildren(...btns);
  };
  render(value);
  wrap.set = render;
  return wrap;
}

/** Gespeicherten Einsatz lesen: feste Stufe oder eigener Betrag bis max. */
export function savedBet(key, values, fallback, max) {
  const v = Math.floor(Number(localStorage.getItem(key)));
  if (values.includes(v)) return v;
  if (max && v >= 1 && v <= max) return v;
  return fallback;
}

export const chipIcon = (cls = '') => el(`span.chip-ico${cls ? '.' + cls : ''}`, { html: CHIP_SVG });

/** Betrag mit Chip-Icon. */
export const chipAmount = (n, cls = '') => el(`span.chip-amount${cls ? '.' + cls : ''}`, chipIcon(), el('b', fmt(n)));

export const go = (path) => { location.hash = `#/${path}`; };

/** Schriftzug „Friends Casino“. */
export function logoEl(size = '') {
  return el(`div.logo${size ? '.logo--' + size : ''}`,
    el('span.logo__top', 'FRIENDS'),
    el('span.logo__main', 'CASINO'),
    el('span.logo__stars', '★ ★ ★'));
}

/** Kopf einer Spielseite mit Zurück-Button. */
export function gameHeader(title, sub, extra) {
  return el('div.game-head',
    el('a.back-btn', { href: '#/', 'aria-label': 'Zur Lobby' }, '‹ Lobby'),
    el('div.game-head__titles', el('h1.game-title', title), sub ? el('p.game-sub', sub) : null),
    extra || el('span'));
}
