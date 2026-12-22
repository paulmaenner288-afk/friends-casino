// Elfmeter: Ecke antippen und schießen – jeder Treffer erhöht den Faktor.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './penalty-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { ladder } from './mini-kit.js';
import { confetti } from '../fx.js';

const PREF = 'friendsCasino.penaltyLevel';
// Mittelpunkte der sechs Zonen im Bild (viewBox 0 0 600 340)
const POS = [[165, 104], [300, 104], [435, 104], [165, 186], [300, 186], [435, 186]];

const SCENE = `<svg viewBox="0 0 600 340" class="pen__bg" aria-hidden="true">
<defs><linearGradient id="pen-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1fae5a"/><stop offset="1" stop-color="#0a5c2e"/></linearGradient>
<linearGradient id="pen-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0a45"/><stop offset="1" stop-color="#3b1173"/></linearGradient>
<pattern id="pen-n" width="15" height="15" patternUnits="userSpaceOnUse"><path d="M0 0L15 15M15 0L0 15" stroke="rgba(255,255,255,.34)" stroke-width="1"/></pattern></defs>
<rect width="600" height="340" fill="url(#pen-s)"/>
<g class="pen__crowd">${Array.from({ length: 78 }, (_, i) => `<circle cx="${8 + (i % 26) * 23.4 + (Math.floor(i / 26) % 2) * 11}" cy="${16 + Math.floor(i / 26) * 15}" r="6.4" fill="${['#ff2bd6', '#ffd23f', '#2de2e6', '#b46bff', '#39ff88', '#ff7a18'][(i * 7) % 6]}" opacity="${0.34 + ((i * 13) % 5) * 0.08}"/>`).join('')}</g>
<rect y="52" width="600" height="9" fill="#ffd23f"/><rect y="61" width="600" height="3" fill="#ff2bd6"/>
<rect y="226" width="600" height="114" fill="url(#pen-g)"/><path d="M0 226h600v16H0zM0 262h600v20H0zM0 304h600v24H0z" fill="rgba(255,255,255,.06)"/>
<path d="M120 236L60 328H540L480 236z" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="3"/><ellipse cx="300" cy="312" rx="9" ry="3.5" fill="#fff"/>
<path d="M92 230V60H508V230L490 214V78H110V214z" fill="rgba(255,255,255,.07)"/><rect x="92" y="60" width="416" height="170" fill="url(#pen-n)"/>
<path d="M92 232V58H508V232" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="M92 232V58H508V232" fill="none" stroke="#cbd3ff" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

// Drei Torwartinnen und Torwarte: gemütlich, drahtig, achtarmig
const BODY = {
  easy: `<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M44 96l-6 28M74 96l6 28" stroke="#1b1030" stroke-width="11" stroke-linecap="round"/><path d="M30 60L8 74M90 60l22 14" stroke="#ff7a18" stroke-width="13" stroke-linecap="round"/><circle cx="7" cy="75" r="9" fill="#fff"/><circle cx="113" cy="75" r="9" fill="#fff"/><path d="M28 62c0-16 14-22 32-22s32 6 32 22c0 26-8 42-32 42S28 88 28 62z" fill="#ff7a18"/><text x="60" y="84" text-anchor="middle" font-size="26" font-weight="900" fill="#fff" font-family="Arial Black,sans-serif">1</text><circle cx="60" cy="24" r="20" fill="#ffcf9f"/><path d="M40 20c2-18 38-18 40 0-10-7-30-7-40 0z" fill="#7a3c12"/><circle cx="53" cy="25" r="2.6" fill="#1b1030"/><circle cx="67" cy="25" r="2.6" fill="#1b1030"/><path d="M48 32c8 5 16 5 24 0" stroke="#7a3c12" stroke-width="5" stroke-linecap="round" fill="none"/></svg>`,
  medium: `<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M50 92l-10 32M70 92l10 32" stroke="#1b1030" stroke-width="9" stroke-linecap="round"/><path d="M40 54L12 34M80 54l28-20" stroke="#2de2e6" stroke-width="11" stroke-linecap="round"/><circle cx="10" cy="32" r="8" fill="#ffd23f"/><circle cx="110" cy="32" r="8" fill="#ffd23f"/><path d="M38 54c4-8 40-8 44 0l-5 42H43z" fill="#2de2e6"/><text x="60" y="82" text-anchor="middle" font-size="22" font-weight="900" fill="#0a2b45" font-family="Arial Black,sans-serif">1</text><path d="M78 14c14 0 17 12 13 24-5-8-9-13-13-15z" fill="#ffb01f"/><circle cx="60" cy="25" r="18" fill="#c98a5e"/><path d="M42 23c0-22 36-22 36 0-9-8-26-9-36 0z" fill="#ffb01f"/><circle cx="54" cy="26" r="2.4" fill="#1b1030"/><circle cx="66" cy="26" r="2.4" fill="#1b1030"/><path d="M54 34h12" stroke="#6d3517" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  hard: `<svg viewBox="0 0 120 130" aria-hidden="true"><g fill="none" stroke="#a63dff" stroke-width="10" stroke-linecap="round"><path d="M42 78c-14 6-30 0-34 16"/><path d="M46 84c-10 10-16 18-26 30"/><path d="M54 86c-4 12-6 24-12 36"/><path d="M66 86c4 12 6 24 12 36"/><path d="M74 84c10 10 16 18 26 30"/><path d="M78 78c14 6 30 0 34 16"/></g><path d="M24 48c0-30 18-44 36-44s36 14 36 44c0 24-14 42-36 42S24 72 24 48z" fill="#b85bff"/><ellipse cx="48" cy="22" rx="12" ry="7" fill="#e2bcff" opacity=".8"/><circle cx="46" cy="50" r="10" fill="#fff"/><circle cx="74" cy="50" r="10" fill="#fff"/><circle cx="48" cy="52" r="5" fill="#1b1030"/><circle cx="72" cy="52" r="5" fill="#1b1030"/><path d="M50 72c6 5 14 5 20 0" stroke="#5c1396" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`,
};

export function mount(root) {
  let level = localStorage.getItem(PREF) || 'easy';
  if (!L.LEVELS[level]) level = 'easy';
  let game = null; // { dives, goals, bet, level, over, busy }
  const keep = keeper('penalty');
  const ui = shell(root, {
    key: 'penalty', title: 'Elfmeter', sub: `${L.GOALS} Schüsse – wähl deine Ecke`,
    rules: [
      `Such dir bei jedem Schuss eine von sechs Ecken aus. Hält die Person im Tor eine andere, ist es ein Treffer. Nach ${L.GOALS} Toren ist Schluss.`,
      ...Object.values(L.LEVELS).map((v) => `${v.name}: ${v.keeper} ${v.text} – Trefferchance ${v.covers === 1 ? '5 von 6' : v.covers === 2 ? '2 von 3' : '1 von 2'}.`),
      'Alle Sprünge sind ausgelost, bevor du das erste Mal schießt. Jede Ecke ist gleich gut, Tempo spielt keine Rolle.',
      'Faktor nach k Toren = 0,96 ÷ Chance, k Tore zu schießen (auf 2 Stellen abgerundet) → Auszahlungsquote rund 96 % bei jedem Ausstieg.',
      'Verlässt du das Spiel zwischendurch, wird automatisch ausgezahlt.',
    ],
  });
  const steps = ladder('Faktor nach jedem Tor');
  const arms = el('div.pen__arms');
  const man = el('div.pen__keeper');
  const ball = el('div.pen__ball', '⚽');
  const shout = el('div.pen__shout', { 'aria-hidden': 'true' });
  const zones = POS.map(([x, y], i) => el('button.pen__zone', {
    type: 'button', 'aria-label': `Schuss ${L.ZONE_NAMES[i]}`, style: { left: `${(x / 600) * 100}%`, top: `${(y / 340) * 100}%` }, onclick: () => shoot(i),
  }, el('i')));
  const pitch = el('div.pen', el('div', { html: SCENE }), arms, man, ...zones, ball, shout);
  ui.stage.append(steps.el, el('div.mini-fit', pitch));

  const bet = betBox('penalty', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem(PREF, v); game = null; reset(); paint(); }, 'Im Tor');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'ANPFIFF');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn));

  function reset() {
    const lv = game ? game.level : level;
    man.innerHTML = BODY[lv];
    man.className = `pen__keeper is-${lv}`;
    man.style.removeProperty('--kx');
    man.style.removeProperty('--ky');
    arms.replaceChildren();
    ball.className = 'pen__ball';
    ball.removeAttribute('style');
    shout.textContent = '';
    shout.className = 'pen__shout';
    zones.forEach((z) => z.classList.remove('is-held', 'is-shot'));
  }

  function paint() {
    const live = game && !game.over;
    const lv = game ? game.level : level;
    steps.set(Array.from({ length: L.GOALS }, (_, k) => multText(L.multiplier(lv, k + 1))), game ? game.goals : 0, live);
    zones.forEach((z) => { z.disabled = !live || game.busy; });
    pitch.classList.toggle('is-live', !!live && !game.busy);
    const m = game ? L.multiplier(game.level, game.goals) : 1;
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'ANPFIFF', live && game.goals ? el('small', `${fmt(pay(game.bet, m))} · ${multText(m)}`) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && (!game.goals || game.busy);
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { dives: L.plan(level), goals: 0, bet: b, level, over: false, busy: false };
    reset();
    sfx.tick();
    setTimeout(() => sfx.tick(), 120);
    ui.say('Tipp auf eine Ecke im Tor!');
    paint();
  }

  /** Die Person im Tor springt: eine Ecke, eine ganze Seite oder drei Arme in drei Ecken. */
  function dive(held) {
    if (game.level === 'hard') {
      arms.innerHTML = `<svg viewBox="0 0 600 340">${held.map((z) => { const [x, y] = POS[z]; return `<path class="pen__arm" d="M300 176Q${(300 + x) / 2 + (y < 140 ? 0 : 26)} ${Math.min(y, 150) - 10} ${x} ${y}" pathLength="1"/><circle class="pen__glove" cx="${x}" cy="${y}" r="19"/>`; }).join('')}</svg>`;
    } else {
      const [x, y] = POS[held[0]];
      man.style.setProperty('--kx', `${((x - 300) / 600) * 100}cqw`);
      man.style.setProperty('--ky', `${game.level === 'medium' ? 0 : y < 140 ? -11 : 3}cqw`);
      man.classList.add('is-dive', x < 300 ? 'is-left' : x > 300 ? 'is-right' : 'is-mid');
    }
  }

  async function shoot(z) {
    if (!game || game.over || game.busy) return;
    const g = game;
    const held = g.dives[g.goals];
    const saved = held.includes(z);
    const m = L.multiplier(g.level, g.goals + 1);
    // Steht vor dem Schuss fest: Wer jetzt geht, bekommt genau dieses Ergebnis.
    keep.fallback(saved ? 0 : pay(g.bet, m));
    reset();
    g.busy = true;
    paint();
    zones[z].classList.add('is-shot');
    sfx.kick();
    ball.style.left = `${(POS[z][0] / 600) * 100}%`;
    ball.style.top = `${(POS[z][1] / 340) * 100}%`;
    ball.classList.add('is-flying');
    dive(held);
    await sleep(calm() ? 60 : 420);
    held.forEach((i) => zones[i].classList.add('is-held'));
    if (saved) {
      ball.classList.add('is-saved');
      shout.textContent = 'GEHALTEN!';
      shout.classList.add('is-bad');
      sfx.block();
      g.over = true;
      g.busy = false;
      keep.end(0, {});
      ui.say([el('b', 'Gehalten! '), `${L.LEVELS[g.level].keeper} war schneller, der Einsatz ist weg.`], 'lose');
      paint();
      return;
    }
    pitch.classList.add('is-net');
    setTimeout(() => pitch.classList.remove('is-net'), 500);
    shout.textContent = 'TOR!';
    shout.classList.add('is-good');
    sfx.cheer();
    g.goals++;
    st.note('penalty', 'goal');
    ui.say([el('b', `Tor Nummer ${g.goals}! `), multText(m)], 'win');
    await sleep(calm() ? 60 : 520);
    g.busy = false;
    if (g.goals >= L.GOALS) { cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.goals || game.busy) return;
    const m = L.multiplier(game.level, game.goals);
    const payout = pay(game.bet, m);
    const all = game.goals >= L.GOALS;
    game.over = true;
    const r = keep.end(payout, { penaltyAll: all ? 1 : 0 });
    ui.say([el('b', all ? '🏆 Alle Schüsse drin! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (all) confetti(160);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  reset();
  paint();
  ui.say('Wer soll im Tor stehen? Dann Anpfiff!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Elfmeter: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
