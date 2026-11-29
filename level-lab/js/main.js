// Level Lab: the game. Build levels, robots test them, earn fans.
import { W, H, TOOLS, THEMES, TESTERS, QUESTS, CAUSES, CHALLENGE, MAX_LEVELS, RUN_TIME, starterLevel } from './data.js';
import { Sim, scoreRun } from './sim.js';
import { World } from './world.js';
import { initAudio, sfx, setMuted, isMuted, music } from './audio.js';
import { Tutorial } from './tutorial.js';

const $ = s => document.querySelector(s);
const STAR = '<svg class="star" viewBox="0 0 24 24"><path fill="#ffd21a" stroke="#a86f00" stroke-width="1.2" d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.3l6.6-.8z"/></svg>';
const SAVE_KEY = 'levellab_save_v1';

// ---------------- save ----------------
function newSave() {
  const lv = starterLevel();
  return { v: 1, levels: [lv], cur: lv.id, bonus: 0, fair: 0, quests: {}, tutDone: false, muted: false, seen: [], newTools: [] };
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1 && s.levels?.length) return s; } catch (e) { }
  return null;
}
let saveT = 0;
function save(now = false) {
  clearTimeout(saveT);
  const go = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } };
  if (now) go(); else saveT = setTimeout(go, 300);
}
let S = load() || newSave();
const level = () => S.levels.find(l => l.id === S.cur) || S.levels[0];
const fans = () => S.levels.reduce((a, l) => a + (l.best || 0), 0) + (S.bonus || 0);
const has = (item) => fans() >= item.fans;
const testerIds = () => TESTERS.filter(has).map(t => t.id);
setMuted(!!S.muted);

// everything that can be unlocked, in order
const UNLOCKS = [
  ...TOOLS.filter(t => t.fans > 0).map(t => ({ kind: 'tool', id: t.id, name: t.name, fans: t.fans, tip: t.tip })),
  ...THEMES.filter(t => t.fans > 0).map(t => ({ kind: 'theme', id: t.id, name: t.name, fans: t.fans, tip: 'A new world for your levels' })),
  ...TESTERS.filter(t => t.fans > 0).map(t => ({ kind: 'tester', id: t.id, name: t.name, fans: t.fans, tip: 'New tester! ' + t.style })),
].sort((a, b) => a.fans - b.fans);
if (!S.seen.length) S.seen = UNLOCKS.filter(has).map(u => u.kind + u.id);

// ---------------- world ----------------
const world = new World($('#c'));
const theme = () => THEMES.find(t => t.id === level().theme) || THEMES[0];
world.setTheme(THEMES[0]);
let icons = {};
function makeIcons() {
  icons = world.renderIcons(theme(), [...TOOLS.filter(t => t.id !== 'erase').map(t => t.id), ...TESTERS.map(t => 'robot:' + t.id), 'robot:cog']);
  icons.erase = eraserIcon();
}
function eraserIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.translate(64, 64); x.rotate(-0.6);
  x.fillStyle = '#ff7eb6'; x.beginPath(); x.roundRect(-38, -20, 50, 40, 8); x.fill();
  x.fillStyle = '#e8ecf4'; x.beginPath(); x.roundRect(8, -20, 30, 40, 8); x.fill();
  x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-32, -15, 40, 6);
  return c.toDataURL();
}
makeIcons();

let mode = 'title';   // title | build | run | results
let tool = 'block';
let sim = null, endTimer = 0, speed = 1;
let undoStack = [];
function portraitTip() { if (window.innerHeight > window.innerWidth * 1.2) setTimeout(() => toast('Tip: turn your phone sideways for a bigger lab!', 3500), 2500); }
const tut = new Tutorial({ world, getLevel: level, onDone: () => { S.tutDone = true; save(); showUnlocks(); portraitTip(); }, icons: () => icons });

// ---------------- UI building ----------------
function renderTools() {
  const box = $('#tools'); box.innerHTML = '';
  for (const t of TOOLS) {
    const b = document.createElement('button');
    const locked = !has(t);
    b.className = 'tool' + (tool === t.id ? ' sel' : '') + (locked ? ' locked' : '') + (S.newTools.includes(t.id) ? ' new' : '');
    b.dataset.tool = t.id; b.title = t.tip;
    b.innerHTML = `<img alt="" src="${icons[t.id]}"><span>${t.name}</span>` + (locked ? `<span class="lock">${STAR.replace('class="star"', 'class="star" style="width:10px;height:10px"')}${t.fans}</span>` : '');
    b.onclick = () => {
      sfx.click();
      if (locked) { toast(`Get ${t.fans} fans to unlock ${t.name}!`); return; }
      tool = t.id; S.newTools = S.newTools.filter(x => x !== t.id);
      renderTools(); tut.fire('tool', t.id);
      if (window.innerWidth > 640 && !tut.active) toast(t.tip, 1400);
    };
    box.appendChild(b);
  }
}
function renderTesters(sim) {
  const box = $('#testers'); box.innerHTML = '';
  const list = sim ? sim.robots.map(r => ({ def: r.def, r })) : TESTERS.map(def => ({ def }));
  for (const { def, r } of list) {
    const locked = !has(def);
    if (sim && locked) continue;
    const d = document.createElement('button');
    d.className = 'tester' + (locked ? ' locked' : '');
    d.dataset.id = def.id;
    d.innerHTML = `<img alt="" src="${icons['robot:' + def.id]}"><span>${locked ? '?' : def.name}</span><span class="st"></span>`;
    d.onclick = () => { sfx.click(); showTester(def); };
    box.appendChild(d);
  }
  layout();
}
function setTesterStatus(r, state) {
  const d = document.querySelector(`.tester[data-id="${r.id}"]`); if (!d) return;
  d.classList.remove('won', 'dead', 'gaveup'); d.classList.add(state, 'pop');
  d.querySelector('.st').textContent = state === 'won' ? '✓' : '✕';
}
function renderFans(bump = false) {
  const f = fans();
  $('#fan-num').textContent = f;
  const next = UNLOCKS.find(u => u.fans > f);
  const prev = [...UNLOCKS].reverse().find(u => u.fans <= f);
  const from = prev ? prev.fans : 0;
  if (next) { $('#fan-next').textContent = `Next: ${next.name} at ${next.fans}`; $('#fan-bar').style.width = Math.min(100, (f - from) / (next.fans - from) * 100) + '%'; }
  else { $('#fan-next').textContent = 'Everything unlocked!'; $('#fan-bar').style.width = '100%'; }
  if (bump) { const el = $('#fans'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}
function renderSound() {
  $('#sound-btn').innerHTML = isMuted()
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
}
function renderAll() {
  $('#lvl-name').textContent = level().name;
  renderTools(); renderTesters(null); renderFans(); renderSound();
  $('#undo').disabled = !undoStack.length;
}
function layout() {
  const top = $('#top'), tr = $('#testers'), bot = $('#bottom');
  const tb = top.getBoundingClientRect().bottom;
  tr.style.top = (tb + 2) + 'px';
  const trb = tr.classList.contains('hidden') ? tb : tr.getBoundingClientRect().bottom;
  const bh = mode === 'run' ? 80 : (bot.classList.contains('hidden') ? 20 : window.innerHeight - bot.getBoundingClientRect().top);
  world.setInsets(mode === 'title' ? 0 : trb + 6, mode === 'title' ? 0 : bh + 6);
}
window.addEventListener('resize', () => setTimeout(layout, 50));

function showUI(m) {
  mode = m;
  const build = m === 'build', run = m === 'run';
  $('#top').classList.toggle('hidden', m === 'title');
  $('#testers').classList.toggle('hidden', m === 'title');
  $('#bottom').classList.toggle('hidden', !build && m !== 'results');
  $('#runbar').classList.toggle('hidden', !run);
  $('#title').classList.toggle('hidden', m !== 'title');
  layout();
}

// ---------------- toasts, bubbles, floating text ----------------
function toast(text, ms = 2200) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = text;
  $('#toast').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
}
const bubbles = new Map();
function bubble(r, text) {
  const old = bubbles.get(r); if (old) old.el.remove();
  const el = document.createElement('div'); el.className = 'bubble';
  el.innerHTML = `<b style="--c:#${r.def.color.toString(16).padStart(6, '0')}">${r.def.name}:</b> ${text}`;
  $('#bubbles').appendChild(el);
  bubbles.set(r, { el, t: 0 });
  sfx.say();
}
function floatText(x, y, text, color) {
  const [sx, sy] = world.toScreen(x, y);
  const el = document.createElement('div'); el.className = 'float'; el.style.left = sx + 'px'; el.style.top = sy + 'px'; el.style.color = color; el.textContent = text;
  $('#bubbles').appendChild(el); setTimeout(() => el.remove(), 1300);
}
function updateBubbles(dt) {
  for (const [r, b] of bubbles) {
    b.t += dt;
    const [sx, sy] = world.toScreen(r.x, r.y + 1.25);
    b.el.style.left = sx + 'px'; b.el.style.top = sy + 'px';
    if (b.t > 1.7 && !b.el.classList.contains('out')) b.el.classList.add('out');
    if (b.t > 2.1) { b.el.remove(); bubbles.delete(r); }
  }
}
function clearBubbles() { for (const b of bubbles.values()) b.el.remove(); bubbles.clear(); }

// ---------------- modals ----------------
function modal(html, cls = '') {
  const root = $('#modal-root');
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card ${cls}">${html}</div>`;
  root.appendChild(m);
  m.close = () => m.remove();
  return m;
}
function closeModals() { $('#modal-root').innerHTML = ''; }

function showTester(def) {
  const locked = !has(def);
  const m = modal(`<div class="unlock-card"><img alt="" src="${icons['robot:' + def.id]}"><h2>${locked ? 'Secret tester' : def.name}</h2>
    <p>${locked ? `Get ${def.fans} fans to meet this tester!` : def.style}</p>
    ${locked ? '' : `<p><b style="color:#fff">Says:</b> "${def.say.start[0]}"</p>`}
    <div class="btns"><button class="btn go" data-x>OK</button></div></div>`);
  m.querySelector('[data-x]').onclick = () => { sfx.click(); m.close(); tut.fire('closeInfo'); };
}

// ---------------- building ----------------
let painting = false, strokeErase = false, lastCell = null;
const canvas = $('#c');
function cellKey(c) { return c[0] + ',' + c[1]; }
function pushUndo() {
  const l = level();
  undoStack.push(JSON.stringify({ grid: l.grid, start: l.start, goal: l.goal }));
  if (undoStack.length > 40) undoStack.shift();
  $('#undo').disabled = false;
}
function undo() {
  if (!undoStack.length || mode !== 'build') return;
  const l = level(); const u = JSON.parse(undoStack.pop());
  l.grid = u.grid; l.start = u.start; l.goal = u.goal;
  world.buildLevel(l); sfx.erase(); save();
  $('#undo').disabled = !undoStack.length;
}
function sameCell(a, b) { return a && b && a[0] === b[0] && a[1] === b[1]; }
function applyTool(c, first) {
  const l = level(), k = cellKey(c), cur = l.grid[k];
  const onStart = sameCell(c, l.start), onGoal = sameCell(c, l.goal);
  if (tool === 'start' || tool === 'goal') {
    const other = tool === 'start' ? l.goal : l.start;
    if (sameCell(c, other) || sameCell(c, l[tool])) return false;
    l[tool] = [c[0], c[1]];
    if (cur) { delete l.grid[k]; world.removeTile(k, c[0], c[1]); }
    world.setMarker(tool, c); sfx.place();
    return true;
  }
  if (tool === 'erase') {
    if (!cur) return false;
    delete l.grid[k]; world.removeTile(k, c[0], c[1]); sfx.erase();
    return true;
  }
  if (onStart || onGoal) { if (first) toast(onStart ? 'That is where robots start. Move it with the Start tool.' : 'That is the goal. Move it with the Goal tool.', 1800); return false; }
  if (first) strokeErase = cur === tool;
  if (strokeErase) {
    if (cur !== tool) return false;
    delete l.grid[k]; world.removeTile(k, c[0], c[1]); sfx.erase(); return true;
  }
  if (cur === tool) return false;
  if (tool === 'boss') {
    for (const kk in l.grid) if (l.grid[kk] === 'boss') { const [bx, by] = kk.split(',').map(Number); delete l.grid[kk]; world.removeTile(kk, bx, by); }
  }
  l.grid[k] = tool; world.addTile(k, tool, c[0], c[1]); sfx.place();
  return true;
}
function ghostColor() { return tool === 'erase' ? 0xff4a5e : tool === 'start' ? 0x3dff8a : tool === 'goal' ? 0xffd21a : 0xffffff; }
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'build') return;
  const c = world.pick(e.clientX, e.clientY);
  if (!c || !tut.cellOk(c)) return;
  canvas.setPointerCapture?.(e.pointerId);
  painting = true; lastCell = c;
  pushUndo();
  const changed = applyTool(c, true);
  if (!changed) undoStack.pop(), $('#undo').disabled = !undoStack.length;
  else { save(); tut.fire('edit', c); }
});
canvas.addEventListener('pointermove', e => {
  if (mode !== 'build') { world.showGhost(null); return; }
  const c = world.pick(e.clientX, e.clientY);
  world.showGhost(e.pointerType === 'mouse' ? c : null, ghostColor());
  if (!painting || !c || sameCell(c, lastCell)) return;
  lastCell = c;
  if (tool === 'start' || tool === 'goal' || tool === 'boss') { if (!tut.cellOk(c)) return; if (applyTool(c, false)) { save(); tut.fire('edit', c); } return; }
  if (!tut.cellOk(c)) return;
  if (applyTool(c, false)) { save(); tut.fire('edit', c); }
});
const endPaint = () => { painting = false; lastCell = null; };
canvas.addEventListener('pointerup', endPaint);
canvas.addEventListener('pointercancel', endPaint);
canvas.addEventListener('pointerleave', () => world.showGhost(null));
$('#undo').onclick = () => { sfx.click(); undo(); };

// ---------------- testing ----------------
function startRun() {
  if (mode !== 'build') return;
  initAudio();
  closeModals(); clearBubbles();
  sim = new Sim(level(), testerIds());
  world.startRun(sim);
  endTimer = 0;
  showUI('run');
  renderTesters(sim);
  sfx.start(); music(true);
  tut.fire('runStart');
}
function stopRun(toBuild = true) {
  if (sim) world.endRun();
  sim = null; music(false); clearBubbles();
  if (toBuild) { showUI('build'); renderTesters(null); }
}
$('#play').onclick = () => { sfx.click(); startRun(); };
$('#stop-btn').onclick = () => { sfx.click(); stopRun(); tut.fire('stop'); };
$('#speed-btn').onclick = () => { speed = speed === 1 ? 2.2 : 1; $('#speed-btn').classList.toggle('on', speed > 1); $('#speed-btn').textContent = speed > 1 ? 'Fast!' : 'Fast'; sfx.click(); };

function handleSimEvent(e) {
  const r = e.r;
  switch (e.type) {
    case 'say': bubble(r, e.text); break;
    case 'jump': sfx.jump(r.def.id === 'tank' ? 0.7 : 1); break;
    case 'land': sfx.land(); break;
    case 'spring': sfx.spring(); break;
    case 'die':
      if (e.cause === 'pit') sfx.fall(); else if (e.cause === 'laser') sfx.zap(); else sfx.die();
      setTesterStatus(r, 'dead');
      floatText(r.x, r.y + 1.6, e.cause === 'pit' ? 'Aaah!' : 'BONK!', '#ff4a5e');
      // other robots react
      for (const o of sim.robots) if (o !== r && o.state === 'run' && Math.abs(o.x - r.x) < 4 && Math.random() < 0.5) setTimeout(() => o.state === 'run' && bubble(o, ['Yikes!', 'Noooo!', 'Whoa!', 'Poor ' + r.def.name + '!'][Math.floor(Math.random() * 4)]), 350);
      break;
    case 'win': sfx.win(); setTesterStatus(r, 'won'); floatText(r.x, r.y + 1.6, 'MADE IT!', '#3dff8a'); break;
    case 'giveup': sfx.sad(); setTesterStatus(r, 'gaveup'); break;
    case 'stomp': sfx.stomp(); floatText(e.e.x, e.e.y + 1, 'STOMP!', '#b48cff'); break;
    case 'armor': sfx.armor(); break;
    case 'crumbleFall': sfx.crumble(); break;
    case 'bossHop': break;
    case 'bossLand': sfx.boss(); break;
    case 'bossHit': sfx.stomp(); floatText(e.e.x, e.e.y + 2, 'POW!', '#ffd21a'); break;
    case 'bossDie': sfx.bossDie(); floatText(e.e.x, e.e.y + 2, 'BOSS DEFEATED!', '#ffd21a'); break;
    case 'jet': sfx.jump(1.6); break;
  }
}

const VERDICT = {
  easy: { text: 'TOO EASY!', color: '#4aa8ff', sub: 'Everyone made it. Add more danger for more fans!' },
  fair: { text: 'TOUGH BUT FAIR!', color: '#3dff8a', sub: 'Some won, some lost. Fans love this!' },
  tough: { text: 'SUPER TOUGH!', color: '#ff9a2a', sub: 'Only a few made it. Fans still like it!' },
  impossible: { text: 'IMPOSSIBLE!', color: '#ff4a5e', sub: 'Nobody made it. Make it a little easier.' },
};

function finishRun() {
  const res = sim.results();
  const l = level();
  const sc = scoreRun(res, l, CHALLENGE);
  const before = fans();
  const gain = Math.max(0, sc.fans - (l.best || 0));
  l.best = Math.max(l.best || 0, sc.fans);
  l.tested = true; l.lastVerdict = sc.verdict;
  if (sc.verdict === 'fair' || sc.verdict === 'tough') S.fair = (S.fair || 0) + 1;
  const questsDone = checkQuests(res, sc, l);
  save(true);
  mode = 'results';
  $('#runbar').classList.add('hidden');
  music(false);
  const v = VERDICT[sc.verdict];
  const fail = 1 - sc.ratio;
  const rows = res.robots.map((x, i) => {
    const def = TESTERS.find(t => t.id === x.id);
    const won = x.state === 'won';
    return `<div class="rrow ${won ? 'won' : 'lost'}" style="animation-delay:${0.15 + i * 0.08}s"><img alt="" src="${icons['robot:' + x.id]}"><b>${def.name}</b><span>${won ? 'Made it!' : CAUSES[x.cause] || 'Did not make it'}</span></div>`;
  }).join('');
  const m = modal(`
    <div id="res-verdict" style="color:${v.color}">${v.text}</div>
    <p id="res-sub">${res.wins} of ${res.total} robots made it. ${v.sub}</p>
    <div class="meter" aria-label="How hard"><div class="pin" style="left:0%"></div><div class="lbls"><span>Too easy</span><span>Fair</span><span>Tough</span><span>Impossible</span></div></div>
    <div id="res-rows">${rows}</div>
    <div id="res-fans"><div class="big">${STAR}<span id="res-gain">+0</span></div>
      <small>${gain > 0 ? `New best for this level: ${l.best} ${l.best === 1 ? 'fan' : 'fans'}` : sc.fans > 0 ? `Your best here is ${l.best} ${l.best === 1 ? 'fan' : 'fans'}. Make it harder (but fair) to earn more!` : 'No fans this time.'}</small></div>
    <div class="btns"><button class="btn" id="res-again">Test again</button><button class="btn go" id="res-tweak">Tweak it</button></div>`);
  requestAnimationFrame(() => { const pin = m.querySelector('.pin'); if (pin) pin.style.left = (sc.verdict === 'easy' ? 6 : sc.verdict === 'impossible' ? 96 : 14 + fail * 78 * 0.98) + '%'; });
  if (sc.verdict === 'impossible') sfx.sad(); else sfx.fanfare();
  // count up the fans
  let shown = 0; const el = m.querySelector('#res-gain');
  const tick = setInterval(() => { if (shown >= gain) { clearInterval(tick); return; } shown++; el.textContent = '+' + shown; if (shown % 2) sfx.fans(); }, Math.max(30, 600 / Math.max(1, gain)));
  if (gain === 0) el.textContent = '+0';
  renderFans(gain > 0);
  questsDone.forEach((q, i) => setTimeout(() => { toast(`Fan request done! ${q.text}. <span style="color:var(--gold)">+${q.fans} fans</span>`, 3200); sfx.unlock(); renderFans(true); }, 900 + i * 900));
  m.querySelector('#res-tweak').onclick = () => { sfx.click(); m.close(); stopRun(); renderAll(); tut.fire('tweak'); showUnlocks(); };
  m.querySelector('#res-again').onclick = () => { sfx.click(); m.close(); stopRun(); renderAll(); startRun(); };
  // remember new unlocks for later
  const after = fans();
  for (const u of UNLOCKS) if (u.fans > before && u.fans <= after && u.kind === 'tool') S.newTools.push(u.id);
  tut.fire('results', sc);
}

function checkQuests(res, sc, l) {
  const done = [];
  const count = t => Object.values(l.grid).filter(x => x === t).length;
  const fair = sc.verdict === 'fair' || sc.verdict === 'tough';
  const tests = {
    q_one: () => res.wins === 1,
    q_fair3: () => S.fair >= 3,
    q_springs: () => count('spring') >= 3 && res.wins > 0,
    q_stomp: () => res.stats.stomps > 0,
    q_levels: () => S.levels.filter(x => x.tested).length >= 3,
    q_crumble: () => res.stats.crumbleFell,
    q_theme: () => l.theme !== 'neon',
    q_laserwait: () => res.robots.some(x => x.waited && x.state === 'won') && Object.values(l.grid).includes('laser'),
    q_bossbeat: () => res.stats.bossBeaten,
    q_all6: () => res.total >= 6 && fair,
  };
  for (const q of activeQuests()) if (tests[q.id] && tests[q.id]()) { S.quests[q.id] = true; S.bonus += q.fans; done.push(q); }
  return done;
}
function questOpen(q) {
  if (S.quests[q.id]) return false;
  if (q.needs && !has(TOOLS.find(t => t.id === q.needs))) return false;
  if (q.needsTheme && !THEMES.some(t => t.fans > 0 && has(t))) return false;
  if (q.needsTester && !has(TESTERS.find(t => t.id === q.needsTester))) return false;
  return true;
}
function activeQuests() { return QUESTS.filter(questOpen).slice(0, 3); }

// new things unlocked -> show them one by one
function showUnlocks() {
  if (tut.active || mode === 'run' || $('#modal-root').children.length) return;
  const u = UNLOCKS.find(x => has(x) && !S.seen.includes(x.kind + x.id));
  if (!u) return;
  S.seen.push(u.kind + u.id); save();
  let pic = '';
  if (u.kind === 'tool') pic = `<img alt="" src="${icons[u.id]}">`;
  else if (u.kind === 'tester') pic = `<img alt="" src="${icons['robot:' + u.id]}">`;
  else { const th = THEMES.find(t => t.id === u.id); pic = `<div class="swatch" style="background:linear-gradient(160deg, #${th.skyTop.toString(16).padStart(6, '0')}, #${th.skyBot.toString(16).padStart(6, '0')}); box-shadow: inset 0 -26px 0 #${th.block.toString(16).padStart(6, '0')}, inset 0 -32px 0 #${th.cap.toString(16).padStart(6, '0')}"></div>`; }
  const m = modal(`<div class="unlock-card"><span class="new-tag">NEW!</span>${pic}<h2>${u.name}</h2><p>${u.tip}</p>
    <div class="btns"><button class="btn gold" data-x>${u.kind === 'theme' ? 'Try it in Levels' : 'Cool!'}</button></div></div>`);
  sfx.unlock();
  m.querySelector('[data-x]').onclick = () => { sfx.click(); m.close(); if (u.kind === 'tool') { tool = u.id; S.newTools = S.newTools.filter(x => x !== u.id); } renderAll(); showUnlocks(); };
}

// ---------------- levels menu ----------------
function miniMap(l) {
  const c = document.createElement('canvas'); c.width = W * 6; c.height = H * 6;
  const x = c.getContext('2d'); const th = THEMES.find(t => t.id === l.theme) || THEMES[0];
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, hex(th.skyTop)); g.addColorStop(1, hex(th.skyBot)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  const colors = { block: hex(th.cap), spike: '#ff4a5e', spring: '#ffd21a', crumble: '#b08a60', laser: '#ff3050', saw: '#d9dde8', walker: '#8a3cff', boss: '#d8253a' };
  for (const k in l.grid) { const [gx, gy] = k.split(',').map(Number); x.fillStyle = colors[l.grid[k]] || '#fff'; x.fillRect(gx * 6, (H - 1 - gy) * 6, 6, 6); }
  x.fillStyle = '#3dff8a'; x.fillRect(l.start[0] * 6 + 1, (H - 1 - l.start[1]) * 6 + 1, 4, 4);
  x.fillStyle = '#ffd21a'; x.fillRect(l.goal[0] * 6 + 1, (H - 1 - l.goal[1]) * 6, 4, 6);
  return c;
}
function loadLevel(id) {
  S.cur = id; undoStack = []; save();
  const l = level();
  world.setTheme(theme()); world.buildLevel(l);
  renderAll();
}
function openMenu(tab = 'levels') {
  if (mode !== 'build') return;
  closeModals();
  const l = level();
  const m = modal(`<h2>Level Lab</h2>
    <div class="tabs"><button data-tab="levels">Levels</button><button data-tab="world">World</button><button data-tab="requests">Fan requests</button><button data-tab="more">More</button></div>
    <div id="tab-body"></div>
    <div class="btns"><button class="btn go" data-x>Back to building</button></div>`);
  m.querySelector('[data-x]').onclick = () => { sfx.click(); m.close(); renderAll(); };
  const body = m.querySelector('#tab-body');
  const show = t => {
    m.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    body.innerHTML = '';
    if (t === 'levels') {
      body.innerHTML = `<div class="field"><input id="lvl-input" maxlength="24" value="${l.name.replace(/"/g, '&quot;')}" aria-label="Level name"><button class="btn" id="rename">Rename</button></div><div class="lvls"></div>`;
      const grid = body.querySelector('.lvls');
      for (const lv of S.levels) {
        const b = document.createElement('button'); b.className = 'lvl' + (lv.id === S.cur ? ' cur' : '');
        b.appendChild(miniMap(lv));
        b.insertAdjacentHTML('beforeend', `<b>${lv.name.replace(/</g, '&lt;')}</b><small>${STAR}${lv.best || 0} fans</small>`);
        b.onclick = () => { sfx.click(); loadLevel(lv.id); m.close(); };
        grid.appendChild(b);
      }
      if (S.levels.length < MAX_LEVELS) {
        const nb = document.createElement('button'); nb.className = 'lvl new'; nb.textContent = '+ New level';
        nb.onclick = () => { sfx.place(); const nl = starterLevel('Level ' + (S.levels.length + 1)); nl.theme = level().theme; S.levels.push(nl); loadLevel(nl.id); m.close(); toast('New level! Start building.'); };
        grid.appendChild(nb);
      }
      body.querySelector('#rename').onclick = () => { const v = body.querySelector('#lvl-input').value.trim().slice(0, 24); if (v) { l.name = v; save(); renderAll(); toast('Renamed!'); show('levels'); } };
      body.querySelector('#lvl-input').addEventListener('keydown', e => { if (e.key === 'Enter') body.querySelector('#rename').click(); });
    } else if (t === 'world') {
      body.innerHTML = `<p>Pick a world for <b style="color:#fff">${l.name.replace(/</g, '&lt;')}</b>.</p><div class="themes"></div>`;
      const box = body.querySelector('.themes');
      for (const th of THEMES) {
        const locked = !has(th);
        const b = document.createElement('button');
        b.className = 'theme' + (th.id === l.theme ? ' cur' : '') + (locked ? ' locked' : '');
        b.style.background = `linear-gradient(160deg, #${th.skyTop.toString(16).padStart(6, '0')}, #${th.skyBot.toString(16).padStart(6, '0')})`;
        b.innerHTML = `${th.name}<small>${locked ? `Unlocks at ${th.fans} fans` : th.id === l.theme ? 'Using now' : 'Tap to use'}</small>`;
        b.onclick = () => { if (locked) { toast(`Get ${th.fans} fans to unlock ${th.name}!`); return; } sfx.place(); l.theme = th.id; save(); world.setTheme(th); world.buildLevel(l); makeIcons(); renderAll(); show('world'); };
        box.appendChild(b);
      }
    } else if (t === 'requests') {
      const act = activeQuests();
      body.innerHTML = `<p>Your fans are asking for these. Do them for bonus fans!</p><div class="quests">${act.map(q => `<div class="quest"><span>${q.text}${q.count ? ` (${Math.min(S.fair || 0, q.count)}/${q.count})` : ''}</span><span class="q-fans">+${q.fans}${STAR}</span></div>`).join('') || '<p>You did every request. Wow!</p>'}</div>
        ${Object.keys(S.quests).length ? `<div class="section-title">Done</div><div class="quests">${QUESTS.filter(q => S.quests[q.id]).map(q => `<div class="quest done"><span>${q.text}</span><span class="q-fans">+${q.fans}</span></div>`).join('')}</div>` : ''}`;
    } else {
      body.innerHTML = `<div class="btns" style="flex-direction:column">
        <button class="btn" id="m-tut">Play the tutorial again</button>
        <button class="btn" id="m-clear">Clear this level</button>
        <button class="btn danger" id="m-del">${S.levels.length > 1 ? 'Delete this level' : 'Reset this level'}</button></div>
        <p>Your game saves by itself on this device.</p>`;
      body.querySelector('#m-tut').onclick = () => { m.close(); startTutorial(); };
      body.querySelector('#m-clear').onclick = function () {
        if (!this.dataset.sure) { this.dataset.sure = 1; this.textContent = 'Tap again to clear it'; return; }
        pushUndo(); l.grid = {}; for (let x = 0; x < W; x++) l.grid[x + ',0'] = 'block'; save(); world.buildLevel(l); m.close(); toast('Cleared. Undo brings it back.');
      };
      body.querySelector('#m-del').onclick = function () {
        if (!this.dataset.sure) { this.dataset.sure = 1; this.textContent = 'Tap again to be sure'; return; }
        if (S.levels.length > 1) { S.levels = S.levels.filter(x => x.id !== l.id); loadLevel(S.levels[0].id); }
        else { const nl = starterLevel(l.name); S.levels = [nl]; loadLevel(nl.id); }
        m.close(); toast('Done.');
      };
    }
  };
  m.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx.click(); show(b.dataset.tab); });
  show(tab);
}
$('#menu-btn').onclick = () => { sfx.click(); openMenu(); };
$('#sound-btn').onclick = () => { initAudio(); setMuted(!isMuted()); S.muted = isMuted(); save(); renderSound(); sfx.click(); };

// ---------------- tutorial ----------------
function startTutorial() {
  // a fresh level just for learning
  let l = S.levels.find(x => x.name === 'Tutorial Level' && !x.tested);
  if (!l) {
    l = starterLevel('Tutorial Level');
    if (S.levels.length >= MAX_LEVELS) S.levels.pop();
    S.levels.push(l);
  }
  l.grid = starterLevel().grid; l.start = [1, 1]; l.goal = [18, 1]; l.theme = 'neon';
  loadLevel(l.id);
  tool = 'block'; renderTools();
  showUI('build');
  tut.start();
}

// ---------------- title screen with robots running behind it ----------------
const DEMO = (() => {
  const l = starterLevel('Demo'); const g = l.grid;
  for (const x of [6, 7, 13]) delete g[x + ',0'];
  g['4,1'] = 'spike'; g['10,1'] = 'block'; g['11,1'] = 'block'; g['11,2'] = 'block'; g['9,1'] = 'spring';
  g['15,1'] = 'walker'; g['12,3'] = 'block'; g['13,3'] = 'block'; g['17,1'] = 'laser'; g['17,2'] = 'laser';
  for (let y = 1; y < 6; y++) g['0,' + y] = 'block';
  g['16,4'] = 'saw';
  return l;
})();
let demoSim = null;
function startDemo() {
  world.setTheme(THEMES[0]); world.buildLevel(DEMO);
  demoSim = new Sim(DEMO, TESTERS.map(t => t.id));
  world.startRun(demoSim);
}
$('#title-play').onclick = () => {
  initAudio(); sfx.start();
  if (demoSim) { world.endRun(); demoSim = null; }
  clearBubbles();
  world.setTheme(theme()); world.buildLevel(level());
  showUI('build');
  renderAll();
  if (!S.tutDone) startTutorial();
  else { toast('Welcome back! Your levels are saved.'); setTimeout(showUnlocks, 600); }
  if (S.tutDone) portraitTip();
};
if (S.tutDone) $('#title-play').textContent = 'Keep building';

// ---------------- main loop ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'title' && demoSim) {
    demoSim.update(dt);
    for (const e of demoSim.events) { world.onEvent(e); if (e.type === 'say' && Math.random() < 0.6) { const b = bubbles.get(e.r); if (!b) bubble(e.r, e.text); } }
    demoSim.events.length = 0;
    if (demoSim.done) { world.endRun(); clearBubbles(); demoSim = new Sim(DEMO, TESTERS.map(t => t.id)); world.startRun(demoSim); }
  }
  if (mode === 'run' && sim) {
    sim.update(dt * speed);
    for (const e of sim.events) { world.onEvent(e); handleSimEvent(e); }
    sim.events.length = 0;
    $('#timer').textContent = '0:' + String(Math.max(0, Math.ceil(RUN_TIME - sim.t))).padStart(2, '0');
    if (sim.done) { endTimer += dt; if (endTimer > 1.3) finishRun(); }
  }
  updateBubbles(dt);
  world.update(dt * (mode === 'run' ? speed : 1), mode === 'run' || mode === 'results' ? 'run' : mode);
  tut.update(dt);
  requestAnimationFrame(frame);
}

// keyboard helpers for computer players
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  else if (e.key === ' ' && mode === 'build' && !tut.active) { e.preventDefault(); startRun(); }
  else if (e.key === 'Escape' && mode === 'run' && !tut.active) stopRun();
});

renderAll();
showUI('title');
startDemo();
requestAnimationFrame(frame);
document.fonts?.ready?.then(layout);

// for testing
window.__ll = { get S() { return S; }, get mode() { return mode; }, get sim() { return sim; }, world, startRun, tut, level, fans };
