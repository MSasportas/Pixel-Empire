import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, type Command, type GameEvent } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { makeEnvelope } from '../../src/application/store';
import { CASH_TO_COINS, migrateAndValidate } from '../../src/persistence/envelope';
import { boardNeedsRefresh, cropsWanted, isDone, makeContract, plotRate, SLOTS, unitPay, unitValue, urgentContract } from '../../src/domain/contracts';
import { plantCrop } from '../../src/domain/crops';
import type { Contract, FarmState, PlotEntity } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);
const HOUR = 3600_000;
const cc = cat.balance.contracts;

const farm = (level = 15, coins = 200000): FarmState => ({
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

/** A level-15 farm with `plots` empty plowed plots and the board placed at `now`. */
function boardFarm(plots = 60, now = t0): FarmState {
  let s = farm();
  for (let k = 0; k < plots; k++) {
    const p: PlotEntity = { id: `p${k}`, type: 'plot', x: (k % 10) * 4, y: 12 + Math.floor(k / 10) * 4, crop: null, fallow: false };
    s = { ...s, entities: [...s.entities, p] };
  }
  s = run(s, { type: 'SETTINGS', patch: {} }, now).s;
  const board = s.giftBox.find((g) => g.defId === cc.boardDefId)!;
  return run(s, { type: 'PLACE_STORED', storedId: board.id, x: 0, y: 0, rot: 0 }, now).s;
}
/** Plant plot k with a crop at `at`. */
function planted(s: FarmState, k: number, cropId: string, at: number): FarmState {
  const def = cat.crops[cropId]!;
  return { ...s, entities: s.entities.map((e) => (e.id === `p${k}` && e.type === 'plot' ? { ...e, crop: plantCrop(def, cat.version, cat.balance, at, 'home', e.id), fallow: false } : e)) };
}
/** Force a slot to hold a simple one-crop order (keeps tests independent of the generator's choices). */
function withOrder(s: FarmState, slot: Contract['slot'], cropId: string, need: number, postedAt: number): FarmState {
  const def = cc.slots[slot];
  const c: Contract = { id: `${slot}-t`, slot, postedAt, endsAt: postedAt + def.hours * HOUR, items: [{ kind: 'crop', id: cropId, need, have: 0 }], reward: { coins: 500, xp: def.xp, materials: { ...(def.materials ?? {}) } } };
  return { ...s, contracts: { ...s.contracts!, slots: { ...s.contracts!.slots, [slot]: c } } };
}

describe('County Contracts: unlock and posting', () => {
  it('gives the board at level 15, not before', () => {
    const low = run(farm(14), { type: 'SETTINGS', patch: {} }).s;
    expect(low.contracts ?? null).toBeNull();
    const r = run(farm(15), { type: 'SETTINGS', patch: {} });
    expect(r.s.contracts).toBeTruthy();
    expect(r.s.giftBox.some((g) => g.defId === cc.boardDefId)).toBe(true);
    expect(r.ev.some((e) => e.type === 'boardUnlocked')).toBe(true);
  });

  it('posts nothing until the board is placed, then fills all three slots', () => {
    const s = run(farm(15), { type: 'SETTINGS', patch: {} }).s;
    expect(SLOTS.every((k) => s.contracts!.slots[k] === null)).toBe(true);
    const placed = boardFarm();
    for (const k of SLOTS) {
      const c = placed.contracts!.slots[k]!;
      expect(c).toBeTruthy();
      expect(c.endsAt - c.postedAt).toBe(cc.slots[k].hours * HOUR);
      expect(c.items.length).toBeGreaterThan(0);
      expect(c.reward.coins).toBeGreaterThan(0);
    }
  });

  it('only asks for unlocked crops that leave time for two plantings', () => {
    const s = boardFarm(100);
    for (let serial = 1; serial < 200; serial++) {
      for (const slot of SLOTS) {
        const c = makeContract(s, cat, slot, t0, serial)!;
        for (const it of c.items.filter((i) => i.kind === 'crop')) {
          const crop = cat.crops[it.id]!;
          expect(crop.level).toBeLessThanOrEqual(s.level);
          expect(crop.growSeconds).toBeLessThanOrEqual(cc.slots[slot].maxGrowHours * 3600);
          expect(crop.growSeconds).toBeGreaterThanOrEqual(cc.slots[slot].minGrowHours * 3600);
          expect(crop.growSeconds * 2).toBeLessThanOrEqual(cc.slots[slot].hours * 3600);
          expect(it.need % cc.step).toBe(0);
        }
      }
    }
  });

  it('pays a share of market value, plus the gap to the best long crop for cheap crops', () => {
    const s = boardFarm(100);
    const rate = plotRate(s, cat);
    // level 15: the best crop of 12 hours or more is rice, (96 - 45) / 12 coins an hour
    expect(rate).toBeCloseTo(51 / 12, 5);
    const big = cc.slots.big;
    // wheat: 69 h, (115 - 35) / 69 an hour, so the order makes up the rest of rice's rate over 69 hours
    const wheat = cat.crops.wheat!;
    const hours = wheat.growSeconds / 3600;
    expect(unitPay({ kind: 'crop', id: 'wheat' }, cat, big, rate)).toBeCloseTo(115 * big.bonus + (rate - 80 / hours) * hours, 5);
    // rice itself has no gap: just the market share
    expect(unitPay({ kind: 'crop', id: 'rice' }, cat, cc.slots.daily, rate)).toBeCloseTo(96 * cc.slots.daily.bonus, 5);
    for (const slot of SLOTS) {
      const c = makeContract(s, cat, slot, t0, 7)!;
      const pay = c.items.reduce((n, it) => n + it.need * unitPay(it, cat, cc.slots[slot], rate), 0);
      expect(c.reward.coins).toBe(Math.max(10, Math.round(pay / 10) * 10) + (cc.slots[slot].extraCoins ?? 0));
      expect(c.reward.coins).toBeGreaterThanOrEqual(c.items.reduce((n, it) => n + it.need * unitValue(it, cat) * cc.slots[slot].bonus, 0) - 10);
    }
  });

  it('is deterministic and sized from the farm', () => {
    const small = boardFarm(40), big = boardFarm(200);
    expect(makeContract(small, cat, 'daily', t0, 3)).toEqual(makeContract(small, cat, 'daily', t0, 3));
    const need = (s: FarmState) => makeContract(s, cat, 'rush', t0, 1)!.items[0]!.need;
    expect(need(big)).toBeGreaterThan(need(small));
  });
});

describe('County Contracts: counting', () => {
  it('counts only crops planted after the order posted', () => {
    let s = boardFarm(10);
    s = withOrder(s, 'rush', 'strawberry', 3, t0 + HOUR);
    s = planted(s, 0, 'strawberry', t0); // before the order
    s = planted(s, 1, 'strawberry', t0 + 2 * HOUR); // after
    const ripe = t0 + 6 * HOUR + 1;
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, ripe).s;
    expect(s.contracts!.slots.rush!.items[0]!.have).toBe(0);
    s = run(s, { type: 'HARVEST', plotId: 'p1' }, ripe).s;
    expect(s.contracts!.slots.rush!.items[0]!.have).toBe(1);
  });

  it('still pays the harvest as usual', () => {
    let s = boardFarm(10);
    s = withOrder(s, 'rush', 'strawberry', 3, t0);
    s = planted(s, 0, 'strawberry', t0 + 1);
    const before = s.coins;
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, t0 + 5 * HOUR).s;
    expect(s.coins).toBe(before + cat.crops.strawberry!.harvestCoins);
  });

  it('ignores harvests after the deadline and expires the order with no penalty', () => {
    let s = boardFarm(10);
    s = withOrder(s, 'rush', 'pumpkin', 5, t0);
    s = planted(s, 0, 'pumpkin', t0 + 1);
    const late = t0 + 9 * HOUR;
    const coins = s.coins;
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, late).s;
    expect(s.contracts!.slots.rush).toBeNull();
    expect(s.coins).toBe(coins + cat.crops.pumpkin!.harvestCoins);
    expect(s.contracts!.nextAt.rush).toBe(t0 + 8 * HOUR + cc.slots.rush.cooldownHours * HOUR);
  });

  it('fills, claims once, and waits before the next order', () => {
    let s = boardFarm(10);
    s = withOrder(s, 'daily', 'strawberry', 2, t0);
    s = planted(planted(s, 0, 'strawberry', t0 + 1), 1, 'strawberry', t0 + 1);
    const ripe = t0 + 5 * HOUR;
    expect(fail(s, { type: 'CONTRACT_CLAIM', slot: 'daily' }, ripe)).toBe('NOT_READY');
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, ripe).s;
    const r = run(s, { type: 'HARVEST', plotId: 'p1' }, ripe);
    expect(r.ev.some((e) => e.type === 'contractFilled' && e.slot === 'daily')).toBe(true);
    s = r.s;
    expect(isDone(s.contracts!.slots.daily!)).toBe(true);
    // A filled order waits for its claim, even past the deadline.
    const later = t0 + 30 * HOUR;
    const coins = s.coins, xp = s.xp;
    s = run(s, { type: 'CONTRACT_CLAIM', slot: 'daily' }, later).s;
    expect(s.coins).toBe(coins + 500);
    expect(s.xp).toBe(xp + cc.slots.daily.xp);
    expect(s.stats.contracts_done).toBe(1);
    expect(s.contracts!.slots.daily).toBeNull();
    expect(fail(s, { type: 'CONTRACT_CLAIM', slot: 'daily' }, later)).toBe('NOT_FOUND');
    expect(boardNeedsRefresh(s, cat, later + cc.slots.daily.cooldownHours * HOUR - 1)).toBe(false);
    const next = run(s, { type: 'BOARD_REFRESH' }, later + cc.slots.daily.cooldownHours * HOUR).s;
    expect(next.contracts!.slots.daily).toBeTruthy();
  });

  it('pays Big order materials and coins', () => {
    let s = boardFarm(10);
    s = withOrder(s, 'big', 'strawberry', 1, t0);
    s = planted(s, 0, 'strawberry', t0 + 1);
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, t0 + 5 * HOUR).s;
    const coins = s.coins;
    s = run(s, { type: 'CONTRACT_CLAIM', slot: 'big' }, t0 + 5 * HOUR).s;
    expect(s.coins).toBe(coins + 500);
    expect(s.inventory['mat:board']).toBe(3);
    expect(s.inventory['mat:nail']).toBe(3);
    expect(s.inventory['mat:brick']).toBe(3);
  });

  it('counts animal collections and takes goods on delivery', () => {
    let s = boardFarm(10);
    const c: Contract = {
      id: 'big-x', slot: 'big', postedAt: t0, endsAt: t0 + 168 * HOUR,
      items: [{ kind: 'product', id: 'cow', need: 1, have: 0 }, { kind: 'good', id: 'bread', need: 2, have: 0 }],
      reward: { coins: 100, xp: 1, materials: {} },
    };
    s = { ...s, contracts: { ...s.contracts!, slots: { ...s.contracts!.slots, big: c } } };
    s = { ...s, entities: [...s.entities, { id: 'cow1', type: 'producer', defId: 'cow', x: 60, y: 0, cycleStartedAt: t0, facing: 0 }] };
    s = run(s, { type: 'COLLECT', entityId: 'cow1' }, t0 + 25 * HOUR).s;
    expect(s.contracts!.slots.big!.items[0]!.have).toBe(1);
    expect(fail(s, { type: 'CONTRACT_DELIVER', slot: 'big' }, t0 + 26 * HOUR)).toBe('NOT_FOUND');
    s = { ...s, inventory: { ...s.inventory, 'good:bread': 3 } };
    s = run(s, { type: 'CONTRACT_DELIVER', slot: 'big' }, t0 + 26 * HOUR).s;
    expect(s.inventory['good:bread']).toBe(1);
    expect(isDone(s.contracts!.slots.big!)).toBe(true);
  });

  it('can count one harvest for two orders that ask for the same crop', () => {
    let s = boardFarm(10);
    s = withOrder(withOrder(s, 'rush', 'strawberry', 2, t0), 'daily', 'strawberry', 2, t0);
    s = planted(s, 0, 'strawberry', t0 + 1);
    s = run(s, { type: 'HARVEST', plotId: 'p0' }, t0 + 5 * HOUR).s;
    expect(s.contracts!.slots.rush!.items[0]!.have).toBe(1);
    expect(s.contracts!.slots.daily!.items[0]!.have).toBe(1);
    expect(urgentContract(s, t0 + 5 * HOUR)!.slot).toBe('rush');
    expect(cropsWanted(s, t0 + 5 * HOUR).has('strawberry')).toBe(true);
  });

  it('keeps the board and its timers when the farm is moved or the board is sold', () => {
    const s = boardFarm(10);
    const board = s.entities.find((e) => e.type === 'object' && e.defId === cc.boardDefId)!;
    expect(fail(s, { type: 'SELL', entityId: board.id })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'STORE', entityId: board.id })).toBe('WRONG_STATE');
  });
});

describe('County Contracts: saves', () => {
  it('upgrades a format 5 save and round-trips a board', () => {
    const old = { ...makeEnvelope(farm(), cat.version, 1, t0), schemaVersion: 5 } as Record<string, unknown>;
    const st = { ...(old.state as Record<string, unknown>) };
    delete st.contracts;
    old.state = st;
    const r = migrateAndValidate(old);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.envelope.state.contracts).toBeNull();
    const s = boardFarm(20);
    const back = migrateAndValidate(JSON.parse(JSON.stringify(makeEnvelope(s, cat.version, 2, t0))));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.envelope.state.contracts).toEqual(s.contracts);
  });

  it('format 7 trades leftover farm cash for coins, in the farm and in waiting orders', () => {
    const s = boardFarm(20);
    const old = JSON.parse(JSON.stringify(makeEnvelope(s, cat.version, 2, t0)));
    old.schemaVersion = 6;
    old.state.cash = 12;
    old.state.contracts.slots.big.reward.cash = 1;
    const bigCoins = s.contracts!.slots.big!.reward.coins;
    const r = migrateAndValidate(old);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.envelope.state.coins).toBe(s.coins + 12 * CASH_TO_COINS);
    expect('cash' in r.envelope.state).toBe(false);
    expect(r.envelope.state.contracts!.slots.big!.reward).toEqual({ ...s.contracts!.slots.big!.reward, coins: bigCoins + CASH_TO_COINS });
  });

  it('rejects a damaged board', () => {
    const s = boardFarm(20);
    const bad = JSON.parse(JSON.stringify(makeEnvelope(s, cat.version, 2, t0)));
    bad.state.contracts.slots.rush.items[0].have = -1;
    expect(migrateAndValidate(bad).ok).toBe(false);
  });
});
