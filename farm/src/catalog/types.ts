/** Provenance of a value: H = historically supported, R = reconstruction, R/V = provisional, needs verification. */
export type Provenance = 'H' | 'R' | 'R/V';

export interface CropDef {
  id: string;
  name: string;
  level: number;
  seedCost: number;
  harvestCoins: number;
  /** Growth duration in seconds. Day-labelled crops use 23-hour days (spec 7.2). */
  growSeconds: number;
  /** Human label as the market shows it, e.g. "1 day (23h)". */
  growLabel: string;
  seedXp: number;
  status: Provenance;
  /** Art key prefix in the sprite manifest, e.g. "crop.strawberry". */
  art: string;
}

export interface ProducerDef {
  id: string;
  name: string;
  kind: 'animal' | 'tree';
  level: number | null;
  /** Coin price; null means not sold in the market. */
  coins: number | null;
  product: string;
  returnCoins: number;
  intervalSeconds: number;
  purchaseXp: number;
  footprint: { w: number; h: number };
  art: string;
  status: Provenance;
  /** Coins paid back when sold (spec 9.2). */
  sellCoins: number;
}

/**
 * How an object turns. 'mirror' flips the picture left-right, which in this view
 * swaps the footprint's width and depth. 'variants' uses a drawing per turn: art.0, art.1, ...
 */
export type RotationArt = 'none' | 'mirror' | 'variants';

export interface ObjectDef {
  id: string;
  name: string;
  kind: 'building' | 'decoration' | 'vehicle';
  level: number;
  coins: number;
  purchaseXp: number;
  footprint: { w: number; h: number };
  art: string;
  status: Provenance;
  sellCoins: number;
  /** 'ground' items (paths, ponds) draw flat under everything else; people can walk over paths. */
  layer: 'ground' | 'upright';
  rotation: RotationArt;
  /** Number of turns (1, 2 or 4). */
  turns: 1 | 2 | 4;
  /** Storage slots this building adds (spec 9.3). */
  storageSlots?: number;
  /** One line for the market card. */
  blurb?: string;
  /** Vehicles: what one pass over a 2x2 block of plots does (spec 11). */
  vehicleAction?: VehicleAction;
  /** Not sold in the market (rewards such as mastery signs). */
  rewardOnly?: boolean;
  /** Mastery signs: the crop they celebrate. */
  cropId?: string;
  /** Animal housing / orchard (spec 8.2): which producers it takes and how many. */
  housing?: HousingDef;
  /** Bought as a foundation; finished by adding these materials (spec 9.4). */
  construction?: { materials: Record<string, number>; xp: number };
  /** Crafting building (spec 14.1): the recipes it makes, one at a time. */
  recipes?: string[];
  /** Farm-to-table: this is the restaurant at this tier (0 = farm stand, 1 = café, 2 = restaurant). */
  restaurantTier?: number;
  /** Stays on the farm for good: can be moved but not sold or stored. */
  fixed?: boolean;
  /** County Contracts: this is the notice board. */
  contractBoard?: boolean;
}

/** One County Contracts slot (owner design 2026-12-10). Data, so pacing can be tuned without code changes. */
export interface ContractSlotDef {
  /** Time to finish an order, from when it posts. */
  hours: number;
  /** Longest crop grow time this slot asks for. Orders also leave room for two plantings. */
  maxGrowHours: number;
  /** Shortest crop grow time this slot asks for, so a once-or-twice-a-day order never asks for berries. */
  minGrowHours: number;
  /** Wait after an order is claimed or expires before the next one posts. */
  cooldownHours: number;
  /** Share of the farm's plots an order asks for (split between its crops). */
  share: number;
  /** Coin bonus as a share of the order's market value. */
  bonus: number;
  /**
   * Crop lines also make up the gap to the player's best crop of 12 hours or more: (best profit per hour minus
   * this crop's) times grow hours, times this. 1 = the plots earn exactly what the best crop would have.
   */
  timePay: number;
  xp: number;
  /** Flat coins added to every order of this slot. */
  extraCoins?: number;
  materials?: Record<string, number>;
}

export interface ContractsConfig {
  unlockLevel: number;
  boardDefId: string;
  /** Orders are sized as if the farm had at least this many plots. */
  minPlots: number;
  /** Counts are rounded to this step. */
  step: number;
  /** How many goods a Big order asks for when the farm has a bakery or winery. */
  goodsNeed: number;
  /** Crops at least this long set the "what a plot earns per hour" reference for timePay. */
  refMinGrowHours: number;
  slots: { rush: ContractSlotDef; daily: ContractSlotDef; big: ContractSlotDef };
}

/** One restaurant size. Data, so pacing can be tuned without code changes. */
export interface RestaurantTierDef {
  defId: string;
  name: string;
  /** Crates of crops it holds. */
  capacity: number;
  /** Coins per crate = the crop's market price times this. */
  payRate: number;
  /** Coins to upgrade to this tier (0 for the first one, which is a reward). */
  upgradeCoins: number;
}

/** Farm-to-table restaurant and crop barn (modern twist 1, owner-directed 2026-12-07). */
export interface FarmBizConfig {
  unlockLevel: number;
  /** Seconds the restaurant takes to use up one crate. */
  serveSeconds: number;
  /** The coin bubble shows (and a tap collects) from this many coins; fewer can be collected in its window. */
  bubbleCoins: number;
  tiers: RestaurantTierDef[];
}

export interface HousingDef {
  /** Producer ids it accepts, or 'tree' for any fruit tree. */
  accepts: string[];
  capacity: number;
}

/** Building materials (boards, nails, bricks). Found while farming or bought with coins. */
export interface MaterialDef {
  id: string;
  name: string;
  coins: number;
  art: string;
}

export interface RecipeDef {
  id: string;
  name: string;
  /** Bushels used up when the job starts: crop id -> count. */
  inputs: Record<string, number>;
  seconds: number;
  xp: number;
  /** Coins for selling one finished good. */
  sellCoins: number;
  art: string;
  status: Provenance;
}

export interface CollectibleDef {
  id: string;
  name: string;
  /** Relative chance among the collection's items (common 40, uncommon 20, rare 10...). */
  weight: number;
  art: string;
}

export interface CollectionDef {
  id: string;
  name: string;
  /** What kind of action can drop its items. */
  source: 'crop' | 'animal' | 'tree';
  items: CollectibleDef[];
  reward: { coins: number; xp: number; fuel: number };
}

export type VehicleAction = 'plow' | 'seed' | 'harvest' | 'combine';

export interface ExpansionDef {
  /** Side length in crop plots; the fine grid side is 4x this. */
  plots: number;
  coins: number;
  /** Level needed to pay with coins (CLAUDE.md: level gates replace the classic neighbour counts). */
  level: number;
}

export interface FuelRefillDef {
  id: string;
  name: string;
  fuel: number;
  /** Price in coins (owner 2026-12-11: everything costs coins, no farm cash). */
  coins: number;
}

export interface RibbonDef {
  id: string;
  name: string;
  /** What the counter means, for the stats window. */
  describe: string;
  thresholds: [number, number, number, number];
  /** 'counter' = lifetime count in state.stats; 'owned' = items on the farm now. */
  source: 'counter' | 'owned';
}

export interface BalanceConfig {
  startingCoins: number;
  plowCost: number;
  plowXp: number;
  /** Wither window: witherAt = plantedAt + grow * (witherBase + jitter), jitter in [0, witherJitter]. */
  witherBase: number;
  witherJitter: number;
  /** Progress thresholds for seeded / early / mid / late art stages. */
  stageThresholds: [number, number, number];
  /** Coins granted once per UTC day when a player is stuck with no coins and nothing growing. */
  dailyHelpCoins: number;
  /** Cumulative XP for levels 1..N (index 0 = level 1). */
  levelThresholds: number[];
  /** Coins given on reaching a level: this times the new level (replaces the classic +1 farm cash). */
  levelUpCoinsPerLevel: number;
  expansions: ExpansionDef[];
  fuel: { capacity: number; rechargeSeconds: number; firstFill: number };
  fuelRefills: FuelRefillDef[];
  mastery: {
    unlockLevel: number;
    /** Harvest counts for tiers 1..3 by grow time: [maxGrowHours, [t1, t2, t3]]. */
    thresholds: [number, [number, number, number]][];
    rewardCoins: [number, number, number];
    rewardXp: [number, number, number];
    /** After tier 3: chance of +1 XP on each harvest of that crop. */
    bonusXpChance: number;
  };
  ribbons: RibbonDef[];
  ribbonRewardCoins: [number, number, number, number];
  ribbonRewardXp: [number, number, number, number];
  /** Chances per eligible action (spec 12.3, 14.1, R). */
  drops: { bushel: number; collectible: number; material: number; bushelCap: number };
  farmBiz: FarmBizConfig;
  contracts: ContractsConfig;
}

export interface Catalog {
  version: string;
  balance: BalanceConfig;
  crops: Record<string, CropDef>;
  producers: Record<string, ProducerDef>;
  objects: Record<string, ObjectDef>;
  materials: Record<string, MaterialDef>;
  recipes: Record<string, RecipeDef>;
  collections: Record<string, CollectionDef>;
}
