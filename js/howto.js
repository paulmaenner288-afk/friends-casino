// „So geht's“: kurze, einfache Erklärung jedes Spiels – Ziel, Ablauf und ein Gewinn-Beispiel.
// Erscheint als Knopf im Spielkopf (beim ersten Besuch automatisch) und auf der Regeln-Seite.

import { el } from './util.js';
import { modal } from './ui.js';
import { GAMES } from './state.js';
import { HOWTO, gameForPath } from './howto-data.js';

export { HOWTO, gameForPath };

/** Inhalt der Erklärung (für Dialog und Regeln-Seite). */
export function howtoBody(key) {
  const h = HOWTO[key];
  if (!h) return null;
  return el('div.howto',
    el('p.howto__goal', el('b', '🎯 Ziel: '), h.goal),
    el('h3.howto__h', 'So läuft es ab'),
    el('ol.howto__steps', h.steps.map((s) => el('li', s))),
    el('p.howto__ex', el('b', '💡 Beispiel: '), h.example),
    h.streak ? el('p.howto__ex.howto__ex--streak', el('b', '🔥 Serie: '), h.streak) : null);
}

export function openHowto(key) {
  const g = GAMES[key];
  const body = howtoBody(key);
  if (!g || !body) return null;
  return modal({ title: `${g.icon} So geht's: ${g.name}`, body, cls: 'modal--howto', actions: [{ label: 'Verstanden – los geht’s', cls: 'btn--gold' }] });
}

const SEEN_KEY = 'friendsCasino.howtoSeen';
const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch { return {}; } };

/** Knopf „So geht's“ in den Spielkopf einsetzen; beim ersten Besuch die Erklärung einmal zeigen. */
export function attachHowto(view, path, { auto = true } = {}) {
  const key = gameForPath(path);
  if (!key || !HOWTO[key]) return;
  const titles = view.querySelector('.game-head__titles');
  if (!titles || titles.querySelector('.howto-btn')) return;
  titles.append(el('button.howto-btn', { type: 'button', onclick: () => openHowto(key) }, '❓ So geht’s'));
  if (auto && !seen()[key]) {
    // Erst beim tatsächlichen Öffnen merken (die Seite kann beim Laden zweimal aufgebaut werden).
    setTimeout(() => {
      const s = seen();
      if (s[key] || !document.body.contains(titles) || document.querySelector('.modal-backdrop')) return;
      s[key] = 1;
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* egal */ }
      openHowto(key);
    }, 600);
  }
}
