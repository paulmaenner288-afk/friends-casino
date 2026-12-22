// Drähte: Acht Drähte an einer Konfettibombe, 1, 2 oder 3 davon lösen sie aus. Welche, steht vor dem ersten Schnitt fest.
// Faktor nach k Schnitten = 0,96 ÷ Chance, k harmlose Drähte zu treffen → Quote 96 % bei jedem Ausstieg.

import { shuffle } from '../rng.js';
import { C, floor2 } from './odds.js';

export const RTP = 0.96;
export const WIRES = 8;
export const LEVELS = {
  easy: { name: '1 heißer Draht', live: 1 },
  medium: { name: '2 heiße', live: 2 },
  hard: { name: '3 heiße', live: 3 },
};
export const safeWires = (lv) => WIRES - LEVELS[lv].live;
/** Chance, k Drähte ohne Knall durchzuschneiden. */
export const survive = (lv, k) => C(safeWires(lv), k) / C(WIRES, k);
export const multiplier = (lv, k) => (k <= 0 ? 1 : floor2(RTP / survive(lv, k)));
/** Die heißen Drähte (Nummern 0–7). */
export const plan = (lv) => new Set(shuffle(Array.from({ length: WIRES }, (_, i) => i)).slice(0, LEVELS[lv].live));

export const COLORS = [
  { name: 'Rot', c: '#ff3b5c' }, { name: 'Orange', c: '#ff8a1f' }, { name: 'Gelb', c: '#ffd83d' }, { name: 'Grün', c: '#35d873' },
  { name: 'Türkis', c: '#2de2e6' }, { name: 'Blau', c: '#4a7dff' }, { name: 'Lila', c: '#a566ff' }, { name: 'Weiß', c: '#f1ecff' },
];
