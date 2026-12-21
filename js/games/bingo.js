// Bingo: 1 bis 4 Karten, 35 Kugeln – volle Reihen gewinnen.

import { el, fmt, sleep, calm } from '../util.js';
import * as L from './bingo-logic.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, choice, sfx, toast } from './kit.js';

export function mount(root) {
  let count = Number(localStorage.getItem('friendsCasino.bingoCards')) || 1;
  if (count < 1 || count > 4) count = 1;
  let cards = Array.from({ length: count }, () => L.card());
  let alive = true;
  let busy = false;
  const keep = keeper('bingo');
  const ui = shell(root, {
    key: 'bingo', title: 'Bingo', sub: `75 Kugeln, ${L.DRAWN} werden gezogen – volle Reihen gewinnen`,
    rules: [
      'Jede Karte hat 5×5 Felder mit freiem Mittelfeld: Spalte B 1–15, I 16–30, N 31–45, G 46–60, O 61–75.',
      `Gezogen werden ${L.DRAWN} von 75 Kugeln. Gewertet werden volle Reihen: waagrecht, senkrecht und diagonal (12 mögliche).`,
      ...Object.entries(L.PAYS).map(([k, m]) => `${k}${k === '5' ? ' oder mehr' : ''} ${k === '1' ? 'Reihe' : 'Reihen'}: ×${m}`),
      `Jede Karte kostet den Einsatz einmal und wird einzeln gewertet. Quote: ${String((L.rtp() * 100).toFixed(2)).replace('.', ',')} % (exakt über alle Markierungsmuster berechnet).`,
    ],
  });
  const cardsBox = el('div.bingo-cards');
  const ballBig = el('div.bingo-ball', '–');
  const ballCount = el('small', `0 / ${L.DRAWN}`);
  const recent = el('div.bingo-recent');
  ui.stage.append(el('div.bingo-wrap', el('div.bingo-caller', ballBig, ballCount, recent), cardsBox));

  const bet = betBox('bingo', { label: 'Einsatz pro Karte', onChange: () => paint() });
  const cardSel = choice({ 1: '1', 2: '2', 3: '3', 4: '4' }, count, (v) => { count = Number(v); localStorage.setItem('friendsCasino.bingoCards', v); cards = Array.from({ length: count }, () => L.card()); build(); paint(); }, 'Karten');
  const newBtn = el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => { if (busy) return; cards = cards.map(() => L.card()); build(); paint(); sfx.card(); } }, '🔄 Neue Karten');
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'SPIELEN');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 900 }), onStop: () => paint() });
  ui.bar.append(bet.el, cardSel, el('div.gx__tools', newBtn), el('div.gx__actions', goBtn, auto.el));

  function build() {
    cardsBox.style.setProperty('--cards', cards.length);
    cardsBox.classList.toggle('is-many', cards.length > 2);
    cardsBox.replaceChildren(...cards.map((c, ci) => el('div.bcard', { 'data-c': ci },
      el('div.bcard__head', L.LETTERS.map((l) => el('b', l))),
      el('div.bcard__grid', c.map((n, i) => el(`span.bcell${n === 0 ? '.is-free.is-mark' : ''}`, { 'data-i': i }, n === 0 ? '★' : String(n)))),
      el('div.bcard__res'))));
  }

  function paint() {
    goBtn.disabled = busy || auto.running;
    goBtn.replaceChildren('SPIELEN', el('small', `${fmt(bet.value * cards.length)} Chips`));
    newBtn.disabled = busy || auto.running;
    cardSel.lock(busy || auto.running);
    auto.disable(busy);
    bet.lock(busy || auto.running);
    affordHint(ui.hint, bet.value * cards.length);
  }

  async function play() {
    if (busy || !alive) return null;
    const b = bet.value;
    const stake = b * cards.length;
    const drawn = L.draw();
    const scores = cards.map((c) => L.score(c, drawn));
    const payout = scores.reduce((s, x) => s + b * L.multFor(x.count), 0);
    if (!keep.begin(stake, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    build();
    paint();
    const fast = auto.running || calm();
    const seen = [];
    for (let k = 0; k < drawn.length; k++) {
      const n = drawn[k];
      seen.push(n);
      ballBig.textContent = `${L.LETTERS[Math.floor((n - 1) / 15)]}-${n}`;
      ballCount.textContent = `${k + 1} / ${L.DRAWN}`;
      recent.replaceChildren(...seen.slice(-8).reverse().map((x) => el('span', String(x))));
      cards.forEach((c, ci) => {
        const i = c.indexOf(n);
        if (i >= 0) { cardsBox.children[ci].querySelector(`.bcell[data-i="${i}"]`).classList.add('is-mark'); }
      });
      if (!fast) sfx.tick();
      await sleep(fast ? 25 : 110);
    }
    let best = 0;
    scores.forEach((s, ci) => {
      const node = cardsBox.children[ci];
      s.lines.forEach((line) => line.forEach((i) => node.querySelector(`.bcell[data-i="${i}"]`).classList.add('is-line')));
      const m = L.multFor(s.count);
      best = Math.max(best, s.count);
      node.querySelector('.bcard__res').textContent = s.count ? `${s.count} ${s.count === 1 ? 'Reihe' : 'Reihen'} · ×${m}` : 'keine Reihe';
      node.classList.toggle('is-win', s.count > 0);
    });
    if (best) sfx.win();
    const r = keep.end(payout, { bingoTriple: best >= 3 ? 1 : 0 });
    ui.say(payout ? [el('b', 'BINGO! '), `${fmt(payout)} Chips`] : 'Keine volle Reihe – nächste Runde!', payout > stake ? 'win' : payout ? '' : 'lose');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: fast && payout < stake * 10 });
    busy = false;
    if (alive) paint();
    return payout / stake;
  }

  build();
  paint();
  ui.say('Wähle deine Karten und spiel los!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
