import type { Catalog } from '../catalog/types';
import { plantCrop, plotPhase } from '../domain/crops';
import { levelForXp } from '../domain/levels';
import { producerIsReady } from '../domain/producers';
import type { Entity, FarmState, ObjectEntity, PlotEntity, ProducerEntity, Rotation, Settings, StorableEntity } from '../domain/state';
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
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'TUTORIAL'; step: number; done: boolean }
  | { type: 'DAILY_HELP' };

export type GameEvent =
  | { type: 'coins'; amount: number; at: { entityId: string } }
  | { type: 'xp'; amount: number; at: { entityId: string } }
  | { type: 'levelUp'; level: number }
  | { type: 'collected'; product: string; entityId: string }
  | { type: 'placed'; entityId: string }
  | { type: 'removed'; entityId: string; at: { x: number; y: number }; coins: number };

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
function reward(state: FarmState, catalog: Catalog, coins: number, xp: number, entityId: string, events: GameEvent[]): FarmState {
  const next = { ...state, coins: state.coins + coins, xp: state.xp + xp };
  if (coins !== 0) events.push({ type: 'coins', amount: coins, at: { entityId } });
  if (xp !== 0) events.push({ type: 'xp', amount: xp, at: { entityId } });
  const level = levelForXp(next.xp, catalog.balance.levelThresholds);
  for (let l = state.level + 1; l <= level; l++) events.push({ type: 'levelUp', level: l });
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

/** Pure: validate the command against the committed state and return the next state. */
export function applyCommand(state: FarmState, cmd: Command, catalog: Catalog, now: number): CommandResult {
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
      let s: FarmState = { ...state, entities: withEntity(state, { ...plot, crop: null, fallow: true }) };
      s = reward(s, catalog, coins, 0, plot.id, events);
      if (s.level >= 10) s = { ...s, mastery: { ...s.mastery, [cropId]: (s.mastery[cropId] ?? 0) + 1 } };
      return { ok: true, state: s, events };
    }

    case 'COLLECT': {
      const e = findEntity(state, cmd.entityId);
      if (!e || e.type !== 'producer') return reject('NOT_FOUND', 'Nothing to collect here.');
      const def = catalog.producers[e.defId];
      if (!def) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (!producerIsReady(e, def, now)) return reject('NOT_READY', `The ${def.name.toLowerCase()} isn't ready yet.`);
      let s: FarmState = { ...state, entities: withEntity(state, { ...e, cycleStartedAt: now }) };
      s = reward(s, catalog, def.returnCoins, 0, e.id, events);
      events.push({ type: 'collected', product: def.product, entityId: e.id });
      return { ok: true, state: s, events };
    }

    case 'BUY': {
      const pdef = catalog.producers[cmd.defId];
      const odef = catalog.objects[cmd.defId];
      const def = pdef ?? odef;
      if (!def) return reject('UNKNOWN_ITEM', 'Unknown item.');
      if (def.coins === null || def.level === null) return reject('LOCKED', `${def.name}s only come as gifts.`);
      if (def.level > state.level) return reject('LOCKED', `${def.name} unlocks at level ${def.level}.`);
      if (state.coins < def.coins) return reject('NOT_ENOUGH_COINS', `${def.name} costs ${def.coins} coins.`);
      const type = pdef ? 'producer' : 'object';
      const bad = checkSpot(state, catalog, { type, defId: def.id }, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const id = `e${state.nextEntityNumber}`;
      const fresh: StorableEntity = pdef
        ? ({ id, type: 'producer', defId: def.id, x: 0, y: 0, cycleStartedAt: now, facing: 0 } satisfies ProducerEntity)
        : ({ id, type: 'object', defId: def.id, x: 0, y: 0, rot: 0 } satisfies ObjectEntity);
      const e = placed(fresh, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: id });
      const s = reward(
        { ...state, entities: [...state.entities, e], nextEntityNumber: state.nextEntityNumber + 1 },
        catalog, -def.coins, def.purchaseXp, id, events,
      );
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
      const cap = storageCapacity(state, catalog, e.id);
      if (state.storage.length + 1 > cap) {
        return reject('FULL', cap === 0 ? 'Build a storage shed to store things.' : 'Your storage is full.');
      }
      const fp = footprintAt(e, e.x, e.y, e.type === 'object' ? e.rot : 0, catalog);
      events.push({ type: 'removed', entityId: e.id, at: { x: fp.x + fp.w / 2, y: fp.y + fp.h / 2 }, coins: 0 });
      return { ok: true, state: { ...state, entities: state.entities.filter((x) => x.id !== e.id), storage: [...state.storage, e] }, events };
    }

    case 'PLACE_STORED': {
      const item = state.storage.find((x) => x.id === cmd.storedId);
      if (!item) return reject('NOT_FOUND', 'That is not in storage.');
      const bad = checkSpot(state, catalog, item, cmd.x, cmd.y, cmd.rot);
      if (bad) return bad;
      const e = placed(item, cmd.x, cmd.y, cmd.rot);
      events.push({ type: 'placed', entityId: e.id });
      return { ok: true, state: { ...state, entities: [...state.entities, e], storage: state.storage.filter((x) => x.id !== item.id) }, events };
    }

    case 'SETTINGS':
      return { ok: true, state: { ...state, settings: { ...state.settings, ...cmd.patch } }, events };

    case 'TUTORIAL': {
      // Tutorial progress only moves forward and never touches the economy.
      const cur = state.tutorial;
      if (cur.done || cmd.step < cur.step) return reject('WRONG_STATE', 'Tutorial already past that step.');
      return { ok: true, state: { ...state, tutorial: { step: cmd.step, done: cmd.done } }, events };
    }

    case 'DAILY_HELP': {
      const day = new Date(now).toISOString().slice(0, 10);
      if (state.helpClaimedDay === day) return reject('WRONG_STATE', 'The helper coins come once a day. Come back tomorrow!');
      if (!needsHelp(state, catalog, now)) return reject('WRONG_STATE', 'You still have a way to earn coins.');
      const s = reward({ ...state, helpClaimedDay: day }, catalog, bal.dailyHelpCoins, 0, 'farm', events);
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
