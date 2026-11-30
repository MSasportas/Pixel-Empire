// Every sound is made by the code itself (no sound files), using the browser's Web Audio.
let ctx = null, master = null, musicGain = null, sfxGain = null;
let soundOn = true, musicOn = true;
try { soundOn = localStorage.getItem('pe3d-sound') !== 'off'; musicOn = localStorage.getItem('pe3d-music') !== 'off'; } catch (e) {}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = soundOn ? 1 : 0; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = musicOn ? 0.32 : 0; musicGain.connect(master);
    startMusic();
  } catch (e) { ctx = null; }
}
export const isSound = () => soundOn;
export const isMusic = () => musicOn;
export function setSound(v) { soundOn = v; try { localStorage.setItem('pe3d-sound', v ? 'on' : 'off'); } catch (e) {} if (sfxGain) sfxGain.gain.value = v ? 1 : 0; }
export function setMusic(v) { musicOn = v; try { localStorage.setItem('pe3d-music', v ? 'on' : 'off'); } catch (e) {} if (musicGain) musicGain.gain.setTargetAtTime(v ? 0.32 : 0, ctx.currentTime, 0.2); }

function tone(freq, dur, { type = 'triangle', vol = 0.15, at = 0, slide = 0, out = sfxGain, attack = 0.005 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.15, at = 0, freq = 1200, q = 1, type = 'bandpass', out = sfxGain } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(out); s.start(t);
}

export const sfx = {
  click() { tone(660, 0.06, { type: 'square', vol: 0.05 }); tone(990, 0.05, { type: 'triangle', vol: 0.06, at: 0.02 }); },
  soft() { tone(520, 0.08, { vol: 0.06 }); },
  coin() { tone(988, 0.08, { type: 'square', vol: 0.05 }); tone(1319, 0.16, { type: 'square', vol: 0.05, at: 0.06 }); },
  ching() { tone(1568, 0.25, { vol: 0.08 }); tone(2093, 0.3, { vol: 0.06, at: 0.04 }); },
  pop() { tone(420, 0.09, { vol: 0.12, slide: 2.2 }); },
  squish() { noise(0.12, { vol: 0.25, freq: 700 }); tone(180, 0.1, { type: 'sine', vol: 0.2, slide: 0.5 }); },
  wrong() { tone(220, 0.16, { type: 'sawtooth', vol: 0.05, slide: 0.7 }); },
  hit(perfect) { tone(perfect ? 1046 : 784, 0.12, { vol: 0.12 }); if (perfect) tone(1568, 0.12, { vol: 0.06, at: 0.04 }); },
  whoosh() { noise(0.35, { vol: 0.12, freq: 900, q: 0.6 }); },
  thud() { tone(90, 0.25, { type: 'sine', vol: 0.4, slide: 0.5 }); noise(0.15, { vol: 0.15, freq: 300, type: 'lowpass' }); },
  star(i) { const n = [523, 659, 784, 988, 1175][i] || 1175; tone(n, 0.35, { vol: 0.13 }); tone(n * 2, 0.3, { vol: 0.05, at: 0.03 }); noise(0.08, { vol: 0.08, freq: 5000, at: 0 }); },
  drumroll(sec) { for (let t = 0; t < sec; t += 0.055) noise(0.05, { vol: 0.05 + 0.12 * t / sec, freq: 1800, q: 0.8, at: t }); },
  fanfare() {
    const seq = [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36], [784, 0.52], [1046, 0.64]];
    for (const [f, t] of seq) { tone(f, 0.28, { type: 'square', vol: 0.06, at: t }); tone(f / 2, 0.3, { type: 'triangle', vol: 0.08, at: t }); }
    noise(0.6, { vol: 0.08, freq: 6000, at: 0.64, type: 'highpass' });
  },
  levelup() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, { type: 'square', vol: 0.06, at: i * 0.08 }));
    tone(130, 0.9, { type: 'sine', vol: 0.25, at: 0.45 });
  },
  build() { tone(300, 0.08, { type: 'square', vol: 0.05 }); tone(450, 0.08, { type: 'square', vol: 0.05, at: 0.08 }); },
  tick() { tone(1200, 0.03, { type: 'square', vol: 0.03 }); },
  go() { tone(784, 0.15, { type: 'square', vol: 0.07 }); tone(1046, 0.25, { type: 'square', vol: 0.07, at: 0.15 }); },
};

// ---------- gentle background music: a looping chord song made by the code ----------
let musicTimer = null, nextBeat = 0, beat = 0;
const BPM = 96, STEP = 60 / BPM / 2;           // eighth notes
const CHORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [67, 71, 74, 77]];   // Cmaj7 Am7 Fmaj7 G7
const MEL = [76, null, 74, 72, null, 74, 76, null, 79, null, 76, null, 74, null, 72, null,
             72, null, 71, 69, null, 71, 72, null, 74, null, 72, null, 71, null, 67, null];
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function startMusic() {
  nextBeat = ctx.currentTime + 0.2;
  musicTimer = setInterval(scheduleMusic, 60);
}
function scheduleMusic() {
  if (!ctx || document.hidden) return;
  while (nextBeat < ctx.currentTime + 0.25) {
    const at = nextBeat - ctx.currentTime;
    const bar = Math.floor(beat / 8) % 4, ch = CHORDS[bar], inBar = beat % 8;
    if (inBar === 0) ch.forEach(n => tone(midi(n), STEP * 7.5, { type: 'sine', vol: 0.05, at, out: musicGain, attack: 0.08 }));
    if (inBar % 2 === 0) tone(midi(ch[0] - 24 + (inBar === 4 ? 7 : 0)), STEP * 1.6, { type: 'triangle', vol: 0.16, at, out: musicGain });
    const m = MEL[(beat) % MEL.length];
    if (m && Math.floor(beat / 32) % 2 === 1) tone(midi(m), STEP * 1.4, { type: 'triangle', vol: 0.06, at, out: musicGain });
    if (inBar === 2 || inBar === 6) noise(0.06, { vol: 0.05, freq: 7000, type: 'highpass', at, out: musicGain });
    if (inBar === 0 || inBar === 4) tone(110, 0.12, { type: 'sine', vol: 0.18, at, slide: 0.4, out: musicGain });
    if (inBar === 4) noise(0.1, { vol: 0.05, freq: 1800, at, out: musicGain });
    nextBeat += STEP; beat++;
  }
}
