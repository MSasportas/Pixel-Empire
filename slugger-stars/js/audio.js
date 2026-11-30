// All sounds are made by code (no sound files needed).
let ctx = null, master = null, crowdGain = null, enabled = true;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = enabled ? 0.8 : 0; master.connect(ctx.destination);
    startCrowd();
  } catch (e) { ctx = null; }
}
export function setSound(on) { enabled = on; if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05); }

let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slide = 0) {
  if (!ctx) return; const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  env(g, t, 0.005, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function burst(dur, f, q, vol, when = 0, type = 'bandpass') {
  if (!ctx) return; const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noise();
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); env(g, t, 0.003, vol, dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

function startCrowd() {
  const s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
  crowdGain = ctx.createGain(); crowdGain.gain.value = 0.025;
  s.connect(f); f.connect(crowdGain); crowdGain.connect(master); s.start();
}
export function crowd(level, time = 0.4) { if (crowdGain) crowdGain.gain.setTargetAtTime(level, ctx.currentTime, time); }
export function roar(big = 1) {
  if (!ctx) return; crowd(0.12 * big, 0.08);
  setTimeout(() => crowd(0.025, 1.2), 1500 * big);
}

export const sfx = {
  crack(q = 1) { burst(0.09, 2400, 1.2, 0.9 * q); burst(0.05, 5200, 2, 0.5 * q); tone(220 + 160 * q, 0.12, 'triangle', 0.35 * q, 0, 0.5); },
  whiff() { burst(0.22, 900, 0.8, 0.25, 0, 'lowpass'); },
  mitt() { burst(0.07, 300, 1.5, 0.8); tone(90, 0.1, 'sine', 0.5, 0, 0.6); },
  pitch() { burst(0.35, 1500, 3, 0.12); },
  tick() { tone(1200, 0.04, 'square', 0.06); },
  click() { tone(700, 0.05, 'triangle', 0.18); tone(1050, 0.05, 'triangle', 0.12, 0.03); },
  coin() { tone(1320, 0.08, 'square', 0.1); tone(1760, 0.16, 'square', 0.1, 0.07); },
  bad() { tone(220, 0.25, 'sawtooth', 0.12, 0, 0.6); },
  ump() { tone(180, 0.18, 'sawtooth', 0.12, 0, 1.3); burst(0.12, 600, 3, 0.25); },
  charge() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.14, 'square', 0.1, i * 0.07)); },
  superGo() { tone(260, 0.6, 'sawtooth', 0.15, 0, 4); burst(0.5, 3000, 0.5, 0.3); },
  organ() { // ballpark "charge!" tune
    [392, 523, 659, 784, 0, 659, 784].forEach((f, i) => { if (f) { tone(f, 0.16, 'square', 0.07, i * 0.13); tone(f / 2, 0.16, 'triangle', 0.08, i * 0.13); } });
  },
  homer() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, i * 0.09)); },
  boom() { burst(0.6, 180, 0.7, 0.5, 0, 'lowpass'); burst(0.4, 2500, 0.5, 0.15, 0.05); },
  win() { [523, 659, 784, 659, 784, 1046].forEach((f, i) => { tone(f, 0.22, 'square', 0.08, i * 0.14); tone(f * 1.5, 0.22, 'triangle', 0.06, i * 0.14); }); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, i * 0.22)); },
  box() { burst(0.4, 800, 0.6, 0.3); tone(300, 0.5, 'sawtooth', 0.08, 0, 3); },
  pop() { tone(500, 0.08, 'sine', 0.25, 0, 2.2); },
  card() { tone(880, 0.06, 'triangle', 0.15); tone(1320, 0.1, 'triangle', 0.12, 0.05); },
  rivalHit() { tone(500, 0.08, 'square', 0.06); },
};
