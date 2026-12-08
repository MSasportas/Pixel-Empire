import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import type { Catalog } from '../../src/catalog/types';
import { applyCommand, needsHelp } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { GameStore } from '../../src/application/store';
import { ManualClock } from '../../src/domain/clock';
import { MemorySaveRepository } from '../../src/persistence/repository';
import { GameController } from '../../src/ui/controller';
import { TUTORIAL_STEPS } from '../../src/ui/tutorialSteps';
import type { FarmState, PlotEntity } from '../../src/domain/state';

const H = 3600_000;
const t0 = Date.UTC(2026, 5, 1, 12);

async function setup() {
  const repo = new MemorySaveRepository();
  const clock = new ManualClock(t0);
  const store = await GameStore.open(repo, cat, clock, 'home', (id, now) => createStarterFarm(id, now, cat));
  const c = new GameController(store);
  return { repo, clock, store, c };
}
const cell = (x: number, y: number) => ({ x, y });

describe('click queue', () => {
  it('repeated clicks on one plot are queued once and harvest once', async () => {
    const { store, c } = await setup();
    c.click(cell(9, 9), 'e1');
    c.click(cell(9, 9), 'e1');
    c.click(cell(9, 9), 'e1');
    await c.idle();
    expect(store.state.coins).toBe(235);
  });

  it('runs a whole queue in order: harvest, plow and plant', async () => {
    const { store, c } = await setup();
    c.click(cell(9, 9), 'e1');
    c.click(cell(13, 9), 'e2');
    await c.idle();
    c.setTool('plow');
    c.click(cell(9, 9), 'e1');
    c.click(cell(13, 9), 'e2');
    await c.idle();
    c.chooseSeed('strawberry');
    c.click(cell(9, 9), 'e1');
    c.click(cell(13, 9), 'e2');
    await c.idle();
    expect(store.state.coins).toBe(200 + 70 - 30 - 20);
    expect(store.state.xp).toBe(4);
    const planted = store.state.entities.filter((e) => e.type === 'plot' && e.crop?.plantedAt === t0);
    expect(planted).toHaveLength(2);
  });

  it('plow snaps new plots to the 4x4 plot grid', async () => {
    const { store, c } = await setup();
    c.setTool('plow');
    c.click(cell(26, 23), null);
    await c.idle();
    const p = store.state.entities.at(-1) as PlotEntity;
    expect([p.x, p.y]).toEqual([24, 20]);
  });
});

describe('tutorial', () => {
  it('follows harvest -> plow -> plant -> look -> next -> done and survives a reload', async () => {
    const { repo, clock, store, c } = await setup();
    expect(c.tutorialStep).toBe(0);
    expect(c.tutorialTarget()).toBe('e1');
    c.click(cell(9, 9), 'e1');
    await c.idle();
    await new Promise((r) => setTimeout(r, 20));
    expect(c.tutorialStep).toBe(1);
    expect(c.tutorialTarget()).toBe('e1'); // the now-empty plot
    c.setTool('plow');
    c.click(cell(9, 9), 'e1');
    await c.idle();
    await new Promise((r) => setTimeout(r, 20));
    expect(c.tutorialStep).toBe(2);
    c.setTool('multi');
    c.click(cell(9, 9), 'e1'); // opens the market for this plot
    expect(c.state.market).toBe('seeds');
    c.chooseSeed('strawberry');
    await c.idle();
    await new Promise((r) => setTimeout(r, 20));
    expect(c.tutorialStep).toBe(3);

    // reload: progress is saved
    const store2 = await GameStore.open(repo, cat, clock, 'home', () => { throw new Error('should load'); });
    const c2 = new GameController(store2);
    expect(c2.tutorialStep).toBe(3);
    c2.setHover({ entityId: 'e3', cell: cell(17, 9), sx: 0, sy: 0 });
    await new Promise((r) => setTimeout(r, 20));
    expect(c2.tutorialStep).toBe(4);
    await c2.setTutorial(5);
    await c2.setTutorial(TUTORIAL_STEPS.length);
    expect(store2.state.tutorial.done).toBe(true);
    expect(store.state.tutorial.done).toBe(false); // the old tab never saw it, and is now stale
  });

  it('skipping ends it, and it cannot go backwards', async () => {
    const { store, c } = await setup();
    c.skipTutorial();
    await new Promise((r) => setTimeout(r, 20));
    expect(store.state.tutorial.done).toBe(true);
    expect(applyCommand(store.state, { type: 'TUTORIAL', step: 0, done: false }, cat, t0).ok).toBe(false);
  });

  it('gives no coins or XP by itself', async () => {
    const { store, c } = await setup();
    await c.setTutorial(4);
    expect(store.state.coins).toBe(200);
    expect(store.state.xp).toBe(0);
  });
});

describe('out-of-coins helper', () => {
  const broke = (s: FarmState): FarmState => ({ ...s, coins: 3, entities: [] });
  it('helps a stuck player once per UTC day', () => {
    const s = broke(createStarterFarm('f', t0, cat));
    expect(needsHelp(s, cat, t0)).toBe(true);
    const r = applyCommand(s, { type: 'DAILY_HELP' }, cat, t0);
    expect(r.ok && r.state.coins).toBe(103);
    if (!r.ok) return;
    expect(applyCommand({ ...r.state, coins: 3 }, { type: 'DAILY_HELP' }, cat, t0 + H).ok).toBe(false);
    const nextDay = Date.UTC(2026, 5, 2, 0, 0, 1);
    expect(applyCommand({ ...r.state, coins: 3 }, { type: 'DAILY_HELP' }, cat, nextDay).ok).toBe(true);
  });
  it('does not help a player with crops growing or enough coins', () => {
    const s = createStarterFarm('f', t0, cat);
    expect(needsHelp(s, cat, t0)).toBe(false);
    expect(needsHelp({ ...s, coins: 0 }, cat, t0)).toBe(false); // crops are still growing
    expect(applyCommand({ ...s, coins: 0 }, { type: 'DAILY_HELP' }, cat, t0).ok).toBe(false);
  });
});

describe('catalog changes', () => {
  it('a crop planted before a price change keeps its committed payout and timing (T52)', () => {
    let s = createStarterFarm('f', t0, cat);
    const r = applyCommand(s, { type: 'PLANT', plotId: 'e5', cropId: 'strawberry' }, cat, t0);
    if (!r.ok) throw new Error(r.message);
    s = r.state;
    const changed: Catalog = {
      ...cat,
      version: 'classic-1.1.0',
      crops: { ...cat.crops, strawberry: { ...cat.crops.strawberry!, harvestCoins: 99, growSeconds: 10 * 3600 } },
    };
    const early = applyCommand(s, { type: 'HARVEST', plotId: 'e5' }, changed, t0 + 4 * H);
    expect(early.ok && early.state.coins).toBe(s.coins + 35);
  });

  it('every crop in the catalogue has day labels and positive numbers', () => {
    for (const c of Object.values(cat.crops)) {
      expect(c.seedCost).toBeGreaterThan(0);
      expect(c.harvestCoins).toBeGreaterThan(c.seedCost);
      expect(c.growSeconds % 3600).toBe(0);
    }
    expect(Object.keys(cat.crops)).toHaveLength(17); // 16 classic + carrots (low-poly prototype, provisional values)
  });
});

describe('wither boundary for every crop', () => {
  it('ripe from readyAt, withered from witherAt, within 2x-2.5x for every crop', () => {
    for (const def of Object.values(cat.crops)) {
      let s = { ...createStarterFarm('f', t0, cat), level: 70, coins: 10_000 };
      const r = applyCommand(s, { type: 'PLANT', plotId: 'e5', cropId: def.id }, cat, t0);
      if (!r.ok) throw new Error(r.message);
      s = r.state;
      const p = s.entities.find((e) => e.id === 'e5') as PlotEntity;
      const g = def.growSeconds * 1000;
      expect(p.crop!.witherAt - t0).toBeGreaterThanOrEqual(2 * g);
      expect(p.crop!.witherAt - t0).toBeLessThanOrEqual(2.5 * g);
      expect(applyCommand(s, { type: 'HARVEST', plotId: 'e5' }, cat, p.crop!.readyAt - 1).ok).toBe(false);
      expect(applyCommand(s, { type: 'HARVEST', plotId: 'e5' }, cat, p.crop!.witherAt - 1).ok).toBe(true);
      expect(applyCommand(s, { type: 'HARVEST', plotId: 'e5' }, cat, p.crop!.witherAt).ok).toBe(false);
      expect(applyCommand(s, { type: 'REPLOW', plotId: 'e5' }, cat, p.crop!.witherAt).ok).toBe(true);
    }
  });
});
