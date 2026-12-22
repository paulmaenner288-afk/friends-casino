// Mein Casino – alle Zeichnungen (SVG). Farben kommen über --a (Grundton), --b (hell) und --c (dunkel).
// Bewegung macht nur das CSS: .bulb blinkt, .neon leuchtet, .spin dreht, .sway schaukelt, .float schwebt …
// Attraktionen: Feld 200 × 220, Boden bei y = 206. Jede Stufe sieht deutlich anders aus.

const A = 'var(--a)';
const B = 'var(--b)';
const K = 'var(--c)';
const GOLD = '#ffd23f';
const GOLD_D = '#c98a00';
const GOLD_L = '#fff0a8';
const INK = '#160a2c';
const STEEL = '#c9d2f0';
const STEEL_D = '#7d88ad';
const WOOD = '#8a4b1f';
const WOOD_D = '#5a2d0e';
const WOOD_L = '#b9722f';
const FELT = '#14905a';
const SHADE = 'rgba(0,0,0,.38)';

const r = (x, y, w, h, f, rx = 0, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${m}/>`;
const p = (d, f, m = '') => `<path d="${d}" fill="${f}" ${m}/>`;
const l = (d, s, w = 3, m = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${m}/>`;
const c = (x, y, rad, f, m = '') => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}" ${m}/>`;
const e = (x, y, rx, ry, f, m = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${m}/>`;
const t = (x, y, s, f, txt, m = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="middle" font-weight="900" ${m}>${txt}</text>`;
const g = (x, y, k, inner, cls = '') => `<g transform="translate(${x} ${y})${k === 1 ? '' : ` scale(${k})`}">${cls ? `<g class="${cls}">${inner}</g>` : inner}</g>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const LAMP = [GOLD, '#fff', B];
const bulb = (x, y, i, s = 3) => c(x, y, s, LAMP[i % 3], `class="lampe" style="--i:${i % 7}"`);
const row = (x0, y0, x1, y1, n, s = 3) => times(n, (i) => bulb(+(x0 + ((x1 - x0) * i) / (n - 1)).toFixed(1), +(y0 + ((y1 - y0) * i) / (n - 1)).toFixed(1), i, s));
const star = (x, y, s, f, m = '') => p(times(10, (i) => { const a = (Math.PI / 5) * i - Math.PI / 2; const q = i % 2 ? s * 0.44 : s; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }) + 'Z', f, m);
const gem = (x, y, s, f, h = '#fff') => p(`M${x - s} ${y - s * 0.3}L${x - s * 0.5} ${y - s * 0.85}H${x + s * 0.5}L${x + s} ${y - s * 0.3}L${x} ${y + s}Z`, f) + p(`M${x - s * 0.5} ${y - s * 0.85}L${x - s * 0.3} ${y - s * 0.3}L${x} ${y + s}L${x - s} ${y - s * 0.3}Z`, h, 'opacity=".4"');
const chips = (x, y, n, f = '#ff3864') => times(n, (i) => e(x, y - i * 3.4, 7.5, 3, i % 2 ? '#fff' : f) + (i === n - 1 ? e(x, y - i * 3.4, 4, 1.5, 'rgba(255,255,255,.65)') : ''));
const card = (x, y, rot, sym = 'A', red = true) => `<g transform="translate(${x} ${y}) rotate(${rot})">${r(-6.5, -9, 13, 18, '#fff', 2.5, 'stroke="#c9c2dd" stroke-width=".8"')}${t(0, 4, 11, red ? '#e0143c' : '#1b1030', sym)}</g>`;
const die = (x, y, s, n, rot = 0, f = '#fff', dot = '#1b1030') => {
  const D = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  return `<g transform="translate(${x} ${y}) rotate(${rot})">${r(-s, -s, s * 2, s * 2, f, s * 0.35)}${r(-s, s * 0.45, s * 2, s * 0.55, 'rgba(0,0,0,.12)', s * 0.3)}${D.map(([a, b]) => c(a * s * 0.5, b * s * 0.5, s * 0.17, dot)).join('')}</g>`;
};
const note = (x, y, f, i = 0) => `<g transform="translate(${x} ${y})"><g class="note" style="--i:${i}">${e(0, 0, 4.4, 3.4, f)}${l('M4 0V-15l8 3', f, 2.2)}</g></g>`;
const shadow = (w, y = 206) => e(100, y, w, 7, SHADE);

/** Leuchtschild über einer Attraktion (Stufe 3). */
function board(text, { y = 8, h = 36, w = 168, size = 0, icon = '', posts = 60 } = {}) {
  const x = 100 - w / 2;
  const s = size || Math.min(24, (w - 26) / (text.length * 0.7));
  const n = Math.round(w / 16);
  return `${posts ? l(`M${100 - posts} ${y + h}v26M${100 + posts} ${y + h}v26`, STEEL_D, 4) : ''}
${r(x, y, w, h, GOLD, 11)}${r(x + 3, y + 3, w - 6, h - 6, K, 9)}${r(x + 8, y + 8, w - 16, h - 16, INK, 6)}
${t(100, y + h / 2 + s * 0.36, s, B, text, 'class="neon"')}${row(x + 9, y + 5.4, x + w - 9, y + 5.4, n, 2)}${row(x + 9, y + h - 5.4, x + w - 9, y + h - 5.4, n, 2)}${icon}`;
}

// ---------------------------------------------------------------- Automaten

const SYM = {
  7: (x, y) => t(x, y + 6.5, 18, '#e8103c', '7'),
  cherry: (x, y) => l(`M${x - 3} ${y + 2}Q${x} ${y - 7} ${x + 4} ${y - 8}M${x + 3.5} ${y + 3}Q${x + 4} ${y - 4} ${x + 4} ${y - 8}`, '#1f9d4d', 1.6) + c(x - 3.4, y + 4, 3.8, '#e8103c') + c(x + 4, y + 5, 3.8, '#ff3864'),
  bell: (x, y) => p(`M${x - 6} ${y + 5}Q${x - 4} ${y + 2} ${x - 4} ${y - 2}Q${x - 4} ${y - 8} ${x} ${y - 8}Q${x + 4} ${y - 8} ${x + 4} ${y - 2}Q${x + 4} ${y + 2} ${x + 6} ${y + 5}Z`, '#f0a800') + c(x, y + 7, 2, '#c98a00'),
  gem: (x, y) => gem(x, y, 7, '#16bccb'),
  gem2: (x, y) => gem(x, y, 7, '#ff2bd6'),
  star: (x, y) => star(x, y, 7.5, '#f0a800'),
  skull: (x, y) => c(x, y - 1.5, 6, '#3b2a55') + r(x - 3.4, y + 2.6, 6.8, 4.6, '#3b2a55', 1.4) + c(x - 2.3, y - 1, 1.7, '#fff') + c(x + 2.3, y - 1, 1.7, '#fff'),
  coin: (x, y) => c(x, y, 6.6, '#f0a800') + c(x, y, 4.4, '#ffd23f') + t(x, y + 3, 8, '#8a5c00', 'C'),
  planet: (x, y) => c(x, y, 5, '#9a4bff') + `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="2.6" fill="none" stroke="#ffb01f" stroke-width="1.8" transform="rotate(-18 ${x} ${y})"/>`,
  moon: (x, y) => p(`M${x + 2} ${y - 7}A7 7 0 1 0 ${x + 6} ${y + 4}A6 6 0 0 1 ${x + 2} ${y - 7}Z`, '#f0a800'),
  hat: (x, y) => e(x, y + 3.5, 8.5, 2.6, '#7a4a1c') + p(`M${x - 5} ${y + 3}Q${x - 5} ${y - 7} ${x - 1} ${y - 5}Q${x} ${y - 3.6} ${x + 1} ${y - 5}Q${x + 5} ${y - 7} ${x + 5} ${y + 3}Z`, '#a5672b'),
};

/** Walzen-Bildschirm eines Automaten. */
const reels = (list, y = -84) => `${r(-25, y - 18, 50, 36, GOLD_D, 6)}${r(-23, y - 16, 46, 32, '#2a1546', 4)}${list.map((s, i) => `${r(-21.5 + i * 14.6, y - 14, 13.8, 28, i === 1 ? '#fffdf2' : '#fbf3e0', 2)}<g class="walze" style="--i:${i}">${SYM[s](-14.6 + i * 14.6, y)}</g>`).join('')}${r(-23, y - 16, 46, 8, 'rgba(0,0,0,.14)', 3)}${l(`M-24 ${y}h48`, 'rgba(232,16,60,.45)', 1.2)}`;

const buttons = (y = -56) => `${p(`M-27 ${y}H27L31 ${y + 13}H-31Z`, K)}${bulb(-17, y + 6.5, 0, 3)}${bulb(-5.6, y + 6.5, 2, 3)}${bulb(5.8, y + 6.5, 4, 3)}${bulb(17, y + 6.5, 5, 3)}`;
const lever = (f = '#ff3864') => `<g class="lever">${l('M32 -58h7V-92', STEEL, 5)}${c(39, -97, 7.5, f)}${c(36.6, -99.6, 2.2, '#fff')}</g>`;
const belly = (inner = '') => `${r(-20, -38, 40, 26, K, 5)}${r(-17, -35, 34, 20, INK, 4, 'opacity=".55"')}${inner}${r(-16, -8, 32, 7, INK, 3)}${r(-13, -6.4, 26, 3, GOLD, 1.5)}`;

/** Gehäuse mit rundem Kopf; Ursprung unten Mitte, 64 breit, 134 hoch. */
const shell = (a = A, b = B, k = K) => `${e(0, 1, 40, 6, SHADE)}${p('M-32 0V-110Q-32 -134 -10 -134H10Q32 -134 32 -110V0Z', a)}${p('M-32 0V-110Q-32 -134 -10 -134H-5Q-26 -132 -26 -110V0Z', b, 'opacity=".8"')}${p('M32 0V-110Q32 -134 10 -134H7Q25 -132 25 -110V0Z', k, 'opacity=".75"')}`;
const head = (inner) => `${r(-24, -128, 48, 23, INK, 8)}${inner}`;

const CAB = {
  bandit: () => `${lever()}${shell()}${head(t(0, -111, 16, GOLD, '★ ★', 'class="neon"'))}${reels(['7', 'bell', '7'])}${buttons()}${belly(star(0, -25, 9, GOLD))}`,
  fortune: () => `${lever()}${shell()}${head(t(0, -110.5, 17, '#ff5b7a', '777', 'class="neon"'))}${reels(['cherry', '7', 'cherry'])}${buttons()}${belly(SYM.cherry(0, -25))}${g(0, -136, 1.15, c(-6, 0, 6.5, '#e8103c') + c(6.5, 1.6, 6.5, '#ff3864') + c(-8, -2, 1.8, '#fff') + l('M-5 -6Q0 -17 8 -18Q8 -10 7 -5', '#1f9d4d', 2.4) + p('M8 -18q9 -3 12 3q-8 4 -12 -3z', '#39c26d'))}`,
  piraten: () => `${lever('#e9ecff')}${shell(WOOD, WOOD_L, WOOD_D)}${times(4, (i) => l(`M${-19 + i * 12.6} -102V-2`, WOOD_D, 1.4, 'opacity=".5"'))}${r(-33, -103, 66, 5, A, 2)}${r(-33, -45, 66, 5, A, 2)}${head(`${SYM.skull(0, -117)}${l('M-18 -122l8 9M-18 -113l8 -9M10 -122l8 9M10 -113l8 -9', '#efe3ff', 2.4)}`).replace(INK, '#2b120a')}${reels(['skull', 'coin', 'skull'])}${buttons()}${belly(SYM.coin(0, -25))}${l('M0 -132V-166', WOOD_D, 3)}<g class="sway">${p('M1 -166h22q-5 7 0 14h-22z', INK)}${c(11, -160, 3, '#fff')}${r(9.4, -157.6, 3.2, 2.4, '#fff', 1)}</g>`,
  juwelen: () => `${e(0, 1, 40, 6, SHADE)}${p('M-32 0V-108L-16 -134H16L32 -108V0Z', A)}${p('M-32 0V-108L-16 -134H-10L-26 -107V0Z', B, 'opacity=".85"')}${p('M32 0V-108L16 -134H12L25 -107V0Z', K, 'opacity=".75"')}${lever('#16bccb')}${head(gem(-13, -117, 6, '#ff2bd6') + gem(0, -117, 8, '#39ff88') + gem(13, -117, 6, '#2de2e6'))}${reels(['gem', 'gem2', 'gem'])}${buttons()}${belly(gem(0, -26, 9, '#ff2bd6'))}<g class="glint">${gem(0, -146, 15, '#7ff6f8')}${l('M-19 -160l-5 -5M19 -160l5 -5M0 -166v-7', '#fff', 2)}</g>`,
  sterne: () => `${e(0, 1, 40, 6, SHADE)}${p('M-32 -30L-46 0H-28Z', '#ff3864')}${p('M32 -30L46 0H28Z', '#c41f45')}${p('M-32 0V-104Q-28 -132 0 -154Q28 -132 32 -104V0Z', A)}${p('M-32 0V-104Q-28 -132 0 -154Q-20 -130 -25 -104V0Z', B, 'opacity=".85"')}${p('M32 0V-104Q28 -132 0 -154Q20 -130 25 -104V0Z', K, 'opacity=".7"')}${c(0, -122, 11.5, STEEL)}${c(0, -122, 8.5, '#0c2a5c')}${star(0, -122, 5.5, GOLD, 'class="lampe" style="--i:2"')}${reels(['planet', 'star', 'moon'])}${buttons()}${belly(SYM.planet(0, -25))}${c(0, -157, 4.5, '#ff3864', 'class="lampe" style="--i:4"')}`,
  sheriff: () => `${lever('#ffd23f')}${e(0, 1, 40, 6, SHADE)}${p('M-32 0V-106H-36V-120H-22V-134H22V-120H36V-106H32V0Z', WOOD_L)}${p('M-32 0V-106H-36V-120H-28V-106H-25V0Z', '#dba055', 'opacity=".7"')}${p('M32 0V-106H36V-120H29V-106H25V0Z', WOOD_D, 'opacity=".6"')}${r(-36, -108, 72, 4, A, 2)}${r(-22, -128, 44, 20, INK, 4)}${t(0, -113, 13, GOLD, 'SALOON', 'class="neon" textLength="38" lengthAdjust="spacingAndGlyphs"')}${reels(['hat', 'star', 'hat'])}${buttons()}${belly(star(0, -25, 10, GOLD) + c(0, -25, 3.4, GOLD_D))}${g(0, -137, 1, `${e(0, 0, 26, 6, '#7a4a1c')}${p('M-15 -1Q-16 -25 -4 -20Q0 -17 4 -20Q16 -25 15 -1Z', '#a5672b')}${r(-15.4, -7, 30.8, 5, A, 1)}`)}`,
};

const cabs = (id, sign) => (lv) => {
  const one = CAB[id]();
  if (lv === 1) return g(97, 206, 1.24, one);
  if (lv === 2) return g(52, 206, 1.08, one) + g(143, 206, 1.08, one);
  return board(sign, { y: 6, h: 34, posts: 0, w: 172 }) + l('M30 40v40M170 40v40', STEEL_D, 4) + g(34, 204, 0.9, one) + g(163, 204, 0.9, one) + g(98, 210, 0.98, one);
};

// ---------------------------------------------------------------- Hinterhof

const pinball = (gold) => `${e(0, 1, 42, 6, SHADE)}${l('M-26 -34V-6M26 -34V-6', STEEL_D, 4)}${l('M-34 -30L-36 0M34 -30L36 0', gold ? GOLD : STEEL, 5)}
${r(-32, -146, 64, 56, K, 6)}${r(-28, -142, 56, 48, INK, 4)}${star(0, -121, 14, A)}${star(0, -121, 8, GOLD, 'class="lampe" style="--i:1"')}${t(0, -98.5, 9, B, 'EXTRABALL', 'class="neon"')}${bulb(-22, -136, 0, 2.6)}${bulb(22, -136, 3, 2.6)}${bulb(-22, -104, 5, 2.6)}${bulb(22, -104, 2, 2.6)}
${p('M-28 -90H28L38 -44H-38Z', gold ? GOLD : STEEL)}${p('M-24 -87H24L33 -47H-33Z', '#1b2f7a')}${c(-9, -76, 5.4, '#ff3864', 'class="lampe" style="--i:0"')}${c(9, -78, 5.4, GOLD, 'class="lampe" style="--i:3"')}${c(1, -66, 5.4, '#39ff88', 'class="lampe" style="--i:5"')}${l('M-15 -52L-4 -48M15 -52L4 -48', '#fff', 3.4)}<g class="pinball">${c(17, -60, 3, '#e9ecff')}</g>
${p('M-38 -44H38V-28Q0 -24 -38 -28Z', A)}${p('M-38 -44H38V-39H-38Z', B, 'opacity=".8"')}${c(-43, -36, 3.6, '#ff3864')}${c(43, -36, 3.6, '#ff3864')}`;

const jukebox = (lv) => `${e(0, 1, 50, 7, SHADE)}
${lv === 3 ? [-1, 1].map((s) => `<g transform="scale(${s} 1)">${r(46, -104, 32, 102, WOOD_D, 6)}${r(49, -101, 26, 96, '#2a1546', 5)}${c(62, -76, 11, STEEL_D)}${c(62, -76, 7, INK, 'class="boom"')}${c(62, -36, 13, STEEL_D)}${c(62, -36, 9, INK, 'class="boom"')}</g>`).join('') : ''}
${p('M-44 0V-92Q-44 -146 0 -146Q44 -146 44 -92V0Z', WOOD)}${p('M-44 0V-92Q-44 -146 0 -146Q-36 -140 -38 -92V0Z', WOOD_L, 'opacity=".7"')}
${l('M-36 -6V-90Q-36 -137 0 -137Q36 -137 36 -90V-6', A, 8, 'class="neon"')}${l('M-36 -6V-90Q-36 -137 0 -137Q36 -137 36 -90V-6', B, 2.6)}
${lv > 1 ? l('M-26 -8V-88Q-26 -126 0 -126Q26 -126 26 -88V-8', GOLD, 4) + times(5, (i) => c(-36, -20 - i * 16, 2.2, '#fff', `class="rise" style="--i:${i}"`) + c(36, -14 - i * 16, 2.2, '#fff', `class="rise" style="--i:${i + 2}"`)) : ''}
${p('M-22 -74V-90Q-22 -120 0 -120Q22 -120 22 -90V-74Z', INK)}<g class="spin" style="transform-origin:0 -94px">${c(0, -94, 17, '#241a3a')}${c(0, -94, 12, 'none', 'stroke="#4c3f6e" stroke-width="1.4"')}${c(0, -94, 6.4, A)}${c(0, -94, 1.6, '#fff')}${l('M8 -106l3 -3', '#6d5f95', 1.6)}</g>${l('M17 -112Q12 -104 8 -97', STEEL, 2.4)}
${r(-24, -70, 48, 12, INK, 3)}${times(6, (i) => r(-21 + i * 7.2, -67, 5.4, 6, i % 2 ? '#fff' : B, 1.4))}
${r(-22, -54, 44, 42, K, 5)}${times(6, (i) => l(`M${-17 + i * 6.8} -50V-16`, GOLD, 2.2))}${r(-34, -7, 68, 7, WOOD_D, 3)}
${lv === 3 ? star(0, -154, 15, GOLD, 'class="neon"') : ''}`;

const claw = (wide = 1) => `${e(0, 1, 42 * wide, 6, SHADE)}${r(-36 * wide, -52, 72 * wide, 52, A, 6)}${r(-36 * wide, -52, 8, 52, B, 5, 'opacity=".7"')}${r(-36 * wide, -128, 72 * wide, 80, 'rgba(160,235,255,.2)', 4)}${r(-36 * wide, -128, 72 * wide, 80, 'none', 4, `stroke="${STEEL}" stroke-width="3"`)}
${[[-24, -58, '#ff9df0'], [-8, -57, '#ffd23f'], [9, -58, '#7ff6f8'], [24, -57, '#97f5c0'], [-16, -68, '#d6b4ff'], [1, -69, '#ffc08a'], [17, -68, '#ff9aa8']].map(([x, y, f]) => c(x * wide, y, 9, f) + c(x * wide - 2.6, y - 1.6, 1.4, INK) + c(x * wide + 2.6, y - 1.6, 1.4, INK) + p(`M${x * wide - 1.6} ${y + 1}h3.2l-1.6 2.4z`, '#f08a00')).join('')}
<g class="claw">${l('M0 -126V-104', STEEL, 2.6)}${r(-5, -106, 10, 7, STEEL_D, 2)}${l('M-4 -100L-10 -92L-6 -84M4 -100L10 -92L6 -84M0 -100V-86', STEEL, 2.8)}</g>${p(`M${-30 * wide} -124L${-14 * wide} -124L${-28 * wide} -54H${-33 * wide}Z`, 'rgba(255,255,255,.22)')}
${r(-39 * wide, -146, 78 * wide, 22, K, 7)}${row(-33 * wide, -135, 33 * wide, -135, Math.round(6 * wide), 3)}${r(-26 * wide, -42, 24, 24, INK, 4)}${r(-24 * wide, -30, 20, 10, '#3a2560', 2)}${r(8, -44, 22, 8, K, 3)}${l('M19 -44V-54', STEEL, 3)}${c(19, -57, 5, '#ff3864')}`;

const PLAYER = (x, y, f) => r(x - 2.2, y - 4, 4.4, 9, f, 2) + c(x, y - 6, 2.6, '#ffd9b0');
const kicker = (gold) => `${e(0, 1, 84, 8, SHADE)}${l('M-62 -40L-68 0M62 -40L68 0', gold ? GOLD : WOOD_D, 9)}${l('M-52 -40V-8M52 -40V-8', INK, 6, 'opacity=".55"')}${p('M-76 -78H76L88 -38V-24Q0 -18 -88 -24V-38Z', gold ? GOLD_D : K)}${p('M-76 -78H76L88 -38H-88Z', gold ? GOLD : A)}${p('M-68 -74H68L78 -42H-78Z', '#1f9d4d')}${l('M0 -74V-42M-68 -58H-60M60 -58H68', '#fff', 1.6, 'opacity=".8"')}${`<ellipse cx="0" cy="-58" rx="13" ry="6" fill="none" stroke="#fff" stroke-width="1.6" opacity=".8"/>`}
${[-54, -32, -11, 11, 32, 54].map((x, i) => { const f = i % 2 ? '#3b6bff' : '#ff3864'; const q = 1.13; return l(`M${x} -78L${(x * q).toFixed(1)} -30`, STEEL, 2) + PLAYER(x * 1.02, -68, f) + PLAYER(x * 1.07, -50, f) + l(`M${(x * q).toFixed(1)} -32v9`, INK, 5.4); }).join('')}<g class="kball">${c(0, -58, 2.6, '#fff')}</g>`;

const BALLS = [['#ffd23f', -34, -62], ['#ff3864', -26, -58], ['#3b6bff', -34, -56], ['#9a4bff', -42, -60], ['#1b1030', -26, -65], ['#ff7a18', 30, -52], ['#fff', 46, -60]];
const billard = (gold) => `${e(0, 1, 84, 8, SHADE)}${p('M-68 -40L-62 0H-48L-46 -36ZM68 -40L62 0H48L46 -36Z', gold ? GOLD_D : WOOD_D)}${p('M-74 -78H74L90 -40V-26Q0 -20 -90 -26V-40Z', gold ? GOLD_D : K)}${p('M-74 -78H74L90 -40H-90Z', gold ? GOLD : A)}${p('M-66 -74H66L78 -45H-78Z', '#17a067')}${p('M-66 -74H66L68 -70H-68Z', 'rgba(0,0,0,.22)')}${[[-70, -73], [0, -76], [70, -73], [-82, -44], [0, -42], [82, -44]].map(([x, y]) => e(x, y, 6, 3.6, INK)).join('')}${BALLS.map(([f, x, y]) => c(x, y, 4.4, f) + c(x - 1.4, y - 1.6, 1.2, '#fff', 'opacity=".85"')).join('')}${l('M52 -58L98 -92', '#e6b877', 3.4)}${l('M50 -56.6l4 -3', '#3b6bff', 3.4)}`;
const hangLamp = (y, w = 110, f = A) => `${l(`M${100 - w * 0.3} 0V${y}M${100 + w * 0.3} 0V${y}`, STEEL_D, 2.4)}${p(`M${100 - w * 0.42} ${y + 18}L${100 - w * 0.62} ${y + 78}H${100 + w * 0.62}L${100 + w * 0.42} ${y + 18}Z`, 'rgba(255,240,170,.13)')}${r(100 - w / 2, y, w, 9, GOLD, 4)}${[-1, 0, 1].map((i) => p(`M${100 + i * w * 0.32 - 14} ${y + 20}Q${100 + i * w * 0.32 - 12} ${y + 5} ${100 + i * w * 0.32} ${y + 5}Q${100 + i * w * 0.32 + 12} ${y + 5} ${100 + i * w * 0.32 + 14} ${y + 20}Z`, f) + e(100 + i * w * 0.32, y + 20, 14, 3, '#fff6c2')).join('')}`;
const cup = (x, y, k = 1) => g(x, y, k, `${r(-9, -5, 18, 5, WOOD_D, 1.5)}${r(-2.4, -13, 4.8, 9, GOLD_D)}${p('M-11 -32H11Q11 -13 0 -12Q-11 -13 -11 -32Z', GOLD)}${p('M-11 -32H-6Q-6 -16 0 -12Q-11 -13 -11 -32Z', GOLD_L)}${l('M-11 -29q-8 1 -6 8q2 4 8 4M11 -29q8 1 6 8q-2 4 -8 4', GOLD, 2.6)}${star(1, -24, 4.4, '#fff')}`);
const pennants = (y) => `${l(`M6 ${y}Q100 ${y + 16} 194 ${y}`, STEEL_D, 1.6)}${times(9, (i) => { const x = 16 + i * 21; const yy = y + 15 * (1 - ((x - 100) / 94) ** 2); return p(`M${x - 7} ${yy.toFixed(1)}h14l-7 14z`, [A, GOLD, '#fff', B][i % 4]); })}`;

// ---------------------------------------------------------------- Glücksrad

const wheel = (R) => times(12, (i) => { const a0 = (Math.PI / 6) * i; const a1 = a0 + Math.PI / 6; const q = (a) => `${(Math.cos(a) * R).toFixed(1)} ${(Math.sin(a) * R).toFixed(1)}`; return p(`M0 0L${q(a0)}A${R} ${R} 0 0 1 ${q(a1)}Z`, [A, '#fff', K, GOLD][i % 4]); }) + times(12, (i) => { const a = (Math.PI / 6) * (i + 0.5); return `<g transform="rotate(${30 * (i + 0.5) + 90}) translate(0 ${-R * 0.72})">${t(0, 4, R * 0.17, i % 4 === 1 || i % 4 === 3 ? INK : '#fff', ['10', '50', '5', '100', '20', '★'][i % 6])}</g>`; });
const bigWheel = (R, cy, gold) => `${p(`M${100 - R * 0.55} 200L100 ${cy}L${100 + R * 0.55} 200`, K)}${p(`M${100 - R * 0.55} 200L100 ${cy}L${100 - R * 0.3} 200Z`, A)}${r(100 - R * 0.8, 194, R * 1.6, 12, gold ? GOLD : K, 5)}${c(100, cy, R + 8, gold ? GOLD : A)}${c(100, cy, R + 4, INK)}<g transform="translate(100 ${cy})"><g class="spin spin--slow">${wheel(R)}</g></g>${times(16, (i) => bulb(+(100 + Math.cos((Math.PI / 8) * i) * (R + 5.6)).toFixed(1), +(cy + Math.sin((Math.PI / 8) * i) * (R + 5.6)).toFixed(1), i, 2.8))}${c(100, cy, R * 0.2, GOLD)}${c(100, cy, R * 0.13, '#ff3864')}${p(`M91 ${cy - R - 15}h18l-9 20z`, '#ff3864')}${l(`M91 ${cy - R - 15}h18l-9 20z`, '#fff', 1.6)}`;

// ---------------------------------------------------------------- Leute (Oberkörper hinter Tischen)

const SKIN = ['#ffd9b0', '#f2b98a', '#c98852', '#8d5a34', '#ffe3c8'];
const HAIR = ['#3a2417', '#1b1420', '#c96a2b', '#f1cf6a', '#7a4a28', '#b8b4c8', '#6b2bb8'];
/** Oberkörper; Ursprung = Tischkante, ragt nach oben. */
function bust(x, y, k, { skin = 0, hair = 0, top = '#1b1030', style = 'short', tie = A, hat = '', glasses = false, vest = false, dress = false } = {}) {
  const s = SKIN[skin % SKIN.length];
  const h = HAIR[hair % HAIR.length];
  return g(x, y, k, `${style === 'long' ? p('M-13 -44Q-15 -20 -12 -14H12Q15 -20 13 -44Z', h) : ''}${p('M-20 0Q-21 -26 -9 -28H9Q21 -26 20 0Z', top)}${vest ? p('M-7 -28L0 -10L7 -28Z', '#fff') + p('M-20 0Q-21 -26 -9 -28L-3 0ZM20 0Q21 -26 9 -28L3 0Z', top) : ''}${dress ? times(6, (i) => c(-12 + i * 5, -12 + (i % 2) * 6, 1.3, '#fff', `class="lampe" style="--i:${i}"`)) : ''}${r(-4, -34, 8, 9, s, 3)}${c(0, -45, 12.5, s)}${style === 'bald' ? '' : style === 'bun' ? c(0, -60, 6, h) + p('M-13 -44Q-14 -60 0 -59Q14 -60 13 -44Q8 -53 0 -52Q-8 -53 -13 -44Z', h) : style === 'curly' ? times(6, (i) => c(-11 + i * 4.5, -54 + Math.abs(i - 2.5) * 1.6, 5, h)) : p('M-13 -43Q-15 -60 0 -59Q15 -60 13 -43Q10 -51 3 -52Q-6 -51 -13 -43Z', h)}${glasses ? r(-9.6, -48, 8.4, 5.6, INK, 2) + r(1.2, -48, 8.4, 5.6, INK, 2) + l('M-2 -46h4', INK, 1.4) : c(-4.4, -45, 1.7, INK) + c(4.4, -45, 1.7, INK)}${l('M-4 -39.5Q0 -36.5 4 -39.5', '#8a3a2a', 1.5)}${vest ? p('M-6 -27L0 -24L6 -27V-20L0 -23L-6 -20Z', tie) : ''}${hat}`);
}
const HATS = {
  cowboy: `${e(0, -54, 20, 4.4, '#7a4a1c')}${p('M-11 -55Q-12 -72 -3 -68Q0 -66 3 -68Q12 -72 11 -55Z', '#a5672b')}`,
  top: `${e(0, -55, 16, 3.6, INK)}${r(-10, -76, 20, 22, INK, 2)}${r(-10, -61, 20, 4, A)}`,
  cap: `${p('M-13 -50Q-13 -62 0 -62Q13 -62 13 -50Z', A)}${p('M8 -51q12 -1 14 3q-8 2 -14 1z', K)}`,
  phones: `${l('M-12 -47Q-12 -62 0 -62Q12 -62 12 -47', INK, 3.4)}${r(-16, -50, 7, 11, A, 3)}${r(9, -50, 7, 11, A, 3)}`,
};

// ---------------------------------------------------------------- Tische

/** Runder Tisch von vorn; Ursprung unten Mitte, Tischplatte bei y = −62. */
function table(rx, ry, { felt = FELT, rim = A, apron = K, foot = WOOD_D, top = '' } = {}) {
  return `${e(0, 1, rx * 0.86, 8, SHADE)}${p('M-15 -50L-10 -14L-32 -2V2H32V-2L10 -14L15 -50Z', foot)}${p(`M-${rx} -62V-52A${rx} ${ry} 0 0 0 ${rx} -52V-62Z`, apron)}${e(0, -62, rx, ry, rim)}${e(0, -63, rx - 6, ry - 4, felt)}${p(`M-${rx - 6} -63A${rx - 6} ${ry - 4} 0 0 1 ${rx - 6} -63A${rx - 6} ${ry - 7} 0 0 0 -${rx - 6} -63Z`, 'rgba(0,0,0,.2)')}${top}`;
}
const stool = (x, y = 206, f = A) => `${e(x, y, 13, 3.4, SHADE)}${l(`M${x} ${y - 20}V${y - 2}M${x - 8} ${y - 1}h16`, STEEL_D, 3)}${e(x, y - 22, 13, 5, K)}${e(x, y - 25, 13, 5, f)}`;
const goldRim = (lv) => (lv === 3 ? { rim: GOLD, apron: GOLD_D, foot: GOLD_D } : {});

const TABLES = {
  blackjack: (lv) => {
    const top = `${`<path d="M-58 -62Q0 -40 58 -62" fill="none" stroke="${GOLD}" stroke-width="2.4"/>`}${t(0, -56, 8, GOLD, 'BLACKJACK')}${card(-8, -74, -8, 'K', false)}${card(5, -73, 7, 'A')}${card(-46, -62, -16, '9')}${card(-37, -60, -4, '10', false)}${chips(48, -60, 3)}${lv > 1 ? chips(34, -56, 5, '#3b6bff') : ''}${lv > 2 ? chips(-62, -64, 4, GOLD_D) + chips(62, -66, 6, GOLD_D) : ''}`;
    return `${lv > 1 ? hangLamp(lv === 3 ? 44 : 14, 92) : ''}${lv > 1 ? bust(100, 134, 1.02, { vest: true, hair: 1 }) : ''}${g(100, 206, 1.08, table(84, 23, { ...goldRim(lv), top }))}${lv === 3 ? board('21', { y: 4, h: 36, w: 96, size: 26, posts: 0 }) + stool(52, 211) + stool(148, 211) : ''}`;
  },
  roulette: (lv) => {
    const R = lv === 1 ? 30 : 36;
    const top = `<g>${e(-38, -66, R, R * 0.42, WOOD_D)}${e(-38, -68, R - 2, R * 0.39, WOOD)}<ellipse class="rou" cx="-38" cy="-68" rx="${R - 9}" ry="${(R * 0.27).toFixed(1)}" fill="${INK}" stroke="#e8103c" stroke-width="6" stroke-dasharray="6 6"/>${e(-38, -69, 9, 3.6, GOLD)}${l('M-38 -70V-80', GOLD, 3)}${c(-38, -81, 3, GOLD_L)}${c(-20, -64, 2.4, '#fff', 'class="lampe" style="--i:1"')}</g>${times(12, (i) => p(`M${10 + (i % 6) * 10} ${-72 + Math.floor(i / 6) * 9}h8l1.4 7h-8z`, i % 2 ? '#e8103c' : INK, 'stroke="#fff" stroke-width=".7"'))}${chips(30, -56, 3, '#3b6bff')}${lv > 1 ? chips(56, -64, 5, GOLD_D) : ''}`;
    return `${lv > 1 ? bust(142, 132, 1, { vest: true, hair: 2, style: 'bun', skin: 1 }) : ''}${lv === 2 ? `${r(24, 52, 58, 34, INK, 6)}${l('M53 86v44', STEEL_D, 4)}${r(27, 55, 52, 28, '#0a1a12', 4)}${t(53, 77, 21, '#ff5b7a', '17', 'class="neon"')}` : ''}${g(100, 206, 1.1, table(86, 24, { ...goldRim(lv), top }))}${lv === 3 ? board('ROULETTE', { y: 6, h: 38, posts: 0 }) + r(26, 50, 52, 30, GOLD, 6) + r(29, 53, 46, 24, '#0a1a12', 4) + t(52, 72, 19, '#ff5b7a', '17', 'class="neon"') + l('M52 80v46', GOLD_D, 4) + stool(150, 212, '#e8103c') : ''}`;
  },
  poker: (lv) => {
    const top = `${times(5, (i) => card(-26 + i * 13, -64 + Math.abs(i - 2), (i - 2) * 3, ['10', 'B', 'D', 'K', 'A'][i], i % 2 === 0))}${chips(-52, -60, 4, '#1fbf67')}${chips(-40, -54, 2)}${chips(52, -62, 5, '#3b6bff')}${chips(42, -54, 3, GOLD_D)}${lv > 2 ? chips(-62, -68, 7, GOLD_D) + chips(64, -68, 8, '#9a4bff') : ''}`;
    return `${lv > 1 ? bust(58, 136, 0.98, { top: '#3b6bff', hair: 0, glasses: true, hat: HATS.cowboy }) + bust(142, 136, 0.98, { top: '#e8103c', hair: 3, style: 'long', skin: 4 }) : ''}${lv === 3 ? bust(100, 128, 0.98, { top: '#1fbf67', skin: 3, hair: 1, glasses: true, hat: HATS.cap }) : ''}${g(100, 206, 1.1, table(88, 25, { felt: '#1a5fb0', ...goldRim(lv), top }))}${lv === 3 ? board('POKER', { y: 4, h: 38, w: 140, posts: 0 }) : ''}`;
  },
  baccarat: (lv) => {
    const top = `${p('M-60 -66h52l-2 14h-46zM8 -66h52l-4 14H10z', 'rgba(255,255,255,.14)', 'stroke="#ffe99a" stroke-width="1"')}${t(-34, -56, 7.5, GOLD_L, 'SPIELER')}${t(34, -56, 7.5, GOLD_L, 'BANK')}${card(-40, -74, -6, '8')}${card(-28, -74, 6, 'K', false)}${card(28, -74, -6, '4', false)}${card(40, -74, 6, '5')}${lv > 1 ? chips(-66, -62, 4, '#3b6bff') + chips(66, -62, 5) : ''}`;
    const candle = (x, y) => g(x, y, 1, `${l('M0 0V-30M-12 -22Q-12 -14 0 -14Q12 -14 12 -22', GOLD, 3)}${[[-12, -24], [0, -32], [12, -24]].map(([a, b], i) => r(a - 2.4, b - 9, 4.8, 10, '#fff', 1) + `<g class="fackel" style="--i:${i};transform-origin:${a}px ${b - 9}px">${p(`M${a} ${b - 19}q5 6 0 10q-5 -4 0 -10z`, '#ffb01f')}</g>`).join('')}`);
    return `${lv > 1 ? bust(100, 134, 1.02, { vest: true, hair: 1, style: 'bun', skin: 2, tie: '#e8103c' }) : ''}${g(100, 206, 1.1, table(87, 23, { felt: '#7d1024', ...goldRim(lv), top }))}${lv === 3 ? candle(38, 138) + candle(162, 138) + board('BACCARAT', { y: 6, h: 36, posts: 0 }) : lv === 2 ? candle(40, 138) : ''}`;
  },
  craps: (lv) => {
    const tub = `${e(0, 1, 78, 8, SHADE)}${p('M-60 -30L-54 0H-40L-42 -26ZM60 -30L54 0H40L42 -26Z', lv === 3 ? GOLD_D : WOOD_D)}${p('M-92 -76Q-90 -26 -60 -26H60Q90 -26 92 -76Z', lv === 3 ? GOLD : A)}${p('M-92 -76Q-90 -26 -60 -26H-52Q-80 -30 -82 -76Z', lv === 3 ? GOLD_L : B, 'opacity=".7"')}${times(5, (i) => gem(-52 + i * 26, -46, 7, lv === 3 ? '#e8103c' : K))}${e(0, -77, 92, 23, lv === 3 ? GOLD_L : K)}${e(0, -77, 86, 19, '#0e6b41')}${e(0, -73, 78, 14, FELT)}${t(-36, -70, 9, '#fff', 'PASS')}${t(38, -70, 9, GOLD, 'FELD')}${chips(-8, -70, 3)}${chips(10, -66, 2, '#3b6bff')}<g class="dice">${die(-14, -86, 7, 5, 14, '#ff3864', '#fff')}</g><g class="dice" style="--i:1">${die(8, -90, 7, 3, -18, '#ff3864', '#fff')}</g>`;
    const hands = (x, y, s, f) => `${l(`M${x} ${y}l${-6 * s} -26`, SKIN[f], 7)}${c(x - 6 * s, y - 29, 5, SKIN[f])}`;
    return `${lv > 1 ? bust(100, 130, 1, { vest: true, skin: 3, hair: 1, style: 'curly' }) + l('M112 122L150 118', WOOD_L, 3.4) : ''}${lv === 3 ? bust(40, 134, 0.92, { top: '#9a4bff', hair: 2, style: 'long' }) + hands(24, 122, 1, 0) + hands(58, 122, -1, 0) + bust(160, 134, 0.92, { top: '#16bccb', hair: 5, skin: 2 }) + hands(144, 122, 1, 2) + hands(178, 122, -1, 2) : ''}${g(100, 206, 1.04, tub)}${lv === 3 ? board('CRAPS', { y: 4, h: 36, w: 136, posts: 0 }) : ''}`;
  },
  sicbo: (lv) => {
    const dome = (y, k) => g(100, y, k, `<g class="shake">${die(-15, -12, 11, 6, -8)}${die(13, -11, 11, 1, 10, '#fff', '#e8103c')}${die(0, -32, 11, 4, 22)}</g>${p('M-40 0V-26Q-40 -64 0 -64Q40 -64 40 -26V0Z', 'rgba(170,235,255,.22)')}${l('M-40 0V-26Q-40 -64 0 -64Q40 -64 40 -26V0', '#dff8ff', 2.4)}${l('M-28 -28Q-27 -48 -10 -54', '#fff', 5, 'opacity=".7"')}${c(0, -67, 5, GOLD)}`);
    const roof = `${p('M18 66Q34 60 44 42H156Q166 60 182 66Q164 72 156 66H44Q36 72 18 66Z', '#e8103c')}${p('M44 42Q58 36 64 20H136Q142 36 156 42Z', '#b30d2f')}${p('M18 66Q34 60 44 42H52Q40 62 30 67Z', '#ff7a8f')}${c(100, 14, 7, GOLD)}${row(34, 68, 166, 68, 9, 3)}${l('M48 66V150M152 66V150', '#e8103c', 8)}${l('M46 66V150M150 66V150', '#ff7a8f', 2)}`;
    return `${lv === 3 ? roof : ''}${e(100, 207, 62, 8, SHADE)}${p('M62 160H138L128 202H72Z', lv === 3 ? GOLD_D : WOOD_D)}${r(48, 146, 104, 18, lv === 3 ? GOLD : A, 8)}${r(48, 146, 104, 6, lv === 3 ? GOLD_L : B, 5, 'opacity=".8"')}${lv > 1 ? row(56, 157, 144, 157, 9, 3) : ''}${r(60, 200, 80, 8, INK, 4)}${dome(146, lv === 1 ? 0.92 : lv === 2 ? 1.18 : 1.12)}${lv === 2 ? chips(40, 206, 5, GOLD_D) + chips(160, 206, 7) : ''}${lv === 3 ? `<g class="sway">${l('M32 70V92', GOLD, 2)}${e(32, 102, 11, 10, '#ff3864', 'class="neon"')}</g><g class="sway" style="--i:1">${l('M168 70V92', GOLD, 2)}${e(168, 102, 11, 10, '#ff3864', 'class="neon"')}</g>` : ''}`;
  },
};

// ---------------------------------------------------------------- Showbühne

const BOTTLES = ['#1fbf67', '#ff3864', '#16bccb', '#ffb01f', '#9a4bff', '#ff2bd6', '#e9ecff'];
const bottle = (x, y, i) => `${p(`M${x - 4} ${y}V${y - 12}Q${x - 4} ${y - 15} ${x - 1.6} ${y - 17}V${y - 22}H${x + 1.6}V${y - 17}Q${x + 4} ${y - 15} ${x + 4} ${y - 12}V${y}Z`, BOTTLES[i % 7])}${r(x - 4, y - 10, 8, 5, 'rgba(255,255,255,.7)')}`;
const drink = (x, y, f = '#ff7a18') => `${p(`M${x - 8} ${y - 16}H${x + 8}L${x} ${y - 6}Z`, f)}${l(`M${x - 8.6} ${y - 17}H${x + 8.6}L${x} ${y - 6}V${y}M${x - 5} ${y}h10`, '#eaf7ff', 1.6)}${l(`M${x + 2} ${y - 13}L${x + 9} ${y - 25}`, '#fff', 1.6)}${p(`M${x + 3} ${y - 22}q8 -8 13 1z`, '#ff2bd6')}`;

const SHOW = {
  bar: (lv) => `${lv > 1 ? `${r(26, 60, 148, 86, K, 8)}${r(31, 65, 138, 78, INK, 6)}${[88, 116].map((y, k) => r(33, y, 134, 4, GOLD_D, 2) + times(10, (i) => bottle(42 + i * 13, y, i * 3 + k * 2))).join('')}` : ''}${lv > 1 ? bust(100, 150, 1.05, { vest: true, hair: 4, skin: 1 }) : ''}${e(100, 207, 92, 8, SHADE)}
${r(14, 150, 172, 56, lv === 3 ? GOLD_D : K, 8)}${times(9, (i) => r(20 + i * 18.4, 156, 14, 48, lv === 3 ? GOLD : A, 4) + r(20 + i * 18.4, 156, 4, 48, lv === 3 ? GOLD_L : B, 3, 'opacity=".7"'))}${r(8, 142, 184, 12, WOOD_L, 5)}${r(8, 142, 184, 4, '#e6b877', 3)}${lv === 3 ? row(16, 157, 184, 157, 14, 2.6) : ''}
${drink(44, 142)}${drink(148, 142, '#39c26d')}${lv > 1 ? drink(66, 142, '#ff5b7a') : ''}${[52, 100, 148].map((x) => stool(x, 214, lv === 3 ? '#e8103c' : B)).join('')}${lv === 3 ? `${board('BAR', { y: 10, h: 44, w: 118, size: 28, posts: 0 })}${l('M170 16h22l-11 14zM181 30v16m-6 0h12', '#39ff88', 3, 'class="neon"')}${l('M8 16h22l-11 14zM19 30v16m-6 0h12', '#ff9df0', 3, 'class="neon"')}` : ''}`,
  buehne: (lv) => {
    const mic = `${e(100, 178, 12, 3, INK)}${l('M100 177V122L108 114', STEEL, 3)}${c(110, 112, 5, STEEL_D)}`;
    const curtain = (s) => `<g transform="translate(100 0) scale(${s} 1)">${p('M92 24H44Q50 84 70 110Q56 138 60 168H92Z', A)}${[52, 62, 72, 82].map((x) => l(`M${x} 26Q${x + 8} 88 ${x + 14 > 90 ? 90 : x + 12} 112`, K, 3, 'opacity=".6"')).join('')}${l('M60 112Q76 104 92 112', GOLD, 4)}</g>`;
    const wall = `${r(34, 34, 132, 112, INK, 6)}${times(48, (i) => c(43 + (i % 8) * 16.3, 44 + Math.floor(i / 8) * 18, 3.4, [A, '#fff', GOLD, B][(i * 5) % 4], `class="lampe" style="--i:${(i * 3) % 7}"`))}`;
    const band = `${c(58, 158, 13, '#fff')}${c(58, 158, 13, 'none', `stroke="${A}" stroke-width="3"`)}${r(38, 146, 13, 12, A, 3)}${r(65, 146, 13, 12, A, 3)}${l('M34 146V132M30 132h14M82 146V130M74 130h14', GOLD, 2.4)}${bust(58, 146, 0.8, { top: INK, hair: 2, style: 'curly' })}${bust(146, 160, 0.86, { top: '#16bccb', hair: 6, skin: 2, style: 'long' })}${l('M132 156L166 138', WOOD_L, 5)}${e(136, 154, 11, 8, '#e8103c')}`;
    return `${lv === 3 ? wall : ''}${lv > 1 ? curtain(1) + curtain(-1) + p('M8 14H192V30Q180 44 168 30Q156 44 144 30Q132 44 120 30Q108 44 100 30Q92 44 80 30Q68 44 56 30Q44 44 32 30Q20 44 8 30Z', K) + r(6, 10, 188, 7, GOLD, 3) : ''}${lv === 3 ? band : ''}${e(100, 207, 94, 8, SHADE)}${p('M8 176Q100 156 192 176V192Q100 212 8 192Z', K)}${e(100, 176, 92, 14, lv === 3 ? GOLD : WOOD_L)}${e(100, 175, 86, 11.5, lv === 3 ? '#e6a93a' : '#d99a4c')}${mic}${lv === 1 ? star(100, 74, 24, A, 'class="neon"') + star(100, 74, 13, GOLD) : ''}${times(lv === 1 ? 5 : 9, (i, n = lv === 1 ? 5 : 9) => { const x = 18 + (i * 164) / (n - 1); return bulb(+x.toFixed(1), +(196 + 6 * (1 - ((x - 100) / 92) ** 2)).toFixed(1), i, 3.6); })}${lv > 1 ? star(100, 24, 12, GOLD, 'class="neon"') : ''}`;
  },
  fluegel: (lv) => {
    const main = lv === 3 ? '#fff7e6' : INK;
    const edge = lv === 3 ? GOLD : A;
    return `${lv > 1 ? e(100, 200, 96, 14, 'rgba(255,240,170,.16)') : ''}${e(100, 207, 84, 7, SHADE)}${lv > 1 ? bust(38, 150, 1.02, { vest: true, hair: 5, skin: 0 }) + r(24, 168, 32, 8, edge, 3) + l('M28 176V204M52 176V204', INK, 4) : `${r(20, 172, 34, 8, edge, 3)}${l('M25 180V204M49 180V204', STEEL_D, 4)}`}
${p('M60 122Q96 120 122 66Q150 40 186 58L188 128H64Z', lv === 3 ? '#efe0bd' : '#2c1b4d')}${l('M60 122Q96 120 122 66Q150 40 186 58', edge, 4)}${l('M150 126L158 72', GOLD, 3)}
${p('M52 128H190Q194 150 182 156H60Q50 152 52 128Z', main)}${p('M52 128H190L190 134H52Z', edge)}${r(46, 142, 34, 6, '#fff', 1)}${times(7, (i) => r(48.5 + i * 4.6, 142, 2.2, 3.6, INK))}${l('M72 156L68 204M176 156L180 204M128 156V200', main, 7)}${[68, 180].map((x) => c(x, 204, 3.6, GOLD)).join('')}
${note(96, 100, edge, 0)}${note(130, 52, GOLD, 1)}${lv > 1 ? note(164, 38, '#39ff88', 2) + note(74, 78, '#ff9df0', 3) : ''}${lv === 3 ? `${g(170, 128, 0.9, l('M0 0V-26M-13 -20Q-13 -11 0 -11Q13 -11 13 -20', GOLD, 3.4) + [[-13, -21], [0, -27], [13, -21]].map(([a, b], i) => r(a - 2.4, b - 10, 4.8, 11, '#fff', 1) + `<g class="fackel" style="--i:${i};transform-origin:${a}px ${b - 10}px">${p(`M${a} ${b - 21}q5 7 0 11q-5 -4 0 -11z`, '#ffb01f')}</g>`).join(''))}${note(30, 74, GOLD, 4)}${star(46, 34, 9, GOLD, 'class="lampe" style="--i:3"')}${star(188, 24, 7, GOLD, 'class="lampe" style="--i:5"')}` : ''}`;
  },
  tanz: (lv) => {
    const rows = lv === 1 ? 2 : 3;
    const cols = lv === 1 ? 4 : 6;
    const wTop = lv === 1 ? 92 : 128;
    const wBot = lv === 1 ? 140 : 190;
    const y0 = lv === 1 ? 166 : 154;
    const at = (cx, ry) => { const k = ry / rows; const w = wTop + (wBot - wTop) * k; return [100 - w / 2 + (w * cx) / cols, y0 + (206 - y0) * k]; };
    const tiles = times(rows * cols, (i) => { const x = i % cols; const y = Math.floor(i / cols); const q = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]; return `<path d="M${q.map((v) => v.map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="${[A, GOLD, '#2de2e6', '#39ff88', B][(x * 2 + y * 3) % 5]}" stroke="${INK}" stroke-width="2" class="fliese" style="--i:${(x * 3 + y * 5) % 7}"/>`; });
    const dancer = (x, y, k, o, i) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="dance" style="--i:${i}">${full(o)}</g></g>`;
    const arch = `${l('M14 204V88Q14 14 100 14Q186 14 186 88V204', A, 9, 'class="neon"')}${l('M14 204V88Q14 14 100 14Q186 14 186 88V204', '#fff', 2.4)}${l('M26 204V90Q26 28 100 28Q174 28 174 90V204', '#2de2e6', 4, 'class="neon"')}${t(100, 56, 21, '#fff', 'DISCO', 'class="neon"')}`;
    return `${lv === 3 ? arch : ''}${lv === 2 ? `${l('M100 0V22', STEEL_D, 2)}${c(100, 38, 16, STEEL)}${times(9, (i) => r(88 + (i % 3) * 8.4, 26 + Math.floor(i / 3) * 8.4, 6.6, 6.6, ['#fff', B, STEEL_D][i % 3], 1, `class="lampe" style="--i:${i % 7}"`))}` : ''}${tiles}${lv === 1 ? dancer(78, 192, 0.86, LOOKS[2], 0) : dancer(58, 190, 0.92, LOOKS[2], 0) + dancer(138, 190, 0.92, LOOKS[5], 1)}${lv === 3 ? dancer(98, 200, 0.96, LOOKS[7], 2) : ''}${lv === 1 ? note(120, 128, A, 0) + note(138, 104, GOLD, 1) : ''}`;
  },
  zauber: (lv) => {
    const dove = (x, y, i, s = 1) => `<g transform="translate(${x} ${y}) scale(${s} 1)"><g class="float" style="--i:${i}">${p('M0 0q10 -8 18 -2l7 -2l-5 6q-4 9 -15 7q-7 -2 -5 -9z', '#fff')}${p('M6 0Q4 -14 14 -16Q14 -6 12 1Z', '#dfe6ff')}</g></g>`;
    const box = `${e(100, 207, 44, 7, SHADE)}${r(62, 74, 76, 130, K, 5)}${r(66, 78, 68, 122, INK, 3)}${p('M62 74L30 66V210L62 204Z', A)}${p('M57 80L36 75V202L57 198Z', K)}${star(47, 118, 9, GOLD)}${star(45, 156, 6, B)}${[[84, 100], [116, 118], [92, 146], [114, 172], [82, 184]].map(([x, y], i) => star(x, y, 4 + (i % 3), [GOLD, '#fff', B][i % 3], `class="lampe" style="--i:${i}"`)).join('')}${r(56, 66, 88, 10, GOLD, 4)}`;
    const hat = `${e(166, 207, 22, 4, SHADE)}${p('M148 176H184L180 204H152Z', INK)}${e(166, 176, 24, 6, '#2c1b4d')}${e(166, 175, 17, 4, '#0b0418')}${r(150, 190, 31, 6, A)}<g class="peek">${p('M156 176Q154 152 159 150Q164 152 162 164Q168 152 172 150Q177 152 174 176Z', '#fff')}${c(166, 168, 9, '#fff')}${c(163, 167, 1.6, INK)}${c(169.4, 167, 1.6, INK)}${c(166, 171, 1.6, '#ff9aa8')}</g>`;
    return `${lv === 3 ? `${l('M8 204V72Q8 10 100 10Q192 10 192 72V204', A, 7, 'class="neon"')}${times(9, (i) => star(16 + i * 21, 60 - 42 * Math.sin((Math.PI * (i + 0.6)) / 9.4), 6, i % 2 ? '#fff' : GOLD, `class="lampe" style="--i:${i % 7}"`))}${t(100, 48, 15, '#fff', 'HOKUSPOKUS', 'class="neon"')}` : ''}${box}${dove(104, 60, 0)}${lv > 1 ? dove(150, 96, 1, -1) + hat : ''}${lv === 3 ? `${dove(28, 92, 2)}${dove(168, 128, 3, -1)}${bust(100, 176, 1, { vest: true, hair: 1, hat: HATS.top })}` : ''}`;
  },
  loge: (lv) => {
    const post = (x) => `${e(x, 206, 8, 2.6, GOLD_D)}${l(`M${x} 204V168`, GOLD, 4)}${c(x, 164, 5, GOLD)}`;
    const sofa = `${e(100, 200, 78, 8, SHADE)}${p('M34 192V138Q34 122 50 122H150Q166 122 166 138V192Z', K)}${p('M40 170V140Q40 128 52 128H148Q160 128 160 140V170Z', A)}${times(8, (i) => c(58 + (i % 4) * 28, 140 + Math.floor(i / 4) * 15, 2.4, K))}${r(42, 164, 116, 20, B, 8)}${r(42, 164, 116, 7, '#fff', 4, 'opacity=".3"')}${r(24, 148, 20, 46, A, 9)}${r(156, 148, 20, 46, A, 9)}${r(28, 192, 144, 7, GOLD_D, 3)}`;
    return `${lv > 1 ? `${p('M14 40Q100 6 186 40L178 64Q100 36 22 64Z', A)}${p('M14 40Q100 6 186 40L184 48Q100 16 16 48Z', B, 'opacity=".7"')}${l('M22 60Q24 120 16 200M178 60Q176 120 184 200', GOLD, 5)}${p('M22 62Q38 96 26 140Q18 100 22 62ZM178 62Q162 96 174 140Q182 100 178 62Z', K)}` : ''}${lv === 3 ? `${r(44, 58, 112, 52, GOLD, 8)}${r(48, 62, 104, 44, INK, 6)}${t(100, 95, 32, GOLD, 'VIP', 'class="neon"')}${p('M82 54L78 32L91 42L100 26L109 42L122 32L118 54Z', GOLD)}${c(100, 25, 3.4, '#ff3864')}${c(78, 31, 3, '#16bccb')}${c(122, 31, 3, '#16bccb')}` : ''}${sofa}${lv > 1 ? bust(76, 168, 0.96, { top: '#e8103c', hair: 3, style: 'long', skin: 4, dress: true }) + bust(124, 168, 0.96, { vest: true, hair: 1, skin: 2 }) : ''}${lv > 1 ? `${e(100, 202, 20, 5, GOLD)}${l('M100 204V212', GOLD_D, 4)}${drink(94, 200, '#ff9df0')}${drink(108, 201, GOLD)}` : ''}${post(20)}${post(180)}${l('M20 170Q40 196 62 198M180 170Q160 196 138 198', '#e8103c', 5)}`;
  },
};

// ---------------------------------------------------------------- Penthouse

const heliBody = (gold) => `${l('M-52 -14H28M-44 -14L-38 -30M16 -14L10 -30', STEEL, 5)}${p('M18 -62L84 -74V-64L26 -40Z', gold ? GOLD : A)}${p('M80 -92L92 -96L88 -62L78 -62Z', gold ? GOLD_D : K)}<g transform="translate(86 -72)"><g class="spin spin--fast">${l('M-12 0H12M0 -12V12', '#fff', 3)}</g></g>${p('M-60 -48Q-58 -82 -14 -82Q26 -82 30 -54Q28 -28 -10 -28Q-56 -28 -60 -48Z', gold ? GOLD : A)}${p('M-60 -48Q-56 -30 -10 -28Q28 -28 30 -54Q20 -38 -10 -38Q-46 -38 -60 -48Z', gold ? GOLD_D : K)}${p('M-58 -50Q-54 -78 -20 -78V-50Z', '#9fe8ff')}${p('M-54 -54Q-49 -73 -32 -76L-40 -54Z', '#fff', 'opacity=".6"')}${r(-14, -74, 20, 22, '#9fe8ff', 4)}${r(-14, -74, 20, 22, 'none', 4, `stroke="${INK}" stroke-width="2"`)}${r(-6, -92, 6, 12, STEEL_D)}<g transform="translate(-3 -93)"><g class="rotor">${r(-84, -3, 168, 6, STEEL, 3)}</g></g>${c(-3, -94, 4.4, INK)}${c(28, -40, 3.4, '#ff3864', 'class="lampe" style="--i:0"')}`;

const statue = `<path d="M22 50C10 42 3 27 8 14c9 1 17 9 21 22z" fill="#e0a010"/><path d="M26 46C18 36 14 22 20 12c8 4 13 13 15 25z" fill="#ffe99a"/><path d="M19 54c0-14 14-21 30-20 9 1 14-3 15-12C65 10 73 4 82 6c9 1 14 9 13 18-1 7-4 11-4 19 1 22-14 36-37 36-21 0-35-9-35-25z" fill="#ffd23f"/><path d="M24 62c6 10 18 15 31 14 16 0 27-7 33-19-2 14-15 22-34 22-15 0-26-6-30-17z" fill="#c98a00" opacity=".8"/><path d="M34 47c11-5 25-1 28 9-5 11-20 14-30 6-3-5-2-11 2-15z" fill="#ffe99a" stroke="#d99a10" stroke-width="2"/><path d="M72 8c-2-7 4-10 7-5 1-6 8-6 8 0 5-3 8 3 4 8-6-3-13-4-19-3z" fill="#f0a800"/><circle cx="83" cy="21" r="3.6" fill="#7a4a00"/><path d="M94 21l13 5-13 5c-2-3-2-7 0-10z" fill="#e09000"/><path d="M91 32c4 1 4 10 0 10s-5-7 0-10z" fill="#e09000"/><path d="M46 78v12m11 -12v12" stroke="#e0a010" stroke-width="5" stroke-linecap="round"/><path d="M66 14Q70 10 76 10" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`;

const ROOF = {
  pool: (lv) => {
    const w = lv === 1 ? 74 : 92;
    const y0 = lv === 1 ? 168 : 158;
    const water = `${p(`M${100 - w * 0.74} ${y0}H${100 + w * 0.74}L${100 + w} 204H${100 - w}Z`, lv === 3 ? GOLD : '#e9ecff')}${p(`M${100 - w * 0.68} ${y0 + 5}H${100 + w * 0.68}L${100 + w * 0.91} 199H${100 - w * 0.91}Z`, '#12a5d6')}${p(`M${100 - w * 0.68} ${y0 + 5}H${100 + w * 0.68}L${100 + w * 0.72} ${y0 + 11}H${100 - w * 0.72}Z`, '#0a78a8')}${times(4, (i) => l(`M${100 - w * 0.6 + i * w * 0.36} ${y0 + 18 + (i % 2) * 12}q7 -5 14 0t14 0`, '#a5f0ff', 2.6, `class="wave" style="--i:${i}"`))}`;
    const flamingo = `<g transform="translate(74 186)"><g class="bobble">${e(0, 4, 25, 8, '#ff5bc8')}${e(0, 2, 13, 4, '#12a5d6')}${l('M18 2Q30 -14 20 -26Q12 -34 8 -24', '#ff5bc8', 7)}${p('M4 -26l-9 5l9 2z', INK)}${c(12, -27, 1.8, INK)}</g></g>`;
    const parasol = `${l('M162 200V108', '#fff', 4)}${p('M118 118Q126 82 162 82Q198 82 206 118Q196 110 184 118Q174 110 162 118Q150 110 140 118Q128 110 118 118Z', A)}${p('M140 118Q146 84 162 82Q178 84 184 118Q174 110 162 118Q150 110 140 118Z', '#fff')}`;
    const fall = `${r(30, 46, 140, 92, '#2c3350', 8)}${times(5, (i) => r(36, 52 + i * 17, 128, 13, i % 2 ? '#3a4368' : '#343d60', 4))}${r(58, 60, 84, 100, 'rgba(120,225,255,.75)', 6)}${times(7, (i) => l(`M${66 + i * 11.4} 62V158`, '#fff', 3, `class="fall" style="--i:${i}" opacity=".7"`))}${r(50, 54, 100, 10, GOLD, 5)}${row(38, 42, 162, 42, 9, 3)}`;
    return `${lv === 3 ? fall : ''}${lv === 2 ? parasol : ''}${e(100, 207, w, 6, SHADE)}${water}${lv > 1 ? flamingo : ''}${l(`M${100 + w * 0.5} ${y0 + 22}V${y0 - 14}q0 -8 7 -8t7 8V${y0 + 20}`, STEEL, 3.6)}${lv === 3 ? `${row(26, 200, 174, 200, 12, 2.6)}${g(138, 190, 0.7, bust(0, 0, 1, { top: '#12a5d6', hair: 3, glasses: true, style: 'bun' }))}` : ''}`;
  },
  highroller: (lv) => {
    const top = `${card(-10, -66, -8, 'A', false)}${card(4, -65, 6, 'A')}${chips(-44, -62, 6, GOLD_D)}${chips(-58, -64, 4, INK)}${chips(44, -62, 7, '#9a4bff')}${chips(58, -64, 9, GOLD_D)}${lv > 1 ? chips(-30, -56, 8, '#e8103c') + chips(30, -56, 10, INK) : ''}${gem(0, -50, 6, '#7ff6f8')}`;
    const throne = `${p('M64 142V52Q64 34 80 28L100 10L120 28Q136 34 136 52V142Z', GOLD)}${p('M72 142V56Q72 42 84 38L100 24L116 38Q128 42 128 56V142Z', '#e8103c')}${times(6, (i) => c(84 + (i % 3) * 16, 60 + Math.floor(i / 3) * 20, 2.4, GOLD))}${gem(100, 14, 10, '#7ff6f8')}`;
    return `${lv === 3 ? throne : ''}${lv > 1 ? bust(100, 136, 1.05, lv === 3 ? { vest: true, hair: 5, tie: GOLD, glasses: true } : { vest: true, hair: 0 }) : ''}${lv === 2 ? hangLamp(10, 88, INK) : ''}${g(100, 206, 1.1, table(82, 24, { felt: '#1b1030', rim: GOLD, apron: lv === 1 ? K : GOLD_D, foot: lv === 1 ? K : GOLD_D, top }))}${lv === 3 ? `${times(4, (i) => star([26, 176, 18, 184][i], [44, 44, 92, 92][i], 9, GOLD, `class="lampe" style="--i:${i * 2}"`))}${stool(46, 212, '#e8103c')}${stool(154, 212, '#e8103c')}` : ''}`;
  },
  champagner: (lv) => {
    const n = [4, 6, 7][lv - 1];
    const w = [17, 15.4, 16][lv - 1];
    const h = [21, 17.6, 17][lv - 1];
    const y = 158;
    const glass = (x, yy, i) => `${p(`M${(x - w * 0.42).toFixed(1)} ${(yy - h).toFixed(1)}H${(x + w * 0.42).toFixed(1)}Q${(x + w * 0.36).toFixed(1)} ${(yy - h * 0.4).toFixed(1)} ${x} ${(yy - h * 0.36).toFixed(1)}Q${(x - w * 0.36).toFixed(1)} ${(yy - h * 0.4).toFixed(1)} ${(x - w * 0.42).toFixed(1)} ${(yy - h).toFixed(1)}Z`, i % 4 === 1 ? '#ffb8e6' : '#ff8fd0')}${l(`M${(x - w * 0.42).toFixed(1)} ${(yy - h).toFixed(1)}H${(x + w * 0.42).toFixed(1)}M${x} ${(yy - h * 0.36).toFixed(1)}V${yy}M${(x - w * 0.24).toFixed(1)} ${yy}h${(w * 0.48).toFixed(1)}`, '#fff', 1.3)}`;
    let out = '';
    let k = 0;
    for (let rowN = 0; rowN < n; rowN++) for (let i = 0; i < n - rowN; i++) out += glass(+(100 - ((n - rowN - 1) * w) / 2 + i * w).toFixed(1), +(y - rowN * h).toFixed(1), k++);
    const topY = y - n * h;
    const cloth = lv === 3 ? GOLD : A;
    return `${lv === 3 ? `${l(`M100 ${topY - 2}V${topY - 12}`, '#ffd6ef', 4)}${times(6, (i) => l(`M100 ${topY - 12}q${(i - 2.5) * 9} -16 ${(i - 2.5) * 17} 6`, '#ffb8e6', 2.6, `class="fall" style="--i:${i}"`))}${times(5, (i) => star([22, 178, 34, 166, 100][i], [60, 60, 112, 112, 8][i], 7, GOLD, `class="lampe" style="--i:${i}"`))}` : ''}${e(100, 207, 76, 7, SHADE)}${p('M34 158H166L176 206Q166 198 156 206Q146 198 134 206Q122 198 112 206Q100 198 88 206Q78 198 66 206Q54 198 44 206Q34 198 24 206Z', cloth)}${p('M34 158H46L38 203Q34 199 24 206Z', B, 'opacity=".7"')}${e(100, 158, 67, 9, '#fff')}${e(100, 158, 67, 9, 'none', `stroke="${lv === 1 ? K : GOLD_D}" stroke-width="2.4"`)}${out}${times(6, (i) => c(70 + i * 12, y - 20 - (i % 3) * 18, 1.6, '#fff', `class="rise" style="--i:${i}"`))}${lv > 1 ? `${g(158, 160, 1, `${p('M-8 0V-24Q-8 -30 -3 -35V-50H3V-35Q8 -30 8 -24V0Z', '#0a5a30')}${r(-8, -20, 16, 12, GOLD, 1)}${r(-4, -54, 8, 9, GOLD, 2)}`)}` : ''}`;
  },
  dj: (lv) => {
    const deck = (x) => `${e(x, 148, 19, 6.4, '#241a3a')}<ellipse class="rou" cx="${x}" cy="148" rx="14" ry="4.6" fill="none" stroke="${B}" stroke-width="1.6" stroke-dasharray="9 7"/>${e(x, 148, 4, 1.6, A)}`;
    const speaker = (x, y, h) => `${r(x - 17, y - h, 34, h, INK, 5)}${r(x - 17, y - h, 34, h, 'none', 5, `stroke="${A}" stroke-width="2.4"`)}${times(Math.floor(h / 40), (i) => c(x, y - 20 - i * 38, 14, STEEL_D) + c(x, y - 20 - i * 38, 9.5, '#0b0418', 'class="boom"') + c(x, y - 20 - i * 38, 3.6, A))}`;
    const wall = `${r(40, 12, 120, 76, INK, 6)}${times(10, (i) => `<rect x="${46 + i * 11.2}" y="30" width="8" height="52" rx="2" fill="${[A, '#2de2e6', '#39ff88', GOLD][i % 4]}" class="eq" style="--i:${(i * 3) % 7}"/>`)}${r(36, 8, 128, 6, GOLD, 3)}`;
    const laser = times(6, (i) => l(`M100 118L${-20 + i * 48} 0`, ['#39ff88', '#ff2bd6', '#2de2e6'][i % 3], 2, `class="laser" style="--i:${i}"`));
    return `${lv === 3 ? wall + laser : ''}${lv > 1 ? speaker(24, 206, 122) + speaker(176, 206, 122) : speaker(28, 206, 82)}${bust(100, 146, 1.08, { top: lv === 3 ? GOLD : A, hair: 6, skin: 2, hat: HATS.phones, glasses: lv === 3 })}${e(100, 207, 66, 7, SHADE)}${p('M42 146H158L166 204H34Z', K)}${p('M42 146H158L159 152H41Z', B)}${r(50, 158, 100, 38, INK, 6)}${lv === 1 ? star(100, 177, 13, A, 'class="neon"') : t(100, 184, 20, lv === 3 ? GOLD : A, lv === 3 ? 'BASS!' : 'DJ', 'class="neon"')}${deck(66)}${deck(134)}${r(88, 144, 24, 7, STEEL_D, 2)}${times(4, (i) => bulb(92 + i * 5.4, 147.4, i, 1.6))}${note(148, 96, GOLD, 1)}${note(52, 92, '#39ff88', 3)}`;
  },
  heli: (lv) => `${lv > 1 ? `${e(100, 200, 98, 13, '#39425f')}${e(100, 199, 90, 10.6, 'none', `stroke="${GOLD}" stroke-width="3"`)}${times(10, (i) => bulb(+(100 + Math.cos((Math.PI / 5) * i) * 94).toFixed(1), +(200 + Math.sin((Math.PI / 5) * i) * 11.6).toFixed(1), i, 3))}` : `${e(100, 200, 78, 9, '#39425f')}${e(100, 199, 70, 7, 'none', 'stroke="#fff" stroke-width="2"')}`}${t(100, 205, lv > 1 ? 18 : 13, '#fff', 'H', 'opacity=".85"')}${lv === 3 ? `${p('M44 196L22 214H74L82 198Z', '#e8103c')}${p('M44 196L22 214H28L50 197Z', GOLD)}${l('M186 196V96', '#fff', 3)}<g class="sway">${p('M186 98l-30 7v8l30 5z', '#ff7a18')}${p('M176 100.4l-9 2v12l9 1.4z', '#fff')}</g>` : ''}<g transform="translate(${lv === 1 ? 92 : 94} ${lv === 1 ? 206 : 204}) scale(${[0.94, 1.12, 1.16][lv - 1]})"><g class="${lv === 3 ? 'hover' : ''}">${heliBody(lv === 3)}</g></g>${lv === 3 ? t(100, 26, 15, GOLD, 'SKY-TAXI', 'class="neon"') : ''}`,
  goldhuhn: (lv) => {
    const rays = times(12, (i) => `<path d="M100 96L${(100 + Math.cos((Math.PI / 6) * i - 0.09) * 120).toFixed(1)} ${(96 + Math.sin((Math.PI / 6) * i - 0.09) * 120).toFixed(1)}L${(100 + Math.cos((Math.PI / 6) * i + 0.09) * 120).toFixed(1)} ${(96 + Math.sin((Math.PI / 6) * i + 0.09) * 120).toFixed(1)}Z" fill="${GOLD}" opacity=".22"/>`);
    const laurel = (s) => `<g transform="translate(100 ${lv === 3 ? 157 : 176}) scale(${s * (lv === 3 ? 1.22 : 1)} 1)">${l('M30 14Q62 0 62 -44', '#39c26d', 3)}${times(6, (i) => e(40 + i * 4.6, 8 - i * 9.6, 8, 3.6, i % 2 ? '#2fae5f' : '#5fe08f', `transform="rotate(${-36 - i * 8} ${40 + i * 4.6} ${8 - i * 9.6})"`))}</g>`;
    const plinth = lv === 1
      ? `${r(66, 178, 68, 28, K, 4)}${r(60, 172, 80, 9, A, 3)}${r(60, 200, 80, 8, A, 3)}`
      : lv === 2 ? `${p('M64 164H136L142 200H58Z', K)}${r(54, 156, 92, 11, A, 4)}${r(50, 198, 100, 10, A, 4)}${t(100, 187, 13, GOLD, 'GLÜCK')}` : `${p('M50 170H150L160 200H40Z', K)}${r(42, 162, 116, 11, GOLD, 4)}${r(34, 198, 132, 10, GOLD, 4)}${t(100, 190, 11, GOLD, 'GLÜCKSHUHN')}${row(44, 167.5, 156, 167.5, 11, 2.4)}`;
    const k = [0.98, 1.24, 1.42][lv - 1];
    const y = [172, 157, 163][lv - 1];
    return `${lv === 3 ? `<g class="spin spin--slow" style="transform-origin:100px 96px">${rays}</g>` : ''}${e(100, 207, 60 + lv * 6, 7, SHADE)}${plinth}${lv > 1 ? laurel(1) + laurel(-1) : ''}<g class="glint"><g transform="translate(${(100 - 52 * k).toFixed(1)} ${(y - 91 * k).toFixed(1)}) scale(${k})">${statue}${lv === 3 ? '<path d="M64 4L60 -18L71 -9L79 -23L87 -9L98 -18L94 4Z" fill="#fff0a8" stroke="#c98a00" stroke-width="2"/><circle cx="79" cy="-24" r="3" fill="#ff3864"/><circle cx="60" cy="-19" r="2.6" fill="#16bccb"/><circle cx="98" cy="-19" r="2.6" fill="#16bccb"/>' : ''}</g></g>${star(lv === 1 ? 142 : 160, lv === 1 ? 96 : 58, 7, '#fff', 'class="lampe" style="--i:1"')}${star(lv === 1 ? 58 : 40, lv === 1 ? 116 : 84, 5, '#fff', 'class="lampe" style="--i:4"')}`;
  },
};

// ---------------------------------------------------------------- Alle Attraktionen

const HOF = {
  bandit: cabs('bandit', 'JACKPOT'),
  flipper: (lv) => (lv === 1 ? g(100, 206, 1.24, pinball()) : lv === 2 ? g(53, 206, 1.12, pinball()) + g(147, 206, 1.12, pinball()) : board('FLIPPER', { y: 4, h: 34, posts: 0 }) + g(53, 206, 1.08, pinball(true)) + g(147, 206, 1.08, pinball(true))),
  jukebox: (lv) => `${lv > 1 ? '' : ''}${g(100, 206, [1.06, 1.24, 1.16][lv - 1], jukebox(lv))}${note(156, 84, A, 0)}${note(38, 66, GOLD, 1)}${lv > 1 ? note(168, 50, '#39ff88', 2) + note(26, 38, B, 3) : ''}`,
  greifer: (lv) => (lv === 1 ? g(100, 206, 1.16, claw()) : lv === 2 ? g(54, 206, 1.1, claw()) + g(146, 206, 1.1, claw()) : `${g(100, 206, 1, claw(2.2))}${t(100, 76, 14, '#fff', 'HUHN-O-MAT', 'class="neon"')}<g transform="translate(52 -26) scale(.96)">${statue.replaceAll('#ffd23f', '#fff').replaceAll('#ffe99a', '#e3e8ff').replaceAll('#c98a00', '#cfd6f7').replaceAll('#e0a010', '#d8ddff').replaceAll('#d99a10', '#c3ccf5').replaceAll('#f0a800', '#ff3864')}</g>`),
  kicker: (lv) => `${lv === 3 ? pennants(6) : ''}${lv > 1 ? `${r(62, 58, 76, 36, INK, 6)}${r(62, 58, 76, 36, 'none', 6, `stroke="${lv === 3 ? GOLD : A}" stroke-width="3"`)}${t(100, 84, 22, '#ff5b7a', '3:2', 'class="neon"')}${l(lv === 3 ? 'M78 58V22M122 58V22' : 'M78 58V0M122 58V0', STEEL_D, 2.4)}` : ''}${g(100, 206, 1.08, kicker(lv === 3))}${lv === 3 ? cup(166, 122, 1.2) + cup(34, 122, 0.9) : ''}`,
  billard: (lv) => `${lv === 2 ? hangLamp(26) : ''}${lv === 3 ? `${board('BILLARD-CLUB', { y: 4, h: 34, posts: 0 })}${r(60, 50, 80, 62, WOOD, 6)}${r(65, 55, 70, 52, WOOD_D, 4)}${times(5, (i) => l(`M${73 + i * 13.5} 60V104`, ['#e6b877', '#fff', '#e6b877', A, '#e6b877'][i], 3.4))}${r(62, 78, 76, 4, GOLD, 2)}` : ''}${g(100, 206, 1.06, billard(lv === 3))}${lv > 1 ? `${c(172, 176, 0, 'none')}` : ''}`,
};
const NEON = {
  fortune: cabs('fortune', 'FORTUNE'),
  piraten: cabs('piraten', 'PIRATEN'),
  juwelen: cabs('juwelen', 'JUWELEN'),
  sterne: cabs('sterne', 'STERNE'),
  sheriff: cabs('sheriff', 'SHERIFF'),
  rad: (lv) => `${e(100, 207, 60, 7, SHADE)}${lv === 1 ? bigWheel(50, 116) : lv === 2 ? bigWheel(66, 102) : `${bigWheel(66, 118, true)}${board('GLÜCKSRAD', { y: 2, h: 32, w: 160, posts: 0 })}${stool(28, 208, GOLD)}${stool(172, 208, GOLD)}`}`,
};

const ITEMS = { ...HOF, ...NEON, ...TABLES, ...SHOW, ...ROOF };

/** Zeichnung einer Attraktion in einer Stufe. */
export const itemArt = (id, lv = 1) => `<svg viewBox="0 0 200 220" aria-hidden="true">${ITEMS[id](Math.max(1, Math.min(3, lv)))}</svg>`;
export const hasArt = (id) => !!ITEMS[id];

// ---------------------------------------------------------------- Ganze Figuren (Gäste, Personal, Tanzende)

/** Figur von vorn; Ursprung zwischen den Füßen, 120 hoch. */
function full({ skin = 0, hair = 0, style = 'short', top = A, legs = '#2b2350', shoes = INK, skirt = false, hat = '', bag = '', glasses = false, beard = false, vest = false, tie = '', apron = '', prop = '' } = {}) {
  const s = SKIN[skin % SKIN.length];
  const h = HAIR[hair % HAIR.length];
  const hairBack = style === 'long' ? p('M-14 -92Q-17 -66 -13 -58H13Q17 -66 14 -92Z', h) : style === 'pony' ? p('M10 -96Q26 -92 20 -68Q12 -74 10 -84Z', h) : '';
  const hairTop = style === 'bald' ? '' : style === 'bun' ? c(0, -108, 6.4, h) + p('M-14.5 -90Q-16 -106 0 -105Q16 -106 14.5 -90Q9 -99 0 -98Q-9 -99 -14.5 -90Z', h) : style === 'curly' ? times(7, (i) => c(-12.6 + i * 4.2, -100 + Math.abs(i - 3) * 2, 5.4, h)) : style === 'spike' ? p('M-14 -90L-15 -104L-8 -100L-5 -110L1 -102L7 -110L9 -100L16 -103L14 -90Q8 -98 0 -97Q-8 -98 -14 -90Z', h) : p('M-14.5 -89Q-17 -106 0 -105Q17 -106 14.5 -89Q11 -97 4 -98Q-6 -97 -14.5 -89Z', h);
  return `${e(0, 0, 17, 4.4, SHADE)}
<g class="leg leg--a">${r(-9, -36, 8, 34, skirt ? s : legs, 4)}${e(-6, -1.6, 6.6, 3.6, shoes)}</g><g class="leg leg--b">${r(1, -36, 8, 34, skirt ? s : legs, 4)}${e(6, -1.6, 6.6, 3.6, shoes)}</g>
<g class="torso">${hairBack}<g class="arm arm--a">${l('M-14 -62Q-21 -50 -17 -38', top, 7.4)}${c(-17, -37, 3.8, s)}</g>
${p(skirt ? 'M-14 -58Q-14 -72 0 -72Q14 -72 14 -58L20 -24Q0 -18 -20 -24Z' : 'M-14 -58Q-14 -72 0 -72Q14 -72 14 -58V-32Q0 -28 -14 -32Z', top)}${p(skirt ? 'M-14 -58Q-14 -72 -2 -72Q-9 -66 -9 -56L-13 -22Q-17 -23 -20 -24Z' : 'M-14 -58Q-14 -72 -2 -72Q-9 -66 -9 -56V-31Q-12 -31 -14 -32Z', 'rgba(255,255,255,.22)')}
${vest ? p('M-6 -72L0 -48L6 -72Z', '#fff') : ''}${tie ? p('M-6 -71L0 -67.4L6 -71V-63L0 -66L-6 -63Z', tie) : ''}${apron}
<g class="arm arm--b">${l('M14 -62Q21 -50 17 -38', top, 7.4)}${c(17, -37, 3.8, s)}${prop}</g>
${r(-4, -78, 8, 9, s, 3)}<g class="face">${c(0, -88, 14, s)}${c(-14, -87, 2.8, s)}${c(14, -87, 2.8, s)}${hairTop}${glasses ? r(-11, -91.4, 9.4, 6.4, INK, 2.4) + r(1.6, -91.4, 9.4, 6.4, INK, 2.4) + l('M-2 -89h4', INK, 1.6) : `<g class="eyes">${c(-5, -88, 1.9, INK)}${c(5, -88, 1.9, INK)}</g>`}${beard ? p('M-11 -84Q-10 -73 0 -72Q10 -73 11 -84Q5 -80 0 -80Q-5 -80 -11 -84Z', h) : ''}${l('M-4.4 -82Q0 -78.6 4.4 -82', beard ? '#fff' : '#8a3a2a', 1.7)}${c(-8.6, -83, 2.4, '#ff8a8a', 'opacity=".45"')}${c(8.6, -83, 2.4, '#ff8a8a', 'opacity=".45"')}${hat}</g>${bag}</g>`;
}

const HAT = {
  cap: (f) => `${p('M-15 -93Q-15 -107 0 -107Q15 -107 15 -93Z', f)}${p('M9 -94q15 -2 17 3q-9 3 -17 1z', f)}${c(0, -107, 1.8, '#fff')}`,
  cowboy: `${e(0, -98, 23, 5, '#7a4a1c')}${p('M-12 -99Q-13 -118 -3 -113Q0 -111 3 -113Q13 -118 12 -99Z', '#a5672b')}${r(-12, -103, 24, 4, '#ffd23f')}`,
  beret: (f) => p('M-16 -96Q-18 -110 2 -109Q20 -108 17 -98Q0 -102 -16 -96Z', f) + l('M2 -109v-4', f, 2.6),
  top: `${e(0, -99, 19, 4.4, INK)}${r(-12, -126, 24, 27, INK, 2)}${r(-12, -106, 24, 5, '#e8103c')}`,
  party: `${p('M-9 -99L1 -126L11 -99Z', '#ff2bd6')}${l('M-5 -107L6 -112M-7 -101L9 -106', GOLD, 2.4)}${c(1, -127, 3.4, GOLD)}`,
};
const purse = (f) => `${l('M-13 -66Q-20 -52 -20 -46', f, 2.2)}${r(-27, -46, 14, 11, f, 3)}${r(-22, -43, 4, 3, GOLD, 1)}`;

/** So sehen die Gäste aus. */
export const LOOKS = [
  { skin: 0, hair: 0, top: '#16bccb', legs: '#26305e' },
  { skin: 2, hair: 1, style: 'curly', top: '#ff7a18', legs: '#3a2a52' },
  { skin: 4, hair: 3, style: 'long', top: '#ff2bd6', skirt: true, shoes: '#ffd23f' },
  { skin: 1, hair: 5, top: '#e9ecff', legs: '#4a3a78', beard: true, vest: false, tie: '#e8103c' },
  { skin: 3, hair: 1, top: '#1fbf67', legs: '#26305e', hat: HAT.cap('#ffd23f') },
  { skin: 0, hair: 2, style: 'pony', top: '#9a4bff', legs: '#1b1030', glasses: true },
  { skin: 1, hair: 4, top: '#a5672b', legs: '#26305e', hat: HAT.cowboy },
  { skin: 2, hair: 1, style: 'bun', top: '#ffd23f', skirt: true, shoes: '#ff3864', bag: purse('#ff3864') },
  { skin: 4, hair: 6, style: 'spike', top: '#1b1030', legs: '#48158f', shoes: '#ff2bd6' },
  { skin: 0, hair: 5, style: 'bun', top: '#5a7bff', skirt: true, glasses: false, bag: purse('#8a5c00') },
  { skin: 3, hair: 1, style: 'bald', top: '#e8103c', legs: '#22222e', glasses: true },
  { skin: 1, hair: 0, style: 'long', top: '#39c26d', legs: '#3a2a52', hat: HAT.beret('#e8103c') },
  { skin: 4, hair: 2, style: 'curly', top: '#ff9df0', legs: '#26305e' },
  { skin: 0, hair: 1, top: '#1b1030', legs: '#1b1030', vest: true, tie: '#ffd23f', hat: HAT.top },
];
export const guestArt = (k, party = false) => `<svg viewBox="-34 -132 68 138" aria-hidden="true">${full(party ? { ...LOOKS[k % LOOKS.length], hat: HAT.party } : LOOKS[k % LOOKS.length])}</svg>`;

const STAFF = {
  kalle: { skin: 0, hair: 5, top: '#e8a33a', legs: '#2f5fa8', shoes: '#5a2d0e', beard: true, hat: HAT.cap('#2f5fa8'), apron: `${p('M-9 -58H9V-31Q0 -28 -9 -31Z', '#2f5fa8')}${l('M-9 -58L-11 -70M9 -58L11 -70', '#2f5fa8', 4)}${r(-4, -50, 8, 7, '#234a86', 1.4)}`, prop: `${l('M20 -76L14 -4', WOOD_L, 3.4)}${p('M6 -6H24L27 2H3Z', '#e9ecff')}` },
  toni: { skin: 2, hair: 2, style: 'pony', top: '#ff7a18', legs: '#26305e', shoes: '#ffd23f', hat: HAT.cap('#e8103c'), apron: `${r(-15, -37, 30, 6, WOOD, 2)}${r(-12, -36, 5, 10, STEEL, 1.4)}${r(6, -36, 5, 12, '#39ff88', 1.4)}`, prop: `${l('M17 -38L25 -60', STEEL, 5)}${p('M20 -62q-1 -10 8 -11l-1 7l5 2l4 -5q4 9 -5 12z', STEEL)}` },
  carlo: { skin: 1, hair: 1, top: '#7d1024', legs: '#1b1030', vest: true, tie: '#1b1030', prop: `<g transform="translate(19 -42)">${card(-3, -6, -24, 'A')}${card(4, -8, -4, 'K', false)}${card(11, -5, 18, 'D')}</g>` },
  stella: { skin: 3, hair: 1, style: 'curly', top: '#ff2bd6', skirt: true, shoes: '#ffd23f', apron: times(9, (i) => c(-10 + (i % 3) * 10, -62 + Math.floor(i / 3) * 14, 1.6, '#fff', `class="lampe" style="--i:${i % 7}"`)), prop: `${l('M17 -40L10 -66', STEEL_D, 4)}${c(9, -70, 5, STEEL)}` },
  alfred: { skin: 4, hair: 5, top: '#1b1030', legs: '#2a2240', vest: true, tie: '#ffd23f', apron: `${c(-8, -44, 1.5, GOLD)}${c(-8, -38, 1.5, GOLD)}`, beard: false, prop: `${e(24, -44, 15, 3.4, STEEL)}${p('M12 -46Q14 -58 24 -58Q34 -58 36 -46Z', '#e9ecff')}${c(24, -60, 2, GOLD)}` },
};
export const staffArt = (id) => `<svg viewBox="-34 -132 76 138" aria-hidden="true">${full(STAFF[id])}</svg>`;

// ---------------------------------------------------------------- Deko

const henMini = (x, y, k, f = '#fff', hat = '') => `<g transform="translate(${x} ${y}) scale(${k})">${p('M-18 6Q-20 -16 0 -18Q18 -18 18 4Q14 18 0 18Q-14 18 -18 6Z', f)}${c(10, -18, 9, f)}${p('M18 -20l9 3l-9 4z', '#ffb01f')}${c(12, -20, 1.8, INK)}${p('M5 -26q2 -6 5 -2q3 -5 5 1q4 -1 2 4z', '#ff3864')}${hat}</g>`;
const palm = (h = 150, f = '#2fae5f') => `${l(`M0 0Q8 ${-h * 0.5} -2 ${-h}`, WOOD_L, 9)}${times(6, (i) => l(`M${-1 + (i % 2)} ${-12 - i * (h - 24) * 0.19}h7`, WOOD_D, 2))}<g transform="translate(-2 ${-h})"><g class="sway">${[[-52, 18, -30, -26], [-44, -20, -26, -34], [0, -46, -8, -30], [44, -22, 26, -36], [54, 16, 32, -26], [-26, 34, -26, -6], [30, 34, 28, -8]].map(([x, y, a, b], i) => p(`M0 0Q${a} ${b} ${x} ${y}Q${a * 0.7} ${b * 0.35} 0 0Z`, i % 2 ? '#57d98a' : f)).join('')}</g></g>`;
const NEONS = (d, f, w = 5) => l(d, f, w, 'class="neon"') + l(d, '#fff', w * 0.32);

const DEKO = {
  lichter: ['0 0 1000 110', `${l('M0 14Q125 92 250 16T500 16T750 16T1000 14', '#2a1c4a', 4)}${times(25, (i) => { const x = 20 + i * 40; const q = ((x % 250) / 250) * 2 - 1; const y = 16 + 38 * (1 - q * q) + 8; return l(`M${x} ${(y - 9).toFixed(0)}v6`, '#2a1c4a', 4) + `<ellipse cx="${x}" cy="${(y + 7).toFixed(0)}" rx="8" ry="11" fill="${['#ffd23f', '#ff5bc8', '#5ff0f3', '#7dffad', '#ff9a4a'][i % 5]}" class="lampe glow" style="--i:${i % 7}"/>`; })}`],
  graffiti: ['0 0 340 170', `${p('M16 120Q0 60 60 40Q90 6 150 22Q210 0 252 30Q326 40 322 96Q330 150 260 146Q170 168 90 150Q28 156 16 120Z', '#2de2e6', 'opacity=".28"')}${`<g font-size="74" font-weight="900" text-anchor="middle" transform="rotate(-5 170 90)"><text x="176" y="116" fill="#1b1030" stroke="#1b1030" stroke-width="16" stroke-linejoin="round">LUCKY</text><text x="170" y="110" fill="#ff2bd6" stroke="#fff" stroke-width="5" paint-order="stroke" stroke-linejoin="round">LUCKY</text></g>`}${l('M70 70q14 -10 30 -4M196 52q16 -8 30 0', '#fff', 5, 'opacity=".9"')}${henMini(292, 44, 1.5, '#ffd23f')}${[[40, 30], [120, 156], [226, 152], [20, 90]].map(([x, y], i) => c(x, y, 5 + i, ['#ffd23f', '#39ff88', '#ff2bd6', '#2de2e6'][i])).join('')}${l('M96 142v16M152 138v22M244 140v12', '#ff2bd6', 4)}`],
  sofa: ['0 0 200 110', `${e(100, 104, 92, 6, SHADE)}${[0, 1].map((k) => times(6, (i) => r(12 + i * 30, 66 + k * 18, 26, 12, k ? '#a5672b' : '#c98a4a', 2)) + r(8, 77 + k * 18, 184, 5, WOOD_D, 1)).join('')}${r(10, 18, 180, 34, K, 9)}${r(14, 22, 84, 30, A, 9)}${r(102, 22, 84, 30, A, 9)}${r(10, 48, 88, 20, B, 8)}${r(102, 48, 88, 20, B, 8)}<g transform="rotate(-12 40 40)">${r(24, 26, 30, 28, GOLD, 7)}${star(39, 40, 8, '#fff')}</g>${henMini(156, 38, 0.86)}`],
  boden: null,
  disco: ['0 0 120 150', `${l('M60 0V44', STEEL, 3)}<g class="glow">${c(60, 88, 44, STEEL_D)}${times(7, (y) => times(9, (x) => { const yy = -36 + y * 12; const half = Math.sqrt(Math.max(0, 42 * 42 - yy * yy)); const xx = -half + (x * 2 * half) / 8.4; return r(+(60 + xx).toFixed(1), +(88 + yy - 5).toFixed(1), +((2 * half) / 9.8).toFixed(1), 9.6, ['#fff', '#cfe0ff', '#9fb0e8', '#ff9df0', '#a5f6fa', '#ffe99a'][(x * 5 + y * 3) % 6], 1.4, `class="lampe" style="--i:${(x + y * 2) % 7}"`); }))}</g>${l('M22 60l-8 -8M98 60l9 -9M104 104l10 4', '#fff', 3)}`],
  neonpalme: ['0 0 140 200', `${NEONS('M64 196Q78 130 62 74', '#ff7a18', 6)}${NEONS('M62 74Q36 50 10 74M62 74Q30 34 22 22M62 74Q66 36 76 14M62 74Q92 36 116 34M62 74Q98 60 126 86M62 74Q40 78 32 104M62 74Q86 82 92 108', '#39ff88', 5)}${NEONS('M30 196H104', '#2de2e6', 5)}`],
  leuchter: ['0 0 200 170', `${l('M100 0V40', GOLD, 5)}${p('M88 40H112L108 60H92Z', GOLD)}${l('M100 60Q100 96 30 88M100 60Q100 96 170 88M100 60Q100 112 60 108M100 60Q100 112 140 108', GOLD, 5)}${[[30, 88], [60, 108], [100, 112], [140, 108], [170, 88]].map(([x, y], i) => `${e(x, y, 13, 4, GOLD_D)}${r(x - 3.6, y - 20, 7.2, 18, '#fff', 2)}<g class="fackel" style="--i:${i};transform-origin:${x}px ${y - 20}px">${p(`M${x} ${y - 38}q8 11 0 18q-8 -7 0 -18z`, '#ffb01f')}${p(`M${x} ${y - 32}q4 6 0 11q-4 -5 0 -11z`, '#fff6c2')}</g>`).join('')}${times(9, (i) => gem(24 + i * 19, 118 + 22 * Math.sin((Math.PI * i) / 8), 7, i % 2 ? '#cfe9ff' : '#fff'))}${times(5, (i) => gem(62 + i * 19, 146 + 8 * Math.sin((Math.PI * i) / 4), 6, i % 2 ? '#fff' : '#cfe9ff'))}`],
  vorhang: null,
  galerie: ['0 0 460 100', `${times(5, (i) => { const x = 6 + i * 92; const hats = ['<ellipse cx="10" cy="-27" rx="12" ry="3" fill="#160a2c"/><rect x="3" y="-44" width="14" height="17" fill="#160a2c"/>', '<path d="M2 -27L0 -40L7 -34L11 -43L15 -34L22 -40L19 -27Z" fill="#ffd23f"/>', '', '<path d="M-1 -26Q0 -40 10 -40Q20 -40 21 -26Z" fill="#7d1024"/>', '<circle cx="12" cy="-20" r="5" fill="none" stroke="#ffd23f" stroke-width="2"/>']; return `${r(x, 6, 80, 86, GOLD_D, 6)}${r(x + 3, 9, 74, 80, GOLD, 5)}${r(x + 10, 16, 60, 66, ['#24506b', '#5c2145', '#2c5a3a', '#4a3a78', '#6b3a24'][i], 3)}${henMini(x + 36, 58, 1.2, ['#fff', '#ffe99a', '#e9ecff', '#ffd9b0', '#fff'][i], hats[i])}${r(x + 26, 84, 28, 5, GOLD_L, 1)}`; })}`],
  scheinwerfer: null,
  glitzer: null,
  konfetti: ['0 0 120 130', `${e(56, 122, 40, 6, SHADE)}${c(56, 104, 17, WOOD_D)}${c(56, 104, 11, WOOD_L)}${p('M30 96L72 24Q96 20 102 40L74 112Z', A)}${p('M30 96L72 24Q78 22 84 23L44 104Z', B, 'opacity=".7"')}${e(88, 31, 18, 10, K, 'transform="rotate(30 88 31)"')}${l('M46 72L90 94', GOLD, 5)}${c(56, 104, 4, GOLD)}`],
  palmen: ['-70 -230 140 236', `${e(0, 0, 38, 6, SHADE)}${g(0, -40, 1, palm(140))}${p('M-26 -44H26L20 0H-20Z', '#e9ecff')}${p('M-26 -44H-14L-12 0H-20Z', '#fff')}${r(-30, -50, 60, 10, GOLD, 4)}`],
  feuer: ['0 0 100 130', `${e(50, 124, 34, 5, SHADE)}${p('M20 74H80Q78 100 50 100Q22 100 20 74Z', '#3a3f5c')}${l('M50 100L32 124M50 100L68 124M50 100V122', '#3a3f5c', 6)}${e(50, 74, 31, 8, '#23263c')}<g class="fackel" style="--i:0;transform-origin:50px 76px">${p('M28 74Q18 48 40 32Q38 46 48 44Q44 20 58 8Q58 28 72 40Q84 56 72 74Q50 82 28 74Z', '#ff7a18')}${p('M36 74Q30 56 44 46Q46 56 52 54Q52 40 58 32Q60 46 66 54Q72 66 64 74Q50 79 36 74Z', '#ffd23f')}${p('M44 74Q42 62 51 56Q58 64 56 74Q50 77 44 74Z', '#fff6c2')}</g>${times(5, (i) => c(34 + i * 8, 30, 2, '#ffb01f', `class="spark" style="--i:${i}"`))}`],
  teleskop: ['0 0 200 200', `${e(100, 194, 78, 7, SHADE)}${r(34, 118, 132, 76, '#e9ecff', 6)}${r(34, 118, 26, 76, '#fff', 6)}${r(130, 118, 36, 76, '#b8c0e0', 6)}${p('M26 122Q26 44 100 44Q174 44 174 122Z', A)}${p('M26 122Q26 44 100 44Q48 54 46 122Z', B, 'opacity=".75"')}${p('M92 45Q124 40 150 74L126 122H92Z', INK)}<g class="scope">${`<g transform="rotate(-42 112 98)">${r(94, 88, 84, 21, STEEL, 5)}${r(94, 88, 84, 7, '#fff', 4)}${r(170, 84, 14, 29, GOLD, 4)}${r(84, 92, 14, 13, STEEL_D, 3)}</g>`}</g>${r(26, 118, 148, 9, GOLD, 4)}${r(84, 144, 32, 50, INK, 4)}${c(109, 170, 2.4, GOLD)}${star(56, 160, 9, GOLD, 'class="lampe" style="--i:2"')}`],
};
/** Zeichnung einer Deko (null = die macht das CSS im Raum selbst). */
export const dekoArt = (id) => (DEKO[id] ? `<svg viewBox="${DEKO[id][0]}" aria-hidden="true">${DEKO[id][1]}</svg>` : '');

/** Kleine Bilder für die Baulisten: auch für Deko, die im Raum das CSS malt. */
const THUMB = {
  boden: `<svg viewBox="0 0 200 220" aria-hidden="true">${times(16, (i) => { const x = i % 4; const y = Math.floor(i / 4); const q = (cx, ry) => { const w = 110 + 20 * ry; return `${(100 - w / 2 + (w * cx) / 4).toFixed(1)} ${64 + ry * 32}`; }; return `<path d="M${q(x, y)}L${q(x + 1, y)}L${q(x + 1, y + 1)}L${q(x, y + 1)}Z" fill="${[A, GOLD, '#2de2e6', '#39ff88', B][(x * 2 + y * 3) % 5]}" stroke="${INK}" stroke-width="3" class="fliese" style="--i:${(x * 3 + y) % 7}"/>`; })}</svg>`,
  vorhang: `<svg viewBox="0 0 200 220" aria-hidden="true">${[1, -1].map((s) => `<g transform="translate(100 0) scale(${s} 1)">${p('M88 34H6Q30 104 62 128Q46 164 52 204H88Z', A)}${[20, 36, 52, 68].map((x) => l(`M${x} 38Q${x + 14} 104 ${Math.min(84, x + 26)} 126`, K, 5, 'opacity=".6"')).join('')}${l('M52 130Q70 120 88 130', GOLD, 6)}</g>`).join('')}${p('M8 24H192V46Q176 62 160 46Q144 62 128 46Q112 62 100 46Q88 62 72 46Q56 62 40 46Q24 62 8 46Z', K)}${r(4, 18, 192, 10, GOLD, 4)}</svg>`,
  scheinwerfer: `<svg viewBox="0 0 200 220" aria-hidden="true">${r(10, 20, 180, 8, STEEL_D, 3)}${[[50, '#ff9df0'], [100, '#ffe99a'], [150, '#a5f6fa']].map(([x, f]) => p(`M${x - 10} 62L${x - 42} 206H${x + 42}L${x + 10} 62Z`, f, 'opacity=".32" class="beam"') + r(x - 3, 26, 6, 14, STEEL_D) + p(`M${x - 11} 38H${x + 11}L${x + 16} 64H${x - 16}Z`, INK) + e(x, 64, 16, 4, f)).join('')}</svg>`,
  glitzer: `<svg viewBox="0 0 200 220" aria-hidden="true">${r(20, 26, 160, 180, K, 4)}${times(80, (i) => c(28 + (i % 10) * 16, 40 + Math.floor(i / 10) * 21, 6.4, [A, B, GOLD, '#fff'][(i * 7) % 4], `class="lampe" style="--i:${(i * 3) % 7}"`))}${r(14, 18, 172, 10, GOLD, 4)}</svg>`,
};
export const thumbArt = (t, lv = 1) => (t.kind === 'item' ? itemArt(t.id, lv) : t.kind === 'staff' ? staffArt(t.id) : THUMB[t.id] || dekoArt(t.id));

/** Taxi auf der Straße vor dem Casino. */
export const TAXI = `<svg viewBox="0 0 150 62" aria-hidden="true">${e(75, 57, 66, 5, SHADE)}${p('M6 48V34Q8 26 22 25L40 10Q44 6 52 6H88Q96 6 101 11L114 25L136 29Q144 31 144 40V48Z', '#ffd23f')}${p('M6 48V40H144V48Z', '#e0a010')}${p('M34 25L46 13Q48 11 52 11H66V25ZM72 11H87Q92 11 95 14L105 25H72Z', '#bfefff')}${times(10, (i) => r(14 + i * 12, 33, 6, 5, INK))}${r(58, 0, 24, 7, '#fff', 2)}${t(70, 6, 6.4, INK, 'TAXI')}${[36, 112].map((x) => c(x, 48, 10.6, INK) + c(x, 48, 5, STEEL)).join('')}${c(142, 36, 3, '#fff6c2')}${r(5, 33, 4, 6, '#e8103c', 1)}</svg>`;
