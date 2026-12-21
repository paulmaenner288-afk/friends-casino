// Abgleich mit dem Ranglisten-Server (Cloudflare Worker, siehe server/worker.js).
// Jeder Spieler hat eine zufällige ID und ein geheimes Token; nur wer das Token kennt,
// kann den eigenen Eintrag ändern.

import { SERVER } from './config.js';
import * as st from './state.js';

let status = 'idle'; // idle | online | offline | name-taken
let timer = null;
let inflight = false;
let again = false;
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
  });
  addEventListener('online', () => schedule(200));
  setInterval(() => { if (status === 'offline') schedule(0); }, 60000);
  schedule(300);
}

export function schedule(ms = 2500) {
  clearTimeout(timer);
  timer = setTimeout(() => push(), ms);
}

/** Eigenen Stand hochladen. → 'ok' | 'name-taken' | 'offline' */
export async function push(keepalive = false) {
  const S = st.player();
  if (!S) return 'offline';
  if (inflight) { again = true; return 'busy'; }
  inflight = true;
  clearTimeout(timer);
  try {
    const res = await fetch(url(`/player/${S.id}`), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Token': S.token },
      body: JSON.stringify(payload()),
      keepalive,
    });
    if (res.status === 409) { setStatus('name-taken'); return 'name-taken'; }
    if (!res.ok) throw new Error(String(res.status));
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
