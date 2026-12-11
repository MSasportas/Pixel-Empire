import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, type Command, type GameEvent } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { makeEnvelope } from '../../src/application/store';
import { migrateAndValidate, SCHEMA_VERSION } from '../../src/persistence/envelope';
import { fuelNow, masteryThresholds } from '../../src/domain/progress';
import { levelForXp } from '../../src/domain/levels';
import type { FarmState, PlotEntity } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);
const H = 3600_000;
const MIN = 60_000;

function run(s: FarmState, cmd: Command, now = t0): FarmState {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.message}`);
  return r.state;
}
function runE(s: FarmState, cmd: Command, now = t0): { s: FarmState; ev: GameEvent[] } {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.message}`);
  return { s: r.state, ev: r.events };
}
const fail = (s: FarmState, cmd: Command, now = t0) => {
  const r = applyCommand(s, cmd, cat, now);
  return r.ok ? null : r.reason;
};
const xpFor = (level: number) => cat.balance.levelThresholds[level - 1]!;
const at = (s: FarmState, coins: number, level: number): FarmState => ({ ...s, coins, level, xp: xpFor(level) });
/** An empty farm with every ribbon already earned, so ribbon rewards stay out of the sums (tested on their own below). */
const allRibbons = Object.fromEntries(cat.balance.ribbons.map((r) => [r.id, 4]));
const empty = (): FarmState => ({ ...createStarterFarm('home', t0, cat), entities: [], achievements: { ...allRibbons } });

describe('B4: expansions', () => {
  it('buys the next size in order, with coins at the level gate', () => {
    let s = at(empty(), 30000, 6);
    expect(fail(s, { type: 'EXPAND' })).toBe('LOCKED');
    s = at(s, 30000, 7);
    s = run(s, { type: 'EXPAND' });
    expect([s.width, s.height, s.coins]).toEqual([56, 56, 20000]);
    expect(fail(s, { type: 'EXPAND' })).toBe('LOCKED'); // 16x16 needs level 14
    s = at(s, 20000, 14);
    expect(fail(s, { type: 'EXPAND' })).toBe('NOT_ENOUGH_COINS'); // 25,000 coins
    s = run(at(s, 26000, 14), { type: 'EXPAND' });
    expect([s.width, s.coins]).toEqual([64, 1000]);
  });

  it('keeps everything where it was and lets new land be used', () => {
    let s = at({ ...createStarterFarm('home', t0, cat), achievements: { ...allRibbons } }, 20000, 7);
    const before = s.entities.map((e) => [e.id, e.x, e.y]);
    expect(fail(s, { type: 'PLOW', x: 48, y: 0 })).toBe('OUT_OF_BOUNDS');
    s = run(s, { type: 'EXPAND' });
    expect(s.entities.map((e) => [e.id, e.x, e.y])).toEqual(before);
    expect(fail(s, { type: 'PLOW', x: 48, y: 0 })).toBeNull();
  });

  it('pays coins for each level gained (50 x the new level), and there is no farm cash', () => {
    const s = at(empty(), 1000, 1);
    const r = run({ ...s, xp: xpFor(2) - 1 }, { type: 'PLOW', x: 0, y: 0 });
    expect(r.level).toBe(2);
    expect(r.coins).toBe(1000 - cat.balance.plowCost + 100);
    expect('cash' in r).toBe(false);
  });

  it('sells fuel cans for coins', () => {
    const s = at(empty(), 1000, 12);
    const r = run(s, { type: 'BUY_FUEL', refillId: 'fuel_25' });
    expect(r.coins).toBe(500);
    expect(r.inventory.fuel_25).toBe(1);
    expect(fail(at(empty(), 400, 12), { type: 'BUY_FUEL', refillId: 'fuel_25' })).toBe('NOT_ENOUGH_COINS');
  });
});

describe('B4: vehicles and fuel', () => {
  const withTractor = (coins = 20000) => {
    let s = at(empty(), coins, 12);
    s = run(s, { type: 'BUY', defId: 'tractor', x: 40, y: 40, rot: 0 });
    return s;
  };

  it('the first vehicle comes with a full tank; selling and buying again never refills it', () => {
    let s = withTractor();
    expect(s.vehicle).toEqual({ fuel: 150, fuelUpdatedAt: t0 });
    s = run(s, { type: 'VEHICLE', action: 'plow', x: 0, y: 0 });
    const tractor = s.entities.find((e) => e.type === 'object' && e.defId === 'tractor')!;
    s = run(s, { type: 'SELL', entityId: tractor.id });
    s = run(s, { type: 'BUY', defId: 'tractor', x: 40, y: 40, rot: 0 });
    expect(fuelNow(s.vehicle, cat.balance.fuel, t0)).toBe(146);
  });

  it('a tractor plows 2x2 plots for 4 fuel, normal prices, and skips what is taken', () => {
    let s = withTractor();
    s = run(s, { type: 'BUY', defId: 'hay_bale', x: 5, y: 5, rot: 0 }); // blocks plot (4,4)
    const coins = s.coins;
    const { s: s2, ev } = runE(s, { type: 'VEHICLE', action: 'plow', x: 0, y: 0 });
    const v = ev.find((e) => e.type === 'vehicle');
    expect(v && v.type === 'vehicle' && [v.done.length, v.skipped, v.fuelUsed]).toEqual([3, 1, 3]);
    expect(s2.coins).toBe(coins - 45);
    expect(s2.entities.filter((e) => e.type === 'plot').map((e) => [e.x, e.y])).toEqual([[0, 0], [4, 0], [0, 4]]);
    expect(fuelNow(s2.vehicle, cat.balance.fuel, t0)).toBe(147);
  });

  it('stops at the first plot it cannot pay for and charges nothing for it', () => {
    let s = withTractor(5030);
    s = run(s, { type: 'VEHICLE', action: 'plow', x: 0, y: 0 });
    expect(s.entities.filter((e) => e.type === 'plot')).toHaveLength(2);
    expect(s.coins).toBe(0);
  });

  it('fuel refills by itself, one unit every 5 minutes, up to the tank size', () => {
    let s = withTractor();
    for (let k = 0; k < 10; k++) s = run(s, { type: 'VEHICLE', action: 'plow', x: (k % 5) * 8, y: Math.floor(k / 5) * 8 });
    expect(fuelNow(s.vehicle, cat.balance.fuel, t0)).toBe(110);
    expect(fuelNow(s.vehicle, cat.balance.fuel, t0 + 12 * MIN)).toBe(112);
    expect(fuelNow(s.vehicle, cat.balance.fuel, t0 + 100 * H)).toBe(150);
  });

  it('needs the right vehicle; seeder plants the chosen seed; harvester harvests ripe plots once', () => {
    let s = withTractor();
    expect(fail(s, { type: 'VEHICLE', action: 'seed', x: 0, y: 0, cropId: 'strawberry' })).toBe('LOCKED');
    s = run(s, { type: 'VEHICLE', action: 'plow', x: 0, y: 0 });
    s = run(s, { type: 'BUY', defId: 'seeder', x: 40, y: 43, rot: 0 });
    s = run(s, { type: 'BUY', defId: 'harvester', x: 36, y: 43, rot: 0 });
    s = run(s, { type: 'VEHICLE', action: 'seed', x: 0, y: 0, cropId: 'strawberry' });
    expect(s.entities.filter((e) => e.type === 'plot' && e.crop?.cropId === 'strawberry')).toHaveLength(4);
    expect(fail(s, { type: 'VEHICLE', action: 'harvest', x: 0, y: 0 }, t0 + H)).toBe('WRONG_STATE');
    const coins = s.coins;
    s = run(s, { type: 'VEHICLE', action: 'harvest', x: 0, y: 0 }, t0 + 4 * H);
    expect(s.coins).toBe(coins + 4 * 35);
    expect(fail(s, { type: 'VEHICLE', action: 'harvest', x: 0, y: 0 }, t0 + 4 * H)).toBe('WRONG_STATE');
  });
});

describe('B4: mastery and ribbons', () => {
  const plot = (s: FarmState): PlotEntity => s.entities.find((e) => e.type === 'plot') as PlotEntity;
  /** Plant and harvest strawberries on one plot n times. */
  function harvest(s: FarmState, n: number, start = t0): { s: FarmState; events: GameEvent[]; now: number } {
    let now = start;
    const events: GameEvent[] = [];
    for (let k = 0; k < n; k++) {
      const p = plot(s);
      if (p.fallow) s = run(s, { type: 'REPLOW', plotId: p.id }, now);
      s = run(s, { type: 'PLANT', plotId: p.id, cropId: 'strawberry' }, now);
      now += 4 * H;
      const r = runE(s, { type: 'HARVEST', plotId: p.id }, now);
      s = r.s;
      events.push(...r.ev);
    }
    return { s, events, now };
  }

  it('mastery counts only from level 10, and each star pays once', () => {
    let s = run(at(empty(), 1_000_000, 9), { type: 'PLOW', x: 0, y: 0 });
    s = harvest(s, 3).s;
    expect(s.mastery.strawberry ?? 0).toBe(0);
    s = { ...s, level: 10, xp: xpFor(10) };
    const t = masteryThresholds(cat.crops.strawberry!, cat.balance.mastery);
    expect(t).toEqual([500, 1500, 3000]);
    s = { ...s, mastery: { strawberry: 499 } };
    const r = harvest(s, 2);
    const awards = r.events.filter((e) => e.type === 'award' && e.kind === 'mastery');
    expect(awards).toHaveLength(1);
    expect(r.s.achievements['mastery:strawberry']).toBe(1);
  });

  it('the third star gives a mastery sign to place, for free', () => {
    let s = run(at(empty(), 1_000_000, 10), { type: 'PLOW', x: 0, y: 0 });
    s = { ...s, mastery: { strawberry: 2999 }, achievements: { 'mastery:strawberry': 2 } };
    s = harvest(s, 1).s;
    expect(s.achievements['mastery:strawberry']).toBe(3);
    expect(s.giftBox.map((g) => g.defId).filter((d) => d.startsWith('mastery'))).toEqual(['mastery_sign_strawberry']);
    const xp = s.xp;
    const sign = s.giftBox.find((g) => g.defId === 'mastery_sign_strawberry')!;
    s = run(s, { type: 'PLACE_STORED', storedId: sign.id, x: 20, y: 20, rot: 0 });
    expect(s.giftBox.some((g) => g.id === sign.id)).toBe(false);
    expect(s.xp).toBe(xp);
    expect(fail(s, { type: 'BUY', defId: 'mastery_sign_strawberry', x: 30, y: 30, rot: 0 })).toBe('LOCKED');
  });

  it('ribbons: counters come from real actions, rewards never count, tiers are never lost', () => {
    let s = run(at({ ...empty(), achievements: {} }, 1_000_000, 5), { type: 'PLOW', x: 0, y: 0 });
    s = { ...s, stats: { crops_harvested: 99 } };
    const r = harvest(s, 1);
    const ribbon = r.events.find((e) => e.type === 'award' && e.id === 'crops_harvested');
    expect(ribbon).toMatchObject({ tier: 1, coins: 1000, xp: 50 });
    // the 1,000-coin reward is not counted as earned income
    expect(r.s.stats.coins_earned).toBe(35);
    // decorations: 10 hay bales earn the ribbon, selling them keeps it
    s = r.s;
    for (let k = 0; k < 10; k++) s = run(s, { type: 'BUY', defId: 'hay_bale', x: 20 + k, y: 30, rot: 0 });
    expect(s.achievements.decorations_owned).toBe(1);
    const hay = s.entities.filter((e) => e.type === 'object' && e.defId === 'hay_bale');
    for (const h of hay) s = run(s, { type: 'SELL', entityId: h.id });
    expect(s.achievements.decorations_owned).toBe(1);
    for (let k = 0; k < 10; k++) s = run(s, { type: 'BUY', defId: 'hay_bale', x: 20 + k, y: 31, rot: 0 });
    expect(s.awards.filter((a) => a.id === 'decorations_owned')).toHaveLength(1);
  });

  it('spec 7.4 example: 100 strawberries cost 2,500 and return 3,500 (2,800 with 20 withered)', () => {
    const plow = cat.balance.plowCost, seed = cat.crops.strawberry!.seedCost, sell = cat.crops.strawberry!.harvestCoins;
    expect(100 * (plow + seed)).toBe(2500);
    expect(100 * sell).toBe(3500);
    expect(80 * sell).toBe(2800);
    expect(100 * (cat.balance.plowXp + cat.crops.strawberry!.seedXp)).toBe(200);
    expect(levelForXp(200, cat.balance.levelThresholds)).toBe(5);
  });

  it('old saves upgrade to format 3', () => {
    const s = createStarterFarm('home', t0, cat) as Partial<FarmState>;
    delete s.stats;
    delete s.giftBox;
    delete s.awards;
    delete s.storage;
    const old = { ...makeEnvelope(s as FarmState, cat.version, 3, t0), schemaVersion: 1 };
    const r = migrateAndValidate(JSON.parse(JSON.stringify(old)));
    expect(r.ok && [r.envelope.schemaVersion, r.envelope.state.stats, r.envelope.state.giftBox, r.envelope.state.awards]).toEqual([SCHEMA_VERSION, {}, [], []]);
  });
});
