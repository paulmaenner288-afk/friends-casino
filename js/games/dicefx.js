// Würfel als Element mit Augen (für Craps, Sic Bo, Chuck-a-Luck).

import { el } from '../util.js';
import { randInt } from '../rng.js';
import { sleep, calm } from '../util.js';

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export function dieEl(n = 1, cls = '') {
  const d = el(`div.die${cls ? '.' + cls : ''}`);
  setDie(d, n);
  return d;
}

export function setDie(d, n) {
  d.dataset.n = n;
  d.setAttribute('aria-label', `Würfel ${n}`);
  d.replaceChildren(...Array.from({ length: 9 }, (_, i) => el(`i${PIPS[n].includes(i + 1) ? '.on' : ''}`)));
}

/** Würfel rollen lassen und auf den Endwerten landen. */
export async function rollDice(dice, values, { ms = 900, onTick } = {}) {
  if (calm()) ms = 150;
  dice.forEach((d) => { d.classList.remove('is-landed'); d.classList.add('is-rolling'); });
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    dice.forEach((d) => setDie(d, randInt(6) + 1));
    if (onTick) onTick();
    await sleep(70);
  }
  dice.forEach((d, i) => { setDie(d, values[i]); d.classList.remove('is-rolling'); d.classList.add('is-landed'); });
}
