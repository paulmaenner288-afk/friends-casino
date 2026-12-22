// Freunde: Freundschaftsanfragen, Freundesliste, Vergleich, Highlights und Slot-Duelle.
// Freundschaften liegen auf dem Server (Anfrage → Annehmen); Chips werden nie übertragen.

import { el, fmt, fmtShort, ago, safeColor, $$ } from '../util.js';
import * as st from '../state.js';
import { fetchBoard, fetchFriends, fetchDuels, createDuel, answerDuel, fetchFriendships, requestFriend, answerFriend, dropFriend, uploadLegacyFriends, inviteCode, push, fetchPokerTables } from '../sync.js';
import { joinTable, declineTable } from '../games/mp-poker.js';
import { chipIcon, modal, confirmDialog, go } from '../ui.js';
import { toast, confetti } from '../fx.js';
import { sfx } from '../audio.js';
import { symSvg } from '../symbols.js';
import { MACHINES, DUEL_MACHINES, BETS } from '../games/slot-machines.js';
import { mountMachine } from '../games/slots.js';
import { avatarEl, nameEl, bioEl, profileHref, THEMES, themeOf } from '../profile-ui.js';
import { casinoOf } from '../casino/scene.js';

export const DUEL_SPINS = 10;
const INVITE_KEY = 'friendsCasino.invite';

const NEWS = {
  jackpot: ['💰', 'JACKPOT'],
  mega: ['💥', 'MEGA WIN'],
  big: ['✨', 'BIG WIN'],
  bonus: ['🍀', 'Freispiele'],
  duel: ['⚔️', 'Duell gewonnen'],
};

const gameName = (g) => (MACHINES[g] ? MACHINES[g].name : st.GAMES[g] ? st.GAMES[g].name : '');
const isToday = (ts) => ts > 0 && new Date(ts).toDateString() === new Date().toDateString();
const signed = (n) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : '±0');
const avatar = (p, size = '') => avatarEl(p, size);

/** Eigener Freundes-Link mit Einladungscode: Wer ihn öffnet, ist sofort mit dir befreundet. */
export const friendLink = async () => `${location.origin}${location.pathname}#/freund/${st.player().id}.${await inviteCode()}`;

/** Spieler als „ich“ im selben Format wie die Server-Daten. */
function meRow() {
  const S = st.player();
  return { id: S.id, name: S.name, chips: st.total(), info: st.summary(), updated: Date.now(), me: true };
}

/** „Heute“ zählt nur, wenn der Freund heute gespielt hat. */
const todayOf = (p) => (p.me || isToday(p.updated) ? (p.info && p.info.today) || 0 : 0);

function newsLine(n) {
  const [icon, label] = NEWS[n.k] || ['🎉', 'Highlight'];
  const g = gameName(n.g);
  return el('li',
    el('span.fnews__icon', icon),
    el('span.fnews__text', el('b', label), g && n.k !== 'duel' ? ` bei ${g}` : '', n.a ? el('span.fnews__amt', ` · ${fmt(n.a)}`) : ''),
    el('small', ago(n.t)));
}

// ---------------------------------------------------------------- Duelle (geräteweit)

let duelCache = [];
let duelsOk = null; // null = unbekannt, true/false
let watchTimer = null;
let pendingDuel = null;
const duelListeners = new Set();
const onDuels = (fn) => { duelListeners.add(fn); return () => duelListeners.delete(fn); };

function resultFor(d, me) {
  if (d.status !== 'done') return null;
  const mine = d.from === me ? d.fromScore : d.toScore;
  const theirs = d.from === me ? d.toScore : d.fromScore;
  return mine > theirs ? 'won' : mine < theirs ? 'lost' : 'draw';
}

const RESULT_TEXT = { won: 'Gewonnen', lost: 'Verloren', draw: 'Unentschieden' };

/** Fertige Duelle einmalig verbuchen; der Herausforderer erfährt hier sein Ergebnis. */
function settleResults(list) {
  const me = st.player().id;
  for (const d of list) {
    const r = resultFor(d, me);
    if (!r) continue;
    const opp = d.from === me ? d.toName : d.fromName;
    if (st.noteDuel(d.id, r, opp) && d.from === me) {
      toast(`⚔️ Duell gegen ${opp}: ${RESULT_TEXT[r]}! (${fmt(d.fromScore)} : ${fmt(d.toScore)})`, r === 'won' ? 'win' : 'info', 5000);
      if (r === 'won') sfx.win();
    }
  }
}

// Freundschaftsanfragen (vom Server)
let social = { incoming: [], outgoing: [], poker: [], ok: null };
export const socialState = () => social;
const extraBadges = new Map();
/** Weitere Zähler für das Freunde-Symbol (z. B. Poker-Einladungen). */
export function setBadgeCount(key, n) {
  extraBadges.set(key, n);
  paintBadge();
}

function paintBadge() {
  const me = st.player();
  const n = (me ? duelCache.filter((d) => d.to === me.id && d.status === 'open').length : 0)
    + social.incoming.length + social.poker.length + [...extraBadges.values()].reduce((a, b) => a + b, 0);
  $$('[data-nav="freunde"]').forEach((a) => {
    if (n) a.dataset.badge = String(n);
    else delete a.dataset.badge;
  });
}

export async function refreshDuels() {
  if (!st.registered()) return duelCache;
  try {
    duelCache = await fetchDuels();
    duelsOk = true;
  } catch {
    duelsOk = false;
  }
  if (duelsOk) settleResults(duelCache);
  paintBadge();
  duelListeners.forEach((fn) => fn(duelCache));
  return duelCache;
}

/** Anfragen und Freundesliste vom Server holen. Alte, nur lokal gemerkte Freunde werden einmalig übernommen. */
export async function refreshFriendships() {
  if (!st.registered()) return social;
  try {
    if (!st.friendsSynced()) {
      const mine = st.friends();
      if (mine.length) {
        await push();
        await uploadLegacyFriends(mine);
      }
      st.markFriendsSynced();
    }
    const [r, pk] = await Promise.all([fetchFriendships(), fetchPokerTables().catch(() => null)]);
    social = { incoming: r.incoming || [], outgoing: r.outgoing || [], poker: pk ? pk.filter((t) => t.st === 'invited') : social.poker, ok: true };
    st.setFriends(r.friends || []);
  } catch {
    social = { ...social, ok: false };
  }
  paintBadge();
  duelListeners.forEach((fn) => fn(duelCache));
  return social;
}

export const refreshSocial = () => Promise.all([refreshDuels(), refreshFriendships()]);

/** Im Hintergrund nach Anfragen, Herausforderungen und Ergebnissen schauen. */
export function startDuelWatch() {
  if (watchTimer) return;
  setTimeout(refreshSocial, 2500);
  window.addEventListener('fc:social', () => refreshFriendships());
  watchTimer = setInterval(() => { if (document.visibilityState === 'visible') refreshSocial(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshSocial(); });
}

/** Freundschaftsanfrage senden (Name-Suche, Rangliste). → 'pending' | 'friends' | null */
export async function sendFriendRequest(p) {
  try {
    const r = await requestFriend(p.id);
    sfx.chip();
    if (r.status === 'friends') toast(`Du und ${p.name} seid jetzt befreundet! 🤝`, 'win', 3500);
    else toast(`Anfrage an ${p.name} gesendet. Sobald sie angenommen wird, seid ihr befreundet.`, 'win', 3500);
    await refreshFriendships();
    return r.status;
  } catch (e) {
    sfx.error();
    toast(e.status === 429 ? 'Du hast schon viele offene Anfragen – warte, bis einige beantwortet sind.' : 'Die Anfrage konnte nicht gesendet werden. Ist der Server erreichbar?', 'warn', 3500);
    return null;
  }
}

const INVITE_RE = /^([a-z0-9]{8,40})(?:\.([0-9a-f]{12}))?$/;

/** Einladungslink #/freund/<id>.<code>: merken (auch vor der Anmeldung) und danach einlösen. */
export function rememberInvite(raw) {
  if (INVITE_RE.test(raw)) sessionStorage.setItem(INVITE_KEY, raw);
}
export async function applyInvite() {
  const raw = sessionStorage.getItem(INVITE_KEY);
  if (!raw || !st.registered()) return false;
  sessionStorage.removeItem(INVITE_KEY);
  const [, id, code] = raw.match(INVITE_RE) || [];
  if (!id) return false;
  if (id === st.player().id) { toast('Das ist dein eigener Freundes-Link 😉', 'info'); return false; }
  try {
    const r = await requestFriend(id, code);
    if (r.status === 'friends') toast('Ihr seid jetzt befreundet! 🤝', 'win', 3500);
    else toast('Freundschaftsanfrage gesendet – sobald sie angenommen wird, seid ihr befreundet.', 'info', 4000);
    await refreshFriendships();
    return r.status === 'friends';
  } catch (e) {
    toast(e.status === 404 ? 'Diesen Spieler gibt es (noch) nicht auf dem Server.' : 'Der Freundes-Link konnte gerade nicht eingelöst werden. Versuch es später noch einmal.', 'warn', 4000);
    return false;
  }
}

// ---------------------------------------------------------------- Seite „Freunde“

export function mount(root) {
  let alive = true;
  let board = [];
  let boardOk = null;
  const data = new Map();
  let loaded = false;

  const head = el('div.page-head',
    el('h1.page-title', '🤝 Freunde'),
    el('p.page-sub', 'Schick Freundschaftsanfragen, schau, wie deine Freunde abschneiden, und fordere sie heraus.'));

  // Freund hinzufügen
  const search = el('input.input.fsearch', {
    type: 'search', placeholder: 'Spielername suchen …', autocomplete: 'off', 'aria-label': 'Spieler suchen', oninput: () => paintSearch(),
  });
  const results = el('div.fsearch__results');
  const addPanel = el('section.panel.fadd',
    el('div.panel__head', el('h2', '➕ Freund hinzufügen')),
    search, results,
    el('div.fadd__link',
      el('p', 'Oder schick deinen Freundes-Link – wer ihn öffnet, ist sofort mit dir befreundet.'),
      el('button.btn.btn--cyan', { type: 'button', onclick: shareLink }, '🔗 Freundes-Link teilen')));

  const reqPanel = el('section.panel.freqs');
  const duelPanel = el('section.panel.fduels', { dataset: { part: 'duelle' } });
  const todayPanel = el('section.panel.ftoday');
  const grid = el('div.fgrid');
  root.append(head, el('div.friends', el('div.friends__side', reqPanel, addPanel, duelPanel), el('div.friends__main', todayPanel, grid)));

  // ---------- Anfragen
  const busy = new Set();
  async function act(id, fn, okText) {
    if (busy.has(id)) return;
    busy.add(id);
    try {
      await fn();
      if (okText) toast(okText, 'win', 3000);
    } catch {
      sfx.error();
      toast('Das hat nicht geklappt. Ist der Server erreichbar?', 'warn');
    }
    busy.delete(id);
    await refreshFriendships();
    load();
  }
  const acceptReq = (r) => act(r.id, () => answerFriend(r.id, true).then(() => sfx.win()), `Du und ${r.name} seid jetzt befreundet! 🤝`);
  const declineReq = (r) => act(r.id, () => answerFriend(r.id, false), null);
  const withdrawReq = (r) => act(r.id, () => dropFriend(r.id), `Anfrage an ${r.name} zurückgezogen.`);

  function paintRequests() {
    const { incoming, outgoing, poker } = social;
    reqPanel.hidden = !incoming.length && !outgoing.length && !poker.length;
    const row = (r, ...btns) => el('div.freq', avatar(r), el('div.freq__who', el('b', r.name), el('small', ago(r.created))), el('div.freq__btns', ...btns));
    reqPanel.replaceChildren(
      el('div.panel__head', el('h2', poker.length && !incoming.length && !outgoing.length ? '📨 Einladungen' : '📨 Freundschaftsanfragen'), incoming.length + poker.length ? el('span.freqs__count', String(incoming.length + poker.length)) : ''),
      poker.length ? el('h3.fduels__sub', '🃏 Poker-Einladungen') : '',
      ...poker.map((t) => el('div.freq.freq--poker',
        el('span.avatar', '🃏'),
        el('div.freq__who', el('b', `${t.hostName} lädt zum Poker ein`), el('small', `Buy-in ${fmt(t.buyIn)} · Blinds ${fmt(t.sb)}/${fmt(t.bb)}`)),
        el('div.freq__btns',
          el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => joinTable(t) }, 'Mitspielen'),
          el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => act(t.id, () => declineTable(t), null) }, 'Ablehnen')))),
      incoming.length ? el('h3.fduels__sub', 'An dich') : '',
      ...incoming.map((r) => row(r,
        el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => acceptReq(r) }, 'Annehmen'),
        el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => declineReq(r) }, 'Ablehnen'))),
      outgoing.length ? el('h3.fduels__sub', 'Von dir gesendet') : '',
      ...outgoing.map((r) => row(r,
        el('span.freq__sent', 'Anfrage gesendet'),
        el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => withdrawReq(r) }, 'Zurückziehen'))));
  }

  // ---------- Suche
  function paintSearch() {
    const q = search.value.trim().toLowerCase();
    const me = st.player();
    const sent = new Set(social.outgoing.map((r) => r.id));
    const asked = new Map(social.incoming.map((r) => [r.id, r]));
    const cands = board.filter((p) => p.id !== me.id && !st.friends().includes(p.id) && (q || !sent.has(p.id)));
    const list = (q ? cands.filter((p) => p.name.toLowerCase().includes(q)) : cands).slice(0, q ? 8 : 4);
    const rows = list.map((p) => el('div.fsearch__row',
      avatar(p),
      el('div.fsearch__who', el('b', p.name), el('small', chipIcon(), fmt(p.chips))),
      asked.has(p.id) ? el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => acceptReq(asked.get(p.id)) }, 'Annehmen')
        : sent.has(p.id) ? el('span.freq__sent', 'Anfrage gesendet')
          : el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => add(p) }, '+ Anfrage')));
    let empty = null;
    if (!rows.length) {
      empty = el('p.fsearch__empty', boardOk === false ? 'Server gerade nicht erreichbar.'
        : boardOk === null ? 'Lade Spieler …'
          : q ? `Niemand namens „${search.value.trim()}“ gefunden.` : 'Alle Spieler sind schon deine Freunde. 🎉');
    }
    results.replaceChildren(!q && rows.length ? el('small.fsearch__hint', 'Vorschläge aus der Rangliste') : '', ...rows, empty || '');
  }

  async function add(p) {
    if (busy.has(p.id)) return;
    busy.add(p.id);
    const status = await sendFriendRequest(p);
    busy.delete(p.id);
    if (status === 'friends') data.set(p.id, p);
    paintAll();
  }

  async function shareLink() {
    sfx.click();
    let url;
    try { url = await friendLink(); } catch { toast('Der Link konnte nicht erstellt werden.', 'warn'); return; }
    if (navigator.share) {
      try { await navigator.share({ title: 'Friends Casino', text: `Spiel mit mir im Friends Casino – hier kannst du mich als Freund hinzufügen:`, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Freundes-Link kopiert – schick ihn deinen Freunden!', 'win');
    } catch {
      const input = el('input.input', { value: url, readonly: true, onfocus: (e) => e.target.select() });
      modal({ title: 'Dein Freundes-Link', body: el('div', el('p', 'Kopiere diesen Link und schick ihn deinen Freunden:'), input), actions: [{ label: 'Fertig', cls: 'btn--gold' }] });
    }
  }

  // ---------- Heute
  function paintToday() {
    const rows = [meRow(), ...st.friends().map((id) => data.get(id)).filter(Boolean)]
      .sort((a, b) => todayOf(b) - todayOf(a) || b.chips - a.chips);
    const head2 = el('div.panel__head', el('h2', '📅 Heute unter Freunden'), el('span.link', 'Gewinn/Verlust seit Mitternacht'));
    if (rows.length === 1) {
      todayPanel.replaceChildren(head2, el('div.fempty',
        el('div.fempty__icon', '🤝'),
        el('p', el('b', 'Noch keine Freunde.'), ' Such nach ihrem Namen und schick eine Anfrage – oder teil deinen Freundes-Link. Dann siehst du hier, wie sie heute abschneiden.')));
      return;
    }
    todayPanel.replaceChildren(head2, el('ol.ftoday__list', rows.map((p, i) => {
      const t = todayOf(p);
      return el(`li.ftoday__row${p.me ? '.is-me' : ''}`,
        el('span.ftoday__rank', i === 0 && t > 0 ? '👑' : `${i + 1}.`),
        avatar(p),
        el('b.ftoday__name', p.name, p.me ? el('em', ' (du)') : ''),
        el(`span.ftoday__net${t > 0 ? '.is-up' : t < 0 ? '.is-down' : ''}`, signed(t)),
        el('span.ftoday__chips', chipIcon(), fmtShort(p.chips)));
    })));
  }

  // ---------- Freundeskarten
  function stat(label, value) {
    return el('div.fstat', el('dt', label), el('dd', value));
  }

  function card(id) {
    const p = data.get(id);
    if (!p) {
      return el('article.fcard.is-missing',
        el('div.fcard__head', el('span.avatar', '?'), el('div.fcard__who', el('b', 'Unbekannt'), el('small', loaded ? 'Noch nicht auf dem Server – hat schon jemand gespielt?' : 'Lade …'))),
        el('div.fcard__actions', removeBtn(id, 'diesen Spieler')));
    }
    const i = p.info || {};
    const t = todayOf(p);
    const fav = i.fav && st.GAMES[i.fav] ? `${st.GAMES[i.fav].icon} ${st.GAMES[i.fav].name}` : '–';
    const mach = i.machine && MACHINES[i.machine] ? MACHINES[i.machine].name : '–';
    const news = Array.isArray(i.news) ? i.news.slice(0, 3) : [];
    const th = THEMES[themeOf(p)];
    return el(`article.fcard${i.theme ? '.fcard--themed' : ''}`, { style: { '--c': safeColor(i.color), '--ta': th.a, '--tb': th.b } },
      el('div.fcard__head',
        el('a.avatar-link', { href: profileHref(p.id), 'aria-label': `Profil von ${p.name}` }, avatar(p, '.avatar--md')),
        el('div.fcard__who', el('a.fcard__name', { href: profileHref(p.id) }, nameEl(p)), bioEl(p, '.pbio--sm'), el('small', `aktiv ${ago(p.updated || 0)}`)),
        el('div.fcard__chips', chipIcon(), fmt(p.chips))),
      el(`div.fcard__today${t > 0 ? '.is-up' : t < 0 ? '.is-down' : ''}`, el('span', 'Heute'), el('b', signed(t))),
      el('dl.fcard__stats',
        stat('Runden', fmt(i.rounds || 0)),
        stat('Größter Gewinn', fmtShort(i.biggest || 0)),
        stat('Rekord', fmtShort(i.peak || 0)),
        stat('Freispiele', fmt(i.bonus || 0)),
        stat('Lieblingsspiel', fav),
        stat('Automat', mach),
        stat('Duelle', `${i.duelW || 0} : ${i.duelL || 0}`),
        stat('Abzeichen', `🎖️ ${i.ach || 0}`),
        i.c && i.c.casino ? stat('Casino', casinoOf(p) ? casinoOf(p).n : 'wird eingerichtet') : null,
        i.c && i.c.casino ? stat('Casino-Wert', fmtShort(i.c.casino)) : null),
      news.length ? el('ul.fnews', news.map(newsLine)) : el('p.fcard__quiet', 'Noch keine Highlights.'),
      el('div.fcard__actions',
        el('button.btn.btn--pink.btn--sm', { type: 'button', onclick: () => openDuelSetup(p) }, '⚔️ Duell'),
        el('a.btn.btn--cyan.btn--sm', { href: profileHref(p.id) }, '👤 Profil'),
        casinoOf(p) ? el('a.btn.btn--gold.btn--sm', { href: `#/besuch/${encodeURIComponent(p.id)}` }, '🏗️ Casino') : null,
        el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => openCompare(p) }, '📊 Vergleich'),
        removeBtn(id, p.name)));
  }

  function removeBtn(id, name) {
    return el('button.btn.btn--ghost.btn--sm.fcard__remove', {
      type: 'button', 'aria-label': `${name} entfernen`,
      onclick: async () => {
        const ok = await confirmDialog(`${name} aus deiner Freundesliste entfernen? Ihr seid dann auf beiden Seiten nicht mehr befreundet.`, { ok: 'Entfernen', cancel: 'Behalten', title: 'Freund entfernen?' });
        if (!ok || !alive) return;
        try {
          await dropFriend(id);
        } catch (e) {
          if (e.status !== 404) { toast('Entfernen hat nicht geklappt. Ist der Server erreichbar?', 'warn'); return; }
        }
        st.removeFriend(id);
        data.delete(id);
        paintAll();
      },
    }, '✕');
  }

  function paintGrid() {
    const ids = st.friends();
    grid.replaceChildren(...ids.map(card));
    grid.hidden = !ids.length;
  }

  // ---------- Vergleich
  function openCompare(p) {
    const me = meRow();
    const a = me.info;
    const b = p.info || {};
    const h2h = duelCache.filter((d) => d.status === 'done' && (d.from === p.id || d.to === p.id));
    const w = h2h.filter((d) => resultFor(d, me.id) === 'won').length;
    const l = h2h.filter((d) => resultFor(d, me.id) === 'lost').length;
    const rows = [
      ['Chips', me.chips, p.chips, fmt],
      ['Heute', todayOf(me), todayOf(p), signed],
      ['Runden', a.rounds || 0, b.rounds || 0, fmt],
      ['Größter Gewinn', a.biggest || 0, b.biggest || 0, fmt],
      ['Rekord-Guthaben', a.peak || 0, b.peak || 0, fmt],
      ['Freispiele ausgelöst', a.bonus || 0, b.bonus || 0, fmt],
      ['Duelle gewonnen', a.duelW || 0, b.duelW || 0, fmt],
      ['Casino-Wert', (a.c && a.c.casino) || 0, (b.c && b.c.casino) || 0, fmt],
      ['Abzeichen', a.ach || 0, b.ach || 0, fmt],
    ];
    let score = [0, 0];
    const body = el('div.fcmp',
      el('div.fcmp__head', el('div', avatar(me), el('b', 'Du')), el('span.fcmp__vs', 'VS'), el('div', avatar(p), el('b', p.name))),
      el('table.fcmp__table', el('tbody', rows.map(([label, x, y, f]) => {
        if (x > y) score[0]++;
        if (y > x) score[1]++;
        return el('tr',
          el(`td.fcmp__v${x > y ? '.is-best' : ''}`, f(x)),
          el('th', label),
          el(`td.fcmp__v${y > x ? '.is-best' : ''}`, f(y)));
      }))),
      el('p.fcmp__h2h', h2h.length ? `Eure Duelle: ${w} : ${l}${h2h.length - w - l ? ` (${h2h.length - w - l}× unentschieden)` : ''}` : 'Ihr habt noch kein Duell gespielt.'),
      el('p.fcmp__sum', score[0] > score[1] ? `Du liegst in ${score[0]} von ${rows.length} Wertungen vorn! 💪`
        : score[1] > score[0] ? `${p.name} liegt in ${score[1]} von ${rows.length} Wertungen vorn – Zeit für ein Duell!` : 'Gleichstand – Zeit für ein Duell!'));
    modal({
      title: '📊 Vergleich', body, cls: 'modal--std.modal--cmp',
      actions: [
        { label: 'Schließen', cls: 'btn--ghost' },
        { label: '⚔️ Duell starten', cls: 'btn--pink', onClick: () => setTimeout(() => openDuelSetup(p), 280) },
      ],
    });
  }

  // ---------- Duelle
  function paintDuels() {
    const me = st.player().id;
    const head2 = el('div.panel__head', el('h2', '⚔️ Slot-Duelle'));
    const rules = el('p.fduels__rules', `Gleicher Automat, gleicher Einsatz, ${DUEL_SPINS} Spins: Wer mehr gewinnt, gewinnt das Duell. Zwischen euch werden keine Chips verschoben.`);
    if (duelsOk === false) {
      duelPanel.replaceChildren(head2, rules, el('p.fduels__off', 'Duelle sind gerade nicht erreichbar. Versuch es gleich noch einmal.'));
      return;
    }
    const inc = duelCache.filter((d) => d.to === me && d.status === 'open');
    const out = duelCache.filter((d) => d.from === me && d.status === 'open');
    const done = duelCache.filter((d) => d.status !== 'open').slice(0, 6);
    const desc = (d) => `${MACHINES[d.machine] ? MACHINES[d.machine].name : d.machine} · ${d.spins} Spins à ${fmt(d.bet)}`;
    const parts = [head2];
    if (inc.length) {
      parts.push(el('h3.fduels__sub', 'Herausforderungen an dich'), ...inc.map((d) => el('div.duel-row.is-incoming',
        el('span.duel-row__art', { html: symSvg(MACHINES[d.machine] ? MACHINES[d.machine].token.sym : 'star') }),
        el('div.duel-row__text', el('b', `${d.fromName} fordert dich heraus!`), el('small', `${desc(d)} · ${ago(d.created)}`)),
        el('div.duel-row__btns',
          el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => acceptDuel(d) }, 'Annehmen'),
          el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => declineDuel(d) }, 'Ablehnen')))));
    }
    if (out.length) {
      parts.push(el('h3.fduels__sub', 'Warten auf Antwort'), ...out.map((d) => el('div.duel-row',
        el('span.duel-row__art', { html: symSvg(MACHINES[d.machine] ? MACHINES[d.machine].token.sym : 'star') }),
        el('div.duel-row__text', el('b', `${d.toName} ist dran`), el('small', `${desc(d)} · dein Ergebnis: ${fmt(d.fromScore)}`)))));
    }
    if (done.length) {
      parts.push(el('h3.fduels__sub', 'Ergebnisse'), ...done.map((d) => {
        const opp = d.from === me ? d.toName : d.fromName;
        const r = resultFor(d, me);
        const mine = d.from === me ? d.fromScore : d.toScore;
        const theirs = d.from === me ? d.toScore : d.fromScore;
        const label = r ? `${RESULT_TEXT[r]} · ${fmt(mine)} : ${fmt(theirs)}` : d.status === 'declined' ? (d.from === me ? 'abgelehnt' : 'von dir abgelehnt') : 'abgelaufen';
        return el(`div.duel-row.is-${r || 'closed'}`,
          el('span.duel-row__res', r === 'won' ? '🏆' : r === 'lost' ? '💔' : r === 'draw' ? '🤝' : '⌛'),
          el('div.duel-row__text', el('b', `gegen ${opp}`), el('small', `${desc(d)} · ${label}`)));
      }));
    }
    if (!inc.length && !out.length && !done.length) parts.push(el('p.fduels__none', duelsOk === null ? 'Lade Duelle …' : 'Noch keine Duelle. Fordere einen Freund heraus!'));
    parts.push(rules);
    duelPanel.replaceChildren(...parts);
  }

  function acceptDuel(d) {
    if (st.total() < d.bet * DUEL_SPINS || st.chips() < d.bet) {
      sfx.error();
      toast(`Für dieses Duell brauchst du ${fmt(d.bet * DUEL_SPINS)} Chips.`, 'warn', 3500);
      return;
    }
    pendingDuel = { role: 'to', id: d.id, from: d.from, name: d.fromName, machine: d.machine, bet: d.bet };
    go('duell');
  }

  async function declineDuel(d) {
    const ok = await confirmDialog(`Die Herausforderung von ${d.fromName} ablehnen?`, { ok: 'Ablehnen', cancel: 'Zurück', title: 'Duell ablehnen?' });
    if (!ok) return;
    try {
      await answerDuel(d.id, { decline: true });
    } catch {
      toast('Das hat nicht geklappt – das Duell ist vielleicht schon vorbei.', 'warn');
    }
    refreshDuels();
  }

  function paintAll() {
    if (!alive) return;
    paintRequests();
    paintToday();
    paintGrid();
    paintSearch();
    paintDuels();
  }

  // ---------- Laden
  async function load() {
    const ids = st.friends();
    const [fr, all] = await Promise.allSettled([fetchFriends(ids), fetchBoard()]);
    if (!alive) return;
    if (fr.status === 'fulfilled') {
      data.clear();
      for (const p of fr.value) data.set(p.id, p);
      loaded = true;
    }
    if (all.status === 'fulfilled') {
      board = all.value;
      boardOk = true;
      // Freunde, die (noch) nicht über /friends kamen, aus der Rangliste ergänzen
      for (const p of board) if (ids.includes(p.id) && !data.has(p.id)) data.set(p.id, p);
    } else boardOk = false;
    paintAll();
  }

  paintAll();
  load();
  refreshSocial();
  const offDuels = onDuels(() => alive && paintAll());
  const offFriends = st.on('friends', () => alive && paintAll());
  const timer = setInterval(load, 20000);
  return () => {
    alive = false;
    clearInterval(timer);
    offDuels();
    offFriends();
  };
}

// ---------------------------------------------------------------- Duell einrichten

function openDuelSetup(p) {
  let machine = localStorage.getItem('friendsCasino.duelMachine') || 'fortune';
  if (!MACHINES[machine]) machine = 'fortune';
  let bet = Number(localStorage.getItem('friendsCasino.duelBet')) || 100;
  if (!BETS.includes(bet)) bet = 100;

  const machines = el('div.dsetup__machines', { role: 'radiogroup', 'aria-label': 'Automat' });
  const bets = el('div.dsetup__bets', { role: 'radiogroup', 'aria-label': 'Einsatz pro Spin' });
  const cost = el('p.dsetup__cost');
  const paint = () => {
    machines.replaceChildren(...DUEL_MACHINES.map((id) => {
      const m = MACHINES[id];
      return el(`button.dsetup__m${id === machine ? '.is-on' : ''}`, {
        type: 'button', role: 'radio', 'aria-checked': String(id === machine), onclick: () => { machine = id; sfx.click(); paint(); },
      }, el('span', { html: symSvg(m.scatter) }), el('b', m.name), el('small', m.kind));
    }));
    bets.replaceChildren(...BETS.map((b) => el(`button.dsetup__b${b === bet ? '.is-on' : ''}`, {
      type: 'button', role: 'radio', 'aria-checked': String(b === bet), disabled: st.total() < b * DUEL_SPINS,
      onclick: () => { bet = b; sfx.chip(); paint(); },
    }, chipIcon(), fmt(b))));
    const need = bet * DUEL_SPINS;
    cost.replaceChildren(`${DUEL_SPINS} Spins kosten dich bis zu `, el('b', `${fmt(need)} Chips`), ' – Gewinne behältst du wie immer.');
    cost.classList.toggle('is-warn', st.total() < need);
  };
  paint();
  modal({
    title: `⚔️ Duell gegen ${p.name}`,
    cls: 'modal--std.modal--duel',
    body: el('div.dsetup',
      el('p.dsetup__intro', `Du spielst zuerst ${DUEL_SPINS} Spins, danach ist ${p.name} mit demselben Automaten und Einsatz dran. Wer mehr gewinnt, gewinnt das Duell.`),
      el('h3', 'Automat'), machines,
      el('h3', 'Einsatz pro Spin'), bets,
      cost),
    actions: [
      { label: 'Abbrechen', cls: 'btn--ghost' },
      {
        label: 'Duell starten', cls: 'btn--gold',
        onClick: () => {
          if (st.total() < bet * DUEL_SPINS || st.chips() < bet) { sfx.error(); toast('Dafür hast du gerade nicht genug Chips.', 'warn'); return; }
          localStorage.setItem('friendsCasino.duelMachine', machine);
          localStorage.setItem('friendsCasino.duelBet', bet);
          pendingDuel = { role: 'from', to: p.id, name: p.name, machine, bet };
          go('duell');
        },
      },
    ],
  });
}

// ---------------------------------------------------------------- Seite „Duell“

export function mountDuel(root) {
  const d = pendingDuel;
  pendingDuel = null;
  if (!d || !MACHINES[d.machine]) {
    setTimeout(() => go('freunde'), 0);
    return null;
  }
  const m = MACHINES[d.machine];
  let sent = null;

  const submit = (score) => {
    if (!sent) {
      sent = (d.role === 'from'
        ? createDuel({ to: d.to, machine: d.machine, bet: d.bet, spins: DUEL_SPINS, score })
        : answerDuel(d.id, { score })
      ).then((res) => ({ ok: true, res }), (error) => ({ ok: false, error }));
    }
    return sent;
  };

  const view = mountMachine(root, m, {
    duel: {
      id: d.id || 'neu', bet: d.bet, spins: DUEL_SPINS, name: d.name,
      onDone: async (score) => {
        const r = await submit(score);
        showResult(d, score, r);
        refreshDuels();
      },
      onLeave: (score, left) => {
        if (left >= DUEL_SPINS) return; // noch kein Spin: kein Duell
        submit(score).then((r) => {
          if (!r.ok) { toast('Dein Duell-Ergebnis konnte nicht gesendet werden.', 'warn', 4000); return; }
          if (d.role === 'from') toast(`⚔️ Herausforderung an ${d.name} gesendet (${fmt(score)} Chips).`, 'info', 4000);
          refreshDuels();
        });
      },
    },
  });
  return view;
}

function showResult(d, score, r) {
  const again = () => go('freunde');
  if (!r.ok) {
    const closed = r.error && r.error.status === 409;
    modal({
      title: 'Ergebnis nicht gesendet',
      body: el('p', closed ? 'Dieses Duell ist schon beendet oder abgelaufen.' : 'Der Server ist gerade nicht erreichbar. Deine Gewinne aus den Spins hast du natürlich behalten.'),
      actions: [{ label: 'Zu den Freunden', cls: 'btn--gold', onClick: again }],
    });
    return;
  }
  if (d.role === 'from') {
    sfx.win();
    modal({
      title: '⚔️ Herausforderung gesendet!',
      cls: 'modal--std.modal--duelres',
      body: el('div.dres',
        el('div.dres__score', chipIcon(), fmt(score)),
        el('p', `Das ist dein Ergebnis aus ${DUEL_SPINS} Spins. Jetzt ist ${d.name} dran – das Ergebnis siehst du unter „Freunde“, sobald gespielt wurde.`)),
      actions: [
        { label: 'Weiter spielen', cls: 'btn--ghost', onClick: () => go(`slots/${d.machine}`) },
        { label: 'Zu den Freunden', cls: 'btn--gold', onClick: again },
      ],
    });
    return;
  }
  const duel = r.res && r.res.duel;
  const me = st.player().id;
  const res = duel ? resultFor(duel, me) : null;
  if (duel && res) st.noteDuel(duel.id, res, d.name);
  if (res === 'won') { sfx.bigWin(); confetti(180); } else if (res === 'lost') sfx.lose(); else sfx.win();
  const theirs = duel ? duel.fromScore : 0;
  modal({
    title: res === 'won' ? '🏆 Duell gewonnen!' : res === 'lost' ? '💔 Duell verloren' : '🤝 Unentschieden!',
    cls: `modal--std.modal--duelres.is-${res || "draw"}`,
    body: el('div.dres',
      el('div.dres__vs',
        el('div', el('small', 'Du'), el('b', fmt(score))),
        el('span', ':'),
        el('div', el('small', d.name), el('b', fmt(theirs)))),
      el('p', res === 'won' ? `Stark! Du hast ${d.name} geschlagen.` : res === 'lost' ? `${d.name} war diesmal besser. Revanche?` : 'Exakt gleich viel – unglaublich!')),
    actions: [
      { label: 'Zu den Freunden', cls: 'btn--ghost', onClick: again },
      { label: '⚔️ Revanche', cls: 'btn--pink', onClick: () => setTimeout(() => openDuelSetup({ id: d.from, name: d.name }), 280) },
    ],
  });
}
