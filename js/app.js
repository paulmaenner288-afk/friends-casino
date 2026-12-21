// Start der App: Kopfzeile, Navigation, Anmeldung, Erfolge, Geräte-Wechsel.

import { el, $, $$, fmt, cleanName } from './util.js';
import * as st from './state.js';
import { checkAchievements } from './achievements.js';
import { initSync, push, fetchSave, onSync } from './sync.js';
import { sfx, unlockAudio, isMuted, setMuted, onMute } from './audio.js';
import { injectDefs } from './symbols.js';
import { toast, confetti, coinRain, countUp } from './fx.js';
import { modal, confirmDialog, closeModals, go, logoEl } from './ui.js';
import { settlePendingGamble } from './gamble.js';

import * as lobby from './views/lobby.js';
import * as leaderboard from './views/leaderboard.js';
import * as profile from './views/profile.js';
import * as rules from './views/rules.js';
import * as slots from './games/slots.js';
import * as blackjack from './games/blackjack.js';
import * as poker from './games/poker.js';
import * as mpPoker from './games/mp-poker.js';
import * as roulette from './games/roulette.js';
import * as scratch from './games/scratch.js';
import * as coinflip from './games/coinflip.js';
import * as baccarat from './games/baccarat.js';
import * as videopoker from './games/videopoker.js';
import * as threecard from './games/threecard.js';
import * as caribbean from './games/caribbean.js';
import * as letitride from './games/letitride.js';
import * as paigow from './games/paigow.js';
import * as hilo from './games/hilo.js';
import * as casinowar from './games/casinowar.js';
import * as dragontiger from './games/dragontiger.js';
import * as reddog from './games/reddog.js';
import * as andarbahar from './games/andarbahar.js';
import * as craps from './games/craps.js';
import * as sicbo from './games/sicbo.js';
import * as chuckaluck from './games/chuckaluck.js';
import * as wheel from './games/wheel.js';
import * as dice from './games/dice.js';
import * as limbo from './games/limbo.js';
import * as crash from './games/crash.js';
import * as mines from './games/mines.js';
import * as tower from './games/tower.js';
import * as chicken from './games/chicken.js';
import * as plinko from './games/plinko.js';
import * as horses from './games/horses.js';
import * as pusher from './games/pusher.js';
import * as keno from './games/keno.js';
import * as lotto from './games/lotto.js';
import * as bingo from './games/bingo.js';
import * as friends from './views/friends.js';
import * as admin from './views/admin.js';
import * as player from './views/player.js';
import { attachHowto } from './howto.js';

const ROUTES = {
  '': lobby, slots, blackjack, poker, roulette, rubbellos: scratch, coinflip, rangliste: leaderboard, profil: profile, regeln: rules,
  freunde: friends, duell: { mount: friends.mountDuel }, admin, pokertisch: mpPoker, spieler: player,
};
// Neue Spiele: Pfad laut st.GAMES
Object.assign(ROUTES, {
  baccarat, videopoker, threecard, caribbean, letitride, paigow, hilo, casinowar, dragontiger, reddog, andarbahar,
  craps, sicbo, chuckaluck, gluecksrad: wheel, dice, limbo, crash, mines, tower, huehnerstrasse: chicken, plinko,
  pferderennen: horses, muenzschieber: pusher, keno, lotto, bingo,
});

let current = null; // { unmount, guard }
let currentPath = null;
let lastHash = location.hash;
let ignoreHash = false;
const view = $('#view');

// ---------------------------------------------------------------- Navigation

async function route() {
  if (ignoreHash) { ignoreHash = false; return; }
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, ...rest] = hash.split('/');

  if (path === 'uebertragen') {
    await handleTransfer(rest.join('/'));
    location.replace('#/');
    return;
  }
  if (path === 'freund') {
    // Freundes-Link: merken, notfalls erst anmelden, dann eintragen.
    friends.rememberInvite(rest[0] || '');
    if (!st.registered()) { onboarding(); return; }
    location.replace('#/freunde');
    friends.applyInvite();
    return;
  }
  if (!st.registered()) {
    onboarding();
    return;
  }
  friends.startDuelWatch();
  const mod = ROUTES[path] ?? lobby;
  const target = ROUTES[path] ? path : '';
  if (current && current.guard && currentPath !== target) {
    const msg = current.guard();
    if (msg) {
      const ok = await confirmDialog(msg, { ok: 'Verlassen', cancel: 'Bleiben', title: 'Tisch verlassen?' });
      if (!ok) {
        ignoreHash = true;
        location.hash = lastHash || '#/';
        return;
      }
    }
  }
  closeModals();
  if (current && current.unmount) {
    try { current.unmount(); } catch (e) { console.error(e); }
  }
  current = null;
  st.releaseAll();
  view.replaceChildren();
  view.className = `view view--${target || 'lobby'}`;
  currentPath = target;
  lastHash = location.hash;
  $$('[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === (target || 'lobby')));
  window.scrollTo(0, 0);
  try {
    const r = mod.mount(view, rest);
    current = typeof r === 'function' ? { unmount: r } : r || null;
    // „So geht's“-Knopf im Spielkopf (beim ersten Besuch eines Spiels öffnet er sich einmal von selbst).
    attachHowto(view, target, { auto: target !== 'pokertisch' && !st.feature() });
  } catch (e) {
    console.error(e);
    view.append(el('p.error', 'Da ist etwas schiefgelaufen. Bitte lade die Seite neu.'));
  }
}


// ---------------------------------------------------------------- Kopfzeile

let shown = 0;
let anim = null;
function renderBalance(target) {
  const num = $('#balance-num');
  const pill = $('#balance');
  if (!num) return;
  const from = shown;
  shown = target;
  if (anim) anim.cancelled = true;
  const token = { cancelled: false };
  anim = token;
  if (target > from) {
    pill.classList.remove('is-up');
    void pill.offsetWidth;
    pill.classList.add('is-up');
    const ms = Math.min(1500, 300 + (target - from) / 20);
    const t0 = performance.now();
    const step = (now) => {
      if (token.cancelled) return;
      const k = Math.min(1, (now - t0) / ms);
      num.textContent = fmt(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  } else {
    num.textContent = fmt(target);
    if (target < from) {
      pill.classList.remove('is-down');
      void pill.offsetWidth;
      pill.classList.add('is-down');
    }
  }
}

function initHeader() {
  const mute = $('#mute');
  const paint = (m) => {
    mute.textContent = m ? '🔇' : '🔊';
    mute.setAttribute('aria-label', m ? 'Ton einschalten' : 'Ton ausschalten');
    mute.setAttribute('aria-pressed', String(m));
  };
  paint(isMuted());
  mute.addEventListener('click', () => { unlockAudio(); setMuted(!isMuted()); sfx.click(); });
  onMute(paint);
  $('#balance').addEventListener('click', () => go('profil'));
  st.on('chips', renderBalance);
  st.on('name', () => paintPlayer());
  paintPlayer();
}

function paintPlayer() {
  const S = st.player();
  const av = $('#me-avatar');
  if (!S || !av) return;
  av.textContent = S.name.slice(0, 1).toUpperCase();
  av.style.setProperty('--c', S.color);
}

// ---------------------------------------------------------------- Erfolge

const queue = [];
let showing = false;
function announce(list) {
  queue.push(...list);
  if (showing) return;
  const next = () => {
    const a = queue.shift();
    if (!a) { showing = false; return; }
    showing = true;
    sfx.achievement();
    toast(el('div.ach-toast', el('span.ach-toast__icon', a.icon), el('div', el('small', 'Abzeichen freigeschaltet!'), el('b', a.name))), 'ach', 3200);
    confetti(60, innerWidth / 2, innerHeight - 120);
    setTimeout(next, 1400);
  };
  next();
}

// ---------------------------------------------------------------- Anmeldung

function onboarding() {
  if ($('.modal--welcome')) return;
  let color = st.COLORS[Math.floor(Math.random() * st.COLORS.length)];
  const input = el('input.input', { type: 'text', maxlength: 16, placeholder: 'Dein Spielername', autocomplete: 'nickname', 'aria-label': 'Spielername' });
  const err = el('p.form-error', { role: 'alert' });
  const swatches = el('div.swatches', st.COLORS.map((c) => el('button.swatch', {
    type: 'button', style: { '--c': c }, 'aria-label': `Farbe ${c}`, 'aria-pressed': String(c === color),
    onclick: (e) => { color = c; $$('.swatch', swatches).forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); sfx.click(); },
  })));
  const btn = el('button.btn.btn--gold.btn--xl', { type: 'submit' }, 'Los geht’s – 10.000 Chips!');
  const form = el('form.welcome', {
    onsubmit: async (e) => {
      e.preventDefault();
      unlockAudio();
      const name = cleanName(input.value);
      if (name.length < 2) { err.textContent = 'Bitte mindestens 2 Zeichen.'; sfx.error(); return; }
      btn.disabled = true;
      btn.textContent = 'Einen Moment …';
      st.register(name, color);
      const res = await push();
      if (res === 'name-taken') {
        localStorage.removeItem('friendsCasino.v1');
        st.load();
        err.textContent = `„${name}“ ist schon vergeben. Wähle bitte einen anderen Namen.`;
        btn.disabled = false;
        btn.textContent = 'Los geht’s – 10.000 Chips!';
        sfx.error();
        return;
      }
      dlg.close();
      shown = 0;
      renderBalance(st.shownChips());
      paintPlayer();
      sfx.bigWin();
      coinRain(90, 2200);
      confetti(160);
      toast(`Willkommen, ${name}! Viel Glück 🍀`, 'win', 3500);
      route();
    },
  },
  el('div.welcome__logo', logoEl()),
  el('p.welcome__lead', 'Dein Casino für Spieleabende mit Freunden. Gespielt wird nur mit virtuellen Chips – kein echtes Geld, keine Käufe, keine Auszahlungen.'),
  el('label.field', el('span', 'Wie heißt du?'), input),
  el('div.field', el('span', 'Deine Farbe'), swatches),
  err,
  btn,
  el('p.welcome__hint', 'Spielst du schon auf einem anderen Gerät? Dort unter Profil → „Auf anderem Gerät spielen“ den Link öffnen.'));
  const dlg = modal({ body: form, dismissable: false, cls: 'modal--welcome' });
}

// ---------------------------------------------------------------- Geräte-Wechsel

async function handleTransfer(code) {
  const [id, token] = code.split('.');
  if (!id || !token) { toast('Der Link ist unvollständig.', 'warn'); return; }
  try {
    const data = await fetchSave(id, token);
    const save = data.save || {};
    const me = st.player();
    if (me && me.id === id) { toast('Das ist schon dein Spielstand auf diesem Gerät.', 'info'); return; }
    const ok = await confirmDialog(
      `Spielstand von „${save.name || data.name}“ mit ${fmt((save.chips || 0) + (save.table || 0))} Chips auf dieses Gerät holen?${me ? ` Der Stand von „${me.name}“ auf diesem Gerät wird dabei ersetzt.` : ''}`,
      { ok: 'Übernehmen', title: 'Spielstand übernehmen' },
    );
    if (!ok) return;
    $$('.modal--welcome').forEach((m) => m.closest('.modal-backdrop')?.remove());
    st.adopt({ ...save, name: save.name || data.name }, id, token);
    shown = 0;
    renderBalance(st.shownChips());
    paintPlayer();
    toast(`Willkommen zurück, ${st.player().name}!`, 'win');
  } catch (e) {
    toast(e.message === 'code' ? 'Dieser Link ist ungültig.' : 'Server nicht erreichbar – versuch es gleich noch mal.', 'warn', 4000);
  }
}

// ---------------------------------------------------------------- Start

function returnPokerStack() {
  const S = st.player();
  if (S && S.table > 0) {
    const n = S.table;
    st.setTable(0);
    st.give(n);
    toast(`Dein Poker-Stack von ${fmt(n)} Chips wurde zurückgebucht.`, 'info', 4000);
  }
}

function start() {
  injectDefs();
  st.load();
  initHeader();
  if (st.registered()) {
    returnPokerStack();
    blackjack.resumePending();
    settlePendingGamble();
    // Freundes-Poker: schon aufgestanden (z. B. auf einem anderen Gerät)? Dann gutschreiben.
    setTimeout(() => mpPoker.resolveMp(), 1500);
    // Abgebrochene Runde der neuen Spiele (Seite neu geladen): Ersatz-Auszahlung gutschreiben.
    const p = st.settlePend();
    if (p) toast(`${st.GAMES[p.g] ? st.GAMES[p.g].name : 'Spiel'}: Deine offene Runde wurde abgerechnet${p.fb ? ` – ${fmt(p.fb)} Chips` : ''}.`, 'info', 4500);
    const cr = location.hash.startsWith('#/craps') ? 0 : craps.resolvePending();
    if (cr) toast(`Craps: Deine liegenden Wetten wurden ausgewürfelt – ${fmt(cr)} Chips.`, 'info', 4500);
    // Offene Freispiele: am eigenen Automaten weiterspielen, sonst automatisch fertig spielen.
    const f = st.feature();
    if (f && !location.hash.startsWith(`#/slots/${f.machine}`)) slots.resolvePendingFeature();
    shown = st.shownChips();
    $('#balance-num').textContent = fmt(shown);
  }
  st.on('stats', () => announce(checkAchievements()));
  st.on('friends', () => announce(checkAchievements()));
  onSync((s) => {
    if (s === 'name-taken') toast('Dein Spielername ist schon vergeben. Bitte ändere ihn im Profil.', 'warn', 6000);
  });
  initSync();
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);
  addEventListener('hashchange', route);
  route();
}

start();

// Für Tests in der Konsole
window.__casino = { st, countUp };
