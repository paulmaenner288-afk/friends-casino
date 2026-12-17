// Wiederverwendbare Bausteine: Dialoge, Jetons, Einsatz-Auswahl.

import { el, fmt, fmtShort } from './util.js';
import { sfx } from './audio.js';
import { CHIP_SVG } from './symbols.js';

export const CHIP_VALUES = [10, 50, 100, 500, 1000];

const openModals = new Set();

/** Schließt beim Seitenwechsel alle Dialoge, die man wegklicken darf. */
export function closeModals() {
  [...openModals].forEach((m) => m());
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
    title ? el('h2.modal__title', title) : null,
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

/** Ein Jeton mit Wert (Farbe nach Wert). */
export function chipToken(value, { small = false, tag = 'span' } = {}) {
  const denom = value >= 1000 ? 1000 : value >= 500 ? 500 : value >= 100 ? 100 : value >= 50 ? 50 : 10;
  return el(`${tag}.token.token--${denom}${small ? '.token--small' : ''}`, el('span.token__val', value >= 1000 ? fmtShort(value).replace(' Tsd.', 'K') : fmt(value)));
}

/** Leiste mit Jetons zum Auswählen. */
export function chipRack(current, onPick, values = CHIP_VALUES) {
  const wrap = el('div.chip-rack', { role: 'radiogroup', 'aria-label': 'Jeton-Wert' });
  const render = (v) => {
    wrap.replaceChildren(...values.map((val) => {
      const b = el('button.chip-rack__btn', {
        type: 'button', role: 'radio', 'aria-checked': String(val === v), 'aria-label': `${fmt(val)} Chips`,
        onclick: () => { sfx.chip(); render(val); onPick(val); },
      }, chipToken(val));
      if (val === v) b.classList.add('is-active');
      return b;
    }));
  };
  render(current);
  wrap.set = render;
  return wrap;
}

/** Auswahl eines festen Einsatzes (Slots, Coin Flip). */
export function betSelector(values, value, onChange, label = 'Einsatz') {
  const wrap = el('div.bet-select', { role: 'radiogroup', 'aria-label': label });
  const render = (v) => {
    wrap.replaceChildren(...values.map((val) => {
      const b = el('button.bet-select__btn', {
        type: 'button', role: 'radio', 'aria-checked': String(val === v),
        onclick: () => { sfx.chip(); render(val); onChange(val); },
      }, fmt(val));
      if (val === v) b.classList.add('is-active');
      return b;
    }));
  };
  render(value);
  wrap.set = render;
  return wrap;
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
