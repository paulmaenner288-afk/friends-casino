// Mein Casino – kleine Karten: in der Lobby (eigenes Casino) und in Profilen (Casino eines Spielers).

import { el, fmt } from '../util.js';
import * as st from '../state.js';
import * as L from './logic.js';
import { miniHouse, casinoOf } from './scene.js';
import { chipIcon } from '../ui.js';
import { sfx } from '../audio.js';

/** Karte in der Lobby. → { el, destroy() } */
export function casinoCard() {
  const node = el('a.ccard', { href: '#/meincasino', onclick: () => sfx.click() });
  let sum = null;

  const paint = () => {
    const c = st.player().casino;
    if (!c) {
      sum = null;
      node.setAttribute('aria-label', 'Mein Casino: jetzt gründen');
      node.replaceChildren(miniHouse(null),
        el('span.ccard__text', el('small', 'NEU · MEIN CASINO'), el('b', 'Bau dein eigenes Casino!'), el('span', 'Aus deinen Chips wird ein Haus voller Automaten, Tische und Gäste.')),
        el('span.ccard__cta', 'Loslegen'));
      return;
    }
    const t = L.till(c);
    const pr = L.progress(c);
    sum = el('b', fmt(t.chips));
    node.setAttribute('aria-label', `Mein Casino: ${c.n}, ${pr.pct} Prozent fertig`);
    node.replaceChildren(miniHouse(c),
      el('span.ccard__text', el('small', 'MEIN CASINO'), el('b', c.n),
        el('span', pr.pct === 100 ? 'Komplett ausgebaut ★★★★★' : `${pr.pct} % geschafft`, L.hourRate(c) ? ` · +${fmt(L.hourRate(c))} pro Std.` : ''),
        el('span.mc-bar', { style: { '--p': String(pr.pct / 100) } }, el('i'))),
      el('span.ccard__till', el('small', t.full ? 'Kasse voll' : 'In der Kasse'), el('span', chipIcon(), sum)));
  };
  paint();
  const tick = setInterval(() => {
    const c = st.player().casino;
    if (sum && c && !document.hidden) sum.textContent = fmt(L.till(c).chips);
  }, 2000);
  const off = st.on('casino', paint);
  return { el: node, destroy() { clearInterval(tick); off(); } };
}

/** Bereich im Spielerprofil. p: Spieler-Datensatz, me: das eigene Profil. → Knoten oder null */
export function casinoPanel(p, me = false) {
  const c = me ? st.player().casino : casinoOf(p);
  const worth = (p.info && p.info.c && p.info.c.casino) || 0;
  if (!c && !worth) return null;
  const pr = c ? L.progress(c) : null;
  return el('section.panel',
    el('div.panel__head', el('h2', '🏗️ Casino'), el('span.link', `Wert ${fmt(c ? L.value(c) : worth)}`)),
    c ? el('a.ccard.ccard--flat', { href: me ? '#/meincasino' : `#/besuch/${encodeURIComponent(p.id)}` }, miniHouse(c),
      el('span.ccard__text', el('b', c.n), el('span', `${pr.pct} % ausgebaut · ${c.o} von ${L.partSections(1).length} Abschnitten`), el('span.mc-bar', { style: { '--p': String(pr.pct / 100) } }, el('i'))),
      el('span.ccard__cta', me ? 'Ansehen' : '👋 Besuchen'))
      : el('p.muted', 'Wird gerade eingerichtet – bald kann man hier zu Besuch kommen.'));
}
