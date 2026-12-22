// Hi-Lo: Höher oder tiefer? Jeder richtige Tipp multipliziert deinen Gewinn.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import * as L from './hilo-logic.js';
import { cardEl } from '../cards.js';
import { pay, multText, floor2 } from './odds.js';
import { hiloCounts } from '../streaks-logic.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';

const pctText = (x) => `${String((x * 100).toFixed(1)).replace('.', ',')} %`;

export function mount(root) {
  let card = L.draw();
  let game = null; // { bet, mult, streak, over }
  const keep = keeper('hilo');
  const ui = shell(root, {
    key: 'hilo', title: 'Hi-Lo', sub: 'Höher oder tiefer? Gewinn wächst mit jedem Treffer',
    rules: [
      'Jede Karte wird aus einem vollen 52er-Deck gezogen. Ass ist die niedrigste, König die höchste Karte.',
      '„Höher oder gleich“ und „Tiefer oder gleich“: bei gleichem Wert hast du richtig getippt.',
      'Jeder Tipp zahlt 0,99 ÷ Chance (Quote 99 % pro Tipp). Der Faktor wird mit jedem Treffer multipliziert.',
      '„Überspringen“ zieht eine neue Karte, ohne etwas zu ändern. Auszahlen kannst du nach jedem Treffer.',
      'Verlässt du das Spiel mitten in einer Runde, wird automatisch ausgezahlt.',
      'Für deine 🔥-Serie zählen nur Tipps mit höchstens 60 % Chance (mit 🔥 markiert). Leichtere Tipps verändern sie nicht.',
    ],
  });
  const cardBox = el('div.hilo-card');
  const trail = el('div.hilo-trail');
  const hiBtn = el('button.btn.btn--lg.hilo-btn.hilo-btn--hi', { type: 'button', onclick: () => guess('hi') });
  const loBtn = el('button.btn.btn--lg.hilo-btn.hilo-btn--lo', { type: 'button', onclick: () => guess('lo') });
  const skipBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: skip }, '⤼ Überspringen');
  const multEl = el('b', '1,00×');
  const winEl = el('b', '0');
  ui.stage.append(el('div.hilo-table',
    el('div.hilo-main', loBtn, el('div.hilo-center', cardBox, skipBtn), hiBtn),
    el('div.hilo-stats', el('div', el('small', 'Faktor'), multEl), el('div', el('small', 'Gewinn'), winEl)),
    trail));

  const bet = betBox('hilo', { onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'START');
  ui.bar.append(bet.el, el('div.gx__actions', goBtn));

  function showCard(c, deal = true) {
    cardBox.replaceChildren(cardEl(c, { deal }));
  }

  function paint() {
    const live = game && !game.over;
    const ph = L.chance(card, 'hi');
    const pl = L.chance(card, 'lo');
    const hot = (p) => (hiloCounts(p) ? ' · 🔥' : '');
    hiBtn.replaceChildren(el('span', '▲ Höher oder gleich'), el('small', `${pctText(ph)} · ${multText(L.factor(card, 'hi'), 2)}${hot(ph)}`));
    loBtn.replaceChildren(el('span', '▼ Tiefer oder gleich'), el('small', `${pctText(pl)} · ${multText(L.factor(card, 'lo'), 2)}${hot(pl)}`));
    hiBtn.disabled = !live;
    loBtn.disabled = !live;
    skipBtn.disabled = !!game && game.busy;
    const m = game ? game.mult : 1;
    multEl.textContent = multText(m);
    winEl.textContent = live && game.streak ? fmt(pay(game.bet, m)) : '0';
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'START', live && game.streak ? el('small', fmt(pay(game.bet, m))) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && (!game.streak || game.busy);
    bet.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { bet: b, mult: 1, streak: 0, over: false, busy: false };
    trail.replaceChildren();
    sfx.chips();
    ui.say('Höher oder tiefer?');
    paint();
  }

  function skip() {
    if (game && game.busy) return;
    card = L.draw();
    showCard(card);
    sfx.card();
    paint();
  }

  async function guess(dir) {
    if (!game || game.over || game.busy) return;
    game.busy = true;
    const next = L.draw();
    const ok = L.correct(card, next, dir);
    const m = floor2(game.mult * L.factor(card, dir));
    // Das Ergebnis steht fest, sobald die Karte gezogen ist: Wer während der Animation geht, bekommt genau das.
    keep.fallback(ok ? pay(game.bet, m) : 0);
    const step = hiloCounts(L.chance(card, dir)) ? st.streakStep('hilo', ok ? 1 : -1) : null;
    trail.append(el(`span.hilo-trail__i${ok ? '.is-ok' : '.is-bad'}`, `${{ J: 'B', Q: 'D', K: 'K', A: 'A' }[card.r] || card.r}${card.s}`, el('i', dir === 'hi' ? '▲' : '▼')));
    while (trail.children.length > 12) trail.firstChild.remove();
    card = next;
    showCard(card);
    sfx.flip();
    await sleep(350);
    game.busy = false;
    ui.streak.show(step);
    if (!ok) {
      game.over = true;
      keep.end(0, {});
      sfx.lose();
      ui.say('Falsch getippt – der Einsatz ist weg.', 'lose');
      paint();
      return;
    }
    game.mult = m;
    game.streak++;
    st.maxCounter('hiloBest', game.streak);
    if (keep.active) st.note('hilo', 'tip');
    sfx.chip();
    ui.say([el('b', `Richtig! `), `${game.streak}× in Folge · ${multText(game.mult)}`], 'win');
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.streak || game.busy) return;
    const payout = pay(game.bet, game.mult);
    game.over = true;
    const r = keep.end(payout, {});
    ui.say([el('b', `${multText(game.mult)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  showCard(card, false);
  paint();
  ui.say('Setz deinen Einsatz und starte!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Hi-Lo: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
    ui.streak.destroy();
  };
}
