import type { BalanceConfig, Catalog, CropDef } from '../catalog/types';
import type { FarmState } from './state';

type FuelConfig = BalanceConfig['fuel'];

/**
 * Fuel in the tank now: the stored amount plus 1 for every recharge period since
 * `fuelUpdatedAt`, up to the tank size (spec 11). Nothing runs while the game is closed;
 * it is worked out from the timestamps.
 */
export function fuelNow(vehicle: FarmState['vehicle'], cfg: FuelConfig, now: number): number {
  if (!vehicle) return 0;
  if (vehicle.fuel >= cfg.capacity) return vehicle.fuel;
  const gained = Math.floor(Math.max(0, now - vehicle.fuelUpdatedAt) / (cfg.rechargeSeconds * 1000));
  return Math.min(cfg.capacity, vehicle.fuel + gained);
}

/** Tank after using (or adding) fuel. Keeps the part-way recharge so no time is lost. */
export function spendFuel(vehicle: NonNullable<FarmState['vehicle']>, cfg: FuelConfig, now: number, delta: number): NonNullable<FarmState['vehicle']> {
  const period = cfg.rechargeSeconds * 1000;
  const current = fuelNow(vehicle, cfg, now);
  const full = current >= cfg.capacity;
  const elapsed = Math.max(0, now - vehicle.fuelUpdatedAt);
  const partial = full ? 0 : elapsed % period;
  return { fuel: current + delta, fuelUpdatedAt: now - partial };
}

/** When the next unit of fuel arrives (null when full). */
export function nextFuelAt(vehicle: FarmState['vehicle'], cfg: FuelConfig, now: number): number | null {
  if (!vehicle || fuelNow(vehicle, cfg, now) >= cfg.capacity) return null;
  const period = cfg.rechargeSeconds * 1000;
  const elapsed = Math.max(0, now - vehicle.fuelUpdatedAt);
  return now + (period - (elapsed % period));
}

/** Harvests needed for mastery stars 1..3 of a crop (spec 12.1 defaults by grow time). */
export function masteryThresholds(crop: CropDef, cfg: BalanceConfig['mastery']): [number, number, number] {
  const hours = crop.growSeconds / 3600;
  for (const [max, t] of cfg.thresholds) if (hours <= max) return t;
  return cfg.thresholds[cfg.thresholds.length - 1]![1];
}

export function masteryStars(state: FarmState, cropId: string): number {
  return state.achievements[`mastery:${cropId}`] ?? 0;
}

/** Ribbon progress value: a lifetime counter, or what is on the farm now. */
export function ribbonValue(state: FarmState, catalog: Catalog, ribbonId: string): number {
  if (ribbonId === 'buildings_owned' || ribbonId === 'decorations_owned') {
    const kind = ribbonId === 'buildings_owned' ? 'building' : 'decoration';
    return state.entities.filter((e) => e.type === 'object' && catalog.objects[e.defId]?.kind === kind).length;
  }
  return state.stats[ribbonId] ?? 0;
}

/** The next expansion the farm can buy, if any. */
export function nextExpansion(state: FarmState, catalog: Catalog) {
  return catalog.balance.expansions.find((x) => x.plots * 4 > state.width) ?? null;
}
