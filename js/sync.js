// Abgleich mit dem Ranglisten-Server (Cloudflare Worker, siehe server/worker.js).
// Jeder Spieler hat eine zufällige ID und ein geheimes Token; nur wer das Token kennt,
// kann den eigenen Eintrag ändern.

import { SERVER } from './config.js';
import * as st from './state.js';

let status = 'idle'; // idle | online | offline | name-taken
let timer = null;
let inflight = false;
let again = false;
// Erst den Stand vom Server holen (anderes Gerät war vielleicht neuer), dann erst hochladen.
let pulled = false;
let pulling = null;
let waiting = false;
let firstPull = true;
// Zuletzt erfolgreich hochgeladene Stand-Nummer: denselben Stand nicht noch einmal schicken.
let sentRev = -1;
const listeners = new Set();

export const syncStatus = () => status;
export const onSync = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
function setStatus(s) {
  if (s === status) return;
  status = s;
  listeners.forEach((fn) => fn(s));
}

const url = (p) => `${SERVER}/api${p}`;

function payload() {
  const S = st.player();
  return { name: S.name, chips: st.total(), info: st.summary(), save: st.exportSave() };
}

export function initSync() {
  st.on('save', () => schedule());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') push(true);
    else if (pulled) { pulled = false; pull(); }
  });
  addEventListener('online', () => (pulled ? schedule(200) : pull()));
  setInterval(() => { if (!pulled) pull(); else if (status === 'offline') schedule(0); }, 60000);
  pull();
}

/**
 * Stand vom Server holen. Ist er neuer (anderes Gerät hat weitergespielt), wird er übernommen
 * und die Seite neu geladen. force: immer übernehmen (Server hat unseren Stand abgelehnt).
 */
export function pull(force = false) {
  if (pulling) return pulling;
  // Ohne Spieler direkt zurück: sonst liefe finally (pulling = null) vor der Zuweisung unten,
  // und jeder spätere Abgleich bekäme für immer dieses alte „none“ (neue Spieler blieben offline).
  if (!st.player()) { pulled = true; return Promise.resolve('none'); }
  pulling = (async () => {
    const S = st.player();
    if (!S) { pulled = true; return 'none'; }
    // Beim ersten Abgleich zählt der Stand beim Laden (Aufräumarbeiten beim Start ändern ihn schon).
    const base = firstPull ? st.loadedRev() : S.rev;
    const baseTime = firstPull ? st.loadedSaved() : S.saved;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(url(`/player/${S.id}`), { headers: { 'X-Token': S.token }, cache: 'no-store', signal: ctrl.signal });
      if (res.status === 404 || res.status === 403) { pulled = true; firstPull = false; return 'unknown'; }
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      firstPull = false;
      const remote = data.save;
      // Stand von einer älteren App-Version (noch ohne Nummer): der jüngere Speicherzeitpunkt gewinnt.
      const legacyNewer = remote && !Number.isInteger(remote.rev) && Number.isFinite(remote.saved) && remote.saved > (baseTime || 0);
      if (remote && remote.id === S.id && (force || (remote.rev || 0) > base || legacyNewer)) {
        st.adopt({ ...remote, name: remote.name || data.name }, S.id, S.token);
        try { sessionStorage.setItem('friendsCasino.notice', 'Dein neuester Spielstand vom anderen Gerät ist geladen.'); } catch { /* egal */ }
        location.reload();
        return 'adopted';
      }
      pulled = true;
      redeemGifts();
      // Server hat schon genau diesen Stand: nicht noch einmal schicken.
      if (remote && remote.rev === S.rev && remote.saved === S.saved) sentRev = S.rev;
      if (status !== 'name-taken') setStatus('online');
      return 'same';
    } catch {
      setStatus('offline');
      return 'offline';
    } finally {
      clearTimeout(t);
      pulling = null;
      if (pulled && waiting) { waiting = false; schedule(0); }
    }
  })();
  return pulling;
}

/** Konto wurde vom Casino entfernt: Stand auf diesem Gerät vergessen, neu anmelden. */
function gone() {
  st.forget();
  try { sessionStorage.setItem('friendsCasino.notice', 'Dieses Konto wurde aus dem Casino entfernt. Du kannst dich neu anmelden.'); } catch { /* egal */ }
  location.replace('#/');
  location.reload();
}

export function schedule(ms = 2500) {
  clearTimeout(timer);
  timer = setTimeout(() => push(), ms);
}

/** Eigenen Stand hochladen. → 'ok' | 'name-taken' | 'offline' */
export async function push(keepalive = false) {
  const S = st.player();
  if (!S) return 'offline';
  if (!pulled) {
    waiting = true;
    if (!pulling) pull();
    return 'busy';
  }
  if (inflight) { again = true; return 'busy'; }
  if (S.rev === sentRev && status === 'online') return 'ok';
  inflight = true;
  clearTimeout(timer);
  const rev = S.rev;
  try {
    const res = await fetch(url(`/player/${S.id}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Token': S.token },
      body: JSON.stringify(payload()),
      keepalive,
    });
    if (res.status === 409) { setStatus('name-taken'); return 'name-taken'; }
    if (res.status === 412) { pulled = false; pull(true); return 'stale'; }
    if (res.status === 410) { gone(); return 'gone'; }
    if (!res.ok) throw new Error(String(res.status));
    sentRev = rev;
    setStatus('online');
    return 'ok';
  } catch {
    setStatus('offline');
    return 'offline';
  } finally {
    inflight = false;
    if (again) { again = false; schedule(500); }
  }
}

/** Rangliste aller Spieler. */
export async function fetchBoard() {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url('/board'), { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    if (status !== 'name-taken') setStatus('online');
    return data.players || [];
  } catch (e) {
    setStatus('offline');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

/** Spielstand für den Gerätewechsel laden. */
export async function fetchSave(id, token) {
  const res = await fetch(url(`/player/${encodeURIComponent(id)}`), { headers: { 'X-Token': token }, cache: 'no-store' });
  if (res.status === 403 || res.status === 404) throw new Error('code');
  if (!res.ok) throw new Error('net');
  return res.json();
}

/** Link, mit dem man den eigenen Stand auf einem anderen Gerät öffnet. */
export function transferLink() {
  const S = st.player();
  return `${location.origin}${location.pathname}#/uebertragen/${S.id}.${S.token}`;
}

// ---------------------------------------------------------------- Geschenke vom Casino

const giftFns = new Set();
let giftBusy = false;
let giftAt = 0;
/** fn(gift, chips) – wird für jedes frisch eingelöste Geschenk aufgerufen. */
export const onGift = (fn) => { giftFns.add(fn); return () => giftFns.delete(fn); };

/**
 * Offene Geschenke holen und einlösen. Läuft nach jedem erfolgreichen Abgleich (höchstens
 * alle 30 Sekunden). Erst löst der Server ein (klappt nur einmal), dann gibt es die Chips.
 */
export async function redeemGifts() {
  const S = st.player();
  if (!S || giftBusy || Date.now() - giftAt < 30000) return;
  giftBusy = true;
  giftAt = Date.now();
  try {
    const { gifts = [] } = await call('/gifts');
    for (const g of gifts) {
      let r = null;
      try { r = await call(`/gifts/${encodeURIComponent(g.id)}`, { method: 'POST' }); } catch { continue; }
      if (!r || !r.ok || !r.gift) continue;
      const chips = st.receiveGift(r.gift);
      if (chips > 0) giftFns.forEach((fn) => fn(r.gift, chips));
    }
  } catch {
    giftAt = 0; // Server kennt Geschenke noch nicht oder offline: beim nächsten Abgleich wieder
  } finally {
    giftBusy = false;
  }
}

// ---------------------------------------------------------------- Freunde & Duelle

/** Anfrage an den Server; mit auth als angemeldeter Spieler (X-Player + X-Token). */
async function call(path, { method = 'GET', body, auth = true } = {}) {
  const S = st.player();
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth) { headers['X-Player'] = S.id; headers['X-Token'] = S.token; }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url(path), { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal, cache: 'no-store' });
    let data = null;
    try { data = await res.json(); } catch { /* leer */ }
    if (!res.ok) {
      const e = new Error((data && data.error) || String(res.status));
      e.status = res.status;
      throw e;
    }
    return data || {};
  } finally {
    clearTimeout(t);
  }
}

/** Öffentliche Daten der Freunde (fällt auf die Rangliste zurück, falls der Server das noch nicht kann). */
export async function fetchFriends(ids) {
  if (!ids.length) return [];
  try {
    const data = await call(`/friends?ids=${ids.map(encodeURIComponent).join(',')}`, { auth: false });
    return data.players || [];
  } catch (e) {
    if (e.status !== 404) throw e;
    const all = await fetchBoard();
    return all.filter((p) => ids.includes(p.id));
  }
}

// ---------- Freundschaften (Anfragen liegen auf dem Server)
const hexOf = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hexOf(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

/** Code für den eigenen Freundes-Link; der Server leitet ihn genauso aus dem Token-Hash ab. */
export async function inviteCode() {
  const S = st.player();
  return (await sha256(`${await sha256(S.token)}:invite`)).slice(0, 12);
}
export const fetchFriendships = () => call('/friendships');
export async function requestFriend(to, code) {
  await push();
  return call('/friendships', { method: 'POST', body: code ? { to, code } : { to } });
}
export const answerFriend = (id, accept) => call(`/friendships/${encodeURIComponent(id)}`, { method: 'PUT', body: { accept } });
export const dropFriend = (id) => call(`/friendships/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const uploadLegacyFriends = (ids) => call('/friendships/legacy', { method: 'POST', body: { ids } });

// ---------- Poker gegen Freunde (Tisch liegt auf dem Server)
export async function fetchPokerTables() {
  return (await call('/poker')).tables || [];
}
export async function createPokerTable(invite, buyIn) {
  await push();
  return (await call('/poker', { method: 'POST', body: { invite, buyIn } })).table;
}
export async function fetchPokerTable(id) {
  return (await call(`/poker/${encodeURIComponent(id)}`)).table;
}
export async function pokerCommand(id, cmd, amount = 0) {
  if (cmd === 'join' || cmd === 'rebuy') await push();
  return call(`/poker/${encodeURIComponent(id)}`, { method: 'POST', body: { cmd, amount } });
}

export async function fetchDuels() {
  const data = await call('/duels');
  return data.duels || [];
}

export async function createDuel(duel) {
  await push();
  return call('/duel', { method: 'POST', body: duel });
}

export async function answerDuel(id, body) {
  await push();
  return call(`/duel/${encodeURIComponent(id)}`, { method: 'PUT', body });
}

// ---------- Chips senden (nur das Konto, das das Admin-Passwort festgelegt hat; Passwort prüft der Server)
const ALNUM = 'abcdefghijklmnopqrstuvwxyz0123456789';
const sendId = () => `p-${[...crypto.getRandomValues(new Uint8Array(16))].map((b) => ALNUM[b % 36]).join('')}`;

/**
 * Chips an einen Spieler senden. Dieselbe ID bei der Wiederholung → kann nicht doppelt ankommen.
 * → { ok: true, name } | { error: 'password' | 'owner' | 'unknown' | 'offline' | … }
 */
export async function sendChips({ to, amount, message, password }) {
  const id = sendId();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await call('/admin/send', { method: 'POST', body: { password, id, to, amount, message } });
      return { ok: true, name: r.to && r.to.name };
    } catch (e) {
      if (e.status) return { error: e.message };
    }
  }
  return { error: 'offline' };
}

/** Zuletzt gesendet → [..] | 'owner' (nicht das Admin-Konto) | null (offline) */
export async function fetchSent() {
  try {
    return (await call('/admin/sent')).sent || [];
  } catch (e) {
    return e.status === 403 && e.message === 'owner' ? 'owner' : null;
  }
}

/** Ist schon ein Admin-Passwort festgelegt? → true | false | null (offline) */
export async function adminStatus() {
  try { return !!(await call('/admin', { auth: false })).set; } catch { return null; }
}

/** Admin-Passwort prüfen (nur der Server kennt den Hash). → 'ok' | 'wrong' | 'unset' | 'offline' */
export async function checkAdmin(password) {
  try {
    await call('/admin', { method: "POST", body: { password }, auth: false });
    return 'ok';
  } catch (e) {
    if (e.status === 403) return 'wrong';
    if (e.status === 503) return 'unset';
    return 'offline';
  }
}

/** Admin-Passwort einmalig festlegen. → 'ok' | 'taken' | 'short' | 'offline' */
export async function setupAdmin(password) {
  try {
    await push();
    await call('/admin/setup', { method: "POST", body: { password } });
    return 'ok';
  } catch (e) {
    if (e.status === 409) return 'taken';
    if (e.status === 400) return 'short';
    return 'offline';
  }
}
