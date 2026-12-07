import type { BalanceConfig, CropDef } from '../catalog/types';
import { hash01 } from './random';
import type { PlantedCrop, PlotEntity } from './state';

export type PlotPhase = 'plowed' | 'fallow' | 'growing' | 'ripe' | 'withered';
/** Art stage of a planted crop: 0 seeded, 1 early, 2 mid, 3 late, 4 ripe, 5 withered. */
export type CropStage = 0 | 1 | 2 | 3 | 4 | 5;

/** Build the committed crop record at planting time (spec 7.2). */
export function plantCrop(
  def: CropDef,
  catalogVersion: string,
  balance: BalanceConfig,
  now: number,
  farmId: string,
  plotId: string,
): PlantedCrop {
  const growMs = def.growSeconds * 1000;
  const jitter = hash01(farmId, plotId, now) * balance.witherJitter;
  return {
    cropId: def.id,
    catalogVersion,
    plantedAt: now,
    readyAt: now + growMs,
    witherAt: now + Math.round(growMs * (balance.witherBase + jitter)),
    harvestCoins: def.harvestCoins,
  };
}

export function plotPhase(plot: PlotEntity, now: number): PlotPhase {
  const c = plot.crop;
  if (!c) return plot.fallow ? 'fallow' : 'plowed';
  if (now >= c.witherAt) return 'withered';
  if (now >= c.readyAt) return 'ripe';
  return 'growing';
}

export function cropProgress(c: PlantedCrop, now: number): number {
  const span = c.readyAt - c.plantedAt;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (now - c.plantedAt) / span));
}

export function cropStage(c: PlantedCrop, now: number, thresholds: readonly [number, number, number]): CropStage {
  if (now >= c.witherAt) return 5;
  if (now >= c.readyAt) return 4;
  const p = cropProgress(c, now);
  if (p < thresholds[0]) return 0;
  if (p < thresholds[1]) return 1;
  if (p < thresholds[2]) return 2;
  return 3;
}

/** Warning shows once the crop has been ripe as long as it took to grow (2x grow time). */
export function witherWarning(c: PlantedCrop, now: number): boolean {
  return now >= c.plantedAt + 2 * (c.readyAt - c.plantedAt) && now < c.witherAt;
}

/** Next moment the plot's look or phase changes, for scheduling a redraw. */
export function nextChangeAt(c: PlantedCrop, now: number, thresholds: readonly [number, number, number]): number | null {
  const span = c.readyAt - c.plantedAt;
  const points = [...thresholds.map((t) => c.plantedAt + span * t), c.readyAt, c.witherAt];
  const next = points.find((t) => t > now);
  return next ?? null;
}
