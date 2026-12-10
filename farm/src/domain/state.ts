/** The committed state of one farm. Plain JSON so it can be saved and validated as-is. */

export interface PlantedCrop {
  cropId: string;
  /** Catalog version the crop was planted under; its payout and timings are frozen here. */
  catalogVersion: string;
  plantedAt: number;
  readyAt: number;
  witherAt: number;
  harvestCoins: number;
}

export interface PlotEntity {
  id: string;
  type: 'plot';
  x: number;
  y: number;
  /** Null when the plot is plowed and empty, or fallow after a harvest. */
  crop: PlantedCrop | null;
  fallow: boolean;
}

export interface ProducerEntity {
  id: string;
  type: 'producer';
  defId: string;
  x: number;
  y: number;
  /** Timestamp the current production cycle started (placement or last collection). */
  cycleStartedAt: number;
  /** Visual-only facing (0 = toward lower left, 1 = toward lower right). */
  facing: 0 | 1;
}

export interface ObjectEntity {
  id: string;
  type: 'object';
  defId: string;
  x: number;
  y: number;
  /** Turn: 0..3. Mirrored items use 0/1 (1 = flipped, footprint width and depth swapped). */
  rot: Rotation;
  /** Housing: the animals or trees inside, with their own ids and timers (spec 8.2). */
  occupants?: ProducerEntity[];
  /** Still a foundation: materials added so far. Absent once the building is finished (spec 9.4). */
  build?: Record<string, number>;
  /** Crafting building: the job in progress or waiting to be collected (spec 14.1). */
  craft?: { recipeId: string; startedAt: number; readyAt: number } | null;
}

export type Rotation = 0 | 1 | 2 | 3;

export type Entity = PlotEntity | ProducerEntity | ObjectEntity;
/** Trees, animals and objects can go into storage. They keep their id and timers there. */
export type StorableEntity = ProducerEntity | ObjectEntity;

export interface Avatar {
  x: number;
  y: number;
  name: string;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  reducedMotion: boolean;
}

export interface FarmState {
  farmId: string;
  name: string;
  createdAt: number;
  /** Buildable size in fine cells. Expansion appends rows/columns on +x/+y. */
  width: number;
  height: number;
  coins: number;
  cash: number;
  xp: number;
  level: number;
  entities: Entity[];
  nextEntityNumber: number;
  avatar: Avatar;
  /** Counted things: fuel cans (by id), `mat:<id>` materials, `bushel:<crop>`, `good:<recipe>`, `col:<item>` collectibles. */
  inventory: Record<string, number>;
  /** Items in storage (spec 9.3). Their x/y are ignored until placed again. */
  storage: StorableEntity[];
  unlocks: string[];
  /** Highest tier earned per ribbon id, and per `mastery:<cropId>` for mastery stars. Never goes down. */
  achievements: Record<string, number>;
  /** Harvests counted toward each crop's mastery (from level 10). */
  mastery: Record<string, number>;
  /** Lifetime counters for ribbons (spec 12.2). Rewards themselves are never counted. */
  stats: Record<string, number>;
  /** Rewards waiting to be placed (mastery signs). Separate from storage (spec 9.3). */
  giftBox: StorableEntity[];
  /** Ribbons and mastery stars earned, with the time, for the stats window. */
  awards: Award[];
  vehicle: { fuel: number; fuelUpdatedAt: number } | null;
  tutorial: { step: number; done: boolean };
  /** Farm-to-table restaurant. Null until unlocked (level 10). */
  farmBiz: FarmBiz | null;
  /** County Contracts board. Null until unlocked (level 15). Optional: older saves lack it. */
  contracts?: ContractBoard | null;
  /** UTC day (YYYY-MM-DD) the out-of-coins helper grant was last claimed. Optional: older saves lack it. */
  helpClaimedDay?: string | null;
  settings: Settings;
}

/** One harvest's worth of a crop, with the market price it was planted for. */
export interface Crate {
  cropId: string;
  coins: number;
}

/**
 * Farm-to-table (modern twist 1). Each harvest goes into the restaurant until it is full; the rest sells at
 * harvest as before. The restaurant uses up its crates one at a time and pays more than the market.
 */
export interface FarmBiz {
  /** Index into the catalog's restaurant tiers. */
  tier: number;
  /** Crates in the restaurant. The first one is being used up. */
  stock: Crate[];
  /** When the first crate started being used up (or when the restaurant last had nothing to use). */
  headStartedAt: number;
  /** Coins already collected from the first crate. */
  headPaid: number;
  /** Coins earned from finished crates, waiting in the coin bubble. */
  banked: number;
}

export type ContractSlot = 'rush' | 'daily' | 'big';

/** One thing an order asks for: crops harvested, animal/tree products collected, or goods delivered. */
export interface ContractItem {
  kind: 'crop' | 'product' | 'good';
  /** Crop id, producer id or recipe id. */
  id: string;
  need: number;
  have: number;
}

/** A timed County Contracts order. */
export interface Contract {
  id: string;
  slot: ContractSlot;
  postedAt: number;
  endsAt: number;
  items: ContractItem[];
  reward: { coins: number; xp: number; cash: number; materials: Record<string, number> };
}

export interface ContractBoard {
  slots: Record<ContractSlot, Contract | null>;
  /** When each empty slot may post its next order. */
  nextAt: Record<ContractSlot, number>;
  /** Orders posted so far; makes every order different. */
  serial?: number;
}

export interface Award {
  kind: 'ribbon' | 'mastery';
  /** Ribbon id or crop id. */
  id: string;
  tier: number;
  at: number;
}

export const DEFAULT_SETTINGS: Settings = { musicVolume: 0.6, sfxVolume: 0.8, reducedMotion: false };
