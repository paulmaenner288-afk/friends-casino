// Admin: Chips aufladen und an Spieler senden (passwortgeschützt, Prüfung auf dem Server).

import { el, fmt } from '../util.js';
import * as st from '../state.js';
import { adminStatus, checkAdmin, setupAdmin, fetchBoard, sendChips, fetchSent } from '../sync.js';
import { avatarEl } from '../profile-ui.js';
import { confirmDialog, chipIcon } from '../ui.js';
import { toast, coinRain } from '../fx.js';
import { sfx } from '../audio.js';

const UNLOCK_KEY = 'friendsCasino.admin';
const MAX_TOTAL = 1e13;
const QUICK = [10000, 100000, 1000000, 10000000];
const SEND_MAX = 10000000;
const MSG_MAX = 300;
const SEND_ERR = {
  password: 'Falsches Passwort.',
  owner: 'Nur mit dem Admin-Konto möglich.',
  unknown: 'Diesen Spieler gibt es nicht mehr.',
  to: 'Ungültiger Spieler.',
  amount: 'Ungültige Anzahl.',
  token: 'Anmeldung fehlt – bitte die Seite neu laden.',
  offline: 'Server nicht erreichbar – es wurde nichts abgebucht.',
};
// Passwort nur im Speicher (nie in sessionStorage), damit Senden nicht jedes Mal danach fragt.
let adminPw = '';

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
        const typed = input.value;
        const r = await checkAdmin(typed);
        input.value = '';
        if (!alive) return;
        if (r === 'ok') {
          adminPw = typed;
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
        const typed = pw.value;
        const r = await setupAdmin(typed);
        pw.value = '';
        pw2.value = '';
        if (!alive) return;
        if (r === 'ok') {
          adminPw = typed;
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
    const sendBox = el('div.admin__send');
    box.replaceChildren(
      bal,
      el('div.admin__quick', QUICK.map((q) => el('button.btn.btn--ghost', { type: 'button', onclick: () => topUp(q) }, `+${fmt(q)}`))),
      el('form.admin__form', { onsubmit: (e) => { e.preventDefault(); topUp(amount.value); } },
        amount, el('button.btn.btn--gold', { type: 'submit' }, 'Aufladen')),
      sendBox,
      el('button.btn.btn--ghost.btn--sm.admin__lock', {
        type: 'button', onclick: () => { adminPw = ''; sessionStorage.removeItem(UNLOCK_KEY); paintLocked(); },
      }, 'Sperren'));
    // Senden gibt es nur für das Konto, das das Admin-Passwort festgelegt hat (der Server prüft beides).
    fetchSent().then((sent) => { if (alive && sent !== 'owner') paintSend(sendBox, sent, paintBal); });
  }

  function paintSend(sendBox, sent, paintBal) {
    let to = null;
    const pick = el('div.mp-pick.admin__players', el('span.muted', '…'));
    const amount = el('input.input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', placeholder: 'Anzahl Chips', 'aria-label': 'Anzahl Chips zum Senden' });
    const msg = el('textarea.input.admin__msg', { rows: '2', maxlength: String(MSG_MAX), placeholder: 'Nachricht (optional)', 'aria-label': 'Nachricht' });
    const pwIn = el('input.input', { type: 'password', placeholder: 'Admin-Passwort', autocomplete: 'current-password', 'aria-label': 'Admin-Passwort' });
    pwIn.hidden = !!adminPw;
    const err = el('p.admin__err', { role: 'alert' });
    const btn = el('button.btn.btn--gold', { type: 'submit' }, 'Senden');
    const list = el('ul.admin__sent');
    const fail = (text) => { sfx.error(); err.textContent = text; };

    const paintList = (rows) => list.replaceChildren(...(Array.isArray(rows) ? rows : []).map((g) => el('li',
      el('b', g.name), el('span', chipIcon(), fmt(g.amount)),
      el('small', g.redeemed ? '✓ angekommen' : 'wartet'))));
    paintList(sent);

    fetchBoard().then((players) => {
      if (!alive) return;
      const me = st.player();
      const others = players.filter((p) => p.id !== (me && me.id)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
      pick.replaceChildren(...others.map((p) => {
        const b = el('button.mp-pick__f', { type: 'button', 'aria-pressed': 'false' }, avatarEl(p, '.avatar--sm'), p.name);
        b.onclick = () => {
          to = { id: p.id, name: p.name };
          pick.querySelectorAll('.mp-pick__f').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        };
        return b;
      }));
      if (!others.length) pick.replaceChildren(el('span.muted', 'Keine anderen Spieler.'));
    }).catch(() => { if (alive) pick.replaceChildren(el('span.muted', 'Spielerliste nicht erreichbar.')); });

    const form = el('form.admin__sendform', {
      onsubmit: async (e) => {
        e.preventDefault();
        err.textContent = '';
        const n = Math.floor(Number(amount.value));
        if (!to) return fail('Bitte einen Spieler wählen.');
        if (!(n > 0)) return fail('Bitte eine Anzahl eingeben.');
        if (n > SEND_MAX) return fail(`Höchstens ${fmt(SEND_MAX)} Chips auf einmal.`);
        if (!st.canAfford(n)) return fail('So viele Chips hast du nicht.');
        const password = adminPw || pwIn.value;
        if (!password) { pwIn.focus(); return fail('Bitte das Admin-Passwort eingeben.'); }
        const target = to;
        const ok = await confirmDialog(`${fmt(n)} Chips an ${target.name} senden? Sie werden von deinem Guthaben abgezogen.`, { ok: 'Senden', cancel: 'Abbrechen', title: 'Chips senden' });
        if (!ok || !alive) return;
        btn.disabled = true;
        btn.textContent = '…';
        const r = await sendChips({ to: target.id, amount: n, message: msg.value.trim().slice(0, MSG_MAX), password });
        if (!alive) return;
        btn.disabled = false;
        btn.textContent = 'Senden';
        if (!r.ok) {
          if (r.error === 'password') { adminPw = ''; pwIn.hidden = false; pwIn.value = ''; pwIn.focus(); }
          return fail(SEND_ERR[r.error] || 'Senden hat nicht geklappt.');
        }
        adminPw = password;
        pwIn.value = '';
        pwIn.hidden = true;
        st.take(Math.min(n, st.chips())); // vom eigenen Guthaben abbuchen
        sfx.win();
        toast(`${fmt(n)} Chips an ${r.name || target.name} gesendet.`, 'win');
        amount.value = '';
        msg.value = '';
        paintBal();
        fetchSent().then((rows) => { if (alive && Array.isArray(rows)) paintList(rows); });
      },
    }, pick, el('div.admin__form', amount, btn), msg, pwIn);

    sendBox.replaceChildren(el('h2', 'Chips senden'), form, err, list);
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
