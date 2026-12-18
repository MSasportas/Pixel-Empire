// Starts the game and runs everything: lobby, games, practice and the tutorial.
import * as THREE from 'three';
import { World } from './world.js';
import { Match } from './match.js';
import { S, load, save, arena, arenaIndex, heroStats, finishMatch, roadClaimable } from './state.js';
import { ARENAS, HEROES, RIVAL_TEAMS, PITCHER_NAMES, TIMING, PITCHES } from './data.js';
import { initAudio, setSound, sfx, roar, crowd } from './audio.js';
import { makePortraits } from './portraits.js';
import * as UI from './ui.js';
import { loadPlayerModel } from './players.js';
import { loadRig } from './rig.js';
import { loadBatModel } from './characters.js';
const { $ } = UI;

load();
setSound(S.data.sound);
try { await Promise.all([loadPlayerModel(), loadBatModel().catch(e => console.warn(e)), loadRig('ace').catch(e => console.warn('ace', e)), loadRig('ray').catch(e => console.warn('ray', e))]); } catch (e) { console.error(e); const n = $('#title-note'); if (n) n.textContent = 'Could not load the players. Please reload.'; }
const world = new World($('#c'));
let shownArena = arenaIndex();
world.setArena(ARENAS[shownArena]);
const heroWithLook = id => { const h = heroStats(id); return { ...h, number: String(HEROES.findIndex(x => x.id === id) * 11 % 90 + 7) }; };
world.setHero(heroWithLook(S.data.hero));
world.camMode = 'lobby'; world.snapCam = true;

let pics = {};
try { pics = makePortraits(HEROES); } catch (e) { console.warn(e); }

// ---------------- game state ----------------
let mode = 'title';          // title | lobby | match | drill | results
let M = null, team = null, cur = null, paused = false, pendingTimer = 0;
let timeScale = 1, hitStop = 0, slowT = 0;
let firstGame = false;
let drill = null;
const T = () => S.data.tutorial;

const G = {
  startMatch: () => startMatch(),
  startDrills: first => startDrills(first),
  heroChanged() { world.setHero(heroWithLook(S.data.hero)); world.poseBatter('lobby'); UI.renderLobby(); },
  tutEvent: e => tutEvent(e),
};
UI.initUI(G, pics);

// nav icons
const navIcons = { heroes: UI.ICON.cap, home: UI.ICON.ball, road: UI.ICON.road, quests: UI.ICON.scroll };
document.querySelectorAll('#nav button').forEach(b => { b.querySelector('.ic').innerHTML = navIcons[b.dataset.tab]; b.onclick = () => { sfx.click(); UI.setTab(b.dataset.tab); }; });
$('#play-btn').onclick = () => { sfx.click(); startMatch(); };
$('#gear-btn').onclick = () => { sfx.click(); UI.settings(); };
$('#tr-chip').onclick = () => { sfx.click(); UI.setTab('road'); };
$('#arena-card').onclick = () => { sfx.click(); UI.setTab('road'); };
$('#pause-btn').onclick = e => { e.stopPropagation(); sfx.click(); pause(); };
$('#super-btn').onclick = e => { e.stopPropagation(); useSuper(); };
$('#super-btn').addEventListener('pointerdown', e => e.stopPropagation());

// ---------------- title ----------------
$('#title-note').textContent = 'Best with sound on · saves by itself';
$('#title-play').onclick = () => {
  initAudio(); sfx.click();
  $('#title').classList.add('fade'); setTimeout(() => $('#title').classList.add('hidden'), 500);
  if (!T().drills) startDrills(true);
  else enterLobby();
};

// ---------------- lobby ----------------
function enterLobby() {
  mode = 'lobby'; M = null; cur = null; drill = null;
  if (arenaIndex() !== shownArena) { shownArena = arenaIndex(); world.setArena(ARENAS[shownArena]); }
  world.endPlay(); world.zone.visible = false;
  world.setHero(heroWithLook(S.data.hero));
  world.camMode = 'lobby'; world.poseBatter('lobby'); world.snapCam = true;
  world.board.draw('SLUGGER STARS', ARENAS[shownArena].name.toUpperCase());
  $('#hud').classList.add('hidden'); $('#tap-layer').classList.add('hidden');
  $('#lobby').classList.remove('hidden');
  UI.setTab('home');
  crowd(0.02);
  lobbyTutorial();
}
setInterval(() => {
  if (mode !== 'lobby') return;
  if (UI.tabNow() === 'home' && !document.querySelector('.open-stage')) UI.renderLobby();
}, 1000);

// ---------------- matches ----------------
function pickTeam() {
  const t = RIVAL_TEAMS[(Math.random() * RIVAL_TEAMS.length) | 0];
  return { ...t, pitcher: PITCHER_NAMES[(Math.random() * PITCHER_NAMES.length) | 0] };
}
function startMatch() {
  if (mode === 'match') return;
  UI.pointer(null); UI.hideCoach();
  firstGame = !T().firstGame;
  mode = 'match';
  const A = ARENAS[arenaIndex()];
  if (arenaIndex() !== shownArena) { shownArena = arenaIndex(); world.setArena(A); }
  team = pickTeam();
  world.setRival(team);
  const hero = heroWithLook(S.data.hero);
  world.setHero(hero); world.poseBatter('stance');
  const mean = Math.max(0.35, Math.min(4, S.data.avgRuns * 0.8 + A.rivalBoost * 0.5));
  M = new Match({ hero, arena: A, rivalMean: mean, fixedRival: firstGame ? [1, 0, 1, 0, 0] : null });
  if (firstGame) M.assist = 1.25;
  $('#lobby').classList.add('hidden'); $('#sheet').classList.add('hidden');
  $('#scorebug').classList.remove('hidden'); $('#count').classList.remove('hidden'); $('#pleft').classList.remove('hidden');
  UI.vsScreen(hero, team, A, () => { $('#hud').classList.remove('hidden'); UI.hud(M, team.name); rivalHalf(); });
}

function rivalHalf() {
  if (mode !== 'match') return;
  world.endPlay(); world.zone.visible = false;
  world.camMode = 'rival';
  $('#tap-layer').classList.add('hidden');
  UI.hud(M, team.name);
  $('#sc-inning').textContent = '▲' + M.inning;
  const res = M.simRivalHalf();
  UI.rivalPanel(team, res.seq, res.runs, M.inning, () => {
    UI.hud(M, team.name);
    world.board.draw(`YOU ${M.score.you} - ${M.score.rival}`, team.name.toUpperCase());
    if (res.gameOver) { setTimeout(() => endMatch(), 400); UI.callout('YOU WIN!', 'huge', '#fde047'); return; }
    yourHalf();
  });
}

function yourHalf() {
  world.camMode = 'bat';
  world.poseBatter('stance');
  $('#tap-layer').classList.remove('hidden');
  const need = M.score.rival - M.score.you;
  UI.callout('YOUR TURN!', '', '#fde047');
  setTimeout(() => UI.callout(M.inning >= 3 ? (need >= 0 ? `Need ${need + 1} to win!` : 'Keep the lead!') : `Inning ${M.inning}`, 'sub', '#fff'), 300);
  if (firstGame && M.inning === 1) {
    setTimeout(() => {
      UI.coach('Your turn to bat! Get hits to move around the bases. <b>3 outs</b> and your turn is over. Score more runs than them to win!', { top: true });
      setTimeout(() => { if (mode === 'match') UI.hideCoach(); }, 6500);
    }, 900);
  }
  queuePitch(1.7);
}

function queuePitch(delay = 0.9) {
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { if (paused) { queuePitch(0.3); return; } pitchNow(); }, delay * 1000);
}

function pitchNow(force = {}) {
  if (!M || (mode !== 'match' && mode !== 'drill')) return;
  const p = M.nextPitch(force);
  cur = { p, swung: false, done: false, pending: null, o: null };
  world.startPitch(p, () => {
    sfx.pitch();
    const pi = $('#pitch-info'); pi.textContent = `${p.def.name} · ${p.mph} mph`; pi.classList.add('show');
    clearTimeout(pi._t); pi._t = setTimeout(() => pi.classList.remove('show'), 2200);
  });
  if (drill && drill.showTap) $('#tap-hint').classList.remove('hidden');
}

function onTap() {
  if (!cur || cur.done || cur.swung || paused) return;
  if (mode !== 'match' && mode !== 'drill') return;
  const p = cur.p, t = world.pitchTime();
  if (t < -0.05) return;                  // still winding up: ignore
  if (t > p.flight + 0.06) return;        // it's already past you
  world.swing();
  cur.swung = true;
  $('#tap-hint').classList.add('hidden');
  const err = (p.flight - TIMING.swingLead) - t;
  const o = M.resolve(p, true, err);
  cur.o = o;
  UI.showTiming(M, err, o.tier);
  if (o.kind === 'miss') {
    sfx.whiff();
    UI.callout(err > 0 ? 'Too early!' : 'Too late!', 'small', '#fca5a5');
    if (world.pitch) world.pitch.swung = true;
  } else {
    cur.pending = { at: t + TIMING.swingLead, o };
    if (world.pitch) { world.pitch.swung = true; world.pitch.caught = true; } // no mitt pop: we hit it
  }
}

function doContact() {
  const o = cur.pending.o; cur.pending = null;
  const pos = world.pitchPos(cur.p, world.pitch.t);
  const q = { perfect: 1.2, great: 1, good: 0.8, foul: 0.5 }[o.tier] || 0.7;
  sfx.crack(q);
  hitStop = o.tier === 'perfect' ? 0.11 : 0.06;
  world.shake = o.tier === 'perfect' ? 0.25 : o.tier === 'great' ? 0.14 : 0.07;
  world.particles.burst(pos, o.tier === 'perfect' ? 50 : 20, o.tier === 'perfect' ? ['#fde047', '#fb923c', '#ffffff'] : ['#ffffff', '#fde68a'], o.tier === 'perfect' ? 9 : 5, 0.45, 2, o.tier === 'perfect' ? 0.32 : 0.22, true);
  const label = { perfect: ['PERFECT!', '#fde047'], great: ['GREAT!', '#4ade80'], good: ['GOOD', '#93c5fd'], foul: ['FOUL BALL', '#cbd5e1'] }[o.tier];
  if (o.chased && o.tier !== 'perfect') UI.callout('Swung at a ball!', 'sub', '#fca5a5');
  if (label) UI.callout(label[0], o.tier === 'foul' ? 'small' : '', label[1]);
  if (o.tier === 'perfect') { slowT = 0.75; crowd(0.08, 0.1); }
  if (o.kind === 'hr' || o.tier === 'great') world.excite = 0.8;
  world.hitBall(o, pos, why => finishPitch(o));
}

world.onMitt = () => {
  if (!cur || cur.done || cur.pending) return;
  sfx.mitt();
  if (!cur.swung) finishPitch(M.resolve(cur.p, false));
  else finishPitch(cur.o);
};
world.onOverWall = (o, pos) => {
  UI.callout('HOME RUN!', 'huge', '#fde047');
  sfx.homer(); roar(1.5); world.excite = 2;
  world.fireworks(pos, 6); setTimeout(() => sfx.boom(), 300); setTimeout(() => sfx.boom(), 800);
  world.board.draw('HOME RUN!', `${Math.round(o.dist)} meters!`, '#fde047');
  setTimeout(() => UI.callout(`${Math.round(o.dist)} m`, 'sub', '#fff', '56%'), 500);
};
world.onCatch = o => { sfx.mitt(); UI.callout(o.kind === 'flyout' ? 'CAUGHT! OUT' : 'OUT!', 'small', '#fca5a5'); crowd(0.015); };
world.onLand = o => {
  const n = { single: 'SINGLE!', double: 'DOUBLE!', triple: 'TRIPLE!' }[o.kind];
  if (n) { UI.callout(n, '', '#7dd3fc'); roar(0.6); sfx.charge(); }
};

function finishPitch(o) {
  if (!cur || cur.done) return;
  cur.done = true;
  $('#tap-hint').classList.add('hidden');
  if (mode === 'drill') { drillResult(o); return; }
  const before = { strikes: M.strikes };
  const ev = M.apply(o);
  if (o.kind === 'ball') UI.callout(ev.walk ? 'WALK! Take your base' : 'BALL', 'small', '#86efac');
  if (o.kind === 'ball' && !ev.walk) { /* good eye */ }
  if (o.kind === 'strike' || o.kind === 'miss') UI.callout(ev.strikeout ? 'STRIKE 3! OUT' : 'STRIKE ' + M.strikes + '!', o.kind === 'strike' ? 'small' : 'sub', '#fca5a5', o.kind === 'miss' ? '56%' : null);
  if (o.kind === 'strike' || ev.strikeout) sfx.ump();
  if (ev.runs > 0) {
    setTimeout(() => { UI.callout(`+${ev.runs} RUN${ev.runs > 1 ? 'S' : ''}!`, '', '#fde047', '30%'); sfx.coin(); roar(0.8); }, o.kind === 'hr' ? 0 : 200);
    if (o.kind === 'hr' && ev.runs === 4) setTimeout(() => UI.callout('GRAND SLAM!', 'huge', '#f472b6', '28%'), 900);
  }
  UI.hud(M, team.name);
  if (M.superReady() && !M._hinted) { M._hinted = true; setTimeout(() => { UI.callout('SUPER READY!', 'sub', '#fde047', '62%'); sfx.charge(); }, 600); }
  const wait = o.kind === 'hr' ? 0.6 : (o.kind === 'ball' || o.kind === 'strike' || o.kind === 'miss') ? 0.7 : 0.4;
  setTimeout(() => {
    world.endPlay();
    if (o.kind !== 'hr') world.board.draw(`YOU ${M.score.you} - ${M.score.rival}`, team.name.toUpperCase());
    if (ev.gameOver) {
      if (ev.walkoff) { M.walkoff = true; UI.callout('WALK-OFF WIN!', 'huge', '#fde047'); world.excite = 2.5; world.fireworks(new THREE.Vector3(0, 0, -110), 10); roar(2); }
      setTimeout(() => endMatch(), ev.walkoff ? 2200 : 900);
    } else if (ev.halfOver) {
      UI.callout(ev.limit ? 'PITCH LIMIT!' : '3 OUTS!', '', '#fca5a5');
      if (ev.limit) setTimeout(() => UI.callout('Switch sides', 'sub', '#fff'), 300);
      setTimeout(() => rivalHalf(), 1300);
    } else queuePitch(0.75);
  }, wait * 1000);
}

function useSuper() {
  if (!M || !(mode === 'match' || mode === 'drill') || paused) return;
  if (!M.superReady()) { if (!M.superOn) UI.toast(`Get ${M.superCost() - M.superCharge} more hits to charge your Super!`); return; }
  const r = M.useSuper(); M._hinted = false;
  sfx.superGo(); crowd(0.08, 0.1); setTimeout(() => crowd(0.025, 1), 1200);
  world.shake = 0.2; world.excite = 1.2;
  world.particles.burst(world.batter.root.position.clone().setY(1.2), 60, ['#fde047', '#f97316', '#fff'], 6, 0.8, -1, 1.0, true);
  UI.callout(M.hero.superName.toUpperCase() + '!', '', '#fde047');
  if (r.type === 'zoom') {
    setTimeout(() => UI.callout(r.runs ? `+${r.runs} RUN!` : 'Runners move up!', 'sub', '#fff'), 400);
    if (r.walkoff) { M.walkoff = true; clearTimeout(pendingTimer); setTimeout(() => endMatch(), 1800); }
  }
  UI.hud(M, team ? team.name : '');
  tutEvent('super');
}

function endMatch() {
  if (mode !== 'match') return;
  mode = 'results';
  clearTimeout(pendingTimer);
  $('#hud').classList.add('hidden'); $('#tap-layer').classList.add('hidden'); UI.hideCoach();
  world.endPlay(); world.zone.visible = false;
  if (!M.result) M.finish();
  const out = finishMatch(M.result);
  if (firstGame) { T().firstGame = true; save(); }
  // first box: unlock right away so the tutorial can show opening it
  if (firstGame && out.slot >= 0) { S.data.slots[out.slot].unlockAt = Date.now() - 1; save(); }
  world.camMode = 'lobby';
  UI.resultsScreen(M, out, team, () => {
    enterLobby();
    if (out.newArena !== null) arenaCelebrate(out.newArena);
    else if (roadClaimable().length) UI.toast('You reached a new <b>Trophy Road</b> prize! Tap Road to claim it.', 3000);
  });
}

function arenaCelebrate(i) {
  const A = ARENAS[i];
  const newP = Object.keys(A.pitches).filter(k => !ARENAS[i - 1] || !ARENAS[i - 1].pitches[k]).map(k => PITCHES[k].name);
  UI.confetti(120); sfx.win();
  UI.modal(`<h2 class="out">New ballpark!</h2><p style="font-size:22px;font-family:var(--head);color:#1d4ed8">${A.name}</p>
    <p>Bigger crowds, faster pitchers${newP.length ? ` and a new pitch: <b>${newP.join(', ')}</b>` : ''}.</p><p>Wins here give more coins!</p>
    <div class="row"><button class="btn green" onclick="this.closest('.modal-bg').remove()">Let's go!</button></div>`);
}

function pause() {
  if (paused || !(mode === 'match' || mode === 'drill')) return;
  paused = true;
  const m = UI.modal(`<h2 class="out">Paused</h2><div class="row"><button class="btn green" id="p-go">Keep playing</button></div>
    <div class="row"><button class="btn red" id="p-quit">${mode === 'drill' ? 'Leave practice' : 'Quit game (counts as a loss)'}</button></div>
    <div class="row"><button class="btn" id="p-how">How to play</button></div>`, { close: false });
  m.el.querySelector('#p-go').onclick = () => { m.close(); paused = false; sfx.click(); };
  m.el.querySelector('#p-how').onclick = () => { UI.howTo(); };
  m.el.querySelector('#p-quit').onclick = () => {
    m.close(); paused = false; clearTimeout(pendingTimer);
    if (mode === 'drill') { const first = drill && drill.first; if (first) { Object.assign(T(), { drills: true }); save(); } UI.hideCoach(); enterLobby(); return; }
    M.finish(); M.result.won = false; M.result.draw = false; endMatch();
  };
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------------- input ----------------
$('#tap-layer').addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); onTap(); });
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') { if (mode === 'match' || mode === 'drill') { e.preventDefault(); if (!paused && !document.querySelector('.modal-bg')) onTap(); } }
  if (e.code === 'KeyS' || e.code === 'KeyE') useSuper();
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
});

// ---------------- practice / tutorial drills ----------------
const DESK = matchMedia('(hover: hover) and (pointer: fine)').matches;
const TAPWORD = DESK ? '<b>click</b> (or press <b>Space</b>)' : '<b>tap anywhere</b>';
function startDrills(first) {
  UI.pointer(null);
  mode = 'drill';
  $('#lobby').classList.add('hidden'); $('#sheet').classList.add('hidden'); $('#modal-root').innerHTML = '';
  const hero = heroWithLook(first ? 'ray' : S.data.hero);
  world.setRival({ color: '#16a34a', trim: '#facc15' });
  world.setHero(hero); world.poseBatter('stance');
  world.camMode = 'bat';
  M = new Match({ hero, arena: ARENAS[0] });
  M.half = 'bottom';
  team = { name: 'Coach Buzz' };
  drill = { first, step: 0, fails: 0, showTap: false };
  $('#hud').classList.remove('hidden'); $('#scorebug').classList.add('hidden'); $('#count').classList.add('hidden'); $('#pleft').classList.add('hidden');
  $('#tap-layer').classList.remove('hidden');
  UI.hud(M, '');
  drillStep(0);
}
const skipTut = () => { Object.assign(T(), { drills: true, firstGame: true, box: true, upgrade: true, done: true }); save(); UI.hideCoach(); UI.pointer(null); clearTimeout(pendingTimer); enterLobby(); };
function drillStep(n) {
  drill.step = n; drill.fails = 0; drill.showTap = false; M.assist = 1;
  const skip = drill.first ? skipTut : null;
  const opts = { top: true, skip };
  if (n === 0) UI.coach(`Hi, I'm <b>Coach Buzz</b>! Welcome to <b>Slugger Stars</b>. Let's learn to smash some hits!`, { ...opts, btn: "Let's go!", onBtn: () => drillStep(1) });
  if (n === 1) UI.coach(`The pitcher throws the ball. A <b style="color:#16a34a">green ring</b> shrinks around the spot where it will cross. ${TAPWORD} when the ring gets <b>small</b>!`, { ...opts, btn: 'Got it', onBtn: () => { UI.hideCoach(); drill.showTap = true; M.assist = 1.7; pitchNow({ type: 'fast', strike: true, flight: 2.2, ring: 1 }); } });
  if (n === 2) UI.coach(`Great hit! Now try for <b>PERFECT</b>. Tap right when the ring touches the little white circle. Perfect = <b>HOME RUN!</b>`, { ...opts, btn: "I'll try!", onBtn: () => { UI.hideCoach(); M.assist = 1.35; pitchNow({ type: 'fast', strike: true, flight: 1.8, ring: 1 }); } });
  if (n === 3) UI.coach(`Watch out! When the ring is <b style="color:#dc2626">RED</b>, the pitch is outside the box. That's a <b>ball</b>. <b>Don't swing</b> at red ones, just wait!`, { ...opts, btn: 'OK!', onBtn: () => { UI.hideCoach(); pitchNow({ type: 'fast', strike: false, flight: 1.7, ring: 1 }); } });
  if (n === 4) {
    M.superCharge = M.superCost(); UI.hud(M, '');
    UI.coach(`Every hit charges your <b>SUPER</b>. Yours is full! Tap the glowing <b>SUPER</b> button${DESK ? ' (or press <b>S</b>)' : ''}.`, opts);
    UI.pointer('#super-btn');
  }
  if (n === 5) {
    UI.coach(`Super is ON: <b>${M.hero.superName}</b>! ${M.hero.superDesc} Now smash it!`, { ...opts, btn: 'Pitch it!', onBtn: () => { UI.hideCoach(); M.assist = 1.2; pitchNow({ type: 'fast', strike: true, flight: 1.7, ring: 1 }); } });
  }
  if (n === 6) {
    M.superOn = null; UI.hud(M, '');
    if (drill.first) { T().drills = true; save(); }
    UI.coach(drill.first ? `You're a natural! Now a real game. You bat, they bat. <b>3 outs</b> ends a turn. Score more runs in <b>3 innings</b> to win!` : `Nice practice! Ready for a real game?`,
      { top: true, btn: drill.first ? 'Play my first game!' : 'Back to the lobby', onBtn: () => { UI.hideCoach(); clearTimeout(pendingTimer); world.endPlay(); mode = 'lobby'; if (drill.first) { drill = null; startMatch(); } else enterLobby(); } });
  }
}
function retry(force, delay = 1.3) { clearTimeout(pendingTimer); pendingTimer = setTimeout(() => { if (mode === 'drill') pitchNow(force); }, delay * 1000); }
function drillResult(o) {
  const s = drill.step;
  const contact = !['miss', 'strike', 'ball', 'foul'].includes(o.kind);
  setTimeout(() => world.endPlay(), o.kind === 'hr' ? 600 : 500);
  if (s === 1) {
    if (contact || o.tier === 'foul') { setTimeout(() => drillStep(2), 1400); return; }
    drill.fails++; M.assist = Math.min(3, 1.7 + drill.fails * 0.4);
    UI.coach(!cur.swung ? `You didn't swing! ${TAPWORD} when the ring is small.` : o.err > 0 ? 'A bit <b>too early</b>! Wait until the ring is small.' : 'A bit <b>too late</b>! Tap a little sooner.', { top: true });
    retry({ type: 'fast', strike: true, flight: 2.2, ring: 1 }, 1.8);
  }
  if (s === 2) {
    if (o.tier === 'perfect' || (drill.fails >= 6 && o.tier === 'great')) { setTimeout(() => { UI.coach(o.tier === 'perfect' ? 'PERFECT! That is how you hit a home run!' : 'So close to perfect! You are getting it.', { top: true }); }, 400); setTimeout(() => drillStep(3), 2600); return; }
    drill.fails++; M.assist = Math.min(2.6, 1.35 + drill.fails * 0.25);
    const msg = !cur.swung ? 'Swing when the ring touches the circle!' : o.tier === 'great' ? `Great! Just a tiny bit ${o.err > 0 ? 'early' : 'late'}. Try again!` : o.err > 0 ? 'A little <b>early</b>. Wait for it!' : 'A little <b>late</b>. Tap sooner!';
    UI.coach(msg, { top: true });
    retry({ type: 'fast', strike: true, flight: 1.8, ring: 1 }, 2);
  }
  if (s === 3) {
    if (!cur.swung) { UI.callout('BALL', 'small', '#86efac'); setTimeout(() => { UI.coach('Good eye! You let the bad pitch go by. <b>4 balls</b> = you walk to first base for free!', { top: true }); }, 300); setTimeout(() => drillStep(4), 3000); return; }
    UI.coach('Oops, you swung at a <b style="color:#dc2626">red</b> one. Let red pitches go by!', { top: true });
    retry({ type: 'fast', strike: false, flight: 1.7, ring: 1 }, 2);
  }
  if (s === 5) {
    if (contact) { setTimeout(() => drillStep(6), 2200); return; }
    UI.coach('Almost! Try again, the Super is still on.', { top: true });
    retry({ type: 'fast', strike: true, flight: 1.7, ring: 1 }, 1.8);
  }
}

// ---------------- lobby tutorial ----------------
function lobbyTutorial() {
  const t = T();
  if (t.done) { UI.pointer(null); return; }
  if (!t.drills) return;
  if (!t.firstGame) { UI.coach('Press <b>PLAY</b> for your first game!', { top: true, skip: skipTut }); UI.pointer('#play-btn'); return; }
  if (!t.box) {
    const i = S.data.slots.findIndex(s => s);
    if (i < 0) { t.box = true; save(); return lobbyTutorial(); }
    if (!S.data.slots[i].unlockAt) { S.data.slots[i].unlockAt = Date.now() - 1; save(); UI.renderSlots(); }
    UI.coach('You won a <b>reward box</b>! Tap it to open it.', { top: true, skip: skipTut });
    UI.pointer('.slot.ready');
    return;
  }
  if (!t.upgrade) {
    const st = S.data.heroes[S.data.hero];
    if (st.lvl === 1) { st.cards = Math.max(st.cards, 2); S.data.coins = Math.max(S.data.coins, 10); save(); }
    UI.coach('You got <b>hero cards</b>! Tap <b>Heroes</b> to level up your hero.', { top: true, skip: skipTut });
    UI.pointer('#nav [data-tab=heroes]');
    return;
  }
}
let tutWatch = 0;
function tutEvent(e) {
  const t = T(); if (t.done) return;
  if (mode === 'drill' && e === 'super' && drill && drill.step === 4) { UI.pointer(null); drillStep(5); return; }
  if (e === 'boxOpened' && !t.box) { t.box = true; save(); UI.pointer(null); UI.hideCoach(); setTimeout(lobbyTutorial, 400); }
  if (e === 'heroesOpen' && t.box && !t.upgrade) {
    UI.coach('Tap your hero, then press <b>Level up</b>!', { top: false, skip: skipTut });
    setTimeout(() => UI.pointer(`.hcard[data-id=${S.data.hero}]`), 50);
    clearInterval(tutWatch);
    tutWatch = setInterval(() => { const b = document.querySelector('#m-up'); if (b) { UI.hideCoach(); UI.pointer('#m-up'); clearInterval(tutWatch); } if (t.upgrade) clearInterval(tutWatch); }, 200);
  }
  if (e === 'upgraded' && !t.upgrade) {
    t.upgrade = true; t.done = true; save(); UI.pointer(null);
    UI.coach('Awesome! Higher level = harder hits. Now press <b>PLAY</b> to win trophies, unlock new heroes and new ballparks!', { top: true, btn: 'Play ball!', onBtn: () => { UI.hideCoach(); UI.setTab('home'); } });
  }
}

// ---------------- main loop ----------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  let ts = 1;
  if (paused) ts = 0;
  else if (hitStop > 0) { hitStop -= dt; ts = 0.02; }
  else if (slowT > 0) { slowT -= dt; ts = 0.32 + 0.68 * (1 - Math.max(0, slowT) / 0.75) ** 2; }
  const gdt = dt * ts;
  world.update(gdt, paused ? 0 : dt);
  if (cur && cur.pending && world.pitch && world.pitch.t >= cur.pending.at) doContact();
  world.render();
}
requestAnimationFrame(frame);

// for automated testing
window.__ss = { world, S, get M() { return M; }, get mode() { return mode; }, get cur() { return cur; }, onTap, useSuper, startMatch, enterLobby, skipTut };
