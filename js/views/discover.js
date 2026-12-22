// Entdecken (#/entdecken): „Was ist neu?“ und „Was kann ich hier machen?“.

import { el, fmt } from '../util.js';
import { randInt } from '../rng.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { go, withIcon } from '../ui.js';
import { ACHIEVEMENTS } from '../achievements.js';
import { topStreak } from '../streaks-logic.js';
import * as L from '../casino/logic.js';
import { itemArt, guestArt } from '../casino/art.js';
import { NEWS, hasNews, markNewsSeen, newSince, seenNews } from '../news-data.js';

const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const link = (to, label, cls = '.btn--gold') => el(`a.btn.btn--sm${cls}`, { href: `#/${to}`, onclick: () => sfx.click() }, label);

/** Kleine Szene für das neueste Update: ein paar Attraktionen und Gäste aus „Mein Casino“. */
function newsArt() {
  const thing = (id, lv, k, w) => { const c = L.COLORS[k]; return el('div.dc-art__t', { style: { '--w': w, '--a': c.a, '--b': c.b, '--c': c.c }, html: itemArt(id, lv) }); };
  const guest = (k, w) => el('div.dc-art__g', { style: { '--w': w }, html: guestArt(k) });
  return el('div.dc-art.is-live', { 'aria-hidden': 'true' },
    thing('jukebox', 3, 2, 1), guest(1, 0.42), thing('fortune', 3, 3, 1.05), guest(6, 0.45), thing('goldhuhn', 3, 3, 1.2), guest(3, 0.42), thing('roulette', 3, 1, 1.15));
}

function newsView(fresh) {
  return NEWS.map((n, i) => {
    const isNew = fresh.includes(n.v);
    return el(`section.dc-news${i === 0 ? '.is-top' : ''}`,
      i === 0 ? newsArt() : null,
      el('header.dc-news__head',
        el('p.dc-news__v', `Version ${n.v}`, el('time', { datetime: n.date }, day(n.date)), isNew ? el('b.dc-new', 'NEU') : null),
        el('h2', n.title),
        n.text ? el('p', n.text) : null),
      el('div.dc-news__items', n.items.map((it) => el('article.dc-item',
        el('span.dc-item__icon', { 'aria-hidden': 'true' }, it.icon),
        el('div', el('h3', it.title), el('p', it.text)),
        link(it.to, it.cta, i === 0 ? '.btn--gold' : '.btn--ghost')))));
  });
}

/** Ein Spiel, das man noch nie gespielt hat (sonst irgendeins). */
function surprise() {
  const S = st.player();
  const all = Object.entries(st.GAMES);
  const open = all.filter(([k]) => !S.stats.rounds[k]);
  const list = open.length ? open : all;
  return list[randInt(list.length)][1];
}

function overview() {
  const S = st.player();
  const all = Object.keys(st.GAMES);
  const played = all.filter((k) => S.stats.rounds[k]).length;
  const c = S.casino;
  const top = topStreak(S.stats.c);
  const friends = st.friends().length;
  const { w, l } = { w: S.stats.c.duelsWon || 0, l: S.stats.c.duelsLost || 0 };
  const card = (icon, title, text, note, ...btns) => el('article.dc-card',
    el('header', el('span.dc-card__icon', { 'aria-hidden': 'true' }, icon), el('div', el('h2', title), note ? el('small', note) : null)),
    el('p', text),
    el('div.dc-card__btns', ...btns));

  return [
    el('div.dc-grid',
      el('article.dc-card.dc-card--wide',
        el('header', el('span.dc-card__icon', { 'aria-hidden': 'true' }, '🎰'), el('div', el('h2', 'Spiele'), el('small', `${played} von ${all.length} ausprobiert`))),
        el('p', `${all.length} Spiele vom Automaten bis zum Minigame. Jedes hat eine kurze „So geht’s“-Erklärung.`),
        el('div.dc-cats', Object.entries(st.CATEGORIES).map(([k, cat]) => el('a.dc-cat', { href: `#/lobby/${k}`, onclick: () => sfx.click() }, el('span', { 'aria-hidden': 'true' }, cat.icon), cat.name))),
        el('div.dc-card__btns',
          link('lobby/all', 'Alle Spiele'),
          el('button.btn.btn--sm.btn--cyan', { type: 'button', onclick: () => { sfx.click(); go(surprise().path); } }, '🎲 Überrasch mich'))),
      card('🏗️', 'Mein Casino', 'Bau aus deinen Chips ein eigenes Haus, vom Hinterhof bis zum Penthouse. Deine Gäste füllen die Kasse.',
        c ? `${c.n} · ${L.progress(c).pct} % geschafft` : 'Noch nicht gegründet', link('meincasino', c ? 'Zu meinem Casino' : 'Casino gründen')),
      card('🎁', 'Casino-Tour', 'Fünf Spiele, fünf kleine Aufgaben, am Ende eine Schatzkiste. Gut, um Neues auszuprobieren.',
        S.tours.n ? `${fmt(S.tours.n)} ${S.tours.n === 1 ? 'Tour' : 'Touren'} geschafft` : 'Noch keine Tour gemacht', link('lobby/tour', 'Zur Tour')),
      card('🔥', 'Serien', 'Wie oft liegst du hintereinander richtig? Coin Flip, Hi-Lo, Roulette, Blackjack, Börse und Dice zählen mit.',
        top ? `Dein Rekord: ${top} in Folge` : 'Noch kein Rekord', link('coinflip', 'Serie starten')),
      card('🤝', 'Freunde', 'Such nach Namen oder teile deinen Freundes-Link. Dann seht ihr, wie der Tag bei den anderen läuft.',
        friends ? `${friends} ${friends === 1 ? 'Freund' : 'Freunde'}` : 'Noch keine Freunde hinzugefügt', link('freunde', 'Zu den Freunden')),
      card('⚔️', 'Duelle', 'Fordere Freunde am Automaten heraus: zehn Drehs, der höhere Gewinn zählt. Chips wechseln dabei nicht den Besitzer.',
        w + l ? `${w} gewonnen, ${l} verloren` : 'Noch kein Duell gespielt', link('freunde/duelle', 'Duell starten')),
      card('🃏', 'Poker mit Freunden', 'Eröffne einen Tisch, lade bis zu fünf Freunde ein und spielt live. Üben kannst du gegen den Computer.', null, link('poker', 'Zum Poker')),
      card('🏆', 'Rangliste', 'Wer hat die meisten Chips, wer das wertvollste Casino? Von dort aus kannst du andere auch besuchen.', null, link('rangliste', 'Zur Rangliste')),
      card('👤', 'Profil', 'Bild, Rahmen, Titel und Status wählen, Abzeichen sammeln und die eigene Statistik ansehen.',
        `${Object.keys(S.ach).length} von ${ACHIEVEMENTS.length} Abzeichen`, link('profil', 'Zum Profil')),
      card('🎡', 'Gratis-Chips', 'Einmal am Tag am Glücksrad drehen. Und wer unter 100 Chips fällt, bekommt Rettungs-Chips.',
        st.dailyReady() ? 'Das Glücksrad ist bereit' : 'Heute schon gedreht', link('lobby', 'Zum Glücksrad')),
      card('📲', 'Gerät wechseln', 'Nimm deinen Spielstand mit aufs Handy, aufs iPad oder an den Computer.', null, link('profil/geraet', 'Gerät wechseln')),
      card('📜', 'Regeln und Fairness', 'Alle Spielregeln und Gewinnchancen, und wie der Zufall hier funktioniert.', null, link('regeln', 'Regeln lesen'))),
    el('p.dc-foot', 'Alles nur zum Spaß: Chips sind eine Spielwährung und kosten nie echtes Geld.'),
  ];
}

export function mount(root, rest = []) {
  // Ohne Angabe: erst die Neuigkeiten, wenn es welche gibt, sonst der Überblick.
  const tab = rest[0] === 'neu' ? 'neu' : rest[0] === 'alles' ? 'alles' : hasNews() ? 'neu' : 'alles';
  const fresh = newSince(seenNews());
  if (tab === 'neu') markNewsSeen();
  // Beim Neuladen derselbe Bereich (ohne neuen Eintrag im Verlauf).
  if (!rest[0]) history.replaceState(null, '', `#/entdecken/${tab}`);
  const t = (key, label) => el('a.board-tab', { href: `#/entdecken/${key}`, role: 'tab', 'aria-selected': String(tab === key), onclick: () => sfx.click() }, label, key === 'neu' && hasNews() ? el('i.dc-dot', { 'aria-label': 'Es gibt Neues' }) : null);
  root.append(
    el('div.page-head', el('h1.page-title', withIcon('🧭 Entdecken')), el('p.page-sub', 'Neuigkeiten und alles, was du hier machen kannst.')),
    el('div.board-tabs.dc-tabs', { role: 'tablist', 'aria-label': 'Bereich' }, t('neu', 'Was ist neu?'), t('alles', 'Was kann ich hier machen?')),
    el(`div.dc.dc--${tab}`, tab === 'neu' ? newsView(fresh) : overview()));
}
