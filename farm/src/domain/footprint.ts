/** Rectangular footprints on the fine grid and an occupancy map for them. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function rectInside(r: Rect, width: number, height: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= width && r.y + r.h <= height;
}

/**
 * Cell-by-cell occupancy for a farm. Each cell stores the id of the entity
 * covering it, so lookups for picking and placement are O(footprint).
 */
export class OccupancyGrid {
  private readonly cells: (string | null)[];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cells = new Array<string | null>(width * height).fill(null);
  }

  at(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    return this.cells[y * this.width + x] ?? null;
  }

  /** True if every cell of r is inside the farm and free (or owned by `ignoreId`). */
  isFree(r: Rect, ignoreId?: string): boolean {
    if (!rectInside(r, this.width, this.height)) return false;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        const id = this.cells[y * this.width + x];
        if (id != null && id !== ignoreId) return false;
      }
    }
    return true;
  }

  fill(r: Rect, id: string | null): void {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x >= 0 && y >= 0 && x < this.width && y < this.height) this.cells[y * this.width + x] = id;
      }
    }
  }
}
