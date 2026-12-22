// Serien-Anzeige: Flamme, laufende Serie, eigener Rekord und der nächste Rekord der Freunde.
// Eine flache Leiste im Spiel – sie liegt im Seitenfluss und verdeckt deshalb nichts.

import { el } from './util.js';
import * as st from './state.js';
import { fetchFriends } from './sync.js';
import { sfx } from './audio.js';
import { confetti, toast } from './fx.js';
import { flameEl } from './flame.js';
import { STREAKS, flameLevel, nextTarget, targetText } from './streaks-logic.js';

// ---------------------------------------------------------------- Rekorde der Freunde (kurz gemerkt)

let cache = { at: 0, key: '', list: [] };
async function friendRecords() {
  const ids = st.friends();
  const key = [...ids].sort().join();
  if (key !== cache.key) cache = { at: 0, key, list: [] };
  if (!ids.length || Date.now() - cache.at < 60000) return cache.list;
  try {
    const list = await fetchFriends(ids);
    cache = { at: Date.now(), key, list: list.map((p) => ({ name: p.name, c: (p.info && p.info.c) || {} })) };
  } catch { /* offline: dann zählt der eigene Rekord */ }
  return cache.list;
}

/**
 * Leiste für ein Spiel. → { el, show(step), note(text), destroy() }
 * step kommt aus st.streakStep(); show() zeigt ihn, sobald das Ergebnis auf dem Tisch liegt.
 */
export function streakPanel(game) {
  const k = STREAKS[game];
  const flame = el('span.sbar__flame');
  const count = el('b.sbar__n');
  const best = el('span.sbar__best');
  const goal = el('span.sbar__goal');
  const node = el('div.sbar', { title: `Serie: ${k.what} in Folge` }, flame, el('span.sbar__cur', count, el('small', 'Serie')), best, goal);
  const c = () => st.player().stats.c;
  // Gezeigt wird immer der zuletzt aufgedeckte Stand, nicht der schon gespeicherte.
  let shown = { now: c()[k.cur] || 0, best: c()[k.best] || 0 };
  let friends = cache.list;
  let hold = null; // kurzer Zwischenruf („Neuer Rekord!“)
  let info = null; // Hinweis des Spiels („zählt nur bis 50 %“)
  let timer = null;
  let sound = null;
  let alive = true;

  function paint() {
    const lv = flameLevel(shown.now);
    node.className = `sbar sbar--${lv}${hold ? ` is-${hold.cls}` : ''}${info ? ' is-paused' : ''}`;
    flame.replaceChildren(flameEl(shown.now));
    count.textContent = String(shown.now);
    best.replaceChildren('Rekord ', el('b', String(shown.best)));
    goal.textContent = hold ? hold.text : info || targetText(nextTarget({ [k.cur]: shown.now, [k.best]: shown.best }, game, friends));
  }
  function call(text, cls, ms) {
    clearTimeout(timer);
    hold = { text, cls };
    timer = setTimeout(() => { hold = null; if (alive) paint(); }, ms);
  }

  function show(step) {
    if (!step || !alive) return;
    shown = { now: step.now, best: step.best };
    clearTimeout(timer);
    hold = null;
    if (step.dir > 0) {
      if (step.first && step.now >= 3) {
        call(`🏆 Neuer Rekord: ${step.now} in Folge!`, 'record', 2600);
        const r = node.getBoundingClientRect();
        confetti(70, r.left + r.width / 2, r.top + r.height / 2);
      }
      // Kurz nach dem Gewinn-Klang, damit man beides hört.
      clearTimeout(sound);
      if (step.now >= 3) sound = setTimeout(() => { if (alive) { if (step.first) sfx.record(); else sfx.streak(step.now); } }, 420);
      if (step.unlocked) {
        const r = step.unlocked;
        toast(el('div.ach-toast', el('span.ach-toast__icon', r.coinIcon), el('div', el('small', `${r.need}er-Serie! Neu im Profil:`), el('b', `${r.frameName}, „${r.titleName}“ und ${r.coinName}`))), 'ach', 4200);
      }
    } else if (step.dir < 0 && step.before >= 3) {
      call(`${step.before} in Folge – starker Lauf!`, 'over', 2600);
    }
    paint();
    if (step.dir > 0 && step.now >= 3) {
      node.classList.remove('is-pop');
      void node.offsetWidth;
      node.classList.add('is-pop');
    }
  }

  paint();
  friendRecords().then((l) => { friends = l; if (alive) paint(); });
  return {
    el: node,
    show,
    note(text) { if (info !== (text || null)) { info = text || null; paint(); } },
    destroy() { alive = false; clearTimeout(timer); clearTimeout(sound); },
  };
}
