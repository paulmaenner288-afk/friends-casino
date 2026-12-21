// Gemeinsame Rangliste aller Freunde.

import { el, fmt, fmtShort, ago } from '../util.js';
import * as st from '../state.js';
import { fetchBoard, push, syncStatus, onSync } from '../sync.js';
import { chipIcon } from '../ui.js';
import { sendFriendRequest, socialState, refreshFriendships } from './friends.js';
import { avatarEl, nameEl, bioEl, profileHref } from '../profile-ui.js';

const STATUS_TEXT = {
  online: 'Live verbunden',
  offline: 'Server nicht erreichbar – zeige deinen Stand',
  'name-taken': 'Name vergeben – bitte im Profil ändern',
  idle: 'Verbinde …',
};

export function mount(root) {
  const status = el('span.sync-dot');
  const paintStatus = (s) => {
    status.className = `sync-dot sync-dot--${s}`;
    status.textContent = STATUS_TEXT[s] || '';
  };
  paintStatus(syncStatus());
  const offSync = onSync(paintStatus);

  const podium = el('div.podium');
  const list = el('ol.board', { start: 4 });
  const note = el('p.board-note');
  root.append(
    el('div.page-head', el('h1.page-title', '🏆 Rangliste'), el('p.page-sub', 'Wer hat die meisten Chips? Alle, die den Link öffnen, sehen diese Liste.'), status),
    podium, list, note);

  let alive = true;
  const avatar = (p, size = '') => el('a.avatar-link', { href: profileHref(p.id), 'aria-label': `Profil von ${p.name}` }, avatarEl(p, size));
  const sub = (p) => {
    const i = p.info || {};
    const parts = [];
    if (i.fav && st.GAMES[i.fav]) parts.push(`${st.GAMES[i.fav].icon} ${st.GAMES[i.fav].name}`);
    if (i.biggest) parts.push(`Größter Gewinn ${fmtShort(i.biggest)}`);
    if (i.ach) parts.push(`🎖️ ${i.ach}`);
    return parts.join(' · ');
  };

  const friendBtn = (p) => {
    if (p.id === st.player().id) return null;
    if (st.friends().includes(p.id)) return el('span.friend-tag', '🤝 Freund');
    const soc = socialState();
    if (soc.outgoing.some((r) => r.id === p.id)) return el('span.friend-tag.is-sent', '✉️ Anfrage gesendet');
    if (soc.incoming.some((r) => r.id === p.id)) return el('a.friend-add', { href: '#/freunde' }, '📨 Anfrage ansehen');
    return el('button.friend-add', {
      type: 'button', 'aria-label': `${p.name} eine Freundschaftsanfrage schicken`,
      onclick: async (e) => { e.currentTarget.disabled = true; await sendFriendRequest(p); load(); },
    }, '+ Anfrage');
  };

  const render = (players, offline) => {
    const me = st.player();
    const mine = { id: me.id, name: me.name, chips: st.total(), info: st.summary(), updated: Date.now() };
    const all = players.filter((p) => p.id !== me.id).concat([mine]).sort((a, b) => b.chips - a.chips);
    const top = all.slice(0, 3);
    const order = [1, 0, 2].filter((i) => top[i]);
    podium.replaceChildren(...order.map((i) => {
      const p = top[i];
      return el(`div.podium__place.podium__place--${i + 1}${p.id === me.id ? '.is-me' : ''}`,
        i === 0 ? el('div.podium__crown', '👑') : null,
        avatar(p, '.avatar--lg'),
        el('a.podium__name', { href: profileHref(p.id) }, nameEl(p, 'span')),
        bioEl(p, '.pbio--sm'),
        friendBtn(p),
        el('div.podium__chips', chipIcon(), fmt(p.chips)),
        el('div.podium__block', el('span', String(i + 1))));
    }));
    list.replaceChildren(...all.slice(3).map((p, k) => el(`li.board__row${p.id === me.id ? '.is-me' : ''}`,
      el('span.board__rank', `${k + 4}.`),
      avatar(p),
      el('div.board__who', el('b', el('a.board__name', { href: profileHref(p.id) }, nameEl(p, 'span')), p.id === me.id ? el('em', ' (du)') : null, friendBtn(p)), bioEl(p, '.pbio--sm'), el('small', sub(p) || 'Noch keine Runde gespielt')),
      el('div.board__chips', chipIcon(), fmt(p.chips), el('small', p.id === me.id ? 'jetzt' : ago(p.updated || 0))))));
    const n = all.length;
    note.textContent = offline
      ? 'Sobald der Server wieder erreichbar ist, siehst du hier alle Freunde.'
      : `${n} ${n === 1 ? 'Spieler' : 'Spieler:innen'} im Casino · aktualisiert sich automatisch`;
  };

  const load = async () => {
    try {
      const players = await fetchBoard();
      if (alive) render(players, false);
    } catch {
      if (alive) render([], true);
    }
  };
  render([], false);
  push().finally(() => refreshFriendships().finally(load));
  const timer = setInterval(load, 15000);
  return () => { alive = false; clearInterval(timer); offSync(); };
}
