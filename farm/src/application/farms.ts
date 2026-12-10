import type { Catalog } from '../catalog/types';
import { plantCrop } from '../domain/crops';
import { ribbonValue } from '../domain/progress';
import { DEFAULT_SETTINGS, type Entity, type FarmState, type PlotEntity } from '../domain/state';

function baseFarm(farmId: string, now: number, catalog: Catalog, size: number): FarmState {
  return {
    farmId,
    name: 'My Farm',
    createdAt: now,
    width: size,
    height: size,
    coins: catalog.balance.startingCoins,
    cash: catalog.balance.startingCash,
    xp: 0,
    level: 1,
    entities: [],
    nextEntityNumber: 1,
    avatar: { x: 7, y: 7, name: 'Farmer' },
    inventory: {},
    storage: [],
    unlocks: [],
    achievements: {},
    mastery: {},
    stats: {},
    giftBox: [],
    awards: [],
    vehicle: null,
    farmBiz: null,
    contracts: null,
    tutorial: { step: 0, done: false },
    settings: { ...DEFAULT_SETTINGS },
  };
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

class Builder {
  constructor(
    public s: FarmState,
    private catalog: Catalog,
    private now: number,
  ) {}
  private id(): string {
    return `e${this.s.nextEntityNumber++}`;
  }
  add(e: DistributiveOmit<Entity, 'id'>): string {
    const id = this.id();
    this.s.entities.push({ ...e, id } as Entity);
    return id;
  }
  /** A plot planted so that `ago` = fraction of grow time elapsed (e.g. 1 = just ripe, 2.6 = withered). */
  plot(x: number, y: number, cropId: string | null, ago = 0, fallow = false): void {
    const id = this.id();
    const plot: PlotEntity = { id, type: 'plot', x, y, crop: null, fallow };
    if (cropId) {
      const def = this.catalog.crops[cropId]!;
      const plantedAt = this.now - Math.round(def.growSeconds * 1000 * ago);
      plot.crop = plantCrop(def, this.catalog.version, this.catalog.balance, plantedAt, this.s.farmId, id);
    }
    this.s.entities.push(plot);
  }
  producer(defId: string, x: number, y: number, readyAgoFraction = 0.5, facing: 0 | 1 = 0): void {
    const def = this.catalog.producers[defId]!;
    const cycleStartedAt = this.now - Math.round(def.intervalSeconds * 1000 * readyAgoFraction);
    this.add({ type: 'producer', defId, x, y, cycleStartedAt, facing });
  }
  object(defId: string, x: number, y: number, rot: 0 | 1 | 2 | 3 = 0): void {
    this.add({ type: 'object', defId, x, y, rot });
  }
}

/** New-player farm from spec section 6: six strawberry plots, two ready, two half grown, two plowed. */
export function createStarterFarm(farmId: string, now: number, catalog: Catalog): FarmState {
  const b = new Builder(baseFarm(farmId, now, catalog, 48), catalog, now);
  b.plot(8, 8, 'strawberry', 1); // planted 4h ago: ready
  b.plot(12, 8, 'strawberry', 1);
  b.plot(16, 8, 'strawberry', 0.5); // planted 2h ago: half grown
  b.plot(8, 12, 'strawberry', 0.5);
  b.plot(12, 12, null);
  b.plot(16, 12, null);
  return b.s;
}

/**
 * Deterministic visual-acceptance farm from spec section 4.7: 20x20 plots of land,
 * two large fields with crops at every stage, a row of trees on the upper edges,
 * a fenced pasture with cows and sheep, hay bales, a barn, a farmhouse and the farmer.
 */
export function createReferenceFarm(farmId: string, now: number, catalog: Catalog): FarmState {
  const size = 80;
  const b = new Builder(baseFarm(farmId, now, catalog, size), catalog, now);
  b.s.name = 'Sunny Acres';
  b.s.coins = 12480;
  b.s.cash = 25;
  b.s.xp = 1560;
  b.s.level = 9;

  // Tree rows along both upper edges.
  const trees = ['apple', 'cherry', 'orange'];
  for (let i = 0; i < 36; i++) b.producer(trees[i % 3]!, 4 + i * 2, 1, i % 4 === 0 ? 0.4 : 1.2);
  for (let i = 0; i < 36; i++) b.producer(trees[(i + 1) % 3]!, 1, 4 + i * 2, i % 5 === 0 ? 0.4 : 1.2);

  // Field A: 7 x 8 plots. Each row shows a different crop and stage.
  const rowsA: [string | null, number, boolean?][] = [
    ['strawberry', 1.2], ['strawberry', 1.2], ['wheat', 0.85], ['wheat', 0.6],
    ['pumpkin', 1.1], ['eggplant', 0.3], ['soybean', 0.08], [null, 0],
  ];
  rowsA.forEach(([crop, ago], j) => {
    for (let i = 0; i < 7; i++) {
      const withered = crop === 'strawberry' && j === 1 && i >= 5;
      b.plot(6 + i * 4, 6 + j * 4, crop, withered ? 2.7 : ago);
    }
  });

  // Field B: 8 x 6 plots.
  const rowsB: [string | null, number, boolean][] = [
    ['wheat', 1.3, false], ['eggplant', 0.9, false], ['soybean', 0.55, false],
    ['pumpkin', 0.25, false], [null, 0, true], ['strawberry', 1.05, false],
  ];
  rowsB.forEach(([crop, ago, fallow], j) => {
    for (let i = 0; i < 8; i++) b.plot(40 + i * 4, 6 + j * 4, crop, ago, fallow);
  });

  // Fenced pasture with cows and sheep.
  const px = 6, py = 44, pw = 28, ph = 22;
  for (let x = px; x < px + pw; x++) {
    b.object('fence_straight', x, py, 0);
    b.object('fence_straight', x, py + ph - 1, 0);
  }
  for (let y = py + 1; y < py + ph - 1; y++) {
    b.object('fence_straight', px, y, 1);
    b.object('fence_straight', px + pw - 1, y, 1);
  }
  const animals: [string, number, number, number, 0 | 1][] = [
    ['cow', 9, 47, 1.5, 0], ['cow', 13, 48, 0.4, 1], ['cow', 10, 51, 1.2, 1], ['cow', 15, 52, 0.7, 0],
    ['cow', 19, 47, 1.1, 0], ['cow', 12, 55, 0.2, 1], ['cow', 17, 56, 1.3, 0],
    ['sheep', 23, 48, 1.1, 1], ['sheep', 26, 50, 0.3, 0], ['sheep', 22, 53, 1.4, 0], ['sheep', 27, 54, 0.6, 1],
    ['sheep', 24, 58, 1.2, 1], ['sheep', 29, 58, 0.9, 0], ['sheep', 20, 60, 0.5, 1],
  ];
  for (const [id, x, y, r, f] of animals) b.producer(id, x, y, r, f);
  b.object('hay_bale', 9, 62);
  b.object('hay_bale', 10, 62);
  b.object('hay_bale', 9, 61);

  // Farmyard.
  b.object('barn', 44, 46);
  b.object('farmhouse', 58, 52);
  b.object('hay_bale', 53, 47);
  b.object('hay_bale', 53, 48);
  b.object('hay_bale', 54, 48);
  b.object('hay_bale', 46, 53);

  b.s.avatar = { x: 36, y: 22, name: 'Farmer' };
  return b.s;
}

/**
 * Low-poly art prototype: a small, fully playable demonstration farm (48 crop plots in two
 * fields, a barn and farmhouse, an orchard, a fenced pen with cows and hens, dirt and stone
 * paths, decorations and open land to grow into). Deterministic, in its own save slot.
 */
export function createShowcaseFarm(farmId: string, now: number, catalog: Catalog): FarmState {
  const b = new Builder(baseFarm(farmId, now, catalog, 52), catalog, now);
  b.s.name = 'Sunny Acres';
  b.s.coins = 25000;
  b.s.cash = 20;
  b.s.xp = 1560;
  b.s.level = 9;

  // Field A (north): wheat ripening row by row, with a withered corner and one fresh plot.
  // Rows 2 and 3 show off more of the catalogue: pumpkins, squash, sunflowers, tomatoes and blueberries.
  const rowsA: [string, number][][] = [
    Array.from({ length: 6 }, () => ['wheat', 1.15] as [string, number]),
    [['pumpkin', 1.1], ['pumpkin', 1.1], ['pumpkin', 0.8], ['squash', 1.1], ['squash', 1.1], ['squash', 0.6]],
    [['sunflower', 1.1], ['sunflower', 1.1], ['tomato', 1.1], ['tomato', 0.85], ['blueberry', 1.1], ['blueberry', 1.1]],
    Array.from({ length: 6 }, () => ['wheat', 0.3] as [string, number]),
  ];
  rowsA.forEach((row, j) => {
    row.forEach(([crop, ago], i) => {
      const withered = j === 0 && i === 5;
      const empty = j === 3 && i === 5;
      b.plot(6 + i * 4, 6 + j * 4, empty ? null : crop, withered ? 2.6 : ago);
    });
  });
  // Field B (south): strawberries and carrots.
  const rowsB: [string | null, number][] = [['strawberry', 1.1], ['grape', 1.1], ['carrot', 1.1], ['carrot', 0.55]];
  const rowB1 = ['grape', 'grape', 'rice', 'rice', 'cotton'];
  rowsB.forEach(([crop, ago], j) => {
    for (let i = 0; i < 6; i++) {
      if (j === 1 && i === 5) { b.plot(6 + i * 4, 23 + j * 4, null, 0, true); continue; } // harvested: needs plowing
      if (j === 3 && i >= 4) { b.plot(6 + i * 4, 23 + j * 4, 'carrot', i === 4 ? 0.06 : 2.6); continue; }
      b.plot(6 + i * 4, 23 + j * 4, j === 1 ? (rowB1[i] ?? null) : crop, ago);
    }
  });
  // Paths: a dirt lane between the fields and up the east side; stone path to the house.
  for (let x = 6; x < 31; x++) b.object('dirt_path', x, 22);
  for (let y = 5; y < 44; y++) b.object('dirt_path', 30, y);
  for (let x = 31; x < 44; x++) b.object('dirt_path', x, 12);
  for (let x = 31; x < 43; x++) b.object('stone_path', x, 33);
  for (let y = 34; y < 36; y++) b.object('stone_path', 42, y);

  // Barn and farmhouse.
  b.object('barn', 36, 4);
  b.object('farmhouse', 40, 36, 1);
  b.object('flower_bed', 37, 36);
  b.object('flower_bed', 37, 39);
  b.object('bench', 44, 34);
  b.object('farm_sign', 28, 44);

  // Fenced pen with cows and hens (white fence, corners and a gate on the lane side).
  const px = 33, py = 15, pw = 14, ph = 12;
  for (let x = px + 1; x < px + pw - 1; x++) {
    b.object('fence_straight', x, py, 0);
    b.object('fence_straight', x, py + ph - 1, 0);
  }
  for (let y = py + 1; y < py + ph - 1; y++) {
    if (y === py + 4 || y === py + 5) continue;
    b.object('fence_straight', px, y, 1);
  }
  b.object('gate', px, py + 4, 1);
  for (let y = py + 1; y < py + ph - 1; y++) b.object('fence_straight', px + pw - 1, y, 1);
  b.object('fence_corner', px, py, 0);
  b.object('fence_corner', px + pw - 1, py, 1);
  b.object('fence_corner', px + pw - 1, py + ph - 1, 2);
  b.object('fence_corner', px, py + ph - 1, 3);
  const animals: [string, number, number, number, 0 | 1][] = [
    ['cow', 36, 17, 1.4, 0], ['cow', 41, 18, 0.5, 1], ['cow', 38, 22, 1.2, 1],
    ['chicken', 43, 22, 1.3, 0], ['chicken', 44, 24, 0.4, 1], ['chicken', 42, 24, 1.1, 0],
    ['chicken', 35, 24, 0.7, 1], ['chicken', 44, 17, 1.2, 1], ['chicken', 37, 25, 0.2, 0],
    ['sheep', 39, 16, 1.2, 0], ['pig', 40, 20, 1.1, 1], ['horse', 34, 21, 0.6, 0],
  ];
  for (const [id, x, y, r, f] of animals) b.producer(id, x, y, r, f);
  b.object('hay_bale', 45, 19);
  b.object('hay_roll', 45, 20, 1);

  // Orchard: apple and flowering cherry trees, with a split-rail fence along the lane.
  const orchard: [string, number, number, number][] = [
    ['apple', 8, 44, 1.2], ['apple', 11, 44, 0.4], ['apple', 14, 44, 1.3], ['cherry', 17, 44, 1.2], ['cherry', 20, 44, 0.3],
    ['apple', 9, 47, 0.6], ['apple', 12, 47, 1.1], ['cherry', 15, 47, 1.4], ['cherry', 18, 47, 0.5], ['apple', 21, 47, 1.2],
  ];
  for (const [id, x, y, r] of orchard) b.producer(id, x, y, r);
  for (let x = 6; x < 25; x++) b.object('wood_fence', x, 42, 0);
  b.object('crate', 23, 45);
  b.object('crate', 24, 46, 1);
  b.object('barrel', 24, 44);

  // Farmyard props by the barn.
  b.object('hay_bale', 33, 7);
  b.object('hay_bale', 33, 8);
  b.object('hay_bale', 34, 8, 1);
  b.object('hay_roll', 33, 10);
  b.object('barrel', 45, 9);
  b.object('barrel', 45, 10);
  b.object('crate', 44, 10, 1);

  // Landmarks: windmill behind the barn, a pond by the sign, the tractor by the lane.
  b.object('windmill', 46, 2);
  b.object('pond', 25, 47);
  b.object('tractor', 31, 13);
  b.object('well', 47, 30);
  b.object('scarecrow', 5, 20);

  b.s.avatar = { x: 31, y: 23, name: 'Farmer' };
  // Ribbons the demo farm already qualifies for count as earned, so opening it doesn't shower rewards.
  for (const rb of catalog.balance.ribbons) {
    const v = ribbonValue(b.s, catalog, rb.id);
    const tier = rb.thresholds.filter((t) => v >= t).length;
    if (tier) b.s.achievements[rb.id] = tier;
  }
  return b.s;
}
