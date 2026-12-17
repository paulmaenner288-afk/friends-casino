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
  reelTick() { tone(180 + Math.random() * 60, 0.03, { type: 'square', vol: 0.04 }); },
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
  whoosh() { noise(0.4, { vol: 0.2, freq: 400, q: 0.7, sweep: 3000 }); },
  error() { tone(200, 0.15, { type: 'square', vol: 0.06 }); },
  fold() { noise(0.15, { vol: 0.2, freq: 1200, q: 0.6, sweep: 400 }); },
  check() { tone(300, 0.05, { type: 'sine', vol: 0.25 }); tone(300, 0.05, { type: 'sine', vol: 0.25, at: 0.12 }); },
};
