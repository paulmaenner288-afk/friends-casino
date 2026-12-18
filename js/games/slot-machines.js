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
};

const same = (n, counts) => Array.from({ length: n }, () => ({ ...counts }));
const without = (counts, sym) => { const c = { ...counts }; delete c[sym]; return c; };

// Friends Fortune: Walze 1 und 5 mit nur einem Wild; in den Freispielen Klee nur auf Walze 2–4.
const FORTUNE = { cherry: 7, lemon: 7, bell: 6, star: 5, diamond: 3, seven: 2, wild: 2, clover: 1 };
const FORTUNE_EDGE = { ...FORTUNE, cherry: 8, wild: 1 };
// Piratenschatz: Walze 4 und 5 mit nur einer Truhe.
const PIRATES = { r10: 5, rj: 5, rq: 4, rk: 4, ra: 4, anchor: 3, compass: 3, skull: 2, chest: 2, map: 1 };
const PIRATES_EDGE = { ...PIRATES, chest: 1, ra: 5 };
// Juwelen-Wege: Kronen nur auf Walze 2–4.
const GEMS = { topaz: 6, amethyst: 6, emerald: 5, sapphire: 5, ruby: 4, goldbar: 3, diamond: 2, orb: 1 };
// Neon 777: in den Freispielen Münzen; die ×5-Münze nur auf der mittleren Walze.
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
      cherry: { 3: 4, 4: 10, 5: 30 },
      lemon: { 3: 4, 4: 12, 5: 40 },
      bell: { 3: 6, 4: 18, 5: 60 },
      star: { 3: 10, 4: 30, 5: 100 },
      diamond: { 3: 20, 4: 70, 5: 250 },
      seven: { 3: 40, 4: 150, 5: 1000 },
      wild: { 3: 60, 4: 300, 5: 2500 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [FORTUNE_EDGE, FORTUNE, FORTUNE, FORTUNE, FORTUNE_EDGE],
    free: [without(FORTUNE, 'clover'), FORTUNE, FORTUNE, FORTUNE, without(FORTUNE, 'clover')],
    jackpot: [['seven', 5], ['wild', 5]],
    seed: 7919,
    rtp: 0.96510,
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
      r10: { 3: 5, 4: 20, 5: 75 },
      rj: { 3: 5, 4: 20, 5: 75 },
      rq: { 3: 5, 4: 25, 5: 100 },
      rk: { 3: 6, 4: 30, 5: 125 },
      ra: { 3: 6, 4: 35, 5: 150 },
      anchor: { 3: 20, 4: 75, 5: 300 },
      compass: { 3: 25, 4: 100, 5: 500 },
      skull: { 2: 4, 3: 40, 4: 250, 5: 1200 },
      chest: { 2: 6, 3: 100, 4: 600, 5: 4000 },
    },
    scatterPays: { 3: 2, 4: 15, 5: 150 },
    base: [PIRATES, PIRATES, PIRATES, PIRATES_EDGE, PIRATES_EDGE],
    free: [PIRATES, PIRATES, PIRATES, PIRATES_EDGE, PIRATES_EDGE],
    expandMin: 3,
    specials: ['r10', 'rj', 'rq', 'rk', 'ra', 'anchor', 'compass', 'skull', 'chest'],
    jackpot: [['chest', 5]],
    seed: 104729,
    rtp: 0.96079,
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
      topaz: { 3: 1, 4: 3, 5: 8 },
      amethyst: { 3: 1, 4: 3, 5: 8 },
      emerald: { 3: 1, 4: 4, 5: 12 },
      sapphire: { 3: 2, 4: 4, 5: 12 },
      ruby: { 3: 3, 4: 10, 5: 30 },
      goldbar: { 3: 5, 4: 15, 5: 60 },
      diamond: { 3: 10, 4: 40, 5: 200 },
    },
    scatterPays: { 3: 2, 4: 10, 5: 50 },
    base: [GEMS, { ...GEMS, crown: 2 }, { ...GEMS, crown: 2 }, { ...GEMS, crown: 2 }, GEMS],
    free: [GEMS, { ...GEMS, crown2: 1, crown3: 1 }, { ...GEMS, crown2: 1, crown3: 1 }, { ...GEMS, crown2: 1, crown3: 1 }, GEMS],
    jackpot: [['diamond', 5]],
    seed: 15485863,
    rtp: 0.95861,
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
      lemon: { 3: 12 },
      bell: { 3: 20 },
      bar: { 3: 40 },
      seven: { 3: 150 },
    },
    scatterPays: { 3: 2 },
    base: same(3, { cherry: 5, lemon: 4, bell: 3, bar: 2, seven: 1, star: 1 }),
    free: [NEON_FREE, NEON_FREE_MID, NEON_FREE],
    jackpot: [['seven', 3]],
    seed: 32452843,
    rtp: 0.96653,
  },
};

export const MACHINE_ORDER = ['fortune', 'pirates', 'gems', 'neon'];
