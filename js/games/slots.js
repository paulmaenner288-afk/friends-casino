// Spielautomaten: Automaten-Halle und die einzelnen Automaten mit Freispielen,
// Upgrade-Rad, Spezialfunktionen und Risiko nach jedem Gewinn.

import { el, fmt, sleep, calm } from '../util.js';
import { randInt } from '../rng.js';
import * as st from '../state.js';
import { sfx, reelSpin } from '../audio.js';
import { symSvg } from '../symbols.js';
import { betSelector, savedBet, gameHeader, chipIcon, modal } from '../ui.js';
import { countUp, bigWin, confetti, toast, floatText } from '../fx.js';
import { brokeHint } from '../bonus.js';
import { offerBar, openGamble } from '../gamble.js';
import * as L from './slots-logic.js';
import { autoButton } from './kit.js';
import { stageScene } from './slot-themes.js';

const { MACHINES, MACHINE_ORDER, SYMBOL_NAMES, LINE_COLORS, BETS, UPGRADE_SEGMENTS } = L;
const NS = 'http://www.w3.org/2000/svg';
const betKey = (id) => `friendsCasino.slotsBet.${id}`;
const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
const symName = (s) => SYMBOL_NAMES[s] || s;
const inlineSym = (s) => el('span.inline-sym', { html: symSvg(s) });
// Das Freispiel-Symbol jedes Automaten erscheint als goldenes Token im Stil des Automaten.
const look = (m, s) => (s === m.scatter ? m.token.sym : s);
// Automaten ohne Linien (Wege, Überall-Gewinne) und ihr Schild über den Walzen.
const noLines = (m) => !!(m.ways || m.anywhere);
/** Überall-Gewinne: ab wie vielen Stück es zahlt – aus der Gewinntabelle gelesen. */
function anywhereMin(m) {
  const min = (s) => Math.min(...Object.keys(m.pays[s]).map(Number));
  const syms = Object.keys(m.pays);
  const common = Math.max(...syms.map(min));
  const early = syms.filter((s) => min(s) < common);
  return `ab ${common} Stück gewinnst du${early.length ? ` (${early.map(symName).join(' und ')} schon ab ${Math.min(...early.map(min))})` : ''}`;
}
const systemTag = (m) => (m.ways ? '243 WEGE' : m.anywhere ? 'GEWINNE ÜBERALL' : m.bothWays ? '⇄ BEIDE RICHTUNGEN' : m.mystery ? '? MYSTERY' : null);

export function mount(root, rest = []) {
  const m = MACHINES[rest[0]];
  if (!m) return mountHall(root);
  return mountMachine(root, m);
}

// ---------------------------------------------------------------- Automaten-Halle

function mountHall(root) {
  const cards = MACHINE_ORDER.map((id) => {
    const m = MACHINES[id];
    const top = Object.keys(m.pays).slice(-2).reverse();
    const every = Math.round(1 / L.triggerChance(m));
    return el(`a.mcard.mcard--${id}`, { href: `#/slots/${id}` },
      el('div.mcard__art', [top[1], m.scatter, top[0]].map((s, i) => el(`span.mcard__sym${i === 1 ? '.is-mid' : ''}`, { html: symSvg(look(m, s)) }))),
      el('div.mcard__body',
        el('span.mcard__kind', m.kind),
        el('h2.mcard__name', m.name),
        el('p.mcard__tag', m.tag),
        el('p.mcard__feature', inlineSym(m.token.sym), el('span', `3× ${m.token.name} = ${m.feature.spins} Freispiele`)),
        el('p.mcard__fname', `✦ ${m.feature.name}`),
        el('div.mcard__foot',
          el('span.mcard__meta', `Quote ${pct(m.rtp)} · Bonus ≈ alle ${every} Spins`),
          el('span.btn.btn--sm.btn--pink', 'Spielen ›'))));
  });
  root.append(
    gameHeader('Spielautomaten', `${MACHINE_ORDER.length} Automaten · Freispiele · Risiko`),
    el('div.mhall', cards),
    el('p.mhall__hint', '3 Scatter-Symbole bringen überall 10 Freispiele – mit Glück dreht das Upgrade-Rad sie auf 20. Dazu wird ein Glücksmuster ausgelost: Jeder Treffer darauf multipliziert den ganzen Dreh, und der Multiplikator steigt von Treffer zu Treffer. Jeden Gewinn kannst du danach riskieren: Rot/Schwarz oder Risikoleiter.'));
}

// ---------------------------------------------------------------- Ein Automat

/**
 * Automat aufbauen. opts.duel: { id, bet, spins, name, onDone(score) } – Duell-Modus mit
 * festem Einsatz und fester Spin-Zahl (ohne Risiko).
 */
export function mountMachine(root, m, opts = {}) {
  const duel = opts.duel || null;
  const F = m.feature;
  const MAX = st.maxBet('slots');
  let bet = duel ? duel.bet : savedBet(betKey(m.id), BETS, 100, MAX);
  let grid = L.spin(m);
  let spinning = false;
  let pending = null;
  let cycleTimer = null;
  let alive = true;
  let fs = null;
  let offer = null;
  let featureDlg = null;
  let duelLeft = duel ? duel.spins : 0;
  let duelScore = 0;
  let duelDone = false;

  const baseSyms = L.symbolsOf(m, 'base');
  const freeSyms = L.symbolsOf(m, 'free');
  const randomSym = (mode) => { const list = mode === 'free' ? freeSyms : baseSyms; return list[randInt(list.length)]; };

  // ---------- Aufbau
  const reels = [];
  const reelBox = el('div.reels', { style: { '--reels': m.reels } });
  for (let r = 0; r < m.reels; r++) {
    const strip = el('div.strip');
    const reel = el('div.reel', strip);
    reels.push({ reel, strip });
    reelBox.append(reel);
  }
  const paylines = document.createElementNS(NS, 'svg');
  paylines.setAttribute('class', 'paylines');
  paylines.setAttribute('viewBox', `0 0 ${m.reels * 100} 300`);
  paylines.setAttribute('preserveAspectRatio', 'none');

  const tagCol = (side) => el(`div.line-tags.line-tags--${side}`, m.lines.map((rows, i) => {
    const edge = (r) => (side === 'l' ? r[0] : r[r.length - 1]);
    const sameRow = m.lines.map((r, j) => [r, j]).filter(([r]) => edge(r) === edge(rows)).map(([, j]) => j);
    const k = sameRow.indexOf(i);
    const top = ((edge(rows) + (k + 1) / (sameRow.length + 1)) / 3) * 100;
    return el('button.line-tag', {
      type: 'button', style: { top: `${top}%`, '--lc': LINE_COLORS[i] }, 'aria-label': `Linie ${i + 1} zeigen`,
      onmouseenter: () => !spinning && !fs && showLines([i], true), onfocus: () => !spinning && !fs && showLines([i], true),
      onmouseleave: () => !spinning && !fs && clearLines(), onblur: () => !spinning && !fs && clearLines(),
      onclick: () => !spinning && !fs && showLines([i], true),
    }, String(i + 1));
  }));

  const winNum = el('span.lcd__num', '0');
  const msg = el('div.machine__msg', { 'aria-live': 'polite' }, 'Viel Glück!');
  const spinBtn = el('button.spin-btn', { type: 'button', 'aria-label': 'Drehen' }, el('span', 'SPIN'));
  // Auto-Spin: Anzahl wählbar; hält bei Freispielen, zu wenig Chips, großem Gewinn und beim Verlassen an.
  const autoCtl = autoButton({ label: 'AUTO', bigAt: 30, onStart: () => { if (!spinning) spin(); } });
  const betSel = betSelector(BETS, bet, (v) => { bet = v; localStorage.setItem(betKey(m.id), v); paintPaytable(); paintAfford(); }, 'Einsatz', { max: MAX });
  const lineBetInfo = el('small.muted');
  const hint = el('div');
  const offerSlot = el('div.offer-slot');
  const payBody = el('div.paytable__grid');

  const fsCount = el('b', '0');
  const fsTotal = el('span', '0');
  const fsExtra = el('div.fs-banner__extra');
  const fsWon = el('b', '0');
  const fsLucky = el('div.fs-banner__lucky');
  const fsBanner = el('div.fs-banner', { 'aria-live': 'polite' },
    el('div.fs-banner__count', el('small', 'FREISPIELE'), el('span', fsCount, ' / ', fsTotal)),
    fsExtra,
    fsLucky,
    el('div.fs-banner__won', el('small', 'GESAMTGEWINN'), el('span', chipIcon(), fsWon)));
  // Großer Gesamtgewinn über den Walzen nach jedem Dreh mit Gewinn.
  const winTotalNum = el('b', '0');
  const winTotalLabel = el('small', 'GESAMTGEWINN');
  const winTotal = el('div.win-total', { 'aria-hidden': 'true' }, winTotalLabel, el('span', chipIcon(), winTotalNum));

  const duelBar = duel ? el('div.duel-bar', { 'aria-live': 'polite' }) : null;

  const machine = el(`div.machine.machine--${m.id}${noLines(m) ? '.machine--ways' : ''}`,
    el('div.machine__head', el('div.machine__top',
      el('div.bulbs', Array.from({ length: 22 }, (_, i) => el('i', { style: { animationDelay: `${(i % 2) * 0.35}s` } }))),
      el('div.machine__title', el('span', m.title[0]), el('b', m.title[1])),
      el('div.machine__jackpot', '★ 3× ', inlineSym(m.token.sym), ` = ${F.spins} FREISPIELE ★`)),
    fsBanner),
    el(`div.machine__window${noLines(m) ? '.machine__window--ways' : ''}`,
      noLines(m) ? null : tagCol('l'),
      el('div.reels-wrap', reelBox, paylines, systemTag(m) ? el('div.ways-tag', systemTag(m)) : null, winTotal),
      noLines(m) ? null : tagCol('r')),
    el('div.machine__display', el('div.lcd', el('small', 'GEWINN'), winNum), msg),
    duelBar,
    el('div.machine__controls',
      duel
        ? el('div.control-group', el('span.control-label', 'Duell-Einsatz'), el('b.duel-bet', chipIcon(), fmt(bet)))
        : el('div.control-group', el('span.control-label', 'Einsatz'), betSel, lineBetInfo),
      el('div.control-group.control-group--spin', spinBtn, autoCtl.el)),
    offerSlot,
    hint);

  const paytable = el('details.paytable', el('summary', '📋 Gewinntabelle, Freispiele & Regeln'), payBody);
  const sub = `${m.name} · ${m.tag}`;
  // Eigene Welt je Automat: Kulisse hinter dem Gerät (verschwindet beim Seitenwechsel mit der Ansicht).
  root.classList.add('stage', `stage--${m.id}`);
  root.append(stageScene(m.id));
  root.append(gameHeader(duel ? 'Duell' : m.name, duel ? `${m.name} gegen ${duel.name}` : sub, el('a.btn.btn--ghost.btn--sm.hall-link', { href: '#/slots' }, '🎰 Alle Automaten')), machine, paytable);

  // ---------- Gewinntabelle
  function paintPaytable() {
    const lineBet = noLines(m) ? bet / m.coins : bet / m.lines.length;
    const lb = lineBet.toLocaleString('de-DE', { maximumFractionDigits: 2 });
    lineBetInfo.textContent = m.ways ? `${lb} pro Weg` : m.anywhere ? `${fmt(bet)} Gesamteinsatz` : `${lb} pro Linie`;
    // Spalten: alle Gewinnstufen der Symbole und des Scatters (sonst fehlt z. B. „3 Scatter“ bei Überall-Gewinnen).
    const counts = [...new Set([...Object.values(m.pays), m.scatterPays].flatMap((p) => Object.keys(p).map(Number)))].sort((a, b) => b - a);
    // Überall-Gewinne: die höchste Stufe eines Symbols gilt auch für noch mehr Stück.
    const topCount = (s) => Math.max(...Object.keys(m.pays[s]).map(Number));
    const wide = counts.length > 4 ? '.pay-row--wide' : ''; // viele Spalten: auf dem Handy zweizeilig
    const rows = Object.keys(m.pays).reverse().map((s) => el(`div.pay-row${wide}`, { style: { '--cols': counts.length } },
      el('span.pay-row__sym', { html: symSvg(s) }),
      el('span.pay-row__name', symName(s)),
      ...counts.map((n) => el('span.pay-row__val', m.pays[s][n] ? [el('small', m.anywhere && n === topCount(s) ? `${n}+` : `${n}×`), fmt(m.pays[s][n] * lineBet)] : ''))));
    const wilds = Object.keys(m.wilds);
    const scatterRow = el(`div.pay-row.pay-row--scatter${wide}`, { style: { '--cols': counts.length } },
      el('span.pay-row__sym', { html: symSvg(m.token.sym) }),
      el('span.pay-row__name', `${m.token.name} (Scatter)`),
      ...counts.map((n) => el('span.pay-row__val', m.scatterPays[n] ? [el('small', `${n}×`), fmt(m.scatterPays[n] * bet)] : '')));
    const segs = Object.entries(F.upgrade).map(([k, v]) => `${k} Scatter: ${v} von ${UPGRADE_SEGMENTS} Feldern${v === UPGRADE_SEGMENTS ? ' (garantiert)' : ` (${Math.round((v / UPGRADE_SEGMENTS) * 100)} %)`}`).join(' · ');
    const rules = [
      m.ways
        ? 'Gewinne zählen auf 243 Wegen: gleiche Symbole auf benachbarten Walzen ab Walze 1, egal in welcher Reihe. Gewinn = Wert × Anzahl der Wege.'
        : m.anywhere ? `Gewinne überall: Es zählt nur, wie oft ein Symbol irgendwo im Fenster liegt – ${anywhereMin(m)}, egal auf welcher Walze oder in welcher Reihe. Jedes Symbol zahlt für sich.`
        : m.bothWays ? `Gewinne zählen auf den ${m.lines.length} Linien in beide Richtungen: von links nach rechts und von rechts nach links. Eine volle Linie (5 gleiche) zählt einmal.`
        : `Gewinne zählen auf den ${m.lines.length} Linien von links nach rechts. Pro Linie zählt der höchste Gewinn.`,
      m.mystery ? `Mystery-Muscheln: Alle Muscheln im Fenster verwandeln sich nach dem Stopp in dasselbe Symbol – im Grundspiel in ${m.mysteryPool.base.map(symName).join(', ')}, jedes gleich wahrscheinlich.` : null,
      wilds.length ? `${wilds.map((w) => (w === m.scatter ? m.token.name : symName(w))).filter((x, i, a) => a.indexOf(x) === i).join(' / ')} ersetzt jedes Symbol außer dem Scatter${m.wildReels ? ' (nur auf Walze 2–4)' : ''}.` : m.anywhere ? 'Ohne Wild – dafür mit Multiplikator-Sternen in den Freispielen.' : 'Ohne Wild – dafür mit Münzen in den Freispielen.',
      `${m.token.name} zählt überall (Scatter, Gewinn × Gesamteinsatz). Pro Walze kann höchstens eins liegen – 3 auf 3 Walzen bringen ${F.spins} Freispiele mit dem Einsatz, der sie ausgelöst hat.`,
      `Upgrade-Rad: Chance auf ${F.spins * 2} statt ${F.spins} Freispiele – ${segs}.`,
      `${F.name}: ${F.text}`,
      `Glücksmuster: Zu Beginn der Freispiele wird eines der ${L.patterns(m).length} Muster ausgelost${noLines(m) ? ' (die Muster sind die 10 Standardlinien)' : ' (eine der Gewinnlinien)'}. Liegen darauf 3 gleiche Symbole von links (Wild zählt mit), zählt der ganze Dreh mehrfach: erster Treffer ×2, dann ×3, ×4 …`,
      m.specials ? `Mögliche Spezialsymbole: ${m.specials.map(symName).join(', ')} (jedes gleich wahrscheinlich).` : null,
      `Jeden Gewinn kannst du danach riskieren (Rot/Schwarz oder Risikoleiter, faire 50 %).`,
      `Auszahlungsquote exakt ${pct(m.rtp)} (inkl. Freispiele) – nachgerechnet über jede mögliche Walzenstellung. Freispiele im Schnitt alle ${Math.round(1 / L.triggerChance(m))} Spins.`,
    ].filter(Boolean);
    payBody.replaceChildren(...[
      el('ul.paytable__rules', rules.map((r) => el('li', r))),
      ...rows,
      scatterRow,
      m.multValues ? el('div.pay-coins', el('b', 'Multiplikator-Sterne (nur Freispiele): '), ...Object.keys(m.multValues).map((c) => el('span.pay-coin', inlineSym(c)))) : null,
      m.coinValues ? el('div.pay-coins', el('b', 'Münzen (nur Freispiele): '), ...Object.entries(m.coinValues).map(([c, v]) => el('span.pay-coin', inlineSym(c), fmt(v * bet)))) : null,
      noLines(m) ? null : el('div.lines-mini', m.lines.map((rows, i) => el('div.line-mini', { style: { '--lc': LINE_COLORS[i], '--reels': m.reels } },
        el('b', String(i + 1)),
        el('div.line-mini__grid', [0, 1, 2].map((row) => rows.map((rr) => el(`i${rr === row ? '.on' : ''}`))))))),
    ].filter(Boolean)); // replaceChildren schreibt null sonst als Text „null“
  }

  function paintAfford() {
    const ok = st.chips() >= bet;
    const duelOver = duel && (duelLeft <= 0 || duelDone);
    spinBtn.disabled = spinning || !!fs || !ok || duelOver;
    autoCtl.disable(!!fs || duelOver || (!ok && !autoCtl.running));
    spinBtn.firstChild.textContent = fs ? 'FREE' : 'SPIN';
    hint.replaceChildren(ok || fs || duelOver ? '' : brokeHint());
    if (duelBar) {
      duelBar.replaceChildren(
        el('span', '⚔️ Duell gegen ', el('b', duel.name)),
        el('span', `Spins: ${duel.spins - duelLeft} / ${duel.spins}`),
        el('span', 'Gewonnen: ', el('b', fmt(duelScore))));
    }
  }

  function paintFs() {
    machine.classList.toggle('is-feature', !!fs);
    root.classList.toggle('is-free', !!fs);
    if (!fs) return;
    fsCount.textContent = String(Math.min(fs.played + (spinning ? 0 : 0), fs.total));
    fsTotal.textContent = String(fs.total);
    fsWon.textContent = fmt(fs.won);
    if (F.type === 'collect') fsExtra.replaceChildren(el('small', 'MULTIPLIKATOR'), el('b.fs-mult', `×${fs.mult}`));
    else if (F.type === 'expand') fsExtra.replaceChildren(el('small', 'SPEZIALSYMBOL'), fs.special ? inlineSym(fs.special) : el('b', '?'));
    else if (F.type === 'wildmult') fsExtra.replaceChildren(el('small', 'KRONEN'), inlineSym('crown2'), inlineSym('crown3'));
    else if (F.type === 'multsum') fsExtra.replaceChildren(el('small', 'STERNE MULTIPLIZIEREN'), inlineSym('sm5'));
    else if (F.type === 'expandwild') fsExtra.replaceChildren(el('small', 'WILDS WACHSEN'), inlineSym('wild'));
    else if (F.type === 'mysteryplus') fsExtra.replaceChildren(el('small', 'MYSTERY: NUR TOP-SYMBOLE'), inlineSym('mystery'));
    else fsExtra.replaceChildren(el('small', 'MÜNZEN · LINIEN ×2'), inlineSym('coin5'));
    if (fs.pattern === null || fs.pattern === undefined) { fsLucky.replaceChildren(); return; }
    fsLucky.replaceChildren(
      el('small', 'GLÜCKSMUSTER'),
      el('span.fs-lucky', patternMini(fs.pattern), el('b.fs-lucky__mult', `×${L.luckyNext(fs)}`)),
      el('small.fs-lucky__hits', fs.hits ? `${fs.hits}× getroffen` : 'nächster Treffer'));
  }

  // Mini-Raster eines Musters (wie in der Gewinntabelle).
  const patternMini = (i, cls = '') => el(`div.line-mini.line-mini--lucky${cls}`, { style: { '--lc': '#ffd23f', '--reels': m.reels } },
    el('div.line-mini__grid', [0, 1, 2].map((row) => L.patterns(m)[i].map((rr) => el(`i${rr === row ? '.on' : ''}`)))));

  const cell = (s) => el(s === m.scatter ? 'div.cell.is-token' : 'div.cell', { 'data-sym': s, html: symSvg(look(m, s)) });

  function renderGrid() {
    reels.forEach(({ strip }, r) => {
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.replaceChildren(...[0, 1, 2].map((row) => cell(grid[row][r])));
    });
  }

  // ---------- Linien zeigen
  function luckyLine() {
    if (!fs || fs.pattern === null || fs.pattern === undefined) return null;
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', L.patterns(m)[fs.pattern].map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' '));
    pl.setAttribute('class', 'payline payline--lucky');
    return pl;
  }

  function clearLines() {
    paylines.replaceChildren(...[luckyLine()].filter(Boolean));
    reelBox.querySelectorAll('.cell.is-win').forEach((c) => c.classList.remove('is-win'));
    reelBox.classList.remove('has-win', 'is-token-hit');
  }

  function markCells(cells) {
    for (const [row, reel] of cells) reels[reel].strip.children[row]?.classList.add('is-win');
    if (cells.length) reelBox.classList.add('has-win');
  }

  function showLines(idxs, preview = false, wins = []) {
    clearLines();
    for (const i of idxs) {
      const pts = m.lines[i].map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
      const pl = document.createElementNS(NS, 'polyline');
      pl.setAttribute('points', pts);
      pl.setAttribute('class', `payline${preview ? ' payline--preview' : ''}`);
      pl.style.setProperty('--lc', LINE_COLORS[i]);
      paylines.append(pl);
    }
    for (const w of wins) markCells(w.cells);
  }

  // hold: bleibt stehen (Ende der Freispiele), sonst blendet er nach gut 2 s aus.
  function showTotal(amount, label = 'GESAMTGEWINN', hold = false) {
    winTotalLabel.textContent = label;
    winTotalNum.textContent = fmt(amount);
    winTotal.classList.remove('is-on', 'is-hold');
    void winTotal.offsetWidth;
    winTotal.classList.add('is-on');
    winTotal.classList.toggle('is-hold', hold);
  }
  const hideTotal = () => winTotal.classList.remove('is-on', 'is-hold');

  const winText = (w) => (w.anywhere
    ? [`${w.count}× `, inlineSym(w.symbol), ` irgendwo = ${fmt(w.amount)}`]
    : w.line !== undefined
    ? [`Linie ${w.line + 1}${w.rtl ? ' ←' : ''}: ${w.count}× `, inlineSym(w.symbol), ` = ${fmt(w.amount)}`]
    : [inlineSym(w.symbol), ` ${w.count} Walzen × ${w.ways} ${w.ways === 1 ? 'Weg' : 'Wege'} = ${fmt(w.amount)}`]);

  function showWins(res, cycle = true) {
    clearInterval(cycleTimer);
    const lineIdx = res.wins.filter((w) => w.line !== undefined).map((w) => w.line);
    showLines(lineIdx, false, res.wins);
    if (res.scatter.amount) markCells(res.scatter.cells);
    if (!cycle || res.wins.length < 1) return;
    let k = -1;
    cycleTimer = setInterval(() => {
      if (spinning || !alive || fs) return;
      k = (k + 1) % res.wins.length;
      const w = res.wins[k];
      showLines(w.line !== undefined ? [w.line] : [], false, [w]);
      msg.replaceChildren(...winText(w));
    }, 1600);
  }

  // ---------- Walzen-Animation
  function animateReels(next, mode) {
    const fast = calm();
    const quick = mode === 'free';
    let seen = 0;
    let landed = 0;
    const teaseFrom = [];
    for (let r = 0; r < m.reels; r++) {
      teaseFrom[r] = seen >= 2;
      for (let row = 0; row < m.rows; row++) if (next[row][r] === m.scatter) seen++;
    }
    const top = m.jackpot[0][0];
    const lineTease = !noLines(m) && m.reels === 5 && m.lines.some((rows) => [0, 1, 2].every((reel) => {
      const s = next[rows[reel]][reel];
      return s === top || L.isWild(m, s);
    }));
    const sound = reelSpin(m.id, { reels: m.reels, free: mode === 'free' });
    const stops = reels.map(({ reel, strip }, r) => new Promise((resolve) => {
      const tease = (teaseFrom[r] || (lineTease && r >= 3)) && !fast;
      const extra = tease ? 10 + 4 * r : 0;
      const K = fast ? 4 : (quick ? 8 : 14) + r * (quick ? 3 : 5) + extra;
      const cur = [0, 1, 2].map((row) => grid[row][r]);
      const fin = [0, 1, 2].map((row) => next[row][r]);
      const syms = [randomSym(mode), ...fin, ...Array.from({ length: K }, () => randomSym(mode)), ...cur];
      const N = syms.length;
      strip.style.transition = 'none';
      strip.replaceChildren(...syms.map(cell));
      strip.style.transform = `translateY(-${((N - 3) / N) * 100}%)`;
      void strip.offsetHeight;
      const dur = fast ? 300 : (quick ? 520 : 850) + r * (quick ? 170 : 260) + (tease ? 650 + 120 * r : 0);
      if (tease) reel.classList.add('is-tease');
      strip.classList.add('is-spinning');
      strip.style.transition = `transform ${dur}ms cubic-bezier(.12,.62,.28,1.06)`;
      strip.style.transform = `translateY(-${(1 / N) * 100}%)`;
      setTimeout(() => strip.classList.remove('is-spinning'), dur * 0.8);
      setTimeout(() => {
        sound.land(r);
        reel.classList.remove('is-tease');
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';
        strip.replaceChildren(...fin.map(cell));
        if (fin.includes(m.scatter)) {
          strip.querySelectorAll(`[data-sym="${m.scatter}"]`).forEach((c) => {
            c.classList.add('is-scatter');
            landed++;
            if (mode !== 'free' || m.feature.retrigger) floatText(c, landed >= 3 ? `${landed}× FREISPIELE!` : `${landed}/3`, 'win');
          });
          sfx.coinLand();
          if (landed >= 3) reelBox.classList.add('is-token-hit');
        }
        resolve();
      }, dur + 30);
    }));
    return Promise.all(stops).then(() => sound.end());
  }

  // ---------- Drehen (Grundspiel)
  async function spin() {
    if (spinning || fs || !alive) return;
    if (duel && (duelLeft <= 0 || duelDone)) return;
    dismissOffer();
    if (!st.take(bet)) {
      sfx.error();
      toast(autoCtl.running ? 'Auto-Spin angehalten: nicht genug Chips.' : 'Nicht genug Chips für diesen Einsatz.', 'warn');
      autoCtl.stop();
      paintAfford();
      return;
    }
    spinning = true;
    paintAfford();
    clearInterval(cycleTimer);
    clearLines();
    machine.classList.remove('is-winning', 'is-jackpot');
    hideTotal();
    winNum.textContent = '0';
    msg.textContent = '\u00a0';

    const raw = L.spin(m);
    const { grid: next, mystery } = L.reveal(m, raw, 'base');
    const res = L.evaluate(m, next, bet);
    if (res.total > 0) st.give(res.total, { hold: true });
    pending = { res, bet };
    let feat = null;
    if (res.trigger) {
      // Sofort merken: auch wer jetzt die Seite verlässt, bekommt seine Freispiele.
      feat = L.startFeature(m, res.trigger, bet);
      if (duel) feat.duel = duel.id;
      st.setFeature(feat);
      st.bump('freeSpins');
    }
    if (duel) { duelLeft--; duelScore += res.total; }

    await animateReels(raw, 'base');
    if (mystery && alive) await revealMystery(mystery);
    grid = next;
    if (!alive) return;
    await present(res);
    spinning = false;
    paintAfford();
    if (feat && alive) {
      autoCtl.stop(autoCtl.running ? 'Auto-Spin angehalten: Freispiele!' : '');
      await runFeature(feat);
      if (!alive) return;
    }
    paintAfford();
    if (duel && duelLeft <= 0) { autoCtl.stop(); await finishDuel(); return; }
    const ratio = res.total / bet;
    const more = autoCtl.running && autoCtl.next(res.jackpot ? Math.max(ratio, 30) : ratio);
    if (!duel && res.total > 0 && !feat && !more) showOffer(res.total);
    if (more) {
      if (st.chips() < bet) { autoCtl.stop('Auto-Spin angehalten: nicht genug Chips.'); paintAfford(); return; }
      await sleep(res.total ? 900 : 350);
      if (alive && autoCtl.running) spin();
    }
  }

  async function present(res) {
    if (!alive) return;
    if (res.total > 0) {
      machine.classList.add('is-winning');
      if (res.jackpot) machine.classList.add('is-jackpot');
      showWins(res);
      const parts = [];
      if (res.wins.length) parts.push(res.wins.length === 1 ? (noLines(m) ? '1 Gewinn' : '1 Gewinnlinie') : `${res.wins.length} ${noLines(m) ? 'Gewinne' : 'Gewinnlinien'}`);
      if (res.scatter.amount) parts.push(`${res.scatter.count}× ${res.scatter.count > 1 ? m.token.many : m.token.name}: ${fmt(res.scatter.amount)}`);
      msg.textContent = `${parts.join(' · ')} – Gesamtgewinn ${fmt(res.total)}!`;
      showTotal(res.total);
      if (res.tier === 'big' || res.tier === 'mega' || res.tier === 'jackpot') {
        countUp(winNum, 0, res.total, 1500);
        await bigWin(res.tier, res.total);
      } else {
        sfx.win();
        if (res.total >= bet * 3) confetti(60, innerWidth / 2, innerHeight * 0.45);
        await countUp(winNum, 0, res.total, Math.min(1200, 300 + res.total));
      }
    } else if (!res.trigger) {
      msg.textContent = ['Knapp daneben!', 'Nächstes Mal!', 'Weiter geht’s!', 'Noch mal?'][randInt(4)];
    }
    finalize();
  }

  function finalize() {
    if (!pending) return;
    const { res, bet: b } = pending;
    pending = null;
    if (res.total) st.release(res.total);
    st.round('slots', b, res.total, {
      jackpots: res.jackpot ? 1 : 0,
      bigWins: res.tier === 'big' ? 1 : 0,
      megaWins: res.tier === 'mega' || res.tier === 'jackpot' ? 1 : 0,
    }, { machine: m.id });
  }

  // ---------- Freispiele
  async function runFeature(feat) {
    fs = feat;
    paintFs();
    paintAfford();
    clearInterval(cycleTimer);
    clearLines();
    markCells(scatterCellsOf(grid));
    reelBox.classList.add('is-token-hit');
    msg.replaceChildren(`${fs.scatters}× `, inlineSym(m.token.sym), ' – FREISPIELE!');
    sfx.bigWin();
    confetti(140);
    await sleep(calm() ? 300 : 2000);
    if (!alive) return;
    if (!fs.upgradeDone) await upgradeDialog();
    if (!alive) return;
    if (F.type === 'expand' && !fs.special) await specialDialog();
    if (!alive) return;
    if (fs.pattern === null || fs.pattern === undefined) await patternDialog();
    if (!alive) return;
    clearLines();
    paintFs();
    while (alive && L.featureLeft(fs) > 0) {
      await sleep(calm() ? 150 : 700);
      if (!alive) return;
      const multBefore = fs.mult;
      const { grid: g, raw, mystery, res } = L.playFreeSpin(m, fs);
      if (res.total) st.give(res.total, { hold: true });
      st.setFeature(fs);
      spinning = true;
      clearInterval(cycleTimer);
      hideTotal();
      clearLines();
      winNum.textContent = '0';
      msg.textContent = `Freispiel ${fs.played} von ${fs.total} …`;
      fsCount.textContent = String(fs.played);
      await animateReels(raw, 'free');
      if (mystery && alive) await revealMystery(mystery);
      spinning = false;
      if (!alive) return;
      grid = g;
      await presentFree(res, multBefore);
      if (!alive) return;
      if (res.total) st.release(res.total);
      paintFs();
    }
    if (!alive) return;
    await endFeature();
  }

  const scatterCellsOf = (g) => {
    const out = [];
    for (let row = 0; row < m.rows; row++) for (let r = 0; r < m.reels; r++) if (g[row][r] === m.scatter) out.push([row, r]);
    return out;
  };
  const cellEl = ([row, reel]) => reels[reel].strip.children[row];

/** Mystery-Muscheln drehen sich um und zeigen alle dasselbe Symbol. */
async function revealMystery(mystery) {
  const nodes = mystery.cells.map(cellEl).filter(Boolean);
  nodes.forEach((n) => n.classList.add('is-mystery'));
  sfx.whoosh();
  await sleep(calm() ? 80 : 450);
  for (const n of nodes) {
    const fresh = cell(mystery.symbol);
    fresh.classList.add('is-revealed');
    n.replaceWith(fresh);
  }
  sfx.coinLand();
  msg.replaceChildren('Mystery: ', inlineSym(mystery.symbol), ` ${symName(mystery.symbol)}!`);
  await sleep(calm() ? 80 : 500);
}

  async function presentFree(res, multBefore) {
if (res.wildReels && res.wildReels.length) {
  for (const r of res.wildReels) {
    const { strip, reel } = reels[r];
    strip.replaceChildren(...[0, 1, 2].map((row) => cell(res.grid[row][r])));
    reel.classList.add('is-expanded');
    sfx.whoosh();
    await sleep(calm() ? 40 : 320);
  }
}
if (res.multCells && res.multCells.length && res.lineTotal) {
  for (const c of res.multCells) {
    const node = cellEl(c.cell);
    node?.classList.add('is-coin');
    floatText(node, `×${c.value}`, 'win');
    sfx.coin();
    await sleep(calm() ? 50 : 240);
  }
  fsExtra.classList.remove('is-pop');
  void fsExtra.offsetWidth;
  fsExtra.classList.add('is-pop');
}
    if (F.type === 'collect' && res.multAdd) {
      markCells(res.scatter.cells);
      res.scatter.cells.forEach((c) => floatText(cellEl(c), '+1×', 'win'));
      sfx.coin();
      fsExtra.classList.remove('is-pop');
      void fsExtra.offsetWidth;
      fsExtra.classList.add('is-pop');
      fsExtra.querySelector('.fs-mult').textContent = `×${multBefore + res.multAdd}`;
      await sleep(calm() ? 100 : 700);
      clearLines();
    }
    if (res.coins.length) {
      for (const c of res.coins) {
        const node = cellEl(c.cell);
        node?.classList.add('is-coin');
        floatText(node, `+${fmt(c.amount)}`, 'win');
        sfx.coinLand();
        await sleep(calm() ? 50 : 260);
      }
    }
    if (res.wins.length || res.scatter.amount) showWins(res, false);
    if (res.expanded) {
      await sleep(calm() ? 100 : 500);
      clearLines();
      for (const r of res.expanded.reels) {
        const { strip, reel } = reels[r];
        strip.replaceChildren(...[0, 1, 2].map(() => cell(res.expanded.symbol)));
        reel.classList.add('is-expanded');
        sfx.whoosh();
        await sleep(calm() ? 40 : 280);
      }
      showLines(m.lines.map((_, i) => i), false, []);
      res.expanded.reels.forEach((r) => markCells([0, 1, 2].map((row) => [row, r])));
    }
    if (res.lucky) {
      markCells(res.lucky.cells);
      reelBox.classList.add('is-lucky');
      floatText(cellEl(res.lucky.cells[1]), `GLÜCKSMUSTER ×${res.lucky.mult}!`, 'win');
      sfx.bigWin();
      confetti(90);
      fsLucky.classList.remove('is-pop');
      void fsLucky.offsetWidth;
      fsLucky.classList.add('is-pop');
      msg.textContent = `Glücksmuster getroffen! Dieser Dreh zählt ×${res.lucky.mult}.`;
      await sleep(calm() ? 150 : 1100);
      reelBox.classList.remove('is-lucky');
    }
    if (res.total > 0) {
      machine.classList.add('is-winning');
      const parts = [];
      if (res.lineTotal) parts.push(`${m.ways ? 'Wege' : m.anywhere ? 'Gewinne' : 'Linien'}: ${fmt(res.lineTotal)}${res.mult > 1 ? ` (×${res.mult})` : ''}`);
      if (res.coinTotal) parts.push(`Münzen: ${fmt(res.coinTotal)}`);
      if (res.scatter.amount) parts.push(`Scatter: ${fmt(res.scatter.amount)}`);
      if (res.expanded) parts.push(`${symName(res.expanded.symbol)} auf ${res.expanded.count} Walzen: ${fmt(res.expanded.amount)}`);
      if (res.lucky) parts.push(`Glücksmuster: ${fmt(res.lucky.base)} × ${res.lucky.mult}`);
      parts.push(`Gesamtgewinn ${fmt(res.total)}`);
      msg.textContent = parts.join(' · ');
      showTotal(res.total, res.lucky ? `GESAMTGEWINN ×${res.lucky.mult}` : 'GESAMTGEWINN');
      if (res.total >= fs.bet * 30) {
        countUp(winNum, 0, res.total, 1500);
        await bigWin(res.jackpot ? 'jackpot' : 'mega', res.total);
      } else {
        sfx.win();
        await countUp(winNum, 0, res.total, Math.min(1100, 300 + res.total / 2));
      }
    } else if (!res.retrigger) msg.textContent = `Freispiel ${fs.played} von ${fs.total}`;
    if (res.retrigger) {
      markCells(res.scatter.cells);
      msg.textContent = `+${res.retrigger} FREISPIELE!`;
      toast(`+${res.retrigger} Freispiele!`, 'win');
      sfx.bigWin();
      confetti(120);
      await sleep(calm() ? 200 : 900);
    }
    await sleep(calm() ? 100 : res.total ? 900 : 250);
    reels.forEach(({ reel }) => reel.classList.remove('is-expanded'));
    machine.classList.remove('is-winning');
  }

  async function endFeature() {
    const f = fs;
    fs = null;
    st.setFeature(null);
    st.bonusWin('slots', f.won, 0, { machine: m.id, kind: f.won >= f.bet * 10 ? 'bonus' : null });
    st.maxCounter('fsBest', f.won);
    if (duel) duelScore += f.won;
    paintFs();
    paintAfford();
    clearLines();
    winNum.textContent = fmt(f.won);
    msg.textContent = `Freispiele beendet – Gesamtgewinn ${fmt(f.won)} Chips!`;
    showTotal(f.won, 'GESAMTGEWINN FREISPIELE', true);
    const ratio = f.won / f.bet;
    if (ratio >= 10) await bigWin(ratio >= 30 ? 'mega' : 'big', f.won);
    if (!alive) return;
    const final = await summaryDialog(f);
    if (!alive) return;
    winNum.textContent = fmt(final);
    if (final !== f.won) msg.textContent = final > f.won ? `Risiko gewonnen: ${fmt(final)} Chips!` : 'Risiko verloren.';
    paintAfford();
  }

  // ---------- Dialoge der Freispiele
  function upgradeDialog() {
    return new Promise((resolve) => {
      const segs = L.upgradeWheel(m, fs.scatters);
      const big = F.spins * 2;
      const n20 = segs.filter((x) => x === big).length;
      const R = 120;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '-130 -130 260 260');
      svg.setAttribute('class', 'uw__svg');
      const rot = document.createElementNS(NS, 'g');
      const step = 360 / segs.length;
      segs.forEach((v, i) => {
        const a0 = ((i * step - 90) * Math.PI) / 180;
        const a1 = (((i + 1) * step - 90) * Math.PI) / 180;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', `M0 0 L ${R * Math.cos(a0)} ${R * Math.sin(a0)} A ${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`);
        p.setAttribute('class', `uw__seg${v === big ? ' is-big' : ''}${i % 2 ? ' is-alt' : ''}`);
        rot.append(p);
        const am = (((i + 0.5) * step - 90) * Math.PI) / 180;
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', String(78 * Math.cos(am)));
        t.setAttribute('y', String(78 * Math.sin(am)));
        t.setAttribute('class', `uw__label${v === big ? ' is-big' : ''}`);
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dominant-baseline', 'central');
        t.setAttribute('transform', `rotate(${(i + 0.5) * step} ${78 * Math.cos(am)} ${78 * Math.sin(am)})`);
        t.textContent = String(v);
        rot.append(t);
      });
      const hub = document.createElementNS(NS, 'circle');
      hub.setAttribute('r', '26');
      hub.setAttribute('class', 'uw__hub');
      svg.append(rot, hub);
      const result = el('p.uw__result', { 'aria-live': 'polite' }, n20 === segs.length ? 'Alle Felder zeigen 20 – garantiert!' : `${n20} von ${segs.length} Feldern bringen ${big} Freispiele.`);
      const btn = el('button.btn.btn--gold.btn--xl', { type: 'button' }, 'Upgrade-Rad drehen');
      const body = el('div.uw',
        el('div.uw__scatters', Array.from({ length: fs.scatters }, () => el('span.uw__scatter', { html: symSvg(m.token.sym) }))),
        el('div.uw__title', `${F.spins} FREISPIELE!`),
        el('p.uw__lead', `Dreh das Upgrade-Rad – mit Glück werden daraus ${big}!`),
        el('div.uw__wheel', svg, el('div.uw__pointer')),
        result,
        btn);
      featureDlg = modal({ body, cls: 'modal--fs', dismissable: false, onClose: () => { featureDlg = null; resolve(); } });
      let spun = false;
      btn.addEventListener('click', async () => {
        if (spun) { featureDlg?.close(); return; }
        spun = true;
        btn.disabled = true;
        sfx.whoosh();
        const idx = L.rollUpgrade(m, fs);
        st.setFeature(fs);
        if (fs.upgraded) st.bump('fsUpgrades');
        const jitter = (randInt(60) - 30) / 100;
        const target = 360 * 6 - (idx + 0.5 + jitter * 0.8) * step;
        const dur = calm() ? 400 : 3600;
        rot.style.transformOrigin = '0 0';
        rot.style.transition = `transform ${dur}ms cubic-bezier(.1,.7,.15,1)`;
        rot.style.transform = `rotate(${target}deg)`;
        const tick = setInterval(() => sfx.tick(), 120);
        await sleep(dur * 0.85);
        clearInterval(tick);
        await sleep(dur * 0.15 + 150);
        paintFs();
        if (fs.upgraded) {
          result.textContent = `🎉 UPGRADE! ${fs.total} FREISPIELE!`;
          result.classList.add('is-big');
          sfx.bigWin();
          confetti(180);
        } else {
          result.textContent = `${fs.total} Freispiele – viel Glück!`;
          sfx.win();
        }
        btn.textContent = 'Freispiele starten';
        btn.disabled = false;
      });
    });
  }

  function specialDialog() {
    return new Promise((resolve) => {
      const S = L.pickSpecial(m, fs);
      st.setFeature(fs);
      const box = el('div.sp__box', { html: symSvg(m.specials[0]) });
      const name = el('p.sp__name', '…');
      const btn = el('button.btn.btn--gold.btn--xl', { type: 'button', disabled: true }, 'Freispiele starten');
      const body = el('div.sp', el('div.uw__title', 'SPEZIALSYMBOL'), el('p.uw__lead', 'Dieses Symbol breitet sich in den Freispielen aus und zahlt auf allen Linien.'), box, name, btn);
      featureDlg = modal({ body, cls: 'modal--fs', dismissable: false, onClose: () => { featureDlg = null; resolve(); } });
      btn.addEventListener('click', () => featureDlg?.close());
      (async () => {
        const rounds = calm() ? 3 : 22;
        for (let i = 0; i < rounds; i++) {
          box.innerHTML = symSvg(m.specials[i % m.specials.length]);
          sfx.tick();
          await sleep(50 + i * i * 0.9);
          if (!featureDlg) return;
        }
        box.innerHTML = symSvg(S);
        box.classList.add('is-done');
        name.textContent = `${symName(S)} – zahlt ab 3 Walzen auf allen ${m.lines.length} Linien.`;
        sfx.bigWin();
        paintFs();
        btn.disabled = false;
        btn.focus({ preventScroll: true });
      })();
    });
  }

  function patternDialog() {
    return new Promise((resolve) => {
      const all = L.patterns(m);
      const chosen = L.pickPattern(m, fs);
      st.setFeature(fs);
      const grid = el('div.lp__grid', all.map((_, i) => patternMini(i)));
      const btn = el('button.btn.btn--gold.btn--xl', { type: 'button', disabled: true }, 'Freispiele starten');
      const result = el('p.uw__result', { 'aria-live': 'polite' }, 'Das Glücksmuster wird ausgelost …');
      const body = el('div.lp',
        el('div.uw__title', 'GLÜCKSMUSTER'),
        el('p.uw__lead', 'Eines dieser Muster wird dein Glücksmuster für alle Freispiele.'),
        grid,
        result,
        el('ul.lp__rules',
          el('li', 'Liegen auf dem Glücksmuster 3 gleiche Symbole von links (Wild zählt mit), zählt der ganze Dreh mehrfach.'),
          el('li', 'Erster Treffer ×2, zweiter ×3, dritter ×4 – je öfter es trifft, desto höher der Multiplikator.')),
        btn);
      featureDlg = modal({ body, cls: 'modal--fs.modal--lp', dismissable: false, onClose: () => { featureDlg = null; resolve(); } });
      btn.addEventListener('click', () => featureDlg?.close());
      (async () => {
        const nodes = [...grid.children];
        const rounds = calm() ? 1 : 2 * all.length + chosen + 1;
        for (let i = 0; i < rounds; i++) {
          nodes.forEach((n, k) => n.classList.toggle('is-on', k === i % all.length));
          sfx.tick();
          await sleep(calm() ? 0 : 60 + i * 6);
          if (!featureDlg) return;
        }
        nodes.forEach((n, k) => { n.classList.toggle('is-on', k === chosen); n.classList.toggle('is-off', k !== chosen); });
        result.textContent = `Dein Glücksmuster steht fest – es leuchtet golden auf den Walzen.`;
        result.classList.add('is-big');
        sfx.bigWin();
        paintFs();
        btn.disabled = false;
        btn.focus({ preventScroll: true });
      })();
    });
  }

  function summaryDialog(f) {
    return new Promise((resolve) => {
      let chosen = false;
      const amt = el('b.fs-sum__amount', '0');
      const canGamble = f.won > 0 && !duel;
      const stats = [`${f.played} Freispiele`];
      if (f.upgraded) stats.push('Upgrade auf 20');
      if (f.retriggers) stats.push(`${f.retriggers}× Nachschlag`);
      if (F.type === 'collect') stats.push(`Multiplikator bis ×${f.mult}`);
      if (F.type === 'expand' && f.special) stats.push(`Spezialsymbol ${symName(f.special)}`);
      if (f.pattern !== null && f.pattern !== undefined) stats.push(f.hits ? `Glücksmuster ${f.hits}× getroffen (bis ×${f.hits + 1})` : 'Glücksmuster nicht getroffen');
      if (f.best) stats.push(`Bester Dreh ${fmt(f.best)}`);
      const gambleBtn = (mode, label) => el('button.btn.btn--lg.btn--pink', {
        type: 'button',
        onclick: () => {
          chosen = true;
          featureDlg?.close();
          openGamble(f.won, { game: 'slots', stake: f.bet, mode }).then((v) => resolve(v));
        },
      }, label);
      const body = el('div.fs-sum',
        el('div.uw__title', 'FREISPIELE BEENDET'),
        el('p.fs-sum__label', `Gesamtgewinn aus ${f.played} Freispielen`),
        el('div.fs-sum__win', chipIcon(), amt),
        el('p.fs-sum__ratio', `= ${(f.won / f.bet).toLocaleString('de-DE', { maximumFractionDigits: 1 })}× dein Einsatz von ${fmt(f.bet)}`),
        el('p.fs-sum__stats', stats.join(' · ')),
        canGamble ? el('p.fs-sum__hint', 'Willst du den Gewinn riskieren? Rot/Schwarz oder die Risikoleiter – oder einfach nehmen.') : null,
        el('div.fs-sum__btns',
          el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => featureDlg?.close() }, f.won > 0 ? '✓ Nehmen' : 'Weiter'),
          canGamble ? gambleBtn('cards', '🃏 Rot/Schwarz') : null,
          canGamble ? gambleBtn('ladder', '🪜 Risikoleiter') : null));
      featureDlg = modal({ body, cls: 'modal--fs', dismissable: false, onClose: () => { featureDlg = null; if (!chosen) resolve(f.won); } });
      countUp(amt, 0, f.won, calm() ? 0 : 1200);
      if (f.won > 0) sfx.win();
    });
  }

  // ---------- Risiko-Angebot
  function showOffer(amount) {
    dismissOffer();
    offer = offerBar({
      amount, game: 'slots', stake: bet,
      onDone: (v) => {
        offer = null;
        if (!alive) return;
        clearInterval(cycleTimer);
        clearLines();
        winNum.textContent = fmt(v);
        msg.textContent = v > amount ? `Risiko gewonnen: ${fmt(v)} Chips!` : v === 0 ? 'Risiko verloren – weiter geht’s!' : `${fmt(v)} Chips genommen.`;
        paintAfford();
      },
    });
    offerSlot.replaceChildren(offer);
  }
  function dismissOffer() {
    if (offer) offer.dismiss();
    offer = null;
  }

  // ---------- Duell
  async function finishDuel() {
    if (duelDone) return;
    duelDone = true;
    paintAfford();
    msg.textContent = `Duell beendet: ${fmt(duelScore)} Chips gewonnen!`;
    if (duel.onDone) await duel.onDone(duelScore);
  }

  spinBtn.addEventListener('click', () => spin());
  const onKey = (e) => {
    if (e.code === 'Space' && !e.target.closest('input, textarea, button, a') && !document.querySelector('.modal-backdrop')) {
      e.preventDefault();
      spin();
    }
  };
  document.addEventListener('keydown', onKey);
  const offChips = st.on('chips', () => !spinning && paintAfford());

  renderGrid();
  paintPaytable();
  paintAfford();

  // Offene Freispiele (z. B. nach Neuladen) direkt hier weiterspielen.
  const open = st.feature();
  if (open && open.machine === m.id && !duel) setTimeout(() => alive && runFeature(open), 400);

  return {
    unmount: () => {
      alive = false;
      autoCtl.stop();
      autoCtl.close();
      clearInterval(cycleTimer);
      document.removeEventListener('keydown', onKey);
      offChips();
      dismissOffer();
      if (featureDlg) featureDlg.close();
      finalize();
      if (st.feature()) resolvePendingFeature();
      if (duel && !duelDone && duel.onLeave) duel.onLeave(duelScore, duelLeft);
    },
    guard: () => (duel && !duelDone && duelLeft < duel.spins
      ? 'Dein Duell läuft noch. Wenn du jetzt gehst, zählen nur die bisherigen Spins.'
      : null),
  };
}

/**
 * Offene Freispiele ohne Oberfläche zu Ende spielen (beim Verlassen oder nach dem Neuladen).
 * Jeder Spin wird genauso ausgewürfelt wie am Automaten.
 */
export function resolvePendingFeature() {
  const f = st.feature();
  if (!f) return null;
  const m = MACHINES[f.machine];
  if (!m) { st.setFeature(null); return null; }
  const already = f.won;
  if (!f.upgradeDone) {
    L.rollUpgrade(m, f);
    if (f.upgraded) st.bump('fsUpgrades');
  }
  if (m.feature.type === 'expand' && !f.special) L.pickSpecial(m, f);
  if (f.pattern === null || f.pattern === undefined) L.pickPattern(m, f);
  while (L.featureLeft(f) > 0) {
    const { res } = L.playFreeSpin(m, f);
    if (res.total) st.give(res.total);
  }
  st.setFeature(null);
  st.bonusWin('slots', f.won, 0, { machine: m.id, kind: f.won >= f.bet * 10 ? 'bonus' : null });
  st.maxCounter('fsBest', f.won);
  if (f.won > already || f.played) toast(`Deine Freispiele bei ${m.name} wurden fertig gespielt: ${fmt(f.won)} Chips gewonnen.`, 'win', 5000);
  return f;
}
