// Poker-Tisch (Texas Hold'em No-Limit) mit bis zu 5 Computer-Gegnern.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt, random, shuffle } from '../rng.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { cardEl, flipCard } from '../cards.js';
import { gameHeader, chipIcon, chipToken, modal } from '../ui.js';
import { toast, confetti, floatText, bigWin } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { PokerGame, BOT_NAMES, makeStyle, botDecide, evaluate, describeHole, STREET_NAMES } from './poker-logic.js';
import { friendsSection } from './mp-poker.js';
import { rolesOf, paintRoles, actionBadge, actionHint, callout, actKind } from './poker-help.js';

const TABLES = [
  { id: 'rookie', name: 'Anfänger-Tisch', sb: 10, bb: 20, icon: '🍀' },
  { id: 'pro', name: 'Profi-Tisch', sb: 50, bb: 100, icon: '🎩' },
  { id: 'high', name: 'Highroller-Tisch', sb: 250, bb: 500, icon: '💎' },
];
const BUYIN_BB = 100;
const STREET_HINT = {
  flop: 'Drei Gemeinschaftskarten liegen offen – jeder darf sie nutzen',
  turn: 'Die vierte Gemeinschaftskarte – neue Setzrunde',
  river: 'Die fünfte und letzte Gemeinschaftskarte – letzte Setzrunde',
};
const MIN_BB = 20;
const POSITIONS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const PREF_KEY = 'friendsCasino.pokerPrefs';

export function mount(root) {
  const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch { return {}; } })();
  let opponents = prefs.opponents || 5;
  let tableIdx = prefs.table ?? 0;
  let fast = !!prefs.fast;
  let g = null;
  let T = null;
  let alive = true;
  let humanResolve = null;
  let handRunning = false;
  let nextTimer = null;
  const savePrefs = () => localStorage.setItem(PREF_KEY, JSON.stringify({ opponents, table: tableIdx, fast }));

  root.append(gameHeader('Poker', 'Texas Hold’em · No-Limit · gegen Computer oder Freunde'));
  const stage = el('div.poker-stage');
  root.append(stage);

  // ---------------------------------------------------------------- Tischwahl
  function showLobby() {
    g = null;
    const wallet = st.chips();
    const oppSel = el('div.bet-select', [1, 2, 3, 4, 5].map((n) => el(`button.bet-select__btn${n === opponents ? '.is-active' : ''}`, {
      type: 'button', 'aria-pressed': String(n === opponents),
      onclick: () => { opponents = n; savePrefs(); sfx.click(); showLobby(); },
    }, String(n))));
    root.classList.remove('view--fit');
    stage.replaceChildren(el('div.poker-lobby',
      el('h2.section-title', 'Wähle deinen Tisch'),
      el('div.table-cards', TABLES.map((t, i) => {
        const buyIn = Math.min(wallet, t.bb * BUYIN_BB);
        const ok = wallet >= t.bb * MIN_BB;
        return el(`button.table-card${i === tableIdx ? '.is-active' : ''}`, {
          type: 'button', disabled: !ok,
          onclick: () => { tableIdx = i; savePrefs(); sfx.click(); showLobby(); },
        },
        el('span.table-card__icon', t.icon),
        el('b', t.name),
        el('span', `Blinds ${fmt(t.sb)}/${fmt(t.bb)}`),
        el('small', ok ? `Buy-in ${fmt(buyIn)} Chips` : `ab ${fmt(t.bb * MIN_BB)} Chips`));
      })),
      el('div.field.field--row', el('span', 'Computer-Gegner'), oppSel),
      el('button.btn.btn--gold.btn--xl', { type: 'button', onclick: sitDown, disabled: wallet < TABLES[tableIdx].bb * MIN_BB }, 'Platz nehmen'),
      wallet < TABLES[0].bb * MIN_BB ? brokeHint() : null,
      el('p.muted', 'Dein Buy-in wird vom Konto abgebucht und beim Aufstehen wieder gutgeschrieben. Freie Plätze füllen Computer-Gegner mit eigenem Spielstil.')),
      friendsSection());
  }

  function newBot(stackBB) {
    const used = new Set(g ? g.seats.map((s) => s.name) : []);
    const pool = BOT_NAMES.filter(([n]) => !used.has(n));
    const [name, avatar] = pool[randInt(pool.length)];
    return { name, avatar, human: false, style: makeStyle(), stack: Math.round((stackBB * (0.6 + random() * 0.9)) / 1) * T.bb };
  }

  function sitDown() {
    T = TABLES[tableIdx];
    const buyIn = Math.min(st.chips(), T.bb * BUYIN_BB);
    if (buyIn < T.bb * MIN_BB || !st.take(buyIn)) { sfx.error(); return; }
    st.setTable(buyIn);
    sfx.chips();
    const me = st.player();
    const seats = [{ name: me.name, avatar: me.name.slice(0, 1).toUpperCase(), human: true, stack: buyIn, color: me.color }];
    g = new PokerGame({ seats, sb: T.sb, bb: T.bb });
    for (let k = 0; k < opponents; k++) {
      const b = newBot(BUYIN_BB);
      g.seats.push({ ...b, cards: [], folded: true, allIn: false, bet: 0, committed: 0, acted: false, fullActed: false, lastAction: '' });
    }
    buildTable();
    playHand();
  }

  // ---------------------------------------------------------------- Tisch-Aufbau
  let felt; let boardEl; let potEl; let streetEl; let banner; let seatEls = []; let controls; let strengthEl; let logEl; let bottomBar; let say;

  function buildTable() {
    const pos = POSITIONS[g.seats.length];
    seatEls = g.seats.map((s, i) => {
      const node = el(`div.pseat.pos-${pos[i]}${s.human ? '.is-human' : ''}`,
        el('div.pseat__cards'),
        el('div.pseat__plate',
          el('span.pseat__avatar', { style: s.human ? { '--c': s.color } : null }, s.avatar),
          el('div.pseat__info', el('b.pseat__name'), el('span.pseat__stack')),
          el('div.pseat__roles')),
        el('div.pseat__action'),
        el('div.pseat__hand'),
        el('div.pseat__bet'));
      return node;
    });
    boardEl = el('div.board-cards', Array.from({ length: 5 }, () => el('div.board-slot')));
    potEl = el('div.pot', chipIcon(), el('span', 'Pot '), el('b', '0'));
    streetEl = el('div.street');
    banner = el('div.table-banner.table-banner--poker', { 'aria-live': 'polite' });
    say = callout();
    felt = el('div.felt.felt--poker',
      el('div.felt__rim'),
      el('div.poker-center', say.node, streetEl, boardEl, potEl, el('div.blinds', `${T.name} · Blinds ${fmt(T.sb)}/${fmt(T.bb)}`)),
      ...seatEls,
      banner);
    strengthEl = el('div.hand-strength', { 'aria-live': 'polite' });
    controls = el('div.poker-controls');
    logEl = el('ol.poker-log');
    const fastLbl = el('span.lbl', fast ? ' Schnell: an' : ' Schnell: aus');
    const fastBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', 'aria-pressed': String(fast), 'aria-label': 'Schnelles Spiel', onclick: (e) => { fast = !fast; savePrefs(); e.currentTarget.setAttribute('aria-pressed', String(fast)); fastLbl.textContent = fast ? ' Schnell: an' : ' Schnell: aus'; } }, '⏩', fastLbl);
    bottomBar = el('div.poker-info',
      el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: leaveTable, 'aria-label': 'Aufstehen' }, '🚪', el('span.lbl', ' Aufstehen')),
      strengthEl,
      fastBtn);
    // Tisch und Aktionsleiste (mit Raise-Regler) passen zusammen in die Bildschirmhöhe.
    root.classList.add('view--fit');
    stage.replaceChildren(
      el('div.gx.gx--poker', el('div.poker-fit', felt), bottomBar, el('div.gx__bar.poker-actionbar', say.barNode, controls)),
      el('details.poker-log-wrap', { open: false }, el('summary', '📜 Spielverlauf'), logEl),
      el('details.paytable', el('summary', '📋 Handränge'), el('ol.rules-list.hand-ranks',
        ['Royal Flush – A K D B 10 einer Farbe', 'Straight Flush – fünf in Folge, eine Farbe', 'Vierling – vier gleiche', 'Full House – Drilling + Paar', 'Flush – fünf einer Farbe', 'Straße – fünf in Folge', 'Drilling – drei gleiche', 'Zwei Paare', 'Ein Paar', 'Höchste Karte'].map((t) => el('li', t)))));
  }

  function log(text, cls = '') {
    if (!logEl) return;
    logEl.prepend(el(`li${cls ? '.' + cls : ''}`, text));
    while (logEl.children.length > 60) logEl.lastChild.remove();
  }

  const cardText = (c) => `${{ J: 'B', Q: 'D', K: 'K', A: 'A' }[c.r] || c.r}${c.s}`;

  function renderSeats(opts = {}) {
    g.seats.forEach((s, i) => {
      const n = seatEls[i];
      n.classList.toggle('is-folded', s.folded && s.cards.length > 0);
      n.classList.toggle('is-out', s.stack === 0 && !handRunning && !s.human);
      n.classList.toggle('is-turn', handRunning && g.phase === 'betting' && g.toAct === i);
      n.classList.toggle('is-allin', s.allIn && !s.folded);
      n.querySelector('.pseat__name').textContent = s.human ? `${s.name} (du)` : s.name;
      n.querySelector('.pseat__stack').replaceChildren(chipIcon(), fmt(s.stack));
      const act = n.querySelector('.pseat__action');
      act.textContent = actionBadge(s.lastAction, s.bet);
      act.className = `pseat__action${s.lastAction ? ' is-on' : ''} act--${actKind(s.lastAction)}`;
      const betBox = n.querySelector('.pseat__bet');
      if (s.bet > 0) betBox.replaceChildren(chipToken(s.bet, { small: true }), el('span', fmt(s.bet)));
      else betBox.replaceChildren();
      betBox.classList.toggle('is-on', s.bet > 0);
      paintRoles(n.querySelector('.pseat__roles'), handRunning ? rolesOf(i, g.dealer, g.sbIdx, g.bbIdx) : []);
      if (opts.clearHands) n.querySelector('.pseat__hand').textContent = '';
    });
    potEl.querySelector('b').textContent = fmt(g.pot());
    streetEl.textContent = handRunning ? STREET_NAMES[g.street] || '' : '';
  }

  function dealHoleCards() {
    let delay = 0;
    const order = [];
    for (let k = 1; k <= g.seats.length; k++) order.push((g.dealer + k) % g.seats.length);
    g.seats.forEach((s, i) => {
      const box = seatEls[i].querySelector('.pseat__cards');
      box.replaceChildren();
      seatEls[i].classList.remove('is-winner', 'is-loser');
    });
    for (let round = 0; round < 2; round++) {
      for (const i of order) {
        const s = g.seats[i];
        if (!s.cards.length) continue;
        const box = seatEls[i].querySelector('.pseat__cards');
        const c = s.cards[round];
        const node = cardEl(s.human ? c : null, { hidden: !s.human, deal: !calm(), delay, small: !s.human });
        box.append(node);
        setTimeout(() => sfx.card(), delay);
        delay += fast ? 60 : 110;
      }
    }
    return delay + 300;
  }

  function renderBoard() {
    const slots = [...boardEl.children];
    let delay = 0;
    g.board.forEach((c, i) => {
      if (slots[i].firstChild) return;
      const node = cardEl(c, { deal: !calm(), delay });
      slots[i].append(node);
      setTimeout(() => sfx.card(), delay);
      delay += fast ? 90 : 200;
    });
    return delay;
  }

  function clearBoard() {
    [...boardEl.children].forEach((s) => s.replaceChildren());
  }

  function showStrength() {
    const me = g.seats[0];
    if (!me.cards.length || me.folded) {
      strengthEl.className = 'hand-strength';
      strengthEl.textContent = me.folded && handRunning ? 'Du hast gepasst – die anderen spielen die Hand zu Ende.' : '';
      return;
    }
    const name = g.board.length ? evaluate([...me.cards, ...g.board]).name : describeHole(me.cards);
    strengthEl.className = 'hand-strength is-on';
    strengthEl.replaceChildren(el('span', 'Deine Hand: '), el('b', name));
  }

  // ---------------------------------------------------------------- Ablauf
  async function playHand() {
    clearTimeout(nextTimer);
    if (!alive || !g) return;
    const me = g.seats[0];
    // Pleite-Bots ersetzen
    g.seats.forEach((s, i) => {
      if (!s.human && s.stack === 0) {
        const b = newBot(BUYIN_BB);
        log(`${s.name} ist pleite – ${b.name} setzt sich an den Tisch.`, 'sys');
        Object.assign(s, b, { cards: [], lastAction: '' });
        seatEls[i].querySelector('.pseat__avatar').textContent = b.avatar;
      }
    });
    if (me.stack === 0) { showBusted(); return; }

    handRunning = true;
    controls.replaceChildren();
    banner.className = 'table-banner table-banner--poker';
    clearBoard();
    g.startHand();
    log(`— Hand #${g.handNo} · Dealer: ${g.seats[g.dealer].name} —`, 'sys');
    log(`${g.seats[g.sbIdx].name} Small Blind ${fmt(g.sb)}, ${g.seats[g.bbIdx].name} Big Blind ${fmt(g.bb)}`);
    st.setTable(me.stack);
    renderSeats({ clearHands: true });
    sfx.chips();
    const nm = (i) => (i === 0 ? 'Du' : g.seats[i].name);
    say.say('', `Hand #${g.handNo}`, `${nm(g.dealer)} ${g.dealer === 0 ? 'bist' : 'ist'} Dealer · ${nm(g.sbIdx)} ${g.sbIdx === 0 ? 'zahlst' : 'zahlt'} Small Blind ${fmt(g.sb)} · ${nm(g.bbIdx)} ${g.bbIdx === 0 ? 'zahlst' : 'zahlt'} Big Blind ${fmt(g.bb)} (Pflichteinsätze)`, 'hand');
    await sleep(dealHoleCards() + (fast ? 0 : 1400));
    showStrength();

    let lastStreet = g.street;
    while (alive && g && g.phase !== 'done') {
      if (g.phase === 'betting') {
        const i = g.toAct;
        const s = g.seats[i];
        renderSeats();
        let d;
        if (s.human) {
          showStrength();
          const L = g.legal(0);
          say.say('', 'Du bist dran', L.check ? 'Niemand hat gesetzt: Check = schieben, Bet = setzen, Fold = aussteigen' : `Mitgehen (Call) kostet ${fmt(L.callAmount)} Chips · Raise = erhöhen · Fold = aussteigen`, 'you');
          d = await humanTurn();
          if (!alive || !g) return;
        } else {
          const quick = fast || me.folded || me.allIn;
          seatEls[i].classList.add('is-thinking');
          if (!quick) say.say(s.name, 'überlegt …', '', 'think');
          await sleep(quick ? 250 + randInt(250) : 1100 + randInt(900));
          if (!alive || !g) return;
          seatEls[i].classList.remove('is-thinking');
          d = botDecide(g, i);
        }
        const before = s.bet;
        const toCall = g.currentBet;
        g.act(i, d.type, d.amount);
        actionSound(s.lastAction);
        log(`${s.name}: ${s.lastAction}${s.bet > before && s.lastAction !== 'Check' ? ` (${fmt(s.bet)})` : ''}`);
        say.say(s.human ? 'Du' : s.name, actionBadge(s.lastAction, s.bet), actionHint(s.lastAction, { bet: s.bet, sb: g.sb, bb: g.bb, toCall }), actKind(s.lastAction));
        if (s.human) st.setTable(s.stack);
        renderSeats();
        if (!(fast || me.folded || me.allIn) && !s.human) await sleep(500);
      } else if (g.phase === 'street-end') {
        await sleep(fast ? 250 : 1000);
        collectBets();
        await sleep(fast ? 200 : 600);
        g.nextStreet();
        if (g.street !== lastStreet && g.street !== 'showdown') {
          lastStreet = g.street;
          const shown = g.street === 'flop' ? g.board.slice(0, 3) : g.board.slice(-1);
          log(`${STREET_NAMES[g.street]}: ${shown.map(cardText).join(' ')}`, 'street');
          renderSeats();
          say.say('', STREET_NAMES[g.street], STREET_HINT[g.street] || '', 'street');
          await sleep(renderBoard() + (fast ? 200 : 1400));
          showStrength();
        }
      }
    }
    if (!alive || !g) return;
    await showResults();
  }

  function actionSound(a) {
    if (a === 'Fold') sfx.fold();
    else if (a === 'Check') sfx.check();
    else sfx.chips();
  }

  function collectBets() {
    seatEls.forEach((n) => n.querySelector('.pseat__bet').classList.add('is-collecting'));
    if (g.seats.some((s) => s.bet > 0)) sfx.chips();
    setTimeout(() => seatEls.forEach((n) => n.querySelector('.pseat__bet').classList.remove('is-collecting')), 450);
  }

  function humanTurn() {
    return new Promise((resolve) => {
      humanResolve = resolve;
      const L = g.legal(0);
      const me = g.seats[0];
      const pot = g.pot();
      const done = (d) => { humanResolve = null; controls.replaceChildren(); resolve(d); };
      const minTo = L.minRaiseTo;
      const maxTo = L.maxRaiseTo;
      let amount = Math.min(maxTo, Math.max(minTo, g.currentBet + Math.round(pot * 0.5 / T.sb) * T.sb));
      const amtLabel = el('b');
      const raiseBtn = el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => done(amount >= maxTo ? { type: 'allin' } : { type: 'raise', amount }) });
      const paintRaise = () => {
        amtLabel.textContent = fmt(amount);
        raiseBtn.replaceChildren(amount >= maxTo ? 'ALL-IN' : g.currentBet === 0 ? 'BET' : 'RAISE', el('small', amount >= maxTo ? fmt(maxTo) : `auf ${fmt(amount)}`));
      };
      const slider = el('input.slider', {
        type: 'range', min: minTo, max: maxTo, step: T.sb, value: amount, 'aria-label': 'Erhöhen auf',
        oninput: (e) => { amount = Number(e.target.value); paintRaise(); },
      });
      const preset = (label, to) => el('button.chip-btn', { type: 'button', onclick: () => { amount = Math.max(minTo, Math.min(maxTo, to)); slider.value = amount; paintRaise(); sfx.click(); } }, label);
      paintRaise();
      const row = el('div.btn-row.btn-row--actions',
        el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => done({ type: 'fold' }) }, 'FOLD', el('small', 'Passen')),
        L.check
          ? el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => done({ type: 'check' }) }, 'CHECK', el('small', 'Schieben'))
          : el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => done({ type: 'call' }) }, L.callAmount >= me.stack ? 'CALL ALL-IN' : 'CALL', el('small', fmt(L.callAmount))),
        L.raise && maxTo > minTo ? raiseBtn : null,
        L.allIn ? el('button.btn.btn--pink.btn--lg', { type: 'button', onclick: () => done({ type: 'allin' }) }, 'ALL-IN', el('small', fmt(me.stack))) : null);
      const raiseBox = L.raise && maxTo > minTo ? el('div.raise-box',
        el('div.raise-box__presets', preset('Min', minTo), preset('½ Pot', g.currentBet + Math.round(pot / 2 / T.sb) * T.sb), preset('Pot', g.currentBet + Math.round(pot / T.sb) * T.sb), preset('2× Pot', g.currentBet + Math.round((pot * 2) / T.sb) * T.sb)),
        el('label.raise-box__slider', el('span', 'Erhöhen auf'), slider, amtLabel)) : null;
      controls.replaceChildren(...[el('div.your-turn', '🔔 Du bist dran!'), raiseBox, row].filter(Boolean));
      seatEls[0].classList.add('is-turn');
    });
  }

  async function showResults() {
    const res = g.results;
    const me = g.seats[0];
    handRunning = false;
    controls.replaceChildren();
    renderSeats();
    collectBets();
    // Karten zeigen
    if (res.showdown) {
      for (const i of res.shown) {
        const s = g.seats[i];
        const box = seatEls[i].querySelector('.pseat__cards');
        [...box.children].forEach((c, k) => flipCard(c, s.cards[k]));
        seatEls[i].querySelector('.pseat__hand').textContent = res.evals[i].name;
      }
      sfx.flip();
      log(`Showdown: ${res.shown.map((i) => `${g.seats[i].name} ${g.seats[i].cards.map(cardText).join(' ')} (${res.evals[i].name})`).join(' · ')}`, 'street');
      say.say('', 'Showdown', 'Alle zeigen ihre Karten – die beste Hand aus 5 Karten gewinnt', 'street');
      await sleep(fast ? 400 : 1800);
    }
    // Gewinner
    const lines = [];
    res.pots.forEach((p, k) => {
      const names = p.winners.map((w) => g.seats[w].name);
      const potName = res.pots.length > 1 && !p.uncontested ? (k === 0 ? 'Hauptpot' : `Side-Pot ${k}`) : 'Pot';
      if (p.uncontested && res.showdown) {
        lines.push(`${names[0]} bekommt ${fmt(p.amount)} zurück (nicht gecallt).`);
        return;
      }
      const hand = p.hand && res.showdown ? ` mit ${p.hand.name}` : '';
      if (names.length > 1) lines.push(`Split! ${names.join(' & ')} teilen sich den ${potName} (${fmt(p.amount)})${hand}.`);
      else lines.push(`${names[0]} gewinnt ${res.pots.length > 1 ? `den ${potName} ` : ''}${fmt(p.amount)}${hand}${!res.showdown ? ' – alle anderen haben gepasst' : ''}.`);
    });
    lines.forEach((l) => log(l, 'win'));
    if (lines.length) say.say('', lines.filter((l) => !l.includes('zurück'))[0] || lines[0], '', 'win');
    const winners = Object.keys(res.winnings).map(Number);
    winners.forEach((w) => {
      seatEls[w].classList.add('is-winner');
      floatText(seatEls[w], `+${fmt(res.winnings[w])}`);
    });
    // beste Karten hervorheben
    if (res.showdown) {
      const best = new Set();
      res.pots.filter((p) => !p.uncontested).forEach((p) => p.winners.forEach((w) => res.evals[w].best.forEach((c) => best.add(c.id))));
      felt.querySelectorAll('.card').forEach((c) => c.classList.toggle('is-best', best.has(c.dataset.id)));
    }
    banner.className = 'table-banner table-banner--poker is-on';
    const shownLines = lines.filter((l) => !l.includes('zurück')).slice(0, 3);
    banner.replaceChildren(...shownLines.map((l) => el('div', l)));
    // Am Handy steht das Ergebnis unten bei den Knöpfen statt über den Karten.
    const resultEl = el('div.poker-result', shownLines.map((l) => el('div', l)));
    renderSeats();

    // Statistik für dich
    const won = res.winnings[0] || 0;
    const stake = me.committed;
    st.setTable(me.stack);
    const iWon = winners.includes(0) && won > stake;
    const myEval = res.evals && res.evals[0];
    st.round('poker', stake, won, {
      pokerPots: iWon ? 1 : 0,
      foldWins: iWon && !res.showdown ? 1 : 0,
      allinWins: iWon && res.showdown && me.allIn ? 1 : 0,
      monster: iWon && myEval && myEval.cat >= 6 ? 1 : 0,
      bigWins: won - stake >= g.bb * 100 ? 1 : 0,
    });
    if (iWon) {
      sfx.win();
      confetti(won - stake >= g.bb * 30 ? 160 : 70, innerWidth / 2, innerHeight * 0.5);
      if (won - stake >= g.bb * 100) await bigWin('big', won - stake);
    } else if (stake > 0 && !winners.includes(0)) sfx.lose();

    // Nächste Hand
    const nextBtn = el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => { clearTimeout(nextTimer); playHand(); } }, 'Nächste Hand ▸');
    controls.replaceChildren(resultEl, el('div.btn-row', nextBtn));
    if (me.stack === 0) { showBusted(resultEl); return; }
    let left = fast ? 4 : 10;
    const tick = () => {
      if (!alive || !g) return;
      nextBtn.replaceChildren(`Nächste Hand in ${left} ▸`);
      if (left-- <= 0) playHand();
      else nextTimer = setTimeout(tick, 1000);
    };
    tick();
  }

  function showBusted(resultEl = null) {
    handRunning = false;
    const need = T.bb * MIN_BB;
    const buyIn = Math.min(st.chips(), T.bb * BUYIN_BB);
    controls.replaceChildren(...[resultEl, el('div.busted',
      el('p', 'Dein Stack ist leer. 😬'),
      el('div.btn-row',
        el('button.btn.btn--gold', {
          type: 'button', disabled: st.chips() < need,
          onclick: () => {
            if (!st.take(buyIn)) return;
            g.seats[0].stack = buyIn;
            st.setTable(buyIn);
            sfx.chips();
            log(`Du kaufst für ${fmt(buyIn)} nach.`, 'sys');
            playHand();
          },
        }, `Nachkaufen (${fmt(buyIn)})`),
        el('button.btn.btn--ghost', { type: 'button', onclick: leaveTable }, 'Aufstehen')),
      st.chips() < need ? brokeHint() : null)].filter(Boolean));
  }

  function cashOut() {
    if (!g) return;
    const me = g.seats[0];
    // Während einer laufenden Hand zählt Aufstehen als Fold: gesetzte Chips bleiben im Pot.
    const n = me.stack;
    if (handRunning && !me.folded && g.phase !== 'done') {
      st.round('poker', me.committed, 0, {});
    }
    st.setTable(0);
    if (n > 0) st.give(n);
    g = null;
    handRunning = false;
    if (humanResolve) { const r = humanResolve; humanResolve = null; r({ type: 'fold' }); }
  }

  async function leaveTable() {
    if (handRunning && g && !g.seats[0].folded && g.phase !== 'done') {
      const ok = await new Promise((res) => {
        let a = false;
        modal({ title: 'Aufstehen?', body: el('p', 'Die Hand läuft noch. Wenn du jetzt gehst, passt du automatisch und deine gesetzten Chips bleiben im Pot.'),
          actions: [{ label: 'Bleiben' }, { label: 'Aufstehen', cls: 'btn--pink', onClick: () => { a = true; } }], onClose: () => res(a) });
      });
      if (!ok) return;
    }
    clearTimeout(nextTimer);
    const n = g ? g.seats[0].stack : 0;
    cashOut();
    if (n > 0) toast(`${fmt(n)} Chips zurück auf dein Konto.`, 'win');
    showLobby();
  }

  showLobby();

  return {
    guard: () => (handRunning && g && !g.seats[0].folded && g.phase !== 'done' ? 'Die Hand läuft noch. Wenn du gehst, passt du und deine gesetzten Chips bleiben im Pot.' : null),
    unmount: () => {
      alive = false;
      clearTimeout(nextTimer);
      cashOut();
    },
  };
}
