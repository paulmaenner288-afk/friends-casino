// Lobby: Logo, Boni, große animierte Spielkacheln, Mini-Rangliste.

import { avatarEl, badgeEl, profileHref } from '../profile-ui.js';
import { el, fmt, countdown } from '../util.js';
import * as st from '../state.js';
import { ACHIEVEMENTS } from '../achievements.js';
import { fetchBoard } from '../sync.js';
import { symSvg } from '../symbols.js';
import { logoEl, chipIcon } from '../ui.js';
import { openDailyWheel, claimRescueFlow } from '../bonus.js';
import { sfx } from '../audio.js';
import { tourCard } from '../tour.js';
import { casinoCard } from '../casino/card.js';
import { INFO } from '../games/catalog.js';
import { MACHINES, MACHINE_ORDER } from '../games/slots-logic.js';

const CAT_KEY = 'friendsCasino.lobbyCat';
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');

const TILES = [
  { key: 'slots', href: '#/slots', title: 'Slots', tag: '7 Automaten · Freispiele · Risiko', badge: 'FREISPIELE', art: slotsArt },
  { key: 'blackjack', href: '#/blackjack', title: 'Blackjack', tag: 'Schlag den Dealer · 3:2', badge: 'KLASSIKER', art: blackjackArt },
  { key: 'poker', href: '#/poker', title: 'Poker', tag: 'Hold’em · auch mit Freunden', badge: 'ALL-IN', art: pokerArt },
  { key: 'roulette', href: '#/roulette', title: 'Roulette', tag: 'Europäisch · 0–36', badge: 'ROT ODER SCHWARZ', art: rouletteArt },
  { key: 'scratch', href: '#/rubbellos', title: 'Rubbellos', tag: 'Rubbeln & bis zu 100× gewinnen', badge: 'SOFORT', art: scratchArt },
  { key: 'coinflip', href: '#/coinflip', title: 'Coin Flip', tag: 'Kopf oder Zahl – doppelt oder nichts', badge: '50:50', art: coinArt },
  { key: 'plinko', href: '#/plinko', title: 'Plinko', tag: 'Kugel fällt durch die Stifte · bis ×1000', badge: 'BIS ×1000', art: plinkoArt },
];

function plinkoArt() {
  const rows = [2, 3, 4, 5];
  return el('div.art.art-plinko',
    el('div.art-plinko__pegs', rows.map((n) => el('div.art-plinko__row', Array.from({ length: n }, () => el('i'))))),
    el('div.art-plinko__ball'),
    el('div.art-plinko__slots', ['×29', '×4', '×0,3', '×0,3', '×4', '×29'].map((t, i) => el(`span.art-plinko__slot.s${Math.min(i, 5 - i)}`, t))));
}

function slotsArt() {
  const reel = (syms, d) => el('div.art-slots__reel', el('div.art-slots__strip', { style: { animationDuration: `${d}s` }, html: [...syms, ...syms].map((s) => symSvg(s, 'art-sym')).join('') }));
  return el('div.art.art-slots',
    reel(['seven', 'cherry', 'bell', 'diamond'], 1.6),
    reel(['diamond', 'seven', 'lemon', 'star'], 1.3),
    reel(['bell', 'wild', 'seven', 'cherry'], 1.9));
}

function miniCard(r, s, cls = '') {
  const red = s === '♥' || s === '♦';
  return el(`div.art-card${red ? '.is-red' : ''}${cls ? '.' + cls : ''}`, el('b', r), el('i', s));
}

function blackjackArt() {
  return el('div.art.art-bj', miniCard('A', '♠', 'c1'), miniCard('K', '♥', 'c2'), el('div.art-bj__21', '21'));
}

function pokerArt() {
  return el('div.art.art-poker',
    miniCard('A', '♥', 'p1'), miniCard('K', '♥', 'p2'), miniCard('D', '♥', 'p3'), miniCard('B', '♥', 'p4'), miniCard('10', '♥', 'p5'),
    el('div.art-poker__chips', el('i'), el('i'), el('i')));
}

function rouletteArt() {
  return el('div.art.art-roulette', el('div.art-roulette__wheel', el('div.art-roulette__hub')), el('div.art-roulette__ball'));
}

function scratchArt() {
  return el('div.art.art-scratch', el('div.art-scratch__ticket',
    el('div.art-scratch__cells', ...['seven', 'seven', 'star', 'seven'].map((s) => el('div.art-scratch__cell', { html: symSvg(s, 'art-sym') }))),
    el('div.art-scratch__foil'),
    el('div.art-scratch__shine')));
}

function emojiArt(icon) {
  return el('div.art.art-emoji', el('div.art-emoji__halo'), el('div.art-emoji__ring'), el('span.art-emoji__icon', { 'aria-hidden': 'true' }, icon));
}

function machineArt(m) {
  const top = Object.keys(m.pays).slice(-2).reverse();
  return el('div.art.art-machine', [top[1], m.token.sym, top[0]].map((s, i) => el(`span.art-machine__sym${i === 1 ? '.is-mid' : ''}`, { html: symSvg(s, 'art-sym') })));
}

function coinArt() {
  return el('div.art.art-coin', el('div.art-coin__coin', el('div.art-coin__face', '★'), el('div.art-coin__face.art-coin__face--back', 'C')));
}

export function mount(root, rest = []) {
  const S = st.player();
  const timers = [];

  // ---------- Kopfbereich
  const hero = el('section.hero',
    el('div.marquee', el('div.marquee__lights'), logoEl('xl'), el('p.hero__tag', 'Das Casino für dich und deine Freunde')),
    el('p.hero__hello', 'Hallo ', el('b', { style: { color: S.color } }, S.name), '! Dein Guthaben: ', el('span.hero__chips', chipIcon(), el('b#hero-chips', fmt(st.shownChips())))));
  const offChips = st.on('chips', (n) => { const b = root.querySelector('#hero-chips'); if (b) b.textContent = fmt(n); });

  // ---------- Boni
  const bonus = el('section.bonus-row');
  const paintBonus = () => {
    const ready = st.dailyReady();
    const daily = el(`button.bonus-card.bonus-card--daily${ready ? '.is-ready' : ''}`, {
      type: 'button',
      onclick: () => { if (st.dailyReady()) { sfx.click(); openDailyWheel(paintBonus); } },
      'aria-disabled': String(!ready),
    },
    el('div.bonus-card__icon.mini-wheel'),
    el('div.bonus-card__text',
      el('b', 'Tägliches Glücksrad'),
      ready ? el('span', 'Jetzt gratis drehen: 500 bis 5.000 Chips!') : el('span', 'Nächster Dreh in ', el('time.js-daily', countdown(st.msToMidnight())))),
    ready ? el('span.bonus-card__cta', 'DREHEN') : el('span.bonus-card__done', '✓'));

    const broke = st.isBroke();
    const rescueReady = st.rescueReady();
    const rescue = el(`button.bonus-card.bonus-card--rescue${rescueReady ? '.is-ready' : ''}`, {
      type: 'button',
      onclick: () => { if (st.rescueReady()) { sfx.click(); claimRescueFlow(paintBonus); } },
      'aria-disabled': String(!rescueReady),
    },
    el('div.bonus-card__icon', '🛟'),
    el('div.bonus-card__text',
      el('b', 'Rettungs-Chips'),
      rescueReady ? el('span', `Pleite? Hol dir jetzt ${fmt(st.RESCUE_CHIPS)} Chips!`)
        : broke ? el('span', 'Wieder verfügbar in ', el('time.js-rescue', countdown(st.rescueIn())))
          : el('span', `Wenn du unter ${fmt(st.BROKE_BELOW)} Chips fällst: ${fmt(st.RESCUE_CHIPS)} Chips alle 30 Minuten`)),
    rescueReady ? el('span.bonus-card__cta', 'HOLEN') : el('span.bonus-card__done', broke ? '⏳' : '🙂'));
    bonus.replaceChildren(daily, rescue);
  };
  paintBonus();
  timers.push(setInterval(() => {
    const d = bonus.querySelector('.js-daily');
    if (d) d.textContent = countdown(st.msToMidnight());
    const r = bonus.querySelector('.js-rescue');
    if (r) r.textContent = countdown(st.rescueIn());
    if ((d && st.dailyReady()) || (r && st.rescueReady())) paintBonus();
  }, 1000));
  const offStats = st.on('stats', paintBonus);

  // ---------- Spiele: Kategorien, Suche – jedes Spiel als große Kachel wie die Klassiker
  const bigTile = (t, i) => el(`a.tile.tile--${t.key}${t.palette ? `.tile--p${t.palette}` : ''}`, { href: t.href, style: { animationDelay: `${Math.min(i, 12) * 50}ms` }, onclick: () => sfx.click() },
    el('span.tile__badge', t.badge),
    t.art(),
    el('div.tile__body',
      el(`h2.tile__title${[...t.title].length > 10 ? '.is-long' : ''}`, t.title),
      el('p.tile__tag', t.tag),
      el('span.tile__play', 'Spielen ▸')),
    t.game ? el('span.tile__rounds', `${fmt(S.stats.rounds[t.game] || 0)} ${(S.stats.rounds[t.game] || 0) === 1 ? 'Runde' : 'Runden'}`) : null);
  const featured = TILES.map((t) => ({ ...t, game: t.key, cat: st.GAMES[t.key].cat }));
  const CAT_BADGE = { cards: 'KARTEN', table: 'TISCH', quick: 'SCHNELL', lottery: 'LOTTERIE', slots: 'AUTOMAT', mini: 'MINIGAME' };
  let pal = 0;
  const minis = [
    ...MACHINE_ORDER.map((id) => {
      const m = MACHINES[id];
      return { key: `slot-${id}`, cat: 'slots', title: m.name, tag: m.tag, href: `#/slots/${id}`, badge: 'AUTOMAT', palette: (pal++ % 10) + 1, art: () => machineArt(m) };
    }),
    ...Object.entries(st.GAMES).filter(([k]) => INFO[k] && !TILES.some((t) => t.key === k)).map(([k, g]) => ({
      key: k, game: k, cat: g.cat, title: g.name, tag: INFO[k].tag, href: `#/${g.path}`, badge: CAT_BADGE[g.cat] || 'NEU', palette: (pal++ % 10) + 1, art: () => emojiArt(g.icon),
    })),
  ];

  let cat = localStorage.getItem(CAT_KEY) || 'all';
  if (cat !== 'all' && !st.CATEGORIES[cat]) cat = 'all';
  // Direkt zu einer Kategorie: #/lobby/mini
  if (rest[0] === 'all' || st.CATEGORIES[rest[0]]) { cat = rest[0]; localStorage.setItem(CAT_KEY, cat); }
  let query = '';
  const countIn = (c) => featured.filter((t) => t.cat === c).length + minis.filter((g) => g.cat === c && g.game).length;
  const catBtns = {};
  const filterRow = el('div.lobby-filter__cats', { role: 'tablist', 'aria-label': 'Kategorien' },
    [['all', { name: 'Alle', icon: '✨' }], ...Object.entries(st.CATEGORIES)].map(([k, c]) => {
      const n = k === 'all' ? Object.keys(st.GAMES).length : countIn(k);
      catBtns[k] = el('button.lobby-filter__cat', {
        type: 'button', role: 'tab', 'aria-selected': String(k === cat),
        onclick: () => { cat = k; localStorage.setItem(CAT_KEY, k); sfx.click(); paintGames(); },
      }, el('span', { 'aria-hidden': 'true' }, c.icon), ` ${c.name} `, el('small', String(n)));
      return catBtns[k];
    }));
  const search = el('input.input.lobby-filter__search', {
    type: 'search', placeholder: 'Spiel suchen …', 'aria-label': 'Spiel suchen', autocomplete: 'off', enterkeyhint: 'search',
    oninput: (e) => { query = norm(e.target.value.trim()); paintGames(); },
  });
  const filter = el('div.lobby-filter', filterRow, el('label.lobby-filter__find', el('span', { 'aria-hidden': 'true' }, '🔍'), search));
  const listBox = el('div.lobby-list');
  const games = el('section.lobby-games', { 'aria-label': 'Spiele', dataset: { part: ['all', ...Object.keys(st.CATEGORIES)].join(' ') } }, filter, listBox);
  const all = [...featured, ...minis];
  function paintGames() {
    Object.entries(catBtns).forEach(([k, b]) => { b.classList.toggle('is-on', k === cat); b.setAttribute('aria-selected', String(k === cat)); });
    const hit = (g) => !query || norm(`${g.title} ${g.tag}`).includes(query);
    const inCat = (g) => query || cat === 'all' || g.cat === cat;
    const shown = all.filter((g) => inCat(g) && hit(g));
    if (!shown.length) { listBox.replaceChildren(el('p.lobby-empty', 'Kein Spiel gefunden – versuch es mit einem anderen Namen.')); return; }
    // Unter „Alle“ zuerst die sechs Klassiker, dann jede Kategorie für sich.
    const groups = cat === 'all' && !query
      ? [[null, featured], ...Object.entries(st.CATEGORIES).map(([k, c]) => [c, minis.filter((g) => g.cat === k)])]
      : query
        ? Object.entries(st.CATEGORIES).map(([k, c]) => [c, shown.filter((g) => g.cat === k)])
        : [[null, shown]];
    let i = 0;
    listBox.replaceChildren(...groups.filter(([, l]) => l.length).map(([c, l]) => el('div.lobby-group',
      c ? el('h3.lobby-group__title', `${c.icon} ${c.name}`) : null,
      el('div.tiles', l.map((g) => bigTile(g, i++))))));
  }
  paintGames();

  // ---------- Rangliste & Erfolge
  const mini = el('ol.mini-board', el('li.mini-board__loading', 'Rangliste wird geladen …'));
  const achCount = Object.keys(S.ach).length;
  const side = el('section.lobby-side',
    el('div.panel',
      el('div.panel__head', el('h2', '🏆 Rangliste'), el('a.link', { href: '#/rangliste' }, 'Alle ansehen ›')),
      mini),
    el('a.panel.panel--ach', { href: '#/profil' },
      el('div.panel__head', el('h2', '🎖️ Deine Abzeichen'), el('span.link', `${achCount}/${ACHIEVEMENTS.length}`)),
      el('div.ach-strip', ACHIEVEMENTS.slice(0, 20).map((a) => el(`span.ach-mini${S.ach[a.id] ? '.is-on' : ''}`, { title: a.name }, a.icon))),
      el('div.progress', el('i', { style: { width: `${(achCount / ACHIEVEMENTS.length) * 100}%` } }))));

  fetchBoard().then((list) => {
    const me = st.player();
    const merged = list.filter((p) => p.id !== me.id).concat([{ id: me.id, name: me.name, chips: st.total(), info: st.summary() }]);
    merged.sort((a, b) => b.chips - a.chips);
    const top = merged.slice(0, 5);
    const myRank = merged.findIndex((p) => p.id === me.id) + 1;
    mini.replaceChildren(...top.map((p, i) => el(`li${p.id === me.id ? '.is-me' : ''}`,
      el('span.mini-board__rank', ['🥇', '🥈', '🥉'][i] || `${i + 1}.`),
      avatarEl(p, '.avatar--sm'),
      el('a.mini-board__name', { href: profileHref(p.id) }, p.name, badgeEl(p)),
      el('span.mini-board__chips', fmt(p.chips)))));
    if (myRank > 5) mini.append(el('li.is-me', el('span.mini-board__rank', `${myRank}.`), avatarEl({ name: me.name, info: st.summary() }, '.avatar--sm'), el('a.mini-board__name', { href: profileHref(me.id) }, me.name), el('span.mini-board__chips', fmt(st.total()))));
  }).catch(() => {
    mini.replaceChildren(el('li.mini-board__loading', 'Rangliste gerade nicht erreichbar – dein Stand wird später übertragen.'));
  });

  const tour = tourCard();
  const mine = casinoCard();
  root.append(hero, bonus, mine.el, tour.el, el('div.lobby-grid', games, side));

  return () => {
    timers.forEach(clearInterval);
    offChips();
    offStats();
    tour.destroy();
    mine.destroy();
  };
}
