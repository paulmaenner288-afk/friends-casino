// Blackjack-Tisch: Einsatz mit Jetons, animiertes Austeilen, Hit/Stand/Double/Split.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { cardEl, flipCard } from '../cards.js';
import { chipRack, chipToken, gameHeader } from '../ui.js';

/** Jetons am Tisch: dazu ein eigener Wert über „✎“. */
const TABLE_CHIPS = [10, 50, 100, 500, 1000, 10000, 100000];
import { countUp, bigWin, confetti, toast, floatText } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerSpot, gambleText } from '../gamble.js';
import { streakPanel } from '../streaks.js';
import * as bj from './blackjack-logic.js';

const SAVE_KEY = 'friendsCasino.bj';
const SHOE_KEY = 'friendsCasino.bjShoe';

const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } };
const saveRound = (r) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(r)); } catch { /* */ } };
const clearRound = () => localStorage.removeItem(SAVE_KEY);
const loadShoe = () => { try { return JSON.parse(localStorage.getItem(SHOE_KEY) || 'null'); } catch { return null; } };
const saveShoe = (s) => { try { localStorage.setItem(SHOE_KEY, JSON.stringify(s)); } catch { /* */ } };

/** Auszahlung und Statistik einer beendeten Runde (einmalig). */
function credit(r, hold) {
  if (r.credited) return 0;
  r.credited = true;
  if (r.payout) st.give(r.payout, { hold });
  // Serie: Es zählt die ganze Runde (auch nach Split und Double): mehr zurück als gesetzt = gewonnen.
  const step = st.streakStep('blackjack', Math.sign(r.payout - r.staked));
  const wins = r.hands.filter((h) => h.result === 'win' || h.result === 'blackjack');
  st.round('blackjack', r.staked, r.payout, {
    blackjacks: r.hands.filter((h) => h.result === 'blackjack').length,
    doubleWins: r.hands.filter((h) => h.doubled && h.result === 'win').length,
    splitBoth: r.hands.length >= 2 && wins.length === r.hands.length ? 1 : 0,
    bigWins: r.payout - r.staked >= r.staked * 10 ? 1 : 0,
  });
  saveShoe(r.shoe);
  clearRound();
  r.step = step;
  return r.payout;
}

/** Beim Start: unterbrochene Runde ohne offene Entscheidung zu Ende bringen. */
export function resumePending() {
  const r = loadSaved();
  if (!r || r.phase === 'player') return;
  if (r.phase === 'dealer') bj.playDealer(r);
  if (r.phase === 'done' && !r.credited) {
    const p = credit(r, false);
    if (p) toast(`Deine offene Blackjack-Runde ist beendet: ${fmt(p)} Chips ausgezahlt.`, 'info', 4000);
  } else clearRound();
}

const RESULT_TEXT = { blackjack: 'BLACKJACK!', win: 'GEWONNEN', push: 'UNENTSCHIEDEN', lose: 'VERLOREN', bust: 'ÜBERKAUFT' };

export function mount(root) {
  let r = loadSaved();
  let bet = 0;
  let lastBet = Number(localStorage.getItem('friendsCasino.bjLast')) || 100;
  let chipVal = 100;
  const MAX = st.maxBet('blackjack');
  let busy = false;
  let alive = true;

  const dealerHand = el('div.hand.hand--dealer');
  const dealerVal = el('span.hand-value');
  const hands = el('div.bj-hands');
  const banner = el('div.table-banner', { 'aria-live': 'polite' });
  const table = el('div.felt.felt--bj',
    el('div.shoe', el('i'), el('i'), el('i')),
    el('div.bj-dealer', el('div.seat-label', 'Dealer ', dealerVal), dealerHand),
    el('div.felt-arc', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 600 120"><path id="bjarc" d="M40,20 Q300,140 560,20" fill="none"/><text><textPath href="#bjarc" startOffset="50%" text-anchor="middle">BLACKJACK ZAHLT 3:2 · DEALER STEHT AB 17</textPath></text></svg>' }),
    banner,
    el('div.bj-player', hands));

  const betNum = el('b', '0');
  const betStack = el('div.bet-stack');
  const controls = el('div.table-controls');
  const hint = el('div');
  const offer = offerSpot('blackjack');
  const streak = streakPanel('blackjack');
  // Tisch und Bedienung passen zusammen in die Bildschirmhöhe (iPad, Handy, Desktop).
  root.classList.add('view--fit');
  root.append(gameHeader('Blackjack', 'Klassische Regeln · 6 Decks · Blackjack zahlt 3:2'),
    el('div.gx.gx--bj', streak.el, el('div.bj-stage', table), el('div.gx__under', offer.el, hint), el('div.gx__bar.bj-bar', controls)),
    el('details.paytable.gx__rules', el('summary', '📋 Regeln'), el('ul.rules-list',
      el('li', 'Ziel: näher an 21 als der Dealer, ohne darüber zu kommen. Bildkarten zählen 10, Asse 1 oder 11.'),
      el('li', 'Blackjack (Ass + Zehnerwert mit den ersten zwei Karten) zahlt 3:2, normale Gewinne 1:1.'),
      el('li', 'Der Dealer zieht bis 16 und steht ab 17 – auch bei Soft 17. Hat er Blackjack, ist die Runde sofort vorbei.'),
      el('li', 'Double Down: Einsatz verdoppeln, genau eine weitere Karte. Split: zwei gleichwertige Karten teilen (bis zu 4 Hände). Geteilte Asse bekommen je eine Karte.'),
      el('li', 'Tasten: H = Hit, S = Stand, D = Double, P = Split, Enter = Austeilen.'))));

  // ---------- Darstellung
  const valueText = (cards) => {
    const v = bj.handValue(cards);
    if (cards.length === 2 && v.total === 21) return '21';
    return v.soft && v.total < 21 ? `${v.total - 10}/${v.total}` : String(v.total);
  };

  function syncCards(container, cards, hiddenIdx = -1, baseDelay = 0) {
    const els = [...container.children];
    let delay = baseDelay;
    let added = 0;
    cards.forEach((c, i) => {
      const hidden = i === hiddenIdx;
      const existing = els[i];
      if (!existing) {
        const node = cardEl(hidden ? null : c, { hidden, deal: !calm(), delay });
        if (!hidden) node.dataset.id = c.id;
        container.append(node);
        setTimeout(() => sfx.card(), delay);
        delay += 280;
        added++;
      } else if (!hidden && existing.classList.contains('is-hidden')) {
        flipCard(existing, c);
        sfx.flip();
      }
    });
    return added ? delay + 250 - baseDelay : 0;
  }

  function renderDealer(delay = 0) {
    if (!r) { dealerHand.replaceChildren(); dealerVal.textContent = ''; return 0; }
    const hiddenIdx = r.holeHidden ? 1 : -1;
    const wait = syncCards(dealerHand, r.dealer, hiddenIdx, delay);
    const shownCards = r.holeHidden ? [r.dealer[0]] : r.dealer;
    dealerVal.textContent = valueText(shownCards);
    dealerVal.classList.toggle('is-bust', bj.handValue(r.dealer).total > 21 && !r.holeHidden);
    return wait;
  }

  function renderHands(rebuild = false) {
    if (!r) { hands.replaceChildren(); return 0; }
    if (rebuild || hands.children.length !== r.hands.length) {
      const old = [...hands.children].map((h) => [...h.querySelectorAll('.card')].map((c) => c.dataset.id));
      hands.style.setProperty('--n', r.hands.length);
      hands.classList.toggle('is-many', r.hands.length >= 3);
      hands.replaceChildren(...r.hands.map((h, i) => {
        const box = el('div.bj-hand', el('div.hand'), el('div.bj-hand__meta', el('span.hand-value'), el('span.bj-hand__bet')), el('div.bj-hand__result'));
        const handEl = box.querySelector('.hand');
        h.cards.forEach((c) => {
          if (old.flat().includes(c.id)) handEl.append(cardEl(c));
        });
        return box;
      }));
    }
    let wait = 0;
    r.hands.forEach((h, i) => {
      const box = hands.children[i];
      const handEl = box.querySelector('.hand');
      const have = new Set([...handEl.children].map((c) => c.dataset.id));
      const fresh = h.cards.filter((c) => !have.has(c.id));
      fresh.forEach((c, k) => {
        const node = cardEl(c, { deal: !calm(), delay: wait + k * 280 });
        handEl.append(node);
        setTimeout(() => sfx.card(), wait + k * 280);
      });
      if (fresh.length) wait += fresh.length * 280 + 250;
      box.querySelector('.hand-value').textContent = valueText(h.cards);
      box.querySelector('.hand-value').classList.toggle('is-bust', bj.handValue(h.cards).total > 21);
      box.querySelector('.bj-hand__bet').replaceChildren(chipToken(h.bet, { small: true }), el('span', fmt(h.bet)), h.doubled ? el('em', ' ×2') : '');
      box.classList.toggle('is-active', r.phase === 'player' && i === r.active && r.hands.length > 1);
      box.classList.toggle('is-active-single', r.phase === 'player' && i === r.active);
      const res = box.querySelector('.bj-hand__result');
      if (r.phase === 'done' && h.result) {
        res.className = `bj-hand__result is-${h.result}`;
        res.replaceChildren(el('b', RESULT_TEXT[h.result]), h.payout > 0 && h.result !== 'push' ? el('span', `+${fmt(h.payout - h.bet)}`) : '');
      } else {
        res.className = 'bj-hand__result';
        res.replaceChildren();
      }
    });
    return wait;
  }

  function renderControls() {
    controls.replaceChildren();
    hint.replaceChildren();
    if (!r || r.phase === 'done') {
      const rack = chipRack(chipVal, (v) => { chipVal = v; addBet(v); }, TABLE_CHIPS, { max: MAX });
      betStack.replaceChildren(...stackFor(bet));
      controls.append(
        el('div.bet-area', el('div.bet-area__label', 'Dein Einsatz'), betStack, el('div.bet-area__num', betNum)),
        rack,
        el('div.btn-row',
          el('button.btn.btn--ghost', { type: 'button', onclick: () => { bet = 0; paintBet(); sfx.click(); }, disabled: busy || bet === 0 }, 'Löschen'),
          el('button.btn.btn--ghost', { type: 'button', onclick: () => { bet = Math.min(st.chips(), lastBet, MAX); paintBet(); sfx.chip(); }, disabled: busy }, `Wie zuletzt (${fmt(lastBet)})`),
          el('button.btn.btn--ghost', { type: 'button', onclick: () => { bet = Math.min(st.chips(), bet * 2 || chipVal, MAX); paintBet(); sfx.chips(); }, disabled: busy }, '×2'),
          el('button.btn.btn--gold.btn--lg.js-deal', { type: 'button', onclick: deal, disabled: busy || bet <= 0 || bet > st.chips() }, 'AUSTEILEN')));
      betNum.textContent = fmt(bet);
      if (st.chips() < 10) hint.append(brokeHint());
      return;
    }
    if (r.phase === 'player') {
      const chips = st.chips();
      controls.append(el('div.btn-row.btn-row--actions',
        el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => action('hit'), disabled: busy || !bj.canHit(r) }, 'HIT', el('small', 'Karte')),
        el('button.btn.btn--pink.btn--lg', { type: 'button', onclick: () => action('stand'), disabled: busy }, 'STAND', el('small', 'Halten')),
        el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => action('double'), disabled: busy || !bj.canDouble(r, chips) }, 'DOUBLE', el('small', 'Verdoppeln')),
        el('button.btn.btn--cyan.btn--lg', { type: 'button', onclick: () => action('split'), disabled: busy || !bj.canSplit(r, chips) }, 'SPLIT', el('small', 'Teilen'))));
    } else {
      controls.append(el('div.table-wait', 'Der Dealer ist dran …'));
    }
  }

  function stackFor(n) {
    const out = [];
    let rest = n;
    for (const v of [1000000, ...TABLE_CHIPS].sort((x, y) => y - x)) {
      while (rest >= v && out.length < 12) { out.push(chipToken(v, { small: true })); rest -= v; }
    }
    return out.map((c, i) => { c.style.setProperty('--i', i); return c; });
  }

  function paintBet() {
    betNum.textContent = fmt(bet);
    renderControls();
  }

  function addBet(v) {
    if (busy || (r && r.phase !== 'done')) return;
    if (bet + v > st.chips()) { sfx.error(); toast('So viele Chips hast du nicht.', 'warn'); return; }
    if (bet + v > MAX) { sfx.error(); toast(`Höchsteinsatz: ${fmt(MAX)} Chips pro Hand.`, 'warn'); return; }
    if (r && r.phase === 'done') clearTable();
    bet += v;
    paintBet();
  }

  function clearTable() {
    r = null;
    dealerHand.replaceChildren();
    dealerVal.textContent = '';
    hands.replaceChildren();
    banner.className = 'table-banner';
    banner.textContent = '';
  }

  function say(text, cls = '') {
    banner.className = `table-banner is-on ${cls}`;
    banner.textContent = text;
  }

  // ---------- Ablauf
  async function deal() {
    if (busy || bet <= 0) return;
    if (!st.take(bet)) { sfx.error(); return; }
    busy = true;
    offer.dismiss();
    lastBet = bet;
    localStorage.setItem('friendsCasino.bjLast', bet);
    clearTable();
    sfx.chips();
    r = bj.newRound(loadShoe(), bet);
    if (r.reshuffled) toast('Neuer Schuh: 6 Decks frisch gemischt.', 'info', 2000);
    saveRound(r);
    renderControls();
    // Austeilreihenfolge: Spieler, Dealer, Spieler, Dealer (verdeckt)
    const h = r.hands[0];
    const handBox = el('div.bj-hand', el('div.hand'), el('div.bj-hand__meta', el('span.hand-value'), el('span.bj-hand__bet')), el('div.bj-hand__result'));
    hands.replaceChildren(handBox);
    const handEl = handBox.querySelector('.hand');
    const order = [[handEl, h.cards[0], false], [dealerHand, r.dealer[0], false], [handEl, h.cards[1], false], [dealerHand, r.dealer[1], true]];
    for (const [box, c, hidden] of order) {
      box.append(cardEl(hidden ? null : c, { hidden, deal: !calm() }));
      sfx.card();
      await sleep(calm() ? 60 : 300);
    }
    await sleep(250);
    renderHands();
    dealerVal.textContent = valueText([r.dealer[0]]);
    if (r.phase === 'done') {
      await sleep(300);
      renderDealer();
      if (bj.handValue(r.dealer).total === 21 && r.dealer.length === 2) say('Dealer hat Blackjack!', 'is-bad');
      await finish();
    } else {
      if (r.peeked) say('Dealer schaut nach Blackjack … nichts!', '');
      busy = false;
      renderControls();
      setTimeout(() => { if (banner.textContent.startsWith('Dealer schaut')) banner.className = 'table-banner'; }, 1400);
    }
  }

  async function action(kind) {
    if (busy || !r || r.phase !== 'player') return;
    const h = bj.activeHand(r);
    const chips = st.chips();
    if (kind === 'double') {
      if (!bj.canDouble(r, chips) || !st.take(h.bet)) return;
      sfx.chips();
      bj.double(r, chips);
    } else if (kind === 'split') {
      if (!bj.canSplit(r, chips) || !st.take(h.bet)) return;
      sfx.chips();
      bj.split(r, chips);
    } else if (kind === 'hit') {
      if (!bj.hit(r)) return;
    } else if (kind === 'stand') {
      sfx.click();
      bj.stand(r);
    }
    busy = true;
    banner.className = 'table-banner';
    saveRound(r);
    renderControls();
    const wait = renderHands(kind === 'split');
    await sleep(wait);
    if (!alive) return;
    if (r.phase === 'dealer') await dealerTurn();
    else { busy = false; renderControls(); renderHands(); }
  }

  async function dealerTurn() {
    renderHands();
    bj.revealHole(r);
    saveRound(r);
    renderDealer();
    await sleep(calm() ? 100 : 700);
    while (alive && bj.dealerShouldDraw(r)) {
      bj.dealerDraw(r);
      saveRound(r);
      const w = renderDealer();
      await sleep(Math.max(w, calm() ? 100 : 650));
    }
    if (!alive) return;
    bj.settle(r);
    await finish();
  }

  async function finish() {
    const staked = r.staked;
    const payout = credit(r, true);
    renderDealer();
    renderHands();
    const d = bj.handValue(r.dealer).total;
    const net = payout - staked;
    streak.show(r.step);
    const playerBJ = r.hands.some((h) => h.result === 'blackjack');
    if (r.dealer.length === 2 && d === 21) say('Dealer hat Blackjack!', 'is-bad');
    else if (playerBJ) say('BLACKJACK! Zahlt 3:2', 'is-good');
    else if (r.hands.every((h) => h.result === 'bust')) say('Überkauft!', 'is-bad');
    else if (d > 21) say('Dealer überkauft sich!', 'is-good');
    else say(`Dealer hat ${d}`, '');
    if (net > 0) {
      const bjHand = r.hands.some((h) => h.result === 'blackjack');
      if (net >= staked * 10) await bigWin('big', payout);
      else {
        sfx.win();
        confetti(bjHand ? 120 : 60, innerWidth / 2, innerHeight * 0.55);
      }
      floatText(hands, `+${fmt(net)}`);
    } else if (net === 0 && payout > 0) sfx.push();
    else sfx.lose();
    await sleep(500);
    st.release(payout);
    busy = false;
    bet = Math.min(lastBet, st.chips());
    renderControls();
    if (alive && net > 0) {
      offer.show(payout, staked, (v) => {
        if (!alive) return;
        say(gambleText(v, payout), v > payout ? 'is-good' : v === 0 ? 'is-bad' : '');
        if (!r || r.phase === 'done') { bet = Math.min(bet, st.chips()); renderControls(); }
      });
    }
  }

  // ---------- Tastatur
  const onKey = (e) => {
    if (e.target.closest('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (r && r.phase === 'player') {
      if (k === 'h') action('hit');
      if (k === 's') action('stand');
      if (k === 'd') action('double');
      if (k === 'p') action('split');
    } else if (k === 'enter' && bet > 0) deal();
  };
  document.addEventListener('keydown', onKey);

  // ---------- Start / Fortsetzen
  if (r && r.phase === 'player') {
    renderDealer();
    renderHands(true);
    say('Deine Runde läuft noch – du bist dran!', '');
  } else {
    r = null;
    bet = Math.min(lastBet, st.chips());
  }
  renderControls();

  return () => {
    alive = false;
    offer.dismiss();
    streak.destroy();
    document.removeEventListener('keydown', onKey);
    if (r && r.phase === 'dealer') {
      bj.playDealer(r);
      credit(r, false);
    } else if (r && r.phase === 'done' && !r.credited) credit(r, false);
  };
}
