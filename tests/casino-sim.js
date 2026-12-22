// Simulation für „Mein Casino“: Wie lange brauchen verschiedene Spieler für Teil 1?
// Terminal: /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/casino-sim.js
// Rechnet mit dem echten Bauplan (js/casino/plan.js) und der echten Logik (js/casino/logic.js).

import * as L from '../js/casino/logic.js';

const H = 3600000;
const DAY = 24 * H;
const WHEEL = [500, 1000, 750, 1500, 500, 2500, 750, 1000, 5000, 500, 2000, 1000];

/**
 * Spielertypen. at: Uhrzeiten der Besuche, rounds: Runden je Besuch, off: Anteil Tage ohne Besuch,
 * tours: Casino-Touren je Tag (Schatzkiste 1.000–3.000), stake: Einsatz als Anteil des Guthabens.
 */
export const PLAYERS = {
  gelegentlich: { name: 'Gelegentlich (1 Besuch, 4–5 Tage je Woche)', at: [20], rounds: 40, off: 0.35, tours: 0.3, stake: 0.01 },
  regelmaessig: { name: 'Regelmäßig (2 Besuche, 6 Tage je Woche)', at: [13, 20.5], rounds: 45, off: 1 / 7, tours: 0.6, stake: 0.01 },
  mutig: { name: 'Regelmäßig, setzt hoch (3 % je Runde)', at: [13, 20.5], rounds: 45, off: 1 / 7, tours: 0.6, stake: 0.03 },
  viel: { name: 'Viel (4 Besuche, jeden Tag)', at: [8, 13, 18, 22], rounds: 60, off: 0, tours: 2, stake: 0.01 },
};

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Ein Spieler von der Gründung bis zum fertigen Teil 1. → { days, opened: [Tag je Abschnitt], idle, firstDay, dayRate } */
export function play(p, start, seed, maxDays = 200) {
  const r = rng(seed);
  let chips = start;
  let c = null;
  const opened = [0];
  let firstDay = 0;
  let idle = 0; // Spieltage ohne einen einzigen Ausbau
  let played = 0;
  let longest = 0;
  let gap = 0;
  for (let day = 0; day < maxDays; day++) {
    if (day > 0 && r() < p.off) continue;
    played++;
    let steps = 0;
    const key = `d${day}`;
    chips += WHEEL[Math.floor(r() * WHEEL.length)];
    if (r() < p.tours % 1) chips += 1000 + Math.floor(r() * 21) * 100;
    for (let k = 1; k <= p.tours; k++) chips += 1000 + Math.floor(r() * 21) * 100;
    for (const at of p.at) {
      const now = day * DAY + (at + r() * 1.5 - 0.75) * H;
      if (!c) c = L.newCasino('Test', now);
      const shop = () => {
        chips += L.collect(c, now);
        for (;;) {
          // Etwas Spielgeld bleibt immer übrig.
          const keep = Math.max(1000, chips * 0.1);
          const b = L.nextBuild(c);
          const s = L.nextSection(c);
          const door = s >= 0 ? L.SECTIONS[s].price : Infinity;
          if (b && b.cost <= door) {
            if (chips - b.cost < Math.min(keep, 1000)) break;
            L.build(c, b.id, {}, now); chips -= b.cost;
          } else if (s >= 0) {
            if (chips - door < 1000) break;
            L.openNext(c, now); chips -= door; opened.push(day + at / 24);
          } else break;
          steps++;
        }
      };
      shop();
      for (let k = 0; k < p.rounds; k++) {
        // Einfache Chance mit 96,5 % Quote; der Einsatz richtet sich nach dem Guthaben.
        const bet = Math.min(1000000, Math.max(10, Math.floor(chips * p.stake)));
        if (chips < bet) { if (chips < 100) chips += 5000; continue; }
        chips += r() < 0.4825 ? bet : -bet;
        L.addRound(c, key);
      }
      shop();
      if (L.partDone(c)) return { days: day + at / 24, opened, firstDay: day === 0 ? steps : firstDay, idle, played, longest, rate: L.hourRate(c), chips };
    }
    if (day === 0) firstDay = steps;
    if (!steps) { idle++; gap++; longest = Math.max(longest, gap); } else gap = 0;
  }
  return { days: Infinity, opened, firstDay, idle, played, longest, rate: L.hourRate(c), chips };
}

const median = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)];
const f1 = (x) => x.toFixed(1).replace('.', ',');

/** Viele Durchläufe zusammenfassen. */
export function study(key, start, n = 60) {
  const runs = Array.from({ length: n }, (_, k) => play(PLAYERS[key], start, 1000 * start + k * 7919 + 13));
  const days = runs.map((x) => x.days);
  return {
    days: median(days), min: Math.min(...days), max: Math.max(...days),
    opened: L.SECTIONS.map((_, s) => median(runs.map((x) => (x.opened[s] == null ? Infinity : x.opened[s])))),
    firstDay: median(runs.map((x) => x.firstDay)), idle: median(runs.map((x) => x.idle)), longest: Math.max(...runs.map((x) => x.longest)), played: median(runs.map((x) => x.played)),
    rate: runs[0].rate,
  };
}

if (typeof print === 'function' && typeof document === 'undefined' && !globalThis.__simQuiet) {
  print(`Teil 1: ${L.value({ ...L.newCasino('x'), o: 5, i: Object.fromEntries(L.THINGS.map((t) => [t.id, [t.cost.length, 0, 0]])) })} Chips`);
  L.SECTIONS.forEach((s, k) => print(`  ${s.name}: ${L.sectionCost(k)} (Eröffnung ${s.price}), ${L.sectionSteps(k)} Schritte, bringt fertig ${L.thingsOf(k).reduce((t, x) => t + x.hour[x.hour.length - 1], 0)} pro Stunde`));
  for (const [key, p] of Object.entries(PLAYERS)) {
    print(`\n${p.name}`);
    for (const start of [10000, 25000, 50000]) {
      const r = study(key, start);
      print(`  Start ${start}: fertig nach ${f1(r.days)} Tagen (${f1(r.min)}–${f1(r.max)}) · Abschnitte ab Tag ${r.opened.map(f1).join(' / ')} · Tag 1: ${r.firstDay} Ausbauten · Spieltage ohne Ausbau ${r.idle} von ${r.played}, höchstens ${r.longest} am Stück · am Ende ${r.rate} pro Stunde`);
    }
  }
}
