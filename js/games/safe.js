// Tresorknacker: Räder drehen, bis die Tür aufspringt – bevor alle Alarmlampen leuchten.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './safe-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { ladder } from './mini-kit.js';
import { confetti } from '../fx.js';

const PREF = 'friendsCasino.safeLevel';
const DOOR_LOOK = [['#8f9bb8', '#5b6684'], ['#6fb1c9', '#3b6f8a'], ['#a98bd6', '#6a4aa0'], ['#d6a15b', '#94612a'], ['#ffd76a', '#b37a00']];
const WHEEL = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" fill="#241045" stroke="var(--rim)" stroke-width="7"/><g stroke="var(--rim)" stroke-width="7" stroke-linecap="round"><path d="M40 14v52M17.5 27l45 26M17.5 53l45-26"/></g><circle cx="40" cy="40" r="10" fill="var(--hub)"/><g fill="var(--hub)"><circle cx="40" cy="8" r="6"/><circle cx="12.3" cy="24" r="6"/><circle cx="12.3" cy="56" r="6"/><circle cx="40" cy="72" r="6"/><circle cx="67.7" cy="56" r="6"/><circle cx="67.7" cy="24" r="6"/></g></svg>`;

export function mount(root) {
  let level = localStorage.getItem(PREF) || 'easy';
  if (!L.LEVELS[level]) level = 'easy';
  let game = null; // { right, door, tried, bet, level, over, busy }
  const keep = keeper('safe');
  const ui = shell(root, {
    key: 'safe', title: 'Tresorknacker', sub: `${L.DOORS} Türen – finde das richtige Rad`,
    rules: [
      `Hinter jeder der ${L.DOORS} Türen öffnet genau ein Rad das Schloss. Jeder Fehlgriff lässt eine Alarmlampe angehen. Leuchten alle Lampen, ist der Einsatz weg.`,
      ...Object.values(L.LEVELS).map((v) => `${v.name}: ${v.wheels} Räder, ${v.tries} Versuche je Tür.`),
      'Welches Rad passt, ist für alle Türen ausgelost, bevor du anfängst.',
      'Faktor nach k Türen = 0,96 ÷ (Versuche ÷ Räder)^k, auf 2 Stellen abgerundet → Auszahlungsquote rund 96 % bei jedem Ausstieg.',
      'Auszahlen kannst du vor jeder neuen Tür. Verlässt du das Spiel vor einer Tür, wird automatisch ausgezahlt. Gehst du mitten an einer Tür, werden die restlichen Versuche zufällig für dich zu Ende gedreht.',
    ],
  });
  const steps = ladder('Faktor nach jeder Tür');
  const lamps = el('div.safe__lamps');
  const plate = el('div.safe__plate');
  const wheels = el('div.safe__wheels');
  const door = el('div.safe__door', plate, lamps, wheels);
  const vault = el('div.safe', el('div.safe__inside', el('span.safe__loot', '💰'), el('span.safe__loot', '💎'), el('span.safe__loot', '🪙')), door);
  ui.stage.append(steps.el, el('div.mini-fit', vault));

  const bet = betBox('safe', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem(PREF, v); game = null; build(); paint(); }, 'Tresor');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'REINSCHLEICHEN');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn));

  function build() {
    const lv = game ? game.level : level;
    const { wheels: n } = L.LEVELS[lv];
    const d = game ? Math.min(game.door, L.DOORS - 1) : 0;
    door.style.setProperty('--d1', DOOR_LOOK[d][0]);
    door.style.setProperty('--d2', DOOR_LOOK[d][1]);
    plate.textContent = `Tür ${d + 1} von ${L.DOORS}`;
    wheels.style.setProperty('--n', n / 2);
    wheels.replaceChildren(...Array.from({ length: n }, (_, i) => el('button.safe__wheel', { type: 'button', 'aria-label': `Rad ${i + 1}`, html: WHEEL, onclick: () => turn(i) })));
  }

  function paint() {
    const live = game && !game.over;
    const lv = game ? game.level : level;
    const { tries } = L.LEVELS[lv];
    steps.set(Array.from({ length: L.DOORS }, (_, k) => multText(L.multiplier(lv, k + 1))), game ? game.door : 0, live);
    const used = game ? game.tried.length : 0;
    lamps.replaceChildren(...Array.from({ length: tries }, (_, i) => el(`i${i < used ? '.is-on' : ''}`)));
    lamps.setAttribute('aria-label', `${used} von ${tries} Alarmlampen leuchten`);
    [...wheels.children].forEach((w, i) => { w.disabled = !live || game.busy || game.tried.includes(i); });
    vault.classList.toggle('is-live', !!live && !game.busy);
    const m = game ? L.multiplier(game.level, game.door) : 1;
    const mid = live && used > 0;
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'LOS GEHT’S', live && game.door ? el('small', mid ? 'erst diese Tür' : `${fmt(pay(game.bet, m))} · ${multText(m)}`) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && (!game.door || mid || game.busy);
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { right: L.plan(level), door: 0, tried: [], bet: b, level, over: false, busy: false };
    vault.className = 'safe';
    build();
    sfx.chips();
    ui.say('Psst … Dreh an einem Rad!');
    paint();
  }

  async function turn(i) {
    if (!game || game.over || game.busy || game.tried.includes(i)) return;
    const g = game;
    const { tries } = L.LEVELS[g.level];
    const right = g.right[g.door];
    const hit = i === right;
    const tried = hit ? g.tried : [...g.tried, i];
    const alarm = !hit && tried.length >= tries;
    const m = L.multiplier(g.level, g.door + 1);
    // Vor dem Drehen festhalten: geschafft, Alarm oder (mitten an der Tür) zufällig zu Ende gespielt.
    keep.fallback(hit ? pay(g.bet, m) : alarm ? 0 : L.autoFinish(g.level, right, tried, g.bet, g.door));
    g.busy = true;
    paint();
    const w = wheels.children[i];
    w.classList.add('is-turning');
    sfx.crank();
    await sleep(calm() ? 60 : 480);
    w.classList.remove('is-turning');
    g.tried = tried;
    if (hit) {
      w.classList.add('is-right');
      sfx.unlock();
      st.note('safe', 'door');
      ui.say([el('b', `Klick! Tür ${g.door + 1} ist offen. `), multText(m)], 'win');
      vault.classList.add('is-open');
      await sleep(calm() ? 80 : 760);
      g.door++;
      g.tried = [];
      g.busy = false;
      if (g.door >= L.DOORS) { cashOut(); return; }
      vault.classList.remove('is-open');
      vault.classList.add('is-next');
      build();
      paint();
      setTimeout(() => vault.classList.remove('is-next'), 420);
      return;
    }
    w.classList.add('is-wrong');
    if (alarm) {
      g.over = true;
      g.busy = false;
      wheels.children[right].classList.add('is-right');
      vault.classList.add('is-alarm');
      sfx.alarm();
      keep.end(0, {});
      ui.say([el('b', 'Alarm! '), 'Nichts wie weg, der Einsatz ist verloren.'], 'lose');
      paint();
      return;
    }
    g.busy = false;
    sfx.buzz();
    const left = tries - tried.length;
    ui.say(`Falsches Rad! Noch ${left} ${left === 1 ? 'Versuch' : 'Versuche'}, dann geht der Alarm los.`);
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.door || game.busy || game.tried.length) return;
    const m = L.multiplier(game.level, game.door);
    const payout = pay(game.bet, m);
    const all = game.door >= L.DOORS;
    game.over = true;
    const r = keep.end(payout, { safeAll: all ? 1 : 0 });
    ui.say([el('b', all ? '💰 Tresor geknackt! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (all) { vault.classList.add('is-open'); confetti(170); }
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Welchen Tresor nimmst du dir vor?');
  return () => {
    const r = keep.flush();
    if (r) toast(r.payout ? `Tresorknacker: automatisch ausgezahlt – ${fmt(r.payout)} Chips.` : 'Tresorknacker: Beim Weggehen ging der Alarm los.', 'info');
    ui.offer.dismiss();
  };
}
