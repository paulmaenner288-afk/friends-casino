// Mein Casino – das Gebäude: Straße, Räume übereinander, Dach mit Leuchtschrift, darüber die Baustelle.
// Wird für das eigene Casino und für Besuche benutzt (own: false = nur anschauen).

import { el, sleep, calm } from '../util.js';
import * as L from './logic.js';
import { itemArt, dekoArt, staffArt, TAXI } from './art.js';
import { crowd } from './guests.js';

/** Unter dieser Breite stehen die Attraktionen in zwei Reihen zu je drei. */
const NARROW = 620;

/** Deko, bei der die Farbe etwas ausmacht. */
export const TINTED = new Set(['sofa', 'boden', 'vorhang', 'glitzer', 'konfetti', 'teleskop']);

const vars = (k) => { const c = L.COLORS[k]; return { '--a': c.a, '--b': c.b, '--c': c.c }; };

/** Was das Personal sagt, wenn man es antippt. */
const LINES = {
  kalle: ['Läuft! Klebeband hält länger als jede Schraube.', 'Die Kasse? Da passe ich drauf auf wie auf meinen Besen.', 'Der Flipper klemmt nur, wenn keiner hinschaut.'],
  toni: ['Alles unter Strom, alles unter Kontrolle.', 'Ein Automat, der leise ist, ist ein trauriger Automat.', 'Ich hab die Neonröhren nachgezählt. Alle da.'],
  carlo: ['Willkommen am Tisch! Die Karten sind frisch gebügelt.', 'Fingerfertigkeit ist alles. Und Handcreme.', 'Psst, nicht so laut. Hier wird gebluff… gedacht.'],
  stella: ['Eins, zwei … und alle im Takt!', 'Das nächste Lied ist für die Leute ganz hinten.', 'Ohne Bühne bin ich nur halb so groß.'],
  alfred: ['Der Hubschrauber wartet, die Himbeerbrause auch.', 'Ich kenne jeden Gast beim Namen. Und jeden Hut.', 'Von hier oben sieht man fast bis nach Hause.'],
};

/** Leuchtboden: Kacheln in Perspektive. */
function ledFloor() {
  const cols = 14;
  const rows = 4;
  let out = '';
  const at = (cx, ry) => { const k = ry / rows; const y = 100 * (1 - Math.pow(1 - k, 1.35)); const w = 860 + 340 * k; return `${(500 - w / 2 + (w * cx) / cols).toFixed(1)} ${y.toFixed(1)}`; };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out += `<path d="M${at(x, y)}L${at(x + 1, y)}L${at(x + 1, y + 1)}L${at(x, y + 1)}Z" fill="${['var(--a)', '#2de2e6', 'var(--b)', '#ffd23f', 'var(--c)', '#39ff88'][(x * 2 + y * 3) % 6]}" class="fliese" style="--i:${(x * 3 + y * 5) % 7}"/>`;
  return `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}

/** Deko an ihrem festen Platz im Raum. */
function dekoNodes(id) {
  const art = (cls, n = 1) => Array.from({ length: n }, (_, i) => el(`div.dk.dk--${id}${cls}.dk--n${i}`, { html: dekoArt(id) }));
  if (id === 'boden') return [el('div.dk.dk--boden', { html: ledFloor() })];
  if (id === 'disco') return [el('div.dk.dk--dots', Array.from({ length: 16 }, (_, i) => el('i', { style: { '--i': i, left: `${(i * 37) % 100}%`, top: `${(i * 23) % 84}%`, background: ['#ff9df0', '#a5f6fa', '#ffe99a', '#fff'][i % 4] } }))), ...art('')];
  if (id === 'vorhang') return [el('div.dk.dk--drape.dk--n0'), el('div.dk.dk--drape.dk--n1'), el('div.dk.dk--swag')];
  if (id === 'glitzer') return [el('div.dk.dk--glitzer')];
  if (id === 'scheinwerfer') return [el('div.dk.dk--truss'), ...['#ff9df0', '#ffe99a', '#a5f6fa', '#c9a5ff'].map((f, i) => el(`div.dk.dk--beam.dk--n${i}`, { style: { '--f': f } }, el('i')))];
  if (id === 'konfetti') return [...art('', 2), el('div.dk.dk--flakes', Array.from({ length: 18 }, (_, i) => el('i', { style: { left: `${(i * 5.7 + 2) % 98}%`, '--i': i, background: ['#ff2bd6', '#ffd23f', '#2de2e6', '#39ff88', '#fff'][i % 5] } })))];
  if (id === 'neonpalme' || id === 'leuchter' || id === 'feuer') return art('', 2);
  if (id === 'palmen') return art('', 3);
  return art('');
}

export function buildScene(casino, opts = {}) {
  let c = casino;
  const own = !!opts.own;
  const on = (name, ...args) => { if (opts[name]) opts[name](...args); };
  let narrow = false;
  let moving = null; // { id, s } – Attraktion wird umgestellt
  let picked = null; // { s, k } oder { s, id } – im Baumarkt ausgewählt; ghost: { id, color } = Vorschau auf dem freien Platz
  let timer = 0;
  let partyOn = false;
  const floors = new Map();

  const sign = el('div.house__sign');
  const next = el('div.house__next');
  const stack = el('div.house__stack');
  const street = el('div.house__street', { 'aria-hidden': 'true' },
    el('i.house__lamp'), el('i.house__lamp.house__lamp--b'), el('div.house__carpet'), el('div.house__taxi', { html: TAXI }));
  const root = el(`div.house${own ? '' : '.house--visit'}`,
    el('div.house__sky', { 'aria-hidden': 'true' }, el('i.house__moon'), el('i.house__cloud'), el('i.house__cloud.house__cloud--b')),
    next, sign, stack, street);

  // ------------------------------------------------------------ Dach
  function paintSign() {
    const n = c.n;
    const len = [...n].length;
    const done = L.SECTIONS.map((_, s) => L.sectionDone(c, s));
    sign.style.setProperty('--fit', String(Math.min(9, 74 / Math.max(6, len * 0.8)).toFixed(2)));
    sign.classList.toggle('is-gold', c.p >= 1 || L.partDone(c));
    sign.replaceChildren(
      el('i.house__ant'), el('i.house__ant.house__ant--b'),
      el('div.house__name', own ? { role: 'button', tabindex: '0', title: 'Name ändern', 'aria-label': `${n} – Name ändern`, onclick: () => on('onName'), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on('onName'); } } } : {}, el('span', n)),
      el('div.house__stars', { 'aria-label': `${done.filter(Boolean).length} von ${done.length} Abschnitten fertig` }, done.map((d) => el(`i${d ? '.is-on' : ''}`, '★'))));
  }

  // ------------------------------------------------------------ Baustelle (nächster Abschnitt)
  function paintNext() {
    const s = L.nextSection(c);
    if (s < 0 || !own) { next.replaceChildren(); next.hidden = true; return; }
    next.hidden = false;
    const sec = L.SECTIONS[s];
    const items = L.thingsOf(s).filter((t) => t.kind === 'item');
    const after = L.SECTIONS[s + 1];
    next.replaceChildren(
      el('div.nx', { style: { '--l': L.LIGHTS[c.w[s]].a } },
        el('div.nx__plan', { 'aria-hidden': 'true' }, items.map((t) => el('i', { html: itemArt(t.id, 2) }))),
        el('div.nx__crane', { 'aria-hidden': 'true', html: CRANE }),
        el('div.nx__info',
          el('small', 'Bauplan · nächster Abschnitt'),
          el('b', `${sec.icon} ${sec.name}`),
          el('span', sec.text),
          opts.nextButton ? opts.nextButton(s) : null,
          after ? el('em', `Danach: ${after.icon} ${after.name}`) : null)));
  }

  // ------------------------------------------------------------ Räume
  function makeFloor(s) {
    const sec = L.SECTIONS[s];
    const f = { s, el: null, nodes: [], dk: {}, spots: el('div.fl__spots'), deko: el('div.fl__deko'), staff: el('div.fl__staff'), bar: el('div.fl__bar'), people: el('div.fl__people'), lift: el(`div.lift${s ? '' : '.lift--door'}`, { 'aria-hidden': 'true' }, el('b', s ? String(s) : 'OPEN'), el('i'), el('i')), live: false, crowd: null };
    f.room = el('div.fl__room', el('div.fl__wall'), el('div.fl__ground'), f.deko, f.lift, f.spots, f.people, f.staff);
    f.el = el(`section.fl.fl--${sec.id}`, { id: `raum-${sec.id}`, 'aria-label': sec.name }, f.bar, f.room);
    f.crowd = crowd(f.people, {
      places: () => places(f),
      door: () => (narrow ? { x: 7.5, y: 40, z: 8 } : { x: 5, y: 9.5, z: 8 }),
      onDoor: () => { f.lift.classList.add('is-open'); clearTimeout(f.liftT); f.liftT = setTimeout(() => f.lift.classList.remove('is-open'), 900); },
      speed: () => (narrow ? 15 : 8.5),
    });
    floors.set(s, f);
    paintFloor(f);
    return f;
  }

  /** Standplätze der Gäste: vor jeder gebauten Attraktion. */
  function places(f) {
    const out = [];
    for (let k = 0; k < L.SPOTS; k++) {
      if (!L.atSpot(c, f.s, k)) continue;
      if (narrow) out.push(k < 3 ? { x: 28 + k * 28, y: 37, z: 11 } : { x: 28 + (k - 3) * 28, y: 4, z: 22 });
      else out.push({ x: 17 + k * 14, y: 2.4, z: 22 });
    }
    return out;
  }

  const crowdSize = (s) => {
    const steps = L.builtSteps(c, [s]) - (L.SECTIONS[s].price > 0 ? 1 : 0);
    if (!places({ s }).length) return 0;
    return Math.min(narrow ? 5 : 8, 1 + Math.ceil(steps / 3.5));
  };

  /** Ein Platz als Knoten. sig: alles, was ein neues Zeichnen nötig macht (Farben nicht, die werden nur umgestellt). */
  function spotNode(f, k, t, flags) {
    const pos = { '--k': k, '--col': k % 3, '--row': k < 3 ? 1 : 0 };
    if (!t) {
      if (!own) return el('i', { hidden: true });
      const g = flags.ghost;
      return el(`button.spot.spot--free${flags.target ? '.is-target' : ''}${flags.picked ? '.is-picked' : ''}`, { type: 'button', style: pos, 'aria-label': flags.target ? `Platz ${k + 1}: hierhin stellen` : `Platz ${k + 1} ist frei – Attraktion bauen`, onclick: () => (moving && moving.s === f.s ? on('onMove', moving.id, k) : on('onSpot', f.s, k)) },
        g ? el('span.spot__art.spot__ghost', { html: itemArt(g, 1) }) : el('span.spot__pad', el('b', flags.target ? '⤵' : '+')));
    }
    const lv = L.level(c, t.id);
    const all = t.cost.length;
    return el(`${own ? 'button' : 'div'}.spot.spot--${t.id}.is-l${lv}${flags.target ? '.is-target' : ''}${flags.moving ? '.is-moving' : ''}${flags.picked ? '.is-picked' : ''}`, {
      ...(own ? { type: 'button', onclick: () => (moving && moving.s === f.s && moving.id !== t.id ? on('onMove', moving.id, k) : on('onThing', t.id)) } : { role: 'img' }),
      dataset: { id: t.id }, 'aria-label': `${t.name}, Stufe ${lv} von ${all}`, title: t.name, style: pos,
    }, el('span.spot__art', { html: itemArt(t.id, lv) }),
    own ? el(`span.spot__lv${lv === all ? '.is-full' : ''}`, { 'aria-hidden': 'true' }, lv === all ? '★' : t.cost.map((_, i) => el(`i${i < lv ? '.is-on' : ''}`))) : null);
  }

  function paintSpots(f, pop = []) {
    for (let k = 0; k < L.SPOTS; k++) {
      const t = L.atSpot(c, f.s, k);
      const mine = moving && moving.s === f.s;
      const pick = picked && picked.s === f.s && (t ? picked.id === t.id : picked.k === k);
      const flags = { target: !!mine && !(t && moving.id === t.id), moving: !!mine && !!t && moving.id === t.id, picked: !!pick, ghost: pick && !t && picked.ghost ? picked.ghost.id : '' };
      const sig = `${t ? `${t.id}${L.level(c, t.id)}` : 'frei'}|${Object.values(flags).join()}`;
      let node = f.nodes[k];
      if (!node || node.sig !== sig || (t && pop.includes(t.id))) {
        const fresh = { sig, el: spotNode(f, k, t, flags) };
        if (t && pop.includes(t.id)) fresh.el.classList.add('is-pop');
        if (node) node.el.replaceWith(fresh.el); else f.spots.append(fresh.el);
        f.nodes[k] = fresh;
        node = fresh;
      }
      const color = t ? L.colorOf(c, t.id) : flags.ghost ? picked.ghost.color : -1;
      if (color >= 0) tint(node.el, color);
    }
  }

  const tint = (node, color) => Object.entries(vars(color)).forEach(([k, v]) => node.style.setProperty(k, v));

  function paintDeko(f, pop = []) {
    for (const t of L.thingsOf(f.s)) {
      if (t.kind === 'item' || !L.level(c, t.id)) continue;
      if (t.kind === 'staff') {
        if (!f.staff.firstChild) f.staff.append(el(`button.crew${pop.includes(t.id) ? '.is-pop' : ''}`, { type: 'button', 'aria-label': `${t.name} ansprechen`, title: t.name, onclick: (e) => talk(e.currentTarget, t.id) }, el('span', { html: staffArt(t.id) })));
        continue;
      }
      if (!f.dk[t.id]) {
        f.dk[t.id] = dekoNodes(t.id);
        f.dk[t.id].forEach((n) => { n.setAttribute('aria-hidden', 'true'); if (pop.includes(t.id)) n.classList.add('is-pop'); });
        f.deko.append(...f.dk[t.id]);
      }
      f.dk[t.id].forEach((n) => tint(n, L.colorOf(c, t.id)));
    }
  }

  function talk(node, id) {
    root.querySelectorAll('.crew__say').forEach((n) => n.remove());
    const lines = LINES[id];
    const say = el('span.crew__say', { role: 'status' }, lines[Math.floor(Math.random() * lines.length)]);
    node.append(say);
    node.classList.remove('is-wave');
    void node.offsetWidth;
    node.classList.add('is-wave');
    setTimeout(() => say.remove(), 4200);
    on('onTalk', id);
  }

  function paintBar(f) {
    const sec = L.SECTIONS[f.s];
    const all = L.sectionSteps(f.s);
    const done = L.builtSteps(c, [f.s]);
    const ready = L.sectionDone(c, f.s);
    f.bar.replaceChildren(...[
      el('span.fl__title', el('i', sec.icon), el('b', el('span.fl__long', sec.name), el('span.fl__short', sec.short)), el(`small${ready ? '.is-ready' : ''}`, ready ? '★ fertig' : `${done} von ${all}`)),
      own ? el('span.fl__tools',
        el('button.fl__btn', { type: 'button', 'aria-label': `Licht im Abschnitt ${sec.name} ändern`, title: 'Lichtfarbe', onclick: () => on('onLight', f.s) }, el('i.fl__bulb'), el('span', 'Licht')),
        ready ? null : el('button.fl__btn.fl__btn--build', { type: 'button', 'aria-label': `${sec.name} ausbauen`, onclick: () => on('onCatalog', f.s) }, '🔨 ', el('span', 'Ausbauen'))) : null,
    ].filter(Boolean));
  }

  function paintFloor(f, pop = []) {
    f.el.style.setProperty('--l', L.LIGHTS[c.w[f.s]].a);
    f.el.classList.toggle('is-empty', !L.THINGS.some((t) => t.s === f.s && L.level(c, t.id)));
    f.el.classList.toggle('is-done', L.sectionDone(c, f.s));
    paintSpots(f, pop);
    paintDeko(f, pop);
    paintBar(f);
    f.crowd.set(crowdSize(f.s));
  }

  // ------------------------------------------------------------ Leben: nur sichtbare Räume bewegen sich
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((list) => {
    for (const x of list) {
      const f = [...floors.values()].find((o) => o.el === x.target);
      if (!f) continue;
      if (x.isIntersecting && !f.live) { f.live = true; if (!f.crowd.count) f.crowd.fill(); }
      else if (!x.isIntersecting) f.live = false;
      f.el.classList.toggle('is-live', f.live);
    }
  }, { rootMargin: '80px 0px' }) : null;

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    const now = root.clientWidth > 0 && root.clientWidth < NARROW;
    if (now === narrow) return;
    narrow = now;
    root.classList.toggle('is-narrow', narrow);
    floors.forEach((f) => { f.crowd.set(crowdSize(f.s)); f.crowd.fill(); });
  }) : null;

  function tick() {
    if (document.hidden) return;
    const now = Date.now();
    floors.forEach((f) => { if (f.live) f.crowd.tick(now); });
  }

  function addFloor(s) {
    const f = makeFloor(s);
    stack.prepend(f.el);
    if (io) io.observe(f.el); else { f.live = true; f.el.classList.add('is-live'); f.crowd.fill(); }
    return f;
  }

  for (let s = 0; s < c.o; s++) addFloor(s);
  paintSign();
  paintNext();
  if (ro) ro.observe(root);
  timer = setInterval(tick, 300);

  return {
    el: root,
    floor: (s) => (floors.has(s) ? floors.get(s).el : null),
    /** Alles neu zeichnen, was sich geändert haben kann. pop: IDs, die gerade gebaut wurden. */
    refresh(cc, { pop = [] } = {}) {
      c = cc;
      for (let s = 0; s < c.o; s++) if (!floors.has(s)) addFloor(s);
      const only = pop.length ? new Set(pop.map((id) => L.thing(id).s)) : null;
      floors.forEach((f, s) => { if (!only || only.has(s)) paintFloor(f, pop); });
      paintSign();
      paintNext();
    },
    /** Staubwolke und Jubel an einer frisch gebauten Attraktion. */
    dust(id) {
      const t = L.thing(id);
      const f = floors.get(t.s);
      if (!f) return null;
      const node = f.el.querySelector(`.spot--${id}`) || f.el.querySelector(`.dk--${id}`) || (t.kind === 'staff' ? f.el.querySelector('.crew') : null) || f.room;
      if (t.kind === 'item' && !calm()) {
        const puff = el('span.puff', { 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => el('i', { style: { '--i': i } })));
        node.append(puff);
        setTimeout(() => puff.remove(), 1100);
      }
      f.crowd.cheer();
      return node;
    },
    /** Neuer Abschnitt: Die Plane fällt. */
    async unveil(s) {
      const f = floors.get(s);
      if (!f) return;
      const tarp = el('div.tarp', { 'aria-hidden': 'true' }, el('b', `${L.SECTIONS[s].icon} ${L.SECTIONS[s].name}`));
      f.room.append(tarp);
      f.el.classList.add('is-fresh');
      await sleep(calm() ? 50 : 700);
      tarp.classList.add('is-off');
      await sleep(calm() ? 50 : 1100);
      tarp.remove();
      f.el.classList.remove('is-fresh');
    },
    /** Auswahl im Baumarkt: { s, k, ghost: { id, color } } für einen freien Platz, { s, id } für eine Attraktion, null = nichts. */
    pick(p) {
      const before = picked;
      picked = p;
      floors.forEach((f) => { if ((before && before.s === f.s) || (p && p.s === f.s)) paintSpots(f); });
    },
    /** Umstellen: null beendet den Modus. */
    moveMode(id) {
      moving = id ? { id, s: L.thing(id).s } : null;
      root.classList.toggle('is-moving', !!moving);
      floors.forEach((f) => paintSpots(f));
    },
    get moving() { return moving && moving.id; },
    party(v) {
      partyOn = v;
      root.classList.toggle('is-party', v);
      floors.forEach((f) => f.crowd.party(v));
    },
    get isParty() { return partyOn; },
    stop() {
      clearInterval(timer);
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      floors.forEach((f) => { clearTimeout(f.liftT); f.crowd.clear(); });
    },
  };
}

const CRANE = '<svg viewBox="0 0 220 180" aria-hidden="true"><g fill="none" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M150 180V34M170 180V34M150 34H170M150 60L170 34M150 86L170 60M150 112L170 86M150 138L170 112M150 164L170 138"/><path d="M10 34H214M10 34L160 8L214 34M34 34L46 28M64 34L76 23M94 34L106 18M124 34L136 13"/></g><rect x="190" y="34" width="24" height="18" rx="3" fill="#7d88ad"/><rect x="142" y="36" width="20" height="18" rx="3" fill="#ff7a18"/><g class="crane__load"><path d="M46 36V96" stroke="#c9d2f0" stroke-width="2.4"/><path d="M46 96L20 112M46 96L72 112" stroke="#c9d2f0" stroke-width="2"/><rect x="14" y="112" width="64" height="12" rx="3" fill="#ff2bd6"/><rect x="14" y="112" width="64" height="4" rx="2" fill="#ff9df0"/></g></svg>';

/** Casino aus den öffentlichen Daten eines Spielers (oder null: keins gebaut oder noch nicht übertragen). */
export const casinoOf = (p) => { const k = p && p.info && p.info.casino; return k && typeof k === 'object' ? L.decode(k.n, k.d) : null; };

/** Kleines Bild des ganzen Casinos für Lobby und Freundeskarten: nur Umrisse mit Lichtern, sehr leicht. */
export function miniHouse(c) {
  const floorsUp = L.SECTIONS.map((sec, s) => {
    const open = c ? L.isOpen(c, s) : false;
    const light = L.LIGHTS[c ? c.w[s] : s % L.LIGHTS.length].a;
    const items = L.thingsOf(s).filter((t) => t.kind === 'item');
    return el(`i.mini__fl${open ? '.is-open' : ''}`, { style: { '--l': light } }, items.map((t) => { const lv = c ? L.level(c, t.id) : 0; return el(`b${lv ? `.is-l${lv}` : ''}`); }));
  });
  return el('span.mini', { 'aria-hidden': 'true' }, el('i.mini__roof'), floorsUp.reverse());
}
