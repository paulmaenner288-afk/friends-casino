// Münzschieber: Münze einwerfen – der Schieber drückt Münzen über die Kante.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt } from '../rng.js';
import * as L from './pusher-logic.js';
import { pay } from './odds.js';
import { shell, betBox, keeper, present, autoButton, autoLoop, affordHint, historyStrip, sfx, toast } from './kit.js';
import { coinRain } from '../fx.js';

export function mount(root) {
  let alive = true;
  let busy = false;
  const keep = keeper('pusher');
  const ui = shell(root, {
    key: 'pusher', title: 'Münzschieber', sub: 'Münze rein – wie viele fallen über die Kante?',
    rules: [
      'Jeder Einwurf hat feste Chancen (von 100 Einwürfen im Schnitt):',
      ...L.OUTCOMES.map((o) => `${o.label}: ×${o.mult} – ${o.w} von 100`),
      `Auszahlungsquote: ${String((L.rtp() * 100).toFixed(0))} %. Die Münzen auf dem Spielfeld sind nur Dekoration.`,
    ],
  });
  const field = el('div.pusher-field');
  for (let i = 0; i < 28; i++) {
    field.append(el('i.pcoin', { style: { left: `${4 + randInt(88)}%`, top: `${18 + randInt(70)}%`, '--r': `${randInt(360)}deg` } }));
  }
  const shelf = el('div.pusher-shelf');
  const tray = el('div.pusher-tray', el('span', 'AUSGABE'));
  const drop = el('div.pusher-drop');
  const banner = el('div.pusher-banner');
  const hist = historyStrip('Letzte Einwürfe');
  ui.stage.append(el('div.pusher-machine', el('div.pusher-top', el('span', '★ MÜNZSCHIEBER ★')), el('div.pusher-glass', shelf, field, drop, banner), tray), hist.el);

  const bet = betBox('pusher', { label: 'Münzwert', onChange: () => paint() });
  const goBtn = el('button.btn.btn--gold.btn--xl.gx__go', { type: 'button', onclick: () => play() }, 'EINWERFEN');
  const auto = autoButton({ onStart: () => autoLoop(auto, play, { alive: () => alive, pause: 200 }), onStop: () => paint() });
  ui.bar.append(bet.el, el('div.gx__actions', goBtn, auto.el));

  function paint() {
    goBtn.disabled = busy || auto.running;
    auto.disable(busy);
    bet.lock(busy || auto.running);
    affordHint(ui.hint, bet.value);
  }

  async function play() {
    if (busy || !alive) return null;
    const b = bet.value;
    const o = L.drop();
    const payout = pay(b, o.mult);
    if (!keep.begin(b, payout)) { sfx.error(); toast('Nicht genug Chips.', 'warn'); return null; }
    busy = true;
    ui.offer.dismiss();
    paint();
    const fast = auto.running || calm();
    const coin = el('i.pcoin.pcoin--drop', { style: { left: `${30 + randInt(40)}%` } });
    drop.append(coin);
    sfx.coin();
    await sleep(fast ? 250 : 650);
    coin.remove();
    field.classList.remove('is-push');
    void field.offsetWidth;
    field.classList.add('is-push');
    await sleep(fast ? 200 : 500);
    const falling = Math.min(18, o.mult === 0 ? 0 : o.mult * 3);
    for (let i = 0; i < falling; i++) {
      tray.append(el('i.pcoin.pcoin--fall', { style: { left: `${8 + randInt(84)}%`, animationDelay: `${i * 50}ms` } }));
    }
    setTimeout(() => tray.querySelectorAll('.pcoin--fall').forEach((c) => c.remove()), 1800);
    banner.textContent = o.mult ? `${o.label}! ×${o.mult}` : o.label;
    banner.className = `pusher-banner is-on ${o.mult >= 2 ? 'is-win' : o.mult === 1 ? '' : 'is-lose'}`;
    if (o.mult >= 20) coinRain(70, 1600);
    hist.add(`×${o.mult}`, o.mult >= 2 ? 'is-win' : o.mult === 1 ? '' : 'is-lose');
    const r = keep.end(payout, { pushGold: o.mult >= 20 ? 1 : 0 });
    ui.say(o.mult ? [el('b', `×${o.mult} `), `· ${fmt(payout)} Chips`] : 'Nichts gefallen – nächste Münze!', o.mult >= 2 ? 'win' : o.mult === 1 ? '' : 'lose');
    await present(r, { offer: ui.offer, auto, say: ui.say, quiet: fast && o.mult < 10 });
    setTimeout(() => banner.classList.remove('is-on'), 1200);
    busy = false;
    if (alive) paint();
    return o.mult;
  }

  paint();
  ui.say('Wirf eine Münze ein!');
  return () => { alive = false; auto.stop(); keep.flush(); ui.offer.dismiss(); };
}
