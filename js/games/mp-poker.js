// Poker gegen Freunde: Texas Hold'em mit 2–6 Freunden an einem Server-Tisch.
// Der Server mischt, verteilt und wertet aus (js/games/mp-engine.js im Worker); jeder sieht nur seine Karten.
// Die App fragt etwa jede Sekunde den Tisch ab und zeichnet ihn neu.

import { el, fmt, calm } from '../util.js';
import * as st from '../state.js';
import { sfx } from '../audio.js';
import { cardEl, flipCard } from '../cards.js';
import { gameHeader, chipIcon, chipToken, modal, go, askAmount } from '../ui.js';
import { toast, confetti, floatText } from '../fx.js';
import { fetchPokerTables, createPokerTable, fetchPokerTable, pokerCommand, fetchFriends } from '../sync.js';
import { evaluate, describeHole } from './poker-logic.js';
import { rolesOf, paintRoles, actionBadge, actionHint, callout, actKind } from './poker-help.js';

const POSITIONS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const STREET = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River', showdown: 'Showdown' };
export const MP_MIN_BUYIN = 100;
export const MP_MAX_BUYIN = 1e9;

/** Freunde-Seite und Zähler am Freunde-Symbol neu laden lassen (Einladung angenommen/abgelehnt). */
const socialChanged = () => window.dispatchEvent(new Event('fc:social'));
const card = (c) => (c ? { r: c.slice(0, -1), s: c.slice(-1), id: c } : null);
const errText = (e) => ({
  chips: 'Dafür hast du gerade nicht genug Chips.',
  seated: 'Du sitzt schon an einem anderen Freundes-Tisch. Steh dort zuerst auf.',
  'not-friends': 'Einladen kannst du nur Freunde.',
  closed: 'Dieser Tisch ist schon geschlossen.',
  state: 'Das geht gerade nicht.',
  players: 'Es müssen mindestens zwei Spieler sitzen.',
  turn: 'Du bist gerade nicht dran.',
  unknown: 'Diesen Tisch gibt es nicht (mehr).',
}[e && e.message] || 'Der Server ist gerade nicht erreichbar. Versuch es gleich noch einmal.');

// ---------------------------------------------------------------- Einladungen & Tisch eröffnen

/** Einladungen und eigener Tisch (für Freunde-Seite und Poker-Lobby). */
export async function loadInvites() {
  try { return await fetchPokerTables(); } catch { return null; }
}

/** Tisch eröffnen: Buy-in abbuchen, Platz merken, an den Tisch gehen. */
export async function openTable(friendIds, buyIn) {
  if (st.mp()) { toast('Du sitzt schon an einem Freundes-Tisch.', 'warn'); go(`pokertisch/${st.mp().t}`); return false; }
  if (!st.canAfford(buyIn)) { sfx.error(); toast('Dafür hast du gerade nicht genug Chips.', 'warn'); return false; }
  try {
    const t = await createPokerTable(friendIds, buyIn);
    if (!st.take(buyIn)) { pokerCommand(t.id, 'leave').catch(() => {}); return false; }
    st.setMp({ t: t.id, buyIn, stack: buyIn, h: 0 });
    st.bump('mpTables');
    sfx.chips();
    go(`pokertisch/${t.id}`);
    return true;
  } catch (e) {
    sfx.error();
    toast(errText(e), 'warn', 4000);
    return false;
  }
}

/** Einladung annehmen: Buy-in zahlen und Platz nehmen. */
export async function joinTable(t) {
  const mine = st.mp();
  if (mine && mine.t !== t.id) { toast('Du sitzt schon an einem anderen Freundes-Tisch. Steh dort zuerst auf.', 'warn', 4000); return false; }
  if (mine && mine.t === t.id) { go(`pokertisch/${t.id}`); return true; }
  if (!st.canAfford(t.buyIn)) { sfx.error(); toast(`Für diesen Tisch brauchst du ${fmt(t.buyIn)} Chips.`, 'warn', 3500); return false; }
  try {
    await pokerCommand(t.id, 'join');
    if (!st.take(t.buyIn)) { pokerCommand(t.id, 'leave').catch(() => {}); return false; }
    st.setMp({ t: t.id, buyIn: t.buyIn, stack: t.buyIn, h: 0 });
    st.bump('mpTables');
    sfx.chips();
    socialChanged();
    go(`pokertisch/${t.id}`);
    return true;
  } catch (e) {
    sfx.error();
    toast(errText(e), 'warn', 4000);
    return false;
  }
}

export async function declineTable(t) {
  try { await pokerCommand(t.id, 'decline'); } catch (e) { toast(errText(e), 'warn'); }
  socialChanged();
}

/** Ausgezahlte Chips gutschreiben und Platz vergessen. */
function collect(cashout) {
  st.setMp(null);
  if (cashout > 0) st.give(cashout);
}

/** Beim Start: Platz an einem Tisch, von dem man schon aufgestanden ist (z. B. Antwort ging verloren)? */
export async function resolveMp() {
  const m = st.mp();
  if (!m || location.hash.startsWith(`#/pokertisch/${m.t}`)) return;
  try {
    const v = await fetchPokerTable(m.t);
    const me = v.seats[v.me];
    if (me.st === 'left' || v.closed) {
      collect(me.cashout || 0);
      if (me.cashout) toast(`Poker mit Freunden: ${fmt(me.cashout)} Chips gutgeschrieben.`, 'info', 4000);
    } else st.setMpStack(me.stack);
  } catch (e) {
    if (e.status === 404) {
      const back = m.stack;
      collect(back);
      if (back) toast(`Der Freundes-Tisch existiert nicht mehr – ${fmt(back)} Chips zurückgebucht.`, 'info', 4500);
    }
  }
}

// ---------------------------------------------------------------- Tisch

export function mount(root, rest = []) {
  const id = rest[0] || (st.mp() && st.mp().t) || '';
  if (!/^[a-z0-9]{8,40}$/.test(id)) { setTimeout(() => go('poker'), 0); return null; }

  let alive = true;
  let v = null; // letzte Sicht vom Server
  let offset = 0; // Server-Uhr minus eigene Uhr
  let inflight = false;
  let busy = false;
  let pollTimer = null;
  let tickTimer = null;
  let turnKey = '';
  let resultKey = '';
  let dealtHand = 0;
  let boardShown = 0;
  let lastLogN = 0;

  root.classList.add('view--fit');
  const sub = el('p.game-sub', 'Texas Hold’em · No-Limit · gegen Freunde');
  const head = gameHeader('Poker mit Freunden', '');
  head.querySelector('.game-head__titles').replaceChildren(el('h1.game-title', 'Poker mit Freunden'), sub);
  const stage = el('div.poker-stage');
  root.append(head, stage);

  let felt; let boardEl; let potEl; let streetEl; let blindsEl; let banner; let seatEls = []; let controls; let strengthEl; let logEl; let timerEl; let say; let sayKey = null;

  function build() {
    const n = v.seats.length;
    const pos = POSITIONS[n] || POSITIONS[6];
    seatEls = v.seats.map((s, i) => el(`div.pseat.pos-${pos[(i - v.me + n) % n]}${i === v.me ? '.is-human' : ''}`,
      el('div.pseat__cards'),
      el('div.pseat__plate',
        el('span.pseat__avatar', { style: { '--c': s.color } }, String(s.name || '?').slice(0, 1).toUpperCase()),
        el('div.pseat__info', el('b.pseat__name'), el('span.pseat__stack')),
        el('div.pseat__timer', el('i')),
        el('div.pseat__roles')),
      el('div.pseat__action'),
      el('div.pseat__hand'),
      el('div.pseat__bet')));
    boardEl = el('div.board-cards', Array.from({ length: 5 }, () => el('div.board-slot')));
    potEl = el('div.pot', chipIcon(), el('span', 'Pot '), el('b', '0'));
    streetEl = el('div.street');
    blindsEl = el('div.blinds');
    banner = el('div.table-banner.table-banner--poker', { 'aria-live': 'polite' });
    say = callout();
    felt = el('div.felt.felt--poker', el('div.felt__rim'), el('div.poker-center', say.node, streetEl, boardEl, potEl, blindsEl), ...seatEls, banner);
    strengthEl = el('div.hand-strength', { 'aria-live': 'polite' });
    timerEl = el('span.mp-clock');
    controls = el('div.poker-controls');
    logEl = el('ol.poker-log');
    const bottomBar = el('div.poker-info',
      el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: leave, 'aria-label': 'Aufstehen' }, '🚪', el('span.lbl', ' Aufstehen')),
      strengthEl,
      timerEl);
    stage.replaceChildren(
      el('div.gx.gx--poker.gx--mp', el('div.poker-fit', felt), bottomBar, el('div.gx__bar.poker-actionbar', say.barNode, controls)),
      el('details.poker-log-wrap', el('summary', '📜 Spielverlauf'), logEl),
      el('details.paytable', el('summary', '📋 Regeln am Freundes-Tisch'), el('ul.rules-list',
        el('li', 'Der Server mischt fair, verteilt die Karten und wertet aus – du siehst nur deine eigenen Karten, die anderen erst beim Showdown.'),
        el('li', 'Für jeden Zug hast du 30 Sekunden. Läuft die Zeit ab, wird automatisch geschoben (Check) oder gepasst (Fold). Wer zweimal die Zeit verpasst, setzt aus, bis er „Ich bin zurück“ drückt.'),
        el('li', 'Blinds: 1/100 des Buy-ins. Wer pleite ist, kann für den Buy-in nachkaufen.'),
        el('li', 'Aufstehen geht jederzeit: Dein Stack kommt sofort auf dein Konto. Läuft gerade eine Hand, passt du – gesetzte Chips bleiben im Pot.'))));
  }

  // ---------- Zeichnen
  const now = () => Date.now() + offset;
  const meSeat = () => v.seats[v.me];
  const seated = () => meSeat().st === 'seated';
  const inLiveHand = () => !!(v.hand && v.hand.phase !== 'done' && meSeat().inHand && !meSeat().folded);

  function paintSeats() {
    const h = v.hand;
    const res = h && h.phase === 'done' ? h.results : null;
    v.seats.forEach((s, i) => {
      const n = seatEls[i];
      const empty = s.st !== 'seated';
      n.classList.toggle('is-empty', empty);
      n.classList.toggle('is-away', !empty && s.away);
      n.classList.toggle('is-folded', s.folded && s.inHand);
      n.classList.toggle('is-allin', s.allIn && !s.folded);
      n.classList.toggle('is-turn', !!(h && h.phase === 'betting' && h.toAct === i));
      n.classList.toggle('is-winner', !!(res && res.winnings[i]));
      n.querySelector('.pseat__name').textContent = i === v.me ? `${s.name} (du)` : s.name;
      const stack = n.querySelector('.pseat__stack');
      if (s.st === 'invited') stack.textContent = 'eingeladen …';
      else if (s.st === 'declined') stack.textContent = 'hat abgesagt';
      else if (s.st === 'left') stack.textContent = 'aufgestanden';
      else stack.replaceChildren(chipIcon(), fmt(s.stack));
      const label = s.st === 'seated' && s.away ? 'setzt aus' : s.st === 'seated' && s.stack === 0 && !s.inHand ? 'pleite' : s.last || '';
      const act = n.querySelector('.pseat__action');
      act.textContent = label === s.last ? actionBadge(label, s.bet) : label;
      act.className = `pseat__action${label ? ' is-on' : ''} act--${actKind(label)}`;
      const betBox = n.querySelector('.pseat__bet');
      if (s.bet > 0) betBox.replaceChildren(chipToken(s.bet, { small: true }), el('span', fmt(s.bet)));
      else betBox.replaceChildren();
      betBox.classList.toggle('is-on', s.bet > 0);
      paintRoles(n.querySelector('.pseat__roles'), h ? rolesOf(i, v.dealer, h.sbIdx, h.bbIdx) : []);
    });
    potEl.querySelector('b').textContent = fmt(h ? (h.phase === 'done' ? 0 : h.pot) : 0);
    streetEl.textContent = h && h.phase !== 'done' ? STREET[h.street] || '' : '';
    blindsEl.textContent = `Freundes-Tisch · Blinds ${fmt(v.sb)}/${fmt(v.bb)}`;
  }

  function paintCards() {
    const h = v.hand;
    if (!h) return;
    // Neue Hand: Karten austeilen
    if (h.no !== dealtHand) {
      dealtHand = h.no;
      boardShown = 0;
      [...boardEl.children].forEach((x) => x.replaceChildren());
      felt.querySelectorAll('.card.is-best').forEach((c) => c.classList.remove('is-best'));
      let delay = 0;
      v.seats.forEach((s, i) => {
        const box = seatEls[i].querySelector('.pseat__cards');
        seatEls[i].querySelector('.pseat__hand').textContent = '';
        box.replaceChildren(...s.cards.map((c) => {
          const node = cardEl(card(c), { hidden: !c, deal: !calm(), delay, small: i !== v.me });
          delay += 90;
          return node;
        }));
      });
      if (delay) { sfx.card(); setTimeout(() => sfx.card(), Math.min(delay, 600)); }
    }
    // Board
    const slots = [...boardEl.children];
    let delay = 0;
    h.board.forEach((c, i) => {
      if (i < boardShown) return;
      slots[i].replaceChildren(cardEl(card(c), { deal: !calm(), delay }));
      setTimeout(() => sfx.card(), delay);
      delay += 180;
    });
    boardShown = h.board.length;
    // Showdown: Karten aufdecken
    if (h.phase === 'done' && h.results && h.results.showdown) {
      for (const i of h.results.shown) {
        const s = v.seats[i];
        const box = seatEls[i].querySelector('.pseat__cards');
        [...box.children].forEach((node, k) => { if (s.cards[k]) flipCard(node, card(s.cards[k])); });
        if (s.cards.every(Boolean) && h.board.length === 5) seatEls[i].querySelector('.pseat__hand').textContent = evaluate([...s.cards, ...h.board].map(card)).name;
      }
    }
  }

  function paintStrength() {
    const me = meSeat();
    const h = v.hand;
    if (!h || !me.inHand || !me.cards.length || !me.cards[0]) { strengthEl.className = 'hand-strength'; strengthEl.textContent = ''; return; }
    if (me.folded) {
      strengthEl.className = 'hand-strength is-on';
      strengthEl.textContent = h.phase === 'done' ? '' : 'Du hast gepasst – die anderen spielen die Hand zu Ende.';
      return;
    }
    const hole = me.cards.map(card);
    const board = h.board.map(card);
    const key = `${h.no}|${h.board.length}|${v.seats.filter((s) => s.inHand && !s.folded).length}|${h.phase === 'done'}`;
    if (strengthEl.dataset.key === key) return;
    strengthEl.dataset.key = key;
    const name = board.length ? evaluate([...hole, ...board]).name : describeHole(hole);
    strengthEl.className = 'hand-strength is-on';
    strengthEl.replaceChildren(el('span', 'Deine Hand: '), el('b', name));
  }

  function paintTimer() {
    const h = v && v.hand;
    seatEls.forEach((n) => n.querySelector('.pseat__timer').classList.remove('is-on'));
    if (!h || h.phase !== 'betting' || h.toAct < 0) { timerEl.textContent = ''; return; }
    const left = Math.max(0, h.deadline - now());
    const pct = Math.min(100, (left / 30000) * 100);
    const bar = seatEls[h.toAct].querySelector('.pseat__timer');
    bar.classList.add('is-on');
    bar.classList.toggle('is-low', left < 8000);
    bar.firstChild.style.width = `${pct}%`;
    const who = h.toAct === v.me ? 'Du' : v.seats[h.toAct].name;
    timerEl.textContent = `⏱ ${who}: ${Math.ceil(left / 1000)} s`;
    timerEl.classList.toggle('is-low', left < 8000 && h.toAct === v.me);
  }

  function paintLog() {
    const fresh = v.log.filter((x, k) => k >= v.log.length - 25);
    logEl.replaceChildren(...fresh.slice().reverse().map((x) => el(`li${x.x.startsWith('—') ? '.sys' : /gewinnt|teilen/.test(x.x) ? '.win' : ''}`, x.x)));
    // Geräusche für neue Aktionen
    const n = v.log.length ? JSON.stringify(v.log[v.log.length - 1]) : '';
    if (lastLogN && n && n !== lastLogN) {
      const last = v.log[v.log.length - 1].x;
      if (/: Fold/.test(last)) sfx.fold();
      else if (/: Check/.test(last)) sfx.check();
      else if (/: (Call|Bet|Raise|All-in)/.test(last)) sfx.chips();
    }
    lastLogN = n || lastLogN;
  }

  // Ansage in der Tischmitte: der neueste Eintrag im Spielverlauf, für Einsteiger erklärt.
  function paintCallout() {
    if (!v.log.length) return;
    const last = v.log[v.log.length - 1];
    const key = `${last.n}|${v.log.length}|${last.x}`;
    if (key === sayKey) return;
    sayKey = key;
    const h = v.hand;
    const nm = (name) => (name === meSeat().name ? 'Du' : name);
    const x = last.x;
    let m;
    if ((m = x.match(/^— Hand #(\d+) · Dealer: (.+?) · /)) && h) {
      const n = (i) => nm(v.seats[i].name);
      const verb = (i) => (i === v.me ? 'zahlst' : 'zahlt');
      say.say('', `Hand #${m[1]}`, `${nm(m[2])} ${nm(m[2]) === 'Du' ? 'bist' : 'ist'} Dealer · ${n(h.sbIdx)} ${verb(h.sbIdx)} Small Blind ${fmt(v.sb)} · ${n(h.bbIdx)} ${verb(h.bbIdx)} Big Blind ${fmt(v.bb)} (Pflichteinsätze)`, 'hand');
    } else if ((m = x.match(/^(.+): (Fold|Check|Call|Bet|Raise|All-in)(?: \(([\d.]+)\))?( · Zeit abgelaufen)?$/))) {
      const bet = m[3] ? Number(m[3].replace(/\./g, '')) : 0;
      say.say(nm(m[1]), actionBadge(m[2], bet), `${actionHint(m[2], { bet, sb: v.sb, bb: v.bb, toCall: 1 })}${m[4] ? ' (Zeit abgelaufen)' : ''}`, actKind(m[2]));
    } else if ((m = x.match(/^(Flop|Turn|River): /))) {
      say.say('', m[1], { Flop: 'Drei Gemeinschaftskarten liegen offen – jeder darf sie nutzen', Turn: 'Die vierte Gemeinschaftskarte – neue Setzrunde', River: 'Die fünfte und letzte Gemeinschaftskarte – letzte Setzrunde' }[m[1]], 'street');
    } else if (/^Showdown: /.test(x)) {
      say.say('', 'Showdown', 'Alle zeigen ihre Karten – die beste Hand aus 5 Karten gewinnt', 'street');
    } else if (/gewinnt|teilen sich/.test(x)) {
      say.say('', x, '', 'win');
    } else {
      say.say('', x, '', '');
    }
  }

  // ---------- Steuerung
  async function send(cmd, amount = 0) {
    if (busy) return null;
    busy = true;
    controls.classList.add('is-busy');
    try {
      const r = await pokerCommand(id, cmd, amount);
      if (r.table) apply(r.table);
      return r;
    } catch (e) {
      sfx.error();
      toast(errText(e), 'warn');
      return null;
    } finally {
      busy = false;
      if (controls) controls.classList.remove('is-busy');
    }
  }

  function turnControls() {
    const h = v.hand;
    const L = h.legal;
    const me = meSeat();
    const step = Math.max(1, v.sb);
    const pot = h.pot;
    const minTo = L.minRaiseTo;
    const maxTo = L.maxRaiseTo;
    let amount = Math.min(maxTo, Math.max(minTo, h.currentBet + Math.round(pot * 0.5 / step) * step));
    const amtLabel = el('b');
    const raiseBtn = el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => send(amount >= maxTo ? 'allin' : 'raise', amount) });
    const paintRaise = () => {
      amtLabel.textContent = fmt(amount);
      raiseBtn.replaceChildren(amount >= maxTo ? 'ALL-IN' : h.currentBet === 0 ? 'BET' : 'RAISE', el('small', amount >= maxTo ? fmt(maxTo) : `auf ${fmt(amount)}`));
    };
    const slider = el('input.slider', {
      type: 'range', min: minTo, max: maxTo, step, value: amount, 'aria-label': 'Erhöhen auf',
      oninput: (e) => { amount = Number(e.target.value); paintRaise(); },
    });
    const preset = (label, to) => el('button.chip-btn', { type: 'button', onclick: () => { amount = Math.max(minTo, Math.min(maxTo, to)); slider.value = amount; paintRaise(); sfx.click(); } }, label);
    paintRaise();
    const row = el('div.btn-row.btn-row--actions',
      el('button.btn.btn--ghost.btn--lg', { type: 'button', onclick: () => send('fold') }, 'FOLD', el('small', 'Passen')),
      L.check
        ? el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => send('check') }, 'CHECK', el('small', 'Schieben'))
        : el('button.btn.btn--green.btn--lg', { type: 'button', onclick: () => send('call') }, L.callAmount >= me.stack ? 'CALL ALL-IN' : 'CALL', el('small', fmt(L.callAmount))),
      L.raise && maxTo > minTo ? raiseBtn : null,
      L.allIn ? el('button.btn.btn--pink.btn--lg', { type: 'button', onclick: () => send('allin') }, 'ALL-IN', el('small', fmt(me.stack))) : null);
    const raiseBox = L.raise && maxTo > minTo ? el('div.raise-box',
      el('div.raise-box__presets', preset('Min', minTo), preset('½ Pot', h.currentBet + Math.round(pot / 2 / step) * step), preset('Pot', h.currentBet + Math.round(pot / step) * step), preset('2× Pot', h.currentBet + Math.round((pot * 2) / step) * step)),
      el('label.raise-box__slider', el('span', 'Erhöhen auf'), slider, amtLabel)) : null;
    return [el('div.your-turn', '🔔 Du bist dran!'), raiseBox, row].filter(Boolean);
  }

  function resultLines() {
    const h = v.hand;
    const res = h.results;
    return res.pots.filter((p) => !p.uncontested || !res.showdown).map((p, k) => {
      const names = p.winners.map((w) => (w === v.me ? 'Du' : v.seats[w].name));
      const hand = res.showdown && h.board.length === 5 ? evaluate([...v.seats[p.winners[0]].cards, ...h.board].map(card)).name : '';
      const potName = res.pots.length > 1 ? (k === 0 ? 'den Hauptpot' : `Side-Pot ${k}`) : '';
      if (names.length > 1) return `Split! ${names.join(' & ')} teilen sich ${potName || 'den Pot'} (${fmt(p.amount)})${hand ? ` mit ${hand}` : ''}.`;
      const verb = names[0] === 'Du' ? 'gewinnst' : 'gewinnt';
      return `${names[0]} ${verb} ${potName ? `${potName} ` : ''}${fmt(p.amount)}${hand ? ` mit ${hand}` : ''}${!res.showdown ? ' – alle anderen haben gepasst' : ''}.`;
    }).slice(0, 3);
  }

  function paintControls() {
    const me = meSeat();
    const h = v.hand;
    let key;
    let parts;
    if (v.closed && me.st !== 'seated') {
      key = 'closed';
      parts = [el('p.mp-note', me.st === 'left' ? 'Du bist aufgestanden.' : 'Dieser Tisch ist geschlossen.'), el('div.btn-row', el('button.btn.btn--gold', { type: 'button', onclick: () => go('poker') }, 'Zur Poker-Lobby'))];
    } else if (me.st === 'invited') {
      key = 'invited';
      const host = v.seats.find((s) => s.id === v.host) || v.seats[0];
      parts = [el('p.mp-note', `${host.name} lädt dich ein · Buy-in ${fmt(v.buyIn)} Chips`),
        el('div.btn-row',
          el('button.btn.btn--gold', { type: 'button', onclick: () => joinTable({ id, buyIn: v.buyIn }).then(() => poll()) }, `Annehmen (${fmt(v.buyIn)})`),
          el('button.btn.btn--ghost', { type: 'button', onclick: async () => { await declineTable({ id }); go('poker'); } }, 'Ablehnen'))];
    } else if (me.st !== 'seated') {
      key = 'gone';
      parts = [el('p.mp-note', me.st === 'left' ? 'Du bist aufgestanden.' : 'Du hast abgesagt.'), el('div.btn-row', el('button.btn.btn--gold', { type: 'button', onclick: () => go('poker') }, 'Zur Poker-Lobby'))];
    } else if (!v.started) {
      const ready = v.seats.filter((s) => s.st === 'seated').length;
      const waiting = v.seats.filter((s) => s.st === 'invited').length;
      key = `wait|${ready}|${waiting}`;
      parts = [el('p.mp-note', ready < 2 ? `Warte auf deine Freunde … (${waiting} eingeladen)` : `${ready} Spieler sitzen${waiting ? `, ${waiting} noch eingeladen` : ''}. Los geht’s?`),
        el('div.btn-row', el('button.btn.btn--gold.btn--lg', { type: 'button', disabled: ready < 2, onclick: () => send('start') }, '▶ Spiel starten'))];
    } else if (me.away) {
      key = 'away';
      parts = [el('p.mp-note', 'Du setzt gerade aus (Zeit zweimal verpasst).'), el('div.btn-row', el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => send('back') }, '🙋 Ich bin zurück'))];
    } else if (h && h.phase === 'betting' && h.toAct === v.me && h.legal) {
      key = `turn|${h.no}|${h.street}|${h.currentBet}|${me.bet}`;
      if (key !== turnKey) sfx.click();
      parts = null;
      if (key !== turnKey) { turnKey = key; controls.replaceChildren(...turnControls()); }
      return;
    } else if (me.stack === 0 && !inLiveHand()) {
      key = 'broke';
      parts = [el('p.mp-note', 'Dein Stack ist leer. 😬'), el('div.btn-row',
        el('button.btn.btn--gold', { type: 'button', disabled: !st.canAfford(v.buyIn), onclick: rebuy }, `Nachkaufen (${fmt(v.buyIn)})`),
        el('button.btn.btn--ghost', { type: 'button', onclick: leave }, 'Aufstehen'))];
    } else if (h && h.phase === 'done' && h.results) {
      const left = Math.max(0, Math.ceil((h.nextAt - now()) / 1000));
      key = `done|${h.no}|${left}`;
      const ready = v.seats.filter((s) => s.st === 'seated' && s.stack > 0 && !s.away).length;
      parts = [el('div.poker-result', resultLines().map((l) => el('div', l))),
        el('p.mp-note', ready < 2 ? 'Warte auf Mitspieler für die nächste Hand …' : `Nächste Hand in ${left} s`)];
    } else if (!h) {
      key = 'nohand';
      parts = [el('p.mp-note', 'Warte auf Mitspieler für die nächste Hand …')];
    } else {
      key = 'others';
      parts = [];
    }
    if (key === turnKey) return;
    turnKey = key;
    controls.replaceChildren(...parts);
  }

  function paintResult() {
    const h = v.hand;
    if (!h || h.phase !== 'done' || !h.results) { banner.className = 'table-banner table-banner--poker'; return; }
    const key = `r${h.no}`;
    if (resultKey === key) return;
    resultKey = key;
    const res = h.results;
    const lines = resultLines();
    banner.className = 'table-banner table-banner--poker is-on';
    banner.replaceChildren(...lines.map((l) => el('div', l)));
    for (const [w, amt] of Object.entries(res.winnings)) floatText(seatEls[w], `+${fmt(amt)}`);
    if (res.showdown) {
      sfx.flip();
      const best = new Set();
      res.pots.filter((p) => !p.uncontested).forEach((p) => p.winners.forEach((w) => {
        const s = v.seats[w];
        if (s.cards.every(Boolean) && h.board.length === 5) evaluate([...s.cards, ...h.board].map(card)).best.forEach((c) => best.add(c.id));
      }));
      felt.querySelectorAll('.card').forEach((c) => c.classList.toggle('is-best', best.has(c.dataset.id)));
    }
    // Statistik: jede Hand nur einmal verbuchen
    const me = meSeat();
    const m = st.mp();
    if (me.inHand && m && m.t === id && (m.h || 0) < h.no) {
      st.setMp({ ...m, stack: me.stack, h: h.no });
      const won = res.winnings[v.me] || 0;
      const stake = me.committed;
      const iWon = won > stake;
      const myEval = res.showdown && me.cards.every(Boolean) && h.board.length === 5 ? evaluate([...me.cards, ...h.board].map(card)) : null;
      st.round('poker', stake, won, {
        mpHands: 1,
        mpPots: iWon ? 1 : 0,
        pokerPots: iWon ? 1 : 0,
        foldWins: iWon && !res.showdown ? 1 : 0,
        allinWins: iWon && res.showdown && me.allIn ? 1 : 0,
        monster: iWon && myEval && myEval.cat >= 6 ? 1 : 0,
        bigWins: won - stake >= v.bb * 100 ? 1 : 0,
      });
      if (iWon) { sfx.win(); confetti(won - stake >= v.bb * 30 ? 160 : 70, innerWidth / 2, innerHeight * 0.5); } else if (stake > 0) sfx.lose();
    }
  }

  function apply(next) {
    const first = !v;
    offset = next.now - Date.now();
    v = next;
    if (first) build();
    const me = meSeat();
    // Abgerechnet (aufgestanden, auch von einem anderen Gerät): gutschreiben
    const m = st.mp();
    if (m && m.t === id) {
      if (me.st === 'left' || (v.closed && me.st !== 'seated')) {
        collect(me.cashout || 0);
        if (me.cashout) toast(`${fmt(me.cashout)} Chips zurück auf dein Konto.`, 'win');
      } else st.setMpStack(me.stack);
    }
    const host = v.seats.find((s) => s.id === v.host) || v.seats[0];
    sub.textContent = `Texas Hold’em · No-Limit · ${host.name}s Tisch · Buy-in ${fmt(v.buyIn)}`;
    paintSeats();
    paintCards();
    paintStrength();
    paintResult();
    paintControls();
    paintTimer();
    paintLog();
    paintCallout();
  }

  async function poll() {
    if (!alive || inflight) return;
    inflight = true;
    try {
      const next = await fetchPokerTable(id);
      if (alive) apply(next);
    } catch (e) {
      if (!alive) return;
      if (e.status === 404) {
        stage.replaceChildren(el('div.panel.mp-missing', el('h2', 'Tisch nicht gefunden'), el('p', 'Diesen Freundes-Tisch gibt es nicht (mehr).'), el('button.btn.btn--gold', { type: 'button', onclick: () => go('poker') }, 'Zur Poker-Lobby')));
        const m = st.mp();
        if (m && m.t === id) collect(m.stack);
        stop();
      } else if (!v) stage.replaceChildren(el('p.mp-note', 'Verbinde mit dem Tisch …'));
    } finally {
      inflight = false;
    }
  }

  function stop() {
    clearInterval(pollTimer);
    clearInterval(tickTimer);
    pollTimer = null;
  }

  async function rebuy() {
    if (!st.canAfford(v.buyIn)) { sfx.error(); return; }
    const r = await send('rebuy');
    if (r && r.ok) {
      st.take(v.buyIn);
      st.setMpStack(meSeat().stack);
      sfx.chips();
      toast(`Du kaufst für ${fmt(v.buyIn)} nach.`, 'info');
    }
  }

  async function standUp() {
    const r = await send('leave');
    if (!r || !r.ok) return false;
    // apply() hat schon gutgeschrieben, falls die Sicht „left“ zeigt; sonst hier.
    const m = st.mp();
    if (m && m.t === id) {
      collect(r.cashout || 0);
      if (r.cashout) toast(`${fmt(r.cashout)} Chips zurück auf dein Konto.`, 'win');
    }
    return true;
  }

  async function leave() {
    if (!v || !seated()) { go('poker'); return; }
    if (inLiveHand()) {
      const ok = await new Promise((res) => {
        let a = false;
        modal({ title: 'Aufstehen?', body: el('p', 'Die Hand läuft noch. Wenn du jetzt gehst, passt du automatisch und deine gesetzten Chips bleiben im Pot.'),
          actions: [{ label: 'Bleiben' }, { label: 'Aufstehen', cls: 'btn--pink', onClick: () => { a = true; } }], onClose: () => res(a) });
      });
      if (!ok) return;
    }
    if (await standUp()) go('poker');
  }

  poll();
  pollTimer = setInterval(() => { if (document.visibilityState === 'visible' || Date.now() % 5000 < 1000) poll(); }, 1000);
  tickTimer = setInterval(() => { if (v) { paintTimer(); if (v.hand && v.hand.phase === 'done') paintControls(); } }, 250);

  return {
    guard: () => (v && seated() ? (inLiveHand()
      ? 'Wenn du den Tisch verlässt, stehst du auf: Du passt in der laufenden Hand, dein restlicher Stack kommt auf dein Konto.'
      : 'Wenn du den Tisch verlässt, stehst du auf und dein Stack kommt auf dein Konto.') : null),
    unmount: () => {
      alive = false;
      stop();
      if (v && seated()) standUp();
    },
  };
}

// ---------------------------------------------------------------- Lobby-Bereich (in der Poker-Lobby)

/** Abschnitt „Mit Freunden spielen“: eigener Tisch, Einladungen, neuen Tisch eröffnen. */
export function friendsSection() {
  const box = el('section.panel.mp-lobby');
  let friendRows = null;
  let picked = new Set();
  let buyIn = Math.min(Math.max(MP_MIN_BUYIN, Number(localStorage.getItem('friendsCasino.mpBuyIn')) || 1000), Math.max(MP_MIN_BUYIN, st.chips()));
  let invites = null;

  function paint() {
    const m = st.mp();
    const parts = [el('div.panel__head', el('h2', '👥 Mit Freunden spielen'), el('span.link', '2–6 Spieler'))];
    if (m) {
      parts.push(el('p', 'Du sitzt gerade an einem Freundes-Tisch.'),
        el('button.btn.btn--gold.btn--lg', { type: 'button', onclick: () => go(`pokertisch/${m.t}`) }, '🃏 Zurück an den Tisch'));
      box.replaceChildren(...parts);
      return;
    }
    const inv = (invites || []).filter((t) => t.st === 'invited');
    if (inv.length) {
      parts.push(el('h3.fduels__sub', 'Einladungen'), ...inv.map((t) => el('div.mp-invite',
        el('div.mp-invite__text', el('b', `${t.hostName} lädt dich ein`),
          el('small', `Buy-in ${fmt(t.buyIn)} · Blinds ${fmt(t.sb)}/${fmt(t.bb)} · ${t.seats.filter((s) => s.st === 'seated').length} sitzen`)),
        el('div.mp-invite__btns',
          el('button.btn.btn--gold.btn--sm', { type: 'button', onclick: () => joinTable(t) }, 'Annehmen'),
          el('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: async () => { await declineTable(t); refresh(); } }, 'Ablehnen')))));
    }
    if (friendRows === null) {
      parts.push(el('p.muted', 'Lade Freunde …'));
      box.replaceChildren(...parts);
      return;
    }
    if (!friendRows.length) {
      parts.push(el('p.muted', 'Sobald du Freunde hast, kannst du sie hier an deinen eigenen Tisch einladen.'),
        el('button.btn.btn--cyan', { type: 'button', onclick: () => go('freunde') }, '🤝 Freunde finden'));
      box.replaceChildren(...parts);
      return;
    }
    const { sb, bb } = { bb: Math.max(2, Math.round(buyIn / 100)), sb: Math.max(1, Math.floor(Math.max(2, Math.round(buyIn / 100)) / 2)) };
    parts.push(
      el('h3.fduels__sub', 'Eigenen Tisch eröffnen'),
      el('div.mp-pick', friendRows.map((p) => el(`button.mp-pick__f${picked.has(p.id) ? '.is-on' : ''}`, {
        type: 'button', 'aria-pressed': String(picked.has(p.id)),
        onclick: () => {
          if (picked.has(p.id)) picked.delete(p.id);
          else if (picked.size < 5) picked.add(p.id);
          else toast('Höchstens 5 Freunde – der Tisch hat 6 Plätze.', 'info');
          sfx.click();
          paint();
        },
      }, el('span.avatar', { style: { '--c': p.color } }, String(p.name).slice(0, 1).toUpperCase()), el('span', p.name)))),
      el('div.mp-buyin',
        el('span', 'Buy-in für alle'),
        el('button.btn.btn--ghost.btn--sm', {
          type: 'button',
          onclick: async () => {
            const n = await askAmount({ title: 'Buy-in', value: buyIn, min: MP_MIN_BUYIN, max: Math.max(MP_MIN_BUYIN, st.chips()) });
            if (n) { buyIn = n; localStorage.setItem('friendsCasino.mpBuyIn', String(n)); paint(); }
          },
        }, chipIcon(), fmt(buyIn), ' ✎'),
        el('small', `Blinds ${fmt(sb)}/${fmt(bb)}`)),
      el('button.btn.btn--gold.btn--lg', {
        type: 'button', disabled: !picked.size || !st.canAfford(buyIn),
        onclick: (e) => { e.currentTarget.disabled = true; openTable([...picked], buyIn); },
      }, picked.size ? `Tisch eröffnen & ${picked.size} einladen` : 'Freunde auswählen'),
      el('p.muted', 'Jeder zahlt denselben Buy-in. Der Server mischt und verteilt – jeder sieht nur seine eigenen Karten.'));
    box.replaceChildren(...parts);
  }

  async function refresh() {
    const [inv, fr] = await Promise.all([loadInvites(), fetchFriends(st.friends()).catch(() => [])]);
    invites = inv;
    friendRows = fr.map((p) => ({ id: p.id, name: p.name, color: (p.info && p.info.color) || '#b46bff' })).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    paint();
  }
  paint();
  refresh();
  return box;
}
