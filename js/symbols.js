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
  <linearGradient id="g-clover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8ffb0"/><stop offset=".45" stop-color="#39d353"/><stop offset="1" stop-color="#0b6b2a"/></linearGradient>
  <linearGradient id="g-r10" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9fbff"/><stop offset=".5" stop-color="#2de2e6"/><stop offset="1" stop-color="#007a8a"/></linearGradient>
  <linearGradient id="g-rj" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6ffc2"/><stop offset=".5" stop-color="#39ff88"/><stop offset="1" stop-color="#0d8a3c"/></linearGradient>
  <linearGradient id="g-rq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd1f7"/><stop offset=".5" stop-color="#ff2bd6"/><stop offset="1" stop-color="#8a0a72"/></linearGradient>
  <linearGradient id="g-rk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2ff"/><stop offset=".5" stop-color="#3d8bff"/><stop offset="1" stop-color="#1a2f9a"/></linearGradient>
  <linearGradient id="g-ra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0b8"/><stop offset=".5" stop-color="#ff7a18"/><stop offset="1" stop-color="#a3290a"/></linearGradient>
  <linearGradient id="g-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9864a"/><stop offset=".55" stop-color="#8a4f22"/><stop offset="1" stop-color="#4f2a0f"/></linearGradient>
  <linearGradient id="g-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f8ff"/><stop offset=".5" stop-color="#9fb2c9"/><stop offset="1" stop-color="#4b5a70"/></linearGradient>
  <linearGradient id="g-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset=".6" stop-color="#f0d39a"/><stop offset="1" stop-color="#b88a4a"/></linearGradient>
  <radialGradient id="g-bone" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e9e2d6"/><stop offset="1" stop-color="#a99f8f"/></radialGradient>
  <linearGradient id="g-topaz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffad1"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#c77800"/></linearGradient>
  <linearGradient id="g-amethyst" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0dcff"/><stop offset=".45" stop-color="#b46bff"/><stop offset="1" stop-color="#5a1aa8"/></linearGradient>
  <linearGradient id="g-emerald" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d4ffe6"/><stop offset=".45" stop-color="#1fd17a"/><stop offset="1" stop-color="#05663a"/></linearGradient>
  <linearGradient id="g-sapphire" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6e6ff"/><stop offset=".45" stop-color="#2f6bff"/><stop offset="1" stop-color="#0c2378"/></linearGradient>
  <linearGradient id="g-ruby" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd3dc"/><stop offset=".45" stop-color="#ff1f4b"/><stop offset="1" stop-color="#7a0020"/></linearGradient>
  <radialGradient id="g-orb" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#9ef6ff"/><stop offset=".65" stop-color="#7b3dff"/><stop offset="1" stop-color="#2a0a6e"/></radialGradient>
  <linearGradient id="g-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a4a"/><stop offset="1" stop-color="#0d0d16"/></linearGradient>

  <symbol id="sym-clover" viewBox="0 0 100 100">
    <circle cx="50" cy="46" r="42" fill="#ffd23f" opacity=".18"/>
    <path d="M50 46 C 58 62 60 74 66 88" stroke="#0b6b2a" stroke-width="6" fill="none" stroke-linecap="round"/>
    <g stroke="#0b5a22" stroke-width="2" fill="url(#g-clover)">
      <path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(0 50 46)"/>
      <path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(90 50 46)"/>
      <path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(180 50 46)"/>
      <path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(270 50 46)"/>
    </g>
    <circle cx="50" cy="46" r="5" fill="#ffd23f"/>
    <rect x="16" y="76" width="68" height="18" rx="9" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2"/>
    <text x="50" y="90" text-anchor="middle" font-size="14" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#5a2a00" letter-spacing="1">BONUS</text>
  </symbol>
  <symbol id="sym-r10" viewBox="0 0 100 100"><text x="50" y="72" text-anchor="middle" font-size="58" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-r10)" stroke="#003a44" stroke-width="3" paint-order="stroke" letter-spacing="-4">10</text></symbol>
  <symbol id="sym-rj" viewBox="0 0 100 100"><text x="50" y="74" text-anchor="middle" font-size="66" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-rj)" stroke="#063d1b" stroke-width="3" paint-order="stroke">J</text></symbol>
  <symbol id="sym-rq" viewBox="0 0 100 100"><text x="50" y="74" text-anchor="middle" font-size="66" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-rq)" stroke="#45053a" stroke-width="3" paint-order="stroke">Q</text></symbol>
  <symbol id="sym-rk" viewBox="0 0 100 100"><text x="50" y="74" text-anchor="middle" font-size="66" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-rk)" stroke="#0b1650" stroke-width="3" paint-order="stroke">K</text></symbol>
  <symbol id="sym-ra" viewBox="0 0 100 100"><text x="50" y="74" text-anchor="middle" font-size="66" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-ra)" stroke="#4a1204" stroke-width="3" paint-order="stroke">A</text></symbol>
  <symbol id="sym-anchor" viewBox="0 0 100 100">
    <g fill="none" stroke="url(#g-steel)" stroke-width="9" stroke-linecap="round">
      <circle cx="50" cy="18" r="8" stroke-width="6"/>
      <path d="M50 26 V 86"/>
      <path d="M32 40 H 68"/>
      <path d="M16 62 C 18 80 34 88 50 88 C 66 88 82 80 84 62"/>
    </g>
    <path d="M10 66 L 16 56 L 24 66 Z M76 66 L 84 56 L 90 66 Z" fill="#c9d6e6" stroke="#4b5a70" stroke-width="2"/>
    <path d="M47 30 V 80" stroke="#fff" stroke-width="2.5" opacity=".6"/>
  </symbol>
  <symbol id="sym-compass" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="42" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2.5"/>
    <circle cx="50" cy="50" r="33" fill="#1b2140" stroke="#ffe9a0" stroke-width="2"/>
    <g fill="#ffe9a0" font-size="11" font-weight="900" font-family="system-ui, sans-serif" text-anchor="middle"><text x="50" y="27">N</text><text x="50" y="82">S</text><text x="23" y="54">W</text><text x="77" y="54">O</text></g>
    <polygon points="50,24 57,50 50,50" fill="#ff3864"/><polygon points="50,24 43,50 50,50" fill="#b3002a"/>
    <polygon points="50,76 57,50 50,50" fill="#e9eef7"/><polygon points="50,76 43,50 50,50" fill="#9fb2c9"/>
    <circle cx="50" cy="50" r="4.5" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="1.5"/>
  </symbol>
  <symbol id="sym-skull" viewBox="0 0 100 100">
    <g stroke="#6d6455" stroke-width="2">
      <rect x="10" y="64" width="80" height="11" rx="5.5" fill="url(#g-bone)" transform="rotate(28 50 70)"/>
      <rect x="10" y="64" width="80" height="11" rx="5.5" fill="url(#g-bone)" transform="rotate(-28 50 70)"/>
      <path d="M50 12 C 26 12 16 30 18 46 C 19 56 24 60 28 62 L 30 74 L 70 74 L 72 62 C 76 60 81 56 82 46 C 84 30 74 12 50 12 Z" fill="url(#g-bone)"/>
    </g>
    <ellipse cx="37" cy="44" rx="9" ry="10" fill="#2a0845"/><ellipse cx="63" cy="44" rx="9" ry="10" fill="#2a0845"/>
    <circle cx="39" cy="42" r="2.5" fill="#ff2bd6"/><circle cx="65" cy="42" r="2.5" fill="#ff2bd6"/>
    <path d="M50 52 L 45 60 H 55 Z" fill="#2a0845"/>
    <path d="M38 66 V 73 M44 66 V 73 M50 66 V 73 M56 66 V 73 M62 66 V 73" stroke="#6d6455" stroke-width="2"/>
  </symbol>
  <symbol id="sym-chest" viewBox="0 0 100 100">
    <ellipse cx="50" cy="36" rx="34" ry="12" fill="#ffd23f" opacity=".55"/>
    <g fill="url(#g-gold)" stroke="#7a4a00" stroke-width="1.5"><circle cx="34" cy="36" r="7"/><circle cx="50" cy="32" r="7"/><circle cx="66" cy="36" r="7"/><circle cx="42" cy="40" r="6"/><circle cx="58" cy="40" r="6"/></g>
    <path d="M12 44 H 88 V 84 C 88 87 86 89 83 89 H 17 C 14 89 12 87 12 84 Z" fill="url(#g-wood)" stroke="#3a1d08" stroke-width="2.5"/>
    <path d="M10 28 C 10 18 22 12 50 12 C 78 12 90 18 90 28 V 44 H 10 Z" fill="url(#g-wood)" stroke="#3a1d08" stroke-width="2.5" transform="rotate(-10 12 44) translate(0 -6)"/>
    <g fill="url(#g-gold)" stroke="#7a4a00" stroke-width="1.5"><rect x="22" y="44" width="8" height="45"/><rect x="70" y="44" width="8" height="45"/><rect x="12" y="44" width="76" height="6"/></g>
    <rect x="42" y="52" width="16" height="18" rx="3" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2"/>
    <circle cx="50" cy="60" r="3" fill="#3a1d08"/>
  </symbol>
  <symbol id="sym-map" viewBox="0 0 100 100">
    <path d="M14 22 L 36 14 L 64 22 L 86 14 V 78 L 64 86 L 36 78 L 14 86 Z" fill="url(#g-paper)" stroke="#7a4a1a" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M36 14 V 78 M64 22 V 86" stroke="#b88a4a" stroke-width="2" opacity=".7"/>
    <path d="M24 66 C 34 58 30 44 44 42 C 56 40 54 30 66 30" stroke="#7a4a1a" stroke-width="3" fill="none" stroke-dasharray="4 5" stroke-linecap="round"/>
    <path d="M62 24 L 76 38 M76 24 L 62 38" stroke="#e8132e" stroke-width="6" stroke-linecap="round"/>
    <rect x="18" y="72" width="64" height="18" rx="9" fill="#e8132e" stroke="#fff" stroke-width="2"/>
    <text x="50" y="86" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">WILD</text>
  </symbol>
  <symbol id="sym-topaz" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="36" fill="url(#g-topaz)" stroke="#fff6c2" stroke-width="2.5"/>
    <polygon points="50,22 70,36 70,64 50,78 30,64 30,36" fill="#ffe680" opacity=".55" stroke="#fff6c2" stroke-width="1.5"/>
    <path d="M50 14 V 22 M50 78 V 86 M14 50 H 30 M70 50 H 86 M24 24 L 30 36 M76 24 L 70 36 M24 76 L 30 64 M76 76 L 70 64" stroke="#fff6c2" stroke-width="1.5" opacity=".8"/>
    <ellipse cx="38" cy="34" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-30 38 34)"/>
  </symbol>
  <symbol id="sym-amethyst" viewBox="0 0 100 100">
    <polygon points="50,10 84,30 84,70 50,90 16,70 16,30" fill="url(#g-amethyst)" stroke="#f0dcff" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="50,26 70,38 70,62 50,74 30,62 30,38" fill="#d9b3ff" opacity=".45" stroke="#f0dcff" stroke-width="1.5"/>
    <path d="M50 10 V 26 M84 30 L 70 38 M84 70 L 70 62 M50 90 V 74 M16 70 L 30 62 M16 30 L 30 38" stroke="#f0dcff" stroke-width="1.5" opacity=".8"/>
    <polygon points="30,30 42,24 36,40" fill="#fff" opacity=".7"/>
  </symbol>
  <symbol id="sym-emerald" viewBox="0 0 100 100">
    <polygon points="32,12 68,12 88,32 88,68 68,88 32,88 12,68 12,32" fill="url(#g-emerald)" stroke="#d4ffe6" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="30" y="30" width="40" height="40" fill="#7dffb6" opacity=".35" stroke="#d4ffe6" stroke-width="1.5"/>
    <path d="M32 12 L 30 30 M68 12 L 70 30 M88 32 L 70 30 M88 68 L 70 70 M68 88 L 70 70 M32 88 L 30 70 M12 68 L 30 70 M12 32 L 30 30" stroke="#d4ffe6" stroke-width="1.5" opacity=".8"/>
    <polygon points="34,18 48,18 36,28" fill="#fff" opacity=".7"/>
  </symbol>
  <symbol id="sym-sapphire" viewBox="0 0 100 100">
    <ellipse cx="50" cy="50" rx="30" ry="40" fill="url(#g-sapphire)" stroke="#d6e6ff" stroke-width="2.5"/>
    <ellipse cx="50" cy="50" rx="15" ry="22" fill="#7aa5ff" opacity=".4" stroke="#d6e6ff" stroke-width="1.5"/>
    <path d="M50 10 V 28 M50 72 V 90 M20 50 H 35 M65 50 H 80 M29 22 L 40 33 M71 22 L 60 33 M29 78 L 40 67 M71 78 L 60 67" stroke="#d6e6ff" stroke-width="1.5" opacity=".8"/>
    <ellipse cx="40" cy="30" rx="6" ry="9" fill="#fff" opacity=".65" transform="rotate(-20 40 30)"/>
  </symbol>
  <symbol id="sym-ruby" viewBox="0 0 100 100">
    <path d="M50 88 C 22 70 10 54 10 36 C 10 22 20 12 33 12 C 41 12 47 16 50 22 C 53 16 59 12 67 12 C 80 12 90 22 90 36 C 90 54 78 70 50 88 Z" fill="url(#g-ruby)" stroke="#ffd3dc" stroke-width="2.5"/>
    <path d="M50 24 L 32 38 L 50 70 L 68 38 Z" fill="#ff7a93" opacity=".45" stroke="#ffd3dc" stroke-width="1.5"/>
    <path d="M10 36 L 32 38 M90 36 L 68 38 M50 70 V 88" stroke="#ffd3dc" stroke-width="1.5" opacity=".8"/>
    <ellipse cx="30" cy="26" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-35 30 26)"/>
  </symbol>
  <symbol id="sym-goldbar" viewBox="0 0 100 100">
    <polygon points="8,72 24,46 76,46 92,72" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="24,46 32,30 68,30 76,46" fill="#fff0a8" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/>
    <polygon points="8,72 92,72 88,80 12,80" fill="#b8860b" stroke="#7a4a00" stroke-width="2" stroke-linejoin="round"/>
    <text x="50" y="66" text-anchor="middle" font-size="13" font-weight="900" font-family="system-ui, sans-serif" fill="#7a4a00">999</text>
    <path d="M30 34 H 50" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  </symbol>
  <symbol id="sym-crown" viewBox="0 0 100 100">
    <path d="M12 74 L 8 30 L 30 50 L 50 16 L 70 50 L 92 30 L 88 74 Z" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="12" y="72" width="76" height="14" rx="4" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2.5"/>
    <circle cx="8" cy="29" r="5" fill="#ff1f4b" stroke="#fff" stroke-width="1.5"/><circle cx="50" cy="14" r="6" fill="#2f6bff" stroke="#fff" stroke-width="1.5"/><circle cx="92" cy="29" r="5" fill="#1fd17a" stroke="#fff" stroke-width="1.5"/>
    <circle cx="30" cy="79" r="3.5" fill="#ff1f4b"/><circle cx="50" cy="79" r="3.5" fill="#2f6bff"/><circle cx="70" cy="79" r="3.5" fill="#1fd17a"/>
    <path d="M24 64 L 22 42" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  </symbol>
  <symbol id="sym-crown2" viewBox="0 0 100 100"><use href="#sym-crown" width="100" height="100"/><rect x="26" y="40" width="48" height="28" rx="14" fill="#ff2bd6" stroke="#fff" stroke-width="2.5"/><text x="50" y="62" text-anchor="middle" font-size="22" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff">×2</text></symbol>
  <symbol id="sym-crown3" viewBox="0 0 100 100"><use href="#sym-crown" width="100" height="100"/><rect x="26" y="40" width="48" height="28" rx="14" fill="#7b1fff" stroke="#fff" stroke-width="2.5"/><text x="50" y="62" text-anchor="middle" font-size="22" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff">×3</text></symbol>
  <symbol id="sym-orb" viewBox="0 0 100 100">
    <path d="M28 80 L 34 70 H 66 L 72 80 Z" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2"/>
    <rect x="22" y="80" width="56" height="9" rx="4" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2"/>
    <circle cx="50" cy="42" r="32" fill="url(#g-orb)" stroke="#e4fdff" stroke-width="2.5"/>
    <path d="M50 26 L 53 38 L 64 42 L 53 46 L 50 58 L 47 46 L 36 42 L 47 38 Z" fill="#fff" opacity=".9"/>
    <circle cx="66" cy="28" r="2.5" fill="#fff"/><circle cx="34" cy="56" r="2" fill="#fff"/>
    <ellipse cx="38" cy="26" rx="9" ry="5" fill="#fff" opacity=".55" transform="rotate(-30 38 26)"/>
  </symbol>
  <symbol id="sym-bar" viewBox="0 0 100 100">
    <rect x="8" y="30" width="84" height="40" rx="8" fill="url(#g-bar)" stroke="url(#g-gold)" stroke-width="5"/>
    <text x="50" y="62" text-anchor="middle" font-size="30" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="url(#g-gold)" letter-spacing="2">BAR</text>
  </symbol>
  <symbol id="sym-coin" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="40" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="3"/>
    <circle cx="50" cy="50" r="31" fill="none" stroke="#fff6c2" stroke-width="2.5" stroke-dasharray="5 4"/>
    <ellipse cx="36" cy="32" rx="10" ry="6" fill="#fff" opacity=".6" transform="rotate(-30 36 32)"/>
  </symbol>
  <symbol id="sym-coin1" viewBox="0 0 100 100"><use href="#sym-coin" width="100" height="100"/><text x="50" y="62" text-anchor="middle" font-size="30" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#7a4a00">×1</text></symbol>
  <symbol id="sym-coin2" viewBox="0 0 100 100"><use href="#sym-coin" width="100" height="100"/><text x="50" y="62" text-anchor="middle" font-size="30" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#7a4a00">×2</text></symbol>
  <symbol id="sym-coin5" viewBox="0 0 100 100"><use href="#sym-coin" width="100" height="100"/><text x="50" y="62" text-anchor="middle" font-size="30" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#b3002a">×5</text></symbol>
  <radialGradient id="g-tokface" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffe066"/><stop offset=".75" stop-color="#f0a800"/><stop offset="1" stop-color="#a86a00"/></radialGradient>
  <linearGradient id="g-tokrim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c2"/><stop offset=".3" stop-color="#ffc21a"/><stop offset=".6" stop-color="#a86a00"/><stop offset=".8" stop-color="#ffd23f"/><stop offset="1" stop-color="#7a4a00"/></linearGradient>
  <symbol id="sym-tokcoin" viewBox="0 0 100 100">
  <circle cx="50" cy="44" r="41" fill="#ffd23f" opacity=".22"/>
  <circle cx="50" cy="44" r="37" fill="url(#g-tokrim)" stroke="#5a3200" stroke-width="2.5"/>
  <circle cx="50" cy="44" r="30" fill="url(#g-tokface)" stroke="#fff3b0" stroke-width="1.5"/>
  <circle cx="50" cy="44" r="33.5" fill="none" stroke="#fff6c2" stroke-width="2" stroke-dasharray="2 4.6" opacity=".9"/>
  <ellipse cx="37" cy="26" rx="11" ry="5" fill="#fff" opacity=".7" transform="rotate(-32 37 26)"/>
  </symbol>
  <symbol id="sym-tok-fortune" viewBox="0 0 100 100">
  <use href="#sym-tokcoin" width="100" height="100"/>
  <g transform="translate(50 43) scale(.46) translate(-50 -46)" stroke="#0b5a22" stroke-width="3" fill="url(#g-clover)">
    <path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z"/><path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(90 50 46)"/><path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(180 50 46)"/><path d="M50 46 C 34 46 22 36 26 24 C 30 14 44 14 50 26 C 56 14 70 14 74 24 C 78 36 66 46 50 46Z" transform="rotate(270 50 46)"/>
  </g>
  <path d="M50 46 C 54 54 55 58 58 62" stroke="#0b6b2a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <circle cx="50" cy="43" r="3" fill="#ffd23f" stroke="#7a4a00" stroke-width="1"/>
  <rect x="13" y="73" width="74" height="19" rx="9.5" fill="#1f8a2a" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text>
  </symbol>
  <symbol id="sym-tok-pirates" viewBox="0 0 100 100">
  <use href="#sym-tokcoin" width="100" height="100"/>
  <path d="M31 31 L 41 27 L 59 31 L 69 27 V 57 L 59 61 L 41 57 L 31 61 Z" fill="url(#g-paper)" stroke="#5a3200" stroke-width="2" stroke-linejoin="round"/>
  <path d="M36 53 C 42 48 40 41 48 40 C 54 39 53 35 58 34" stroke="#7a4a1a" stroke-width="2" fill="none" stroke-dasharray="3 3" stroke-linecap="round"/>
  <path d="M55 33 L 63 41 M63 33 L 55 41" stroke="#e8132e" stroke-width="4" stroke-linecap="round"/>
  <rect x="13" y="73" width="74" height="19" rx="9.5" fill="#c8102e" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="10.5" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">WILD · BONUS</text>
  </symbol>
  <symbol id="sym-tok-gems" viewBox="0 0 100 100">
  <use href="#sym-tokcoin" width="100" height="100"/>
  <path d="M38 62 L 41 56 H 59 L 62 62 Z" fill="#7a4a00"/>
  <circle cx="50" cy="40" r="17" fill="url(#g-orb)" stroke="#e4fdff" stroke-width="2"/>
  <path d="M50 30 L 52 38 L 59 40 L 52 42 L 50 50 L 48 42 L 41 40 L 48 38 Z" fill="#fff" opacity=".95"/>
  <ellipse cx="43" cy="32" rx="5" ry="3" fill="#fff" opacity=".6" transform="rotate(-30 43 32)"/>
  <rect x="13" y="73" width="74" height="19" rx="9.5" fill="#7b1fff" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text>
  </symbol>
  <symbol id="sym-tok-neon" viewBox="0 0 100 100">
  <polygon points="50,2 61.8,30.7 92.8,33 69,53 76.5,83.2 50,66.8 23.5,83.2 31,53 7.2,33 38.2,30.7" fill="#ff2bd6" opacity=".35"/>
  <polygon points="50,7 60.6,33 88.6,35 67.1,53.2 73.9,80.4 50,65.6 26.1,80.4 32.9,53.2 11.4,35 39.4,33" fill="url(#g-tokrim)" stroke="#ff2bd6" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="50,19 57.5,37.6 77,39 62,51.6 66.8,70.6 50,60.3 33.2,70.6 38,51.6 23,39 42.5,37.6" fill="url(#g-tokface)" stroke="#fff3b0" stroke-width="1.5" stroke-linejoin="round"/>
  <text x="50" y="57" text-anchor="middle" font-size="17" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#b3002a">7</text>
  <polygon points="50,14 55,30 42,31" fill="#fff" opacity=".6"/>
  <rect x="13" y="73" width="74" height="19" rx="9.5" fill="#ff2bd6" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text>
  </symbol>
  <symbol id="sym-planet1" viewBox="0 0 100 100"><radialGradient id="g-planet1" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb3a0"/><stop offset=".55" stop-color="#e8402a"/><stop offset="1" stop-color="#6a0d05"/></radialGradient><circle cx="50" cy="50" r="34" fill="url(#g-planet1)" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><path d="M24 46 C 40 40 60 58 76 50" stroke="#8a1a0a" stroke-width="4" fill="none" opacity=".6"/><circle cx="60" cy="64" r="6" fill="#8a1a0a" opacity=".5"/><ellipse cx="38" cy="36" rx="10" ry="6" fill="#fff" opacity=".45" transform="rotate(-30 38 36)"/></symbol>
  <symbol id="sym-planet2" viewBox="0 0 100 100"><radialGradient id="g-planet2" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#c9f4ff"/><stop offset=".55" stop-color="#2d8cff"/><stop offset="1" stop-color="#08245e"/></radialGradient><circle cx="50" cy="50" r="34" fill="url(#g-planet2)" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><path d="M20 52 C 40 46 60 62 80 54 M24 64 C 42 60 58 72 74 66" stroke="#bfe9ff" stroke-width="3" fill="none" opacity=".55"/><ellipse cx="38" cy="36" rx="10" ry="6" fill="#fff" opacity=".45" transform="rotate(-30 38 36)"/></symbol>
  <symbol id="sym-planet3" viewBox="0 0 100 100"><radialGradient id="g-planet3" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d8ffc9"/><stop offset=".55" stop-color="#2fc45a"/><stop offset="1" stop-color="#0a4a1e"/></radialGradient><circle cx="50" cy="50" r="34" fill="url(#g-planet3)" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><path d="M30 40 Q 42 30 52 40 T 70 46 Q 62 60 48 56 T 30 40Z" fill="#a0ff7a" opacity=".55"/><ellipse cx="38" cy="36" rx="10" ry="6" fill="#fff" opacity=".45" transform="rotate(-30 38 36)"/></symbol>
  <symbol id="sym-ringplanet" viewBox="0 0 100 100"><radialGradient id="g-ringplanet" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f1d6ff"/><stop offset=".55" stop-color="#b46bff"/><stop offset="1" stop-color="#3a0a6e"/></radialGradient><ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="#ffd23f" stroke-width="5" transform="rotate(-18 50 52)" opacity=".55"/><circle cx="50" cy="50" r="27" fill="url(#g-ringplanet)" stroke="#fff" stroke-opacity=".4" stroke-width="2"/><path d="M8 66 A 46 12 -18 0 0 92 38" fill="none" stroke="#ffd23f" stroke-width="5" transform="rotate(0)"/><ellipse cx="40" cy="38" rx="8" ry="5" fill="#fff" opacity=".45" transform="rotate(-30 40 38)"/></symbol>
  <symbol id="sym-comet" viewBox="0 0 100 100"><linearGradient id="g-comet" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2de2e6" stop-opacity="0"/><stop offset=".6" stop-color="#2de2e6" stop-opacity=".7"/><stop offset="1" stop-color="#fff"/></linearGradient><path d="M10 92 L 62 30 L 74 44 Z" fill="url(#g-comet)"/><path d="M20 88 L 58 40" stroke="#fff" stroke-width="3" opacity=".6"/><circle cx="70" cy="34" r="16" fill="#e4fdff" stroke="#2de2e6" stroke-width="4"/><circle cx="66" cy="30" r="5" fill="#fff"/></symbol>
  <symbol id="sym-rocket" viewBox="0 0 100 100"><path d="M40 72 L 50 94 L 60 72 Z" fill="#ff7a18"/><path d="M44 72 L 50 86 L 56 72 Z" fill="#ffd23f"/><path d="M50 6 C 66 18 70 40 66 72 H 34 C 30 40 34 18 50 6 Z" fill="#f2f2f7" stroke="#8a8aa0" stroke-width="2"/><path d="M50 6 C 58 12 62 20 64 28 H 36 C 38 20 42 12 50 6 Z" fill="#ff3864"/><circle cx="50" cy="42" r="9" fill="#2de2e6" stroke="#4a4a66" stroke-width="3"/><path d="M34 54 L 20 74 L 34 70 Z M66 54 L 80 74 L 66 70 Z" fill="#ff3864" stroke="#8a0020" stroke-width="1.5"/></symbol>
  <symbol id="sym-ufo" viewBox="0 0 100 100"><path d="M36 74 L 22 96 H 78 L 64 74 Z" fill="#39ff88" opacity=".35"/><ellipse cx="50" cy="46" rx="18" ry="16" fill="#9ef6ff" stroke="#fff" stroke-width="2" opacity=".9"/><circle cx="50" cy="44" r="7" fill="#39ff88"/><circle cx="47" cy="42" r="1.8" fill="#063d1b"/><circle cx="53" cy="42" r="1.8" fill="#063d1b"/><ellipse cx="50" cy="60" rx="42" ry="13" fill="#b8bfd6" stroke="#5a6080" stroke-width="2.5"/><ellipse cx="50" cy="56" rx="30" ry="5" fill="#e8ecf8"/><circle cx="24" cy="62" r="3.5" fill="#ffd23f"/><circle cx="50" cy="67" r="3.5" fill="#ff2bd6"/><circle cx="76" cy="62" r="3.5" fill="#2de2e6"/></symbol>
  <symbol id="sym-gplanet" viewBox="0 0 100 100"><use href="#sym-tok-space" width="100" height="100"/></symbol>
  <symbol id="sym-sm2" viewBox="0 0 100 100"><polygon points="50,4 61,34 94,36 68,56 77,90 50,71 23,90 32,56 6,36 39,34" fill="#2d8cff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="50" y="66" text-anchor="middle" font-size="26" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" stroke="#3a0050" stroke-width="3" paint-order="stroke">×2</text></symbol>
  <symbol id="sym-sm3" viewBox="0 0 100 100"><polygon points="50,4 61,34 94,36 68,56 77,90 50,71 23,90 32,56 6,36 39,34" fill="#39c46a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="50" y="66" text-anchor="middle" font-size="26" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" stroke="#3a0050" stroke-width="3" paint-order="stroke">×3</text></symbol>
  <symbol id="sym-sm5" viewBox="0 0 100 100"><polygon points="50,4 61,34 94,36 68,56 77,90 50,71 23,90 32,56 6,36 39,34" fill="#ff2bd6" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="50" y="66" text-anchor="middle" font-size="26" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" stroke="#3a0050" stroke-width="3" paint-order="stroke">×5</text></symbol>
  <symbol id="sym-sm10" viewBox="0 0 100 100"><polygon points="50,4 61,34 94,36 68,56 77,90 50,71 23,90 32,56 6,36 39,34" fill="#ff7a18" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="50" y="66" text-anchor="middle" font-size="22" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" stroke="#3a0050" stroke-width="3" paint-order="stroke">×10</text></symbol>
  <symbol id="sym-cactus" viewBox="0 0 100 100"><path d="M40 92 V 20 C 40 8 60 8 60 20 V 92 Z" fill="#2fa44f" stroke="#0b5a22" stroke-width="3"/><path d="M40 56 H 26 C 18 56 16 50 16 44 V 32 C 16 26 26 26 26 32 V 46 H 40 M60 46 H 74 V 26 C 74 20 84 20 84 26 V 40 C 84 50 80 56 72 56 H 60" fill="#2fa44f" stroke="#0b5a22" stroke-width="3"/><path d="M50 18 V 88" stroke="#7be08f" stroke-width="3" opacity=".6"/><rect x="30" y="88" width="40" height="8" rx="3" fill="#c97a2a"/><circle cx="52" cy="10" r="5" fill="#ff2bd6"/></symbol>
  <symbol id="sym-hat" viewBox="0 0 100 100"><path d="M10 64 C 18 74 82 74 90 64 C 92 72 80 80 50 80 C 20 80 8 72 10 64 Z" fill="#8a4a1c" stroke="#4a2408" stroke-width="2.5"/><path d="M28 64 C 26 40 30 24 40 22 C 46 21 48 28 50 28 C 52 28 54 21 60 22 C 70 24 74 40 72 64 C 62 68 38 68 28 64 Z" fill="#b8682a" stroke="#4a2408" stroke-width="2.5"/><path d="M28 56 C 40 60 60 60 72 56 V 62 C 60 66 40 66 28 62 Z" fill="#e8132e"/><polygon points="50,54 52,58 56,58 53,61 54,65 50,62 46,65 47,61 44,58 48,58" fill="#ffd23f"/></symbol>
  <symbol id="sym-horseshoe" viewBox="0 0 100 100"><path d="M22 88 V 50 C 22 22 78 22 78 50 V 88 H 62 V 52 C 62 36 38 36 38 52 V 88 Z" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="3"/><g fill="#7a4a00"><circle cx="30" cy="80" r="2.5"/><circle cx="30" cy="64" r="2.5"/><circle cx="34" cy="48" r="2.5"/><circle cx="70" cy="80" r="2.5"/><circle cx="70" cy="64" r="2.5"/><circle cx="66" cy="48" r="2.5"/></g><path d="M28 46 C 30 32 44 28 50 28" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/></symbol>
  <symbol id="sym-nugget" viewBox="0 0 100 100"><path d="M28 36 C 22 30 26 20 36 24 L 50 30 L 64 24 C 74 20 78 30 72 36 Z" fill="#c9a26a" stroke="#6a4a1a" stroke-width="2.5"/><path d="M26 40 C 14 52 14 86 50 88 C 86 86 86 52 74 40 Z" fill="#d9b27a" stroke="#6a4a1a" stroke-width="2.5"/><path d="M36 34 H 64" stroke="#6a4a1a" stroke-width="4"/><path d="M38 52 L 46 46 L 56 48 L 62 56 L 56 66 L 44 66 L 36 60 Z" fill="url(#g-gold)" stroke="#7a4a00" stroke-width="2"/><text x="50" y="82" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#6a4a1a">GOLD</text></symbol>
  <symbol id="sym-badge" viewBox="0 0 100 100"><use href="#sym-tok-west" width="100" height="100"/></symbol>
  <symbol id="sym-fish" viewBox="0 0 100 100"><path d="M70 50 L 94 30 V 70 Z" fill="#ff7a18" stroke="#7a2a00" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="44" cy="50" rx="34" ry="24" fill="#ff8a1a" stroke="#7a2a00" stroke-width="2.5"/><path d="M36 28 C 30 40 30 60 36 72 M54 30 C 48 42 48 58 54 70" stroke="#fff" stroke-width="6" fill="none"/><circle cx="24" cy="44" r="6" fill="#fff"/><circle cx="23" cy="44" r="3" fill="#1a0a00"/><path d="M42 26 C 50 16 62 20 64 30" fill="#ff7a18" stroke="#7a2a00" stroke-width="2"/></symbol>
  <symbol id="sym-seahorse" viewBox="0 0 100 100"><path d="M46 12 C 64 10 72 24 64 36 C 58 44 70 52 66 66 C 62 80 46 84 44 74 C 42 66 54 66 52 58 C 50 50 40 46 42 36 L 28 38 C 24 30 34 26 40 24 C 40 18 42 14 46 12 Z" fill="#ffd23f" stroke="#8a5a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M44 74 C 40 86 54 94 58 84" stroke="#8a5a00" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="50" cy="22" r="3.5" fill="#1a0a00"/><path d="M66 36 L 76 34 L 70 44 L 78 46 L 68 54" fill="#ff7a18" stroke="#8a5a00" stroke-width="1.5"/></symbol>
  <symbol id="sym-octopus" viewBox="0 0 100 100"><path d="M24 54 C 14 72 22 90 30 76 M38 60 C 32 80 42 92 46 78 M54 60 C 58 80 68 92 70 76 M68 54 C 82 70 86 86 76 80" stroke="#c02a8a" stroke-width="8" fill="none" stroke-linecap="round"/><ellipse cx="48" cy="40" rx="30" ry="28" fill="#e84aa8" stroke="#7a0a50" stroke-width="2.5"/><circle cx="38" cy="40" r="7" fill="#fff"/><circle cx="58" cy="40" r="7" fill="#fff"/><circle cx="39" cy="41" r="3.5" fill="#1a0010"/><circle cx="57" cy="41" r="3.5" fill="#1a0010"/><path d="M42 54 C 46 58 52 58 56 54" stroke="#7a0a50" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="38" cy="22" rx="9" ry="5" fill="#fff" opacity=".4"/></symbol>
  <symbol id="sym-pearl" viewBox="0 0 100 100"><path d="M8 64 C 12 40 34 30 50 30 C 66 30 88 40 92 64 C 76 70 24 70 8 64 Z" fill="#7a5cff" stroke="#2a1a6e" stroke-width="2.5"/><path d="M8 64 C 24 92 76 92 92 64 C 76 72 24 72 8 64 Z" fill="#9a80ff" stroke="#2a1a6e" stroke-width="2.5"/><radialGradient id="g-pearl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f4e9ff"/><stop offset="1" stop-color="#c9a8ff"/></radialGradient><circle cx="50" cy="58" r="17" fill="url(#g-pearl)" stroke="#fff" stroke-width="1.5"/><ellipse cx="44" cy="52" rx="5" ry="3" fill="#fff"/></symbol>
  <symbol id="sym-mystery" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="18" fill="#0c3a6e" stroke="#2de2e6" stroke-width="4"/><path d="M18 76 C 30 60 70 60 82 76 Z M24 70 V 62 M38 66 V 56 M50 64 V 54 M62 66 V 56 M76 70 V 62" stroke="#2de2e6" stroke-width="3" fill="#1a5a9e"/><text x="50" y="58" text-anchor="middle" font-size="46" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" stroke="#2de2e6" stroke-width="2" paint-order="stroke">?</text></symbol>
  <symbol id="sym-trident" viewBox="0 0 100 100"><use href="#sym-tok-ocean" width="100" height="100"/></symbol>
  <symbol id="sym-tok-space" viewBox="0 0 100 100"><use href="#sym-tokcoin" width="100" height="100"/><ellipse cx="50" cy="45" rx="25" ry="7" fill="none" stroke="#7b1fff" stroke-width="3.5" transform="rotate(-18 50 45)"/><circle cx="50" cy="44" r="13" fill="#7b1fff" stroke="#fff3b0" stroke-width="2"/><path d="M27 52 A 25 7 -18 0 0 73 37" fill="none" stroke="#b46bff" stroke-width="3.5"/><circle cx="46" cy="40" r="3.5" fill="#fff" opacity=".7"/><rect x="13" y="73" width="74" height="19" rx="9.5" fill="#7b1fff" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text></symbol>
  <symbol id="sym-tok-west" viewBox="0 0 100 100"><use href="#sym-tokcoin" width="100" height="100"/><polygon points="50,22 55,35 69,30 61,42 72,51 58,52 58,66 50,57 42,66 42,52 28,51 39,42 31,30 45,35" fill="#c0c6d8" stroke="#5a3200" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="45" r="7" fill="#e8ecf8" stroke="#5a3200" stroke-width="1.5"/><text x="50" y="49" text-anchor="middle" font-size="8" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#5a3200">S</text><rect x="13" y="73" width="74" height="19" rx="9.5" fill="#c8102e" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text></symbol>
  <symbol id="sym-tok-ocean" viewBox="0 0 100 100"><use href="#sym-tokcoin" width="100" height="100"/><path d="M50 26 V 66 M36 30 V 42 C 36 50 64 50 64 42 V 30 M36 30 L 32 36 M36 30 L 40 36 M64 30 L 60 36 M64 30 L 68 36 M50 26 L 46 32 M50 26 L 54 32" stroke="#0068c9" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="13" y="73" width="74" height="19" rx="9.5" fill="#0068c9" stroke="#fff3b0" stroke-width="2"/><text x="50" y="87.5" text-anchor="middle" font-size="13" font-weight="900" font-family="'Arial Black', system-ui, sans-serif" fill="#fff" letter-spacing="1">BONUS</text></symbol>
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
