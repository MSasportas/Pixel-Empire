// Starts the game, wires up every button, and runs the game clock.
import { STAGES, ENGINES, GENRES, THEMES, PHASES, UPGRADES, upgradeCost, matchOf, fmt } from './data.js';
import * as St from './state.js';
import { World } from './world.js';
import { sfx, unlock, isSound, isMusic, setSound, setMusic } from './audio.js';
import { playMini } from './minigames.js';
import { Tutorial, DONE } from './tutorial.js';
import { coverURL } from './art.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const coinHTML = n => `<span class="price"><span class="coin"></span>${fmt(n)}</span>`;
const wait = ms => new Promise(r => setTimeout(r, ms));

let world, tut, S = null, playing = false, inMini = false, inLaunch = false;
const G = {   // shared with the tutorial
  get S() { return St.S; }, get world() { return world; }, sfx,
  save: () => St.save(), ready: () => St.projectReady(),
  nextTip: () => setTimeout(runTips, 400), onTutorialDone: () => { renderAll(); setTimeout(runTips, 800); },
};

// ---------- boot ----------
function boot() {
  try { world = new World($('stage')); }
  catch (e) { console.error(e); $('err').hidden = false; $('title').hidden = true; return; }
  world.setStudio(1, 'Pixel Empire', 'now');
  world.setWorkers(4, 3, false);
  world.setProject({ genre: 'space', phase: 0 });
  world.idleSpin = true;
  world.onUserMove = () => tut?.event('spin');
  world.onTapWorker = tapWorker;
  world.onTapCat = () => { sfx.pop(); if (playing) toast('Meow! 🐱'); };
  tut = new Tutorial(G);
  addEventListener('pointerdown', () => unlock(), { capture: true });
  addEventListener('keydown', () => unlock(), { capture: true });
  renderSlots();
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing) tick(dt);
    world.update(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) St.save(); });
  addEventListener('pagehide', () => { if (playing) St.save(); });
  wireButtons();
  window.__game = { St, world, get tut() { return tut; }, renderAll, launchSeq: () => openLaunch() };   // handy for testing
}

// ---------- title and save slots ----------
function renderSlots() {
  const box = $('slots'); box.innerHTML = '';
  for (let i = 0; i < St.SLOTS; i++) {
    const s = St.readSlot(i);
    const row = document.createElement('div'); row.className = 'slot';
    if (s) {
      row.innerHTML = `<button class="slotMain" style="text-align:left"><b>${esc(s.studio)}</b><small>${STAGES[s.stage].name} · ${fmt(s.coins)} coins · ${s.games.length} games</small></button>
        <div style="display:flex;gap:6px;align-items:center"><button class="del" aria-label="Delete this save">Delete</button><button class="small go">Play</button></div>`;
      const play = () => { sfx.click(); startGame(s, i); };
      row.querySelector('.slotMain').onclick = play; row.querySelector('.go').onclick = play;
      row.querySelector('.del').onclick = () => confirmDelete(i, s.studio);
    } else {
      row.innerHTML = `<div><b>Empty slot ${i + 1}</b><small>Start a brand new studio</small></div><button class="small go">New game</button>`;
      row.querySelector('button').onclick = () => { sfx.click(); askName(i); };
    }
    box.appendChild(row);
  }
}
function confirmDelete(i, name) {
  openSheet('Delete this save?', `<p class="hint">"${esc(name)}" will be gone forever.</p>
    <div style="display:flex;gap:10px"><button class="small gray" id="no">Keep it</button><button class="small gold" id="yes">Delete</button></div>`, () => {
    $('no').onclick = closeSheet; $('yes').onclick = () => { St.deleteSlot(i); closeSheet(); renderSlots(); };
  });
}
function askName(i) {
  const sugs = ['Pixel Pals', 'Rocket Games', 'Dragon Byte', 'Super Fun Studio', 'Turbo Toast', 'Banana Bits'];
  openSheet('Name your studio', `<p class="hint">Every big game studio needs a name. It goes on your sign!</p>
    <div class="nameRow"><input id="nameIn" maxlength="22" value="${sugs[Math.floor(Math.random() * sugs.length)]}" aria-label="Studio name"></div>
    <div class="sugs">${sugs.map(s => `<button>${s}</button>`).join('')}</div>
    <button class="big go" id="nameGo">Start my studio!</button>`, () => {
    $('sheetBody').querySelectorAll('.sugs button').forEach(b => b.onclick = () => { sfx.soft(); $('nameIn').value = b.textContent; });
    $('nameGo').onclick = () => { sfx.click(); const n = $('nameIn').value.trim() || 'My Studio'; closeSheet(); startGame(St.freshState(n), i, true); };
  });
}

function startGame(state, slot, isNew) {
  St.setState(state, slot); S = St.S;
  $('title').hidden = true; $('hud').hidden = false; $('dock').hidden = false;
  world.idleSpin = false; world.userMoved = false;
  world.setStudio(S.stage, S.studio, 'now');
  world.setWorkers(St.workers(), S.up.gear, false);
  world.setExtras(S.up, S.games);
  world.setProject(S.project);
  playing = true;
  renderAll();
  const off = isNew ? null : St.offlineEarnings();
  if (isNew) { St.save(); setTimeout(() => tut.start(0), 700); }
  else if (S.tut < DONE) setTimeout(() => tut.resume(S.tut), 600);
  if (off) { world.hasMail = true; setTimeout(() => showMail(off), 700); }
  else setTimeout(runTips, 1500);
}

// ---------- game clock ----------
let uiT = 0, saveT = 0;
function tick(dt) {
  if (S.project && !St.projectReady() && !inMini) {
    if (St.tickProject(dt)) { sfx.build(); world.setProject(S.project); renderProject(); if (St.projectReady()) onReady(); }
  }
  const got = St.tickIncome(dt);
  if (got && Math.random() < 0.35 && world.workers.length) { const w = world.workers[Math.floor(Math.random() * world.workers.length)]; const p = w.getWorldPosition(w.position.clone().set(0, 0, 0)); p.y += 1.8; world.coinFrom(p); }
  uiT += dt; saveT += dt;
  if (uiT > 0.2) { uiT = 0; renderHud(); renderProjectBars(); }
  if (saveT > 5) { saveT = 0; St.save(); }
}
function onReady() {
  $('launchBtn').hidden = false; sfx.fanfare(); tut.event('projectReady');
  world.setProject(S.project);
}

// ---------- rendering ----------
function renderAll() { renderHud(); renderProject(); }
let shownCoins = -1;
function renderHud() {
  if (!S) return;
  const c = Math.floor(S.coins);
  if (shownCoins < 0 || Math.abs(c - shownCoins) < 3) shownCoins = c; else shownCoins += Math.ceil((c - shownCoins) * 0.35);
  $('coins').textContent = fmt(shownCoins);
  $('rate').textContent = `+${fmt(St.incomeRate())} a minute`;
  $('fans').textContent = fmt(S.fans);
  $('stageName').textContent = STAGES[S.stage].name;
  const n = St.nextStage();
  if (n) {
    const f = Math.min(1, S.fans / n.need.fans), k = Math.min(1, S.coins / n.need.coins);
    $('goalBar').style.width = Math.round(Math.min(f, k) * 100) + '%';
    $('goalText').textContent = St.canMove() ? `Tap to move to the ${n.name}!` : `Next: ${n.name} · 💖 ${fmt(S.fans)} / ${fmt(n.need.fans)}`;
    $('levelPill').classList.toggle('ready', St.canMove());
  } else { $('goalBar').style.width = '100%'; $('goalText').textContent = 'You built an EMPIRE! 👑'; $('levelPill').classList.remove('ready'); }
  const ready = St.questsReady(); $('goalBadge').hidden = !ready; $('goalBadge').textContent = ready;
  const affordable = UPGRADES.some(u => St.canBuy(u.id).ok) || St.canMove();
  $('shopBadge').hidden = !affordable;
}
function renderProject() {
  const p = S.project;
  $('makeBtn').hidden = !!p; $('project').hidden = !p; $('dock').classList.toggle('busy', !!p);
  if (!p) return;
  const g = GENRES.find(x => x.id === p.genre), t = THEMES.find(x => x.id === p.theme);
  $('projIcons').textContent = g.icon + t.icon; $('projName').textContent = p.name;
  $('projEngine').textContent = 'made with ' + ENGINES.find(e => e.id === p.engine).name;
  $('steps').innerHTML = PHASES.map((ph, i) => `<div class="step ${i > p.phase ? 'wait' : ''}" data-i="${i}">
      <span class="si">${ph.icon}</span>
      <div class="sb"><i style="background:${ph.color}"></i><span></span></div>
      ${i < p.phase ? `<span class="done">✓ ${p.scores[i]}%</span>` : i === p.phase ? `<button class="play glow" data-play="${i}">▶ Play</button>` : `<span class="done" style="color:var(--dim)">Next</span>`}
    </div>`).join('');
  $('steps').querySelectorAll('[data-play]').forEach(b => b.onclick = () => startMini(+b.dataset.play));
  $('launchBtn').hidden = !St.projectReady();
  renderProjectBars();
}
function renderProjectBars() {
  const p = S?.project; if (!p) return;
  $('steps').querySelectorAll('.step').forEach((row, i) => {
    const pct = i < p.phase ? 100 : i === p.phase ? Math.floor(p.prog * 100) : 0;
    row.querySelector('i').style.width = pct + '%';
    row.querySelector('.sb span').textContent = `${PHASES[i].name} ${i < p.phase ? 'done!' : pct + '%'}`;
  });
}

// ---------- buttons ----------
function wireButtons() {
  $('makeBtn').onclick = () => { sfx.click(); openPicker(); };
  $('launchBtn').onclick = () => { sfx.click(); openLaunch(); };
  $('shopBtn').onclick = () => { sfx.click(); openShop(); };
  $('gamesBtn').onclick = () => { sfx.click(); openGames(); };
  $('goalsBtn').onclick = () => { sfx.click(); openGoals(); };
  $('menuBtn').onclick = () => { sfx.click(); openMenu(); };
  $('levelPill').onclick = () => { sfx.click(); openMove(); };
  $('sheetClose').onclick = () => { sfx.soft(); closeSheet(); };
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && !tut.active()) closeSheet(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden && !tut.active()) closeSheet(); });
}

let sheetOnClose = null;
function openSheet(title, html, mount, onClose) {
  $('sheetTitle').textContent = title; $('sheetBody').innerHTML = html; $('sheet').hidden = false;
  $('sheet').querySelector('.sheetCard').scrollTop = 0;
  sheetOnClose = onClose || null;
  mount && mount();
}
function closeSheet() {
  if ($('sheet').hidden) return;
  $('sheet').hidden = true; const f = sheetOnClose; sheetOnClose = null; f && f();
  tut.event('closeSheet');
}

// ---------- pick an idea ----------
function openPicker() {
  if (S.project) return;
  let genre = null, theme = null;
  const eng = St.engineFor(S.stage);
  const chips = (list, all, kind) => all.map(x => {
    const locked = !list.includes(x);
    return `<button class="chip ${locked ? 'locked' : ''}" data-${kind}="${x.id}" ${locked ? 'disabled' : ''} aria-label="${x.name}${locked ? ' (locked)' : ''}"><span>${locked ? '🔒' : x.icon}</span>${x.name}<em class="tagx"></em></button>`;
  }).join('');
  openSheet('Make a new game', `<p class="hint">Pick a kind of game and what it's about.</p>
    <div class="label">1. Kind of game</div><div class="chips genreChips">${chips(St.unlockedGenres(), GENRES, 'g')}</div>
    <div class="label">2. What it's about</div><div class="chips themeChips">${chips(St.unlockedThemes(), THEMES, 't')}</div>
    <div class="ideaFoot"><div class="engine">Made with<br><b>${eng.name}</b></div><button class="big go" id="startBuild" disabled>▶ Start!</button></div>`, () => {
    const body = $('sheetBody');
    const refresh = () => {
      body.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === genre));
      body.querySelectorAll('[data-t]').forEach(b => {
        b.classList.toggle('on', b.dataset.t === theme);
        const k = genre && S.known[genre + ':' + b.dataset.t];
        const tag = b.querySelector('.tagx');
        tag.className = 'tagx'; tag.textContent = '';
        if (k === 'great') { tag.className = 'tagx tag'; tag.textContent = '💖 Great'; }
        if (k === 'bad') { tag.className = 'tagx tag meh'; tag.textContent = '😐 Meh'; }
      });
      $('startBuild').disabled = !(genre && theme);
    };
    body.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { sfx.pop(); genre = b.dataset.g; refresh(); tut.event('pickGenre'); });
    body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sfx.pop(); theme = b.dataset.t; refresh(); tut.event('pickTheme'); });
    $('startBuild').onclick = () => {
      if (!genre || !theme) return;
      sfx.go(); St.startProject(genre, theme); closeSheetQuiet();
      world.setProject(S.project); world.cheer(); renderProject(); St.save();
      toast(`Your team started making <b>${esc(S.project.name)}</b>!`);
      tut.event('startProject');
    };
  });
  tut.event('openPicker');
}
function closeSheetQuiet() { $('sheet').hidden = true; sheetOnClose = null; }

// ---------- mini-games ----------
function startMini(i) {
  const p = S.project; if (!p || p.phase !== i || inMini) return;
  sfx.click(); inMini = true;
  tut.event('miniOpen');
  playMini(PHASES[i].game, PHASES[i].name, pct => {
    inMini = false;
    const score = Math.round(45 + 55 * pct / 100);
    S.stats.minis++; St.questEvent('mini', 1); if (pct >= 90) { S.stats.perfect++; St.questEvent('perfect', 1); }
    if (S.project && S.project.phase === i) St.finishPhase(score);
    world.setProject(S.project); renderProject(); St.save();
    if (St.projectReady()) onReady();
    tut.event('miniDone');
  });
}

// ---------- launch day ----------
async function openLaunch() {
  if (!St.projectReady() || inLaunch) return;
  inLaunch = true; tut.event('launchOpen');
  const before = { stage: S.stage };
  const { game, firstMatch } = St.launch();
  St.save();
  const L = $('launch'); L.hidden = false; L.classList.remove('lit');
  $('launchCover').src = coverURL(game, 240);
  $('launchName').textContent = game.name;
  $('launchStars').innerHTML = '<i>★</i>'.repeat(5);
  $('launchReview').textContent = ''; $('launchReview').classList.remove('show');
  $('launchRewards').innerHTML = ''; $('launchNote').textContent = ''; $('launchOk').hidden = true;
  renderProject();
  sfx.drumroll(1.5); await wait(1500);
  L.classList.add('lit'); sfx.whoosh(); await wait(700);
  const stars = $('launchStars').children;
  for (let i = 0; i < game.stars; i++) { stars[i].classList.add('on'); sfx.star(i); await wait(420); }
  $('launchReview').textContent = `"${game.review}"`; $('launchReview').classList.add('show');
  if (game.stars >= 3) { sfx.fanfare(); confettiDOM(game.stars * 40); } else sfx.ching();
  await wait(500);
  const rew = [[`💖 +${fmt(game.fans)}`, 'new fans'], [coinHTML(game.coins), 'coins'], [`+${fmt(game.rate)}`, 'coins a minute, forever']];
  for (const [b, s] of rew) { const d = document.createElement('div'); d.className = 'rew'; d.innerHTML = `<b>${b}</b>${s}`; $('launchRewards').appendChild(d); sfx.coin(); await wait(260); }
  const g = GENRES.find(x => x.id === game.genre), t = THEMES.find(x => x.id === game.theme);
  if (firstMatch && game.match === 'great') $('launchNote').textContent = `New discovery: ${g.name} + ${t.name} is a GREAT idea! 💖`;
  else if (firstMatch && game.match === 'bad') $('launchNote').textContent = `${g.name} + ${t.name} did not go together so well. Try another idea next time!`;
  else if (game.stars < 3) $('launchNote').textContent = 'Tip: play the mini-games to get more stars!';
  $('launchOk').hidden = false;
  $('launchOk').onclick = () => {
    sfx.click(); L.hidden = true; inLaunch = false;
    flyCoins($('launchOk'), 10);
    world.cheer(); world.confetti(game.stars * 25); world.setProject(null); world.setExtras(S.up, S.games);
    renderAll(); St.save();
    tut.event('launchClosed');
    setTimeout(runTips, 1200);
  };
}
function confettiDOM(n) {
  const c = $('confetti'), x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const cols = ['#ff4fa3', '#38d9ff', '#5cf2a8', '#ffc93c', '#9b7bff', '#ffffff'];
  const ps = Array.from({ length: n }, () => ({ x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 900, vy: -300 - Math.random() * 700, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, c: cols[Math.floor(Math.random() * 6)], w: 6 + Math.random() * 8 }));
  let last = performance.now(), t = 0;
  const step = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    x.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.vy += 900 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.w / 3, p.w, p.w * 0.66); x.restore(); });
    if (t < 3.5 && !$('launch').hidden) requestAnimationFrame(step); else x.clearRect(0, 0, c.width, c.height);
  };
  requestAnimationFrame(step);
}

// ---------- shop ----------
function openShop() {
  const draw = () => {
    const n = St.nextStage();
    let html = '';
    if (n) {
      const ok = St.canMove();
      html += `<div class="card" style="border:3px solid ${ok ? 'var(--sun)' : 'transparent'}"><span class="ci">🏢</span><div><b>Move to the ${n.name}</b>
        <small>💖 ${fmt(S.fans)} / ${fmt(n.need.fans)} fans</small></div><button class="small ${ok ? 'gold' : 'gray'}" data-move>${ok ? 'Move!' : 'See'}</button></div>`;
    }
    html += UPGRADES.map(u => {
      const c = St.canBuy(u.id), lvl = S.up[u.id];
      let btn;
      if (c.why === 'max') btn = `<button class="small gray" disabled>Max</button>`;
      else if (c.why === 'full') btn = `<button class="small gray" disabled>No desks</button>`;
      else btn = `<button class="small ${c.ok ? 'go' : 'gray'}" data-buy="${u.id}" ${c.ok ? '' : 'disabled'}>${coinHTML(c.cost)}</button>`;
      const extra = u.id === 'hire' ? `${St.workers()} / ${St.capacity()} desks used` : `Level ${lvl} / ${u.max}`;
      return `<div class="card"><span class="ci">${u.icon}</span><div><b>${u.name}</b><small>${u.desc}</small><small class="lvl">${extra}${c.why === 'full' ? ' · move to a bigger studio for more' : ''}</small></div>${btn}</div>`;
    }).join('');
    $('sheetBody').innerHTML = `<p class="hint">You have ${coinHTML(S.coins)} to spend.</p><div class="list">${html}</div>`;
    $('sheetBody').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => doBuy(b.dataset.buy, b, draw));
    const mv = $('sheetBody').querySelector('[data-move]'); if (mv) mv.onclick = () => { sfx.click(); openMove(); };
  };
  openSheet('Shop', '', draw);
  tut.event('openShop');
}
function doBuy(id, btn, redraw) {
  if (!St.buy(id)) { sfx.wrong(); return; }
  sfx.ching();
  if (id === 'hire') { world.setWorkers(St.workers(), S.up.gear, true); world.setProject(S.project); sfx.thud(); }
  else if (id === 'gear') { world.setWorkers(St.workers(), S.up.gear, false); world.setProject(S.project); }
  world.setExtras(S.up, S.games);
  St.save(); redraw(); renderHud();
  bump($('coinPill'));
  const u = UPGRADES.find(x => x.id === id);
  toast(`${u.icon} ${id === 'hire' ? 'Welcome to the team!' : u.name + ' upgraded!'}`);
  tut.event('buy:' + id);
}

// ---------- moving to a bigger studio ----------
function openMove() {
  const n = St.nextStage();
  if (!n) return openSheet('Your Empire', `<p class="hint">You did it! You turned a tiny garage into a giant game Empire. 👑 Keep making hits and filling your trophy shelf!</p>`);
  const fOk = S.fans >= n.need.fans, cOk = S.coins >= n.need.coins;
  const next = S.stage + 1;
  const newEng = ENGINES.find(e => e.stage === next), newG = GENRES.filter(g => g.stage === next), newT = THEMES.filter(t => t.stage === next);
  const perks = [`<b>${n.desks} desks</b> for your team${n.floors > 1 ? ` on <b>${n.floors} floors</b>` : ''}`];
  if (newEng) perks.push(`New tool: <b>${newEng.name}</b> (better games, bigger rewards)`);
  if (newG.length) perks.push(`New kinds of games: <b>${newG.map(g => g.icon + ' ' + g.name).join(', ')}</b>`);
  if (newT.length) perks.push(`New ideas: <b>${newT.map(t => t.icon + ' ' + t.name).join(', ')}</b>`);
  perks.push(`Every new game earns <b>${Math.round(n.mult / STAGES[S.stage].mult)}× more</b>`);
  openSheet(`Move to the ${n.name}`, `<div class="moveBox">
    <p class="hint">A bigger place for a bigger studio!</p>
    <div class="needs"><div class="need ${fOk ? 'ok' : ''}"><b>${fOk ? '✓ ' : ''}💖 ${fmt(n.need.fans)}</b><small>fans (you have ${fmt(S.fans)})</small></div>
    <div class="need ${cOk ? 'ok' : ''}"><b>${cOk ? '✓ ' : ''}${coinHTML(n.need.coins)}</b><small>coins (you have ${fmt(S.coins)})</small></div></div>
    <div class="perks">${perks.map(p => '• ' + p).join('<br>')}</div>
    ${S.project ? '<p class="hint">Finish the game you are making first!</p>' : ''}
    <button class="big go" id="doMove" ${St.canMove() ? '' : 'disabled'}>${St.canMove() ? '🏢 Move now!' : fOk ? 'Need more coins' : 'Need more fans'}</button></div>`, () => {
    $('doMove').onclick = () => doMove();
  });
}
async function doMove() {
  if (!St.move()) return;
  closeSheetQuiet(); St.save();
  const fl = document.createElement('div'); fl.className = 'flash'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 700);
  sfx.levelup(); world.userMoved = false;
  world.setStudio(S.stage, S.studio, true);
  world.setWorkers(St.workers(), S.up.gear, false);
  world.setExtras(S.up, S.games); world.setProject(S.project);
  setTimeout(() => { world.confetti(160); world.cheer(); }, 700);
  St.refillQuests(); renderAll();
  toast(`🎉 Welcome to your new <b>${STAGES[S.stage].name}</b>!`);
  S.seen['moved' + S.stage] = false;
  setTimeout(runTips, 1800);
}

// ---------- games shelf, goals, menu ----------
function openGames() {
  if (!S.games.length) return openSheet('Your games', `<div class="empty">🎮<br>No games yet!<br>Tap <b>Make a Game</b> to make your first one.</div>`);
  const best = Math.max(...S.games.map(g => g.stars));
  const list = [...S.games].reverse().map(g => `<div class="box"><img src="${coverURL(g, 120)}" alt=""><b>${esc(g.name)}</b>${'★'.repeat(g.stars)}<br>+${fmt(g.rate)}/min</div>`).join('');
  openSheet('Your games', `<p class="hint">${S.games.length} games made · best ${'⭐'.repeat(best)} · they earn ${coinHTML(St.incomeRate())} every minute</p><div class="shelf">${list}</div>`);
}
function openGoals() {
  const draw = () => {
    const html = S.quests.map((q, i) => {
      const done = q.have >= q.need;
      return `<div class="card"><span class="ci">${q.icon}</span><div><b>${esc(q.text)}</b><div class="qbar"><i style="width:${Math.round(q.have / q.need * 100)}%"></i></div><small>${Math.floor(q.have)} / ${q.need}</small></div>
        ${done ? `<button class="small gold" data-claim="${i}">${coinHTML(q.reward)}</button>` : `<button class="small gray" disabled>${coinHTML(q.reward)}</button>`}</div>`;
    }).join('');
    $('sheetBody').innerHTML = `<p class="hint">Finish goals to win bonus coins. New goals show up right away.</p><div class="list">${html}</div>`;
    $('sheetBody').querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
      const r = St.claimQuest(+b.dataset.claim); if (!r) return;
      sfx.ching(); flyCoins(b, 8); St.save(); draw(); renderHud();
    });
  };
  openSheet('Goals', '', draw);
}
function openMenu() {
  openSheet('Menu', `<div class="menuGrid">
    <button class="small gray" id="mSound">${isSound() ? '🔊 Sounds: on' : '🔈 Sounds: off'}</button>
    <button class="small gray" id="mMusic">${isMusic() ? '🎵 Music: on' : '🎵 Music: off'}</button>
    <button class="small gray" id="mTut">🤖 Show the tutorial again</button>
    <button class="small gray" id="mFull">⛶ Full screen</button>
    <button class="small gray" id="mHome">💾 Save and go to the title screen</button>
  </div><p class="hint" style="margin-top:14px">Your studio "${esc(S.studio)}" saves by itself every few seconds.</p>`, () => {
    $('mSound').onclick = () => { setSound(!isSound()); sfx.click(); openMenu(); };
    $('mMusic').onclick = () => { setMusic(!isMusic()); sfx.click(); openMenu(); };
    $('mTut').onclick = () => { closeSheetQuiet(); S.tut = 0; tut.start(S.project ? 8 : 3); if (S.project) tut.step = 8, tut.show(); };
    $('mFull').onclick = () => { closeSheetQuiet(); try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} };
    $('mHome').onclick = () => { St.save(); closeSheetQuiet(); goTitle(); };
  });
}
function goTitle() {
  playing = false; tut.hideAll(); tut.step = DONE;
  $('hud').hidden = true; $('dock').hidden = true; $('title').hidden = false;
  world.idleSpin = true; renderSlots();
}

// ---------- coming back after time away ----------
function showMail(o) {
  const days = Math.floor(o.away / 1440), hours = Math.floor(o.away / 60), mins = Math.round(o.away);
  const when = days >= 1 ? `${days} day${days > 1 ? 's' : ''}` : hours >= 1 ? `${hours} hour${hours > 1 ? 's' : ''}` : `${mins} minutes`;
  openSheet('Welcome back! 📬', `<div class="moveBox"><p class="hint">You were away for ${when}. Your games kept selling the whole time!</p>
    <div style="font-size:64px">💌</div>
    <div class="needs"><div class="need ok"><b>${coinHTML(o.coins)}</b><small>coins earned</small></div>
    <div class="need ok"><b>💖 ${fmt(o.fans)}</b><small>new fans</small></div></div>
    <p class="hint">${o.letters} fan letter${o.letters > 1 ? 's' : ''} came in the mail: "${pick(['We love your games!', 'Make more please!', 'Your studio is the best!', 'My whole class plays your games!'])}"</p>
    <button class="big go" id="collect">Collect!</button></div>`, () => {
    $('collect').onclick = () => { St.applyOffline(o); world.hasMail = false; sfx.ching(); flyCoins($('collect'), 14); closeSheetQuiet(); St.save(); renderHud(); setTimeout(runTips, 1200); };
  }, () => { if (world.hasMail) { St.applyOffline(o); world.hasMail = false; St.save(); renderHud(); } });
}
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------- one-time tips after the tutorial ----------
function runTips() {
  if (!playing || tut.active() || tut.tip || inMini || inLaunch || !$('sheet').hidden) return;
  const tip = (key, text) => { if (S.seen[key]) return false; S.seen[key] = true; St.save(); return tut.showTip(text); };
  const n = St.nextStage();
  if (St.canMove() && tip('canMove' + S.stage, `You have enough fans and coins to move to the ${n.name}! Tap the glowing bar at the top.`)) return;
  if (S.stage > 0 && S.seen['moved' + S.stage] === false) {
    const e = ENGINES.find(x => x.stage === S.stage);
    if (tip('moved' + S.stage, `Wow, a brand new ${STAGES[S.stage].name}! ${e ? `You can now make games with ${e.name}. ` : ''}Check Make a Game for new ideas, and the Shop for more desks.`)) return;
  }
  if (S.games.length >= 3 && St.workers() >= St.capacity() && S.stage < 4 && tip('full' + S.stage, 'All your desks are full! To hire more people, grow your fans and move to a bigger studio.')) return;
  if (St.questsReady() && tip('quest1', 'You finished a goal! Tap Goals to get your bonus coins. 🎯')) return;
}

// ---------- juice: flying coins, toasts, taps ----------
function flyCoins(fromEl, n) {
  const a = fromEl.getBoundingClientRect(), b = $('coinPill').getBoundingClientRect();
  const sx = a.left + a.width / 2, sy = a.top + a.height / 2, tx = b.left + 22, ty = b.top + b.height / 2;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div'); c.className = 'flyer coin'; $('fly').appendChild(c);
    const mx = sx + (Math.random() - 0.5) * 220, my = sy - 60 - Math.random() * 120;
    const an = c.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.4)` },
      { transform: `translate(${mx}px,${my}px) scale(1.1)`, offset: 0.35 },
      { transform: `translate(${tx}px,${ty}px) scale(.7)` }], { duration: 700 + i * 45, easing: 'cubic-bezier(.5,0,.6,1)' });
    an.onfinish = () => { c.remove(); if (i % 3 === 0) sfx.coin(); bump($('coinPill')); };
  }
}
function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function floatText(x, y, txt) { const d = document.createElement('div'); d.className = 'floatTxt'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.innerHTML = txt; $('fly').appendChild(d); setTimeout(() => d.remove(), 1000); }
function toast(html) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = html; $('toasts').appendChild(d); setTimeout(() => d.remove(), 3300); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); }

const tapCool = new WeakMap();
function tapWorker(w, p) {
  if (!playing) { sfx.pop(); return; }
  const now = performance.now(); if (now - (tapCool.get(w) || 0) < 250) return; tapCool.set(w, now);
  const v = Math.max(1, STAGES[S.stage].mult + Math.round(St.incomeRate() / 30));
  S.coins += v; S.stats.taps++; St.questEvent('taps', 1);
  p.y += 1.6; world.coinFrom(p);
  const s = world.toScreen(p); floatText(s.x, s.y - 20, `+${fmt(v)}`);
  sfx.coin(); renderHud(); bump($('coinPill'));
  tut.event('tapWorker');
}

boot();
