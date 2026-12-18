// Three quick mini-games, about 15 seconds each, with one simple control: tap.
// You can't really lose: playing well just makes the game better.
import { sfx } from './audio.js';

const $ = id => document.getElementById(id);
const DUR = 15;

const INFO = {
  bugs:  { name: 'Bug Squash',  icon: '🐞', how: 'Bugs are crawling through your code! Tap them to squash them before they get away.', demo: '👆 Tap the bugs' },
  paint: { name: 'Color Pop',   icon: '🎈', how: 'Paint balloons are floating up. Pop only the ones that match the color at the top!', demo: '👆 Tap the right color. The color changes sometimes!' },
  beat:  { name: 'Beat Tap',    icon: '🥁', how: 'Notes slide toward the ring. Tap anywhere (or press Space) when a note is inside the ring.', demo: '👆 Tap when the note hits the ring' },
};

let cv, cx, W, H, dpr, raf = null, state = null;

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function playMini(kind, phaseName, onDone) {
  cv = $('miniCanvas'); cx = cv.getContext('2d');
  const box = $('mini'), card = $('miniCard'), info = INFO[kind];
  box.hidden = false; resize();
  $('miniName').textContent = `${info.icon} ${info.name}`;
  $('miniTime').textContent = `⏱ ${DUR}`; $('miniScore').textContent = '';
  state = { kind, t: 0, items: [], parts: [], floats: [], score: 0, spawned: 0, miss: 0, running: false, shake: 0, next: 0 };
  setup(kind);
  draw(0);
  card.hidden = false;
  card.innerHTML = `<div class="mi">${info.icon}</div><h3>${info.name}</h3><p>${info.how}</p><div class="demo">${info.demo}</div>
    <button class="big go" id="miniStart">▶ Start!</button>`;
  $('miniStart').onclick = () => { sfx.click(); card.hidden = true; countdown(() => start(onDone)); };
  window.__mini = state;   // for testing
}

function countdown(then) {
  let n = 3;
  const tickOne = () => {
    const el = document.createElement('div'); el.className = 'count'; el.textContent = n > 0 ? n : 'GO!';
    $('mini').appendChild(el); setTimeout(() => el.remove(), 800);
    if (n > 0) { sfx.tick(); n--; setTimeout(tickOne, 650); } else { sfx.go(); then(); }
  };
  tickOne();
}

function start(onDone) {
  state.running = true; state.onDone = onDone;
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw(dt);
    if (state.t >= DUR + (state.kind === 'beat' ? 1.2 : 0)) return finish();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); };
  onkeydown = e => { if (state?.running && state.kind === 'beat' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); tap(W / 2, H / 2); } };
}

function finish() {
  state.running = false; cancelAnimationFrame(raf); cv.onpointerdown = null; onkeydown = null;
  const pct = result();
  const card = $('miniCard'); card.hidden = false;
  const words = pct >= 90 ? 'PERFECT!' : pct >= 70 ? 'Great job!' : pct >= 40 ? 'Nice!' : 'Good try!';
  card.innerHTML = `<div class="mi">${pct >= 90 ? '🏆' : pct >= 70 ? '🌟' : '👍'}</div><h3>${words}</h3><div class="score">${pct}%</div>
    <p>Your game just got better!</p><button class="big go" id="miniDone">Back to the studio</button>`;
  if (pct >= 70) sfx.fanfare(); else sfx.ching();
  $('miniDone').onclick = () => { sfx.click(); $('mini').hidden = true; state = null; window.__mini = null; onDoneSafe(pct); };
  const cb = state.onDone; function onDoneSafe(p) { cb && cb(p); }
}

function result() {
  const s = state;
  if (s.kind === 'bugs') return clamp(Math.round(s.score / Math.max(1, s.spawned) * 112));
  if (s.kind === 'paint') return clamp(Math.round((s.score - s.miss * 0.5) / Math.max(1, s.spawned) * 118));
  return clamp(Math.round(s.score / Math.max(1, s.notes.length) * 108));
}
const clamp = v => Math.max(0, Math.min(100, v));

// ---------- setup per game ----------
const COLORS = [{ n: 'PINK', c: '#ff4fa3' }, { n: 'BLUE', c: '#38d9ff' }, { n: 'GREEN', c: '#5cf2a8' }, { n: 'YELLOW', c: '#ffc93c' }];
function setup(kind) {
  const s = state;
  if (kind === 'paint') { s.target = 0; s.nextSwap = 5; }
  if (kind === 'beat') {
    // a fun rhythm: mostly steady, a few quick doubles
    s.notes = []; let t = 1.0; const pat = [0.75, 0.75, 0.75, 0.375, 0.375, 0.75, 0.75, 0.5, 0.5, 0.75, 0.375, 0.375, 0.75, 0.75, 0.75, 0.5, 0.5, 0.75];
    let i = 0; while (t < DUR - 0.3) { s.notes.push({ t, hit: null }); t += pat[i++ % pat.length]; }
    s.travel = 1.6; s.combo = 0;
  }
  if (kind === 'bugs') s.code = Array.from({ length: 24 }, () => ({ indent: Math.floor(Math.random() * 3), len: 0.25 + Math.random() * 0.5, col: ['#ff8ac6', '#38d9ff', '#5cf2a8', '#ffc93c', '#b9b3e6'][Math.floor(Math.random() * 5)] }));
}

// ---------- update ----------
function update(dt) {
  const s = state; s.t += dt; s.shake = Math.max(0, s.shake - dt * 6);
  $('miniTime').textContent = `⏱ ${Math.max(0, Math.ceil(DUR - s.t))}`;
  if (s.kind === 'bugs') {
    s.next -= dt;
    if (s.next <= 0 && s.t < DUR - 0.8) {
      s.next = Math.max(0.38, 0.8 - s.t * 0.03);
      const side = Math.floor(Math.random() * 4), m = 30;
      let x, y; if (side === 0) { x = -m; y = 60 + Math.random() * (H - 120); } else if (side === 1) { x = W + m; y = 60 + Math.random() * (H - 120); } else if (side === 2) { x = 40 + Math.random() * (W - 80); y = -m; } else { x = 40 + Math.random() * (W - 80); y = H + m; }
      const tx = W * (0.25 + Math.random() * 0.5), ty = H * (0.25 + Math.random() * 0.5);
      const a = Math.atan2(ty - y, tx - x), sp = 70 + Math.random() * 40 + s.t * 5;
      s.items.push({ x, y, a, sp, wob: Math.random() * 6, r: Math.max(22, Math.min(W, H) * 0.045), turn: 0, life: 0 });
      s.spawned++;
    }
    s.items.forEach(b => { b.life += dt; b.turn += dt; if (b.turn > 1.2) { b.turn = 0; b.a += (Math.random() - 0.5) * 1.4; } b.x += Math.cos(b.a) * b.sp * dt; b.y += Math.sin(b.a) * b.sp * dt; });
    s.items = s.items.filter(b => b.life < 1.5 || (b.x > -60 && b.x < W + 60 && b.y > -60 && b.y < H + 60));
  }
  if (s.kind === 'paint') {
    s.next -= dt;
    if (s.t > s.nextSwap && s.t < DUR - 1) { s.nextSwap += 5; let n; do { n = Math.floor(Math.random() * 4); } while (n === s.target); s.target = n; s.swapFlash = 1; sfx.whoosh(); }
    s.swapFlash = Math.max(0, (s.swapFlash || 0) - dt * 2);
    if (s.next <= 0 && s.t < DUR - 0.6) {
      s.next = 0.42;
      const want = Math.random() < 0.45 ? s.target : Math.floor(Math.random() * 4);
      const r = Math.max(28, Math.min(W, H) * 0.06);
      s.items.push({ x: r + Math.random() * (W - 2 * r), y: H + r * 2, r, c: want, sp: 95 + Math.random() * 50 + s.t * 4, wob: Math.random() * 6 });
      if (want === s.target) s.spawned++;
    }
    s.items.forEach(b => { b.y -= b.sp * dt; b.x += Math.sin(s.t * 2 + b.wob) * 20 * dt; });
    s.items = s.items.filter(b => b.y > -b.r * 3);
  }
  if (s.kind === 'beat') {
    s.notes.forEach(n => { if (!n.hit && s.t - n.t > 0.2) { n.hit = 'miss'; s.combo = 0; s.floats.push({ x: ringX(), y: H / 2 - 60, txt: 'Miss', c: '#b9b3e6', life: 0 }); } });
    s.pulse = Math.max(0, (s.pulse || 0) - dt * 4);
  }
  s.parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life += dt; });
  s.parts = s.parts.filter(p => p.life < p.max);
  s.floats.forEach(f => { f.life += dt; f.y -= 40 * dt; });
  s.floats = s.floats.filter(f => f.life < 0.8);
  $('miniScore').textContent = s.kind === 'beat' ? `🎵 ${Math.round(s.score)}` : `✨ ${s.score}`;
}
const ringX = () => Math.min(W * 0.22, 140);

function burst(x, y, color, n = 14) {
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 220; state.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, c: color, life: 0, max: 0.5 + Math.random() * 0.3, r: 3 + Math.random() * 4 }); }
}

function tap(x, y) {
  const s = state; if (!s?.running) return;
  if (s.kind === 'bugs') {
    let best = null, bd = 1e9;
    s.items.forEach(b => { if (b.dead) return; const d = Math.hypot(b.x - x, b.y - y); if (d < b.r * 2.1 && d < bd) { bd = d; best = b; } });
    if (best) { best.dead = true; s.items = s.items.filter(b => b !== best); s.score++; s.shake = 1; burst(best.x, best.y, '#5cf2a8', 16); s.floats.push({ x: best.x, y: best.y - 20, txt: '+1', c: '#5cf2a8', life: 0 }); sfx.squish(); }
  }
  if (s.kind === 'paint') {
    let best = null, bd = 1e9;
    s.items.forEach(b => { const d = Math.hypot(b.x - x, b.y - y); if (d < b.r * 1.5 && d < bd) { bd = d; best = b; } });
    if (best) {
      s.items = s.items.filter(b => b !== best);
      if (best.c === s.target) { s.score++; burst(best.x, best.y, COLORS[best.c].c, 18); s.floats.push({ x: best.x, y: best.y - 20, txt: '+1', c: '#fff', life: 0 }); sfx.pop(); }
      else { s.miss++; burst(best.x, best.y, '#6f6a9a', 8); s.floats.push({ x: best.x, y: best.y - 20, txt: 'Oops', c: '#b9b3e6', life: 0 }); sfx.wrong(); s.shake = 0.6; }
    }
  }
  if (s.kind === 'beat') {
    let best = null, bd = 1;
    s.notes.forEach(n => { if (n.hit) return; const d = Math.abs(s.t - n.t); if (d < bd) { bd = d; best = n; } });
    s.pulse = 1;
    if (best && bd < 0.2) {
      const perfect = bd < 0.08; best.hit = perfect ? 'perfect' : 'good';
      s.score += perfect ? 1 : 0.6; s.combo++;
      burst(ringX(), H / 2, perfect ? '#ffc93c' : '#38d9ff', perfect ? 18 : 10);
      s.floats.push({ x: ringX(), y: H / 2 - 60, txt: perfect ? 'PERFECT!' : 'Good', c: perfect ? '#ffc93c' : '#38d9ff', life: 0 }); sfx.hit(perfect);
    } else { s.combo = 0; sfx.soft(); }
  }
}

// ---------- drawing ----------
function draw() {
  const s = state; if (!s) return;
  cx.save();
  if (s.shake) cx.translate((Math.random() - 0.5) * 6 * s.shake, (Math.random() - 0.5) * 6 * s.shake);
  if (s.kind === 'bugs') drawBugs(s); else if (s.kind === 'paint') drawPaint(s); else drawBeat(s);
  s.parts.forEach(p => { cx.globalAlpha = 1 - p.life / p.max; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); });
  cx.globalAlpha = 1;
  cx.textAlign = 'center'; cx.font = '28px "Lilita One", sans-serif';
  s.floats.forEach(f => { cx.globalAlpha = 1 - f.life / 0.8; cx.fillStyle = '#12102a'; cx.fillText(f.txt, f.x + 2, f.y + 3); cx.fillStyle = f.c; cx.fillText(f.txt, f.x, f.y); });
  cx.globalAlpha = 1; cx.restore();
}
function drawBugs(s) {
  cx.fillStyle = '#161334'; cx.fillRect(0, 0, W, H);
  const lh = Math.max(22, H / 26);
  cx.font = `${Math.round(lh * 0.55)}px monospace`;
  s.code.forEach((l, i) => {
    const y = 20 + i * lh; if (y > H) return;
    cx.fillStyle = '#4b4590'; cx.textAlign = 'right'; cx.fillText(String(i + 1), 34, y + lh * 0.6);
    cx.fillStyle = l.col; cx.globalAlpha = 0.55; cx.beginPath(); cx.roundRect(48 + l.indent * 26, y + lh * 0.25, (W - 90) * l.len, lh * 0.45, 6); cx.fill(); cx.globalAlpha = 1;
  });
  s.items.forEach(b => drawBug(b, s.t));
}
function drawBug(b, t) {
  cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a + Math.PI / 2);
  const r = b.r;
  cx.strokeStyle = '#2a1d3a'; cx.lineWidth = 3; cx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) for (const sd of [-1, 1]) {
    const w = Math.sin(t * 20 + i + (sd > 0 ? 1.5 : 0)) * 0.3;
    cx.beginPath(); cx.moveTo(sd * r * 0.5, i * r * 0.45); cx.lineTo(sd * r * 1.05, i * r * 0.5 + w * r); cx.stroke();
  }
  cx.fillStyle = '#ff4f5e'; cx.beginPath(); cx.ellipse(0, r * 0.1, r * 0.72, r * 0.85, 0, 0, 7); cx.fill();
  cx.strokeStyle = '#2a1d3a'; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(0, -r * 0.6); cx.lineTo(0, r * 0.95); cx.stroke();
  cx.fillStyle = '#2a1d3a'; [[-0.35, -0.1], [0.38, 0.2], [-0.3, 0.5], [0.3, -0.25]].forEach(([x, y]) => { cx.beginPath(); cx.arc(x * r, y * r + r * 0.1, r * 0.12, 0, 7); cx.fill(); });
  cx.fillStyle = '#2a1d3a'; cx.beginPath(); cx.arc(0, -r * 0.75, r * 0.42, 0, 7); cx.fill();
  cx.fillStyle = '#fff'; for (const sd of [-1, 1]) { cx.beginPath(); cx.arc(sd * r * 0.17, -r * 0.88, r * 0.13, 0, 7); cx.fill(); }
  cx.fillStyle = '#000'; for (const sd of [-1, 1]) { cx.beginPath(); cx.arc(sd * r * 0.17, -r * 0.92, r * 0.06, 0, 7); cx.fill(); }
  cx.restore();
}
function drawPaint(s) {
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b2a63'); g.addColorStop(1, '#4a3f8f');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  // target banner
  const tc = COLORS[s.target];
  const bh = 64; cx.fillStyle = 'rgba(18,16,42,.75)'; cx.fillRect(0, 0, W, bh);
  cx.fillStyle = tc.c; cx.beginPath(); cx.arc(W / 2 - 110, bh / 2, 20 + (s.swapFlash || 0) * 10, 0, 7); cx.fill();
  cx.textAlign = 'left'; cx.font = '28px "Lilita One", sans-serif'; cx.fillStyle = '#fff';
  cx.fillText('Pop', W / 2 - 80, bh / 2 + 10); cx.fillStyle = tc.c; cx.fillText(tc.n, W / 2 - 22, bh / 2 + 10);
  if (s.swapFlash) { cx.globalAlpha = s.swapFlash * 0.3; cx.fillStyle = tc.c; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
  s.items.forEach(b => {
    const c = COLORS[b.c].c;
    cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(b.x, b.y + b.r); cx.quadraticCurveTo(b.x + 8, b.y + b.r * 1.6, b.x, b.y + b.r * 2.3); cx.stroke();
    cx.fillStyle = c; cx.beginPath(); cx.ellipse(b.x, b.y, b.r * 0.88, b.r, 0, 0, 7); cx.fill();
    cx.beginPath(); cx.moveTo(b.x - 6, b.y + b.r + 6); cx.lineTo(b.x + 6, b.y + b.r + 6); cx.lineTo(b.x, b.y + b.r - 2); cx.fill();
    cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.ellipse(b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.18, b.r * 0.3, -0.5, 0, 7); cx.fill();
  });
}
function drawBeat(s) {
  cx.fillStyle = '#161334'; cx.fillRect(0, 0, W, H);
  const y = H / 2, rx = ringX(), speed = (W - rx) / s.travel;
  // lane
  cx.fillStyle = 'rgba(155,123,255,.15)'; cx.beginPath(); cx.roundRect(0, y - 46, W, 92, 46); cx.fill();
  // beat lights
  for (let i = 0; i < 10; i++) { cx.fillStyle = `hsla(${(i * 36 + s.t * 120) % 360},90%,60%,${0.15 + (s.pulse || 0) * 0.3})`; cx.fillRect(i * W / 10 + 6, H - 40 - Math.abs(Math.sin(s.t * 6 + i)) * 50, W / 10 - 12, 60); }
  // ring
  cx.lineWidth = 8; cx.strokeStyle = '#ffc93c'; cx.beginPath(); cx.arc(rx, y, 40 + (s.pulse || 0) * 8, 0, 7); cx.stroke();
  cx.lineWidth = 3; cx.strokeStyle = 'rgba(255,201,60,.4)'; cx.beginPath(); cx.arc(rx, y, 54, 0, 7); cx.stroke();
  s.notes.forEach(n => {
    if (n.hit && n.hit !== 'miss') return;
    const x = rx + (n.t - s.t) * speed; if (x > W + 40 || x < -40) return;
    cx.globalAlpha = n.hit === 'miss' ? 0.3 : 1;
    cx.fillStyle = '#ff4fa3'; cx.beginPath(); cx.arc(x, y, 30, 0, 7); cx.fill();
    cx.fillStyle = '#fff'; cx.font = '30px sans-serif'; cx.textAlign = 'center'; cx.fillText('♪', x, y + 11);
    cx.globalAlpha = 1;
  });
  if (s.combo > 2) { cx.font = '26px "Lilita One", sans-serif'; cx.textAlign = 'center'; cx.fillStyle = '#5cf2a8'; cx.fillText(`${s.combo} in a row!`, W / 2, y - 80); }
}
addEventListener('resize', () => { if (state && cv) resize(); });
