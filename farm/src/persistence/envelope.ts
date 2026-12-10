import type { FarmState } from '../domain/state';

export const SCHEMA_VERSION = 6;

/** One versioned save per farm. Saved whole and atomically after every successful change. */
export interface SaveEnvelope {
  schemaVersion: number;
  catalogVersion: string;
  /** Increases by one with every committed change. Used to reject stale writes. */
  revision: number;
  savedAt: number;
  farmId: string;
  state: FarmState;
}

export type ValidationResult = { ok: true; envelope: SaveEnvelope } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isCounts = (v: unknown): boolean => isObj(v) && Object.values(v).every((n) => isInt(n) && n >= 0);

function validateState(s: unknown): string | null {
  if (!isObj(s)) return 'state is missing';
  if (typeof s.farmId !== 'string' || !s.farmId) return 'state.farmId is missing';
  for (const k of ['width', 'height', 'coins', 'cash', 'xp', 'level', 'nextEntityNumber', 'createdAt'] as const) {
    if (!isInt(s[k])) return `state.${k} must be a whole number`;
  }
  if ((s.coins as number) < 0 || (s.cash as number) < 0 || (s.xp as number) < 0) return 'balances cannot be negative';
  if (!Array.isArray(s.entities)) return 'state.entities must be a list';
  const ids = new Set<string>();
  for (const e of s.entities as unknown[]) {
    if (!isObj(e) || typeof e.id !== 'string') return 'an entity has no id';
    if (ids.has(e.id)) return `duplicate entity id ${e.id}`;
    ids.add(e.id);
    if (!isInt(e.x) || !isInt(e.y)) return `entity ${e.id} has a bad position`;
    if (e.type === 'plot') {
      if (e.crop !== null) {
        const c = e.crop;
        if (!isObj(c) || typeof c.cropId !== 'string' || !isNum(c.plantedAt) || !isNum(c.readyAt) || !isNum(c.witherAt)) {
          return `plot ${e.id} has a bad crop`;
        }
      }
    } else if (e.type === 'producer') {
      if (typeof e.defId !== 'string' || !isNum(e.cycleStartedAt)) return `producer ${e.id} is malformed`;
    } else if (e.type === 'object') {
      if (typeof e.defId !== 'string') return `object ${e.id} is malformed`;
      if (e.occupants !== undefined) {
        if (!Array.isArray(e.occupants)) return `object ${e.id} has bad contents`;
        for (const o of e.occupants as unknown[]) {
          if (!isObj(o) || o.type !== 'producer' || typeof o.id !== 'string' || typeof o.defId !== 'string' || !isNum(o.cycleStartedAt)) return `object ${e.id} has bad contents`;
          if (ids.has(o.id)) return `duplicate entity id ${o.id}`;
          ids.add(o.id);
        }
      }
      if (e.build !== undefined && !isCounts(e.build)) return `object ${e.id} has bad building materials`;
      if (e.craft !== undefined && e.craft !== null && (!isObj(e.craft) || typeof e.craft.recipeId !== 'string' || !isNum(e.craft.readyAt))) return `object ${e.id} has a bad job`;
    } else return `entity ${e.id} has unknown type`;
  }
  if (!Array.isArray(s.storage)) return 'state.storage must be a list';
  if (!Array.isArray(s.giftBox)) return 'state.giftBox must be a list';
  if (!isObj(s.stats) || !Array.isArray(s.awards)) return 'state progress is malformed';
  for (const e of [...(s.storage as unknown[]), ...(s.giftBox as unknown[])]) {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.defId !== 'string' || (e.type !== 'producer' && e.type !== 'object')) return 'a stored item is malformed';
    if (ids.has(e.id)) return `duplicate entity id ${e.id}`;
    ids.add(e.id);
  }
  if (!isCounts(s.inventory)) return 'state.inventory is malformed';
  if (!isObj(s.avatar) || !isNum(s.avatar.x) || !isNum(s.avatar.y)) return 'state.avatar is malformed';
  if (!isObj(s.settings)) return 'state.settings is missing';
  if (!isObj(s.tutorial)) return 'state.tutorial is missing';
  if (s.farmBiz !== null) {
    const b = s.farmBiz;
    if (!isObj(b) || !isInt(b.tier) || b.tier < 0 || !isNum(b.headStartedAt) || !isNum(b.headPaid) || !isNum(b.banked)) return 'state.farmBiz is malformed';
    if (!Array.isArray(b.stock) || !b.stock.every((c) => isObj(c) && typeof c.cropId === 'string' && isInt(c.coins) && c.coins >= 0)) return 'state.farmBiz crates are malformed';
  }
  if (s.contracts !== undefined && s.contracts !== null) {
    const b = s.contracts;
    if (!isObj(b) || !isObj(b.slots) || !isObj(b.nextAt)) return 'state.contracts is malformed';
    for (const slot of ['rush', 'daily', 'big']) {
      if (!isNum(b.nextAt[slot])) return 'state.contracts timers are malformed';
      const c = b.slots[slot];
      if (c === null) continue;
      if (!isObj(c) || !isNum(c.postedAt) || !isNum(c.endsAt) || !Array.isArray(c.items) || !isObj(c.reward)) return 'a County Contracts order is malformed';
      if (!c.items.every((it) => isObj(it) && typeof it.id === 'string' && isInt(it.need) && isInt(it.have) && it.have >= 0)) return 'a County Contracts order is malformed';
    }
  }
  return null;
}

/** Older envelopes are upgraded step by step. Each step must keep data it does not understand. */
const migrations: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {
  // 2: storage (B3). Older farms start with nothing stored.
  1: (raw) => {
    const state = isObj(raw.state) ? raw.state : {};
    return { ...raw, state: { ...state, storage: Array.isArray(state.storage) ? state.storage : [] } };
  },
  // 3: progression (B4): ribbon counters, gift box, award log.
  2: (raw) => {
    const state = isObj(raw.state) ? raw.state : {};
    return {
      ...raw,
      state: {
        ...state,
        stats: isObj(state.stats) ? state.stats : {},
        giftBox: Array.isArray(state.giftBox) ? state.giftBox : [],
        awards: Array.isArray(state.awards) ? state.awards : [],
      },
    };
  },
  // 4: classic depth (B5): housing contents, foundations and crafting jobs live on objects; inventory holds
  // materials, bushels, goods and collectibles. Nothing to convert, but older games must not open these saves.
  3: (raw) => {
    const state = isObj(raw.state) ? raw.state : {};
    return { ...raw, state: { ...state, inventory: isObj(state.inventory) ? state.inventory : {} } };
  },
  // 5: farm-to-table (modern twist 1). Farms at level 10+ get their restaurant on their next action.
  4: (raw) => {
    const state = isObj(raw.state) ? raw.state : {};
    return { ...raw, state: { ...state, farmBiz: isObj(state.farmBiz) ? state.farmBiz : null } };
  },
  // 6: County Contracts (modern twist 2). Farms at level 15+ get their board on their next action.
  5: (raw) => {
    const state = isObj(raw.state) ? raw.state : {};
    return { ...raw, state: { ...state, contracts: isObj(state.contracts) ? state.contracts : null } };
  },
};

export function migrateAndValidate(raw: unknown): ValidationResult {
  if (!isObj(raw)) return { ok: false, error: 'This is not a farm save.' };
  if (!isInt(raw.schemaVersion)) return { ok: false, error: 'Save has no schema version.' };
  if (raw.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: `Save is from a newer version of the game (format ${raw.schemaVersion}).` };
  }
  let cur: Record<string, unknown> = raw;
  for (let v = raw.schemaVersion; v < SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) return { ok: false, error: `No upgrade path from save format ${v}.` };
    cur = { ...step(cur), schemaVersion: v + 1 };
  }
  if (typeof cur.catalogVersion !== 'string') return { ok: false, error: 'Save has no catalog version.' };
  if (!isInt(cur.revision) || cur.revision < 0) return { ok: false, error: 'Save has a bad revision number.' };
  if (!isNum(cur.savedAt)) return { ok: false, error: 'Save has no timestamp.' };
  if (typeof cur.farmId !== 'string') return { ok: false, error: 'Save has no farm id.' };
  const err = validateState(cur.state);
  if (err) return { ok: false, error: `Save is damaged: ${err}.` };
  if ((cur.state as FarmState).farmId !== cur.farmId) return { ok: false, error: 'Save farm id does not match.' };
  return { ok: true, envelope: cur as unknown as SaveEnvelope };
}
