import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { cropStage, plantCrop, plotPhase } from '../../src/domain/crops';
import type { PlotEntity } from '../../src/domain/state';
import { levelForXp } from '../../src/domain/levels';

const H = 3600_000;

describe('crop timing', () => {
  const def = cat.crops.strawberry!;
  const t0 = Date.UTC(2026, 0, 1);
  const crop = plantCrop(def, cat.version, cat.balance, t0, 'farm', 'e1');
  const plot: PlotEntity = { id: 'e1', type: 'plot', x: 0, y: 0, crop, fallow: false };

  it('ripens exactly at grow time and withers between 2x and 2.5x', () => {
    expect(crop.readyAt).toBe(t0 + 4 * H);
    expect(crop.witherAt).toBeGreaterThanOrEqual(t0 + 8 * H);
    expect(crop.witherAt).toBeLessThanOrEqual(t0 + 10 * H);
    expect(plotPhase(plot, crop.readyAt - 1)).toBe('growing');
    expect(plotPhase(plot, crop.readyAt)).toBe('ripe');
    expect(plotPhase(plot, crop.witherAt - 1)).toBe('ripe');
    expect(plotPhase(plot, crop.witherAt)).toBe('withered');
  });

  it('jitter is deterministic for the same plot and time', () => {
    expect(plantCrop(def, cat.version, cat.balance, t0, 'farm', 'e1')).toEqual(crop);
  });

  it('day crops use 23-hour days', () => {
    expect(cat.crops.soybean!.growSeconds).toBe(82_800);
    expect(cat.crops.wheat!.growSeconds).toBe(248_400);
    expect(cat.crops.soybean!.growLabel).toBe('1 day (23h)');
  });

  it('art stages follow progress thresholds', () => {
    const th = cat.balance.stageThresholds;
    expect(cropStage(crop, t0, th)).toBe(0);
    expect(cropStage(crop, t0 + 0.2 * 4 * H, th)).toBe(1);
    expect(cropStage(crop, t0 + 0.5 * 4 * H, th)).toBe(2);
    expect(cropStage(crop, t0 + 0.9 * 4 * H, th)).toBe(3);
    expect(cropStage(crop, t0 + 4 * H, th)).toBe(4);
    expect(cropStage(crop, crop.witherAt, th)).toBe(5);
  });
});

describe('levels', () => {
  const t = cat.balance.levelThresholds;
  it('matches the guide for levels 1-20 and is increasing to 70', () => {
    expect(levelForXp(0, t)).toBe(1);
    expect(levelForXp(29, t)).toBe(1);
    expect(levelForXp(30, t)).toBe(2);
    expect(levelForXp(1800, t)).toBe(10);
    expect(levelForXp(9500, t)).toBe(20);
    expect(t).toHaveLength(70);
    for (let i = 1; i < t.length; i++) expect(t[i]!).toBeGreaterThan(t[i - 1]!);
    expect(levelForXp(10 ** 9, t)).toBe(70);
  });
});
