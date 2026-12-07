import type { Catalog, CropDef, ObjectDef, ProducerDef, Provenance } from './types';

/**
 * Classic baseline catalog. Values come from the master spec
 * (docs/reference/classic_farming_game_master_spec_free_claude.md, sections 2, 7, 8, 9, 10).
 * They are data, not rules: change them here and bump CATALOG_VERSION.
 */
export const CATALOG_VERSION = 'classic-1.0.0';

const H = 3600;
const DAY23 = 23 * H;

function crop(
  id: string,
  name: string,
  level: number,
  seedCost: number,
  harvestCoins: number,
  hours: number,
  seedXp: number,
  status: Provenance = 'H',
): CropDef {
  const dayLabelled = hours % 23 === 0;
  const growLabel = dayLabelled
    ? `${hours / 23} day${hours === 23 ? '' : 's'} (${hours}h)`
    : `${hours} hour${hours === 1 ? '' : 's'}`;
  return { id, name, level, seedCost, harvestCoins, growSeconds: hours * H, growLabel, seedXp, status, art: `crop.${id}` };
}

const crops: CropDef[] = [
  crop('strawberry', 'Strawberries', 1, 10, 35, 4, 1),
  crop('eggplant', 'Eggplant', 1, 25, 88, 46, 2),
  crop('wheat', 'Wheat', 1, 35, 115, 69, 2),
  crop('soybean', 'Soybeans', 1, 15, 63, 23, 2),
  crop('squash', 'Squash', 4, 40, 121, 46, 2),
  crop('pumpkin', 'Pumpkins', 5, 30, 68, 8, 1),
  crop('artichoke', 'Artichokes', 6, 70, 204, 92, 2),
  crop('rice', 'Rice', 7, 45, 96, 12, 1),
  crop('raspberry', 'Raspberries', 8, 20, 46, 2, 0),
  crop('cotton', 'Cotton', 9, 75, 207, 69, 2),
  crop('pepper', 'Peppers', 12, 70, 162, 23, 2),
  crop('blueberry', 'Blueberries', 17, 50, 91, 4, 1),
  crop('tomato', 'Tomatoes', 20, 100, 173, 8, 1),
  crop('sunflower', 'Sunflowers', 25, 135, 315, 23, 2),
  crop('grape', 'Grapes', 30, 85, 270, 23, 2, 'R/V'),
  crop('peas', 'Peas', 32, 190, 381, 23, 3, 'R/V'),
];

function animal(
  id: string, name: string, level: number | null, coins: number | null, product: string,
  ret: number, hours: number, xp: number, w: number, h: number,
): ProducerDef {
  return {
    id, name, kind: 'animal', level, coins, product, returnCoins: ret, intervalSeconds: hours * H,
    purchaseXp: xp, footprint: { w, h }, art: `animal.${id}`, status: 'H',
  };
}
function tree(id: string, name: string, level: number | null, coins: number | null, ret: number, hours: number, xp: number): ProducerDef {
  return {
    id, name, kind: 'tree', level, coins, product: name.replace(' Tree', 's').toLowerCase(), returnCoins: ret,
    intervalSeconds: hours * H, purchaseXp: xp, footprint: { w: 1, h: 1 }, art: `tree.${id}`, status: 'H',
  };
}

const producers: ProducerDef[] = [
  animal('cow', 'Cow', 1, 300, 'milk', 6, 24, 3, 2, 2),
  animal('chicken', 'Chicken', 4, 400, 'eggs', 8, 24, 5, 1, 1),
  animal('sheep', 'Sheep', 7, 700, 'wool', 28, 72, 7, 2, 2),
  tree('cherry', 'Cherry Tree', 1, 225, 18, 48, 5),
  tree('apple', 'Apple Tree', 1, 325, 28, 72, 5),
  tree('orange', 'Orange Tree', 1, 425, 40, 96, 5),
];

function obj(id: string, name: string, kind: ObjectDef['kind'], level: number, coins: number, xp: number, w: number, h: number): ObjectDef {
  return { id, name, kind, level, coins, purchaseXp: xp, footprint: { w, h }, art: `${kind === 'building' ? 'building' : 'decor'}.${id}`, status: 'R' };
}

const objects: ObjectDef[] = [
  obj('hay_bale', 'Hay Bale', 'decoration', 1, 100, 5, 1, 1),
  obj('fence_straight', 'White Fence', 'decoration', 1, 100, 1, 1, 1),
  obj('farmhouse', 'Farmhouse', 'building', 8, 15000, 150, 6, 6),
  obj('barn', 'Red Barn', 'building', 1, 40000, 400, 8, 6),
];

/** Levels 1-20 from the dated guide (H); 21-70 from the spec's fallback formula (R). */
function levelThresholds(): number[] {
  const t = [0, 30, 60, 90, 200, 350, 550, 800, 1300, 1800, 2300, 2800, 3300, 3900, 4500, 5500, 6500, 7500, 8500, 9500];
  for (let L = 21; L <= 70; L++) t.push(t[t.length - 1]! + 1000 + 100 * (L - 20));
  return t;
}

const byId = <T extends { id: string }>(list: T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));

export const classicCatalog: Catalog = {
  version: CATALOG_VERSION,
  balance: {
    startingCoins: 200,
    startingCash: 5,
    plowCost: 15,
    plowXp: 1,
    witherBase: 2,
    witherJitter: 0.5,
    stageThresholds: [0.15, 0.4, 0.75],
    dailyHelpCoins: 100,
    levelThresholds: levelThresholds(),
  },
  crops: byId(crops),
  producers: byId(producers),
  objects: byId(objects),
};

export const DAY_23H_SECONDS = DAY23;
