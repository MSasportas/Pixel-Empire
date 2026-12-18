// The game's memory: coins, fans, games, upgrades, and saving to the browser.
import { STAGES, ENGINES, GENRES, THEMES, PHASES, PHASE_WORK, AUTO_SCORE, UPGRADES, upgradeCost, matchOf, MATCH_MULT, starsFor, rewardsFor, gameName, reviewFor } from './data.js';

const KEY = 'pixel-empire-3d-slot-';
export const SLOTS = 3;

export function freshState(studioName) {
  return {
    v: 1,
    studio: studioName || 'My Studio',
    coins: 50,
    fans: 0,
    stage: 0,
    up: { hire: 0, gear: 0, comfy: 0, hype: 0 },
    games: [],          // released games
    project: null,      // game being made right now
    known: {},          // genre+theme pairs already tried -> 'great' | 'ok' | 'bad'
    quests: [],
    questsDone: 0,
    tut: 0,             // tutorial step (99 = finished)
    seen: {},           // one-time tips already shown
    stats: { taps: 0, minis: 0, perfect: 0, launched: 0, earned: 0 },
    created: Date.now(),
    last: Date.now(),
  };
}

export let S = null;
export let slot = 0;

export function setState(s, n) { S = s; slot = n; if (!S.quests.length) refillQuests(); }

export function readSlot(n) {
  try { const raw = localStorage.getItem(KEY + n); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
export function save() {
  if (!S) return;
  S.last = Date.now();
  try { localStorage.setItem(KEY + slot, JSON.stringify(S)); } catch (e) { /* private mode: play on without saving */ }
}
export function deleteSlot(n) { try { localStorage.removeItem(KEY + n); } catch (e) {} }

// ---------- helpers ----------
export const workers = () => 1 + S.up.hire;
export const capacity = () => STAGES[S.stage].desks;
export const incomeRate = () => S.games.reduce((a, g) => a + g.rate, 0);   // coins per minute
export const engineFor = stage => [...ENGINES].reverse().find(e => e.stage <= stage);
export const unlockedGenres = () => GENRES.filter(g => g.stage <= S.stage);
export const unlockedThemes = () => THEMES.filter(t => t.stage <= S.stage);
export function speed() { return (0.6 + 0.4 * workers()) * (1 + 0.25 * S.up.gear); }

export function canBuy(id) {
  const u = UPGRADES.find(x => x.id === id);
  const lvl = S.up[id];
  if (lvl >= u.max) return { ok: false, why: 'max' };
  if (id === 'hire' && workers() >= capacity()) return { ok: false, why: 'full' };
  const cost = upgradeCost(id, lvl);
  return { ok: S.coins >= cost, cost, why: S.coins >= cost ? '' : 'coins' };
}
export function buy(id) {
  const c = canBuy(id);
  if (!c.ok) return false;
  S.coins -= c.cost; S.up[id]++;
  questEvent(id === 'hire' ? 'hire' : 'upgrade', 1);
  return true;
}

export function nextStage() { return STAGES[S.stage + 1] || null; }
export function canMove() {
  const n = nextStage();
  return !!n && S.fans >= n.need.fans && S.coins >= n.need.coins && !S.project;
}
export function move() {
  if (!canMove()) return false;
  S.coins -= nextStage().need.coins; S.stage++;
  return true;
}

// ---------- making games ----------
export function startProject(genre, theme) {
  const eng = engineFor(S.stage);
  S.project = {
    genre, theme, engine: eng.id,
    name: gameName(genre, theme, S.games),
    phase: 0, prog: 0,                    // prog 0..1 of the current phase
    scores: [null, null, null],
    started: Date.now(),
  };
  return S.project;
}

// Advance the build by dt seconds. Returns true when a phase finished.
export function tickProject(dt) {
  const p = S.project;
  if (!p || p.phase >= PHASES.length) return false;
  const eng = ENGINES.find(e => e.id === p.engine);
  p.prog += dt * speed() / (PHASE_WORK * eng.time);
  if (p.prog >= 1) { finishPhase(AUTO_SCORE); return true; }
  return false;
}
export function finishPhase(score) {
  const p = S.project;
  p.scores[p.phase] = Math.max(p.scores[p.phase] || 0, score);
  p.phase++; p.prog = 0;
}
export const projectReady = () => S.project && S.project.phase >= PHASES.length;

export function launch() {
  const p = S.project;
  const eng = ENGINES.find(e => e.id === p.engine);
  const match = matchOf(p.genre, p.theme);
  const avg = p.scores.reduce((a, b) => a + b, 0) / p.scores.length;
  const q = (avg + eng.bonus + S.up.comfy * 4) * MATCH_MULT[match];
  const stars = starsFor(q);
  const r = rewardsFor(stars, S.stage, p.engine, S.up.hype);
  const game = {
    name: p.name, genre: p.genre, theme: p.theme, engine: p.engine, stars,
    fans: r.fans, rate: r.rate, coins: r.coins, match, review: reviewFor(stars, match),
    at: Date.now(), stage: S.stage, n: S.games.length + 1,
  };
  const firstMatch = !S.known[p.genre + ':' + p.theme];
  S.known[p.genre + ':' + p.theme] = match;
  S.games.push(game);
  S.fans += r.fans; S.coins += r.coins; S.stats.earned += r.coins; S.stats.launched++;
  S.project = null;
  questEvent('launch', 1, game);
  return { game, firstMatch, quality: Math.round(q) };
}

// ---------- idle money ----------
let coinAcc = 0;
export function tickIncome(dt) {
  coinAcc += incomeRate() * dt / 60;
  if (coinAcc >= 1) { const w = Math.floor(coinAcc); coinAcc -= w; S.coins += w; S.stats.earned += w; return w; }
  return 0;
}

// Money earned while the game was closed. A week away always comes back with a big bag.
export function offlineEarnings() {
  const away = Math.max(0, (Date.now() - S.last) / 60000);   // minutes
  if (away < 2 || !S.games.length) return null;
  const capped = Math.min(away, 60 * 24 * 8);
  const credited = Math.min(capped, 600) + 0.35 * Math.max(0, capped - 600);
  let coins = Math.round(incomeRate() * credited);
  const letters = Math.min(99, Math.max(1, Math.round(away / 90)));
  let fans = Math.round(S.games.reduce((a, g) => a + g.fans, 0) * 0.002 * Math.min(away, 60 * 24 * 8) / 60);
  if (away > 60 * 6) {   // after a long time away, always enough for something good
    const cheapest = Math.min(...UPGRADES.map(u => canBuy(u.id).cost || Infinity));
    if (isFinite(cheapest)) coins = Math.max(coins, cheapest);
  }
  return { away, coins, fans, letters };
}
export function applyOffline(o) { S.coins += o.coins; S.fans += o.fans; S.stats.earned += o.coins; }

// ---------- quests (short goals) ----------
const QUEST_KINDS = [
  () => { const g = unlockedGenres(); const x = g[Math.floor(Math.random() * g.length)]; return { kind: 'genre', id: x.id, need: 1, text: `Launch a ${x.name} game`, icon: x.icon }; },
  () => ({ kind: 'stars', need: 1, min: Math.min(5, 3 + Math.floor(S.stage / 2) + (Math.random() < 0.4 ? 1 : 0)), text: '', icon: '⭐' }),
  () => ({ kind: 'mini', need: 2, text: 'Play 2 mini-games', icon: '🕹️' }),
  () => ({ kind: 'perfect', need: 1, text: 'Score 90% or more in a mini-game', icon: '🎯' }),
  () => ({ kind: 'launch', need: 2, text: 'Launch 2 games', icon: '🚀' }),
  () => ({ kind: 'taps', need: 15, text: 'Tap your team 15 times', icon: '👆' }),
  () => ({ kind: 'upgrade', need: 1, text: 'Buy any upgrade', icon: '🛒' }),
];
function makeQuest() {
  for (let i = 0; i < 20; i++) {
    const q = QUEST_KINDS[Math.floor(Math.random() * QUEST_KINDS.length)]();
    if (q.kind === 'stars') q.text = `Make a ${q.min}-star game`;
    if (S.quests.some(o => o.text === q.text)) continue;
    const m = STAGES[S.stage].mult;
    q.have = 0; q.reward = Math.round((60 + 25 * S.questsDone) * m);
    return q;
  }
  return { kind: 'launch', need: 1, have: 0, text: 'Launch a game', icon: '🚀', reward: 50 };
}
export function refillQuests() { while (S.quests.length < 3) S.quests.push(makeQuest()); }
export function questEvent(kind, n, game) {
  for (const q of S.quests) {
    if (q.have >= q.need) continue;
    if (q.kind === kind && kind !== 'genre') q.have += n;
    if (kind === 'launch' && game) {
      if (q.kind === 'genre' && game.genre === q.id) q.have = 1;
      if (q.kind === 'stars' && game.stars >= q.min) q.have = 1;
    }
    if (kind === 'upgrade' && q.kind === 'upgrade') q.have = Math.min(q.have, q.need);
    if (kind === 'hire' && q.kind === 'upgrade') q.have += 1;
    q.have = Math.min(q.have, q.need);
  }
}
export function claimQuest(i) {
  const q = S.quests[i];
  if (!q || q.have < q.need) return 0;
  S.coins += q.reward; S.questsDone++;
  S.quests.splice(i, 1); refillQuests();
  return q.reward;
}
export const questsReady = () => S.quests.filter(q => q.have >= q.need).length;
