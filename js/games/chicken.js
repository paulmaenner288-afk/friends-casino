// Hühnerstraße: Spur für Spur über die Straße – je weiter, desto höher der Faktor.
// Der Verkehr auf den Spuren vor dem Huhn ist nur Kulisse; ob ein Auto kommt, steht schon beim Start fest.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './chicken-logic.js';
import { pay, multText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { HEN, CAR } from './mini-kit.js';
import { confetti } from '../fx.js';

const PAINT = ['#ff2bd6', '#2de2e6', '#ffd23f', '#ff7a18', '#39ff88', '#b46bff', '#ff3864', '#e9ecff'];

export function mount(root) {
  let level = localStorage.getItem('friendsCasino.chickenLevel') || 'easy';
  if (!L.LEVELS[level]) level = 'easy';
  let game = null; // { crash, lane, bet, level, over, busy }
  const keep = keeper('chicken');
  const ui = shell(root, {
    key: 'chicken', title: 'Hühnerstraße', sub: `${L.LANES} Spuren – wie weit traut sich dein Huhn?`,
    rules: [
      `Das Huhn überquert ${L.LANES} Spuren. Auf jeder Spur kann ein Auto kommen – festgelegt, bevor es losgeht.`,
      ...Object.values(L.LEVELS).map((v) => `${v.name}: Auto-Chance ${Math.round(v.hit * 100)} % pro Spur.`),
      'Der Verkehr auf den Spuren vor dir ist nur Kulisse: Warten oder schnelles Tippen ändert nichts an deinen Chancen.',
      'Faktor nach k Spuren = 0,97 ÷ Chance, k Spuren zu schaffen (auf 2 Stellen abgerundet) → Auszahlungsquote 97 % bei jedem Ausstieg.',
      'Verlässt du das Spiel unterwegs, wird automatisch ausgezahlt.',
    ],
  });
  const chicken = el('div.chick', { html: HEN });
  const road = el('div.road', { style: { '--lanes': L.LANES } });
  // Zwölf gleich breite Felder: Wiese, zehn Spuren, Wiese. Am Handy sieht man einen Ausschnitt, der mit dem Huhn mitläuft.
  const cam = el('div.road-cam', el('div.road-side.road-side--start', el('span', '🏡')), road, el('div.road-side.road-side--end', el('span', '🌽')), chicken);
  // Antippen: Huhn oder Straße bringen das Huhn eine Spur weiter.
  const field = el('div.road-wrap', { onclick: () => { if (game && !game.over) step(); } }, cam);
  ui.stage.append(field);

  const bet = betBox('chicken', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem('friendsCasino.chickenLevel', v); game = null; build(); paint(); }, 'Schwierigkeit');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? step() : start()) }, 'LOS');
  const outBtn = el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => cashOut() }, 'AUSZAHLEN');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn, outBtn));

  function build() {
    const lv = game ? game.level : level;
    road.replaceChildren(...Array.from({ length: L.LANES }, (_, i) => {
      const up = i % 2 === 1;
      const car = (k) => el('span.traffic', { html: CAR, style: { '--car': PAINT[(i * 3 + k * 5) % PAINT.length], '--dur': `${2.6 + ((i * 7) % 5) * 0.45}s`, '--delay': `${-((i * 1.7 + k * 1.9) % 5)}s` } });
      return el(`div.lane${up ? '.is-up' : ''}`, { 'data-l': i + 1 },
        el('span.lane__mult', multText(L.multiplier(lv, i + 1))),
        car(0), i % 3 === 1 ? car(1) : null,
        el('span.lane__car', { html: CAR, style: { '--car': PAINT[(i * 5 + 2) % PAINT.length] } }),
        el('i.lane__mark'));
    }));
    place(0);
  }
  const place = (l) => cam.style.setProperty('--pos', l);

  function paint() {
    const live = game && !game.over;
    road.querySelectorAll('.lane').forEach((n) => {
      const l = Number(n.dataset.l);
      n.classList.toggle('is-done', !!game && l <= game.lane);
      n.classList.toggle('is-next', !!live && l === game.lane + 1);
    });
    field.classList.toggle('is-live', !!live);
    const m = game ? L.multiplier(game.level, game.lane) : 1;
    goBtn.replaceChildren(live ? 'WEITER ▸' : 'LOS', live ? el('small', multText(L.multiplier(game.level, Math.min(L.LANES, game.lane + 1)))) : '');
    goBtn.disabled = !!(game && game.busy);
    outBtn.disabled = !live || !game.lane || game.busy;
    outBtn.replaceChildren('AUSZAHLEN', live && game.lane ? el('small', fmt(pay(game.bet, m))) : '');
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { crash: L.crashLane(level), lane: 0, bet: b, level, over: false, busy: false };
    build();
    chicken.className = 'chick';
    sfx.cluck();
    ui.say('Tipp auf die Straße: Ein Tipp, eine Spur!');
    paint();
  }

  async function step() {
    if (!game || game.over || game.busy) return;
    const g = game;
    g.busy = true;
    const next = g.lane + 1;
    const m = L.multiplier(g.level, next);
    // Das Ergebnis steht schon vor dem Sprung fest: Wer während der Animation geht, bekommt genau das.
    keep.fallback(next === g.crash ? 0 : pay(g.bet, m));
    paint();
    const lane = road.querySelector(`.lane[data-l="${next}"]`);
    lane.classList.add('is-hold');
    place(next);
    chicken.classList.add('is-walk');
    sfx.click();
    await sleep(calm() ? 40 : 340);
    chicken.classList.remove('is-walk');
    if (next === g.crash) {
      lane.classList.add('is-crash');
      sfx.honk();
      await sleep(calm() ? 40 : 330);
      chicken.classList.add('is-hit');
      cam.append(el('span.feathers', Array.from({ length: 9 }, (_, i) => el('i', { style: { '--a': `${i * 40}deg`, '--d': `${18 + (i % 3) * 9}cqh` } }))));
      setTimeout(() => field.querySelector('.feathers')?.remove(), 1400);
      g.over = true;
      g.busy = false;
      sfx.lose();
      keep.end(0, {});
      ui.say([el('b', 'Hupps! '), 'Das Huhn ist nur kurz benommen, aber der Einsatz ist weg.'], 'lose');
      paint();
      return;
    }
    g.lane = next;
    st.note('chicken', 'lane');
    g.busy = false;
    lane.querySelector('.lane__mark').textContent = '✔';
    sfx.chip();
    ui.say([el('b', `Spur ${g.lane} geschafft! `), multText(m)], 'win');
    if (g.lane >= L.LANES) { place(L.LANES + 1); await sleep(250); cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.lane || game.busy) return;
    const m = L.multiplier(game.level, game.lane);
    const payout = pay(game.bet, m);
    const all = game.lane >= L.LANES;
    game.over = true;
    chicken.classList.add('is-happy');
    sfx.cluck();
    const r = keep.end(payout, { chickenAll: all ? 1 : 0 });
    ui.say([el('b', all ? '🌽 Geschafft! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (all) confetti(150);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Wähle die Schwierigkeit und schick das Huhn los!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Hühnerstraße: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
