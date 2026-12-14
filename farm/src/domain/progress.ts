import type { Catalog } from '../catalog/types';
import type { FarmState } from './state';

/** The next expansion the farm can buy, if any. */
export function nextExpansion(state: FarmState, catalog: Catalog) {
  return catalog.balance.expansions.find((x) => x.plots * 4 > state.width) ?? null;
}
