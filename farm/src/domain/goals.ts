import type { Catalog } from '../catalog/types';
import { armySpace, barnTier, haystacks } from './economy';
import type { FarmState } from './state';

/**
 * Farm goals: one clear next thing to do, always on screen after the tutorial (owner feedback 2026-12-22:
 * "I still don't know what to do to gain levels"). Each pays a small one-time reward when claimed.
 * Goals are checked against the farm, so there is nothing to track except which ones were claimed.
 */
export interface GoalDef {
  id: string;
  title: string;
  /** How to do it, in a kid-friendly sentence. */
  hint: string;
  /** Not offered before this level. */
  level: number;
  coins: number;
  xp: number;
  done(s: FarmState, c: Catalog): boolean;
}

const fields = (s: FarmState) => s.entities.filter((e) => e.type === 'field');
const hasField = (s: FarmState, crop: string) => s.entities.some((e) => e.type === 'field' && e.cropId === crop);

export const GOALS: GoalDef[] = [
  { id: 'field_4', title: 'Buy another field', hint: 'Open the Market and pick Fields. Your animals need more food.', level: 1, coins: 100, xp: 10, done: (s) => fields(s).length >= 4 },
  { id: 'barn_full', title: 'Fill your barn', hint: 'Buy chickens in the Red Barn until it is full.', level: 1, coins: 150, xp: 10, done: (s, c) => armySpace(s, c) >= barnTier(s, c).size },
  { id: 'raid_1', title: 'Raid a computer farm', hint: 'Press Raid, then tap the grass outside their fence to send your chickens in.', level: 1, coins: 150, xp: 15, done: (s) => (s.stats.raids ?? 0) >= 1 },
  { id: 'needle', title: 'Hide a needle somewhere new', hint: 'Tap a haystack and move a needle to another stack.', level: 1, coins: 50, xp: 10, done: (s) => (s.stats.needles_moved ?? 0) >= 1 },
  { id: 'edit', title: 'Move something with Edit farm', hint: 'Press Edit farm, drag anything to a new spot, then Save.', level: 1, coins: 50, xp: 10, done: (s) => (s.stats.layouts ?? 0) >= 1 },
  { id: 'field_max', title: 'Use all your fields', hint: 'You can have 4 fields plus 1 for every level. Fill them up.', level: 2, coins: 150, xp: 15, done: (s, c) => fields(s).length >= c.balance.fieldsBase + c.balance.fieldsPerLevel * s.level },
  { id: 'bubble', title: 'Collect coins from the silo', hint: 'When the silo is full, extra food turns into coins. Tap the silo when the coin shows.', level: 1, coins: 50, xp: 15, done: (s) => (s.stats.bubbles ?? 0) >= 1 },
  { id: 'decor', title: 'Put up a fence or decoration', hint: 'Market, then Decorations. Fences become walls raiders have to get through.', level: 1, coins: 50, xp: 10, done: (s, c) => s.entities.some((e) => e.type === 'object' && c.objects[e.defId]?.kind === 'decoration') },
  { id: 'needles_3', title: 'Find 3 needles on raids', hint: 'Every needle your animals find wins a ribbon and coins.', level: 2, coins: 200, xp: 20, done: (s) => (s.stats.needles ?? 0) >= 3 },
  { id: 'barn_up', title: 'Upgrade the Red Barn', hint: 'Open the barn and press Upgrade. More room for your army.', level: 3, coins: 200, xp: 20, done: (s) => s.tiers.barn >= 1 },
  { id: 'silo_up', title: 'Upgrade the Feed Silo', hint: 'Open the silo and press Upgrade. It holds more food and more coins.', level: 4, coins: 300, xp: 20, done: (s) => s.tiers.silo >= 1 },
  { id: 'pumpkins', title: 'Plant a pumpkin field', hint: 'Pigs eat pumpkins. Buy a pumpkin field, or switch a field by tapping it.', level: 6, coins: 300, xp: 20, done: (s) => hasField(s, 'pumpkin') },
  { id: 'pig', title: 'Get a pig', hint: 'Pigs sniff out haystacks and shove fences down. Buy one in the barn.', level: 6, coins: 500, xp: 30, done: (s) => (s.army.pig ?? 0) >= 1 },
  { id: 'stack_3', title: 'Place your third haystack', hint: 'It is waiting in Storage. More stacks make needles harder to find.', level: 8, coins: 500, xp: 30, done: (s, c) => haystacks(s, c).length >= 3 },
  { id: 'sweep', title: 'Find all 3 needles in one raid', hint: 'Send animals at more than one stack. Pigs sniff out which stacks still hide one.', level: 6, coins: 600, xp: 40, done: (s) => (s.stats.sweeps ?? 0) >= 1 },
  { id: 'carrots', title: 'Plant a carrot field', hint: 'Goats eat carrots.', level: 10, coins: 600, xp: 40, done: (s) => hasField(s, 'carrot') },
  { id: 'goat', title: 'Get a goat', hint: 'Goats hop right over fences. Buy one in the barn.', level: 10, coins: 800, xp: 40, done: (s) => (s.army.goat ?? 0) >= 1 },
];

export type GoalStatus =
  /** Do this next. `ready` once it is done and the reward waits to be claimed. */
  | { kind: 'goal'; goal: GoalDef; ready: boolean }
  /** Every goal up to this level is claimed: the next one opens at `level`. */
  | { kind: 'level'; level: number; goal: GoalDef | null };

/** The one thing to show: the first unclaimed goal, or the level that opens the next one. */
export function nextGoal(s: FarmState, c: Catalog): GoalStatus {
  const claimed = new Set(s.goals ?? []);
  const open = GOALS.filter((g) => !claimed.has(g.id));
  // A goal that is already done comes first, so its reward never waits behind an unfinished one.
  const ready = open.find((g) => g.level <= s.level && g.done(s, c));
  if (ready) return { kind: 'goal', goal: ready, ready: true };
  const now = open.find((g) => g.level <= s.level);
  if (now) return { kind: 'goal', goal: now, ready: false };
  const later = open[0] ?? null;
  return { kind: 'level', level: later ? later.level : s.level + 1, goal: later };
}
