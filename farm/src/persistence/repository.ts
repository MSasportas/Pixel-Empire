import type { SaveEnvelope } from './envelope';

export class StaleRevisionError extends Error {
  constructor(
    readonly storedRevision: number,
    readonly expectedRevision: number,
  ) {
    super(`Farm was changed elsewhere (saved revision ${storedRevision}, expected ${expectedRevision}).`);
    this.name = 'StaleRevisionError';
  }
}

/**
 * Where farms are kept. The game only talks to this interface, so a cloud
 * version can be added later without touching gameplay code.
 */
export interface SaveRepository {
  load(farmId: string): Promise<SaveEnvelope | null>;
  /** The last known-good save kept beside the current one. */
  loadBackup(farmId: string): Promise<SaveEnvelope | null>;
  /**
   * Atomically write `next` if the stored revision equals `expectedRevision`
   * (null = no save yet). Keeps the previous save as the backup.
   */
  save(next: SaveEnvelope, expectedRevision: number | null): Promise<void>;
  /** Replace without the revision check (import / reset after the player confirms). Keeps a backup. */
  replace(next: SaveEnvelope): Promise<void>;
}

/** In-memory repository for tests. */
export class MemorySaveRepository implements SaveRepository {
  private saves = new Map<string, SaveEnvelope>();
  private backups = new Map<string, SaveEnvelope>();
  failNext = false;

  async load(farmId: string) {
    const s = this.saves.get(farmId);
    return s ? structuredClone(s) : null;
  }
  async loadBackup(farmId: string) {
    const s = this.backups.get(farmId);
    return s ? structuredClone(s) : null;
  }
  async save(next: SaveEnvelope, expectedRevision: number | null) {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('Simulated storage failure');
    }
    const cur = this.saves.get(next.farmId);
    const stored = cur ? cur.revision : null;
    if (stored !== expectedRevision) throw new StaleRevisionError(stored ?? -1, expectedRevision ?? -1);
    if (cur) this.backups.set(next.farmId, cur);
    this.saves.set(next.farmId, structuredClone(next));
  }
  async replace(next: SaveEnvelope) {
    const cur = this.saves.get(next.farmId);
    if (cur) this.backups.set(next.farmId, cur);
    this.saves.set(next.farmId, structuredClone(next));
  }
}
