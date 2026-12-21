// Tests für Version 1.6.0: Börse, Geschenke vom Casino, Rettungs-Chips.

import * as L from '../js/games/stocks-logic.js';
import { pay } from '../js/games/odds.js';
import { INFO } from '../js/games/catalog.js';
import { HOWTO, gameForPath } from '../js/howto-data.js';
import { ACHIEVEMENTS } from '../js/achievements.js';
import * as st from '../js/state.js';

export function v160Tests(t) {
  // ---------- Börse: Quote
  t('Börse: Quote 97 % (50 % × 1,94)', Math.abs(L.RTP - 0.97) < 1e-12 && L.WIN_CHANCE === 0.5 && pay(100, L.MULT) === 194);
  t('Börse: Laufzeiten 10, 30 und 60 Sekunden', L.DURATIONS.join(',') === '10,30,60' && L.TICKS_PER_SEC === 4);

  // ---------- Börse: Runden
  let ok = true;
  let shape = true;
  let ups = 0;
  let newsOk = true;
  let paid = 0;
  const N = 3000;
  for (let k = 0; k < N; k++) {
    const s = L.STOCKS[k % L.STOCKS.length];
    const secs = L.DURATIONS[k % 3];
    const entry = s.price * (0.9 + (k % 7) * 0.03);
    const r = L.play(s, secs, entry);
    const n = secs * L.TICKS_PER_SEC;
    if (r.ticks.length !== n + 1 || r.ticks[0] !== r.entry || r.ticks[n] !== r.exit || r.entry !== L.round2(entry)) shape = false;
    if (!r.ticks.every((p) => Number.isFinite(p) && p > 0)) shape = false;
    if (r.exit === r.entry || (r.exit > r.entry) !== r.up) ok = false;
    if (L.wins('up', r) !== r.up || L.wins('down', r) === r.up) ok = false;
    if (!r.news.every((x) => x.i >= 1 && x.i <= n && typeof x.text === 'string' && x.text.startsWith(s.name))) newsOk = false;
    if (r.up) ups++;
    if (L.wins('up', r)) paid += pay(100, L.MULT);
  }
  t('Börse: Kursverlauf passt (Länge, Start = Einstieg, Ende = Schluss, alle Kurse > 0)', shape, `${N} Runden`);
  t('Börse: Schlusskurs liegt immer auf der ausgelosten Seite (nie gleich dem Einstieg)', ok);
  t('Börse: Richtung etwa 50 : 50', Math.abs(ups / N - 0.5) < 0.03, `${((ups / N) * 100).toFixed(1)} % steigt`);
  t('Börse: Quote in der Stichprobe ≈ 97 %', Math.abs(paid / (100 * N) - 0.97) < 0.06, `${((paid / (100 * N)) * 100).toFixed(1)} %`);
  t('Börse: Nachrichten im Verlauf mit Firmennamen', newsOk);
  const forcedUp = L.play(L.STOCKS[0], 10, 100, { draw: () => 1 });
  const forcedDown = L.play(L.STOCKS[0], 10, 100, { draw: () => 0 });
  t('Börse: Auslosung entscheidet die Richtung (1 = steigt, 0 = fällt)', forcedUp.up && forcedUp.exit > 100 && !forcedDown.up && forcedDown.exit < 100);
  // Tiefer Kurs: mindestens 6 Cent Bewegung, damit 2 Nachkommastellen sicher verschieden sind.
  let cheap = true;
  for (let k = 0; k < 300; k++) { const r = L.play(L.STOCKS[3], 10, 1.03); if (Math.abs(r.exit - r.entry) < 0.05) cheap = false; }
  t('Börse: auch bei Kursen um 1 € klarer Unterschied', cheap);

  // ---------- Börse: Chart-Helfer
  const h = L.history(L.STOCKS[1], 200, 61.5);
  t('Börse: Vorlauf endet genau beim aktuellen Kurs', h.length === 200 && Math.abs(h[199] - 61.5) < 1e-9 && h.every((p) => p > 0));
  const m = L.market(L.STOCKS[2]);
  let lo = Infinity; let hi = 0;
  for (let i = 0; i < 20000; i++) { const p = m.step().p; lo = Math.min(lo, p); hi = Math.max(hi, p); }
  t('Börse: Markt läuft nicht weg (bleibt in Reichweite des Startkurses)', lo > L.STOCKS[2].price * 0.3 && hi < L.STOCKS[2].price * 3, `${lo.toFixed(0)}–${hi.toFixed(0)}`);
  const cs = L.candles([1, 2, 3, 4, 5], 2);
  t('Börse: Kerzen bündeln die Kurse', cs.length === 3 && cs[0].o === 1 && cs[0].c === 2 && cs[1].o === 2 && cs[1].c === 4 && cs[1].h === 4 && cs[1].l === 2 && cs[2].c === 5);
  t('Börse: Achsen-Schritte sind runde Werte', L.niceStep(10, 5) === 2 && Math.abs(L.niceStep(0.7, 5) - 0.2) < 1e-12 && L.niceStep(130, 5) === 50);

  // ---------- Börse: eingebunden
  const g = st.GAMES.stocks;
  t('Börse: in Lobby, Regeln, „So geht’s“ und Abzeichen eingebunden',
    g && g.cat === 'quick' && g.path === 'boerse' && gameForPath('boerse') === 'stocks' && INFO.stocks && HOWTO.stocks && HOWTO.stocks.steps.length >= 3
    && ACHIEVEMENTS.some((a) => a.id === 'stocklong') && ACHIEVEMENTS.some((a) => a.id === 'stockstreak'));

  // ---------- Rettungs-Chips
  t('Rettungs-Chips: 5.000 alle 30 Minuten', st.RESCUE_CHIPS === 5000 && st.RESCUE_EVERY === 30 * 60 * 1000);

  // ---------- Geschenke (nur im Terminal: im Browser würde der Test den echten Spielstand anfassen)
  if (typeof localStorage !== 'undefined') {
    t('Geschenk: Spielstand-Tests laufen nur im Terminal (jsc)', true, 'übersprungen');
    return;
  }
  st.register('Geschenktest', st.COLORS[0]);
  const before = st.chips();
  const got = st.receiveGift({ id: 'g-test-1', amount: 50000, message: 'Hallo' });
  const again = st.receiveGift({ id: 'g-test-1', amount: 50000 });
  const bad = st.receiveGift({ id: 'g-test-2', amount: 0 }) + st.receiveGift({ amount: 10 }) + st.receiveGift(null);
  const capped = st.receiveGift({ id: 'g-test-3', amount: 5e9 });
  t('Geschenk: wird genau einmal gutgeschrieben', got === 50000 && again === 0 && st.chips() === before + 50000 + capped, `${before} → ${st.chips()}`);
  t('Geschenk: ungültige Geschenke bringen nichts, Obergrenze 10 Mio.', bad === 0 && capped === 10000000);
  const norm = st.normalize({ ...st.player(), gifts: ['a', 5, null, 'b'] });
  t('Geschenk: eingelöste IDs bleiben im Spielstand (gesäubert)', JSON.stringify(norm.gifts) === '["a","b"]' && st.player().gifts.includes('g-test-1'));
  st.releaseAll();
  st.forget();
}
