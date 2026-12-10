import type { Catalog, ObjectDef, ProducerDef, VehicleAction } from '../catalog/types';
import { plantCrop, plotPhase } from '../domain/crops';
import { levelForXp } from '../domain/levels';
import { producerIsReady } from '../domain/producers';
import { fuelNow, masteryThresholds, nextExpansion, ribbonValue, spendFuel } from '../domain/progress';
import { hash01 } from '../domain/random';
import type { ContractSlot, Crate, Entity, FarmState, ObjectEntity, PlotEntity, ProducerEntity, Rotation, Settings, StorableEntity } from '../domain/state';
import { addStock, collectKitchen, newFarmBiz, settleKitchen, stockRoom } from '../domain/kitchen';
import { countProgress, isDone, newBoard, refreshBoard } from '../domain/contracts';
import { buildOccupancy, findEntity, footprintAt, PLOT_SIZE, storageCapacity } from './world';

/** Every change to a farm is one of these. Validation and the state change live here, never in sprite handlers. */
export type Command =
  | { type: 'PLOW'; x: number; y: number }
  | { type: 'REPLOW'; plotId: string }
  | { type: 'PLANT'; plotId: string; cropId: string }
  | { type: 'HARVEST'; plotId: string }
  | { type: 'COLLECT'; entityId: string }
  /** Buy a tree, animal, building or decoration and place it. Charged only when placed. */
  | { type: 'BUY'; defId: string; x: number; y: number; rot: Rotation }
  /** Move and/or turn anything on the farm. Keeps its identity, timers and crop. */
  | { type: 'MOVE'; entityId: string; x: number; y: number; rot: Rotation }
  /** Sell an item (5% back) or remove a plot (nothing back). */
  | { type: 'SELL'; entityId: string }
  | { type: 'STORE'; entityId: string }
  | { type: 'PLACE_STORED'; storedId: string; x: number; y: number; rot: Rotation }
  /** Make the farm bigger: the next size, paid with coins (level gate) or cash. */
  | { type: 'EXPAND'; pay: 'coins' | 'cash' }
  /** One vehicle pass over the 2x2 plots whose top-left plot starts at (x, y). */
  | { type: 'VEHICLE'; action: VehicleAction; x: number; y: number; cropId?: string }
  | { type: 'BUY_FUEL'; refillId: string }
  | { type: 'USE_FUEL'; refillId: string }
  /** Housing (spec 8.2): move animals/trees from the farm into a finished building, or one back out. */
  | { type: 'HOUSE_ADD'; buildingId: string; entityIds: string[] }
  | { type: 'HOUSE_TAKE'; buildingId: string; occupantId: string; x: number; y: number; rot: Rotation }
  /** Construction (spec 9.4): put the materials you have into a foundation; buy missing ones with coins. */
  | { type: 'BUILD'; buildingId: string }
  | { type: 'BUY_MATERIAL'; materialId: string; count: number }
  /** Crafting (spec 14.1). */
  | { type: 'CRAFT_START'; buildingId: string; recipeId: string }
  | { type: 'CRAFT_COLLECT'; buildingId: string }
  | { type: 'SELL_GOOD'; recipeId: string; count: number }
  /** Trade one of each item of a collection for its reward (spec 12.3). */
  | { type: 'REDEEM'; collectionId: string }
  /** Farm-to-table: take the restaurant's coin bubble. */
  | { type: 'BIZ_COLLECT'; entityId: string }
  | { type: 'BIZ_UPGRADE' }
  /** County Contracts: take a filled order's reward, hand in goods, or post/expire orders that are due. */
  | { type: 'CONTRACT_CLAIM'; slot: ContractSlot }
  | { type: 'CONTRACT_DELIVER'; slot: ContractSlot }
  | { type: 'BOARD_REFRESH' }
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'TUTORIAL'; step: number; done: boolean }
  | { type: 'DAILY_HELP' };

export type GameEvent =
  /** `reward` marks coins/XP from ribbons, mastery and the helping hand: they never count toward ribbons. */
  | { type: 'coins'; amount: number; at: { entityId: string }; reward?: boolean }
  | { type: 'xp'; amount: number; at: { entityId: string }; reward?: boolean }
  | { type: 'levelUp'; level: number }
  | { type: 'collected'; product: string; entityId: string; kind: 'tree' | 'animal'; defId?: string }
  | { type: 'harvested'; cropId: string; entityId: string; plantedAt?: number }
  | { type: 'award'; kind: 'ribbon' | 'mastery'; id: string; tier: number; coins: number; xp: number }
  | { type: 'expanded'; plots: number }
  | { type: 'vehicle'; action: VehicleAction; done: string[]; skipped: number; fuelUsed: number; stoppedBy: string | null }
  | { type: 'placed'; entityId: string }
  /** Something found while farming: a bushel, collectible or material (inventory key). */
  | { type: 'drop'; key: string; name: string; entityId: string }
  | { type: 'built'; entityId: string }
  | { type: 'crafted'; recipeId: string; entityId: string }
  | { type: 'redeemed'; collectionId: string }
  | { type: 'removed'; entityId: string; at: { x: number; y: number }; coins: number }
  /** A harvest went to the restaurant instead of the market. */
  | { type: 'stocked'; cropId: string; entityId: string }
  | { type: 'bizUnlocked' }
  | { type: 'boardUnlocked' }
  /** County Contracts: an order filled its last count, or was claimed. */
  | { type: 'contractFilled'; slot: ContractSlot }
  | { type: 'contractPosted'; slot: ContractSlot }
  | { type: 'contractClaimed'; slot: ContractSlot; coins: number };

export type Rejection =
  | 'NOT_ENOUGH_COINS'
  | 'BLOCKED'
  | 'OUT_OF_BOUNDS'
  | 'NOT_FOUND'
  | 'WRONG_STATE'
  | 'NOT_READY'
  | 'LOCKED'
  | 'UNKNOWN_ITEM'
  | 'FULL';

export type CommandResult =
  | { ok: true; state: FarmState; events: GameEvent[] }
  | { ok: false; reason: Rejection; message: string };

function reject(reason: Rejection, message: string): CommandResult {
  return { ok: false, reason, message };
}

function withEntity(state: FarmState, next: Entity): Entity[] {
  return state.entities.map((e) => (e.id === next.id ? next : e));
}

/** Apply XP and coins, returning the new state and events, including any level-ups crossed. */
function reward(state: FarmState, catalog: Catalog, coins: number, xp: number, entityId: string, events: GameEvent[], isReward = false): FarmState {
  const next = { ...state, coins: state.coins + coins, xp: state.xp + xp };
  const flag = isReward ? { reward: true } : {};
  if (coins !== 0) events.push({ type: 'coins', amount: coins, at: { entityId }, ...flag });
  if (xp !== 0) events.push({ type: 'xp', amount: xp, at: { entityId }, ...flag });
  const level = levelForXp(next.xp, catalog.balance.levelThresholds);
  for (let l = state.level + 1; l <= level; l++) events.push({ type: 'levelUp', level: l });
  if (level > state.level) next.cash = state.cash + (level - state.level) * catalog.balance.cashPerLevel;
  next.level = Math.max(state.level, level);
  return next;
}

/** How many turns an item has: animals face two ways, trees one, objects per catalog. */
export function turnsOf(e: { type: Entity['type']; defId?: string }, catalog: Catalog): number {
  if (e.type === 'plot') return 1;
  if (e.type === 'producer') return catalog.producers[e.defId!]?.kind === 'animal' ? 2 : 1;
  return catalog.objects[e.defId!]?.turns ?? 1;
}

/** Can `e` go at (x, y) turned to `rot`? Returns a rejection or null. */
function checkSpot(state: FarmState, catalog: Catalog, e: { type: Entity['type']; defId?: string; id?: string }, x: number, y: number, rot: number): CommandResult | null {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return reject('OUT_OF_BOUNDS', 'That spot is outside your farm.');
  if (!Number.isInteger(rot) || rot < 0 || rot >= turnsOf(e, catalog)) return reject('WRONG_STATE', 'It cannot turn that way.');
  if (e.type === 'plot' && (x % PLOT_SIZE !== 0 || y % PLOT_SIZE !== 0)) return reject('BLOCKED', 'Plots line up on the field grid.');
  const r = footprintAt(e, x, y, rot, catalog);
  if (r.x < 0 || r.y < 0 || r.x + r.w > state.width || r.y + r.h > state.height) return reject('OUT_OF_BOUNDS', 'That spot is outside your farm.');
  if (!buildOccupancy(state, catalog).isFree(r, e.id)) return reject('BLOCKED', 'Something is already there.');
  return null;
}

/** Put a stored or new item on the farm at a spot, with its turn. */
function placed<T extends StorableEntity>(e: T, x: number, y: number, rot: Rotation): T {
  if (e.type === 'producer') return { ...e, x, y, facing: (rot % 2) as 0 | 1 };
  return { ...e, x, y, rot };
}

/**
 * Pure: validate the command against the committed state and return the next state,
 * with ribbon counters, mastery stars and ribbons settled in the same change (spec 12).
 */
export function applyCommand(state: FarmState, cmd: Command, catalog: Catalog, now: number): CommandResult {
  const r = applyCore(state, cmd, catalog, now);
  if (!r.ok) return r;
  return { ok: true, state: settle(r.state, r.events, catalog, now), events: r.events };
}

/** Update counters from what just happened, then award any mastery stars and ribbons now earned. */
function settle(state: FarmState, events: GameEvent[], catalog: Catalog, now: number): FarmState {
  const stats = { ...state.stats };
  const mastery = { ...state.mastery };
  const add = (k: string, n: number) => (stats[k] = (stats[k] ?? 0) + n);
  const harvested: { cropId: string; entityId: string }[] = [];
  const counted: { kind: 'crop' | 'product'; id: string; plantedAt?: number }[] = [];
  for (const ev of events) {
    if (ev.type === 'harvested') counted.push({ kind: 'crop', id: ev.cropId, plantedAt: ev.plantedAt });
    else if (ev.type === 'collected' && ev.defId) counted.push({ kind: 'product', id: ev.defId });
    if (ev.type === 'coins' && !ev.reward) add(ev.amount > 0 ? 'coins_earned' : 'coins_spent', Math.abs(ev.amount));
    else if (ev.type === 'harvested') {
      add('crops_harvested', 1);
      harvested.push(ev);
    } else if (ev.type === 'collected') add(ev.kind === 'tree' ? 'trees_harvested' : 'animal_collections', 1);
  }
  let s: FarmState = { ...state, stats };
  s = rollDrops(s, events, catalog, now);
  const cfg = catalog.balance.mastery;
  // Mastery counts start at level 10 (spec 12.1).
  if (s.level >= cfg.unlockLevel) {
    for (const h of harvested) {
      mastery[h.cropId] = (mastery[h.cropId] ?? 0) + 1;
      if ((s.achievements[`mastery:${h.cropId}`] ?? 0) >= 3 && hash01('mastery-bonus', h.entityId, now) < cfg.bonusXpChance) {
        s = reward(s, catalog, 0, 1, h.entityId, events, true);
      }
    }
    s = { ...s, mastery };
    for (const cropId of new Set(harvested.map((h) => h.cropId))) {
      const crop = catalog.crops[cropId];
      if (!crop) continue;
      const t = masteryThresholds(crop, cfg);
      let tier = s.achievements[`mastery:${cropId}`] ?? 0;
      while (tier < 3 && (mastery[cropId] ?? 0) >= t[tier]!) {
        tier++;
        const coins = cfg.rewardCoins[tier - 1]!, xp = cfg.rewardXp[tier - 1]!;
        s = { ...s, achievements: { ...s.achievements, [`mastery:${cropId}`]: tier }, awards: [...s.awards, { kind: 'mastery', id: cropId, tier, at: now }] };
        if (tier === 3 && catalog.objects[`mastery_sign_${cropId}`]) {
          const id = `e${s.nextEntityNumber}`;
          s = { ...s, nextEntityNumber: s.nextEntityNumber + 1, giftBox: [...s.giftBox, { id, type: 'object', defId: `mastery_sign_${cropId}`, x: 0, y: 0, rot: 0 }] };
        }
        events.push({ type: 'award', kind: 'mastery', id: cropId, tier, coins, xp });
        s = reward(s, catalog, coins, xp, 'farm', events, true);
      }
    }
  }
  // Ribbons: a tier once earned is kept for good, even if items are sold later.
  for (const rb of catalog.balance.ribbons) {
    const value = ribbonValue(s, catalog, rb.id);
    let tier = s.achievements[rb.id] ?? 0;
    while (tier < 4 && value >= rb.thresholds[tier]!) {
      tier++;
      const coins = catalog.balance.ribbonRewardCoins[tier - 1]!, xp = catalog.balance.ribbonRewardXp[tier - 1]!;
      s = { ...s, achievements: { ...s.achievements, [rb.id]: tier }, awards: [...s.awards, { kind: 'ribbon', id: rb.id, tier, at: now }] };
      events.push({ type: 'award', kind: 'ribbon', id: rb.id, tier, coins, xp });
      s = reward(s, catalog, coins, xp, 'farm', events, true);
    }
  }
  // Farm-to-table unlocks once: the farm stand arrives in the rewards box, ready to place.
  const biz = catalog.balance.farmBiz;
  if (s.level >= biz.unlockLevel && !s.farmBiz) {
    const n = s.nextEntityNumber;
    const stand: StorableEntity = { id: `e${n}`, type: 'object', defId: biz.tiers[0]!.defId, x: 0, y: 0, rot: 0 };
    s = { ...s, farmBiz: newFarmBiz(now), nextEntityNumber: n + 1, giftBox: [...s.giftBox, stand] };
    events.push({ type: 'bizUnlocked' });
  }
  // County Contracts unlock once: the board arrives in the rewards box. Orders post once it is placed.
  const cc = catalog.balance.contracts;
  if (s.level >= cc.unlockLevel && !s.contracts) {
    const n = s.nextEntityNumber;
    const board: StorableEntity = { id: `e${n}`, type: 'object', defId: cc.boardDefId, x: 0, y: 0, rot: 0 };
    s = { ...s, contracts: newBoard(now), nextEntityNumber: n + 1, giftBox: [...s.giftBox, board] };
    events.push({ type: 'boardUnlocked' });
  }
  if (s.contracts) {
    // Expire first, so a harvest after a deadline never counts; then count, then post what is due.
    const posted = s.contracts.slots;
    s = refreshBoard(s, catalog, now);
    const before = s.contracts!.slots;
    for (const slot of ['rush', 'daily', 'big'] as const) {
      if (before[slot] && before[slot] !== posted[slot] && before[slot]!.postedAt === now) events.push({ type: 'contractPosted', slot });
    }
    s = countProgress(s, counted, now);
    for (const slot of ['rush', 'daily', 'big'] as const) {
      const a = before[slot], b = s.contracts!.slots[slot];
      if (a && b && !isDone(a) && isDone(b)) events.push({ type: 'contractFilled', slot });
    }
  }
  return s;
}

/** The restaurant on the farm, if placed. */
export function bizPlaces(state: FarmState, catalog: Catalog): { restaurant?: ObjectEntity } {
  for (const e of state.entities) {
    if (e.type === 'object' && catalog.objects[e.defId]?.restaurantTier !== undefined) return { restaurant: e };
  }
  return {};
}

/** Where a harvest goes: into the restaurant while it has room, otherwise sold now as in the classic game. */
function routeHarvest(state: FarmState, catalog: Catalog, crate: Crate, plotId: string, now: number, events: GameEvent[]): FarmState {
  const biz = state.farmBiz;
  const cfg = catalog.balance.farmBiz;
  if (biz && bizPlaces(state, catalog).restaurant) {
    const settled = settleKitchen(biz, cfg, now);
    if (stockRoom(settled, cfg) > 0) {
      events.push({ type: 'stocked', cropId: crate.cropId, entityId: plotId });
      return { ...state, farmBiz: addStock(settled, [crate], now) };
    }
  }
  return reward(state, catalog, crate.coins, 0, plotId, events);
}

function addInv(inv: Record<string, number>, key: string, n: number): Record<string, number> {
  const next = { ...inv };
  const v = (next[key] ?? 0) + n;
  if (v > 0) next[key] = v;
  else delete next[key];
  return next;
}

/**
 * Finds from farming (spec 12.3, 14.1): each harvest may give a bushel of that crop; harvests and collections may give
 * a collectible or a building material. Rolls are a hash of the farm, item and time, so a retry cannot reroll.
 */
function rollDrops(state: FarmState, events: GameEvent[], catalog: Catalog, now: number): FarmState {
  const d = catalog.balance.drops;
  let inv = state.inventory;
  const found: GameEvent[] = [];
  const give = (key: string, name: string, entityId: string) => {
    inv = addInv(inv, key, 1);
    found.push({ type: 'drop', key, name, entityId });
  };
  for (const ev of events) {
    let source: 'crop' | 'animal' | 'tree';
    let entityId: string;
    if (ev.type === 'harvested') {
      source = 'crop';
      entityId = ev.entityId;
      const crop = catalog.crops[ev.cropId];
      if (crop && hash01(state.farmId, 'bushel', entityId, now) < d.bushel && (inv[`bushel:${crop.id}`] ?? 0) < d.bushelCap) give(`bushel:${crop.id}`, `${crop.name} bushel`, entityId);
    } else if (ev.type === 'collected') {
      source = ev.kind;
      entityId = ev.entityId;
    } else continue;
    const cols = Object.values(catalog.collections).filter((c) => c.source === source);
    if (cols.length && hash01(state.farmId, 'collectible', entityId, now) < d.collectible) {
      const col = cols[Math.floor(hash01(state.farmId, 'which-collection', entityId, now) * cols.length)]!;
      const total = col.items.reduce((n, it) => n + it.weight, 0);
      let pick = hash01(state.farmId, 'which-item', entityId, now) * total;
      const item = col.items.find((it) => (pick -= it.weight) < 0) ?? col.items[col.items.length - 1]!;
      give(`col:${item.id}`, item.name, entityId);
    }
    const mats = Object.values(catalog.materials);
    if (mats.length && hash01(state.farmId, 'material', entityId, now) < d.material) {
      const m = mats[Math.floor(hash01(state.farmId, 'which-material', entityId, now) * mats.length)]!;
      give(`mat:${m.id}`, m.name, entityId);
    }
  }
  events.push(...found);
  return inv === state.inventory ? state : { ...state, inventory: inv };
}

/** Housing that takes this producer (any fruit tree when it accepts 'tree'). */
export function housingAccepts(building: ObjectDef | undefined, producer: ProducerDef | undefined): boolean {
  if (!building?.housing || !producer) return false;
  return building.housing.accepts.includes(producer.id) || (producer.kind === 'tree' && building.housing.accepts.includes('tree'));
}

/** Materials a foundation still needs. */
export function materialsNeeded(e: ObjectEntity, catalog: Catalog): Record<string, number> {
  const def = catalog.objects[e.defId];
  if (!def?.construction || !e.build) return {};
  const out: Record<string, number> = {};
  for (const [m, n] of Object.entries(def.construction.materials)) {
    const left = n - (e.build[m] ?? 0);
    if (left > 0) out[m] = left;
  }
  return out;
}

const VEHICLE_FOR: Record<VehicleAction, string> = { plow: 'plow', seed: 'seed', harvest: 'harvest', combine: 'combine' };

/** Validate and apply one command, without the progress bookkeeping. */
function applyCore(state: FarmState, cmd: Command, catalog: Catalog, now: number): CommandResult {
  const bal = catalog.balance;
  const events: GameEvent[] = [];

  switch (cmd.type) {
    case 'REPLOW': {
      if (state.coins < bal.plowCost) return reject('NOT_ENOUGH_COINS', `Plowing costs ${bal.plowCost} coins.`);
      const plot = findEntity(state, cmd.plotId);
      if (!plot || plot.type !== 'plot') return reject('NOT_FOUND', 'That plot is gone.');
      const phase = plotPhase(plot, now);
      if (phase !== 'fallow' && phase !== 'withered') return reject('WRONG_STATE', 'Only empty or withered plots can be plowed again.');
      const nextPlot: PlotEntity = { ...plot, crop: null, fallow: false };
      const s = reward({ ...state, entities: withEntity(state, nextPlot) }, catalog, -bal.plowCost, bal.plowXp, plot.id, events);
      return { ok: true, state: s, events };
    }

    case 'PLOW': {
      if (state.coins < bal.plowCost) return reject('NOT_ENOUGH_COINS', `Plowing costs ${bal.plowCost} coins.`);
      const rect = { x: cmd.x, y: cmd.y, w: PLOT_SIZE, h: PLOT_SIZE };
      if (rect.x < 0 || rect.y < 0 || rect.x + 4 > state.width || rect.y + 4 > state.height) {
        return reject('OUT_OF_BOUNDS', 'That spot is outside your farm.');
      }
      if (!buildOccupancy(state, catalog).isFree(rect)) return reject('BLOCKED', 'Something is already there.');
      const id = `e${state.nextEntityNumber}`;
      const plot: PlotEntity = { id, type: 'plot', x: rect.x, y: rect.y, crop: null, fallow: false };
      const s = reward(
        { ...state, entities: [...state.entities, plot], nextEntityNumber: state.nextEntityNumber + 1 },
        catalog, -bal.plowCost, bal.plowXp, id, events,
      );
      return { ok: true, state: s, events };
    }

    case 'PLANT': {
      const plot = findEntity(state, cmd.plotId);
      if (!plot || plot.type !== 'plot') return reject('NOT_FOUND', 'That plot is gone.');
      if (plotPhase(plot, now) !== 'plowed') return reject('WRONG_STATE', 'Seeds go on a freshly plowed plot.');
      const def = catalog.crops[cmd.cropId];
      if (!def) return reject('UNKNOWN_ITEM', 'Unknown seed.');
      if (def.level > state.level) return reject('LOCKED', `${def.name} unlock at level ${def.level}.`);
      if (state.coins < def.seedCost) return reject('NOT_ENOUGH_COINS', `${def.name} seeds cost ${def.seedCost} coins.`);
      const crop = plantCrop(def, catalog.version, bal, now, state.farmId, plot.id);
      const s = reward({ ...state, entities: withEntity(state, { ...plot, crop }) }, catalog, -def.seedCost, def.seedXp, plot.id, events);
      return { ok: true, state: s, events };
    }

    case 'HARVEST': {
      const plot = findEntity(state, cmd.plotId);
      if (!plot || plot.type !== 'plot') return reject('NOT_FOUND', 'That plot is gone.');
      const phase = plotPhase(plot, now);
      if (phase === 'growing') return reject('NOT_READY', 'Not ready yet.');
      if (phase !== 'ripe' || !plot.crop) return reject('WRONG_STATE', 'Nothing to harvest here.');
      const coins = plot.crop.harvestCoins;
      const cropId = plot.crop.cropId;
      const plantedAt = plot.crop.plantedAt;
      let s: FarmState = { ...state, entities: withEntity(state, { ...plot, crop: null, fallow: true }) };
      s = routeHarvest(s, catalog, { cropId, coins }, plot.id, now, events);
      events.push({ type: 'harvested', cropId, entityId: plot.id, plantedAt });
      return { ok: true, state: s, events };
    }

    case 'COLLECT': {
      const e = findEntity(state, cmd.entityId);
      if (e && e.type === 'object' && catalog.objects[e.defId]?.housing) {
        // Housing: collect every ready occupant at once; only those restart (spec 8.2).
        if (e.build) return reject('WRONG_STATE', 'Finish building it first.');
        let total = 0;
        const occ = (e.occupants ?? []).map((o) => {
          const d = catalog.producers[o.defId];
          if (!d || !producerIsReady(o, d, now)) return o;
          total += d.returnCoins;
          events.push({ type: 'collected', product: d.product, entityId: o.id, kind: d.kind, defId: d.id });
          return { ...o, cycleStartedAt: now };
        });
        if (!total) return reject('NOT_READY', (e.occupants ?? []).length ? 'Nothing inside is ready yet.' : 'It is empty. Move animals or trees in first.');
        const evs = events.splice(0);
        const s = reward({ ...state, entities: withEntity(state, { ...e, occupants: occ }) }, catalog, total, 0, e.id, events);
        events.push(...evs);
        return { ok: true, state: s, events };
      }
      if (!e || e.type !== 'producer') return reject('NOT_FOUND', 'Nothing to collect here.');
      const def = catalog.producers[e.defId];
      if (!def) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (!producerIsReady(e, def, now)) return reject('NOT_READY', `The ${def.name.toLowerCase()} isn't ready yet.`);
      let s: FarmState = { ...state, entities: withEntity(state, { ...e, cycleStartedAt: now }) };
      s = reward(s, catalog, def.returnCoins, 0, e.id, events);
      events.push({ type: 'collected', product: def.product, entityId: e.id, kind: def.kind, defId: def.id });
      return { ok: true, state: s, events };
    }

    case 'BUY': {
      const pdef = catalog.producers[cmd.defId];
      const odef = catalog.objects[cmd.defId];
      const def = pdef ?? odef;
      if (!def) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (def.coins === null || def.level === null || (odef && odef.rewardOnly)) return reject('LOCKED', `The ${def.name} is not sold in the market.`);
      if (def.level > state.level) return reject('LOCKED', `${def.name} unlocks at level ${def.level}.`);
      if (state.coins < def.coins) return reject('NOT_ENOUGH_COINS', `${def.name} costs ${def.coins} coins.`);
      const type = pdef ? 'producer' : 'object';
      const bad = checkSpot(state, catalog, { type, defId: def.id }, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const id = `e${state.nextEntityNumber}`;
      const fresh: StorableEntity = pdef
        ? ({ id, type: 'producer', defId: def.id, x: 0, y: 0, cycleStartedAt: now, facing: 0 } satisfies ProducerEntity)
        : ({ id, type: 'object', defId: def.id, x: 0, y: 0, rot: 0, ...(odef?.construction ? { build: {} } : {}) } satisfies ObjectEntity);
      const e = placed(fresh, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: id });
      // The first vehicle comes with a full tank. Selling and buying again never refills it (spec 11).
      const vehicle = odef?.kind === 'vehicle' && !state.vehicle ? { fuel: bal.fuel.firstFill, fuelUpdatedAt: now } : state.vehicle;
      const s = reward(
        { ...state, entities: [...state.entities, e], nextEntityNumber: state.nextEntityNumber + 1, vehicle },
        catalog, -def.coins, def.purchaseXp, id, events,
      );
      return { ok: true, state: s, events };
    }

    case 'EXPAND': {
      const next = nextExpansion(state, catalog);
      if (!next) return reject('WRONG_STATE', 'Your farm is as big as it gets for now.');
      let s: FarmState;
      if (cmd.pay === 'coins') {
        if (state.level < next.level) return reject('LOCKED', `The ${next.plots}x${next.plots} farm opens at level ${next.level}.`);
        if (state.coins < next.coins) return reject('NOT_ENOUGH_COINS', `It costs ${next.coins.toLocaleString('en-US')} coins.`);
        s = reward(state, catalog, -next.coins, 0, 'farm', events);
      } else {
        if (state.cash < next.cash) return reject('NOT_ENOUGH_COINS', `It costs ${next.cash} cash.`);
        s = { ...state, cash: state.cash - next.cash };
      }
      // New land is added on the far sides, so nothing already placed moves (spec 10.3).
      s = { ...s, width: next.plots * 4, height: next.plots * 4 };
      events.push({ type: 'expanded', plots: next.plots });
      return { ok: true, state: s, events };
    }

    case 'BUY_FUEL': {
      const can = bal.fuelRefills.find((f) => f.id === cmd.refillId);
      if (!can) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (state.cash < can.cash) return reject('NOT_ENOUGH_COINS', `${can.name} costs ${can.cash} cash.`);
      return { ok: true, state: { ...state, cash: state.cash - can.cash, inventory: { ...state.inventory, [can.id]: (state.inventory[can.id] ?? 0) + 1 } }, events };
    }

    case 'USE_FUEL': {
      const can = bal.fuelRefills.find((f) => f.id === cmd.refillId);
      if (!can || !(state.inventory[can.id]! > 0)) return reject('NOT_FOUND', 'You have none of those.');
      if (!state.vehicle) return reject('WRONG_STATE', 'Buy a vehicle first.');
      if (fuelNow(state.vehicle, bal.fuel, now) + can.fuel > bal.fuel.capacity) return reject('FULL', 'Your tank is too full for this one. Use some fuel first.');
      const left = state.inventory[can.id]! - 1;
      const inventory = { ...state.inventory };
      if (left > 0) inventory[can.id] = left;
      else delete inventory[can.id];
      return { ok: true, state: { ...state, inventory, vehicle: spendFuel(state.vehicle, bal.fuel, now, can.fuel) }, events };
    }

    case 'VEHICLE': {
      const owned = state.entities.some((e) => e.type === 'object' && catalog.objects[e.defId]?.vehicleAction === VEHICLE_FOR[cmd.action]);
      if (!owned) return reject('LOCKED', 'Put that vehicle on your farm first.');
      if (cmd.x % PLOT_SIZE !== 0 || cmd.y % PLOT_SIZE !== 0) return reject('OUT_OF_BOUNDS', 'Vehicles work on whole plots.');
      if ((cmd.action === 'seed' || cmd.action === 'combine') && !cmd.cropId) return reject('WRONG_STATE', 'Pick a seed first.');
      let s = state;
      let fuel = fuelNow(state.vehicle, bal.fuel, now);
      const done: string[] = [];
      let skipped = 0;
      let stoppedBy: string | null = null;
      // Row by row, left to right (spec 11). Skip what does not apply; stop at the first plot we cannot pay for.
      for (const [dx, dy] of [[0, 0], [PLOT_SIZE, 0], [0, PLOT_SIZE], [PLOT_SIZE, PLOT_SIZE]] as const) {
        const x = cmd.x + dx, y = cmd.y + dy;
        const plot = s.entities.find((e): e is PlotEntity => e.type === 'plot' && e.x === x && e.y === y);
        const phase = plot ? plotPhase(plot, now) : null;
        let steps: Command[] = [];
        if (cmd.action === 'plow') {
          if (!plot && x + PLOT_SIZE <= s.width && y + PLOT_SIZE <= s.height && buildOccupancy(s, catalog).isFree({ x, y, w: PLOT_SIZE, h: PLOT_SIZE })) steps = [{ type: 'PLOW', x, y }];
          else if (plot && (phase === 'fallow' || phase === 'withered')) steps = [{ type: 'REPLOW', plotId: plot.id }];
        } else if (cmd.action === 'seed') {
          if (plot && phase === 'plowed') steps = [{ type: 'PLANT', plotId: plot.id, cropId: cmd.cropId! }];
        } else if (cmd.action === 'harvest') {
          if (plot && phase === 'ripe') steps = [{ type: 'HARVEST', plotId: plot.id }];
        } else if (plot && phase === 'ripe') {
          steps = [{ type: 'HARVEST', plotId: plot.id }, { type: 'REPLOW', plotId: plot.id }, { type: 'PLANT', plotId: plot.id, cropId: cmd.cropId! }];
        }
        if (!steps.length) {
          skipped++;
          continue;
        }
        if (fuel < 1) {
          stoppedBy = 'Out of fuel.';
          break;
        }
        // Each plot is all-or-nothing.
        let t = s;
        const evs: GameEvent[] = [];
        let failed: CommandResult | null = null;
        for (const step of steps) {
          const r = applyCore(t, step, catalog, now);
          if (!r.ok) {
            failed = r;
            break;
          }
          t = r.state;
          evs.push(...r.events);
        }
        if (failed && !failed.ok) {
          if (failed.reason === 'NOT_ENOUGH_COINS' || failed.reason === 'LOCKED') {
            stoppedBy = failed.message;
            break;
          }
          skipped++;
          continue;
        }
        s = t;
        events.push(...evs);
        fuel--;
        done.push(plot?.id ?? (s.entities.find((e) => e.type === 'plot' && e.x === x && e.y === y)?.id ?? ''));
      }
      if (!done.length) return reject(stoppedBy ? 'NOT_ENOUGH_COINS' : 'WRONG_STATE', stoppedBy ?? 'Nothing here for that vehicle to do.');
      const used = done.length;
      s = { ...s, vehicle: spendFuel(state.vehicle ?? { fuel: 0, fuelUpdatedAt: now }, bal.fuel, now, -used) };
      events.push({ type: 'vehicle', action: cmd.action, done, skipped, fuelUsed: used, stoppedBy });
      return { ok: true, state: s, events };
    }

    case 'MOVE': {
      const e = findEntity(state, cmd.entityId);
      if (!e) return reject('NOT_FOUND', 'That is gone.');
      const bad = checkSpot(state, catalog, e, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const next: Entity = e.type === 'plot' ? { ...e, x: cmd.x, y: cmd.y } : placed(e, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: e.id });
      return { ok: true, state: { ...state, entities: withEntity(state, next) }, events };
    }

    case 'SELL': {
      const e = findEntity(state, cmd.entityId);
      if (!e) return reject('NOT_FOUND', 'That is gone.');
      const rest = state.entities.filter((x) => x.id !== e.id);
      const fp = footprintAt(e, e.x, e.y, e.type === 'object' ? e.rot : 0, catalog);
      const at = { x: fp.x + fp.w / 2, y: fp.y + fp.h / 2 };
      if (e.type === 'object' && e.occupants?.length) return reject('WRONG_STATE', 'Take everything out of it first.');
      if (e.type === 'object' && e.craft) return reject('WRONG_STATE', 'Collect what it is making first.');
      if (e.type === 'object' && catalog.objects[e.defId]?.fixed) return reject('WRONG_STATE', `The ${catalog.objects[e.defId]!.name} stays on your farm. You can move it.`);
      if (e.type === 'plot') {
        events.push({ type: 'removed', entityId: e.id, at, coins: 0 });
        return { ok: true, state: { ...state, entities: rest }, events };
      }
      if (e.type === 'object' && storageCapacity(state, catalog, e.id) < state.storage.length) {
        return reject('FULL', 'Your storage would be too full. Take some things out first.');
      }
      const coins = sellValue(e, catalog);
      events.push({ type: 'removed', entityId: e.id, at, coins });
      return { ok: true, state: { ...state, entities: rest, coins: state.coins + coins }, events };
    }

    case 'STORE': {
      const e = findEntity(state, cmd.entityId);
      if (!e) return reject('NOT_FOUND', 'That is gone.');
      if (e.type === 'plot') return reject('WRONG_STATE', 'Plots cannot be stored.');
      if (e.type === 'object' && catalog.objects[e.defId]?.fixed) return reject('WRONG_STATE', `The ${catalog.objects[e.defId]!.name} stays on your farm. You can move it.`);
      if (e.type === 'object' && e.occupants?.length) return reject('WRONG_STATE', 'Take everything out of it first.');

      const cap = storageCapacity(state, catalog, e.id);
      if (state.storage.length + 1 > cap) {
        return reject('FULL', cap === 0 ? 'Build a storage shed to store things.' : 'Your storage is full.');
      }
      const fp = footprintAt(e, e.x, e.y, e.type === 'object' ? e.rot : 0, catalog);
      events.push({ type: 'removed', entityId: e.id, at: { x: fp.x + fp.w / 2, y: fp.y + fp.h / 2 }, coins: 0 });
      return { ok: true, state: { ...state, entities: state.entities.filter((x) => x.id !== e.id), storage: [...state.storage, e] }, events };
    }

    case 'PLACE_STORED': {
      // From storage or from the gift box (rewards).
      const inGifts = !state.storage.some((x) => x.id === cmd.storedId);
      const item = (inGifts ? state.giftBox : state.storage).find((x) => x.id === cmd.storedId);
      if (!item) return reject('NOT_FOUND', 'That is not in storage.');
      const bad = checkSpot(state, catalog, item, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const e = placed(item, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: e.id });
      const rest = { [inGifts ? 'giftBox' : 'storage']: (inGifts ? state.giftBox : state.storage).filter((x) => x.id !== item.id) };
      return { ok: true, state: { ...state, entities: [...state.entities, e], ...rest }, events };
    }

    case 'BIZ_COLLECT': {
      const biz = state.farmBiz;
      const cfg = bal.farmBiz;
      const { restaurant } = bizPlaces(state, catalog);
      if (!biz || !restaurant || restaurant.id !== cmd.entityId) return reject('NOT_FOUND', 'Place your restaurant on the farm first.');
      const got = collectKitchen(biz, cfg, now);
      if (got.coins < 1) return reject('NOT_READY', got.biz.stock.length ? 'No coins yet. Check back soon.' : 'It has no crops to cook. Harvest some!');
      const s = reward({ ...state, farmBiz: got.biz }, catalog, got.coins, 0, restaurant.id, events);
      return { ok: true, state: s, events };
    }

    case 'BIZ_UPGRADE': {
      const biz = state.farmBiz;
      const cfg = bal.farmBiz;
      const { restaurant } = bizPlaces(state, catalog);
      if (!biz || !restaurant) return reject('NOT_FOUND', 'Place your restaurant on the farm first.');
      const next = cfg.tiers[biz.tier + 1];
      if (!next) return reject('WRONG_STATE', 'It is as big as it gets.');
      if (state.coins < next.upgradeCoins) return reject('NOT_ENOUGH_COINS', `The ${next.name} costs ${next.upgradeCoins.toLocaleString('en-US')} coins.`);
      // Crates finished before the upgrade are paid at the old rate.
      const settled = settleKitchen(biz, cfg, now);
      const entities = withEntity(state, { ...restaurant, defId: next.defId });
      events.push({ type: 'placed', entityId: restaurant.id });
      const s = reward({ ...state, entities, farmBiz: { ...settled, tier: biz.tier + 1 } }, catalog, -next.upgradeCoins, 0, restaurant.id, events);
      return { ok: true, state: s, events };
    }

    case 'BOARD_REFRESH':
      // The board's post/expire work happens when every command settles; this one just gives it a turn.
      if (!state.contracts) return reject('LOCKED', `County Contracts open at level ${bal.contracts.unlockLevel}.`);
      return { ok: true, state, events };

    case 'CONTRACT_DELIVER': {
      const c = state.contracts?.slots[cmd.slot];
      if (!c) return reject('NOT_FOUND', 'That order is gone.');
      if (now > c.endsAt) return reject('WRONG_STATE', 'That order has run out of time.');
      let inv = state.inventory;
      let given = 0;
      const items = c.items.map((it) => {
        if (it.kind !== 'good' || it.have >= it.need) return it;
        const use = Math.min(it.need - it.have, inv[`good:${it.id}`] ?? 0);
        if (use <= 0) return it;
        inv = addInv(inv, `good:${it.id}`, -use);
        given += use;
        return { ...it, have: it.have + use };
      });
      if (!given) return reject('NOT_FOUND', 'You have none of the goods it asks for. Make some at your bakery or winery.');
      const next = { ...c, items };
      if (isDone(next)) events.push({ type: 'contractFilled', slot: cmd.slot });
      return { ok: true, state: { ...state, inventory: inv, contracts: { ...state.contracts!, slots: { ...state.contracts!.slots, [cmd.slot]: next } } }, events };
    }

    case 'CONTRACT_CLAIM': {
      const board = state.contracts;
      const c = board?.slots[cmd.slot];
      if (!board || !c) return reject('NOT_FOUND', 'That order is gone.');
      if (!isDone(c)) return reject('NOT_READY', 'Fill the whole order first.');
      let inv = state.inventory;
      for (const [m, n] of Object.entries(c.reward.materials)) if (n > 0) inv = addInv(inv, `mat:${m}`, n);
      const nextAt = { ...board.nextAt, [cmd.slot]: now + bal.contracts.slots[cmd.slot].cooldownHours * 3600 * 1000 };
      let s: FarmState = {
        ...state,
        inventory: inv,
        cash: state.cash + c.reward.cash,
        stats: { ...state.stats, contracts_done: (state.stats.contracts_done ?? 0) + 1 },
        contracts: { ...board, slots: { ...board.slots, [cmd.slot]: null }, nextAt },
      };
      events.push({ type: 'contractClaimed', slot: cmd.slot, coins: c.reward.coins });
      const board_ = s.entities.find((e) => e.type === 'object' && e.defId === bal.contracts.boardDefId);
      s = reward(s, catalog, c.reward.coins, c.reward.xp, board_?.id ?? 'farm', events, true);
      return { ok: true, state: s, events };
    }

    case 'SETTINGS':
      return { ok: true, state: { ...state, settings: { ...state.settings, ...cmd.patch } }, events };

    case 'TUTORIAL': {
      // Tutorial progress only moves forward and never touches the economy.
      const cur = state.tutorial;
      if (cur.done || cmd.step < cur.step) return reject('WRONG_STATE', 'Tutorial already past that step.');
      return { ok: true, state: { ...state, tutorial: { step: cmd.step, done: cmd.done } }, events };
    }

    case 'HOUSE_ADD': {
      const b = findEntity(state, cmd.buildingId);
      const bdef = b?.type === 'object' ? catalog.objects[b.defId] : undefined;
      if (!b || b.type !== 'object' || !bdef?.housing) return reject('NOT_FOUND', 'That building is gone.');
      if (b.build) return reject('WRONG_STATE', 'Finish building it first.');
      const ids = [...new Set(cmd.entityIds)];
      const movers: ProducerEntity[] = [];
      for (const id of ids) {
        const p = findEntity(state, id);
        if (!p || p.type !== 'producer') return reject('NOT_FOUND', 'That is not on the farm.');
        if (!housingAccepts(bdef, catalog.producers[p.defId])) return reject('WRONG_STATE', `The ${bdef.name.toLowerCase()} does not take that.`);
        movers.push(p);
      }
      if (!movers.length) return reject('WRONG_STATE', 'Nothing to move in.');
      const occ = b.occupants ?? [];
      if (occ.length + movers.length > bdef.housing.capacity) return reject('FULL', `The ${bdef.name.toLowerCase()} holds ${bdef.housing.capacity}.`);
      for (const p of movers) {
        const fp = footprintAt(p, p.x, p.y, 0, catalog);
        events.push({ type: 'removed', entityId: p.id, at: { x: fp.x + fp.w / 2, y: fp.y + fp.h / 2 }, coins: 0 });
      }
      const gone = new Set(ids);
      const entities = state.entities.filter((x) => !gone.has(x.id)).map((x) => (x.id === b.id ? { ...b, occupants: [...occ, ...movers] } : x));
      return { ok: true, state: { ...state, entities }, events };
    }

    case 'HOUSE_TAKE': {
      const b = findEntity(state, cmd.buildingId);
      if (!b || b.type !== 'object') return reject('NOT_FOUND', 'That building is gone.');
      const o = (b.occupants ?? []).find((x) => x.id === cmd.occupantId);
      if (!o) return reject('NOT_FOUND', 'That is not inside.');
      const bad = checkSpot(state, catalog, o, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const e = placed(o, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: e.id });
      const nextB: ObjectEntity = { ...b, occupants: (b.occupants ?? []).filter((x) => x.id !== o.id) };
      return { ok: true, state: { ...state, entities: [...withEntity(state, nextB), e] }, events };
    }

    case 'BUILD': {
      const b = findEntity(state, cmd.buildingId);
      if (!b || b.type !== 'object' || !b.build) return reject('NOT_FOUND', 'Nothing to build there.');
      const def = catalog.objects[b.defId];
      if (!def?.construction) return reject('UNKNOWN_ITEM', 'Unknown building.');
      const need = materialsNeeded(b, catalog);
      let inv = state.inventory;
      const build = { ...b.build };
      let added = 0;
      for (const [m, n] of Object.entries(need)) {
        const use = Math.min(n, inv[`mat:${m}`] ?? 0);
        if (use <= 0) continue;
        inv = addInv(inv, `mat:${m}`, -use);
        build[m] = (build[m] ?? 0) + use;
        added += use;
      }
      if (!added) return reject('NOT_FOUND', 'You have none of the materials it needs.');
      const done = Object.entries(def.construction.materials).every(([m, n]) => (build[m] ?? 0) >= n);
      let next: ObjectEntity = { ...b, build };
      if (done) {
        next = { ...b };
        delete next.build;
      }
      let s: FarmState = { ...state, inventory: inv, entities: withEntity(state, next) };
      if (done) {
        events.push({ type: 'built', entityId: b.id });
        s = reward(s, catalog, 0, def.construction.xp, b.id, events);
      }
      return { ok: true, state: s, events };
    }

    case 'BUY_MATERIAL': {
      const m = catalog.materials[cmd.materialId];
      if (!m) return reject('UNKNOWN_ITEM', 'Unknown material.');
      if (!Number.isInteger(cmd.count) || cmd.count < 1 || cmd.count > 100) return reject('WRONG_STATE', 'Pick how many.');
      const cost = m.coins * cmd.count;
      if (state.coins < cost) return reject('NOT_ENOUGH_COINS', `${cmd.count} ${m.name.toLowerCase()} cost ${cost} coins.`);
      const s = reward({ ...state, inventory: addInv(state.inventory, `mat:${m.id}`, cmd.count) }, catalog, -cost, 0, 'farm', events);
      return { ok: true, state: s, events };
    }

    case 'CRAFT_START': {
      const b = findEntity(state, cmd.buildingId);
      const def = b?.type === 'object' ? catalog.objects[b.defId] : undefined;
      if (!b || b.type !== 'object' || !def?.recipes) return reject('NOT_FOUND', 'That building is gone.');
      if (b.craft) return reject('WRONG_STATE', 'It is already making something.');
      const r = catalog.recipes[cmd.recipeId];
      if (!r || !def.recipes.includes(r.id)) return reject('UNKNOWN_ITEM', `The ${def.name.toLowerCase()} cannot make that.`);
      let inv = state.inventory;
      for (const [crop, n] of Object.entries(r.inputs)) {
        if ((inv[`bushel:${crop}`] ?? 0) < n) return reject('NOT_FOUND', `${r.name} needs ${n} ${catalog.crops[crop]?.name ?? crop} bushels.`);
        inv = addInv(inv, `bushel:${crop}`, -n);
      }
      const next: ObjectEntity = { ...b, craft: { recipeId: r.id, startedAt: now, readyAt: now + r.seconds * 1000 } };
      return { ok: true, state: { ...state, inventory: inv, entities: withEntity(state, next) }, events };
    }

    case 'CRAFT_COLLECT': {
      const b = findEntity(state, cmd.buildingId);
      if (!b || b.type !== 'object' || !b.craft) return reject('NOT_FOUND', 'Nothing is being made there.');
      if (now < b.craft.readyAt) return reject('NOT_READY', 'Not ready yet.');
      const r = catalog.recipes[b.craft.recipeId];
      if (!r) return reject('UNKNOWN_ITEM', 'Unknown recipe.');
      events.push({ type: 'crafted', recipeId: r.id, entityId: b.id });
      const s = reward({ ...state, inventory: addInv(state.inventory, `good:${r.id}`, 1), entities: withEntity(state, { ...b, craft: null }) }, catalog, 0, r.xp, b.id, events);
      return { ok: true, state: s, events };
    }

    case 'SELL_GOOD': {
      const r = catalog.recipes[cmd.recipeId];
      if (!r) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (!Number.isInteger(cmd.count) || cmd.count < 1 || (state.inventory[`good:${r.id}`] ?? 0) < cmd.count) return reject('NOT_FOUND', `You do not have that much ${r.name.toLowerCase()}.`);
      const s = reward({ ...state, inventory: addInv(state.inventory, `good:${r.id}`, -cmd.count) }, catalog, r.sellCoins * cmd.count, 0, 'farm', events);
      return { ok: true, state: s, events };
    }

    case 'REDEEM': {
      const c = catalog.collections[cmd.collectionId];
      if (!c) return reject('UNKNOWN_ITEM', 'Unknown collection.');
      let inv = state.inventory;
      for (const it of c.items) {
        if ((inv[`col:${it.id}`] ?? 0) < 1) return reject('NOT_FOUND', `You still need a ${it.name.toLowerCase()}.`);
        inv = addInv(inv, `col:${it.id}`, -1);
      }
      events.push({ type: 'redeemed', collectionId: c.id });
      let s: FarmState = { ...state, inventory: inv };
      // Fuel comes as a can that waits until used (spec 11: no tank overflow).
      const can = c.reward.fuel ? bal.fuelRefills.find((f) => f.fuel === c.reward.fuel) : undefined;
      if (can) s = { ...s, inventory: addInv(s.inventory, can.id, 1) };
      s = reward(s, catalog, c.reward.coins, c.reward.xp, 'farm', events, true);
      return { ok: true, state: s, events };
    }

    case 'DAILY_HELP': {
      const day = new Date(now).toISOString().slice(0, 10);
      if (state.helpClaimedDay === day) return reject('WRONG_STATE', 'The helper coins come once a day. Come back tomorrow!');
      if (!needsHelp(state, catalog, now)) return reject('WRONG_STATE', 'You still have a way to earn coins.');
      const s = reward({ ...state, helpClaimedDay: day }, catalog, bal.dailyHelpCoins, 0, 'farm', events, true);
      return { ok: true, state: s, events };
    }
  }
}

/** Coins paid back for selling an item (plots: nothing). */
export function sellValue(e: Entity, catalog: Catalog): number {
  if (e.type === 'plot') return 0;
  const def = e.type === 'producer' ? catalog.producers[e.defId] : catalog.objects[e.defId];
  return def?.sellCoins ?? 0;
}

/**
 * A player is stuck when they cannot afford to plow and plant the cheapest seed,
 * have no seeds already planted or plots ready to plant, and nothing ready to collect.
 */
export function needsHelp(state: FarmState, catalog: Catalog, now: number): boolean {
  const cheapest = Math.min(...Object.values(catalog.crops).filter((c) => c.level <= state.level).map((c) => c.seedCost));
  if (state.coins >= catalog.balance.plowCost + cheapest) return false;
  if (state.farmBiz && (state.farmBiz.stock.length || state.farmBiz.banked)) return false;
  for (const e of state.entities) {
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      if (ph === 'growing' || ph === 'ripe') return false;
      if (ph === 'plowed' && state.coins >= cheapest) return false;
    } else if (e.type === 'producer') {
      const def = catalog.producers[e.defId];
      if (def) return false; // trees and animals always pay again later
    }
  }
  return true;
}
