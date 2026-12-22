// Coin Flip: Kopf oder Zahl, echte 50:50-Chance, Gewinn verdoppelt den Einsatz.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt } from '../rng.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { betSelector, savedBet, gameHeader } from '../ui.js';
import { confetti, toast, floatText, coinRain } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerSpot, gambleText } from '../gamble.js';
import { streakPanel } from '../streaks.js';
import { REWARDS, rewardByCoin, topStreak, unlockedWith } from '../streaks-logic.js';

const BETS = [10, 50, 100, 500, 1000, 5000];

export function mount(root) {
  const MAX = st.maxBet('coinflip');
  let bet = savedBet('friendsCasino.flipBet', BETS, 100, MAX);
  let pick = 'kopf';
  let flipping = false;
  let angle = 0;
  let pending = null;
  let alive = true;
  let hist = [];

  const crown = el('span.coin__crown', '👑');
  const coin = el('div.coin',
    el('div.coin__face.coin__face--kopf', crown, el('b', 'KOPF')),
    el('div.coin__face.coin__face--zahl', el('b.coin__num', '1'), el('small', 'ZAHL')));
  const coinWrap = el('div.coin-wrap', coin, el('div.coin-shadow'));
  const msg = el('div.flip-msg', { 'aria-live': 'polite' }, 'Wähle Kopf oder Zahl!');
  const streak = streakPanel('coinflip');
  const skins = el('div.coin-skins', { role: 'group', 'aria-label': 'Münz-Design' });
  const histEl = el('div.flip-hist');
  const choice = el('div.flip-choice', ['kopf', 'zahl'].map((k) => el(`button.flip-choice__btn${k === pick ? '.is-active' : ''}`, {
    type: 'button', 'data-k': k, 'aria-pressed': String(k === pick),
    onclick: () => { if (flipping) return; pick = k; sfx.click(); paintChoice(); },
  }, k === 'kopf' ? '👑 KOPF' : '① ZAHL')));
  const betSel = betSelector(BETS, bet, (v) => { bet = v; localStorage.setItem('friendsCasino.flipBet', v); paintAfford(); }, 'Einsatz', { max: MAX });
  const flipBtn = el('button.btn.btn--gold.btn--xl', { type: 'button', onclick: flip }, 'WERFEN!');
  const hint = el('div');
  const offer = offerSpot('coinflip');

  root.append(gameHeader('Coin Flip', 'Kopf oder Zahl – 50:50, Gewinn verdoppelt'),
    el('div.coinflip',
      el('div.coinflip__stage', coinWrap, msg, offer.el, streak.el),
      el('div.coinflip__controls',
        choice,
        el('div.control-group', el('span.control-label', 'Einsatz'), betSel),
        flipBtn, hint, histEl, skins)));

  function paintChoice() {
    choice.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.k === pick);
      b.setAttribute('aria-pressed', String(b.dataset.k === pick));
    });
  }
  /** Münz-Designs: freigeschaltet mit dem besten Serien-Rekord aus allen Serien-Spielen. */
  function paintSkins() {
    const top = topStreak(st.player().stats.c);
    const mine = rewardByCoin(st.profile().coin);
    const on = unlockedWith(top, mine) ? mine : null;
    coin.className = `coin${on ? ` coin--${on.coin}` : ''}`;
    crown.textContent = on ? on.coinIcon : '👑';
    const btn = (r) => {
      const open = !r || unlockedWith(top, r);
      const name = r ? r.coinName : 'Goldmünze';
      return el(`button.coin-skin${r ? `.coin-skin--${r.coin}` : ''}${open ? '' : '.is-locked'}`, {
        type: 'button', 'aria-pressed': String(on === r), title: open ? name : `${name}: ab einer ${r.need}er-Serie`,
        'aria-label': open ? `Münz-Design ${name}` : `${name}, gesperrt bis zu einer ${r.need}er-Serie`,
        onclick: () => {
          if (!open) { sfx.click(); toast(`${name}: gibt es ab einer ${r.need}er-Serie in einem beliebigen Serien-Spiel.`, 'info'); return; }
          sfx.coinLand();
          st.setProfile({ coin: r ? r.coin : null });
          paintSkins();
        },
      }, el('i', open ? (r ? r.coinIcon : '👑') : '🔒'), el('small', open ? name : `ab ${r.need}`));
    };
    skins.replaceChildren(el('small.coin-skins__h', 'Deine Münze'), el('div.coin-skins__row', btn(null), ...REWARDS.map(btn)));
  }
  function paintHist() {
    histEl.replaceChildren(el('small', 'Letzte Würfe'), el('div', hist.slice(0, 12).map((h) => el(`span.flip-hist__i.is-${h}`, h === 'kopf' ? '👑' : '①'))));
  }
  function paintAfford() {
    flipBtn.disabled = flipping || st.chips() < bet;
    hint.replaceChildren(st.chips() < bet ? brokeHint() : '');
  }

  async function flip() {
    if (flipping) return;
    if (!st.take(bet)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    flipping = true;
    offer.dismiss();
    paintAfford();
    const result = randInt(2) === 0 ? 'kopf' : 'zahl';
    const win = result === pick;
    if (win) st.give(bet * 2, { hold: true });
    pending = { bet, win, result, step: st.streakStep('coinflip', win ? 1 : -1) };
    msg.textContent = 'Die Münze fliegt …';
    sfx.coin();
    const current = ((angle % 360) + 360) % 360;
    const targetFace = result === 'kopf' ? 0 : 180;
    angle += 360 * (calm() ? 1 : 5) + ((targetFace - current + 360) % 360);
    coinWrap.classList.remove('is-tossing');
    void coinWrap.offsetWidth;
    coinWrap.classList.add('is-tossing');
    coin.style.transform = `rotateY(${angle}deg)`;
    await sleep(calm() ? 400 : 1700);
    sfx.coinLand();
    await finalize(true);
    flipping = false;
    if (alive) paintAfford();
  }

  async function finalize(animate) {
    if (!pending) return;
    const { bet: b, win, result, step } = pending;
    pending = null;
    st.round('coinflip', b, win ? b * 2 : 0);
    hist.unshift(result);
    if (!animate) { st.release(win ? b * 2 : 0); return; }
    if (win) {
      msg.replaceChildren(el('b', result === 'kopf' ? 'KOPF!' : 'ZAHL!'), el('span', ` Du gewinnst ${fmt(b * 2)} Chips!`));
      msg.className = 'flip-msg is-win';
      sfx.win();
      confetti(step.now >= 3 ? 140 : 70, innerWidth / 2, innerHeight * 0.4);
      if (step.now >= 5) coinRain(60, 1500);
      floatText(coinWrap, `+${fmt(b * 2)}`);
    } else {
      msg.replaceChildren(el('b', result === 'kopf' ? 'KOPF.' : 'ZAHL.'), el('span', ' Leider daneben.'));
      msg.className = 'flip-msg is-lose';
      sfx.lose();
    }
    st.release(win ? b * 2 : 0);
    streak.show(step);
    if (step.unlocked) paintSkins();
    paintHist();
    if (alive && win) {
      offer.show(b * 2, b, (v) => {
        if (!alive) return;
        msg.textContent = gambleText(v, b * 2);
        msg.className = `flip-msg${v > b * 2 ? ' is-win' : v === 0 ? ' is-lose' : ''}`;
        paintAfford();
      });
    }
  }

  paintSkins();
  paintHist();
  paintAfford();
  const offChips = st.on('chips', () => !flipping && paintAfford());
  return () => {
    alive = false;
    offer.dismiss();
    streak.destroy();
    offChips();
    finalize(false);
  };
}
