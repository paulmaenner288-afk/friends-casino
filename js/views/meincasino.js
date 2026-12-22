// Mein Casino (#/meincasino): gründen, ansehen, ausbauen, Kasse leeren, feiern.
// Gerechnet und gebucht wird in casino/state.js – hier steckt nur die Oberfläche. Der Baumarkt ist
// absichtlich kein Dialog: Das Gebäude bleibt sichtbar, jede Farbe und jeder Kauf ist sofort zu sehen.

import { el, fmt, sleep, calm, localDay } from '../util.js';
import * as st from '../state.js';
import * as L from '../casino/logic.js';
import * as mc from '../casino/state.js';
import { buildScene, TINTED } from '../casino/scene.js';
import { thumbArt } from '../casino/art.js';
import { modal, chipIcon } from '../ui.js';
import { toast, confetti, coinRain, countUp, floatText } from '../fx.js';
import { sfx } from '../audio.js';
import { CASINO_TITLE } from '../streaks-logic.js';

const NAMES = ['Neon-Palast', 'Zum goldenen Huhn', 'Klein Vegas', 'Haus der Sieben', 'Lucky Lounge', 'Chip Chip Hurra', 'Roter Teppich', 'Casino Kleeblatt', 'Mitternachtssonne', 'Bunte Kugel', 'Sternenhimmel', 'Goldrausch', 'Palast am Hof', 'Zur fetten Kirsche'];

const hours = (n) => `${n} Stunden`;
const plus = (n) => `+${fmt(n)}`;
const colorVars = (k) => { const c = L.COLORS[k]; return { '--a': c.a, '--b': c.b, '--c': c.c }; };
const smooth = () => (calm() ? 'auto' : 'smooth');

/** Anleitung – hier als Dialog, außerdem auf der Regeln-Seite. */
export function casinoGuide() {
  const c = mc.casino();
  return el('div.howto',
    el('p.howto__goal', el('b', '🎯 Ziel: '), 'Bau aus deinen Chips ein eigenes Casino – vom leeren Hinterhof bis zur Dachterrasse.'),
    el('h3.howto__h', 'So läuft es ab'),
    el('ol.howto__steps',
      el('li', 'Bauen: Tippe auf ein Plus, such dir eine Attraktion und eine Farbe aus. Jede Attraktion hat drei Stufen, dazu gibt es Deko und Personal.'),
      el('li', 'Gäste: Sie kommen von allein und lassen Chips da – je mehr steht, desto mehr. Jede Runde, die du irgendwo spielst, lockt einen Gast zusätzlich an (die ersten 100 Runden am Tag).'),
      el('li', `Kasse: Die Einnahmen sammeln sich auch, wenn du weg bist, und zwar bis zu ${hours(L.BASE_HOURS)}. Jede eingestellte Person macht ${hours(L.STAFF_HOURS)} mehr daraus${c ? ` – bei dir sind es gerade ${hours(L.fullHours(c))}` : ''}. Danach wird es nicht mehr, aber es geht auch nie etwas verloren.`),
      el('li', 'Wachsen: Mit genug Chips öffnest du jederzeit den nächsten Abschnitt. Es gibt keine Wartezeit und keine Zusatzaufgaben.'),
      el('li', 'Umstellen: Tippe eine Attraktion an, um ihre Farbe oder ihren Platz zu ändern. Das kostet nichts, so oft du willst.')),
    el('p.howto__ex', el('b', '💡 Beispiel: '), 'Der Einarmige Bandit kostet 500 Chips und bringt 60 Chips pro Stunde. Nach gut acht Stunden hat er sich bezahlt gemacht, danach verdienst du an ihm.'),
    el('p.howto__ex', el('b', '🏰 Fertig: '), `Alle fünf Abschnitte kosten zusammen ${fmt(L.TOTAL)} Chips. Steht alles, gibt es eine große Eröffnungsfeier, einen Titel und ein Abzeichen.`));
}

export function mount(root) {
  let stop = null;
  const show = (fresh) => {
    if (stop) stop();
    root.replaceChildren();
    stop = mc.casino() ? houseView(root, fresh) : foundView(root, () => show(true));
  };
  show(false);
  return () => { if (stop) stop(); };
}

// ---------------------------------------------------------------- Gründen

/** „Pauls Palast“ – bei ungewöhnlichen Spielernamen lieber „Casino …“. */
function ownName() {
  const n = st.player().name;
  const t = /^\p{L}+$/u.test(n) ? `${n}${/[sßxz]$/i.test(n) ? '’' : 's'} Palast` : `Casino ${n}`;
  return L.cleanCasinoName(t) === t ? t : NAMES[0];
}

function foundView(root, done) {
  const c = L.newCasino(ownName());
  const scene = buildScene(c);
  const err = el('p.form-error', { role: 'alert' });
  const input = el('input.input', {
    type: 'text', maxlength: L.NAME_MAX, value: c.n, 'aria-label': 'Name deines Casinos', autocomplete: 'off', enterkeyhint: 'done',
    oninput: () => { c.n = L.cleanCasinoName(input.value) || '?'; err.textContent = ''; scene.refresh(c); },
  });
  let last = -1;
  const dice = el('button.btn.btn--ghost.mc-start__dice', {
    type: 'button', 'aria-label': 'Namen vorschlagen', title: 'Namen vorschlagen',
    onclick: () => {
      let k = Math.floor(Math.random() * NAMES.length);
      if (k === last) k = (k + 1) % NAMES.length;
      last = k;
      input.value = NAMES[k];
      c.n = NAMES[k];
      err.textContent = '';
      sfx.click();
      scene.refresh(c);
    },
  }, '🎲');
  const step = (icon, title, text) => el('li', el('span', { 'aria-hidden': 'true' }, icon), el('div', el('b', title), el('small', text)));
  const form = el('form.mc-start__form', {
    onsubmit: (e) => {
      e.preventDefault();
      if (!L.cleanCasinoName(input.value)) { err.textContent = 'Bitte gib deinem Casino einen Namen.'; sfx.error(); input.focus(); return; }
      if (mc.found(input.value)) done();
    },
  },
  el('h1', 'Bau dein eigenes Casino'),
  el('p.mc-start__lead', 'Mach aus deinen Chips etwas, das bleibt: Du fängst in einem leeren Hinterhof an und baust Stück für Stück ein Haus mit Automaten, Spieltischen, Showbühne und Dachterrasse.'),
  el('ul.mc-steps',
    step('🔨', 'Bauen', 'Attraktionen, Deko und Personal kaufen. Platz und Farbe bestimmst du.'),
    step('🧍', 'Gäste empfangen', 'Sie bringen Chips – auch wenn du gerade nicht da bist.'),
    step('💰', 'Kasse leeren', 'Einnahmen abholen und das nächste Stück bauen.')),
  el('label.field', { for: 'mc-name' }, el('span', 'Wie soll es heißen?')),
  el('div.mc-start__name', input, dice),
  err,
  el('button.btn.btn--gold.btn--xl', { type: 'submit' }, 'Casino gründen'),
  el('p.muted.mc-start__note', 'Gründen ist kostenlos. Gebaut wird nur mit Spiel-Chips – nie mit echtem Geld.'));
  input.id = 'mc-name';
  root.append(el('section.mc-start', el('div.mc-start__pic', scene.el), form));
  return () => scene.stop();
}

// ---------------------------------------------------------------- Das Haus

function houseView(root, fresh) {
  const c = () => mc.casino();
  let panel = null; // Baumarkt: { kind: 'spot' | 'thing' | 'shop' | 'light', s, spot, id, color, ghost }
  let lock = 0; // kurz nach einem Kauf nichts annehmen (Doppeltipp)
  let alive = true;
  let counting = false; // Kasse wird gerade geleert: Anzeige zählt herunter
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); };

  // ------------------------------------------------------------ Bauteile
  const nxGo = el('div.nx__go');
  const scene = buildScene(c(), {
    own: true,
    onSpot: (s, spot) => openPanel({ kind: 'spot', s, spot }),
    onThing: (id) => openPanel({ kind: 'thing', s: L.thing(id).s, id }),
    onCatalog: (s) => openPanel({ kind: 'shop', s }),
    onLight: (s) => openPanel({ kind: 'light', s }),
    onName: renameDialog,
    onMove: (id, spot) => {
      scene.moveMode(null);
      if (mc.moveTo(id, spot)) { sfx.chip(); later(60, () => scene.dust(id)); }
      openPanel({ kind: 'thing', s: L.thing(id).s, id }, false);
    },
    onTalk: () => sfx.click(),
    nextButton: () => nxGo,
  });

  const title = el('p.mc__sub');
  const head = el('header.mc__head',
    el('div', el('h1', el('span.mc-long', '🏗️ '), 'Mein Casino'), title),
    el('div.mc__acts',
      el('button.btn.btn--ghost.btn--sm', { type: 'button', 'aria-label': 'So geht’s', onclick: guide }, el('span', '❓', el('span.mc-long', ' So geht’s'))),
      el('a.btn.btn--ghost.btn--sm', { href: '#/rangliste/casino' }, el('span', '👋 ', el('span.mc-long', 'Andere besuchen'), el('span.mc-short', 'Besuchen')))));

  const tillSum = el('b', '0');
  const tillBar = el('div.mc-bar', el('i'));
  const tillMeta = el('div.till__meta');
  const tillBtn = el('button.btn.btn--green', { type: 'button', onclick: takeTill }, 'Kasse leeren');
  const tillNote = el('p.till__note');
  const till = el('section.mc-card.till', { 'aria-label': 'Kasse' },
    el('h2', '💰 Kasse'),
    el('div.till__sum', chipIcon(), tillSum), tillBar, tillMeta, tillBtn, tillNote);

  const next = el('section.mc-card.nextb-card', { 'aria-label': 'Als Nächstes' });
  const prog = el('section.mc-card.prog-card', { 'aria-label': 'Fortschritt' });
  const nav = el('nav.mc-nav', { 'aria-label': 'Abschnitte' });
  const hint = el('p.mc-hint', { role: 'status' });
  const sheet = el('section.mc-sheet', { hidden: true });
  const side = el('aside.mc__side', till, sheet, next, prog);
  const box = el('div.mc', head, nav, side, el('div.mc__house', hint, scene.el));
  root.append(box);

  // ------------------------------------------------------------ Kasse
  function paintTill() {
    const k = c();
    const t = L.till(k);
    const rate = L.hourRate(k);
    if (!counting) tillSum.textContent = fmt(t.chips);
    tillBar.style.setProperty('--p', String(t.part));
    tillBar.classList.toggle('is-full', t.full);
    till.classList.toggle('is-full', t.full);
    tillBtn.disabled = t.chips < 1;
    tillMeta.replaceChildren(el('span', el('b', plus(rate)), ' pro Stunde'), el('span', rate ? (t.full ? 'voll' : `${Math.floor(t.part * 100)} % voll`) : 'noch leer'));
    const day = localDay();
    const own = k.d === day ? k.r : 0;
    const txt = !rate ? 'Sobald die erste Attraktion steht, kommen Gäste und lassen Chips da.'
      : t.full ? 'Mehr passt nicht hinein – aber es geht auch nichts verloren.'
        : `Sammelt ${hours(L.fullHours(k))} lang, auch wenn du weg bist.${own ? ` Deine ${fmt(own)} ${own === 1 ? 'Runde' : 'Runden'} heute ${own === 1 ? 'hat einen Gast' : `haben ${fmt(own)} Gäste`} zusätzlich angelockt.` : ''}`;
    if (tillNote.textContent !== txt) tillNote.textContent = txt;
  }

  function takeTill() {
    if (counting) return;
    const n = mc.collectTill();
    if (!n) return;
    counting = true;
    sfx.register();
    coinRain(Math.min(80, 10 + Math.round(Math.log10(n) * 12)), 1400);
    floatText(tillSum, plus(n));
    countUp(tillSum, n, 0, 650).then(() => { counting = false; if (alive) paintTill(); });
    later(420, () => st.release(n));
  }

  // ------------------------------------------------------------ Als Nächstes, Fortschritt, Hinweise
  /** Der nächste Schritt: der günstigste Ausbau – oder der nächste Abschnitt, wenn der nicht teurer ist. */
  function upNext() {
    const b = L.nextBuild(c());
    const s = L.nextSection(c());
    if (s >= 0 && (!b || L.SECTIONS[s].price <= b.cost)) return { s, cost: L.SECTIONS[s].price };
    return b;
  }

  const have = (cost) => Math.max(0, Math.min(1, st.chips() / cost));
  /** Preisknopf: golden, wenn die Chips reichen; sonst blass (ein Tipp sagt, wie viel fehlt). */
  const price = (cost, label, fn, cls = '', top = '', below = '') => {
    const ok = st.chips() >= cost;
    return el(`button.btn.price${ok ? '.btn--gold' : '.btn--ghost.is-short'}${cls}`, { type: 'button', 'aria-disabled': String(!ok), dataset: { key: `${label}${top}${cost}` }, onclick: () => (st.chips() >= cost ? fn() : short(cost)) },
      top ? el('small', top) : null, el('span.price__in', label ? el('span.price__l', label) : null, chipIcon(), el('span', fmt(cost))), below ? el('small', below) : null);
  };

  function short(cost) {
    const t = L.till(c()).chips;
    const miss = cost - st.chips();
    sfx.error();
    toast(t >= miss && t > 0 ? `Dir fehlen noch ${fmt(miss)} Chips – so viel liegt schon in deiner Kasse.` : `Dafür fehlen dir noch ${fmt(miss)} Chips.`, 'info', 3000);
  }

  function paintNext() {
    const n = upNext();
    if (!n) {
      const pr = L.progress(c());
      next.replaceChildren(...(pr.pct === 100
        ? [el('h2', '🎉 Alles steht!'), el('p', 'Dein Casino ist fertig. Farben, Licht und Plätze kannst du weiter ändern, sooft du magst.'), el('button.btn.btn--pink.mc-wide', { type: 'button', onclick: () => party(false) }, 'Noch mal feiern')]
        : []));
      next.hidden = pr.pct !== 100;
      return;
    }
    next.hidden = false;
    const sec = n.s != null && !n.id ? L.SECTIONS[n.s] : null;
    const t = sec ? null : L.thing(n.id);
    const what = sec ? 'Neuer Abschnitt' : n.level > 1 ? 'Ausbau' : { item: 'Neue Attraktion', deko: 'Neue Deko', staff: 'Neues Personal' }[t.kind];
    next.replaceChildren(
      el('h2', '⭐ Als Nächstes'),
      el('div.nextb',
        el('span.nextb__art', sec ? { style: { '--l': L.LIGHTS[c().w[n.s]].a } } : { html: thumbArt(t, n.level || 1), style: colorVars(L.colorOf(c(), t.id)) }, sec ? el('i', sec.icon) : null),
        el('div.nextb__txt', el('small', el('span.mc-long', what), el('span.mc-short', 'Als Nächstes')), el('b', sec ? sec.name : `${t.name}${n.level > 1 ? ` · Stufe ${n.level}` : ''}`),
          sec ? el('em', sec.text) : el('em', n.gain ? `${plus(n.gain)} pro Std.` : `Kasse sammelt ${hours(L.STAFF_HOURS)} länger`)),
        el('div.nextb__go',
          st.chips() < n.cost ? el('div.mc-bar', { style: { '--p': String(have(n.cost)) } }, el('i')) : null,
          price(n.cost, sec ? 'Eröffnen' : n.level > 1 ? 'Ausbauen' : 'Bauen', () => (sec ? openSectionDialog() : purchase(n.id)), '.mc-wide'),
          st.chips() < n.cost ? el('small', `${fmt(st.chips())} von ${fmt(n.cost)} Chips`) : null)));
  }

  function paintBlueprint() {
    const s = L.nextSection(c());
    if (s < 0) { nxGo.replaceChildren(); return; }
    const cost = L.SECTIONS[s].price;
    const ok = st.chips() >= cost;
    nxGo.replaceChildren(...[
      price(cost, 'Eröffnen', openSectionDialog, '.btn--lg'),
      ok ? null : el('div.mc-bar', { style: { '--p': String(have(cost)) } }, el('i')),
      ok ? null : el('small', `${fmt(st.chips())} von ${fmt(cost)} Chips`)].filter(Boolean));
  }

  function jump(s) {
    sfx.click();
    const node = L.isOpen(c(), s) ? scene.floor(s) : scene.el.querySelector('.house__next');
    if (node) node.scrollIntoView({ behavior: smooth(), block: L.isOpen(c(), s) ? 'start' : 'center' });
  }

  function paintProgress() {
    const k = c();
    const p = L.progress(k);
    const secs = L.partSections(1).map((s) => {
      const sec = L.SECTIONS[s];
      const all = L.sectionSteps(s);
      const n = L.builtSteps(k, [s]);
      return { s, sec, open: L.isOpen(k, s), part: n / all, done: L.sectionDone(k, s), soon: s === L.nextSection(k) };
    });
    prog.replaceChildren(
      el('h2', '🏰 Fortschritt', el('small', 'Teil 1')),
      el('div.prog',
        el(`div.ring${p.pct === 100 ? '.is-full' : ''}`, { style: { '--p': String(p.pct / 100) } }, el('b', `${p.pct} %`)),
        el('div.prog__txt', el('b', `${p.done} von ${p.all} Ausbauten`),
          el('small', `Casino-Wert: ${fmt(L.value(k))} von ${fmt(L.TOTAL)}`),
          el('small', `Gäste bisher: ${fmt(Math.floor(k.g))}`)),
        el('div.prog__secs', secs.map((x) => el('button.prog__sec', { type: 'button', disabled: !x.open && !x.soon, onclick: () => jump(x.s), 'aria-label': `${x.sec.name}: ${x.open ? `${Math.floor(x.part * 100)} Prozent fertig – hinspringen` : 'noch nicht eröffnet'}` },
          el('span', x.sec.icon), el(`span.mc-bar${x.done ? '.is-full' : ''}`, { style: { '--p': String(x.open ? x.part : 0) } }, el('i')), el('span', x.done ? '★' : x.open ? `${Math.floor(x.part * 100)} %` : '🔒'))))));
    nav.replaceChildren(
      el('b.mc-nav__pct', { title: 'So viel ist geschafft' }, `${p.pct} %`),
      ...secs.map((x) => el(`button.mc-nav__b${x.open ? '' : '.is-shut'}${x.done ? '.is-done' : ''}`, { type: 'button', disabled: !x.open && !x.soon, onclick: () => jump(x.s), 'aria-label': `Zu ${x.sec.name}`, style: { '--p': String(x.open ? x.part : 0) } }, el('span', x.sec.icon), el('i'))));
    const open = L.SECTIONS[k.o - 1];
    title.textContent = p.pct === 100 ? 'Teil 1 ist fertig – was für ein Haus!' : `${p.pct} % geschafft · zuletzt eröffnet: ${open.name}`;
    const steps = p.done;
    const msg = scene.moving ? '' : steps === 0 ? '👇 Tippe auf ein Plus und stell deine erste Attraktion auf.' : steps === 1 ? '🎉 Die ersten Gäste sind da! Was sie dalassen, sammelt sich in deiner Kasse.' : '';
    hint.textContent = msg;
    hint.hidden = !msg;
  }

  function paintAll() {
    paintTill();
    paintNext();
    paintBlueprint();
    paintProgress();
    paintSheet();
  }

  // ------------------------------------------------------------ Baumarkt
  const isFixed = () => getComputedStyle(sheet).position === 'fixed';

  /** Ins Bild holen – auf Handy und iPad in den Teil, den der Baumarkt frei lässt. */
  function reveal(node) {
    if (!node) return;
    const bar = document.querySelector('.topbar');
    const tabs = document.querySelector('.tabbar');
    const navH = nav.offsetHeight || 0;
    const top = (bar ? bar.offsetHeight : 0) + navH + 6;
    const bottom = innerHeight - (tabs ? tabs.offsetHeight : 0) - (!sheet.hidden && isFixed() ? sheet.offsetHeight : 0) - 6;
    const r = node.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    const by = r.height > bottom - top ? r.top - top : r.top + r.height / 2 - (top + bottom) / 2;
    window.scrollBy({ top: by, behavior: smooth() });
  }

  function spotNode() {
    if (!panel) return null;
    const f = scene.floor(panel.s);
    if (!f) return null;
    if (panel.kind === 'spot') return f.querySelectorAll('.fl__spots > *')[panel.spot];
    if (panel.kind === 'thing') return f.querySelector(`.spot--${panel.id}`) || f.querySelector('.fl__room');
    return f.querySelector('.fl__room');
  }

  const unbuilt = (s) => L.thingsOf(s).filter((t) => t.kind === 'item' && !L.level(c(), t.id));

  function openPanel(p, noise = true) {
    if (scene.moving) scene.moveMode(null);
    if (p.kind === 'spot' && !unbuilt(p.s).length) return;
    panel = p;
    if (p.kind === 'spot') p.ghost = (unbuilt(p.s).find((t) => t.cost[0] <= st.chips()) || unbuilt(p.s)[0]).id;
    if (noise) sfx.click();
    sheet.hidden = false;
    box.classList.add('has-sheet');
    document.body.classList.add('mc-open');
    sheet.scrollTop = 0;
    paintSheet(true);
    paintProgress();
    requestAnimationFrame(() => { if (alive) reveal(spotNode()); });
  }

  function closePanel() {
    if (scene.moving) scene.moveMode(null);
    panel = null;
    scene.pick(null);
    sheet.hidden = true;
    sheet.replaceChildren();
    box.classList.remove('has-sheet');
    document.body.classList.remove('mc-open');
    paintProgress();
  }

  const pickGhost = () => {
    if (!panel || panel.kind === 'shop' || panel.kind === 'light') scene.pick(null);
    else if (panel.kind === 'thing') scene.pick({ s: panel.s, id: panel.id });
    else scene.pick({ s: panel.s, k: panel.spot, ghost: { id: panel.ghost, color: panel.color ?? L.thing(panel.ghost).col } });
  };

  const swatches = (list, on, pick, label) => el('div.sw-row', { role: 'group', 'aria-label': label },
    list.map((x, k) => el('button.sw', { type: 'button', style: { '--c': x.a }, title: x.name, 'aria-label': x.name, 'aria-pressed': String(k === on), dataset: { key: `sw${k}` }, onclick: () => { sfx.click(); pick(k); } })));

  /** Eine Zeile im Baumarkt: Bild, Text, Preisknopf (oder Haken). */
  function row(t, { color, selected, onSelect, opts } = {}) {
    const k = c();
    const lv = L.level(k, t.id);
    const cost = L.nextCost(k, t.id);
    const gain = L.nextGain(k, t.id);
    const col = color ?? L.colorOf(k, t.id);
    const what = cost == null ? (t.cost.length > 1 ? 'Höchste Stufe' : t.kind === 'staff' ? 'Eingestellt' : 'Aufgebaut')
      : gain ? `${plus(gain)} pro Std.` : `Kasse +${hours(L.STAFF_HOURS)}`;
    return el(`div.opt${selected ? '.is-on' : ''}${cost == null ? '.is-done' : ''}`,
      el('button.opt__main', { type: 'button', dataset: { key: `opt${t.id}` }, 'aria-pressed': onSelect ? String(!!selected) : null, onclick: () => (onSelect ? onSelect(t.id) : lv ? openPanel({ kind: 'thing', s: t.s, id: t.id }) : cost != null && st.chips() < cost ? short(cost) : null) },
        el('span.opt__pic', { html: thumbArt(t, Math.max(1, lv)), style: colorVars(col), 'aria-hidden': 'true' }),
        el('span.opt__txt', el('b', t.name), el('small', t.text), el('em', what), t.cost.length > 1 ? el('span.opt__lv', { 'aria-label': `Stufe ${lv} von ${t.cost.length}` }, t.cost.map((_, i) => el(`i${i < lv ? '.is-on' : ''}`))) : null)),
      cost == null ? el('span.opt__ok', { 'aria-label': 'fertig' }, '✓') : price(cost, '', () => purchase(t.id, opts ? opts() : {}), '.btn--sm.opt__buy', lv ? `Stufe ${lv + 1}` : t.kind === 'staff' ? 'Einstellen' : 'Bauen'));
  }

  function sheetBody() {
    const k = c();
    const sec = L.SECTIONS[panel.s];
    if (panel.kind === 'spot') {
      const list = unbuilt(panel.s);
      return {
        small: `${sec.icon} ${sec.short} · Platz ${panel.spot + 1}`, title: 'Was soll hier stehen?',
        body: [
          el('div.sw-line', el('span', 'Farbe'), swatches(L.COLORS, panel.color ?? L.thing(panel.ghost).col, (n) => { panel.color = n; paintSheet(); }, 'Farbe')),
          el('div.opts', list.map((t) => row(t, { color: panel.color ?? t.col, selected: t.id === panel.ghost, onSelect: (id) => { panel.ghost = id; sfx.click(); paintSheet(); }, opts: () => ({ spot: panel.spot, color: panel.color ?? t.col }) }))),
        ],
      };
    }
    if (panel.kind === 'light') {
      return {
        small: `${sec.icon} ${sec.name}`, title: 'Welches Licht?',
        body: [
          swatches(L.LIGHTS, k.w[panel.s], (n) => mc.relight(panel.s, n), 'Lichtfarbe'),
          el('p.muted', 'Die Neonröhren und die Stimmung im ganzen Abschnitt wechseln sofort mit. Kostet nichts.'),
        ],
      };
    }
    if (panel.kind === 'shop') {
      const rest = L.restOf(k, panel.s);
      const list = L.thingsOf(panel.s);
      const group = (kind, label) => [el('h3.opts__h', label), el('div.opts', list.filter((t) => t.kind === kind).map((t) => row(t)))];
      return {
        small: `${sec.icon} ${sec.name}`, title: rest.steps ? 'Baumarkt' : 'Alles fertig!',
        body: [
          rest.steps > 1 ? el('div.all-in', el('span', el('b', 'Alles auf einmal'), el('small', `${rest.steps} Ausbauten, dann ist der Abschnitt fertig`)), price(rest.cost, '', () => buyAll(panel.s), '.btn--sm')) : null,
          ...group('item', 'Attraktionen'), ...group('deko', 'Deko'), ...group('staff', 'Personal'),
        ],
      };
    }
    // Eine einzelne Sache: Stufen, Farbe, Umstellen
    const t = L.thing(panel.id);
    const lv = L.level(k, t.id);
    const cost = L.nextCost(k, t.id);
    const color = L.colorOf(k, t.id);
    if (scene.moving) {
      // Beim Umstellen macht sich der Baumarkt klein, damit alle Plätze zu sehen sind.
      return {
        small: `${sec.icon} ${sec.short}`, title: `${t.name} umstellen`,
        body: [
          el('p.mc-sheet__txt', 'Tippe im Haus auf den neuen Platz. Steht dort schon etwas, tauschen die beiden.'),
          el('button.btn.btn--ghost.btn--sm.mc-wide', { type: 'button', dataset: { key: 'move' }, onclick: () => startMove(t.id) }, 'Abbrechen'),
        ],
      };
    }
    return {
      small: `${sec.icon} ${sec.short}${t.cost.length > 1 ? ` · Stufe ${lv} von ${t.cost.length}` : ''}`, title: t.name,
      body: [
        t.kind === 'item'
          ? el('div.lvls', t.cost.map((_, i) => el(`figure.lvl${i + 1 === lv ? '.is-now' : i + 1 < lv ? '.is-past' : ''}`, el('span', { html: thumbArt(t, i + 1), style: colorVars(color), 'aria-hidden': 'true' }), el('figcaption', el('b', `Stufe ${i + 1}`), el('small', `${fmt(t.hour[i])} / Std.`)))))
          : el('div.lvls.lvls--one', el('figure.lvl.is-now', el('span', { html: thumbArt(t), style: colorVars(color), 'aria-hidden': 'true' }))),
        cost != null && lv ? price(cost, `Auf Stufe ${lv + 1}`, () => purchase(t.id), '.mc-wide', '', `${plus(L.nextGain(k, t.id))} pro Stunde`) : null,
        t.kind === 'item' || TINTED.has(t.id) ? el('div.sw-line', el('span', 'Farbe'), swatches(L.COLORS, color, (n) => mc.recolor(t.id, n), 'Farbe')) : null,
        t.kind === 'item' ? el('button.btn.btn--ghost.btn--sm.mc-wide', { type: 'button', dataset: { key: 'move' }, onclick: () => startMove(t.id) }, '↔️ Umstellen') : null,
        el('p.mc-sheet__txt', t.text, ' ', t.kind === 'staff' ? el('b', `Deine Kasse sammelt dadurch ${hours(L.STAFF_HOURS)} länger.`) : t.kind === 'deko' ? el('b', `Bringt ${fmt(t.hour[0])} Chips pro Stunde.`) : null),
      ],
    };
  }

  function paintSheet(first = false) {
    if (!panel) return;
    // Der Platz ist inzwischen belegt (oder alles gebaut)? Dann zur Übersicht des Abschnitts.
    if (panel.kind === 'spot' && (L.atSpot(c(), panel.s, panel.spot) || !unbuilt(panel.s).length)) panel = { kind: 'shop', s: panel.s };
    if (panel.kind === 'spot' && L.level(c(), panel.ghost)) panel.ghost = unbuilt(panel.s)[0].id;
    const focus = !first && sheet.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const { small, title: h, body } = sheetBody();
    const at = sheet.querySelector('.mc-sheet__body')?.scrollTop || 0;
    const inner = el('div.mc-sheet__body', body.filter(Boolean));
    sheet.setAttribute('aria-label', h);
    sheet.classList.toggle('is-small', !!scene.moving);
    sheet.replaceChildren(
      el('header.mc-sheet__head', el('div', el('small', small), el('h2', h)),
        el('button.mc-sheet__x', { type: 'button', 'aria-label': 'Schließen', dataset: { key: 'x' }, onclick: () => { sfx.click(); closePanel(); } }, '×')),
      inner);
    if (!first) inner.scrollTop = at;
    if (focus) [...sheet.querySelectorAll('[data-key]')].find((n) => n.dataset.key === focus)?.focus({ preventScroll: true });
    pickGhost();
  }

  function startMove(id) {
    sfx.click();
    scene.moveMode(scene.moving ? null : id);
    paintSheet();
    paintProgress();
    if (scene.moving) reveal(scene.floor(L.thing(id).s).querySelector('.fl__room'));
  }

  // ------------------------------------------------------------ Kaufen
  function purchase(id, opts = {}) {
    if (Date.now() < lock) return;
    const t = L.thing(id);
    const first = L.builtSteps(c()) === 0;
    const wasNew = !L.level(c(), id);
    const from = panel;
    const placed = !!from && from.kind === 'spot';
    if (placed) panel = null; // der Platz ist gleich belegt – danach geht es mit der neuen Attraktion weiter
    const r = mc.buy(id, opts);
    if (!r) { panel = from; short(L.nextCost(c(), id) || 0); return; }
    lock = Date.now() + 420;
    sfx.hammer();
    sfx.built();
    if (placed) { panel = { kind: 'thing', s: t.s, id }; paintSheet(true); }
    const node = scene.dust(id);
    if (!panel || panel.kind !== 'shop' || !isFixed()) reveal(node && t.kind === 'item' ? node : scene.floor(t.s).querySelector('.fl__room'));
    const gain = t.hour[r.level - 1] - (r.level > 1 ? t.hour[r.level - 2] : 0);
    later(calm() ? 0 : 380, () => floatText(node, gain ? `${plus(gain)} / Std.` : `${wasNew ? 'Willkommen!' : '★'}`));
    if (first) confetti(90);
    finished(t.s);
  }

  async function buyAll(s) {
    const rest = L.restOf(c(), s);
    const sec = L.SECTIONS[s];
    const ok = await ask(`${sec.name} fertig bauen?`, `Du kaufst alle ${rest.steps} fehlenden Ausbauten auf einmal für ${fmt(rest.cost)} Chips.`, 'Alles bauen');
    if (!ok || !alive) return;
    const r = mc.buyRest(s);
    if (!r) { short(L.restOf(c(), s).cost); return; }
    sfx.hammer();
    sfx.built();
    closePanel();
    reveal(scene.floor(s).querySelector('.fl__room'));
    r.ids.forEach((id, i) => later(i * 90, () => scene.dust(id)));
    finished(s);
  }

  /** Abschnitt oder ganzes Casino gerade fertig geworden? Dann feiern. */
  function finished(s) {
    if (!L.sectionDone(c(), s)) return;
    if (mc.startParty()) { later(900, () => party(true)); return; }
    later(500, () => {
      sfx.fanfare();
      confetti(160);
      toast(`★ ${L.SECTIONS[s].name} ist komplett!`, 'win', 3600);
    });
  }

  function ask(title_, text, ok) {
    return new Promise((resolve) => {
      let yes = false;
      modal({ title: title_, body: typeof text === 'string' ? el('p', text) : text, actions: [{ label: 'Noch nicht' }, { label: ok, cls: 'btn--gold', onClick: () => { yes = true; } }], onClose: () => resolve(yes) });
    });
  }

  async function openSectionDialog() {
    const s = L.nextSection(c());
    if (s < 0) return;
    const sec = L.SECTIONS[s];
    if (st.chips() < sec.price) { short(sec.price); return; }
    sfx.click();
    const things = L.thingsOf(s);
    const staff = things.find((t) => t.kind === 'staff');
    const ok = await ask(`${sec.icon} ${sec.name}`, el('div.mc-open-dlg',
      el('div.mc-open-dlg__pics', { 'aria-hidden': 'true' }, things.filter((t) => t.kind === 'item').map((t) => el('span', { html: thumbArt(t, 1), style: colorVars(t.col) }))),
      el('p', sec.text),
      el('p.muted', `Hier warten 6 Attraktionen, 3 Deko-Stücke und ${staff.name}. Der leere Raum gehört sofort dir.`)), `Eröffnen – ${fmt(sec.price)}`);
    if (!ok || !alive || !mc.openSection()) return;
    closePanel();
    const f = scene.floor(s);
    const show = scene.unveil(s);
    requestAnimationFrame(() => f.scrollIntoView({ behavior: smooth(), block: 'start' }));
    sfx.fanfare();
    await show;
    if (!alive) return;
    confetti(170);
    toast(`${sec.icon} ${sec.name} ist eröffnet!`, 'win', 3600);
  }

  // ------------------------------------------------------------ Feier
  async function party(first) {
    closePanel();
    window.scrollTo({ top: 0, behavior: smooth() });
    scene.refresh(c()); // ab jetzt leuchtet das Schild golden
    scene.party(true);
    sfx.fanfare();
    confetti(200);
    const n = calm() ? 2 : 6;
    for (let i = 0; i < n; i++) {
      later(700 + i * 850, () => { sfx.firework(); later(520, () => confetti(80, innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.3))); });
    }
    later(26000, () => scene.party(false));
    if (!first) return;
    await sleep(calm() ? 300 : 2600);
    if (!alive) return;
    const k = c();
    modal({
      title: 'Große Eröffnung!',
      cls: 'modal--std.modal--mogul',
      body: el('div.mogul',
        el('div.mogul__sign', k.n),
        el('div.mogul__stars', { 'aria-hidden': 'true' }, '★★★★★'),
        el('p', el('b', 'Dein Casino ist fertig.'), ` ${L.progress(k).all} Ausbauten, fünf Abschnitte, ${fmt(L.TOTAL)} Chips – alles selbst gebaut.`),
        el('p', `Freigeschaltet: der Titel „${CASINO_TITLE.titleName}“ und das Abzeichen 🏰. Deine Gäste bringen jetzt ${fmt(L.hourRate(k))} Chips pro Stunde.`),
        el('p.muted', 'Und wer weiß: Vielleicht bekommt dein Haus eines Tages noch einen Anbau.')),
      actions: [
        { label: 'Weiter feiern', cls: 'btn--pink' },
        { label: 'Titel tragen', cls: 'btn--gold', onClick: () => { st.setProfile({ title: CASINO_TITLE.title }); toast(`Du trägst jetzt den Titel „${CASINO_TITLE.titleName}“.`, 'win'); } },
      ],
    });
  }

  // ------------------------------------------------------------ Name und Anleitung
  function renameDialog() {
    sfx.click();
    const input = el('input.input', { type: 'text', maxlength: L.NAME_MAX, value: c().n, 'aria-label': 'Name deines Casinos', autocomplete: 'off', enterkeyhint: 'done' });
    const err = el('p.form-error', { role: 'alert' });
    const save = (close) => {
      if (!mc.rename(input.value)) { err.textContent = 'Bitte gib deinem Casino einen Namen.'; sfx.error(); return; }
      sfx.chip();
      close();
    };
    const dlg = modal({
      title: 'Name ändern',
      body: el('form', { onsubmit: (e) => { e.preventDefault(); save(dlg.close); } }, input, err),
      actions: [{ label: 'Abbrechen' }, { label: 'Speichern', cls: 'btn--gold', keep: true, onClick: save }],
    });
  }

  function guide() {
    sfx.click();
    modal({ title: '🏗️ So geht’s: Mein Casino', body: casinoGuide(), cls: 'modal--howto', actions: [{ label: 'Verstanden', cls: 'btn--gold' }] });
  }

  // ------------------------------------------------------------ Ereignisse
  const offs = [
    st.on('casino', (info = {}) => {
      if (info.guest) { paintTill(); return; }
      if (info.collected) { paintTill(); return; }
      scene.refresh(c(), { pop: info.built || [] });
      paintAll();
    }),
    st.on('chips', () => { paintNext(); paintBlueprint(); paintSheet(); }),
  ];
  const onKey = (e) => { if (e.key === 'Escape' && panel && !document.querySelector('.modal-backdrop')) closePanel(); };
  document.addEventListener('keydown', onKey);
  const tick = setInterval(() => { if (!document.hidden) paintTill(); }, 1000);

  paintAll();
  if (fresh) {
    // Frisch gegründet: Die Plane fällt, dann geht es mit dem ersten Plus los.
    window.scrollTo(0, 0);
    sfx.fanfare();
    scene.unveil(0).then(() => { if (alive) confetti(150); });
    requestAnimationFrame(() => reveal(scene.floor(0)));
  } else if (mc.startParty()) later(700, () => party(true));

  return () => {
    alive = false;
    timers.forEach(clearTimeout);
    clearInterval(tick);
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('mc-open');
    offs.forEach((f) => f());
    scene.stop();
  };
}
