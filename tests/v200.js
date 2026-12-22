// Tests für Version 2.0: Minigames (Quoten), Mein Casino (Preise, Einnahmen, Käufe, alte Stände, Besuche), Neuigkeiten.
// Alles mit Spielstand läuft nur im Terminal, damit im Browser nie ein echter Stand angefasst wird.

import * as L from '../js/casino/logic.js';
import * as MC from '../js/casino/state.js';
import * as st from '../js/state.js';
import { hasArt, dekoArt, itemArt, staffArt, thumbArt, guestArt, LOOKS } from '../js/casino/art.js';
import { ACHIEVEMENTS, checkAchievements } from '../js/achievements.js';
import { NEWS, LATEST, newSince } from '../js/news-data.js';
import { HOWTO } from '../js/howto-data.js';
import { INFO } from '../js/games/catalog.js';
import * as penalty from '../js/games/penalty-logic.js';
import * as safe from '../js/games/safe-logic.js';
import * as balloon from '../js/games/balloon-logic.js';
import * as diver from '../js/games/diver-logic.js';
import * as wires from '../js/games/wires-logic.js';
import * as fishing from '../js/games/fishing-logic.js';
import * as chicken from '../js/games/chicken-logic.js';

const H = 3600000;
const T0 = 1800000000000;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const steps = (n) => Array.from({ length: n }, (_, k) => k + 1);
/** Casino mit allem in den ersten n Abschnitten. */
function full(n = L.SECTIONS.length, now = T0) {
  const c = L.newCasino('Testhaus', now);
  while (c.o < n) L.openNext(c, now);
  for (const t of L.THINGS) if (t.s < n) t.cost.forEach(() => L.build(c, t.id, {}, now));
  return c;
}

export function v200Tests(t) {
  minigames(t);
  plan(t);
  income(t);
  building(t);
  saves(t);
  visits(t);
  news(t);
  if (typeof print !== 'function' || typeof window !== 'undefined') return;
  bookings(t);
}

// ---------------------------------------------------------------- Minigames
function minigames(t) {
  const ok = (l) => l.every((q) => q <= 0.96 + 1e-9 && q > 0.95);
  const show = (l) => `${(Math.min(...l) * 100).toFixed(2)}–${(Math.max(...l) * 100).toFixed(2)} %`;
  const pen = Object.keys(penalty.LEVELS).flatMap((lv) => steps(penalty.GOALS).map((k) => penalty.multiplier(lv, k) * penalty.chance(lv) ** k));
  t('Elfmeter: Quote nach jedem Treffer 95–96 %', ok(pen), show(pen));
  const saf = Object.keys(safe.LEVELS).flatMap((lv) => steps(safe.DOORS).map((k) => safe.multiplier(lv, k) * safe.chance(lv) ** k));
  t('Tresorknacker: Quote nach jeder Tür 95–96 %', ok(saf), show(saf));
  const bal = steps(balloon.TOP).map((k) => balloon.multiplier(k) * balloon.survive(k));
  t('Ballon: Quote bei jedem Pumpstoß genau 96 %', bal.every((q) => near(q, 0.96, 1e-9)));
  const div = steps(diver.BOTTOM).map((k) => diver.exactRtp(k));
  t('Schatztaucher: Quote in jeder Tiefe 95–96 %', ok(div), show(div));
  const wir = Object.keys(wires.LEVELS).flatMap((lv) => steps(wires.safeWires(lv)).map((k) => wires.multiplier(lv, k) * wires.survive(lv, k)));
  t('Drähte: Quote nach jedem Schnitt 95–96 %', ok(wir), show(wir));
  t('Angeln: Quote an jeder Stelle genau 96 %', Object.keys(fishing.SPOTS).every((s) => near(fishing.rtp(s), 0.96, 1e-9)));
  const chi = Object.keys(chicken.LEVELS).flatMap((lv) => steps(chicken.LANES).map((k) => chicken.multiplier(lv, k) * chicken.survive(lv) ** k));
  t('Hühnerstraße: Quote unverändert 97 %', chi.every((q) => q <= 0.97 + 1e-9 && q > 0.955), show(chi));

  // Der Ausgang steht vorher fest: Stichproben der ausgelosten Pläne passen zu den Chancen.
  const N = 24000;
  const share = (n, hit) => { let k = 0; for (let i = 0; i < n; i++) if (hit(i)) k++; return k / n; };
  t('Elfmeter: ausgeloste Paraden passen zur Chance', Object.keys(penalty.LEVELS).every((lv) => penalty.plan(lv).length === penalty.GOALS && Math.abs(share(N, (i) => !penalty.dive(lv).includes(i % penalty.ZONES)) - penalty.chance(lv)) < 0.02));
  t('Tresorknacker: jedes Rad gleich oft richtig', Object.keys(safe.LEVELS).every((lv) => { const n = Array(safe.LEVELS[lv].wheels).fill(0); for (let i = 0; i < N / 5; i++) safe.plan(lv).forEach((w) => { n[w]++; }); return n.every((x) => Math.abs(x / N - 1 / n.length) < 0.02); }));
  t('Ballon: platzt so oft wie berechnet', [1, 7, 20].every((k) => { const p = share(N, () => balloon.popAt() > k); return Math.abs(p - balloon.survive(k)) < 0.02; }));
  t('Drähte: genau so viele heiße Drähte wie angesagt', Object.keys(wires.LEVELS).every((lv) => { for (let i = 0; i < 200; i++) if (wires.plan(lv).size !== wires.LEVELS[lv].live) return false; return true; }));
  t('Minigames: Kategorie, Erklärung und Regeln für alle sieben', Object.entries(st.GAMES).filter(([, g]) => g.cat === 'mini').map(([k]) => k).sort().join() === 'balloon,chicken,diver,fishing,penalty,safe,wires' && ['penalty', 'safe', 'balloon', 'diver', 'wires', 'fishing', 'chicken'].every((k) => HOWTO[k] && INFO[k] && /%/.test(INFO[k].rtp)));
}

// ---------------------------------------------------------------- Bauplan
function plan(t) {
  const part = L.partSections(1);
  const all = part.reduce((s, k) => s + L.sectionCost(k), 0);
  t('Mein Casino: Teil 1 kostet genau 10.000.000 Chips', all === 10000000 && L.TOTAL === all, all);
  t('Mein Casino: fünf Abschnitte in der richtigen Reihenfolge', part.length === 5 && L.SECTIONS.slice(0, 5).map((s) => s.id).join() === 'hof,neon,salon,show,dach' && L.SECTIONS[0].price === 0);
  t('Mein Casino: jeder Abschnitt teurer als der vorige', part.every((k) => !k || (L.sectionCost(k) > L.sectionCost(k - 1) && L.SECTIONS[k].price > L.SECTIONS[k - 1].price)));
  t('Mein Casino: Preise und Einnahmen steigen mit jeder Stufe', L.THINGS.every((x) => x.cost.length === x.hour.length && x.cost.every((c, i) => Number.isInteger(c) && c > 0 && (!i || c > x.cost[i - 1])) && x.hour.every((h, i) => h >= 0 && (!i || h > x.hour[i - 1]))));
  t('Mein Casino: je Abschnitt sechs Attraktionen, Deko und Personal', part.every((k) => L.thingsOf(k).filter((x) => x.kind === 'item').length === L.SPOTS && L.thingsOf(k).filter((x) => x.kind === 'deko').length === 3 && L.thingsOf(k).filter((x) => x.kind === 'staff').length === 1));
  t('Mein Casino: Namen im Bauplan sind eindeutig', new Set(L.THINGS.map((x) => x.id)).size === L.THINGS.length && L.THINGS.every((x) => /^[a-z]{2,16}$/.test(x.id) && x.name && x.text));
  const drawn = L.THINGS.every((x) => (x.kind === 'item' ? hasArt(x.id) && new Set([1, 2, 3].map((lv) => itemArt(x.id, lv))).size === 3 : x.kind === 'staff' ? staffArt(x.id).length > 200 : dekoArt(x.id).length > 60 || thumbArt(x).length > 60));
  t('Mein Casino: jede Stufe hat ihre eigene Zeichnung', drawn);
  t('Mein Casino: Zeichnungen ohne Lücken', L.THINGS.every((x) => [1, 2, 3].every((lv) => !/undefined|NaN|\[object/.test(thumbArt(x, lv)))) && LOOKS.every((_, k) => !/undefined|NaN/.test(guestArt(k) + guestArt(k, true))));
  t('Mein Casino: alles gebaut = 100 % und voller Wert', L.progress(full()).pct === 100 && L.partDone(full()) && L.value(full()) === L.TOTAL);
}

// ---------------------------------------------------------------- Einnahmen
function income(t) {
  const c = L.newCasino('Haus', T0);
  t('Einnahmen: leeres Haus bringt nichts', L.hourRate(c) === 0 && L.till(c, T0 + 99 * H).chips === 0 && L.addRound(c, 'x') === 0);
  L.build(c, 'bandit', {}, T0);
  const rate = L.hourRate(c);
  t('Einnahmen: eine Stunde = Stundenertrag', rate === 60 && L.till(c, T0 + H).chips === 60 && L.till(c, T0 + H / 2).chips === 30);
  t('Einnahmen: Kasse voll nach 8 Stunden, danach geht nichts verloren', L.till(c, T0 + 8 * H).chips === 480 && L.till(c, T0 + 90 * 24 * H).chips === 480 && L.till(c, T0 + 8 * H).full && !L.till(c, T0 + 7 * H).full);
  t('Einnahmen: Uhr zurückgestellt nimmt nichts weg', L.till({ ...c, k: 100 }, T0 - 50 * H).chips === 100);
  const one = full(2);
  const many = full(2);
  L.accrue(one, T0 + 5 * H);
  for (let k = 1; k <= 500; k++) L.accrue(many, T0 + (5 * H * k) / 500);
  t('Einnahmen: oft oder selten nachrechnen ergibt dasselbe', near(one.k, many.k, 0.01), `${one.k.toFixed(3)} / ${many.k.toFixed(3)}`);
  const f = full();
  t('Einnahmen: jede eingestellte Person macht zwei Stunden mehr', L.staffCount(f) === 5 && L.fullHours(f) === 18 && L.capacity(f) === L.hourRate(f) * 18);
  const got = L.collect(f, T0 + 3.3 * H);
  t('Kasse leeren: genau einmal, der Rest bleibt', got === Math.floor(L.hourRate(f) * 3.3 + 1e-9) && L.collect(f, T0 + 3.3 * H) === 0 && f.k < 1 && f.e === got);
  t('Kasse leeren: danach sammelt sie weiter', L.till(f, T0 + 4.3 * H).chips >= L.hourRate(f) && L.till(f, T0 + 4.3 * H).chips <= L.hourRate(f) + 1);
  // Umbau mitten in der Zeit: Vorheriges zählt zum alten, Späteres zum neuen Ertrag
  const u = L.newCasino('Haus', T0);
  L.build(u, 'bandit', {}, T0);
  L.build(u, 'bandit', {}, T0 + 2 * H);
  t('Einnahmen: Ausbau zählt erst ab dem Ausbau', L.till(u, T0 + 3 * H).chips === 2 * 60 + 170);
  // Wer spielt, lockt Gäste an
  const g = full(1);
  const v = L.playGuest(g);
  let sum = 0;
  for (let k = 0; k < 130; k++) sum += L.addRound(g, '2027-01-01');
  t('Gäste durch Spielen: höchstens 100 Runden am Tag', near(v, L.hourRate(g) / 10) && near(sum, v * L.PLAY_ROUNDS) && L.playLeft(g, '2027-01-01') === 0 && L.playLeft(g, '2027-01-02') === 100);
  t('Gäste durch Spielen: füllen auch eine volle Kasse weiter', L.till(g, T0 + 999 * H).chips === Math.floor(L.capacity(g) + sum));
  const small = L.newCasino('Haus', T0); L.build(small, 'bandit', {}, T0);
  t('Gäste durch Spielen: mindestens 5 Chips', L.addRound(small, 'd') === Math.max(L.PLAY_MIN, 6));
}

// ---------------------------------------------------------------- Bauen, Umstellen, Farben
function building(t) {
  const c = L.newCasino('  Zur <b>Goldenen</b>  Kugel & Co. mit viel Platz ', T0);
  t('Name: gesäubert und höchstens 20 Zeichen', c.n.length <= 20 && !/[<>]/.test(c.n) && L.cleanCasinoName('   ') === '' && L.cleanCasinoName('<>') === '', c.n);
  t('Bauen: geschlossener Abschnitt geht nicht', !L.canBuild(c, 'fortune') && !L.build(c, 'fortune', {}, T0) && L.nextSection(c) === 1);
  L.build(c, 'flipper', { spot: 4, color: 2 }, T0);
  t('Bauen: Platz und Farbe wie ausgesucht', L.spotOf(c, 'flipper') === 4 && L.colorOf(c, 'flipper') === 2 && L.atSpot(c, 0, 4).id === 'flipper');
  L.build(c, 'jukebox', { spot: 4, color: 99 }, T0);
  t('Bauen: besetzter Platz → nächster freier, falsche Farbe → Vorgabe', L.spotOf(c, 'jukebox') === 0 && L.COLORS[L.colorOf(c, 'jukebox')] !== undefined);
  L.build(c, 'flipper', {}, T0); L.build(c, 'flipper', {}, T0);
  t('Bauen: nach Stufe 3 ist Schluss', L.level(c, 'flipper') === 3 && L.nextCost(c, 'flipper') === null && !L.build(c, 'flipper', {}, T0) && L.level(c, 'flipper') === 3);
  const rate = L.hourRate(c);
  const val = L.value(c);
  t('Umstellen: beide tauschen, kostet nichts', L.move(c, 'flipper', 0) && L.spotOf(c, 'flipper') === 0 && L.spotOf(c, 'jukebox') === 4 && L.hourRate(c) === rate && L.value(c) === val && !L.move(c, 'flipper', 0) && !L.move(c, 'flipper', 9));
  t('Farben: nur gültige', L.paint(c, 'flipper', 5) && !L.paint(c, 'flipper', 5) && !L.paint(c, 'flipper', 42) && !L.paint(c, 'kicker', 1) && L.light(c, 0, 3) && !L.light(c, 1, 2));
  const r = L.restOf(c, 0);
  t('Rest eines Abschnitts: Preis und Schritte stimmen', r.cost + L.value(c) === L.sectionCost(0) && r.steps + L.builtSteps(c) === L.sectionSteps(0) && L.restOf(c, 1).steps === 0);
  // Immer das Günstigste kaufen: jeder Schritt zählt, am Ende stimmen Summe und Prozent
  const b = L.newCasino('Weg', T0);
  let paid = 0;
  let n = 0;
  let last = -1;
  let up = true;
  for (;;) {
    const nb = L.nextBuild(b);
    if (nb) { paid += nb.cost; L.build(b, nb.id, {}, T0); } else if (L.nextSection(b) > 0) { paid += L.SECTIONS[L.nextSection(b)].price; L.openNext(b, T0); } else break;
    n++;
    const p = L.progress(b).pct;
    if (p < last || (p === 100) !== L.partDone(b)) up = false;
    last = p;
  }
  t('Weg bis zum Schluss: 114 Schritte, genau 10.000.000 Chips', n === L.progress(b).all && n === 114 && paid === L.TOTAL && L.value(b) === paid, `${n} / ${paid}`);
  t('Weg bis zum Schluss: Prozent steigen, 100 % erst am Ende', up && last === 100);
}

// ---------------------------------------------------------------- Alte und kaputte Spielstände
function saves(t) {
  const base = { id: 'testspieler01', token: 'x'.repeat(32), name: 'Test', chips: 4321 };
  const old = st.normalize({ ...base, stats: { rounds: { chicken: 12, slots: 3 }, c: { chickenCash: 2 }, wagered: 900, won: 700 } });
  t('Alter Stand (1.8): Chips und Statistik bleiben, noch kein Casino', old.casino === null && old.chips === 4321 && old.stats.rounds.chicken === 12 && old.stats.wagered === 900);
  t('Alter Stand: neue Spiele stehen auf 0', ['penalty', 'safe', 'balloon', 'diver', 'wires', 'fishing'].every((k) => !old.stats.rounds[k]));
  const c = full(3);
  c.k = 77.5; c.x = 3; c.g = 1200.4; c.e = 5000; c.p = 0;
  const n1 = st.normalize({ ...base, casino: JSON.parse(JSON.stringify(c)) });
  const n2 = st.normalize(JSON.parse(JSON.stringify(n1)));
  t('Casino im Spielstand: laden und speichern ändert nichts', JSON.stringify(n1.casino) === JSON.stringify(n2.casino) && L.value(n1.casino) === L.value(c) && n1.casino.k === 77.5 && n1.casino.e === 5000);
  const junk = [5, 'x', [], {}, { n: '' }, { n: '<>' }];
  t('Kaputter Stand: kein Casino statt Absturz', junk.every((j) => st.normalize({ ...base, casino: j }).casino === null));
  const bad = L.cleanCasino({ n: 'Haus', o: 99, w: ['a', 77, -1], i: { flipper: [9, 2, 50], jukebox: [2, 2, 1], kicker: ['x', 0, 0], gibtsnicht: [1, 1, 1], fortune: [-3, 0, 0], sofa: [1, 5, 1] }, k: -5, x: 'viel', t: 'gestern', r: NaN, g: -1, e: 1e99, p: 'ja' }, T0);
  t('Kaputter Stand: Casino repariert', bad.o === 5 && L.level(bad, 'flipper') === 3 && L.spotOf(bad, 'flipper') === 2 && L.spotOf(bad, 'jukebox') !== 2 && !bad.i.kicker && !bad.i.gibtsnicht && !bad.i.fortune && L.level(bad, 'sofa') === 1 && bad.k === 0 && bad.x === 0 && bad.t === T0 && bad.g === 0 && Number.isFinite(bad.e) && bad.p === 0 && bad.w.every((w) => L.LIGHTS[w]));
  const closed = L.cleanCasino({ n: 'Haus', o: 1, i: { fortune: [3, 0, 0], bandit: [1, 0, 0] } }, T0);
  t('Kaputter Stand: nichts in geschlossenen Abschnitten', !closed.i.fortune && L.level(closed, 'bandit') === 1);
  const future = L.cleanCasino({ n: 'Haus', o: 1, t: T0 + 50 * H, i: { bandit: [1, 0, 0] } }, T0);
  t('Uhr eines anderen Geräts ging vor: Einnahmen laufen trotzdem weiter', future.t === T0 && L.till(future, T0 + H).chips === 60);
}

// ---------------------------------------------------------------- Besuche
function visits(t) {
  const RE = /^[0-9a-z]{1,200}$/;
  let same = true;
  let max = 0;
  for (let r = 0; r < 200; r++) {
    const c = L.newCasino(`Haus ${r}`, T0);
    let s = r * 7919 + 1;
    const rnd = (n) => { s = (s * 16807) % 2147483647; return s % n; };
    while (c.o < 1 + (r % 5)) L.openNext(c, T0);
    for (const x of L.THINGS) if (x.s < c.o) x.cost.forEach(() => { if (rnd(3)) L.build(c, x.id, { spot: rnd(6), color: rnd(8) }, T0); });
    c.w = c.w.map(() => rnd(L.LIGHTS.length));
    const code = L.encode(c);
    const d = L.decode(c.n, code);
    max = Math.max(max, code.length);
    if (!RE.test(code) || !d || JSON.stringify([d.n, d.o, d.i, d.w]) !== JSON.stringify([c.n, c.o, c.i, c.w])) same = false;
  }
  t('Besuch: Aufbau kommt genau so an', same, `${max} Zeichen`);
  const hostile = ['', '0', '2', '1', '1zzzzzz', `1${'z'.repeat(400)}`, '1<script>', '1ÄÖÜ', null, 5, {}, '15'];
  t('Besuch: fremde Texte machen nichts kaputt', hostile.every((h) => { const d = L.decode('<img src=x>', h); return d === null || (d.n && !/[<>]/.test(d.n) && d.o >= 1 && d.o <= 5 && Number.isFinite(L.value(d)) && L.value(d) <= L.TOTAL); }));
  t('Besuch: ohne Casino keine Daten', L.encode(null) === '' && L.decode('x', undefined) === null);
}

// ---------------------------------------------------------------- Entdecken
function news(t) {
  const PAGES = ['', 'lobby', 'meincasino', 'rangliste', 'freunde', 'profil', 'regeln', 'entdecken', ...Object.values(st.GAMES).map((g) => g.path)];
  const items = NEWS.flatMap((n) => n.items);
  t('Neuigkeiten: jeder Eintrag vollständig und mit Ziel', items.every((i) => i.icon && i.title && i.text && i.cta && PAGES.includes(i.to.split('/')[0])));
  t('Neuigkeiten: Kategorien in Adressen gibt es', items.filter((i) => i.to.startsWith('lobby/')).every((i) => ['all', 'tour'].includes(i.to.slice(6)) || st.CATEGORIES[i.to.slice(6)]));
  t('Neuigkeiten: neueste zuerst, kurz gehalten', NEWS.every((n, i) => /^\d{4}-\d\d-\d\d$/.test(n.date) && (!i || (parseFloat(n.v) < parseFloat(NEWS[i - 1].v) && n.date <= NEWS[i - 1].date))) && items.every((i) => i.text.length <= 130));
  t('Neuigkeiten: Punkt nur, bis man geschaut hat', newSince(LATEST).length === 0 && newSince(null).join() === LATEST && newSince('1.7').join() === '2.0,1.8' && newSince('0.1').join() === LATEST);
  t('Abzeichen: höchstens 100 (so viele zählt der Server)', ACHIEVEMENTS.length <= 100 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === ACHIEVEMENTS.length, ACHIEVEMENTS.length);
}

// ---------------------------------------------------------------- Buchungen mit echtem Spielstand (nur Terminal)
function bookings(t) {
  const KEY = 'friendsCasino.v1';
  const disk = () => JSON.parse(localStorage.getItem(KEY));
  // Jede Buchung darf nur EINMAL speichern: Chips und Casino stehen dann immer zusammen auf der Platte.
  const real = localStorage.setItem;
  let writes = [];
  localStorage.setItem = function setItem(k, v) { if (k === KEY) writes.push(JSON.parse(v)); return real.call(this, k, v); };
  const booked = (fn) => { writes = []; const r = fn(); return { r, writes }; };

  st.register('Bautester', st.COLORS[1]);
  t('Gründen: kostet nichts und geht nur einmal', MC.casino() === null && MC.found('Testpalast') && st.chips() === 10000 && !MC.found('Zweites') && MC.casino().n === 'Testpalast');
  const today0 = st.summary().today;
  const a = booked(() => MC.buy('bandit', { spot: 2, color: 1 }));
  t('Kaufen: Chips weg und Bandit da, in einem Speichervorgang', a.r.cost === 500 && st.chips() === 9500 && a.writes.length === 1 && a.writes[0].chips === 9500 && a.writes[0].casino.i.bandit[0] === 1);
  t('Kaufen: zählt nicht als Verlust des Tages', st.summary().today === today0);
  const c0 = st.chips();
  t('Kaufen: zu teuer oder zu → nichts passiert', MC.buy('billard') !== null && (() => { const c1 = st.chips(); const v = L.value(MC.casino()); return MC.openSection() === null && MC.buy('fortune') === null && MC.buy('gibtsnicht') === null && st.chips() === c1 && L.value(MC.casino()) === v; })() && c0 - 4500 === st.chips());
  while (L.nextCost(MC.casino(), 'bandit') != null && MC.buy('bandit')) { /* bis zur letzten bezahlbaren Stufe */ }
  t('Kaufen: nie unter null', st.chips() >= 0 && L.level(MC.casino(), 'bandit') === 2 && MC.buy('bandit') === null && L.nextCost(MC.casino(), 'bandit') > st.chips());

  // Neu laden mittendrin: derselbe Stand, nichts doppelt
  const before = JSON.stringify([st.chips(), MC.casino().i, MC.casino().o]);
  st.load();
  t('Neu laden: Käufe sind da, nichts doppelt', JSON.stringify([st.chips(), MC.casino().i, MC.casino().o]) === before);

  // Kasse: einmal, auch wenn direkt danach neu geladen wird
  MC.casino().t -= 20 * H;
  const want = L.till(MC.casino()).chips;
  const c1 = st.chips();
  const b = booked(() => MC.collectTill());
  t('Kasse: Betrag stimmt, ein Speichervorgang', b.r === want && want > 0 && st.chips() === c1 + want && b.writes.length === 1 && b.writes[0].chips === c1 + want && b.writes[0].casino.k < 1);
  st.load();
  t('Kasse: nach dem Neuladen nicht noch einmal', st.chips() === c1 + want && MC.collectTill() === 0 && st.chips() === c1 + want);
  t('Kasse: zählt nicht als Tagesgewinn', st.summary().today === today0);

  // Rettungs-Chips: erst die Kasse, dann die Rettung
  const S = st.player();
  const keep = S.chips;
  S.chips = 20;
  MC.casino().t -= 5 * H;
  t('Pleite? Nur, wenn auch die Kasse leer ist', st.tillChips() >= 100 && !st.isBroke());
  MC.casino().t = Date.now(); MC.casino().k = 0; MC.casino().x = 0;
  t('Pleite: mit leerer Kasse gibt es Rettungs-Chips', st.isBroke());
  S.chips = keep;

  // Eigene Runden locken Gäste an
  MC.initCasino(); MC.initCasino();
  const x0 = MC.casino().x;
  st.round('slots', 10, 0);
  t('Eigene Runde: genau ein Gast, egal ob gewonnen', near(MC.casino().x - x0, L.playGuest(MC.casino())) && MC.casino().r === 1);
  MC.stopCasino();
  st.round('slots', 10, 0);
  t('Eigene Runde: abgemeldet zählt nichts', MC.casino().r === 1);

  // Große Chips: alles auf einmal, ohne Bremse
  S.chips = 10000000 - L.value(MC.casino()) + 5;
  let fine = true;
  for (let s = 0; s < L.SECTIONS.length; s++) {
    if (s) { const o = booked(MC.openSection); if (!o.r || o.writes.length !== 1) fine = false; }
    const o = booked(() => MC.buyRest(s));
    if (!o.r || o.writes.length !== 1 || MC.buyRest(s) !== null) fine = false;
  }
  t('Ohne Bremse: mit genug Chips steht alles sofort', fine && st.chips() === 5 && L.partDone(MC.casino()) && L.value(MC.casino()) === L.TOTAL, st.chips());
  t('Eröffnungsfeier: genau einmal', !st.casinoFinished() && MC.startParty(1) && !MC.startParty(1) && st.casinoFinished() && !MC.startParty(2));
  st.load();
  t('Eröffnungsfeier: nach dem Neuladen nicht noch einmal', !MC.startParty(1) && st.casinoFinished());
  const names = checkAchievements().map((x) => x.id);
  t('Abzeichen: alle fürs Bauen freigeschaltet', ['mcfound', 'mcneon', 'mcsalon', 'mcshow', 'mcdach', 'mcmogul'].every((k) => names.includes(k)) && !names.includes('mcvisit'), names.filter((k) => k.startsWith('mc')).join(' '));
  st.setProfile({ title: 'mogul' });
  const pub = st.summary();
  t('Öffentlich: Titel, Wert und Aufbau', pub.c.casino === L.TOTAL && pub.c.title === 9 && pub.casino.n === 'Testpalast' && L.value(L.decode(pub.casino.n, pub.casino.d)) === L.TOTAL);
  t('Öffentlich: passt durch den Server-Filter', Object.keys(pub.c).length <= 24 && Object.entries(pub.c).every(([k, v]) => /^[a-zA-Z]{2,16}$/.test(k) && Number.isInteger(v)) && /^[0-9a-z]{1,200}$/.test(pub.casino.d) && pub.casino.n.length <= 20 && Object.keys(pub.games).length <= 48, Object.keys(pub.c).length);
  t('Größe: Spielstand passt gut in eine Übertragung', JSON.stringify({ info: pub, save: st.exportSave() }).length < 30000, JSON.stringify({ info: pub, save: st.exportSave() }).length);

  // Gerätewechsel: Das Casino zieht mit um
  const pack = JSON.parse(JSON.stringify(st.exportSave()));
  t('Gerätewechsel: das Geheimnis bleibt hier, das Casino kommt mit', pack.token === undefined && pack.casino.n === 'Testpalast');
  const me = st.player();
  st.adopt(pack, me.id, me.token);
  t('Gerätewechsel: alles steht wieder', L.value(MC.casino()) === L.TOTAL && MC.casino().p === 1 && disk().casino.o === 5);
  localStorage.setItem = real;
  // Für die Tests danach wieder ein normales Guthaben.
  st.player().chips = 10000;
  st.save();
}
