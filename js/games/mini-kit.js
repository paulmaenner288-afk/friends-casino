// Gemeinsame Teile der Minigames: die Leiste mit den Faktoren und das Huhn.

import { el } from '../util.js';

/** Leiste mit allen Faktoren einer Runde. set(faktoren, geschafft): Der nächste Schritt leuchtet. */
export function ladder(label = 'Faktoren') {
  const list = el('div.mladder', { role: 'list', 'aria-label': label });
  let shown = '';
  return {
    el: list,
    set(values, done, live) {
      const key = values.join('|');
      if (key !== shown) {
        shown = key;
        list.replaceChildren(...values.map((v) => el('span.mladder__i', { role: 'listitem' }, v)));
      }
      [...list.children].forEach((n, i) => {
        n.classList.toggle('is-done', i < done);
        n.classList.toggle('is-next', !!live && i === done);
      });
      // Den nächsten Schritt in die Mitte schieben, ohne die Seite zu bewegen.
      const cur = list.children[Math.min(done, values.length - 1)];
      if (cur) list.scrollTo({ left: cur.offsetLeft - list.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
    },
  };
}

/** Das Huhn von der Seite (schaut nach rechts). Beine und Flügel bewegt das CSS. */
export const HEN = `<svg class="hen" viewBox="0 0 110 100" aria-hidden="true">
<ellipse class="hen__shadow" cx="52" cy="94" rx="26" ry="5" fill="rgba(0,0,0,.35)"/>
<g class="hen__leg hen__leg--b" stroke="#d97a00" stroke-width="4" stroke-linecap="round" fill="none"><path d="M46 72v18m0 0l9 1m-9-1l-6 2"/></g>
<g class="hen__leg hen__leg--a" stroke="#ffa31f" stroke-width="4" stroke-linecap="round" fill="none"><path d="M57 72v18m0 0l9 1m-9-1l-6 2"/></g>
<g class="hen__body">
<path d="M22 50C10 42 3 27 8 14c9 1 17 9 21 22z" fill="#d8ddff"/><path d="M26 46C18 36 14 22 20 12c8 4 13 13 15 25z" fill="#f2f4ff"/>
<path d="M19 54c0-14 14-21 30-20 9 1 14-3 15-12C65 10 73 4 82 6c9 1 14 9 13 18-1 7-4 11-4 19 1 22-14 36-37 36-21 0-35-9-35-25z" fill="#fff"/>
<path d="M24 62c6 10 18 15 31 14 16 0 27-7 33-19-2 14-15 22-34 22-15 0-26-6-30-17z" fill="#cfd6f7" opacity=".8"/>
<path class="hen__wing" d="M34 47c11-5 25-1 28 9-5 11-20 14-30 6-3-5-2-11 2-15z" fill="#e3e8ff" stroke="#c3ccf5" stroke-width="2"/>
<path d="M72 8c-2-7 4-10 7-5 1-6 8-6 8 0 5-3 8 3 4 8-6-3-13-4-19-3z" fill="#ff3864"/>
<circle cx="83" cy="21" r="3.6" fill="#1b1030"/><circle cx="84.3" cy="19.6" r="1.2" fill="#fff"/>
<path d="M94 21l13 5-13 5c-2-3-2-7 0-10z" fill="#ffb01f"/><path d="M91 32c4 1 4 10 0 10s-5-7 0-10z" fill="#ff3864"/>
</g></svg>`;

/** Auto von oben (fährt nach unten). Farbe über --car. */
export const CAR = `<svg class="car" viewBox="0 0 60 110" aria-hidden="true">
<rect x="3" y="14" width="8" height="20" rx="3" fill="#111"/><rect x="49" y="14" width="8" height="20" rx="3" fill="#111"/><rect x="3" y="74" width="8" height="20" rx="3" fill="#111"/><rect x="49" y="74" width="8" height="20" rx="3" fill="#111"/>
<rect x="7" y="3" width="46" height="104" rx="15" fill="var(--car,#ff2bd6)"/><rect x="7" y="3" width="46" height="104" rx="15" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
<path d="M14 72c10-5 22-5 32 0l-3 14c-8 4-18 4-26 0z" fill="#1c2440"/><path d="M15 30c10-4 20-4 30 0l-2-9c-8-3-18-3-26 0z" fill="#1c2440"/>
<rect x="14" y="34" width="32" height="35" rx="7" fill="rgba(255,255,255,.22)"/>
<ellipse cx="17" cy="103" rx="6" ry="3.5" fill="#fff6c2"/><ellipse cx="43" cy="103" rx="6" ry="3.5" fill="#fff6c2"/><rect x="12" y="4" width="9" height="4" rx="2" fill="#ff3864"/><rect x="39" y="4" width="9" height="4" rx="2" fill="#ff3864"/>
</svg>`;
