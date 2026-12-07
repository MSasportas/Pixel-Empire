import type { Catalog } from '../catalog/types';
import { plantCrop, plotPhase } from '../domain/crops';
import { levelForXp } from '../domain/levels';
import { producerIsReady } from '../domain/producers';
import type { Entity, FarmState, PlotEntity, Settings } from '../domain/state';
import { buildOccupancy, findEntity, PLOT_SIZE } from './world';

/** Every change to a farm is one of these. Validation and the state change live here, never in sprite handlers. */
export type Command =
  | { type: 'PLOW'; x: number; y: number }
  | { type: 'REPLOW'; plotId: string }
  | { type: 'PLANT'; plotId: string; cropId: string }
  | { type: 'HARVEST'; plotId: string }
  | { type: 'COLLECT'; entityId: string }
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'TUTORIAL'; step: number; done: boolean }
  | { type: 'DAILY_HELP' };

export type GameEvent =
  | { type: 'coins'; amount: number; at: { entityId: string } }
  | { type: 'xp'; amount: number; at: { entityId: string } }
  | { type: 'levelUp'; level: number }
  | { type: 'collected'; product: string; entityId: string };

export type Rejection =
  | 'NOT_ENOUGH_COINS'
  | 'BLOCKED'
  | 'OUT_OF_BOUNDS'
  | 'NOT_FOUND'
  | 'WRONG_STATE'
  | 'NOT_READY'
  | 'LOCKED'
  | 'UNKNOWN_ITEM';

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
