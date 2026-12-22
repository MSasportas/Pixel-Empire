import type { FarmState } from '../domain/state';

export const SCHEMA_VERSION = 8;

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

export type ValidationResult =
  | { ok: true; envelope: SaveEnvelope }
  /** `outdated`: a save from the old plant-and-harvest game, which starts over instead of converting. */
  | { ok: false; error: string; outdated?: boolean };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isCounts = (v: unknown): boolean => isObj(v) && Object.values(v).every((n) => isInt(n) && n >= 0);

function validateState(s: unknown): string | null {
  if (!isObj(s)) return 'state is missing';
  if (typeof s.farmId !== 'string' || !s.farmId) return 'state.farmId is missing';
  for (const k of ['width', 'height', 'coins', 'xp', 'level', 'nextEntityNumber', 'createdAt', 'ribbons'] as const) {
    if (!isInt(s[k])) return `state.${k} must be a whole number`;
  }
  if ((s.coins as number) < 0 || (s.xp as number) < 0) return 'balances cannot be negative';
  if (!Array.isArray(s.entities)) return 'state.entities must be a list';
  if (!Array.isArray(s.storage)) return 'state.storage must be a list';
  const ids = new Set<string>();
  const checkObject = (e: Record<string, unknown>): string | null => {
    if (typeof e.defId !== 'string' || !isInt(e.rot)) return `object ${String(e.id)} is malformed`;
    if (e.hay !== undefined && !(isNum(e.hay) && e.hay >= 0)) return `haystack ${String(e.id)} has bad hay`;
    if (e.needles !== undefined && !(isInt(e.needles) && e.needles >= 0)) return `haystack ${String(e.id)} has bad needles`;
    return null;
  };
  for (const e of [...(s.entities as unknown[]), ...(s.storage as unknown[])]) {
    if (!isObj(e) || typeof e.id !== 'string') return 'an entity has no id';
    if (ids.has(e.id)) return `duplicate entity id ${e.id}`;
    ids.add(e.id);
    if (!isInt(e.x) || !isInt(e.y)) return `entity ${e.id} has a bad position`;
    if (e.type === 'field') {
      if (typeof e.cropId !== 'string') return `field ${e.id} has no crop`;
    } else if (e.type === 'object') {
      const err = checkObject(e);
      if (err) return err;
    } else return `entity ${e.id} has unknown type`;
  }
  const silo = s.silo;
  if (!isObj(silo) || !isNum(silo.bank) || silo.bank < 0 || !isNum(silo.settledAt) || !isObj(silo.stock)) return 'state.silo is malformed';
  if (!Object.values(silo.stock).every((n) => isNum(n) && n >= 0)) return 'state.silo stock is malformed';
  if (!isCounts(s.army)) return 'state.army is malformed';
  if (!isObj(s.tiers) || !isInt(s.tiers.silo) || !isInt(s.tiers.barn) || s.tiers.silo < 0 || s.tiers.barn < 0) return 'state.tiers is malformed';
  if (!isObj(s.stats)) return 'state.stats is malformed';
  if (s.raid !== undefined) {
    const r = s.raid as Record<string, unknown> | null;
    if (!r || typeof r !== 'object' || typeof r.seed !== 'number' || typeof r.readyAt !== 'number' || (r.active !== null && typeof r.active !== 'object')) return 'state.raid is malformed';
  }
  if (s.goals !== undefined && !(Array.isArray(s.goals) && s.goals.every((g) => typeof g === 'string'))) return 'state.goals is malformed';
  if (!isObj(s.avatar) || !isNum(s.avatar.x) || !isNum(s.avatar.y)) return 'state.avatar is malformed';
  if (!isObj(s.settings)) return 'state.settings is missing';
  if (!isObj(s.tutorial)) return 'state.tutorial is missing';
  return null;
}

/**
 * Save format 8 is Haystack Raids. Farms from the old plant-and-harvest game (formats 1-7) are not converted:
 * the owner chose a fresh start (2026-12-11), so the game opens a new starter farm in their place.
 */
export const FIRST_RAIDS_SCHEMA = 8;

export function migrateAndValidate(raw: unknown): ValidationResult {
  if (!isObj(raw)) return { ok: false, error: 'This is not a farm save.' };
  if (!isInt(raw.schemaVersion)) return { ok: false, error: 'Save has no schema version.' };
  if (raw.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: `Save is from a newer version of the game (format ${raw.schemaVersion}).` };
  }
  if (raw.schemaVersion < FIRST_RAIDS_SCHEMA) {
    return { ok: false, outdated: true, error: 'That farm is from the old version of the game, before Haystack Raids. Old farms start over fresh.' };
  }
  const cur: Record<string, unknown> = raw;
  if (typeof cur.catalogVersion !== 'string') return { ok: false, error: 'Save has no catalog version.' };
  if (!isInt(cur.revision) || cur.revision < 0) return { ok: false, error: 'Save has a bad revision number.' };
  if (!isNum(cur.savedAt)) return { ok: false, error: 'Save has no timestamp.' };
  if (typeof cur.farmId !== 'string') return { ok: false, error: 'Save has no farm id.' };
  const err = validateState(cur.state);
  if (err) return { ok: false, error: `Save is damaged: ${err}.` };
  if ((cur.state as FarmState).farmId !== cur.farmId) return { ok: false, error: 'Save farm id does not match.' };
  return { ok: true, envelope: cur as unknown as SaveEnvelope };
}
