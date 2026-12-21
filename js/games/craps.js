// Craps: Pass Line, Don't Pass, Field und Free Odds auf dem Würfeltisch.
// Pass/Don't Pass bleiben liegen, bis sie entschieden sind; beim Verlassen wird bis zur Entscheidung weitergewürfelt.

import { el, fmt, sleep } from '../util.js';
import * as st from '../state.js';
import * as L from './craps-logic.js';
import { dieEl, rollDice } from './dicefx.js';
import { pctText } from './odds.js';
import { chipToken } from '../ui.js';
import { shell, betBoard, affordHint, historyStrip, sfx, toast } from './kit.js';
import { celebrate } from '../fx.js';

const KEY = 'friendsCasino.craps';
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v.point === 'number' ? v : null; } catch { return null; } };
const store = (s) => (s && Object.values(s.table).some((x) => x > 0) ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY));

/** Liegende Wetten ohne Oberfläche zu Ende würfeln (beim Verlassen oder nach dem Neuladen). */
export function resolvePending() {
  const s = load();
  if (!s) return 0;
  let { point } = s;
  const table = { ...s.table };
  delete table.field;
  let total = 0;
  for (let i = 0; i < 1000 && Object.values(table).some((x) => x > 0); i++) {
    const r = L.resolve({ point }, table, L.roll2());
    for (const k of Object.keys(r.res)) { total += r.ret[k] || 0; table[k] = 0; }
    point = r.point;
  }
  localStorage.removeItem(KEY);
  if (total > 0) st.give(total);
  st.round('craps', 0, total, {});
  return total;
}

export function mount(root) {
  const saved = load();
  let point = saved ? saved.point : 0;
  let table = saved ? { pass: 0, dont: 0, odds: 0, ...saved.table } : { pass: 0, dont: 0, odds: 0 };
  let busy = false;
  let alive = true;
  const ui = shell(root, {
    key: 'craps', title: 'Craps', sub: 'Pass Line, Don’t Pass, Field & Odds',
    rules: [
      'Come-out-Wurf: 7 oder 11 gewinnt Pass Line, 2, 3 oder 12 verliert. Jede andere Summe wird zum Punkt.',
      'Danach wird gewürfelt, bis der Punkt (Pass gewinnt) oder eine 7 (Pass verliert) fällt. Pass zahlt 1:1.',
      'Don’t Pass ist das Gegenteil: 2 oder 3 gewinnt, 12 ist unentschieden, 7 oder 11 verliert; nach dem Punkt gewinnt die 7.',
      'Odds: Steht ein Punkt und liegt eine Pass-Wette, darfst du bis zum 3-Fachen dazusetzen. Zahlt fair: 4/10 2:1, 5/9 3:2, 6/8 6:5 (Quote 100 %).',
      'Field (gilt für einen Wurf): 3, 4, 9, 10, 11 zahlen 1:1, die 2 zahlt 2:1, die 12 zahlt 3:1; 5, 6, 7, 8 verlieren.',
      `Quoten: Pass ${pctText(L.RTP.pass)} · Don’t Pass ${pctText(L.RTP.dont)} · Field ${pctText(L.RTP.field)} · Odds 100 %.`,
      'Verlässt du den Tisch mit liegenden Wetten, wird automatisch bis zur Entscheidung weitergewürfelt.',
    ],
  });
  const dice = [dieEl(3), dieEl(4)];
  const puck = el('div.puck');
  const sumEl = el('div.craps-sum');
  const hist = historyStrip('Letzte Würfe');
  const board = betBoard('craps', [
    { key: 'dont', label: 'DON’T PASS BAR', sub: '1:1 · 12 unentschieden', cls: 'cr-dont', disabled: () => point > 0 },
    { key: 'field', label: 'FIELD', sub: '2 · 3 · 4 · 9 · 10 · 11 · 12', cls: 'cr-field' },
    { key: 'pass', label: 'PASS LINE', sub: '1:1', cls: 'cr-pass', disabled: () => point > 0 },
    { key: 'odds', label: 'ODDS', sub: 'fair · bis 3× Pass', cls: 'cr-odds', disabled: () => !point || !table.pass || (table.odds + (board.bets.odds || 0)) >= table.pass * 3 },
  ], { cls: 'bboard--craps', onChange: () => paint() });
  // liegende Wetten anzeigen
  const onTable = {};
  for (const k of ['pass', 'dont', 'odds']) {
    onTable[k] = el('span.cr-on');
    board.cell(k).append(onTable[k]);
  }
  ui.stage.append(el('div.craps-felt', el('div.craps-head', puck, el('div.craps-dice', dice), sumEl), board.el), hist.el);
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => roll() }, 'WÜRFELN');
  ui.bar.append(el('div.gx__chips', board.rack, board.tools, board.sum), el('div.gx__actions', goBtn));

  function paint() {
    puck.className = `puck ${point ? 'is-on' : 'is-off'}`;
    puck.textContent = point ? `ON ${point}` : 'OFF';
    for (const [k, n] of Object.entries(onTable)) n.replaceChildren(table[k] ? chipToken(table[k], { small: true }) : '', table[k] ? el('small', `liegt: ${fmt(table[k])}`) : '');
    const anyTable = Object.values(table).some((x) => x > 0);
    goBtn.disabled = busy || (board.total <= 0 && !anyTable) || board.total > st.chips();
    board.lock(busy);
    ['pass', 'dont', 'odds'].forEach((k) => board.cell(k).classList.toggle('is-off', !!(board.cell(k) && fieldDisabled(k))));
    affordHint(ui.hint, 10);
  }
  const fieldDisabled = (k) => (k === 'odds' ? !point || !table.pass : point > 0);

  async function roll() {
    if (busy) return;
    const fresh = { ...board.bets };
    if (fresh.odds && fresh.odds + table.odds > table.pass * 3) { sfx.error(); toast('Odds höchstens 3× Pass.', 'warn'); return; }
    const stake = board.total;
    if (stake > 0 && !st.take(stake)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    board.commit();
    busy = true;
    ui.offer.dismiss();
    board.unmark();
    const bets = { pass: table.pass + (fresh.pass || 0), dont: table.dont + (fresh.dont || 0), odds: table.odds + (fresh.odds || 0), field: fresh.field || 0 };
    table = { pass: bets.pass, dont: bets.dont, odds: bets.odds, field: bets.field };
    store({ point, table });
    board.clear();
    paint();
    const d = L.roll2();
    const r = L.resolve({ point }, bets, d);
    sfx.whoosh();
    await rollDice(dice, d, { ms: 900 });
    sfx.reelStop();
    const wasPoint = point;
    point = r.point;
    for (const k of Object.keys(r.res)) table[k] = 0;
    table.field = 0;
    store({ point, table });
    sumEl.textContent = `${r.sum}${wasPoint === 0 && point ? ' – Punkt!' : ''}`;
    hist.add(String(r.sum), r.sum === 7 ? 'is-lose' : r.res.pass === 'win' ? 'is-win' : '');
    if (r.payout > 0) st.give(r.payout);
    const won = Object.entries(r.res).filter(([, v]) => v.startsWith('win')).map(([k]) => k);
    board.mark(won);
    st.round('craps', stake, r.payout, { crapsPoint: r.res.pass === 'win' && wasPoint ? 1 : 0 });
    const lines = Object.entries(r.res).map(([k, v]) => `${{ pass: 'Pass', dont: 'Don’t Pass', field: 'Field', odds: 'Odds' }[k]}: ${v.startsWith('win') ? `+${fmt(r.ret[k])}` : v === 'push' ? 'zurück' : 'verloren'}`);
    ui.say(lines.length ? lines.join(' · ') : point ? `Punkt ist ${point} – weiter würfeln!` : 'Weiter geht’s!', r.payout > 0 ? 'win' : lines.length ? 'lose' : '');
    if (r.payout >= Math.max(1, stake) * 10 && r.payout >= 1000) await celebrate(r.payout, Math.max(1, stake));
    else if (r.payout > 0) sfx.win();
    else if (lines.length) sfx.lose();
    busy = false;
    if (alive) paint();
  }

  paint();
  ui.say(point ? `Punkt ist ${point}. Deine Wetten liegen noch.` : 'Come-out: setz auf Pass Line oder Don’t Pass!');
  return {
    guard: () => (Object.values(table).some((x) => x > 0) && point ? 'Es liegen noch Wetten. Wenn du gehst, wird automatisch bis zur Entscheidung weitergewürfelt.' : null),
    unmount: () => {
      alive = false;
      const n = resolvePending();
      if (n) toast(`Craps: Deine liegenden Wetten wurden ausgewürfelt – ${fmt(n)} Chips.`, 'info', 4000);
      ui.offer.dismiss();
    },
  };
}
