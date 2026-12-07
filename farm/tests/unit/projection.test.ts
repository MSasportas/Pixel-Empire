import { describe, expect, it } from 'vitest';
import { CELL_H, CELL_W, depthOf, gridToWorld, worldToCell, worldToGrid } from '../../src/domain/iso';

describe('isometric projection', () => {
  it('uses a 2:1 diamond with 96x48 crop plots', () => {
    expect(CELL_W).toBe(2 * CELL_H);
    const top = gridToWorld(0, 0), right = gridToWorld(4, 0), bottom = gridToWorld(4, 4), left = gridToWorld(0, 4);
    expect(right.x - left.x).toBe(96);
    expect(bottom.y - top.y).toBe(48);
  });

  it('inverse is exact for many points', () => {
    for (let i = 0; i < 500; i++) {
      const gx = (i * 37) % 97 - 10 + 0.25, gy = (i * 53) % 89 - 7 + 0.5;
      const w = gridToWorld(gx, gy);
      const g = worldToGrid(w.x, w.y);
      expect(g.x).toBeCloseTo(gx, 9);
      expect(g.y).toBeCloseTo(gy, 9);
    }
  });

  it('picks cells with floor and a half-open boundary', () => {
    const c = gridToWorld(3.5, 7.5);
    expect(worldToCell(c.x, c.y)).toEqual({ x: 3, y: 7 });
    const corner = gridToWorld(3, 7); // the top corner belongs to cell (3,7)
    expect(worldToCell(corner.x, corner.y + 0.01)).toEqual({ x: 3, y: 7 });
  });

  it('things further forward draw later', () => {
    expect(depthOf(5, 5, 1, 1)).toBeGreaterThan(depthOf(4, 5, 1, 1));
    expect(depthOf(10, 0, 2, 2)).toBeGreaterThan(depthOf(0, 9, 2, 2));
  });
});
