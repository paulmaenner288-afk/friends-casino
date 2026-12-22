// Profil-Darstellung für alle Ansichten: Profilbild (Emoji oder Anfangsbuchstabe), Rahmen,
// Lieblingsabzeichen und Status. Die Daten kommen aus info (Server) bzw. st.summary() (ich).

import { el, safeColor } from './util.js';
import { ACHIEVEMENTS } from './achievements.js';
import { GAMES } from './state.js';
import { STREAKS, REWARDS, flameLevel, publicTitle, topStreak, unlockedWith } from './streaks-logic.js';
import { ITEMS, maskToItems } from './tour-logic.js';
import { flameEl } from './flame.js';

/** Profilbilder: Schlüssel (für den Server) → Emoji. */
export const AVATARS = {
  fox: '🦊', cat: '🐱', dog: '🐶', lion: '🦁', tiger: '🐯', panda: '🐼', koala: '🐨', frog: '🐸',
  monkey: '🐵', unicorn: '🦄', dragon: '🐉', shark: '🦈', octopus: '🐙', owl: '🦉', penguin: '🐧', bee: '🐝',
  alien: '👽', robot: '🤖', ghost: '👻', ninja: '🥷', cowboy: '🤠', wizard: '🧙', devil: '😈', cool: '😎',
  crown: '👑', rocket: '🚀', fire: '🔥', star: '⭐', diamond: '💎', clover: '🍀', cherry: '🍒', dice: '🎲',
  joker: '🃏', moneybag: '💰', trophy: '🏆', cocktail: '🍸',
};

/** Rahmen fürs Profil (Namensschild und Profilbild). */
export const THEMES = {
  neon: { name: 'Neon', a: '#ff2bd6', b: '#7a2bff' },
  gold: { name: 'Gold', a: '#ffd23f', b: '#c98a00' },
  fire: { name: 'Feuer', a: '#ff7a18', b: '#ff3864' },
  ice: { name: 'Eis', a: '#2de2e6', b: '#00b3ff' },
  jungle: { name: 'Dschungel', a: '#39ff88', b: '#0f9d4a' },
  galaxy: { name: 'Galaxie', a: '#b46bff', b: '#2de2e6' },
  // Flammen-Rahmen: freigeschaltet mit Serien (need = nötiger Rekord, flame = Stufe der Flamme).
  flamme: { name: 'Flamme', a: '#ffb02e', b: '#ff3c00', need: 5, flame: 1 },
  blauflamme: { name: 'Blaue Flamme', a: '#6fe3ff', b: '#2b5cff', need: 8, flame: 2 },
  goldflamme: { name: 'Goldflamme', a: '#fff0a0', b: '#ffae00', need: 12, flame: 3 },
};

export const BIO_MAX = 60;
const ACH = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const achievement = (id) => ACH[id] || null;

const info = (p) => (p && p.info) || {};
export const themeOf = (p) => (THEMES[info(p).theme] ? info(p).theme : 'neon');
export const avatarEmoji = (p) => AVATARS[info(p).avatar] || null;

/** Profilbild: Emoji, sonst Anfangsbuchstabe; Rahmen in der Profil-Farbe des Spielers. */
export function avatarEl(p, size = '') {
  const emoji = avatarEmoji(p);
  const t = THEMES[themeOf(p)];
  return el(`span.avatar${size}${emoji ? '.avatar--emoji' : ''}${info(p).theme ? '.avatar--ring' : ''}${t.flame ? `.avatar--flame.avatar--flame${t.flame}` : ''}`,
    { style: { '--c': safeColor(info(p).color), '--ta': t.a, '--tb': t.b }, 'aria-hidden': 'true' },
    emoji || String((p && p.name) || '?').slice(0, 1).toUpperCase());
}

/** Lieblingsabzeichen als kleines Symbol (mit Name als Tooltip). */
export function badgeEl(p) {
  const a = achievement(info(p).badge);
  return a ? el('span.pbadge', { title: `Lieblingsabzeichen: ${a.name}` }, a.icon) : null;
}

/** Titel aus den Serien („Serienheld“) – null, wenn keiner gewählt ist. */
export function titleEl(p) {
  const t = publicTitle(info(p).c);
  return t ? el('span.ptitle', t) : null;
}

/** Serien-Rekorde aller Spiele als Kacheln. c = Zähler (eigene oder öffentliche). */
export function streakGrid(c = {}) {
  return el('div.srec', Object.entries(STREAKS).map(([g, k]) => {
    const n = c[k.best] || 0;
    return el(`div.srec__i${flameLevel(n) ? '.is-hot' : ''}`, flameEl(n), el('b', String(n)), el('small', GAMES[g].name));
  }));
}

/** Belohnungen der Serien: was ist frei, was kommt noch? */
export function rewardList(c = {}) {
  const top = topStreak(c);
  return el('ul.srew', REWARDS.map((r) => {
    const on = unlockedWith(top, r);
    return el(`li.srew__i${on ? '.is-on' : ''}`, el('span.srew__icon', { 'aria-hidden': 'true' }, on ? r.coinIcon : '🔒'),
      el('div', el('b', `${r.need}er-Serie`), el('small', `Rahmen „${r.frameName}“ · Titel „${r.titleName}“ · ${r.coinName}`)));
  }));
}

/** Sammelstücke aus den Schatzkisten (Bitmuster). all: auch die fehlenden zeigen. */
export function souvenirShelf(mask, { all = false } = {}) {
  const own = new Set(maskToItems(mask).map((i) => i.id));
  const list = all ? ITEMS : ITEMS.filter((i) => own.has(i.id));
  return list.length ? el('div.souv', list.map((i) => el(`span.souv__i${own.has(i.id) ? '.is-on' : ''}`, { title: own.has(i.id) ? i.name : 'Noch nicht gefunden' }, el('span', own.has(i.id) ? i.icon : '?'), el('small', own.has(i.id) ? i.name : '???')))) : null;
}

/** Status-Text („Heute läuft’s!“) – leer, wenn keiner gesetzt ist. */
export function bioEl(p, cls = '') {
  const b = typeof info(p).bio === 'string' ? info(p).bio.trim() : '';
  return b ? el(`span.pbio${cls}`, `„${b}“`) : null;
}

/** Name mit Lieblingsabzeichen, im Farbverlauf des gewählten Rahmens. */
export function nameEl(p, tag = 'b') {
  const themed = !!info(p).theme;
  const t = THEMES[themeOf(p)];
  return el(`${tag}.pname${themed ? '.pname--themed' : ''}`, { style: { '--ta': t.a, '--tb': t.b } }, el('span.pname__text', String((p && p.name) || '?')), badgeEl(p));
}

/** Ziel-Link zum ausführlichen Profil. */
export const profileHref = (id) => `#/spieler/${encodeURIComponent(id)}`;
