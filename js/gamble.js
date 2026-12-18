// Risiko nach einem Gewinn: Rot/Schwarz mit Karten oder die Risikoleiter.
// Der Gewinn wird dafür vom Guthaben genommen und liegt im Spielstand als „im Risiko“ –
// schließt man den Dialog, die Seite oder lädt neu, wird der aktuelle Wert gutgeschrieben.

import { el, fmt, sleep, calm } from './util.js';
import * as st from './state.js';
import { sfx } from './audio.js';
import { modal, chipIcon } from './ui.js';
import { cardEl, flipCard } from './cards.js';
import { confetti, toast, countUp } from './fx.js';
import { GAMBLE_CAP, LADDER, CHOICES, guessCard, climb, canRaise } from './games/gamble-logic.js';

const MODES = { cards: '🃏 Rot / Schwarz', ladder: '🪜 Risikoleiter' };

/**
 * Risiko-Dialog öffnen. → Promise mit dem Endbetrag (0 = verloren).
 * game/stake: für die Statistik (Spiel und ursprünglicher Einsatz).
 */
export function openGamble(amount, { game = 'slots', stake = 0, mode = 'cards' } = {}) {
  return new Promise((resolve) => {
    amount = Math.floor(amount);
    if (!st.beginGamble(amount, game, stake)) { resolve(amount); return; }
    const start = amount;
    let value = amount;
    let busy = false;
    let done = false;
    let streak = 0;
    let current = mode in MODES ? mode : 'cards';

    const valueEl = el('b.gamble__value', fmt(value));
    const infoEl = el('p.gamble__info', { 'aria-live': 'polite' });
    const takeBtn = el('button.btn.btn--gold.btn--lg.gamble__take', { type: 'button', onclick: () => { sfx.click(); dlg.close(); } });
    const tabs = el('div.gamble__tabs', { role: 'tablist' }, Object.entries(MODES).map(([k, label]) => el('button.gamble__tab', {
      type: 'button', role: 'tab', 'data-mode': k, onclick: () => { if (!busy) { sfx.click(); current = k; paint(); } },
    }, label)));

    // ---------- Karten
    const cardSlot = el('div.gamble__card', cardEl(null));
    const history = el('div.gamble__history', { 'aria-label': 'Letzte Karten' });
    const colorBtns = ['red', 'black'].map((c) => el(`button.btn.btn--lg.gamble__color.gamble__color--${c}`, {
      type: 'button', onclick: () => guess(c),
    }, el('span', CHOICES[c].label), el('small', '×2 · 50 %')));
    const suitBtns = ['♥', '♦', '♠', '♣'].map((s) => el(`button.gamble__suit${s === '♥' || s === '♦' ? '.is-red' : ''}`, {
      type: 'button', 'aria-label': `${CHOICES[s].label}: ×4`, onclick: () => guess(s),
    }, el('span', s), el('small', '×4')));
    const cardsPane = el('div.gamble__pane.gamble__pane--cards',
      el('div.gamble__table', cardSlot, history),
      el('div.gamble__colors', colorBtns),
      el('div.gamble__suits', el('span.gamble__suits-label', 'Oder die Farbe (25 %):'), suitBtns));

    // ---------- Leiter
    const rungs = LADDER.map((k, i) => el('div.rung', { 'data-i': i }, el('span.rung__k', `×${k}`), el('b.rung__v', fmt(start * k))));
    const bust = el('div.rung.rung--bust', el('span.rung__k', '✕'), el('b.rung__v', '0'));
    const ladder = el('div.ladder', [...rungs].reverse(), bust);
    const climbBtns = [1, 2].map((n) => el('button.btn.btn--lg.btn--pink.gamble__climb', {
      type: 'button', onclick: () => up(n),
    }, el('span', n === 1 ? '▲ 1 Stufe' : '▲▲ 2 Stufen'), el('small', n === 1 ? '×2 · 50 %' : '×4 · 25 %')));
    const ladderPane = el('div.gamble__pane.gamble__pane--ladder', ladder, el('div.gamble__climbs', climbBtns));

    const body = el('div.gamble',
      tabs,
      el('div.gamble__stake', el('span', 'Im Risiko'), el('span.gamble__amount', chipIcon(), valueEl)),
      infoEl,
      cardsPane,
      ladderPane,
      el('p.gamble__fine', `Faire Chancen (Auszahlungsquote 100 %). Höchstens bis zum ${GAMBLE_CAP}-Fachen deines Gewinns.`),
      takeBtn);

    const level = () => Math.round(Math.log2(value / start));

    function paint() {
      tabs.querySelectorAll('.gamble__tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === current)));
      cardsPane.hidden = current !== 'cards';
      ladderPane.hidden = current !== 'ladder';
      valueEl.textContent = fmt(value);
      takeBtn.textContent = value > 0 ? `✓ Nehmen: ${fmt(value)}` : 'Schließen';
      takeBtn.disabled = busy;
      colorBtns.forEach((b) => { b.disabled = busy || !value || !canRaise(value, start, 2); });
      suitBtns.forEach((b) => { b.disabled = busy || !value || !canRaise(value, start, 4); });
      climbBtns.forEach((b, i) => { b.disabled = busy || !value || !canRaise(value, start, 2 ** (i + 1)); });
      const lv = value ? level() : -1;
      rungs.forEach((r, i) => {
        r.classList.toggle('is-current', i === lv);
        r.classList.toggle('is-passed', i < lv);
        r.classList.toggle('is-target', !busy && value > 0 && (i === lv + 1 || i === lv + 2));
      });
    }

    function finish() {
      if (done) return;
      done = true;
      const g = st.endGamble();
      if (streak) st.maxCounter('cardBest', streak);
      const final = g ? g.v : value;
      if (g && g.steps > 0) {
        if (final > start) toast(`Risiko geschafft: +${fmt(final - start)} Chips!`, 'win');
        else if (final === 0) toast('Risiko verloren – nächstes Mal!', 'info');
      }
      resolve(final);
    }

    async function lost(text) {
      infoEl.className = 'gamble__info is-bad';
      infoEl.textContent = text;
      sfx.lose();
      paint();
      await sleep(calm() ? 500 : 1500);
      dlg.close();
    }

    async function won(text, mult) {
      sfx.win();
      infoEl.className = 'gamble__info is-good';
      infoEl.textContent = text;
      const r = valueEl.getBoundingClientRect();
      confetti(mult >= 4 ? 90 : 45, r.left + r.width / 2, r.top + r.height / 2);
      await countUp(valueEl, value / mult, value, 600);
      if (value >= start * GAMBLE_CAP) {
        infoEl.textContent = 'Ganz oben! Höchstgewinn erreicht.';
        sfx.bigWin();
        await sleep(calm() ? 400 : 1400);
        dlg.close();
      }
    }

    async function guess(choice) {
      if (busy || done || !value) return;
      busy = true;
      sfx.click();
      const res = guessCard(choice);
      const next = res.win ? value * res.mult : 0;
      st.setGamble(next); // Ergebnis steht fest, bevor die Karte sich dreht
      paint();
      const card = cardEl(res.card, { hidden: true });
      cardSlot.replaceChildren(card);
      sfx.flip();
      await sleep(60);
      flipCard(card, res.card);
      await sleep(calm() ? 150 : 650);
      history.prepend(cardEl(res.card, { small: true }));
      while (history.children.length > 6) history.lastChild.remove();
      value = next;
      busy = false;
      if (res.win) {
        streak++;
        paint();
        await won(`${CHOICES[choice].label} – richtig! ×${res.mult}`, res.mult);
      } else {
        streak = 0;
        await lost(`Leider ${res.card.s === '♥' || res.card.s === '♦' ? 'Rot' : 'Schwarz'} (${res.card.s}) – verloren.`);
      }
      if (!done) paint();
    }

    async function up(steps) {
      if (busy || done || !value) return;
      busy = true;
      sfx.click();
      const from = level();
      const target = from + steps;
      const res = climb(steps);
      const next = res.win ? value * 2 ** steps : 0;
      st.setGamble(next);
      paint();
      // Lichter springen zwischen Ziel-Stufe und Absturz hin und her – das Ergebnis steht schon fest.
      const a = rungs[target];
      const flashes = calm() ? 2 : 12;
      for (let k = 0; k < flashes; k++) {
        const onTarget = k % 2 === 0;
        a.classList.toggle('is-flash', onTarget);
        bust.classList.toggle('is-flash', !onTarget);
        sfx.reelTick();
        await sleep(60 + k * k * 2.5);
      }
      a.classList.toggle('is-flash', res.win);
      bust.classList.toggle('is-flash', !res.win);
      await sleep(calm() ? 100 : 450);
      a.classList.remove('is-flash');
      bust.classList.remove('is-flash');
      value = next;
      busy = false;
      if (res.win) {
        if (target === LADDER.length - 1) st.bump('ladderTop');
        paint();
        await won(`Geschafft: ×${LADDER[target]}!`, 2 ** steps);
      } else {
        await lost('Abgestürzt – der Gewinn ist weg.');
      }
      if (!done) paint();
    }

    const dlg = modal({ title: 'Risiko', body, cls: 'modal--gamble', dismissable: true, onClose: finish });
    infoEl.textContent = 'Verdopple deinen Gewinn – oder nimm ihn mit.';
    paint();
  });
}

/**
 * Leiste „Gewinn riskieren?“ unter einem Spiel. Verschwindet von selbst, wenn
 * dismiss() aufgerufen wird (z. B. beim nächsten Spin). onDone(endbetrag).
 */
export function offerBar({ amount, game, stake = 0, onDone }) {
  const pickMode = (mode) => async () => {
    if (bar.used) return;
    bar.used = true;
    bar.remove();
    const v = await openGamble(amount, { game, stake, mode });
    onDone && onDone(v);
  };
  const bar = el('div.gamble-offer', { role: 'group', 'aria-label': 'Gewinn riskieren' },
    el('span.gamble-offer__label', 'Gewinn riskieren?', el('b', chipIcon(), fmt(amount))),
    el('div.gamble-offer__btns',
      el('button.btn.btn--sm.gamble-offer__btn', { type: 'button', onclick: pickMode('cards') }, '🃏 Rot/Schwarz'),
      el('button.btn.btn--sm.gamble-offer__btn', { type: 'button', onclick: pickMode('ladder') }, '🪜 Risikoleiter')));
  bar.used = false;
  bar.dismiss = () => { bar.used = true; bar.remove(); };
  return bar;
}

/** Text nach dem Risiko: gewonnen, verloren oder genommen. */
export function gambleText(v, amount) {
  if (v > amount) return `Risiko gewonnen: ${fmt(v)} Chips!`;
  if (v === 0) return 'Risiko verloren – nächste Runde!';
  return `${fmt(v)} Chips genommen.`;
}

/** Platz für das Risiko-Angebot in einem Spiel (Blackjack, Roulette, Rubbellos, Coin Flip). */
export function offerSpot(game) {
  const node = el('div.offer-slot');
  let bar = null;
  const dismiss = () => { if (bar) bar.dismiss(); bar = null; };
  return {
    el: node,
    dismiss,
    show(amount, stake, onDone) {
      dismiss();
      if (!(amount > 0) || st.gamble()) return;
      bar = offerBar({ amount, game, stake, onDone: (v) => { bar = null; if (onDone) onDone(v); } });
      node.replaceChildren(bar);
    },
  };
}

/** Nach einem Neuladen: Gewinn, der noch im Risiko lag, gutschreiben. */
export function settlePendingGamble() {
  const g = st.gamble();
  if (!g) return;
  const res = st.endGamble();
  if (res && res.v > 0) toast(`Dein Gewinn aus dem Risiko (${fmt(res.v)} Chips) wurde gutgeschrieben.`, 'info', 4000);
}
