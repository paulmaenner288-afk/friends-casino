// Start der App: Kopfzeile, Navigation, Anmeldung, Erfolge, Geräte-Wechsel.

import { el, $, $$, fmt, cleanName } from './util.js';
import * as st from './state.js';
import { checkAchievements } from './achievements.js';
import { initSync, push, onSync, onGift } from './sync.js';
import { receive, receiveBox, takeNotice } from './transfer.js';
import { sfx, unlockAudio, isMuted, setMuted, onMute } from './audio.js';
import { injectDefs } from './symbols.js';
import { toast, confetti, coinRain, countUp } from './fx.js';
import { modal, confirmDialog, closeModals, go, logoEl } from './ui.js';
import { settlePendingGamble } from './gamble.js';
import { giftFlow } from './bonus.js';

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
import * as stocks from './games/stocks.js';
import * as mines from './games/mines.js';
import * as tower from './games/tower.js';
import * as chicken from './games/chicken.js';
import * as plinko from './games/plinko.js';
import * as horses from './games/horses.js';
import * as pusher from './games/pusher.js';
import * as keno from './games/keno.js';
import * as lotto from './games/lotto.js';
import * as bingo from './games/bingo.js';
import * as penalty from './games/penalty.js';
import * as safe from './games/safe.js';
import * as balloon from './games/balloon.js';
import * as diver from './games/diver.js';
import * as wires from './games/wires.js';
import * as fishing from './games/fishing.js';
import * as friends from './views/friends.js';
import * as admin from './views/admin.js';
import * as player from './views/player.js';
import * as meincasino from './views/meincasino.js';
import * as besuch from './views/besuch.js';
import * as discover from './views/discover.js';
import { hasNews } from './news-data.js';
import { attachHowto } from './howto.js';
import { mountTourBar } from './tour.js';
import { initTour } from './tour-state.js';
import { initCasino } from './casino/state.js';

const ROUTES = {
  '': lobby, slots, blackjack, poker, roulette, rubbellos: scratch, coinflip, rangliste: leaderboard, profil: profile, regeln: rules,
  freunde: friends, duell: { mount: friends.mountDuel }, admin, pokertisch: mpPoker, spieler: player, meincasino, besuch, entdecken: discover,
};
// Neue Spiele: Pfad laut st.GAMES
Object.assign(ROUTES, {
  baccarat, videopoker, threecard, caribbean, letitride, paigow, hilo, casinowar, dragontiger, reddog, andarbahar,
  craps, sicbo, chuckaluck, gluecksrad: wheel, dice, limbo, crash, mines, tower, huehnerstrasse: chicken, plinko,
  pferderennen: horses, muenzschieber: pusher, keno, lotto, bingo, boerse: stocks,
  elfmeter: penalty, tresor: safe, ballon: balloon, schatztaucher: diver, draehte: wires, angeln: fishing,
});

/** Seiten ohne eigenen Menüpunkt gehören zu einem anderen. */
const NAV_OF = { '': 'lobby', regeln: 'entdecken', besuch: 'meincasino' };

let current = null; // { unmount, guard }
let currentPath = null;
let offTourBar = null;
let lastHash = location.hash;
let ignoreHash = false;
const view = $('#view');

// ---------------------------------------------------------------- Navigation

async function route() {
  if (ignoreHash) { ignoreHash = false; return; }
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, ...rest] = hash.split('/');

  if (path === 'uebertragen') {
    // Erst zur Startseite (dort erscheint ggf. die Anmeldung), dann den Stand anbieten.
    const code = rest.join('/');
    location.replace('#/');
    await receive(code);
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
  if (offTourBar) { offTourBar(); offTourBar = null; }
  st.releaseAll();
  view.replaceChildren();
  view.className = `view view--${target || 'lobby'}`;
  currentPath = target;
  lastHash = location.hash;
  $$('[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === (NAV_OF[target] || target)));
  window.scrollTo(0, 0);
  try {
    const r = mod.mount(view, rest);
    current = typeof r === 'function' ? { unmount: r } : r || null;
    // „So geht's“-Knopf im Spielkopf (beim ersten Besuch eines Spiels öffnet er sich einmal von selbst).
    if (target) offTourBar = mountTourBar(view, target);
    attachHowto(view, target, { auto: target !== 'pokertisch' && !st.feature() });
    jumpTo(rest[0]);
  } catch (e) {
    console.error(e);
    view.append(el('p.error', 'Da ist etwas schiefgelaufen. Bitte lade die Seite neu.'));
  }
  paintNews();
}

/** Adressen wie #/profil/geraet oder #/lobby/tour springen zu einem Abschnitt der Seite (data-part). */
function jumpTo(name) {
  const node = /^[a-z]+$/.test(name || '') && view.querySelector(`[data-part~="${name}"]`);
  if (!node) return;
  node.scrollIntoView({ block: 'start' });
  const y = scrollY;
  // Nachgeladenes darüber kann die Seite noch verschieben – nur nachrücken, wenn niemand gescrollt hat.
  setTimeout(() => { if (node.isConnected && Math.abs(scrollY - y) < 3) node.scrollIntoView({ block: 'start' }); }, 700);
}

/** Kleiner Punkt am Menü, solange die neuesten Neuigkeiten nicht angeschaut sind. */
function paintNews() {
  const fresh = hasNews();
  $$('[data-nav="entdecken"]').forEach((a) => {
    a.classList.toggle('has-news', fresh);
    a.setAttribute('aria-label', fresh ? 'Entdecken – es gibt Neues' : 'Entdecken');
  });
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
  el('details.welcome__xfer',
    el('summary', '📲 Ich spiele schon auf einem anderen Gerät'),
    el('p.welcome__hint', 'Dort unter Profil → „Auf anderem Gerät spielen“ den QR-Code scannen – oder den Link kopieren und hier einfügen:'),
    receiveBox({ compact: true })));
  const dlg = modal({ body: form, dismissable: false, cls: 'modal--welcome' });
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
  initTour();
  initCasino();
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
  st.on('chest', () => announce(checkAchievements())); // Tour-Abzeichen erst, wenn die Kiste offen ist
  onSync((s) => {
    if (s === 'name-taken') toast('Dein Spielername ist schon vergeben. Bitte ändere ihn im Profil.', 'warn', 6000);
  });
  // Geschenke vom Casino poppen auf, sobald sie eingelöst sind (der Reihe nach).
  let giftQueue = Promise.resolve();
  onGift((g, chips) => { giftQueue = giftQueue.then(() => giftFlow(g, chips)).catch(() => st.releaseAll()); });
  initSync();
  const note = takeNotice();
  if (note) setTimeout(() => toast(note, 'win', 5000), 500);
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  document.addEventListener('keydown', unlockAudio);
  addEventListener('hashchange', route);
  route();
}

start();

// Für Tests in der Konsole
window.__casino = { st, countUp };
