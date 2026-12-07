import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, needsHelp, type Command, type GameEvent } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { makeEnvelope } from '../../src/application/store';
import { migrateAndValidate } from '../../src/persistence/envelope';
import { collectKitchen, emptyAt, newFarmBiz, pendingCoins, settleKitchen } from '../../src/domain/kitchen';
import type { FarmState, ObjectEntity, PlotEntity } from '../../src/domain/state';
import { plantCrop } from '../../src/domain/crops';

const t0 = Date.UTC(2026, 0, 1, 12);
const MIN = 60_000;
const cfg = cat.balance.farmBiz;
const SERVE = cfg.serveSeconds * 1000;

const farm = (level = 10, coins = 200000): FarmState => ({
  ...createStarterFarm('home', t0, cat), entities: [], coins, level, xp: cat.balance.levelThresholds[level - 1]!,
  achievements: Object.fromEntries(cat.balance.ribbons.map((r) => [r.id, 4])),
});
function run(s: FarmState, cmd: Command, now = t0): { s: FarmState; ev: GameEvent[] } {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.message}`);
  return { s: r.state, ev: r.events };
}
const fail = (s: FarmState, cmd: Command, now = t0) => {
  const r = applyCommand(s, cmd, cat, now);
  return r.ok ? null : r.reason;
};
const obj = (s: FarmState, pred: (id: string) => boolean) => s.entities.find((e): e is ObjectEntity => e.type === 'object' && pred(e.defId))!;
const restaurantOf = (s: FarmState) => obj(s, (d) => cat.objects[d]?.restaurantTier !== undefined);

/** A level-10 farm with the stand placed, and `n` ripe strawberry plots. */
function bizFarm(n: number, opts: { stand?: boolean } = {}): FarmState {
  let s = run(farm(), { type: 'SETTINGS', patch: {} }).s; // any action unlocks farm-to-table
  const stand = s.giftBox.find((g) => g.defId === 'farm_stand')!;
  if (opts.stand !== false) s = run(s, { type: 'PLACE_STORED', storedId: stand.id, x: 40, y: 0, rot: 0 }).s;
  const straw = cat.crops.strawberry!;
  for (let k = 0; k < n; k++) {
    const id = `p${k}`;
    const plot: PlotEntity = { id, type: 'plot', x: (k % 8) * 4, y: Math.floor(k / 8) * 4, fallow: false, crop: plantCrop(straw, cat.version, cat.balance, t0 - straw.growSeconds * 1000, 'home', id) };
    s = { ...s, entities: [...s.entities, plot] };
  }
  return s;
}
function harvestAll(s: FarmState, n: number, now = t0) {
  const ev: GameEvent[] = [];
  for (let k = 0; k < n; k++) {
    const r = run(s, { type: 'HARVEST', plotId: `p${k}` }, now);
    s = r.s;
    ev.push(...r.ev);
  }
  return { s, ev };
}

describe('Farm-to-table: unlock', () => {
  it('arrives once at level 10 as a farm stand to place', () => {
    expect(run(farm(9), { type: 'SETTINGS', patch: {} }).s.farmBiz).toBeNull();
    const r = run(farm(10), { type: 'SETTINGS', patch: {} });
    expect(r.ev.some((e) => e.type === 'bizUnlocked')).toBe(true);
    expect(r.s.giftBox.map((g) => g.defId)).toEqual(['farm_stand']);
    const again = run(r.s, { type: 'SETTINGS', patch: {} });
    expect(again.s.giftBox).toHaveLength(1);
    expect(again.ev.some((e) => e.type === 'bizUnlocked')).toBe(false);
  });
  it('cannot be bought, sold or stored, only moved', () => {
    const s = bizFarm(0);
    expect(fail(s, { type: 'BUY', defId: 'restaurant', x: 0, y: 30, rot: 0 })).toBe('LOCKED');
    expect(fail(s, { type: 'SELL', entityId: restaurantOf(s).id })).toBe('WRONG_STATE');
    expect(fail({ ...s, entities: [...s.entities, { id: 'shed', type: 'object', defId: 'storage_shed', x: 0, y: 30, rot: 0 }] }, { type: 'STORE', entityId: restaurantOf(s).id })).toBe('WRONG_STATE');
    expect(run(s, { type: 'MOVE', entityId: restaurantOf(s).id, x: 20, y: 30, rot: 0 }).s.entities.find((e) => e.id === restaurantOf(s).id)?.x).toBe(20);
  });
});

describe('Farm-to-table: where harvests go', () => {
  it('fills the stand first, then sells at harvest once it is full', () => {
    const cap = cfg.tiers[0]!.capacity;
    const n = cap + 3;
    const before = bizFarm(n);
    const { s, ev } = harvestAll(before, n);
    expect(s.farmBiz!.stock).toHaveLength(cap);
    expect(s.coins - before.coins).toBe(3 * 35);
    expect(ev.filter((e) => e.type === 'stocked')).toHaveLength(cap);
    // Harvests still count for ribbons and mastery.
    expect(s.stats.crops_harvested).toBe(n);
  });
  it('makes room again as it uses crops up', () => {
    const cap = cfg.tiers[0]!.capacity;
    let s = harvestAll(bizFarm(cap + 2), cap).s;
    const later = t0 + 2 * SERVE;
    const c = s.coins;
    s = run(s, { type: 'HARVEST', plotId: `p${cap}` }, later).s;
    s = run(s, { type: 'HARVEST', plotId: `p${cap + 1}` }, later).s;
    expect(s.coins).toBe(c);
    expect(settleKitchen(s.farmBiz!, cfg, later).stock).toHaveLength(cap);
  });
  it('with nothing placed yet, harvests sell as before', () => {
    const s = bizFarm(2, { stand: false });
    expect(harvestAll(s, 2).s.coins - s.coins).toBe(70);
  });
});

describe('Farm-to-table: cooking and the coin bubble', () => {
  it('pays 1.5x market, little by little, and stops when crops run out', () => {
    const s = harvestAll(bizFarm(2), 2).s;
    const biz = s.farmBiz!;
    const value = Math.round(35 * 1.5);
    expect(pendingCoins(biz, cfg, t0)).toBe(0);
    expect(pendingCoins(biz, cfg, t0 + SERVE / 2)).toBe(Math.floor(value / 2));
    expect(pendingCoins(biz, cfg, t0 + SERVE)).toBe(value);
    expect(pendingCoins(biz, cfg, t0 + 2 * SERVE)).toBe(2 * value);
    expect(pendingCoins(biz, cfg, t0 + 50 * SERVE)).toBe(2 * value);
    expect(emptyAt(biz, cfg, t0)).toBe(t0 + 2 * SERVE);
  });
  it('collecting part-way pays exactly once in total', () => {
    let biz = harvestAll(bizFarm(3), 3).s.farmBiz!;
    let total = 0;
    for (const t of [7, 19, 33, 41, 58, 200].map((m) => t0 + m * MIN)) {
      const r = collectKitchen(biz, cfg, t);
      total += r.coins;
      biz = r.biz;
    }
    expect(total).toBe(3 * Math.round(35 * 1.5));
    expect(biz.stock).toHaveLength(0);
  });
  it('BIZ_COLLECT gives the coins at the restaurant', () => {
    const s = harvestAll(bizFarm(5), 5).s;
    expect(fail(s, { type: 'BIZ_COLLECT', entityId: restaurantOf(s).id })).toBe('NOT_READY');
    const later = t0 + 3 * SERVE;
    const r = run(s, { type: 'BIZ_COLLECT', entityId: restaurantOf(s).id }, later);
    expect(r.s.coins - s.coins).toBe(3 * Math.round(35 * 1.5));
    expect(settleKitchen(r.s.farmBiz!, cfg, later).stock).toHaveLength(2);
  });
  it('earns nothing while the game is closed beyond what the crops allow', () => {
    const s = harvestAll(bizFarm(1), 1).s;
    const week = t0 + 7 * 24 * 60 * MIN;
    expect(run(s, { type: 'BIZ_COLLECT', entityId: restaurantOf(s).id }, week).s.coins - s.coins).toBe(Math.round(35 * 1.5));
  });
  it('an empty restaurant starts the clock when the next crate arrives', () => {
    let s = bizFarm(2);
    s = run(s, { type: 'HARVEST', plotId: 'p0' }).s;
    const later = t0 + 10 * SERVE;
    s = run(s, { type: 'BIZ_COLLECT', entityId: restaurantOf(s).id }, later).s;
    s = run(s, { type: 'HARVEST', plotId: 'p1' }, later).s;
    expect(pendingCoins(s.farmBiz!, cfg, later)).toBe(0);
    expect(pendingCoins(s.farmBiz!, cfg, later + SERVE)).toBe(Math.round(35 * 1.5));
  });
});

describe('Farm-to-table: upgrades', () => {
  it('upgrades stand -> café -> restaurant with coins, holding more and paying a bit more', () => {
    let s = bizFarm(0);
    const id = restaurantOf(s).id;
    s = run(s, { type: 'BIZ_UPGRADE' }).s;
    expect(restaurantOf(s).defId).toBe('cafe');
    expect(restaurantOf(s).id).toBe(id);
    s = run(s, { type: 'BIZ_UPGRADE' }).s;
    expect(restaurantOf(s).defId).toBe('restaurant');
    expect(s.coins).toBe(200000 - 20000 - 75000);
    expect(fail(s, { type: 'BIZ_UPGRADE' })).toBe('WRONG_STATE');
    expect(fail({ ...bizFarm(0), coins: 100 }, { type: 'BIZ_UPGRADE' })).toBe('NOT_ENOUGH_COINS');
    expect(cfg.tiers.map((t) => t.payRate)).toEqual([...cfg.tiers.map((t) => t.payRate)].sort());
  });
  it('a farm with crops waiting is never "stuck"', () => {
    const s = { ...harvestAll(bizFarm(1), 1).s, coins: 0 };
    expect(needsHelp(s, cat, t0)).toBe(false);
  });
});

describe('Farm-to-table: saves', () => {
  it('upgrades format 4 saves (no restaurant yet) and round-trips the restaurant', () => {
    const old = makeEnvelope(farm(), cat.version, 3, t0) as unknown as Record<string, unknown>;
    const st = { ...(old.state as Record<string, unknown>) };
    delete st.farmBiz;
    const r = migrateAndValidate({ ...old, schemaVersion: 4, state: st });
    expect(r.ok && r.envelope.state.farmBiz).toBeNull();
    const s = harvestAll(bizFarm(3), 3).s;
    const back = migrateAndValidate(JSON.parse(JSON.stringify(makeEnvelope(s, cat.version, 9, t0))));
    expect(back.ok && back.envelope.state.farmBiz).toEqual(s.farmBiz);
  });
  it('rejects a damaged restaurant', () => {
    const s = { ...farm(), farmBiz: { ...newFarmBiz(t0), stock: [{ cropId: 'x', coins: -1 }] } };
    expect(migrateAndValidate(makeEnvelope(s, cat.version, 1, t0)).ok).toBe(false);
  });
});
