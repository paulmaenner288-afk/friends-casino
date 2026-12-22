// Abzeichen: werden nach jeder Runde geprüft.

import * as st from './state.js';
import { ITEMS } from './tour-logic.js';
import * as MC from './casino/logic.js';
import { caught } from './games/fishing-logic.js';

const GAME_COUNT = Object.keys(st.GAMES).length;
const played = (s) => Object.keys(st.GAMES).filter((k) => (s.stats.rounds[k] || 0) > 0).length;
const c = (s, k) => s.stats.c[k] || 0;
const once = (id, icon, name, desc, key) => ({ id, icon, name, desc, test: (s) => c(s, key) >= 1 });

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
  { id: 'allround', icon: '🌈', name: 'Allrounder', desc: `Spiele jedes der ${GAME_COUNT} Spiele mindestens einmal.`, test: (s) => played(s) >= GAME_COUNT, progress: (s) => [played(s), GAME_COUNT] },
  { id: 'marathon', icon: '🏃', name: 'Dauerzocker', desc: 'Spiele 500 Runden.', test: (s) => st.totalRounds(s) >= 500, progress: (s) => [st.totalRounds(s), 500] },
{ id: 'freespins', icon: '🍀', name: 'Freispiel-Glück', desc: 'Löse am Automaten Freispiele aus (3 Bonus-Symbole).', test: (s) => s.stats.c.freeSpins >= 1 },
{ id: 'upgrade', icon: '🎡', name: 'Upgrade!', desc: 'Dreh das Upgrade-Rad auf 20 Freispiele.', test: (s) => s.stats.c.fsUpgrades >= 1 },
{ id: 'machines', icon: '🎰', name: 'Automaten-Kenner', desc: 'Spiele 4 verschiedene Spielautomaten.', test: (s) => Object.keys(s.stats.machines || {}).length >= 4, progress: (s) => [Object.keys(s.stats.machines || {}).length, 4] },
{ id: 'cards', icon: '♥️', name: 'Kartenglück', desc: 'Errate beim Risiko 5 Karten in Folge.', test: (s) => s.stats.c.cardBest >= 5, progress: (s) => [s.stats.c.cardBest || 0, 5] },
{ id: 'ladder', icon: '🪜', name: 'Himmelsleiter', desc: 'Klettere auf der Risikoleiter bis ganz nach oben (64-fach).', test: (s) => s.stats.c.ladderTop >= 1 },
{ id: 'risk', icon: '🎲', name: 'Risikofreudig', desc: 'Gewinne 10-mal ein Risiko.', test: (s) => s.stats.c.gambleWins >= 10, progress: (s) => [s.stats.c.gambleWins || 0, 10] },
{ id: 'friends', icon: '🤝', name: 'Freundeskreis', desc: 'Füge 3 Freunde hinzu.', test: (s) => (s.friends || []).length >= 3, progress: (s) => [(s.friends || []).length, 3] },
{ id: 'duel', icon: '⚔️', name: 'Duellant', desc: 'Gewinne ein Slot-Duell gegen einen Freund.', test: (s) => s.stats.c.duelsWon >= 1 },
  // ---- neue Spiele
  { id: 'explorer', icon: '🧭', name: 'Entdecker', desc: 'Spiele 10 verschiedene Spiele.', test: (s) => played(s) >= 10, progress: (s) => [played(s), 10] },
  once('natural', '🎴', 'Natürlich!', 'Gewinne beim Baccarat mit einer Natural (8 oder 9 aus zwei Karten).', 'bacNatural'),
  once('vpquads', '🀄', 'Vierling', 'Bekomme beim Video-Poker einen Vierling oder besser.', 'vpQuads'),
  once('royal', '👑', 'Royal Flush', 'Zieh beim Video-Poker einen Royal Flush.', 'vpRoyal'),
  once('tcpstraight', '♦️', 'Dreier-Straße', 'Bekomme beim Three Card Poker eine Straße oder besser.', 'tcpStraight'),
  once('csflush', '🏝️', 'Karibik-Flush', 'Gewinne beim Caribbean Stud mit Flush oder besser.', 'csFlush'),
  once('lirfull', '🎢', 'Volle Fahrt', 'Bekomme bei Let It Ride ein Full House oder besser.', 'lirFull'),
  { id: 'paigow', icon: '🀅', name: 'Zwei Hände, ein Sieg', desc: 'Gewinne 10 Runden Pai Gow Poker.', test: (s) => c(s, 'pgWins') >= 10, progress: (s) => [c(s, 'pgWins'), 10] },
  { id: 'hilo', icon: '↕️', name: 'Kartenleser', desc: 'Schaffe beim Hi-Lo 8 richtige Tipps in Folge.', test: (s) => c(s, 'hiloBest') >= 8, progress: (s) => [c(s, 'hiloBest'), 8] },
  once('war', '🛡️', 'Kriegsheld', 'Zieh bei Casino War in den Krieg und gewinne.', 'warWins'),
  once('dttie', '🐉', 'Patt!', 'Gewinne bei Dragon Tiger die Unentschieden-Wette.', 'dtTie'),
  once('rdtrips', '🐕', 'Red-Dog-Drilling', 'Triff bei Red Dog einen Drilling.', 'rdTrips'),
  once('abfirst', '🪷', 'Blitzstart', 'Gewinne bei Andar Bahar schon mit der ersten oder zweiten Karte.', 'abFirst'),
  once('craps', '🎲', 'Point getroffen', 'Gewinne bei Craps die Pass Line, nachdem ein Point steht.', 'crapsPoint'),
  once('sicbo', '🏮', 'Dreifach-Glück', 'Gewinne beim Sic Bo eine Drillings-Wette.', 'sicboTriple'),
  once('chuck', '🎪', 'Käfig-Drilling', 'Deine Zahl fällt bei Chuck-a-Luck dreimal.', 'calTriple'),
  once('wheel48', '🎯', 'Rad-Volltreffer', 'Triff beim Glücksrad das ×48-Feld.', 'wheelTop'),
  once('dice', '🔬', 'Scharfschütze', 'Gewinne beim Dice mit 5 % Chance oder weniger.', 'diceLong'),
  once('limbo', '🚀', 'Zum Mond', 'Triff beim Limbo ein Ziel von 100× oder höher.', 'limboHigh'),
  once('crash', '📈', 'Höhenflug', 'Steig beim Crash bei 10× oder höher aus.', 'crashHigh'),
  once('stocklong', '🏁', 'Langer Atem', 'Liege an der Börse bei einer 60-Sekunden-Runde richtig.', 'stockLong'),
  { id: 'stockstreak', icon: '🐂', name: 'Bullenlauf', desc: 'Liege an der Börse 5-mal in Folge richtig.', test: (s) => c(s, 'stockBest') >= 5, progress: (s) => [c(s, 'stockBest'), 5] },
  once('mines', '💣', 'Minenräumer', 'Deck in einer Mines-Runde 10 Diamanten auf.', 'minesDeep'),
  once('tower', '🗼', 'Gipfelstürmer', 'Klettere beim Tower bis ganz nach oben.', 'towerTop'),
  once('chicken', '🐔', 'Über alle Spuren', 'Bring das Huhn sicher über alle zehn Spuren.', 'chickenAll'),
  once('plinko', '🔻', 'Randtreffer', 'Lande die Plinko-Kugel ganz außen.', 'plinkoEdge'),
  once('pusher', '🪙', 'Goldmünze', 'Schieb beim Münzschieber die Goldmünze (×20) über die Kante.', 'pushGold'),
  once('horse', '🏇', 'Außenseiter', 'Gewinne mit dem Pferd, das ×48 zahlt.', 'horseLong'),
  once('keno', '🔢', 'Keno-Volltreffer', 'Gewinne beim Keno das 100-Fache oder mehr.', 'kenoBig'),
  once('lotto', '🎱', 'Vier Richtige', 'Hab beim Lotto 4 Richtige oder mehr.', 'lottoFour'),
  once('bingo', '🅱️', 'Dreifach-Bingo', 'Schaffe beim Bingo 3 Linien auf einer Karte.', 'bingoTriple'),
  once('mptable', '👥', 'Pokerrunde', 'Setz dich mit Freunden an einen Poker-Tisch.', 'mpTables'),
  once('mppot', '🤑', 'Freunde abgezockt', 'Gewinne einen Pot gegen deine Freunde.', 'mpPots'),
  { id: 'mphands', icon: '🍻', name: 'Stammtisch', desc: 'Spiel 100 Hände Poker mit Freunden.', test: (s) => c(s, 'mpHands') >= 100, progress: (s) => [c(s, 'mpHands'), 100] },
  // ---- Casino-Tour
  { id: 'tour', icon: '🧭', name: 'Auf Tour', desc: 'Schließ deine erste Casino-Tour ab.', test: (s) => s.tours.n >= 1 },
  { id: 'tour10', icon: '🚌', name: 'Reiseleiter', desc: 'Schließ 10 Casino-Touren ab.', test: (s) => s.tours.n >= 10, progress: (s) => [s.tours.n, 10] },
  { id: 'tour25', icon: '🌍', name: 'Weltenbummler', desc: 'Schließ 25 Casino-Touren ab.', test: (s) => s.tours.n >= 25, progress: (s) => [s.tours.n, 25] },
  { id: 'souv5', icon: '🧳', name: 'Kofferpacker', desc: 'Finde 5 verschiedene Sammelstücke in Schatzkisten.', test: (s) => s.tours.items.length >= 5, progress: (s) => [s.tours.items.length, 5] },
  { id: 'souvall', icon: '🏛️', name: 'Kleines Museum', desc: `Finde alle ${ITEMS.length} Sammelstücke.`, test: (s) => s.tours.items.length >= ITEMS.length, progress: (s) => [s.tours.items.length, ITEMS.length] },
  // ---- Minigames
  once('penalty', '⚽', 'Elfmeterheld', 'Verwandle alle acht Elfmeter in einer Runde.', 'penaltyAll'),
  once('safe', '🔐', 'Meisterdieb', 'Öffne alle fünf Türen eines Tresors.', 'safeAll'),
  once('balloon', '🎈', 'Dicke Luft', 'Zahl beim Ballon bei ×10 oder mehr aus.', 'balloonBig'),
  once('diver', '🧰', 'Schatzgräber', 'Hol beim Schatztaucher die Truhe aus 150 Metern Tiefe.', 'diverAll'),
  once('wires', '✂️', 'Ruhige Hand', 'Schneide alle harmlosen Drähte einer Bombe durch.', 'wiresAll'),
  once('fish', '🎣', 'Dicker Fisch', 'Angel einen Fang, der das 10-Fache oder mehr bringt.', 'fishTop'),
  { id: 'fishbook', icon: '📖', name: 'Fangbuch', desc: 'Fang 15 verschiedene Dinge beim Angeln.', test: (s) => caught(s.catch) >= 15, progress: (s) => [caught(s.catch), 15] },
  // ---- Mein Casino
  { id: 'mcfound', icon: '🧱', name: 'Baugenehmigung', desc: 'Gründe dein eigenes Casino und bau die erste Attraktion.', test: (s) => MC.value(s.casino) > 0 },
  ...MC.SECTIONS.slice(1).map((sec, i) => ({ id: `mc${sec.id}`, icon: sec.icon, name: `Eröffnung: ${sec.short}`, desc: `Eröffne in „Mein Casino“ den Abschnitt „${sec.name}“.`, test: (s) => !!s.casino && MC.isOpen(s.casino, i + 1) })),
  { id: 'mcguests', icon: '🎟️', name: 'Volles Haus', desc: 'Begrüße 10.000 Gäste in deinem Casino.', test: (s) => !!s.casino && s.casino.g >= 10000, progress: (s) => [Math.floor(s.casino ? s.casino.g : 0), 10000] },
  once('mcvisit', '👋', 'Hoher Besuch', 'Schau dir das Casino von jemand anderem an.', 'casinoVisits'),
  { id: 'mcmogul', icon: '🏰', name: 'Casino-Mogul', desc: 'Bau alle fünf Abschnitte deines Casinos komplett aus.', test: (s) => MC.partDone(s.casino, 1) || (!!s.casino && s.casino.p >= 1), progress: (s) => { const p = MC.progress(s.casino, 1); return [p.done, p.all]; } },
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
