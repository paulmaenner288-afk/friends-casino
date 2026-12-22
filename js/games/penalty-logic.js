// Elfmeter: Wähl eine von sechs Ecken. Wohin der Torwart hechtet, steht für alle Schüsse vor dem ersten fest
// und hängt nicht von deiner Wahl ab. Faktor nach k Toren = 0,96 ÷ P(k Tore) → Quote 96 % bei jedem Ausstieg.

import { randInt, shuffle } from '../rng.js';
import { floor2 } from './odds.js';

export const RTP = 0.96;
export const GOALS = 8;
/** Zonen: 0–2 oben (links, Mitte, rechts), 3–5 unten. */
export const ZONES = 6;
export const ZONE_NAMES = ['oben links', 'oben Mitte', 'oben rechts', 'unten links', 'unten Mitte', 'unten rechts'];
/** covers: So viele der sechs Zonen hält der Torwart. */
export const LEVELS = {
  easy: { name: 'Kreisliga', covers: 1, keeper: 'Manni', text: 'deckt eine Ecke' },
  medium: { name: 'Profi', covers: 2, keeper: 'Titania', text: 'deckt eine ganze Seite, oben und unten' },
  hard: { name: 'Krake', covers: 3, keeper: 'Oktavia', text: 'deckt drei beliebige Ecken' },
};

/** Trefferchance je Schuss. */
export const chance = (lv) => (ZONES - LEVELS[lv].covers) / ZONES;
export const multiplier = (lv, k) => (k <= 0 ? 1 : floor2(RTP / Math.pow(chance(lv), k)));

/** Ein Hechtsprung → sortierte Liste der gehaltenen Zonen. */
export function dive(lv, rand = randInt) {
  if (lv === 'easy') return [rand(ZONES)];
  if (lv === 'medium') { const c = rand(3); return [c, c + 3]; }
  return shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3).sort((a, b) => a - b);
}
/** Alle Hechtsprünge einer Runde (vor dem ersten Schuss ausgelost). */
export const plan = (lv) => Array.from({ length: GOALS }, () => dive(lv));
