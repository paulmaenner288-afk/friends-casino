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
