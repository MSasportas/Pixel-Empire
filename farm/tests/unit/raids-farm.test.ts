import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { raidCatalog as cat } from '../../src/catalog/catalog';
import { fedCount, haystacks, settleFarm, siloTotal, stackCap } from '../../src/domain/economy';
import type { FarmState } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);
const H = 3600_000;

function run(s: FarmState, cmd: Command, now = t0): FarmState {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(r.message);
  return r.state;
}
const fail = (s: FarmState, cmd: Command, now = t0) => {
  const r = applyCommand(s, cmd, cat, now);
  return r.ok ? null : r.reason;
};

describe('fields and the Feed Silo', () => {
  it('fields fill the silo every minute while the army eats', () => {
    const s = createStarterFarm('f', t0, cat);
    // 2 wheat fields x 30/h in, 4 chickens x 5/h out: +40 an hour.
    const later = settleFarm(s, cat, t0 + 3 * H);
    expect(later.silo.stock.wheat).toBeCloseTo(120 + 3 * 40, 5);
    expect(later.silo.settledAt).toBe(t0 + 3 * H);
  });
  it('hay fills the haystacks, emptiest first, then spills into the silo', () => {
    const s = createStarterFarm('f', t0, cat);
    const cap = stackCap(1, cat); // 250
    const later = settleFarm(s, cat, t0 + 2 * H); // 120 hay
    const stacks = haystacks(later, cat);
    expect(stacks.map((x) => Math.round(x.hay!))).toEqual([210, 210]);
    const full = settleFarm(s, cat, t0 + 4 * H); // 240 hay: 200 fills both, 40 left
    expect(haystacks(full, cat).every((x) => Math.abs(x.hay! - cap) < 1e-6)).toBe(true);
    expect(full.silo.stock.hay).toBeCloseTo(240 - 2 * (cap - 150), 3);
  });
  it('a full silo sells the spill-over into a capped coin bubble', () => {
    let s = createStarterFarm('f', t0, cat);
    s = { ...s, silo: { ...s.silo, stock: { wheat: 499 } }, army: {} };
    const later = settleFarm(s, cat, t0 + 2 * H);
    expect(siloTotal(later.silo)).toBeCloseTo(500, 5);
    expect(later.silo.bank).toBeCloseTo((2 * 30 * 2 - 1) * 0.25, 5); // 119 wheat spilled at 0.25 coins
    const weekLater = settleFarm(s, cat, t0 + 7 * 24 * H);
    expect(weekLater.silo.bank).toBe(cat.balance.siloTiers[0]!.bank);
    const r = run(weekLater, { type: 'COLLECT_BANK' }, t0 + 7 * 24 * H);
    expect(r.xp).toBe(s.xp + 600 / cat.balance.bubbleCoinsPerXp);
    expect(r.coins).toBeGreaterThanOrEqual(s.coins + 600); // plus any level-up coins
    expect(r.silo.bank).toBe(0);
  });
  it('switching a field costs the new crop and keeps its spot', () => {
    let s = createStarterFarm('f', t0, cat);
    s = { ...s, level: 6, xp: cat.balance.levelThresholds[5]! };
    const f = s.entities.find((e) => e.type === 'field')!;
    const next = run(s, { type: 'SET_FIELD', fieldId: f.id, cropId: 'pumpkin' });
    expect(next.entities.find((e) => e.id === f.id)).toMatchObject({ cropId: 'pumpkin', x: f.x, y: f.y });
    expect(next.coins).toBe(s.coins - 400);
    expect(fail(createStarterFarm('f', t0, cat), { type: 'SET_FIELD', fieldId: f.id, cropId: 'pumpkin' })).toBe('LOCKED');
  });
  it('buys a field on the field grid only', () => {
    const s = createStarterFarm('f', t0, cat);
    expect(fail(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 17, y: 8 })).toBe('BLOCKED');
    expect(fail(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 8, y: 8 })).toBe('BLOCKED');
    const next = run(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 16, y: 8 });
    expect(next.coins).toBe(s.coins - 100);
    expect(next.xp).toBe(10);
  });
  it('allows one more field per level, like a town hall', () => {
    let s = createStarterFarm('f', t0, cat); // level 1: 5 fields, 3 already placed
    s = run(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 16, y: 8 });
    s = run(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 20, y: 8 });
    expect(fail(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 16, y: 12 })).toBe('FULL');
    s = { ...s, level: 2 };
    expect(run(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 16, y: 12 }).entities.filter((e) => e.type === 'field')).toHaveLength(6);
  });
});

describe('the army', () => {
  it('buys animals into barn space and pays upkeep from the silo', () => {
    const s = { ...createStarterFarm('f', t0, cat), coins: 3000 };
    const more = run(s, { type: 'BUY_ANIMAL', animalId: 'chicken', count: 6 });
    expect(more.army.chicken).toBe(10);
    expect(fail(more, { type: 'BUY_ANIMAL', animalId: 'chicken', count: 1 })).toBe('FULL');
    expect(fail(s, { type: 'BUY_ANIMAL', animalId: 'pig', count: 1 })).toBe('LOCKED');
    const up = run({ ...more, coins: 5000, level: 3, xp: cat.balance.levelThresholds[2]! }, { type: 'UPGRADE', building: 'barn' });
    expect(fail(up, { type: 'UPGRADE', building: 'barn' })).not.toBe(null);
    expect(run(up, { type: 'BUY_ANIMAL', animalId: 'chicken', count: 1 }).army.chicken).toBe(11);
  });
  it('animals go hungry once their crop runs out: only what the fields keep up with are fed', () => {
    let s = createStarterFarm('f', t0, cat);
    s = { ...s, army: { chicken: 20 }, silo: { ...s.silo, stock: { wheat: 10 } } };
    // 60 wheat/h in, 100/h out: the silo empties, then 12 chickens stay fed.
    const later = settleFarm(s, cat, t0 + 2 * H);
    expect(later.silo.stock.wheat ?? 0).toBeLessThan(1);
    expect(fedCount(later, cat, 'chicken')).toBe(12);
    expect(fedCount(s, cat, 'chicken')).toBe(20);
  });
  it('sells an animal back for a quarter of its price', () => {
    const s = createStarterFarm('f', t0, cat);
    const next = run(s, { type: 'SELL_ANIMAL', animalId: 'chicken' });
    expect(next.army.chicken).toBe(3);
    expect(next.coins).toBe(s.coins + 75);
  });
});

describe('haystacks and needles', () => {
  it('moves needles between stacks but never makes or loses one', () => {
    const s = createStarterFarm('f', t0, cat);
    const [a, b] = haystacks(s, cat);
    const next = run(s, { type: 'MOVE_NEEDLE', fromId: b!.id, toId: a!.id });
    expect(haystacks(next, cat).map((x) => x.needles)).toEqual([3, 0]);
    expect(fail(next, { type: 'MOVE_NEEDLE', fromId: b!.id, toId: a!.id })).toBe('WRONG_STATE');
  });
  it('a new haystack arrives in storage when its level is reached', () => {
    let s = createStarterFarm('f', t0, cat);
    s = { ...s, xp: cat.balance.levelThresholds[7]! - 5 };
    const r = applyCommand(s, { type: 'BUY_FIELD', cropId: 'wheat', x: 16, y: 8 }, cat, t0);
    expect(r.ok && r.state.level).toBe(8);
    expect(r.ok && r.state.storage.filter((e) => e.defId === 'haystack').length).toBe(1);
    expect(r.ok && r.events.some((e) => e.type === 'stackUnlocked')).toBe(true);
  });
  it('the silo, barn and haystacks stay on the farm', () => {
    const s = createStarterFarm('f', t0, cat);
    for (const e of s.entities.filter((x) => x.type === 'object')) {
      expect(fail(s, { type: 'SELL', entityId: e.id })).toBe('WRONG_STATE');
      expect(fail(s, { type: 'STORE', entityId: e.id })).toBe('WRONG_STATE');
    }
  });
});

describe('edit farm (LAYOUT)', () => {
  it('lets two things swap places in one change', () => {
    const s = createStarterFarm('f', t0, cat);
    const [a, b] = haystacks(s, cat);
    const next = run(s, { type: 'LAYOUT', moves: [{ entityId: a!.id, x: b!.x, y: b!.y, rot: 0 }, { entityId: b!.id, x: a!.x, y: a!.y, rot: 0 }] });
    expect(haystacks(next, cat).map((x) => [x.x, x.y])).toEqual([[b!.x, b!.y], [a!.x, a!.y]]);
  });
  it('refuses a layout where things overlap', () => {
    const s = createStarterFarm('f', t0, cat);
    const [a, b] = haystacks(s, cat);
    expect(fail(s, { type: 'LAYOUT', moves: [{ entityId: a!.id, x: b!.x + 1, y: b!.y, rot: 0 }] })).toBe('BLOCKED');
  });
});
