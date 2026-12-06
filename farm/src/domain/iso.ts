/**
 * 2:1 isometric projection on a fine-cell grid.
 *
 * World pixels: one fine cell is CELL_W wide and CELL_H tall on screen.
 * +x runs toward the lower right of the screen, +y toward the lower left.
 * A crop plot is 4x4 fine cells, so its diamond is 96x48 world pixels (spec 4.2).
 */
export const CELL_W = 24;
export const CELL_H = 12;
/** Screen pixels per unit of height (z), used by the art pipeline. */
export const Z_UNIT = 13;

export interface Point {
  x: number;
  y: number;
}

/** Grid (cell units, may be fractional) to world pixels. */
export function gridToWorld(gx: number, gy: number): Point {
  return {
    x: (gx - gy) * (CELL_W / 2),
    y: (gx + gy) * (CELL_H / 2),
  };
}

/** World pixels to fractional grid coordinates (exact inverse of gridToWorld). */
export function worldToGrid(wx: number, wy: number): Point {
  const a = wx / (CELL_W / 2);
  const b = wy / (CELL_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** World pixels to the integer cell that contains the point. */
export function worldToCell(wx: number, wy: number): Point {
  const g = worldToGrid(wx, wy);
  return { x: Math.floor(g.x), y: Math.floor(g.y) };
}

/** Screen-space depth key for an object standing on a footprint. Larger draws later. */
export function depthOf(x: number, y: number, w: number, h: number): number {
  return x + y + (w + h) / 2;
}
