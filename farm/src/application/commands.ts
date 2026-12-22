import type { Catalog } from '../catalog/types';
import { armySpace, barnTier, fedCount, fieldsAllowed, haystacks, isHaystack, settleFarm, siloTier, stacksAllowed, storeHay, takeHay } from '../domain/economy';
import { lootFor, makeRival, tierFor } from '../domain/raid/rival';
import { KINDS } from '../domain/raid/rules';
import { GOALS } from '../domain/goals';
import { levelForXp } from '../domain/levels';
import { nextExpansion } from '../domain/progress';
import { NEW_RAID, type Entity, type FarmState, type FieldEntity, type ObjectEntity, type Rotation, type Settings, type StorableEntity } from '../domain/state';
import { buildOccupancy, findEntity, footprintAt, PLOT_SIZE, storageCapacity } from './world';

/** Every change to a farm is one of these. Validation and the state change live here, never in sprite handlers. */
export type Command =
  /** Buy a field of a crop and put it on the field grid. */
  | { type: 'BUY_FIELD'; cropId: string; x: number; y: number }
  /** Switch a field to another crop (costs that crop's setup coins). */
  | { type: 'SET_FIELD'; fieldId: string; cropId: string }
  /** Buy a building or decoration and place it. Charged only when placed. */
  | { type: 'BUY'; defId: string; x: number; y: number; rot: Rotation }
  /** Move and/or turn anything on the farm. */
  | { type: 'MOVE'; entityId: string; x: number; y: number; rot: Rotation }
  /** Edit farm: many moves at once, checked together so things can swap places. */
  | { type: 'LAYOUT'; moves: { entityId: string; x: number; y: number; rot: Rotation }[] }
  /** Sell an item (5% back) or remove a field (nothing back). */
  | { type: 'SELL'; entityId: string }
  | { type: 'STORE'; entityId: string }
  | { type: 'PLACE_STORED'; storedId: string; x: number; y: number; rot: Rotation }
  /** Make the farm bigger: the next size, paid with coins at a level gate. */
  | { type: 'EXPAND' }
  | { type: 'BUY_ANIMAL'; animalId: string; count: number }
  | { type: 'SELL_ANIMAL'; animalId: string }
  | { type: 'UPGRADE'; building: 'silo' | 'barn' }
  /** Take the coins waiting in the silo's coin bubble. */
  | { type: 'COLLECT_BANK' }
  /** Move one needle from one haystack to another. */
  | { type: 'MOVE_NEEDLE'; fromId: string; toId: string }
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'TUTORIAL'; step: number; done: boolean }
  | { type: 'DAILY_HELP' }
  /** Take the reward for a finished farm goal. */
  | { type: 'CLAIM_GOAL'; goalId: string }
  /** Skip this computer farm and look for another (costs a few coins). */
  | { type: 'NEXT_RIVAL' }
  /** The first animal is dropped: the raid on the farm you were scouting begins. */
  | { type: 'START_RAID' }
  /** The raid is over: needles found, animals sent, animals netted into the farm's pen. */
  | { type: 'RAID_RESULT'; found: number; sent: Record<string, number>; lost: Record<string, number> };

export type GameEvent =
  /** `reward` marks coins/XP that are gifts (level-ups, the helping hand). */
  | { type: 'coins'; amount: number; at: { entityId: string }; reward?: boolean }
  | { type: 'xp'; amount: number; at: { entityId: string }; reward?: boolean }
  | { type: 'levelUp'; level: number }
  | { type: 'expanded'; plots: number }
  | { type: 'placed'; entityId: string }
  | { type: 'removed'; entityId: string; at: { x: number; y: number }; coins: number }
  | { type: 'animals'; animalId: string; count: number }
  | { type: 'upgraded'; building: 'silo' | 'barn'; tier: number }
  /** A new haystack arrived in storage, ready to place. */
  | { type: 'stackUnlocked'; entityId: string }
  | { type: 'needleMoved'; fromId: string; toId: string }
  | { type: 'goal'; goalId: string }
  | { type: 'raid'; found: number; coins: number; hay: number; lost: number; ate: number };

export type Rejection = 'NOT_ENOUGH_COINS' | 'BLOCKED' | 'OUT_OF_BOUNDS' | 'NOT_FOUND' | 'WRONG_STATE' | 'NOT_READY' | 'LOCKED' | 'UNKNOWN_ITEM' | 'FULL';

export type CommandResult =
  | { ok: true; state: FarmState; events: GameEvent[] }
  | { ok: false; reason: Rejection; message: string };

function reject(reason: Rejection, message: string): CommandResult {
  return { ok: false, reason, message };
}

/** Apply XP and coins, returning the new state and events, including any level-ups crossed. */
function reward(state: FarmState, catalog: Catalog, coins: number, xp: number, entityId: string, events: GameEvent[], isReward = false): FarmState {
  const next = { ...state, coins: state.coins + coins, xp: state.xp + xp };
  const flag = isReward ? { reward: true } : {};
  if (coins !== 0) events.push({ type: 'coins', amount: coins, at: { entityId }, ...flag });
  if (xp !== 0) events.push({ type: 'xp', amount: xp, at: { entityId }, ...flag });
  const level = levelForXp(next.xp, catalog.balance.levelThresholds);
  for (let l = state.level + 1; l <= level; l++) events.push({ type: 'levelUp', level: l });
  next.level = Math.max(state.level, level);
  let bonus = 0;
  for (let l = state.level + 1; l <= level; l++) bonus += l * catalog.balance.levelUpCoinsPerLevel;
  if (bonus > 0) {
    next.coins += bonus;
    events.push({ type: 'coins', amount: bonus, at: { entityId }, reward: true });
  }
  return next;
}

/** How many turns an item has: fields one, objects per catalog. */
export function turnsOf(e: { type: Entity['type']; defId?: string }, catalog: Catalog): number {
  if (e.type === 'field') return 1;
  return catalog.objects[e.defId!]?.turns ?? 1;
}

/** Can `e` go at (x, y) turned to `rot`? Returns a rejection or null. */
function checkSpot(state: FarmState, catalog: Catalog, e: { type: Entity['type']; defId?: string; id?: string }, x: number, y: number, rot: number): CommandResult | null {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return reject('OUT_OF_BOUNDS', 'That spot is outside your farm.');
  if (!Number.isInteger(rot) || rot < 0 || rot >= turnsOf(e, catalog)) return reject('WRONG_STATE', 'It cannot turn that way.');
  if (e.type === 'field' && (x % PLOT_SIZE !== 0 || y % PLOT_SIZE !== 0)) return reject('BLOCKED', 'Fields line up on the field grid.');
  const r = footprintAt(e, x, y, rot, catalog);
  if (r.x < 0 || r.y < 0 || r.x + r.w > state.width || r.y + r.h > state.height) return reject('OUT_OF_BOUNDS', 'That spot is outside your farm.');
  if (!buildOccupancy(state, catalog).isFree(r, e.id)) return reject('BLOCKED', 'Something is already there.');
  return null;
}

/**
 * Pure: settle the farm up to `now` (fields, silo, army, haystacks), then validate the command against it and
 * return the next state. Level rewards (new haystacks) are handed out in the same change.
 */
export function applyCommand(state: FarmState, cmd: Command, catalog: Catalog, now: number): CommandResult {
  const settled = settleFarm(state, catalog, now);
  const r = applyCore(settled, cmd, catalog, now);
  if (!r.ok) return r;
  return { ok: true, state: afterChange(r.state, r.events, catalog), events: r.events };
}

/** Counters, plus a new haystack in storage for each stack the level now allows. */
function afterChange(state: FarmState, events: GameEvent[], catalog: Catalog): FarmState {
  let s = state;
  let earned = 0, spent = 0;
  for (const ev of events) {
    if (ev.type !== 'coins' || ev.reward) continue;
    if (ev.amount > 0) earned += ev.amount;
    else spent -= ev.amount;
  }
  if (earned || spent) s = { ...s, stats: { ...s.stats, coins_earned: (s.stats.coins_earned ?? 0) + earned, coins_spent: (s.stats.coins_spent ?? 0) + spent } };
  const cfg = catalog.balance.haystacks;
  const have = haystacks(s, catalog).length + s.storage.filter((e) => isHaystack(e, catalog)).length;
  const allowed = stacksAllowed(s.level, catalog);
  for (let i = have; i < allowed; i++) {
    const id = `e${s.nextEntityNumber}`;
    const stack: StorableEntity = { id, type: 'object', defId: cfg.defId, x: 0, y: 0, rot: 0, hay: 0, needles: 0 };
    s = { ...s, nextEntityNumber: s.nextEntityNumber + 1, storage: [...s.storage, stack] };
    events.push({ type: 'stackUnlocked', entityId: id });
  }
  return s;
}

function applyCore(state: FarmState, cmd: Command, catalog: Catalog, now: number): CommandResult {
  const events: GameEvent[] = [];
  switch (cmd.type) {
    case 'BUY_FIELD': {
      const f = catalog.fields[cmd.cropId];
      if (!f) return reject('UNKNOWN_ITEM', 'That crop is not sold here.');
      if (state.level < f.level) return reject('LOCKED', `${f.name} fields unlock at level ${f.level}.`);
      const max = fieldsAllowed(state.level, catalog);
      if (state.entities.filter((e) => e.type === 'field').length >= max) return reject('FULL', `Level ${state.level} farms can have ${max} fields. Level up for more.`);
      if (state.coins < f.setupCoins) return reject('NOT_ENOUGH_COINS', `A ${f.name.toLowerCase()} field costs ${f.setupCoins} coins.`);
      const bad = checkSpot(state, catalog, { type: 'field' }, cmd.x, cmd.y, 0);
      if (bad) return bad;
      const id = `e${state.nextEntityNumber}`;
      const field: FieldEntity = { id, type: 'field', x: cmd.x, y: cmd.y, cropId: f.id };
      let s: FarmState = { ...state, nextEntityNumber: state.nextEntityNumber + 1, entities: [...state.entities, field] };
      events.push({ type: 'placed', entityId: id });
      s = reward(s, catalog, -f.setupCoins, f.xp, id, events);
      return { ok: true, state: s, events };
    }
    case 'SET_FIELD': {
      const e = findEntity(state, cmd.fieldId);
      if (!e || e.type !== 'field') return reject('NOT_FOUND', 'That field is gone.');
      const f = catalog.fields[cmd.cropId];
      if (!f) return reject('UNKNOWN_ITEM', 'That crop is not sold here.');
      if (e.cropId === f.id) return reject('WRONG_STATE', `That field already grows ${f.name.toLowerCase()}.`);
      if (state.level < f.level) return reject('LOCKED', `${f.name} fields unlock at level ${f.level}.`);
      if (state.coins < f.setupCoins) return reject('NOT_ENOUGH_COINS', `Switching to ${f.name.toLowerCase()} costs ${f.setupCoins} coins.`);
      let s: FarmState = { ...state, entities: state.entities.map((x) => (x.id === e.id ? { ...e, cropId: f.id } : x)) };
      s = reward(s, catalog, -f.setupCoins, 0, e.id, events);
      return { ok: true, state: s, events };
    }
    case 'BUY': {
      const def = catalog.objects[cmd.defId];
      if (!def || def.rewardOnly) return reject('UNKNOWN_ITEM', 'That item is not sold here.');
      if (state.level < def.level) return reject('LOCKED', `${def.name} unlocks at level ${def.level}.`);
      if (state.coins < def.coins) return reject('NOT_ENOUGH_COINS', `${def.name} costs ${def.coins} coins.`);
      const bad = checkSpot(state, catalog, { type: 'object', defId: def.id }, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const id = `e${state.nextEntityNumber}`;
      const ent: ObjectEntity = { id, type: 'object', defId: def.id, x: cmd.x, y: cmd.y, rot: cmd.rot };
      let s: FarmState = { ...state, nextEntityNumber: state.nextEntityNumber + 1, entities: [...state.entities, ent] };
      events.push({ type: 'placed', entityId: id });
      s = reward(s, catalog, -def.coins, def.purchaseXp, id, events);
      return { ok: true, state: s, events };
    }
    case 'MOVE': {
      const e = findEntity(state, cmd.entityId);
      if (!e) return reject('NOT_FOUND', 'That item is gone.');
      const bad = checkSpot(state, catalog, e, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const moved: Entity = e.type === 'field' ? { ...e, x: cmd.x, y: cmd.y } : { ...e, x: cmd.x, y: cmd.y, rot: cmd.rot };
      return { ok: true, state: { ...state, entities: state.entities.map((x) => (x.id === e.id ? moved : x)) }, events: [{ type: 'placed', entityId: e.id }] };
    }
    case 'LAYOUT': {
      const byId = new Map(cmd.moves.map((m) => [m.entityId, m]));
      if (byId.size !== cmd.moves.length) return reject('WRONG_STATE', 'Each item can only move once.');
      const next: Entity[] = [];
      for (const e of state.entities) {
        const m = byId.get(e.id);
        if (!m) {
          next.push(e);
          continue;
        }
        if (!Number.isInteger(m.rot) || m.rot < 0 || m.rot >= turnsOf(e, catalog)) return reject('WRONG_STATE', 'It cannot turn that way.');
        if (e.type === 'field' && (m.x % PLOT_SIZE !== 0 || m.y % PLOT_SIZE !== 0)) return reject('BLOCKED', 'Fields line up on the field grid.');
        next.push(e.type === 'field' ? { ...e, x: m.x, y: m.y } : { ...e, x: m.x, y: m.y, rot: m.rot });
      }
      if (cmd.moves.some((m) => !state.entities.some((e) => e.id === m.entityId))) return reject('NOT_FOUND', 'Something you moved is gone.');
      const s: FarmState = { ...state, entities: next, stats: bump(state.stats, 'layouts') };
      // The whole new layout must fit: inside the farm and nothing overlapping.
      const grid = buildOccupancy({ ...s, entities: [] }, catalog);
      for (const e of next) {
        const r = footprintAt(e, e.x, e.y, e.type === 'object' ? e.rot : 0, catalog);
        if (r.x < 0 || r.y < 0 || r.x + r.w > s.width || r.y + r.h > s.height) return reject('OUT_OF_BOUNDS', 'Something is outside your farm.');
        if (!grid.isFree(r)) return reject('BLOCKED', 'Two things overlap.');
        grid.fill(r, e.id);
      }
      return { ok: true, state: s, events };
    }
    case 'SELL': {
      const e = findEntity(state, cmd.entityId);
      if (!e) return reject('NOT_FOUND', 'That item is gone.');
      if (e.type === 'object' && catalog.objects[e.defId]?.fixed) return reject('WRONG_STATE', 'That stays on your farm. You can move it.');
      const coins = e.type === 'object' ? (catalog.objects[e.defId]?.sellCoins ?? 0) : 0;
      let s: FarmState = { ...state, entities: state.entities.filter((x) => x.id !== e.id) };
      events.push({ type: 'removed', entityId: e.id, at: { x: e.x, y: e.y }, coins });
      if (coins) s = reward(s, catalog, coins, 0, e.id, events);
      return { ok: true, state: s, events };
    }
    case 'STORE': {
      const e = findEntity(state, cmd.entityId);
      if (!e || e.type !== 'object') return reject('NOT_FOUND', 'Only items can go into storage.');
      if (catalog.objects[e.defId]?.fixed) return reject('WRONG_STATE', 'That stays on your farm. You can move it.');
      if (state.storage.length >= storageCapacity(state, catalog, e.id)) return reject('FULL', 'Your storage is full. Build a storage shed for more room.');
      return { ok: true, state: { ...state, entities: state.entities.filter((x) => x.id !== e.id), storage: [...state.storage, e] }, events };
    }
    case 'PLACE_STORED': {
      const e = state.storage.find((x) => x.id === cmd.storedId);
      if (!e) return reject('NOT_FOUND', 'That item is not in storage.');
      const bad = checkSpot(state, catalog, e, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const placed: ObjectEntity = { ...e, x: cmd.x, y: cmd.y, rot: cmd.rot };
      events.push({ type: 'placed', entityId: e.id });
      return { ok: true, state: { ...state, storage: state.storage.filter((x) => x.id !== e.id), entities: [...state.entities, placed] }, events };
    }
    case 'EXPAND': {
      const next = nextExpansion(state, catalog);
      if (!next) return reject('WRONG_STATE', 'Your farm is as big as it gets.');
      if (state.level < next.level) return reject('LOCKED', `The next size unlocks at level ${next.level}.`);
      if (state.coins < next.coins) return reject('NOT_ENOUGH_COINS', `The next size costs ${next.coins.toLocaleString()} coins.`);
      const size = next.plots * PLOT_SIZE;
      let s: FarmState = { ...state, width: size, height: size };
      events.push({ type: 'expanded', plots: next.plots });
      s = reward(s, catalog, -next.coins, 0, 'farm', events);
      return { ok: true, state: s, events };
    }
    case 'BUY_ANIMAL': {
      const a = catalog.animals[cmd.animalId];
      const n = cmd.count;
      if (!a) return reject('UNKNOWN_ITEM', 'That animal is not sold here.');
      if (!Number.isInteger(n) || n < 1) return reject('WRONG_STATE', 'Pick how many.');
      if (state.level < a.level) return reject('LOCKED', `${a.name}s join at level ${a.level}.`);
      const room = barnTier(state, catalog).size - armySpace(state, catalog);
      if (a.space * n > room) return reject('FULL', 'Your barn is full. Upgrade it for more room.');
      if (state.coins < a.coins * n) return reject('NOT_ENOUGH_COINS', `${n === 1 ? `A ${a.name.toLowerCase()}` : `${n} ${a.name.toLowerCase()}s`} cost${n === 1 ? 's' : ''} ${(a.coins * n).toLocaleString()} coins.`);
      let s: FarmState = { ...state, army: { ...state.army, [a.id]: (state.army[a.id] ?? 0) + n } };
      events.push({ type: 'animals', animalId: a.id, count: n });
      s = reward(s, catalog, -a.coins * n, a.xp * n, 'barn', events);
      return { ok: true, state: s, events };
    }
    case 'SELL_ANIMAL': {
      const a = catalog.animals[cmd.animalId];
      if (!a || !(state.army[a.id]! > 0)) return reject('NOT_FOUND', 'You have none of those.');
      const army = { ...state.army, [a.id]: state.army[a.id]! - 1 };
      if (!army[a.id]) delete army[a.id];
      let s: FarmState = { ...state, army };
      events.push({ type: 'animals', animalId: a.id, count: -1 });
      s = reward(s, catalog, Math.floor(a.coins * catalog.balance.animalResale), 0, 'barn', events);
      return { ok: true, state: s, events };
    }
    case 'UPGRADE': {
      const tiers = cmd.building === 'silo' ? catalog.balance.siloTiers : catalog.balance.barnTiers;
      const at = state.tiers[cmd.building];
      const next = tiers[at + 1];
      const name = cmd.building === 'silo' ? 'silo' : 'barn';
      if (!next) return reject('WRONG_STATE', `Your ${name} is as big as it gets.`);
      if (state.level < next.level) return reject('LOCKED', `The next ${name} size unlocks at level ${next.level}.`);
      if (state.coins < next.upgradeCoins) return reject('NOT_ENOUGH_COINS', `The upgrade costs ${next.upgradeCoins.toLocaleString()} coins.`);
      let s: FarmState = { ...state, tiers: { ...state.tiers, [cmd.building]: at + 1 } };
      events.push({ type: 'upgraded', building: cmd.building, tier: at + 1 });
      s = reward(s, catalog, -next.upgradeCoins, next.xp, cmd.building, events);
      return { ok: true, state: s, events };
    }
    case 'COLLECT_BANK': {
      const coins = Math.floor(state.silo.bank);
      if (coins < 1) return reject('NOT_READY', 'No coins yet. Your silo sells crops once it is full.');
      const silo = state.silo;
      const siloId = state.entities.find((e) => e.type === 'object' && catalog.objects[e.defId]?.role === 'silo')?.id ?? 'silo';
      let s: FarmState = { ...state, silo: { ...silo, bank: silo.bank - coins }, stats: bump(state.stats, 'bubbles') };
      s = reward(s, catalog, coins, Math.floor(coins / catalog.balance.bubbleCoinsPerXp), siloId, events);
      return { ok: true, state: s, events };
    }
    case 'MOVE_NEEDLE': {
      const from = findEntity(state, cmd.fromId), to = findEntity(state, cmd.toId);
      if (!from || !to || !isHaystack(from, catalog) || !isHaystack(to, catalog)) return reject('NOT_FOUND', 'Pick two haystacks on your farm.');
      if (from.id === to.id) return reject('WRONG_STATE', 'Pick another haystack.');
      if (!((from.needles ?? 0) > 0)) return reject('WRONG_STATE', 'That haystack has no needle.');
      const entities = state.entities.map((e) =>
        e.id === from.id ? { ...from, needles: (from.needles ?? 0) - 1 } : e.id === to.id ? { ...to, needles: (to.needles ?? 0) + 1 } : e);
      events.push({ type: 'needleMoved', fromId: from.id, toId: to.id });
      return { ok: true, state: { ...state, entities, stats: bump(state.stats, 'needles_moved') }, events };
    }
    case 'SETTINGS':
      return { ok: true, state: { ...state, settings: { ...state.settings, ...cmd.patch } }, events };
    case 'TUTORIAL': {
      if (!Number.isInteger(cmd.step) || cmd.step < 0) return reject('WRONG_STATE', 'Bad tutorial step.');
      return { ok: true, state: { ...state, tutorial: { step: cmd.step, done: cmd.done } }, events };
    }
    case 'CLAIM_GOAL': {
      const g = GOALS.find((x) => x.id === cmd.goalId);
      if (!g) return reject('UNKNOWN_ITEM', 'That goal does not exist.');
      if ((state.goals ?? []).includes(g.id)) return reject('WRONG_STATE', 'You already got that reward.');
      if (state.level < g.level || !g.done(state, catalog)) return reject('NOT_READY', `Not done yet: ${g.hint}`);
      let s: FarmState = { ...state, goals: [...(state.goals ?? []), g.id] };
      events.push({ type: 'goal', goalId: g.id });
      s = reward(s, catalog, g.coins, g.xp, 'farm', events, true);
      return { ok: true, state: s, events };
    }
    case 'NEXT_RIVAL': {
      const raid = state.raid ?? NEW_RAID;
      if (raid.active) return reject('WRONG_STATE', 'Finish the raid first.');
      const cost = catalog.balance.raids.skipCoinsPerLevel * state.level;
      if (state.coins < cost) return reject('NOT_ENOUGH_COINS', `Looking for another farm costs ${cost} coins.`);
      let s: FarmState = { ...state, raid: { ...raid, seed: raid.seed + 1 } };
      s = reward(s, catalog, -cost, 0, 'farm', events);
      return { ok: true, state: s, events };
    }
    case 'START_RAID': {
      const raid = state.raid ?? NEW_RAID;
      if (raid.readyAt > now) return reject('WRONG_STATE', 'Your animals are still resting after the last raid.');
      const army: Record<string, number> = {};
      for (const id of Object.keys(state.army)) { const n = fedCount(state, catalog, id); if (n > 0 && KINDS[id]) army[id] = n; }
      if (!Object.keys(army).length) return reject('WRONG_STATE', 'You need fed animals to raid. Buy some in the barn.');
      const active = { seed: raid.seed, tier: tierFor(state.level), army, startedAt: now };
      const s: FarmState = { ...state, raid: { seed: raid.seed + 1, readyAt: now + catalog.balance.raids.restMinutes * 60_000, active } };
      return { ok: true, state: s, events };
    }
    case 'RAID_RESULT': {
      const raid = state.raid ?? NEW_RAID;
      const act = raid.active;
      if (!act) return reject('WRONG_STATE', 'There is no raid going on.');
      if (!Number.isInteger(cmd.found) || cmd.found < 0 || cmd.found > 3) return reject('WRONG_STATE', 'A farm hides 3 needles.');
      const count = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
      for (const [k, n] of Object.entries(cmd.sent)) if (!Number.isInteger(n) || n < 0 || n > (act.army[k] ?? 0)) return reject('WRONG_STATE', 'Those animals could not go on this raid.');
      for (const [k, n] of Object.entries(cmd.lost)) if (!Number.isInteger(n) || n < 0 || n > (cmd.sent[k] ?? 0) || n > (state.army[k] ?? 0)) return reject('WRONG_STATE', 'Those animals did not go on this raid.');
      const farm = makeRival(act.seed, act.tier);
      if (count(cmd.lost) > farm.pen.cap) return reject('WRONG_STATE', 'The pen is not that big.');
      const loot = lootFor(act.tier);
      const coins = Math.round((loot.coins * cmd.found) / 3), hay = Math.round((loot.hay * cmd.found) / 3);
      const army = { ...state.army };
      for (const [k, n] of Object.entries(cmd.lost)) { army[k] = (army[k] ?? 0) - n; if (army[k]! <= 0) delete army[k]; }
      // the animals that came home are hungry: they eat hay from your own stacks
      let meal = 0;
      for (const [k, n] of Object.entries(cmd.sent)) meal += (KINDS[k]?.meal ?? 0) * (n - (cmd.lost[k] ?? 0));
      let s: FarmState = storeHay({ ...state, army }, catalog, hay);
      const fed = takeHay(s, catalog, meal);
      s = fed.state;
      const stats = { ...s.stats, raids: (s.stats.raids ?? 0) + 1, needles: (s.stats.needles ?? 0) + cmd.found, raid_coins: (s.stats.raid_coins ?? 0) + coins, animals_lost: (s.stats.animals_lost ?? 0) + count(cmd.lost), sweeps: (s.stats.sweeps ?? 0) + (cmd.found === 3 ? 1 : 0) };
      s = { ...s, ribbons: s.ribbons + cmd.found, stats, raid: { ...raid, active: null } };
      const xp = cmd.found * (catalog.balance.raids.xpPerNeedle + catalog.balance.raids.xpPerNeedlePerTier * act.tier);
      events.push({ type: 'raid', found: cmd.found, coins, hay, lost: count(cmd.lost), ate: Math.round(fed.taken) });
      s = reward(s, catalog, coins, xp, 'barn', events);
      return { ok: true, state: s, events };
    }
    case 'DAILY_HELP': {
      const day = new Date(now).toISOString().slice(0, 10);
      if (state.helpClaimedDay === day) return reject('WRONG_STATE', 'The county already helped you today. Come back tomorrow.');
      if (state.coins >= catalog.balance.dailyHelpCoins) return reject('WRONG_STATE', 'You still have coins to spend.');
      let s: FarmState = { ...state, helpClaimedDay: day };
      s = reward(s, catalog, catalog.balance.dailyHelpCoins, 0, 'farm', events, true);
      return { ok: true, state: s, events };
    }
  }
}

function bump(stats: Record<string, number>, key: string): Record<string, number> {
  return { ...stats, [key]: (stats[key] ?? 0) + 1 };
}

/** Room left in the barn. */
export function barnRoom(state: FarmState, catalog: Catalog): number {
  return barnTier(state, catalog).size - armySpace(state, catalog);
}

export { siloTier };
