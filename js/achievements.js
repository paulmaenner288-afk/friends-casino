// Abzeichen: werden nach jeder Runde geprüft.

import * as st from './state.js';

export const ACHIEVEMENTS = [
  { id: 'first', icon: '🎉', name: 'Willkommen!', desc: 'Spiele deine erste Runde.', test: (s) => st.totalRounds(s) >= 1 },
  { id: 'jackpot', icon: '💰', name: 'Erster Jackpot', desc: 'Knacke den Jackpot am Spielautomaten.', test: (s) => s.stats.c.jackpots >= 1 },
  { id: 'bjpro', icon: '🃏', name: 'Blackjack-Profi', desc: 'Bekomme 10 Blackjacks.', test: (s) => s.stats.c.blackjacks >= 10, progress: (s) => [s.stats.c.blackjacks, 10] },
  { id: 'allin', icon: '🔥', name: 'All-in-Held', desc: 'Gewinne beim Poker einen Showdown, nachdem du All-in warst.', test: (s) => s.stats.c.allinWins >= 1 },
  { id: 'big', icon: '✨', name: 'Big Winner', desc: 'Lande einen BIG WIN (10-facher Einsatz).', test: (s) => s.stats.c.bigWins >= 1 },
  { id: 'mega', icon: '💥', name: 'Mega Winner', desc: 'Lande einen MEGA WIN (30-facher Einsatz).', test: (s) => s.stats.c.megaWins >= 1 },
  { id: 'bullseye', icon: '🎯', name: 'Volltreffer', desc: 'Triff beim Roulette eine einzelne Zahl.', test: (s) => s.stats.c.straightUp >= 1 },
  { id: 'highroller', icon: '💎', name: 'Highroller', desc: 'Setze in einer Runde 1.000 Chips oder mehr.', test: (s) => s.stats.c.highBets >= 1 },
  { id: 'rich', icon: '🏦', name: 'Sechsstellig', desc: 'Erreiche 100.000 Chips.', test: (s) => s.stats.peak >= 100000, progress: (s) => [s.stats.peak, 100000] },
  { id: 'million', icon: '👑', name: 'Chip-Millionär', desc: 'Erreiche 1.000.000 Chips.', test: (s) => s.stats.peak >= 1000000, progress: (s) => [s.stats.peak, 1000000] },
  { id: 'comeback', icon: '🛟', name: 'Stehaufmännchen', desc: 'Hol dir Rettungs-Chips.', test: (s) => s.stats.c.rescues >= 1 },
  { id: 'loyal', icon: '📅', name: 'Stammgast', desc: 'Dreh das Glücksrad an 7 Tagen.', test: (s) => s.dailyCount >= 7, progress: (s) => [s.dailyCount, 7] },
  { id: 'scratch', icon: '🎟️', name: 'Rubbel-König', desc: 'Rubbel den Hauptgewinn (100-fach) frei.', test: (s) => s.stats.c.scratchTop >= 1 },
  { id: 'streak', icon: '🪙', name: 'Glückssträhne', desc: 'Gewinne 5 Münzwürfe in Folge.', test: (s) => s.stats.c.flipBest >= 5, progress: (s) => [s.stats.c.flipBest, 5] },
  { id: 'double', icon: '✌️', name: 'Doppelt hält besser', desc: 'Gewinne 5-mal nach Double Down.', test: (s) => s.stats.c.doubleWins >= 5, progress: (s) => [s.stats.c.doubleWins, 5] },
  { id: 'split', icon: '✂️', name: 'Split-Meister', desc: 'Gewinne beide Hände nach einem Split.', test: (s) => s.stats.c.splitBoth >= 1 },
  { id: 'bluff', icon: '😎', name: 'Bluff-Künstler', desc: 'Gewinne 10 Pots, ohne Karten zu zeigen.', test: (s) => s.stats.c.foldWins >= 10, progress: (s) => [s.stats.c.foldWins, 10] },
  { id: 'monster', icon: '🦖', name: 'Monsterhand', desc: 'Gewinne beim Poker mit Full House oder besser.', test: (s) => s.stats.c.monster >= 1 },
  { id: 'allround', icon: '🌈', name: 'Allrounder', desc: 'Spiele jedes Spiel mindestens einmal.', test: (s) => Object.values(s.stats.rounds).every((n) => n > 0), progress: (s) => [Object.values(s.stats.rounds).filter((n) => n > 0).length, 6] },
  { id: 'marathon', icon: '🏃', name: 'Dauerzocker', desc: 'Spiele 500 Runden.', test: (s) => st.totalRounds(s) >= 500, progress: (s) => [st.totalRounds(s), 500] },
];

/** Neue Abzeichen freischalten → Liste der neuen. */
export function checkAchievements() {
  const s = st.player();
  if (!s) return [];
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!s.ach[a.id] && a.test(s) && st.unlock(a.id)) fresh.push(a);
  }
  return fresh;
}
