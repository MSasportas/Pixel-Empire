// Tiny sound maker: every sound is made with code (no sound files).
let ctx = null, master = null, muted = false, musicOn = false, musicTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}

export const sfx = {
  place() { tone(520 + Math.random() * 80, 0.08, 'triangle', 0.18, 1.6); },
  erase() { tone(300, 0.1, 'triangle', 0.15, 0.5); },
  click() { tone(880, 0.05, 'triangle', 0.12); },
  jump(p = 1) { tone(300 * p, 0.14, 'square', 0.06, 2.2); },
  land() { noise(0.05, 0.08, 500); },
  spring() { tone(200, 0.35, 'sine', 0.25, 4); },
  die() { noise(0.35, 0.3, 2000); tone(400, 0.4, 'sawtooth', 0.1, 0.25); },
  fall() { tone(700, 0.7, 'sine', 0.15, 0.2); },
  zap() { noise(0.25, 0.25, 6000); tone(1200, 0.2, 'sawtooth', 0.08, 0.3); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.09, 1, i * 0.07)); },
  stomp() { tone(180, 0.15, 'square', 0.18, 0.4); noise(0.1, 0.15, 800); },
  armor() { tone(1400, 0.25, 'triangle', 0.15, 0.6); tone(1800, 0.2, 'triangle', 0.08, 0.7, 0.03); },
  crumble() { noise(0.4, 0.2, 400); },
  boss() { tone(90, 0.3, 'sawtooth', 0.18, 0.6); noise(0.2, 0.2, 300); },
  bossDie() { noise(0.9, 0.35, 1500); [400, 300, 500, 700, 900].forEach((f, i) => tone(f, 0.2, 'square', 0.08, 1, 0.1 + i * 0.08)); },
  start() { [392, 523, 659].forEach((f, i) => tone(f, 0.12, 'square', 0.08, 1, i * 0.08)); },
  fans() { tone(1320, 0.08, 'square', 0.05); },
  fanfare() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.09, 1, i * 0.1)); },
  sad() { [392, 349, 311].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 1, i * 0.18)); },
  unlock() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 1, i * 0.09)); },
  say() { tone(600 + Math.random() * 400, 0.05, 'square', 0.04); tone(500 + Math.random() * 400, 0.05, 'square', 0.04, 1, 0.06); },
};

// A soft little beat while robots are testing.
export function music(on) {
  musicOn = on;
  if (!on) { clearInterval(musicTimer); musicTimer = null; return; }
  if (musicTimer || !ctx) return;
  const notes = [220, 262, 330, 262, 196, 247, 294, 247];
  let i = 0;
  musicTimer = setInterval(() => {
    if (!musicOn || muted) return;
    tone(notes[i % 8], 0.16, 'triangle', 0.05);
    if (i % 2 === 0) tone(55 * (i % 8 < 4 ? 2 : 1.5), 0.2, 'sine', 0.12);
    if (i % 4 === 2) noise(0.04, 0.05, 6000);
    i++;
  }, 190);
}
