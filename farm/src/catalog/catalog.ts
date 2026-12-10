import type { Catalog, CollectionDef, CropDef, MaterialDef, ObjectDef, ProducerDef, Provenance, RecipeDef } from './types';

/**
 * Classic baseline catalog. Values come from the master spec
 * (docs/reference/classic_farming_game_master_spec_free_claude.md, sections 2, 7, 8, 9, 10).
 * They are data, not rules: change them here and bump CATALOG_VERSION.
 */
export const CATALOG_VERSION = 'sunny-1.1.0';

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
  // Spec 7 lists carrots among the classic crops still to add; values are provisional (R/V).
  crop('carrot', 'Carrots', 3, 20, 60, 12, 1, 'R/V'),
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

/**
 * Classic gift-only animals and trees. Gifts between players were removed (owner, 2026-12-07), so they are sold
 * for coins from their classic gift level, at 20x their classic sell price (R). See docs/fidelity-log.md.
 */
const bought = (level: number, sellCoins: number): Partial<ProducerDef> => ({ level, coins: sellCoins * 20, purchaseXp: Math.floor(sellCoins / 5), sellCoins, status: 'R' });

const producers: ProducerDef[] = [
  animal('cow', 'Cow', 1, 300, 'milk', 6, 24, 3, 2, 2),
  animal('chicken', 'Chicken', 4, 400, 'eggs', 8, 24, 5, 1, 1),
  animal('sheep', 'Sheep', 7, 700, 'wool', 28, 72, 7, 2, 2),
  animal('pig', 'Pig', null, null, 'truffles', 30, 48, 0, 2, 2, bought(10, 15)),
  animal('duck', 'Duck', null, null, 'feathers', 45, 48, 0, 1, 1, bought(15, 22)),
  animal('goat', 'Goat', null, null, 'goat milk', 54, 48, 0, 2, 2, bought(18, 27)),
  animal('horse', 'Horse', null, null, 'horsehair', 84, 72, 0, 2, 2, bought(21, 42)),
  tree('cherry', 'Cherry Tree', 1, 225, 18, 48, 5),
  tree('apple', 'Apple Tree', 1, 325, 28, 72, 5),
  tree('orange', 'Orange Tree', 1, 425, 40, 96, 5),
  tree('plum', 'Plum Tree', 2, 350, 30, 72, 5),
  tree('peach', 'Peach Tree', 4, 500, 47, 96, 5),
  tree('lemon', 'Lemon Tree', 7, 475, 41, 72, 5),
  tree('lime', 'Lime Tree', 10, 750, 75, 120, 7),
  tree('banana', 'Banana Tree', null, null, 56, 72, 0, { ...bought(14, 28), product: 'bananas' }),
  tree('date', 'Date Palm', 20, 800, 69, 72, 8, { product: 'dates', status: 'R/V' }),
];

function obj(
  id: string, name: string, kind: ObjectDef['kind'], level: number, coins: number, w: number, h: number,
  extra: Partial<ObjectDef> = {},
): ObjectDef {
  return {
    id, name, kind, level, coins, purchaseXp: Math.floor(coins / 100), footprint: { w, h },
    art: `${kind === 'decoration' ? 'decor' : kind}.${id}`, status: 'R', sellCoins: resale(coins),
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
  obj('crate', 'Apple Crate', 'decoration', 2, 120, 1, 1),
  obj('farm_sign', 'Farm Sign', 'decoration', 2, 400, 2, 1),
  obj('tent', 'Tent', 'decoration', 4, 1000, 3, 3),
  obj('scarecrow', 'Scarecrow', 'decoration', 5, 500, 1, 1, { blurb: 'Just for looks' }),
  obj('well', 'Well', 'decoration', 7, 2000, 2, 2),
  obj('pond', 'Pond', 'decoration', 12, 5000, 4, 4, { layer: 'ground' }),
  obj('silo', 'Silo', 'decoration', 13, 10000, 3, 3),
  obj('windmill', 'Windmill', 'decoration', 15, 100000, 5, 5),
  obj('barn', 'Red Barn', 'building', 1, 40000, 8, 6),
  obj('farmhouse', 'Farmhouse', 'building', 8, 15000, 6, 6),
  obj('storage_shed', 'Storage Shed', 'building', 10, 5000, 4, 4, { storageSlots: 20, blurb: 'Stores 20 items' }),
  // Vehicles (spec 11, R/V): place one on the farm to use its tool on 2x2 plots at a time.
  obj('tractor', 'Tractor', 'vehicle', 12, 5000, 3, 2, { vehicleAction: 'plow', blurb: 'Plows 4 plots at once', status: 'R/V' }),
  obj('seeder', 'Seeder', 'vehicle', 12, 5000, 3, 2, { vehicleAction: 'seed', blurb: 'Plants 4 plots at once', status: 'R/V' }),
  obj('harvester', 'Harvester', 'vehicle', 12, 5000, 3, 2, { vehicleAction: 'harvest', blurb: 'Harvests 4 plots at once', status: 'R/V' }),
  obj('combine', 'Combine', 'vehicle', 31, 500000, 4, 3, { vehicleAction: 'combine', blurb: 'Harvests, plows and replants', status: 'R/V' }),
  // Animal housing and orchards (spec 8.2, L): bought as a foundation, finished with materials (spec 9.4).
  obj('chicken_coop', 'Chicken Coop', 'building', 4, 5000, 5, 3, {
    housing: { accepts: ['chicken'], capacity: 20 }, construction: { materials: { board: 5, nail: 5, brick: 5 }, xp: 50 },
    blurb: 'Holds 20 chickens; collect them all at once', status: 'R/V',
  }),
  obj('dairy_barn', 'Dairy Barn', 'building', 10, 10000, 6, 5, {
    housing: { accepts: ['cow'], capacity: 20 }, construction: { materials: { board: 8, nail: 8, brick: 8 }, xp: 100 },
    blurb: 'Holds 20 cows; collect them all at once', status: 'R/V',
  }),
  obj('orchard', 'Orchard', 'building', 10, 10000, 5, 5, {
    housing: { accepts: ['tree'], capacity: 20 }, construction: { materials: { board: 8, nail: 8, brick: 8 }, xp: 100 },
    blurb: 'Holds 20 fruit trees; harvest them all at once', status: 'R/V',
  }),
  obj('stable', 'Stable', 'building', 21, 20000, 6, 5, {
    housing: { accepts: ['horse'], capacity: 20 }, construction: { materials: { board: 10, nail: 10, brick: 10 }, xp: 150 },
    blurb: 'Holds 20 horses; collect them all at once', status: 'R/V',
  }),
  // Crafting buildings (spec 14.1, L): turn bushels into goods over real time.
  obj('bakery', 'Bakery', 'building', 15, 15000, 5, 4, { recipes: ['bread', 'pumpkin_pie'], blurb: 'Bakes bushels into bread and pies', status: 'R/V' }),
  obj('winery', 'Winery', 'building', 17, 20000, 5, 4, { recipes: ['berry_juice', 'fruit_drink'], blurb: 'Presses bushels into juice and drinks', status: 'R/V' }),
  // Farm-to-table (modern twist 1): given at level 10, upgraded in place with coins, never sold.
  ...([['farm_stand', 'Farm Stand', 0], ['cafe', 'Farm Café', 1], ['restaurant', 'Farm-to-Table Restaurant', 2]] as const).map(([id, name, tier]) =>
    obj(id, name, 'building', 10, 0, 5, 4, { rewardOnly: true, fixed: true, restaurantTier: tier, purchaseXp: 0, status: 'R' })),
  // County Contracts (modern twist 2): given at level 15, never sold.
  obj('county_board', 'County Board', 'building', 15, 0, 3, 2, { rewardOnly: true, fixed: true, contractBoard: true, purchaseXp: 0, blurb: 'Posts timed crop orders', status: 'R' }),
  // Mastery signs: given for the third mastery star of a crop, never sold in the market.
  ...crops.map((c) => obj(`mastery_sign_${c.id}`, `${c.name} Mastery Sign`, 'decoration', 1, 0, 1, 1, { rewardOnly: true, cropId: c.id, art: `decor.mastery_sign.${c.id}`, purchaseXp: 0 })),
];

const materials: MaterialDef[] = [
  { id: 'board', name: 'Board', coins: 250, art: 'icon.mat.board' },
  { id: 'nail', name: 'Nails', coins: 250, art: 'icon.mat.nail' },
  { id: 'brick', name: 'Brick', coins: 250, art: 'icon.mat.brick' },
];

/** Spec 14.1 examples (R). Herbal soap needs aloe and lavender, which this catalog does not have yet. */
const recipes: RecipeDef[] = [
  { id: 'bread', name: 'Bread', inputs: { wheat: 3, soybean: 1 }, seconds: 6 * H, xp: 10, sellCoins: 700, art: 'icon.good.bread', status: 'R' },
  { id: 'pumpkin_pie', name: 'Pumpkin Pie', inputs: { pumpkin: 3, wheat: 1 }, seconds: 8 * H, xp: 10, sellCoins: 500, art: 'icon.good.pumpkin_pie', status: 'R/V' },
  { id: 'berry_juice', name: 'Berry Juice', inputs: { raspberry: 3, blueberry: 1 }, seconds: 4 * H, xp: 8, sellCoins: 400, art: 'icon.good.berry_juice', status: 'R/V' },
  { id: 'fruit_drink', name: 'Fruit Drink', inputs: { grape: 3, strawberry: 1 }, seconds: 8 * H, xp: 15, sellCoins: 900, art: 'icon.good.fruit_drink', status: 'R' },
];

const col = (cid: string, items: [string, string, number][]) => items.map(([id, name, weight]) => ({ id, name, weight, art: `icon.col.${cid}.${id}` }));
/** Spec 12.3 (R): six items each, common/uncommon/rare weights, trade a full set for a reward. */
const collections: CollectionDef[] = [
  {
    id: 'garden', name: 'Garden Tools', source: 'crop',
    items: col('garden', [['trowel', 'Trowel', 30], ['seed_packet', 'Seed Packet', 30], ['gloves', 'Gloves', 20], ['watering_can', 'Watering Can', 20], ['rake', 'Rake', 12], ['golden_trowel', 'Golden Trowel', 5]]),
    reward: { coins: 2500, xp: 100, fuel: 0 },
  },
  {
    id: 'barnyard', name: 'Barnyard', source: 'animal',
    items: col('barnyard', [['feather', 'Feather', 30], ['horseshoe', 'Horseshoe', 30], ['milk_pail', 'Milk Pail', 20], ['egg_basket', 'Egg Basket', 20], ['cowbell', 'Cowbell', 12], ['butter_churn', 'Butter Churn', 5]]),
    reward: { coins: 2000, xp: 100, fuel: 50 },
  },
  {
    id: 'orchard', name: 'Orchard', source: 'tree',
    items: col('orchard', [['blossom', 'Blossom', 30], ['fruit_crate', 'Fruit Crate', 30], ['shears', 'Pruning Shears', 20], ['ladder', 'Ladder', 20], ['honey_jar', 'Honey Jar', 12], ['cider_jug', 'Cider Jug', 5]]),
    reward: { coins: 3000, xp: 150, fuel: 0 },
  },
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
    cashPerLevel: 1,
    // Spec 10.3. Coin prices from the spec; level gates (R) replace the neighbour counts (CLAUDE.md).
    expansions: [
      { plots: 14, coins: 10000, level: 7, cash: 20 },
      { plots: 16, coins: 25000, level: 14, cash: 20 },
      { plots: 18, coins: 50000, level: 20, cash: 20 },
      { plots: 20, coins: 75000, level: 26, cash: 20 },
      { plots: 22, coins: 250000, level: 32, cash: 20 },
      { plots: 24, coins: 500000, level: 38, cash: 20 },
    ],
    fuel: { capacity: 150, rechargeSeconds: 300, firstFill: 150 },
    fuelRefills: [
      { id: 'fuel_25', name: 'Small Fuel Can', fuel: 25, cash: 1 },
      { id: 'fuel_50', name: 'Fuel Can', fuel: 50, cash: 2 },
      { id: 'fuel_150', name: 'Fuel Barrel', fuel: 150, cash: 5 },
    ],
    mastery: {
      unlockLevel: 10,
      thresholds: [
        [4, [500, 1500, 3000]],
        [12, [300, 900, 1800]],
        [24, [200, 600, 1200]],
        [Infinity, [100, 300, 600]],
      ],
      rewardCoins: [500, 1000, 2000],
      rewardXp: [25, 50, 100],
      bonusXpChance: 0.1,
    },
    ribbons: [
      { id: 'crops_harvested', name: 'Green Thumb', describe: 'Crops harvested', thresholds: [100, 500, 2500, 10000], source: 'counter' },
      { id: 'coins_earned', name: 'Money Maker', describe: 'Coins earned from harvests and collecting', thresholds: [1000, 10000, 100000, 1000000], source: 'counter' },
      { id: 'coins_spent', name: 'Big Spender', describe: 'Coins spent on plowing, seeds and the market', thresholds: [1000, 10000, 100000, 1000000], source: 'counter' },
      { id: 'trees_harvested', name: 'Orchard Keeper', describe: 'Fruit trees harvested', thresholds: [25, 100, 500, 2000], source: 'counter' },
      { id: 'animal_collections', name: 'Animal Friend', describe: 'Animal products collected', thresholds: [25, 100, 500, 2000], source: 'counter' },
      { id: 'buildings_owned', name: 'Builder', describe: 'Buildings on your farm', thresholds: [2, 5, 10, 25], source: 'owned' },
      { id: 'contracts_done', name: 'County Contractor', describe: 'County Contracts finished', thresholds: [5, 25, 100, 500], source: 'counter' },
      { id: 'decorations_owned', name: 'Decorator', describe: 'Decorations on your farm', thresholds: [10, 30, 100, 250], source: 'owned' },
    ],
    ribbonRewardCoins: [1000, 2500, 5000, 10000],
    ribbonRewardXp: [50, 100, 500, 1000],
    drops: { bushel: 0.1, collectible: 0.01, material: 0.05, bushelCap: 50 },
    // Owner design 2026-12-07: every harvest fills the restaurant until it is full, the rest sells at harvest.
    // It pays 1.5x market to start, a bit more per upgrade; slow and calm.
    farmBiz: {
      unlockLevel: 10,
      serveSeconds: 20 * 60,
      bubbleCoins: 20,
      tiers: [
        { defId: 'farm_stand', name: 'Farm Stand', capacity: 10, payRate: 1.5, upgradeCoins: 0 },
        { defId: 'cafe', name: 'Farm Café', capacity: 25, payRate: 1.6, upgradeCoins: 20000 },
        { defId: 'restaurant', name: 'Farm-to-Table Restaurant', capacity: 50, payRate: 1.75, upgradeCoins: 75000 },
      ],
    },
    // Owner design 2026-12-10 (County Contracts): board at level 15, no penalty for missed orders, no skips.
    contracts: {
      unlockLevel: 15,
      boardDefId: 'county_board',
      minPlots: 40,
      step: 5,
      goodsNeed: 2,
      refMinGrowHours: 12,
      slots: {
        rush: { hours: 8, maxGrowHours: 4, minGrowHours: 0, cooldownHours: 2, share: 0.35, bonus: 0.75, timePay: 0.6, xp: 15 },
        daily: { hours: 24, maxGrowHours: 12, minGrowHours: 8, cooldownHours: 4, share: 0.45, bonus: 0.6, timePay: 0.6, xp: 30 },
        big: { hours: 168, maxGrowHours: 84, minGrowHours: 12, cooldownHours: 24, share: 0.9, bonus: 1, timePay: 0.6, xp: 150, cash: 1, materials: { board: 3, nail: 3, brick: 3 } },
      },
    },
  },
  crops: byId(crops),
  producers: byId(producers),
  objects: byId(objects),
  materials: byId(materials),
  recipes: byId(recipes),
  collections: byId(collections),
};

export const DAY_23H_SECONDS = DAY23;
