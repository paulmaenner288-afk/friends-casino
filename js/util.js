// Kleine Helfer für DOM, Zahlen und Zeit.

/** el('div.klasse#id', {attr}, kinder…) */
export function el(spec, attrs, ...kids) {
  const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(spec) || [];
  const node = document.createElement(m[1] || 'div');
  (m[2] || '').replace(/([.#])([\w-]+)/g, (_, k, v) => {
    if (k === '.') node.classList.add(v);
    else node.id = v;
    return '';
  });
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [p, val] of Object.entries(v)) {
          if (p.startsWith('--')) node.style.setProperty(p, val);
          else node.style[p] = val;
        }
      }
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else node.setAttribute(k, v === true ? '' : v);
    }
  }
  append(node, kids);
  return node;
}

function append(node, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    node.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** 12345 → „12.345“ */
export function fmt(n) {
  const v = Math.round(Number(n) || 0);
  const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return v < 0 ? `−${s}` : s;
}

/** 1.250.000 → „1,25 Mio.“ */
export function fmtShort(n) {
  const v = Math.round(Number(n) || 0);
  const a = Math.abs(v);
  const f = (x, d) => x.toFixed(d).replace('.', ',').replace(/,0+$/, '');
  if (a >= 1e9) return `${f(v / 1e9, 2)} Mrd.`;
  if (a >= 1e6) return `${f(v / 1e6, 2)} Mio.`;
  if (a >= 1e5) return `${f(v / 1e3, 0)} Tsd.`;
  return fmt(v);
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Lokales Datum als JJJJ-MM-TT (für den Tagesbonus). */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** „vor 5 Min.“ */
export function ago(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}

/** 3725000 ms → „1:02:05“ */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** Spielername bereinigen: Buchstaben, Ziffern, Leerzeichen und wenige Zeichen, max. 16. */
export function cleanName(v) {
  return String(v || '').replace(/[^\p{L}\p{N} _.\-!?]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

/** Farbe aus der Rangliste nur übernehmen, wenn sie wirklich #rrggbb ist. */
export const safeColor = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#b46bff');

/** Bewegung reduzieren? */
export const calm = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
