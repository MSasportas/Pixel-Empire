import type { Catalog, TierDef } from '../catalog/types';
import type { FarmState, ObjectEntity, Silo } from './state';

/**
 * The raid farm's economy (owner design 2026-12-11): fields make crops every minute into the Feed Silo, hay
 * fields fill the haystacks, and the army in the barn eats its own crop all the time. Nothing runs while the game
 * is closed: `settleFarm` works out everything since the silo was last settled, from stored timestamps only.
 */

const MINUTE = 60_000;
const HOUR = 3_600_000;
/** Long absences are settled in at most this many steps, so a month away is still quick. */
const MAX_STEPS = 2000;

export const siloTier = (s: FarmState, c: Catalog): TierDef => c.balance.siloTiers[Math.min(s.tiers.silo, c.balance.siloTiers.length - 1)]!;
export const barnTier = (s: FarmState, c: Catalog): TierDef => c.balance.barnTiers[Math.min(s.tiers.barn, c.balance.barnTiers.length - 1)]!;

/** Hay one stack holds at this level. */
export function stackCap(level: number, c: Catalog): number {
  return c.balance.haystacks.capBase + c.balance.haystacks.capPerLevel * level;
}

/** How many fields a farm may have at this level. */
export function fieldsAllowed(level: number, c: Catalog): number {
  return c.balance.fieldsBase + c.balance.fieldsPerLevel * level;
}

/** How many haystacks a farm may have at this level. */
export function stacksAllowed(level: number, c: Catalog): number {
  return c.balance.haystacks.unlockLevels.filter((l) => l <= level).length;
}

export function isHaystack(e: { type: string; defId?: string }, c: Catalog): e is ObjectEntity {
  return e.type === 'object' && c.objects[e.defId!]?.role === 'haystack';
}

export function haystacks(s: FarmState, c: Catalog): ObjectEntity[] {
  return s.entities.filter((e): e is ObjectEntity => isHaystack(e, c));
}

/** Units per hour each crop's fields make. */
export function production(s: FarmState, c: Catalog): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of s.entities) {
    if (e.type !== 'field') continue;
    const f = c.fields[e.cropId];
    if (f) out[f.id] = (out[f.id] ?? 0) + f.perHour;
  }
  return out;
}

/** Units per hour of each crop the army eats. */
export function upkeep(s: FarmState, c: Catalog): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(s.army)) {
    const a = c.animals[id];
    if (a && n > 0) out[a.eats] = (out[a.eats] ?? 0) + a.upkeepPerHour * n;
  }
  return out;
}

export const siloTotal = (silo: Silo): number => Object.values(silo.stock).reduce((a, b) => a + b, 0);

/** Barn space the army takes. */
export function armySpace(s: FarmState, c: Catalog): number {
  let n = 0;
  for (const [id, count] of Object.entries(s.army)) n += (c.animals[id]?.space ?? 0) * count;
  return n;
}

/**
 * Animals of a kind that are fed right now. While their crop is in the silo, all of them; once it runs out, only
 * as many as its fields keep up with. Hungry animals can't raid (owner 2026-12-11).
 */
export function fedCount(s: FarmState, c: Catalog, animalId: string): number {
  const a = c.animals[animalId];
  const n = s.army[animalId] ?? 0;
  if (!a || n <= 0) return 0;
  if ((s.silo.stock[a.eats] ?? 0) >= 1) return n;
  const made = production(s, c)[a.eats] ?? 0;
  // Other kinds never share a crop, but stay safe if a catalog ever does.
  return Math.min(n, Math.floor(made / a.upkeepPerHour + 1e-9));
}

/** Put `amount` hay into the stacks, the emptiest first, and return what didn't fit. */
function fillStacks(stacks: ObjectEntity[], amount: number, cap: number): number {
  let left = amount;
  for (let guard = 0; guard < 8 && left > 1e-9; guard++) {
    const open = stacks.filter((st) => (st.hay ?? 0) < cap - 1e-9);
    if (!open.length) break;
    const share = left / open.length;
    for (const st of open) {
      const room = cap - (st.hay ?? 0);
      const put = Math.min(room, share);
      st.hay = (st.hay ?? 0) + put;
      left -= put;
    }
  }
  return left;
}

/** Add hay to the haystacks (emptiest first, up to their cap); what doesn't fit goes into the silo if it has room. */
export function storeHay(state: FarmState, c: Catalog, amount: number): FarmState {
  const entities = state.entities.map((e) => (isHaystack(e, c) ? { ...e } : e));
  const stacks = entities.filter((e): e is ObjectEntity => isHaystack(e, c));
  const left = fillStacks(stacks, amount, stackCap(state.level, c));
  const room = Math.max(0, siloTier(state, c).size - siloTotal(state.silo));
  const put = Math.min(room, left);
  const stock = { ...state.silo.stock };
  if (put > 0) stock.hay = (stock.hay ?? 0) + put;
  return { ...state, entities, silo: { ...state.silo, stock } };
}

/** Take hay away: from the silo first, then evenly from the haystacks. Returns the new state and what was taken. */
export function takeHay(state: FarmState, c: Catalog, amount: number): { state: FarmState; taken: number } {
  const stock = { ...state.silo.stock };
  const fromSilo = Math.min(stock.hay ?? 0, amount);
  if (fromSilo > 0) stock.hay = (stock.hay ?? 0) - fromSilo;
  if ((stock.hay ?? 0) < 1e-6) delete stock.hay;
  let left = amount - fromSilo;
  const entities = state.entities.map((e) => (isHaystack(e, c) ? { ...e } : e));
  const stacks = entities.filter((e): e is ObjectEntity => isHaystack(e, c));
  for (let guard = 0; guard < 8 && left > 1e-9; guard++) {
    const have = stacks.filter((st) => (st.hay ?? 0) > 1e-9);
    if (!have.length) break;
    const share = left / have.length;
    for (const st of have) {
      const t = Math.min(st.hay ?? 0, share);
      st.hay = (st.hay ?? 0) - t;
      left -= t;
    }
  }
  return { state: { ...state, entities, silo: { ...state.silo, stock } }, taken: amount - left };
}

/** Everything that happened on the farm from `silo.settledAt` to `now`. Pure: returns a new state. */
export function settleFarm(state: FarmState, c: Catalog, now: number): FarmState {
  const from = state.silo.settledAt;
  if (!(now > from)) return state;
  const made = production(state, c);
  const eaten = upkeep(state, c);
  const tier = siloTier(state, c);
  const cap = tier.size;
  const bankCap = tier.bank ?? 0;
  const hayCap = stackCap(state.level, c);
  const stock: Record<string, number> = { ...state.silo.stock };
  let bank = state.silo.bank;
  const entities = state.entities.map((e) => (isHaystack(e, c) ? { ...e } : e));
  const stacks = entities.filter((e): e is ObjectEntity => isHaystack(e, c));
  let total = Object.values(stock).reduce((a, b) => a + b, 0);
  const span = now - from;
  const steps = Math.max(1, Math.min(MAX_STEPS, Math.ceil(span / MINUTE)));
  const dtH = span / steps / HOUR;
  for (let i = 0; i < steps; i++) {
    for (const [crop, perHour] of Object.entries(made)) {
      const def = c.fields[crop]!;
      let amount = perHour * dtH;
      if (def.hay) amount = fillStacks(stacks, amount, hayCap);
      const put = Math.max(0, Math.min(amount, cap - total));
      stock[crop] = (stock[crop] ?? 0) + put;
      total += put;
      // A full silo sells the spill-over into the coin bubble, until the bubble is full too.
      const spill = amount - put;
      if (spill > 0) bank = Math.min(bankCap, bank + spill * def.unitCoins);
    }
    for (const [crop, perHour] of Object.entries(eaten)) {
      const have = stock[crop] ?? 0;
      const take = Math.min(have, perHour * dtH);
      stock[crop] = have - take;
      total -= take;
    }
  }
  for (const k of Object.keys(stock)) if (stock[k]! < 1e-6) delete stock[k];
  return { ...state, entities, silo: { stock, bank, settledAt: now } };
}

/** The silo meter, per crop: what's in, made and eaten per hour. */
export function siloRows(s: FarmState, c: Catalog): { id: string; name: string; stock: number; inPerHour: number; outPerHour: number }[] {
  const made = production(s, c);
  const eaten = upkeep(s, c);
  const ids = new Set([...Object.keys(made), ...Object.keys(eaten), ...Object.keys(s.silo.stock)]);
  return [...ids]
    .filter((id) => c.fields[id])
    .map((id) => {
      const f = c.fields[id]!;
      // Hay goes to the stacks first; it only reaches the silo once they're full.
      return { id, name: f.name, stock: s.silo.stock[id] ?? 0, inPerHour: made[id] ?? 0, outPerHour: eaten[id] ?? 0 };
    })
    .sort((a, b) => c.fields[a.id]!.level - c.fields[b.id]!.level);
}
