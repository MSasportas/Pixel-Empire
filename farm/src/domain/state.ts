/** The committed state of one farm. Plain JSON so it can be saved and validated as-is. */

/** A field (4x4 cells): bought with a crop, it makes that crop every minute for good. */
export interface FieldEntity {
  id: string;
  type: 'field';
  x: number;
  y: number;
  cropId: string;
}

export interface ObjectEntity {
  id: string;
  type: 'object';
  defId: string;
  x: number;
  y: number;
  /** Turn: 0..3. Mirrored items use 0/1 (1 = flipped, footprint width and depth swapped). */
  rot: Rotation;
  /** Haystacks: hay in the stack now. */
  hay?: number;
  /** Haystacks: needles hidden in this stack. */
  needles?: number;
}

export type Rotation = 0 | 1 | 2 | 3;

export type Entity = FieldEntity | ObjectEntity;
/** Objects can go into storage. They keep their id there. */
export type StorableEntity = ObjectEntity;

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

/** The Feed Silo: crops (and spare hay) waiting to be eaten, settled up to `settledAt`. */
export interface Silo {
  /** Units of each field crop in the silo. Fractions are kept so slow fields still add up. */
  stock: Record<string, number>;
  /** Coins from crops that spilled over a full silo, waiting in the coin bubble. */
  bank: number;
  settledAt: number;
}

export interface FarmState {
  farmId: string;
  name: string;
  createdAt: number;
  /** Buildable size in fine cells. Expansion appends rows/columns on +x/+y. */
  width: number;
  height: number;
  coins: number;
  xp: number;
  level: number;
  entities: Entity[];
  nextEntityNumber: number;
  avatar: Avatar;
  /** Items in storage. Their x/y are ignored until placed again. */
  storage: StorableEntity[];
  silo: Silo;
  /** Animals in the barn, by animal id. */
  army: Record<string, number>;
  /** Upgrade step of the silo and barn (index into the catalog's tiers). */
  tiers: { silo: number; barn: number };
  /** Ribbons won (raids). */
  ribbons: number;
  /** Lifetime counters (coins earned, raids...). */
  stats: Record<string, number>;
  /** Raids on computer farms. Missing in saves from before raids. */
  raid?: RaidState;
  /** Farm goals already claimed (see domain/goals.ts). Missing in saves from before goals. */
  goals?: string[];
  tutorial: { step: number; done: boolean };
  /** UTC day (YYYY-MM-DD) the out-of-coins helper grant was last claimed. */
  helpClaimedDay?: string | null;
  settings: Settings;
}

export interface RaidState {
  /** The computer farm you can raid next (see domain/raid/rival.ts). */
  seed: number;
  /** When the animals have rested after the last raid. */
  readyAt: number;
  /** The raid going on now: which farm, and the animals that may go. */
  active: { seed: number; tier: number; army: Record<string, number>; startedAt: number } | null;
}

export const NEW_RAID: RaidState = { seed: 1, readyAt: 0, active: null };

export const DEFAULT_SETTINGS: Settings = { musicVolume: 0.6, sfxVolume: 0.8, reducedMotion: false };
