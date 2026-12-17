// Faire Zufallszahlen: crypto.getRandomValues mit Verwerfungsmethode,
// damit keine Zahl durch Modulo-Rechnung bevorzugt wird.

const buf = new Uint32Array(2);
const fill = (globalThis.crypto && globalThis.crypto.getRandomValues)
  ? (a) => globalThis.crypto.getRandomValues(a)
  : (a) => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 0x100000000); return a; };

/** Ganzzahl 0 … n-1, gleichverteilt. */
export function randInt(n) {
  if (!(n >= 1)) throw new Error('randInt: n muss ≥ 1 sein');
  if (n === 1) return 0;
  const limit = Math.floor(0x100000000 / n) * n;
  for (;;) {
    fill(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

/** Kommazahl in [0, 1) mit 53 Bit. */
export function random() {
  fill(buf);
  return ((buf[0] >>> 5) * 67108864 + (buf[1] >>> 6)) / 9007199254740992;
}

/** Zufälliges Element. */
export const pick = (arr) => arr[randInt(arr.length)];

/** Element nach Gewicht ziehen: items = [{w, …}] oder weightOf(item). */
export function pickWeighted(items, weightOf = (x) => x.w) {
  const total = items.reduce((s, x) => s + weightOf(x), 0);
  let r = randInt(total);
  for (const x of items) {
    r -= weightOf(x);
    if (r < 0) return x;
  }
  return items[items.length - 1];
}

/** Fisher-Yates – mischt das Array an Ort und Stelle. */
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Zufällige ID aus a-z0-9. */
export function randomId(len = 20) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += abc[randInt(abc.length)];
  return s;
}
