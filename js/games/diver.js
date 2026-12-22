// Schatztaucher: Tiefe für Tiefe ein Versteck aussuchen – hinter einem lauert der Hai.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './diver-logic.js';
import { pay, multText, pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, sfx, toast } from './kit.js';
import { ladder } from './mini-kit.js';
import { confetti } from '../fx.js';

const DIVER = `<svg viewBox="0 0 130 120" aria-hidden="true"><g class="dv__legs"><path d="M34 74L10 88M36 82L16 104" stroke="#c97a1b" stroke-width="11" stroke-linecap="round"/><path d="M12 84L-2 82l4 14zM18 100L4 102l8 11z" fill="#39ff88"/></g><path d="M30 60c6-12 40-16 52-8 6 10 2 28-8 32-14 4-38 4-44-4-3-6-3-14 0-20z" fill="#e8a032"/><rect x="34" y="42" width="30" height="16" rx="7" fill="#8b93b5"/><path d="M70 74c10 8 18 12 30 12" stroke="#e8a032" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="102" cy="86" r="6" fill="#ffcf9f"/><circle cx="90" cy="50" r="27" fill="#ffc23d"/><circle cx="90" cy="50" r="27" fill="none" stroke="#a86a00" stroke-width="4"/><circle cx="98" cy="50" r="16" fill="#8ff2ff"/><circle cx="98" cy="50" r="16" fill="none" stroke="#a86a00" stroke-width="5"/><circle cx="95" cy="48" r="2.6" fill="#1b1030"/><circle cx="105" cy="48" r="2.6" fill="#1b1030"/><path d="M95 56c3 3 7 3 10 0" stroke="#1b1030" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M88 40c3-3 7-5 12-4" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
const SHARK = `<svg viewBox="0 0 200 110" aria-hidden="true"><path d="M8 24c14 6 24 16 30 28 34-26 96-32 150-2 6 4 6 10 0 14-26 20-66 30-104 26-18-2-34-10-46-20-6 12-16 22-32 28 6-14 8-26 6-38-1-12-2-24-4-36z" fill="#7d8fc4"/><path d="M190 58c-28 22-66 34-106 32-16-2-32-8-44-18 40 10 96 4 150-14z" fill="#e6ecff"/><path d="M88 34C92 16 104 6 122 2c-4 10-4 20 2 30z" fill="#6676ab"/><path d="M108 78c-4 12-14 22-28 26 0-10 4-20 10-28z" fill="#6676ab"/><circle cx="152" cy="42" r="5" fill="#120a2a"/><path d="M144 34l14 4" stroke="#4b5a8f" stroke-width="4" stroke-linecap="round"/><path d="M134 74c18 0 36-6 50-16l-6 12-6-4-6 9-7-5-6 8-7-6-6 7z" fill="#fff"/></svg>`;
const HIDE = [
  // Höhle, Koralle, Kiste, Fass, Bullauge
  `<svg viewBox="0 0 100 90"><path d="M4 86C4 40 22 10 50 10s46 30 46 76z" fill="#5a6a9c"/><path d="M4 86C4 40 22 10 50 10c-20 10-32 40-32 76z" fill="#7485bd"/><path d="M28 86c0-28 10-42 24-42s22 14 22 42z" fill="#0a0f2b"/></svg>`,
  `<svg viewBox="0 0 100 90"><g fill="none" stroke="#ff5f9e" stroke-width="11" stroke-linecap="round"><path d="M50 86V40M50 62L28 40V22M50 54l24-16V18M50 40V12"/></g><g fill="none" stroke="#ff9dc6" stroke-width="4" stroke-linecap="round"><path d="M47 80V42M26 38V24M72 36V20"/></g><path d="M14 88h72" stroke="#c9a46a" stroke-width="8" stroke-linecap="round"/></svg>`,
  `<svg viewBox="0 0 100 90"><path d="M10 44C10 22 26 14 50 14s40 8 40 30z" fill="#a8652a"/><rect x="10" y="44" width="80" height="40" rx="5" fill="#7d4517"/><path d="M10 44h80M28 16v68M72 16v68" stroke="#ffd23f" stroke-width="6"/><rect x="42" y="38" width="16" height="20" rx="4" fill="#ffd23f"/><circle cx="50" cy="47" r="3" fill="#3a1a02"/></svg>`,
  `<svg viewBox="0 0 100 90"><path d="M24 12h52c10 22 10 50 0 74H24c-10-24-10-52 0-74z" fill="#a05a2c"/><path d="M36 12c-6 22-6 50 0 74M50 12v74M64 12c6 22 6 50 0 74" stroke="#6d3610" stroke-width="3" fill="none"/><path d="M19 28h62M17 68h66" stroke="#b9c2d8" stroke-width="7"/></svg>`,
  `<svg viewBox="0 0 100 90"><path d="M2 86l12-62 76-10 8 72z" fill="#6b4a35"/><path d="M6 62l90-8M10 40l82-10" stroke="#4d3222" stroke-width="4"/><circle cx="52" cy="50" r="23" fill="#0b1236" stroke="#d7a441" stroke-width="8"/><path d="M52 29v42M31 50h42" stroke="#d7a441" stroke-width="4"/></svg>`,
];

export function mount(root) {
  let game = null; // { map, depth, finds, bet, over, busy }
  const keep = keeper('diver');
  const ui = shell(root, {
    key: 'diver', title: 'Schatztaucher', sub: `${L.BOTTOM} Tiefen – aber irgendwo lauert der Hai`,
    rules: [
      `Such dir in jeder Tiefe ein Versteck aus. Hinter einem steckt der Hai, hinter allen anderen ein Fund, der deinen Gewinn mal klein, mal groß erhöht.`,
      'Tiefe 1–3: fünf Verstecke (Fund ×1,1 bis ×1,4). Tiefe 4–6: vier (×1,1 bis ×1,6). Tiefe 7–9: drei (×1,25 oder ×1,75). Tiefe 10: zwei – Hai oder Schatztruhe (×2).',
      'Alles ist verteilt, bevor du ins Wasser springst. Nach jeder Wahl siehst du, was in den anderen Verstecken war.',
      'Dein Faktor startet bei 0,96 und wird mit jedem Fund malgenommen (auf 2 Stellen abgerundet) → Auszahlungsquote rund 96 % bei jedem Ausstieg.',
      'Verlässt du das Spiel unterwegs, tauchst du automatisch auf und bekommst deinen Gewinn.',
    ],
  });
  const track = ladder('Tiefen');
  const diver = el('div.dv__man', { html: DIVER });
  const spots = el('div.dv__spots');
  const shark = el('div.dv__shark', { html: SHARK });
  const depth = el('div.dv__depth');
  const total = el('div.dv__total');
  const sea = el('div.dv', el('div.dv__rays'), el('div.dv__bubbles', Array.from({ length: 7 }, (_, i) => el('i', { style: { '--x': `${8 + i * 13}%`, '--t': `${5 + (i % 4)}s`, '--d': `${-i * 1.3}s` } }))), depth, total, diver, spots, shark);
  ui.stage.append(track.el, sea);

  const bet = betBox('diver', { onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => (game && !game.over ? cashOut() : start()) }, 'ABTAUCHEN');
  ui.bar.append(bet.el, el('div.gx__actions', goBtn));

  function build() {
    const d = game ? Math.min(game.depth, L.BOTTOM - 1) : 0;
    sea.style.setProperty('--deep', String(d / (L.BOTTOM - 1)));
    const n = L.DEPTHS[d].length;
    spots.style.setProperty('--n', n);
    spots.replaceChildren(...Array.from({ length: n }, (_, i) => el('button.dv__spot', { type: 'button', 'aria-label': `Versteck ${i + 1} von ${n}`, onclick: () => look(i) },
      el('span.dv__hide', { html: HIDE[(i * 2 + d) % HIDE.length] }), el('span.dv__find'))));
    depth.replaceChildren(el('b', `${L.METERS[d]} m`), el('small', `Tiefe ${d + 1} von ${L.BOTTOM}`));
    diver.classList.remove('is-to');
    diver.style.removeProperty('--to');
  }

  function paint() {
    const live = game && !game.over;
    const d = game ? game.depth : 0;
    track.set(L.METERS.map((m) => `${m} m`), d, live);
    const m = game ? L.multiplier(game.finds) : 1;
    total.replaceChildren(el('small', 'Dein Fund'), el('b', multText(m)));
    total.hidden = !game;
    [...spots.children].forEach((b) => { b.disabled = !live || game.busy; });
    sea.classList.toggle('is-live', !!live && !game.busy);
    goBtn.replaceChildren(live ? 'AUFTAUCHEN' : 'ABTAUCHEN', live && d ? el('small', `${fmt(pay(game.bet, m))} · ${multText(m)}`) : '');
    goBtn.classList.toggle('btn--green', !!live);
    goBtn.classList.toggle('btn--gold', !live);
    goBtn.disabled = !!live && (!d || game.busy);
    bet.lock(!!live);
    affordHint(ui.hint, bet.value);
  }

  const askText = () => `Wo suchst du? Es geht zu ${pctText(L.chance(game.depth), 0)} gut.`;

  function start() {
    const b = bet.value;
    if (!keep.begin(b, b)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return; }
    ui.offer.dismiss();
    game = { map: L.plan(), depth: 0, finds: [], bet: b, over: false, busy: false };
    sea.classList.remove('is-shark', 'is-up');
    build();
    sfx.splash();
    ui.say(askText());
    paint();
  }

  function reveal(chosen) {
    [...spots.children].forEach((b, i) => {
      const f = game.map[game.depth][i];
      b.classList.add(i === chosen ? 'is-chosen' : 'is-other');
      b.lastChild.replaceChildren(...(f ? [el('span', L.find(f).icon), el('b', multText(f))] : [el('span', '🦈')]));
    });
  }

  async function look(i) {
    if (!game || game.over || game.busy) return;
    const g = game;
    const f = g.map[g.depth][i];
    const finds = f ? [...g.finds, f] : g.finds;
    // Der Inhalt der Verstecke steht fest: Wer jetzt geht, bekommt genau dieses Ergebnis.
    keep.fallback(f ? pay(g.bet, L.multiplier(finds)) : 0);
    g.busy = true;
    paint();
    const n = spots.children.length;
    diver.style.setProperty('--to', `${((i + 0.5) / n) * 100}%`);
    diver.classList.add('is-to');
    sfx.bubble();
    await sleep(calm() ? 60 : 520);
    reveal(i);
    if (!f) {
      sea.classList.add('is-shark');
      shark.style.setProperty('--to', `${((i + 0.5) / n) * 100}%`);
      sfx.block();
      g.over = true;
      g.busy = false;
      keep.end(0, {});
      ui.say([el('b', 'Hai! '), 'Du bist entwischt, aber die Funde sind weg.'], 'lose');
      paint();
      return;
    }
    const what = L.find(f);
    g.finds = finds;
    sfx.coin();
    st.note('diver', 'find');
    ui.say([el('b', `${what.icon} ${what.name}! `), `${multText(f)} mehr – jetzt ${multText(L.multiplier(finds))}`], 'win');
    await sleep(calm() ? 80 : 900);
    g.depth++;
    if (g.depth >= L.BOTTOM) { g.busy = false; cashOut(); return; }
    sea.classList.add('is-sinking');
    await sleep(calm() ? 30 : 260);
    build();
    sea.classList.remove('is-sinking');
    g.busy = false;
    if (!g.over) ui.say(askText());
    paint();
  }

  async function cashOut() {
    if (!game || game.over || !game.depth || game.busy) return;
    const m = L.multiplier(game.finds);
    const payout = pay(game.bet, m);
    const all = game.depth >= L.BOTTOM;
    game.over = true;
    const r = keep.end(payout, { diverAll: all ? 1 : 0 });
    sea.classList.add('is-up');
    ui.say([el('b', all ? '🧰 Die Schatztruhe! ' : `${multText(m)}! `), `${fmt(payout)} Chips an Land gebracht.`], 'win');
    if (all) confetti(170);
    paint();
    await present(r, { offer: ui.offer, say: ui.say });
  }

  build();
  paint();
  ui.say('Einsatz wählen und abtauchen!');
  return () => {
    const r = keep.flush();
    if (r && r.payout) toast(`Schatztaucher: automatisch aufgetaucht – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
