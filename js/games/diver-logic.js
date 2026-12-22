// Schatztaucher: Zehn Tiefen, in jeder ein paar Verstecke. Hinter einem lauert der Hai, hinter den anderen
// liegen Funde, die den Faktor unterschiedlich stark erhöhen. Alles ist verteilt, bevor es ins Wasser geht.
// Die Faktoren je Tiefe ergeben zusammen genau die Zahl der Verstecke (Mittelwert 1), der Start liegt bei 0,96
// → Quote rund 96 % bei jedem Ausstieg (Faktoren werden auf 2 Stellen abgerundet).

import { shuffle } from '../rng.js';
import { floor2 } from './odds.js';

export const RTP = 0.96;
/** Je Tiefe die Inhalte der Verstecke: 0 = Hai, sonst Faktor. */
export const DEPTHS = [
  [0, 1.1, 1.2, 1.3, 1.4], [0, 1.1, 1.2, 1.3, 1.4], [0, 1.1, 1.2, 1.3, 1.4],
  [0, 1.1, 1.3, 1.6], [0, 1.1, 1.3, 1.6], [0, 1.1, 1.3, 1.6],
  [0, 1.25, 1.75], [0, 1.25, 1.75], [0, 1.25, 1.75],
  [0, 2],
];
export const BOTTOM = DEPTHS.length;
/** Tiefe in Metern (nur fürs Auge). */
export const METERS = [5, 10, 15, 25, 35, 45, 60, 80, 100, 150];

const FINDS = [
  { min: 1.7, icon: '👑', name: 'Eine Königskrone' },
  { min: 1.5, icon: '💎', name: 'Ein Edelstein' },
  { min: 1.35, icon: '🏺', name: 'Eine alte Amphore' },
  { min: 1.25, icon: '🪙', name: 'Goldmünzen' },
  { min: 1.15, icon: '🦪', name: 'Eine Perle' },
  { min: 0.5, icon: '🐚', name: 'Eine schöne Muschel' },
];
export const find = (f) => (f >= 2 ? { icon: '🧰', name: 'Die Schatztruhe' } : FINDS.find((x) => f >= x.min));

/** Verteilung für einen ganzen Tauchgang. */
export const plan = () => DEPTHS.map((d) => shuffle([...d]));
/** Faktor aus den Funden (gerundet wird erst am Ende). */
export const multiplier = (finds) => (finds.length ? floor2(finds.reduce((m, f) => m * f, RTP)) : 1);
export const chance = (d) => (DEPTHS[d].length - 1) / DEPTHS[d].length;

/** Exakte Quote, wenn man nach k Tiefen auszahlt (alle Kombinationen durchgerechnet). */
export function exactRtp(k) {
  let states = new Map([['', { p: 1, m: RTP }]]);
  for (let d = 0; d < k; d++) {
    const next = new Map();
    for (const { p, m } of states.values()) {
      for (const f of DEPTHS[d]) {
        if (!f) continue;
        const key = (m * f).toFixed(9);
        const o = next.get(key) || { p: 0, m: m * f };
        o.p += p / DEPTHS[d].length;
        next.set(key, o);
      }
    }
    states = next;
  }
  return [...states.values()].reduce((s, x) => s + x.p * floor2(x.m), 0);
}
