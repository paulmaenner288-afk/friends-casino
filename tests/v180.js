// Tests für Version 1.8.0: Serien mit Rekorden und Belohnungen, Casino-Tour, alte Spielstände.
// Hier wird nie der echte Spielstand geändert: Zustands-Tests laufen nur im Terminal (jsc).

import * as st from '../js/state.js';
import * as SK from '../js/streaks-logic.js';
import * as T from '../js/tour-logic.js';
import * as TS from '../js/tour-state.js';
import * as hilo from '../js/games/hilo-logic.js';
import * as dice from '../js/games/dice-logic.js';
import * as mines from '../js/games/mines-logic.js';
import * as tower from '../js/games/tower-logic.js';
import * as chicken from '../js/games/chicken-logic.js';
import * as keno from '../js/games/keno-logic.js';
import { HOWTO } from '../js/howto-data.js';
import * as penalty from '../js/games/penalty-logic.js';
import * as safe from '../js/games/safe-logic.js';
import * as wires from '../js/games/wires-logic.js';
import * as diver from '../js/games/diver-logic.js';
import * as fishing from '../js/games/fishing-logic.js';
import * as balloon from '../js/games/balloon-logic.js';

const run = (game, seq, c = {}, from = {}) => { const r = seq.map((d) => SK.applyStep(c, from, game, d)); return { c, from, r }; };

export function v180Tests(t) {
  // ---------------------------------------------------------------- Serien: Regeln
  t('Serie: 6 Spiele mit eigenen Zählern', SK.STREAK_GAMES.join() === 'coinflip,hilo,roulette,blackjack,stocks,dice' && new Set(SK.STREAK_COUNTERS).size === 12);
  {
    const { c, r } = run('coinflip', [1, 1, 1, 0, 1, -1, 1]);
    t('Serie: +1 / unentschieden bleibt / verloren 0', r.map((x) => x.now).join() === '1,2,3,3,4,0,1' && c.flipBest === 4 && c.flipStreak === 1);
    t('Serie: andere Spiele bleiben unberührt', SK.STREAK_COUNTERS.filter((k) => !k.startsWith('flip')).every((k) => c[k] === undefined));
  }
  {
    const { r } = run('dice', [1, 1, 1, 1], { diceBest: 2 });
    t('Rekord: genau beim Überholen einmal „first“', r.map((x) => x.first).join() === 'false,false,true,false' && r.map((x) => x.record).join() === 'false,false,true,true' && r[3].best === 4);
  }
  {
    const c = { hiloTop: 3 }; const from = {};
    run('hilo', [1, 1, 1], c, from);
    const again = SK.applyStep(c, JSON.parse(JSON.stringify(from)), 'hilo', 1); // nach dem Neuladen
    t('Rekord: eingestellt, dann nach Neuladen überboten → Feier', again.first && again.now === 4);
  }
  t('Rekord: laufende Serie aus alter Version', SK.applyStep({ flipStreak: 4, flipBest: 4 }, {}, 'coinflip', 1).first === true);
  t('Flamme: 2/3/4/5/9/10/50', [0, 2, 3, 4, 5, 9, 10, 50].map(SK.flameLevel).join() === '0,0,1,1,2,2,3,3');

  t('Dice: 50 % zählt, 50,5 % nicht (beide Richtungen)', ['under', 'over'].every((m) => SK.diceCounts(dice.chance(m, dice.targetFor(m, 50))) && !SK.diceCounts(dice.chance(m, dice.targetFor(m, 50.5)))));
  {
    const ok = hilo.RANKS.flatMap((r) => ['hi', 'lo'].map((d) => [r, d, hilo.chance({ r }, d)])).filter(([, , p]) => SK.hiloCounts(p));
    t('Hi-Lo: höchstens 60 %, bei jeder Karte geht ein Tipp', ok.every(([, , p]) => p <= 0.6) && hilo.RANKS.every((r) => ok.some((x) => x[0] === r)));
    t('Hi-Lo: bei der 7 zählen beide Richtungen', ok.filter(([r]) => r === '7').length === 2);
  }
  t('Roulette: nur genau eine 1:1-Wette', SK.evenBet({ red: 10 }) === 'red' && SK.evenBet({ high: 5 }) === 'high' && !SK.evenBet({ red: 10, black: 10 }) && !SK.evenBet({ red: 10, n7: 10 }) && !SK.evenBet({ n7: 10 }) && !SK.evenBet({ d1: 10 }) && !SK.evenBet({}));

  // ---------------------------------------------------------------- Nächster Rekord
  const F = (name, n) => ({ name, c: { flipBest: n } });
  {
    const a = SK.nextTarget({ flipStreak: 4, flipBest: 5 }, 'coinflip', [F('Anna', 3), F('Joni', 5), F('Ben', 9)]);
    t('Ziel: nächster noch nicht überholter Freund', a.kind === 'friend' && a.name === 'Joni' && a.need === 2 && SK.targetText(a) === 'Noch 2, dann überholst du Joni!');
    const b = SK.nextTarget({ flipStreak: 1, flipBest: 5 }, 'coinflip', [F('Anna', 3)]);
    t('Ziel: nach einer Niederlage kein Ansporn', SK.targetText(SK.nextTarget({ flipStreak: 0, flipBest: 3 }, 'coinflip', [F('Joni', 5)])) === 'Vor dir: Joni mit 5' && !/Noch/.test(SK.targetText(SK.nextTarget({ flipStreak: 0, flipBest: 3 }, 'coinflip'))));
    t('Ziel: alle überholt → eigener Rekord', b.kind === 'own' && b.need === 5);
    t('Ziel: ohne Freunde eigener Rekord', SK.nextTarget({ flipStreak: 2, flipBest: 4 }, 'coinflip').need === 3);
    t('Ziel: Rekord läuft gerade', SK.nextTarget({ flipStreak: 4, flipBest: 4 }, 'coinflip').kind === 'record');
    t('Ziel: ganz am Anfang', SK.nextTarget({}, 'coinflip', [F('Alt', undefined)]).kind === 'first');
    const e = SK.nextTarget({}, 'coinflip', [F('Ben', 2), F('Anna', 2), F('Cem', 2)]);
    t('Ziel: gleicher Rekord mehrerer Freunde', e.name === 'Anna' && e.more === 2 && e.need === 3);
  }

  // ---------------------------------------------------------------- Belohnungen
  t('Belohnungen bei 5, 8 und 12', SK.REWARDS.map((r) => r.need).join() === '5,8,12' && SK.REWARDS.every((r) => r.frame && r.title && r.coin));
  {
    const { r } = run('blackjack', Array(12).fill(1));
    t('Freischalten: genau bei der 5., 8. und 12.', r.map((x) => (x.unlocked ? x.now : 0)).filter(Boolean).join() === '5,8,12');
    t('Freischalten: nicht noch einmal in einem anderen Spiel', run('dice', Array(8).fill(1), { flipBest: 8 }).r.every((x) => !x.unlocked));
  }
  t('Titel: nur freigeschaltete werden öffentlich', SK.titleNumber('held', 7) === 0 && SK.titleNumber('held', 8) === 2 && SK.titleNumber('quatsch', 99) === 0 && SK.titleNumber(null, 99) === 0);
  t('Titel: aus öffentlichen Zählern', SK.publicTitle({ title: 2, flipBest: 8 }) === 'Serienheld' && SK.publicTitle({ title: 3, flipBest: 8 }) === null && SK.publicTitle({}) === null && SK.publicTitle(undefined) === null && SK.publicTitle({ title: 99, flipBest: 50 }) === null);
  t('„So geht’s“ erklärt jede Serie', SK.STREAK_GAMES.every((g) => HOWTO[g].streak) && Object.keys(HOWTO).filter((g) => HOWTO[g].streak).length === 6);

  // ---------------------------------------------------------------- Tour: Aufgaben
  t('Tour: mindestens 25 Aufgaben, alle eindeutig', T.TASKS.length >= 25 && new Set(T.TASKS.map((x) => x.id)).size === T.TASKS.length && new Set(T.TASKS.map((x) => x.text)).size === T.TASKS.length, T.TASKS.length);
  t('Tour: jede Aufgabe gehört zu einem echten Spiel', T.TASKS.every((x) => st.GAMES[x.game] && x.goal >= 1 && x.goal <= 10 && x.text.length <= 60));
  {
    // Jede Aufgabe lässt sich allein mit Runden zum Einsatz 1 (kleinster möglicher Einsatz) schaffen.
    const NOTES = { roucolor: 'color', roufields: 'fields', hilotips: 'tip', minegems: 'gem', minecash: 'cash', tower: 'floor', chicken: 'lane', keno: 'hit', lotto: 'hit', penalty: 'goal', safe: 'door', balloon: 'pump', diver: 'find', wires: 'cut', fishing: 'fish' };
    t('Tour: jede Aufgabe ist mit Einsatz 1 erfüllbar', T.TASKS.every((x) => {
      const tour = { t: [x.id], p: [0], sw: false };
      let r = null;
      for (let i = 0; i < x.goal; i++) r = T.applyEvent(tour, NOTES[x.id] ? { type: 'note', game: x.game, what: NOTES[x.id], n: 1 } : { type: 'play', game: x.game, stake: 1, payout: 2 });
      return r && r.done && T.isDone(tour, 0);
    }));
    t('Tour: Aufgaben nennen nie einen Betrag', T.TASKS.every((x) => !/Chips|Einsatz von|\d{3,}/.test(x.text + (x.hint || ''))));
  }
  {
    // Wie viele Runden braucht man im Schnitt? Mit den echten Chancen der Spiele (leichte Einstellung).

    const exp = {
      hilotips: 4 / (hilo.RANKS.reduce((s, r) => s + Math.max(hilo.chance({ r }, 'hi'), hilo.chance({ r }, 'lo')), 0) / 13),
      dicewins: 3 / (dice.MAX_CHANCE / 100),
      minegems: 3 / (24 / 25),
      tower: 3 / tower.safeChance('easy'),
      chicken: 4 / chicken.survive('easy'),
      penalty: 3 / penalty.chance('easy'),
      safe: 3 / safe.chance('easy'),
      wires: 5 / wires.survive('easy', 1),
      diver: 3 / diver.chance(0),
      fishing: 3 / fishing.SPOTS.shore.fish.filter((f) => !f.junk).reduce((s, f) => s + f.w / fishing.total('shore'), 0),
      balloon: 8 / balloon.survive(1),
      keno: 5 / (keno.MAX_PICKS * 10 / keno.NUMBERS),
      lotto: 2 / (36 / 49),
      sicbo: 1 / 0.486, roucolor: 37 / 18, bjwin: 1 / 0.42, flipwin: 4, limbo: 2 / (0.99 / 1.5), vppair: 1 / 0.45, slotwins: 2 / 0.22, stocks: 2,
    };
    t('Tour: im Schnitt höchstens 10 Versuche je Aufgabe', Object.values(exp).every((n) => n <= 10), Object.entries(exp).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
    t('Tour: Mines mit einer Mine hat 24 sichere Felder', mines.maxSafe(1) === 24);
  }

  // ---------------------------------------------------------------- Tour: Ablauf
  {
    let ok = true; let fresh = true;
    const seen = new Set();
    for (let k = 0; k < 400; k++) {
      const a = T.newTour();
      const games = a.t.map((id) => T.taskById(id).game);
      a.t.forEach((id) => seen.add(id));
      ok &&= a.t.length === 5 && new Set(games).size === 5 && a.p.every((x) => x === 0) && !!T.cleanTour(a);
      fresh &&= T.newTour(games).t.every((id) => !games.includes(T.taskById(id).game));
    }
    t('Tour: immer 5 verschiedene Spiele', ok);
    t('Tour: nächste Tour bringt andere Spiele', fresh);
    t('Tour: jede Aufgabe kommt vor', seen.size === T.TASKS.length, `${seen.size}/${T.TASKS.length}`);
  }
  {
    const a = { t: ['plinko', 'minegems', 'bjwin', 'dicewins', 'keno'], p: [0, 0, 0, 0, 0], sw: false };
    T.applyEvent(a, { type: 'play', game: 'plinko', stake: 10, payout: 2 });
    t('Tour: Fortschritt nur im passenden Spiel', a.p.join() === '1,0,0,0,0' && T.applyEvent(a, { type: 'play', game: 'crash', stake: 10, payout: 50 }) === null && a.p.join() === '1,0,0,0,0');
    T.applyEvent(a, { type: 'play', game: 'blackjack', stake: 10, payout: 10 });
    t('Tour: Unentschieden ist kein Sieg', a.p[2] === 0);
    const last = T.applyEvent(a, { type: 'note', game: 'keno', what: 'hit', n: 9 });
    t('Tour: Fortschritt endet beim Ziel', a.p[4] === 5 && last.done && T.applyEvent(a, { type: 'note', game: 'keno', what: 'hit', n: 3 }) === null && a.p[4] === 5);
    t('Tour: kaputte Ereignisse zählen nicht', [NaN, -3, undefined, 'x', Infinity * 0].every((n) => T.applyEvent(a, { type: 'note', game: 'mines', what: 'gem', n }) === null) && a.p[1] === 0);
    t('Tour: „Weiter“ springt reihum zur nächsten offenen', T.nextOpen(a, 4) === 0 && T.nextOpen(a, 1) === 2 && T.nextOpen(a) === 0 && !T.isComplete(a));
    const before = a.t.map((id) => T.taskById(id).game);
    t('Tour: Erledigtes lässt sich nicht tauschen', !T.swap(a, 4) && !T.swap(a, 9) && !T.swap(a, -1));
    t('Tour: Tausch bringt ein neues Spiel, nur einmal', T.swap(a, 0) && !before.includes(T.taskById(a.t[0]).game) && a.p[0] === 0 && !T.swap(a, 1) && !!T.cleanTour(a));
  }

  // ---------------------------------------------------------------- Schatzkiste
  {
    const got = Array.from({ length: 4000 }, () => T.chest(0, []));
    const chips = got.map((x) => x.chips);
    t('Kiste: 1.000 bis 3.000 Chips in Hundertern', Math.min(...chips) === 1000 && Math.max(...chips) === 3000 && chips.every((x) => x % 100 === 0) && new Set(chips).size === 21);
    const items = got.filter((x) => x.item).length / got.length;
    t('Kiste: Sammelstück in etwa 40 %', items > 0.36 && items < 0.44, items.toFixed(3));
    t('Kiste: ab der 4. Tour am Tag leer (nur Spaß)', T.chest(3, []).chips === 0 && T.chest(3, []).item === null && T.chest(2, []).chips >= 1000);
    const all = T.ITEMS.map((i) => i.id);
    t('Kiste: nie doppelte Sammelstücke', Array.from({ length: 300 }, () => T.chest(0, all.slice(1))).every((x) => !x.item || x.item === all[0]) && Array.from({ length: 100 }, () => T.chest(0, all)).every((x) => !x.item));
    t('Sammelstücke: Bitmuster hin und zurück', T.maskToItems(T.itemsToMask(['karte', 'ufo', 'anker'])).map((i) => i.id).join() === 'karte,ufo,anker' && T.maskToItems(undefined).length === 0 && T.maskToItems(-1).length === 0 && T.maskToItems(T.itemsToMask(all)).length === 12);
  }

  // ---------------------------------------------------------------- Alte und kaputte Spielstände
  const base = { id: 'testspieler01', token: 'x'.repeat(32), name: 'Test', chips: 500 };
  {
    const old = st.normalize({ ...base, stats: { rounds: { coinflip: 40 }, c: { flipStreak: 3, flipBest: 7, stockBest: 6, hiloBest: 9, blackjacks: 2 } } });
    t('Alter Stand: Coin-Flip- und Börsen-Rekord bleiben', old.stats.c.flipBest === 7 && old.stats.c.flipStreak === 3 && old.stats.c.stockBest === 6 && old.stats.c.hiloBest === 9 && old.stats.c.blackjacks === 2);
    t('Alter Stand: neue Felder sind da', SK.STREAK_COUNTERS.every((k) => Number.isInteger(old.stats.c[k])) && old.tour === null && old.tours.n === 0 && old.tours.items.length === 0 && old.profile.title === null && old.profile.coin === null);
    t('Alter Stand: Belohnung sofort frei (Rekord 7)', SK.topStreak(old.stats.c) === 7 && SK.unlockedWith(7, SK.REWARDS[0]) && !SK.unlockedWith(7, SK.REWARDS[1]));
    const twice = st.normalize(JSON.parse(JSON.stringify(old)));
    t('Alter Stand: zweimal laden ändert nichts', JSON.stringify(twice) === JSON.stringify(old));
  }
  {
    const bad = st.normalize({ ...base, stats: { c: { flipStreak: '9x', flipBest: -4, diceStreak: 6, diceBest: 2, rouBest: NaN } }, streakFrom: { dice: 'x', stocks: 2, quatsch: 5 }, tour: { t: ['plinko', 'plinko', 1, null, {}] }, tours: { n: -5, items: ['karte', 'karte', 'gibtsnicht'], paid: 'a' }, profile: { title: '<b>', coin: 5 } });
    t('Kaputter Stand: Serien repariert', bad.stats.c.flipStreak === 0 && bad.stats.c.flipBest === 0 && bad.stats.c.diceBest === 6 && bad.stats.c.rouBest === 0 && JSON.stringify(bad.streakFrom) === '{"stocks":2}');
    t('Kaputter Stand: Tour verworfen, Statistik sauber', bad.tour === null && bad.tours.n === 0 && bad.tours.paid === 0 && bad.tours.items.join() === 'karte' && bad.profile.title === null && bad.profile.coin === null);
    const names = ['constructor', '__proto__', 'toString', 'plinko', 'keno'];
    t('Kaputter Stand: Tour mit fremden Namen', T.cleanTour({ t: names, p: [] }) === null && T.cleanTour([]) === null && T.cleanTour('x') === null);
    const over = T.cleanTour({ t: ['plinko', 'minegems', 'bjwin', 'dicewins', 'keno'], p: [99, -2, 'x', 1.7], sw: 1 });
    t('Kaputter Stand: Fortschritt begrenzt', over.p.join() === '5,0,0,1,0' && over.sw === false);
  }

  if (typeof print !== 'function' || typeof window !== 'undefined') return;
  stateTests(t);
}

// ---------------------------------------------------------------- Mit echtem Spielstand (nur Terminal)
function stateTests(t) {
  if (typeof globalThis.localStorage === 'undefined') globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
  st.register('Tourtester', st.COLORS[0]);
  const c = () => st.player().stats.c;
  let stats = 0;
  const off = st.on('stats', () => { stats++; });
  st.streakStep('coinflip', 1);
  t('Serie speichern: sofort gesichert, aber noch nicht verraten', JSON.parse(localStorage.getItem('friendsCasino.v1')).stats.c.flipStreak === 1 && stats === 0);
  off();
  st.round('coinflip', 10, 20);
  t('Runde ändert die Serie nicht noch einmal', c().flipStreak === 1 && c().flipBest === 1);

  TS.initTour();
  t('Tour: ohne Tour zählt nichts', TS.tour() === null && TS.openChest() === null && TS.paidLeft() === 3);
  const play = () => {
    const a = TS.startTour();
    for (let i = 0; i < 5; i++) {
      const task = T.taskById(a.t[i]);
      for (let k = 0; k < 10; k++) { st.round(task.game, 10, 20); ['color', 'fields', 'tip', 'gem', 'cash', 'floor', 'lane', 'hit', 'goal', 'door', 'pump', 'find', 'cut', 'fish'].forEach((w) => st.note(task.game, w)); }
    }
    return a;
  };
  const a = TS.startTour();
  t('Tour: zweites Starten behält die laufende', TS.startTour() === a);
  t('Tour: Kiste bleibt zu, solange etwas offen ist', TS.openChest() === null);
  const chain = [];
  for (let k = 0; k < 4; k++) {
    play();
    const before = st.chips();
    const full = T.isComplete(TS.tour());
    const r = TS.openChest();
    st.release(r.chips);
    chain.push({ full, r, got: st.chips() - before, again: TS.openChest() });
  }
  t('Tour: Runden und Ereignisse schließen sie ab', chain.every((x) => x.full));
  t('Tour: Kiste zahlt genau einmal', chain.every((x) => x.got === x.r.chips && x.again === null));
  t('Tour: drei Kisten mit Chips am Tag, die vierte ohne', chain.slice(0, 3).every((x) => x.r.chips >= 1000 && x.r.chips <= 3000) && chain[3].r.chips === 0 && TS.paidLeft() === 0 && TS.tours().n === 4);
  st.player().tours.d = '2020-01-01';
  t('Tour: am nächsten Tag wieder drei', TS.paidLeft() === 3);

  // Gerätewechsel: exportieren, übertragen, laden
  TS.startTour();
  st.streakStep('dice', 1);
  st.setProfile({ title: 'pilz', coin: 'flamme' });
  c().hiloTop = 6;
  const pack = JSON.parse(JSON.stringify(st.exportSave()));
  const S = st.player();
  st.adopt(pack, S.id, S.token);
  st.load();
  const N = st.player();
  t('Übertragung: Serien, Tour und Profil kommen mit', N.stats.c.diceStreak === 1 && JSON.stringify(N.tour) === JSON.stringify(pack.tour) && N.tours.n === 4 && T.itemsToMask(N.tours.items) === T.itemsToMask(pack.tours.items) && N.tours.items.length === pack.tours.items.length && N.profile.title === 'pilz' && N.profile.coin === 'flamme');
  const pub = st.summary().c;
  t('Öffentlich: Rekorde, Titel, Touren, Sammelstücke', pub.hiloTop === 6 && pub.title === 1 && pub.tours === 4 && pub.souv === T.itemsToMask(N.tours.items) && SK.publicTitle(pub) === 'Glückspilz');
  t('Öffentlich: passt durch den Server-Filter', Object.keys(pub).length <= 24 && Object.keys(pub).every((k) => /^[a-zA-Z]{2,16}$/.test(k)) && Object.values(pub).every(Number.isInteger), Object.keys(pub).length);
  TS.dropTour();
  t('Tour beenden: keine Belohnung, neue möglich', TS.tour() === null && TS.tours().n === 4 && !!TS.startTour());
  TS.stopTour();
}

/** Verlassen mitten in der Runde: Es zählt der Betrag, der mit dem Ergebnis gesetzt wurde (nur Terminal, nach den anderen Tests). */
export function leaveTests(t, keeper) {
  for (const [fb, want] of [[0, 0], [188, 188]]) {
    const keep = keeper('hilo');
    const c0 = st.chips();
    keep.begin(100, 100);
    keep.fallback(fb);
    const saved = JSON.parse(localStorage.getItem('friendsCasino.v1')).pend;
    const r = keep.flush();
    t(`Verlassen nach ${fb ? 'richtiger' : 'falscher'} Karte zahlt ${want}`, saved.fb === want && r.payout === want && st.chips() === c0 - 100 + want && keep.flush() === null);
  }
}
