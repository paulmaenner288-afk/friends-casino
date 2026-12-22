// Soundeffekte, live mit der Web Audio API erzeugt (keine Audiodateien nötig).

const MUTE_KEY = 'friendsCasino.muted';
let ctx = null;
let master = null;
let noiseBuf = null;
let muted = localStorage.getItem(MUTE_KEY) === '1';
const muteListeners = new Set();

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.02);
  muteListeners.forEach((fn) => fn(m));
}
export const onMute = (fn) => muteListeners.add(fn);

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* kein Ton möglich */ }
}

function ready() {
  return ctx && !muted && ctx.state === 'running';
}

function tone(freq, dur, { type = 'sine', vol = 0.25, at = 0, attack = 0.005, slide = null, detune = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.detune.value = detune;
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, at = 0, freq = 2000, q = 1, type = 'bandpass', sweep = null } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const NOTES = { C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G6: 1568, C4: 261.63, G4: 392, E4: 329.63 };

// ---------- Walzen: weiches Surren, leise Spieluhr-Melodie und warmer Stopp-Klang.
// Jeder Automat hat seine eigene Tonleiter (Halbtöne über C4), damit er auch anders klingt.
const hz = (semi) => 261.63 * 2 ** (semi / 12);
const REEL_SOUND = {
  fortune: { notes: [12, 14, 16, 19, 21, 24], wave: 'triangle', bell: 0.3 }, // C-Dur, hell und freundlich
  pirates: { notes: [9, 12, 14, 16, 19, 21], wave: 'triangle', bell: 0 }, // a-Moll, Seemannslied
  gems: { notes: [19, 21, 24, 26, 28, 31], wave: 'sine', bell: 0.55 }, // hoch und gläsern
  neon: { notes: [12, 15, 17, 19, 22, 24], wave: 'square', bell: 0, vol: 0.4 }, // Retro-Konsole
  space: { notes: [12, 14, 16, 18, 20, 22, 24], wave: 'sine', bell: 0.4, detune: 8 }, // schwebende Ganztöne
  west: { notes: [7, 9, 12, 14, 16, 19], wave: 'triangle', bell: 0, twang: true }, // Banjo-Zupfer
  ocean: { notes: [5, 9, 12, 14, 16, 21], wave: 'sine', bell: 0.25 }, // F-Dur, weich wie Wasser
};

function chime(freq, { at = 0, vol = 0.05, dur = 0.32, wave = 'sine', bell = 0, detune = 0, twang = false } = {}) {
  tone(freq, dur, { type: wave, vol, at, attack: 0.008, detune, slide: twang ? freq * 0.985 : null });
  if (bell) tone(freq * 2.76, dur * 0.45, { type: 'sine', vol: vol * bell, at, attack: 0.004 });
}

/**
 * Klang für einen Walzen-Dreh. Gibt { land(i), end() } zurück:
 * land(i) beim Stopp von Walze i, end() wenn alle stehen.
 */
export function reelSpin(id, { reels = 5, free = false } = {}) {
  const fl = REEL_SOUND[id] || REEL_SOUND.fortune;
  const shift = free ? 7 : 0;
  const mvol = 0.045 * (fl.vol || 1);
  let whir = null;
  let left = reels;
  if (ready()) {
    // Surren: gefiltertes Rauschen, leicht pulsierend wie vorbeiziehende Symbole.
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    lp.Q.value = 0.7;
    const am = ctx.createGain();
    am.gain.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = free ? 15 : 11;
    const depth = ctx.createGain();
    depth.gain.value = 0.3;
    lfo.connect(depth);
    depth.connect(am.gain);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.09, t + 0.2);
    src.connect(lp);
    lp.connect(am);
    am.connect(env);
    env.connect(master);
    src.start(t, Math.random() * 0.5);
    lfo.start(t);
    whir = { src, lp, env, lfo };
    // Sanfter Anlauf: zwei Töne nach oben.
    chime(hz(fl.notes[0] + shift - 12), { vol: 0.07, dur: 0.25, wave: 'sine' });
    chime(hz(fl.notes[2] + shift - 12), { vol: 0.06, dur: 0.3, wave: 'sine', at: 0.08 });
  }
  // Spieluhr: Zufallsweg durch die Tonleiter, mit kleinen Pausen.
  let idx = 2;
  let step = 0;
  const melody = setInterval(() => {
    step++;
    if (step % 4 === 0) return;
    idx = Math.max(0, Math.min(fl.notes.length - 1, idx + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
    chime(hz(fl.notes[idx] + shift), { vol: mvol, dur: 0.26, wave: fl.wave, bell: fl.bell, detune: fl.detune ? (Math.random() - 0.5) * fl.detune : 0, twang: fl.twang });
  }, free ? 100 : 130);
  let done = false;
  function fade(after) {
    if (!whir || !ctx) return;
    const t = ctx.currentTime;
    whir.env.gain.cancelScheduledValues(t);
    whir.env.gain.setTargetAtTime(0.0001, t, after);
    whir.src.stop(t + after * 6);
    whir.lfo.stop(t + after * 6);
    whir = null;
  }
  return {
    land(i = 0) {
      left = Math.max(0, left - 1);
      // Warmes „Tock“ + ein Glockenton, die Stopps ergeben zusammen einen Akkord nach oben.
      tone(150, 0.12, { type: 'sine', vol: 0.32, slide: 85 });
      noise(0.04, { vol: 0.07, freq: 1400, q: 0.8 });
      const n = fl.notes;
      const k = (i * 2) % n.length;
      const oct = Math.floor((i * 2) / n.length) * 12;
      chime(hz(n[k] + oct + shift), { vol: 0.08, dur: 0.45, wave: 'sine', bell: Math.max(0.2, fl.bell), at: 0.01 });
      if (whir && ctx) {
        const t = ctx.currentTime;
        whir.env.gain.setTargetAtTime(Math.max(0.0001, 0.09 * (left / reels)), t, 0.05);
        whir.lp.frequency.setTargetAtTime(300 + 350 * (left / reels), t, 0.08);
      }
      if (left === 0) this.end();
    },
    end() {
      if (done) return;
      done = true;
      clearInterval(melody);
      fade(0.04);
    },
  };
}

export const sfx = {
  click() { tone(900, 0.05, { type: 'triangle', vol: 0.12 }); },
  chip() {
    tone(2400, 0.06, { type: 'square', vol: 0.05 });
    tone(3200, 0.08, { type: 'triangle', vol: 0.08, at: 0.015 });
    noise(0.05, { vol: 0.12, freq: 5000, q: 3 });
  },
  chips() { for (let i = 0; i < 4; i++) { tone(2200 + i * 300, 0.06, { type: 'triangle', vol: 0.07, at: i * 0.045 }); noise(0.04, { vol: 0.08, freq: 6000, q: 4, at: i * 0.045 }); } },
  card() { noise(0.12, { vol: 0.35, freq: 3000, q: 0.8, sweep: 900 }); },
  flip() { noise(0.08, { vol: 0.3, freq: 1800, q: 1.5, sweep: 4000 }); tone(500, 0.05, { type: 'triangle', vol: 0.05 }); },
  reelTick() { tone(620 + Math.random() * 80, 0.035, { type: 'triangle', vol: 0.05 }); },
  reelStop(i = 0) { tone(140 - i * 8, 0.12, { type: 'sine', vol: 0.4, slide: 70 }); noise(0.06, { vol: 0.15, freq: 900, q: 2 }); },
  spinStart() { tone(220, 0.25, { type: 'sawtooth', vol: 0.06, slide: 660 }); },
  win() {
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(NOTES[n], 0.18, { type: 'triangle', vol: 0.2, at: i * 0.08 }));
    sfx.chips();
  },
  bigWin() {
    const seq = ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'];
    seq.forEach((n, i) => {
      tone(NOTES[n], 0.22, { type: 'square', vol: 0.09, at: i * 0.11 });
      tone(NOTES[n] / 2, 0.22, { type: 'triangle', vol: 0.15, at: i * 0.11 });
    });
    tone(NOTES.C6, 0.9, { type: 'sawtooth', vol: 0.08, at: seq.length * 0.11 });
    tone(NOTES.E6, 0.9, { type: 'sawtooth', vol: 0.06, at: seq.length * 0.11 });
    tone(NOTES.G6, 0.9, { type: 'sawtooth', vol: 0.06, at: seq.length * 0.11 });
    for (let i = 0; i < 14; i++) noise(0.05, { vol: 0.07, freq: 7000, q: 5, at: 0.3 + i * 0.07 });
  },
  jackpot() {
    for (let r = 0; r < 3; r++) sfx.bigWin();
    for (let i = 0; i < 24; i++) tone(1200 + (i % 6) * 220, 0.08, { type: 'square', vol: 0.05, at: i * 0.09 });
  },
  lose() { tone(330, 0.18, { type: 'triangle', vol: 0.12 }); tone(247, 0.3, { type: 'triangle', vol: 0.12, at: 0.15 }); },
  push() { tone(523, 0.12, { type: 'triangle', vol: 0.1 }); tone(523, 0.12, { type: 'triangle', vol: 0.1, at: 0.14 }); },
  tick() { tone(1500, 0.025, { type: 'square', vol: 0.06 }); },
  ballTick() { tone(2600 + Math.random() * 800, 0.02, { type: 'sine', vol: 0.05 }); },
  ballDrop() { for (let i = 0; i < 5; i++) tone(2000 - i * 200, 0.04, { type: 'sine', vol: 0.12 / (i + 1), at: i * (0.09 - i * 0.012) }); },
  coin() { tone(1900, 0.5, { type: 'sine', vol: 0.12 }); tone(2850, 0.4, { type: 'sine', vol: 0.06, at: 0.01 }); },
  coinLand() { tone(1300, 0.15, { type: 'triangle', vol: 0.15 }); tone(2100, 0.25, { type: 'sine', vol: 0.08, at: 0.04 }); },
  scratch() { noise(0.07, { vol: 0.08, freq: 4500, q: 0.7 }); },
  achievement() { ['G5', 'C6', 'E6', 'G6'].forEach((n, i) => tone(NOTES[n], 0.3, { type: 'sine', vol: 0.15, at: i * 0.1 })); },
  /** Serie: je länger, desto höher und voller (ab 3 zwei Töne, ab 5 drei, ab 10 vier). */
  streak(n) {
    const base = hz(12 + Math.min(n, 14));
    const notes = n >= 10 ? [0, 4, 7, 12] : n >= 5 ? [0, 4, 7] : [0, 7];
    notes.forEach((s, i) => tone(base * 2 ** (s / 12), 0.22, { type: 'triangle', vol: 0.13, at: i * 0.07 }));
    noise(0.3, { vol: 0.05, freq: 700, q: 0.7, sweep: 2600 });
  },
  record() {
    ['G5', 'C6', 'E6', 'G6'].forEach((n, i) => tone(NOTES[n], 0.24, { type: 'triangle', vol: 0.15, at: i * 0.08 }));
    tone(NOTES.C6, 0.6, { type: 'sine', vol: 0.1, at: 0.34 });
    tone(NOTES.E6, 0.6, { type: 'sine', vol: 0.08, at: 0.34 });
  },
  taskDone() { ['E5', 'G5', 'C6'].forEach((n, i) => tone(NOTES[n], 0.22, { type: 'sine', vol: 0.16, at: i * 0.09 })); },
  chest() {
    for (let i = 0; i < 3; i++) { tone(130 + i * 12, 0.1, { type: 'sine', vol: 0.3, at: i * 0.18, slide: 80 }); noise(0.05, { vol: 0.12, freq: 800, q: 2, at: i * 0.18 }); }
    ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => tone(NOTES[n], 0.35, { type: 'triangle', vol: 0.14, at: 0.62 + i * 0.07 }));
  },
  whoosh() { noise(0.4, { vol: 0.2, freq: 400, q: 0.7, sweep: 3000 }); },
  // ---------- Minigames
  cluck() { [0, 0.11, 0.22].forEach((at, i) => tone(i === 2 ? 760 : 560, i === 2 ? 0.16 : 0.06, { type: 'sawtooth', vol: 0.06, at, slide: i === 2 ? 480 : 640 })); },
  honk() { tone(392, 0.28, { type: 'square', vol: 0.07 }); tone(494, 0.28, { type: 'square', vol: 0.06 }); },
  kick() { tone(170, 0.14, { type: 'sine', vol: 0.5, slide: 60 }); noise(0.06, { vol: 0.2, freq: 900, q: 1 }); },
  cheer() { noise(0.9, { vol: 0.16, freq: 1100, q: 0.5, sweep: 1900 }); noise(0.7, { vol: 0.1, freq: 2400, q: 0.6, at: 0.1 }); },
  block() { tone(210, 0.12, { type: 'sine', vol: 0.4, slide: 110 }); noise(0.1, { vol: 0.22, freq: 600, q: 1 }); noise(0.6, { vol: 0.07, freq: 700, q: 0.6, sweep: 350, at: 0.12 }); },
  crank() { for (let i = 0; i < 6; i++) noise(0.03, { vol: 0.16, freq: 2600 + (i % 2) * 700, q: 6, at: i * 0.055 }); },
  unlock() { tone(180, 0.1, { type: 'sine', vol: 0.4, slide: 90 }); noise(0.07, { vol: 0.25, freq: 1200, q: 2 }); tone(NOTES.G5, 0.3, { type: 'triangle', vol: 0.12, at: 0.14 }); tone(NOTES.C6, 0.4, { type: 'triangle', vol: 0.12, at: 0.22 }); },
  buzz() { tone(110, 0.3, { type: 'sawtooth', vol: 0.09 }); tone(116, 0.3, { type: 'sawtooth', vol: 0.09 }); },
  alarm() { for (let i = 0; i < 4; i++) { tone(880, 0.16, { type: 'square', vol: 0.06, at: i * 0.34 }); tone(660, 0.16, { type: 'square', vol: 0.06, at: i * 0.34 + 0.17 }); } },
  pump(k = 0) { noise(0.22, { vol: 0.16, freq: 500 + k * 30, q: 0.8, sweep: 1500 + k * 60 }); tone(190 + k * 14, 0.16, { type: 'sine', vol: 0.12, slide: 260 + k * 18 }); },
  pop() { noise(0.12, { vol: 0.55, freq: 1800, q: 0.4, sweep: 300 }); tone(240, 0.1, { type: 'square', vol: 0.14, slide: 60 }); },
  splash() { noise(0.45, { vol: 0.24, freq: 900, q: 0.6, sweep: 2600 }); [0, 0.07, 0.15].forEach((at, i) => tone(500 + i * 190, 0.09, { type: 'sine', vol: 0.07, at, slide: 900 + i * 200 })); },
  bubble() { [0, 0.09, 0.2].forEach((at, i) => tone(340 + i * 130, 0.08, { type: 'sine', vol: 0.11, at, slide: 700 + i * 160 })); },
  snip() { noise(0.05, { vol: 0.3, freq: 5200, q: 3 }); tone(1900, 0.05, { type: 'triangle', vol: 0.1 }); },
  reel() { for (let i = 0; i < 9; i++) tone(900 + i * 25, 0.025, { type: 'square', vol: 0.035, at: i * 0.05 }); },
  // ---------- Mein Casino
  hammer() { [0, 0.16, 0.32].forEach((at) => { tone(210, 0.08, { type: 'sine', vol: 0.34, at, slide: 120 }); noise(0.05, { vol: 0.22, freq: 2200, q: 1.4, at }); }); },
  built() { ['C5', 'G5', 'C6'].forEach((n, i) => tone(NOTES[n], 0.26, { type: 'triangle', vol: 0.15, at: 0.42 + i * 0.09 })); },
  register() { noise(0.05, { vol: 0.2, freq: 3000, q: 3 }); tone(1568, 0.5, { type: 'sine', vol: 0.14, at: 0.05 }); tone(2093, 0.6, { type: 'sine', vol: 0.12, at: 0.12 }); },
  fanfare() {
    [['C5', 0], ['C5', 0.16], ['C5', 0.32], ['G5', 0.48], ['E5', 0.78], ['G5', 0.94], ['C6', 1.1]].forEach(([n, at], i) => { tone(NOTES[n], i === 6 ? 1 : 0.24, { type: 'square', vol: 0.07, at }); tone(NOTES[n] / 2, i === 6 ? 1 : 0.24, { type: 'triangle', vol: 0.14, at }); });
    tone(NOTES.E6, 1, { type: 'triangle', vol: 0.08, at: 1.1 });
  },
  firework() { noise(0.5, { vol: 0.08, freq: 600, q: 0.8, sweep: 3200 }); noise(0.35, { vol: 0.26, freq: 1400, q: 0.4, sweep: 300, at: 0.5 }); for (let i = 0; i < 6; i++) noise(0.05, { vol: 0.08, freq: 5200, q: 4, at: 0.62 + i * 0.07 }); },
  error() { tone(200, 0.15, { type: 'square', vol: 0.06 }); },
  fold() { noise(0.15, { vol: 0.2, freq: 1200, q: 0.6, sweep: 400 }); },
  check() { tone(300, 0.05, { type: 'sine', vol: 0.25 }); tone(300, 0.05, { type: 'sine', vol: 0.25, at: 0.12 }); },
};
