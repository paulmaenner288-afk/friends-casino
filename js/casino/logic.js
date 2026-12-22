// Mein Casino – Rechnen ohne Oberfläche und ohne Spielstand (getestet in tests/v200.js).
// Das Casino c ist ein kleines Objekt im Spielstand (S.casino):
//   n Name · o offene Abschnitte · i { id: [Stufe, Platz, Farbe] } · w Lichtfarbe je Abschnitt
//   t zuletzt gerechnet (ms) · k Einnahmen in der Kasse · x Einnahmen durch eigenes Spielen
//   d Tag und r gezählte Runden an diesem Tag · g Gäste bisher · e eingesammelt bisher · p Feier gesehen (Teil)

import { SECTIONS, COLORS, LIGHTS, BASE_HOURS, STAFF_HOURS, PLAY_MINUTES, PLAY_MIN, PLAY_ROUNDS } from './plan.js';

export { SECTIONS, COLORS, LIGHTS, TOTAL, BASE_HOURS, STAFF_HOURS, PLAY_MINUTES, PLAY_MIN, PLAY_ROUNDS } from './plan.js';

export const NAME_MAX = 20;
/** Plätze für Attraktionen je Abschnitt. */
export const SPOTS = 6;
const HOUR = 3600000;

// ---------------------------------------------------------------- Bauplan nachschlagen

/** Alle Dinge in fester Reihenfolge, mit Nummer ihres Abschnitts (s) und ihrer Vorgabe-Farbe (col im Bauplan oder reihum). */
export const THINGS = SECTIONS.flatMap((sec, s) => sec.things.map((t, k) => ({ ...t, s, col: t.col ?? (s * 3 + k * 5) % COLORS.length })));
const BY_ID = new Map(THINGS.map((t) => [t.id, t]));
export const thing = (id) => BY_ID.get(id) || null;
export const maxLevel = (id) => thing(id).cost.length;
export const thingsOf = (s) => THINGS.filter((t) => t.s === s);
const sum = (l) => l.reduce((x, y) => x + y, 0);

/** Preis eines ganzen Abschnitts (Eröffnung und alle Ausbauten). */
export const sectionCost = (s) => SECTIONS[s].price + sum(thingsOf(s).map((t) => sum(t.cost)));
/** Schritte eines Abschnitts: die Eröffnung (falls sie etwas kostet) und jede Stufe. */
export const sectionSteps = (s) => (SECTIONS[s].price > 0 ? 1 : 0) + sum(thingsOf(s).map((t) => t.cost.length));
/** Abschnitte eines Teils (1 = heute, 2 = später). */
export const partSections = (part = 1) => SECTIONS.map((sec, s) => [sec, s]).filter(([sec]) => sec.part === part).map(([, s]) => s);

// ---------------------------------------------------------------- Zustand

export const cleanCasinoName = (v) => String(v == null ? '' : v).replace(/[^\p{L}\p{N} _.\-!?&’'+]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();

export function newCasino(name, now = Date.now()) {
  return { n: cleanCasinoName(name), o: 1, i: {}, w: SECTIONS.map((_, s) => s % LIGHTS.length), t: now, k: 0, x: 0, d: '', r: 0, g: 0, e: 0, p: 0 };
}

const num = (v, max = 1e13) => (Number.isFinite(v) && v > 0 ? Math.min(max, v) : 0);
const int = (v, max) => Math.floor(num(v, max));

/** Casino aus einem Spielstand prüfen und reparieren. null = noch keins gegründet. */
export function cleanCasino(o, now = Date.now()) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const c = newCasino(o.n, now);
  if (!c.n) return null;
  c.o = Math.max(1, Math.min(SECTIONS.length, int(o.o)));
  const src = o.i && typeof o.i === 'object' ? o.i : {};
  const taken = SECTIONS.map(() => new Set());
  for (const t of THINGS) {
    const v = src[t.id];
    if (!Array.isArray(v) || t.s >= c.o) continue;
    const lv = Math.min(t.cost.length, int(v[0]));
    if (!lv) continue;
    let spot = 0;
    if (t.kind === 'item') {
      // Zwei Attraktionen auf demselben Platz: die zweite rückt auf den nächsten freien.
      spot = Number.isInteger(v[1]) && v[1] >= 0 && v[1] < SPOTS && !taken[t.s].has(v[1]) ? v[1] : firstFree(taken[t.s]);
      taken[t.s].add(spot);
    }
    c.i[t.id] = [lv, spot, Number.isInteger(v[2]) && COLORS[v[2]] ? v[2] : t.col];
  }
  const w = Array.isArray(o.w) ? o.w : [];
  c.w = c.w.map((def, s) => (Number.isInteger(w[s]) && LIGHTS[w[s]] ? w[s] : def));
  // Uhr ging vor (anderes Gerät)? Dann ab jetzt weiterrechnen, statt bis dahin stillzustehen.
  c.t = Number.isFinite(o.t) && o.t > 0 ? Math.min(o.t, now) : now;
  c.k = num(o.k);
  c.x = num(o.x);
  c.d = typeof o.d === 'string' ? o.d.slice(0, 10) : '';
  c.r = int(o.r);
  c.g = num(o.g);
  c.e = int(o.e);
  c.p = int(o.p, 9);
  return c;
}

const firstFree = (set) => { for (let k = 0; k < SPOTS; k++) if (!set.has(k)) return k; return 0; };

export const level = (c, id) => (c.i[id] ? c.i[id][0] : 0);
export const spotOf = (c, id) => (c.i[id] ? c.i[id][1] : -1);
export const colorOf = (c, id) => (c.i[id] ? c.i[id][2] : thing(id).col);
export const isOpen = (c, s) => s < c.o;
/** Attraktion auf einem Platz (oder null = frei). */
export const atSpot = (c, s, spot) => thingsOf(s).find((t) => t.kind === 'item' && c.i[t.id] && c.i[t.id][1] === spot) || null;
export const freeSpots = (c, s) => Array.from({ length: SPOTS }, (_, k) => k).filter((k) => !atSpot(c, s, k));

// ---------------------------------------------------------------- Einnahmen

/** Chips pro Stunde. */
export const hourRate = (c) => sum(THINGS.map((t) => (level(c, t.id) ? t.hour[level(c, t.id) - 1] : 0)));
export const staffCount = (c) => THINGS.filter((t) => t.kind === 'staff' && level(c, t.id)).length;
/** Nach so vielen Stunden ist die Kasse voll (mehr wird es dann nicht, weniger auch nicht). */
export const fullHours = (c) => BASE_HOURS + STAFF_HOURS * staffCount(c);
export const capacity = (c) => hourRate(c) * fullHours(c);
/** Gäste pro Stunde – nur fürs Auge und für die Zählung „Gäste bisher“. */
export const guestsHour = (c) => (hourRate(c) ? 2 + 2 * builtSteps(c) : 0);

/** Einnahmen bis jetzt in die Kasse legen. Läuft vor jeder Änderung am Casino. */
export function accrue(c, now = Date.now()) {
  const h = Math.max(0, now - c.t) / HOUR;
  const rate = hourRate(c);
  const cap = capacity(c);
  if (h > 0 && rate > 0 && c.k < cap) {
    const add = Math.min(cap - c.k, rate * h);
    c.k += add;
    c.g += (add / rate) * guestsHour(c);
  }
  c.t = Math.max(c.t, now);
  return c;
}

/** Was liegt gerade in der Kasse? (ändert nichts) → { chips, idle, extra, cap, full, part } */
export function till(c, now = Date.now()) {
  const rate = hourRate(c);
  const cap = capacity(c);
  const idle = Math.max(c.k, Math.min(cap, c.k + (rate * Math.max(0, now - c.t)) / HOUR));
  return { chips: Math.floor(idle + c.x), idle, extra: c.x, cap, full: cap > 0 && idle >= cap - 1e-6, part: cap > 0 ? Math.min(1, idle / cap) : 0 };
}

/** Kasse leeren. → Chips (ganze Zahl; der Bruchteil bleibt liegen) */
export function collect(c, now = Date.now()) {
  accrue(c, now);
  const all = c.k + c.x;
  const chips = Math.floor(all + 1e-9);
  c.k = Math.max(0, all - chips);
  c.x = 0;
  c.e += chips;
  return chips;
}

/** So viel bringt ein Gast, den eine eigene Runde anlockt. */
export const playGuest = (c) => (hourRate(c) ? Math.max(PLAY_MIN, (hourRate(c) * PLAY_MINUTES) / 60) : 0);
export const playLeft = (c, day) => Math.max(0, PLAY_ROUNDS - (c.d === day ? c.r : 0));

/** Eine eigene Runde (egal in welchem Spiel und mit welchem Einsatz) lockt einen Gast an. → Chips in der Kasse */
export function addRound(c, day) {
  if (c.d !== day) { c.d = day; c.r = 0; }
  const v = playGuest(c);
  if (!v || c.r >= PLAY_ROUNDS) return 0;
  c.r++;
  c.x += v;
  c.g += 1;
  return v;
}

// ---------------------------------------------------------------- Bauen

/** Preis der nächsten Stufe (null = schon fertig). */
export function nextCost(c, id) {
  const t = thing(id);
  const lv = level(c, id);
  return lv < t.cost.length ? t.cost[lv] : null;
}
/** Wie viele Chips pro Stunde bringt die nächste Stufe zusätzlich? */
export function nextGain(c, id) {
  const t = thing(id);
  const lv = level(c, id);
  return lv < t.hour.length ? t.hour[lv] - (lv ? t.hour[lv - 1] : 0) : 0;
}
export const canBuild = (c, id) => !!thing(id) && isOpen(c, thing(id).s) && nextCost(c, id) != null;

/** Bauen oder ausbauen (ohne Bezahlen). → true, wenn sich etwas geändert hat */
export function build(c, id, { spot, color } = {}, now = Date.now()) {
  if (!canBuild(c, id)) return false;
  accrue(c, now);
  const t = thing(id);
  const has = c.i[id];
  if (has) { has[0]++; return true; }
  let place = 0;
  if (t.kind === 'item') {
    const free = freeSpots(c, t.s);
    if (!free.length) return false;
    place = free.includes(spot) ? spot : free[0];
  }
  c.i[id] = [1, place, COLORS[color] ? color : t.col];
  return true;
}

export const nextSection = (c) => (c.o < SECTIONS.length ? c.o : -1);
export function openNext(c, now = Date.now()) {
  if (nextSection(c) < 0) return false;
  accrue(c, now);
  c.o++;
  return true;
}

/** Umstellen: Attraktion auf einen anderen Platz; steht dort schon eine, tauschen beide. */
export function move(c, id, spot) {
  const t = thing(id);
  if (!t || t.kind !== 'item' || !c.i[id] || !(spot >= 0 && spot < SPOTS) || c.i[id][1] === spot) return false;
  const other = atSpot(c, t.s, spot);
  if (other) c.i[other.id][1] = c.i[id][1];
  c.i[id][1] = spot;
  return true;
}
export function paint(c, id, color) {
  if (!c.i[id] || !COLORS[color] || c.i[id][2] === color) return false;
  c.i[id][2] = color;
  return true;
}
export function light(c, s, color) {
  if (!isOpen(c, s) || !LIGHTS[color] || c.w[s] === color) return false;
  c.w[s] = color;
  return true;
}

/** Alles, was in einem offenen Abschnitt noch fehlt. → { cost, steps, list: [id …] } (id je fehlender Stufe) */
export function restOf(c, s) {
  const list = [];
  let cost = 0;
  if (isOpen(c, s)) {
    for (const t of thingsOf(s)) for (let l = level(c, t.id); l < t.cost.length; l++) { list.push(t.id); cost += t.cost[l]; }
  }
  return { cost, steps: list.length, list };
}

// ---------------------------------------------------------------- Fortschritt

/** Fertige Schritte (jede Stufe und jede Eröffnung, die etwas kostet, zählt einen). */
export const builtSteps = (c, sections = SECTIONS.map((_, s) => s)) => sum(sections.map((s) => (isOpen(c, s) && SECTIONS[s].price > 0 ? 1 : 0) + sum(thingsOf(s).map((t) => level(c, t.id)))));
export const sectionDone = (c, s) => isOpen(c, s) && thingsOf(s).every((t) => level(c, t.id) === t.cost.length);

/** Fortschritt eines Teils. → { done, all, pct } – 100 % erst, wenn wirklich alles steht. */
export function progress(c, part = 1) {
  const secs = partSections(part);
  const all = sum(secs.map(sectionSteps));
  const done = c ? builtSteps(c, secs) : 0;
  return { done, all, pct: done >= all ? 100 : Math.floor((done / all) * 100) };
}
export const partDone = (c, part = 1) => !!c && partSections(part).length > 0 && partSections(part).every((s) => sectionDone(c, s));

/** Casino-Wert: alles, was hineingesteckt wurde (nach heutigen Preisen). */
export const value = (c) => (c ? sum(SECTIONS.map((sec, s) => (isOpen(c, s) ? sec.price : 0))) + sum(THINGS.map((t) => sum(t.cost.slice(0, level(c, t.id))))) : 0);

/** Der nächste günstigste Ausbau (Einzelstück oder Stufe) in den offenen Abschnitten. → { id, cost, gain, level } oder null */
export function nextBuild(c) {
  let best = null;
  for (const t of THINGS) {
    if (!canBuild(c, t.id)) continue;
    const cost = nextCost(c, t.id);
    if (!best || cost < best.cost) best = { id: t.id, cost, gain: nextGain(c, t.id), level: level(c, t.id) + 1 };
  }
  return best;
}

// ---------------------------------------------------------------- Für Besuche: kurze Zeichenkette

const D36 = '0123456789abcdefghijklmnopqrstuvwxyz';
/** Aufbau als Text: Version, offene Abschnitte, Lichtfarben, dann je Ding Stufe+Farbe und bei Attraktionen der Platz. */
export function encode(c) {
  if (!c) return '';
  const ch = (n) => D36[n] || '0';
  return `1${ch(c.o)}${SECTIONS.map((_, s) => ch(c.w[s])).join('')}${THINGS.map((t) => {
    const v = c.i[t.id];
    if (!v) return t.kind === 'item' ? '00' : '0';
    // Stufe (1–3) und Farbe (0–7) passen in ein Zeichen: 1 + Farbe + 8 × (Stufe − 1)
    return ch(1 + v[2] + COLORS.length * (v[0] - 1)) + (t.kind === 'item' ? ch(v[1]) : '');
  }).join('')}`;
}
/** Umkehrung von encode (fremde Daten: alles wird geprüft). → Casino oder null */
export function decode(name, text) {
  if (typeof text !== 'string' || text[0] !== '1') return null;
  let at = 1;
  const read = () => { const n = D36.indexOf(text[at++] || '0'); return n < 0 ? 0 : n; };
  const o = { n: cleanCasinoName(name) || 'Casino', o: read(), w: SECTIONS.map(() => read()), i: {} };
  for (const t of THINGS) {
    const v = read();
    const spot = t.kind === 'item' ? read() : 0;
    if (v > 0) o.i[t.id] = [Math.floor((v - 1) / COLORS.length) + 1, spot, (v - 1) % COLORS.length];
  }
  return cleanCasino(o);
}
