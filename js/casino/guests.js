// Mein Casino – die Gäste: kommen aus der Tür, schlendern zu einer Attraktion, staunen, gehen weiter.
// Reine Kulisse. Positionen in u (1 u = 1 % der Raumbreite), damit alles auf jedem Gerät passt.
// Gerechnet wird nur für Räume, die gerade zu sehen sind.

import { el, calm } from '../util.js';
import { guestArt, LOOKS } from './art.js';

const EMOTES = ['😄', '🎉', '✨', '😮', '❤️', '🍀', '👏', '🤩', '🎵', '💫'];
const rnd = (a, b) => a + Math.random() * (b - a);

/**
 * layer: Ebene im Raum · opts.places(): [{ x, y, z }] Standplätze · opts.door(): { x, y }
 * opts.onDoor(): Tür kurz öffnen · opts.speed: u pro Sekunde
 */
export function crowd(layer, opts) {
  let want = 0;
  let list = [];
  let party = false;
  let last = -1;

  const put = (g, x, y, z) => {
    g.x = x;
    g.y = y;
    g.el.style.setProperty('--x', x.toFixed(2));
    g.el.style.setProperty('--y', y.toFixed(2));
    if (z != null) g.el.style.zIndex = String(z);
  };

  function look() {
    const used = new Set(list.map((g) => g.look));
    const free = LOOKS.map((_, k) => k).filter((k) => !used.has(k));
    const from = free.length ? free : LOOKS.map((_, k) => k);
    return from[Math.floor(Math.random() * from.length)];
  }

  function spawn(now, inside) {
    const k = look();
    const g = { look: k, el: el('div.guest', { 'aria-hidden': 'true' }, el('div.guest__in', { html: guestArt(k, party) })), state: 'in', until: now, spot: -1 };
    g.el.style.setProperty('--h', (0.93 + (k % 4) * 0.035).toFixed(3));
    const places = opts.places();
    if (inside && places.length) {
      // Beim Öffnen der Seite ist das Casino schon belebt.
      g.spot = Math.floor(Math.random() * places.length);
      const p = places[g.spot];
      g.el.style.transitionDuration = '0ms';
      put(g, p.x + rnd(-3, 3), p.y + rnd(-1.4, 1.4), p.z);
      g.state = 'stay';
      g.until = now + rnd(400, 7000);
    } else {
      const d = opts.door();
      g.el.style.transitionDuration = '0ms';
      put(g, d.x, d.y, d.z);
      g.el.classList.add('is-new');
      opts.onDoor();
      g.until = now + 420;
    }
    list.push(g);
    layer.append(g.el);
  }

  function walk(g, x, y, z, now) {
    const dist = Math.hypot(x - g.x, (y - g.y) * 1.5);
    const ms = Math.max(420, (dist / opts.speed()) * 1000);
    g.el.classList.remove('is-play', 'is-new');
    g.el.classList.add('is-walk');
    g.el.classList.toggle('is-left', x < g.x);
    g.el.style.transitionDuration = `${Math.round(ms)}ms`;
    // Unterwegs zählt die vordere der beiden Ebenen, damit niemand durch eine Attraktion läuft.
    const zNow = Number(g.el.style.zIndex) || 0;
    put(g, x, y, Math.max(zNow, z));
    g.z = z;
    g.until = now + ms;
  }

  function emote(g) {
    if (g.el.querySelector('.emote')) return;
    const e = el('span.emote', EMOTES[Math.floor(Math.random() * EMOTES.length)]);
    g.el.append(e);
    setTimeout(() => e.remove(), 1900);
  }

  function leave(g, now) {
    const d = opts.door();
    walk(g, d.x, d.y, d.z, now);
    g.state = 'out';
  }

  function step(g, now) {
    const places = opts.places();
    if (g.state === 'out') { // an der Tür angekommen
      g.el.classList.remove('is-walk');
      g.el.classList.add('is-gone');
      opts.onDoor();
      const node = g.el;
      setTimeout(() => node.remove(), 380);
      list = list.filter((o) => o !== g);
      return;
    }
    if (g.state === 'walk') { // am Ziel
      g.el.classList.remove('is-walk');
      g.el.classList.add('is-play');
      if (g.z != null) g.el.style.zIndex = String(g.z);
      g.state = 'stay';
      g.until = now + rnd(3600, 9000);
      if (Math.random() < 0.4) emote(g);
      return;
    }
    if (!places.length || (list.length > want) || (g.state === 'stay' && !party && Math.random() < 0.2)) { leave(g, now); return; }
    let k = Math.floor(Math.random() * places.length);
    if (k === g.spot && places.length > 1) k = (k + 1) % places.length;
    g.spot = k;
    const p = places[k];
    walk(g, p.x + rnd(-3.4, 3.4), p.y + rnd(-1.6, 1.6), p.z, now);
    g.state = 'walk';
    if (Math.random() < 0.15) emote(g);
  }

  return {
    /** Wie viele Gäste dieser Raum haben soll. */
    set(n) { want = n; },
    get count() { return list.length; },
    /** Sofort Gäste verteilen (beim ersten Anzeigen und nach einem Wechsel der Raumform). */
    fill(now = Date.now()) {
      list.forEach((g) => g.el.remove());
      list = [];
      for (let k = 0; k < want; k++) spawn(now, true);
    },
    tick(now) {
      if (calm()) { if (list.length !== want) this.fill(now); return; }
      if (list.length < want && now - last > 900) { last = now; spawn(now, false); }
      for (const g of [...list]) if (now >= g.until) step(g, now);
    },
    /** Eröffnungsfeier: Partyhüte auf, alle tanzen. */
    party(on) {
      party = on;
      list.forEach((g) => { g.el.firstChild.innerHTML = guestArt(g.look, on); });
      layer.classList.toggle('is-party', on);
      if (on) list.forEach((g, i) => { if (i % 2 === 0) emote(g); });
    },
    cheer() { list.forEach((g) => { if (Math.random() < 0.6) emote(g); }); },
    clear() { list.forEach((g) => g.el.remove()); list = []; },
  };
}
