// Die Spielautomaten: Symbole, Walzenbänder, Gewinntabellen und Freispiel-Funktionen.
// Reine Daten. Die Auszahlungsquoten (rtp) sind exakt nachgerechnet: tests/rtp.js zählt
// dafür jede mögliche Walzenstellung durch (siehe exactStats in slots-logic.js).

export const LINES_10 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 2, 1, 0, 1],
];

export const LINES_5 = [
  [1, 1, 1],
  [0, 0, 0],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

export const LINE_COLORS = ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#ff7a18',
  '#b46bff', '#ff3864', '#00b3ff', '#c6ff00', '#ff9ef5'];

export const BETS = [10, 50, 100, 500, 1000];

/** Höchstzahl an Freispielen pro Bonus (inkl. Nachschlag). */
export const MAX_FREE_SPINS = 100;

/** Chance auf 20 statt 10 Freispiele: Felder (von 8) auf dem Upgrade-Rad je Scatter-Anzahl. */
export const UPGRADE_SEGMENTS = 8;

export const SYMBOL_NAMES = {
  cherry: 'Kirsche', lemon: 'Zitrone', bell: 'Glocke', star: 'Stern', diamond: 'Diamant', seven: '7er', wild: 'Wild',
  clover: 'Glücksklee',
  r10: 'Zehn', rj: 'Bube', rq: 'Dame', rk: 'König', ra: 'Ass',
  anchor: 'Anker', compass: 'Kompass', skull: 'Totenkopf', chest: 'Schatztruhe', map: 'Schatzkarte',
  topaz: 'Topas', amethyst: 'Amethyst', emerald: 'Smaragd', sapphire: 'Saphir', ruby: 'Rubin', goldbar: 'Goldbarren',
  crown: 'Krone', crown2: 'Krone ×2', crown3: 'Krone ×3', orb: 'Zauberkugel',
  bar: 'BAR', coin1: 'Münze ×1', coin2: 'Münze ×2', coin5: 'Münze ×5',
  planet1: 'Roter Planet', planet2: 'Blauer Planet', planet3: 'Grüner Planet', ringplanet: 'Ringplanet',
  comet: 'Komet', rocket: 'Rakete', ufo: 'UFO', gplanet: 'Goldener Planet',
  sm2: 'Stern ×2', sm3: 'Stern ×3', sm5: 'Stern ×5', sm10: 'Stern ×10',
  cactus: 'Kaktus', hat: 'Cowboyhut', horseshoe: 'Hufeisen', nugget: 'Goldnugget', badge: 'Sheriffstern',
  fish: 'Fisch', seahorse: 'Seepferdchen', octopus: 'Krake', pearl: 'Perle', mystery: 'Mystery-Muschel', trident: 'Dreizack',
};

const same = (n, counts) => Array.from({ length: n }, () => ({ ...counts }));
const without = (counts, sym) => { const c = { ...counts }; delete c[sym]; return c; };

// Friends Fortune: Walze 1 und 5 mit nur einem Wild; in den Freispielen Klee nur auf Walze 2–4.
const FORTUNE = { cherry: 7, lemon: 7, bell: 6, star: 5, diamond: 3, seven: 2, wild: 2, clover: 1 };
const FORTUNE_EDGE = { ...FORTUNE, cherry: 8, wild: 1 };
// Grundspiel (v1.6): je eine Kirsche und Zitrone weniger → Freispiele rund 20 % öfter.
const FORTUNE_BASE = { ...FORTUNE, cherry: 6, lemon: 6 };
const FORTUNE_BASE_EDGE = { ...FORTUNE_EDGE, cherry: 7, lemon: 6 };
// Freispiele (mit Glücksmuster): ein Wild weniger auf Walze 2–4, eine Sieben weniger außen.
const FORTUNE_FREE = { ...FORTUNE, wild: 1 };
const FORTUNE_FREE_EDGE = { ...without(FORTUNE, 'clover'), seven: 1 };
// Piratenschatz: Walze 4 und 5 mit nur einer Truhe.
const PIRATES = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 4, anchor: 3, compass: 3, skull: 2, chest: 2, map: 1 };
const PIRATES_EDGE = { ...PIRATES, chest: 1, ra: 5 };
const PIRATES_FREE = { ...PIRATES, chest: 1 };
// Grundspiel (v1.6): je eine 10 und ein Bube weniger → Freispiele rund 20 % öfter.
const PIRATES_BASE = { ...PIRATES, r10: 4, rj: 4 };
const PIRATES_BASE_EDGE = { ...PIRATES_EDGE, r10: 4, rj: 4 };
// Juwelen-Wege: Kronen nur auf Walze 2–4.
const GEMS = { topaz: 6, amethyst: 6, emerald: 5, sapphire: 5, ruby: 4, goldbar: 3, diamond: 2, orb: 1 };
// Grundspiel (v1.6): ein Topas und ein Goldbarren weniger → Freispiele rund 20 % öfter.
const GEMS_BASE = { ...GEMS, topaz: 5, goldbar: 2 };
const GEMS_FREE = { ...GEMS, topaz: 8, amethyst: 8 };
// Neon 777: in den Freispielen Münzen; die ×5-Münze nur auf der mittleren Walze.
// Sternenstaub: Überall-Gewinne; in den Freispielen Multiplikator-Sterne.
const SPACE = { planet1: 6, planet2: 6, planet3: 5, ringplanet: 4, comet: 3, rocket: 2, ufo: 2, gplanet: 1 };
// Grundspiel (v1.6): je ein roter und blauer Planet weniger → Freispiele rund 20 % öfter.
const SPACE_BASE = { ...SPACE, planet1: 5, planet2: 5 };
// Freispiele (mit Glücksmuster): je ein Ufo und eine Rakete weniger; Walze 2 ohne ×3-Stern.
const SPACE_FS = { ...SPACE, ufo: 1, rocket: 1 };
const SPACE_FREE = { ...SPACE_FS, sm2: 1 };
const SPACE_FREE_MID = { ...SPACE_FS, sm2: 1, sm3: 1, sm5: 1 };
const SPACE_FREE_MID2 = { ...SPACE_FS, sm2: 2, sm5: 1 };
const SPACE_FREE_C = { ...SPACE_FS, sm2: 1, sm10: 1 };
// Sheriff-Stern: Wilds nur auf Walze 2–4, in den Freispielen öfter (und sie wachsen).
const WEST = { r10: 5, rj: 5, rq: 5, rk: 4, ra: 4, cactus: 3, hat: 3, horseshoe: 2, nugget: 2, badge: 1 };
const WEST_MID = { ...WEST, wild: 2 };
const WEST_FREE = { ...WEST, r10: 6 };
const WEST_FREE_MID = { ...WEST_FREE, wild: 2 };
// Grundspiel (v1.6): je eine 10 und ein Kaktus weniger → Freispiele rund 20 % öfter.
const WEST_BASE = { ...WEST, r10: 4, cactus: 2 };
const WEST_BASE_MID = { ...WEST_MID, r10: 4, cactus: 2 };
// Perlen der Tiefsee: Mystery-Muscheln, in den Freispielen mehr davon.
const OCEAN = { rj: 5, rq: 5, rk: 4, ra: 4, fish: 3, seahorse: 3, octopus: 2, pearl: 2, mystery: 3, trident: 1 };
const OCEAN_MID = { ...OCEAN, wild: 1 };
// Grundspiel (v1.6): je ein Bube und eine Dame weniger → Freispiele rund 20 % öfter.
const OCEAN_BASE = { ...OCEAN, rj: 4, rq: 4 };
const OCEAN_BASE_MID = { ...OCEAN_MID, rj: 4, rq: 4 };
const OCEAN_FREE = { ...OCEAN, mystery: 5 };
// Freispiele (mit Glücksmuster): Wilds kommen nur noch aus den Mystery-Muscheln.
const OCEAN_FREE_MID = { ...OCEAN, mystery: 5 };
const NEON_FREE = { cherry: 9, lemon: 9, bell: 7, bar: 5, seven: 3, star: 1, coin1: 2, coin2: 1 };
const NEON_FREE_MID = { cherry: 9, lemon: 9, bell: 7, bar: 5, seven: 3, star: 1, coin1: 2, coin5: 1 };

export const MACHINES = {
  fortune: {
    id: 'fortune',
    name: 'Friends Fortune',
    title: ['FRIENDS', 'FORTUNE'],
    kind: 'Klassik',
    tag: '5 Walzen · 10 Linien',
    feature: {
      type: 'collect',
      name: 'Multiplikator-Freispiele',
      text: 'Jeder Goldene Klee in den Freispielen erhöht den Multiplikator um +1 – für diesen und alle folgenden Spins.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
    },
    reels: 5,
    rows: 3,
    lines: LINES_10,
    wilds: { wild: 1 },
    scatter: 'clover',
    token: { sym: 'tok-fortune', name: 'Goldener Klee', many: 'Goldene Klee' },
    pays: {
      cherry: { 3: 4, 4: 9, 5: 25 },
      lemon: { 3: 4, 4: 11, 5: 35 },
      bell: { 3: 5, 4: 16, 5: 55 },
      star: { 3: 9, 4: 25, 5: 95 },
      diamond: { 3: 19, 4: 65, 5: 230 },
      seven: { 3: 35, 4: 140, 5: 925 },
      wild: { 3: 55, 4: 270, 5: 2350 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [FORTUNE_BASE_EDGE, FORTUNE_BASE, FORTUNE_BASE, FORTUNE_BASE, FORTUNE_BASE_EDGE],
    free: [FORTUNE_FREE_EDGE, FORTUNE_FREE, FORTUNE_FREE, FORTUNE_FREE, FORTUNE_FREE_EDGE],
    jackpot: [['seven', 5], ['wild', 5]],
    seed: 7919,
    rtp: 0.96389,
  },

  pirates: {
    id: 'pirates',
    name: 'Piratenschatz',
    title: ['PIRATEN', 'SCHATZ'],
    kind: 'Spezialsymbol',
    tag: '5 Walzen · 10 Linien',
    feature: {
      type: 'expand',
      name: 'Freispiele mit Spezialsymbol',
      text: 'Vor den Freispielen wird ein Spezialsymbol gezogen. Liegt es auf mindestens 3 Walzen, füllt es diese komplett aus und zahlt auf allen 10 Linien – überall, nicht nur nebeneinander. 3 Goldene Schatzkarten bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
      retrigger: 10,
    },
    reels: 5,
    rows: 3,
    lines: LINES_10,
    wilds: { map: 1 },
    scatter: 'map',
    token: { sym: 'tok-pirates', name: 'Goldene Schatzkarte', many: 'Goldene Schatzkarten' },
    pays: {
      r10: { 3: 4, 4: 18, 5: 65 },
      rj: { 3: 4, 4: 18, 5: 65 },
      rq: { 3: 4, 4: 20, 5: 90 },
      rk: { 3: 5, 4: 25, 5: 110 },
      ra: { 3: 5, 4: 30, 5: 130 },
      anchor: { 3: 18, 4: 65, 5: 270 },
      compass: { 3: 20, 4: 90, 5: 450 },
      skull: { 2: 4, 3: 35, 4: 260, 5: 1100 },
      chest: { 2: 5, 3: 90, 4: 550, 5: 3600 },
    },
    scatterPays: { 3: 2, 4: 15, 5: 150 },
    base: [PIRATES_BASE, PIRATES_BASE, PIRATES_BASE, PIRATES_BASE_EDGE, PIRATES_BASE_EDGE],
    free: [PIRATES_FREE, PIRATES_FREE, PIRATES_FREE, PIRATES_EDGE, PIRATES_EDGE],
    expandMin: 3,
    specials: ['r10', 'rj', 'rq', 'rk', 'ra', 'anchor', 'compass', 'skull', 'chest'],
    jackpot: [['chest', 5]],
    seed: 104729,
    rtp: 0.96556,
  },

  gems: {
    id: 'gems',
    name: 'Juwelen-Wege',
    title: ['JUWELEN', 'WEGE'],
    kind: '243 Wege',
    tag: '5 Walzen · 243 Gewinnwege',
    feature: {
      type: 'wildmult',
      name: 'Freispiele mit Kronen-Multiplikator',
      text: 'In den Freispielen tragen die Kronen ×2 oder ×3. Liegen mehrere Kronen in einem Gewinn, werden ihre Multiplikatoren miteinander multipliziert. 3 Goldene Zauberkugeln bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
      retrigger: 10,
    },
    reels: 5,
    rows: 3,
    ways: true,
    coins: 10,
    wilds: { crown: 1, crown2: 2, crown3: 3 },
    wildReels: [1, 2, 3],
    scatter: 'orb',
    token: { sym: 'tok-gems', name: 'Goldene Zauberkugel', many: 'Goldene Zauberkugeln' },
    pays: {
      topaz: { 3: 1, 4: 3, 5: 7 },
      amethyst: { 3: 1, 4: 3, 5: 7 },
      emerald: { 3: 1, 4: 3, 5: 10 },
      sapphire: { 3: 2, 4: 3, 5: 10 },
      ruby: { 3: 3, 4: 9, 5: 30 },
      goldbar: { 3: 5, 4: 14, 5: 50 },
      diamond: { 3: 9, 4: 35, 5: 170 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [GEMS_BASE, { ...GEMS_BASE, crown: 2 }, { ...GEMS_BASE, crown: 2 }, { ...GEMS_BASE, crown: 2 }, GEMS_BASE],
    free: [GEMS_FREE, { ...GEMS_FREE, crown2: 1, crown3: 1 }, { ...GEMS_FREE, crown2: 1, crown3: 1 }, { ...GEMS_FREE, crown2: 1, crown3: 1 }, GEMS_FREE],
    jackpot: [['diamond', 5]],
    seed: 15485863,
    rtp: 0.96675,
  },

  neon: {
    id: 'neon',
    name: 'Neon 777',
    title: ['NEON', '777'],
    kind: 'Retro',
    tag: '3 Walzen · 5 Linien',
    feature: {
      type: 'coins',
      name: 'Münz-Freispiele',
      text: 'In den Freispielen zählen alle Liniengewinne doppelt, und auf den Walzen liegen Bonus-Münzen: Jede Münze zahlt sofort ihren Wert (×1, ×2 oder ×5 des Einsatzes). 3 Goldsterne bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2 },
      retrigger: 10,
      lineMult: 2,
    },
    reels: 3,
    rows: 3,
    lines: LINES_5,
    wilds: {},
    scatter: 'star',
    token: { sym: 'tok-neon', name: 'Goldstern', many: 'Goldsterne' },
    coinValues: { coin1: 1, coin2: 2, coin5: 5 },
    pays: {
      cherry: { 2: 1, 3: 8 },
      lemon: { 3: 11 },
      bell: { 3: 19 },
      bar: { 3: 40 },
      seven: { 3: 160 },
    },
    scatterPays: { 3: 2 },
    base: same(3, { cherry: 5, lemon: 4, bell: 4, bar: 2, seven: 1, star: 1 }),
    free: [NEON_FREE, NEON_FREE_MID, NEON_FREE],
    jackpot: [['seven', 3]],
    seed: 32452843,
    rtp: 0.96133,
  },
  space: {
    id: 'space',
    name: 'Sternenstaub',
    title: ['STERNEN', 'STAUB'],
    kind: 'Überall-Gewinne',
    tag: '5 Walzen · Gewinne überall',
    system: 'anywhere',
    feature: {
      type: 'multsum',
      name: 'Freispiele mit Multiplikator-Sternen',
      text: 'In den Freispielen landen Multiplikator-Sterne (×2, ×3, ×5, ×10). Gibt es einen Gewinn, werden alle Sterne im Fenster zusammengezählt und der Gewinn damit multipliziert. 3 Goldene Planeten bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
      retrigger: 10,
    },
    reels: 5,
    rows: 3,
    anywhere: true,
    coins: 10,
    wilds: {},
    scatter: 'gplanet',
    token: { sym: 'tok-space', name: 'Goldener Planet', many: 'Goldene Planeten' },
    multValues: { sm2: 2, sm3: 3, sm5: 5, sm10: 10 },
    pays: {
      planet1: { 5: 6, 6: 13, 7: 25, 8: 55, 9: 110, 10: 210 },
      planet2: { 5: 6, 6: 13, 7: 25, 8: 55, 9: 110, 10: 210 },
      planet3: { 5: 13, 6: 20, 7: 45, 8: 85, 9: 160, 10: 325 },
      ringplanet: { 5: 20, 6: 35, 7: 65, 8: 130, 9: 270, 10: 525 },
      comet: { 5: 35, 6: 65, 7: 130, 8: 270, 9: 525, 10: 1050 },
      rocket: { 5: 65, 6: 160, 7: 325, 8: 650, 9: 1350, 10: 2650 },
      ufo: { 5: 130, 6: 325, 7: 650, 8: 1600, 9: 3200, 10: 6400 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: same(5, SPACE_BASE),
    free: [SPACE_FREE, SPACE_FREE_MID2, SPACE_FREE_C, SPACE_FREE_MID, SPACE_FREE],
    jackpot: [['ufo', 10]],
    seed: 49979687,
    rtp: 0.96207,
  },

  west: {
    id: 'west',
    name: 'Sheriff-Stern',
    title: ['SHERIFF', 'STERN'],
    kind: 'Beide Richtungen',
    tag: '5 Walzen · 10 Linien ⇄',
    bothWays: true,
    feature: {
      type: 'expandwild',
      name: 'Freispiele mit wachsenden Wilds',
      text: 'In den Freispielen wächst jedes Wild auf seiner Walze nach oben und unten und füllt sie komplett aus – vor der Auswertung. 3 Sheriffsterne bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
      retrigger: 10,
    },
    reels: 5,
    rows: 3,
    lines: LINES_10,
    wilds: { wild: 1 },
    wildReels: [1, 2, 3],
    scatter: 'badge',
    token: { sym: 'tok-west', name: 'Goldener Sheriffstern', many: 'Goldene Sheriffsterne' },
    pays: {
      r10: { 3: 5, 4: 14, 5: 55 },
      rj: { 3: 5, 4: 14, 5: 55 },
      rq: { 3: 5, 4: 18, 5: 70 },
      rk: { 3: 5, 4: 18, 5: 70 },
      ra: { 3: 7, 4: 25, 5: 90 },
      cactus: { 3: 18, 4: 55, 5: 160 },
      hat: { 3: 18, 4: 80, 5: 270 },
      horseshoe: { 3: 25, 4: 90, 5: 400 },
      nugget: { 3: 55, 4: 230, 5: 1100 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [WEST_BASE, WEST_BASE_MID, WEST_BASE_MID, WEST_BASE_MID, WEST_BASE],
    free: [WEST_FREE, WEST_FREE_MID, { ...WEST_FREE, wild: 1 }, WEST_FREE_MID, WEST_FREE],
    jackpot: [['nugget', 5]],
    seed: 86028121,
    rtp: 0.96496,
  },

  ocean: {
    id: 'ocean',
    name: 'Perlen der Tiefsee',
    title: ['PERLEN DER', 'TIEFSEE'],
    kind: 'Mystery',
    tag: '5 Walzen · 10 Linien · Mystery',
    feature: {
      type: 'mysteryplus',
      name: 'Mystery-Freispiele',
      text: 'In den Freispielen liegen mehr Mystery-Muscheln auf den Walzen, und sie verwandeln sich nur in Top-Symbole oder ins Wild. 3 Goldene Dreizacke bringen +10 Freispiele.',
      spins: 10,
      upgrade: { 3: 2, 4: 4, 5: 8 },
      retrigger: 10,
    },
    reels: 5,
    rows: 3,
    lines: LINES_10,
    wilds: { wild: 1 },
    wildReels: [1, 2, 3],
    scatter: 'trident',
    token: { sym: 'tok-ocean', name: 'Goldener Dreizack', many: 'Goldene Dreizacke' },
    mystery: 'mystery',
    mysteryPool: {
      base: ['rj', 'rq', 'rk', 'ra', 'fish', 'seahorse', 'octopus', 'pearl'],
      free: ['fish', 'seahorse', 'octopus', 'pearl', 'wild'],
    },
    pays: {
      rj: { 3: 6, 4: 17, 5: 65 },
      rq: { 3: 6, 4: 17, 5: 65 },
      rk: { 3: 8, 4: 25, 5: 85 },
      ra: { 3: 8, 4: 25, 5: 85 },
      fish: { 3: 17, 4: 65, 5: 200 },
      seahorse: { 3: 25, 4: 95, 5: 325 },
      octopus: { 3: 40, 4: 180, 5: 525 },
      pearl: { 3: 65, 4: 325, 5: 2200 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [OCEAN_BASE, OCEAN_BASE_MID, OCEAN_BASE_MID, OCEAN_BASE_MID, OCEAN_BASE],
    free: [OCEAN_FREE, OCEAN_FREE_MID, OCEAN_FREE_MID, OCEAN_FREE_MID, OCEAN_FREE],
    jackpot: [['pearl', 5]],
    seed: 67867967,
    rtp: 0.96469,
  },
};

export const MACHINE_ORDER = ['fortune', 'pirates', 'gems', 'neon', 'space', 'west', 'ocean'];

/** Automaten, die der Server für Duelle annimmt. */
export const DUEL_MACHINES = ['fortune', 'pirates', 'gems', 'neon'];
