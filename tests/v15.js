// Tests für Version 1.5: Glücksmuster, Poker-Hilfen, Spielerklärungen und Profile.

import * as slots from '../js/games/slots-logic.js';
import { MACHINES, MACHINE_ORDER, LINES_10 } from '../js/games/slot-machines.js';
import { rolesOf, actionHint, actionBadge } from '../js/games/poker-help.js';
import { HOWTO, gameForPath } from '../js/howto-data.js';
import { GAMES, cleanBio } from '../js/state.js';
import { AVATARS, THEMES } from '../js/profile-ui.js';
import { ACHIEVEMENTS } from '../js/achievements.js';

export function v15Tests(t) {
  // ---------- Glücksmuster
  t('Glücksmuster: jeder Automat hat Muster (Linien oder 10 Standardlinien)', MACHINE_ORDER.every((id) => {
    const P = slots.patterns(MACHINES[id]);
    return P.length >= 5 && P.every((r) => r.length === MACHINES[id].reels);
  }));
  const fo = MACHINES.fortune;
  const grid = (rows) => rows.map((r) => r.slice());
  // Muster 0 von Fortune = mittlere Reihe
  const mid = fo.lines[0];
  const g1 = grid([
    ['lemon', 'bell', 'star', 'cherry', 'lemon'],
    ['seven', 'wild', 'seven', 'bell', 'cherry'],
    ['bell', 'lemon', 'cherry', 'star', 'bell'],
  ]);
  t('Glücksmuster: 3 gleiche von links (Wild zählt mit) treffen', slots.patternCount(fo, g1, mid.map(() => 1)) === 3);
  const g2 = grid([
    ['lemon', 'bell', 'star', 'cherry', 'lemon'],
    ['seven', 'bell', 'seven', 'bell', 'cherry'],
    ['bell', 'lemon', 'cherry', 'star', 'bell'],
  ]);
  t('Glücksmuster: unterbrochene Reihe trifft nicht', slots.patternCount(fo, g2, [1, 1, 1, 1, 1]) === 0);
  const g3 = grid([
    ['clover', 'clover', 'clover', 'cherry', 'lemon'],
    ['seven', 'bell', 'seven', 'bell', 'cherry'],
    ['bell', 'lemon', 'cherry', 'star', 'bell'],
  ]);
  t('Glücksmuster: Scatter zählen nicht', slots.patternCount(fo, g3, [0, 0, 0, 0, 0]) === 0);
  t('Glücksmuster: Multiplikator ×2, ×3, ×4 …', slots.luckyNext({ hits: 0 }) === 2 && slots.luckyNext({ hits: 1 }) === 3 && slots.luckyNext({ hits: 3 }) === 5);

  // Treffer im Freispiel: ganzer Dreh zählt mehrfach, Treffer werden gezählt
  const fs = slots.startFeature(fo, 3, 100);
  fs.pattern = 0;
  const res = slots.evaluate(fo, grid([
    ['lemon', 'bell', 'star', 'cherry', 'lemon'],
    ['seven', 'seven', 'seven', 'bell', 'cherry'],
    ['bell', 'lemon', 'cherry', 'star', 'bell'],
  ]), 100, 'free', fs);
  t('Glücksmuster: Treffer multipliziert den ganzen Dreh', res.lucky && res.lucky.mult === 2 && res.total === res.base * 2 && res.base > 0, res.lucky ? `${res.base} × ${res.lucky.mult} = ${res.total}` : 'kein Treffer');
  const res2 = slots.evaluate(fo, grid([
    ['lemon', 'bell', 'star', 'cherry', 'lemon'],
    ['seven', 'seven', 'seven', 'bell', 'cherry'],
    ['bell', 'lemon', 'cherry', 'star', 'bell'],
  ]), 100, 'base', null);
  t('Glücksmuster: gilt nur in den Freispielen', !res2.lucky);

  let hitsOk = true;
  for (let k = 0; k < 40; k++) {
    const f = slots.startFeature(MACHINES.neon, 3, 100);
    slots.pickPattern(MACHINES.neon, f);
    let n = 0;
    while (slots.featureLeft(f) > 0) { const { res: r } = slots.playFreeSpin(MACHINES.neon, f); if (r.lucky) { n++; if (r.lucky.mult !== n + 1) hitsOk = false; } }
    if (f.hits !== n || f.pattern < 0 || f.pattern >= MACHINES.neon.lines.length) hitsOk = false;
  }
  t('Glücksmuster: Treffer zählen mit, Multiplikator steigt je Treffer', hitsOk);
  t('Glücksmuster: ohne Treffer gleiche Spins wie vorher', Math.abs(slots.luckySpins([[10, 0.7], [20, 0.3]], 0.02, 10, 0, 0).EN - slots.expectedSpins([[10, 0.7], [20, 0.3]], 0.02, 10)) < 1e-9);
  t('Glücksmuster: Standardlinien für Wege-Automaten', slots.patterns(MACHINES.gems) === LINES_10);

  // ---------- Poker für Einsteiger
  t('Poker-Hilfe: Rollen Dealer/SB/BB', rolesOf(2, 2, 3, 4).join() === 'dealer' && rolesOf(3, 2, 3, 4).join() === 'sb' && rolesOf(0, 0, 0, 1).join() === 'dealer,sb');
  t('Poker-Hilfe: Big Blind wird erklärt', actionHint('Big Blind', { bb: 10 }) === 'Big Blind = Pflichteinsatz, 10 Chips');
  t('Poker-Hilfe: Aktionen haben Erklärungen', ['Fold', 'Check', 'Call', 'Bet', 'Raise', 'All-in', 'Small Blind'].every((a) => actionHint(a, { bet: 40, sb: 5, bb: 10 }).startsWith(a)));
  t('Poker-Hilfe: Schild zeigt Betrag', actionBadge('Raise', 40) === 'Raise 40' && actionBadge('Fold', 0) === 'Fold');

  // ---------- Spielerklärungen
  const missing = Object.keys(GAMES).filter((k) => !HOWTO[k] || !HOWTO[k].goal || !(HOWTO[k].steps || []).length || !HOWTO[k].example);
  t('Erklärung: jedes Spiel hat Ziel, Ablauf und Beispiel', missing.length === 0, missing.join(', ') || `${Object.keys(GAMES).length} Spiele`);
  t('Erklärung: Pfade finden ihr Spiel', gameForPath('casinowar') === 'war' && gameForPath('pokertisch') === 'poker' && gameForPath('regeln') === null);

  // ---------- Profile
  const WORD = /^[a-z]{2,12}$/;
  t('Profil: Bild- und Rahmen-Schlüssel passen zum Server', Object.keys(AVATARS).every((k) => WORD.test(k)) && Object.keys(THEMES).every((k) => WORD.test(k)));
  t('Profil: Abzeichen-IDs passen zum Server', ACHIEVEMENTS.every((a) => /^[a-z0-9]{2,20}$/.test(a.id)));
  t('Profil: Status wird gesäubert und gekürzt', cleanBio('  Hallo <b>Welt</b>\n ') === 'Hallo bWelt/b' && [...cleanBio('x'.repeat(100))].length === 60 && cleanBio(5) === '');
}
