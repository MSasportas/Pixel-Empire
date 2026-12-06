import type { Catalog } from '../catalog/types';
import { OccupancyGrid, type Rect } from '../domain/footprint';
import type { Entity, FarmState } from '../domain/state';

export const PLOT_SIZE = 4;

export function footprintOf(e: Entity, catalog: Catalog): Rect {
  if (e.type === 'plot') return { x: e.x, y: e.y, w: PLOT_SIZE, h: PLOT_SIZE };
  const def = e.type === 'producer' ? catalog.producers[e.defId] : catalog.objects[e.defId];
  const fp = def?.footprint ?? { w: 1, h: 1 };
  const rotated = e.type === 'object' && e.rot === 1;
  return { x: e.x, y: e.y, w: rotated ? fp.h : fp.w, h: rotated ? fp.w : fp.h };
}

export function buildOccupancy(state: FarmState, catalog: Catalog): OccupancyGrid {
  const grid = new OccupancyGrid(state.width, state.height);
  for (const e of state.entities) grid.fill(footprintOf(e, catalog), e.id);
  return grid;
}

export function findEntity(state: FarmState, id: string): Entity | undefined {
  return state.entities.find((e) => e.id === id);
}
