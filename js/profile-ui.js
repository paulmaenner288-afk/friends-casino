// Profil-Darstellung für alle Ansichten: Profilbild (Emoji oder Anfangsbuchstabe), Rahmen,
// Lieblingsabzeichen und Status. Die Daten kommen aus info (Server) bzw. st.summary() (ich).

import { el, safeColor } from './util.js';
import { ACHIEVEMENTS } from './achievements.js';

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
  return el(`span.avatar${size}${emoji ? '.avatar--emoji' : ''}${info(p).theme ? '.avatar--ring' : ''}`,
    { style: { '--c': safeColor(info(p).color), '--ta': t.a, '--tb': t.b }, 'aria-hidden': 'true' },
    emoji || String((p && p.name) || '?').slice(0, 1).toUpperCase());
}

/** Lieblingsabzeichen als kleines Symbol (mit Name als Tooltip). */
export function badgeEl(p) {
  const a = achievement(info(p).badge);
  return a ? el('span.pbadge', { title: `Lieblingsabzeichen: ${a.name}` }, a.icon) : null;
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
