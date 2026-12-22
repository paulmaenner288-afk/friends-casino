// Ausführliches Spielerprofil (#/spieler/<id>): was Freunde von einem Spieler sehen –
// Statistiken, Runden pro Spiel, Duelle, Poker und Abzeichen.

import { el, fmt, fmtShort, ago } from '../util.js';
import * as st from '../state.js';
import { ACHIEVEMENTS } from '../achievements.js';
import { MACHINES } from '../games/slot-machines.js';
import { fetchFriends } from '../sync.js';
import { chipIcon } from '../ui.js';
import { avatarEl, nameEl, bioEl, titleEl, streakGrid, souvenirShelf, THEMES, themeOf, achievement } from '../profile-ui.js';
import { sendFriendRequest, socialState } from './friends.js';
import { casinoPanel } from '../casino/card.js';

const gameLabel = (k) => (st.GAMES[k] ? `${st.GAMES[k].icon} ${st.GAMES[k].name}` : MACHINES[k] ? `🎰 ${MACHINES[k].name}` : '–');
const pctOf = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)} %` : '–');

/** Profil-Ansicht für einen Spieler-Datensatz { id, name, chips, info, updated }. */
export function playerView(p, { me = false } = {}) {
  const i = p.info || {};
  const c = i.c && typeof i.c === 'object' ? i.c : {};
  const games = i.games && typeof i.games === 'object' ? i.games : {};
  const t = THEMES[themeOf(p)];
  const card = (icon, label, value, cls = '') => el(`div.stat${cls ? '.' + cls : ''}`, el('span.stat__icon', icon), el('span.stat__label', label), el('b.stat__value', value));
  const big = i.biggest ? `${fmt(i.biggest)}${i.biggestGame && (st.GAMES[i.biggestGame] || MACHINES[i.biggestGame]) ? ` · ${gameLabel(i.biggestGame).replace(/^\S+ /, '')}` : ''}` : '–';
  const duels = (i.duelW || 0) + (i.duelL || 0);

  // Runden pro Spiel (nur gespielte, die meisten zuerst)
  const rows = Object.entries(games).filter(([k, n]) => n > 0 && st.GAMES[k]).sort((a, b) => b[1] - a[1]);
  const maxR = Math.max(1, ...rows.map(([, n]) => n));
  const bar = ([k, n]) => el('div.bar', el('span.bar__label', gameLabel(k)), el('span.bar__track', el('i', { style: { width: `${(n / maxR) * 100}%` } })), el('span.bar__value', fmt(n)));

  // Poker
  const hands = games.poker || 0;
  const pokerStats = [
    ['🃏', 'Hände gespielt', fmt(hands)],
    ['🤑', 'Pots gewonnen', `${fmt(c.pokerPots || 0)}${hands ? ` (${pctOf(c.pokerPots || 0, hands)})` : ''}`],
    ['🙊', 'ohne Showdown', fmt(c.foldWins || 0)],
    ['💥', 'All-in gewonnen', fmt(c.allinWins || 0)],
    ['👑', 'Full House oder besser', fmt(c.monster || 0)],
    ['🍻', 'Hände mit Freunden', fmt(c.mpHands || 0)],
  ];

  // Abzeichen
  const owned = Array.isArray(i.achs) ? i.achs.map(achievement).filter(Boolean) : [];
  const fav = achievement(i.badge);

  return el(`div.pview`, { style: { '--ta': t.a, '--tb': t.b } },
    el('section.profile-head.pview__head',
      avatarEl(p, '.avatar--xl'),
      el('div.profile-head__who',
        nameEl(p, 'h1'),
        titleEl(p),
        bioEl(p, '.pbio--lg'),
        el('p.muted', [i.since ? `Im Casino seit ${new Date(i.since).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}` : null, me ? 'das bist du' : `aktiv ${ago(p.updated || 0)}`].filter(Boolean).join(' · ')),
        fav ? el('p.pview__fav', el('span', fav.icon), ` Lieblingsabzeichen: ${fav.name}`) : null),
      el('div.profile-head__balance', el('small', 'Kontostand'), el('b', chipIcon(), fmt(p.chips || 0)))),

    el('section.stats-grid',
      card('🏆', 'Größter Gewinn', big, 'stat--gold'),
      card('❤️', 'Lieblingsspiel', i.fav ? gameLabel(i.fav) : '–', 'stat--pink'),
      card('🎲', 'Gespielte Runden', fmt(i.rounds || 0), 'stat--cyan'),
      card('📈', 'Höchststand', fmt(i.peak || 0), 'stat--green'),
      card('⚔️', 'Duelle (Sieg : Niederlage)', duels ? `${i.duelW || 0} : ${i.duelL || 0} · ${pctOf(i.duelW || 0, duels)}` : 'noch keine'),
      card('🍀', 'Freispiele ausgelöst', fmt(i.bonus || 0)),
      card('🎰', 'Jackpots', fmt(c.jackpots || 0)),
      card('🃏', 'Blackjacks', fmt(c.blackjacks || 0)),
      i.machine && MACHINES[i.machine] ? card('🎰', 'Lieblingsautomat', MACHINES[i.machine].name) : null,
      i.wagered ? card('🪙', 'Gesamteinsatz', fmtShort(i.wagered)) : null,
      i.won ? card('💸', 'Gesamt ausgezahlt', fmtShort(i.won)) : null),

    casinoPanel(p, me),

    el('section.panel',
      el('div.panel__head', el('h2', '🔥 Serien-Rekorde'), el('span.link', 'in Folge richtig')),
      streakGrid(c)),

    c.tours ? el('section.panel',
      el('div.panel__head', el('h2', '🧭 Casino-Tour'), el('span.link', `${fmt(c.tours)} ${c.tours === 1 ? 'Tour' : 'Touren'} geschafft`)),
      souvenirShelf(c.souv) || el('p.muted', 'Noch kein Sammelstück gefunden.')) : null,

    el('section.panel',
      el('div.panel__head', el('h2', '♠️ Poker')),
      el('div.pview__poker', pokerStats.map(([ic, l, v]) => el('div.pview__pstat', el('span', ic), el('small', l), el('b', v))))),

    el('section.panel',
      el('div.panel__head', el('h2', '🎲 Runden pro Spiel'), el('span.link', `${rows.length} von ${Object.keys(st.GAMES).length} Spielen`)),
      rows.length ? el('div.bars', rows.slice(0, 8).map(bar)) : el('p.muted', 'Noch keine Runde gespielt.'),
      rows.length > 8 ? el('details.profile-games', el('summary', `Alle ${rows.length} Spiele`), el('div.bars', rows.slice(8).map(bar))) : null),

    el('section.panel',
      el('div.panel__head', el('h2', '🎖️ Abzeichen'), el('span.link', `${owned.length || i.ach || 0}/${ACHIEVEMENTS.length}`)),
      owned.length
        ? el('div.pview__achs', owned.map((a) => el(`span.pview__ach${fav && fav.id === a.id ? '.is-fav' : ''}`, { title: `${a.name} – ${a.desc}` }, el('span', a.icon), el('small', a.name))))
        : el('p.muted', i.ach ? `${i.ach} Abzeichen – die Liste erscheint, sobald ${me ? 'du' : p.name} die neue Version spielt.` : 'Noch keine Abzeichen.')));
}

export function mount(root, rest = []) {
  const id = decodeURIComponent(rest[0] || '');
  const me = st.player();
  const isMe = id === me.id;
  const back = el('a.back-btn', { href: '#/rangliste', onclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, '‹ Zurück');
  const actions = el('div.pview__actions');
  const box = el('div.pview-wrap', el('p.muted', 'Profil wird geladen …'));
  root.append(el('div.pview-top', back, actions), box);
  let alive = true;

  const paintActions = (p) => {
    if (isMe) { actions.replaceChildren(el('a.btn.btn--ghost.btn--sm', { href: '#/profil' }, '✏️ Profil anpassen')); return; }
    const soc = socialState();
    if (st.friends().includes(id)) actions.replaceChildren(el('span.friend-tag', '🤝 Freund'), el('a.btn.btn--pink.btn--sm', { href: '#/freunde' }, '⚔️ Duell & Vergleich'));
    else if (soc.outgoing.some((r) => r.id === id)) actions.replaceChildren(el('span.friend-tag.is-sent', '✉️ Anfrage gesendet'));
    else if (soc.incoming.some((r) => r.id === id)) actions.replaceChildren(el('a.friend-add', { href: '#/freunde' }, '📨 Anfrage ansehen'));
    else actions.replaceChildren(el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: async (e) => { e.currentTarget.disabled = true; await sendFriendRequest(p); paintActions(p); } }, '+ Freundschaftsanfrage'));
  };

  if (isMe) {
    const p = { id: me.id, name: me.name, chips: st.total(), info: st.summary(), updated: Date.now() };
    box.replaceChildren(playerView(p, { me: true }));
    paintActions(p);
  } else {
    fetchFriends([id]).then((list) => {
      if (!alive) return;
      const p = list.find((x) => x.id === id);
      if (!p) { box.replaceChildren(el('p.muted', 'Diesen Spieler gibt es nicht (mehr).')); return; }
      box.replaceChildren(playerView(p));
      paintActions(p);
    }).catch(() => { if (alive) box.replaceChildren(el('p.muted', 'Der Server ist gerade nicht erreichbar – versuch es gleich noch einmal.')); });
  }
  return () => { alive = false; };
}
