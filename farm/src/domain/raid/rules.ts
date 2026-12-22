/**
 * Raid rules: how each animal behaves on a raid and what each defense does.
 *
 * Distances are raid units: 20 units = one fine cell of the farm grid, so the numbers match the raid test
 * the owner signed off (2026-12-14). Times are seconds, health is hit points.
 */

export const RAID_SECONDS = 90;
/** Size of the raid map (units) and the fenced farm inside it. */
export const MAP = 640;
export const F0 = 90;
export const F1 = 550;
/** Path-finding cell (units). */
export const CELL = 20;
export const GRID = MAP / CELL;
/** A fence panel's health, and how many steps of walking a fence is "worth" when picking a way in. */
export const FENCE_HP = 200;
export const FENCE_COST = 14;

export interface RaidKind {
  speed: number;
  /** Hay eaten per second at a stack. */
  eat: number;
  /** Hay eaten before it may doze off in a food coma. */
  coma: number;
  /** Body radius. */
  r: number;
  hp: number;
  /** Fence damage per second while shoving or pecking. */
  bash: number;
  /** Sniffs out whether a stack still hides a needle from this far away. */
  sniff?: number;
  /** Hops over fences. */
  hop?: boolean;
  /** Hay it eats at home after a raid (from your own haystacks). */
  meal: number;
}

/** Chicken, pig and goat are the raid test's animals; cow and horse are Dev's additions for later levels. */
export const KINDS: Record<string, RaidKind> = {
  chicken: { speed: 66, eat: 1, coma: 45, r: 8, hp: 40, bash: 4, meal: 2 },
  pig: { speed: 44, eat: 3, coma: 110, r: 11, hp: 140, bash: 16, sniff: 110, meal: 5 },
  goat: { speed: 54, eat: 4, coma: 120, r: 10, hp: 220, bash: 0, hop: true, meal: 6 },
  cow: { speed: 40, eat: 6, coma: 200, r: 13, hp: 420, bash: 30, meal: 9 },
  horse: { speed: 92, eat: 8, coma: 240, r: 13, hp: 300, bash: 10, meal: 12 },
};
export const KIND_ORDER = ['chicken', 'pig', 'goat', 'cow', 'horse'];

export interface DefenseDef {
  name: string;
  /** Per level 1..3 (index 0 unused). */
  range: number[];
  dmg: number[];
  /** Seconds between shots. */
  rate?: number;
  min?: number;
  splash?: number;
  jet?: number;
  speed?: number;
  /** A hidden trap that goes off once when an animal comes this close. */
  trap?: boolean;
  trig?: number;
  last?: number;
  /** What it says when it knocks an animal out. */
  ko: string;
}

export const DEFENSES: Record<string, DefenseDef> = {
  farmer: { name: 'Net-gun farmer', range: [0, 150, 160, 170], dmg: [0, 18, 24, 30], rate: 2, ko: 'Bonk!' },
  catapult: { name: 'Tomato catapult', range: [0, 220, 235, 250], min: 70, dmg: [0, 30, 40, 50], splash: 36, rate: 4, ko: 'Splat!' },
  sprinkler: { name: 'Sprinkler cannon', range: [0, 135, 145, 155], dmg: [0, 20, 27, 34], rate: 4, jet: 1.2, ko: 'Soaked!' },
  goose: { name: 'Angry goose', range: [0, 110, 120, 130], dmg: [0, 6, 8, 10], rate: 0.8, speed: 80, ko: 'Honk!' },
  bull: { name: 'Bull', range: [0, 160, 170, 180], dmg: [0, 35, 46, 58], rate: 6, speed: 250, ko: 'Wham!' },
  bees: { name: 'Beehive trap', trap: true, range: [0, 50, 56, 62], dmg: [0, 8, 11, 14], trig: 30, last: 4, ko: 'Bzzz!' },
  bale: { name: 'Hay bale trap', trap: true, range: [0, 200, 220, 240], dmg: [0, 45, 60, 75], trig: 28, ko: 'Flat!' },
};
