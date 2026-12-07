import { describe, expect, it } from 'vitest';
import { OccupancyGrid, rectsOverlap } from '../../src/domain/footprint';

describe('fine-cell occupancy', () => {
  it('blocks overlapping footprints and out-of-bounds', () => {
    const g = new OccupancyGrid(48, 48);
    g.fill({ x: 8, y: 8, w: 4, h: 4 }, 'a');
    expect(g.isFree({ x: 12, y: 8, w: 4, h: 4 })).toBe(true);
    expect(g.isFree({ x: 11, y: 8, w: 4, h: 4 })).toBe(false);
    expect(g.isFree({ x: 11, y: 8, w: 4, h: 4 }, 'a')).toBe(true);
    expect(g.isFree({ x: 45, y: 0, w: 4, h: 4 })).toBe(false);
    expect(g.isFree({ x: -1, y: 0, w: 1, h: 1 })).toBe(false);
    expect(g.at(9, 11)).toBe('a');
    expect(g.at(12, 12)).toBeNull();
  });
  it('rect overlap is half-open', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 4, h: 4 }, { x: 4, y: 0, w: 4, h: 4 })).toBe(false);
    expect(rectsOverlap({ x: 0, y: 0, w: 4, h: 4 }, { x: 3, y: 3, w: 4, h: 4 })).toBe(true);
  });
});
