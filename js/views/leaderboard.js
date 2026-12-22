// Gemeinsame Rangliste aller Freunde: nach Chips oder nach Casino-Wert (was im eigenen Casino steckt).

import { el, fmt, fmtShort, ago } from '../util.js';
import * as st from '../state.js';
import { fetchBoard, push, syncStatus, onSync } from '../sync.js';
import { chipIcon, withIcon } from '../ui.js';
import { sfx } from '../audio.js';
import { progress, value } from '../casino/logic.js';
import { casinoOf } from '../casino/scene.js';
import { sendFriendRequest, socialState, refreshFriendships } from './friends.js';
import { avatarEl, nameEl, bioEl, profileHref } from '../profile-ui.js';

const STATUS_TEXT = {
  online: 'Live verbunden',
  offline: 'Server nicht erreichbar – zeige deinen Stand',
  'name-taken': 'Name vergeben – bitte im Profil ändern',
  idle: 'Verbinde …',
};

export function mount(root, rest = []) {
  let tab = rest[0] === 'casino' ? 'casino' : 'chips';
  const status = el('span.sync-dot');
  const paintStatus = (s) => {
    status.className = `sync-dot sync-dot--${s}`;
    status.textContent = STATUS_TEXT[s] || '';
  };
  paintStatus(syncStatus());
  const offSync = onSync(paintStatus);

  const LEAD = {
    chips: 'Wer hat die meisten Chips? Was in deinem Casino steckt, zählt nebenan beim Casino-Wert.',
    casino: 'Wer hat am meisten in sein Casino gesteckt? Schau bei den anderen vorbei!',
  };
  const lead = el('p.page-sub', LEAD[tab]);
  const tabs = el('div.board-tabs', { role: 'tablist', 'aria-label': 'Rangliste nach' }, [['chips', '🪙 Chips'], ['casino', '🏗️ Casino-Wert']].map(([k, label]) => el('button.board-tab', {
    type: 'button', role: 'tab', 'aria-selected': String(k === tab), dataset: { k },
    onclick: () => {
      if (tab === k) return;
      tab = k;
      sfx.click();
      history.replaceState(null, '', k === 'casino' ? '#/rangliste/casino' : '#/rangliste');
      [...tabs.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === k)));
      lead.textContent = LEAD[k];
      render(...last);
    },
  }, label)));
  let last = [[], false];

  const podium = el('div.podium');
  const list = el('ol.board', { start: 4 });
  const note = el('p.board-note');
  root.append(
    el('div.page-head', el('h1.page-title', withIcon('🏆 Rangliste')), lead, status),
    tabs, podium, list, note);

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

  /** Wert in der gewählten Rangliste. */
  const score = (p) => (tab === 'chips' ? p.chips : p.id === st.player().id ? value(st.player().casino) : (p.info && p.info.c && p.info.c.casino) || 0);
  const houseOf = (p) => (p.id === st.player().id ? st.player().casino : casinoOf(p));
  const visitBtn = (p) => (tab !== 'casino' || !houseOf(p) ? null
    : el('a.friend-add.visit-btn', { href: p.id === st.player().id ? '#/meincasino' : `#/besuch/${encodeURIComponent(p.id)}`, 'aria-label': p.id === st.player().id ? 'Zu deinem Casino' : `Das Casino von ${p.name} besuchen` }, p.id === st.player().id ? '🏗️ Ansehen' : '👋 Besuchen'));
  const subOf = (p) => {
    if (tab === 'chips') return sub(p) || 'Noch keine Runde gespielt';
    const h = houseOf(p);
    return h ? `${h.n} · ${progress(h).pct} % ausgebaut` : score(p) ? 'Casino wird eingerichtet' : 'Noch kein Casino';
  };

  const render = (players, offline) => {
    last = [players, offline];
    const me = st.player();
    const mine = { id: me.id, name: me.name, chips: st.total(), info: st.summary(), updated: Date.now() };
    const all = players.filter((p) => p.id !== me.id).concat([mine])
      .filter((p) => tab === 'chips' || score(p) > 0 || p.id === me.id).sort((a, b) => score(b) - score(a));
    const top = all.slice(0, 3);
    const order = [1, 0, 2].filter((i) => top[i]);
    podium.replaceChildren(...order.map((i) => {
      const p = top[i];
      return el(`div.podium__place.podium__place--${i + 1}${p.id === me.id ? '.is-me' : ''}`,
        i === 0 ? el('div.podium__crown', '👑') : null,
        avatar(p, '.avatar--lg'),
        el('a.podium__name', { href: profileHref(p.id) }, nameEl(p, 'span')),
        tab === 'chips' ? bioEl(p, '.pbio--sm') : el('small.podium__house', houseOf(p) ? houseOf(p).n : 'Noch kein Casino'),
        tab === 'chips' ? friendBtn(p) : visitBtn(p),
        el('div.podium__chips', chipIcon(), fmt(score(p))),
        el('div.podium__block', el('span', String(i + 1))));
    }));
    list.replaceChildren(...all.slice(3).map((p, k) => el(`li.board__row${p.id === me.id ? '.is-me' : ''}`,
      el('span.board__rank', `${k + 4}.`),
      avatar(p),
      el('div.board__who', el('b', el('a.board__name', { href: profileHref(p.id) }, nameEl(p, 'span')), p.id === me.id ? el('em', ' (du)') : null, tab === 'chips' ? friendBtn(p) : visitBtn(p)), tab === 'chips' ? bioEl(p, '.pbio--sm') : null, el('small', subOf(p))),
      el('div.board__chips', chipIcon(), fmt(score(p)), el('small', p.id === me.id ? 'jetzt' : ago(p.updated || 0))))));
    const n = all.length;
    note.textContent = offline
      ? 'Sobald der Server wieder erreichbar ist, siehst du hier alle Freunde.'
      : tab === 'casino' ? 'Casino-Wert: alles, was du für dein Casino ausgegeben hast · aktualisiert sich automatisch'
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
