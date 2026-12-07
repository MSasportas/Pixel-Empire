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
  inventory: Record<string, number>;
  /** Items in storage (spec 9.3). Their x/y are ignored until placed again. */
  storage: StorableEntity[];
  unlocks: string[];
  achievements: Record<string, number>;
  mastery: Record<string, number>;
  vehicle: { fuel: number; fuelUpdatedAt: number } | null;
  tutorial: { step: number; done: boolean };
  /** UTC day (YYYY-MM-DD) the out-of-coins helper grant was last claimed. Optional: older saves lack it. */
  helpClaimedDay?: string | null;
  settings: Settings;
}

export const DEFAULT_SETTINGS: Settings = { musicVolume: 0.6, sfxVolume: 0.8, reducedMotion: false };
