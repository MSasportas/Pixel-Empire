import type { Catalog } from '../catalog/types';
import { OccupancyGrid, type Rect } from '../domain/footprint';
import type { Entity, FarmState } from '../domain/state';

export const PLOT_SIZE = 4;

export function footprintOf(e: Entity, catalog: Catalog): Rect {
  if (e.type === 'plot') return { x: e.x, y: e.y, w: PLOT_SIZE, h: PLOT_SIZE };
  return footprintAt(e, e.x, e.y, e.type === 'object' ? e.rot : 0, catalog);
}

/** The footprint an item would have at (x, y) turned to `rot`. */
export function footprintAt(e: { type: Entity['type']; defId?: string }, x: number, y: number, rot: number, catalog: Catalog): Rect {
  if (e.type === 'plot') return { x, y, w: PLOT_SIZE, h: PLOT_SIZE };
  const def = e.type === 'producer' ? catalog.producers[e.defId!] : catalog.objects[e.defId!];
  const fp = def?.footprint ?? { w: 1, h: 1 };
  const swapped = rot % 2 === 1;
  return { x, y, w: swapped ? fp.h : fp.w, h: swapped ? fp.w : fp.h };
}

/** Storage slots: what the farm's storage buildings hold (spec 9.3). */
export function storageCapacity(state: FarmState, catalog: Catalog, ignoreId?: string): number {
  let n = 0;
  for (const e of state.entities) if (e.type === 'object' && e.id !== ignoreId) n += catalog.objects[e.defId]?.storageSlots ?? 0;
  return n;
}

export function buildOccupancy(state: FarmState, catalog: Catalog): OccupancyGrid {
  const grid = new OccupancyGrid(state.width, state.height);
  for (const e of state.entities) grid.fill(footprintOf(e, catalog), e.id);
  return grid;
}

export function findEntity(state: FarmState, id: string): Entity | undefined {
  return state.entities.find((e) => e.id === id);
}
