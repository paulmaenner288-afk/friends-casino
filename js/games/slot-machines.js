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

// Walzenbelegung (v1.7): Je wertvoller ein Symbol, desto seltener liegt es auf den Walzen –
// so gewinnen die kleinen Symbole oft und die großen selten. Die Bänder sind so lang wie vorher,
// die Scatter-Anzahl ist gleich, darum kommen die Freispiele genauso oft wie in v1.6.
// Friends Fortune: Walze 1 und 5 mit nur einem Wild; in den Freispielen Klee nur auf Walze 2–4.
const FORTUNE_BASE_EDGE = { cherry: 8, lemon: 7, bell: 5, star: 4, diamond: 3, seven: 2, wild: 1, clover: 1 };
const FORTUNE_BASE = { cherry: 8, lemon: 6, bell: 5, star: 4, diamond: 3, seven: 2, wild: 2, clover: 1 };
const FORTUNE_FREE_EDGE = { cherry: 8, lemon: 7, bell: 6, star: 4, diamond: 3, seven: 1, wild: 2 };
const FORTUNE_FREE = { cherry: 8, lemon: 7, bell: 6, star: 4, diamond: 3, seven: 2, wild: 1, clover: 1 };
// Piratenschatz: Walze 3 bis 5 mit nur einer Truhe.
const PIRATES_BASE = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 3, anchor: 3, compass: 2, skull: 2, chest: 2, map: 1 };
const PIRATES_BASE_MID = { r10: 5, rj: 4, rq: 5, rk: 3, ra: 4, anchor: 3, compass: 3, skull: 2, chest: 1, map: 1 };
const PIRATES_BASE_EDGE = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 3, anchor: 3, compass: 3, skull: 2, chest: 1, map: 1 };
const PIRATES_FREE = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 4, anchor: 3, compass: 2, skull: 2, chest: 2, map: 1 };
const PIRATES_FREE_MID = { r10: 6, rj: 4, rq: 5, rk: 4, ra: 3, anchor: 3, compass: 3, skull: 2, chest: 1, map: 1 };
const PIRATES_FREE_EDGE = { r10: 6, rj: 5, rq: 4, rk: 4, ra: 4, anchor: 3, compass: 3, skull: 2, chest: 1, map: 1 };
// Juwelen-Wege: Kronen nur auf Walze 2–4.
const GEMS_BASE = { topaz: 6, amethyst: 6, emerald: 5, sapphire: 4, ruby: 4, goldbar: 3, diamond: 1, orb: 1 };
const GEMS_BASE_MID = { topaz: 6, amethyst: 6, emerald: 5, sapphire: 5, ruby: 3, goldbar: 2, diamond: 2, orb: 1, crown: 2 };
const GEMS_FREE = { topaz: 8, amethyst: 8, emerald: 6, sapphire: 4, ruby: 4, goldbar: 3, diamond: 2, orb: 1 };
const GEMS_FREE_MID = { topaz: 8, amethyst: 8, emerald: 5, sapphire: 5, ruby: 4, goldbar: 3, diamond: 2, orb: 1, crown2: 1, crown3: 1 };
// Neon 777: in den Freispielen Münzen; die ×5-Münze nur auf der mittleren Walze.
const NEON_BASE = { cherry: 6, lemon: 4, bell: 3, bar: 2, seven: 1, star: 1 };
const NEON_FREE = { cherry: 10, lemon: 8, bell: 7, bar: 5, seven: 3, star: 1, coin1: 2, coin2: 1 };
const NEON_FREE_MID = { cherry: 10, lemon: 8, bell: 7, bar: 5, seven: 3, star: 1, coin1: 2, coin5: 1 };
// Sternenstaub: Überall-Gewinne; in den Freispielen kommen Multiplikator-Sterne dazu.
const SPACE_EDGE = { planet1: 6, planet2: 6, planet3: 5, ringplanet: 4, comet: 3, rocket: 1, ufo: 1, gplanet: 1 };
const SPACE_SIDE = { planet1: 5, planet2: 5, planet3: 5, ringplanet: 4, comet: 3, rocket: 2, ufo: 2, gplanet: 1 };
const SPACE_MID = { planet1: 6, planet2: 6, planet3: 4, ringplanet: 3, comet: 3, rocket: 3, ufo: 1, gplanet: 1 };
// Sheriff-Stern: Wilds nur auf Walze 2–4, in den Freispielen wachsen sie.
const WEST_BASE = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 4, cactus: 3, hat: 3, horseshoe: 2, nugget: 1, badge: 1 };
const WEST_BASE_SIDE = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 4, cactus: 3, hat: 2, horseshoe: 2, nugget: 2, badge: 1, wild: 2 };
const WEST_BASE_MID = { r10: 5, rj: 5, rq: 5, rk: 5, ra: 4, cactus: 2, hat: 2, horseshoe: 2, nugget: 1, badge: 1, wild: 2 };
const WEST_FREE = { r10: 6, rj: 6, rq: 5, rk: 5, ra: 4, cactus: 3, hat: 2, horseshoe: 2, nugget: 1, badge: 1 };
const WEST_FREE_SIDE = { r10: 6, rj: 6, rq: 5, rk: 5, ra: 4, cactus: 3, hat: 3, horseshoe: 1, nugget: 1, badge: 1, wild: 2 };
const WEST_FREE_MID = { r10: 6, rj: 6, rq: 5, rk: 5, ra: 4, cactus: 3, hat: 2, horseshoe: 2, nugget: 1, badge: 1, wild: 1 };
// Perlen der Tiefsee: Mystery-Muscheln, in den Freispielen mehr davon (Wilds dann nur aus den Muscheln).
const OCEAN_BASE = { rj: 5, rq: 5, rk: 4, ra: 4, fish: 3, seahorse: 2, octopus: 2, pearl: 1, mystery: 3, trident: 1 };
const OCEAN_BASE_SIDE = { rj: 5, rq: 5, rk: 4, ra: 4, fish: 3, seahorse: 3, octopus: 1, pearl: 1, mystery: 3, trident: 1, wild: 1 };
const OCEAN_BASE_MID = { rj: 4, rq: 4, rk: 4, ra: 4, fish: 3, seahorse: 3, octopus: 2, pearl: 2, mystery: 3, trident: 1, wild: 1 };
const OCEAN_FREE = { rj: 5, rq: 5, rk: 4, ra: 4, fish: 4, seahorse: 3, octopus: 2, pearl: 1, mystery: 5, trident: 1 };
const OCEAN_FREE_MID = { rj: 5, rq: 5, rk: 4, ra: 4, fish: 3, seahorse: 3, octopus: 2, pearl: 2, mystery: 5, trident: 1 };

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
      cherry: { 3: 3, 4: 5, 5: 15 },
      lemon: { 3: 4, 4: 10, 5: 30 },
      bell: { 3: 7, 4: 25, 5: 90 },
      star: { 3: 12, 4: 40, 5: 150 },
      diamond: { 3: 19, 4: 60, 5: 225 },
      seven: { 3: 35, 4: 140, 5: 875 },
      wild: { 3: 50, 4: 275, 5: 2300 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [FORTUNE_BASE_EDGE, FORTUNE_BASE, FORTUNE_BASE, FORTUNE_BASE, FORTUNE_BASE_EDGE],
    free: [FORTUNE_FREE_EDGE, FORTUNE_FREE, FORTUNE_FREE, FORTUNE_FREE, FORTUNE_FREE_EDGE],
    jackpot: [['seven', 5], ['wild', 5]],
    seed: 7919,
    rtp: 0.96454,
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
      r10: { 3: 4, 4: 15, 5: 50 },
      rj: { 3: 5, 4: 17, 5: 60 },
      rq: { 3: 6, 4: 20, 5: 70 },
      rk: { 3: 8, 4: 25, 5: 100 },
      ra: { 3: 10, 4: 30, 5: 120 },
      anchor: { 3: 19, 4: 60, 5: 260 },
      compass: { 3: 30, 4: 120, 5: 500 },
      skull: { 3: 50, 4: 250, 5: 1250 },
      chest: { 3: 120, 4: 625, 5: 6250 },
    },
    scatterPays: { 3: 2, 4: 15, 5: 150 },
    base: [PIRATES_BASE, PIRATES_BASE, PIRATES_BASE_MID, PIRATES_BASE_EDGE, PIRATES_BASE_EDGE],
    free: [PIRATES_FREE, PIRATES_FREE, PIRATES_FREE_MID, PIRATES_FREE_EDGE, PIRATES_FREE_EDGE],
    expandMin: 3,
    specials: ['r10', 'rj', 'rq', 'rk', 'ra', 'anchor', 'compass', 'skull', 'chest'],
    jackpot: [['chest', 5]],
    seed: 3,
    rtp: 0.96398,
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
      topaz: { 3: 1, 4: 2, 5: 6 },
      amethyst: { 3: 1, 4: 2, 5: 6 },
      emerald: { 3: 1, 4: 3, 5: 12 },
      sapphire: { 3: 2, 4: 5, 5: 14 },
      ruby: { 3: 3, 4: 9, 5: 35 },
      goldbar: { 3: 6, 4: 17, 5: 70 },
      diamond: { 3: 14, 4: 60, 5: 280 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [GEMS_BASE, GEMS_BASE_MID, GEMS_BASE_MID, GEMS_BASE_MID, GEMS_BASE],
    free: [GEMS_FREE, GEMS_FREE_MID, GEMS_FREE_MID, GEMS_FREE_MID, GEMS_FREE],
    jackpot: [['diamond', 5]],
    seed: 1326,
    rtp: 0.96442,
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
      cherry: { 3: 6 },
      lemon: { 3: 13 },
      bell: { 3: 28 },
      bar: { 3: 65 },
      seven: { 3: 225 },
    },
    scatterPays: { 3: 2 },
    base: same(3, NEON_BASE),
    free: [NEON_FREE, NEON_FREE_MID, NEON_FREE],
    jackpot: [['seven', 3]],
    seed: 32452843,
    rtp: 0.96435,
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
      planet1: { 5: 7, 6: 11, 7: 20, 8: 45, 9: 90, 10: 170 },
      planet2: { 5: 7, 6: 11, 7: 20, 8: 45, 9: 90, 10: 170 },
      planet3: { 5: 11, 6: 20, 7: 45, 8: 90, 9: 180 },
      ringplanet: { 5: 17, 6: 40, 7: 90, 8: 225 },
      comet: { 5: 35, 6: 80, 7: 170 },
      rocket: { 4: 30, 5: 110 },
      ufo: { 4: 60, 5: 275 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [SPACE_EDGE, SPACE_SIDE, SPACE_MID, SPACE_SIDE, SPACE_EDGE],
    free: [{ ...SPACE_EDGE, sm2: 1 }, { ...SPACE_SIDE, sm2: 2, sm5: 1 }, { ...SPACE_MID, sm2: 1, sm10: 1 }, { ...SPACE_SIDE, sm2: 1, sm3: 1, sm5: 1 }, { ...SPACE_EDGE, sm2: 1 }],
    jackpot: [['ufo', 5]],
    seed: 5651,
    rtp: 0.96503,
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
      r10: { 3: 5, 4: 17, 5: 60 },
      rj: { 3: 5, 4: 17, 5: 60 },
      rq: { 3: 6, 4: 20, 5: 80 },
      rk: { 3: 6, 4: 20, 5: 80 },
      ra: { 3: 8, 4: 25, 5: 100 },
      cactus: { 3: 16, 4: 50, 5: 190 },
      hat: { 3: 25, 4: 80, 5: 350 },
      horseshoe: { 3: 30, 4: 120, 5: 525 },
      nugget: { 3: 80, 4: 325, 5: 1950 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [WEST_BASE, WEST_BASE_SIDE, WEST_BASE_MID, WEST_BASE_SIDE, WEST_BASE],
    free: [WEST_FREE, WEST_FREE_SIDE, WEST_FREE_MID, WEST_FREE_SIDE, WEST_FREE],
    jackpot: [['nugget', 5]],
    seed: 57,
    rtp: 0.96558,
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
      rj: { 3: 6, 4: 16, 5: 50 },
      rq: { 3: 6, 4: 16, 5: 50 },
      rk: { 3: 9, 4: 25, 5: 90 },
      ra: { 3: 9, 4: 25, 5: 90 },
      fish: { 3: 16, 4: 50, 5: 200 },
      seahorse: { 3: 25, 4: 110, 5: 425 },
      octopus: { 3: 50, 4: 200, 5: 875 },
      pearl: { 3: 110, 4: 525, 5: 3200 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [OCEAN_BASE, OCEAN_BASE_SIDE, OCEAN_BASE_MID, OCEAN_BASE_SIDE, OCEAN_BASE],
    free: [OCEAN_FREE, OCEAN_FREE_MID, OCEAN_FREE_MID, OCEAN_FREE_MID, OCEAN_FREE],
    jackpot: [['pearl', 5]],
    seed: 77,
    rtp: 0.96533,
  },
};

export const MACHINE_ORDER = ['fortune', 'pirates', 'gems', 'neon', 'space', 'west', 'ocean'];

/** Automaten, die der Server für Duelle annimmt. */
export const DUEL_MACHINES = ['fortune', 'pirates', 'gems', 'neon'];
