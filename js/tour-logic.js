// Casino-Tour: fünf zufällige Spiele mit je einer kleinen Aufgabe, am Ende eine Schatzkiste.
// Reine Logik ohne Oberfläche und ohne Spielstand (getestet).

import { randInt, shuffle } from './rng.js';

export const TOUR_LEN = 5;
export const PAID_PER_DAY = 3;
export const CHEST_MIN = 1000;
export const CHEST_MAX = 3000;
export const CHEST_STEP = 100;
/** Chance (in %) auf ein Sammelstück in einer Kiste mit Chips, solange noch eines fehlt. */
export const ITEM_PCT = 40;

// Was zählt? Jede Aufgabe bekommt die Ereignisse ihres Spiels:
//   { type: 'play', stake, payout }  eine Runde ist zu Ende
//   { type: 'note', what, n }        etwas ist in der Runde passiert (Diamant, Etage, Treffer …)
const plays = (e) => (e.type === 'play' ? 1 : 0);
const pays = (e) => (e.type === 'play' && e.payout > 0 ? 1 : 0);
const wins = (e) => (e.type === 'play' && e.payout > e.stake ? 1 : 0);
const note = (what) => (e) => (e.type === 'note' && e.what === what ? Math.max(0, Math.floor(e.n) || 0) : 0);

/** Alle Aufgaben. goal = wie oft; count(e) = wie viel ein Ereignis dazu beiträgt. */
export const TASKS = [
  { id: 'slotspins', game: 'slots', goal: 8, text: 'Drehe 8-mal an einem Automaten', count: plays },
  { id: 'slotwins', game: 'slots', goal: 2, text: 'Lande 2 Treffer an einem Automaten', hint: 'Im Schnitt trifft etwa jeder vierte Dreh.', count: pays },
  { id: 'bjwin', game: 'blackjack', goal: 1, text: 'Gewinne eine Runde Blackjack', count: wins },
  { id: 'bjplay', game: 'blackjack', goal: 3, text: 'Spiele 3 Runden Blackjack', count: plays },
  { id: 'roucolor', game: 'roulette', goal: 1, text: 'Triff beim Roulette Rot oder Schwarz', hint: 'Leg einen Jeton auf Rot oder Schwarz.', count: note('color') },
  { id: 'roufields', game: 'roulette', goal: 1, text: 'Setz in einer Runde auf 3 verschiedene Roulette-Felder', hint: 'Je Feld reicht der kleinste Jeton.', count: note('fields') },
  { id: 'scratch', game: 'scratch', goal: 2, text: 'Rubbel 2 Lose frei', hint: 'Das günstigste Los reicht.', count: plays },
  { id: 'flipwin', game: 'coinflip', goal: 2, text: 'Tippe 2-mal richtig bei Coin Flip', count: pays },
  { id: 'flips', game: 'coinflip', goal: 4, text: 'Wirf die Münze 4-mal', count: plays },
  { id: 'baccarat', game: 'baccarat', goal: 3, text: 'Spiele 3 Runden Baccarat', count: plays },
  { id: 'vppair', game: 'videopoker', goal: 1, text: 'Bekomm beim Video-Poker ein Bubenpaar oder besser', hint: 'Halte Paare und hohe Karten.', count: pays },
  { id: 'vpplay', game: 'videopoker', goal: 4, text: 'Spiele 4 Runden Video-Poker', count: plays },
  { id: 'threecard', game: 'threecard', goal: 2, text: 'Spiele 2 Runden Three Card Poker', count: plays },
  { id: 'caribbean', game: 'caribbean', goal: 2, text: 'Spiele 2 Runden Caribbean Stud', count: plays },
  { id: 'letitride', game: 'letitride', goal: 2, text: 'Spiele 2 Runden Let It Ride', count: plays },
  { id: 'paigow', game: 'paigow', goal: 2, text: 'Spiele 2 Runden Pai Gow Poker', count: plays },
  { id: 'hilotips', game: 'hilo', goal: 4, text: 'Tippe 4-mal richtig bei Hi-Lo', hint: 'Alle richtigen Tipps zählen zusammen.', count: note('tip') },
  { id: 'warwin', game: 'war', goal: 1, text: 'Gewinne eine Runde Casino War', count: wins },
  { id: 'dragontiger', game: 'dragontiger', goal: 1, text: 'Tippe einmal richtig auf Drache oder Tiger', count: wins },
  { id: 'reddog', game: 'reddog', goal: 3, text: 'Spiele 3 Runden Red Dog', count: plays },
  { id: 'andarbahar', game: 'andarbahar', goal: 1, text: 'Tippe einmal richtig auf Andar oder Bahar', count: pays },
  { id: 'craps', game: 'craps', goal: 4, text: 'Würfle 4-mal bei Craps', count: plays },
  { id: 'sicbo', game: 'sicbo', goal: 1, text: 'Gewinne eine Runde Sic Bo', hint: '„Klein“ und „Groß“ treffen fast jedes zweite Mal.', count: wins },
  { id: 'chuckaluck', game: 'chuckaluck', goal: 1, text: 'Gewinne eine Runde Chuck-a-Luck', count: wins },
  { id: 'wheel', game: 'wheel', goal: 3, text: 'Dreh das Glücksrad 3-mal', count: plays },
  { id: 'dicewins', game: 'dice', goal: 3, text: 'Gewinne 3 Würfe bei Dice', hint: 'Die Chance darfst du frei einstellen.', count: pays },
  { id: 'limbo', game: 'limbo', goal: 2, text: 'Triff 2-mal dein Ziel bei Limbo', hint: 'Ein Ziel von 1,5× klappt in zwei von drei Fällen.', count: pays },
  { id: 'crash', game: 'crash', goal: 2, text: 'Steig 2-mal rechtzeitig aus der Rakete aus', hint: 'Ein früher Ausstieg zählt genauso.', count: pays },
  { id: 'minegems', game: 'mines', goal: 3, text: 'Finde 3 Diamanten bei Mines', hint: 'Mit weniger Minen geht es leichter.', count: note('gem') },
  { id: 'minecash', game: 'mines', goal: 1, text: 'Zahl bei Mines mit mindestens 2 Diamanten aus', hint: 'Mit weniger Minen geht es leichter.', count: note('cash') },
  { id: 'tower', game: 'tower', goal: 3, text: 'Schaffe 3 Etagen im Tower', hint: 'Alle Etagen zählen zusammen.', count: note('floor') },
  { id: 'chicken', game: 'chicken', goal: 4, text: 'Bring das Huhn über 4 Spuren', hint: 'Alle Spuren zählen zusammen.', count: note('lane') },
  { id: 'plinko', game: 'plinko', goal: 5, text: 'Lass 5 Plinko-Kugeln fallen', count: plays },
  { id: 'stocks', game: 'stocks', goal: 1, text: 'Lieg an der Börse einmal richtig', hint: 'Die 10-Sekunden-Runde reicht.', count: pays },
  { id: 'horses', game: 'horses', goal: 2, text: 'Fiebere bei 2 Pferderennen mit', count: plays },
  { id: 'pusher', game: 'pusher', goal: 5, text: 'Wirf 5 Münzen in den Münzschieber', count: plays },
  { id: 'keno', game: 'keno', goal: 5, text: 'Triff beim Keno zusammen 5 Zahlen', hint: 'Mit 10 Zahlen triffst du im Schnitt 2 bis 3 pro Runde.', count: note('hit') },
  { id: 'lotto', game: 'lotto', goal: 2, text: 'Sammle beim Lotto 2 Richtige', hint: 'Alle Ziehungen zählen zusammen.', count: note('hit') },
  { id: 'bingo', game: 'bingo', goal: 2, text: 'Spiele 2 Runden Bingo', count: plays },
  { id: 'penalty', game: 'penalty', goal: 3, text: 'Schieß 3 Elfmeter-Tore', hint: 'Gegen Manni aus der Kreisliga triffst du am leichtesten.', count: note('goal') },
  { id: 'safe', game: 'safe', goal: 3, text: 'Öffne 3 Tresortüren', hint: 'Am Sparschwein hast du die meisten Versuche.', count: note('door') },
  { id: 'balloon', game: 'balloon', goal: 8, text: 'Pump den Ballon 8-mal auf', hint: 'Alle Pumpstöße zählen zusammen.', count: note('pump') },
  { id: 'diver', game: 'diver', goal: 3, text: 'Hol 3 Schätze aus der Tiefe', hint: 'Alle Tauchgänge zählen zusammen.', count: note('find') },
  { id: 'wires', game: 'wires', goal: 5, text: 'Schneide 5 harmlose Drähte durch', hint: 'Mit einem heißen Draht geht es leichter.', count: note('cut') },
  { id: 'fishing', game: 'fishing', goal: 3, text: 'Angel 3 Tiere aus dem Wasser', hint: 'Am Ufer beißt am meisten an.', count: note('fish') },
];
const BY_ID = new Map(TASKS.map((t) => [t.id, t]));
export const taskById = (id) => BY_ID.get(id) || null;

/** Sammelstücke (Reihenfolge nie ändern, nur hinten ergänzen: sie steht als Bitmuster im Profil). */
export const ITEMS = [
  { id: 'karte', icon: '🗺️', name: 'Alte Schatzkarte' },
  { id: 'kompass', icon: '🧭', name: 'Goldener Kompass' },
  { id: 'vase', icon: '🏺', name: 'Antike Vase' },
  { id: 'kugel', icon: '🔮', name: 'Kristallkugel' },
  { id: 'hut', icon: '🎩', name: 'Zauberhut' },
  { id: 'kopf', icon: '🗿', name: 'Steinkopf' },
  { id: 'saxofon', icon: '🎷', name: 'Jazz-Saxofon' },
  { id: 'lok', icon: '🚂', name: 'Dampflok' },
  { id: 'ufo', icon: '🛸', name: 'Mini-Ufo' },
  { id: 'papagei', icon: '🦜', name: 'Plauder-Papagei' },
  { id: 'uhr', icon: '🕰️', name: 'Kaminuhr' },
  { id: 'anker', icon: '⚓', name: 'Schiffsanker' },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id) || null;
export const itemsToMask = (ids) => ITEMS.reduce((m, it, i) => (ids.includes(it.id) ? m + 2 ** i : m), 0);
export const maskToItems = (mask) => ITEMS.filter((_, i) => Math.floor((Number.isFinite(mask) && mask > 0 ? mask : 0) / 2 ** i) % 2 === 1);

/** Neue Tour: fünf verschiedene Spiele, möglichst keine aus der letzten Tour. */
export function newTour(lastGames = [], rand = randInt) {
  const games = shuffle([...new Set(TASKS.map((t) => t.game))]);
  const order = [...games.filter((g) => !lastGames.includes(g)), ...games.filter((g) => lastGames.includes(g))];
  const t = order.slice(0, TOUR_LEN).map((g) => { const l = TASKS.filter((x) => x.game === g); return l[rand(l.length)].id; });
  return { t, p: t.map(() => 0), sw: false };
}

export const isDone = (tour, i) => tour.p[i] >= taskById(tour.t[i]).goal;
export const doneCount = (tour) => tour.t.filter((_, i) => isDone(tour, i)).length;
export const isComplete = (tour) => doneCount(tour) === tour.t.length;
/** Nächste offene Aufgabe (nach Aufgabe i, sonst von vorn). → Index oder -1 */
export function nextOpen(tour, after = -1) {
  const n = tour.t.length;
  for (let k = 1; k <= n; k++) { const i = (after + k + n) % n; if (!isDone(tour, i)) return i; }
  return -1;
}
export const indexOfGame = (tour, game) => tour.t.findIndex((id) => taskById(id).game === game);

/** Ereignis eines Spiels werten (ändert tour.p). → { i, done } oder null, wenn sich nichts geändert hat */
export function applyEvent(tour, e) {
  const i = indexOfGame(tour, e.game);
  if (i < 0 || isDone(tour, i)) return null;
  const task = taskById(tour.t[i]);
  const n = task.count(e);
  if (!(n > 0)) return null;
  tour.p[i] = Math.min(task.goal, tour.p[i] + n);
  return { i, done: isDone(tour, i) };
}

/** Eine offene Aufgabe gegen eine aus einem anderen Spiel tauschen (einmal pro Tour). */
export function swap(tour, i, rand = randInt) {
  if (tour.sw || !(i >= 0 && i < tour.t.length) || isDone(tour, i)) return false;
  const used = tour.t.map((id) => taskById(id).game);
  const free = TASKS.filter((t) => !used.includes(t.game));
  tour.t[i] = free[rand(free.length)].id;
  tour.p[i] = 0;
  tour.sw = true;
  return true;
}

/** Inhalt der Schatzkiste. paid = Chips-Touren heute schon, owned = Ids der Sammelstücke. */
export function chest(paid, owned = [], rand = randInt) {
  if (paid >= PAID_PER_DAY) return { chips: 0, item: null };
  const chips = CHEST_MIN + CHEST_STEP * rand((CHEST_MAX - CHEST_MIN) / CHEST_STEP + 1);
  const missing = ITEMS.filter((it) => !owned.includes(it.id));
  const item = missing.length && rand(100) < ITEM_PCT ? missing[rand(missing.length)].id : null;
  return { chips, item };
}

/** Tour aus einem Spielstand prüfen: nur fünf bekannte Aufgaben aus verschiedenen Spielen, sonst null. */
export function cleanTour(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.t) || o.t.length !== TOUR_LEN) return null;
  const tasks = o.t.map(taskById);
  if (tasks.some((t) => !t) || new Set(tasks.map((t) => t.game)).size !== TOUR_LEN) return null;
  const p = Array.isArray(o.p) ? o.p : [];
  return { t: tasks.map((t) => t.id), p: tasks.map((t, i) => (Number.isFinite(p[i]) ? Math.max(0, Math.min(t.goal, Math.floor(p[i]))) : 0)), sw: o.sw === true };
}

/** Tour-Statistik: n = geschaffte Touren, d/paid = Tag und Touren mit Chips an diesem Tag. */
export function cleanTours(o) {
  const s = o && typeof o === 'object' ? o : {};
  const int = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return {
    n: int(s.n),
    d: typeof s.d === 'string' ? s.d.slice(0, 10) : '',
    paid: int(s.paid),
    items: Array.isArray(s.items) ? ITEMS.filter((it) => s.items.includes(it.id)).map((it) => it.id) : [],
    last: Array.isArray(s.last) ? s.last.filter((g) => typeof g === 'string').slice(0, TOUR_LEN) : [],
  };
}
