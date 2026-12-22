import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { raidCatalog as cat } from '../../src/catalog/catalog';
import { haystacks } from '../../src/domain/economy';
import { buildGrid, cellOf, lootFor, makeRival, MAX_TIER, tierFor } from '../../src/domain/raid/rival';
import { F0, F1, KIND_ORDER } from '../../src/domain/raid/rules';
import { RaidSim } from '../../src/domain/raid/sim';
import type { FarmState } from '../../src/domain/state';

const t0 = Date.UTC(2026, 0, 1, 12);

function run(s: FarmState, cmd: Command, now = t0): FarmState {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(`${cmd.type}: ${r.message}`);
  return r.state;
}
function fail(s: FarmState, cmd: Command, now = t0): string {
  const r = applyCommand(s, cmd, cat, now);
  return r.ok ? 'OK' : r.reason;
}

/** Drop the whole army just outside the fence next to the biggest stack and play the raid out. */
function playOut(seed: number, tier: number, army: Record<string, number>) {
  const farm = makeRival(seed, tier);
  const sim = new RaidSim(farm, army);
  const st = [...farm.stacks].sort((a, b) => b.hay0 - a.hay0)[0]!;
  const spots: [number, number][] = [[st.x, F0 - 30], [st.x, F1 + 30], [F0 - 30, st.y], [F1 + 30, st.y]];
  const [x, y] = spots.sort((a, b) => Math.hypot(a[0] - st.x, a[1] - st.y) - Math.hypot(b[0] - st.x, b[1] - st.y))[0]!;
  for (const k of KIND_ORDER) for (let i = 0; i < (army[k] ?? 0); i++) sim.drop(k, x + (i % 4) * 5, y);
  for (let i = 0; i < 200 * 30 && sim.phase !== 'over'; i++) sim.advance(1 / 30);
  return sim;
}

describe('computer farms', () => {
  it('are the same farm every time for the same number', () => {
    expect(JSON.stringify(makeRival(7, 3))).toBe(JSON.stringify(makeRival(7, 3)));
    expect(JSON.stringify(makeRival(7, 3))).not.toBe(JSON.stringify(makeRival(8, 3)));
  });
  it('hide exactly 3 needles, and every stack can be reached from outside', () => {
    for (let tier = 0; tier <= MAX_TIER; tier++)
      for (let seed = 1; seed <= 20; seed++) {
        const f = makeRival(seed, tier);
        expect(f.stacks.reduce((a, s) => a + s.needles.length, 0)).toBe(3);
        const g = buildGrid(f.fences, f.stacks);
        for (const flow of g.flows) expect(flow[cellOf(20, 20)]!).toBeLessThan(1e8);
      }
  });
  it('get harder with level: more defenses, fewer gates, more loot', () => {
    expect(tierFor(1)).toBe(0);
    expect(tierFor(50)).toBe(MAX_TIER);
    const easy = makeRival(3, 0), hard = makeRival(3, MAX_TIER);
    expect(hard.defenses.length).toBeGreaterThan(easy.defenses.length);
    expect(hard.gates.length).toBeLessThan(easy.gates.length);
    expect(lootFor(MAX_TIER).coins).toBeGreaterThan(lootFor(0).coins);
  });
});

describe('a raid', () => {
  it('only takes animals dropped on the grass outside the fence', () => {
    const sim = new RaidSim(makeRival(1, 0), { chicken: 2 });
    expect(sim.drop('chicken', 320, 320)).toBe(false);
    expect(sim.drop('pig', 40, 40)).toBe(false);
    expect(sim.drop('chicken', 40, 40)).toBe(true);
    expect(sim.phase).toBe('raid');
    expect(sim.left.chicken).toBe(1);
  });
  it('replays exactly the same way', () => {
    const a = playOut(5, 2, { chicken: 14, pig: 2 }), b = playOut(5, 2, { chicken: 14, pig: 2 });
    expect(a.outcome()).toEqual(b.outcome());
  });
  it('ends within 90 seconds, and the pen never takes more than it holds', () => {
    for (let tier = 0; tier <= MAX_TIER; tier++) {
      const sim = playOut(11, tier, { chicken: 20, pig: 6, goat: 4, cow: 2 });
      expect(sim.phase).toBe('over');
      const lost = Object.values(sim.outcome().lost).reduce((x, y) => x + y, 0);
      expect(lost).toBeLessThanOrEqual(sim.farm.pen.cap);
    }
  });
  it('lets a starter army find needles on the first, gentle farm', () => {
    let found = 0;
    for (let seed = 1; seed <= 10; seed++) found += playOut(seed, 0, { chicken: 10 }).found;
    expect(found / 10).toBeGreaterThanOrEqual(1);
  });
});

describe('raid commands', () => {
  const ready = (): FarmState => ({ ...createStarterFarm('f', t0, cat), army: { chicken: 10 } });
  it('start a raid with the fed animals, then make them rest', () => {
    let s = ready();
    s = run(s, { type: 'START_RAID' });
    expect(s.raid!.active).toMatchObject({ seed: 1, tier: 0, army: { chicken: 10 } });
    expect(s.raid!.seed).toBe(2);
    s = run(s, { type: 'RAID_RESULT', found: 0, sent: { chicken: 3 }, lost: {} });
    expect(fail(s, { type: 'START_RAID' }, t0 + 60_000)).toBe('WRONG_STATE');
    expect(fail(s, { type: 'START_RAID' }, t0 + cat.balance.raids.restMinutes * 60_000)).toBe('OK');
  });
  it('pay a third of the loot per needle, give ribbons and XP, and remove netted animals', () => {
    let s = run(ready(), { type: 'START_RAID' });
    const before = s;
    s = run(s, { type: 'RAID_RESULT', found: 2, sent: { chicken: 8 }, lost: { chicken: 1 } });
    const loot = lootFor(0);
    expect(s.coins).toBeGreaterThanOrEqual(before.coins + Math.round((loot.coins * 2) / 3));
    expect(s.ribbons).toBe(2);
    expect(s.xp).toBe(before.xp + 2 * cat.balance.raids.xpPerNeedle);
    expect(s.army.chicken).toBe(9);
    expect(s.stats.raids).toBe(1);
    expect(s.raid!.active).toBeNull();
  });
  it('feed the hungry raiders from your own haystacks', () => {
    let s = run(ready(), { type: 'START_RAID' });
    const hay = haystacks(s, cat).reduce((a, e) => a + (e.hay ?? 0), 0) + (s.silo.stock.hay ?? 0);
    s = run(s, { type: 'RAID_RESULT', found: 0, sent: { chicken: 10 }, lost: {} });
    const after = haystacks(s, cat).reduce((a, e) => a + (e.hay ?? 0), 0) + (s.silo.stock.hay ?? 0);
    expect(hay - after).toBeCloseTo(10 * 2, 5);
  });
  it('refuse results that could not have happened', () => {
    const s = run(ready(), { type: 'START_RAID' });
    expect(fail(ready(), { type: 'RAID_RESULT', found: 1, sent: {}, lost: {} })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'RAID_RESULT', found: 4, sent: {}, lost: {} })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'RAID_RESULT', found: 1, sent: { chicken: 11 }, lost: {} })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'RAID_RESULT', found: 1, sent: { chicken: 2 }, lost: { chicken: 3 } })).toBe('WRONG_STATE');
    expect(fail(s, { type: 'RAID_RESULT', found: 1, sent: { chicken: 9 }, lost: { chicken: 9 } })).toBe('WRONG_STATE');
  });
  it('need fed animals, and another farm costs coins', () => {
    const none = { ...createStarterFarm('f', t0, cat), army: {} };
    expect(fail(none, { type: 'START_RAID' })).toBe('WRONG_STATE');
    const s = run(ready(), { type: 'NEXT_RIVAL' });
    expect(s.raid!.seed).toBe(2);
    expect(s.coins).toBe(ready().coins - cat.balance.raids.skipCoinsPerLevel);
  });
});
