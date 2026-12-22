// Drähte: Draht für Draht durchschneiden, bis man auszahlt oder die Konfettibombe losgeht.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './wires-logic.js';
import { pay, multText, pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, sfx, toast } from './kit.js';
import { ladder } from './mini-kit.js';
import { confetti } from '../fx.js';

const PREF = 'friendsCasino.wiresLevel';
const BEND = [-9, 8, -5, 10, -10, 6, -7, 9];
const face = (mood) => `<svg viewBox="0 0 160 70" aria-hidden="true"><g fill="none" stroke="#39ff88" stroke-width="7" stroke-linecap="round">${{
  calm: '<path d="M44 24v12M116 24v12M58 50c12 10 32 10 44 0"/>',
  tense: '<path d="M38 22l14 6M122 22l-14 6M46 34v4M114 34v4M62 54h36"/>',
  happy: '<path d="M36 34c4-12 16-12 20 0M104 34c4-12 16-12 20 0M54 46c14 18 38 18 52 0"/>',
  boom: '<path d="M36 22l16 16M52 22L36 38M108 22l16 16M124 22l-16 16"/><ellipse cx="80" cy="52" rx="12" ry="10"/>',
}[mood]}</g></svg>`;

export function mount(root) {
  let level = localStorage.getItem(PREF) || 'easy';
  if (!L.LEVELS[level]) level = 'easy';
  let game = null; // { live, cut: [], bet, level, over, busy }
  const keep = keeper('wires');
  const ui = shell(root, {
    key: 'wires', title: 'Drähte', sub: `${L.WIRES} Drähte – und eine Bombe voller Konfetti`,
    rules: [
      `An der Bombe hängen ${L.WIRES} Drähte. Je nach Stufe lösen 1, 2 oder 3 davon sie aus. Zum Glück steckt nur Konfetti drin, der Einsatz ist dann trotzdem weg.`,
      'Welche Drähte heiß sind, ist ausgelost, bevor du den ersten durchschneidest. Farbe und Platz verraten nichts.',
      'Faktor nach k Schnitten = 0,96 ÷ Chance, k harmlose Drähte zu treffen (auf 2 Stellen abgerundet) → Auszahlungsquote rund 96 % bei jedem Ausstieg.',
      'Sind alle harmlosen Drähte durch, wird automatisch ausgezahlt – auch, wenn du das Spiel unterwegs verlässt.',
    ],
  });
  const steps = ladder('Faktor nach jedem Schnitt');
  const mood = el('div.bomb__face');
  const lcd = el('div.bomb__lcd');
  const wires = el('div.bomb__wires');
  const bomb = el('div.bomb', el('div.bomb__head', mood, lcd), el('div.bomb__rail'), wires, el('div.bomb__rail'));
  ui.stage.append(steps.el, el('div.mini-fit', bomb));

  const bet = betBox('wires', { onChange: () => paint() });
  const levelSel = choice(Object.fromEntries(Object.entries(L.LEVELS).map(([k, v]) => [k, v.name])), level, (v) => { level = v; localStorage.setItem(PREF, v); game = null; build(); paint(); }, 'Bombe');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'ENTSCHÄRFEN');
  ui.bar.append(bet.el, levelSel, el('div.gx__actions', goBtn));

  function build() {
    wires.replaceChildren(...L.COLORS.map((c, i) => el('button.wire', { type: 'button', 'aria-label': `Draht ${i + 1}, ${c.name}`, style: { '--w': c.c }, onclick: () => cut(i) },
      el('span', { html: `<svg viewBox="0 0 40 200" preserveAspectRatio="none" aria-hidden="true"><g class="wire__whole"><path d="M20 0C${20 + BEND[i]} 60 ${20 - BEND[i]} 140 20 200"/></g><g class="wire__top"><path d="M20 0C${20 + BEND[i]} 40 ${20 + BEND[i]} 62 ${20 + BEND[i] * 0.7} 80"/></g><g class="wire__bottom"><path d="M20 200C${20 - BEND[i]} 170 ${20 - BEND[i]} 146 ${20 - BEND[i] * 0.6} 122"/></g></svg>` }),
      el('b.wire__no', String(i + 1)), el('i.wire__mark'))));
    mood.innerHTML = face('calm');
    bomb.className = 'bomb';
  }

  function paint() {
    const live = game && !game.over;
    const lv = game ? game.level : level;
    const k = game ? game.cut.length - (game.hit ? 1 : 0) : 0; // nur harmlose Drähte zählen
    steps.set(Array.from({ length: L.safeWires(lv) }, (_, i) => multText(L.multiplier(lv, i + 1))), k, live);
    lcd.replaceChildren(el('b', multText(L.multiplier(lv, k))), el('small', live && k < L.safeWires(lv) ? `nächster Schnitt: ${pctText(1 - L.survive(lv, k + 1) / L.survive(lv, k), 0)} Risiko` : `${L.LEVELS[lv].live} von ${L.WIRES} ${L.LEVELS[lv].live === 1 ? 'Draht ist' : 'Drähten sind'} heiß`));
    [...wires.children].forEach((w, i) => { w.disabled = !live || game.busy || game.cut.includes(i); });
    bomb.classList.toggle('is-live', !!live && !game.busy);
    const m = L.multiplier(lv, k);
    goBtn.replaceChildren(live ? 'AUSZAHLEN' : 'ENTSCHÄRFEN', live && k ? el('small', `${fmt(pay(game.bet, m))} · ${multText(m)}`) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && (!k || game.busy);
    bet.lock(!!live);
    levelSel.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { live: L.plan(level), cut: [], bet: b, level, over: false, busy: false };
    build();
    sfx.chips();
    ui.say('Ruhige Hand … Welchen Draht nimmst du?');
    paint();
  }

  function reveal() {
    [...wires.children].forEach((w, i) => {
      if (game.cut.includes(i)) return;
      w.classList.add(game.live.has(i) ? 'is-hot' : 'is-cold');
      w.lastChild.textContent = game.live.has(i) ? '⚡' : '✓';
    });
  }

  async function cut(i) {
    if (!game || game.over || game.busy || game.cut.includes(i)) return;
    const g = game;
    const hot = g.live.has(i);
    const k = g.cut.length + 1;
    const m = L.multiplier(g.level, k);
    // Welche Drähte heiß sind, steht fest: Wer jetzt geht, bekommt genau dieses Ergebnis.
    keep.fallback(hot ? 0 : pay(g.bet, m));
    g.busy = true;
    paint();
    const w = wires.children[i];
    w.classList.add('is-aim');
    mood.innerHTML = face('tense');
    sfx.tick();
    await sleep(calm() ? 60 : 380);
    w.classList.remove('is-aim');
    w.classList.add('is-cut');
    sfx.snip();
    g.cut.push(i);
    if (hot) {
      await sleep(calm() ? 30 : 160);
      g.over = true;
      g.hit = true;
      g.busy = false;
      w.lastChild.textContent = '⚡';
      w.classList.add('is-hot');
      bomb.classList.add('is-boom');
      mood.innerHTML = face('boom');
      sfx.pop();
      const r = bomb.getBoundingClientRect();
      confetti(120, r.left + r.width / 2, r.top + r.height * 0.35);
      keep.end(0, {});
      reveal();
      ui.say([el('b', 'Bumm! '), 'Alles voller Konfetti, und der Einsatz ist weg.'], 'lose');
      paint();
      return;
    }
    w.lastChild.textContent = '✓';
    mood.innerHTML = face('happy');
    sfx.chip();
    st.note('wires', 'cut');
    g.busy = false;
    ui.say([el('b', `${L.COLORS[i].name} war harmlos! `), multText(m)], 'win');
    if (k >= L.safeWires(g.level)) { paint(); await sleep(300); cashOut(); return; }
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.cut.length || game.busy) return;
    const m = L.multiplier(game.level, game.cut.length);
    const payout = pay(game.bet, m);
    const all = game.cut.length >= L.safeWires(game.level);
    game.over = true;
    reveal();
    mood.innerHTML = face('happy');
    const r = keep.end(payout, { wiresAll: all ? 1 : 0 });
    ui.say([el('b', all ? '✂️ Entschärft! ' : `${multText(m)}! `), `${fmt(payout)} Chips ausgezahlt.`], 'win');
    if (all) confetti(150);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Wie viele heiße Drähte traust du dir zu?');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Drähte: automatisch ausgezahlt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
