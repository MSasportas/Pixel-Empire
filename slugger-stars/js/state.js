// The player's progress: trophies, coins, heroes, boxes, quests. Saves itself.
import { ARENAS, HEROES, LEVELS, BOXES, BOX_CYCLE, ROAD, QUESTS, TROPHIES, FREE_BOX_HOURS, STARS_FOR_STAR_BOX, RARITY } from './data.js';

const KEY = 'slugger-stars-v1';

function fresh() {
  return {
    v: 1,
    trophies: 0, best: 0, coins: 0, gems: 10,
    hero: 'ray',
    heroes: { ray: { lvl: 1, cards: 0 } },
    slots: [null, null, null, null],     // each: { type, unlockAt|null }
    cycle: 0,
    road: {},                            // claimed road rewards by trophy number
    freeAt: 0,                           // time the free box is ready
    stars: 0, starDay: '', starClaimed: false,
    quests: null,                        // { day, list: [{id, prog, done, claimed}] }
    stats: { games: 0, wins: 0, hr: 0, hits: 0, bestHit: 0, perfect: 0, runs: 0 },
    avgRuns: 1.4,                        // per inning, used to pick fair rivals
    tutorial: { drills: false, firstGame: false, box: false, upgrade: false, done: false },
    sound: true,
  };
}

export const S = { data: fresh() };

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      const base = fresh();
      S.data = Object.assign(base, d);
      S.data.stats = Object.assign(fresh().stats, d.stats || {});
      S.data.tutorial = Object.assign(fresh().tutorial, d.tutorial || {});
    }
  } catch (e) { /* private mode: play without saving */ }
  dailyRefresh();
  return S.data;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { }
}
export function reset() {
  S.data = fresh();
  dailyRefresh();
  save();
}

export const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function dailyRefresh() {
  const d = S.data, day = dayKey();
  if (!d.quests || d.quests.day !== day) {
    let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const r = seeded(h), pool = QUESTS.slice();
    const list = [];
    while (list.length < 3) { const q = pool.splice(Math.floor(r() * pool.length), 1)[0]; list.push({ id: q.id, prog: 0, done: false, claimed: false }); }
    d.quests = { day, list };
  }
  if (d.starDay !== day) { d.starDay = day; d.starClaimed = false; if (d.stars >= STARS_FOR_STAR_BOX) d.stars = STARS_FOR_STAR_BOX; }
}

// ---------- arenas ----------
export function arenaIndex(tr = S.data.trophies) { let i = 0; ARENAS.forEach((a, k) => { if (tr >= a.trophies) i = k; }); return i; }
export const arena = () => ARENAS[arenaIndex()];

// ---------- heroes ----------
export const heroDef = id => HEROES.find(h => h.id === id);
export const owned = id => !!S.data.heroes[id];
export function heroStats(id) {
  const h = heroDef(id), lvl = (S.data.heroes[id] || { lvl: 1 }).lvl;
  const m = 1 + LEVELS.bonus * (lvl - 1);
  return { ...h, lvl, powerX: h.power * m, contactX: h.contact * (1 + LEVELS.bonus * 0.7 * (lvl - 1)), speedX: h.speed };
}
export function upgradeCost(id) {
  const st = S.data.heroes[id]; if (!st || st.lvl >= LEVELS.max) return null;
  return { cards: LEVELS.cards[st.lvl], coins: LEVELS.coins[st.lvl] };
}
export function canUpgrade(id) {
  const c = upgradeCost(id); if (!c) return false;
  const st = S.data.heroes[id];
  return st.cards >= c.cards && S.data.coins >= c.coins;
}
export function upgrade(id) {
  if (!canUpgrade(id)) return false;
  const c = upgradeCost(id), st = S.data.heroes[id];
  st.cards -= c.cards; S.data.coins -= c.coins; st.lvl++;
  save(); return true;
}
export function unlockHero(id) { if (!S.data.heroes[id]) S.data.heroes[id] = { lvl: 1, cards: 0 }; }

// ---------- boxes ----------
export function freeSlot() { return S.data.slots.findIndex(s => !s); }
export function addBox(type) {
  const i = freeSlot(); if (i < 0) return -1;
  S.data.slots[i] = { type, unlockAt: null };
  save(); return i;
}
export const unlocking = () => S.data.slots.some(s => s && s.unlockAt && s.unlockAt > Date.now());
export function startUnlock(i) {
  const s = S.data.slots[i]; if (!s || s.unlockAt || unlocking()) return false;
  s.unlockAt = Date.now() + BOXES[s.type].secs * 1000; save(); return true;
}
export function slotReady(i) { const s = S.data.slots[i]; return !!(s && s.unlockAt && s.unlockAt <= Date.now()); }
export function skipCost(i) {
  const s = S.data.slots[i]; if (!s) return 0;
  const left = s.unlockAt ? Math.max(0, s.unlockAt - Date.now()) / 1000 : BOXES[s.type].secs;
  return Math.max(1, Math.ceil(left / 360)); // 1 gem per 6 minutes
}
export function skip(i) {
  const c = skipCost(i); if (S.data.gems < c) return false;
  S.data.gems -= c; S.data.slots[i].unlockAt = Date.now() - 1; save(); return true;
}

// Make the rewards inside a box and give them to the player.
export function rollBox(type, rnd = Math.random) {
  const b = BOXES[type], d = S.data;
  const coins = Math.round(b.coins[0] + rnd() * (b.coins[1] - b.coins[0]));
  const ownedHeroes = HEROES.filter(h => d.heroes[h.id]);
  const picks = {};
  let left = b.cards;
  const groups = Math.min(ownedHeroes.length, b.cards >= 10 ? 3 : 2);
  for (let g = 0; g < groups && left > 0; g++) {
    const tot = ownedHeroes.reduce((s, h) => s + RARITY[h.rarity].weight, 0);
    let r = rnd() * tot, pick = ownedHeroes[0];
    for (const h of ownedHeroes) { r -= RARITY[h.rarity].weight; if (r <= 0) { pick = h; break; } }
    const scale = RARITY[pick.rarity].weight / 10;
    let n = g === groups - 1 ? left : Math.max(1, Math.round(left * (0.5 + rnd() * 0.2)));
    n = Math.max(1, Math.round(n * (0.4 + 0.6 * scale)));
    n = Math.min(n, left);
    picks[pick.id] = (picks[pick.id] || 0) + n; left -= n;
  }
  const cards = Object.entries(picks).map(([id, n]) => ({ id, n }));
  cards.forEach(c => { d.heroes[c.id].cards += c.n; });
  d.coins += coins; d.gems += b.gems;
  save();
  return { type, coins, gems: b.gems, cards };
}
export function openSlot(i) {
  const s = S.data.slots[i]; if (!s) return null;
  S.data.slots[i] = null;
  return rollBox(s.type);
}
export function freeReady() { return Date.now() >= S.data.freeAt; }
export function openFree() {
  if (!freeReady()) return null;
  S.data.freeAt = Date.now() + FREE_BOX_HOURS * 3600 * 1000;
  return rollBox('free');
}
export function starReady() { return S.data.stars >= STARS_FOR_STAR_BOX && !S.data.starClaimed; }
export function openStar() {
  if (!starReady()) return null;
  S.data.stars = 0; S.data.starClaimed = true;
  return rollBox('star');
}

// ---------- quests ----------
export function questDef(id) { return QUESTS.find(q => q.id === id); }
export function bumpQuest(stat, n = 1) {
  for (const q of S.data.quests.list) {
    const def = questDef(q.id);
    if (def.stat === stat && !q.done) { q.prog = Math.min(def.n, q.prog + n); if (q.prog >= def.n) q.done = true; }
  }
}
export function claimQuest(i) {
  const q = S.data.quests.list[i]; if (!q || !q.done || q.claimed) return null;
  const r = questDef(q.id).reward; q.claimed = true;
  S.data.coins += r.coins || 0; S.data.gems += r.gems || 0; save(); return r;
}

// ---------- trophy road ----------
export function roadClaimable() { return ROAD.filter(r => r.at <= S.data.best && !S.data.road[r.at]); }
export function claimRoad(at) {
  const r = ROAD.find(x => x.at === at); if (!r || r.at > S.data.best || S.data.road[at]) return null;
  S.data.road[at] = true;
  let out = { ...r };
  if (r.type === 'coins') S.data.coins += r.amount;
  if (r.type === 'gems') S.data.gems += r.amount;
  if (r.type === 'hero') unlockHero(r.hero);
  if (r.type === 'box') out.result = rollBox(r.box);
  save(); return out;
}

// ---------- after a game ----------
export function finishMatch(res) {
  // res: { won, draw, runs, rivalRuns, innings, hits, hr, perfect, takes, supers, bestHit }
  const d = S.data;
  d.stats.games++; d.stats.hr += res.hr; d.stats.hits += res.hits; d.stats.perfect += res.perfect; d.stats.runs += res.runs;
  d.stats.bestHit = Math.max(d.stats.bestHit, res.bestHit || 0);
  const per = res.runs / Math.max(1, res.innings);
  d.avgRuns = d.avgRuns * 0.7 + per * 0.3;
  const out = { trophies: 0, coins: 0, box: null, slot: -1, newArena: null, stars: 0 };
  const before = arenaIndex();
  if (res.won) {
    d.stats.wins++;
    out.trophies = Math.round(TROPHIES.win[0] + Math.random() * (TROPHIES.win[1] - TROPHIES.win[0]));
    out.coins = 15 + res.runs * 2 + arenaIndex() * 5;
    const type = BOX_CYCLE[d.cycle % BOX_CYCLE.length];
    const slot = addBox(type);
    if (slot >= 0) { d.cycle++; out.box = type; out.slot = slot; }
  } else if (!res.draw) {
    // you can never fall below the start of your ballpark
    const floor = ARENAS[before].trophies;
    out.trophies = -Math.min(TROPHIES.loss, Math.max(0, d.trophies - floor));
    out.coins = 5 + res.runs;
  } else out.coins = 10 + res.runs;
  d.trophies += out.trophies; d.best = Math.max(d.best, d.trophies);
  d.coins += out.coins;
  if (!d.starClaimed) { const add = Math.min(res.hr, STARS_FOR_STAR_BOX - d.stars); d.stars += Math.max(0, add); out.stars = Math.max(0, add); }
  bumpQuest('hr', res.hr); bumpQuest('hits', res.hits); bumpQuest('perfect', res.perfect);
  bumpQuest('runs', res.runs); bumpQuest('takes', res.takes); bumpQuest('super', res.supers); bumpQuest('games', 1);
  if (res.won) bumpQuest('win', 1);
  const after = arenaIndex();
  if (after > before) out.newArena = after;
  save();
  return out;
}
