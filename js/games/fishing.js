// Angeln: auswerfen, warten, rausziehen. Jeder Fang kommt ins Fangbuch.

import { el, fmt, sleep, calm } from '../util.js';
import * as st from '../state.js';
import * as L from './fishing-logic.js';
import { pay, multText, pctText } from './odds.js';
import { shell, betBox, keeper, present, affordHint, choice, autoButton, autoLoop, historyStrip, sfx, toast } from './kit.js';
import { modal } from '../ui.js';
import { HEN } from './mini-kit.js';
import { confetti } from '../fx.js';

const PREF = 'friendsCasino.fishSpot';
const hen = HEN.replace(/^<svg[^>]*>|<\/svg>$/g, '');
const BACK = {
  shore: '<path d="M0 178c60-22 120-8 180-18s110-26 180-14 150-6 240 16v20H0z" fill="#123d3a"/><g fill="#1c5b4b"><path d="M70 170l16-46 16 46zM98 172l20-58 20 58zM470 168l18-50 18 50zM502 170l14-40 14 40z"/></g><g stroke="#2f8f63" stroke-width="5" stroke-linecap="round"><path d="M508 214v-34M520 214v-44M532 214v-30"/></g><g fill="#7a4a1f"><rect x="504" y="172" width="9" height="16" rx="4"/><rect x="516" y="162" width="9" height="16" rx="4"/></g>',
  lake: '<path d="M0 182L90 96l66 62 74-86 92 98 84-70 90 76 104-54v60z" fill="#251a5e"/><path d="M214 92l16-20 20 22-14 6-10-6z" fill="#dfe4ff"/><path d="M78 108l12-12 14 14-12 5z" fill="#dfe4ff"/><g><rect x="452" y="146" width="44" height="28" fill="#6b3a1d"/><path d="M444 148l30-26 30 26z" fill="#ff7a18"/><rect x="466" y="156" width="14" height="18" fill="#ffd23f"/></g>',
  sea: '<path d="M452 176l10-66h22l10 66z" fill="#f1ecff"/><path d="M455 156h36l-3-18h-30zM459 128h28l-2-14h-24z" fill="#ff3864"/><rect x="460" y="94" width="26" height="16" rx="3" fill="#ffd23f"/><path class="fs__beam" d="M462 100L300 66v66z" fill="#ffd23f" opacity=".28"/><path d="M440 180c12-10 54-10 66 0z" fill="#3a4a7a"/><g fill="none" stroke="#dfe4ff" stroke-width="3" stroke-linecap="round"><path d="M96 96c6-8 12-8 16 0 4-8 10-8 16 0M150 74c5-7 10-7 13 0 3-7 8-7 13 0"/></g>',
};
const COLOR = { shore: ['#12326e', '#1fb6a8', '#0a5a78'], lake: ['#1d1052', '#3566e0', '#152a8c'], sea: ['#0b0a30', '#1a55a8', '#08184f'] };

const scene = (spot) => {
  const [s, w1, w2] = COLOR[spot];
  return `<svg class="fs" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><linearGradient id="fs-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s}"/><stop offset="1" stop-color="#ff5fa8" stop-opacity=".55"/></linearGradient><linearGradient id="fs-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient></defs>
<rect width="600" height="200" fill="${s}"/><rect width="600" height="200" fill="url(#fs-s)" opacity=".7"/>
<circle cx="390" cy="56" r="26" fill="#fff6c2"/><circle cx="380" cy="50" r="5" fill="#f0dc92"/><circle cx="398" cy="64" r="7" fill="#f0dc92"/><g fill="#fff">${Array.from({ length: 22 }, (_, i) => `<circle class="fs__star" style="--d:${-(i % 7) * 0.5}s" cx="${(i * 137) % 600}" cy="${(i * 53) % 130}" r="${1 + (i % 3) * 0.6}"/>`).join('')}</g>
${BACK[spot]}
<rect y="184" width="600" height="156" fill="url(#fs-w)"/><path d="M372 188h36l-6 6h-22zM366 202h50l-8 6h-34z" fill="#fff6c2" opacity=".5"/>
<g class="fs__waves" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"><path d="M40 222c12-8 24-8 36 0s24 8 36 0M250 244c12-8 24-8 36 0s24 8 36 0M470 226c12-8 24-8 36 0s24 8 36 0M120 286c12-8 24-8 36 0s24 8 36 0M430 292c12-8 24-8 36 0s24 8 36 0"/></g>
<g class="fs__shadow" fill="#04123a" opacity=".45"><path d="M330 292c16-14 48-14 62 0-14 14-46 14-62 0zM330 292l-18-11v22z"/></g>
<g class="fs__boat"><path d="M112 206h158c-6 26-20 38-38 38h-78c-20 0-34-12-42-38z" fill="#a4521f"/><path d="M112 206h158l-3 10H115z" fill="#d97a35"/><path d="M122 226h138" stroke="#7a3510" stroke-width="4"/>
<g transform="translate(138 116)"><g>${hen}</g><path d="M50 12c8-14 40-16 54-3 6 6-3 8-14 7-14-2-26-1-40-4z" fill="#ffd23f"/><path d="M60 4c4-12 24-14 30-2z" fill="#f0a800"/></g>
<g class="fs__rod"><path d="M206 184L300 104" stroke="#ffd23f" stroke-width="6" stroke-linecap="round"/><path d="M200 190l18-16" stroke="#7a3510" stroke-width="10" stroke-linecap="round"/><circle cx="220" cy="180" r="8" fill="#cfd6f7" stroke="#5b6684" stroke-width="3"/></g></g>
<path class="fs__line" d="M300 104C340 118 372 150 384 204" fill="none" stroke="#fff" stroke-width="2"/>
<g class="fs__float"><ellipse class="fs__ring" cx="384" cy="212" rx="22" ry="6" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M376 206a8 8 0 0 1 16 0z" fill="#ff3864"/><path d="M376 206h16a8 8 0 0 1-16 0z" fill="#fff"/><path d="M384 198v-9" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></svg>`;
};

export function mount(root) {
  let spot = localStorage.getItem(PREF) || 'shore';
  if (!L.SPOTS[spot]) spot = 'shore';
  let busy = false;
  let alive = true;
  const keep = keeper('fishing');
  const ui = shell(root, {
    key: 'fishing', title: 'Angeln', sub: 'Auswerfen, warten, rausziehen',
    rules: [
      'Ein Wurf, ein Fang. Was anbeißt, wird vor dem Auswerfen ausgelost; der Einsatz wird mit dem Faktor des Fangs malgenommen.',
      ...Object.values(L.SPOTS).map((s) => `${s.name} (${s.risk}): ${s.fish.filter((f) => !f.junk).map((f) => `${f.name} ${multText(f.x)} (${pctText(f.w / 10000, f.w < 100 ? 2 : 1)})`).join(', ')}.`),
      'Alle drei Angelstellen zahlen 96 % aus, sie sind nur verschieden wild. Stiefel, Socken und Co. bringen nichts.',
      'Jeder Fang kommt in dein Fangbuch. Das ist zum Sammeln da und bringt keine Chips.',
    ],
  });
  const view = el('div.fs-view');
  const card = el('div.fs-card', { 'aria-hidden': 'true' });
  const book = el('button.btn.btn--ghost.btn--sm.fs-book', { type: 'button', onclick: openBook });
  const hist = historyStrip('Zuletzt', 10);
  const pool = el('div.fs-pool', view, card, book);
  ui.stage.append(pool, hist.el);

  const bet = betBox('fishing', { onChange: () => paint() });
  const spotSel = choice(Object.fromEntries(Object.entries(L.SPOTS).map(([k, v]) => [k, v.name])), spot, (v) => { spot = v; localStorage.setItem(PREF, v); draw(); say(); }, 'Angelstelle');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => cast() }, 'AUSWERFEN');
  const auto = autoButton({ onStart: () => autoLoop(auto, cast, { alive: () => alive, pause: 350 }), onStop: () => paint() });
  ui.bar.append(bet.el, spotSel, el('div.gx__actions', goBtn, auto.el));

  const say = () => ui.say(`${L.SPOTS[spot].name}: ${L.SPOTS[spot].risk} – der dickste Fang bringt ${multText(Math.max(...L.SPOTS[spot].fish.map((f) => f.x)), 0)}.`);
  function draw() {
    view.innerHTML = scene(spot);
    card.className = 'fs-card';
    pool.className = 'fs-pool';
  }
  function paint() {
    const running = busy || auto.running;
    goBtn.disabled = running;
    auto.disable(busy);
    bet.lock(running);
    spotSel.lock(running);
    book.replaceChildren(`📖 Fangbuch ${L.caught(st.player().catch)}/${L.ALL.length}`);
    affordHint(ui.hint, bet.value);
  }

  async function cast() {
    if (busy || !alive) return null;
    const isAuto = auto.running;
    const b = bet.value;
    const f = L.cast(spot);
    const payout = pay(b, f.x);
    // Der Fang steht fest, bevor der Köder das Wasser berührt.
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    card.className = 'fs-card';
    pool.className = 'fs-pool is-cast';
    paint();
    sfx.reel();
    const fast = calm() ? 0.15 : isAuto ? 0.62 : 1;
    await sleep(620 * fast);
    pool.classList.add('is-out');
    sfx.splash();
    ui.say('Der Schwimmer wackelt …');
    await sleep((700 + ((f.w * 7) % 5) * 90) * fast);
    pool.classList.add('is-bite');
    sfx.bubble();
    await sleep(420 * fast);
    pool.className = 'fs-pool is-pull';
    sfx.splash();
    const fresh = st.noteCatch(f.id);
    const r = keep.end(payout, { fishTop: f.x >= 10 ? 1 : 0 });
    if (!f.junk) st.note('fishing', 'fish');
    card.replaceChildren(el('span.fs-card__icon', f.icon), el('b', f.name), el('small', f.say), el(`span.fs-card__x${f.x > 1 ? '.is-win' : f.x ? '' : '.is-none'}`, f.x ? `${multText(f.x)} = ${fmt(payout)}` : 'kein Gewinn'), fresh ? el('i.fs-card__new', 'NEU im Fangbuch') : '');
    card.className = `fs-card is-on${f.x >= 10 ? ' is-rare' : ''}`;
    hist.add(`${f.icon} ${f.x ? multText(f.x) : '–'}`, f.x > 1 ? 'is-win' : f.x ? '' : 'is-lose');
    ui.say(f.x ? [el('b', `${f.name}! `), f.x > 1 ? `${fmt(payout)} Chips` : f.x === 1 ? 'Einsatz zurück' : `${fmt(payout)} Chips zurück`] : [`${f.name}. `, 'Nächstes Mal!'], f.x > 1 ? 'win' : f.x ? '' : 'lose');
    if (f.x >= 10) confetti(160);
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: isAuto && f.x < 10 });
    busy = false;
    if (alive) paint();
    return f.x;
  }

  function openBook() {
    sfx.click();
    const mine = st.player().catch;
    modal({
      title: '📖 Fangbuch',
      cls: 'modal--std.modal--wide',
      body: el('div.fbook', el('p.muted', `${L.caught(mine)} von ${L.ALL.length} entdeckt. Nur zum Sammeln und Angeben.`),
        Object.entries(L.SPOTS).map(([k, s]) => el('section', el('h3', s.name), el('div.fbook__grid', L.ALL.filter((f) => f.spot === k).map((f) => {
          const n = mine[f.id] || 0;
          return el(`div.fbook__i${n ? '' : '.is-off'}`, { title: n ? f.say : 'Noch nicht gefangen' }, el('span', f.icon), el('b', n ? f.name : '???'), el('small', n ? `${fmt(n)}× · ${multText(f.x)}` : multText(f.x)));
        }))))),
      actions: [{ label: 'Weiterangeln', cls: 'btn--gold' }],
    });
  }

  draw();
  paint();
  say();
  return () => {
    alive = false;
    auto.stop();
    auto.close();
    const r = keep.flush();
    if (r && r.payout) toast(`Angeln: noch schnell eingeholt – ${fmt(r.payout)} Chips.`, 'info');
    ui.offer.dismiss();
  };
}
