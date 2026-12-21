// Eigene Welt für jeden Automaten: Kulisse hinter dem Gerät (Meer, Wüste, Weltall …).
// Reine Dekoration – liegt fest hinter dem Inhalt und fängt keine Klicks ab.

import { el } from '../util.js';

// Feste Pseudo-Zufallswerte, damit die Szene bei jedem Besuch gleich aussieht.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** Punkte (Sterne, Funkeln, Blasen) mit Position, Größe und Verzögerung. */
function dots(cls, n, seed, { minS = 2, maxS = 4, top = 0, bottom = 100 } = {}) {
  const r = seeded(seed);
  return Array.from({ length: n }, () => el(`i.${cls}`, {
    style: {
      left: `${(r() * 100).toFixed(1)}%`,
      top: `${(top + r() * (bottom - top)).toFixed(1)}%`,
      '--s': `${(minS + r() * (maxS - minS)).toFixed(1)}px`,
      '--d': `${(r() * 6).toFixed(2)}s`,
      '--t': `${(4 + r() * 6).toFixed(2)}s`,
    },
  }));
}

const svg = (cls, viewBox, body, par = 'xMidYMax slice') =>
  el(`div.scene__svg.${cls}`, { html: `<svg viewBox="${viewBox}" preserveAspectRatio="${par}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>` });

const SCENES = {
  // Klassisches Casino: Scheinwerfer und Samtvorhang.
  fortune: () => [
    el('i.scene__beam.is-l'), el('i.scene__beam.is-r'),
    el('i.scene__curtain.is-l'), el('i.scene__curtain.is-r'),
    ...dots('scene__spark', 22, 7, { minS: 3, maxS: 6 }),
  ],

  // Nachts auf hoher See: Mond, Sterne, Schiff am Horizont, Wellen.
  pirates: () => [
    ...dots('scene__star', 50, 11, { bottom: 60 }),
    el('i.scene__moon'),
    svg('scene__ship', '0 0 1200 400', `
      <g fill="#07111f" opacity="0.9" transform="translate(880 210) scale(0.9)">
        <path d="M0 80 L190 80 L170 112 L22 112 Z"/>
        <rect x="92" y="-40" width="5" height="122"/><rect x="40" y="-10" width="4" height="92"/><rect x="146" y="0" width="4" height="82"/>
        <path d="M97 -36 Q140 -10 97 22 Z M97 26 Q150 48 97 74 Z M44 -6 Q76 14 44 38 Z M44 42 Q80 58 44 76 Z M150 4 Q178 20 150 40 Z M150 44 Q180 58 150 76 Z"/>
        <path d="M92 -40 L92 -58 L118 -50 Z"/>
      </g>`),
    el('i.scene__wave.is-3'), el('i.scene__wave.is-2'), el('i.scene__wave.is-1'),
  ],

  // Kristallhöhle: leuchtende Kristalle und Funkeln.
  gems: () => [
    ...dots('scene__spark', 34, 23, { minS: 3, maxS: 7 }),
    svg('scene__crystals', '0 0 1200 400', `
      <defs>
        <linearGradient id="cr1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dffd0" stop-opacity="0.75"/><stop offset="1" stop-color="#0b3b3a" stop-opacity="0.2"/></linearGradient>
        <linearGradient id="cr2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8af0" stop-opacity="0.7"/><stop offset="1" stop-color="#2a0b3b" stop-opacity="0.2"/></linearGradient>
      </defs>
      <g fill="url(#cr1)"><path d="M40 400 L80 170 L120 400 Z"/><path d="M100 400 L150 230 L190 400 Z"/><path d="M0 400 L30 260 L60 400 Z"/><path d="M170 400 L205 300 L235 400 Z"/></g>
      <g fill="url(#cr2)"><path d="M1160 400 L1120 160 L1080 400 Z"/><path d="M1100 400 L1050 250 L1010 400 Z"/><path d="M1200 400 L1180 270 L1150 400 Z"/><path d="M1030 400 L995 310 L965 400 Z"/></g>`),
  ],

  // Retro-Neon: Sonne mit Streifen und Gitterboden.
  neon: () => [
    ...dots('scene__star', 40, 31, { bottom: 55 }),
    el('i.scene__sun'),
    el('div.scene__grid', el('i')),
  ],

  // Weltall: Sternfeld, Nebel, Ringplanet, Sternschnuppe.
  space: () => [
    el('i.scene__nebula.is-a'), el('i.scene__nebula.is-b'),
    ...dots('scene__star', 90, 41, { minS: 1, maxS: 3.4 }),
    svg('scene__planet', '0 0 300 300', `
      <defs><radialGradient id="pl" cx="0.35" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffd27a"/><stop offset="0.55" stop-color="#e0703a"/><stop offset="1" stop-color="#3a0d2a"/></radialGradient></defs>
      <ellipse cx="150" cy="150" rx="140" ry="34" fill="none" stroke="#ffe3a8" stroke-opacity="0.55" stroke-width="10" transform="rotate(-18 150 150)"/>
      <circle cx="150" cy="150" r="82" fill="url(#pl)"/>
      <path d="M12 168 A140 34 0 0 0 288 132" fill="none" stroke="#ffe3a8" stroke-opacity="0.8" stroke-width="10" transform="rotate(-18 150 150)"/>`, 'xMidYMid meet'),
    el('i.scene__shoot'),
  ],

  // Wilder Westen: Sonnenuntergang, Tafelberge, Kakteen.
  west: () => [
    el('i.scene__sun.is-west'),
    svg('scene__desert', '0 0 1200 400', `
      <path fill="#8a3b2a" opacity="0.75" d="M0 300 L0 230 L70 230 L90 200 L210 200 L235 240 L330 240 L330 300 Z M760 300 L790 210 L900 210 L915 180 L1010 180 L1040 230 L1200 230 L1200 300 Z"/>
      <path fill="#4a1a22" d="M0 400 L0 300 Q300 270 600 300 T1200 290 L1200 400 Z"/>
      <g fill="#2a0c16">
        <path d="M150 330 v-90 a14 14 0 0 1 28 0 v90 Z M150 290 h-24 v-34 a10 10 0 0 1 20 0 v18 h4 Z M178 280 h22 v-30 a10 10 0 0 1 20 0 v44 h-42 Z"/>
        <path d="M1010 320 v-70 a11 11 0 0 1 22 0 v70 Z M1010 290 h-18 v-26 a8 8 0 0 1 16 0 v14 h2 Z M1032 284 h16 v-22 a8 8 0 0 1 16 0 v34 h-32 Z"/>
        <path d="M520 120 q10 -8 20 0 q10 -8 20 0 M600 90 q8 -6 16 0 q8 -6 16 0" fill="none" stroke="#2a0c16" stroke-width="4"/>
      </g>`),
  ],

  // Tiefsee: Lichtstrahlen, aufsteigende Blasen, Seetang.
  ocean: () => [
    el('i.scene__rays'),
    ...dots('scene__bubble', 26, 53, { minS: 6, maxS: 16, top: 30, bottom: 100 }),
    svg('scene__kelp', '0 0 1200 400', `
      <g fill="none" stroke-linecap="round">
        <path class="kelp" d="M60 400 C40 330 90 290 60 220 C40 170 80 130 66 80" stroke="#0f6b4a" stroke-width="16"/>
        <path class="kelp is-b" d="M120 400 C140 340 100 300 130 250 C150 210 120 180 134 140" stroke="#13845a" stroke-width="12"/>
        <path class="kelp" d="M1130 400 C1150 330 1100 290 1130 220 C1150 170 1110 130 1124 80" stroke="#0f6b4a" stroke-width="16"/>
        <path class="kelp is-b" d="M1070 400 C1050 340 1090 300 1060 250 C1040 210 1070 180 1056 140" stroke="#13845a" stroke-width="12"/>
      </g>
      <g fill="#d2457a" opacity="0.85"><path d="M200 400 q-6 -60 20 -70 q-10 30 12 34 q6 -40 28 -36 q-16 30 4 72 Z"/><path d="M960 400 q-4 -50 18 -58 q-8 26 10 28 q6 -34 24 -30 q-14 26 4 60 Z"/></g>`),
  ],
};

/** Kulisse für einen Automaten (leer, wenn es keine gibt). */
export function stageScene(id) {
  const make = SCENES[id];
  return el(`div.stage__scene.scene--${id}`, { 'aria-hidden': 'true' },
    make ? make() : null,
    el('div.stage__bonus', el('i.stage__rays'), ...dots('stage__dust', 26, 97, { minS: 3, maxS: 7 })));
}

export const hasScene = (id) => !!SCENES[id];
