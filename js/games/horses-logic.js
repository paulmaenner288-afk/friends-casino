// Pferderennen: 7 Pferde mit festen Quoten. Jedes Pferd gewinnt mit seiner Chance – Quote 96 % für jedes Pferd.

import { pickWeighted, shuffle } from '../rng.js';

export const HORSES = [
  { id: 0, name: 'Blitz', color: '#ffd23f', w: 32, mult: 3 },
  { id: 1, name: 'Donnerhuf', color: '#2de2e6', w: 24, mult: 4 },
  { id: 2, name: 'Goldmähne', color: '#ff7a18', w: 16, mult: 6 },
  { id: 3, name: 'Sternschnuppe', color: '#ff2bd6', w: 12, mult: 8 },
  { id: 4, name: 'Lucky Lou', color: '#39ff88', w: 8, mult: 12 },
  { id: 5, name: 'Schneckerl', color: '#b46bff', w: 6, mult: 16 },
  { id: 6, name: 'Pechvogel', color: '#ff3864', w: 2, mult: 48 },
];

/** Sieger nach Gewicht, Rest der Reihenfolge zufällig. → [Ids in Zielreihenfolge] */
export function race() {
  const winner = pickWeighted(HORSES);
  const rest = shuffle(HORSES.filter((h) => h !== winner).map((h) => h.id));
  return [winner.id, ...rest];
}

export const rtp = (h) => (h.w / 100) * h.mult;
