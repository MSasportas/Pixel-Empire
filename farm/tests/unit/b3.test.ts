import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, type Command } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { buildOccupancy, footprintOf, storageCapacity } from '../../src/application/world';
import { makeEnvelope } from '../../src/application/store';
import { migrateAndValidate } from '../../src/persistence/envelope';
import type { FarmState } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);
const H = 3600_000;

function run(s: FarmState, cmd: Command, now = t0): FarmState {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.message}`);
  return r.state;
}
const fail = (s: FarmState, cmd: Command, now = t0) => {
  const r = applyCommand(s, cmd, cat, now);
  return r.ok ? null : r.reason;
};
const rich = (s: FarmState, coins = 1_000_000, level = 20): FarmState => ({ ...s, coins, level });

describe('B3 estate: buying and placing', () => {
  const start = createStarterFarm('home', t0, cat);

  it('charges the price and gives purchase XP only on a valid spot', () => {
    let s = rich(start, 1000, 1);
    s = run(s, { type: 'BUY', defId: 'cow', x: 30, y: 30, rot: 0 });
    expect(s.coins).toBe(700);
    expect(s.xp).toBe(3);
    const cow = s.entities.at(-1)!;
    expect(cow).toMatchObject({ type: 'producer', defId: 'cow', x: 30, y: 30, cycleStartedAt: t0 });
    // same spot is now blocked; nothing is charged
    expect(fail(s, { type: 'BUY', defId: 'hay_bale', x: 31, y: 31, rot: 0 })).toBe('BLOCKED');
    expect(fail(s, { type: 'BUY', defId: 'hay_bale', x: 47, y: 48, rot: 0 })).toBe('OUT_OF_BOUNDS');
  });

  it('respects levels, prices and reward-only items', () => {
    expect(fail(rich(start, 1000, 1), { type: 'BUY', defId: 'chicken', x: 30, y: 30, rot: 0 })).toBe('LOCKED');
    // Pigs were gift-only; with gifts removed they are sold for coins from level 10.
    expect(fail(rich(start, 1000, 9), { type: 'BUY', defId: 'pig', x: 30, y: 30, rot: 0 })).toBe('LOCKED');
    expect(fail(rich(start, 1000, 10), { type: 'BUY', defId: 'pig', x: 30, y: 30, rot: 0 })).toBeNull();
    expect(fail(rich(start, 1000, 30), { type: 'BUY', defId: 'mastery_sign_wheat', x: 30, y: 30, rot: 0 })).toBe('LOCKED');
    expect(fail(rich(start, 50, 30), { type: 'BUY', defId: 'cow', x: 30, y: 30, rot: 0 })).toBe('NOT_ENOUGH_COINS');
    expect(fail(rich(start), { type: 'BUY', defId: 'nope', x: 30, y: 30, rot: 0 })).toBe('UNKNOWN_ITEM');
  });

  it('turning a mirrored item swaps its footprint', () => {
    let s = rich(start);
    s = run(s, { type: 'BUY', defId: 'gate', x: 30, y: 30, rot: 1 });
    expect(footprintOf(s.entities.at(-1)!, cat)).toEqual({ x: 30, y: 30, w: 1, h: 2 });
    expect(fail(s, { type: 'BUY', defId: 'hay_bale', x: 30, y: 31, rot: 0 })).toBe('BLOCKED');
    expect(fail(s, { type: 'BUY', defId: 'hay_bale', x: 31, y: 30, rot: 0 })).toBeNull();
    expect(fail(s, { type: 'BUY', defId: 'gate', x: 20, y: 30, rot: 2 })).toBe('WRONG_STATE');
    // corners have four turns
    expect(fail(s, { type: 'BUY', defId: 'fence_corner', x: 20, y: 30, rot: 3 })).toBeNull();
  });

  it('paths take up cells, so plots cannot go through them', () => {
    let s = rich(start);
    s = run(s, { type: 'BUY', defId: 'dirt_path', x: 25, y: 25, rot: 0 });
    expect(fail(s, { type: 'PLOW', x: 24, y: 24 })).toBe('BLOCKED');
  });
});

describe('B3 estate: moving, selling, storage', () => {
  const base = () => {
    let s = rich(createStarterFarm('home', t0, cat));
    s = run(s, { type: 'BUY', defId: 'apple', x: 30, y: 30, rot: 0 });
    return s;
  };

  it('moving keeps identity and the production timer, and fails cleanly when blocked', () => {
    let s = base();
    const tree = s.entities.at(-1)!;
    s = run(s, { type: 'MOVE', entityId: tree.id, x: 40, y: 40, rot: 0 }, t0 + 10 * H);
    const moved = s.entities.find((e) => e.id === tree.id)!;
    expect(moved).toMatchObject({ x: 40, y: 40, cycleStartedAt: t0 });
    const before = s;
    expect(fail(s, { type: 'MOVE', entityId: tree.id, x: 8, y: 8, rot: 0 })).toBe('BLOCKED'); // onto a plot
    expect(s).toBe(before);
    expect(s.coins).toBe(1_000_000 - 325); // moving is free
  });

  it('plots move with their crop, snapped to the field grid', () => {
    let s = createStarterFarm('home', t0, cat);
    const plot = s.entities.find((e) => e.type === 'plot' && e.crop)!;
    expect(fail(s, { type: 'MOVE', entityId: plot.id, x: 30, y: 31, rot: 0 })).toBe('BLOCKED');
    s = run(s, { type: 'MOVE', entityId: plot.id, x: 32, y: 32, rot: 0 });
    const moved = s.entities.find((e) => e.id === plot.id)!;
    expect(moved.type === 'plot' && moved.crop).toEqual(plot.type === 'plot' && plot.crop);
  });

  it('selling pays 5% back; removing a plot pays nothing', () => {
    let s = base();
    const tree = s.entities.at(-1)!;
    s = run(s, { type: 'SELL', entityId: tree.id });
    expect(s.coins).toBe(1_000_000 - 325 + 16);
    expect(s.entities.some((e) => e.id === tree.id)).toBe(false);
    const plot = s.entities.find((e) => e.type === 'plot')!;
    const coins = s.coins;
    s = run(s, { type: 'SELL', entityId: plot.id });
    expect(s.coins).toBe(coins);
    expect(buildOccupancy(s, cat).at(plot.x, plot.y)).toBeNull();
  });

  it('storage needs a shed, keeps the item as it was, and never duplicates it', () => {
    let s = base();
    const tree = s.entities.at(-1)!;
    expect(fail(s, { type: 'STORE', entityId: tree.id })).toBe('FULL');
    s = run(s, { type: 'BUY', defId: 'storage_shed', x: 20, y: 30, rot: 0 });
    const shed = s.entities.at(-1)!;
    expect(storageCapacity(s, cat)).toBe(20);
    s = run(s, { type: 'STORE', entityId: tree.id }, t0 + 5 * H);
    expect(s.entities.some((e) => e.id === tree.id)).toBe(false);
    expect(s.storage).toHaveLength(1);
    // the last shed cannot be sold or stored while it holds things
    expect(fail(s, { type: 'SELL', entityId: shed.id })).toBe('FULL');
    expect(fail(s, { type: 'STORE', entityId: shed.id })).toBe('FULL');
    const xp = s.xp;
    s = run(s, { type: 'PLACE_STORED', storedId: tree.id, x: 44, y: 44, rot: 0 }, t0 + 6 * H);
    expect(s.storage).toHaveLength(0);
    expect(s.entities.find((e) => e.id === tree.id)).toMatchObject({ x: 44, y: 44, cycleStartedAt: t0 });
    expect(s.xp).toBe(xp); // no XP for placing again
    expect(fail(s, { type: 'PLACE_STORED', storedId: tree.id, x: 40, y: 40, rot: 0 })).toBe('NOT_FOUND');
  });

  it('a tree left ready for 10 days pays once', () => {
    let s = base();
    const tree = s.entities.at(-1)!;
    s = run(s, { type: 'COLLECT', entityId: tree.id }, t0 + 240 * H);
    expect(fail(s, { type: 'COLLECT', entityId: tree.id }, t0 + 240 * H)).toBe('NOT_READY');
  });

  it('old saves upgrade with empty storage', () => {
    const s = createStarterFarm('home', t0, cat) as Partial<FarmState>;
    delete s.storage;
    const old = { ...makeEnvelope(s as FarmState, cat.version, 3, t0), schemaVersion: 1 };
    const r = migrateAndValidate(JSON.parse(JSON.stringify(old)));
    expect(r.ok && r.envelope.state.storage).toEqual([]);
    expect(r.ok && r.envelope.schemaVersion).toBeGreaterThanOrEqual(2);
  });
});
