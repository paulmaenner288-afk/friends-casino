// Admin: Chips aufladen (passwortgeschützt, Prüfung auf dem Server).

import { el, fmt } from '../util.js';
import * as st from '../state.js';
import { adminStatus, checkAdmin, setupAdmin } from '../sync.js';
import { confirmDialog, chipIcon } from '../ui.js';
import { toast, coinRain } from '../fx.js';
import { sfx } from '../audio.js';

const UNLOCK_KEY = 'friendsCasino.admin';
const MAX_TOTAL = 1e13;
const QUICK = [10000, 100000, 1000000, 10000000];

export function mount(root) {
  let alive = true;
  const box = el('section.panel.admin');
  root.append(el('div.page-head', el('h1.page-title', '🔒 Admin')), box);

  const room = () => Math.max(0, MAX_TOTAL - st.total());

  function paintLocked(msg = '') {
    const input = el('input.input', { type: 'password', placeholder: 'Passwort', autocomplete: 'current-password', 'aria-label': 'Passwort' });
    const err = el('p.admin__err', { role: 'alert' }, msg);
    const btn = el('button.btn.btn--gold', { type: 'submit' }, 'Entsperren');
    const form = el('form.admin__form', {
      onsubmit: async (e) => {
        e.preventDefault();
        if (!input.value) return;
        btn.disabled = true;
        btn.textContent = '…';
        const r = await checkAdmin(input.value);
        input.value = '';
        if (!alive) return;
        if (r === 'ok') {
          sessionStorage.setItem(UNLOCK_KEY, '1');
          sfx.achievement();
          paintOpen();
          return;
        }
        sfx.error();
        if (r === 'unset') { paintSetup(); return; }
        paintLocked(r === 'wrong' ? 'Falsches Passwort.' : 'Server nicht erreichbar.');
      },
    }, input, btn);
    box.replaceChildren(form, err);
    setTimeout(() => input.focus(), 50);
  }

  function paintSetup(msg = '') {
    const pw = el('input.input', { type: 'password', placeholder: 'Neues Passwort', autocomplete: 'new-password', 'aria-label': 'Neues Passwort' });
    const pw2 = el('input.input', { type: 'password', placeholder: 'Passwort wiederholen', autocomplete: 'new-password', 'aria-label': 'Passwort wiederholen' });
    const err = el('p.admin__err', { role: 'alert' }, msg);
    const btn = el('button.btn.btn--gold', { type: 'submit' }, 'Passwort festlegen');
    const form = el('form.admin__setup', {
      onsubmit: async (e) => {
        e.preventDefault();
        if (pw.value.length < 6) { sfx.error(); err.textContent = 'Mindestens 6 Zeichen.'; return; }
        if (pw.value !== pw2.value) { sfx.error(); err.textContent = 'Die Passwörter stimmen nicht überein.'; return; }
        btn.disabled = true;
        btn.textContent = '…';
        const r = await setupAdmin(pw.value);
        pw.value = '';
        pw2.value = '';
        if (!alive) return;
        if (r === 'ok') {
          sessionStorage.setItem(UNLOCK_KEY, '1');
          sfx.achievement();
          toast('Passwort festgelegt.', 'win');
          paintOpen();
          return;
        }
        if (r === 'taken') { paintLocked('Es ist schon ein Passwort festgelegt.'); return; }
        sfx.error();
        paintSetup(r === 'short' ? 'Mindestens 6 Zeichen.' : 'Server nicht erreichbar.');
      },
    }, el('h2', 'Passwort festlegen'), pw, pw2, btn);
    box.replaceChildren(form, err);
    setTimeout(() => pw.focus(), 50);
  }

  function paintOpen() {
    const amount = el('input.input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', placeholder: 'Anzahl Chips', 'aria-label': 'Anzahl Chips' });
    const bal = el('p.admin__bal');
    const paintBal = () => bal.replaceChildren('Guthaben: ', chipIcon(), el('b', fmt(st.total())));
    paintBal();
    const topUp = async (n) => {
      n = Math.floor(Number(n));
      if (!(n > 0)) { sfx.error(); toast('Bitte eine Anzahl eingeben.', 'warn'); return; }
      n = Math.min(n, room());
      if (!n) { sfx.error(); toast('Höchststand erreicht.', 'warn'); return; }
      const ok = await confirmDialog(`${fmt(n)} Chips aufladen?`, { ok: 'Aufladen', cancel: 'Abbrechen', title: 'Aufladen' });
      if (!ok || !alive) return;
      st.give(n);
      sfx.bigWin();
      coinRain(70, 1600);
      toast(`+${fmt(n)} Chips`, 'win');
      amount.value = '';
      paintBal();
    };
    box.replaceChildren(
      bal,
      el('div.admin__quick', QUICK.map((q) => el('button.btn.btn--ghost', { type: 'button', onclick: () => topUp(q) }, `+${fmt(q)}`))),
      el('form.admin__form', { onsubmit: (e) => { e.preventDefault(); topUp(amount.value); } },
        amount, el('button.btn.btn--gold', { type: 'submit' }, 'Aufladen')),
      el('button.btn.btn--ghost.btn--sm.admin__lock', {
        type: 'button', onclick: () => { sessionStorage.removeItem(UNLOCK_KEY); paintLocked(); },
      }, 'Sperren'));
  }

  if (sessionStorage.getItem(UNLOCK_KEY) === '1') paintOpen();
  else {
    box.replaceChildren(el('p.muted', '…'));
    adminStatus().then((set) => {
      if (!alive) return;
      if (set === false) paintSetup();
      else paintLocked(set === null ? 'Server nicht erreichbar.' : '');
    });
  }
  return () => { alive = false; };
}
