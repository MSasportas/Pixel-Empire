import type { Catalog, ContractSlotDef, ContractsConfig } from '../catalog/types';
import { hash01 } from './random';
import type { Contract, ContractBoard, ContractItem, ContractSlot, FarmState } from './state';

/**
 * County Contracts (modern twist 2, owner design 2026-12-10). A board posts timed orders in three slots.
 * Only crops planted after an order posts count, so players plan what to plant and when. Harvests still pay
 * or fill the restaurant as before; matching ones also count toward orders. Everything is derived from
 * timestamps and a hash of the farm, so nothing runs while the game is closed and nothing can be rerolled.
 */

export const SLOTS: ContractSlot[] = ['rush', 'daily', 'big'];

const H = 3600 * 1000;

export function newBoard(now: number): ContractBoard {
  return { slots: { rush: null, daily: null, big: null }, nextAt: { rush: now, daily: now, big: now } };
}

/** Is the board placed on the farm? Orders post only once it is. */
export function boardPlaced(state: FarmState, catalog: Catalog): boolean {
  const id = catalog.balance.contracts.boardDefId;
  return state.entities.some((e) => e.type === 'object' && e.defId === id);
}

export function isDone(c: Contract): boolean {
  return c.items.every((it) => it.have >= it.need);
}

/** An order that is still running (not filled and not past its deadline). */
export function isOpen(c: Contract, now: number): boolean {
  return !isDone(c) && now <= c.endsAt;
}

function roundTo(n: number, step: number): number {
  return Math.max(step, Math.round(n / step) * step);
}

function pick<T>(list: T[], r: number): T {
  return list[Math.min(list.length - 1, Math.floor(r * list.length))]!;
}

function plotCount(state: FarmState): number {
  return state.entities.filter((e) => e.type === 'plot').length;
}

/** Producers on the farm or in housing, by kind: defId -> count. */
function producersOwned(state: FarmState): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of state.entities) {
    if (e.type === 'producer') out.set(e.defId, (out.get(e.defId) ?? 0) + 1);
    else if (e.type === 'object') for (const o of e.occupants ?? []) out.set(o.defId, (out.get(o.defId) ?? 0) + 1);
  }
  return out;
}

/** Recipes a finished crafting building on the farm can make. */
function recipesAvailable(state: FarmState, catalog: Catalog): string[] {
  const out = new Set<string>();
  for (const e of state.entities) {
    if (e.type !== 'object' || e.build) continue;
    for (const r of catalog.objects[e.defId]?.recipes ?? []) if (catalog.recipes[r]) out.add(r);
  }
  return [...out];
}

/** Coins one counted unit is worth at the market: the base the bonus is a share of. */
export function unitValue(item: Pick<ContractItem, 'kind' | 'id'>, catalog: Catalog): number {
  if (item.kind === 'crop') return catalog.crops[item.id]?.harvestCoins ?? 0;
  if (item.kind === 'product') return catalog.producers[item.id]?.returnCoins ?? 0;
  return catalog.recipes[item.id]?.sellCoins ?? 0;
}

/** Coins a plot earns per hour with the best crop of refMinGrowHours or more the player has unlocked. */
export function plotRate(state: FarmState, catalog: Catalog): number {
  const min = catalog.balance.contracts.refMinGrowHours * 3600;
  const unlocked = Object.values(catalog.crops).filter((c) => c.level <= state.level);
  const long = unlocked.filter((c) => c.growSeconds >= min);
  const rate = (list: typeof unlocked) => Math.max(0, ...list.map((c) => ((c.harvestCoins - c.seedCost) * 3600) / c.growSeconds));
  return long.length ? rate(long) : rate(unlocked);
}

/**
 * Bonus coins one counted unit pays: a share of its market value, plus for crops whatever the plot would have earned
 * more with the player's best long crop in the same time. So an order for a cheap crop never leaves you worse off.
 */
export function unitPay(item: Pick<ContractItem, 'kind' | 'id'>, catalog: Catalog, def: ContractSlotDef, rate: number): number {
  const value = unitValue(item, catalog) * def.bonus;
  const crop = item.kind === 'crop' ? catalog.crops[item.id] : undefined;
  if (!crop) return value;
  const hours = crop.growSeconds / 3600;
  const own = (crop.harvestCoins - crop.seedCost) / hours;
  return value + Math.max(0, rate - own) * hours * def.timePay;
}

/** Crops this slot may ask for: unlocked, and leaving time for at least two plantings. */
function cropChoices(state: FarmState, catalog: Catalog, def: ContractSlotDef) {
  return Object.values(catalog.crops)
    .filter((c) => c.level <= state.level && c.growSeconds >= def.minGrowHours * 3600 && c.growSeconds <= def.maxGrowHours * 3600 && c.growSeconds * 2 <= def.hours * 3600)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Make a new order for a slot. Deterministic: the same farm, slot and time always give the same order. */
export function makeContract(state: FarmState, catalog: Catalog, slot: ContractSlot, now: number, serial: number): Contract | null {
  const cfg = catalog.balance.contracts;
  const def = cfg.slots[slot];
  const r = (k: string) => hash01(state.farmId, 'contract', slot, serial, k);
  const crops = cropChoices(state, catalog, def);
  if (!crops.length) return null;
  const plots = Math.max(cfg.minPlots, plotCount(state));
  const items: ContractItem[] = [];
  const cropCount = slot === 'rush' ? 1 : slot === 'daily' ? (crops.length > 1 && r('two') < 0.5 ? 2 : 1) : Math.min(2, crops.length);
  // Big orders lean on a slow crop when one is unlocked.
  const slow = crops.filter((c) => c.growSeconds >= 23 * 3600);
  const chosen: typeof crops = [];
  if (slot === 'big' && slow.length) chosen.push(pick(slow, r('slow')));
  while (chosen.length < cropCount) {
    const left = crops.filter((c) => !chosen.includes(c));
    if (!left.length) break;
    chosen.push(pick(left, r(`crop${chosen.length}`)));
  }
  const shares = chosen.length === 1 ? [1] : [0.6, 0.4];
  chosen.forEach((c, i) => {
    const cycles = Math.max(1, Math.floor((def.hours * 3600) / c.growSeconds));
    const want = roundTo(plots * def.share * shares[i]!, cfg.step);
    items.push({ kind: 'crop', id: c.id, need: Math.min(want, plots * cycles), have: 0 });
  });
  if (slot === 'big') {
    const owned = [...producersOwned(state)].filter(([id]) => catalog.producers[id]).sort((a, b) => a[0].localeCompare(b[0]));
    if (owned.length) {
      const [id, n] = pick(owned, r('product'));
      const p = catalog.producers[id]!;
      const perWeek = Math.floor((def.hours * 3600) / p.intervalSeconds);
      if (perWeek >= 1) items.push({ kind: 'product', id, need: Math.max(2, Math.round(n * perWeek * 0.5)), have: 0 });
    }
    const goods = recipesAvailable(state, catalog).sort();
    if (goods.length) items.push({ kind: 'good', id: pick(goods, r('good')), need: cfg.goodsNeed, have: 0 });
  }
  const rate = plotRate(state, catalog);
  const pay = items.reduce((sum, it) => sum + it.need * unitPay(it, catalog, def, rate), 0);
  return {
    id: `${slot}-${serial}`,
    slot,
    postedAt: now,
    endsAt: now + def.hours * H,
    items,
    reward: { coins: Math.max(10, Math.round(pay / 10) * 10) + (def.extraCoins ?? 0), xp: def.xp, materials: { ...(def.materials ?? {}) } },
  };
}

/** Expire orders past their deadline and post new ones where a slot is free and its wait is over. */
export function refreshBoard(state: FarmState, catalog: Catalog, now: number): FarmState {
  const board = state.contracts;
  if (!board) return state;
  const cfg: ContractsConfig = catalog.balance.contracts;
  const placed = boardPlaced(state, catalog);
  let slots = board.slots;
  let nextAt = board.nextAt;
  let serial = board.serial ?? 0;
  let changed = false;
  for (const slot of SLOTS) {
    const c = slots[slot];
    const def = cfg.slots[slot];
    if (c && !isDone(c) && now > c.endsAt) {
      slots = { ...slots, [slot]: null };
      nextAt = { ...nextAt, [slot]: c.endsAt + def.cooldownHours * H };
      changed = true;
    }
    if (!slots[slot] && placed && now >= nextAt[slot]) {
      const made = makeContract(state, catalog, slot, now, serial + 1);
      if (made) {
        serial++;
        slots = { ...slots, [slot]: made };
        changed = true;
      }
    }
  }
  return changed ? { ...state, contracts: { ...board, slots, nextAt, serial } } : state;
}

/** Does the board need a refresh at this time (an order expired or one is due to post)? */
export function boardNeedsRefresh(state: FarmState, catalog: Catalog, now: number): boolean {
  return refreshBoard(state, catalog, now) !== state;
}

/** Count harvests and collections toward open orders. Crops count only if planted after the order posted. */
export function countProgress(state: FarmState, counted: { kind: 'crop' | 'product'; id: string; plantedAt?: number }[], now: number): FarmState {
  const board = state.contracts;
  if (!board || !counted.length) return state;
  let slots = board.slots;
  let changed = false;
  for (const slot of SLOTS) {
    const c = slots[slot];
    if (!c || !isOpen(c, now)) continue;
    let items = c.items;
    for (const ev of counted) {
      if (ev.kind === 'crop' && (ev.plantedAt === undefined || ev.plantedAt < c.postedAt)) continue;
      const i = items.findIndex((it) => it.kind === ev.kind && it.id === ev.id && it.have < it.need);
      if (i < 0) continue;
      items = items.map((it, j) => (j === i ? { ...it, have: it.have + 1 } : it));
    }
    if (items !== c.items) {
      slots = { ...slots, [slot]: { ...c, items } };
      changed = true;
    }
  }
  return changed ? { ...state, contracts: { ...board, slots } } : state;
}

/** The order closest to its deadline that still needs work (for the tracker chip). */
export function urgentContract(state: FarmState, now: number): Contract | null {
  const open = SLOTS.map((s) => state.contracts?.slots[s]).filter((c): c is Contract => !!c && isOpen(c, now));
  open.sort((a, b) => a.endsAt - b.endsAt);
  return open[0] ?? null;
}

/** Crop ids that open orders still need, with the latest deadline among them. */
export function cropsWanted(state: FarmState, now: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of SLOTS) {
    const c = state.contracts?.slots[s];
    if (!c || !isOpen(c, now)) continue;
    for (const it of c.items) if (it.kind === 'crop' && it.have < it.need) out.set(it.id, Math.max(out.get(it.id) ?? 0, c.endsAt));
  }
  return out;
}
