import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, type Command, type GameEvent } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { makeEnvelope } from '../../src/application/store';
import { migrateAndValidate } from '../../src/persistence/envelope';
import type { FarmState, ObjectEntity, ProducerEntity } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);
const H = 3600_000;
const allRibbons = Object.fromEntries(cat.balance.ribbons.map((r) => [r.id, 4]));
const farm = (coins = 200000, level = 20): FarmState => ({
  ...createStarterFarm('home', t0, cat), entities: [], coins, level, xp: cat.balance.levelThresholds[level - 1]!, achievements: { ...allRibbons },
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
const obj = (s: FarmState, defId: string) => s.entities.find((e): e is ObjectEntity => e.type === 'object' && e.defId === defId)!;
const mats = (n: number) => ({ 'mat:board': n, 'mat:nail': n, 'mat:brick': n });

/** A finished coop and `n` chickens on the farm. */
function coopWith(n: number): FarmState {
  let s = run(farm(), { type: 'BUY', defId: 'chicken_coop', x: 0, y: 0, rot: 0 }).s;
  s = run({ ...s, inventory: { ...s.inventory, ...mats(5) } }, { type: 'BUILD', buildingId: obj(s, 'chicken_coop').id }).s;
  for (let k = 0; k < n; k++) s = run(s, { type: 'BUY', defId: 'chicken', x: 20 + (k % 10) * 2, y: 20 + Math.floor(k / 10) * 2, rot: 0 }).s;
  return s;
}

describe('B5: construction', () => {
  it('starts as a foundation and finishes once every material is in, giving XP once', () => {
    let s = run(farm(), { type: 'BUY', defId: 'chicken_coop', x: 0, y: 0, rot: 0 }).s;
    const coop = obj(s, 'chicken_coop');
    expect(coop.build).toEqual({});
    expect(fail(s, { type: 'BUILD', buildingId: coop.id })).toBe('NOT_FOUND');
    s = { ...s, inventory: { 'mat:board': 5, 'mat:nail': 2 } };
    s = run(s, { type: 'BUILD', buildingId: coop.id }).s;
    expect(obj(s, 'chicken_coop').build).toEqual({ board: 5, nail: 2 });
    expect(s.inventory).toEqual({});
    s = run(s, { type: 'BUY_MATERIAL', materialId: 'nail', count: 3 }).s;
    s = run(s, { type: 'BUY_MATERIAL', materialId: 'brick', count: 9 }).s;
    const xp = s.xp;
    const r = run(s, { type: 'BUILD', buildingId: coop.id });
    expect(obj(r.s, 'chicken_coop').build).toBeUndefined();
    expect(r.s.inventory).toEqual({ 'mat:brick': 4 });
    expect(r.s.xp - xp).toBe(50);
    expect(r.ev.some((e) => e.type === 'built')).toBe(true);
    expect(fail(r.s, { type: 'BUILD', buildingId: coop.id })).toBe('NOT_FOUND');
  });

  it('a foundation cannot take animals yet', () => {
    let s = run(farm(), { type: 'BUY', defId: 'chicken_coop', x: 0, y: 0, rot: 0 }).s;
    s = run(s, { type: 'BUY', defId: 'chicken', x: 20, y: 20, rot: 0 }).s;
    const hen = s.entities.find((e) => e.type === 'producer')!;
    expect(fail(s, { type: 'HOUSE_ADD', buildingId: obj(s, 'chicken_coop').id, entityIds: [hen.id] })).toBe('WRONG_STATE');
  });
});

describe('B5: housing', () => {
  it('moves animals in with their ids and timers, frees their cells, and checks species and capacity', () => {
    let s = coopWith(21);
    const coop = obj(s, 'chicken_coop');
    const hens = s.entities.filter((e): e is ProducerEntity => e.type === 'producer');
    s = run(s, { type: 'BUY', defId: 'cow', x: 40, y: 0, rot: 0 }).s;
    const cow = s.entities.find((e) => e.type === 'producer' && e.defId === 'cow')!;
    expect(fail(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: [cow.id] })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: hens.map((h) => h.id) })).toBe('FULL');
    const before = s;
    s = run(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: hens.slice(0, 20).map((h) => h.id) }).s;
    const inside = obj(s, 'chicken_coop').occupants!;
    expect(inside.map((o) => [o.id, o.cycleStartedAt])).toEqual(hens.slice(0, 20).map((h) => [h.id, h.cycleStartedAt]));
    expect(s.entities.filter((e) => e.type === 'producer' && e.defId === 'chicken')).toHaveLength(1);
    expect(s.coins).toBe(before.coins); // moving is free
    // wrong state is unchanged on failure
    expect(fail(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: [hens[20]!.id] })).toBe('FULL');
  });

  it('collects every ready animal at once and restarts only those', () => {
    let s = coopWith(3);
    const coop = obj(s, 'chicken_coop');
    const hens = s.entities.filter((e): e is ProducerEntity => e.type === 'producer');
    s = run(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: hens.map((h) => h.id) }).s;
    expect(fail(s, { type: 'COLLECT', entityId: coop.id })).toBe('NOT_READY');
    const hen = cat.producers.chicken!;
    // one hen started later: only two are ready
    s = { ...s, entities: s.entities.map((e) => (e.id === coop.id ? { ...(e as ObjectEntity), occupants: (e as ObjectEntity).occupants!.map((o, k) => (k === 2 ? { ...o, cycleStartedAt: t0 + 10 * H } : o)) } : e)) };
    const at = t0 + hen.intervalSeconds * 1000;
    const r = run(s, { type: 'COLLECT', entityId: coop.id }, at);
    expect(r.s.coins - s.coins).toBe(2 * hen.returnCoins);
    const occ = obj(r.s, 'chicken_coop').occupants!;
    expect(occ.map((o) => o.cycleStartedAt)).toEqual([at, at, t0 + 10 * H]);
    expect(r.s.stats.animal_collections).toBe(2);
    expect(fail(r.s, { type: 'COLLECT', entityId: coop.id }, at)).toBe('NOT_READY');
  });

  it('takes one back out onto a free spot, and will not sell or store a building with things inside', () => {
    let s = coopWith(2);
    const coop = obj(s, 'chicken_coop');
    const hens = s.entities.filter((e): e is ProducerEntity => e.type === 'producer');
    s = run(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: hens.map((h) => h.id) }).s;
    expect(fail(s, { type: 'SELL', entityId: coop.id })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'STORE', entityId: coop.id })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'HOUSE_TAKE', buildingId: coop.id, occupantId: hens[0]!.id, x: 1, y: 1, rot: 0 })).toBe('BLOCKED');
    s = run(s, { type: 'HOUSE_TAKE', buildingId: coop.id, occupantId: hens[0]!.id, x: 30, y: 30, rot: 1 }).s;
    const out = s.entities.find((e) => e.id === hens[0]!.id) as ProducerEntity;
    expect([out.x, out.y, out.cycleStartedAt, out.facing]).toEqual([30, 30, hens[0]!.cycleStartedAt, 1]);
    expect(obj(s, 'chicken_coop').occupants).toHaveLength(1);
  });

  it('an orchard takes any fruit tree but no animals', () => {
    let s = run(farm(), { type: 'BUY', defId: 'orchard', x: 0, y: 0, rot: 0 }).s;
    s = run({ ...s, inventory: mats(8) }, { type: 'BUILD', buildingId: obj(s, 'orchard').id }).s;
    s = run(s, { type: 'BUY', defId: 'apple', x: 20, y: 20, rot: 0 }).s;
    s = run(s, { type: 'BUY', defId: 'lime', x: 24, y: 20, rot: 0 }).s;
    s = run(s, { type: 'BUY', defId: 'cow', x: 30, y: 20, rot: 0 }).s;
    const ids = (d: string) => s.entities.filter((e) => e.type === 'producer' && e.defId === d).map((e) => e.id);
    expect(fail(s, { type: 'HOUSE_ADD', buildingId: obj(s, 'orchard').id, entityIds: ids('cow') })).toBe('WRONG_STATE');
    s = run(s, { type: 'HOUSE_ADD', buildingId: obj(s, 'orchard').id, entityIds: [...ids('apple'), ...ids('lime')] }).s;
    expect(obj(s, 'orchard').occupants).toHaveLength(2);
  });
});

describe('B5: crafting', () => {
  const bakery = () => run(farm(), { type: 'BUY', defId: 'bakery', x: 0, y: 0, rot: 0 }).s;
  it('uses bushels when it starts, is ready after the recipe time, and pays once', () => {
    let s = bakery();
    const b = obj(s, 'bakery');
    expect(fail(s, { type: 'CRAFT_START', buildingId: b.id, recipeId: 'bread' })).toBe('NOT_FOUND');
    expect(fail(s, { type: 'CRAFT_START', buildingId: b.id, recipeId: 'fruit_drink' })).toBe('UNKNOWN_ITEM');
    s = { ...s, inventory: { 'bushel:wheat': 4, 'bushel:soybean': 1 } };
    s = run(s, { type: 'CRAFT_START', buildingId: b.id, recipeId: 'bread' }).s;
    expect(s.inventory).toEqual({ 'bushel:wheat': 1 });
    expect(fail(s, { type: 'CRAFT_START', buildingId: b.id, recipeId: 'bread' })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'CRAFT_COLLECT', buildingId: b.id }, t0 + 6 * H - 1)).toBe('NOT_READY');
    expect(fail(s, { type: 'SELL', entityId: b.id })).toBe('WRONG_STATE');
    const xp = s.xp;
    s = run(s, { type: 'CRAFT_COLLECT', buildingId: b.id }, t0 + 6 * H).s;
    expect(s.inventory['good:bread']).toBe(1);
    expect(s.xp - xp).toBe(10);
    expect(fail(s, { type: 'CRAFT_COLLECT', buildingId: b.id }, t0 + 6 * H)).toBe('NOT_FOUND');
    const coins = s.coins;
    s = run(s, { type: 'SELL_GOOD', recipeId: 'bread', count: 1 }).s;
    expect(s.coins - coins).toBe(700);
    expect(fail(s, { type: 'SELL_GOOD', recipeId: 'bread', count: 1 })).toBe('NOT_FOUND');
  });
});

describe('B5: finds and collections', () => {
  it('harvests sometimes give bushels, collectibles and materials, the same way every time', () => {
    let s = farm(1_000_000, 20);
    const found: Record<string, number> = {};
    let harvests = 0;
    for (let k = 0; k < 400; k++) {
      const x = (k % 12) * 4, y = Math.floor(k / 12) % 12 * 4;
      const now = t0 + k * 10 * H;
      s = { ...s, entities: [] };
      s = run(s, { type: 'PLOW', x, y }, now).s;
      const plot = s.entities[0]!;
      s = run(s, { type: 'PLANT', plotId: plot.id, cropId: 'strawberry' }, now).s;
      const r = run(s, { type: 'HARVEST', plotId: plot.id }, now + 4 * H);
      const again = applyCommand(s, { type: 'HARVEST', plotId: plot.id }, cat, now + 4 * H);
      expect(again.ok && again.state.inventory).toEqual(r.s.inventory); // a retry cannot reroll
      s = r.s;
      harvests++;
      for (const e of r.ev) if (e.type === 'drop') found[e.key.split(':')[0]!] = (found[e.key.split(':')[0]!] ?? 0) + 1;
    }
    // about 10% bushels and 5% materials; collectibles are rare (1%)
    expect(found.bushel).toBeGreaterThan(harvests * 0.05);
    expect(found.bushel).toBeLessThan(harvests * 0.16);
    expect(found.mat).toBeGreaterThan(harvests * 0.02);
    expect(found.mat).toBeLessThan(harvests * 0.09);
    expect(found.col ?? 0).toBeLessThan(harvests * 0.04);
  });

  it('trades a full set for its reward, and can do it again with another set', () => {
    const c = cat.collections.barnyard!;
    const one = Object.fromEntries(c.items.map((it) => [`col:${it.id}`, 2]));
    let s = { ...farm(), inventory: { ...one, [`col:${c.items[0]!.id}`]: 1 } };
    s = run(s, { type: 'REDEEM', collectionId: 'barnyard' }).s;
    expect(s.inventory[`col:${c.items[0]!.id}`]).toBeUndefined();
    expect(s.inventory.fuel_50).toBe(1);
    expect(fail(s, { type: 'REDEEM', collectionId: 'barnyard' })).toBe('NOT_FOUND');
  });

  it('save format 3 upgrades to 4 and housing contents survive a save', () => {
    let s = coopWith(1);
    const coop = obj(s, 'chicken_coop');
    s = run(s, { type: 'HOUSE_ADD', buildingId: coop.id, entityIds: [s.entities.find((e) => e.type === 'producer')!.id] }).s;
    const env = makeEnvelope(s, cat.version, 3, t0);
    const old = { ...env, schemaVersion: 3, state: { ...env.state } };
    const r = migrateAndValidate(JSON.parse(JSON.stringify(old)));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.envelope.state).toEqual(s);
    const bad = JSON.parse(JSON.stringify(env));
    bad.state.entities[0].occupants[0].id = bad.state.entities[0].id;
    expect(migrateAndValidate(bad).ok).toBe(false);
  });
});
