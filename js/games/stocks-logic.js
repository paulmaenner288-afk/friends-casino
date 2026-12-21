// Börse: Steigt der Kurs oder fällt er? Vor dem Start wird die Richtung fair ausgelost
// (50 : 50, Krypto-Zufall). Der Kursverlauf wird danach passend erzeugt und zeigt sie nur.
// Richtiger Tipp zahlt 1,94× → Auszahlungsquote 97 %, egal welche Aktie oder Laufzeit.

import { randInt, random } from '../rng.js';

export const MULT = 1.94;
export const WIN_CHANCE = 0.5;
export const RTP = MULT * WIN_CHANCE;
export const DURATIONS = [10, 30, 60];
/** Ein neuer Kurs alle 250 ms (4 pro Sekunde). */
export const TICK_MS = 250;
export const TICKS_PER_SEC = 1000 / TICK_MS;
/** Kurse vor dem Start (Vorlauf im Chart): 45 Sekunden. */
export const HISTORY_TICKS = 45 * TICKS_PER_SEC;

// Ausgedachte Firmen. vol = typische Schwankung pro Kurs (log), jump = Chance auf eine Nachricht pro Kurs.
export const STOCKS = [
  { id: 'neon', sym: 'NEON', name: 'NeonTech', icon: '💡', price: 184.2, vol: 0.0011, jump: 0.006, color: '#ff2bd6' },
  { id: 'rkt', sym: 'RKT', name: 'Raketen-Raumfahrt', icon: '🚀', price: 62.8, vol: 0.0019, jump: 0.009, color: '#2de2e6' },
  { id: 'gold', sym: 'GLD', name: 'Goldgrube AG', icon: '🪙', price: 1240, vol: 0.0006, jump: 0.004, color: '#ffd23f' },
  { id: 'kafe', sym: 'KAFE', name: 'Kaffee & Kuchen', icon: '☕', price: 23.45, vol: 0.0009, jump: 0.005, color: '#ff7a18' },
  { id: 'pxl', sym: 'PXL', name: 'Pixel Games', icon: '🎮', price: 97.1, vol: 0.0015, jump: 0.008, color: '#39ff88' },
];
export const stockById = (id) => STOCKS.find((s) => s.id === id) || STOCKS[0];

const NEWS_UP = ['meldet Rekordumsatz', 'gewinnt Großauftrag', 'übertrifft die Erwartungen', 'kündigt neues Produkt an', 'Analysten raten zum Kauf', 'Chefin kauft eigene Aktien'];
const NEWS_DOWN = ['senkt die Prognose', 'Lieferprobleme gemeldet', 'Analysten raten zum Verkauf', 'verliert wichtigen Kunden', 'Gewinnwarnung!', 'Großaktionär verkauft'];

export const round2 = (x) => Math.round(x * 100) / 100;

/** Standard-Normalverteilung (Box-Muller). */
export function gauss(rnd = random) {
  let u = 0;
  while (u === 0) u = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}

/**
 * Marktzustand einer Aktie: Trend-Phasen, Schwankung und Nachrichten-Sprünge.
 * step() → { p, news? } – nächster Kurs. Nur für die Optik, entscheidet nichts.
 */
export function market(stock, price = stock.price, rnd = random) {
  const m = { stock, p: price, trend: 0, left: 0 };
  m.step = () => {
    if (m.left <= 0) {
      // Neue Phase: leichter Auf- oder Abwärtstrend für 3–12 Sekunden.
      m.trend = gauss(rnd) * stock.vol * 0.35;
      m.left = (3 + Math.floor(rnd() * 10)) * TICKS_PER_SEC;
    }
    m.left--;
    let r = m.trend + gauss(rnd) * stock.vol;
    let news = null;
    if (rnd() < stock.jump) {
      const up = rnd() < 0.5;
      r += (up ? 1 : -1) * stock.vol * (4 + rnd() * 5);
      news = newsText(stock, up, rnd);
    }
    // Sanft zurück zum Startpreis ziehen, damit Kurse nicht weglaufen.
    r -= Math.log(m.p / stock.price) * 0.002;
    m.p = Math.max(0.5, m.p * Math.exp(r));
    return { p: m.p, news };
  };
  return m;
}

export function newsText(stock, up, rnd = random) {
  const list = up ? NEWS_UP : NEWS_DOWN;
  return { up, text: `${stock.name} ${list[Math.floor(rnd() * list.length)]}` };
}

/** Vorlauf: n Kurse, die bei `price` enden. */
export function history(stock, n = HISTORY_TICKS, price = stock.price, rnd = random) {
  const m = market(stock, price, rnd);
  const out = [];
  for (let i = 0; i < n; i++) out.push(m.step().p);
  // So verschieben, dass der letzte Kurs genau `price` ist.
  const k = price / out[out.length - 1];
  return out.map((p) => p * k);
}

/** Kleinste Bewegung, damit Einstieg und Schluss auf 2 Stellen sicher verschieden sind. */
export const minMove = (price) => Math.max(0.0006, 0.06 / price);

/**
 * Eine Runde vorab auslosen.
 * → { up, entry, exit, ticks: [Kurs 0 … n], news: [{ i, up, text }] }
 * up wird zuerst fair gezogen (randInt). Danach entsteht ein Kursverlauf mit Trend,
 * Schwankung und Nachrichten, der per Brücke genau beim ausgelosten Schlusskurs endet.
 */
export function play(stock, seconds, entry = stock.price, { draw = randInt, rnd = random } = {}) {
  const up = draw(2) === 1;
  const n = Math.round(seconds * TICKS_PER_SEC);
  const p0 = round2(entry);
  // Freier Verlauf (log-Kurs relativ zum Einstieg).
  const m = market(stock, p0, rnd);
  const free = [0];
  const news = [];
  for (let i = 1; i <= n; i++) {
    const s = m.step();
    free.push(Math.log(s.p / p0));
    if (s.news) news.push({ i, ...s.news });
  }
  // Ziel: typische Bewegung für die Laufzeit, Vorzeichen = ausgeloste Richtung.
  const size = Math.max(minMove(p0), Math.abs(gauss(rnd)) * stock.vol * Math.sqrt(n) * 0.9 + minMove(p0) * 0.5);
  const target = (up ? 1 : -1) * size;
  const end = free[n];
  const ticks = free.map((x, i) => p0 * Math.exp(x - (i / n) * (end - target)));
  ticks[0] = p0;
  const exit = round2(ticks[n]);
  ticks[n] = exit;
  return { up, entry: p0, exit, ticks, news, seconds };
}

/** Gewinnt der Tipp? tip: 'up' | 'down' */
export const wins = (tip, res) => (tip === 'up' ? res.exit > res.entry : res.exit < res.entry);

/** Veränderung in Prozent. */
export const changePct = (from, to) => ((to - from) / from) * 100;

/** Kurse zu Kerzen bündeln: je `per` Kurse eine Kerze { o, h, l, c }. */
export function candles(prices, per, start = 0) {
  const out = [];
  for (let i = start; i < prices.length; i += per) {
    const prev = i > 0 ? prices[i - 1] : prices[i];
    const part = prices.slice(i, i + per);
    const o = prev;
    const c = part[part.length - 1];
    out.push({ o, c, h: Math.max(o, ...part), l: Math.min(o, ...part), i });
  }
  return out;
}

/** Schöne Achsen-Schritte (1, 2, 2,5, 5 × 10^k) für eine Spanne. */
export function niceStep(span, count = 5) {
  const raw = span / Math.max(1, count);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const f of [1, 2, 2.5, 5, 10]) if (f * pow >= raw) return f * pow;
  return 10 * pow;
}
