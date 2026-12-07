import type { Catalog, CropDef, ObjectDef, ProducerDef, Provenance } from './types';

/**
 * Classic baseline catalog. Values come from the master spec
 * (docs/reference/classic_farming_game_master_spec_free_claude.md, sections 2, 7, 8, 9, 10).
 * They are data, not rules: change them here and bump CATALOG_VERSION.
 */
export const CATALOG_VERSION = 'classic-1.1.0';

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

/** Spec 9.2: sell for 5% of the coin price (rounded down) unless an item says otherwise. */
const resale = (coins: number | null) => (coins === null ? 0 : Math.floor(coins * 0.05));

function animal(
  id: string, name: string, level: number | null, coins: number | null, product: string,
  ret: number, hours: number, xp: number, w: number, h: number, extra: Partial<ProducerDef> = {},
): ProducerDef {
  return {
    id, name, kind: 'animal', level, coins, product, returnCoins: ret, intervalSeconds: hours * H,
    purchaseXp: xp, footprint: { w, h }, art: `animal.${id}`, status: 'H', sellCoins: resale(coins), ...extra,
  };
}
function tree(id: string, name: string, level: number | null, coins: number | null, ret: number, hours: number, xp: number, extra: Partial<ProducerDef> = {}): ProducerDef {
  return {
    id, name, kind: 'tree', level, coins, product: name.replace(' Tree', 's').toLowerCase(), returnCoins: ret,
    intervalSeconds: hours * H, purchaseXp: xp, footprint: { w: 1, h: 1 }, art: `tree.${id}`, status: 'H', sellCoins: resale(coins), ...extra,
  };
}

/** Gift-only in this profile: no coin price, and nothing gives them yet (gifts come in a later milestone). */
const gift = (giftLevel: number, sellCoins: number): Partial<ProducerDef> => ({ giftLevel, sellCoins });

const producers: ProducerDef[] = [
  animal('cow', 'Cow', 1, 300, 'milk', 6, 24, 3, 2, 2),
  animal('chicken', 'Chicken', 4, 400, 'eggs', 8, 24, 5, 1, 1),
  animal('sheep', 'Sheep', 7, 700, 'wool', 28, 72, 7, 2, 2),
  animal('pig', 'Pig', null, null, 'truffles', 30, 48, 0, 2, 2, gift(10, 15)),
  animal('duck', 'Duck', null, null, 'feathers', 45, 48, 0, 1, 1, gift(15, 22)),
  animal('goat', 'Goat', null, null, 'goat milk', 54, 48, 0, 2, 2, gift(18, 27)),
  animal('horse', 'Horse', null, null, 'horsehair', 84, 72, 0, 2, 2, gift(21, 42)),
  tree('cherry', 'Cherry Tree', 1, 225, 18, 48, 5),
  tree('apple', 'Apple Tree', 1, 325, 28, 72, 5),
  tree('orange', 'Orange Tree', 1, 425, 40, 96, 5),
  tree('plum', 'Plum Tree', 2, 350, 30, 72, 5),
  tree('peach', 'Peach Tree', 4, 500, 47, 96, 5),
  tree('lemon', 'Lemon Tree', 7, 475, 41, 72, 5),
  tree('lime', 'Lime Tree', 10, 750, 75, 120, 7),
  tree('banana', 'Banana Tree', null, null, 56, 72, 0, { ...gift(14, 28), product: 'bananas' }),
  tree('date', 'Date Palm', 20, 800, 69, 72, 8, { product: 'dates', status: 'R/V' }),
];

function obj(
  id: string, name: string, kind: ObjectDef['kind'], level: number, coins: number, w: number, h: number,
  extra: Partial<ObjectDef> = {},
): ObjectDef {
  return {
    id, name, kind, level, coins, purchaseXp: Math.floor(coins / 100), footprint: { w, h },
    art: `${kind === 'building' ? 'building' : 'decor'}.${id}`, status: 'R', sellCoins: resale(coins),
    layer: 'upright', rotation: 'mirror', turns: 2, ...extra,
  };
}
const flat: Partial<ObjectDef> = { layer: 'ground', rotation: 'none', turns: 1 };

const objects: ObjectDef[] = [
  obj('hay_bale', 'Hay Bale', 'decoration', 1, 100, 1, 1, { purchaseXp: 5 }),
  obj('fence_straight', 'White Fence', 'decoration', 1, 100, 1, 1, { rotation: 'variants' }),
  obj('fence_corner', 'White Fence Corner', 'decoration', 1, 100, 1, 1, { rotation: 'variants', turns: 4 }),
  obj('wood_fence', 'Wooden Fence', 'decoration', 1, 50, 1, 1, { rotation: 'variants' }),
  obj('gate', 'Farm Gate', 'decoration', 1, 250, 2, 1),
  obj('dirt_path', 'Dirt Path', 'decoration', 1, 25, 1, 1, flat),
  obj('flower_bed', 'Flower Bed', 'decoration', 2, 300, 2, 2),
  obj('hay_roll', 'Round Hay Bale', 'decoration', 2, 150, 1, 1, { purchaseXp: 3 }),
  obj('barrel', 'Barrel', 'decoration', 3, 150, 1, 1),
  obj('stone_path', 'Stone Path', 'decoration', 3, 50, 1, 1, flat),
  obj('bench', 'Garden Bench', 'decoration', 3, 200, 2, 1),
  obj('tent', 'Tent', 'decoration', 4, 1000, 3, 3),
  obj('scarecrow', 'Scarecrow', 'decoration', 5, 500, 1, 1, { blurb: 'Just for looks' }),
  obj('well', 'Well', 'decoration', 7, 2000, 2, 2),
  obj('pond', 'Pond', 'decoration', 12, 5000, 4, 4, { layer: 'ground' }),
  obj('silo', 'Silo', 'decoration', 13, 10000, 3, 3),
  obj('windmill', 'Windmill', 'decoration', 15, 100000, 5, 5),
  obj('barn', 'Red Barn', 'building', 1, 40000, 8, 6),
  obj('farmhouse', 'Farmhouse', 'building', 8, 15000, 6, 6),
  obj('storage_shed', 'Storage Shed', 'building', 10, 5000, 4, 4, { storageSlots: 20, blurb: 'Stores 20 items' }),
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
