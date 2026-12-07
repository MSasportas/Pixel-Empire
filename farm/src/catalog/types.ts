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
  /** Coin price; null means gift-only in this profile. */
  coins: number | null;
  product: string;
  returnCoins: number;
  intervalSeconds: number;
  purchaseXp: number;
  footprint: { w: number; h: number };
  art: string;
  status: Provenance;
}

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
}

export interface BalanceConfig {
  startingCoins: number;
  startingCash: number;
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
}

export interface Catalog {
  version: string;
  balance: BalanceConfig;
  crops: Record<string, CropDef>;
  producers: Record<string, ProducerDef>;
  objects: Record<string, ObjectDef>;
}
