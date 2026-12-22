// Zu Besuch (#/besuch/<id>): das Casino eines anderen Spielers anschauen. Nur gucken – hier wird nichts gebucht.

import { el, fmt } from '../util.js';
import * as st from '../state.js';
import * as L from '../casino/logic.js';
import { buildScene, casinoOf } from '../casino/scene.js';
import { fetchBoard, fetchFriends } from '../sync.js';
import { avatarEl, nameEl, profileHref } from '../profile-ui.js';
import { confetti } from '../fx.js';
import { sfx } from '../audio.js';

/** Schon gezählte Besuche (je Sitzung und Gastgeber einmal). */
const counted = new Set();

export function mount(root, rest = []) {
  const id = decodeURIComponent(rest[0] || '');
  const me = st.player();
  if (!id || id === me.id) { location.replace('#/meincasino'); return null; }
  let alive = true;
  let scene = null;

  const back = el('a.back-btn', { href: '#/rangliste/casino', onclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } } }, '‹ Zurück');
  const title = el('h1', 'Zu Besuch');
  const sub = el('p.mc__sub', 'Der Aufzug kommt gleich …');
  const house = el('div.mc__house');
  const side = el('aside.mc__side');
  root.append(el('div.mc.mc--visit', el('header.mc__head', el('div', title, sub), back), side, house));

  const say = (...kids) => { house.replaceChildren(el('div.mc-card.mc-empty', ...kids)); };

  function others(list) {
    const more = list.filter((p) => p.id !== id && p.id !== me.id && casinoOf(p))
      .sort((a, b) => (st.friends().includes(b.id) - st.friends().includes(a.id)) || ((b.info.c.casino || 0) - (a.info.c.casino || 0)))
      .slice(0, 6);
    if (!more.length) return null;
    return el('section.mc-card.mc-more', el('h2', '👋 Weitere Casinos'),
      el('div.mc-more__list', more.map((p) => el('a.mc-more__i', { href: `#/besuch/${encodeURIComponent(p.id)}` },
        avatarEl(p, '.avatar--sm'), el('span', el('b', casinoOf(p).n), el('small', `${p.name}${st.friends().includes(p.id) ? ' · 🤝' : ''}`)), el('em', `${L.progress(casinoOf(p)).pct} %`)))));
  }

  async function load() {
    let list = [];
    let host = null;
    try {
      list = await fetchBoard();
      host = list.find((p) => p.id === id) || (await fetchFriends([id])).find((p) => p.id === id) || null;
    } catch {
      if (!alive) return;
      sub.textContent = 'Kein Anschluss';
      say(el('p', 'Der Server ist gerade nicht erreichbar.'), el('button.btn.btn--gold', { type: 'button', onclick: () => { say(el('p', 'Einen Moment …')); load(); } }, 'Noch mal versuchen'));
      return;
    }
    if (!alive) return;
    if (!host) { sub.textContent = ''; say(el('p', 'Diesen Spieler gibt es nicht (mehr).')); return; }
    const c = casinoOf(host);
    const worth = (host.info && host.info.c && host.info.c.casino) || 0;
    if (!c) {
      title.textContent = `Zu Besuch bei ${host.name}`;
      sub.textContent = '';
      say(el('p', worth ? `Das Casino von ${host.name} wird gerade eingerichtet. Schau später noch einmal vorbei.` : `${host.name} hat noch kein eigenes Casino gebaut.`),
        el('a.btn.btn--cyan', { href: profileHref(id) }, '👤 Zum Profil'));
      side.replaceChildren(...[others(list)].filter(Boolean));
      return;
    }
    const pr = L.progress(c);
    title.textContent = c.n;
    sub.replaceChildren('Zu Besuch bei ', el('a', { href: profileHref(id) }, host.name));
    if (scene) scene.stop();
    scene = buildScene(c, { own: false, onTalk: () => sfx.click() });
    house.replaceChildren(scene.el);
    const cheer = el('button.btn.btn--pink', {
      type: 'button',
      onclick: () => {
        cheer.disabled = true;
        sfx.cheer();
        confetti(120);
        scene.party(true);
        setTimeout(() => { if (alive) { scene.party(false); cheer.disabled = false; } }, 6000);
      },
    }, '🎉 Stimmung machen');
    side.replaceChildren(...[
      el('section.mc-card.mc-host',
        el('a.mc-host__who', { href: profileHref(id) }, avatarEl(host, '.avatar--md'), el('span', nameEl(host, 'b'), el('small', pr.pct === 100 ? 'Casino komplett ausgebaut' : `${pr.pct} % ausgebaut`))),
        el('div.mc-bar', { style: { '--p': String(pr.pct / 100) } }, el('i')),
        el('dl.mc-host__facts',
          el('div', el('dt', 'Casino-Wert'), el('dd', fmt(L.value(c)))),
          el('div', el('dt', 'Ausbauten'), el('dd', `${pr.done} von ${pr.all}`)),
          el('div', el('dt', 'Abschnitte'), el('dd', `${c.o} von ${L.partSections(1).length}`))),
        cheer,
        el('p', 'Tipp: Sprich das Personal an.')),
      others(list),
    ].filter(Boolean));
    if (!counted.has(id)) { counted.add(id); st.bump('casinoVisits'); }
  }

  load();
  return () => { alive = false; if (scene) scene.stop(); };
}
