// Eigene SVG-Grafiken: Slot-Symbole, Chip-Icon, Verläufe. Einmal ins Dokument eingefügt,
// danach überall per <use href="#…"> wiederverwendet.

const DEFS = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
<defs>
  <radialGradient id="g-cherry" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ff8a9b"/><stop offset=".45" stop-color="#e8132e"/><stop offset="1" stop-color="#7a0010"/></radialGradient>
  <linearGradient id="g-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9dff6a"/><stop offset="1" stop-color="#1f8a2a"/></linearGradient>
  <radialGradient id="g-lemon" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fffbc4"/><stop offset=".5" stop-color="#ffe21f"/><stop offset="1" stop-color="#d29a00"/></radialGradient>
  <linearGradient id="g-bell" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffc21a"/><stop offset=".75" stop-color="#e07b00"/><stop offset="1" stop-color="#9a4a00"/></linearGradient>
  <linearGradient id="g-star" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd1f7"/><stop offset=".4" stop-color="#ff2bd6"/><stop offset="1" stop-color="#7b1fff"/></linearGradient>
  <linearGradient id="g-gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4fdff"/><stop offset=".4" stop-color="#2de2e6"/><stop offset="1" stop-color="#0068c9"/></linearGradient>
  <linearGradient id="g-seven" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7b8b"/><stop offset=".5" stop-color="#ff1238"/><stop offset="1" stop-color="#8e0018"/></linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#b8860b"/></linearGradient>
  <linearGradient id="g-wild" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff2bd6"/><stop offset=".25" stop-color="#ff7a18"/><stop offset=".5" stop-color="#ffd23f"/><stop offset=".75" stop-color="#39ff88"/><stop offset="1" stop-color="#2de2e6"/></linearGradient>
  <radialGradient id="g-chip" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ff7ae6"/><stop offset=".6" stop-color="#e0119f"/><stop offset="1" stop-color="#7a0058"/></radialGradient>

  <symbol id="sym-cherry" viewBox="0 0 100 100">
    <path d="M52 14 C 45 30 36 44 31 58" stroke="#1f8a2a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M52 14 C 57 32 64 46 69 60" stroke="#1f8a2a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M52 14 C 62 4 82 8 88 20 C 72 26 60 24 52 14Z" fill="url(#g-leaf)"/>
    <circle cx="30" cy="70" r="19" fill="url(#g-cherry)" stroke="#5a000c" stroke-width="1.5"/>
    <circle cx="70" cy="72" r="19" fill="url(#g-cherry)" stroke="#5a000c" stroke-width="1.5"/>
    <ellipse cx="23" cy="62" rx="6" ry="4" fill="#fff" opacity=".75"/>
    <ellipse cx="63" cy="64" rx="6" ry="4" fill="#fff" opacity=".75"/>
  </symbol>
  <symbol id="sym-lemon" viewBox="0 0 100 100">
    <g transform="rotate(-22 50 54)">
      <ellipse cx="50" cy="54" rx="36" ry="27" fill="url(#g-lemon)" stroke="#a87400" stroke-width="2"/>
      <ellipse cx="12" cy="54" rx="6" ry="5" fill="#ffd21a" stroke="#a87400" stroke-width="2"/>
      <ellipse cx="88" cy="54" rx="6" ry="5" fill="#ffd21a" stroke="#a87400" stroke-width="2"/>
      <ellipse cx="38" cy="42" rx="12" ry="6" fill="#fff" opacity=".6"/>
    </g>
    <path d="M60 22 C 66 8 84 8 90 16 C 80 24 68 26 60 22Z" fill="url(#g-leaf)"/>
  </symbol>
  <symbol id="sym-bell" viewBox="0 0 100 100">
    <circle cx="50" cy="12" r="6" fill="url(#g-bell)" stroke="#7a3a00" stroke-width="2"/>
    <path d="M50 16 C 30 16 25 34 25 50 L 23 66 L 13 76 L 87 76 L 77 66 L 75 50 C 75 34 70 16 50 16 Z" fill="url(#g-bell)" stroke="#7a3a00" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="13" y="74" width="74" height="7" rx="3.5" fill="#c46a00" stroke="#7a3a00" stroke-width="2"/>
    <circle cx="50" cy="87" r="8" fill="url(#g-bell)" stroke="#7a3a00" stroke-width="2"/>
    <path d="M36 28 C 32 38 32 50 31 62" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6" fill="none"/>
  </symbol>
  <symbol id="sym-star" viewBox="0 0 100 100">
    <polygon points="50,10 60.6,37.4 89.9,39 67.1,57.6 74.7,86 50,70 25.3,86 32.9,57.6 10.1,39 39.4,37.4" fill="url(#g-star)" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="50,22 56,39 40,40" fill="#fff" opacity=".5"/>
  </symbol>
  <symbol id="sym-diamond" viewBox="0 0 100 100">
    <polygon points="16,38 32,16 68,16 84,38 50,88" fill="url(#g-gem)" stroke="#e4fdff" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="16,38 84,38 50,88" fill="#0068c9" opacity=".35"/>
    <path d="M32 16 L41 38 L50 16 L59 38 L68 16 M16 38 H84 M41 38 L50 88 L59 38" stroke="#e4fdff" stroke-width="2" fill="none" stroke-linejoin="round" opacity=".9"/>
    <polygon points="34,20 40,34 24,36" fill="#fff" opacity=".7"/>
  </symbol>
  <symbol id="sym-seven" viewBox="0 0 100 100">
    <path d="M20 14 H 82 V 30 C 66 46 56 64 52 88 H 30 C 34 64 46 46 60 32 H 20 Z" fill="url(#g-seven)" stroke="url(#g-gold)" stroke-width="6" stroke-linejoin="round"/>
    <path d="M26 20 H 74" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>
  </symbol>
  <symbol id="sym-wild" viewBox="0 0 100 100">
    <rect x="6" y="27" width="88" height="46" rx="13" fill="url(#g-wild)" stroke="#fff" stroke-width="3.5"/>
    <rect x="11" y="31" width="78" height="14" rx="7" fill="#fff" opacity=".25"/>
    <text x="50" y="61" text-anchor="middle" font-size="27" font-weight="900" font-family="'Arial Black', 'Helvetica Neue', system-ui, sans-serif" fill="#fff" stroke="#4b0a5e" stroke-width="2.2" paint-order="stroke" letter-spacing="1">WILD</text>
    <polygon points="50,6 53,15 62,15 55,20 58,28 50,23 42,28 45,20 38,15 47,15" fill="#ffd23f"/>
    <polygon points="50,72 53,81 62,81 55,86 58,94 50,89 42,94 45,86 38,81 47,81" fill="#ffd23f"/>
  </symbol>
  <symbol id="chip" viewBox="0 0 64 64">
    <circle cx="32" cy="32" r="30" fill="url(#g-chip)" stroke="#5a0040" stroke-width="1.5"/>
    <circle cx="32" cy="32" r="25" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="8 11.635"/>
    <circle cx="32" cy="32" r="18" fill="#2a0845" stroke="#ffd23f" stroke-width="2.5"/>
    <path d="M38.5 26 A 9 9 0 1 0 38.5 38" fill="none" stroke="#ffd23f" stroke-width="4.5" stroke-linecap="round"/>
  </symbol>
</defs>
</svg>`;

export function injectDefs() {
  if (document.getElementById('g-chip')) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = DEFS.trim();
  document.body.prepend(wrap.firstChild);
}

export const symSvg = (name, cls = 'sym') => `<svg class="${cls} ${cls}--${name}" viewBox="0 0 100 100" aria-hidden="true"><use href="#sym-${name}"/></svg>`;
export const CHIP_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#chip"/></svg>';
