// Casino-Tour – Oberfläche: Karte in der Lobby, Leiste im Spiel und die Schatzkiste.

import { el, fmt, sleep, calm } from './util.js';
import * as st from './state.js';
import { GAMES } from './state.js';
import { gameForPath } from './howto-data.js';
import { modal, confirmDialog, chipIcon } from './ui.js';
import { sfx } from './audio.js';
import { coinRain, confetti, countUp } from './fx.js';
import { CHEST_MAX, CHEST_MIN, PAID_PER_DAY, doneCount, indexOfGame, isComplete, isDone, itemById, nextOpen, taskById } from './tour-logic.js';
import { dropTour, openChest, paidLeft, startTour, swapTask, tour, tours } from './tour-state.js';

const gameOf = (t, i) => taskById(t.t[i]).game;
const hrefOf = (key) => `#/${GAMES[key].path}`;

/** Was gibt es heute noch? (steht vor dem Start da, damit niemand überrascht wird) */
function chestText() {
  const left = paidLeft();
  if (!left) return 'Deine Chips-Touren für heute sind geschafft. Weitere Touren sind nur zum Spaß.';
  return `In der Schatzkiste: ${fmt(CHEST_MIN)} bis ${fmt(CHEST_MAX)} Chips. Heute noch ${left} von ${PAID_PER_DAY} Touren mit Chips.`;
}

// ---------------------------------------------------------------- Lobby

/** Karte in der Lobby. → { el, destroy() } */
export function tourCard() {
  const node = el('section.tour', { 'aria-label': 'Casino-Tour', dataset: { part: 'tour' } });

  function paint() {
    const t = tour();
    const n = tours().n;
    if (!t) {
      node.className = 'tour';
      node.replaceChildren(
        el('div.tour__icon', { 'aria-hidden': 'true' }, '🧭'),
        el('div.tour__text',
          el('b', 'Casino-Tour', n ? el('small.tour__n', `${fmt(n)} geschafft`) : null),
          el('span', '5 Spiele, 5 kleine Aufgaben, eine Schatzkiste.'),
          el('small', chestText())),
        el('button.btn.btn--gold.tour__go', { type: 'button', onclick: () => { sfx.taskDone(); startTour(); } }, 'Tour starten'));
      return;
    }
    const done = doneCount(t);
    const next = nextOpen(t);
    node.className = `tour is-active${next < 0 ? ' is-complete' : ''}`;
    const stops = t.t.map((id, i) => {
      const task = taskById(id);
      const g = GAMES[task.game];
      const ok = isDone(t, i);
      return el(`li.tstop${ok ? '.is-done' : ''}${i === next ? '.is-next' : ''}`,
        el('a.tstop__link', { href: hrefOf(task.game), onclick: () => sfx.click() },
          el('span.tstop__icon', { 'aria-hidden': 'true' }, ok ? '✓' : g.icon),
          el('span.tstop__text', el('b', g.name), el('span', task.text), !ok && task.hint ? el('small', task.hint) : null),
          el('span.tstop__p', `${t.p[i]}/${task.goal}`)),
        !ok && !t.sw ? el('button.tstop__swap', { type: 'button', 'aria-label': `Aufgabe „${task.text}“ tauschen`, title: 'Aufgabe tauschen (einmal pro Tour)', onclick: () => askSwap(i) }, '⇄') : null);
    });
    node.replaceChildren(
      el('div.tour__head',
        el('div.tour__icon', { 'aria-hidden': 'true' }, next < 0 ? '🎁' : '🧭'),
        el('div.tour__text', el('b', 'Casino-Tour', el('small.tour__n', `${done} von ${t.t.length} geschafft`)), el('small', next < 0 ? 'Alle Aufgaben geschafft – deine Schatzkiste wartet!' : chestText())),
        next < 0
          ? el('button.btn.btn--gold.tour__go', { type: 'button', onclick: chestFlow }, 'Schatzkiste öffnen')
          : el('a.btn.btn--gold.tour__go', { href: hrefOf(gameOf(t, next)), onclick: () => sfx.click() }, done || t.p.some((x) => x > 0) ? 'Weiter' : 'Los geht’s')),
      el('ol.tstops', stops),
      next < 0 ? '' : el('div.tour__foot',
        el('span', t.sw ? 'Getauscht hast du schon.' : 'Eine Aufgabe darfst du mit ⇄ tauschen.', ' Pause geht jederzeit, dein Fortschritt bleibt.'),
        el('button.linkish', { type: 'button', onclick: askDrop }, 'Tour beenden')));
  }

  async function askSwap(i) {
    const id = tour().t[i];
    sfx.click();
    const ok = await confirmDialog(`„${taskById(id).text}“ gegen eine andere Aufgabe tauschen? Das geht einmal pro Tour.`, { ok: 'Tauschen', title: 'Aufgabe tauschen' });
    const t = tour();
    if (ok && t && t.t[i] === id && swapTask(i)) sfx.flip();
  }
  async function askDrop() {
    sfx.click();
    if (await confirmDialog('Diese Tour ohne Schatzkiste beenden? Du kannst danach jederzeit eine neue starten.', { ok: 'Beenden', cancel: 'Weiterspielen', title: 'Tour beenden' })) dropTour();
  }

  paint();
  const off = st.on('tour', paint);
  return { el: node, destroy: off };
}

// ---------------------------------------------------------------- Leiste im Spiel

/** Leiste mit Aufgabe und Fortschritt in ein Spiel einsetzen. → Aufräum-Funktion oder null */
export function mountTourBar(view, path) {
  const game = gameForPath(path);
  const t0 = tour();
  if (!game || !t0 || indexOfGame(t0, game) < 0) return null;
  const node = el('div.tbar', { role: 'status' });

  function paint(info) {
    const t = tour();
    const i = t ? indexOfGame(t, game) : -1;
    if (i < 0) { node.remove(); return; }
    const task = taskById(t.t[i]);
    const ok = isDone(t, i);
    const next = nextOpen(t, i);
    node.className = `tbar${ok ? ' is-done' : ''}`;
    node.replaceChildren(
      el('span.tbar__icon', { 'aria-hidden': 'true' }, ok ? '✓' : '🧭'),
      el('span.tbar__text', ok ? 'Aufgabe geschafft!' : task.text),
      ok ? '' : el('span.tbar__track', { 'aria-hidden': 'true' }, el('i', { style: { width: `${(t.p[i] / task.goal) * 100}%` } })),
      ok ? '' : el('b.tbar__p', `${t.p[i]}/${task.goal}`),
      !ok ? '' : next < 0
        ? el('button.btn.btn--gold.btn--sm.tbar__go', { type: 'button', onclick: chestFlow }, '🎁 Schatzkiste')
        : el('a.btn.btn--gold.btn--sm.tbar__go', { href: hrefOf(gameOf(t, next)), onclick: () => sfx.click() }, `Weiter: ${GAMES[gameOf(t, next)].name} ▸`));
    if (info && info.i === i) {
      node.classList.add(info.done ? 'is-hit' : 'is-tick');
      if (info.done) setTimeout(() => { if (node.isConnected) sfx.taskDone(); }, 500);
    }
  }

  paint();
  const box = view.querySelector('.gx');
  const head = view.querySelector('.game-head');
  const streak = box && box.querySelector(':scope > .sbar');
  if (streak) {
    // Serie und Aufgabe teilen sich eine Zeile, damit das Spielfeld auf dem Handy groß bleibt.
    const row = el('div.gx__tops');
    streak.before(row);
    row.append(node, streak);
  } else if (box) box.prepend(node);
  else if (head) { head.after(node); view.classList.add('has-tbar'); } else return null;
  return st.on('tour', paint);
}

// ---------------------------------------------------------------- Schatzkiste

let opening = false;
export async function chestFlow() {
  const t = tour();
  if (opening || !t || !isComplete(t)) return;
  opening = true;
  const r = openChest();
  if (!r) { opening = false; return; }
  const box = el('div.chest', { 'aria-hidden': 'true' }, el('div.chest__glow'), el('div.chest__lid'), el('div.chest__base', el('i')));
  const out = el('div.chest__out', { 'aria-live': 'polite' });
  let released = false;
  const release = () => { if (!released) { released = true; st.release(r.chips); st.emit('chest', r); } };
  const dlg = modal({
    title: 'Deine Schatzkiste',
    cls: 'modal--chest',
    body: el('div.chest-wrap', box, out),
    actions: [{ label: 'Super!', cls: 'btn--gold' }],
    onClose: () => { opening = false; release(); },
  });
  sfx.chest();
  box.classList.add('is-shaking');
  await sleep(calm() ? 100 : 650);
  box.classList.remove('is-shaking');
  box.classList.add('is-open');
  if (!dlg.root.isConnected) return;
  confetti(130);
  const num = el('b.chest__num', '0');
  const item = r.item && itemById(r.item);
  out.replaceChildren(
    r.chips ? el('div.chest__chips', chipIcon(), num) : el('p.chest__fun', '🎉 Tour geschafft – diese Runde war nur zum Spaß.'),
    item ? el('div.chest__item', el('span', item.icon), el('div', el('small', 'Neues Sammelstück im Profil'), el('b', item.name))) : '',
    el('p.muted', r.n === 1 ? 'Das war deine erste Casino-Tour!' : `Das war deine ${fmt(r.n)}. Casino-Tour.`));
  if (r.chips) {
    coinRain(50, 1500);
    release();
    await countUp(num, 0, r.chips, 1100, '+');
  } else release();
}
