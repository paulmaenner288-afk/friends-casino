// Tresorknacker: Hinter jeder Tür öffnet genau ein Rad das Schloss. Jeder Fehlgriff lässt eine Alarmlampe
// angehen – leuchten alle, ist Schluss. Welches Rad passt, steht für alle Türen vor dem Start fest.
// Chance je Tür = Versuche ÷ Räder, Faktor nach k Türen = 0,96 ÷ Chance^k → Quote 96 % bei jedem Ausstieg.

import { randInt, shuffle } from '../rng.js';
import { floor2, pay } from './odds.js';

export const RTP = 0.96;
export const DOORS = 5;
export const LEVELS = {
  easy: { name: 'Sparschwein', wheels: 4, tries: 3 },
  medium: { name: 'Bankfach', wheels: 4, tries: 2 },
  hard: { name: 'Goldkammer', wheels: 6, tries: 2 },
};

export const chance = (lv) => LEVELS[lv].tries / LEVELS[lv].wheels;
export const multiplier = (lv, k) => (k <= 0 ? 1 : floor2(RTP / Math.pow(chance(lv), k)));

/** Das richtige Rad für jede Tür. */
export const plan = (lv) => Array.from({ length: DOORS }, () => randInt(LEVELS[lv].wheels));

/**
 * Ein Fehlgriff ist gemacht, aber es sind noch Versuche übrig: Was passiert, wenn man jetzt geht?
 * Die restlichen Versuche werden zufällig zu Ende gespielt – genauso gut oder schlecht wie selbst weitermachen.
 */
export function autoFinish(lv, right, tried, bet, door) {
  const left = LEVELS[lv].tries - tried.length;
  const rest = shuffle(Array.from({ length: LEVELS[lv].wheels }, (_, i) => i).filter((i) => !tried.includes(i)));
  return rest.slice(0, left).includes(right) ? pay(bet, multiplier(lv, door + 1)) : 0;
}
