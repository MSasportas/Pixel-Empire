/** Provenance of a value: H = historically supported, R = reconstruction, R/V = provisional, needs verification. */
export type Provenance = 'H' | 'R' | 'R/V';

/**
 * A field crop (Haystack Raids, owner design 2026-12-11). A field is bought once with its crop and then makes
 * `perHour` of it for good, straight into the Feed Silo (or the haystacks, for hay). No planting or harvesting.
 */
export interface FieldCropDef {
  id: string;
  name: string;
  level: number;
  /** Coins to buy a field of this crop, or to switch a field to it. */
  setupCoins: number;
  /** Units made per hour by one field. */
  perHour: number;
  xp: number;
  /** Coins one unit sells for when the silo is full and it spills over. */
  unitCoins: number;
  /** Art key prefix in the sprite manifest, e.g. "crop.wheat" (the field shows its ripe stage). */
  art: string;
  /** Hay goes to the haystacks first, not the silo. */
  hay?: boolean;
  status: Provenance;
}

/** An animal in the raid army. Lives in the barn and eats its own crop from the silo all the time. */
export interface AnimalDef {
  id: string;
  name: string;
  level: number;
  coins: number;
  /** Field crop id it eats. */
  eats: string;
  /** Units of that crop it eats per hour while housed. */
  upkeepPerHour: number;
  /** Barn space it takes. */
  space: number;
  xp: number;
  /** One line for the market card: its job in a raid. */
  job: string;
  art: string;
  status: Provenance;
}

/**
 * How an object turns. 'mirror' flips the picture left-right, which in this view
 * swaps the footprint's width and depth. 'variants' uses a drawing per turn: art.0, art.1, ...
 */
export type RotationArt = 'none' | 'mirror' | 'variants';

export interface ObjectDef {
  id: string;
  name: string;
  kind: 'building' | 'decoration';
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
  /** Storage slots this building adds. */
  storageSlots?: number;
  /** One line for the market card. */
  blurb?: string;
  /** Not sold in the market (the silo, barn and haystacks come with the farm or a level). */
  rewardOnly?: boolean;
  /** Stays on the farm for good: can be moved but not sold or stored. */
  fixed?: boolean;
  /** What this building is for in the raid loop. */
  role?: 'silo' | 'barn' | 'haystack';
}

/** One upgrade step of the silo or the barn. Data, so pacing can be tuned without code changes. */
export interface TierDef {
  level: number;
  /** Coins to upgrade to this tier (0 for the first). */
  upgradeCoins: number;
  /** Silo: units it holds. Barn: animal space. */
  size: number;
  /** Silo only: most coins the spill-over bubble holds before it stops filling. */
  bank?: number;
  xp: number;
}

export interface HaystackConfig {
  defId: string;
  /** Level each stack unlocks at; the first two come with the farm. */
  unlockLevels: number[];
  /** A stack holds capBase + capPerLevel x level hay. */
  capBase: number;
  capPerLevel: number;
  /** Needles hidden across the stacks. */
  needles: number;
}

export interface ExpansionDef {
  /** Side length in field plots; the fine grid side is 4x this. */
  plots: number;
  coins: number;
  /** Level needed to pay with coins (CLAUDE.md: level gates replace the classic neighbour counts). */
  level: number;
}

export interface BalanceConfig {
  startingCoins: number;
  /** Coins granted once per UTC day when a player is stuck with no coins. */
  dailyHelpCoins: number;
  /** Cumulative XP for levels 1..N (index 0 = level 1). */
  levelThresholds: number[];
  /** Coins given on reaching a level: this times the new level. */
  levelUpCoinsPerLevel: number;
  expansions: ExpansionDef[];
  /** Feed Silo and barn upgrade steps (index 0 = what the farm starts with). */
  siloTiers: TierDef[];
  barnTiers: TierDef[];
  haystacks: HaystackConfig;
  /** Animals sell back for this share of their price. */
  animalResale: number;
  /** Fields a farm may have: fieldsBase + fieldsPerLevel x level. */
  /** Collecting the coin bubble gives 1 XP for this many coins. */
  bubbleCoinsPerXp: number;
  fieldsBase: number;
  fieldsPerLevel: number;
  raids: RaidConfig;
}

/** Raids on computer farms (build plan step 3). */
export interface RaidConfig {
  /** Animals rest this long after a raid before the next one. */
  restMinutes: number;
  /** Looking for another farm to raid costs this times your level. */
  skipCoinsPerLevel: number;
  /** XP per needle found: xpPerNeedle + xpPerNeedlePerTier x the farm's tier. */
  xpPerNeedle: number;
  xpPerNeedlePerTier: number;
}

export interface Catalog {
  version: string;
  balance: BalanceConfig;
  fields: Record<string, FieldCropDef>;
  animals: Record<string, AnimalDef>;
  objects: Record<string, ObjectDef>;
}
