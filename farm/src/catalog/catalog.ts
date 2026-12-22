import type { AnimalDef, Catalog, FieldCropDef, ObjectDef, Provenance } from './types';

/**
 * Haystack Raids catalog (owner design 2026-12-11, design doc "Haystack Raids design").
 * Every number is a starting guess, to be tuned by play tests and the economy robot.
 * They are data, not rules: change them here and bump CATALOG_VERSION.
 */
export const CATALOG_VERSION = 'raids-0.2.0';

function field(id: string, name: string, level: number, setupCoins: number, perHour: number, unitCoins: number, xp: number, extra: Partial<FieldCropDef> = {}): FieldCropDef {
  return { id, name, level, setupCoins, perHour, unitCoins, xp, art: `crop.${id}`, status: 'R/V', ...extra };
}

const fields: FieldCropDef[] = [
  field('wheat', 'Wheat', 1, 100, 30, 1, 10),
  field('hay', 'Hay', 1, 100, 60, 0.25, 10, { hay: true }),
  field('pumpkin', 'Pumpkins', 6, 400, 45, 2, 30),
  field('carrot', 'Carrots', 10, 800, 60, 3, 50),
  field('squash', 'Squash', 15, 1500, 90, 4, 80),
  field('sunflower', 'Sunflowers', 22, 3000, 120, 6, 120),
];

function animal(id: string, name: string, level: number, coins: number, eats: string, upkeepPerHour: number, space: number, xp: number, job: string): AnimalDef {
  return { id, name, level, coins, eats, upkeepPerHour, space, xp, job, art: `animal.${id}`, status: 'R/V' };
}

const animals: AnimalDef[] = [
  animal('chicken', 'Chicken', 1, 300, 'wheat', 5, 1, 5, 'Cheap and quick. Pecks through fences slowly'),
  animal('pig', 'Pig', 6, 1500, 'pumpkin', 10, 3, 20, 'Sniffs out warm stacks and shoves fences down'),
  animal('goat', 'Goat', 10, 3000, 'carrot', 12, 4, 35, 'Tough, and hops right over fences'),
  animal('cow', 'Cow', 15, 6000, 'squash', 20, 6, 60, 'Big and calm. Eats a lot of hay fast'),
  animal('horse', 'Horse', 22, 12000, 'sunflower', 30, 8, 100, 'Eats the most hay of all'),
];

/** Sell for 5% of the coin price (rounded down) unless an item says otherwise. */
const resale = (coins: number) => Math.floor(coins * 0.05);

function obj(
  id: string, name: string, kind: ObjectDef['kind'], level: number, coins: number, w: number, h: number,
  extra: Partial<ObjectDef> = {},
): ObjectDef {
  return {
    id, name, kind, level, coins, purchaseXp: Math.floor(coins / 100), footprint: { w, h },
    art: `${kind === 'decoration' ? 'decor' : kind}.${id}`, status: 'R' as Provenance, sellCoins: resale(coins),
    layer: 'upright', rotation: 'mirror', turns: 2, ...extra,
  };
}
const flat: Partial<ObjectDef> = { layer: 'ground', rotation: 'none', turns: 1 };

const objects: ObjectDef[] = [
  // The raid loop's own buildings: they come with the farm (and haystacks with levels), never sold.
  obj('silo', 'Feed Silo', 'building', 1, 0, 3, 3, { art: 'decor.silo', rewardOnly: true, fixed: true, role: 'silo', purchaseXp: 0, blurb: 'Stores the crops your animals eat' }),
  obj('barn', 'Red Barn', 'building', 1, 0, 8, 6, { rewardOnly: true, fixed: true, role: 'barn', purchaseXp: 0, blurb: 'Houses your animal army' }),
  obj('haystack', 'Haystack', 'building', 1, 0, 3, 3, { art: 'decor.haystack', rewardOnly: true, fixed: true, role: 'haystack', rotation: 'none', turns: 1, purchaseXp: 0, blurb: 'Hides your needles' }),
  obj('farmhouse', 'Farmhouse', 'building', 8, 15000, 6, 6),
  obj('storage_shed', 'Storage Shed', 'building', 10, 5000, 4, 4, { storageSlots: 20, blurb: 'Stores 20 items' }),
  obj('hay_bale', 'Hay Bale', 'decoration', 1, 100, 1, 1, { purchaseXp: 5 }),
  obj('fence_straight', 'White Fence', 'decoration', 1, 100, 1, 1, { rotation: 'variants' }),
  obj('fence_corner', 'White Fence Corner', 'decoration', 1, 100, 1, 1, { rotation: 'variants', turns: 4 }),
  obj('wood_fence', 'Wooden Fence', 'decoration', 1, 50, 1, 1, { rotation: 'variants' }),
  obj('gate', 'Farm Gate', 'decoration', 1, 250, 2, 1),
  obj('dirt_path', 'Dirt Path', 'decoration', 1, 25, 1, 1, flat),
  obj('flower_bed', 'Flower Bed', 'decoration', 2, 300, 2, 2),
  obj('hay_roll', 'Round Hay Bale', 'decoration', 2, 150, 1, 1, { purchaseXp: 3 }),
  obj('crate', 'Apple Crate', 'decoration', 2, 120, 1, 1),
  obj('farm_sign', 'Farm Sign', 'decoration', 2, 400, 2, 1),
  obj('barrel', 'Barrel', 'decoration', 3, 150, 1, 1),
  obj('stone_path', 'Stone Path', 'decoration', 3, 50, 1, 1, flat),
  obj('bench', 'Garden Bench', 'decoration', 3, 200, 2, 1),
  obj('tent', 'Tent', 'decoration', 4, 1000, 3, 3),
  obj('scarecrow', 'Scarecrow', 'decoration', 5, 500, 1, 1, { blurb: 'Just for looks' }),
  obj('well', 'Well', 'decoration', 7, 2000, 2, 2),
  obj('pond', 'Pond', 'decoration', 12, 5000, 4, 4, { layer: 'ground' }),
  obj('windmill', 'Windmill', 'decoration', 15, 100000, 5, 5),
];

/** Cumulative XP for each level (index 0 = level 1). */
function levelThresholds(): number[] {
  const t = [0, 30, 60, 90, 200, 350, 550, 800, 1300, 1800, 2300, 2800, 3300, 3900, 4500, 5500, 6500, 7500, 8500, 9500];
  for (let L = 21; L <= 70; L++) t.push(t[t.length - 1]! + 1000 + 100 * (L - 20));
  return t;
}

const byId = <T extends { id: string }>(list: T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));

export const raidCatalog: Catalog = {
  version: CATALOG_VERSION,
  balance: {
    startingCoins: 1500,
    dailyHelpCoins: 300,
    levelThresholds: levelThresholds(),
    levelUpCoinsPerLevel: 50,
    // Level gates replace the classic neighbour counts (CLAUDE.md). Coins only (owner 2026-12-11).
    expansions: [
      { plots: 14, coins: 10000, level: 7 },
      { plots: 16, coins: 25000, level: 14 },
      { plots: 18, coins: 50000, level: 20 },
      { plots: 20, coins: 75000, level: 26 },
      { plots: 22, coins: 250000, level: 32 },
      { plots: 24, coins: 500000, level: 38 },
    ],
    siloTiers: [
      { level: 1, upgradeCoins: 0, size: 500, bank: 1000, xp: 0 },
      { level: 4, upgradeCoins: 1500, size: 1500, bank: 1500, xp: 20 },
      { level: 8, upgradeCoins: 6000, size: 4000, bank: 2000, xp: 80 },
      { level: 14, upgradeCoins: 20000, size: 10000, bank: 2500, xp: 250 },
      { level: 20, upgradeCoins: 50000, size: 25000, bank: 3000, xp: 600 },
    ],
    barnTiers: [
      { level: 1, upgradeCoins: 0, size: 10, xp: 0 },
      { level: 3, upgradeCoins: 1000, size: 20, xp: 15 },
      { level: 7, upgradeCoins: 5000, size: 35, xp: 60 },
      { level: 12, upgradeCoins: 15000, size: 55, xp: 200 },
      { level: 18, upgradeCoins: 40000, size: 80, xp: 500 },
      { level: 25, upgradeCoins: 100000, size: 110, xp: 1200 },
    ],
    haystacks: { defId: 'haystack', unlockLevels: [1, 1, 8, 16, 25], capBase: 200, capPerLevel: 50, needles: 3 },
    animalResale: 0.25,
    // Like a town hall in Clash of Clans: each level allows one more field (spill-over coins can't snowball).
    // Until raids pay XP (step 3), collecting the silo's coin bubble does: 1 XP for every 40 coins.
    bubbleCoinsPerXp: 40,
    fieldsBase: 4,
    fieldsPerLevel: 1,
    raids: { restMinutes: 15, skipCoinsPerLevel: 10, xpPerNeedle: 5, xpPerNeedlePerTier: 5 },
  },
  fields: byId(fields),
  animals: byId(animals),
  objects: byId(objects),
};
